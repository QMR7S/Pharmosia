import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {lecture,validQuestion} from '../src/lecture.mjs';
import {epoch} from '../src/security.mjs';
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
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0019_lecture_layer.sql','0034_showcase_social.sql','0035_watch_tickets.sql','0040_lesson_videos.sql','0041_lesson_discussion.sql','0042_question_bank.sql','0043_question_bank_content.sql'];
function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'lecture-')),file=join(dir,'db.sqlite');
 function exec(o){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,...o}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 const run=(kind,sql,params=[])=>exec({kind,sql,params});
 for(const n of MIGRATIONS)run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('s1','Student 1','active'),('s2','Student 2','active'),('s3','Student 3','active'),('teacher','Teacher','active'),('reviewer','Reviewer','active');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','reviewer',CURRENT_TIMESTAMP);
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
 const env={DB:db,PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const json=(b,status=200)=>Response.json(b,{status});
 async function call(path,id='s1',method='GET',body,requestOrigin=origin){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  const req=new Request(origin+'/api/lecture/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:['teacher','teacher2'].includes(id)?['instructor','student']:['student']};
  const r=await lecture(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 return {call,run,env,lecture,close:()=>rmSync(dir,{recursive:true,force:true})};
}
const Q=[{kind:'mcq',prompt:'Which route has 100% bioavailability?',options:['Oral','IV','IM'],answer:[1],explanation:'IV skips absorption.'},
 {kind:'multi',prompt:'Which are CYP3A4 inhibitors?',options:['Ketoconazole','Rifampicin','Clarithromycin'],answer:[2,0]},
 {kind:'sa',prompt:'Define first-pass metabolism.',answer:'Metabolism of a drug before it reaches systemic circulation.'}];
test('question validator',()=>{
 const all=['mcq','multi','sa'];
 assert.deepEqual(validQuestion(Q[1],all).answer,[0,2]);
 assert.equal(validQuestion({...Q[0],answer:[0,1]},all),null);
 assert.equal(validQuestion({...Q[0],answer:[5]},all),null);
 assert.equal(validQuestion({...Q[0],options:['only one']},all),null);
 assert.equal(validQuestion({...Q[1],answer:[0,0]},all),null);
 assert.equal(validQuestion({...Q[2],options:['x','y']},all).options,null);
 assert.equal(validQuestion(Q[2],['mcq']),null);
 assert.equal(validQuestion({...Q[0],prompt:'x'},all),null);
});
test('real SQLite lecture layer: authoring, hidden answers, scoring, notes, watch, Q&A, moderation, isolation',async()=>{const f=fixture();try{
 let r=await f.call('lesson?id=l2',null);assert.equal(r.status,401);
 // authoring: only the licensed owner
 r=await f.call('questions','s1','POST',{lesson_id:'l2',questions:Q});assert.equal(r.status,404);
 r=await f.call('questions','teacher2','POST',{lesson_id:'l2',questions:Q});assert.equal(r.status,404);
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:Q},'https://evil.test');assert.equal(r.status,403);
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:[...Q,{kind:'mcq',prompt:'bad',options:['a'],answer:[0]}]});assert.equal(r.status,400);
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:Q});assert.equal(r.status,200);const [q1,q2,q3]=r.data.ids;
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:[{...Q[0],id:'not-mine'}]});assert.equal(r.status,400);
 r=await f.call('chapters','teacher','POST',{lesson_id:'l2',chapters:[{at:300,title:'Distribution'},{at:0,title:'Absorption'}]});assert.equal(r.status,200);
 r=await f.call('questions','teacher','POST',{lesson_id:'d1',questions:[Q[0]]});assert.equal(r.status,200);   // draft course is editable
 // student without access sees nothing; expired grant = no access to private lesson
 r=await f.call('lesson?id=l2','s2');assert.equal(r.status,404);
 r=await f.call('lesson?id=d1','s1');assert.equal(r.status,404);
 // enrolled student: questions without answers until answered
 r=await f.call('lesson?id=l2');assert.equal(r.status,200);assert.equal(r.data.questions.length,3);
 assert.ok(r.data.questions.every(x=>!('answer' in x)&&!('explanation' in x)&&!('stats' in x)));
 assert.deepEqual(r.data.chapters.map(c=>c.title),['Absorption','Distribution']);
 r=await f.call('answer','s1','POST',{question_id:q1,picks:[0]});assert.equal(r.data.correct,false);assert.deepEqual(r.data.answer,[1]);assert.equal(r.data.explanation,'IV skips absorption.');
 r=await f.call('answer','s1','POST',{question_id:q1,picks:[1]});assert.equal(r.data.correct,true);assert.equal(r.data.stats.answered,1);assert.equal(r.data.stats.picks['1'],1);
 r=await f.call('answer','s1','POST',{question_id:q1,picks:[0,1]});assert.equal(r.status,400);
 r=await f.call('answer','s1','POST',{question_id:q1,picks:[7]});assert.equal(r.status,400);
 r=await f.call('answer','s1','POST',{question_id:q2,picks:[2,0]});assert.equal(r.data.correct,true);
 r=await f.call('answer','s1','POST',{question_id:q3,self:true});assert.equal(r.status,400);
 r=await f.call('answer','s1','POST',{question_id:q3,text:'Hepatic metabolism before systemic circulation'});assert.equal(r.data.correct,null);assert.match(r.data.answer,/first|systemic/);
 r=await f.call('answer','s1','POST',{question_id:q3,self:true});assert.equal(r.data.correct,true);
 r=await f.call('answer','s3','POST',{question_id:q1,picks:[2]});assert.equal(r.data.stats.answered,2);assert.equal(r.data.stats.correct,1);
 r=await f.call('answer','s2','POST',{question_id:q1,picks:[1]});assert.equal(r.status,404);
 r=await f.call('lesson?id=l2','s3');const mine=r.data.questions.find(x=>x.id===q1);assert.deepEqual(mine.mine.picks,[2]);assert.ok('answer' in mine);assert.ok(!('answer' in r.data.questions.find(x=>x.id===q2)));
 // removing a question keeps answers but hides it
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:[{...Q[1],id:q2},{...Q[0],id:q1}]});assert.equal(r.status,200);
 r=await f.call('lesson?id=l2');assert.deepEqual(r.data.questions.map(x=>x.id),[q2,q1]);
 assert.equal(f.run('query','SELECT count(*) AS n FROM lesson_answers WHERE question_id=?',[q3]).results[0].n,1);
 // notes: own only
 r=await f.call('note','s1','POST',{lesson_id:'l2',at:95,body:'  Vd formula  '});assert.equal(r.status,200);const note=r.data.id;assert.equal(r.data.body,'Vd formula');
 r=await f.call('note','s2','POST',{lesson_id:'l2',at:5,body:'x'});assert.equal(r.status,404);
 r=await f.call('note/delete','s3','POST',{id:note});assert.equal(r.status,404);
 r=await f.call('lesson?id=l2','s3');assert.deepEqual(r.data.notes,[]);
 r=await f.call('lesson?id=l2');assert.equal(r.data.notes[0].body,'Vd formula');
 // watch map
 r=await f.call('watch','s1','POST',{lesson_id:'l2',position:30,duration:600});assert.equal(r.data.slices[1],'1');
 r=await f.call('watch','s1','POST',{lesson_id:'l2',position:590,duration:600});assert.equal(r.data.slices[19],'1');assert.equal(r.data.max,590);
 r=await f.call('watch','s1','POST',{lesson_id:'l2',position:900,duration:600});assert.equal(r.status,400);
 r=await f.call('lesson?id=l2');assert.equal(r.data.watch.position,590);
 // preview lesson: anyone signed in can open and watch, but only enrolled students may post
 r=await f.call('lesson?id=l1','s2');assert.equal(r.status,200);assert.equal(r.data.enrolled,false);
 r=await f.call('thread','s2','POST',{lesson_id:'l1',kind:'q',body:'Question from outside'});assert.equal(r.status,404);
 // Q&A
 r=await f.call('thread','s1','POST',{lesson_id:'l2',kind:'q',body:'Why is Vd large for lipophilic drugs?'});assert.equal(r.status,200);const th=r.data.id;
 r=await f.call('reply','s2','POST',{thread_id:th,body:'I think...'});assert.equal(r.status,404,'no access, no reply');
 r=await f.call('reply','s3','POST',{thread_id:th,body:'I think...'});assert.equal(r.status,200,'a classmate may reply');const peer=r.data.id;
 r=await f.call('reply','s1','POST',{thread_id:th,body:'Thanks!',reply_to:peer});assert.equal(r.status,200,'reply to a reply');
 r=await f.call('like','s1','POST',{kind:'r',id:peer});assert.deepEqual(r.data,{liked:true,likes:1});
 r=await f.call('like','s1','POST',{kind:'r',id:peer});assert.deepEqual(r.data,{liked:false,likes:0});
 r=await f.call('like','s2','POST',{kind:'t',id:th});assert.equal(r.status,404);
 f.run('script',"DELETE FROM lesson_replies WHERE thread_id='"+th+"'");
 r=await f.call('reply','teacher','POST',{thread_id:th,body:'They distribute into tissues.'});assert.equal(r.status,200);const rep=r.data.id;
 r=await f.call('lesson?id=l2','s3');assert.equal(r.data.threads.length,1);assert.equal(r.data.threads[0].replies[0].instructor,true);assert.equal(r.data.threads[0].mine,false);
 r=await f.call('hide','s3','POST',{thread_id:th});assert.equal(r.status,404);
 r=await f.call('hide','teacher','POST',{reply_id:rep});assert.equal(r.status,200);
 r=await f.call('hide','s1','POST',{thread_id:th});assert.equal(r.status,200);
 r=await f.call('lesson?id=l2','s3');assert.equal(r.data.threads.length,0);
 r=await f.call('lesson?id=l2','teacher');assert.equal(r.data.owner,true);assert.equal(r.data.threads[0].hidden,true);assert.ok('answer' in r.data.questions[0]);
 assert.equal(f.run('query',"SELECT count(*) AS n FROM audit_events WHERE action LIKE 'lecture_%'").results[0].n>=5,true);
 // owner overview: counts per lesson, other users get nothing
 r=await f.call('course?id=c1','teacher');assert.equal(r.status,200);assert.equal(r.data.editable,true);
 const l2=r.data.lessons.find(x=>x.id==='l2');assert.equal(l2.questions,2);assert.equal(l2.chapters,2);assert.equal(l2.waiting,0);
 r=await f.call('course?id=c1','teacher2');assert.equal(r.status,404);
 r=await f.call('course?id=c1','s1');assert.equal(r.status,404);
 r=await f.call('thread','s3','POST',{lesson_id:'l2',kind:'q',body:'Unanswered question here'});assert.equal(r.status,200);
 r=await f.call('course?id=c1','teacher');assert.equal(r.data.lessons.find(x=>x.id==='l2').waiting,1);
 // tools: turning quiz/notes/qa off is enforced server-side
 r=await f.call('tools','teacher','POST',{course_id:'c1',tools:{quiz:false,notes:false,qa:false,admin:true}});assert.equal(r.status,400);
 r=await f.call('tools','teacher2','POST',{course_id:'c1',tools:{quiz:false}});assert.equal(r.status,404);
 r=await f.call('tools','teacher','POST',{course_id:'c1',tools:{quiz:false,notes:false,qa:false}});assert.equal(r.status,200);assert.equal(r.data.tools.files,true);
 r=await f.call('lesson?id=l2');assert.deepEqual(r.data.questions,[]);assert.deepEqual(r.data.threads,[]);
 r=await f.call('answer','s1','POST',{question_id:q1,picks:[1]});assert.equal(r.status,404);
 r=await f.call('note','s1','POST',{lesson_id:'l2',at:1,body:'x'});assert.equal(r.status,404);
 r=await f.call('tools','teacher','POST',{course_id:'c1',tools:{quiz:true,qtypes:['mcq']}});assert.equal(r.status,200);
 r=await f.call('questions','teacher','POST',{lesson_id:'l2',questions:[Q[2]]});assert.equal(r.status,400);
 // database constraints back the API
 assert.throws(()=>f.run('query',"INSERT INTO lesson_watch(user_id,lesson_id,course_id,position_seconds,max_seconds,duration_seconds,slices) VALUES ('s3','l2','c1',1,1,10,'012')"));
 assert.throws(()=>f.run('query',"INSERT INTO lesson_questions(id,lesson_id,course_id,position,kind,prompt,options,answer,created_by) VALUES ('x','l2','c1',5,'sa','Prompt here','[\"a\",\"b\"]','\"x\"','teacher')"));
 assert.throws(()=>f.run('query',"INSERT INTO lesson_notes(id,user_id,lesson_id,course_id,at_seconds,body) VALUES ('n','s1','l2','c2',1,'x')"));
}finally{f.close()}});

test('lecture video (unlisted YouTube) and files (KV): owner sets them, only people who may open the lesson get them',async()=>{const f=fixture();try{
 const kv=new Map();f.env.FILES={async put(k,v){kv.set(k,v)},async get(k){const v=kv.get(k);return v?new Blob([v]).stream():null},async delete(k){kv.delete(k)}};
 // video: owner only, link or id, anything else refused
 assert.equal((await f.call('media','s1','POST',{lesson_id:'l2',youtube:'https://youtu.be/dQw4w9WgXcQ'})).status,403);
 assert.equal((await f.call('media','teacher2','POST',{lesson_id:'l2',youtube:'https://youtu.be/dQw4w9WgXcQ'})).status,403);
 assert.equal((await f.call('media','teacher','POST',{lesson_id:'l2',youtube:'https://evil.test/watch?v=dQw4w9WgXcQ'})).data.error,'invalid_youtube');
 assert.equal((await f.call('media','teacher','POST',{lesson_id:'l2',youtube:'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=9'})).data.youtube,'dQw4w9WgXcQ');
 assert.equal((await f.call('lesson?id=l2','s1')).data.media.youtube,'dQw4w9WgXcQ','enrolled student gets the video');
 assert.equal((await f.call('lesson?id=l2','s2')).status,404,'expired grant gets nothing');
 // several videos for one topic: owner saves the list, order and titles kept; the first stays the main video
 assert.equal((await f.call('videos','teacher2','POST',{lesson_id:'l2',videos:[{youtube:'dQw4w9WgXcQ'}]})).status,403);
 assert.equal((await f.call('videos','teacher','POST',{lesson_id:'l2',videos:[{youtube:'https://evil.test/x'}]})).data.error,'invalid_youtube');
 let vr=await f.call('videos','teacher','POST',{lesson_id:'l2',videos:[{youtube:'https://youtu.be/abcdefghijk?si=x',title:'Part one'},{youtube:'dQw4w9WgXcQ',title:''}]});
 assert.deepEqual(vr.data.videos,[{youtube:'abcdefghijk',title:'Part one'},{youtube:'dQw4w9WgXcQ',title:null}]);
 let lm=(await f.call('lesson?id=l2','s1')).data.media;assert.equal(lm.youtube,'abcdefghijk');assert.equal(lm.videos.length,2);
 vr=await f.call('videos','teacher','POST',{lesson_id:'l2',videos:[]});lm=(await f.call('lesson?id=l2','s1')).data.media;assert.equal(lm.youtube,null);assert.deepEqual(lm.videos,[]);
 assert.equal((await f.call('media','teacher','POST',{lesson_id:'l2',youtube:'dQw4w9WgXcQ'})).data.youtube,'dQw4w9WgXcQ');
 assert.deepEqual((await f.call('lesson?id=l2','s1')).data.media.videos,[{youtube:'dQw4w9WgXcQ',title:null}],'single-video save keeps the list in step');
 // files: bytes decide the type; size limit; owner only
 const pdf=new TextEncoder().encode('%PDF-1.7\n'+'x'.repeat(200));
 const up=async(who,lid,name,bytes,type='application/pdf')=>{const r=await f.lecture(new Request(origin+'/api/lecture/file/upload?lesson_id='+lid+'&name='+encodeURIComponent(name),{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':type},body:bytes}),f.env,{id:who,status:'active',roles:['instructor','student']},(b,s=200)=>Response.json(b,{status:s}));return {status:r.status,data:await r.json()}};
 assert.equal((await up('teacher2','l2','x.pdf',pdf)).status,403);
 assert.equal((await up('teacher','l2','evil.pdf',new TextEncoder().encode('<script>alert(1)</script>'))).status,415,'not really a PDF');
 const ok=await up('teacher','l2','ملخص الفصل الأول',pdf);assert.equal(ok.status,201);assert.equal(ok.data.name,'ملخص الفصل الأول.pdf');assert.equal(ok.data.mime,'application/pdf');
 const les=(await f.call('lesson?id=l2','s1')).data;assert.equal(les.files.length,1);assert.ok(!JSON.stringify(les).includes('lf/'),'the storage key never leaves the server');
 const get=async(who)=>{const r=await f.lecture(new Request(origin+'/api/lecture/file?id='+ok.data.id,{headers:{Origin:origin}}),f.env,{id:who,status:'active',roles:['student']},(b,s=200)=>Response.json(b,{status:s}));return r};
 const r1=await get('s1');assert.equal(r1.status,200);assert.equal(r1.headers.get('Content-Type'),'application/pdf');assert.match(r1.headers.get('Content-Security-Policy'),/sandbox/);assert.equal((await r1.text()).slice(0,5),'%PDF-');
 assert.equal((await get('s2')).status,404,'no file without access');
 assert.equal((await get('teacher')).status,200,'the owner can open it');
 assert.equal((await f.call('file/delete','teacher2','POST',{file_id:ok.data.id})).status,403);
 assert.equal((await f.call('file/delete','teacher','POST',{file_id:ok.data.id})).data.deleted,true);
 assert.equal(kv.size,0,'the stored bytes are removed');
 assert.equal((await get('s1')).status,404);
}finally{f.close();}});
