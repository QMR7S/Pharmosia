import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fetchAdmin, fetchPublished } from '../cms/worker.mjs';
import { randomToken, tokenHash } from '../cms/owner-crypto.mjs';
import { newTotpSeed } from '../cms/owner-recovery.mjs';
import { totpAt } from '../cms/owner-totp.mjs';
import { sqliteD1 } from './prism-cms-fixtures.mjs';

const origin = 'https://owner.example.test';
const cookie = response => response.headers.get('set-cookie')?.split(';')[0];
async function fixture(t) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  for (const migration of ['0001_prism.sql','0002_owner_auth.sql','0003_owner_credentials.sql']) {
    database.exec(readFileSync(new URL('../cms/migrations/' + migration, import.meta.url), 'utf8'));
  }
  let now = 1760000015000;
  t.mock.timers.enable({ apis: ['Date'], now });
  const password = randomToken();
  const recovery = randomToken();
  database.prepare('INSERT INTO owner_auth_recovery(code_hash) VALUES (?)').run(await tokenHash(recovery));
  const env = {
    CMS_OWNER_AUTH_MODE: 'independent', CMS_ADMIN_ORIGIN: origin, CMS_DB: sqliteD1(database),
    CMS_OWNER_PASSWORD_HASH: await tokenHash(password), CMS_OWNER_RECOVERY_KEY: randomToken(),
    CMS_OWNER_TOTP_SECRET: newTotpSeed(),
    CMS_RATE_LIMIT: { limit: async () => ({ success: true }) },
    CMS_ASSETS: { fetch: async request => new Response(new URL(request.url).pathname) },
  };
  async function send(path, options = {}) {
    const { session, data, method = data ? 'POST' : 'GET', from = origin, host = origin } = options;
    return fetchAdmin(new Request(host + path, { method,
      headers: { origin: from, ...(session && { cookie: session }), 'Content-Type': 'application/json' },
      ...(data && { body: JSON.stringify(data) }),
    }), env);
  }
  const credentials = async (seed = env.CMS_OWNER_TOTP_SECRET) => ({
    email: 'SupportPharmosia@gmail.com', password, code: await totpAt(seed, Math.floor(now / 30000)),
  });
  const advance = ms => t.mock.timers.setTime(now += ms);
  return { env, database, send, credentials, advance, recovery };
}

test('independent login, private assets, TOTP replay, explicit step-up, CSRF, expiry and logout', async t => {
  const { env, database, send, credentials, advance } = await fixture(t);
  const oldMode = env.CMS_OWNER_AUTH_MODE;
  env.CMS_OWNER_AUTH_MODE = 'broken';
  assert.equal((await send('/')).status, 403);
  env.CMS_OWNER_AUTH_MODE = oldMode;
  const guest = await send('/');
  assert.equal(guest.status, 303);
  assert.equal(guest.headers.get('location'), '/owner-login.html');
  assert.match(guest.headers.get('cache-control'), /no-store/);
  assert.equal((await send('/owner-login.mjs')).status, 200);
  assert.equal((await send('/prism-studio.js')).status, 403);
  assert.equal((await send('/api/admin/entries')).status, 403);
  const data = await credentials();
  for (let attempt = 0; attempt < 10; attempt++) {
    assert.equal((await send('/api/owner/login', { data: { ...data, password: randomToken() } })).status, 403);
  }
  assert.equal(database.prepare('SELECT count(*) AS count FROM owner_auth_attempts').get().count, 0);
  assert.equal((await send('/api/owner/login', { data: { ...data, email: 'other@example.test' } })).status, 403);
  assert.equal((await send('/api/owner/login', { data, from: 'https://other.example.test' })).status, 403);
  assert.equal((await send('/api/owner/login', { data, host: 'http://owner.example.test' })).status, 403);
  const pair = await Promise.all([send('/api/owner/login',{ data }), send('/api/owner/login',{ data })]);
  assert.deepEqual(pair.map(response => response.status).sort(), [200,403]);
  const login = pair.find(response => response.ok);
  assert.match(login.headers.get('set-cookie'), /^__Host-.*Secure; HttpOnly; SameSite=Strict; Max-Age=3600$/);
  let session = cookie(login);
  assert.equal(await (await send('/api/admin/session', { session })).json().then(result => result.authMode), 'independent');
  assert.equal((await send('/prism-studio.js', { session })).status, 200);
  assert.equal((await send('/', { session: session + '; ' + session })).status, 303);
  const sensitive = '/api/admin/critical/session';
  assert.equal(await (await send(sensitive, { session })).json().then(result => result.error), 'step_up_required');
  assert.equal((await send('/api/owner/reauth', { data, session })).status, 403);
  advance(30000);
  const verified = await send('/api/owner/reauth', { session, data: await credentials() });
  assert.equal(verified.status, 200);
  assert.equal((await send('/api/admin/session', { session })).status, 403);
  session = cookie(verified);
  assert.equal((await send(sensitive, { session })).status, 200);
  advance(300000);
  assert.equal((await send(sensitive, { session })).status, 403);
  assert.equal((await send('/api/admin/session', { session })).status, 200);
  const logout = await send('/api/owner/logout', { session, method:'POST' });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0$/);
  assert.equal((await send('/api/admin/session', { session })).status, 403);
  const next = await send('/api/owner/login', { data: await credentials() });
  assert.equal(next.status, 200);
  advance(3600000);
  assert.equal((await send('/api/admin/session', { session: cookie(next) })).status, 403);
  const publicData = await fetchPublished(new Request('https://site.test/api/prism/content'), { ...env, CMS_ADMIN_READY: 'true' });
  assert.equal(Object.hasOwn(await publicData.json(), 'adminUrl'), false);
});

test('one-time recovery rotates TOTP atomically, rejects tampering and revokes existing sessions', async t => {
  const { env, database, send, credentials, advance, recovery } = await fixture(t);
  const data = { ...await credentials(), recovery };
  const existing = await send('/api/owner/login', { data });
  assert.equal(existing.status, 200);
  const preparation = await send('/api/owner/recovery/start', { data });
  assert.equal(preparation.status, 200);
  const { seed, challenge } = await preparation.json();
  assert.match(seed, /^[A-Z2-7]{32}$/);
  const updated = { ...await credentials(seed), challenge, recovery };
  assert.equal((await send('/api/owner/recovery/finish', { data: { ...updated, challenge: challenge.slice(0,-2) } })).status, 403);
  const pair = await Promise.all([send('/api/owner/recovery/finish',{ data: updated }), send('/api/owner/recovery/finish',{ data: updated })]);
  assert.deepEqual(pair.map(response => response.status).sort(), [200,403]);
  assert.equal((await send('/api/owner/recovery/start', { data })).status, 403);
  assert.equal((await send('/api/admin/session', { session: cookie(existing) })).status, 403);
  assert.ok(database.prepare('SELECT sealed_totp FROM owner_auth_credentials').get().sealed_totp);
  assert.equal(database.prepare('SELECT count(*) AS count FROM owner_auth_recovery WHERE used_at IS NOT NULL').get().count, 1);
  advance(300000);
  assert.equal((await send('/api/owner/login', { data: await credentials(seed) })).status, 200);
  const signedIn = await send('/api/admin/entries', { session: cookie(existing) });
  assert.equal(signedIn.status, 403);
});

test('edge rate and missing production credentials fail closed', async t => {
  const { env, send, credentials } = await fixture(t);
  const data = await credentials();
  env.CMS_RATE_LIMIT = { limit: async () => ({ success: false }) };
  assert.equal((await send('/api/owner/login', { data })).status, 429);
  delete env.CMS_OWNER_TOTP_SECRET;
  assert.equal((await send('/')).status, 503);
  assert.equal((await send('/api/owner/login', { data })).status, 503);
});
