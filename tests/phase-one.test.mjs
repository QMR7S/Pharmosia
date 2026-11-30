import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../src/worker.mjs';

const origin = 'https://pharmosia.example';
const request = path => new Request(origin + path);

test('Phase one app, manifest, icons and fonts work without a native assets binding', async () => {
 const env = {PREVIEW_MODE:'true'};
 const home = await worker.fetch(request('/'),env);
 assert.match(await home.text(),/id="install-app"/);
 const app = await worker.fetch(request('/app/'),env);
 assert.match(await app.text(),/id="auth-form"/);
 assert.equal(app.headers.get('Cache-Control'),'no-store');
 assert.equal((await worker.fetch(request('/app'),env)).headers.get('Location'),'/app/');
 const manifest = await (await worker.fetch(request('/manifest.webmanifest'),env)).json();
 assert.equal(manifest.start_url,'/app/');
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.icons.length,3);
 for(const path of [...manifest.icons.map(icon=>icon.src),'/app/icon-180.png','/app/cairo-0.woff2','/app/space-2.woff2']){
  const expected = await readFile(new URL('../public'+path,import.meta.url));
  const response = await worker.fetch(request(path),env);
  assert.equal(response.headers.get('Content-Type'),path.endsWith('.png')?'image/png':'font/woff2');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),expected);
 }
});

test('Phase one Google entry binds a fixed role intent to the OAuth attempt', async () => {
 const env = {
  AUTH_ENABLED:'true', PREVIEW_MODE:'true', PREVIEW_TEST_EMAIL:'tester@gmail.com',
  GOOGLE_CLIENT_ID:'test', GOOGLE_CLIENT_SECRET:'test', PUBLIC_ORIGIN:origin,
  AUTH_RATE_LIMIT:{limit:async()=>({success:true})},
  DB:{prepare(){return {bind(){return {run:async()=>({success:true})}}}}},
 };
 const response = await worker.fetch(new Request(origin+'/api/auth/google/start',{
  method:'POST', headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','X-Pharmosia-Auth':'start','X-Pharmosia-Entry':'doctor'},
 }),env);
 assert.equal(response.status,200);
 const {authorizationUrl} = await response.json();
 const state = new URL(authorizationUrl).searchParams.get('state');
 const [stateCookie,entryCookie] = response.headers.getSetCookie();
 assert.match(stateCookie,/HttpOnly/);
 assert.match(entryCookie,/HttpOnly/);
 assert.equal(entryCookie.split(';')[0],'__Host-pharmosia_entry='+state+'.doctor');
 const cancelled = await worker.fetch(new Request(origin+'/api/auth/google/callback?error=access_denied&state='+state,{
  headers:{Cookie:[stateCookie,entryCookie].map(value=>value.split(';')[0]).join('; '),'CF-Connecting-IP':'192.0.2.1'},
 }),env);
 assert.equal(cancelled.headers.get('Location'),'/app/?error=google_access_denied&view=signup&role=doctor');
 assert.equal(cancelled.headers.getSetCookie().filter(value=>value.includes('Max-Age=0')).length,2);
});
