import { randomToken, tokenHash, sessionCookie, validToken } from './owner-crypto.mjs';

export const OWNER_EMAIL = 'supportpharmosia@gmail.com';
export const OWNER_ID = 'pharmosia-owner';
export const SESSION_SECONDS = 3600;
const FRESH_SECONDS = 300;
const expiredCookie = '__Host-pharmosia_owner=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
const seconds = () => Math.floor(Date.now() / 1000);

export function ownerConfigured(env) {
  return env.CMS_OWNER_AUTH_MODE === 'independent' && Boolean(env.CMS_DB && env.CMS_RATE_LIMIT) &&
    validToken(env.CMS_OWNER_PASSWORD_HASH) && validToken(env.CMS_OWNER_RECOVERY_KEY) &&
    /^[A-Z2-7]{32}$/.test(env.CMS_OWNER_TOTP_SECRET ?? '');
}

async function readSessionHash(request) {
  const prefix = '__Host-pharmosia_owner=';
  const cookies = (request.headers.get('cookie') ?? '').split(';').map(part => part.trim());
  const matches = cookies.filter(cookie => cookie.startsWith(prefix));
  const token = matches.length === 1 ? matches[0].slice(prefix.length) : '';
  return validToken(token) ? tokenHash(token) : null;
}

export async function sessionIdentity(request, env, critical = false) {
  const url = new URL(request.url);
  if (!ownerConfigured(env) || url.protocol !== 'https:' || url.origin !== env.CMS_ADMIN_ORIGIN) return null;
  const hash = await readSessionHash(request);
  if (!hash) return null;
  const now = seconds();
  const row = await env.CMS_DB.prepare(
    'SELECT created_at,expires_at,verified_at,credential_epoch FROM owner_auth_sessions s ' +
    'JOIN owner_auth_credentials c ON c.id=1 AND c.epoch=s.credential_epoch ' +
    'WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND s.password_version=?',
  ).bind(hash, now, await tokenHash(env.CMS_OWNER_PASSWORD_HASH)).first();
  if (!row || ![row.created_at,row.expires_at,row.verified_at].every(Number.isSafeInteger) ||
      row.expires_at <= now || row.created_at > now || row.verified_at > now ||
      (critical && (row.verified_at < row.created_at || now - row.verified_at >= FRESH_SECONDS))) return null;
  return { id: OWNER_ID, email: OWNER_EMAIL, hash, createdAt: row.created_at, expiresAt: row.expires_at, epoch: row.credential_epoch };
}

export async function startVerifiedSession(env, step, epoch, prior = null) {
  const db = env.CMS_DB;
  const now = seconds();
  const token = randomToken();
  const hash = await tokenHash(token);
  const version = await tokenHash(env.CMS_OWNER_PASSWORD_HASH);
  const active = prior ? ' AND EXISTS(SELECT 1 FROM owner_auth_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?)' : '';
  const guard = prior ? [prior.hash, now] : [];
  const checks = [
    db.prepare('UPDATE owner_auth_credentials SET last_accepted_step=? WHERE id=1 AND epoch=? AND last_accepted_step<?' + active)
      .bind(step, epoch, step, ...guard),
    db.prepare('INSERT INTO owner_auth_sessions(token_hash,created_at,expires_at,verified_at,credential_epoch,password_version) ' +
      'SELECT ?,?,?,?,?,? WHERE changes()=1').bind(hash, prior?.createdAt ?? now, prior?.expiresAt ?? now + SESSION_SECONDS,
      prior ? now : 0, epoch, version),
  ];
  if (prior) checks.push(db.prepare('UPDATE owner_auth_sessions SET revoked_at=? WHERE token_hash=? AND changes()=1').bind(now, prior.hash));
  const results = await db.batch(checks);
  if (!results.every(result => result.success)) throw new Error('Session write failed');
  return results[1].meta.changes === 1 ? sessionCookie(token, prior ? prior.expiresAt - now : SESSION_SECONDS) : null;
}

export async function revokeSession(request, db) {
  const hash = await readSessionHash(request);
  if (hash) {
    const result = await db.prepare('UPDATE owner_auth_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL').bind(seconds(), hash).run();
    if (!result.success) throw new Error('Session revocation failed');
  }
  return expiredCookie;
}
