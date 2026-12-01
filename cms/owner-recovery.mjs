import { randomToken, seal, tokenHash, unseal, validToken } from './owner-crypto.mjs';
import { passwordAccepted, checkFactorBudget } from './owner-login.mjs';
import { matchingStep } from './owner-totp.mjs';

const purpose = 'pharmosia-totp-recovery';
export function newTotpSeed() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => alphabet[byte & 31]).join('');
}

export async function generateRecoveryCodes(count = 8) {
  if (!Number.isInteger(count) || count < 1 || count > 10) throw new Error('Invalid recovery count');
  return Promise.all(Array.from({ length: count }, async () => {
    const code = randomToken();
    return { code, hash: await tokenHash(code) };
  }));
}

export async function resetOwnerFactor(env, input, finish) {
  if (!validToken(input?.recovery) || !await passwordAccepted(env, input) || !await checkFactorBudget(env.CMS_DB)) return null;
  const db = env.CMS_DB;
  const hash = await tokenHash(input.recovery);
  const pending = await db.prepare('SELECT c.epoch FROM owner_auth_credentials c CROSS JOIN owner_auth_recovery r ' +
    'WHERE c.id=1 AND r.code_hash=? AND r.used_at IS NULL').bind(hash).first();
  if (!pending) return null;
  const now = Math.floor(Date.now() / 1000);
  const passwordVersion = await tokenHash(env.CMS_OWNER_PASSWORD_HASH);
  if (!finish) {
    const seed = newTotpSeed();
    const challenge = await seal(env.CMS_OWNER_RECOVERY_KEY, purpose, {
      seed, hash, epoch: pending.epoch, passwordVersion, expires: now + 300,
    });
    return { seed, challenge };
  }
  const data = await unseal(env.CMS_OWNER_RECOVERY_KEY, purpose, input.challenge);
  if (!data || data.hash !== hash || data.epoch !== pending.epoch || data.passwordVersion !== passwordVersion ||
      !Number.isSafeInteger(data.expires) || data.expires <= now) return null;
  const step = await matchingStep(data.seed, input.code);
  if (step === null) return null;
  const epoch = crypto.randomUUID();
  const results = await db.batch([
    db.prepare('UPDATE owner_auth_recovery SET used_at=?,recovery_event=? WHERE code_hash=? AND used_at IS NULL ' +
      'AND EXISTS(SELECT 1 FROM owner_auth_credentials WHERE id=1 AND epoch=?)').bind(now, epoch, hash, pending.epoch),
    db.prepare('UPDATE owner_auth_credentials SET epoch=?,sealed_totp=?,last_accepted_step=? WHERE id=1 AND changes()=1')
      .bind(epoch, await seal(env.CMS_OWNER_RECOVERY_KEY, 'pharmosia-totp', data.seed), step),
    db.prepare('UPDATE owner_auth_sessions SET revoked_at=? WHERE revoked_at IS NULL AND EXISTS(' +
      'SELECT 1 FROM owner_auth_credentials WHERE id=1 AND epoch=?)').bind(now, epoch),
  ]);
  if (!results.every(result => result.success)) throw new Error('Recovery write failed');
  return results[1].meta.changes === 1 ? { ok: true } : null;
}
