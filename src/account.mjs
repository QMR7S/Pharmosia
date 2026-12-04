// I1 — the signed-in user's own account: profile, synced interface preferences, notification read state.
// Every route acts only on the session's user id; nothing here reads or writes another account.
import {sameOrigin,cookie,hash,tokenFormat} from './security.mjs';
import {sessionId,MAX_DEVICES} from './sessions.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=(x,max)=>typeof x==='string'&&x.length>=1&&x.length<=max&&/^[A-Za-z0-9_-]+$/.test(x);
const clean=s=>String(s).replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim();
async function body(req,limit=4096){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const one=list=>v=>list.includes(v);
const bool=v=>typeof v==='boolean';
const hour=v=>Number.isInteger(v)&&v>=0&&v<=23;
// Whitelist: anything not listed is rejected, so the stored object never grows beyond this shape.
export const PREFS=Object.freeze({
 lang:one(['ar','en',null]),theme:one(['light','dark',null]),fs:one(['s','m','l','xl','xxl']),palette:one(['indigo','sand','black',null]),fa:one(['cairo','plex','almarai','kufi',null]),fe:one(['manrope','plexen',null]),nums:one(['ar','en']),
 goal:v=>Number.isInteger(v)&&v>=60&&v<=900,autoNext:bool,
 intent:one(['student','instructor']),
 exams:v=>Array.isArray(v)&&v.length<=8&&v.every(e=>e&&typeof e==='object'&&!Array.isArray(e)&&Object.keys(e).every(k=>k==='s'||k==='d')&&typeof e.s==='string'&&e.s.length>=1&&e.s.length<=40&&!/[\u0000-\u001f]/.test(e.s)&&typeof e.d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.d)),
 playSpeed:one([1,1.25,1.5,2]),playQual:one(['auto','480','720','1080']),resume:bool,saver:bool,
 aiVoice:bool,aiRate:one([0.85,1,1.2]),motion:one(['auto','reduce']),contrast:bool,haptics:bool,
 newCourses:bool,live:bool,expiry:bool,offers:bool,showName:bool,visible:bool,
 quiet:v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>['on','from','to'].includes(k))&&bool(v.on)&&hour(v.from)&&hour(v.to)
});
export function validProfile(b){
 const out={},err=[];
 if('name' in b){const n=typeof b.name==='string'?clean(b.name):'';if(n.length<2||n.length>60)err.push('name');else out.name=n}
 if('field' in b){if(b.field===null)out.field=null;else if(idOk(b.field,32))out.field=b.field;else err.push('field')}
 if('university' in b){if(b.university===null)out.university=null;else if(idOk(b.university,64))out.university=b.university;else err.push('university')}
 if('study_year' in b){if(b.study_year===null)out.study_year=null;else if(Number.isInteger(b.study_year)&&b.study_year>=0&&b.study_year<=7)out.study_year=b.study_year;else err.push('study_year')}
 if('college' in b){const c=b.college===null?'':typeof b.college==='string'?clean(b.college):null;if(c===null||c.length>80)err.push('college');else out.college=c||null}
 if('phone' in b){const d=b.phone===null?'':typeof b.phone==='string'?b.phone.replace(/[\s-]/g,'').replace(/^(\+?964|0)/,''):null;if(d===null||(d&&!/^7\d{8,9}$/.test(d)))err.push('phone');else out.phone=d||null}
 if('photo' in b){if(b.photo===null)out.photo=null;else if(typeof b.photo==='string'&&b.photo.length>=100&&b.photo.length<=60000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(b.photo))out.photo=b.photo;else err.push('photo')}
 const extra=Object.keys(b).filter(k=>!['name','field','university','study_year','college','phone','photo'].includes(k));
 if(extra.length)err.push('unknown:'+extra[0].slice(0,32));
 return {out,err};
}
export function validPrefs(b){
 const keys=Object.keys(b);
 if(!keys.length||keys.length>40)return null;
 for(const k of keys)if(!Object.hasOwn(PREFS,k)||!PREFS[k](b[k]))return null;
 return b;
}
/* ---------- I5: data export and account deletion ---------- */
const GRACE_DAYS=14;
// Every row the user owns or wrote, without secrets (no session/code hashes, no provider subject).
const EXPORT=[
 ['account',"SELECT u.id,u.display_name,u.locale,u.status,u.created_at,pr.field,pr.university,pr.study_year,pr.college,pr.phone,pr.photo FROM users u LEFT JOIN user_profiles pr ON pr.user_id=u.id WHERE u.id=?1"],
 ['roles',"SELECT role_code,created_at FROM user_roles WHERE user_id=?1"],
 ['sign_in',"SELECT provider,verified_at,created_at FROM identities WHERE user_id=?1"],
 ['preferences',"SELECT prefs,updated_at FROM user_preferences WHERE user_id=?1"],
 ['subscriptions',"SELECT g.course_id,c.title AS course,g.source,g.starts_at,g.ends_at,g.revoked_at FROM enrollment_grants g JOIN courses c ON c.id=g.course_id WHERE g.user_id=?1"],
 ['progress',"SELECT course_id,lesson_id,position_seconds,completed,updated_at FROM progress WHERE user_id=?1"],
 ['favorites',"SELECT course_id,created_at FROM favorites WHERE user_id=?1"],
 ['notes',"SELECT lesson_id,at_seconds,body,created_at FROM lesson_notes WHERE user_id=?1"],
 ['answers',"SELECT q.lesson_id,q.prompt,a.picks,a.text_answer,a.correct,a.answered_at FROM lesson_answers a JOIN lesson_questions q ON q.id=a.question_id WHERE a.user_id=?1"],
 ['watching',"SELECT lesson_id,position_seconds,max_seconds,duration_seconds,slices,updated_at FROM lesson_watch WHERE user_id=?1"],
 ['questions_and_comments',"SELECT lesson_id,kind,body,created_at,hidden_at FROM lesson_threads WHERE user_id=?1"],
 ['replies',"SELECT thread_id,body,created_at,hidden_at FROM lesson_replies WHERE user_id=?1"],
 ['subscription_requests',"SELECT r.course_id,c.title AS course,r.message,r.status,r.note,r.created_at FROM subscription_requests r JOIN courses c ON c.id=r.course_id WHERE r.student_id=?1"],
 ['course_reports',"SELECT course_id,reason,note,status,reply,created_at FROM course_reports WHERE user_id=?1"],
 ['notifications',"SELECT kind,title,body,link,created_at FROM user_notifications WHERE user_id=?1 ORDER BY created_at DESC LIMIT 500"],
 ['university_suggestions',"SELECT name,governorate,kind,site,status,note,created_at FROM university_requests WHERE user_id=?1"],
 ['instructor_application',"SELECT specialization,institution,bio,status,submitted_at,reviewed_at FROM instructor_applications WHERE user_id=?1"],
 ['academies',"SELECT id,name,slug,status FROM academies WHERE owner_id=?1"],
 ['courses',"SELECT c.id,c.title,c.status,c.price_iqd FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1"],
 ['assistant_usage',"SELECT day,count FROM ai_usage WHERE user_id=?1 ORDER BY day DESC LIMIT 400"],
 ['course_reviews',"SELECT course_id,stars,body,created_at,updated_at,hidden_at FROM course_reviews WHERE user_id=?1"],
 ['course_comments',"SELECT course_id,kind,body,parent_id,review_id,created_at,edited_at,deleted_at,hidden_at FROM course_comments WHERE user_id=?1"],
 ['instructor_page',"SELECT headline,bio,telegram,telegram_channel,whatsapp,instagram,youtube,reply_time,hours,terms,updated_at FROM instructor_showcase WHERE user_id=?1"],
 ['account_deletion',"SELECT requested_at,scheduled_for,cancelled_at,completed_at FROM account_deletions WHERE user_id=?1"]
];
export async function exportAccount(db,uid){
 const out={app:'Pharmosia',format:1,exported_at:new Date().toISOString(),note:'Your personal data held by Pharmosia. Anonymous learning statistics are not included because they are not linked to you after deletion.'};
 for(const [k,sql] of EXPORT){try{out[k]=(await q(db,sql,uid).all()).results}catch{out[k]=null}}   // a table missing in an older database is reported as null
 return out;
}
/* Close and anonymise accounts whose grace period has ended. Called by the scheduled job or by the owner. */
export async function finalizeDueDeletions(db,by='schedule',limit=20){
 const due=(await q(db,"SELECT d.id,d.user_id FROM account_deletions d WHERE d.cancelled_at IS NULL AND d.completed_at IS NULL AND d.scheduled_for<=unixepoch() AND NOT EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=d.user_id AND r.role_code IN ('owner','admin')) ORDER BY d.scheduled_for LIMIT ?",limit).all()).results;
 let done=0;
 for(const d of due){
  const u=d.user_id,st=[
   q(db,"UPDATE users SET display_name='حساب محذوف',status='closed',updated_at=CURRENT_TIMESTAMP WHERE id=?",u),
   q(db,'DELETE FROM identities WHERE user_id=?',u),
   q(db,'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL',u),
   q(db,'DELETE FROM user_roles WHERE user_id=?',u),
   q(db,'UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL',u),
   q(db,'DELETE FROM favorites WHERE user_id=?',u),
   q(db,'DELETE FROM progress WHERE user_id=?',u)];
  st.push(q(db,'DELETE FROM bot_prefs WHERE telegram_user_id IN (SELECT telegram_user_id FROM telegram_links WHERE user_id=?)',u),q(db,'DELETE FROM nudges WHERE user_id=?',u),q(db,'DELETE FROM lesson_likes WHERE user_id=?',u),q(db,'DELETE FROM qb_progress WHERE user_id=?',u),q(db,'DELETE FROM qb_attempts WHERE user_id=?',u),q(db,'DELETE FROM qb_reports WHERE user_id=?',u),q(db,'DELETE FROM qb_access WHERE user_id=?',u),q(db,'DELETE FROM qb_redeem_fails WHERE user_id=?',u),
   q(db,"UPDATE lesson_threads SET body='[حُذف]',hidden_at=coalesce(hidden_at,unixepoch()),hidden_by=coalesce(hidden_by,user_id) WHERE user_id=?",u),q(db,"UPDATE lesson_replies SET body='[حُذف]',hidden_at=coalesce(hidden_at,unixepoch()),hidden_by=coalesce(hidden_by,user_id) WHERE user_id=?",u));
  for(const t of ['user_profiles','user_preferences','notification_reads','lesson_notes','user_notifications','ai_usage','telegram_links','telegram_codes','telegram_link_tokens','telegram_logins'])st.push(q(db,'DELETE FROM '+t+' WHERE user_id=?',u));
  st.push(q(db,'DELETE FROM comment_likes WHERE user_id=?',u),q(db,'DELETE FROM review_likes WHERE user_id=?',u),
   q(db,"UPDATE course_comments SET body='-',deleted_at=unixepoch() WHERE user_id=? AND deleted_at IS NULL",u),
   q(db,"UPDATE course_reviews SET body=NULL,hidden_at=coalesce(hidden_at,unixepoch()),hidden_by=coalesce(hidden_by,user_id),hidden_reason=coalesce(hidden_reason,'account deleted') WHERE user_id=?",u));
  st.push(q(db,"UPDATE subscription_requests SET status='cancelled',decided_at=unixepoch() WHERE student_id=? AND status IN ('sent','accepted')",u),
   q(db,'UPDATE ai_events SET user_id=NULL WHERE user_id=?',u),
   q(db,"UPDATE account_deletions SET completed_at=unixepoch(),completed_by=? WHERE id=? AND completed_at IS NULL AND cancelled_at IS NULL",by,d.id),
   q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,NULL,?,?,?)',crypto.randomUUID(),'account_deleted','user',u));
  await db.batch(st);done++;
 }
 return {completed:done};
}

export async function account(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET';
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'account:'+ip})).success)return json({error:'rate_limited'},429);
 }
 if(get&&path==='/api/account/export'){
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'export:'+uid})).success)return json({error:'rate_limited'},429);
  const data=await exportAccount(db,uid);
  return new Response(JSON.stringify(data,null,2),{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':'attachment; filename="pharmosia-my-data.json"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 // Batch 1: the account's real signed-in devices (no sample data), and signing them out
 if(path==='/api/account/sessions'&&get){
  const t=cookie(req,'__Host-pharmosia_session'),cur=tokenFormat(t)?await hash(t):'';
  const r=await q(db,'SELECT token_hash,device,created_at,last_seen FROM sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>unixepoch() ORDER BY created_at DESC LIMIT 20',uid).all();
  return json({max:MAX_DEVICES,sessions:r.results.map(x=>({id:sessionId(x.token_hash),device:x.device||null,created_at:x.created_at,last_seen:x.last_seen||x.created_at,current:x.token_hash===cur}))});
 }
 if(path==='/api/account/sessions/revoke'&&!get){
  const b=await body(req),t=cookie(req,'__Host-pharmosia_session'),cur=tokenFormat(t)?await hash(t):'';
  if(!b||!(b.id==='others'||(typeof b.id==='string'&&/^[A-Za-z0-9_-]{16}$/.test(b.id))))return json({error:'invalid_input'},400);
  const r=b.id==='others'
   ?await q(db,'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL AND token_hash<>?',uid,cur).run()
   :await q(db,'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL AND substr(token_hash,1,16)=? AND token_hash<>?',uid,b.id,cur).run();
  await q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,b.id==='others'?'sessions_revoked_others':'session_revoked','user',uid).run();
  return json({revoked:r.meta?.changes||0});
 }
 if(path==='/api/account/delete'&&!get){
  const b=await body(req);if(!b||!['DELETE','حذف'].includes(b.confirm))return json({error:'confirmation_required'},400);
  const roles=(await q(db,'SELECT role_code FROM user_roles WHERE user_id=?',uid).all()).results.map(r=>r.role_code);
  if(roles.includes('owner')||roles.includes('admin'))return json({error:'owner_account'},409);
  const live=await q(db,"SELECT count(*) AS n FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.status IN ('draft','review','published')",uid).first();
  if(live.n)return json({error:'instructor_has_courses'},409);
  const id=crypto.randomUUID(),at=Math.floor(Date.now()/1000)+GRACE_DAYS*86400;
  try{await db.batch([q(db,'INSERT INTO account_deletions(id,user_id,scheduled_for) VALUES (?,?,?)',id,uid,at),q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,'account_deletion_requested','user',uid)])}
  catch(e){if(/UNIQUE/.test(String(e)))return json({error:'already_scheduled'},409);throw e}
  return json({scheduled_for:at,grace_days:GRACE_DAYS},201);
 }
 if(path==='/api/account/delete/cancel'&&!get){
  const r=await q(db,'UPDATE account_deletions SET cancelled_at=unixepoch() WHERE user_id=? AND cancelled_at IS NULL AND completed_at IS NULL',uid).run();
  if(!r.meta?.changes)return json({error:'not_found'},404);
  await q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,'account_deletion_cancelled','user',uid).run();
  return json({cancelled:true});
 }
 if(path==='/api/account/profile'&&get){
  const r=await q(db,"SELECT u.display_name AS name,u.locale,pr.field,pr.university,pr.study_year,pr.college,pr.phone,pr.photo,pf.prefs FROM users u LEFT JOIN user_profiles pr ON pr.user_id=u.id LEFT JOIN user_preferences pf ON pf.user_id=u.id WHERE u.id=? AND u.status='active'",uid).first();
  if(!r)return json({error:'unauthenticated'},401);
  let prefs={};try{prefs=r.prefs?JSON.parse(r.prefs):{}}catch{prefs={}}
  let deletion=null;try{deletion=await q(db,'SELECT scheduled_for FROM account_deletions WHERE user_id=? AND cancelled_at IS NULL AND completed_at IS NULL',uid).first()}catch{deletion=null}
  const ids=(await q(db,'SELECT provider FROM identities WHERE user_id=? AND verified_at IS NOT NULL',uid).all()).results.map(x=>x.provider);
  let tg=null;try{tg=await q(db,'SELECT username FROM telegram_links WHERE user_id=?',uid).first()}catch{tg=null}
  const sign_in={google:ids.includes('google'),telegram:ids.includes('telegram')||!!tg,telegram_username:tg?.username||null};
  return json({profile:{name:r.name,field:r.field,university:r.university,study_year:r.study_year,college:r.college,phone:r.phone,photo:r.photo||null},sign_in,prefs,locale:r.locale,deletion:deletion?{scheduled_for:deletion.scheduled_for}:null});
 }
 if(path==='/api/account/profile'){
  const b=await body(req,65536);if(!b)return json({error:'invalid_body'},400);
  const {out,err}=validProfile(b);if(err.length)return json({error:'invalid_profile',fields:err},400);
  const cols=['field','university','study_year','college','phone','photo'].filter(k=>k in out);
  const st=[];
  if('name' in out)st.push(q(db,"UPDATE users SET display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",out.name,uid));
  if(cols.length)st.push(q(db,"INSERT INTO user_profiles(user_id,"+cols.join(',')+") VALUES (?"+",?".repeat(cols.length)+") ON CONFLICT(user_id) DO UPDATE SET "+cols.map(c=>c+'=excluded.'+c).join(',')+",updated_at=CURRENT_TIMESTAMP",uid,...cols.map(c=>out[c])));
  if(!st.length)return json({error:'invalid_profile',fields:['empty']},400);
  await db.batch(st);return json({saved:true,profile:out});
 }
 if(path==='/api/account/prefs'&&!get){
  const b=await body(req);const v=b&&validPrefs(b);if(!v)return json({error:'invalid_prefs'},400);
  const cur=await q(db,'SELECT prefs FROM user_preferences WHERE user_id=?',uid).first();
  let merged={};try{merged=cur?JSON.parse(cur.prefs):{}}catch{merged={}}
  for(const k of Object.keys(merged))if(!Object.hasOwn(PREFS,k))delete merged[k];
  Object.assign(merged,v);const text=JSON.stringify(merged);if(text.length>2048)return json({error:'invalid_prefs'},400);
  const st=[q(db,"INSERT INTO user_preferences(user_id,prefs) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET prefs=excluded.prefs,updated_at=CURRENT_TIMESTAMP",uid,text)];
  if(typeof v.lang==='string')st.push(q(db,"UPDATE users SET locale=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",v.lang,uid));
  await db.batch(st);return json({prefs:merged});
 }
 if(path==='/api/account/notifications'&&get){
  const r=await q(db,'SELECT note_id FROM notification_reads WHERE user_id=? ORDER BY read_at DESC LIMIT 500',uid).all();
  return json({read:r.results.map(x=>x.note_id)});
 }
 if(path==='/api/account/notifications'){
  const b=await body(req);const ids=b?.read;
  if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(x=>typeof x==='string'&&/^[A-Za-z0-9:_.-]{1,96}$/.test(x)))return json({error:'invalid_ids'},400);
  await db.batch([...new Set(ids)].map(id=>q(db,'INSERT OR IGNORE INTO notification_reads(user_id,note_id) VALUES (?,?)',uid,id)));
  return json({marked:new Set(ids).size});
 }
 return json({error:'not_found'},404);
}
