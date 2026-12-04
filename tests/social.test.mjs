import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {social,image} from '../src/social.mjs';
import {learn} from '../src/learn.mjs';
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
const MIGRATIONS=['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0018_account_profile.sql','0027_profile_photo.sql','0028_session_devices.sql','0029_lesson_media.sql','0030_client_errors.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0019_lecture_layer.sql','0020_engagement.sql','0034_showcase_social.sql','0035_watch_tickets.sql','0040_lesson_videos.sql'];
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'social-')),file=join(dir,'db.sqlite');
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
 async function call(path,id='s1',method='GET',body,requestOrigin=origin,mod=social,base='/api/social/'){
  const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1'};if(body!==undefined)headers['Content-Type']='application/json';
  if(id&&TOKENS[id])headers.Cookie='__Host-pharmosia_session='+TOKENS[id];
  const req=new Request(origin+base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  const p=id===null?null:{id,status:'active',roles:['teacher','teacher2'].includes(id)?['instructor','student']:id==='reviewer'?['owner']:['student']};
  const r=await mod(req,env,p,json);return {status:r.status,data:await r.json()};
 }
 const TOKENS={};
 for(const u of ['s1','s2','s3','s9','teacher']){TOKENS[u]=(u+'_tok_'+'y'.repeat(43)).slice(0,43);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[await hash(TOKENS[u]),u])}
 TOKENS.reviewer=('reviewer_tok_'+'z'.repeat(43)).slice(0,43);{const h=await hash(TOKENS.reviewer);run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,unixepoch()-1,unixepoch()+3600)',[h,'reviewer']);run('query',"INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES ('mfa2',?,unixepoch()-1,unixepoch()+300)",[h])}
 return {call,run,env,json,close:()=>rmSync(dir,{recursive:true,force:true})};
}


const JPEG='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD'+'A'.repeat(200);
test('real SQLite showcase and social layer: reviews need access, threaded comments, likes, moderation, public instructor page, pictures',async()=>{const f=await fixture();try{
 let r=await f.call('course?id=c1',null);assert.equal(r.status,401);
 r=await f.call('course?id=c2','s9');assert.equal(r.status,404);                       // drafts are not visible
 r=await f.call('course?id=c1','s9');assert.equal(r.status,200);assert.equal(r.data.can.review,false);assert.equal(r.data.can.comment,false);assert.equal(r.data.summary.count,0);
 // reviews: only with current access, one per student (updates in place), never the instructor
 r=await f.call('review','s9','POST',{course_id:'c1',stars:5});assert.equal(r.status,403);assert.equal(r.data.error,'not_enrolled');
 r=await f.call('review','s2','POST',{course_id:'c1',stars:5});assert.equal(r.status,403);    // expired access
 r=await f.call('review','s1','POST',{course_id:'c1',stars:6});assert.equal(r.status,400);
 r=await f.call('review','s1','POST',{course_id:'c1',stars:4,body:'جيد جداً'},'https://evil.test');assert.equal(r.status,403);
 r=await f.call('review','s1','POST',{course_id:'c1',stars:4,body:'جيد جداً'});assert.equal(r.status,201);const rv=r.data.id;
 r=await f.call('review','s1','POST',{course_id:'c1',stars:5,body:'ممتاز‮'});assert.equal(r.status,201);assert.equal(r.data.id,rv);
 r=await f.call('review','s3','POST',{course_id:'c1',stars:2});assert.equal(r.status,201);
 r=await f.call('course?id=c1','s1');assert.equal(r.data.summary.count,2);assert.equal(r.data.summary.average,3.5);assert.deepEqual(r.data.summary.dist,[1,0,0,1,0]);assert.equal(r.data.mine.stars,5);assert.equal(r.data.mine.body,'ممتاز');
 r=await f.call('course?id=c1&sort=low','s1');assert.equal(r.data.reviews[0].stars,2);
 // the catalogue shows the rating and the instructor id
 const lr=await learn(new Request('https://example.test/api/learn/catalog',{headers:{}}),f.env,{id:'s9',status:'active',roles:['student']},f.json);const cat=await lr.json();
 assert.equal(cat.courses[0].rating,3.5);assert.equal(cat.courses[0].rating_count,2);assert.equal(cat.courses[0].instructor_id,'teacher');
 // comments, questions and Facebook-style replies (one level), under comments and under reviews
 r=await f.call('comment','s9','POST',{course_id:'c1',body:'سؤال بدون اشتراك',kind:'question'});assert.equal(r.status,403);assert.equal(r.data.error,'not_enrolled');   // subscribers only
 r=await f.call('comment','s2','POST',{course_id:'c1',body:'expired access'});assert.equal(r.status,403);
 r=await f.call('comment','s3','POST',{course_id:'c1',body:'هل الكورس يشمل الفصل الثالث؟',kind:'question'});assert.equal(r.status,201);const q1=r.data.id;
 r=await f.call('comment','s3','POST',{course_id:'c2',body:'x'});assert.equal(r.status,404);
 r=await f.call('comment','s3','POST',{course_id:'c1',body:'   '});assert.equal(r.status,400);
 r=await f.call('comment','teacher','POST',{course_id:'c1',body:'نعم، كاملاً',parent_id:q1});assert.equal(r.status,201);const a1=r.data.id;
 r=await f.call('comment','s1','POST',{course_id:'c1',body:'reply to a reply',parent_id:a1});assert.equal(r.status,404);  // one level only
 r=await f.call('comment','teacher','POST',{course_id:'c1',body:'شكراً لتقييمك',review_id:rv});assert.equal(r.status,201);
 r=await f.call('comment','s1','POST',{course_id:'c1',body:'x',review_id:rv,parent_id:q1});assert.equal(r.status,400);
 r=await f.call('course?id=c1','s9');const th=r.data.threads.find(t=>t.id===q1);assert.equal(th.kind,'question');assert.equal(th.replies.length,1);assert.equal(th.replies[0].by_instructor,1);
 assert.equal(r.data.reviews.find(x=>x.id===rv).replies[0].body,'شكراً لتقييمك');
 // notifications: the student hears about the instructor's answer, the instructor about the question and the reviews
 let n=f.run('query',"SELECT title,link FROM user_notifications WHERE user_id='s3'").results;assert.ok(n.some(x=>/ردّ الأستاذ/.test(x.title)&&x.link==='#course-c1'));
 n=f.run('query',"SELECT title FROM user_notifications WHERE user_id='teacher'").results;assert.ok(n.some(x=>/سؤال جديد/.test(x.title)));assert.ok(n.some(x=>/تقييم جديد/.test(x.title)));
 // edit / delete own only
 r=await f.call('comment/edit','s1','POST',{id:q1,body:'hijack'});assert.equal(r.status,404);
 r=await f.call('comment/edit','s3','POST',{id:q1,body:'هل يشمل الفصل الثالث والرابع؟'});assert.equal(r.status,200);
 // likes
 r=await f.call('like','s1','POST',{target:'comment',id:a1,on:true});assert.equal(r.data.likes,1);
 r=await f.call('like','s1','POST',{target:'comment',id:a1,on:true});assert.equal(r.data.likes,1);
 r=await f.call('like','s3','POST',{target:'review',id:rv,on:true});assert.equal(r.data.likes,1);
 r=await f.call('like','s3','POST',{target:'review',id:rv,on:false});assert.equal(r.data.likes,0);
 // moderation: owner/admin with MFA only, with a reason; hidden items leave the page and the average
 r=await f.call('hide','teacher','POST',{target:'review',id:rv,hidden:true,reason:'test'});assert.equal(r.status,403);
 r=await f.call('hide','reviewer','POST',{target:'review',id:rv,hidden:true});assert.equal(r.status,400);
 r=await f.call('hide','reviewer','POST',{target:'review',id:rv,hidden:true,reason:'كلام مسيء'});assert.equal(r.status,200);
 r=await f.call('course?id=c1','s9');assert.equal(r.data.summary.count,1);assert.ok(!r.data.reviews.some(x=>x.id===rv));
 r=await f.call('course?id=c1','reviewer');assert.ok(r.data.reviews.find(x=>x.id===rv).hidden_at);
 r=await f.call('hide','reviewer','POST',{target:'review',id:rv,hidden:false});assert.equal(r.status,200);
 // the author removes their review; writing again brings it back
 r=await f.call('review/delete','s3','POST',{course_id:'c1'});assert.equal(r.status,200);
 r=await f.call('course?id=c1','s3');assert.equal(r.data.mine,null);assert.equal(r.data.summary.count,1);
 r=await f.call('review','s3','POST',{course_id:'c1',stars:3});assert.equal(r.status,201);
 r=await f.call('course?id=c1','s3');assert.equal(r.data.summary.count,2);
 // instructor showcase: only approved instructors; handles normalised; bad ones rejected
 r=await f.call('showcase','s1','POST',{headline:'x'});assert.equal(r.status,403);
 r=await f.call('showcase','teacher','POST',{headline:'أستاذ الصيدلة السريرية',telegram:'https://t.me/dr_pharma',telegram_channel:'@pharma_channel',whatsapp:'07701234567',instagram:'@dr.pharma',reply_time:'hours',terms:'الاشتراك سنوي'});assert.equal(r.status,200);
 r=await f.call('showcase','teacher','POST',{telegram:'bad name!'});assert.equal(r.status,400);assert.deepEqual(r.data.fields,['telegram']);
 r=await f.call('showcase','teacher','POST',{evil:'x'});assert.equal(r.status,400);
 r=await f.call('showcase','teacher');assert.equal(r.data.showcase.telegram,'dr_pharma');assert.equal(r.data.showcase.whatsapp,'9647701234567');
 // pictures: real JPEG/WebP bytes only; served to signed-in accounts
 r=await f.call('image','teacher','POST',{kind:'avatar',data:'data:image/jpeg;base64,'+'QUFB'.repeat(60)});assert.equal(r.status,400);
 r=await f.call('image','s1','POST',{kind:'avatar',data:JPEG});assert.equal(r.status,403);
 r=await f.call('image','teacher','POST',{kind:'avatar',data:JPEG});assert.equal(r.status,201);const img=r.data.id;
 r=await f.call('image','teacher','POST',{kind:'course',course_id:'c1',data:JPEG});assert.equal(r.status,201);const cov=r.data.id;
 r=await f.call('image','teacher2','POST',{kind:'course',course_id:'c1',data:JPEG});assert.equal(r.status,404);
 let im=await image(new Request('https://example.test/api/img/'+img),f.env,{id:'s9',status:'active'},f.json);assert.equal(im.status,200);assert.equal(im.headers.get('Content-Type'),'image/jpeg');assert.match(im.headers.get('Cache-Control'),/immutable/);
 im=await image(new Request('https://example.test/api/img/'+img),f.env,null,f.json);assert.equal(im.status,401);
 r=await f.call('image','teacher','POST',{kind:'avatar',data:null});assert.equal(r.status,200);
 im=await image(new Request('https://example.test/api/img/'+img),f.env,{id:'s9',status:'active'},f.json);assert.equal(im.status,404);   // unused pictures are removed
 // course showcase (cover, Telegram channel, outcomes) by the course owner only
 r=await f.call('course-showcase','teacher2','POST',{course_id:'c1',telegram_channel:'c1_channel'});assert.equal(r.status,404);
 r=await f.call('course-showcase','teacher','POST',{course_id:'c1',telegram_channel:'https://t.me/+AbCdEfGhIjKl',outcomes:'الحسابات الدوائية\nالتداخلات'});assert.equal(r.status,200);
 const cr=await learn(new Request('https://example.test/api/learn/course?id=c1'),f.env,{id:'s9',status:'active',roles:['student']},f.json);const cd=await cr.json();
 assert.equal(cd.course.telegram_channel,'+AbCdEfGhIjKl');assert.equal(cd.course.cover_id,cov);assert.equal(cd.course.instructor_telegram,'dr_pharma');
 // public instructor page
 r=await f.call('instructor?id=teacher','s9');assert.equal(r.status,200);assert.equal(r.data.instructor.headline,'أستاذ الصيدلة السريرية');assert.equal(r.data.courses.length,1);assert.equal(r.data.stats.reviews,2);
 r=await f.call('instructor?id=s1','s9');assert.equal(r.status,404);
}finally{f.close()}});

test('real SQLite watch tickets: one-tap player outside the web view, access checked on every call',async()=>{const f=await fixture();try{
 const {watch}=await import('../src/watch.mjs');
 f.run('script',"INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES ('l1','dQw4w9WgXcQ','teacher'),('l2','abcdefghijk','teacher')");
 const W=async(path,p,body,o='https://example.test')=>{const r=await watch(new Request('https://example.test/api/watch/'+path,{method:'POST',headers:{Origin:o,'CF-Connecting-IP':'192.0.2.9','Content-Type':'application/json'},body:JSON.stringify(body)}),f.env,p,f.json);return {status:r.status,data:await r.json()}};
 const P=id=>({id,status:'active',roles:['student']});
 let r=await W('link',null,{lesson_id:'l1'});assert.equal(r.status,401);
 r=await W('link',P('s9'),{lesson_id:'l2'});assert.equal(r.status,404);              // not a preview, no access
 r=await W('link',P('s9'),{lesson_id:'l1'},'https://evil.test');assert.equal(r.status,403);
 r=await W('link',P('s9'),{lesson_id:'l1'});assert.equal(r.status,201);assert.match(r.data.url,/^https:\/\/example\.test\/learn\/watch\.html#t=[A-Za-z0-9_-]{43}$/);
 const t=r.data.url.split('#t=')[1];
 assert.equal(f.run('query','SELECT count(*) n FROM watch_tickets').results[0].n,1);
 r=await W('open',null,{t});assert.equal(r.status,200);assert.equal(r.data.youtube,'dQw4w9WgXcQ');assert.equal(r.data.viewer,'Student 9');assert.equal(r.data.app,'/app/index.html#course-c1');
 r=await W('progress',null,{t,position:120,duration:600});assert.equal(r.status,200);
 assert.equal(f.run('query',"SELECT position_seconds p FROM lesson_watch WHERE user_id='s9' AND lesson_id='l1'").results[0].p,120);
 r=await W('open',null,{t:'x'.repeat(43)});assert.equal(r.status,410);
 // a subscriber's ticket stops working when access ends
 r=await W('link',P('s1'),{lesson_id:'l2'});assert.equal(r.status,201);const t2=r.data.url.split('#t=')[1];
 r=await W('open',null,{t:t2});assert.equal(r.status,200);assert.deepEqual(r.data.videos,[{youtube:'abcdefghijk',title:null}]);
 // several videos for one topic: the player gets all parts, in order
 f.run('script',"INSERT INTO lesson_videos(id,lesson_id,youtube_id,title,position,created_by) VALUES ('v1','l2','abcdefghijk','Part A',0,'teacher'),('v2','l2','dQw4w9WgXcQ','Part B',1,'teacher')");
 r=await W('open',null,{t:t2});assert.deepEqual(r.data.videos.map(v=>v.title),['Part A','Part B']);
 // the lesson's discussion and notes from the player page, as the ticket's owner and only for its lesson
 r=await W('lecture',null,{t:t2,op:'lesson'});assert.equal(r.status,200);assert.equal(r.data.lesson_id,'l2');
 r=await W('lecture',null,{t:t2,op:'thread',data:{lesson_id:'l2',kind:'q',body:'From the player page'}});assert.equal(r.status,200,JSON.stringify(r.data));
 assert.equal(f.run('query',"SELECT user_id FROM lesson_threads WHERE body='From the player page'").results[0].user_id,'s1');
 r=await W('lecture',null,{t:t2,op:'thread',data:{lesson_id:'l1',kind:'q',body:'Another lesson'}});assert.equal(r.status,404);
 r=await W('lecture',null,{t:t2,op:'hide',data:{}});assert.equal(r.status,400);
 f.run('script',"UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE user_id='s1'");
 r=await W('lecture',null,{t:t2,op:'lesson'});assert.equal(r.status,403);
 r=await W('open',null,{t:t2});assert.equal(r.status,403);assert.equal(r.data.error,'no_access');
 // expired ticket
 f.run('script','UPDATE watch_tickets SET created_at=created_at-20000,expires_at=unixepoch()-1');
 r=await W('open',null,{t});assert.equal(r.status,410);
}finally{f.close()}});
