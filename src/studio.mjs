import {platformSwitch} from './platform.mjs';
import {activeLicense,licensePredicate} from './codes.mjs';
import {allowed,sameOrigin,cookie,tokenFormat,hash} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const str=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
const priceOk=x=>Number.isSafeInteger(x)&&x>=0&&x<=100000000;
export const ownership="a.owner_id=? AND a.status IN ('draft','active') AND EXISTS(SELECT 1 FROM instructor_profiles ip JOIN users u ON u.id=ip.user_id JOIN user_roles ur ON ur.user_id=u.id AND ur.role_code='instructor' WHERE ip.user_id=a.owner_id AND ip.verification_status='approved' AND u.status='active')";
async function body(req,max=16384){
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return null;
 const reader=req.body?.getReader();if(!reader)return null;
 const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const o=JSON.parse(new TextDecoder().decode(bytes));return o&&typeof o==='object'&&!Array.isArray(o)?o:null}catch{return null}
}
export async function studio(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const own=ownership+' AND '+licensePredicate;
 const db=env.DB,uid=p.id,url=new URL(req.url),path=url.pathname,method=req.method,get=method==='GET';
 if(!get&&method!=='POST')return json({error:'method'},405);
 if(!get){if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);if(!(await env.AUTH_RATE_LIMIT.limit({key:'studio:'+ip})).success)return json({error:'rate_limited'},429)}
 const invalid=()=>json({error:'invalid_input'},400),blocked=()=>json({error:'not_found_or_not_editable'},404);
 if(path==='/api/studio/application'||path==='/api/studio/application/respond'){
  if(!allowed(p,['student','instructor']))return json({error:'forbidden'},403);
  if(get&&path==='/api/studio/application'){
   const row=await q(db,"SELECT a.specialization,a.institution,a.bio,a.status,a.submitted_at,a.reviewed_at,m.reference,m.revision,m.action_required,m.public_message,ip.verification_status AS profile_status,CASE WHEN ip.verification_status='suspended' THEN 'suspended' WHEN ip.verification_status='approved' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=a.user_id AND r.role_code='instructor') THEN CASE WHEN EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=a.user_id AND l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND (l.ends_at IS NULL OR l.ends_at>unixepoch())) THEN 'licensed' WHEN EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=a.user_id AND l.revoked_at IS NULL AND l.ends_at<=unixepoch()) THEN 'expired' WHEN EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=a.user_id AND l.revoked_at IS NOT NULL) THEN 'revoked' ELSE 'approved_unlicensed' END ELSE 'not_approved' END AS license_state FROM instructor_applications a JOIN instructor_application_state m ON m.user_id=a.user_id LEFT JOIN instructor_profiles ip ON ip.user_id=a.user_id WHERE a.user_id=?",uid).first();
   return json({application:row||null,support_email:'supportpharmosia@gmail.com'});
  }
  if(get)return json({error:'method'},405);
  const b=await body(req);if(!str(b?.specialization,2,150)||!str(b.institution,2,150)||!str(b.bio,10,2000))return invalid();
  if(path==='/api/studio/application/respond'){
   if(!Number.isSafeInteger(b.expected_revision)||b.expected_revision<1)return invalid();
   const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
   const id=crypto.randomUUID();
   try{await q(db,"INSERT INTO instructor_application_events(id,user_id,actor_id,action,expected_revision,session_hash,specialization,institution,bio) VALUES (?,?,?,'submit_revision',?,?,?,?,?)",id,uid,uid,b.expected_revision,await hash(token),b.specialization.trim(),b.institution.trim(),b.bio.trim()).run();}
   catch(e){if(/application_workflow_denied/.test(String(e)))return json({error:'application_revision_denied'},409);throw e}
   return json({status:'pending',revision:b.expected_revision+1,reference:(await q(db,'SELECT reference FROM instructor_application_state WHERE user_id=?',uid).first())?.reference},201);
  }
  if(!(await platformSwitch(db,'instructor_applications')))return json({error:'applications_closed'},403);   // owner switch in Control
  const r=await q(db,"INSERT OR IGNORE INTO instructor_applications(user_id,specialization,institution,bio) SELECT id,?,?,? FROM users WHERE id=? AND status='active' AND NOT EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=? AND verification_status IN ('approved','suspended'))",b.specialization.trim(),b.institution.trim(),b.bio.trim(),uid,uid).run();
  if(!r.meta?.changes)return json({error:'application_exists_or_ineligible'},409);
  const meta=await q(db,'SELECT reference,revision FROM instructor_application_state WHERE user_id=?',uid).first();return json({status:'pending',...meta},201);
 }
 if(!allowed(p,['instructor']))return json({error:'instructor_required'},403);
 const verified=await q(db,"SELECT user_id FROM instructor_profiles WHERE user_id=? AND verification_status='approved'",uid).first();if(!verified)return json({error:'instructor_not_approved'},403);
 if(!await activeLicense(db,uid))return json({error:'instructor_license_required'},403);
 if(get&&path==='/api/studio/overview'){
 const academies=await q(db,"SELECT a.id,a.name,a.slug,a.status FROM academies a WHERE a.owner_id=? ORDER BY a.created_at DESC LIMIT 100",uid).all();
 const courses=await q(db,"SELECT c.id,c.academy_id,c.discipline_id,c.title,c.description,c.price_iqd,c.status FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? ORDER BY c.created_at DESC LIMIT 200",uid).all();
 const disciplines=await q(db,"SELECT id,name_ar,name_en FROM disciplines ORDER BY name_ar LIMIT 200").all();return json({academies:academies.results,courses:courses.results,disciplines:disciplines.results});
 }
 if(get&&path==='/api/studio/course'){
 const id=url.searchParams.get('id');if(!idOk(id))return invalid();
 const c=await q(db,"SELECT c.id,c.academy_id,c.discipline_id,c.title,c.description,c.price_iqd,c.status,a.status AS academy_status FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.id=?",uid,id).first();if(!c)return blocked();
 const sections=await q(db,"SELECT s.id,s.title,s.position FROM sections s JOIN courses c ON c.id=s.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.id=? ORDER BY s.position LIMIT 100",uid,id).all();
 const lessons=await q(db,"SELECT l.id,l.section_id,l.title,l.kind,l.preview,l.position FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.id=? ORDER BY l.section_id,l.position LIMIT 500",uid,id).all();const declaration=await q(db,"SELECT id AS reference,policy_version,created_at FROM course_review_submissions WHERE course_id=? ORDER BY created_at DESC,rowid DESC LIMIT 1",id).first();
 const current=await q(db,"SELECT c.status,a.status AS academy_status,(SELECT cr.id FROM course_review_submissions cr WHERE cr.course_id=c.id ORDER BY cr.created_at DESC,cr.rowid DESC LIMIT 1) AS review_reference FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND a.owner_id=?",id,uid).first();
 if(!current||current.status!==c.status||current.academy_status!==c.academy_status||current.review_reference!==(declaration?.reference??null))return json({error:'course_changed'},409);
 const editable=c.status==='draft'&&['draft','active'].includes(c.academy_status);
 return json({course:c,sections:sections.results,lessons:lessons.results,review:{reference:c.status==='review'?declaration?.reference??null:null,editable,description_present:!!c.description.trim(),lesson_count:lessons.results.length,metadata_submission_ready:editable&&!!c.description.trim()&&lessons.results.length>0,media_upload_enabled:false,publication_enabled:false}});
 }
 if(!get&&path==='/api/studio/academy'){
 const b=await body(req);if(!str(b?.name,2,150))return invalid();const id=crypto.randomUUID();
 const r=await q(db,"INSERT INTO academies(id,owner_id,slug,name) SELECT ?,u.id,?,? FROM users u JOIN instructor_profiles ip ON ip.user_id=u.id JOIN user_roles ur ON ur.user_id=u.id AND ur.role_code='instructor' WHERE u.id=? AND u.status='active' AND ip.verification_status='approved' AND (SELECT count(*) FROM academies WHERE owner_id=u.id)<100 AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch()))",id,id,b.name.trim(),uid).run();return r.meta?.changes?json({id,status:'draft'},201):blocked();
 }
 if(!get&&path==='/api/studio/course'){
 const b=await body(req);if(!idOk(b?.academy_id)||!idOk(b.discipline_id)||!str(b.title,2,200)||!str(b.description,0,5000)||!priceOk(b.price_iqd))return invalid();const id=crypto.randomUUID();
 const r=await q(db,"INSERT INTO courses(id,academy_id,discipline_id,slug,title,description,price_iqd) SELECT ?,a.id,d.id,?,?,?,? FROM academies a JOIN disciplines d ON d.id=? WHERE "+own+" AND a.id=? AND (SELECT count(*) FROM courses WHERE academy_id=a.id)<200",id,id,b.title.trim(),b.description.trim(),b.price_iqd,b.discipline_id,uid,b.academy_id).run();return r.meta?.changes?json({id,status:'draft'},201):blocked();
 }
 if(!get&&path==='/api/studio/course/update'){
 const b=await body(req);if(!idOk(b?.course_id)||!idOk(b.discipline_id)||!str(b.title,2,200)||!str(b.description,0,5000)||!priceOk(b.price_iqd))return invalid();
 const r=await q(db,"UPDATE courses SET title=?,description=?,price_iqd=?,discipline_id=? WHERE id=? AND status='draft' AND EXISTS(SELECT 1 FROM disciplines d WHERE d.id=?) AND EXISTS(SELECT 1 FROM academies a WHERE a.id=courses.academy_id AND "+own+")",b.title.trim(),b.description.trim(),b.price_iqd,b.discipline_id,b.course_id,b.discipline_id,uid).run();return r.meta?.changes?json({updated:true}):blocked();
 }
 if(!get&&path==='/api/studio/section'){
 const b=await body(req);if(!idOk(b?.course_id)||!str(b.title,1,200))return invalid();const id=crypto.randomUUID();
 const r=await q(db,"INSERT INTO sections(id,course_id,title,position) SELECT ?,c.id,?,COALESCE((SELECT max(position)+1 FROM sections WHERE course_id=c.id),0) FROM courses c JOIN academies a ON a.id=c.academy_id WHERE "+own+" AND c.id=? AND c.status='draft' AND (SELECT count(*) FROM sections WHERE course_id=c.id)<100",id,b.title.trim(),uid,b.course_id).run();return r.meta?.changes?json({id},201):blocked();
 }
 if(!get&&path==='/api/studio/lesson'){
 const b=await body(req);if(!idOk(b?.section_id)||!str(b.title,1,200)||!['video','file','text','quiz'].includes(b.kind)||typeof b.preview!=='boolean')return invalid();const id=crypto.randomUUID();
 const r=await q(db,"INSERT INTO lessons(id,course_id,section_id,title,position,kind,preview) SELECT ?,c.id,s.id,?,COALESCE((SELECT max(position)+1 FROM lessons WHERE section_id=s.id),0),?,? FROM sections s JOIN courses c ON c.id=s.course_id JOIN academies a ON a.id=c.academy_id WHERE "+own+" AND s.id=? AND c.status='draft' AND (SELECT count(*) FROM lessons WHERE course_id=c.id)<500",id,b.title.trim(),b.kind,b.preview?1:0,uid,b.section_id).run();return r.meta?.changes?json({id},201):blocked();
 }
 // Organise a course in one save: order of units and lessons (lessons may move between units), new titles, the free-preview
 // flag, and deleting units/lessons. Draft and published courses (not while in review). A lesson students have used
 // (progress, watching, answers, notes, discussion) is never deleted; a published course keeps at least one lesson.
 if(!get&&path==='/api/studio/structure'){
  const b=await body(req,65536);if(!b||!idOk(b.course_id)||!Array.isArray(b.order)||b.order.length>100)return invalid();
  const dS=Array.isArray(b.delete_sections)?b.delete_sections:[],dL=Array.isArray(b.delete_lessons)?b.delete_lessons:[];
  const titles=b.titles&&typeof b.titles==='object'&&!Array.isArray(b.titles)?b.titles:{},prev=b.preview&&typeof b.preview==='object'&&!Array.isArray(b.preview)?b.preview:{};
  if(![...dS,...dL].every(idOk)||Object.keys(titles).length>600||!Object.entries(titles).every(([k,v])=>idOk(k)&&str(v,1,200))||!Object.entries(prev).every(([k,v])=>idOk(k)&&typeof v==='boolean'))return invalid();
  if(!b.order.every(x=>x&&idOk(x.id)&&Array.isArray(x.lessons)&&x.lessons.length<=500&&x.lessons.every(idOk)))return invalid();
  const c=await q(db,"SELECT c.id,c.status FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND c.status IN ('draft','published') AND "+own,b.course_id,uid).first();if(!c)return blocked();
  const secs=(await q(db,'SELECT id FROM sections WHERE course_id=?',c.id).all()).results.map(r=>r.id),les=(await q(db,'SELECT id FROM lessons WHERE course_id=?',c.id).all()).results.map(r=>r.id);
  const same=(a,b2)=>a.length===b2.length&&new Set(a).size===a.length&&a.every(x=>b2.includes(x));
  const keepS=b.order.map(x=>x.id),keepL=b.order.flatMap(x=>x.lessons);
  // every unit and lesson is either kept (once) or deleted — nothing lost, nothing from another course
  if(!same([...keepS,...dS],secs)||!same([...keepL,...dL],les))return json({error:'structure_changed'},409);
  if(Object.keys(titles).some(k=>!secs.includes(k)&&!les.includes(k))||Object.keys(prev).some(k=>!les.includes(k)))return invalid();
  if(c.status==='published'&&!keepL.length)return json({error:'published_needs_a_lesson'},409);
  if(dL.length){
   const ph=dL.map(()=>'?').join(',');
   const used=await q(db,`SELECT l.title FROM lessons l WHERE l.id IN (${ph}) AND (
     EXISTS(SELECT 1 FROM progress x WHERE x.lesson_id=l.id AND x.user_id!=?) OR EXISTS(SELECT 1 FROM lesson_watch x WHERE x.lesson_id=l.id AND x.user_id!=?)
     OR EXISTS(SELECT 1 FROM lesson_notes x WHERE x.lesson_id=l.id AND x.user_id!=?) OR EXISTS(SELECT 1 FROM lesson_threads x WHERE x.lesson_id=l.id)
     OR EXISTS(SELECT 1 FROM lesson_answers x JOIN lesson_questions qq ON qq.id=x.question_id WHERE qq.lesson_id=l.id AND x.user_id!=?)) LIMIT 1`,...dL,uid,uid,uid,uid).first();
   if(used)return json({error:'lesson_has_activity',lesson:used.title},409);
  }
  const st=[];
  // deleted lessons take their own pieces with them (files are also removed from storage below)
  const files=dL.length?(await q(db,`SELECT kv_key FROM lesson_files WHERE lesson_id IN (${dL.map(()=>'?').join(',')})`,...dL).all()).results.map(r=>r.kv_key):[];
  for(const id of dL){
   st.push(q(db,'DELETE FROM lesson_answers WHERE question_id IN (SELECT id FROM lesson_questions WHERE lesson_id=?)',id));
   for(const t of ['lesson_questions','lesson_chapters','lesson_notes','lesson_watch','progress','watch_tickets','lesson_files','lesson_media','assets'])st.push(q(db,'DELETE FROM '+t+' WHERE lesson_id=?',id));
   st.push(q(db,'DELETE FROM lessons WHERE id=? AND course_id=?',id,c.id));
  }
  // positions: first out of the way (unique per unit/course), then the final order
  b.order.forEach((x,i)=>{st.push(q(db,'UPDATE sections SET position=? WHERE id=? AND course_id=?',100000+i,x.id,c.id));x.lessons.forEach((l,j)=>st.push(q(db,'UPDATE lessons SET position=? WHERE id=? AND course_id=?',100000+i*1000+j,l,c.id)))});
  b.order.forEach((x,i)=>{st.push(q(db,'UPDATE sections SET position=?'+(titles[x.id]?',title=?':'')+' WHERE id=? AND course_id=?',...[i,...(titles[x.id]?[titles[x.id].trim()]:[]),x.id,c.id]));
   x.lessons.forEach((l,j)=>{const t=titles[l],pv=prev[l];st.push(q(db,'UPDATE lessons SET section_id=?,position=?'+(t?',title=?':'')+(typeof pv==='boolean'?',preview=?':'')+' WHERE id=? AND course_id=?',...[x.id,j,...(t?[t.trim()]:[]),...(typeof pv==='boolean'?[pv?1:0]:[]),l,c.id]))})});
  for(const id of dS)st.push(q(db,'DELETE FROM sections WHERE id=? AND course_id=?',id,c.id));
  st.push(q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,'course_structure_saved','course',c.id));
  await db.batch(st);
  if(env.FILES)for(const k of files)await env.FILES.delete(k).catch(()=>{});
  return json({saved:true,sections:keepS.length,lessons:keepL.length,deleted:{sections:dS.length,lessons:dL.length}});
 }
 if(!get&&path==='/api/studio/course/submit'){
 const b=await body(req);if(!idOk(b?.course_id))return invalid();if(b.rights_confirmed!==true)return json({error:'rights_confirmation_required'},400);
 const id=crypto.randomUUID();try{const out=await q(db,"INSERT INTO course_review_submissions(id,course_id,instructor_id,policy_version) SELECT ?,c.id,?,'rights-v1' FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND "+own,id,uid,b.course_id,uid).run();if(!out.meta?.changes)return blocked();}catch(e){if(/course_submission_denied/.test(String(e)))return blocked();throw e}return json({status:'review',reference:id});
 }
 return json({error:'not_found'},404);
}
