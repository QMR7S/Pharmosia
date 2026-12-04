import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import worker from '../src/worker.mjs';
import {assistant} from '../src/assistant.mjs';
import {epoch,hash} from '../src/security.mjs';
const origin='https://example.test';
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
elif p['kind']=='batch':
 n=0
 try:
  for s in p['stmts']:
   cur=con.execute(s['sql'],s['params']); n+=max(0,cur.rowcount)
  con.commit(); print(json.dumps({'ok':True,'changes':n}))
 except Exception as e:
  con.rollback(); print(json.dumps({'ok':False,'error':str(e)}))
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()
`;
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0019_lecture_layer.sql','0020_engagement.sql','0021_platform_controls.sql','0022_account_deletion.sql','0023_assistant.sql','0025_telegram.sql','0026_telegram_login.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0034_showcase_social.sql','0035_watch_tickets.sql','0038_ai_scope.sql','0039_bot_prefs.sql','0040_lesson_videos.sql','0041_lesson_discussion.sql','0042_question_bank.sql','0043_question_bank_content.sql'];
async function fixture(extra={}){
 const dir=mkdtempSync(join(tmpdir(),'platform-')),file=join(dir,'db.sqlite');
 function exec(o){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of MIGRATIONS)run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('boss','Owner','active'),('s9','Student 9','active'),('s1','Student 1','active'),('s2','Student 2','active'),('s3','Student 3','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('boss','owner'),('s1','student'),('s2','student'),('s3','student'),('s9','student');
 INSERT INTO disciplines VALUES ('med','med','طب','Medicine');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','teacher','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','med','c1','Clinical medicine',50000,'published','reviewer',CURRENT_TIMESTAMP),('c2','a','med','c2','Draft medicine',25000,'draft',NULL,NULL);
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Section',0),('sec2','c2','Draft section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Preview',0,'video',1),('l2','c1','sec','Private',1,'video',0),('d1','c2','sec2','Draft lesson',0,'video',0);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s1','c1','manual','g1',${epoch()-10}),('g3','s3','c1','manual','g3',${epoch()-10});
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('g2','s2','c1','manual','g2',${epoch()-100},${epoch()-10});
 INSERT INTO users(id,display_name,status) VALUES ('teacher2','Other teacher','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher2','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor'),('teacher2','instructor'),('teacher','student'),('teacher2','student'),('reviewer','owner');
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','reviewer',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','teacher',unixepoch()-1,unixepoch()+3600),('ccccccccccccccccccccccccccccccccccccccccccc','teacher2',unixepoch()-1,unixepoch()+3600);
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
 INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','reviewer','teacher','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic fixture'),('lic2','instructor','reviewer','teacher2','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',365,unixepoch()+300,'Synthetic fixture');
 INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','teacher','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'),('red2','lic2','teacher2','ccccccccccccccccccccccccccccccccccccccccccc');`);
 const db={prepare(sql){return{bind(...params){return{sql,params,all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}},
  async batch(st){const r=exec({kind:'batch',stmts:st.map(s=>({sql:s.sql,params:s.params}))});if(!r.ok)throw Error(r.error);return []}};
 const env={...extra,DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CODES_ENABLED:'true',CODES_ISSUE_ENABLED:'true',CODES_REDEEM_ENABLED:'true',CODES_CANCEL_ENABLED:'true',CONTROL_ENABLED:'true'};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,mod=assistant,base='/api/assistant/'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  if(id&&TOKENS[id])headers.Cookie='__Host-pharmosia_session='+TOKENS[id];
  const req=new Request(origin+base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:id==='boss'?['owner']:['teacher','teacher2'].includes(id)?['instructor','student']:['student']};
  const r=await mod(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 const TOKENS={};
 for(const u of ['s1','s2','s3','s9','teacher','boss']){TOKENS[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOKENS[u]),u])}
 run('query',"INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('mfa-boss',?,unixepoch()-1,unixepoch()+500)",[await hash(TOKENS.boss)]);
 return {call,run,db,env,TOKENS,close:()=>rmSync(dir,{recursive:true,force:true})};
}


const ENV={AUTH_ENABLED:'true',GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret'};
async function W(f,path,{uid=null,method='GET',body,origin:o=origin,host=origin,cookie}={}){
 const headers={Origin:o,'CF-Connecting-IP':'192.0.2.7'};if(body!==undefined)headers['Content-Type']='application/json';
 if(uid)headers.Cookie='__Host-pharmosia_session='+f.TOKENS[uid];if(cookie)headers.Cookie=cookie;
 const r=await worker.fetch(new Request(host+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),f.env,{waitUntil(){}});
 const ct=r.headers.get('Content-Type')||'';return {status:r.status,headers:r.headers,data:ct.includes('json')?await r.json():await r.text()};
}
// Every live endpoint the app calls, reached through the real Worker router.
const GETS=['/api/account/profile','/api/account/export','/api/account/notifications','/api/lecture/course?course_id=c1','/api/engage/inbox','/api/engage/requests','/api/engage/insights','/api/assistant/state','/api/learn/catalog','/api/studio/courses','/api/control/ai','/api/control/platform','/api/control/platform/deletions'];
const POSTS=['/api/account/profile','/api/account/prefs','/api/account/delete','/api/lecture/answer','/api/lecture/note','/api/engage/request','/api/engage/report','/api/assistant/chat','/api/codes/redeem','/api/control/ai/save','/api/control/platform/settings'];

test('I7 — the real Worker router: health, host and origin checks, anonymous refusals, signed-in paths and the assistant',async()=>{
 const f=await fixture(ENV);try{
 let r=await W(f,'/api/health');assert.equal(r.status,200);assert.equal(r.data.authentication,'configured');
 assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff');assert.match(r.headers.get('Content-Security-Policy')||'',/default-src 'none'/);
 r=await W(f,'/api/account/profile',{uid:'s1',host:'https://evil.test'});assert.equal(r.status,403);assert.equal(r.data.error,'host_origin_rejected');
 // nobody signed in: every live path refuses without leaking data
 for(const p of GETS){r=await W(f,p);assert.ok([401,403].includes(r.status),p+' → '+r.status);assert.ok(!JSON.stringify(r.data).includes('Clinical'),p)}
 for(const p of POSTS){r=await W(f,p,{method:'POST',body:{}});assert.ok([401,403].includes(r.status),p+' → '+r.status)}
 // a forged or expired cookie is the same as none
 r=await W(f,'/api/account/profile',{cookie:'__Host-pharmosia_session='+'z'.repeat(43)});assert.equal(r.status,401);
 f.run('query',"UPDATE sessions SET revoked_at=unixepoch() WHERE user_id='s2'");r=await W(f,'/api/assistant/state',{uid:'s2'});assert.equal(r.status,401);
 // signed-in student
 r=await W(f,'/api/account/profile',{uid:'s1'});assert.equal(r.status,200);
 r=await W(f,'/api/assistant/state',{uid:'s1'});assert.equal(r.status,200);assert.equal(r.data.available,false);
 r=await W(f,'/api/platform/state',{uid:'s1'});assert.equal(r.status,200);
 r=await W(f,'/api/engage/inbox',{uid:'s1'});assert.equal(r.status,200);
 r=await W(f,'/api/assistant/chat',{uid:'s1',method:'POST',body:{messages:[{role:'user',text:'hi'}]},origin:'https://evil.test'});assert.equal(r.status,403);
 r=await W(f,'/api/assistant/chat',{uid:'s1',method:'POST',body:{messages:[{role:'user',text:'hi'}]}});assert.equal(r.status,503);assert.equal(r.data.error,'assistant_not_configured');
 // students never reach Control
 for(const p of ['/api/control/ai','/api/control/platform']){r=await W(f,p,{uid:'s1'});assert.ok([401,403].includes(r.status),p)}
 r=await W(f,'/api/control/ai/save',{uid:'s1',method:'POST',body:{label:'x',kind:'openai',base_url:'https://a.b/v1',model:'m',key_mode:'secret',key_ref:'ABC_KEY'}});assert.ok([401,403].includes(r.status));
 assert.equal(f.run('query','SELECT count(*) n FROM ai_providers').results[0].n,0);
 // unknown API paths
 r=await W(f,'/api/nope',{uid:'s1'});assert.equal(r.status,404);
 r=await W(f,'/api/assistant/nope',{uid:'s1'});assert.equal(r.status,404);
 }finally{f.close()}
});

test('I7 — the owner reaches Control through the Worker only with a verified admin session',async()=>{
 const f=await fixture(ENV);try{
 let r=await W(f,'/api/control/ai',{uid:'boss'});assert.equal(r.status,200,JSON.stringify(r.data));assert.ok(Array.isArray(r.data.presets));
 r=await W(f,'/api/control/ai/save',{uid:'boss',method:'POST',body:{label:'Groq',kind:'openai',base_url:'https://api.groq.com/openai/v1',model:'llama-3.3-70b-versatile',key_mode:'secret',key_ref:'GROQ_API_KEY'}});assert.equal(r.status,201);
 r=await W(f,'/api/control/ai/save',{uid:'boss',method:'POST',origin:'https://evil.test',body:{label:'X',kind:'openai',base_url:'https://api.x.ai/v1',model:'m',key_mode:'secret',key_ref:'XAI_API_KEY'}});assert.equal(r.status,403);
 r=await W(f,'/api/assistant/state',{uid:'s1'});assert.equal(r.data.available,false,'secret not set → not available');
 f.env.GROQ_API_KEY='gsk_test';r=await W(f,'/api/assistant/state',{uid:'s1'});assert.equal(r.data.available,true);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='mfa-boss'");
 r=await W(f,'/api/control/ai',{uid:'boss'});assert.equal(r.status,403);assert.equal(r.data.error,'mfa_required');
 }finally{f.close()}
});
