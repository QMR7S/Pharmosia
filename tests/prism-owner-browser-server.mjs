import https from 'node:https';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { fetchAdmin } from '../cms/worker.mjs';
import { tokenHash } from '../cms/owner-crypto.mjs';
import { sqliteD1 } from './prism-cms-fixtures.mjs';

const directory = process.argv[2];
const database = new DatabaseSync(':memory:');
for (const migration of ['0001_prism.sql','0002_owner_auth.sql','0003_owner_credentials.sql']) {
  database.exec(await readFile(new URL('../cms/migrations/' + migration, import.meta.url), 'utf8'));
}
const types = { html:'text/html', css:'text/css', js:'text/javascript', mjs:'text/javascript',
  png:'image/png', svg:'image/svg+xml', woff2:'font/woff2' };
const env = {
  CMS_OWNER_AUTH_MODE: 'independent', CMS_DB: sqliteD1(database),
  CMS_OWNER_PASSWORD_HASH: await tokenHash('1'.repeat(64)), CMS_OWNER_RECOVERY_KEY: '2'.repeat(64),
  CMS_OWNER_TOTP_SECRET: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
  CMS_RATE_LIMIT: { limit: async () => ({ success:true }) },
  CMS_ASSETS: { async fetch(request) {
    const path = new URL(request.url).pathname;
    const filename = path === '/' ? 'index.html' : path.slice(1);
    const mime = types[filename.split('.').at(-1)];
    if (!mime || !/^[a-z0-9/.-]+$/i.test(filename) || filename.includes('..')) return new Response(null,{status:404});
    try { return new Response(await readFile(join(directory, 'assets', filename)), { headers:{'Content-Type':mime} }); }
    catch { return new Response(null,{status:404}); }
  } },
};
const server = https.createServer({ key: await readFile(join(directory,'test.key')),
  cert: await readFile(join(directory,'test.crt')) }, async (req, res) => {
  try {
    const url = new URL(req.url, env.CMS_ADMIN_ORIGIN);
    const body = req.method === 'POST' ? req : undefined;
    const response = await fetchAdmin(new Request(url, { method:req.method, headers:req.headers, body,
      ...(body && { duplex:'half' }) }), env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) { console.error(error); res.writeHead(500).end(); }
});
server.listen(0, '127.0.0.1', () => {
  env.CMS_ADMIN_ORIGIN = 'https://127.0.0.1:' + server.address().port;
  console.log(env.CMS_ADMIN_ORIGIN);
});
