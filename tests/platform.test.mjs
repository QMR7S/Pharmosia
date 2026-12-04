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
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0019_lecture_layer.sql','0020_engagement.sql','0021_platform_controls.sql','0034_showcase_social.sql','0035_watch_tickets.sql'];
async function fixture(){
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
const P=(f,path,id,method,body,o)=>f.call(path,id,method,body,o||origin,platformPublic,'/api/platform/');
test('real SQLite platform controls: MFA-gated owner writes, versioned settings, announcements, universities, reports',async()=>{const f=await fixture();try{
 // control gate: students and instructors are refused; the owner without MFA is refused
 let r=await C(f,'','s1');assert.equal(r.status,403);
 r=await C(f,'','teacher');assert.equal(r.status,403);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='mfa-boss'");
 r=await C(f,'','boss');assert.equal(r.status,403);assert.equal(r.data.error,'mfa_required');
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=NULL WHERE id='mfa-boss'");
 r=await C(f,'','boss');assert.equal(r.status,200);assert.equal(r.data.settings.ai_daily_limit,20);assert.equal(r.data.settings.version,1);
 // settings: optimistic version, validation, history with the MFA id
 r=await C(f,'/settings','boss','POST',{expected_version:1,notice_on:true});assert.equal(r.data.error,'notice_text_required');
 r=await C(f,'/settings','boss','POST',{expected_version:1,ai_daily_limit:500});assert.equal(r.status,400);
 r=await C(f,'/settings','boss','POST',{expected_version:1,owner:true});assert.equal(r.status,400);
 r=await C(f,'/settings','boss','POST',{expected_version:1,notice_on:true,notice_text:'Maintenance tonight 12–1 AM',ai_daily_limit:10,instructor_applications:false},'https://evil.test');assert.equal(r.status,403);
 r=await C(f,'/settings','boss','POST',{expected_version:1,notice_on:true,notice_text:'Maintenance tonight 12–1 AM',ai_daily_limit:10,instructor_applications:false});assert.equal(r.status,200);assert.equal(r.data.settings.version,2);
 r=await C(f,'/settings','boss','POST',{expected_version:1,ai_daily_limit:30});assert.equal(r.status,409);
 assert.equal(f.run('query',"SELECT mfa_id FROM platform_setting_changes").results[0].mfa_id,'mfa-boss');
 assert.equal(await platformSwitch(f.db,'instructor_applications'),false);assert.equal(await platformSwitch(f.db,'student_signup'),true);
 const APP={specialization:'Clinical pharmacy',institution:'University of Baghdad',bio:'Ten years teaching clinical pharmacy.'};
 r=await f.call('application','s3','POST',APP,origin,studio,'/api/studio/');assert.equal(r.status,403);assert.equal(r.data.error,'applications_closed');
 r=await C(f,'/settings','boss','POST',{expected_version:2,instructor_applications:true});assert.equal(r.data.settings.version,3);
 r=await f.call('application','s3','POST',APP,origin,studio,'/api/studio/');assert.notEqual(r.status,403,JSON.stringify(r.data));
 // announcements: audience and field targeting; withdrawn ones disappear
 f.run('query',"INSERT INTO user_profiles(user_id,field) VALUES ('s1','pharm'),('s2','med')");
 r=await C(f,'/announce','boss','POST',{title:'Exam timetable',body:'The mid-term timetable is on the course page.',audience:'student',field:'pharm',priority:'important'});assert.equal(r.status,201);const ann=r.data.id;
 r=await C(f,'/announce','boss','POST',{title:'Instructor update',body:'New studio tools are available now.',audience:'instructor',priority:'info'});assert.equal(r.status,201);
 r=await C(f,'/announce','boss','POST',{title:'x',body:'short',audience:'all',priority:'info'});assert.equal(r.status,400);
 r=await P(f,'state','s1');assert.equal(r.data.notice,'Maintenance tonight 12–1 AM');assert.equal(r.data.ai_daily_limit,10);assert.deepEqual(r.data.announcements.map(a=>a.title),['Exam timetable']);
 r=await P(f,'state','s2');assert.deepEqual(r.data.announcements,[]);
 r=await P(f,'state','teacher');assert.deepEqual(r.data.announcements.map(a=>a.title),['Instructor update']);
 r=await P(f,'state','boss');assert.equal(r.data.notice,null);
 r=await C(f,'/withdraw','boss','POST',{id:ann});assert.equal(r.data.withdrawn,true);
 r=await C(f,'/withdraw','boss','POST',{id:ann});assert.equal(r.status,404);
 r=await P(f,'state','s1');assert.deepEqual(r.data.announcements,[]);
 // university suggestions: one open per user, owners notified, add → listed for everyone
 r=await P(f,'university-request','s1','POST',{name:'Hilla University College',governorate:'Babil',kind:'priv',site:'hilla-unc.edu.iq'});assert.equal(r.status,201);const ur=r.data.id;
 r=await P(f,'university-request','s1','POST',{name:'Another',kind:'gov'});assert.equal(r.data.error,'request_open');
 r=await P(f,'university-request','s2','POST',{name:'Bad site',kind:'gov',site:'<script>'});assert.equal(r.status,400);
 r=await f.call('inbox','boss');assert.equal(r.data.items[0].link,'#unis');
 r=await C(f,'/university','teacher','POST',{id:ur,action:'add'});assert.equal(r.status,403);
 r=await C(f,'/university','boss','POST',{id:ur,action:'add',name_ar:'كلية الحلة الجامعة',name_en:'Hilla University College'});assert.equal(r.data.status,'added');
 r=await C(f,'/university','boss','POST',{id:ur,action:'decline'});assert.equal(r.status,404);
 r=await P(f,'state','s2');assert.equal(r.data.universities[0].name_ar,'كلية الحلة الجامعة');
 r=await P(f,'state','s1');assert.equal(r.data.my_university_request.status,'added');
 r=await f.call('inbox','s1');assert.match(r.data.items[0].title,/added/);
 // course reports: listed for the owner, resolved with a reply that reaches the reporter
 r=await f.call('report','s1','POST',{course_id:'c1',reason:1,note:'Leaked exam questions in lecture 4'});const rep=r.data.id;
 r=await C(f,'/reports','boss');assert.equal(r.data.items[0].reporter,'Student 1');assert.equal(r.data.items[0].instructor,'Teacher');
 r=await C(f,'/report','boss','POST',{id:rep,reply:'x'});assert.equal(r.status,400);
 r=await C(f,'/report','boss','POST',{id:rep,reply:'Reviewed with the instructor; lecture 4 was replaced.'});assert.equal(r.data.status,'resolved');
 r=await f.call('reports','s1');assert.equal(r.data.items[0].status,'resolved');
 r=await f.call('inbox','s1');assert.match(r.data.items[0].body,/replaced/);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM audit_events WHERE actor_id='boss'").results[0].n,7);
 assert.throws(()=>f.run('query',"UPDATE platform_settings SET notice_on=1,notice_text=NULL"));
}finally{f.close()}});
