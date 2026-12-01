import { loginOwner } from './owner-login.mjs';
import { revokeSession, sessionIdentity } from './owner-session.mjs';
import { resetOwnerFactor } from './owner-recovery.mjs';

const paths = new Set(['/api/owner/login', '/api/owner/logout', '/api/owner/reauth',
  '/api/owner/recovery/start', '/api/owner/recovery/finish']);
const headers = {
  'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
};
function reply(status, body, extra) {
  return Response.json(body, { status, headers: { ...headers, ...extra } });
}
async function boundedBody(request) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(4096);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally { reader.releaseLock(); }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch { return null; }
}

export async function ownerAuthRoute(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!paths.has(path)) return null;
  if (env.CMS_OWNER_AUTH_MODE !== 'independent' || !env.CMS_DB || url.protocol !== 'https:' ||
      url.origin !== env.CMS_ADMIN_ORIGIN) return reply(403, { error: 'access_denied' });
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' }, { Allow: 'POST' });
  if (request.headers.get('origin') !== url.origin) return reply(403, { error: 'origin_denied' });

  try {
    if (path === '/api/owner/logout') return reply(200, { ok: true }, { 'Set-Cookie': await revokeSession(request, env.CMS_DB) });
    const address = request.headers.get('CF-Connecting-IP') || 'local';
    const rate = await env.CMS_RATE_LIMIT.limit({ key: 'owner-auth:' + address });
    if (!rate.success) return reply(429, { error: 'rate_limited' }, { 'Retry-After': '60' });
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply(415, { error: 'invalid_content_type' });
    }
    const input = await boundedBody(request);
    if (!input) return reply(400, { error: 'invalid_body' });
    if (path.startsWith('/api/owner/recovery/')) {
      const result = await resetOwnerFactor(env, input, path.endsWith('/finish'));
      return result ? reply(200, result) : reply(403, { error: 'login_denied' });
    }
    const stepUp = path === '/api/owner/reauth';
    const prior = stepUp ? await sessionIdentity(request, env) : null;
    if (stepUp && !prior) return reply(403, { error: 'access_denied' });
    const cookie = await loginOwner(env, input, prior);
    return cookie ? reply(200, { ok: true }, { 'Set-Cookie': cookie }) : reply(403, { error: 'login_denied' });
  } catch { return reply(503, { error: 'service_unavailable' }); }
}
