import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { extname, join, resolve, sep } from 'node:path';
import { sqliteD1 } from './prism-cms-fixtures.mjs';
import { fetchAdmin, fetchPublished } from '../cms/worker.mjs';
import publicWorker from '../src/worker.mjs';

const directory = resolve(process.argv[2]);
const database = new DatabaseSync(':memory:');
database.exec(await readFile(new URL('../cms/migrations/0001_prism.sql',import.meta.url), 'utf8'));
const keys = await crypto.subtle.generateKey({
  name:'RSASSA-PKCS1-v1_5', modulusLength:2048, publicExponent: new Uint8Array([1,0,1]), hash:'SHA-256',
}, true, ['sign','verify']);
const publicKey = { ...await crypto.subtle.exportKey('jwk',keys.publicKey), kid:'studio-ci-key' };
const issuer = 'https://prism-ci.cloudflareaccess.com';
const encoded = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const types = { '.html':'text/html', '.css':'text/css', '.js':'application/javascript',
  '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
const env = {
  CMS_OWNER_AUTH_MODE: 'access',
  CMS_DB: sqliteD1(database),
  ACCESS_ISSUER: issuer,
  ACCESS_AUDIENCE: 'prism-ci-owner-application',
  ACCESS_CRITICAL_AUDIENCE: 'prism-ci-critical-application',
  CMS_OWNER_EMAIL: 'owner@example.test',
  CMS_RATE_LIMIT: { limit: async () => ({ success:true }) },
  CMS_ASSETS: { async fetch(request) {
    const path = new URL(request.url).pathname;
    const target = resolve(join(directory, path === '/' ? 'index.html' : path));
    const mime = types[extname(target)];
    if (!target.startsWith(directory + sep) || !mime) return new Response(null,{status:404});
    try { return new Response(await readFile(target),{headers:{'Content-Type':mime}}); }
    catch { return new Response(null,{status:404}); }
  } },
};
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (target,...options) => target === issuer + '/cdn-cgi/access/certs'
  ? Response.json({ keys:[publicKey] }) : nativeFetch(target,...options);
async function testIdentity(link, cookies) {
  const role = /(?:^|; )prism-ci-identity=(owner|ordinary)(?:;|$)/.exec(cookies ?? '')?.[1];
  if (!role) return null;
  const now = Math.floor(Date.now()/1000);
  const claims = { iss:issuer, type:'app', sub:role + '-test-account', iat:now, exp:now+120,
    email:role==='owner'?env.CMS_OWNER_EMAIL:'ordinary@example.test',
    aud:[link.pathname.startsWith('/api/admin/critical/')?env.ACCESS_CRITICAL_AUDIENCE:env.ACCESS_AUDIENCE] };
  const partial = encoded({ alg:'RS256',kid:publicKey.kid }) + '.' + encoded(claims);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,Buffer.from(partial));
  return partial + '.' + Buffer.from(signature).toString('base64url');
}
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,env.CMS_ADMIN_ORIGIN);
    const headers = new Headers(req.headers);
    headers.delete('cf-access-jwt-assertion');
    const token = await testIdentity(url,req.headers.cookie);
    if (token) headers.set('cf-access-jwt-assertion',token);
    const method = req.method;
    const body = method === 'POST' ? req : undefined;
    const request = new Request(url,{ method,headers,body,...(body && { duplex:'half' }) });
    const result = await fetchAdmin(request,env);
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
});
const publicEnv = {
  PREVIEW_MODE: 'true',
  PRISM_PUBLISHED: { fetch: request => fetchPublished(request, env) },
};
const publicServer = http.createServer(async (req, res) => {
  try {
    const request = new Request(new URL(req.url, publicEnv.PUBLIC_ORIGIN), { method: req.method, headers: req.headers });
    const response = await publicWorker.fetch(request, publicEnv);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end();
  }
});
for (const [listener, bindings, key] of [[server, env, 'CMS_ADMIN_ORIGIN'], [publicServer, publicEnv, 'PUBLIC_ORIGIN']]) {
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  bindings[key] = 'http://127.0.0.1:' + listener.address().port;
}
console.log(JSON.stringify({ origin: env.CMS_ADMIN_ORIGIN, publicOrigin: publicEnv.PUBLIC_ORIGIN }));
