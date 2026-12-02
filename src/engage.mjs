// I3 — engagement: notifications inbox, instructor insights and nudges, subscription requests
// (student → instructor → course code bound to that student → one-tap activation) and course reports.
// Students act on their own records; instructor actions need the licensed course owner.
import {sameOrigin,cookie,hash,tokenFormat} from './security.mjs';
import {visible,joins} from './learn.mjs';
import {ownership} from './studio.mjs';
import {licensePredicate,codeFeatures} from './codes.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const txt=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
const clean=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
const grant="EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))";
async function body(req,limit=8192){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const note=(db,user,actor,kind,title,bodyText,link)=>q(db,'INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,?,?,?,?)',crypto.randomUUID(),user,actor,kind,title.slice(0,120),(bodyText||'').slice(0,500),link);

export async function engage(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET';
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'engage:'+ip})).success)return json({error:'rate_limited'},429);
 }
 const none=()=>json({error:'not_found'},404),bad=e=>json({error:e||'invalid_input'},400);
 const own="a.status IN ('draft','active') AND "+ownership+' AND '+licensePredicate;
 const ownedCourse=cid=>q(db,"SELECT c.id,c.title FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND "+own,cid,uid).first();

 /* ---------- notifications inbox (own) ---------- */
 if(get&&path==='/api/engage/inbox'){
  const r=await q(db,"SELECT n.id,n.kind,n.title,n.body,n.link,n.created_at,u.display_name AS actor FROM user_notifications n LEFT JOIN users u ON u.id=n.actor_id WHERE n.user_id=? ORDER BY n.created_at DESC,n.rowid DESC LIMIT 50",uid).all();
  return json({items:r.results});
 }

 /* ---------- instructor insights (owner of the course; read only) ---------- */
 if(get&&path==='/api/engage/insights'){
  const cid=url.searchParams.get('course_id');if(!idOk(cid))return bad();
  const c=await q(db,"SELECT c.id,c.title FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND a.owner_id=?",cid,uid).first();if(!c)return none();
  const students=(await q(db,`SELECT u.id,u.display_name AS name,
    (SELECT count(*) FROM lesson_watch w WHERE w.user_id=u.id AND w.course_id=?1 AND w.max_seconds*10>=w.duration_seconds*8) AS watched,
    (SELECT count(*) FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE la.user_id=u.id AND lq.course_id=?1 AND lq.removed_at IS NULL) AS answers,
    (SELECT count(*) FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE la.user_id=u.id AND lq.course_id=?1 AND lq.removed_at IS NULL AND la.correct=1) AS correct,
    max(coalesce((SELECT max(w.updated_at) FROM lesson_watch w WHERE w.user_id=u.id AND w.course_id=?1),''),coalesce((SELECT max(la.answered_at) FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE la.user_id=u.id AND lq.course_id=?1),'')) AS last_active,
    min(g.starts_at) AS since
   FROM enrollment_grants g JOIN users u ON u.id=g.user_id WHERE g.course_id=?1 AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) AND u.status='active'
   GROUP BY u.id ORDER BY u.display_name LIMIT 500`,cid).all()).results;
  const lessons=(await q(db,`SELECT l.id,l.title,
    (SELECT count(*) FROM lesson_watch w WHERE w.lesson_id=l.id) AS viewers,
    (SELECT round(avg((length(w.slices)-length(replace(w.slices,'1','')))*5.0)) FROM lesson_watch w WHERE w.lesson_id=l.id) AS completion,
    (SELECT count(*) FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE lq.lesson_id=l.id AND lq.removed_at IS NULL) AS answers,
    (SELECT count(*) FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE lq.lesson_id=l.id AND lq.removed_at IS NULL AND la.correct=1) AS correct
   FROM lessons l JOIN sections s ON s.id=l.section_id WHERE l.course_id=? ORDER BY s.position,l.position LIMIT 500`,cid).all()).results;
  const hardest=(await q(db,`SELECT lq.id,lq.prompt,lq.kind,l.title AS lesson,count(la.user_id) AS answers,sum(CASE WHEN la.correct=1 THEN 1 ELSE 0 END) AS correct
   FROM lesson_questions lq JOIN lessons l ON l.id=lq.lesson_id JOIN lesson_answers la ON la.question_id=lq.id
   WHERE lq.course_id=? AND lq.removed_at IS NULL AND la.correct IS NOT NULL GROUP BY lq.id HAVING count(la.user_id)>=1
   ORDER BY (sum(CASE WHEN la.correct=1 THEN 1 ELSE 0 END)*1.0/count(la.user_id)) ASC,count(la.user_id) DESC LIMIT 5`,cid).all()).results;
  return json({course_id:c.id,title:c.title,students,lessons,hardest});
 }

 /* ---------- subscription requests ---------- */
 if(get&&path==='/api/engage/requests'){
  const role=url.searchParams.get('as')==='instructor'?'instructor':'student';
  if(role==='student'){
   const r=await q(db,"SELECT r.id,r.course_id,c.title AS course,u.display_name AS instructor,r.message,r.status,r.note,r.created_at,r.decided_at,r.activated_at FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN users u ON u.id=r.instructor_id WHERE r.student_id=? ORDER BY r.created_at DESC LIMIT 100",uid).all();
   return json({items:r.results});
  }
  const r=await q(db,"SELECT r.id,r.course_id,c.title AS course,r.student_id,u.display_name AS student,pr.field,pr.university,pr.study_year,r.message,r.status,r.note,r.code_id,r.created_at,r.decided_at,r.activated_at FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=r.student_id LEFT JOIN user_profiles pr ON pr.user_id=r.student_id WHERE r.instructor_id=? AND a.owner_id=? ORDER BY CASE r.status WHEN 'sent' THEN 0 WHEN 'accepted' THEN 1 WHEN 'issued' THEN 2 ELSE 3 END,r.created_at DESC LIMIT 200",uid,uid).all();
  return json({items:r.results});
 }
 if(get&&path==='/api/engage/reports'){
  const r=await q(db,"SELECT cr.id,cr.course_id,c.title AS course,cr.reason,cr.note,cr.status,cr.reply,cr.created_at,cr.resolved_at FROM course_reports cr JOIN courses c ON c.id=cr.course_id WHERE cr.user_id=? ORDER BY cr.created_at DESC LIMIT 50",uid).all();
  return json({items:r.results});
 }
 if(get)return none();
 const b=await body(req);if(!b)return bad('invalid_body');

 if(path==='/api/engage/request'){
  if(!idOk(b.course_id)||(b.message!=null&&!txt(b.message,1,500)))return bad();
  const c=await q(db,"SELECT c.id,c.title,a.owner_id,"+grant+" AS enrolled "+joins+" WHERE c.id=? AND "+visible,uid,b.course_id).first();
  if(!c||c.owner_id===uid)return none();
  if(c.enrolled)return json({error:'already_enrolled'},409);
  const today=await q(db,"SELECT count(*) AS n FROM subscription_requests WHERE student_id=? AND created_at>unixepoch()-86400",uid).first();if(today.n>=10)return json({error:'daily_limit'},429);
  const id=crypto.randomUUID(),name=(await q(db,'SELECT display_name FROM users WHERE id=?',uid).first()).display_name;
  try{await db.batch([q(db,'INSERT INTO subscription_requests(id,course_id,student_id,instructor_id,message) VALUES (?,?,?,?,?)',id,c.id,uid,c.owner_id,b.message?clean(b.message):null),note(db,c.owner_id,uid,'request','طلب اشتراك جديد · New subscription request',name+' — '+c.title,'#subs')])}
  catch(e){if(/UNIQUE/.test(String(e)))return json({error:'request_open'},409);throw e}
  return json({id,status:'sent'},201);
 }
 if(path==='/api/engage/request/cancel'){
  if(!idOk(b.id))return bad();
  const r=await q(db,"UPDATE subscription_requests SET status='cancelled',decided_at=unixepoch() WHERE id=? AND student_id=? AND status IN ('sent','accepted')",b.id,uid).run();
  return r.meta?.changes?json({status:'cancelled'}):none();
 }
 if(path==='/api/engage/request/decide'){
  if(!idOk(b.id)||!['accept','decline'].includes(b.action)||(b.note!=null&&!txt(b.note,1,500)))return bad();
  if(b.action==='decline'&&!txt(b.note,3,500))return bad('reason_required');
  // accept: only a new request; decline: a new or an accepted (awaiting payment) request
  const r2=await q(db,"SELECT r.id,r.student_id,c.title FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE r.id=? AND r.instructor_id=? AND r.status IN ("+(b.action==='accept'?"'sent'":"'sent','accepted'")+") AND "+own,b.id,uid,uid).first();
  if(!r2)return none();
  const st=b.action==='accept'?'accepted':'declined',n=b.note?clean(b.note):null;
  await db.batch([q(db,"UPDATE subscription_requests SET status=?,note=?,decided_at=unixepoch() WHERE id=?",st,n,r2.id),
   note(db,r2.student_id,uid,'request',st==='accepted'?'قُبل طلب اشتراكك · Your request was accepted':'لم يُقبل طلب اشتراكك · Your request was declined',r2.title+(n?' — '+n:''),'#subs')]);
  return json({status:st});
 }
 if(path==='/api/engage/request/link'){
  // the instructor has issued a course code (POST /api/codes/issue) for this student; bind it to the request
  if(!idOk(b.id)||!idOk(b.code_id))return bad();
  const r=await q(db,"SELECT r.id,r.student_id,r.course_id,c.title FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE r.id=? AND r.instructor_id=? AND r.status IN ('sent','accepted') AND "+own,b.id,uid,uid).first();if(!r)return none();
  const code=await q(db,"SELECT id FROM access_codes WHERE id=? AND kind='course' AND issuer_id=? AND recipient_id=? AND course_id=? AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch()",b.code_id,uid,r.student_id,r.course_id).first();
  if(!code)return json({error:'code_mismatch'},409);
  try{await db.batch([q(db,"UPDATE subscription_requests SET status='issued',code_id=?,decided_at=coalesce(decided_at,unixepoch()) WHERE id=? AND status IN ('sent','accepted')",code.id,r.id),
   note(db,r.student_id,uid,'request','اشتراكك جاهز للتفعيل · Your subscription is ready',r.title,'#subs')])}
  catch(e){if(/UNIQUE/.test(String(e)))return json({error:'code_mismatch'},409);throw e}
  return json({status:'issued'});
 }
 if(path==='/api/engage/request/activate'){
  // one-tap activation: the code is bound to this student and this request; it is redeemed through the
  // same code_redemptions path (and triggers) as a typed code, under the caller's session.
  if(!idOk(b.id))return bad();
  if(!codeFeatures(env).redeem)return json({error:'codes_disabled'},503);
  const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
  const r=await q(db,"SELECT r.id,r.code_id FROM subscription_requests r JOIN access_codes ac ON ac.id=r.code_id WHERE r.id=? AND r.student_id=? AND r.status='issued' AND ac.recipient_id=? AND ac.consumed_at IS NULL",b.id,uid,uid).first();if(!r)return none();
  const rid=crypto.randomUUID();
  try{await db.batch([q(db,'INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES (?,?,?,?)',rid,r.code_id,uid,await hash(token)),q(db,"UPDATE subscription_requests SET status='activated',activated_at=unixepoch() WHERE id=? AND status='issued'",r.id)])}
  catch(e){if(/code_(redeem|policy)|UNIQUE/.test(String(e)))return json({error:'code_unavailable'},409);throw e}
  return json({status:'activated',reference:rid});
 }

 /* ---------- nudges: a short in-app reminder from the instructor to enrolled students ---------- */
 if(path==='/api/engage/nudge'){
  if(!idOk(b.course_id)||!Array.isArray(b.user_ids)||!b.user_ids.length||b.user_ids.length>50||!b.user_ids.every(idOk)||!txt(b.message,3,300))return bad();
  const c=await ownedCourse(b.course_id);if(!c)return none();
  const ids=[...new Set(b.user_ids)],ph=ids.map(()=>'?').join(',');
  const ok=(await q(db,"SELECT g.user_id FROM enrollment_grants g WHERE g.course_id=? AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) AND g.user_id IN ("+ph+") AND g.user_id NOT IN (SELECT n.user_id FROM user_notifications n WHERE n.actor_id=? AND n.kind='nudge' AND n.link=? AND n.created_at>unixepoch()-86400)",c.id,...ids,uid,'#course-'+c.id).all()).results.map(x=>x.user_id);
  if(ok.length)await db.batch(ok.map(u=>note(db,u,uid,'nudge','تذكير من أستاذك · A note from your instructor',clean(b.message),'#course-'+c.id)));
  return json({sent:ok.length,skipped:ids.length-ok.length});
 }

 /* ---------- course reports (student) ---------- */
 if(path==='/api/engage/report'){
  if(!idOk(b.course_id)||!Number.isInteger(b.reason)||b.reason<0||b.reason>5||(b.note!=null&&!txt(b.note,1,500)))return bad();
  const c=await q(db,"SELECT c.id "+joins+" WHERE c.id=? AND "+visible,b.course_id).first();if(!c)return none();
  const id=crypto.randomUUID();
  try{await q(db,'INSERT INTO course_reports(id,course_id,user_id,reason,note) VALUES (?,?,?,?,?)',id,c.id,uid,b.reason,b.note?clean(b.note):null).run()}
  catch(e){if(/UNIQUE/.test(String(e)))return json({error:'report_open'},409);throw e}
  return json({id,status:'open'},201);
 }
 return none();
}
