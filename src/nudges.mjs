// Phase 4, batch 4 — gentle reminders through the official bot (once a day, early evening in Iraq: NUDGE_CRON).
// • Students with an active subscription who haven't studied for 2 days get one short reminder with a one-tap button
//   to the next lecture. One reminder per quiet spell: nothing more until they come back and go quiet again.
// • Thursdays: every approved instructor linked to Telegram gets the week's report (new subscribers, active students,
//   completed lectures, reviews, questions waiting, open requests).
// Only accounts linked to the bot and not blocking it; each message in the reader's language (botlang.mjs).
import {tgReady,botCall} from './telegram.mjs';
import {langFetch} from './botlang.mjs';
import {visible,joins} from './learn.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const cut=(s,m)=>{s=String(s??'');return s.length>m?s.slice(0,m-1)+'…':s};
const n=x=>Number(x||0).toLocaleString('ar-IQ');
const G="g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch())";
export const NUDGE_CRON='41 14 * * *';   // 17:41 Baghdad
const DAY=86400,MAX_SENDS=150;

async function send(env,db,row,body,fetcher){
 const r=await botCall(env,'sendMessage',{chat_id:row.chat_id,parse_mode:'HTML',disable_web_page_preview:true,...body},langFetch(fetcher,row.locale));
 if(!r.ok&&r.code===403)await q(db,'UPDATE telegram_links SET blocked_at=unixepoch() WHERE chat_id=?',row.chat_id).run();
 return r.ok;
}

export async function nudgeInactive(env,fetcher=fetch,now=Math.floor(Date.now()/1000)){
 if(!tgReady(env))return 0;
 const db=env.DB;
 // last activity = the latest of: app/site use, watching, a completed lecture, the subscription's start
 const list=(await q(db,`SELECT * FROM (SELECT u.id,u.display_name,u.locale,l.chat_id,
   max(coalesce((SELECT max(s.last_seen) FROM sessions s WHERE s.user_id=u.id),0),
       coalesce((SELECT unixepoch(max(w.updated_at)) FROM lesson_watch w WHERE w.user_id=u.id),0),
       coalesce((SELECT unixepoch(max(p.updated_at)) FROM progress p WHERE p.user_id=u.id),0),
       (SELECT max(g.starts_at) FROM enrollment_grants g WHERE g.user_id=u.id AND ${G})) AS last,
   (SELECT sent_at FROM nudges x WHERE x.user_id=u.id AND x.kind='inactive') AS nudged
  FROM users u JOIN telegram_links l ON l.user_id=u.id AND l.blocked_at IS NULL
  WHERE u.status='active' AND EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.user_id=u.id AND ${G}))
  WHERE last<?1-2*${DAY} AND last>?1-45*${DAY} AND (nudged IS NULL OR nudged<last) LIMIT ${MAX_SENDS}`,now).all()).results;
 let sent=0;
 for(const s of list){
  // the course to pick up: the one watched last (else the newest subscription), and its next unfinished lecture
  const c=await q(db,`SELECT c.id,c.title,
    (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons,
    (SELECT count(*) FROM progress p WHERE p.user_id=?1 AND p.course_id=c.id AND p.completed=1) AS done
   FROM enrollment_grants g JOIN courses c ON c.id=g.course_id ${joins.replace('FROM courses c','')}
   WHERE g.user_id=?1 AND ${G} AND ${visible}
   GROUP BY c.id ORDER BY (SELECT max(w.updated_at) FROM lesson_watch w WHERE w.user_id=?1 AND w.course_id=c.id) DESC NULLS LAST,max(g.starts_at) DESC LIMIT 1`,s.id).first();
  if(!c||(c.lessons&&c.done>=c.lessons)){await mark(db,s.id,'inactive',now);continue}
  const next=await q(db,`SELECT l.id,l.title,m.youtube_id IS NOT NULL AS video FROM lessons l JOIN sections sec ON sec.id=l.section_id LEFT JOIN lesson_media m ON m.lesson_id=l.id
   WHERE l.course_id=? AND NOT EXISTS(SELECT 1 FROM progress p WHERE p.user_id=? AND p.lesson_id=l.id AND p.completed=1)
   ORDER BY EXISTS(SELECT 1 FROM lesson_watch w WHERE w.user_id=?2 AND w.lesson_id=l.id) DESC,sec.position,l.position LIMIT 1`,c.id,s.id).first();
  const pct=c.lessons?Math.round(c.done/c.lessons*100):0,away=Math.floor((now-s.last)/DAY);
  const text='👋 <b>اشتقنا لك في فارموسيا</b>\nمرّت '+n(away)+' أيام منذ آخر دراسة لك في «'+esc(cut(c.title,60))+'».\n📈 تقدّمك: '+n(pct)+'٪'+(next?'\n▶️ التالي: «'+esc(cut(next.title,60))+'»':'')+'\n\nعشر دقائق اليوم تكفي لتبقى على المسار 💪';
  const kb=[next?(next.video?[{text:'▶️ تابع المحاضرة',callback_data:'w:'+next.id}]:[{text:'▶️ تابع المحاضرة',web_app:{url:env.PUBLIC_ORIGIN+'/app/index.html#course-'+c.id}}]):null,[{text:'📚 كورساتي',callback_data:'m:my'}]].filter(Boolean);
  if(await send(env,db,s,{text,reply_markup:{inline_keyboard:kb}},fetcher))sent++;
  await mark(db,s.id,'inactive',now);
 }
 return sent;
}
const mark=(db,uid,kind,now)=>q(db,'INSERT INTO nudges(user_id,kind,sent_at) VALUES (?,?,?) ON CONFLICT(user_id,kind) DO UPDATE SET sent_at=excluded.sent_at',uid,kind,now).run();

export async function weeklyReports(env,fetcher=fetch,now=Math.floor(Date.now()/1000)){
 if(!tgReady(env))return 0;
 const db=env.DB,since=now-7*DAY;
 const list=(await q(db,`SELECT u.id,u.display_name,u.locale,l.chat_id FROM users u JOIN telegram_links l ON l.user_id=u.id AND l.blocked_at IS NULL
  JOIN instructor_profiles ip ON ip.user_id=u.id AND ip.verification_status='approved'
  WHERE u.status='active' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='instructor')
   AND EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=u.id AND c.status='published')
   AND NOT EXISTS(SELECT 1 FROM nudges x WHERE x.user_id=u.id AND x.kind='weekly' AND x.sent_at>?-6*${DAY}) LIMIT ${MAX_SENDS}`,now).all()).results;
 let sent=0;
 for(const t of list){
  const own="c.academy_id IN (SELECT id FROM academies WHERE owner_id=?1)";
  const s=await q(db,`SELECT
   (SELECT count(DISTINCT g.user_id||g.course_id) FROM enrollment_grants g JOIN courses c ON c.id=g.course_id WHERE ${own} AND g.revoked_at IS NULL AND g.starts_at>?2) AS subs,
   (SELECT count(DISTINCT g.user_id) FROM enrollment_grants g JOIN courses c ON c.id=g.course_id WHERE ${own} AND ${G}) AS total,
   (SELECT count(DISTINCT w.user_id) FROM lesson_watch w JOIN courses c ON c.id=w.course_id WHERE ${own} AND unixepoch(w.updated_at)>?2) AS active,
   (SELECT count(*) FROM progress p JOIN courses c ON c.id=p.course_id WHERE ${own} AND p.completed=1 AND unixepoch(p.updated_at)>?2) AS completed,
   (SELECT count(*) FROM course_reviews r JOIN courses c ON c.id=r.course_id WHERE ${own} AND r.hidden_at IS NULL AND r.created_at>?2) AS reviews,
   (SELECT round(avg(r.stars),1) FROM course_reviews r JOIN courses c ON c.id=r.course_id WHERE ${own} AND r.hidden_at IS NULL) AS rating,
   (SELECT count(*) FROM course_comments k JOIN courses c ON c.id=k.course_id WHERE ${own} AND k.kind='question' AND k.parent_id IS NULL AND k.created_at>?2) AS asked,
   (SELECT count(*) FROM course_comments k JOIN courses c ON c.id=k.course_id WHERE ${own} AND k.kind='question' AND k.parent_id IS NULL AND k.deleted_at IS NULL AND k.hidden_at IS NULL AND NOT EXISTS(SELECT 1 FROM course_comments x WHERE x.parent_id=k.id AND x.user_id=?1)) AS waiting,
   (SELECT count(*) FROM subscription_requests r WHERE r.instructor_id=?1 AND r.status='sent') AS reqs,
   (SELECT c.title FROM lesson_watch w JOIN courses c ON c.id=w.course_id WHERE ${own} AND unixepoch(w.updated_at)>?2 GROUP BY c.id ORDER BY count(DISTINCT w.user_id) DESC LIMIT 1) AS top`,t.id,since).first();
  const text='📊 <b>تقريرك الأسبوعي في فارموسيا</b>\n\n'+
   '🆕 مشتركون جدد: <b>'+n(s.subs)+'</b> · المجموع الفعّال: '+n(s.total)+'\n'+
   '👥 طلاب درسوا هذا الأسبوع: <b>'+n(s.active)+'</b>\n'+
   '✅ محاضرات أُكملت: <b>'+n(s.completed)+'</b>\n'+
   '⭐ تقييمات جديدة: '+n(s.reviews)+' · متوسط تقييمك: '+(s.rating||'—')+'\n'+
   '❓ أسئلة جديدة: '+n(s.asked)+' · بانتظار ردّك: <b>'+n(s.waiting)+'</b>\n'+
   '📥 طلبات اشتراك مفتوحة: <b>'+n(s.reqs)+'</b>'+
   (s.top?'\n🔥 الأكثر مشاهدة: «'+esc(cut(s.top,60))+'»':'');
  const kb=[[{text:'🧑‍🏫 لوحة الأستاذ',callback_data:'t:home'}],(s.waiting||s.reqs)?[s.waiting?{text:'❓ الأسئلة',callback_data:'t:qs'}:null,s.reqs?{text:'📥 الطلبات',callback_data:'t:reqs'}:null].filter(Boolean):null].filter(Boolean);
  if(await send(env,db,t,{text,reply_markup:{inline_keyboard:kb}},fetcher))sent++;
  await mark(db,t.id,'weekly',now);
 }
 return sent;
}
// The daily evening run: reminders every day; the instructors' report on Thursdays (Baghdad time).
export async function eveningRun(env,fetcher=fetch,now=Math.floor(Date.now()/1000)){
 let a=0,b=0;
 try{a=await nudgeInactive(env,fetcher,now)}catch{/* next evening */}
 if(new Date((now+3*3600)*1000).getUTCDay()===4){try{b=await weeklyReports(env,fetcher,now)}catch{/* next week */}}
 return {reminders:a,reports:b};
}
