// Stage 4.1: the new /app/ interface can ask Google sign-in to return to /app/ instead of /account/.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomToken,nextCookie} from '../src/security.mjs';
import worker from '../src/worker.mjs';
const origin='https://example.com';
const db={prepare(){return{bind(){return{run:async()=>({}),first:async()=>null,all:async()=>({results:[]})}}}}};
const env=()=>({AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',DB:db,GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}});
const ip={'CF-Connecting-IP':'192.0.2.1'};
test('nextCookie only ever carries the fixed value app or nothing',()=>{
 assert.match(nextCookie('app',300),/^__Host-pharmosia_next=app; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=300$/);
 assert.match(nextCookie('/evil',300),/^__Host-pharmosia_next=; /);
});
test('start sets the app landing cookie only when asked',async()=>{
 const asked=await worker.fetch(new Request(origin+'/api/auth/google/start',{method:'POST',headers:{...ip,Origin:origin,'X-Pharmosia-Auth':'start','X-Pharmosia-Next':'app'}}),env());
 assert.equal(asked.status,200);const c=asked.headers.getSetCookie();
 assert.equal(c.length,2);assert.ok(c.some(x=>x.startsWith('__Host-pharmosia_oauth=')));assert.ok(c.some(x=>x.startsWith('__Host-pharmosia_next=app;')));
 assert.match((await asked.json()).authorizationUrl,/^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
 const plain=await worker.fetch(new Request(origin+'/api/auth/google/start',{method:'POST',headers:{...ip,Origin:origin,'X-Pharmosia-Auth':'start'}}),env());
 assert.equal(plain.headers.getSetCookie().length,1);
});
test('callback failures return to /app/auth.html with the app cookie, /account/ without it',async()=>{
 const state=randomToken();
 const app=await worker.fetch(new Request(origin+'/api/auth/google/callback?state='+state+'&code=x',{headers:{...ip,Cookie:'__Host-pharmosia_next=app'}}),env());
 assert.equal(app.status,303);assert.equal(app.headers.get('Location'),'/app/auth.html?error=state_cookie_missing');
 assert.ok(app.headers.getSetCookie().some(x=>x.startsWith('__Host-pharmosia_next=;')&&/Max-Age=0/.test(x)));
 const classic=await worker.fetch(new Request(origin+'/api/auth/google/callback?state='+state+'&code=x',{headers:ip}),env());
 assert.equal(classic.headers.get('Location'),'/account/?error=state_cookie_missing');
 const forged=await worker.fetch(new Request(origin+'/api/auth/google/callback?state='+state+'&code=x',{headers:{...ip,Cookie:'__Host-pharmosia_next=https://evil.example'}}),env());
 assert.equal(forged.headers.get('Location'),'/account/?error=state_cookie_missing');
});
test('app logout answers JSON and clears the session; classic logout still redirects',async()=>{
 const app=await worker.fetch(new Request(origin+'/api/auth/logout',{method:'POST',headers:{...ip,Origin:origin,'X-Pharmosia-Next':'app'}}),env());
 assert.equal(app.status,200);assert.deepEqual(await app.json(),{ok:true});assert.match(app.headers.get('Set-Cookie'),/__Host-pharmosia_session=; .*Max-Age=0/);
 const classic=await worker.fetch(new Request(origin+'/api/auth/logout',{method:'POST',headers:{...ip,Origin:origin}}),env());
 assert.equal(classic.status,303);assert.equal(classic.headers.get('Location'),'/account/');
 const foreign=await worker.fetch(new Request(origin+'/api/auth/logout',{method:'POST',headers:{...ip,Origin:'https://evil.example','X-Pharmosia-Next':'app'}}),env());
 assert.equal(foreign.status,403);
});
