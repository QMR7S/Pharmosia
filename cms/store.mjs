import { CmsError, ensurePublishable, entryKey, isoDate, requireInput, revisionBody, versionToken, UUID } from './content.mjs';

const active = "CASE WHEN scheduled.publish_at<=?1 THEN scheduled.id ELSE entry.live_publication END";
const effective = "entry.archived=0 AND publication.publish_at<=?1 AND (publication.expire_at IS NULL OR publication.expire_at>?1) AND json_extract(revision.body,'$.visible')=1";
const projection = "FROM entries entry LEFT JOIN publications scheduled ON scheduled.id=entry.scheduled_publication JOIN publications publication ON publication.id=" + active + " JOIN revisions revision ON revision.id=publication.revision_id";
const publicationDates = 'scheduled.publish_at AS scheduled_at, live.publish_at AS live_at, live.expire_at AS live_expiry, scheduled.expire_at AS scheduled_expiry';
const publicationPointers = ' FROM entries entry LEFT JOIN publications scheduled ON scheduled.id=entry.scheduled_publication LEFT JOIN publications live ON live.id=entry.live_publication';
const batchLimit = 100;
const clock = () => new Date().toISOString();
const conflict = () => new CmsError(409, 'revision_conflict');
const missing = () => new CmsError(404, 'not_found');
const json = JSON.stringify;
const rowCount = result => result.meta.changes;

function statement(db, query, ...values) {
  return db.prepare(query).bind(...values);
}
function row(db, query, ...values) {
  return statement(db, query, ...values).first();
}
async function rows(db, query, ...values) {
  return (await statement(db, query, ...values).all()).results;
}
function authorizedChange(db, id, generation, actor, action, at, event, details = {}) {
  return statement(db, 'INSERT INTO journal(id,entry_id,action,actor,at,details) SELECT ?,id,?,?,?,? FROM entries WHERE id=? AND generation=?',
    event, action, actor, at, json(details), id, generation);
}
async function current(db, id) {
  if (!UUID.test(id)) throw missing();
  const entry = await row(db, 'SELECT entry.*, ' + publicationDates + publicationPointers + ' WHERE entry.id=?', id);
  if (!entry) throw missing();
  return entry;
}
export async function listEntries(db) {
  return rows(db, 'SELECT entry.*, ' + publicationDates + publicationPointers + ' ORDER BY entry.updated_at DESC, entry.id LIMIT ?', batchLimit);
}
export async function getEntry(db, id) {
  const entry = await current(db, id);
  const logs = await rows(db, 'SELECT revisions.id, revisions.created_at, revisions.author, publications.publish_at, publications.expire_at FROM revisions LEFT JOIN publications ON publications.revision_id=revisions.id WHERE entry_id=? ORDER BY created_at DESC LIMIT ?', id, batchLimit);
  const draft = entry.draft_revision ? await getRevision(db, id, entry.draft_revision) : null;
  return { entry, draft, history: logs };
}
export async function getRevision(db, id, revision) {
  if (!UUID.test(id) || !UUID.test(revision)) throw missing();
  const data = await row(db, 'SELECT id,body,created_at FROM revisions WHERE id=? AND entry_id=?', revision, id);
  if (!data) throw missing();
  return { ...data, body: JSON.parse(data.body) };
}
async function assetsFor(db, body) {
  const images = Object.values(body.locales).flatMap(locale => locale.blocks.filter(block => block.kind === 'image'));
  const ids = [...new Set(images.map(image => image.mediaId))];
  if (!ids.length) return ids;
  const found = await rows(db, 'SELECT id,width,height FROM media WHERE id IN (SELECT value FROM json_each(?))', json(ids));
  requireInput(found.length === ids.length, 'unknown_media');
  const resolved = new Map(found.map(image => [image.id, image]));
  for (const image of images) {
    const { width, height } = resolved.get(image.mediaId);
    Object.assign(image, { width, height });
  }
  return ids;
}
function saveRevisionStatements(db, id, revision, owner, at, body, ids, event) {
  return [
    statement(db, 'INSERT INTO revisions (id,entry_id,body,author,created_at) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM journal WHERE id=?)',
      revision, id, json(body), owner, at, event),
    statement(db, 'INSERT INTO revision_media (revision_id,media_id) SELECT ?, value FROM json_each(?) WHERE EXISTS(SELECT 1 FROM journal WHERE id=?)',
      revision, json(ids), event),
    statement(db, 'UPDATE entries SET draft_revision=?, generation=generation+1, updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM journal WHERE id=?)',
      revision, at, id, event),
  ];
}
export async function createEntry(db, owner, input) {
  const [type, slug] = entryKey(input);
  const body = revisionBody(type, input.body);
  const ids = await assetsFor(db, body);
  const id = crypto.randomUUID();
  const event = crypto.randomUUID();
  const revision = crypto.randomUUID();
  const at = clock();
  const results = await db.batch([
    statement(db, 'INSERT OR IGNORE INTO entries(id,type,slug,updated_at) VALUES (?,?,?,?)', id, type, slug, at),
    authorizedChange(db, id, 0, owner, 'create', at, event, { revision }),
    ...saveRevisionStatements(db, id, revision, owner, at, body, ids, event),
  ]);
  if (rowCount(results[0]) !== 1) throw new CmsError(409, 'duplicate_slug');
  return getEntry(db, id);
}
export async function editDraft(db, owner, id, payload, restore = false) {
  const entry = await current(db, id);
  const generation = versionToken(payload?.generation);
  const body = restore
    ? (await getRevision(db, id, payload.revision)).body
    : revisionBody(entry.type, payload.body);
  const ids = await assetsFor(db, body);
  const revision = crypto.randomUUID();
  const event = crypto.randomUUID();
  const at = clock();
  const details = restore ? { revision, source: payload.revision } : { revision };
  const results = await db.batch([
    authorizedChange(db, id, generation, owner, restore ? 'restore_revision' : 'save_draft', at, event, details),
    ...saveRevisionStatements(db, id, revision, owner, at, body, ids, event),
  ]);
  if (rowCount(results[0]) !== 1) throw conflict();
  return getEntry(db, id);
}
const retireLegal = (db, id, event, time) => statement(db,
  "INSERT OR IGNORE INTO legal_history(publication_id,entry_id) SELECT p.id,e.id FROM entries e JOIN publications p ON p.id IN (e.live_publication,e.scheduled_publication) JOIN revisions r ON r.id=p.revision_id WHERE e.id=? AND e.type='legal' AND p.publish_at<=? AND json_extract(r.body,'$.visible')=1 AND EXISTS(SELECT 1 FROM journal WHERE id=?)",
  id, time, event);
export async function publishEntry(db, owner, id, payload, critical) {
  const entry = await current(db, id);
  const generation = versionToken(payload?.generation);
  if (entry.generation !== generation) throw conflict();
  if (entry.type === 'legal' && !critical) throw new CmsError(403, 'step_up_required');
  requireInput(payload.confirm === true && entry.archived === 0, 'confirmation_required');
  const revision = await getRevision(db, id, entry.draft_revision);
  ensurePublishable(entry.type, revision.body, payload);
  const at = clock();
  const start = payload.publishAt ? isoDate(payload.publishAt) : at;
  const end = payload.expireAt ? isoDate(payload.expireAt) : null;
  requireInput(!end || (end > start && end > at), 'invalid_expiry');
  if (entry.type === 'legal') {
    requireInput(start.slice(0, 10) >= revision.body.effectiveDay, 'before_legal_effective_date');
    requireInput(!end, 'legal_expiry_not_allowed');
  }
  const scheduled = start > at;
  const publication = crypto.randomUUID();
  const event = crypto.randomUUID();
  const details = { revision: revision.id, publication, publishAt: start, expireAt: end };
  const results = await db.batch([
    authorizedChange(db, id, generation, owner, scheduled ? 'schedule' : 'publish', at, event, details),
    retireLegal(db, id, event, at),
    statement(db, 'INSERT INTO publications(id,revision_id,publish_at,expire_at) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM journal WHERE id=?)',
      publication, revision.id, start, end, event),
    statement(db, 'UPDATE entries SET live_publication=CASE WHEN ?=0 THEN ? WHEN (SELECT publish_at FROM publications WHERE id=scheduled_publication)<=? THEN scheduled_publication ELSE live_publication END, scheduled_publication=?, generation=generation+1, updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM journal WHERE id=?)',
      Number(scheduled), publication, at, scheduled ? publication : null, at, id, event),
  ]);
  if (rowCount(results[0]) !== 1) throw conflict();
  return getEntry(db, id);
}
export async function lifecycle(db, owner, id, payload, action) {
  await current(db, id);
  const generation = versionToken(payload?.generation);
  requireInput(payload.confirm === true, 'confirmation_required');
  const event = crypto.randomUUID();
  const at = clock();
  const query = action === 'unarchive'
    ? 'UPDATE entries SET archived=0, generation=generation+1, updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM journal WHERE id=?)'
    : 'UPDATE entries SET archived=?, live_publication=NULL, scheduled_publication=NULL, generation=generation+1, updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM journal WHERE id=?)';
  const values = action === 'unarchive' ? [at,id,event] : [Number(action === 'archive'),at,id,event];
  const result = await db.batch([
    authorizedChange(db, id, generation, owner, action, at, event),
    retireLegal(db, id, event, at),
    statement(db, query, ...values),
  ]);
  if (rowCount(result[0]) !== 1) throw conflict();
  return getEntry(db, id);
}
export async function cancelSchedule(db, owner, id, payload) {
  const entry = await current(db, id);
  const generation = versionToken(payload?.generation);
  if (generation !== entry.generation) throw conflict();
  requireInput(payload.confirm === true, 'confirmation_required');
  const at = clock();
  if (!entry.scheduled_at || entry.scheduled_at <= at) throw new CmsError(409, 'no_pending_schedule');
  const event = crypto.randomUUID();
  const result = await db.batch([
    authorizedChange(db, id, generation, owner, 'cancel_schedule', at, event, {
      publication: entry.scheduled_publication, publishAt: entry.scheduled_at,
    }),
    statement(db, 'UPDATE entries SET scheduled_publication=NULL, generation=generation+1, updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM journal WHERE id=?)',
      at, id, event),
  ]);
  if (rowCount(result[0]) !== 1) throw conflict();
  return getEntry(db, id);
}
export async function listJournal(db) {
  return rows(db, 'SELECT id,entry_id,action,actor,at,details FROM journal ORDER BY at DESC,id LIMIT ?', batchLimit);
}
export async function destinations(db) {
  return row(db, 'SELECT open_path AS open, install_path AS install, generation FROM destinations WHERE id=1');
}
export async function setDestinations(db, owner, generation, open, install) {
  const event = crypto.randomUUID();
  const at = clock();
  const result = await db.batch([
    statement(db, 'INSERT INTO journal (id,action,actor,at,details) SELECT ?,?,?,?,? FROM destinations WHERE id=1 AND generation=?',
      event, 'update_destinations', owner, at, json({ open, install }), generation),
    statement(db, 'UPDATE destinations SET open_path=?, install_path=?, generation=generation+1 WHERE id=1 AND EXISTS(SELECT 1 FROM journal WHERE id=?)',
      open, install, event),
  ]);
  if (rowCount(result[0]) !== 1) throw conflict();
  return destinations(db);
}

function publicEntry(item) {
  const body = JSON.parse(item.body);
  const { locales, version, effectiveDay, availability, platforms, category, placement, featured } = body;
  return { type: item.type, slug: item.slug, locales, version, effectiveDay, availability, platforms,
    category, placement, featured, publishedAt: item.publish_at };
}
export async function publishedContent(db, now = clock()) {
  const found = await rows(db,
    'SELECT entry.type,entry.slug,revision.body,publication.publish_at ' + projection + ' WHERE ' + effective +
    " AND (entry.type!='feature' OR json_extract(revision.body,'$.availability')!='retired')" +
    " ORDER BY coalesce(json_extract(revision.body,'$.priority'), 0) DESC, json_extract(revision.body,'$.featured') DESC, json_extract(revision.body,'$.position'), entry.slug LIMIT 100",
    now);
  const links = await destinations(db);
  return { entries: found.map(publicEntry), links: { open: links.open, install: links.install } };
}
export async function publicLegalHistory(db, slug, now = clock()) {
  const versions = await rows(db,
    "SELECT DISTINCT p.id, e.type,e.slug,p.publish_at,r.body FROM entries e JOIN publications p ON (p.id=e.live_publication OR p.id=e.scheduled_publication OR p.id IN (SELECT publication_id FROM legal_history WHERE entry_id=e.id)) JOIN revisions r ON r.id=p.revision_id WHERE e.type='legal' AND e.slug=? AND p.publish_at<=? AND json_extract(r.body,'$.visible')=1 ORDER BY p.publish_at DESC,p.id LIMIT 20",
    slug, now);
  return versions.map(publicEntry).map(entry => ({
    ...entry,
    locales: Object.fromEntries(Object.entries(entry.locales).map(([locale, copy]) =>
      [locale,{ ...copy, blocks: copy.blocks.filter(block => block.kind !== 'image') }])),
  }));
}
export async function publishedMedia(db, id, now = clock()) {
  const present = await row(db,
    'SELECT 1 AS is_public ' + projection + ' JOIN revision_media linked ON linked.revision_id=revision.id WHERE ' +
    effective + " AND (entry.type!='feature' OR json_extract(revision.body,'$.availability')!='retired') AND linked.media_id=?2 LIMIT 1", now, id);
  return present ? getMedia(db, id) : null;
}
export async function listMedia(db) {
  return rows(db, 'SELECT id,mime,width,height,created_at,length(bytes) AS size FROM media ORDER BY created_at DESC LIMIT ?', batchLimit);
}
export async function getMedia(db, id) {
  return row(db, 'SELECT * FROM media WHERE id=?', id);
}
export async function saveMedia(db, owner, data) {
  const at = clock();
  const event = crypto.randomUUID();
  const results = await db.batch([
    statement(db, "INSERT OR IGNORE INTO media(id,mime,width,height,bytes,created_at) SELECT ?, 'image/png', ?, ?, ?, ? WHERE (SELECT coalesce(sum(length(bytes)),0) FROM media)+?<=33554432",
      data.id, data.width, data.height, data.bytes, at, data.bytes.byteLength),
    statement(db, 'INSERT INTO journal(id,action,actor,at,details) SELECT ?,?,?,?,? WHERE changes()=1',
      event, 'upload_media', owner, at, json({ mediaId: data.id })),
  ]);
  if (!rowCount(results[0]) && !await getMedia(db, data.id)) throw new CmsError(409, 'media_quota');
  return { id: data.id, width: data.width, height: data.height };
}

const backupQueries = Object.freeze({
  entries: 'SELECT * FROM entries WHERE id>? ORDER BY id LIMIT 41',
  revisions: 'SELECT * FROM revisions WHERE id>? ORDER BY id LIMIT 41',
  publications: 'SELECT * FROM publications WHERE id>? ORDER BY id LIMIT 41',
  media: 'SELECT id,mime,width,height,created_at FROM media WHERE id>? ORDER BY id LIMIT 41',
  journal: 'SELECT * FROM journal WHERE id>? ORDER BY id LIMIT 41',
  legal_history: 'SELECT publication_id AS id,publication_id,entry_id FROM legal_history WHERE publication_id>? ORDER BY publication_id LIMIT 41',
  destinations: "SELECT * FROM destinations WHERE id=1 AND ?=''",
});
export function backupState(db) {
  return row(db, 'SELECT count(*) AS changes FROM journal');
}
export async function backupPage(db, table, after) {
  if (!Object.hasOwn(backupQueries, table) || !/^[-0-9a-f]{0,64}$/.test(after)) throw missing();
  const records = await rows(db, backupQueries[table], after);
  const page = records.slice(0, 40);
  return { schema: 1, table, records: page, next: records.length > page.length ? String(page.at(-1).id) : null };
}
