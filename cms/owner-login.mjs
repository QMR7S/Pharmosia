import { verifyPassword, unseal } from './owner-crypto.mjs';
import { matchingStep } from './owner-totp.mjs';
import { OWNER_EMAIL, ownerConfigured, startVerifiedSession } from './owner-session.mjs';

export async function passwordAccepted(env, input) {
  return ownerConfigured(env) && typeof input?.email === 'string' &&
    input.email.trim().toLowerCase() === OWNER_EMAIL && await verifyPassword(input.password, env.CMS_OWNER_PASSWORD_HASH);
}

export async function checkFactorBudget(db, now = Date.now()) {
  const window = Math.floor(now / 300000);
  const attempt = await db.prepare(
    "INSERT INTO owner_auth_attempts(bucket_hash,window_start,attempts) VALUES ('owner-factor',?,1) " +
    'ON CONFLICT(bucket_hash) DO UPDATE SET attempts=CASE WHEN window_start=excluded.window_start THEN attempts+1 ELSE 1 END,' +
    'window_start=excluded.window_start RETURNING attempts',
  ).bind(window).first();
  return Number.isSafeInteger(attempt?.attempts) && attempt.attempts <= 8;
}

export async function loginOwner(env, input, prior = null) {
  if (!await passwordAccepted(env, input) || typeof input.code !== 'string' || !/^\d{6}$/.test(input.code)) return null;
  if (!await checkFactorBudget(env.CMS_DB)) return null;
  const credentials = await env.CMS_DB.prepare('SELECT epoch,sealed_totp FROM owner_auth_credentials WHERE id=1').bind().first();
  if (!credentials || (prior && prior.epoch !== credentials.epoch)) return null;
  const seed = credentials.sealed_totp
    ? await unseal(env.CMS_OWNER_RECOVERY_KEY, 'pharmosia-totp', credentials.sealed_totp)
    : env.CMS_OWNER_TOTP_SECRET;
  if (typeof seed !== 'string') return null;
  const step = await matchingStep(seed, input.code);
  return step === null ? null : startVerifiedSession(env, step, credentials.epoch, prior);
}
