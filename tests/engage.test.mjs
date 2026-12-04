import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {engage} from '../src/engage.mjs';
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
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0019_lecture_layer.sql','0020_engagement.sql','0034_showcase_social.sql','0035_watch_tickets.sql'];
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'engage-')),file=join(dir,'db.sqlite');
 function exec(o){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of MIGRATIONS)run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('s9','Student 9','active'),('s1','Student 1','active'),('s2','Student 2','active'),('s3','Student 3','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('s1','student'),('s2','student'),('s3','student'),('s9','student');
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
 const env={DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})},CODES_ENABLED:'true',CODES_ISSUE_ENABLED:'true',CODES_REDEEM_ENABLED:'true',CODES_CANCEL_ENABLED:'true'};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,mod=engage,base='/api/engage/'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  if(id&&TOKENS[id])headers.Cookie='__Host-pharmosia_session='+TOKENS[id];
  const req=new Request(origin+base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:['teacher','teacher2'].includes(id)?['instructor','student']:['student']};
  const r=await mod(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 const TOKENS={};
 for(const u of ['s1','s2','s3','s9','teacher']){TOKENS[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOKENS[u]),u])}
 return {call,run,close:()=>rmSync(dir,{recursive:true,force:true})};
}

test('real SQLite engagement: requests → code → one-tap activation, nudges, inbox, insights, reports',async()=>{const f=await fixture();try{
 let r=await f.call('inbox',null);assert.equal(r.status,401);
 // student 9 has no access; request a subscription
 r=await f.call('request','s9','POST',{course_id:'c1',message:'I paid via Zain Cash'},'https://evil.test');assert.equal(r.status,403);
 r=await f.call('request','s9','POST',{course_id:'c2'});assert.equal(r.status,404);           // draft course is not visible
 r=await f.call('request','s1','POST',{course_id:'c1'});assert.equal(r.status,409);assert.equal(r.data.error,'already_enrolled');
 r=await f.call('request','s9','POST',{course_id:'c1',message:'I paid via Zain Cash'});assert.equal(r.status,201);const rq=r.data.id;
 r=await f.call('request','s9','POST',{course_id:'c1'});assert.equal(r.status,409);assert.equal(r.data.error,'request_open');
 r=await f.call('inbox','teacher');assert.equal(r.data.items[0].kind,'request');assert.equal(r.data.items[0].link,'#subs');
 r=await f.call('requests?as=instructor','teacher');assert.equal(r.data.items.length,1);assert.equal(r.data.items[0].student,'Student 9');
 r=await f.call('requests?as=instructor','teacher2');assert.equal(r.data.items.length,0);
 r=await f.call('requests','s1');assert.equal(r.data.items.length,0);
 // decisions: only the licensed owner; decline needs a reason
 r=await f.call('request/decide','teacher2','POST',{id:rq,action:'accept'});assert.equal(r.status,404);
 r=await f.call('request/decide','s9','POST',{id:rq,action:'accept'});assert.equal(r.status,404);
 r=await f.call('request/decide','teacher','POST',{id:rq,action:'decline'});assert.equal(r.status,400);
 r=await f.call('request/decide','teacher','POST',{id:rq,action:'accept',note:'Send the transfer receipt on Telegram'});assert.equal(r.data.status,'accepted');
 r=await f.call('request/decide','teacher','POST',{id:rq,action:'accept'});assert.equal(r.status,404);
 r=await f.call('inbox','s9');assert.match(r.data.items[0].body,/receipt/);
 // the instructor issues a course code for this student through the real codes API, then links it
 r=await f.call('issue','teacher','POST',{recipient_id:'s9',course_id:'c1',duration_days:120,reason:'Subscription request'},origin,codes,'/api/codes/');assert.equal(r.status,201,JSON.stringify(r.data));const code=r.data.id;
 r=await f.call('issue','teacher','POST',{recipient_id:'s2',course_id:'c1',duration_days:30,reason:'Other student'},origin,codes,'/api/codes/');assert.equal(r.status,201,JSON.stringify(r.data));const other=r.data.id;
 r=await f.call('request/link','teacher','POST',{id:rq,code_id:other});assert.equal(r.status,409);   // code for another student
 r=await f.call('request/link','teacher2','POST',{id:rq,code_id:code});assert.equal(r.status,404);
 r=await f.call('request/activate','s9','POST',{id:rq});assert.equal(r.status,404);                  // not issued yet
 r=await f.call('request/link','teacher','POST',{id:rq,code_id:code});assert.equal(r.data.status,'issued');
 r=await f.call('request/cancel','s9','POST',{id:rq});assert.equal(r.status,404);                    // cannot cancel once issued
 r=await f.call('request/activate','s3','POST',{id:rq});assert.equal(r.status,404);                  // someone else's request
 r=await f.call('request/activate','s9','POST',{id:rq});assert.equal(r.data.status,'activated');
 assert.equal(f.run('query',"SELECT count(*) AS n FROM enrollment_grants WHERE user_id='s9' AND course_id='c1' AND revoked_at IS NULL").results[0].n,1);
 assert.ok(f.run('query',"SELECT consumed_at FROM access_codes WHERE id=?",[code]).results[0].consumed_at);
 r=await f.call('request/activate','s9','POST',{id:rq});assert.equal(r.status,404);
 r=await f.call('request','s9','POST',{course_id:'c1'});assert.equal(r.data.error,'already_enrolled');
 // a second request can be cancelled by the student and declined requests carry the reason
 r=await f.call('request','s2','POST',{course_id:'c1'});const rq2=r.data.id;
 r=await f.call('request/cancel','s2','POST',{id:rq2});assert.equal(r.data.status,'cancelled');
 r=await f.call('request','s2','POST',{course_id:'c1'});const rq3=r.data.id;assert.equal(r.status,201);
 r=await f.call('request/decide','teacher','POST',{id:rq3,action:'decline',note:'The course is full this term.'});assert.equal(r.data.status,'declined');
 r=await f.call('requests','s2');assert.deepEqual(r.data.items.map(x=>x.status).sort(),['cancelled','declined']);
 // nudges: only to enrolled students, once a day per course
 r=await f.call('nudge','teacher','POST',{course_id:'c1',user_ids:['s1','s2','s9','teacher2'],message:'Lecture 2 questions are waiting for you.'});assert.deepEqual(r.data,{sent:2,skipped:2});
 r=await f.call('nudge','teacher','POST',{course_id:'c1',user_ids:['s1'],message:'Again'});assert.deepEqual(r.data,{sent:0,skipped:1});
 r=await f.call('nudge','teacher2','POST',{course_id:'c1',user_ids:['s1'],message:'Not my course'});assert.equal(r.status,404);
 r=await f.call('nudge','s1','POST',{course_id:'c1',user_ids:['s3'],message:'Hello there'});assert.equal(r.status,404);
 r=await f.call('inbox','s1');assert.equal(r.data.items[0].kind,'nudge');assert.equal(r.data.items[0].link,'#course-c1');assert.equal(r.data.items[0].actor,'Teacher');
 r=await f.call('inbox','s2');assert.equal(r.data.items.some(x=>x.kind==='nudge'),false);
 // insights: owner only, built from real activity
 f.run('script',"INSERT INTO lesson_questions(id,lesson_id,course_id,position,kind,prompt,options,answer,created_by) VALUES ('q1','l2','c1',0,'mcq','Hard question here','[\"a\",\"b\"]','[1]','teacher'),('q2','l2','c1',1,'mcq','Easy question here','[\"a\",\"b\"]','[0]','teacher');INSERT INTO lesson_answers(user_id,question_id,picks,correct) VALUES ('s1','q1','[0]',0),('s3','q1','[0]',0),('s1','q2','[0]',1),('s3','q2','[0]',1);INSERT INTO lesson_watch(user_id,lesson_id,course_id,position_seconds,max_seconds,duration_seconds,slices) VALUES ('s1','l2','c1',590,590,600,'11111111111111111111'),('s3','l2','c1',60,60,600,'11000000000000000000');");
 r=await f.call('insights?course_id=c1','teacher2');assert.equal(r.status,404);
 r=await f.call('insights?course_id=c1','s1');assert.equal(r.status,404);
 r=await f.call('insights?course_id=c1','teacher');assert.equal(r.status,200);
 const s1=r.data.students.find(x=>x.id==='s1'),s3=r.data.students.find(x=>x.id==='s3');
 assert.equal(s1.watched,1);assert.equal(s3.watched,0);assert.equal(s1.answers,2);assert.equal(s1.correct,1);
 assert.ok(r.data.students.some(x=>x.id==='s9'));assert.ok(!r.data.students.some(x=>x.id==='s2'));   // s2 grant expired
 assert.equal(r.data.hardest[0].id,'q1');assert.equal(r.data.hardest[0].correct,0);
 assert.equal(r.data.lessons.find(x=>x.id==='l2').completion,55);
 // reports
 r=await f.call('report','s2','POST',{course_id:'c1',reason:2,note:'Audio is missing in lecture 3'});assert.equal(r.status,201);
 r=await f.call('report','s2','POST',{course_id:'c1',reason:1});assert.equal(r.data.error,'report_open');
 r=await f.call('report','s2','POST',{course_id:'c1',reason:9});assert.equal(r.status,400);
 r=await f.call('report','s2','POST',{course_id:'c2',reason:1});assert.equal(r.status,404);
 r=await f.call('reports','s2');assert.equal(r.data.items[0].status,'open');
 r=await f.call('reports','s1');assert.equal(r.data.items.length,0);
 // constraints
 assert.throws(()=>f.run('query',"INSERT INTO user_notifications(id,user_id,kind,title,link) VALUES ('x','s1','nudge','t','javascript:alert(1)')"));
 assert.throws(()=>f.run('query',"INSERT INTO subscription_requests(id,course_id,student_id,instructor_id,status) VALUES ('y','c1','s3','teacher','issued')"));
}finally{f.close()}});
