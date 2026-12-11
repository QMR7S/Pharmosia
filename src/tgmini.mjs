// Phase 4, batch 5 (stage A) — data for the Telegram Mini App (/app/tg.html), signed-in session only.
// GET /api/tg/home          everything the dashboard shows, shaped by the person's roles (student · instructor · owner)
// GET /api/tg/course?id=    one course the person may open: lectures with video/progress flags, channel, instructor contact
// Actions reuse the platform's own endpoints (codes, engage, watch, social), so every rule stays in one place.
import {visible,joins} from './learn.mjs';
import {sameOrigin} from './security.mjs';
import {setBotLang} from './botlang.mjs';
import {qbSummary,qbGate} from './qbank.mjs';
import {shareCard} from './inline.mjs';
import {botCall} from './telegram.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const G="g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch())";
export async function tgMini(req,env,p,json,{fetcher=fetch}={}){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),db=env.DB,uid=p.id,roles=p.roles||[];
 // The language chosen in the Mini App becomes the account's language, so the bot (and the app) follow it.
 if(url.pathname==='/api/tg/lang'&&req.method==='POST'){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  let b=null;try{const t=await req.text();if(t.length<200)b=JSON.parse(t)}catch{}
  const lang=b&&(b.lang==='ar'||b.lang==='en')?b.lang:null;if(!lang)return json({error:'invalid_input'},400);
  const l=await q(db,'SELECT telegram_user_id FROM telegram_links WHERE user_id=?',uid).first();
  if(l)await setBotLang(db,l.telegram_user_id,lang,uid);
  else await q(db,"UPDATE users SET locale=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",lang,uid).run();
  return json({lang});
 }
 // Share sheet: the Mini App asks for a prepared card (the bank, a set or a free question) and Telegram lets the student send it to any chat.
 if(url.pathname==='/api/tg/share'&&req.method==='POST'){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  let b=null;try{const t=await req.text();if(t.length<400)b=JSON.parse(t)}catch{}
  const kind=b&&['bank','set','question'].includes(b.kind)?b.kind:null;if(!kind)return json({error:'invalid_input'},400);
  const l=await q(db,'SELECT telegram_user_id FROM telegram_links WHERE user_id=?',uid).first();if(!l)return json({error:'not_linked'},409);
  const me=await q(db,'SELECT locale FROM users WHERE id=?',uid).first();
  const result=await shareCard(env,kind,b.id,me&&me.locale==='en',fetcher).catch(()=>null);if(!result)return json({error:'not_found'},404);
  const r=await botCall(env,'savePreparedInlineMessage',{user_id:Number(l.telegram_user_id),result,allow_user_chats:true,allow_bot_chats:false,allow_group_chats:true,allow_channel_chats:true},fetcher);
  if(!r.ok||!r.result||!r.result.id)return json({error:'share_unavailable'},502);
  return json({id:String(r.result.id)});
 }
 if(req.method!=='GET')return json({error:'method'},405);
 const teacher=roles.includes('instructor')&&!!(await q(db,"SELECT 1 AS x FROM instructor_profiles WHERE user_id=? AND verification_status='approved'",uid).first());
 const owner=roles.includes('owner')||roles.includes('admin');
 if(url.pathname==='/api/tg/home'){
  const me=await q(db,"SELECT u.id,u.display_name AS name,u.locale AS lang,u.created_at,pr.photo,pr.college,pr.study_year,l.username AS tg_username,l.linked_at FROM users u LEFT JOIN user_profiles pr ON pr.user_id=u.id LEFT JOIN telegram_links l ON l.user_id=u.id WHERE u.id=?",uid).first();
  const courses=(await q(db,`SELECT c.id,c.title,teacher.display_name AS instructor,cs.cover_id,cs.telegram_channel AS channel,ish.telegram AS teacher_tg,ish.whatsapp AS teacher_wa,
    max(coalesce(g.ends_at,0)) AS ends,sum(g.ends_at IS NULL) AS forever,
    (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons,
    (SELECT count(*) FROM progress pr WHERE pr.user_id=?1 AND pr.course_id=c.id AND pr.completed=1) AS done,
    (SELECT max(w.updated_at) FROM lesson_watch w WHERE w.user_id=?1 AND w.course_id=c.id) AS last_seen
   FROM enrollment_grants g JOIN courses c ON c.id=g.course_id ${joins.replace('FROM courses c','')} LEFT JOIN course_showcase cs ON cs.course_id=c.id LEFT JOIN instructor_showcase ish ON ish.user_id=teacher.id
   WHERE g.user_id=?1 AND ${G} AND ${visible} GROUP BY c.id ORDER BY last_seen DESC NULLS LAST,c.title LIMIT 30`,uid).all()).results;
  const notes=(await q(db,'SELECT id,kind,title,body,link,created_at FROM user_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20',uid).all()).results;
  const requests=(await q(db,"SELECT r.id,r.course_id,c.title AS course,r.status,r.note,r.created_at FROM subscription_requests r JOIN courses c ON c.id=r.course_id WHERE r.student_id=? AND r.status IN ('sent','accepted','issued') ORDER BY r.created_at DESC LIMIT 10",uid).all()).results;
  const saved=(await q(db,"SELECT c.id,c.title,teacher.display_name AS instructor,cs.cover_id "+joins+" LEFT JOIN course_showcase cs ON cs.course_id=c.id JOIN favorites f ON f.course_id=c.id AND f.user_id=? WHERE "+visible+" ORDER BY f.created_at DESC LIMIT 20",uid).all()).results;
  const out={me:{...me,roles,teacher,owner},courses,notifications:notes,requests,saved};
  // The question bank, from the same rows the app and the bot use (read-only here; answers go through /api/qbank/*).
  try{const sm=await qbSummary(db,uid),g=await qbGate(db,uid);out.qb={...sm,unlocked:g.paid}}catch{out.qb=null}
  if(teacher){
   out.teacher={
    stats:await q(db,`SELECT (SELECT count(*) FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND c.status='published') AS published,
     (SELECT count(DISTINCT g.user_id) FROM enrollment_grants g JOIN courses c ON c.id=g.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND ${G}) AS students,
     (SELECT round(avg(r.stars),1) FROM course_reviews r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND r.hidden_at IS NULL) AS rating,
     (SELECT count(*) FROM course_reviews r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND r.hidden_at IS NULL) AS reviews,
     (SELECT max(coalesce(ends_at,4102444800)) FROM instructor_licenses WHERE user_id=?1 AND revoked_at IS NULL) AS licence`,uid).first(),
    requests:(await q(db,"SELECT r.id,r.course_id,c.title AS course,r.student_id,u.display_name AS student,r.message,r.status,r.created_at FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN users u ON u.id=r.student_id WHERE r.instructor_id=? AND r.status IN ('sent','accepted') ORDER BY CASE r.status WHEN 'sent' THEN 0 ELSE 1 END,r.created_at LIMIT 30",uid).all()).results,
    questions:(await q(db,"SELECT k.id,k.course_id,c.title AS course,u.display_name AS student,k.body,k.created_at FROM course_comments k JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=k.user_id WHERE a.owner_id=?1 AND k.kind='question' AND k.parent_id IS NULL AND k.deleted_at IS NULL AND k.hidden_at IS NULL AND NOT EXISTS(SELECT 1 FROM course_comments x WHERE x.parent_id=k.id AND x.user_id=?1) ORDER BY k.created_at LIMIT 20",uid).all()).results,
    courses:(await q(db,"SELECT c.id,c.title,c.status,(SELECT count(DISTINCT g.user_id) FROM enrollment_grants g WHERE g.course_id=c.id AND "+G+") AS students,(SELECT round(avg(stars),1) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.status!='archived' ORDER BY c.created_at DESC LIMIT 30",uid).all()).results
   };
  }
  if(owner){
   out.owner={stats:await q(db,`SELECT (SELECT count(*) FROM users WHERE status='active') AS users,(SELECT count(*) FROM users WHERE status='active' AND created_at>datetime('now','-7 day')) AS new7,
     (SELECT count(*) FROM instructor_profiles WHERE verification_status='approved') AS teachers,(SELECT count(*) FROM instructor_applications WHERE status='pending') AS applications,
     (SELECT count(*) FROM courses WHERE status='published') AS published,(SELECT count(*) FROM courses WHERE status='review') AS review,
     (SELECT count(DISTINCT g.user_id||':'||g.course_id) FROM enrollment_grants g WHERE ${G}) AS subscriptions,(SELECT count(*) FROM subscription_requests WHERE status IN ('sent','accepted')) AS open_requests,
     (SELECT count(*) FROM course_reports WHERE status='open') AS reports,(SELECT count(*) FROM telegram_links) AS telegram,
     (SELECT count(*) FROM watch_tickets WHERE created_at>unixepoch()-86400) AS plays_today,(SELECT count(*) FROM client_errors WHERE at>unixepoch()-86400) AS errors_today`).first(),
    applications:(await q(db,"SELECT u.display_name AS name,a.specialization,a.institution,a.submitted_at FROM instructor_applications a JOIN users u ON u.id=a.user_id WHERE a.status='pending' ORDER BY a.submitted_at DESC LIMIT 10").all()).results,
    review:(await q(db,"SELECT c.id,c.title,u.display_name AS teacher FROM courses c JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id WHERE c.status='review' ORDER BY c.created_at LIMIT 10").all()).results,
    signups:(await q(db,"SELECT display_name AS name,created_at FROM users WHERE status='active' ORDER BY created_at DESC LIMIT 8").all()).results};
  }
  return json(out);
 }
 if(url.pathname==='/api/tg/course'){
  const cid=url.searchParams.get('id');if(!idOk(cid))return json({error:'invalid_input'},400);
  const c=await q(db,"SELECT c.id,c.title,c.description,c.price_iqd,teacher.display_name AS instructor,teacher.id AS instructor_id,cs.cover_id,cs.telegram_channel AS channel,ish.telegram AS teacher_tg,ish.whatsapp AS teacher_wa,ish.photo_id AS teacher_photo,EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND "+G+") AS enrolled "+joins+" LEFT JOIN course_showcase cs ON cs.course_id=c.id LEFT JOIN instructor_showcase ish ON ish.user_id=teacher.id WHERE c.id=? AND "+visible,uid,cid).first();
  if(!c)return json({error:'not_found'},404);
  const lessons=(await q(db,"SELECT l.id,l.title,l.kind,l.preview,s.title AS section,m.youtube_id IS NOT NULL AS video,(SELECT count(*) FROM lesson_files f WHERE f.lesson_id=l.id) AS files,EXISTS(SELECT 1 FROM progress pr WHERE pr.user_id=? AND pr.lesson_id=l.id AND pr.completed=1) AS done FROM lessons l JOIN sections s ON s.id=l.section_id LEFT JOIN lesson_media m ON m.lesson_id=l.id WHERE l.course_id=? AND (l.preview=1 OR ?=1) ORDER BY s.position,l.position LIMIT 300",uid,cid,c.enrolled?1:0).all()).results;
  if(!c.enrolled)c.channel=null;
  return json({course:c,lessons});
 }
 return json({error:'not_found'},404);
}
