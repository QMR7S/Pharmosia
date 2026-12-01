import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { deflateSync } from 'node:zlib';
import { ownerIdentity } from '../cms/identity.mjs';
import { inspectPng } from '../cms/png.mjs';
import { fetchAdmin, fetchPublished } from '../cms/worker.mjs';
import * as store from '../cms/store.mjs';

import { sqliteD1 } from './prism-cms-fixtures.mjs';

function fixture() {
  const database = new DatabaseSync(':memory:');
  database.exec(readFileSync(new URL('../cms/migrations/0001_prism.sql', import.meta.url), 'utf8'));
  return { database, db: sqliteD1(database) };
}
const content = title => ({
  locales: {
    ar: { title: 'دليل التثبيت', blocks: [{ kind: 'text', text: 'تعليمات تثبيت التطبيق.' }] },
    en: { title, blocks: [{ kind: 'text', text: 'Install the app from your browser.' }] },
  },
});
const owner = 'owner-fixture';
const interval = (offset, start = Date.now()) => new Date(start + offset).toISOString();
const headers = { origin: 'https://admin.example.test', 'Content-Type': 'application/json' };

test('D1 schema with SQLite: private drafts, immutable history, revision conflicts, scheduling, expiry and restore', async () => {
  const { database, db } = fixture();
  const added = await store.createEntry(db, owner, { type: 'guide', slug: 'install', body: content('First') });
  const id = added.entry.id;
  assert.equal(added.entry.generation, 1);
  assert.deepEqual((await store.publishedContent(db)).entries, []);
  const first = await store.publishEntry(db, owner, id, { generation: 1, confirm: true }, false);
  assert.equal(first.entry.generation, 2);
  assert.equal((await store.publishedContent(db)).entries[0].locales.en.title, 'First');
  const results = await Promise.allSettled([
    store.editDraft(db, owner, id, { generation: 2, body: content('Second') }),
    store.editDraft(db, owner, id, { generation: 2, body: content('Concurrent') }),
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(results.find(result => result.status === 'rejected').reason.status, 409);
  assert.equal(database.prepare('SELECT count(*) AS amount FROM revisions').get().amount, 2);
  assert.equal((await store.publishedContent(db)).entries[0].locales.en.title, 'First');
  const changed = await store.getEntry(db, id);
  const title = changed.draft.body.locales.en.title;
  const now = Date.now();
  await store.publishEntry(db, owner, id, {
    generation: 3, confirm: true, publishAt: interval(600000, now), expireAt: interval(1200000, now),
  }, false);
  assert.equal((await store.publishedContent(db, interval(300000, now))).entries[0].locales.en.title, 'First');
  assert.equal((await store.publishedContent(db, interval(900000, now))).entries[0].locales.en.title, title);
  assert.deepEqual((await store.publishedContent(db, interval(1200000, now))).entries, []);
  await store.lifecycle(db, owner, id, { generation: 4, confirm: true }, 'archive');
  await store.lifecycle(db, owner, id, { generation: 5, confirm: true }, 'unarchive');
  const restored = await store.editDraft(db, owner, id, { generation: 6, revision: added.draft.id }, true);
  assert.notEqual(restored.draft.id, added.draft.id);
  assert.equal(restored.draft.body.locales.en.title, 'First');
  assert.equal((await store.publishedContent(db)).entries.length, 0);
  assert.equal((await store.listJournal(db)).length, 7);
  assert.throws(() => database.exec("UPDATE revisions SET author='other'"), /immutable/);
  assert.deepEqual(database.prepare('PRAGMA foreign_key_check').all(), []);
  database.close();
});

test('Canceling a pending schedule preserves the published revision and records the cancelled publication', async t => {
  const { database, db } = fixture();
  t.after(() => database.close());
  const now = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now });
  const draft = await store.createEntry(db, owner, { type: 'guide', slug: 'schedule', body: content('Live') });
  const id = draft.entry.id;
  const live = await store.publishEntry(db, owner, id, { generation: 1, confirm: true }, false);
  await store.editDraft(db, owner, id, { generation: 2, body: content('Pending') });
  const publishAt = interval(600000, now);
  const scheduled = await store.publishEntry(db, owner, id, { generation: 3, confirm: true, publishAt }, false);
  assert.equal((await store.listEntries(db))[0].scheduled_at, publishAt);
  await assert.rejects(store.cancelSchedule(db, owner, id, { generation: 3, confirm: true }), /revision_conflict/);
  await assert.rejects(store.cancelSchedule(db, owner, id, { generation: 4 }), /confirmation_required/);
  const cancelled = await store.cancelSchedule(db, owner, id, { generation: 4, confirm: true });
  assert.equal(cancelled.entry.live_publication, live.entry.live_publication);
  assert.equal(cancelled.entry.scheduled_at, null);
  assert.equal(cancelled.draft.body.locales.en.title, 'Pending');
  assert.equal((await store.publishedContent(db, publishAt)).entries[0].locales.en.title, 'Live');
  const event = (await store.listJournal(db)).find(item => item.action === 'cancel_schedule');
  assert.deepEqual(JSON.parse(event.details), { publication: scheduled.entry.scheduled_publication, publishAt });
  await store.publishEntry(db, owner, id, { generation: 5, confirm: true, publishAt }, false);
  t.mock.timers.setTime(now + 600000);
  await assert.rejects(store.cancelSchedule(db, owner, id, { generation: 6, confirm: true }), /no_pending_schedule/);
  assert.equal((await store.publishedContent(db)).entries[0].locales.en.title, 'Pending');
});

test('Media is byte-validated and publicly readable only through an effective revision', async () => {
  const { database, db } = fixture();
  const makeChunk = (name, data) => {
    const header = Buffer.concat([Buffer.alloc(4), Buffer.from(name), data, Buffer.alloc(4)]);
    header.writeUInt32BE(data.length);
    let crc = 0xffffffff;
    for (const byte of header.subarray(4, -4)) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    header.writeUInt32BE((crc ^ 0xffffffff) >>> 0, header.length - 4);
    return header;
  };
  const ihdr = Buffer.from([0,0,0,1,0,0,0,1,8,6,0,0,0]);
  const png = Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    makeChunk('IHDR', ihdr), makeChunk('IDAT', deflateSync(Buffer.from([0,45,87,135,255]))),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
  const image = await inspectPng(png);
  assert.equal(image.width, 1);
  await assert.rejects(inspectPng(Buffer.concat([png, Buffer.from('extra')])), /invalid_png/);
  await assert.rejects(inspectPng(Buffer.alloc(524289)), /invalid_png/);
  await store.saveMedia(db, owner, image);
  await store.saveMedia(db, owner, image);
  assert.equal((await store.listMedia(db)).length, 1);
  const publicRequest = new Request('https://site.test/api/prism/media/' + image.id);
  assert.equal((await fetchPublished(publicRequest, { CMS_DB: db })).status, 404);
  const body = content('With image');
  for (const value of Object.values(body.locales)) value.blocks.push({ kind: 'image', mediaId: image.id, alt: 'Install' });
  const added = await store.createEntry(db, owner, { type: 'guide', slug: 'image', body });
  assert.equal((await fetchPublished(publicRequest, { CMS_DB: db })).status, 404);
  await store.publishEntry(db, owner, added.entry.id, { generation: 1, confirm: true }, false);
  const response = await fetchPublished(publicRequest, { CMS_DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), png);
  await store.lifecycle(db, owner, added.entry.id, { generation: 2, confirm: true }, 'archive');
  assert.equal((await fetchPublished(publicRequest, { CMS_DB: db })).status, 404);
  database.close();
});

test('Bilingual and approved legal publishing plus safe links and content-path isolation', async () => {
  const { database, db } = fixture();
  const body = content('Draft');
  body.locales.en.blocks.push({ kind: 'link', url: 'javascript:alert(1)', text: 'bad URL' });
  await assert.rejects(store.createEntry(db, owner, { type: 'guide', slug: 'draft', body }), /unsafe_url/);
  body.locales.en.blocks.pop();
  body.locales.en.title = '';
  const added = await store.createEntry(db, owner, { type: 'guide', slug: 'draft', body });
  await assert.rejects(store.publishEntry(db, owner, added.entry.id, { generation: 1, confirm: true }, false), /bilingual_content_required/);
  const legal = await store.createEntry(db, owner, { type: 'legal', slug: 'terms', body: {
    ...content('Terms'), version: '1.0', effectiveDay: interval(-86400000).slice(0, 10),
  } });
  await assert.rejects(store.publishEntry(db, owner, legal.entry.id, { generation: 1, confirm: true, legalApproved: true }, false), /step_up_required/);
  await assert.rejects(store.publishEntry(db, owner, legal.entry.id, { generation: 1, confirm: true }, true), /legal_approval_required/);
  assert.equal((await fetchPublished(new Request('https://site.test/api/admin/entries'), { CMS_DB: db })).status, 404);
  database.close();
});

test('Cloudflare Access JWT validation, role restriction, step-up, request origin and rate limiting', async t => {
  const { database, db } = fixture();
  const keys = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1,0,1]), hash: 'SHA-256',
  }, true, ['sign','verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', keys.publicKey), kid: 'owner-test-key' };
  const env = {
    CMS_OWNER_AUTH_MODE: 'access',
    ACCESS_ISSUER: 'https://prism-tests.cloudflareaccess.com',
    ACCESS_AUDIENCE: 'test-application-ordinary',
    ACCESS_CRITICAL_AUDIENCE: 'test-application-critical',
    CMS_OWNER_EMAIL: 'owner@example.test',
    CMS_ADMIN_ORIGIN: 'https://admin.example.test',
    CMS_DB: db,
    CMS_RATE_LIMIT: { limit: async () => ({ success: true }) },
  };
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, env.ACCESS_ISSUER + '/cdn-cgi/access/certs');
    return Response.json({ keys: [jwk] });
  });
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  async function req(path, claims = {}, options = {}) {
    const now = Math.floor(Date.now() / 1000);
    const tokenBody = [encode({ alg: 'RS256', kid: jwk.kid }),
      encode({ iss: env.ACCESS_ISSUER, aud: [env.ACCESS_AUDIENCE], type: 'app',
        sub: 'account-fixture', exp: now + 600, iat: now, email: env.CMS_OWNER_EMAIL, ...claims })].join('.');
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, Buffer.from(tokenBody));
    const token = tokenBody + '.' + Buffer.from(signature).toString('base64url');
    return new Request(env.CMS_ADMIN_ORIGIN + path, { ...options, headers: { ...options.headers, 'CF-Access-Jwt-Assertion': token } });
  }
  assert.equal((await fetchAdmin(new Request(env.CMS_ADMIN_ORIGIN + '/api/admin/entries'), env)).status, 403);
  const allowed = await req('/api/admin/entries');
  assert.equal((await fetchAdmin(allowed, env)).status, 200);
  assert.equal((await fetchAdmin(allowed, { ...env, CMS_RATE_LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal((await fetchAdmin(await req('/api/admin/session', { email: 'student@example.test' }), env)).status, 403);
  assert.equal((await fetchAdmin(await req('/api/admin/session', { exp: 1 }), env)).status, 403);
  assert.equal(await ownerIdentity(allowed, env, true), null);
  const critical = await req('/api/admin/critical/destinations', { aud: [env.ACCESS_CRITICAL_AUDIENCE] }, {
    method: 'POST', headers, body: JSON.stringify({ open: '/app/', install: '/help/#install-help', generation: 0, confirm: true }),
  });
  assert.equal((await fetchAdmin(critical, env)).status, 200);
  const cross = await req('/api/admin/entries', {}, {
    method: 'POST', body: '{}', headers: { ...headers, origin: 'https://other.example.test' },
  });
  assert.equal((await fetchAdmin(cross, env)).status, 403);
  const preview = await fetchAdmin(await req('/api/admin/audit'), env);
  assert.match(preview.headers.get('cache-control'), /no-store/);
  assert.equal(preview.headers.get('x-robots-tag'), 'noindex, nofollow');
  database.close();
});

test('CMS backup restores into a fresh isolated database and preserves revisions and current effective content', async () => {
  const { restoreSnapshot } = await import('../scripts/restore-prism-cms.mjs');
  const { database, db } = fixture();
  const added = await store.createEntry(db,owner,{ type:'guide',slug:'recovery',body:content('Recovery entry') });
  await store.publishEntry(db,owner,added.entry.id,{ generation:1,confirm:true },false);
  await store.editDraft(db,owner,added.entry.id,{ generation:2,body:content('Private later revision') });
  const tables = {};
  assert.equal((await store.backupState(db)).changes, 3);
  for (const table of ['entries','revisions','publications','media','journal','legal_history','destinations']) {
    tables[table] = (await store.backupPage(db, table, '')).records;
  }
  const recovered = new DatabaseSync(':memory:');
  await restoreSnapshot(structuredClone(tables), recovered);
  const newStore = sqliteD1(recovered);
  assert.deepEqual(await store.publishedContent(newStore), await store.publishedContent(db));
  assert.equal((await store.getEntry(newStore,added.entry.id)).draft.body.locales.en.title, 'Private later revision');
  assert.equal((await store.listJournal(newStore)).length, 3);
  const invalid = new DatabaseSync(':memory:');
  const damaged = structuredClone(tables);
  damaged.entries[0].draft_revision = 'unknown';
  await assert.rejects(restoreSnapshot(damaged, invalid), /Foreign key/);
  recovered.close();
  invalid.close();
  database.close();
});

test('Public Worker binding forwards credential-free exact reads only within preview and returns safe fallbacks', async () => {
  const { default: worker } = await import('../src/worker.mjs');
  const origin = 'https://public.example.test';
  const env = { PREVIEW_MODE:'true', PUBLIC_ORIGIN:origin };
  const path = '/api/prism/content';
  const { database, db } = fixture();
  const added = await store.createEntry(db,owner,{type:'guide',slug:'real',body:content('Real published guide')});
  await store.publishEntry(db,owner,added.entry.id,{generation:1,confirm:true},false);
  let forwarded = 0;
  const bound = { ...env, PRISM_PUBLISHED:{ fetch:request => {
    forwarded++;
    assert.equal(request.headers.get('cookie'),null);
    assert.equal(request.headers.get('authorization'),null);
    return fetchPublished(request,{ CMS_DB:db });
  } } };
  const result = await worker.fetch(new Request(origin+path,{headers:{cookie:'private',authorization:'private'}}),bound);
  assert.equal(result.status,200);
  assert.equal((await result.json()).entries[0].locales.en.title,'Real published guide');
  assert.equal(result.headers.get('cache-control'),'no-store');
  assert.equal((await worker.fetch(new Request(origin+path,{ method:'POST' }),bound)).status,405);
  assert.equal((await worker.fetch(new Request(origin+path),{ ...bound,PREVIEW_MODE:'false' })).status,404);
  assert.equal((await worker.fetch(new Request('https://other.example.test'+path),bound)).status,404);
  assert.equal(forwarded,1);
  assert.deepEqual(await (await worker.fetch(new Request(origin+path),env)).json(),{entries:[]});
  database.close();
});

test('Legal version history preserves replaced public versions and excludes canceled schedules', async () => {
  const { database,db } = fixture();
  const day = interval(-86400000).slice(0,10);
  const added = await store.createEntry(db,owner,{type:'legal',slug:'terms',body:{...content('First'),version:'1',effectiveDay:day}});
  const id = added.entry.id;
  const prior = interval(-3600000);
  await store.publishEntry(db,owner,id,{generation:1,confirm:true,legalApproved:true,publishAt:prior},true);
  await store.editDraft(db,owner,id,{generation:2,body:{...content('Canceled'),version:'2',effectiveDay:day}});
  await store.publishEntry(db,owner,id,{generation:3,confirm:true,legalApproved:true,publishAt:interval(300000)},true);
  await store.editDraft(db,owner,id,{generation:4,body:{...content('Replacement'),version:'3',effectiveDay:day}});
  await store.publishEntry(db,owner,id,{generation:5,confirm:true,legalApproved:true},true);
  const response = await fetchPublished(new Request('https://site.test/api/prism/legal/terms'),{CMS_DB:db});
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).versions.map(version=>version.version),['3','1']);
  assert.deepEqual((await store.publicLegalHistory(db,'terms',interval(600000))).map(version=>version.version),['3','1']);
  database.close();
});
