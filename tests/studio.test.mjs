import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {studio} from '../src/studio.mjs';
import {epoch} from '../src/security.mjs';
const origin='https://example.test';
const py=`import sys,json,sqlite3
p=json.load(sys.stdin)
con=sqlite3.connect(p['file'])
con.row_factory=sqlite3.Row
con.execute('PRAGMA foreign_keys=ON')
if p['kind']=='script':
 con.executescript(p['sql']); print('{}')
else:
 cur=con.execute(p['sql'],p['params'])
 rows=[dict(x) for x in cur.fetchall()] if cur.description else []
 print(json.dumps({'results':rows,'meta':{'changes':max(0,cur.rowcount)}}))
con.commit()
`;
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'learn-')),file=join(dir,'db.sqlite');
 function run(kind,sql,params=[]){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,kind,sql,params}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('s1','Student 1','active'),('s2','Student 2','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO disciplines VALUES ('med','med','طب','Medicine');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a','teacher','a','Academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,price_iqd,status,reviewed_by,reviewed_at) VALUES ('c1','a','med','c1','Clinical medicine',50000,'published','reviewer',CURRENT_TIMESTAMP),('c2','a','med','c2','Draft medicine',25000,'draft',NULL,NULL);
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','c1','Section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('l1','c1','sec','Preview',0,'video',1),('l2','c1','sec','Private',1,'video',0);
 INSERT INTO assets(id,lesson_id,object_key,media_type,bytes,status) VALUES ('asset','l2','secret/object','video/mp4',100,'ready');
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('g1','s1','c1','manual','g1',${epoch()-10});
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('g2','s2','c1','manual','g2',${epoch()-100},${epoch()-10});`);
 const db={prepare(sql){return{bind(...params){return{all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}}};
 const env={DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const json=(b,status=200)=>Response.json(b,{status});
 const principal=id=>({id,status:'active',roles:id==='teacher'||id==='teacher2'?['instructor']:['student']});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin){const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';const req=new Request(origin+'/api/studio/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const p=id===null?null:principal(id);const res=await studio(req,env,p,json);return {status:res.status,data:await res.json()}}
 return {call,run,env,close:()=>rmSync(dir,{recursive:true,force:true})}
}

test('Studio application, instructor authorization, tenant isolation, draft workflow and review gates',async()=>{const f=fixture();try{
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('teacher2','Other teacher','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher2','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor'),('teacher2','instructor'),('teacher','student'),('teacher2','student'),('reviewer','owner');
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','reviewer',unixepoch()-1,unixepoch()+3600),('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','teacher',unixepoch()-1,unixepoch()+3600),('ccccccccccccccccccccccccccccccccccccccccccc','teacher2',unixepoch()-1,unixepoch()+3600);
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('fixture-mfa','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',unixepoch()-1,unixepoch()+300);
 INSERT INTO access_codes(id,kind,issuer_id,recipient_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES ('lic1','instructor','reviewer','teacher','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','ddddddddddddddddddddddddddddddddddddddddddd',365,unixepoch()+300,'Synthetic fixture'),('lic2','instructor','reviewer','teacher2','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','fixture-mfa','eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',365,unixepoch()+300,'Synthetic fixture');
 INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES ('red1','lic1','teacher','bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'),('red2','lic2','teacher2','ccccccccccccccccccccccccccccccccccccccccccc');`);
 let r=await f.call('application',null);assert.equal(r.status,401);
 const app={specialization:'Medicine',institution:'University',bio:'A synthetic application for testing',status:'approved',role:'owner',user_id:'s2'};
 r=await f.call('application','s1','POST',app,'https://evil.test');assert.equal(r.status,403);
 r=await f.call('application','s1','POST',app);assert.equal(r.status,201);
 r=await f.call('application','s1');assert.equal(r.data.application.status,'pending');
 r=await f.call('application','s2');assert.equal(r.data.application,null);
 r=await f.call('application','s1','POST',app);assert.equal(r.status,409);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM user_roles WHERE user_id='s1'").results[0].n,0);
 r=await f.call('overview','s1');assert.equal(r.status,403);
 f.env.CODES_ENABLED='false'; // Licensed instructors retain Studio when issuance is paused.
 r=await f.call('academy','teacher2','POST',{name:'Other Academy',owner_id:'teacher'});assert.equal(r.status,201);const a=r.data.id;
 r=await f.call('overview','teacher');assert.deepEqual(r.data.academies.map(x=>x.id),['a']);
 const course={academy_id:a,discipline_id:'med',title:'New test course',description:'Synthetic description',price_iqd:5000,status:'published'};
 r=await f.call('course','teacher','POST',course);assert.equal(r.status,404);
 r=await f.call('course','teacher2','POST',{...course,price_iqd:-1});assert.equal(r.status,400);
 r=await f.call('course','teacher2','POST',course);assert.equal(r.status,201);const c=r.data.id;assert.equal(r.data.status,'draft');
 r=await f.call('course?id='+c,'teacher');assert.equal(r.status,404);
 r=await f.call('course/submit','teacher2','POST',{course_id:c,rights_confirmed:true});assert.equal(r.status,404);
 r=await f.call('section','teacher','POST',{course_id:c,title:'Forbidden'});assert.equal(r.status,404);
 r=await f.call('section','teacher2','POST',{course_id:c,title:'Section'});assert.equal(r.status,201);const sec=r.data.id;
 r=await f.call('lesson','teacher','POST',{section_id:sec,title:'Forbidden',kind:'video',preview:false});assert.equal(r.status,404);
 r=await f.call('lesson','teacher2','POST',{section_id:sec,title:'Lesson',kind:'video',preview:true});assert.equal(r.status,201);
 r=await f.call('course/update','teacher2','POST',{...course,course_id:c,title:'Updated'});assert.equal(r.status,200);
 r=await f.call('course/submit','teacher2','POST',{course_id:c});assert.equal(r.status,400);
 r=await f.call('course/submit','teacher','POST',{course_id:c,rights_confirmed:true});assert.equal(r.status,404);
 r=await f.call('course/submit','teacher2','POST',{course_id:c,rights_confirmed:true});assert.equal(r.status,200);
 assert.equal(f.run('query','SELECT count(*) n FROM course_review_submissions WHERE course_id=?',[c]).results[0].n,1);
 assert.throws(()=>f.run('query','DELETE FROM course_review_submissions'),/course_submission_immutable/);
 r=await f.call('course?id='+c,'teacher2');assert.equal(r.data.course.status,'review');assert.equal(r.data.lessons.length,1);assert.equal(r.data.course.title,'Updated');
 r=await f.call('course/update','teacher2','POST',{...course,course_id:c});assert.equal(r.status,404);
 r=await f.call('lesson','teacher2','POST',{section_id:sec,title:'Late edit',kind:'video',preview:false});assert.equal(r.status,404);
 r=await f.call('course/submit','teacher2','POST',{course_id:c,rights_confirmed:true});assert.equal(r.status,404);
 f.run('query',"UPDATE instructor_profiles SET verification_status='suspended' WHERE user_id='teacher2'");
 r=await f.call('overview','teacher2');assert.equal(r.status,403);
 }finally{f.close()}});
