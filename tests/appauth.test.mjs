// Phase 3: Google sign-in handed back from the phone's browser to the Android app.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {appHandoff,appReturn,appClaim,APP_ID} from '../src/appauth.mjs';
import {hash,randomToken} from '../src/security.mjs';
import worker from '../src/worker.mjs';
const origin='https://example.test';
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
elif p['kind']=='batch':
 try:
  for s in p['stmts']: con.execute(s['sql'],s['params'])
  con.commit(); print(json.dumps({'ok':True}))
 except Exception as e:
  con.rollback(); print(json.dumps({'ok':False,'error':str(e)}))
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()`;
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'aa-')),file=join(dir,'db.sqlite');
 const exec=o=>{const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)};
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0028_session_devices.sql','0032_app_handoff.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',"INSERT INTO users(id,display_name,status) VALUES ('u1','One','active'),('u2','Gone','suspended');");
 const st=(sql,params)=>({sql,params,bind(...p){return st(sql,p)},first:async()=>run('query',sql,params||[]).results[0]||null,all:async()=>run('query',sql,params||[]),run:async()=>run('query',sql,params||[])});
 const DB={prepare:sql=>st(sql,[]),async batch(list){const r=exec({kind:'batch',stmts:list.map(s=>({sql:s.sql,params:s.params||[]}))});if(!r.ok)throw Error(r.error);return []}};
 return {DB,run,close:()=>rmSync(dir,{recursive:true,force:true})};
}
const json=(v,s=200,extra={})=>new Response(JSON.stringify(v),{status:s,headers:{'Content-Type':'application/json',...extra}});
const claim=(env,body,o=origin)=>appClaim(new Request(origin+'/api/auth/app/claim',{method:'POST',headers:{Origin:o,'Content-Type':'application/json','User-Agent':'Mozilla/5.0 (Linux; Android 14; wv) Chrome/140.0 Mobile PharmosiaApp/1.0.0'},body:JSON.stringify(body)}),env,json);
test('a code opens a session only with the verifier that started sign-in, once',async()=>{
 const f=fixture();try{
  const env={DB:f.DB,PUBLIC_ORIGIN:origin},verifier=randomToken(),code=await appHandoff(f.DB,'u1',await hash(verifier));
  assert.equal((await claim(env,{code,verifier},'https://evil.example')).status,403,'other origins are refused');
  const wrong=await claim(env,{code,verifier:randomToken()});assert.equal(wrong.status,403);
  assert.equal((await claim(env,{code,verifier})).status,400,'a code tried with the wrong verifier is spent');
  const code2=await appHandoff(f.DB,'u1',await hash(verifier));
  const ok=await claim(env,{code:code2,verifier});assert.equal(ok.status,200);
  assert.match(ok.headers.get('Set-Cookie'),/^__Host-pharmosia_session=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax/);
  const s=f.run('query','SELECT device FROM sessions WHERE user_id=?',['u1']).results;assert.equal(s.length,1);assert.match(s[0].device,/^تطبيق فارموسيا · Android/);
  assert.equal((await claim(env,{code:code2,verifier})).status,400,'single use');
  f.run('query','UPDATE app_handoffs SET expires_at=0',[]);
  const code3=await appHandoff(f.DB,'u1',await hash(verifier));f.run('query','UPDATE app_handoffs SET expires_at=1',[]);
  assert.equal((await claim(env,{code:code3,verifier})).status,400,'expired');
  const code4=await appHandoff(f.DB,'u2',await hash(verifier));assert.equal((await claim(env,{code:code4,verifier})).status,403,'suspended accounts stay out');
  assert.equal((await claim(env,{code:'x',verifier})).status,400);
 }finally{f.close()}
});
test('the hand-back page only ever targets the app package and carries no session',async()=>{
 const env={PUBLIC_ORIGIN:origin},code=randomToken(),r=appReturn(env,{code}),html=await r.text();
 assert.equal(r.status,200);assert.ok(html.includes('intent://auth?code='+code+'#Intent;scheme=pharmosia;package='+APP_ID+';'));
 assert.ok(!r.headers.getSetCookie().some(c=>c.startsWith('__Host-pharmosia_session=')));
 assert.ok(r.headers.getSetCookie().some(c=>c.startsWith('__Host-pharmosia_oauth=;')));
 const csp=r.headers.get('Content-Security-Policy'),n=/'nonce-([^']+)'/.exec(csp)[1];assert.ok(html.includes('nonce="'+n+'"'));assert.match(csp,/default-src 'none'/);
 const bad=await appReturn(env,{error:'"><script>'}).text();assert.ok(bad.includes('error=login'));assert.ok(!bad.includes('"><script>'));
 assert.ok((await appReturn(env,{error:'closed'}).text()).includes('error=closed'));
});
test('the app starts Google sign-in with a GET carrying its challenge',async()=>{
 const calls=[];const db={prepare(sql){return{bind(...p){calls.push([sql,p]);return{run:async()=>({}),first:async()=>null,all:async()=>({results:[]})}}}}};
 const env={AUTH_ENABLED:'true',PREVIEW_MODE:'false',DB:db,GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test',PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const c=await hash(randomToken()),ip={'CF-Connecting-IP':'192.0.2.1'};
 const r=await worker.fetch(new Request(origin+'/api/auth/google/app?c='+c,{headers:ip}),env);
 assert.equal(r.status,303);assert.match(r.headers.get('Location'),/^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
 assert.equal(r.headers.getSetCookie().length,1);assert.ok(r.headers.getSetCookie()[0].startsWith('__Host-pharmosia_oauth='));
 assert.ok(calls.some(([sql,p])=>/INSERT INTO oauth_attempts/.test(sql)&&p[4]===c));
 assert.equal((await worker.fetch(new Request(origin+'/api/auth/google/app?c=short',{headers:ip}),env)).status,400);
 assert.equal((await worker.fetch(new Request(origin+'/api/auth/google/start',{method:'POST',headers:{...ip,Origin:'https://evil.example'}}),env)).status,403,'the web start keeps its origin check');
});
