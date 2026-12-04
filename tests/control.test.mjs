import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codes} from '../src/codes.mjs';
import worker from '../src/worker.mjs';
import {studio} from '../src/studio.mjs';
import {support} from '../src/support.mjs';
import {control,transition} from '../src/control.mjs';
import {hash} from '../src/security.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
const origin='https://example.test',token='a'.repeat(43),now=Math.floor(Date.now()/1000);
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
con.commit()`;
async function fixture(){
 const dir=mkdtempSync(join(tmpdir(),'control-')),file=join(dir,'db.sqlite');
 function run(kind,sql,params=[]){const r=spawnSync('python3',['-c',py],{input:JSON.stringify({file,kind,sql,params}),encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return JSON.parse(r.stdout)}
 for(const n of ['0001_core.sql','0002_auth.sql','0003_learn.sql','0004_studio.sql','0005_control.sql','0006_admin_mfa.sql','0007_management.sql','0008_support.sql','0009_owner_recovery.sql','0010_staff.sql','0011_catalog_control.sql','0012_course_review.sql','0013_access_codes.sql','0014_code_renewals.sql','0015_application_workflow.sql','0016_code_policy_control.sql','0017_course_review_audit.sql','0029_lesson_media.sql','0031_course_publish.sql','0033_publish_activates_academy.sql','0034_showcase_social.sql','0035_watch_tickets.sql'])run('script',readFileSync(new URL('../database/migrations/'+n,import.meta.url),'utf8'));
 run('script',`INSERT INTO users(id,display_name,status) VALUES ('admin','Admin','active'),('student','Student','active'),('other','Other','active'),('support','Support','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('admin','admin'),('student','student'),('other','student'),('support','support');
 INSERT INTO instructor_applications(user_id,specialization,institution,bio) VALUES ('student','Medicine','University','Synthetic test biography'),('other','Science','University','Synthetic test biography');
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('${await hash(token)}','admin',${now-1},${now+3600});`);
 const db={prepare(sql){return{bind(...params){return{all:async()=>run('query',sql,params),first:async()=>run('query',sql,params).results[0]||null,run:async()=>run('query',sql,params)}}}}};
 const env={DB:db,CONTROL_ENABLED:'true',PUBLIC_ORIGIN:origin,AUTH_RATE_LIMIT:{limit:async()=>({success:true})}};
 const admin={id:'admin',status:'active',roles:['admin']};
 async function call(path,p=admin,method='GET',b,reqOrigin=origin){if(path==='decision'&&b?.target_type==='instructor'&&['approve','reject','request_info','allow_reapply'].includes(b.action)&&!Object.hasOwn(b,'expected_revision'))b={...b,expected_revision:run('query','SELECT revision FROM instructor_application_state WHERE user_id=?',[b.target_id]).results[0]?.revision??1};const headers={Origin:reqOrigin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+token};if(b!==undefined)headers['Content-Type']='application/json';const req=new Request(origin+'/api/control/'+path,{method,headers,body:b===undefined?undefined:JSON.stringify(b)});const res=await control(req,env,p,(x,status=200)=>Response.json(x,{status}));return {status:res.status,data:await res.json()};}
 return {file,run,call,env,admin,close:()=>rmSync(dir,{recursive:true,force:true})};
}
test('Control fails closed, MFA binds to active session, role and Origin',async()=>{const f=await fixture();try{
 assert.equal((await f.call('overview',null)).status,401);
 for(const role of ['student','instructor','support'])assert.equal((await f.call('overview',{id:'student',status:'active',roles:[role]})).status,403);
 f.env.CONTROL_ENABLED='false';assert.equal((await f.call('overview')).status,503);f.env.CONTROL_ENABLED='true';
 assert.equal((await f.call('overview')).data.error,'mfa_required');
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 assert.equal((await f.call('overview')).data.counts.pending_applications,2);
 assert.equal((await f.call('overview',{id:'other',status:'active',roles:['admin']})).status,403);
 assert.equal((await f.call('decision',f.admin,'POST',{},'https://evil.test')).status,403);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=? WHERE id='mfa'",[now]);
 assert.equal((await f.call('overview')).status,403);
 }finally{f.close()}});
test('Control atomic decisions, replay denial, immutable audit, no publication',async()=>{const f=await fixture();try{
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 const body={target_type:'instructor',target_id:'student',action:'approve',reason:'Verified synthetic credentials',actor_id:'student',next_status:'owner'};
 let res=await f.call('decision',f.admin,'POST',body);assert.equal(res.status,201);
 assert.equal(f.run('query',"SELECT status FROM instructor_applications WHERE user_id='student'").results[0].status,'approved');
 assert.equal(f.run('query',"SELECT verification_status FROM instructor_profiles WHERE user_id='student'").results[0].verification_status,'approved');
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='student' AND role_code='instructor'").results[0].n,1);
 assert.equal(f.run('query',"SELECT actor_id FROM audit_events WHERE id=?",[res.data.reference]).results[0].actor_id,'admin');
 assert.equal((await f.call('decision',f.admin,'POST',body)).status,409);
 assert.equal((await f.call('decision',f.admin,'POST',{...body,action:'suspend'})).status,201);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='student' AND role_code='instructor'").results[0].n,0);
 assert.equal((await f.call('decision',f.admin,'POST',{...body,action:'reactivate'})).status,201);
 assert.equal((await f.call('decision',f.admin,'POST',{...body,target_id:'other',action:'reject'})).status,201);
 assert.throws(()=>f.run('query','DELETE FROM control_decisions'),/control_audit_immutable/);
 assert.equal(f.run('query','SELECT count(*) n FROM control_decisions').results[0].n,4);
 assert.equal(transition('course','publish'),null);assert.equal(transition('__proto__','approve'),null);
 assert.equal((await f.call('decision',f.admin,'POST',{...body,target_type:'course',action:'publish'})).status,409);
 f.run('query',"UPDATE sessions SET revoked_at=? WHERE user_id='admin'",[now]);
 assert.equal((await f.call('decision',f.admin,'POST',{...body,action:'suspend'})).status,403);
 }finally{f.close()}});

test('Course moderation and transaction rollback are guarded by SQL',async()=>{const f=await fixture();try{
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 const app={target_type:'instructor',target_id:'student',action:'approve',reason:'Synthetic verification'};
 assert.equal((await f.call('decision',f.admin,'POST',app)).status,201);
 f.run('script',`INSERT INTO academies(id,owner_id,slug,name) VALUES ('academy','student','academy','Test academy');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('course','academy','medicine','course','Test course','Synthetic description');
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','course','Section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('lesson','course','sec','Lecture',0,'video');
 INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('review-one','course','student','rights-v1');`);
 const course={target_type:'course',target_id:'course',action:'return',reason:'Content incomplete',expected_submission_id:'review-one'};
 assert.equal((await f.call('decision',f.admin,'POST',{...course,expected_submission_id:null})).status,400);
 let res=await f.call('decision',f.admin,'POST',course);assert.equal(res.status,201);assert.equal(res.data.review_reference,'review-one');assert.equal(f.run('query','SELECT review_submission_id FROM control_decisions WHERE id=?',[res.data.reference]).results[0].review_submission_id,'review-one');
 assert.equal(f.run('query',"SELECT status FROM courses WHERE id='course'").results[0].status,'draft');
 assert.equal((await f.call('decision',f.admin,'POST',course)).status,409);
 f.run('query',"INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('review-two','course','student','rights-v1')");
 assert.equal((await f.call('decision',f.admin,'POST',{...course,action:'reject'})).status,409);
 assert.equal(f.run('query',"SELECT status FROM courses WHERE id='course'").results[0].status,'review');
 assert.throws(()=>f.run('query',"INSERT INTO control_decisions(id,actor_id,mfa_id,target_type,target_id,action,previous_status,next_status,reason,review_submission_id) VALUES ('stale-db','admin','mfa','course','course','reject','review','rejected','Synthetic stale review','review-one')"),/course_review_reference_denied/);
 assert.equal((await f.call('decision',f.admin,'POST',{...course,action:'reject',expected_submission_id:'review-two'})).status,201);
 const decisions=(await f.call('audit')).data.items.filter(x=>x.target_type==='course');assert.deepEqual(decisions.map(x=>x.review_submission_id).sort(),['review-one','review-two']);
 assert.equal(f.run('query',"SELECT status FROM courses WHERE id='course'").results[0].status,'rejected');
 // Phase 2: publishing — only a reviewed course with real content, against its latest submission, never by its own instructor
 f.run('script',`INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('course2','academy','medicine','course2','Second course','Synthetic description');
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec2','course2','Section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('lesson2','course2','sec2','Lecture',0,'video');
 INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('review-c2','course2','student','rights-v1');`);
 const pub={target_type:'course',target_id:'course2',action:'approve',reason:'Reviewed content and rights',expected_submission_id:'review-c2'};
 assert.equal((await f.call('decision',f.admin,'POST',pub)).status,409,'no video or file yet: cannot publish');
 f.run('query',"INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES ('lesson2','dQw4w9WgXcQ','student')");
 assert.equal((await f.call('decision',f.admin,'POST',{...pub,expected_submission_id:'review-one'})).status,409,'a stale submission is refused');
 res=await f.call('decision',f.admin,'POST',pub);assert.equal(res.status,201);assert.equal(res.data.status,'published');
 assert.equal(f.run('query',"SELECT status FROM courses WHERE id='course2'").results[0].status,'published');
 assert.equal(f.run('query',"SELECT a.status FROM academies a JOIN courses c ON c.academy_id=a.id WHERE c.id='course2'").results[0].status,'active','publishing activates the teacher’s draft academy so students can see the course');
 assert.equal((await f.call('decision',f.admin,'POST',pub)).status,409,'only once');
 // Fail the core audit insert and verify the entire approval is rolled back.
 f.run('script',"CREATE TRIGGER test_fail_audit BEFORE INSERT ON audit_events WHEN NEW.target_id='other' BEGIN SELECT RAISE(ABORT,'test audit failure'); END;");
 await assert.rejects(f.call('decision',f.admin,'POST',{...app,target_id:'other'}),/test audit failure/);
 assert.equal(f.run('query',"SELECT status FROM instructor_applications WHERE user_id='other'").results[0].status,'pending');
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='other' AND role_code='instructor'").results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM control_decisions WHERE target_id='other'").results[0].n,0);
 f.run('query',"DELETE FROM admin_mfa_sessions WHERE id='mfa'");
 assert.equal(f.run('query','SELECT count(*) n FROM control_decisions').results[0].n,4);   // + the course published above
 assert.equal((await f.call('overview')).status,403);
 }finally{f.close()}});

test('Owner-only management, protected roles, session revocation and academy state transitions',async()=>{const f=await fixture();try{
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 const body={target_type:'user',target_id:'student',action:'suspend',reason:'Synthetic policy test'};
 assert.equal((await f.call('users')).status,403);
 assert.equal((await f.call('manage',f.admin,'POST',body)).status,403);
 // Claiming owner in memory is insufficient: SQL rechecks current role.
 const owner={...f.admin,roles:['owner']};
 assert.equal((await f.call('manage',owner,'POST',body)).status,409);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 assert.equal((await f.call('users',owner)).status,200);
 f.run('query',"INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES ('student-test','student',?,?)",[now-1,now+3600]);
 assert.equal((await f.call('manage',owner,'POST',body)).status,201);
 assert.equal(f.run('query',"SELECT status FROM users WHERE id='student'").results[0].status,'suspended');
 assert.notEqual(f.run('query',"SELECT revoked_at FROM sessions WHERE token_hash='student-test'").results[0].revoked_at,null);
 assert.equal((await f.call('manage',owner,'POST',body)).status,409);
 assert.equal((await f.call('manage',owner,'POST',{...body,action:'reactivate'})).status,201);
 assert.equal((await f.call('manage',owner,'POST',{...body,target_id:'admin'})).status,409);
 assert.equal((await f.call('manage',owner,'POST',{...body,target_id:'support'})).status,409);
 assert.equal((await f.call('manage',owner,'POST',{...body,target_type:'role',target_id:'support',action:'grant_owner'})).status,409);
 assert.equal((await f.call('manage',owner,'POST',{...body,target_type:'role',target_id:'support',action:'revoke_support'})).status,201);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='support' AND role_code='support'").results[0].n,0);
 assert.equal((await f.call('decision',owner,'POST',{target_type:'instructor',target_id:'student',action:'approve',reason:'Verified synthetic credentials'})).status,201);
 f.run('query',"INSERT INTO academies(id,owner_id,slug,name) VALUES ('academy','student','academy','Test academy')");
 const academy={target_type:'academy',target_id:'academy',action:'activate',reason:'Synthetic academy review'};
 assert.equal((await f.call('manage',owner,'POST',academy)).status,201);
 assert.equal((await f.call('manage',owner,'POST',{...academy,action:'suspend'})).status,201);
 assert.equal((await f.call('manage',owner,'POST',{...academy,action:'restore_draft'})).status,201);
 assert.equal(f.run('query',"SELECT status FROM academies WHERE id='academy'").results[0].status,'draft');
 assert.throws(()=>f.run('query','DELETE FROM management_decisions'),/management_audit_immutable/);
 assert.equal((await f.call('management-audit',owner)).data.items.length,6);
 // Fail the core audit insert and ensure user state and detailed audit roll back.
 f.run('script',"CREATE TRIGGER test_fail_management BEFORE INSERT ON audit_events WHEN NEW.target_id='other' BEGIN SELECT RAISE(ABORT,'test management rollback'); END;");
 await assert.rejects(f.call('manage',owner,'POST',{...body,target_id:'other'}),/test management rollback/);
 assert.equal(f.run('query',"SELECT status FROM users WHERE id='other'").results[0].status,'active');
 }finally{f.close()}});

test('Support tickets are tenant-scoped, bounded and resolved only through MFA administration',async()=>{const f=await fixture();try{
 f.env.SUPPORT_ENABLED='true';
 const student={id:'student',status:'active',roles:['student']},other={id:'other',status:'active',roles:['student']};
 const studentToken='b'.repeat(43),otherToken='c'.repeat(43);
 for(const [u,t] of [['student',studentToken],['other',otherToken]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 async function call(p,tk,method='GET',b,requestOrigin=origin){const headers={Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+tk};if(b)headers['Content-Type']='application/json';const req=new Request(origin+'/api/support/tickets',{method,headers,body:b?JSON.stringify(b):undefined});const res=await support(req,f.env,p,(x,status=200)=>Response.json(x,{status}));return {status:res.status,data:await res.json()}}
 const b={category:'technical',subject:'Test ticket',message:'Synthetic support request'};
 assert.equal((await call(null,studentToken)).status,401);
 assert.equal((await call(student,studentToken,'POST',b,'https://evil.test')).status,403);
 assert.equal((await call(student,otherToken,'POST',b)).status,401);
 const first=await call(student,studentToken,'POST',b);assert.equal(first.status,201);
 for(let i=0;i<4;i++)assert.equal((await call(student,studentToken,'POST',b)).status,201);
 assert.equal((await call(student,studentToken,'POST',b)).status,429);
 assert.equal((await call(other,otherToken)).data.items.length,0);
 assert.equal((await call(student,studentToken)).data.items.length,5);
 assert.equal((await f.call('support',f.admin)).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 assert.equal((await f.call('support',f.admin)).data.items.length,5);
 assert.equal((await f.call('support/resolve',student,'POST',{ticket_id:first.data.id,reply:'Test reply'})).status,403);
 assert.equal((await f.call('support/resolve',f.admin,'POST',{ticket_id:first.data.id,reply:'Test reply'})).status,201);
 assert.equal((await f.call('support/resolve',f.admin,'POST',{ticket_id:first.data.id,reply:'Duplicate reply'})).status,409);
 const item=(await call(student,studentToken)).data.items.find(x=>x.id===first.data.id);assert.equal(item.status,'closed');assert.equal(item.reply,'Test reply');
 assert.equal((await call(other,otherToken)).data.items.length,0);
 assert.equal((await call(student,studentToken,'POST',b)).status,201);
 assert.throws(()=>f.run('query','DELETE FROM support_resolutions'),/support_resolution_immutable/);
 }finally{f.close()}});

test('Owner catalog management, audit visibility and non-financial entitlement revocation',async()=>{const f=await fixture();try{
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 const owner={...f.admin,roles:['owner']};
 const b={action:'discipline_create',slug:'test-design',name_ar:'تصميم تجريبي',name_en:'Test design',reason:'Synthetic catalog test'};
 assert.equal((await f.call('catalog/decision',f.admin,'POST',b)).status,403);
 assert.equal((await f.call('service-status',f.admin)).status,403);
 assert.equal((await f.call('catalog/decision',owner,'POST',b)).status,403);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 const created=await f.call('catalog/decision',owner,'POST',b);assert.equal(created.status,201);
 const id=created.data.target_id;
 assert.equal((await f.call('catalog/decision',owner,'POST',b)).status,409);
 const ren={action:'discipline_rename',target_id:id,previous_ar:b.name_ar,previous_en:b.name_en,name_ar:'تصميم جديد',name_en:'New design',reason:'Synthetic rename'};
 assert.equal((await f.call('catalog/decision',owner,'POST',ren)).status,201);
 assert.equal((await f.call('catalog/decision',owner,'POST',ren)).status,409);
 assert.equal(f.run('query','SELECT slug,name_en FROM disciplines WHERE id=?',[id]).results[0].name_en,'New design');
 assert.equal((await f.call('service-status',owner)).data.items[0].commercial_publishing,false);
 assert.equal((await f.call('access',owner)).data.features.staff,false);
 assert.equal((await f.call('decision',owner,'POST',{target_type:'instructor',target_id:'student',action:'approve',reason:'Synthetic approval'})).status,201);
 f.run('query',"INSERT INTO academies(id,owner_id,slug,name) VALUES ('academy','student','academy','Test academy')");
 f.run('query',"INSERT INTO courses(id,academy_id,discipline_id,slug,title) VALUES ('course','academy',?,'course','Synthetic course')",[id]);
 for(const source of ['manual','purchase'])f.run('query',"INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES (?,'other','course',?,?,?)",[source,source,source,now-1]);
 const revoke={action:'entitlement_revoke',target_id:'manual',reason:'Synthetic revocation'};
 assert.equal((await f.call('catalog/decision',owner,'POST',{...revoke,target_id:'purchase'})).status,409);
 assert.equal((await f.call('catalog/decision',owner,'POST',revoke)).status,201);
 assert.equal((await f.call('catalog/decision',owner,'POST',revoke)).status,409);
 assert.notEqual(f.run('query',"SELECT revoked_at FROM enrollment_grants WHERE id='manual'").results[0].revoked_at,null);
 assert.equal(f.run('query',"SELECT revoked_at FROM enrollment_grants WHERE id='purchase'").results[0].revoked_at,null);
 assert.equal((await f.call('catalog-audit',owner)).data.items.length,3);
 assert.ok((await f.call('system-audit',owner)).data.items.some(x=>x.action==='entitlement_revoke'));
 assert.throws(()=>f.run('query','DELETE FROM catalog_decisions'),/catalog_audit_immutable/);
 }finally{f.close()}});

test('Course review detail requires MFA, shows metadata and never exposes private storage paths or publication approval',async()=>{const f=await fixture();try{
 assert.equal((await f.call('course-review?id=course')).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 assert.equal((await f.call('decision',f.admin,'POST',{target_type:'instructor',target_id:'student',action:'approve',reason:'Synthetic review'})).status,201);
 f.run('script',`INSERT INTO academies(id,owner_id,slug,name) VALUES ('academy','student','academy','Test academy');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('course','academy','medicine','course','Test course','Synthetic description');
 INSERT INTO sections(id,course_id,title,position) VALUES ('sec','course','Section',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('lesson','course','sec','Lecture',0,'video');
 INSERT INTO assets(id,lesson_id,object_key,media_type,bytes,status) VALUES ('asset','lesson','private/key','video/mp4',100,'ready');
 INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('submission','course','student','rights-v1');`);
 const r=await f.call('course-review?id=course');assert.equal(r.status,200);assert.equal(r.data.course.status,'review');assert.equal(r.data.declaration.policy_version,'rights-v1');assert.equal(r.data.declaration.reference,'submission');assert.equal(r.data.lessons[0].ready_asset_records,1);
 assert.equal(r.data.rights_verified,false);assert.equal(r.data.delivery_verified,false);assert.equal(r.data.publication_allowed,false);assert.equal(JSON.stringify(r.data).includes('private/key'),false);
 assert.equal((await f.call('course-review?id=missing')).status,404);
 assert.equal((await f.call('course-review?id=course',{id:'student',status:'active',roles:['student']})).status,403);
 assert.equal((await f.call('decision',f.admin,'POST',{target_type:'course',target_id:'course',action:'publish',reason:'Synthetic attempt'})).status,409);
 }finally{f.close()}});

test('One-time activation codes are account-bound, scope-bound, audited and separate from payments',async()=>{const f=await fixture();try{
 f.env.CODES_ENABLED='true';
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 const owner={...f.admin,roles:['owner']};
 const issue={recipient_id:'student',duration_days:365,reason:'Synthetic license'};
 assert.equal((await f.call('codes/issue',owner,'POST',issue)).status,409);
 assert.equal((await f.call('decision',owner,'POST',{target_type:'instructor',target_id:'student',action:'approve',reason:'Synthetic approval'})).status,201);
 const teacher={id:'student',status:'active',roles:['student','instructor']},student={id:'other',status:'active',roles:['student']};
 const tt='b'.repeat(43),ot='c'.repeat(43);
 for(const [u,tk] of [[teacher,tt],[student,ot]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(tk),u.id,now-1,now+3600]);
 async function call(p,tk,path,b,origin0=origin,handler=codes){const prefix=handler===studio?'/api/studio/':'/api/codes/';const req=new Request(origin+prefix+path,{method:b===undefined?'GET':'POST',headers:{Origin:origin0,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+tk,...(b===undefined?{}:{'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)});const res=await handler(req,f.env,p,(x,status=200)=>Response.json(x,{status}));return {status:res.status,data:await res.json()}}
 for(const flag of [undefined,'false','true']){f.env.CODES_ENABLED=flag;const denied=await call(teacher,tt,'overview',undefined,origin,studio);assert.equal(denied.status,403);assert.equal(denied.data.error,'instructor_license_required');assert.equal((await call(teacher,tt,'academy',{name:'Unauthorized academy'},origin,studio)).status,403);}
 f.env.CODES_ENABLED='true';
 const lic=await f.call('codes/issue',owner,'POST',issue);assert.equal(lic.status,201);
 assert.equal((await f.call('codes/issue',owner,'POST',issue)).status,409);
 assert.equal((await call(student,ot,'redeem',{code:lic.data.code})).status,409);
 assert.equal((await call(teacher,tt,'redeem',{code:lic.data.code},'https://evil.test')).status,403);
 f.env.CODES_REDEEM_ENABLED='false';assert.equal((await call(teacher,tt,'redeem',{code:lic.data.code})).status,503);delete f.env.CODES_REDEEM_ENABLED;
 assert.equal((await call(teacher,tt,'redeem',{code:lic.data.code})).status,201);
 assert.equal((await call(teacher,tt,'redeem',{code:lic.data.code})).status,409);
 assert.equal((await call(teacher,tt,'status')).data.active,true);
 assert.equal((await call(teacher,tt,'overview',undefined,origin,studio)).status,200);
 const originalEnd=f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[lic.data.id]).results[0].ends_at;
 const renewal=await f.call('codes/issue',owner,'POST',{...issue,duration_days:30});assert.equal(renewal.status,201);
 const renewed=await call(teacher,tt,'redeem',{code:renewal.data.code});assert.equal(renewed.status,201);assert.equal(renewed.data.status,'renewed');
 assert.equal(renewed.data.renewal.result_ends_at,originalEnd+30*86400);
 assert.equal(f.run('query',"SELECT count(*) n FROM instructor_licenses WHERE user_id='student'").results[0].n,1);
 assert.equal((await call(teacher,tt,'redeem',{code:renewal.data.code})).status,409);
 const pendingRenewal=await f.call('codes/issue',owner,'POST',{...issue,duration_days:7});assert.equal(pendingRenewal.status,201);
 f.run('query',"INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('academy','student','academy','Test academy','active')");
 f.run('query',"INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('course','academy','medicine','course','Test course','published','admin',CURRENT_TIMESTAMP)");
 const b={recipient_id:'other',course_id:'course',duration_days:10,reason:'Synthetic enrollment'};
 assert.equal((await call(student,ot,'issue',b)).status,403);
 assert.equal((await call(teacher,tt,'issue',{...b,course_id:'wrong'})).status,409);
 f.env.CODES_ISSUE_ENABLED='false';assert.equal((await call(teacher,tt,'issue',b)).status,503);delete f.env.CODES_ISSUE_ENABLED;
 const code=await call(teacher,tt,'issue',b);assert.equal(code.status,201);
 assert.equal((await call(student,ot,'redeem',{code:code.data.code})).status,201);
 assert.equal((await call(student,ot,'redeem',{code:code.data.code})).status,409);
 const courseEnd=f.run('query',"SELECT ends_at FROM enrollment_grants WHERE id=?",[code.data.id]).results[0].ends_at;
 const nextCourse=await call(teacher,tt,'issue',{...b,duration_days:5});assert.equal(nextCourse.status,201);
 const nextGrant=await call(student,ot,'redeem',{code:nextCourse.data.code});assert.equal(nextGrant.status,201);assert.equal(nextGrant.data.renewal.result_ends_at,courseEnd+5*86400);
 const lifetime=await call(teacher,tt,'issue',{...b,duration_days:null});assert.equal(lifetime.status,201);
 assert.equal((await call(student,ot,'redeem',{code:lifetime.data.code})).data.renewal.result_ends_at,null);
 assert.equal(f.run('query',"SELECT ends_at,source,revoked_at FROM enrollment_grants WHERE id=?",[code.data.id]).results[0].ends_at,null);
 assert.equal(f.run('query',"SELECT count(*) n FROM enrollment_grants WHERE user_id='other' AND course_id='course'").results[0].n,1);
 assert.equal((await call(teacher,tt,'issue',b)).status,409);
 f.run('query',"INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('course2','academy','medicine','course2','Other course','published','admin',CURRENT_TIMESTAMP)");
 f.run('query',"INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) VALUES ('free2','other','course2','free','free2',?,?)",[now-100,now+3600]);
 const separate=await call(teacher,tt,'issue',{...b,course_id:'course2',duration_days:3});assert.equal(separate.status,201);
 const separateRedeemed=await call(student,ot,'redeem',{code:separate.data.code});assert.equal(separateRedeemed.status,201);assert.equal(separateRedeemed.data.renewal.mode,'separate');assert.equal(separateRedeemed.data.renewal.result_starts_at,now+3600);
 assert.equal(f.run('query',"SELECT ends_at FROM enrollment_grants WHERE id='free2'").results[0].ends_at,now+3600);
 assert.equal(f.run('query',"SELECT source FROM enrollment_grants WHERE id=?",[separate.data.id]).results[0].source,'manual');
 const scheduledRenewal=await call(teacher,tt,'issue',{...b,course_id:'course2',duration_days:2});assert.equal(scheduledRenewal.status,201);
 const scheduled=await call(student,ot,'redeem',{code:scheduledRenewal.data.code});assert.equal(scheduled.status,201);assert.equal(scheduled.data.renewal.mode,'extend');assert.equal(scheduled.data.renewal.result_starts_at,now+3600);assert.equal(scheduled.data.renewal.result_ends_at,now+3600+5*86400);
 assert.throws(()=>f.run('query','DELETE FROM code_renewals'),/code_audit_immutable/);
 f.env.CODES_ENABLED='false';
 assert.equal((await call(teacher,tt,'overview',undefined,origin,studio)).status,200);
 f.env.CODES_CANCEL_ENABLED='false';assert.equal((await f.call('codes/cancel',owner,'POST',{code_id:lic.data.id,reason:'Synthetic license withdrawal'})).status,503);delete f.env.CODES_CANCEL_ENABLED;
 assert.equal((await f.call('codes/cancel',owner,'POST',{code_id:renewal.data.id,reason:'Synthetic license withdrawal'})).status,201);
 assert.equal((await call(teacher,tt,'overview',undefined,origin,studio)).status,403);
 f.env.CODES_ENABLED='true';assert.equal((await call(teacher,tt,'redeem',{code:pendingRenewal.data.code})).status,409);
 assert.equal(f.run('query','SELECT consumed_at FROM access_codes WHERE id=?',[pendingRenewal.data.id]).results[0].consumed_at,null);
 assert.equal(f.run('query','SELECT revoked_at FROM enrollment_grants WHERE id=?',[code.data.id]).results[0].revoked_at,null);
 const list=await f.call('codes/list',owner);assert.equal(list.data.items.length,8);assert.equal(JSON.stringify(list.data).includes(lic.data.code),false);
 assert.equal('code_hash' in list.data.items[0],false);
 assert.equal(list.data.counts.total,8);assert.equal(list.data.counts.revoked,1);
 const filtered=await f.call('codes/list?kind=course&status=redeemed&q=course2',owner);assert.equal(filtered.status,200);assert.equal(filtered.data.items.length,2);
 assert.equal((await f.call('codes/list?status=unknown',owner)).status,400);
 assert.equal((await f.call('codes/list?page=-1',owner)).status,400);
 assert.equal((await f.call('codes/licenses',f.admin)).status,403);
 assert.equal((await f.call('codes/licenses?status=active',owner)).data.items.length,0);
 const licenses=await f.call('codes/licenses?status=revoked&q=student',owner);assert.equal(licenses.status,200);assert.equal(licenses.data.items.length,1);assert.equal(licenses.data.items[0].id,lic.data.id);assert.equal(licenses.data.items[0].renewal_count,1);
 assert.equal((await f.call('codes/renewals?q='+lic.data.id,owner)).data.items.length,1);
 assert.equal((await f.call('codes/policy',owner)).data.items[0].version,'renewal-v1');
 assert.equal((await f.call('codes/unknown/list',owner)).status,404);
 const own=await call(teacher,tt,'list');assert.equal(own.status,200);assert.equal(own.data.items.length,5);assert.equal(own.data.counts.total,5);assert.ok(own.data.items.every(x=>x.kind==='course'&&x.issuer_id===teacher.id));assert.equal(own.data.items.find(x=>x.id===code.data.id).entitlement_status,'active');assert.equal(own.data.items.find(x=>x.id===code.data.id).entitlement_ends_at,null);
 assert.equal((await call(teacher,tt,'list?kind=instructor')).status,400);assert.equal((await call(student,ot,'list')).status,403);
 assert.equal((await call(teacher,tt,'renewals')).data.items.length,4);assert.equal((await call(teacher,tt,'renewals?q='+lic.data.id)).data.items.length,0);
 assert.equal((await call(teacher,tt,'cancel',{code_id:code.data.id,reason:'Cannot revoke used student code'})).status,409);
 assert.equal((await call(teacher,tt,'issue',b)).status,403);
 f.run('query',"UPDATE instructor_profiles SET verification_status='suspended' WHERE user_id='student'");
 assert.equal((await call(teacher,tt,'list')).status,403);
 }finally{f.close()}});

test('Application reference, revision-safe review, applicant-scoped feedback and controlled reapplication',async()=>{const f=await fixture();try{
 const stu={id:'student',status:'active',roles:['student']},oth={id:'other',status:'active',roles:['student']},st='b'.repeat(43),ot='c'.repeat(43);
 for(const [u,t] of [[stu,st],[oth,ot]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u.id,now-1,now+3600]);
 async function app(p,tk,path='application',b,requestOrigin=origin){const req=new Request(origin+'/api/studio/'+path,{method:b===undefined?'GET':'POST',headers:{Origin:requestOrigin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+tk,...(b===undefined?{}:{'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)});const r=await studio(req,f.env,p,(x,status=200)=>Response.json(x,{status}));return {status:r.status,data:await r.json()}}
 const a=(await app(stu,st)).data.application,other=(await app(oth,ot)).data.application;assert.match(a.reference,/^PHM-[A-F0-9]{20}$/);assert.notEqual(a.reference,other.reference);assert.equal(a.revision,1);assert.equal(a.license_state,'not_approved');
 const cmd={target_type:'instructor',target_id:'student',action:'request_info',reason:'Internal review note not for applicant',applicant_message:'Please clarify teaching experience',expected_revision:1};
 assert.equal((await f.call('decision',f.admin,'POST',cmd)).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,applicant_message:null})).status,400);
 assert.equal((await f.call('decision',f.admin,'POST',cmd)).status,201);
 assert.equal((await f.call('decision',f.admin,'POST',cmd)).status,409);
 const pending=(await app(stu,st)).data.application;assert.equal(pending.action_required,'info');assert.equal(pending.public_message,cmd.applicant_message);assert.ok(!JSON.stringify(pending).includes(cmd.reason));assert.equal((await app(oth,ot)).data.application.public_message,null);
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,action:'approve'})).status,409);
 const revision={expected_revision:1,specialization:'Clinical medicine',institution:'University',bio:'Updated professional teaching biography'};
 assert.equal((await app(oth,st,'application/respond',revision)).status,409);
 assert.equal((await app(stu,st,'application/respond',revision,'https://evil.test')).status,403);
 assert.equal((await app(stu,st,'application/respond',revision)).status,201);
 assert.equal((await app(stu,st,'application/respond',revision)).status,409);
 const revised=(await app(stu,st)).data.application;assert.equal(revised.reference,a.reference);assert.equal(revised.revision,2);assert.equal(revised.action_required,'none');assert.equal(revised.specialization,revision.specialization);
 assert.equal(f.run('query',"SELECT specialization FROM instructor_application_revisions WHERE user_id='student' AND revision=1").results[0].specialization,'Medicine');
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,action:'reject'})).status,409);
 const reject={...cmd,action:'reject',expected_revision:2,applicant_message:'Please provide further professional experience'};
 assert.equal((await f.call('decision',f.admin,'POST',reject)).status,201);
 assert.equal((await app(stu,st)).data.application.public_message,reject.applicant_message);
 assert.equal((await app(stu,st,'application/respond',{...revision,expected_revision:2})).status,409);
 assert.equal((await f.call('decision',f.admin,'POST',{...reject,action:'allow_reapply',applicant_message:'You may submit updated information'})).status,201);
 assert.equal((await app(stu,st,'application/respond',{...revision,expected_revision:2})).status,201);
 const final=(await app(stu,st)).data.application;assert.equal(final.revision,3);assert.equal(final.status,'pending');assert.equal(final.reference,a.reference);
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,action:'approve',expected_revision:null})).status,400);
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,action:'approve',expected_revision:3,applicant_message:'Application approved'})).status,201);
 assert.equal((await app(stu,st)).data.application.license_state,'approved_unlicensed');
 assert.throws(()=>f.run('query',"DELETE FROM instructor_application_events"),/application_audit_immutable/);
 assert.throws(()=>f.run('query',"DELETE FROM instructor_application_revisions"),/application_audit_immutable/);
 assert.equal(f.run('query',"SELECT count(*) n FROM instructor_licenses").results[0].n,0);
 assert.equal((await f.call('decision',f.admin,'POST',{...cmd,target_id:'admin'})).status,409);
 }finally{f.close()}});

test('Owner policy changes enforce bounded issuance atomically and preserve existing terms',async()=>{const f=await fixture();try{
 f.env.CODES_ENABLED='true';
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['mfa',await hash(token),now,now+300]);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 const owner={...f.admin,roles:['owner']};
 const teacher={id:'student',status:'active',roles:['student','instructor']},student={id:'other',status:'active',roles:['student']},tt='b'.repeat(43),ot='c'.repeat(43);
 assert.equal((await f.call('decision',owner,'POST',{target_type:'instructor',target_id:'student',action:'approve',reason:'Synthetic teacher approval'})).status,201);
 for(const [u,t] of [[teacher,tt],[student,ot]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u.id,now-1,now+3600]);
 async function call(p,tk,path,b){const req=new Request(origin+'/api/codes/'+path,{method:b===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+tk,...(b===undefined?{}:{'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)});const r=await codes(req,f.env,p,(x,status=200)=>Response.json(x,{status}));return {status:r.status,data:await r.json()}}
 const issue={recipient_id:'student',duration_days:365,reason:'Synthetic instructor license'};
 const first=await f.call('codes/issue',owner,'POST',issue);assert.equal(first.status,201);
 assert.equal((await call(teacher,tt,'redeem',{code:first.data.code})).status,201);
 const originalEnd=f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[first.data.id]).results[0].ends_at;
 const pending=await f.call('codes/issue',owner,'POST',{...issue,duration_days:5});assert.equal(pending.status,201);
 const base=(await f.call('codes/policy',owner)).data.items[0];assert.equal(base.pending_renewals,1);
 const cmd={expected_issuance_version:base.issuance_version,expected_renewal_version:base.version,instructor_enabled:true,course_enabled:true,unused_course_cap:1,daily_course_cap:2,validity_days:2,max_duration_days:10,instructor_lifetime:false,course_lifetime:false,acknowledge_renewal_invalidation:false,reason:'Synthetic limit adjustment'};
 assert.equal((await f.call('codes/policy',f.admin,'POST',cmd)).status,403);
 assert.equal((await f.call('codes/policy',owner,'POST',{...cmd,daily_course_cap:201})).status,400);
 assert.equal((await f.call('codes/policy',owner,'POST',{...cmd,course_enabled:false})).status,409);
 const changed=await f.call('codes/policy',owner,'POST',cmd);assert.equal(changed.status,201);
 assert.equal((await f.call('codes/policy',owner,'POST',cmd)).status,409);
 const policy=(await f.call('codes/policy',owner)).data.items[0];assert.equal(policy.version,base.version);assert.equal(policy.issuance_version,changed.data.reference);assert.equal(policy.pending_renewals,1);
 assert.equal((await call(teacher,tt,'redeem',{code:pending.data.code})).status,201);
 assert.equal(f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[first.data.id]).results[0].ends_at,originalEnd+5*86400);
 assert.equal((await f.call('codes/issue',owner,'POST',{...issue,duration_days:11})).status,409);
 assert.equal((await f.call('codes/issue',owner,'POST',{...issue,duration_days:null})).status,409);
 const next=await f.call('codes/issue',owner,'POST',{...issue,duration_days:2});assert.equal(next.status,201);
 assert.ok(Math.abs(next.data.expires_at-Math.floor(Date.now()/1000)-2*86400)<=5);
 f.run('script',`INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('pol-academy','student','pol-academy','Policy academy','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('pol-course1','pol-academy','medicine','pol-course1','Policy course 1','published','admin',CURRENT_TIMESTAMP),('pol-course2','pol-academy','medicine','pol-course2','Policy course 2','published','admin',CURRENT_TIMESTAMP),('pol-course3','pol-academy','medicine','pol-course3','Policy course 3','published','admin',CURRENT_TIMESTAMP);`);
 const course={recipient_id:'other',course_id:'pol-course1',duration_days:2,reason:'Synthetic course issuance'};
 assert.equal((await call(teacher,tt,'issue',{...course,duration_days:null})).status,409);
 const c1=await call(teacher,tt,'issue',course);assert.equal(c1.status,201);
 assert.equal((await call(teacher,tt,'issue',{...course,course_id:'pol-course2'})).status,409);
 assert.equal((await call(teacher,tt,'cancel',{code_id:c1.data.id,reason:'Synthetic cancellation'})).status,201);
 const c2=await call(teacher,tt,'issue',{...course,course_id:'pol-course2'});assert.equal(c2.status,201);
 assert.equal((await call(student,ot,'redeem',{code:c2.data.code})).status,201);
 assert.equal((await call(teacher,tt,'issue',{...course,course_id:'pol-course3'})).status,409);
 const listing=await call(teacher,tt,'list');assert.equal(listing.data.limits.daily,2);assert.equal(listing.data.limits.unused,1);
 const toggle={...cmd,expected_issuance_version:policy.issuance_version,expected_renewal_version:policy.version,course_enabled:false,unused_course_cap:0,acknowledge_renewal_invalidation:true};
 const toggled=await f.call('codes/policy',owner,'POST',toggle);assert.equal(toggled.status,201);
 assert.equal((await f.call('codes/policy',owner)).data.items[0].version,toggled.data.reference);
 assert.equal((await call(teacher,tt,'redeem',{code:next.data.code})).status,409);
 assert.equal((await f.call('codes/list?q='+next.data.id,owner)).data.items[0].renewal_policy_stale,1);
 assert.equal(f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[first.data.id]).results[0].ends_at,originalEnd+5*86400);
 assert.equal(f.run('query','SELECT revoked_at FROM enrollment_grants WHERE id=?',[c2.data.id]).results[0].revoked_at,null);
 const history=await f.call('codes/policy-history',owner);assert.equal(history.data.items.length,2);assert.ok(history.data.items.every(x=>!('session_hash' in x)&&!('mfa_id' in x)));
 assert.equal((await f.call('codes/policy-history',f.admin)).status,403);
 assert.throws(()=>f.run('query','DELETE FROM code_policy_changes'),/code_audit_immutable/);
 assert.throws(()=>f.run('query','UPDATE code_issuance_policies SET daily_course_cap=200'),/code_audit_immutable/);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='mfa'");
 assert.equal((await f.call('codes/policy',owner,'POST',toggle)).status,403);
 }finally{f.close()}});

test('Full Worker request path isolates owner, instructor, student, support and revoked sessions',async()=>{const f=await fixture();try{
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',STAFF_ENABLED:'false',SUPPORT_ENABLED:'false',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 const tt='b'.repeat(43),st='c'.repeat(43),su='d'.repeat(43);
 for(const [u,t] of [['student',tt],['other',st],['support',su]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 async function call(path,session,b,opts={}){const headers={'CF-Connecting-IP':'192.0.2.1',Origin:opts.origin??origin,...(session?{Cookie:'__Host-pharmosia_session='+session}:{}),...(b===undefined?{}:{'Content-Type':'application/json'}),...opts.headers};const r=await worker.fetch(new Request((opts.host??origin)+path,{method:opts.method??(b===undefined?'GET':'POST'),headers,body:b===undefined?undefined:JSON.stringify(b)}),f.env);const data=await r.json().catch(()=>null);assert.equal(r.headers.get('Cache-Control'),'no-store',path);return {status:r.status,data,headers:r.headers};}
 assert.equal((await call('/api/health')).data.version,'0.17.0');
 for(const path of ['/api/me','/api/control/access','/api/control/codes/policy','/api/studio/application','/api/codes/status','/api/learn/catalog'])assert.equal((await call(path)).status,401,path);
 assert.equal((await call('/api/me',token,undefined,{headers:{Cookie:'__Host-pharmosia_session='+token+'; __Host-pharmosia_session='+tt}})).status,401);
 assert.equal((await call('/api/me',token,undefined,{host:'https://other.test'})).status,403);
 assert.equal((await call('/api/me',token)).data.user.roles.includes('owner'),true);
 assert.equal((await call('/api/control/access',token)).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['worker-mfa',await hash(token),now,now+300]);
 const access=await call('/api/control/access',token);assert.equal(access.status,200);assert.ok(access.data.mfa_expires_in>0&&access.data.mfa_expires_in<=300);assert.equal(access.data.mfa_expires_at,now+300);
 assert.equal((await call('/api/control/access',tt)).status,403);
 assert.equal((await call('/api/control/access',su)).status,403);
 const application=(await call('/api/studio/application',tt)).data.application;assert.equal(application.status,'pending');
 const other=(await call('/api/studio/application',st)).data.application;assert.notEqual(application.reference,other.reference);
 const filtered=await call('/api/control/applications?reference='+application.reference,token);assert.equal(filtered.status,200);assert.equal(filtered.data.items.length,1);assert.equal(filtered.data.items[0].user_id,'student');assert.equal((await call('/api/control/applications?reference='+application.reference,tt)).status,403);assert.equal((await call('/api/control/applications?reference=invalid',token)).status,400);assert.equal((await call('/api/control/applications?reference=PHM-00000000000000000000',token)).data.items.length,0);
 const decision={target_type:'instructor',target_id:'student',action:'approve',expected_revision:application.revision,reason:'Synthetic full path acceptance'};
 assert.equal((await call('/api/control/decision',token,decision,{origin:'https://evil.test'})).status,403);
 assert.equal((await call('/api/control/decision',token,decision)).status,201);
 assert.equal((await call('/api/me',tt)).data.user.roles.includes('instructor'),true);
 assert.equal((await call('/api/studio/overview',tt)).status,403);
 const lic=await call('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic full path license'});assert.equal(lic.status,201);
 const ownPending=await call('/api/codes/status',tt);assert.equal(ownPending.data.active,false);assert.equal(ownPending.data.pending_instructor_code.duration_days,365);assert.equal(ownPending.data.pending_instructor_code.expires_at,lic.data.expires_at);assert.deepEqual(Object.keys(ownPending.data.pending_instructor_code).sort(),['duration_days','expires_at','renewal_policy_stale']);assert.ok(!JSON.stringify(ownPending.data).includes(lic.data.code));
 assert.equal((await call('/api/codes/status',st)).data.pending_instructor_code,null);
 assert.equal((await call('/api/codes/redeem',st,{code:lic.data.code})).status,409);
 assert.equal((await call('/api/codes/redeem',tt,{code:lic.data.code})).status,201);
 const activated=await call('/api/codes/status',tt);assert.equal(activated.data.active,true);assert.equal(activated.data.pending_instructor_code,null);assert.equal(activated.data.license.ends_at-activated.data.license.starts_at,365*86400);
 assert.equal((await call('/api/studio/overview',tt)).status,200);
 f.run('query',"UPDATE instructor_profiles SET verification_status='suspended' WHERE user_id='student'");
 const suspended=await call('/api/codes/status',tt);assert.equal(suspended.data.active,false);assert.equal(suspended.data.license,null);assert.equal(suspended.data.pending_instructor_code,null);assert.equal((await call('/api/studio/overview',tt)).status,403);
 f.run('query',"UPDATE instructor_profiles SET verification_status='approved' WHERE user_id='student'");
 assert.equal((await call('/api/studio/academy',tt,{name:'Synthetic full path academy'})).status,201);
 assert.equal((await call('/api/studio/overview',st)).status,403);
 assert.equal((await call('/api/control/codes/policy',tt)).status,403);
 assert.equal((await call('/api/control/codes/policy',token)).status,200);
 const listing=await call('/api/control/codes/list',token);assert.equal(listing.status,200);assert.equal(listing.data.items.length,1);assert.ok(!JSON.stringify(listing.data).includes(lic.data.code));
 assert.equal((await call('/api/control/codes/cancel',token,{code_id:lic.data.id,reason:'Synthetic full path revocation'})).status,201);
 assert.equal((await call('/api/studio/overview',tt)).status,403);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='worker-mfa'");
 assert.equal((await call('/api/control/access',token)).status,403);
 const logout=await call('/api/auth/logout',tt,undefined,{method:'POST'});assert.equal(logout.status,303);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal((await call('/api/me',tt)).status,401);
 assert.equal((await call('/api/studio/application',tt)).status,401);
 assert.equal((await call('/api/learn/catalog',st)).status,200);
 assert.equal((await call('/api/support/tickets',st)).status,503);
 }finally{f.close()}});

test('Actual reported scenario regression: owner with student role cannot consume another instructor license',async()=>{const f=await fixture();try{
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 const tt='b'.repeat(43),st='c'.repeat(43);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 for(const [u,t] of [['student',tt],['other',st]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['reported-mfa',await hash(token),now,now+300]);
 async function call(path,session,b,method=b===undefined?'GET':'POST'){const headers={'CF-Connecting-IP':'192.0.2.1',Origin:origin,...(session?{Cookie:'__Host-pharmosia_session='+session}:{}),...(b===undefined?{}:{'Content-Type':'application/json'})};const r=await worker.fetch(new Request(origin+path,{method,headers,body:b===undefined?undefined:JSON.stringify(b)}),f.env);assert.equal(r.headers.get('Cache-Control'),'no-store');return {status:r.status,data:await r.json().catch(()=>null),headers:r.headers};}
 const application=(await call('/api/studio/application',tt)).data.application;
 assert.equal((await call('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:application.revision,reason:'Synthetic account context regression'})).status,201);
 const issued=await call('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic account context regression'});assert.equal(issued.status,201);
 assert.equal((await call('/api/me',token)).data.user.roles.includes('student'),true);
 for(const wrong of [token,st]){const status=await call('/api/codes/status',wrong);assert.equal(status.data.pending_instructor_code,null);assert.equal((await call('/api/codes/redeem',wrong,{code:issued.data.code})).status,409);}
 assert.equal(f.run('query','SELECT count(*) n FROM code_redemptions').results[0].n,0);
 assert.equal(f.run('query','SELECT count(*) n FROM instructor_licenses').results[0].n,0);
 assert.equal(f.run('query','SELECT consumed_at FROM access_codes WHERE id=?',[issued.data.id]).results[0].consumed_at,null);
 const logout=await call('/api/auth/logout',token,undefined,'POST');assert.equal(logout.status,303);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0/);
 assert.equal((await call('/api/codes/redeem',token,{code:issued.data.code})).status,401);
 const pending=await call('/api/codes/status',tt);assert.equal(pending.data.pending_instructor_code.duration_days,365);
 assert.equal((await call('/api/codes/redeem',tt,{code:issued.data.code})).status,201);
 assert.equal((await call('/api/codes/redeem',tt,{code:issued.data.code})).status,409);
 assert.equal(f.run('query','SELECT count(*) n FROM code_redemptions').results[0].n,1);
 const license=f.run('query','SELECT user_id,starts_at,ends_at FROM instructor_licenses').results[0];assert.equal(license.user_id,'student');assert.equal(license.ends_at-license.starts_at,365*86400);
 assert.equal((await call('/api/studio/overview',tt)).status,200);
 assert.equal((await call('/api/studio/overview',st)).status,403);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE role_code='owner'").results[0].n,1);
 }finally{f.close()}});

test('Licensed Studio lifecycle via full Worker: draft creation, review freeze, student isolation and revocation',async()=>{const f=await fixture();try{
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 const tt='b'.repeat(43),st='c'.repeat(43);
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 for(const [u,t] of [['student',tt],['other',st]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['studio-lifecycle-mfa',await hash(token),now,now+300]);
 f.run('query',"INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('qa-studio','qa-studio','اختبار','Synthetic QA')");
 async function call(path,session,b){const headers={'CF-Connecting-IP':'192.0.2.1',Origin:origin,Cookie:'__Host-pharmosia_session='+session,...(b===undefined?{}:{'Content-Type':'application/json'})};const r=await worker.fetch(new Request(origin+path,{method:b===undefined?'GET':'POST',headers,body:b===undefined?undefined:JSON.stringify(b)}),f.env);assert.equal(r.headers.get('Cache-Control'),'no-store');return {status:r.status,data:await r.json()};}
 const app=(await call('/api/studio/application',tt)).data.application;
 assert.equal((await call('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:app.revision,reason:'Synthetic lifecycle approval'})).status,201);
 assert.equal((await call('/api/studio/academy',tt,{name:'Synthetic academy'})).status,403);
 const issue=await call('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic lifecycle license'});assert.equal(issue.status,201);
 assert.equal((await call('/api/codes/redeem',tt,{code:issue.data.code})).status,201);
 const academy=await call('/api/studio/academy',tt,{name:'Synthetic academy',owner_id:'other'});assert.equal(academy.status,201);
 const a=academy.data.id;assert.equal(f.run('query','SELECT owner_id,status FROM academies WHERE id=?',[a]).results[0].owner_id,'student');
 const course={academy_id:a,discipline_id:'qa-studio',title:'Synthetic course',description:'Synthetic QA only',price_iqd:0,status:'published'};
 const created=await call('/api/studio/course',tt,course);assert.equal(created.status,201);assert.equal(created.data.status,'draft');const id=created.data.id;
 const section=await call('/api/studio/section',tt,{course_id:id,title:'Synthetic section'});assert.equal(section.status,201);
 const lesson=await call('/api/studio/lesson',tt,{section_id:section.data.id,title:'Synthetic lesson',kind:'video',preview:true});assert.equal(lesson.status,201);
 assert.equal((await call('/api/learn/course?id='+id,st)).status,404);
 assert.ok(!(await call('/api/learn/catalog',st)).data.courses.some(x=>x.id===id));
 assert.equal((await call('/api/studio/course?id='+id,st)).status,403);
 assert.equal((await call('/api/studio/course/submit',tt,{course_id:id})).status,400);
 assert.equal((await call('/api/studio/course/submit',tt,{course_id:id,rights_confirmed:true})).status,200);
 const detail=await call('/api/studio/course?id='+id,tt);assert.equal(detail.status,200);assert.equal(detail.data.course.status,'review');assert.equal(detail.data.lessons.length,1);assert.equal(detail.data.review.metadata_submission_ready,false);assert.equal(detail.data.review.editable,false);assert.ok(detail.data.review.reference);assert.equal(detail.data.review.publication_enabled,false);
 assert.equal((await call('/api/studio/course/update',tt,{...course,course_id:id})).status,404);
 assert.equal((await call('/api/learn/course?id='+id,st)).status,404);
 const beforeRenew=f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[issue.data.id]).results[0].ends_at;
 const renewal=await call('/api/control/codes/issue',token,{recipient_id:'student',duration_days:7,reason:'Synthetic lifecycle renewal'});assert.equal(renewal.status,201);
 assert.equal((await call('/api/codes/redeem',st,{code:renewal.data.code})).status,409);
 const renewed=await call('/api/codes/redeem',tt,{code:renewal.data.code});assert.equal(renewed.status,201);assert.equal(renewed.data.status,'renewed');assert.equal(renewed.data.renewal.result_ends_at,beforeRenew+7*86400);
 assert.equal(f.run('query','SELECT count(*) n FROM instructor_licenses').results[0].n,1);
 assert.equal(f.run('query','SELECT ends_at FROM instructor_licenses WHERE id=?',[issue.data.id]).results[0].ends_at,beforeRenew+7*86400);
 assert.equal((await call('/api/studio/course?id='+id,tt)).data.course.status,'review');
 assert.equal((await call('/api/control/codes/cancel',token,{code_id:renewal.data.id,reason:'Synthetic lifecycle revocation'})).status,201);
 assert.equal((await call('/api/studio/overview',tt)).status,403);
 assert.equal((await call('/api/studio/academy',tt,{name:'Forbidden after revocation'})).status,403);
 assert.equal(f.run('query','SELECT status FROM courses WHERE id=?',[id]).results[0].status,'review');
 assert.equal(f.run('query','SELECT count(*) n FROM enrollment_grants').results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE role_code='owner'").results[0].n,1);
 }finally{f.close()}});

import {parseVideoRange,streamVideo} from '../src/stream.mjs';
import {inspectMp4Layout,sha256Hex} from '../src/stream-intake.mjs';
import {createStreamPlayer} from '../src/stream-player.mjs';
test('Stream candidate parses bounded single byte ranges and rejects ambiguous or unsatisfiable input',()=>{
 assert.equal(parseVideoRange(null,10),null);
 for(const [input,expected] of [['bytes=0-0',{offset:0,length:1}],['bytes=3-',{offset:3,length:7}],['bytes=-4',{offset:6,length:4}],['bytes=-100',{offset:0,length:10}],['bytes=8-99',{offset:8,length:2}]])assert.deepEqual(parseVideoRange(input,10),expected,input);
 for(const input of ['bytes=10-','bytes=9-8','bytes=-0','bytes=-','bytes=0-1,3-4','items=0-1','bytes=9007199254740992-','bytes=+1-2','bytes=0--1'])assert.equal(parseVideoRange(input,10),false,input);
 assert.equal(parseVideoRange('bytes=0-',0),false);
});
test('Unrouted Stream candidate: private R2 read, range, entitlement, isolation and metadata safety',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/stream-integrity.sql',import.meta.url),'utf8'));
 f.run('query',"INSERT INTO users(id,display_name,status) VALUES ('reviewer','Synthetic reviewer','active')");
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('reviewer','owner'),('admin','instructor')");
 f.run('query',"INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('admin','approved','reviewer',CURRENT_TIMESTAMP)");
 f.run('query',"INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('qa-stream','qa-stream','اختبار','Synthetic')");
 f.run('script',`INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('qa-a','admin','qa-a','Synthetic','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description,status) VALUES ('qa-c','qa-a','qa-stream','qa-c','Synthetic','Synthetic QA only','draft');
 INSERT INTO sections(id,course_id,title,position) VALUES ('qa-s','qa-c','Synthetic',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) VALUES ('qa-l','qa-c','qa-s','Private',0,'video',0),('qa-p','qa-c','qa-s','Preview',1,'video',1);
 INSERT INTO assets(id,lesson_id,object_key,media_type,bytes,status) VALUES ('qa-v','qa-l','video/qa/private.mp4','video/mp4',10,'ready'),('qa-vp','qa-p','video/qa/preview.mp4','video/mp4',10,'ready');
 INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('qa-review','qa-c','admin','rights-v1');
 UPDATE courses SET status='published',reviewed_by='reviewer',reviewed_at=CURRENT_TIMESTAMP WHERE id='qa-c';
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('qa-g','student','qa-c','manual','qa-g',unixepoch()-1);`);
 const tt='b'.repeat(43),st='c'.repeat(43);
 for(const [u,t] of [['student',tt],['other',st]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 const bytes=new TextEncoder().encode('0123456789');const checksum=await crypto.subtle.digest('SHA-256',bytes),digest=sha256Hex(checksum);
 const rt='e'.repeat(43),rh=await hash(rt);
 f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[rh,'reviewer',now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['stream-mfa',rh,now,now+300]);
 let heads=0,gets=0,metadataType='video/mp4',etag='synthetic-etag',checksumMismatch=false,changeOnGet=false,rate=true;
 const meta=()=>({size:10,etag,httpEtag:'"'+etag+'"',checksums:{sha256:checksumMismatch?new ArrayBuffer(32):checksum},httpMetadata:{contentType:metadataType}});
 Object.assign(f.env,{STREAM_ENABLED:'true',STREAM_RATE_LIMIT:{limit:async()=>({success:rate})},VIDEO_PRIVATE:{head:async()=>{heads++;return meta()},get:async(key,opt)=>{gets++;assert.ok(key.startsWith('video/qa/'));assert.equal(opt.onlyIf.etagMatches,etag);if(changeOnGet)return {...meta(),etag:'changed'};const r=opt.range;const data=r?bytes.slice(r.offset,r.offset+r.length):bytes;return {...meta(),range:r,body:new Response(data).body};}}});
 const p=id=>({id,status:'active',roles:['student']});
 async function call(id='qa-l',session=tt,principal=p('student'),extra={},method='GET'){return streamVideo(new Request(origin+'/api/stream/video?lesson='+id,{method,headers:{...(session?{Cookie:'__Host-pharmosia_session='+session}:{}),...extra}}),f.env,principal);}
 f.env.STREAM_ENABLED='false';assert.equal((await call()).status,503);f.env.STREAM_ENABLED='true';
 assert.equal((await call('qa-l',null,null)).status,401);assert.equal((await call('qa-l',st,p('other'))).status,404);assert.equal((await call('qa-l',st,p('student'))).status,404);assert.equal(heads,0);
 assert.equal((await call()).status,404);assert.equal(heads,0);
 for(const [id,key] of [['qa-v','video/qa/private.mp4'],['qa-vp','video/qa/preview.mp4']])f.run('query','INSERT INTO stream_asset_verifications(asset_id,object_key,bytes,sha256,etag,scanner_version,codec_profile) VALUES (?,?,?,?,?,?,?)',[id,key,10,digest,etag,'synthetic-scan-v1','h264-aac']);
 assert.equal((await call()).status,404);assert.equal(heads,0);
 const approve=(id,asset,actor='reviewer')=>f.run('query','INSERT INTO stream_release_approvals(id,asset_id,submission_id,actor_id,session_hash,mfa_id,reason,rights_confirmed) VALUES (?,?,?,?,?,?,?,1)',[id,asset,'qa-review',actor,rh,'stream-mfa','Synthetic rights review']);
 assert.throws(()=>approve('bad','qa-v','admin'),/stream_release_denied/);
 Object.assign(f.env,{STREAM_CONTROL_ENABLED:'true',ADMIN_MFA_ENABLED:'true'});
 const rp={id:'reviewer',status:'active',roles:['owner']};
 const controlCall=(suffix,b)=>streamControl(new Request(origin+'/api/control/stream/'+suffix,{method:'POST',headers:{Origin:origin,Cookie:'__Host-pharmosia_session='+rt,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env,rp);
 const approveBody=asset=>({asset_id:asset,submission_id:'qa-review',reason:'Synthetic rights review',rights_confirmed:true});
 const ap=await controlCall('approve',approveBody('qa-v'));assert.equal(ap.status,201);
 const ap2=await controlCall('approve',approveBody('qa-vp'));assert.equal(ap2.status,201);const ap2Id=(await ap2.json()).reference;
 assert.equal((await controlCall('approve',approveBody('qa-v'))).status,409);
 assert.throws(()=>f.run('query',"UPDATE stream_asset_verifications SET bytes=11 WHERE asset_id='qa-v'"),/stream_audit_immutable/);
 let r=await call('qa-l',tt,p('student'),{Range:'bytes=2-5'});assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),'bytes 2-5/10');assert.equal(r.headers.get('Content-Length'),'4');assert.match(r.headers.get('Cache-Control'),/no-store/);assert.equal(r.headers.get('Cross-Origin-Resource-Policy'),'same-origin');assert.equal(await r.text(),'2345');assert.ok(!JSON.stringify([...r.headers]).includes('video/qa/'));
 r=await call('qa-l',tt,p('student'),{},'HEAD');assert.equal(r.status,200);assert.equal(r.headers.get('Content-Length'),'10');assert.equal(await r.text(),'');
 r=await call('qa-l',tt,p('student'),{Range:'bytes=99-'});assert.equal(r.status,416);assert.equal(r.headers.get('Content-Range'),'bytes */10');
 r=await call('qa-l',tt,p('student'),{Range:'bytes=0-1','If-Range':'"different"'});assert.equal(r.status,200);assert.equal(await r.text(),'0123456789');
 r=await call('qa-p',st,p('other'));assert.equal(r.status,200);assert.equal(await r.text(),'0123456789');
 metadataType='text/html';assert.equal((await call()).status,404);metadataType='video/mp4';checksumMismatch=true;assert.equal((await call()).status,404);checksumMismatch=false;changeOnGet=true;assert.equal((await call()).status,503);changeOnGet=false;
 rate=false;assert.equal((await call()).status,429);rate=true;
 assert.equal((await controlCall('revoke',{approval_id:ap2Id,reason:'Synthetic withdrawal'})).status,201);
 assert.equal((await controlCall('revoke',{approval_id:ap2Id,reason:'Synthetic withdrawal'})).status,409);
 const withdrawn=heads;assert.equal((await call('qa-p',st,p('other'))).status,404);assert.equal(heads,withdrawn);
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action IN ('stream_release_approved','stream_release_revoked')").results[0].n,3);
 f.run('query',"UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE id='qa-g'");const before=heads;assert.equal((await call()).status,404);assert.equal(heads,before);
 f.run('query',"UPDATE academies SET status='suspended' WHERE id='qa-a'");assert.equal((await call('qa-p',st,p('other'))).status,404);assert.equal(heads,before);
 assert.ok(gets>=3);
 // A later review invalidates earlier release approval even if the course returns to published.
 f.run('query',"UPDATE academies SET status='active' WHERE id='qa-a'");
 f.run('query',"UPDATE courses SET status='draft' WHERE id='qa-c'");
 f.run('query',"INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) VALUES ('qa-review-new','qa-c','admin','rights-v1')");
 f.run('query',"UPDATE courses SET status='published' WHERE id='qa-c'");
 f.run('query',"UPDATE enrollment_grants SET revoked_at=NULL WHERE id='qa-g'");
 const oldApprovalReads=heads;assert.equal((await call()).status,404);assert.equal(heads,oldApprovalReads);
 }finally{f.close()}});

test('MP4 candidate performs bounded preflight and never claims codec or malware verification',async()=>{
 const box=(type,body)=>{const a=new Uint8Array(8+body.length);new DataView(a.buffer).setUint32(0,a.length);a.set(new TextEncoder().encode(type),4);a.set(body,8);return a;};
 const join=(...arr)=>{const out=new Uint8Array(arr.reduce((n,x)=>n+x.length,0));let at=0;for(const x of arr){out.set(x,at);at+=x.length;}return out;};
 const ftyp=box('ftyp',new TextEncoder().encode('isom0000mp42')),moov=box('moov',new Uint8Array(8)),mdat=box('mdat',new Uint8Array(16));
 let reads=0;const inspect=async data=>inspectMp4Layout(async(o,n)=>{reads++;assert.ok(n<=4096);return data.slice(o,o+n)},data.length);
 const valid=join(ftyp,moov,mdat);assert.deepEqual(await inspect(valid),{ok:true,format:'progressive-mp4',bytes:valid.length,requiresCodecAndSecurityScan:true});assert.equal(reads,4);
 for(const data of [join(ftyp,mdat,moov),join(ftyp,moov,box('moof',new Uint8Array(8)),mdat),valid.slice(0,-1),join(box('ftyp',new TextEncoder().encode('xxxx0000xxxx')),moov,mdat)])assert.equal((await inspect(data)).ok,false);
 assert.equal((await inspectMp4Layout(async()=>{throw Error('should not read')},536870913)).reason,'size');
});
test('Source-only player uses only same-origin lesson endpoint and clears source on error or disposal',()=>{
 const handlers=new Map(),video={hidden:false,src:'',pause(){},load(){},removeAttribute(k){if(k==='src')this.src=''},addEventListener(k,f){handlers.set(k,f)},removeEventListener(k){handlers.delete(k)}},status={textContent:''};
 const off=createStreamPlayer(video,status);assert.equal(off.open('lesson-1'),false);assert.equal(video.src,'');off.dispose();
 const player=createStreamPlayer(video,status,{enabled:true});assert.equal(player.open('https://external.test/video'),false);assert.equal(video.src,'');
 assert.equal(player.open('lesson-1'),true);assert.equal(video.src,'/api/stream/video?lesson=lesson-1');assert.equal(video.autoplay,false);handlers.get('loadedmetadata')();assert.match(status.textContent,/جاهز/);
 handlers.get('error')();assert.equal(video.src,'');assert.equal(video.hidden,true);assert.match(status.textContent,/تعذر/);
 player.open('lesson-2');player.dispose();assert.equal(video.src,'');assert.equal(handlers.size,0);assert.equal(player.open('lesson-3'),false);
});

import {uploadQuarantine} from '../src/stream-upload.mjs';
import {streamControl} from '../src/stream-control.mjs';
test('Unrouted quarantine pilot: licensed owner, bounded body, create-only object, replay guard and no playable asset',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/stream-quarantine.sql',import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 const tt='b'.repeat(43),st='c'.repeat(43);
 for(const [u,t] of [['student',tt],['other',st]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['upload-mfa',await hash(token),now,now+300]);
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 async function workerCall(path,session,b){const r=await worker.fetch(new Request(origin+path,{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+session,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env);return {status:r.status,data:await r.json()};}
 assert.equal((await workerCall('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:1,reason:'Synthetic upload test'})).status,201);
 const code=await workerCall('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic upload test'});assert.equal(code.status,201);assert.equal((await workerCall('/api/codes/redeem',tt,{code:code.data.code})).status,201);
 f.run('script',`INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('up-d','up-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name) VALUES ('up-a','student','up-a','Synthetic');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('up-c','up-a','up-d','up-c','Synthetic','Synthetic');
 INSERT INTO sections(id,course_id,title,position) VALUES ('up-s','up-c','Synthetic',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('up-l','up-c','up-s','Synthetic',0,'video'),('up-l2','up-c','up-s','Synthetic 2',1,'video');`);
 const box=(type,body)=>{const a=new Uint8Array(8+body.length);new DataView(a.buffer).setUint32(0,a.length);a.set(new TextEncoder().encode(type),4);a.set(body,8);return a;};
 const arr=[box('ftyp',new TextEncoder().encode('isom0000mp42')),box('moov',new Uint8Array(8)),box('mdat',new Uint8Array(16))];const bytes=new Uint8Array(arr.reduce((n,x)=>n+x.length,0));let at=0;for(const x of arr){bytes.set(x,at);at+=x.length;}
 let puts=0,ambiguous=false;const privateBucket={};
 Object.assign(f.env,{STREAM_UPLOAD_ENABLED:'true',VIDEO_PRIVATE:privateBucket,STREAM_RATE_LIMIT:{limit:async()=>({success:true})},VIDEO_QUARANTINE:{put:async(key,data,opts)=>{puts++;assert.match(key,/^quarantine\/[a-f0-9-]+\.mp4$/);assert.equal(opts.onlyIf.get('If-None-Match'),'*');if(ambiguous)throw Error('network');return {size:data.length,etag:'synthetic',checksums:{sha256:opts.sha256}};}}});
 const teacher={id:'student',status:'active',roles:['instructor']};
 const call=(lesson='up-l',session=tt,p=teacher,body=bytes,len=body.length,reqOrigin=origin)=>uploadQuarantine(new Request(origin+'/api/stream/upload?lesson='+lesson,{method:'POST',headers:{Origin:reqOrigin,Cookie:'__Host-pharmosia_session='+session,'Content-Type':'video/mp4','Content-Length':String(len)},body}),f.env,p);
 assert.equal((await call('up-l',st,{...teacher,id:'other'})).status,404);assert.equal((await call('up-l',tt,teacher,bytes,bytes.length,'https://evil.test')).status,403);assert.equal((await call('up-l',tt,teacher,bytes,8388609)).status,400);assert.equal((await call('up-l',tt,teacher,bytes,bytes.length+1)).status,400);assert.equal((await call('up-l',tt,teacher,new Uint8Array(64))).status,422);assert.equal(puts,0);
 const result=await call();assert.equal(result.status,201);const data=await result.json();assert.equal(data.status,'quarantined');assert.equal(data.requires_scan,true);assert.ok(!JSON.stringify(data).includes('quarantine/'));assert.equal(puts,1);
 assert.equal((await call()).status,404);assert.equal(puts,1);
 ambiguous=true;assert.equal((await call('up-l2')).status,503);assert.equal((await call('up-l2')).status,404);assert.equal(puts,2);
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM stream_upload_results WHERE status='uncertain'").results[0].n,1);
 }finally{f.close()}});
test('Unrouted Stream release API requires owner session, current MFA, origin and explicit rights confirmation',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/stream-integrity.sql',import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner')");
 Object.assign(f.env,{STREAM_CONTROL_ENABLED:'true',ADMIN_MFA_ENABLED:'true',STREAM_RATE_LIMIT:{limit:async()=>({success:true})}});
 const owner={...f.admin,roles:['owner']};
 const call=(p=owner,b={asset_id:'unknown',submission_id:'unknown',reason:'Synthetic approval',rights_confirmed:true},reqOrigin=origin)=>streamControl(new Request(origin+'/api/control/stream/approve',{method:'POST',headers:{Origin:reqOrigin,Cookie:'__Host-pharmosia_session='+token,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env,p);
 assert.equal((await call(f.admin)).status,403);assert.equal((await call()).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['release-mfa',await hash(token),now,now+300]);
 assert.equal((await call(owner,undefined,'https://evil.test')).status,403);
 const rawRelease=(type,body)=>streamControl(new Request(origin+'/api/control/stream/approve',{method:'POST',headers:{Origin:origin,Cookie:'__Host-pharmosia_session='+token,'Content-Type':type},body}),f.env,owner);
 const validRelease=JSON.stringify({asset_id:'unknown',submission_id:'unknown',reason:'Synthetic approval',rights_confirmed:true});
 assert.equal((await rawRelease('application/json-invalid',validRelease)).status,400);
 assert.equal((await rawRelease('application/json; charset=utf-8',validRelease)).status,409);
 const prefix=new TextEncoder().encode('{"asset_id":"unknown","submission_id":"unknown","rights_confirmed":true,"reason":"Synthetic ');
 const suffix=new TextEncoder().encode('"}');
 const malformed=new Uint8Array(prefix.length+1+suffix.length);malformed.set(prefix);malformed[prefix.length]=255;malformed.set(suffix,prefix.length+1);
 assert.equal((await rawRelease('application/json',malformed)).status,400);
 assert.equal((await call(owner,{asset_id:'unknown',submission_id:'unknown',reason:'Synthetic approval',rights_confirmed:false})).status,400);
 assert.equal((await call()).status,409);
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='release-mfa'");assert.equal((await call()).status,403);
 assert.equal(f.run('query','SELECT count(*) n FROM stream_release_approvals').results[0].n,0);
 }finally{f.close()}});

import {verifyMiniAppInitData} from '../src/connect-telegram.mjs';
import {createHmac} from 'node:crypto';
test('Connect Mini App verifier accepts valid signed data only; rejects tampering, duplicate keys and stale proof',async()=>{
 const secret='123456:synthetic_token_only_for_tests_123456789';
 function signed(fields){const check=Object.entries(fields).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');const key=createHmac('sha256','WebAppData').update(secret).digest();return new URLSearchParams({...fields,hash:createHmac('sha256',key).update(check).digest('hex')}).toString();}
 const fields={auth_date:String(now),user:JSON.stringify({id:123456789012,first_name:'Synthetic',allows_write_to_pm:true}),query_id:'test',start_param:'synthetic_challenge',signature:'synthetic-third-party-signature'};
 const raw=signed(fields);const p=await verifyMiniAppInitData(raw,secret,{now});assert.equal(p.telegramUserId,'123456789012');assert.equal(p.startParam,'synthetic_challenge');assert.equal(p.allowsMessages,true);assert.match(p.replayKey,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(p).includes('first_name'));assert.equal((await verifyMiniAppInitData(raw,secret,{now})).replayKey,p.replayKey);
 for(const bad of [raw+'&auth_date='+now,raw.replace('synthetic_challenge','modified'),raw+'&bad=%GG',signed({...fields,auth_date:String(now-301)}),signed({...fields,auth_date:String(now+1)}),signed({...fields,user:'{"id":9007199254740992}'}),signed({...fields,user:'{"id":1,"is_bot":true}'})])assert.equal(await verifyMiniAppInitData(bad,secret,{now}),null);
 assert.equal(await verifyMiniAppInitData(raw,'123456:another_synthetic_token_for_testing',{now}),null);
});
test('Marketplace rating pilot: verified enrollment, one rating, owner moderation, withdrawal and catalogue isolation',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/marketplace-ratings.sql',import.meta.url),'utf8'));
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('teacher','Synthetic teacher','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor'),('teacher','student'),('admin','owner');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','admin',CURRENT_TIMESTAMP);
 INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('rating-d','rating-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('rating-a','teacher','rating-a','Synthetic','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('rating-c','rating-a','rating-d','rating-c','Synthetic','published','admin',CURRENT_TIMESTAMP);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('rating-g','student','rating-c','manual','rating-g',unixepoch()-1),('rating-self','teacher','rating-c','manual','rating-self',unixepoch()-1);`);
 const tt='b'.repeat(43),ot='c'.repeat(43),it='d'.repeat(43),th=await hash(tt),oh=await hash(ot),ih=await hash(it),ah=await hash(token);
 for(const [u,h] of [['student',th],['other',oh],['teacher',ih]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[h,u,now-1,now+3600]);
 const rate=(id,u,h,stars=5)=>f.run('query','INSERT INTO marketplace_ratings(id,user_id,course_id,session_hash,stars) VALUES (?,?,?,?,?)',[id,u,'rating-c',h,stars]);
 assert.throws(()=>rate('bad','other',oh),/rating_denied/);assert.throws(()=>rate('self','teacher',ih),/rating_denied/);assert.throws(()=>rate('wrong','student',oh),/rating_denied/);assert.throws(()=>rate('stars','student',th,6),/CHECK constraint/);
 rate('rating','student',th,4);assert.throws(()=>rate('duplicate','student',th),/UNIQUE constraint/);
 assert.equal(f.run('query','SELECT count(*) n FROM marketplace_rating_summary').results[0].n,0);
 const decide=()=>f.run('query','INSERT INTO marketplace_rating_decisions(id,rating_id,actor_id,session_hash,mfa_id,decision,reason) VALUES (?,?,?,?,?,?,?)',['rating-decision','rating','admin',ah,'rating-mfa','approve','Synthetic moderation']);
 assert.throws(decide,/rating_denied/);f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['rating-mfa',ah,now,now+300]);decide();
 assert.deepEqual(f.run('query','SELECT * FROM marketplace_rating_summary').results,[{course_id:'rating-c',rating_count:1,average_stars:4}]);
 f.run('query',"UPDATE academies SET status='suspended' WHERE id='rating-a'");assert.equal(f.run('query','SELECT count(*) n FROM marketplace_rating_summary').results[0].n,0);f.run('query',"UPDATE academies SET status='active' WHERE id='rating-a'");
 f.run('query','INSERT INTO marketplace_rating_withdrawals(id,rating_id,actor_id,session_hash,mfa_id,reason) VALUES (?,?,?,?,?,?)',['rating-withdrawal','rating','admin',ah,'rating-mfa','Synthetic withdrawal']);
 assert.equal(f.run('query','SELECT count(*) n FROM marketplace_rating_summary').results[0].n,0);assert.throws(()=>f.run('query',"UPDATE marketplace_ratings SET stars=5 WHERE id='rating'"),/rating_audit_immutable/);
 }finally{f.close()}});

import {connectLink} from '../src/connect-link.mjs';
test('Unrouted Connect link: signed claim, separate Google session consent, replay prevention, unlink and no role changes',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/connect-link.sql',import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 const tt='b'.repeat(43),ot='c'.repeat(43);for(const [u,t] of [['student',tt],['other',ot]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 const secret='123456:synthetic_token_only_for_tests_123456789';
 Object.assign(f.env,{CONNECT_ENABLED:'true',CONNECT_RATE_LIMIT:{limit:async()=>({success:true})},TELEGRAM_BOT_TOKEN:secret});
 const student={id:'student',roles:['student'],status:'active'},other={...student,id:'other'},owner={...student,id:'admin',roles:['owner','student']};
 const call=(path,p=student,t=tt,b={},method='POST',reqOrigin=origin)=>connectLink(new Request(origin+'/api/connect/'+path,{method,headers:{Origin:reqOrigin,'CF-Connecting-IP':'192.0.2.1',...(t?{Cookie:'__Host-pharmosia_session='+t}:{}),'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(b)}),f.env,p);
 const sign=(challenge,id=12345678)=>{const fields={auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:'Synthetic'}),start_param:challenge};const data=Object.entries(fields).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');const key=createHmac('sha256','WebAppData').update(secret).digest();return new URLSearchParams({...fields,hash:createHmac('sha256',key).update(data).digest('hex')}).toString();};
 assert.equal((await call('challenge',owner,token)).status,403);
 assert.equal((await call('challenge',student,ot)).status,401);
 let r=await call('challenge');assert.equal(r.status,201);const ch=await r.json();assert.match(ch.challenge,/^[A-Za-z0-9_-]{43}$/);
 assert.ok(!JSON.stringify(f.run('query','SELECT * FROM connect_challenges').results).includes(ch.challenge));
 const proof=sign(ch.challenge);
 assert.equal((await call('claim',null,null,{init_data:proof})).status,201);
 assert.equal((await call('claim',null,null,{init_data:proof})).status,409);
 assert.equal(f.run('query','SELECT count(*) n FROM connect_links').results[0].n,0);
 r=await call('status?id='+ch.id,other,ot,{},'GET');assert.equal((await r.json()).pending,null);
 r=await call('status?id='+ch.id,student,tt,{},'GET');assert.equal((await r.json()).pending.telegram_user_id,'12345678');
 const confirm={challenge_id:ch.id,telegram_user_id:'12345678',notifications_opt_in:true};
 assert.equal((await call('confirm',student,tt,{...confirm,notifications_opt_in:false})).status,400);
 assert.equal((await call('confirm',other,ot,confirm)).status,409);
 assert.equal((await call('confirm',student,tt,{...confirm,telegram_user_id:'12345679'})).status,409);
 r=await call('confirm',student,tt,confirm);assert.equal(r.status,201);const link=await r.json();
 assert.equal((await call('confirm',student,tt,confirm)).status,409);
 assert.equal((await call('unlink',other,ot,{link_id:link.id})).status,409);
 assert.equal((await call('unlink',student,tt,{link_id:link.id})).status,201);
 r=await call('status',student,tt,{},'GET');assert.equal((await r.json()).link.active,0);
 assert.equal(f.run('query',"SELECT count(*) n FROM user_roles WHERE user_id='student'").results[0].n,1);
 assert.equal(f.run('query',"SELECT count(*) n FROM identities WHERE provider='telegram'").results[0].n,0);
 }finally{f.close()}});

import {marketplaceRatings} from '../src/marketplace-ratings.mjs';
test('Unrouted Marketplace API: student submission, private status, MFA moderation and low-count privacy',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/marketplace-ratings.sql',import.meta.url),'utf8'));
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('teacher','Synthetic teacher','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('teacher','instructor'),('admin','owner');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('teacher','approved','admin',CURRENT_TIMESTAMP);
 INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('market-d','market-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('market-a','teacher','market-a','Synthetic','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('market-c','market-a','market-d','market-c','Synthetic','published','admin',CURRENT_TIMESTAMP);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('market-g','student','market-c','manual','market-g',unixepoch()-1);`);
 const tt='b'.repeat(43),ot='c'.repeat(43);
 for(const [u,t] of [['student',tt],['other',ot]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 Object.assign(f.env,{RATINGS_ENABLED:'true',ADMIN_MFA_ENABLED:'true',RATINGS_RATE_LIMIT:{limit:async()=>({success:true})}});
 const student={id:'student',roles:['student'],status:'active'},other={...student,id:'other'},owner={...f.admin,roles:['owner']};
 const call=(path,p=student,t=tt,b,reqOrigin=origin)=>marketplaceRatings(new Request(origin+path,{method:b===undefined?'GET':'POST',headers:{Origin:reqOrigin,Cookie:'__Host-pharmosia_session='+t,'Content-Type':'application/json'},body:b===undefined?undefined:JSON.stringify(b)}),f.env,p);
 const body={course_id:'market-c',stars:4};
 assert.equal((await call('/api/marketplace/ratings/submit',other,ot,body)).status,409);
 assert.equal((await call('/api/marketplace/ratings/submit',student,tt,body,'https://evil.test')).status,403);
 let r=await call('/api/marketplace/ratings/submit',student,tt,body);assert.equal(r.status,201);const rating=await r.json();assert.equal(rating.status,'pending');
 assert.equal((await call('/api/marketplace/ratings/submit',student,tt,body)).status,409);
 r=await call('/api/marketplace/ratings/mine?course=market-c',other,ot);assert.equal((await r.json()).rating,null);
 r=await call('/api/marketplace/ratings/mine?course=market-c');assert.equal((await r.json()).rating.stars,4);
 assert.equal((await call('/api/control/ratings/list',owner,token)).status,403);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['market-mfa',await hash(token),now,now+300]);
 r=await call('/api/control/ratings/list',owner,token);const list=await r.json();assert.equal(list.items.length,1);assert.ok(!JSON.stringify(list).includes('session_hash'));assert.ok(!Object.hasOwn(list.items[0],'user_id'));
 assert.equal((await call('/api/control/ratings/decision',owner,token,{rating_id:rating.id,decision:'approve',reason:'Synthetic moderation'})).status,201);
 r=await call('/api/marketplace/ratings/summary?course=market-c');assert.deepEqual(await r.json(),{course_id:'market-c',rating_count:null,average_stars:null,minimum_ratings:3});
 const selfBody={rating_id:rating.id,confirm:true};
 assert.equal((await call('/api/marketplace/ratings/withdraw',other,ot,selfBody)).status,409);
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,ot,selfBody)).status,401);
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,tt,{...selfBody,confirm:false})).status,400);
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,tt,selfBody,'https://evil.test')).status,403);
 f.run('query',"UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE id='market-g'");
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,tt,selfBody)).status,201);
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,tt,selfBody)).status,409);
 r=await call('/api/marketplace/ratings/mine?course=market-c');assert.equal((await r.json()).rating.status,'withdrawn');
 assert.equal(f.run('query','SELECT count(*) n FROM marketplace_rating_summary').results[0].n,0);
 assert.equal(f.run('query','SELECT count(*) n FROM marketplace_ratings').results[0].n,1);
 assert.throws(()=>f.run('query','DELETE FROM marketplace_rating_self_withdrawals'),/rating_audit_immutable/);
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action IN ('marketplace_rating_submitted','marketplace_rating_approve','marketplace_rating_self_withdrawn')").results[0].n,3);
 f.run('script',`INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('market-pending','market-a','market-d','market-pending','Synthetic','published','admin',CURRENT_TIMESTAMP);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('market-pending-grant','student','market-pending','manual','market-pending-grant',unixepoch()-1);`);
 r=await call('/api/marketplace/ratings/submit',student,tt,{course_id:'market-pending',stars:3});assert.equal(r.status,201);const pending=await r.json();
 assert.equal((await call('/api/marketplace/ratings/withdraw',student,tt,{rating_id:pending.id,confirm:true})).status,201);
 assert.equal((await call('/api/control/ratings/decision',owner,token,{rating_id:pending.id,decision:'approve',reason:'Synthetic stale approval'})).status,409);
 r=await call('/api/control/ratings/list',owner,token);assert.ok((await r.json()).items.every(x=>x.status==='withdrawn'));
 }finally{f.close()}});

import {streamPromotion} from '../src/stream-promotion.mjs';
import {streamReconcile} from '../src/stream-reconcile.mjs';
test('Unrouted Stream promotion and course publication: trusted scanner, immutable file, review gates, code access',async()=>{const f=await fixture();try{
 for(const name of ['stream-quarantine.sql','stream-integrity.sql','stream-publication.sql'])f.run('script',readFileSync(new URL('../database/candidates/'+name,import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 const tt='b'.repeat(43),st='c'.repeat(43),th=await hash(tt),ah=await hash(token);
 for(const [u,t] of [['student',tt],['other',st]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(t),u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['promotion-mfa',ah,now,now+300]);
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 async function workerCall(path,session,b){const r=await worker.fetch(new Request(origin+path,{method:b===undefined?'GET':'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+session,...(b===undefined?{}:{'Content-Type':'application/json'})},body:b===undefined?undefined:JSON.stringify(b)}),f.env);return {status:r.status,data:await r.json()};}
 assert.equal((await workerCall('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:1,reason:'Synthetic promotion test'})).status,201);
 const code=await workerCall('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic promotion test'});assert.equal(code.status,201);assert.equal((await workerCall('/api/codes/redeem',tt,{code:code.data.code})).status,201);
 f.run('script',`INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('pub-d','pub-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name) VALUES ('pub-a','student','pub-a','Synthetic');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('pub-c','pub-a','pub-d','pub-c','Synthetic','Synthetic');
 INSERT INTO sections(id,course_id,title,position) VALUES ('pub-s','pub-c','Synthetic',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('pub-l','pub-c','pub-s','Synthetic',0,'video');`);
 const box=(type,body)=>{const a=new Uint8Array(8+body.length);new DataView(a.buffer).setUint32(0,a.length);a.set(new TextEncoder().encode(type),4);a.set(body,8);return a;};
 const arr=[box('ftyp',new TextEncoder().encode('isom0000mp42')),box('moov',new Uint8Array(8)),box('mdat',new Uint8Array(16))];const bytes=new Uint8Array(arr.reduce((n,x)=>n+x.length,0));let at=0;for(const x of arr){bytes.set(x,at);at+=x.length;}
 const checksum=await crypto.subtle.digest('SHA-256',bytes),digest=sha256Hex(checksum);
 f.run('query','INSERT INTO stream_upload_attempts(id,lesson_id,owner_id,session_hash,object_key,bytes,sha256) VALUES (?,?,?,?,?,?,?)',['pub-up','pub-l','student',th,'quarantine/pub-up.mp4',bytes.length,digest]);
 f.run('query',"INSERT INTO stream_upload_results(attempt_id,status) VALUES ('pub-up','uncertain')");
 let clean=false,scans=0,puts=0,quarantineReads=0,dest=null,wrongBytes=false,missingObject=false;
 const meta=etag=>({size:bytes.length,etag,httpEtag:'"'+etag+'"',checksums:{sha256:checksum},httpMetadata:{contentType:'video/mp4'}});
 const privateBucket={head:async()=>dest,get:async(key,opt)=>{assert.equal(key,'video/pub-up.mp4');assert.equal(opt.onlyIf.etagMatches,'private-etag');return {...dest,body:new Response(bytes).body};},put:async(key,data,opts)=>{puts++;assert.equal(key,'video/pub-up.mp4');assert.equal(opts.onlyIf.get('If-None-Match'),'*');assert.equal(sha256Hex(opts.sha256),digest);dest=meta('private-etag');return dest;}};
 Object.assign(f.env,{STREAM_UPLOAD_ENABLED:'true',STREAM_CONTROL_ENABLED:'true',STREAM_PROMOTION_ENABLED:'true',STREAM_PUBLICATION_ENABLED:'true',STREAM_ENABLED:'true',STREAM_SCANNER_VERSION:'scanner-v1',STREAM_RATE_LIMIT:{limit:async()=>({success:true})},VIDEO_PRIVATE:privateBucket,VIDEO_QUARANTINE:{get:async(key,opt)=>{quarantineReads++;assert.equal(key,'quarantine/pub-up.mp4');if(opt)assert.equal(opt.onlyIf.etagMatches,'quarantine-etag');if(missingObject)return null;return {...meta('quarantine-etag'),body:new Response(wrongBytes?new Uint8Array(bytes.length):bytes).body};}},STREAM_SCANNER:{fetch:async(url,opt)=>{scans++;assert.equal(url,'https://scanner.internal/scan');assert.equal(opt.headers['X-Content-SHA256'],digest);return Response.json({sha256:digest,scanner_version:'scanner-v1',malware_clean:clean,codec_profile:'h264-aac',container_valid:true});}}});
 const owner={id:'admin',status:'active',roles:['owner']};
 const call=(suffix,b,p=owner,session=token,fn=streamPromotion)=>fn(new Request(origin+'/api/control/stream/'+suffix,{method:'POST',headers:{Origin:origin,Cookie:'__Host-pharmosia_session='+session,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env,p);
 const promote={attempt_id:'pub-up',malware_clean:true};
 assert.equal((await call('promote',promote,{id:'student',status:'active',roles:['instructor']},tt)).status,403);assert.equal(quarantineReads,0);
 assert.equal((await call('promote',promote)).status,409);assert.equal(quarantineReads,0);
 const recover={attempt_id:'pub-up',reason:'Synthetic lost response recovery'};
 const statusCall=(p,session)=>streamReconcile(new Request(origin+'/api/studio/stream/status?lesson=pub-l',{headers:{Cookie:'__Host-pharmosia_session='+session}}),f.env,p);
 const teacher={id:'student',status:'active',roles:['instructor']};
 assert.equal((await (await statusCall(teacher,tt)).json()).upload.status,'reconciliation_required');
 assert.equal((await statusCall(teacher,st)).status,401);
 assert.equal((await call('reconcile',recover,teacher,tt,streamReconcile)).status,403);
 missingObject=true;assert.equal((await call('reconcile',recover,owner,token,streamReconcile)).status,409);missingObject=false;
 wrongBytes=true;assert.equal((await call('reconcile',recover,owner,token,streamReconcile)).status,409);wrongBytes=false;
 assert.equal((await call('reconcile',recover,owner,token,streamReconcile)).status,201);
 assert.equal((await call('reconcile',recover,owner,token,streamReconcile)).status,409);
 const safeStatus=await (await statusCall(teacher,tt)).json();assert.equal(safeStatus.upload.status,'quarantined');assert.ok(!JSON.stringify(safeStatus).includes('quarantine/'));assert.ok(!JSON.stringify(safeStatus).includes(digest));
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 assert.equal(f.run('query',"SELECT status FROM stream_upload_results WHERE attempt_id='pub-up'").results[0].status,'uncertain');
 assert.equal(f.run('query',"SELECT count(*) n FROM audit_events WHERE action='stream_upload_reconciled'").results[0].n,1);
 wrongBytes=true;assert.equal((await call('promote',promote)).status,409);assert.equal(scans,0);wrongBytes=false;
 assert.equal((await call('promote',promote)).status,422);assert.equal(puts,0);
 clean=true;let r=await call('promote',promote);assert.equal(r.status,201);assert.equal((await r.json()).status,'verified_awaiting_release');assert.equal(puts,1);
 assert.equal((await call('promote',promote)).status,409);assert.equal(puts,1);
 assert.equal(f.run('query',"SELECT status FROM assets WHERE id='pub-up'").results[0].status,'ready');
 const review=await workerCall('/api/studio/course/submit',tt,{course_id:'pub-c',rights_confirmed:true});assert.equal(review.status,200);
 const publish={course_id:'pub-c',submission_id:review.data.reference,reason:'Synthetic full rights and delivery review',rights_confirmed:true,delivery_confirmed:true};
 assert.equal((await call('publish',publish)).status,409);assert.equal((await workerCall('/api/learn/course?id=pub-c',st)).status,404);
 assert.equal((await call('approve',{asset_id:'pub-up',submission_id:review.data.reference,rights_confirmed:true,reason:'Synthetic release'},owner,token,streamControl)).status,201);
 assert.equal((await call('publish',{...publish,delivery_confirmed:false})).status,400);
 f.env.STREAM_PUBLICATION_ENABLED='false';assert.equal((await call('publish',publish)).status,503);f.env.STREAM_PUBLICATION_ENABLED='true';
 const savedDest=dest;dest=null;assert.equal((await call('publish',publish)).status,409);assert.equal(f.run('query',"SELECT status FROM courses WHERE id='pub-c'").results[0].status,'review');dest={...savedDest,etag:'changed'};assert.equal((await call('publish',publish)).status,409);dest=savedDest;
 assert.equal((await call('publish',publish)).status,201);
 assert.equal(f.run('query',"SELECT status FROM courses WHERE id='pub-c'").results[0].status,'published');
 assert.equal(f.run('query',"SELECT status FROM academies WHERE id='pub-a'").results[0].status,'active');
 assert.equal((await call('publish',publish)).status,409);
 const courseCode=await workerCall('/api/codes/issue',tt,{recipient_id:'other',course_id:'pub-c',duration_days:7,reason:'Synthetic course code'});assert.equal(courseCode.status,201);
 const before=await workerCall('/api/learn/course?id=pub-c',st);assert.equal(before.status,200);assert.equal(before.data.lessons.length,0);
 assert.equal((await workerCall('/api/codes/redeem',st,{code:courseCode.data.code})).status,201);
 const after=await workerCall('/api/learn/course?id=pub-c',st);assert.equal(after.data.lessons.length,1);
 const video=await streamVideo(new Request(origin+'/api/stream/video?lesson=pub-l',{headers:{Cookie:'__Host-pharmosia_session='+st}}),f.env,{id:'other',status:'active',roles:['student']});
 assert.equal(video.status,200);assert.equal((await video.arrayBuffer()).byteLength,bytes.length);
 assert.equal(f.run('query',"SELECT count(*) n FROM stream_course_publications").results[0].n,1);
 }finally{f.close()}});

test('Offline scanner contract and real FFmpeg test when installed (antivirus mocked)',()=>{
 const result=spawnSync('python3',['-m','unittest','discover','-s','scanner','-p','test_scan.py','-v'],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},timeout:60000});
 assert.equal(result.status,0,result.stderr||String(result.error));console.log(result.stderr);
});


import {candidateHandler} from '../src/candidate-routes.mjs';
test('Candidate routes require explicit Preview master and per-feature gates; never route Connect or Pay',async()=>{const f=await fixture();try{
 Object.assign(f.env,{AUTH_ENABLED:'true',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',PREVIEW_TEST_EMAIL:'synthetic@gmail.com',PREVIEW_MODE:'true'});
 const video='/api/stream/video?lesson=synthetic',rating='/api/marketplace/ratings/mine?course=synthetic';
 const request=(path)=>worker.fetch(new Request(origin+path),f.env);
 assert.equal((await request(video)).status,404);assert.equal((await request(rating)).status,404);
 f.env.CANDIDATE_ROUTES_ENABLED='true';
 assert.equal((await request(video)).status,404);assert.equal((await request(rating)).status,404);
 f.env.CANDIDATE_STREAM_ROUTES_ENABLED='true';
 assert.equal((await request(video)).status,503);assert.equal((await request(rating)).status,404);
 f.env.CANDIDATE_RATINGS_ROUTES_ENABLED='true';
 assert.equal((await request(rating)).status,503);
 Object.assign(f.env,{STREAM_ENABLED:'true',VIDEO_PRIVATE:{head:async()=>{throw Error('must not touch storage anonymously')}},STREAM_RATE_LIMIT:{limit:async()=>({success:true})},RATINGS_ENABLED:'true',RATINGS_RATE_LIMIT:{limit:async()=>({success:true})}});
 assert.equal((await request(video)).status,401);assert.equal((await request(rating)).status,401);
 assert.equal((await worker.fetch(new Request('https://evil.test'+video),f.env)).status,403);
 assert.equal(candidateHandler('/api/connect/challenge',f.env),null);assert.equal(candidateHandler('/api/pay/checkout',f.env),null);
 assert.equal(candidateHandler('/api/control/stream/publish/extra',f.env),null);
 const mp='/api/studio/multipart/list',mpOwner='/api/control/multipart/list';
 assert.equal((await request(mp)).status,404);
 f.env.CANDIDATE_MULTIPART_ROUTES_ENABLED='true';f.env.CANDIDATE_STREAM_ROUTES_ENABLED='false';
 assert.equal(candidateHandler(mp,f.env),null);
 f.env.CANDIDATE_STREAM_ROUTES_ENABLED='true';
 assert.equal(candidateHandler(mp,f.env),multipartUpload);
 assert.equal(candidateHandler(mpOwner,f.env),multipartOwner);
 assert.equal(candidateHandler('/api/studio/multipart/list/extra',f.env),null);
 assert.equal((await request(mp)).status,503);
 Object.assign(f.env,{STREAM_MULTIPART_ENABLED:'true',VIDEO_QUARANTINE:{},MULTIPART_OWNER_ENABLED:'true',CONTROL_ENABLED:'true',ADMIN_MFA_ENABLED:'true'});
 assert.equal((await request(mp)).status,401);assert.equal((await request(mpOwner)).status,401);

 f.env.PREVIEW_MODE='false';assert.equal((await request(video)).status,404);assert.equal((await request(rating)).status,404);
 }finally{f.close()}});


test('Rating history is account-bound even for unpublished courses and expired grants',async()=>{const f=await fixture();try{
 f.run('script',readFileSync(new URL('../database/candidates/marketplace-ratings.sql',import.meta.url),'utf8'));
 f.run('script',`INSERT INTO users(id,display_name,status) VALUES ('history-teacher','Teacher','active');
 INSERT INTO user_roles(user_id,role_code) VALUES ('history-teacher','instructor');
 INSERT INTO instructor_profiles(user_id,verification_status,reviewed_by,reviewed_at) VALUES ('history-teacher','approved','admin',CURRENT_TIMESTAMP);
 INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('history-d','history-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name,status) VALUES ('history-a','history-teacher','history-a','Synthetic','active');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,status,reviewed_by,reviewed_at) VALUES ('history-c','history-a','history-d','history-c','Synthetic','published','admin',CURRENT_TIMESTAMP);
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at) VALUES ('history-g','student','history-c','manual','history-g',unixepoch()-1);`);
 const t='b'.repeat(43),o='c'.repeat(43);
 for(const [u,k] of [['student',t],['other',o]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[await hash(k),u,now-1,now+3600]);
 Object.assign(f.env,{RATINGS_ENABLED:'true',RATINGS_RATE_LIMIT:{limit:async()=>({success:true})}});
 const p={id:'student',roles:['student'],status:'active'},other={...p,id:'other'};
 const call=(path,who=p,key=t,b)=>marketplaceRatings(new Request(origin+'/api/marketplace/ratings/'+path,{method:b===undefined?'GET':'POST',headers:{Origin:origin,Cookie:'__Host-pharmosia_session='+key,'Content-Type':'application/json'},body:b===undefined?undefined:JSON.stringify(b)}),f.env,who);
 let r=await call('submit',p,t,{course_id:'history-c',stars:5});assert.equal(r.status,201);const rating=await r.json();
 f.run('query',"UPDATE courses SET status='archived' WHERE id='history-c'");
 f.run('query',"UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE id='history-g'");
 assert.equal((await call('summary?course=history-c')).status,404);
 r=await call('history');let data=await r.json();assert.equal(data.items.length,1);assert.equal(data.items[0].id,rating.id);assert.ok(!JSON.stringify(data).includes('session_hash'));
 assert.deepEqual((await (await call('history',other,o)).json()).items,[]);
 assert.equal((await call('history',p,o)).status,401);assert.equal((await call('history?page=0&page=1')).status,400);
 assert.equal((await call('withdraw',p,t,{rating_id:rating.id,confirm:true})).status,201);
 assert.equal((await (await call('history')).json()).items[0].status,'withdrawn');
 }finally{f.close()}});


test('Multipart journal: atomic reservation, manifest, serial claims, verified receipts, quota and no blind retry',async()=>{const f=await fixture();try{
 for(const name of ['stream-quarantine.sql','stream-multipart-journal.sql'])f.run('script',readFileSync(new URL('../database/candidates/'+name,import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 const tt='b'.repeat(43),ot='c'.repeat(43),th=await hash(tt),oh=await hash(ot),ah=await hash(token);
 for(const [u,h] of [['student',th],['other',oh]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[h,u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['multipart-mfa',ah,now,now+300]);
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 async function workerCall(path,session,b){const r=await worker.fetch(new Request(origin+path,{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+session,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env);return {status:r.status,data:await r.json()};}
 assert.equal((await workerCall('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:1,reason:'Synthetic multipart test'})).status,201);
 const code=await workerCall('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic multipart test'});assert.equal(code.status,201);assert.equal((await workerCall('/api/codes/redeem',tt,{code:code.data.code})).status,201);
 f.run('script',`INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('mp-d','mp-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name) VALUES ('mp-a','student','mp-a','Synthetic');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('mp-c','mp-a','mp-d','mp-c','Synthetic','Synthetic');
 INSERT INTO sections(id,course_id,title,position) VALUES ('mp-s','mp-c','Synthetic',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('mp-l1','mp-c','mp-s','Synthetic',0,'video'),('mp-l2','mp-c','mp-s','Synthetic',1,'video'),('mp-l3','mp-c','mp-s','Synthetic',2,'video'),('mp-l4','mp-c','mp-s','Synthetic',3,'video');`);
 const a='a'.repeat(64),b='b'.repeat(64),m=[{partNumber:1,bytes:8388608,sha256:a},{partNumber:2,bytes:1,sha256:b}];
 const reserve=(id,lesson,session=th,bytes=8388609,manifest=m)=>f.run('query','INSERT INTO multipart_reservations(id,lesson_id,owner_id,session_hash,object_key,bytes,sha256,manifest,expires_at) VALUES (?,?,?,?,?,?,?,?,unixepoch()+3600)',[id,lesson,'student',session,'quarantine/multipart/'+id+'.mp4',bytes,a,JSON.stringify(manifest)]);
 assert.throws(()=>reserve('wrong','mp-l1',oh),/multipart_reservation_denied/);
 assert.throws(()=>reserve('invalid','mp-l1',th,8388609,[m[1],m[0]]),/multipart_manifest_denied/);
 reserve('mp-one','mp-l1');
 assert.throws(()=>reserve('duplicate','mp-l1'),/UNIQUE constraint/);
 assert.throws(()=>f.run('query','INSERT INTO stream_upload_attempts(id,lesson_id,owner_id,session_hash,object_key,bytes,sha256) VALUES (?,?,?,?,?,?,?)',['small','mp-l1','student',th,'quarantine/small.mp4',64,a]),/stream_upload_denied/);
 const claim=(id,part,session=th)=>f.run('query','INSERT INTO multipart_part_claims(id,reservation_id,part_number,session_hash,lease_until) VALUES (?,?,?,?,unixepoch()+90)',[id,'mp-one',part,session]);
 const receive=(id,bytes,sha,etag='valid-etag')=>f.run('query','INSERT INTO multipart_part_receipts(claim_id,bytes,sha256,etag) VALUES (?,?,?,?)',[id,bytes,sha,etag]);
 const complete=(session=th)=>f.run('query','INSERT INTO multipart_completion_intents(reservation_id,session_hash) VALUES (?,?)',['mp-one',session]);
 assert.throws(()=>claim('before-storage',1),/multipart_claim_denied/);
 f.run('query',"INSERT INTO multipart_storage_receipts(reservation_id,upload_id) VALUES ('mp-one','synthetic-provider-id')");
 assert.throws(()=>claim('cross',1,oh),/multipart_claim_denied/);
 // Competing independent SQLite connections contend for the same part; only one claim commits.
 const race=spawnSync('python3',['-c',`import sqlite3,sys,threading,json
barrier=threading.Barrier(2)
out=[]
def contender(i):
 con=sqlite3.connect(sys.argv[1],timeout=10)
 con.execute("PRAGMA foreign_keys=ON")
 barrier.wait()
 try:
  con.execute("INSERT INTO multipart_part_claims(id,reservation_id,part_number,session_hash,lease_until) VALUES (?,'mp-one',1,?,unixepoch()+90)",(i,sys.argv[2]))
  con.commit()
  out.append([i,"ok"])
 except sqlite3.IntegrityError:
  con.rollback()
  out.append([i,"denied"])
 finally:
  con.close()
threads=[threading.Thread(target=contender,args=(i,)) for i in ("one","contender")]
for t in threads:t.start()
for t in threads:t.join()
print(json.dumps(out))
`,f.file,th],{encoding:'utf8',timeout:15000});
 assert.equal(race.status,0,race.stderr);
 const outcomes=JSON.parse(race.stdout);assert.equal(outcomes.filter(x=>x[1]==='ok').length,1);assert.equal(outcomes.filter(x=>x[1]==='denied').length,1);
 const first=outcomes.find(x=>x[1]==='ok')[0];
 assert.throws(()=>claim('race',2),/multipart_claim_denied/);assert.throws(()=>claim('duplicate-claim',1),/multipart_claim_denied/);
 assert.throws(()=>receive(first,8388608,b),/multipart_receipt_denied/);
 assert.throws(()=>complete(),/multipart_completion_denied/);
 receive(first,8388608,a);claim('two',2);receive('two',1,b);
 assert.throws(()=>complete(oh),/multipart_completion_denied/);
 complete();assert.throws(()=>complete(),/UNIQUE constraint/);
 assert.equal(f.run('query','SELECT count(*) n FROM multipart_completion_parts').results[0].n,2);
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 const maxManifest=Array.from({length:64},(_,i)=>({partNumber:i+1,bytes:8388608,sha256:a}));
 reserve('mp-max','mp-l2',th,536870912,maxManifest);
 const journal=id=>f.run('query','SELECT status,expected_parts,received_parts FROM multipart_journal_status WHERE reservation_id=?',[id]).results[0];
 assert.deepEqual(journal('mp-one'),{status:'completion_unconfirmed',expected_parts:2,received_parts:2});
 assert.deepEqual(journal('mp-max'),{status:'storage_creation_unconfirmed',expected_parts:64,received_parts:0});
 f.run('query',"INSERT INTO multipart_storage_receipts(reservation_id,upload_id) VALUES ('mp-max','synthetic-max-provider')");
 assert.equal(journal('mp-max').status,'awaiting_parts');
 f.run('query',"INSERT INTO multipart_part_claims(id,reservation_id,part_number,session_hash,lease_until) VALUES ('expiring','mp-max',1,?,unixepoch()+2)",[th]);
 assert.equal(journal('mp-max').status,'part_write_unconfirmed');
 await new Promise(resolve=>setTimeout(resolve,2200));
 assert.equal(journal('mp-max').status,'part_write_uncertain');
 assert.throws(()=>receive('expiring',8388608,a),/multipart_receipt_denied/);
 assert.throws(()=>f.run('query',"INSERT INTO multipart_part_claims(id,reservation_id,part_number,session_hash,lease_until) VALUES ('retry','mp-max',1,?,unixepoch()+90)",[th]),/multipart_claim_denied/);
 assert.throws(()=>f.run('query',"INSERT INTO multipart_completion_intents(reservation_id,session_hash) VALUES ('mp-max',?)",[th]),/multipart_completion_denied/);
 assert.throws(()=>reserve('mp-over','mp-l3',th,536870912,maxManifest),/multipart_quota_denied/);
 assert.throws(()=>f.run('query',"UPDATE multipart_reservations SET bytes=9 WHERE id='mp-one'"),/multipart_audit_immutable/);
 f.run('query',"UPDATE instructor_licenses SET revoked_at=unixepoch() WHERE user_id='student'");
 assert.throws(()=>reserve('revoked','mp-l4'),/multipart_reservation_denied/);
 }finally{f.close()}});


import {multipartUpload} from '../src/stream-multipart-upload.mjs';
test('Unrouted multipart adapter: verified parts, private identifiers, completion and uncertain mutation never replayed',async()=>{const f=await fixture();try{
 for(const name of ['stream-quarantine.sql','stream-multipart-journal.sql','stream-multipart-scan.sql'])f.run('script',readFileSync(new URL('../database/candidates/'+name,import.meta.url),'utf8'));
 f.run('query',"INSERT INTO user_roles(user_id,role_code) VALUES ('admin','owner'),('admin','student')");
 const tt='b'.repeat(43),ot='c'.repeat(43),th=await hash(tt),oh=await hash(ot),ah=await hash(token);
 for(const [u,h] of [['student',th],['other',oh]])f.run('query','INSERT INTO sessions(token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)',[h,u,now-1,now+3600]);
 f.run('query','INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at) VALUES (?,?,?,?)',['adapter-mfa',ah,now,now+300]);
 Object.assign(f.env,{AUTH_ENABLED:'true',PREVIEW_MODE:'true',PREVIEW_TEST_EMAIL:'tester@gmail.com',GOOGLE_CLIENT_ID:'synthetic',GOOGLE_CLIENT_SECRET:'synthetic',CODES_ENABLED:'true',ADMIN_MFA_ENABLED:'true',REGISTRATION_ENABLED:'false',OWNER_BOOTSTRAP_ENABLED:'false'});
 async function workerCall(path,session,b){const r=await worker.fetch(new Request(origin+path,{method:'POST',headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1',Cookie:'__Host-pharmosia_session='+session,'Content-Type':'application/json'},body:JSON.stringify(b)}),f.env);return {status:r.status,data:await r.json()};}
 assert.equal((await workerCall('/api/control/decision',token,{target_type:'instructor',target_id:'student',action:'approve',expected_revision:1,reason:'Synthetic adapter test'})).status,201);
 const code=await workerCall('/api/control/codes/issue',token,{recipient_id:'student',duration_days:365,reason:'Synthetic adapter test'});assert.equal(code.status,201);assert.equal((await workerCall('/api/codes/redeem',tt,{code:code.data.code})).status,201);
 f.run('script',`INSERT INTO disciplines(id,slug,name_ar,name_en) VALUES ('ad-d','ad-d','اختبار','Synthetic');
 INSERT INTO academies(id,owner_id,slug,name) VALUES ('ad-a','student','ad-a','Synthetic');
 INSERT INTO courses(id,academy_id,discipline_id,slug,title,description) VALUES ('ad-c','ad-a','ad-d','ad-c','Synthetic','Synthetic');
 INSERT INTO sections(id,course_id,title,position) VALUES ('ad-s','ad-c','Synthetic',0);
 INSERT INTO lessons(id,course_id,section_id,title,position,kind) VALUES ('ad-l1','ad-c','ad-s','Synthetic',0,'video'),('ad-l2','ad-c','ad-s','Synthetic',1,'video'),('ad-l3','ad-c','ad-s','Synthetic',2,'video'),('ad-l4','ad-c','ad-s','Synthetic',3,'video');`);
 const big=new Uint8Array(8388608).fill(42),last=new Uint8Array([5]),all=new Uint8Array(big.length+1);all.set(big);all.set(last,big.length);
 const sha=async data=>sha256Hex(await crypto.subtle.digest('SHA-256',data));
 const manifest={bytes:all.length,sha256:await sha(all),parts:[{partNumber:1,bytes:big.length,sha256:await sha(big)},{partNumber:2,bytes:1,sha256:await sha(last)}]};
 let creates=0,writes=0,completes=0,failCreate=false,failWrite=false,failComplete=false;
 const map=new Map(),bucket={
  async createMultipartUpload(key,opt){creates++;assert.equal(opt.httpMetadata.contentType,'video/mp4');const uploadId='provider-only-'+creates;map.set(key,uploadId);if(failCreate)throw Error('lost create result');return {key,uploadId};},
  resumeMultipartUpload(key,uploadId){assert.equal(map.get(key),uploadId);return {async uploadPart(n,bytes){writes++;assert.ok(bytes instanceof Uint8Array);if(failWrite)throw Error('lost write result');return {partNumber:n,etag:'part-'+n};},async complete(parts){completes++;assert.deepEqual(parts,[{partNumber:1,etag:'part-1'},{partNumber:2,etag:'part-2'}]);if(failComplete)throw Error('lost completion result');return {key,size:all.length,etag:'complete-etag',httpMetadata:{contentType:'video/mp4'}};}};}
 };
 Object.assign(f.env,{STREAM_MULTIPART_ENABLED:'true',STREAM_RATE_LIMIT:{limit:async()=>({success:true})},VIDEO_QUARANTINE:bucket,VIDEO_PRIVATE:{}});
 const teacher={id:'student',status:'active',roles:['instructor']},other={id:'other',status:'active',roles:['instructor']};
 async function call(path,b,who=teacher,t=tt,reqOrigin=origin){const get=path.startsWith('status')||path.startsWith('list'),binary=b instanceof Uint8Array;const req=new Request(origin+'/api/studio/multipart/'+path,{method:get?'GET':'POST',headers:{Origin:reqOrigin,Cookie:'__Host-pharmosia_session='+t,...(binary?{'Content-Type':'application/octet-stream','Content-Length':String(b.length)}:b!==undefined?{'Content-Type':'application/json'}:{})},body:b===undefined?undefined:binary?b:JSON.stringify(b)});const r=await multipartUpload(req,f.env,who);return {status:r.status,data:await r.json()};}
 const reserve=lesson=>call('reserve',{...manifest,lesson_id:lesson});
 assert.equal((await call('reserve',{...manifest,lesson_id:'ad-l1'},other,ot)).status,401);assert.equal(creates,0);
 assert.equal((await call('reserve',{...manifest,lesson_id:'ad-l1'},teacher,tt,'https://evil.test')).status,403);
 f.env.STREAM_MULTIPART_ENABLED='false';assert.equal((await reserve('ad-l1')).status,503);f.env.STREAM_MULTIPART_ENABLED='true';
 let r=await reserve('ad-l1');assert.equal(r.status,201);const id=r.data.id;assert.equal(creates,1);assert.ok(!JSON.stringify(r.data).includes('provider-only'));
 assert.equal((await reserve('ad-l1')).status,409);assert.equal(creates,1);
 assert.equal((await call('complete?id='+id)).status,409);assert.equal(completes,0);
 assert.equal((await call('part?id='+id+'&part=1',new Uint8Array(big.length))).status,422);assert.equal(writes,0);
 assert.equal((await call('part?id='+id+'&part=1',big)).status,201);assert.equal(writes,1);
 assert.equal((await call('part?id='+id+'&part=1',big)).status,409);assert.equal(writes,1);
 assert.equal((await call('part?id='+id+'&part=2',last)).status,201);assert.equal(writes,2);
 r=await call('complete?id='+id);assert.equal(r.status,201);assert.equal(r.data.status,'quarantined_integrity_pending');
 assert.equal((await call('complete?id='+id)).status,409);assert.equal(completes,1);
 r=await call('status?id='+id);assert.equal(r.data.status,'quarantined_integrity_pending');assert.ok(!JSON.stringify(r.data).includes('provider-only'));assert.ok(!JSON.stringify(r.data).includes('sha256'));
 failCreate=true;r=await reserve('ad-l2');assert.equal(r.status,503);const lostCreate=r.data.id;assert.equal((await call('status?id='+lostCreate)).data.status,'storage_creation_unconfirmed');assert.equal((await reserve('ad-l2')).status,409);assert.equal(creates,2);failCreate=false;
 r=await reserve('ad-l3');assert.equal(r.status,201);const lostPart=r.data.id;failWrite=true;
 assert.equal((await call('part?id='+lostPart+'&part=1',big)).status,503);assert.equal((await call('part?id='+lostPart+'&part=1',big)).status,409);assert.equal(writes,3);failWrite=false;
 r=await reserve('ad-l4');assert.equal(r.status,201);const lostComplete=r.data.id;
 assert.equal((await call('part?id='+lostComplete+'&part=1',big)).status,201);assert.equal((await call('part?id='+lostComplete+'&part=2',last)).status,201);
 failComplete=true;assert.equal((await call('complete?id='+lostComplete)).status,503);assert.equal((await call('complete?id='+lostComplete)).status,409);assert.equal(completes,2);
 assert.equal((await call('status?id='+lostComplete)).data.status,'completion_unconfirmed');
 r=await call('list');assert.equal(r.status,200);assert.equal(r.data.items.length,4);assert.ok(r.data.items.some(x=>x.reservation_id===lostCreate));assert.ok(!JSON.stringify(r.data).includes('provider-only'));assert.ok(!JSON.stringify(r.data).includes('session_hash'));
 assert.equal((await call('list?page=0&page=1')).status,400);
 assert.equal((await call('list',undefined,other,ot)).status,401);

 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 assert.equal(f.run('query','SELECT count(*) n FROM multipart_completion_receipts').results[0].n,1);
 Object.assign(f.env,{MULTIPART_OWNER_ENABLED:'true'});
 const owner={id:'admin',status:'active',roles:['owner']};
 let heads=0,badHead=true;
 bucket.head=async key=>{heads++;return {key,size:badHead?1:all.length,etag:'recovered-etag',httpMetadata:{contentType:'video/mp4'}};};
 async function adminCall(op,b,who=owner,t=token,reqOrigin=origin){const r=await multipartOwner(new Request(origin+'/api/control/multipart/'+op,{method:op.startsWith('list')?'GET':'POST',headers:{Origin:reqOrigin,Cookie:'__Host-pharmosia_session='+t,'Content-Type':'application/json'},body:b===undefined?undefined:JSON.stringify(b)}),f.env,who);return {status:r.status,data:await r.json()};}
 const recovery={reservation_id:lostComplete,reason:'Synthetic lost completion response',confirm:true};
 assert.equal((await adminCall('recover',recovery,teacher,tt)).status,403);
 assert.equal((await adminCall('recover',recovery,owner,token,'https://evil.test')).status,403);
 assert.equal((await adminCall('recover',{...recovery,confirm:false})).status,400);
 assert.equal(heads,0);
 assert.equal((await adminCall('recover',recovery)).status,409);
 badHead=false;
 assert.equal((await adminCall('recover',recovery)).status,201);
 assert.equal((await adminCall('recover',recovery)).status,409);assert.equal(heads,2);assert.equal(completes,2);
 assert.equal((await call('status?id='+lostComplete)).data.status,'quarantined_integrity_pending');
 assert.equal(f.run('query','SELECT count(*) n FROM multipart_quarantined_objects').results[0].n,2);
 assert.equal((await adminCall('freeze',{reservation_id:lostPart,reason:'Synthetic stop',confirm:true})).status,201);
 assert.equal((await call('status?id='+lostPart)).data.status,'frozen_reconciliation_required');
 assert.equal((await call('part?id='+lostPart+'&part=2',last)).status,409);
 assert.equal((await adminCall('freeze',{reservation_id:lostPart,reason:'Synthetic duplicate',confirm:true})).status,409);
 r=await adminCall('verify',{reservation_id:id,reason:'Synthetic queued job then freeze',confirm:true});assert.equal(r.status,201);const frozenJob=r.data.reference;
 assert.equal((await adminCall('freeze',{reservation_id:id,reason:'Synthetic hold completed upload',confirm:true})).status,201);
 assert.equal(f.run('query','SELECT count(*) n FROM multipart_quarantined_objects').results[0].n,1);
 assert.throws(()=>f.run('query','DELETE FROM multipart_owner_actions'),/multipart_audit_immutable/);
 r=await adminCall('list');assert.equal(r.status,200);assert.equal(r.data.items.length,4);assert.ok(!JSON.stringify(r.data).includes('provider-only'));assert.ok(!JSON.stringify(r.data).includes('observed_etag'));

 const verification={reservation_id:lostComplete,reason:'Synthetic full integrity request',confirm:true};
 assert.equal((await adminCall('verify',{...verification,reservation_id:id})).status,409);
 r=await adminCall('verify',verification);assert.equal(r.status,201);const job=r.data.reference;
 assert.equal((await adminCall('verify',verification)).status,409);
 assert.equal((await call('status?id='+lostComplete)).data.status,'integrity_queued');
 let gets=0,verifierCalls=0;
 bucket.get=async(key,opt)=>{gets++;assert.equal(opt.onlyIf.etagMatches,'recovered-etag');return {key,etag:'recovered-etag',size:all.length,httpMetadata:{contentType:'video/mp4'},body:new Response(all).body};};
 Object.assign(f.env,{MULTIPART_INTEGRITY_ENABLED:'true',MULTIPART_INTEGRITY:{fetch:async(url,opt)=>{
 verifierCalls++;assert.equal(url,'https://integrity.internal/verify');assert.equal(opt.redirect,'manual');assert.equal(opt.headers['X-Expected-Bytes'],String(all.length));assert.equal(opt.headers['X-Content-SHA256'],manifest.sha256);
 assert.ok(opt.body instanceof ReadableStream);const data=new Uint8Array(await new Response(opt.body).arrayBuffer());assert.equal(await sha(data),manifest.sha256);
 return Response.json({bytes:all.length,sha256:manifest.sha256,integrity_verified:true});}}});
 assert.equal((await runMultipartIntegrity(f.env,frozenJob)).status,'not_claimed');assert.equal(gets,0);
 assert.equal(f.run('query','SELECT status FROM multipart_integrity_watchdog WHERE job_id=?',[frozenJob]).results[0].status,'blocked_frozen_or_changed');
 assert.equal((await runNextMultipartIntegrity(f.env)).status,'disabled');f.env.MULTIPART_DISPATCH_ENABLED='true';
 assert.equal(f.run('query','SELECT reason FROM multipart_integrity_jobs WHERE id=?',[job]).results[0].reason,verification.reason);
 assert.equal((await runNextMultipartIntegrity(f.env)).status,'integrity_verified_scan_required');
 assert.equal((await runNextMultipartIntegrity(f.env)).status,'idle');
 assert.equal(f.run('query','SELECT status FROM multipart_integrity_watchdog WHERE job_id=?',[job]).results[0].status,'verified');
 assert.equal((await runMultipartIntegrity(f.env,job)).status,'not_claimed');assert.equal(gets,1);assert.equal(verifierCalls,1);
 assert.equal((await call('status?id='+lostComplete)).data.status,'integrity_verified_scan_required');
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 // Independent malware/codec scan is only eligible after exact integrity verification.
 assert.equal((await runNextMultipartScan(f.env)).status,'disabled');
 let scans=0;
 Object.assign(f.env,{MULTIPART_SCAN_ENABLED:'true',MULTIPART_SCAN_DISPATCH_ENABLED:'true',MULTIPART_SCAN_VERSION:'pharmosia-large-scanner-v1',MULTIPART_SCANNER:{fetch:async(url,opt)=>{
 scans++;assert.equal(url,'https://large-scanner.internal/scan');assert.equal(opt.redirect,'manual');assert.equal(opt.headers['X-Content-SHA256'],manifest.sha256);
 assert.equal(await sha(new Uint8Array(await new Response(opt.body).arrayBuffer())),manifest.sha256);
 return Response.json({bytes:all.length,sha256:manifest.sha256,scanner_version:'pharmosia-large-scanner-v1',malware_clean:true,codec_profile:'h264-aac',container_valid:true});}}});
 assert.equal((await call('status?id='+lostComplete)).data.status,'scan_queued');
 assert.equal((await runMultipartScan(f.env,frozenJob)).status,'not_claimed');
 assert.throws(()=>f.run('query',"INSERT INTO multipart_scan_claims(job_id,scanner_version) VALUES (?,'pharmosia-large-scanner-v1')",[frozenJob]),/multipart_scan_claim_denied/);
 assert.equal((await runNextMultipartScan(f.env)).status,'scan_verified_release_required');
 assert.equal((await runMultipartScan(f.env,job)).status,'not_claimed');
 assert.equal((await runNextMultipartScan(f.env)).status,'idle');assert.equal(scans,1);
 assert.equal(f.run('query','SELECT status FROM multipart_scan_watchdog WHERE job_id=?',[job]).results[0].status,'scan_verified_release_required');
 assert.equal((await call('status?id='+lostComplete)).data.status,'scan_verified_release_required');
 const scanOwnerList=await adminCall('list');assert.equal(scanOwnerList.status,200);
 assert.equal(scanOwnerList.data.items.find(x=>x.reservation_id===lostComplete).status,'scan_verified_release_required');
 assert.ok(!JSON.stringify(scanOwnerList.data).includes(manifest.sha256));

 assert.throws(()=>f.run('query','DELETE FROM multipart_scan_results'),/multipart_audit_immutable/);
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);
 assert.equal((await adminCall('freeze',{reservation_id:lostComplete,reason:'Synthetic post-scan hold',confirm:true})).status,201);
 assert.equal(f.run('query','SELECT status FROM multipart_scan_watchdog WHERE job_id=?',[job]).results[0].status,'blocked_frozen_or_changed');
 f.run('query',"UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE id='adapter-mfa'");
 assert.equal((await adminCall('list')).status,403);
 assert.equal((await adminCall('freeze',{reservation_id:lostCreate,reason:'Synthetic MFA denied',confirm:true})).status,403);
 assert.equal(f.run('query','SELECT count(*) n FROM assets').results[0].n,0);

 }finally{f.close()}});

import {multipartOwner} from '../src/stream-multipart-owner.mjs';

import {runMultipartIntegrity,runNextMultipartIntegrity} from '../src/stream-multipart-integrity.mjs';

import {runMultipartScan,runNextMultipartScan} from '../src/stream-multipart-scan.mjs';
