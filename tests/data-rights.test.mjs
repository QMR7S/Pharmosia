import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {engage} from '../src/engage.mjs';
import {control} from '../src/control.mjs';
import {platformPublic,platformSwitch} from '../src/platform.mjs';
import {studio} from '../src/studio.mjs';
import {account,finalizeDueDeletions,exportAccount} from '../src/account.mjs';
import worker from '../src/worker.mjs';
import {ACCOUNT_DELETION_CRON} from '../src/worker.mjs';
import {codes} from '../src/codes.mjs';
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
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'rights-')),file=join(dir,'db.sqlite');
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
 const env={DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CODES_ENABLED:'true',CODES_ISSUE_ENABLED:'true',CODES_REDEEM_ENABLED:'true',CODES_CANCEL_ENABLED:'true',CONTROL_ENABLED:'true'};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,mod=engage,base='/api/engage/'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  if(id&&TOKENS[id])headers.Cookie='__Host-pharmosia_session='+TOKENS[id];
  const req=new Request(origin+base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:id==='boss'?['owner']:['teacher','teacher2'].includes(id)?['instructor','student']:['student']};
  const r=await mod(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 const TOKENS={};
 for(const u of ['s1','s2','s3','s9','teacher','boss']){TOKENS[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOKENS[u]),u])}
 run('query',"INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('mfa-boss',?,unixepoch()-1,unixepoch()+500)",[await hash(TOKENS.boss)]);
 return {call,run,db,close:()=>rmSync(dir,{recursive:true,force:true})};
}

const C=(f,path,id,method,body,o)=>f.call(path,id,method,body,o||origin,control,'/api/control/platform');
const A=(f,path,id,method,body,o)=>f.call(path,id,method,body,o||origin,account,'/api/account/');
test('real SQLite data rights: full export without secrets, deletion with grace, cancel, owner run, scheduled job',async()=>{const f=await fixture();try{
 // some personal data for s1
 f.run('script',"INSERT INTO user_profiles(user_id,field,phone) VALUES ('s1','pharm','7701234567');INSERT INTO favorites(user_id,course_id) VALUES ('s1','c1');INSERT INTO lesson_notes(id,user_id,lesson_id,course_id,at_seconds,body) VALUES ('n1','s1','l2','c1',30,'Vd note');INSERT INTO identities(id,user_id,provider,provider_subject,verified_at) VALUES ('i1','s1','google','google-subject-123',CURRENT_TIMESTAMP);");
 await f.call('report','s1','POST',{course_id:'c1',reason:2,note:'Audio missing'});
 // export: own data only, no secrets
 let r=await A(f,'export','s1');assert.equal(r.status,200);
 assert.equal(r.data.account[0].phone,'7701234567');assert.equal(r.data.notes[0].body,'Vd note');assert.equal(r.data.course_reports.length,1);assert.equal(r.data.subscriptions[0].course,'Clinical medicine');
 const text=JSON.stringify(r.data);assert.ok(!text.includes('google-subject-123'));assert.ok(!/token_hash|code_hash|session_hash/.test(text));
 assert.equal(r.data.sign_in[0].provider,'google');
 r=await A(f,'export','s2');assert.equal(r.data.notes.length,0);assert.equal(r.data.course_reports.length,0);
 r=await A(f,'export',null);assert.equal(r.status,401);
 // deletion request: typed confirmation, owner and instructors with courses are refused
 r=await A(f,'delete','s1','POST',{confirm:'yes'});assert.equal(r.status,400);
 r=await A(f,'delete','boss','POST',{confirm:'DELETE'});assert.equal(r.data.error,'owner_account');
 r=await A(f,'delete','teacher','POST',{confirm:'DELETE'});assert.equal(r.data.error,'instructor_has_courses');
 r=await A(f,'delete','s1','POST',{confirm:'DELETE'},'https://evil.test');assert.equal(r.status,403);
 r=await A(f,'delete','s1','POST',{confirm:'حذف'});assert.equal(r.status,201);assert.equal(r.data.grace_days,14);
 r=await A(f,'delete','s1','POST',{confirm:'DELETE'});assert.equal(r.data.error,'already_scheduled');
 r=await A(f,'profile','s1');assert.ok(r.data.deletion.scheduled_for>Date.now()/1000+13*86400);
 // cancel, then request again
 r=await A(f,'delete/cancel','s1','POST',{});assert.equal(r.data.cancelled,true);
 r=await A(f,'profile','s1');assert.equal(r.data.deletion,null);
 r=await A(f,'delete/cancel','s1','POST',{});assert.equal(r.status,404);
 r=await A(f,'delete','s1','POST',{confirm:'DELETE'});assert.equal(r.status,201);
 // not due yet → nothing happens
 r=await C(f,'/deletions/run','boss','POST',{});assert.equal(r.data.completed,0);
 r=await C(f,'/deletions','boss');assert.equal(r.data.items[0].user_id,'s1');assert.equal(r.data.scheduled_job,false);
 r=await C(f,'/deletions/run','s1','POST',{});assert.equal(r.status,403);
 // due → the owner runs it: closed, anonymised, sign-in removed, sessions revoked, personal rows gone
 f.run('query',"UPDATE account_deletions SET requested_at=unixepoch()-20*86400,scheduled_for=unixepoch()-1 WHERE user_id='s1' AND completed_at IS NULL AND cancelled_at IS NULL");
 r=await C(f,'/deletions/run','boss','POST',{});assert.equal(r.data.completed,1);
 const u=f.run('query',"SELECT display_name,status FROM users WHERE id='s1'").results[0];assert.deepEqual(u,{display_name:'حساب محذوف',status:'closed'});
 for(const t of ['identities','user_profiles','lesson_notes','favorites','user_notifications','user_roles'])assert.equal(f.run('query','SELECT count(*) AS n FROM '+t+" WHERE user_id='s1'").results[0].n,0,t);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM sessions WHERE user_id='s1' AND revoked_at IS NULL").results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM enrollment_grants WHERE user_id='s1' AND revoked_at IS NULL").results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM course_reports WHERE user_id='s1'").results[0].n,1);   // kept, now anonymous
 assert.equal(f.run('query',"SELECT completed_by FROM account_deletions WHERE user_id='s1' AND completed_at IS NOT NULL").results[0].completed_by,'owner');
 r=await A(f,'profile','s1');assert.equal(r.status,401);   // closed account no longer reads its profile
 // the scheduled job: only with the switch on and the exact cron
 r=await A(f,'delete','s2','POST',{confirm:'DELETE'});assert.equal(r.status,201);
 f.run('query',"UPDATE account_deletions SET requested_at=unixepoch()-20*86400,scheduled_for=unixepoch()-1 WHERE user_id='s2' AND completed_at IS NULL");
 await worker.scheduled({cron:ACCOUNT_DELETION_CRON},{DB:f.db});
 assert.equal(f.run('query',"SELECT status FROM users WHERE id='s2'").results[0].status,'active');
 await worker.scheduled({cron:'0 0 * * *'},{DB:f.db,ACCOUNT_DELETION_ENABLED:'true'});
 assert.equal(f.run('query',"SELECT status FROM users WHERE id='s2'").results[0].status,'active');
 await worker.scheduled({cron:ACCOUNT_DELETION_CRON},{DB:f.db,ACCOUNT_DELETION_ENABLED:'true'});
 assert.equal(f.run('query',"SELECT status FROM users WHERE id='s2'").results[0].status,'closed');
 assert.ok((await exportAccount(f.db,'s2')).account[0].display_name==='حساب محذوف');
}finally{f.close()}});
