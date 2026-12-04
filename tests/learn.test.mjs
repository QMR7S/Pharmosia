import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {learn} from '../src/learn.mjs';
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
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('s1','Student 1','active'),('s2','Student 2','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor');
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
 const principal=id=>({id,status:'active',roles:['student']});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin){const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';const req=new Request(origin+'/api/learn/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});const p=id===null?null:principal(id);const res=await learn(req,env,p,json);return {status:res.status,data:await res.json()}}
 return {call,run,close:()=>rmSync(dir,{recursive:true,force:true})}
}
test('real SQLite Learn integration: catalogue, isolation, grants, favorites, progress, locale',async()=>{const f=fixture();try{
 let r=await f.call('catalog',null);assert.equal(r.status,401);
 r=await f.call('catalog?q=clinical&discipline=med');assert.equal(r.status,200);assert.deepEqual(r.data.courses.map(x=>x.id),['c1']);assert.equal(r.data.courses[0].enrolled,1);assert.equal(r.data.courses[0].price_iqd,50000);
 r=await f.call('catalog?q=notfound');assert.deepEqual(r.data.courses,[]);
 r=await f.call('disciplines');assert.equal(r.data.disciplines[0].id,'med');
 r=await f.call('library','s2');assert.deepEqual(r.data.courses,[]);
 r=await f.call('library','s1');assert.equal(r.data.courses.length,1);
 r=await f.call('course?id=c1','s2');assert.deepEqual(r.data.lessons.map(x=>x.id),['l1']);assert.equal(r.data.course.enrolled,0);
 r=await f.call('course?id=c1');assert.deepEqual(r.data.lessons.map(x=>x.id),['l1','l2']);assert(!JSON.stringify(r.data).includes('secret/object'));
 r=await f.call('course?id=c2');assert.equal(r.status,404);
 r=await f.call('favorite','s2','POST',{course_id:'c1'},'https://evil.test');assert.equal(r.status,403);
 r=await f.call('favorite','s2','POST',{course_id:'c2'});assert.equal(r.status,404);
 r=await f.call('favorite','s2','POST',{course_id:'c1',user_id:'s1'});assert.equal(r.status,200);
 r=await f.call('favorites','s1');assert.deepEqual(r.data.courses,[]);
 r=await f.call('favorites','s2');assert.equal(r.data.courses.length,1);assert.equal(r.data.courses[0].enrolled,0);
 r=await f.call('progress','s2','POST',{lesson_id:'l2',completed:true});assert.equal(r.status,404);
 r=await f.call('progress','s1','POST',{lesson_id:'l2',completed:true});assert.equal(r.status,200);
 r=await f.call('library','s1');assert.equal(r.data.courses[0].completed_count,1);
 r=await f.call('progress','s1','POST',{lesson_id:'l2',completed:false});assert.equal(r.status,200);
 r=await f.call('preferences','s2','POST',{locale:'en',user_id:'s1'});assert.equal(r.status,200);assert.equal(f.run('query',"SELECT locale FROM users WHERE id='s2'").results[0].locale,'en');assert.equal(f.run('query',"SELECT locale FROM users WHERE id='s1'").results[0].locale,'ar');
 f.run('query',"UPDATE enrollment_grants SET revoked_at=? WHERE id='g1'",[epoch()]);
 r=await f.call('progress','s1','POST',{lesson_id:'l2',completed:true});assert.equal(r.status,404);
 r=await f.call('course?id=c1');assert.deepEqual(r.data.lessons.map(x=>x.id),['l1']);
 r=await f.call('favorite','s2','DELETE',{course_id:'c1'});assert.equal(r.status,200);
 r=await f.call('favorites','s2');assert.deepEqual(r.data.courses,[]);
 f.run('query',"UPDATE academies SET status='suspended' WHERE id='a'");
 r=await f.call('catalog');assert.deepEqual(r.data.courses,[]);
 }finally{f.close()}});

test('Disciplines follow visible course supply, not predefined categories or unapproved instructors',async()=>{const f=fixture();try{
 f.run('script',`INSERT INTO disciplines VALUES ('pharm','pharm','صيدلة','Pharmacy'),('dent','dent','أسنان','Dentistry'),('eng','eng','هندسة','Engineering');
 INSERT INTO users(id,display_name,status) VALUES ('teacher2','Teacher 2','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher2','instructor');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher2','approved','reviewer',CURRENT_TIMESTAMP);
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('a2','teacher2','a2','Academy 2','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('p1','a','pharm','p1','Pharmacy','published','reviewer',CURRENT_TIMESTAMP),('p2','a','pharm','p2','Pharmacy second','published','reviewer',CURRENT_TIMESTAMP),('d1','a2','dent','d1','Dentistry','draft',NULL,NULL);`);
 const categories=async()=>Object.fromEntries((await f.call('disciplines')).data.disciplines.map(x=>[x.id,[x.course_count,x.instructor_count]]));
 assert.deepEqual(await categories(),{med:[1,1],pharm:[2,1]});
 assert.deepEqual((await f.call('catalog?discipline=dent')).data.courses,[]);
 f.run('query',"UPDATE courses SET status='published',reviewed_by='reviewer',reviewed_at=CURRENT_TIMESTAMP WHERE id='d1'");
 assert.deepEqual(await categories(),{med:[1,1],pharm:[2,1],dent:[1,1]});
 f.run('query',"UPDATE instructor_profiles SET verification_status='suspended' WHERE user_id='teacher2'");
 assert.equal((await categories()).dent,undefined);
 f.run('query',"UPDATE instructor_profiles SET verification_status='approved' WHERE user_id='teacher2'");
 f.run('query',"DELETE FROM user_roles WHERE user_id='teacher2' AND role_code='instructor'");
 assert.equal((await categories()).dent,undefined);
 assert.equal((await f.call('course?id=d1')).status,404);
 f.run('query',"UPDATE academies SET status='suspended' WHERE id='a'");
 assert.deepEqual(await categories(),{});
 assert.deepEqual((await f.call('catalog')).data.courses,[]);
 assert.equal((await f.call('disciplines',null)).status,401);
 }finally{f.close()}});
