import { CmsError, destinationPaths, HEX_ID, requireInput, versionToken } from './content.mjs';
import { ownerIdentity } from './identity.mjs';
import { ownerConfigured, sessionIdentity } from './owner-session.mjs';
import { ownerAuthRoute } from './owner-auth-routes.mjs';
import { inspectPng, PNG_LIMIT } from './png.mjs';
import * as store from './store.mjs';

const readMethod = method => method === 'GET' || method === 'HEAD';
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const publicHeaders = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff' };
function json(value, status = 200, headers = privateHeaders) {
  return Response.json(value, { status, headers });
}
function errorResponse(error, headers = privateHeaders) {
  if (error instanceof CmsError) return json({ error: error.code }, error.status,
    error.status === 429 ? { ...headers, 'Retry-After': '60' } : headers);
  console.error(JSON.stringify({ component: 'prism-cms', event: 'request_failed' }));
  return json({ error: 'service_unavailable' }, 503, headers);
}
async function bodyBytes(request, mime, max) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > max)) throw new CmsError(413, 'body_too_large');
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== mime) throw new CmsError(415, 'content_type_rejected');
  if (!request.body) throw new CmsError(400, 'invalid_body');
  const chunks = [];
  let size = 0;
  const reader = request.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        throw new CmsError(413, 'body_too_large');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}
async function bodyJson(request) {
  const bytes = await bodyBytes(request, 'application/json', 131072);
  try {
    const result = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!result || typeof result !== 'object' || Array.isArray(result)) throw new Error();
    return result;
  } catch { throw new CmsError(400, 'invalid_json'); }
}
function imageResponse(row, headers, head = false) {
  if (!row) throw new CmsError(404, 'not_found');
  const bytes = row.bytes instanceof ArrayBuffer ? row.bytes : new Uint8Array(row.bytes);
  return new Response(head ? null : bytes, {
    headers: { ...headers, 'Content-Type': 'image/png', 'Content-Length': String(bytes.byteLength) },
  });
}

async function adminApi(request, url, env, owner) {
  const db = env.CMS_DB;
  const path = url.pathname;
  const method = request.method;
  const read = readMethod(method);
  const critical = path.startsWith('/api/admin/critical/');
  if (method === 'GET' && path === '/api/admin/session') return json({ owner: owner.email, role: 'owner',
    authMode: env.CMS_OWNER_AUTH_MODE });
  if (method === 'GET' && path === '/api/admin/entries') return json(await store.listEntries(db));
  if (method === 'GET' && path === '/api/admin/audit') return json(await store.listJournal(db));
  if (method === 'GET' && path === '/api/admin/destinations') return json(await store.destinations(db));
  if (method === 'GET' && path === '/api/admin/media') return json(await store.listMedia(db));
  if (method === 'GET' && path === '/api/admin/critical/session') return json({ ready: true });
  const image = /^\/api\/admin\/media\/([a-f0-9]{64})$/.exec(path);
  if (read && image) return imageResponse(await store.getMedia(db, image[1]), privateHeaders, method === 'HEAD');
  if (method === 'GET' && path === '/api/admin/backup-state') return json(await store.backupState(db));
  const backup = /^\/api\/admin\/backup\/([a-z_]+)$/.exec(path);
  if (method === 'GET' && backup) return json(await store.backupPage(db, backup[1], url.searchParams.get('after') ?? ''));
  if (method === 'POST' && path === '/api/admin/media') {
    const input = await bodyBytes(request, 'image/png', PNG_LIMIT);
    return json(await store.saveMedia(db, owner.id, await inspectPng(input)), 201);
  }
  if (method === 'POST' && path === '/api/admin/entries') return json(await store.createEntry(db, owner.id, await bodyJson(request)), 201);
  if (method === 'POST' && path === '/api/admin/critical/destinations') {
    const body = await bodyJson(request);
    requireInput(body.confirm === true, 'confirmation_required');
    return json(await store.setDestinations(db, owner.id, versionToken(body.generation), ...destinationPaths(body)));
  }
  const entry = /^\/api\/admin\/(?:critical\/)?entries\/([a-f0-9-]+)(?:\/(draft|restore|publish|archive|unarchive|unpublish|cancel-schedule|revisions)(?:\/([a-f0-9-]+))?)?$/.exec(path);
  if (!entry) throw new CmsError(404, 'not_found');
  const [, id, action, revision] = entry;
  if (method === 'GET' && !action) return json(await store.getEntry(db, id));
  if (method === 'GET' && action === 'revisions' && revision) return json(await store.getRevision(db, id, revision));
  if (method !== 'POST' || !action || revision) throw new CmsError(405, 'method_not_allowed');
  const info = await bodyJson(request);
  if (action === 'draft' || action === 'restore') return json(await store.editDraft(db, owner.id, id, info, action === 'restore'));
  if (action === 'publish') return json(await store.publishEntry(db, owner.id, id, info, critical));
  if (['archive','unarchive','unpublish','cancel-schedule'].includes(action)) {
    if ((await store.getEntry(db, id)).entry.type === 'legal' && !critical) throw new CmsError(403, 'step_up_required');
    if (action === 'cancel-schedule') return json(await store.cancelSchedule(db, owner.id, id, info));
    return json(await store.lifecycle(db, owner.id, id, info, action));
  }
  throw new CmsError(405, 'method_not_allowed');
}

export async function fetchAdmin(request, env) {
  try {
    const url = new URL(request.url);
    const api = url.pathname.startsWith('/api/');
    const critical = url.pathname.startsWith('/api/admin/critical/');
    if (url.origin !== env.CMS_ADMIN_ORIGIN || !env.CMS_DB) throw new CmsError(403, 'access_denied');
    const mode = env.CMS_OWNER_AUTH_MODE;
    if (mode !== 'access' && mode !== 'independent') throw new CmsError(403, 'access_denied');
    if (mode === 'independent') {
      if (url.protocol !== 'https:') throw new CmsError(403, 'access_denied');
      if (!ownerConfigured(env)) throw new CmsError(503, 'service_unavailable');
      const auth = await ownerAuthRoute(request, env);
      if (auth) return auth;
    }
    const owner = mode === 'independent' ? await sessionIdentity(request, env, critical) : await ownerIdentity(request, env, critical);
    if (!owner) {
      if (mode === 'independent' && critical && await sessionIdentity(request, env)) {
        throw new CmsError(403, 'step_up_required');
      }
      if (mode === 'independent' && readMethod(request.method) && env.CMS_ASSETS) {
        const allowed = ['/owner-login.html','/owner-login.css','/owner-login.mjs'];
        if (allowed.includes(url.pathname)) {
          const asset = await env.CMS_ASSETS.fetch(request);
          const response = new Response(asset.body, asset);
          for (const [name,value] of Object.entries(privateHeaders)) response.headers.set(name,value);
          return response;
        }
        if (url.pathname === '/') return new Response(null,{status:303,headers:{...privateHeaders,Location:'/owner-login.html'}});
      }
      throw new CmsError(403, 'access_denied');
    }
    if (!readMethod(request.method) && request.headers.get('origin') !== url.origin) throw new CmsError(403, 'origin_denied');
    if (api) {
      const rate = await env.CMS_RATE_LIMIT.limit({ key: owner.id + (readMethod(request.method) ? ':read' : ':write') });
      if (!rate.success) throw new CmsError(429, 'rate_limited');
      return await adminApi(request, url, env, owner);
    }
    if (!readMethod(request.method) || !env.CMS_ASSETS) throw new CmsError(404, 'not_found');
    const assetRequest = url.pathname === '/' ? new Request(new URL('/index.html', url), request) : request;
    const asset = await env.CMS_ASSETS.fetch(assetRequest);
    const response = new Response(asset.body, asset);
    for (const [name,value] of Object.entries(privateHeaders)) response.headers.set(name,value);
    return response;
  } catch (error) { return errorResponse(error); }
}

export async function fetchPublished(request, env) {
  try {
    const url = new URL(request.url);
    if (!env.CMS_DB || !readMethod(request.method)) throw new CmsError(404, 'not_found');
    if (url.pathname === '/api/prism/content') {
      const data = await store.publishedContent(env.CMS_DB);
      // Public content must never disclose the owner-only administration destination.
      return request.method === 'HEAD' ? new Response(null, { headers:publicHeaders }) : json(data, 200, publicHeaders);
    }
    const legal = /^\/api\/prism\/legal\/([a-z0-9-]{1,63})$/.exec(url.pathname);
    if (legal) {
      const versions = await store.publicLegalHistory(env.CMS_DB, legal[1]);
      if (!versions.length) throw new CmsError(404, 'not_found');
      return request.method === 'HEAD' ? new Response(null, { headers:publicHeaders })
        : json({ versions }, 200, publicHeaders);
    }
    const match = /^\/api\/prism\/media\/([^/]+)$/.exec(url.pathname);
    if (!match || !HEX_ID.test(match[1])) throw new CmsError(404, 'not_found');
    return imageResponse(await store.publishedMedia(env.CMS_DB, match[1]), publicHeaders, request.method === 'HEAD');
  } catch (error) { return errorResponse(error, publicHeaders); }
}
