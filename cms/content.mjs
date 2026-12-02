export const CONTENT_TYPES = new Set(['feature','release','announcement','guide','faq','legal','roadmap']);
const paths = new Set(['/', '/about/', '/help/', '/install/', '/privacy/', '/terms/',
  '/subscriptions/', '/instructor-policy/', '/content-policy/', '/contact/', '/accessibility/', '/app/']);
const approvedSocial = new Map([
  ['t.me', new Set(['/Pharmosia','/Farmosia'])],
  ['www.instagram.com', new Set(['/Pharmosia.iq/'])],
  ['www.youtube.com', new Set(['/@Pharmosia'])],
]);
const icons = new Set(['features','updates','announcements','guides','help','terms','privacy','roadmap',
  'admin','overview','editor','media','preview','settings','permissions','audit','publishing','scheduler']);
export const HEX_ID = /^[a-f0-9]{64}$/;
export const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const slug = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const day = /^\d{4}-\d\d-\d\d$/;
const allowedColors = new Set(['violet','cyan','amber','emerald','rose']);

export class CmsError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
export function requireInput(ok, code = 'invalid_input') {
  if (!ok) throw new CmsError(422, code);
}
export function text(value, max, optional = false) {
  requireInput(typeof value === 'string' && value.length <= max && !/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(value));
  value = value.trim();
  requireInput(optional || value.length > 0);
  return value;
}
function hasCalendarDay(value) {
  const millis = Date.parse(value + 'T00:00:00.000Z');
  return Number.isFinite(millis) && new Date(millis).toISOString().slice(0, 10) === value;
}
export function isoDate(value) {
  requireInput(typeof value === 'string' && iso.test(value) && !Number.isNaN(Date.parse(value))
    && new Date(value).toISOString() === value, 'invalid_utc_date');
  return value;
}
export function entryKey(value) {
  requireInput(CONTENT_TYPES.has(value?.type) && typeof value.slug === 'string' && slug.test(value.slug));
  return [value.type, value.slug];
}
export function versionToken(value) {
  requireInput(Number.isSafeInteger(value) && value >= 0);
  return value;
}
function approvedLink(value, video = false) {
  const raw = text(value, 500);
  requireInput(!/[\\\s%]/u.test(raw), 'unsafe_url');
  if (raw.startsWith('/') && !raw.startsWith('//') && !video) {
    const url = new URL(raw, 'https://pharmosia.invalid');
    requireInput(paths.has(url.pathname) && !url.search && /^#[\w-]*$|^$/u.test(url.hash), 'unsafe_url');
    return url.pathname + url.hash;
  }
  let url;
  try { url = new URL(raw); } catch { requireInput(false, 'unsafe_url'); }
  requireInput(url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash, 'unsafe_url');
  if (url.hostname === 'youtu.be') {
    requireInput(/^\/[A-Za-z0-9_-]{11}$/.test(url.pathname) && !url.search, 'unsafe_url');
  } else if (url.hostname === 'www.youtube.com' && url.pathname === '/watch') {
    requireInput([...url.searchParams.keys()].join() === 'v' && /^[A-Za-z0-9_-]{11}$/.test(url.searchParams.get('v')), 'unsafe_url');
  } else {
    requireInput(!video && !url.search && approvedSocial.get(url.hostname)?.has(url.pathname), 'unsafe_url');
  }
  return url.href;
}
function blockValue(block) {
  const kind = block?.kind;
  if (['heading','text','notice'].includes(kind)) {
    const entry = { kind, text: text(block.text, kind === 'heading' ? 160 : 3000) };
    if (kind === 'notice' && allowedColors.has(block.color)) entry.color = block.color;
    return entry;
  }
  if (['link','button','video'].includes(kind)) return { kind, text: text(block.text, 160), url: approvedLink(block.url, kind === 'video') };
  if (kind === 'card') return { kind, title: text(block.title, 160), text: text(block.text, 2000) };
  if (kind === 'list') {
    requireInput(Array.isArray(block.items) && block.items.length > 0 && block.items.length <= 16);
    return { kind, items: block.items.map(item => text(item, 400)) };
  }
  if (kind === 'icon') {
    requireInput(icons.has(block.name));
    return { kind, name: block.name };
  }
  requireInput(kind === 'image' && typeof block.mediaId === 'string' && HEX_ID.test(block.mediaId), 'invalid_block');
  return { kind, mediaId: block.mediaId, alt: text(block.alt, 240) };
}
export function revisionBody(type, input) {
  requireInput(input && typeof input === 'object' && input.locales && typeof input.locales === 'object');
  const locales = Object.fromEntries(['ar', 'en'].map(language => {
    const value = input.locales[language];
    requireInput(value && Array.isArray(value.blocks) && value.blocks.length <= 24, 'invalid_blocks');
    return [language, {
      title: text(value.title, 160, true),
      summary: text(value.summary ?? '', 350, true),
      blocks: value.blocks.map(blockValue),
    }];
  }));
  const position = input.position ?? 0;
  requireInput(Number.isSafeInteger(position) && position >= 0 && position <= 10000);
  const out = { locales, position, featured: input.featured === true, visible: input.visible !== false };
  if (type === 'feature') {
    requireInput(['available','beta','retired'].includes(input.availability));
    out.availability = input.availability;
    out.evidence = text(input.evidence ?? '', 500, true);
  }
  if (type === 'release' || type === 'legal') {
    out.version = text(input.version ?? '', 64, true);
    out.effectiveDay = text(input.effectiveDay ?? '', 10, true);
    requireInput(!out.effectiveDay || (day.test(out.effectiveDay) && hasCalendarDay(out.effectiveDay)));
  }
  if (type === 'release' || type === 'feature') {
    const platforms = input.platforms ?? [];
    requireInput(Array.isArray(platforms) && platforms.length <= 6 &&
      platforms.every(platform => ['web','android','ios','ipados','windows','macos'].includes(platform)));
    out.platforms = [...new Set(platforms)];
  }
  if (type === 'announcement') {
    requireInput(['news','update','promotion','maintenance'].includes(input.category));
    requireInput(['content','home'].includes(input.placement));
    requireInput(Number.isSafeInteger(input.priority) && input.priority >= 0 && input.priority <= 10);
    Object.assign(out, { category: input.category, placement: input.placement, priority: input.priority });
  }
  return out;
}
export function ensurePublishable(type, body, payload) {
  requireInput(Object.values(body.locales).every(locale => locale.title && locale.blocks.length), 'bilingual_content_required');
  if (type === 'feature') requireInput(body.evidence && payload.verified === true, 'feature_verification_required');
  if (type === 'legal' || type === 'release') requireInput(body.version && body.effectiveDay, 'version_and_date_required');
  if (type === 'legal') requireInput(payload.legalApproved === true, 'legal_approval_required');
}
export function destinationPaths(body) {
  const open = text(body?.open, 24);
  const install = text(body?.install, 24);
  // Only existing app and installation entry points belong to approved destinations.
  requireInput(['/app/'].includes(open) && ['/install/', '/help/#install-help'].includes(install), 'destination_not_allowed');
  return [open, install];
}
