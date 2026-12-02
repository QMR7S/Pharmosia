const decoder = new TextDecoder('utf-8', { fatal: true });
const b64url = /^[A-Za-z0-9_-]+$/;
const teamDomain = /^https:\/\/[a-z0-9][a-z0-9-]{0,62}\.cloudflareaccess\.com$/;
const audience = /^[A-Za-z0-9_-]{20,128}$/;
const email = /^[^\s@]+@[^\s@]+$/;
let cachedKeys;

function bytes(value) {
  if (!b64url.test(value)) throw new Error('Invalid JWT segment');
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0));
}
export function accessConfigured(env) {
  return teamDomain.test(env.ACCESS_ISSUER ?? '') && audience.test(env.ACCESS_AUDIENCE ?? '') &&
    audience.test(env.ACCESS_CRITICAL_AUDIENCE ?? '') && env.ACCESS_AUDIENCE !== env.ACCESS_CRITICAL_AUDIENCE &&
    email.test(env.CMS_OWNER_EMAIL ?? '') && Boolean(env.CMS_RATE_LIMIT);
}
async function keyFor(issuer, kid, fetcher) {
  const now = Date.now();
  if (cachedKeys?.issuer === issuer && cachedKeys.until > now) return cachedKeys.keys.find(key => key.kid === kid);
  const response = await fetcher(issuer + '/cdn-cgi/access/certs', { redirect: 'error', signal: AbortSignal.timeout(4500) });
  if (!response.ok) return null;
  const source = await response.text();
  if (source.length > 65536) return null;
  const keys = JSON.parse(source).keys;
  if (!Array.isArray(keys) || keys.length > 32) return null;
  cachedKeys = { issuer, keys, until: now + 60_000 };
  return keys.find(key => key.kid === kid);
}
export async function ownerIdentity(request, env, critical, fetcher = fetch) {
  if (!accessConfigured(env)) return null;
  const token = request.headers.get('cf-access-jwt-assertion') ?? '';
  if (token.length > 8192) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [header, claims] = parts.slice(0, 2).map(part => JSON.parse(decoder.decode(bytes(part))));
    const expected = critical ? env.ACCESS_CRITICAL_AUDIENCE : env.ACCESS_AUDIENCE;
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !b64url.test(header.kid) ||
        claims.iss !== env.ACCESS_ISSUER || claims.type !== 'app' ||
        !Array.isArray(claims.aud) || !claims.aud.includes(expected) ||
        !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
        !Number.isSafeInteger(claims.iat) || claims.iat > now + 30 ||
        (claims.nbf !== undefined && (!Number.isSafeInteger(claims.nbf) || claims.nbf > now)) ||
        (critical && now - claims.iat > 300) ||
        typeof claims.email !== 'string' || claims.email.toLowerCase() !== env.CMS_OWNER_EMAIL.toLowerCase() ||
        typeof claims.sub !== 'string' || !b64url.test(claims.sub) || claims.sub.length > 128) return null;
    const jwk = await keyFor(env.ACCESS_ISSUER, header.kid, fetcher);
    if (jwk?.kty !== 'RSA') return null;
    const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    if (!await crypto.subtle.verify(algorithm, key, bytes(parts[2]), new TextEncoder().encode(parts.slice(0, 2).join('.')))) return null;
    return { id: claims.sub, email: claims.email };
  } catch {
    return null;
  }
}
