// Phase 4, batch 4 — panels inside the official bot (@Pharmoapp), for accounts linked to Telegram.
// Student:    my courses (progress, days left, lectures → one-tap player link, course channel, contact the instructor),
//             notifications, profile, browse courses.
// Instructor: overview, courses (students, rating, open requests, unanswered questions), accept/decline requests,
//             answer questions by replying in the chat, add a PDF/picture to a lecture by sending it here.
// Owner:      platform overview, pending instructors, courses awaiting review, open reports, new accounts, recent
//             reviews/comments, system health. Read-only by design: approvals and settings stay behind admin MFA in the
//             app. Shown to Telegram ids in OWNER_TELEGRAM_IDS that are linked to an owner/admin account, and — as a
//             read-only view — to those ids even before linking.
// Every action re-checks the linked account and its rights in SQL; callback data carries ids only.
import {botCall} from './telegram.mjs';
import {langFetch,botLang,setBotLang,userLang} from './botlang.mjs';
import {hash,randomToken} from './security.mjs';
import {visible,joins} from './learn.mjs';
import {ownership} from './studio.mjs';
import {licensePredicate} from './codes.mjs';
import {sniff,MIMES,FILE_MAX,FILES_PER_LESSON} from './lecture.mjs';
import {qbPanel} from './qbbot.mjs';
import {askPrompt,askPrivate,ASK_PROMPT} from './inline.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ID=/^[A-Za-z0-9_-]{1,40}$/;
const grantSql="g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch())";
const n=x=>Number(x||0).toLocaleString('ar-IQ');
const cut=(s,m)=>{s=String(s??'');return s.length>m?s.slice(0,m-1)+'…':s};
const days=t=>t?Math.max(0,Math.ceil((t-Date.now()/1000)/86400)):null;
const app=(env,route)=>({web_app:{url:env.PUBLIC_ORIGIN+'/app/index.html'+(route?'#'+route:'')}});
const btn=(text,data)=>({text,callback_data:data});
const rows=(...r)=>({inline_keyboard:r.filter(x=>x&&x.length)});
const ownerIds=env=>String(env.OWNER_TELEGRAM_IDS||'').split(/[\s,]+/).filter(x=>/^\d{4,20}$/.test(x));

async function who(env,tgid){
 const u=await q(env.DB,"SELECT u.id,u.display_name,l.chat_id,(SELECT group_concat(r.role_code) FROM user_roles r WHERE r.user_id=u.id) AS roles,EXISTS(SELECT 1 FROM instructor_profiles ip WHERE ip.user_id=u.id AND ip.verification_status='approved') AS approved FROM telegram_links l JOIN users u ON u.id=l.user_id AND u.status='active' WHERE l.telegram_user_id=?",tgid).first();
 const roles=u?String(u.roles||'').split(','):[];
 return {u,roles,teacher:!!(u&&u.approved&&roles.includes('instructor')),owner:ownerIds(env).includes(tgid)&&(!u||roles.includes('owner')||roles.includes('admin'))};
}
async function show(env,ctx,text,kb){
 const body={text,parse_mode:'HTML',disable_web_page_preview:true,reply_markup:kb};
 if(ctx.msgId){const r=await botCall(env,'editMessageText',{chat_id:ctx.chat,message_id:ctx.msgId,...body},ctx.f);if(r.ok||/not modified/.test(r.description||''))return r}
 return botCall(env,'sendMessage',{chat_id:ctx.chat,...body},ctx.f);
}
const back=(to='m:home')=>[btn('↩️ رجوع',to)];
const QH={show,btn,rows,esc,n,cut,app,back};
// shows the other language in its own words, so it reads right whichever language the panel is in
const langBtn=ctx=>btn(ctx.f&&ctx.f.lang==='en'?'🌐 العربية':'🌐 English','m:lang');
async function switchLang(env,ctx,w,tgid,code){
 const now=await botLang(env.DB,tgid,code),next=now==='en'?'ar':'en';
 await setBotLang(env.DB,tgid,next,w.u?.id);
 ctx.f=langFetch(ctx.f,next);
 return next;
}

/* ---------- menus ---------- */
async function home(env,ctx,w){
 if(!w.u&&!w.owner)return show(env,ctx,'👋 <b>أهلاً بك في فارموسيا</b>\n\nلتظهر لك لوحتك هنا (كورساتك، إشعاراتك، ملفك) اربط حسابك:\n<b>حسابي ← الحسابات المرتبطة ← تيليجرام</b> داخل التطبيق.',rows([{text:'🚀 افتح فارموسيا',...app(env,'account')}],[langBtn(ctx)]));
 const db=env.DB,u=w.u;
 let head='🏠 <b>لوحتك في فارموسيا</b>';
 if(u){
  const s=await q(db,"SELECT (SELECT count(DISTINCT g.course_id) FROM enrollment_grants g WHERE g.user_id=?1 AND "+grantSql+") AS courses,(SELECT count(*) FROM user_notifications WHERE user_id=?1 AND created_at>unixepoch()-604800) AS notes",u.id).first();
  head+='\n\n👤 '+esc(u.display_name)+'\n📚 كورساتك الفعّالة: <b>'+n(s.courses)+'</b>\n🔔 إشعارات هذا الأسبوع: <b>'+n(s.notes)+'</b>';
 }else head+='\n\n👑 حساب تيليجرام هذا من حسابات المالك. اربطه بحساب المالك في التطبيق لتظهر لك بقية اللوحات.';
 return show(env,ctx,head,rows(
  u?[btn('📚 كورساتي','m:my'),btn('🔔 الإشعارات','m:notes')]:null,
  u?[btn('👤 ملفي','m:me'),btn('🔎 تصفّح الكورسات','m:browse')]:null,
  u?[btn('🧠 بنك الأسئلة','q:home'),btn('🤖 اسأل المساعد','m:ask')]:null,
  w.teacher?[btn('🧑‍🏫 لوحة الأستاذ','t:home')]:null,
  w.owner?[btn('👑 لوحة المالك','o:home')]:null,
  [{text:'🚀 افتح فارموسيا',web_app:{url:env.PUBLIC_ORIGIN+'/app/tg.html'}}],
  [langBtn(ctx)]));
}
async function myCourses(env,ctx,w){
 const list=(await q(env.DB,"SELECT c.id,c.title,max(coalesce(g.ends_at,0)) AS ends,min(g.ends_at IS NULL) AS forever FROM enrollment_grants g JOIN courses c ON c.id=g.course_id WHERE g.user_id=? AND "+grantSql+" GROUP BY c.id ORDER BY c.title LIMIT 20",w.u.id).all()).results;
 if(!list.length)return show(env,ctx,'📚 <b>كورساتي</b>\n\nلا توجد اشتراكات فعّالة بعد.\nتصفّح الكورسات، واشترك من صفحة الكورس في التطبيق.',rows([btn('🔎 تصفّح الكورسات','m:browse')],back()));
 return show(env,ctx,'📚 <b>كورساتي</b> ('+n(list.length)+')\nاختر كورساً:',rows(...list.map(c=>[btn('📘 '+cut(c.title,40)+(c.forever?' · ∞':' · '+n(days(c.ends))+' يوم'),'m:c:'+c.id)]),back()));
}
async function courseCard(env,ctx,w,cid){
 const db=env.DB;
 const c=await q(db,"SELECT c.id,c.title,teacher.display_name AS instructor,cs.telegram_channel,ish.telegram,ish.whatsapp,ish.telegram_channel AS tch,(SELECT max(coalesce(g.ends_at,0)) FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=?1 AND "+grantSql+") AS ends,(SELECT count(*) FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=?1 AND g.ends_at IS NULL AND "+grantSql+") AS forever,(SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons,(SELECT count(*) FROM progress pr WHERE pr.user_id=?1 AND pr.course_id=c.id AND pr.completed=1) AS done,(SELECT round(avg(stars),1) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating "+joins+" LEFT JOIN course_showcase cs ON cs.course_id=c.id LEFT JOIN instructor_showcase ish ON ish.user_id=teacher.id WHERE c.id=?2 AND "+visible,w.u.id,cid).first();
 if(!c)return show(env,ctx,'هذا الكورس غير متاح الآن.',rows(back('m:my')));
 const enrolled=c.ends!==null&&c.ends!==undefined||c.forever>0;
 const pct=c.lessons?Math.round(c.done/c.lessons*100):0,bar='▰'.repeat(Math.round(pct/10))+'▱'.repeat(10-Math.round(pct/10));
 const txt='📘 <b>'+esc(c.title)+'</b>\n🧑‍🏫 '+esc(c.instructor)+(c.rating?'  ·  ⭐ '+c.rating:'')+'\n\n'+(enrolled?'📈 تقدّمك: '+bar+' '+n(pct)+'٪ ('+n(c.done)+'/'+n(c.lessons)+')\n⏳ '+(c.forever?'اشتراك بلا حدود':'متبقٍ '+n(days(c.ends))+' يوماً'):'🔒 لست مشتركاً في هذا الكورس.');
 const tg=h=>'https://t.me/'+String(h).replace(/^\+/,'+');
 return show(env,ctx,txt,rows(
  [btn('🎬 المحاضرات','m:l:'+c.id),{text:'📖 صفحة الكورس',...app(env,'course-'+c.id)}],
  enrolled&&c.telegram_channel?[{text:'📢 قناة الكورس',url:tg(c.telegram_channel)}]:null,
  [c.telegram?{text:'💬 راسل الأستاذ',url:'https://t.me/'+c.telegram}:null,c.whatsapp?{text:'🟢 واتساب الأستاذ',url:'https://wa.me/'+c.whatsapp}:null,c.tch?{text:'📣 قناة الأستاذ',url:tg(c.tch)}:null].filter(Boolean),
  back(enrolled?'m:my':'m:browse')));
}
async function lessons(env,ctx,w,cid){
 const list=(await q(env.DB,"SELECT l.id,l.title,l.preview,m.youtube_id IS NOT NULL AS video,EXISTS(SELECT 1 FROM progress pr WHERE pr.user_id=?1 AND pr.lesson_id=l.id AND pr.completed=1) AS done FROM lessons l JOIN sections s ON s.id=l.section_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id LEFT JOIN lesson_media m ON m.lesson_id=l.id WHERE c.id=?2 AND "+visible+" AND (l.preview=1 OR EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=?1 AND "+grantSql+")) ORDER BY s.position,l.position LIMIT 40",w.u.id,cid).all()).results;
 if(!list.length)return show(env,ctx,'🎬 لا توجد محاضرات متاحة لك في هذا الكورس.',rows(back('m:c:'+cid)));
 return show(env,ctx,'🎬 <b>المحاضرات</b>\nاضغط محاضرة فيها فيديو لتصلك رابط تشغيل خاص بك (٤ ساعات).',rows(...list.map((l,i)=>[l.video?btn((l.done?'✅ ':'▶️ ')+n(i+1)+'. '+cut(l.title,38),'w:'+l.id):{text:(l.done?'✅ ':'📄 ')+n(i+1)+'. '+cut(l.title,38),...app(env,'course-'+cid)}]),back('m:c:'+cid)));
}
async function watchLink(env,ctx,w,lid){
 const db=env.DB;
 const row=await q(db,"SELECT l.id,l.title,l.course_id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN lesson_media m ON m.lesson_id=l.id WHERE l.id=? AND m.youtube_id IS NOT NULL AND ((("+visible+") AND (l.preview=1 OR EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND "+grantSql+"))) OR a.owner_id=?)",lid,w.u.id,w.u.id).first();
 if(!row)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'🔒 هذه المحاضرة غير متاحة لحسابك.'},ctx.f);
 const t=randomToken();
 await q(db,'INSERT INTO watch_tickets(token_hash,user_id,lesson_id,course_id,expires_at) VALUES (?,?,?,?,unixepoch()+14400)',await hash(t),w.u.id,row.id,row.course_id).run();
 return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'▶️ <b>'+esc(row.title)+'</b>\nرابط خاص بحسابك، صالح ٤ ساعات. لا تشاركه.',parse_mode:'HTML',protect_content:true,reply_markup:rows([{text:'▶️ تشغيل المحاضرة',url:env.PUBLIC_ORIGIN+'/learn/watch.html#t='+t}],[btn('🎬 بقية المحاضرات','m:l:'+row.course_id)])},ctx.f);
}
async function notes(env,ctx,w){
 const list=(await q(env.DB,'SELECT title,body,created_at FROM user_notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 8',w.u.id).all()).results;
 const ago=t=>{const m=Math.round((Date.now()/1000-t)/60);return m<60?'قبل '+n(Math.max(1,m))+' د':m<1440?'قبل '+n(Math.round(m/60))+' س':'قبل '+n(Math.round(m/1440))+' يوم'};
 return show(env,ctx,'🔔 <b>آخر الإشعارات</b>\n\n'+(list.length?list.map(x=>'• <b>'+esc(cut(x.title,90))+'</b>'+(x.body?'\n  '+esc(cut(x.body,120)):'')+'\n  <i>'+ago(x.created_at)+'</i>').join('\n\n'):'لا توجد إشعارات بعد.'),rows([{text:'🔔 كل الإشعارات',...app(env,'notifications')}],back()));
}
async function profile(env,ctx,w){
 const p=await q(env.DB,"SELECT u.display_name,u.created_at,pr.field,pr.college,pr.study_year,l.linked_at,(SELECT count(DISTINCT g.course_id) FROM enrollment_grants g WHERE g.user_id=u.id AND "+grantSql+") AS courses,(SELECT count(*) FROM course_reviews r WHERE r.user_id=u.id) AS reviews FROM users u LEFT JOIN user_profiles pr ON pr.user_id=u.id LEFT JOIN telegram_links l ON l.user_id=u.id WHERE u.id=?",w.u.id).first();
 const role=w.roles.includes('owner')?'المالك':w.teacher?'أستاذ معتمد':'طالب';
 return show(env,ctx,'👤 <b>'+esc(p.display_name)+'</b>\n🏷 '+role+(p.college?'\n🏛 '+esc(p.college):'')+(p.study_year?'\n🎓 المرحلة '+n(p.study_year):'')+'\n📚 كورسات فعّالة: '+n(p.courses)+'\n⭐ تقييماتك: '+n(p.reviews)+'\n📅 عضو منذ '+String(p.created_at||'').slice(0,10)+'\n🔗 تيليجرام مرتبط منذ '+new Date((p.linked_at||0)*1000).toISOString().slice(0,10),
  rows([{text:'✏️ تعديل ملفي',...app(env,'account')},{text:'⚙️ الإعدادات',...app(env,'settings')}],back()));
}
async function browse(env,ctx,w){
 const list=(await q(env.DB,"SELECT c.id,c.title,teacher.display_name AS instructor,(SELECT round(avg(stars),1) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating,(SELECT count(DISTINCT g.user_id) FROM enrollment_grants g WHERE g.course_id=c.id AND g.revoked_at IS NULL) AS students "+joins+" WHERE "+visible+" ORDER BY rating DESC NULLS LAST,students DESC,c.created_at DESC LIMIT 12").all()).results;
 return show(env,ctx,'🔎 <b>الكورسات المتاحة</b>'+(list.length?'':'\n\nلا توجد كورسات منشورة بعد.'),rows(...list.map(c=>[btn('📘 '+cut(c.title,30)+' — '+cut(c.instructor,16)+(c.rating?' ⭐'+c.rating:''),'m:c:'+c.id)]),[{text:'🔎 البحث في التطبيق',...app(env,'explore')}],back()));
}

/* ---------- instructor ---------- */
async function tHome(env,ctx,w){
 const db=env.DB,id=w.u.id;
 const s=await q(db,`SELECT
  (SELECT count(*) FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND c.status='published') AS pub,
  (SELECT count(*) FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND c.status IN ('draft','review')) AS draft,
  (SELECT count(DISTINCT g.user_id) FROM enrollment_grants g JOIN courses c ON c.id=g.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND ${grantSql}) AS students,
  (SELECT count(*) FROM subscription_requests r WHERE r.instructor_id=?1 AND r.status='sent') AS reqs,
  (SELECT count(*) FROM course_comments k JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND k.kind='question' AND k.parent_id IS NULL AND k.deleted_at IS NULL AND k.hidden_at IS NULL AND NOT EXISTS(SELECT 1 FROM course_comments x WHERE x.parent_id=k.id AND x.user_id=?1)) AS questions,
  (SELECT round(avg(r.stars),1) FROM course_reviews r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND r.hidden_at IS NULL) AS rating,
  (SELECT max(coalesce(ends_at,4102444800)) FROM instructor_licenses WHERE user_id=?1 AND revoked_at IS NULL) AS lic`,id).first();
 return show(env,ctx,'🧑‍🏫 <b>لوحة الأستاذ</b>\n\n📚 كورسات منشورة: <b>'+n(s.pub)+'</b>'+(s.draft?' · مسودات/مراجعة: '+n(s.draft):'')+'\n👥 مشتركون فعّالون: <b>'+n(s.students)+'</b>\n📥 طلبات اشتراك جديدة: <b>'+n(s.reqs)+'</b>\n❓ أسئلة بانتظار ردّك: <b>'+n(s.questions)+'</b>\n⭐ متوسط تقييمك: <b>'+(s.rating||'—')+'</b>\n🪪 الترخيص: '+(s.lic?(s.lic>=4102444800?'بلا حدود':'حتى '+new Date(s.lic*1000).toISOString().slice(0,10)):'غير مفعّل'),
  rows([btn('📚 كورساتي','t:courses'),btn('📥 الطلبات'+(s.reqs?' ('+n(s.reqs)+')':''),'t:reqs')],[btn('❓ الأسئلة'+(s.questions?' ('+n(s.questions)+')':''),'t:qs'),btn('📎 إضافة ملف لمحاضرة','t:files')],[{text:'🔑 إصدار كود',...app(env,'codes')},{text:'🎬 الاستوديو',...app(env,'studio')}],back()));
}
async function tCourses(env,ctx,w){
 const list=(await q(env.DB,"SELECT c.id,c.title,c.status,(SELECT count(DISTINCT g.user_id) FROM enrollment_grants g WHERE g.course_id=c.id AND "+grantSql+") AS students FROM courses c JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.status!='archived' ORDER BY c.created_at DESC LIMIT 20",w.u.id).all()).results;
 const st={published:'🟢',review:'🟡',draft:'⚪',rejected:'🔴'};
 return show(env,ctx,'📚 <b>كورساتك</b>'+(list.length?'':'\n\nلا كورسات بعد. أنشئ أول كورس من الاستوديو.'),rows(...list.map(c=>[btn((st[c.status]||'⚪')+' '+cut(c.title,34)+' · 👥'+n(c.students),'t:c:'+c.id)]),back('t:home')));
}
async function tCourse(env,ctx,w,cid){
 const c=await q(env.DB,"SELECT c.id,c.title,c.status,(SELECT count(DISTINCT g.user_id) FROM enrollment_grants g WHERE g.course_id=c.id AND "+grantSql+") AS students,(SELECT count(*) FROM subscription_requests r WHERE r.course_id=c.id AND r.status='sent') AS reqs,(SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rc,(SELECT round(avg(stars),1) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating,(SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND a.owner_id=?",cid,w.u.id).first();
 if(!c)return show(env,ctx,'الكورس غير موجود.',rows(back('t:courses')));
 const st={published:'منشور',review:'عند الإدارة للمراجعة',draft:'مسودة',rejected:'أُعيد للتعديل'};
 return show(env,ctx,'📘 <b>'+esc(c.title)+'</b>\n🏷 '+(st[c.status]||c.status)+'\n🎬 المحاضرات: '+n(c.lessons)+'\n👥 المشتركون: '+n(c.students)+'\n⭐ التقييم: '+(c.rating?c.rating+' ('+n(c.rc)+')':'—')+'\n📥 طلبات جديدة: '+n(c.reqs),
  rows([btn('📎 إضافة ملف','t:fc:'+c.id),btn('❓ الأسئلة','t:qs')],[{text:'✏️ تعديل في الاستوديو',...app(env,'scourse-'+c.id)},{text:'📖 صفحة الكورس',...app(env,'course-'+c.id)}],back('t:courses')));
}
async function tReqs(env,ctx,w){
 const list=(await q(env.DB,"SELECT r.id,u.display_name AS student,c.title,r.message FROM subscription_requests r JOIN users u ON u.id=r.student_id JOIN courses c ON c.id=r.course_id WHERE r.instructor_id=? AND r.status='sent' ORDER BY r.created_at LIMIT 8",w.u.id).all()).results;
 if(!list.length)return show(env,ctx,'📥 لا توجد طلبات اشتراك جديدة.',rows([{text:'📥 كل الطلبات',...app(env,'subs')}],back('t:home')));
 return show(env,ctx,'📥 <b>طلبات اشتراك جديدة</b>\n\n'+list.map((r,i)=>n(i+1)+'. <b>'+esc(r.student)+'</b> — '+esc(cut(r.title,40))+(r.message?'\n   💬 '+esc(cut(r.message,100)):'')).join('\n')+'\n\nبعد القبول: استلم الدفع ثم أصدر الكود من «المشتركون والطلبات» في التطبيق.',
  rows(...list.map((r,i)=>[btn('✅ قبول '+n(i+1),'t:ra:'+r.id),btn('✖️ اعتذار '+n(i+1),'t:rd:'+r.id)]),[{text:'📥 فتح الطلبات في التطبيق',...app(env,'subs')}],back('t:home')));
}
async function tDecide(env,ctx,w,id,accept){
 const db=env.DB;
 const r=await q(db,"SELECT r.id,r.student_id,c.title FROM subscription_requests r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE r.id=? AND r.instructor_id=? AND r.status='sent' AND "+ownership+" AND "+licensePredicate,id,w.u.id,w.u.id).first();
 if(!r)return {toast:'هذا الطلب لم يعد متاحاً'};
 const note=accept?null:'اعتذر الأستاذ عن هذا الطلب. تواصل معه لمعرفة التفاصيل.';
 await db.batch([q(db,"UPDATE subscription_requests SET status=?,note=?,decided_at=unixepoch() WHERE id=? AND status='sent'",accept?'accepted':'declined',note,r.id),
  q(db,"INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,'request',?,?,'#subs')",crypto.randomUUID(),r.student_id,w.u.id,accept?'قُبل طلب اشتراكك · Your request was accepted':'لم يُقبل طلب اشتراكك · Your request was declined',r.title+(note?' — '+note:''))]);
 const link=await q(db,'SELECT chat_id FROM telegram_links WHERE user_id=? AND blocked_at IS NULL',r.student_id).first();
 if(link)await botCall(env,'sendMessage',{chat_id:link.chat_id,text:accept?'✅ <b>قبل الأستاذ طلب اشتراكك</b>\nفي «'+esc(r.title)+'». أكمل الدفع حسب تعليماته، وسيصلك الكود.':'ℹ️ <b>اعتذر الأستاذ عن طلب اشتراكك</b>\nفي «'+esc(r.title)+'».',parse_mode:'HTML',reply_markup:rows([{text:'افتح فارموسيا',...app(env,'subs')}])},langFetch(ctx.f,await userLang(db,r.student_id)));
 return {toast:accept?'تم القبول ✅':'تم الاعتذار'};
}
async function tQuestions(env,ctx,w){
 const list=(await q(env.DB,"SELECT k.id,k.body,u.display_name AS student,c.title FROM course_comments k JOIN users u ON u.id=k.user_id JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=?1 AND k.kind='question' AND k.parent_id IS NULL AND k.deleted_at IS NULL AND k.hidden_at IS NULL AND NOT EXISTS(SELECT 1 FROM course_comments x WHERE x.parent_id=k.id AND x.user_id=?1) ORDER BY k.created_at LIMIT 6",w.u.id).all()).results;
 if(!list.length)return show(env,ctx,'❓ لا توجد أسئلة بانتظار ردّك. 👏',rows(back('t:home')));
 return show(env,ctx,'❓ <b>أسئلة بانتظار ردّك</b>\n\n'+list.map((x,i)=>n(i+1)+'. <b>'+esc(x.student)+'</b> · '+esc(cut(x.title,30))+'\n   «'+esc(cut(x.body,160))+'»').join('\n\n'),rows(...list.map((x,i)=>[btn('↩️ ردّ على '+n(i+1),'t:qr:'+x.id)]),back('t:home')));
}
async function tAskReply(env,ctx,w,id){
 const k=await q(env.DB,"SELECT k.id,k.body,u.display_name AS student FROM course_comments k JOIN users u ON u.id=k.user_id JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id WHERE k.id=? AND a.owner_id=? AND k.parent_id IS NULL AND k.review_id IS NULL AND k.deleted_at IS NULL",id,w.u.id).first();
 if(!k)return {toast:'السؤال لم يعد متاحاً'};
 await setState(env.DB,ctx.chat,w.u.id,'reply',{id:k.id});
 await botCall(env,'sendMessage',{chat_id:ctx.chat,text:'✍️ اكتب ردّك على سؤال <b>'+esc(k.student)+'</b>:\n«'+esc(cut(k.body,200))+'»\n\nيظهر ردّك تحت السؤال في صفحة الكورس ويصل للطالب. أرسل /cancel للإلغاء.',parse_mode:'HTML',reply_markup:{force_reply:true,input_field_placeholder:'ردّك…'}},ctx.f);
 return {toast:''};
}
async function tFilesCourses(env,ctx,w){
 const list=(await q(env.DB,"SELECT c.id,c.title FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.status IN ('draft','published') AND "+ownership+" AND "+licensePredicate+" ORDER BY c.created_at DESC LIMIT 20",w.u.id).all()).results;
 if(!list.length)return show(env,ctx,'📎 لا توجد كورسات يمكن إضافة ملفات إليها (يلزم ترخيص فعّال).',rows(back('t:home')));
 return show(env,ctx,'📎 <b>إضافة ملف لمحاضرة</b>\nاختر الكورس:',rows(...list.map(c=>[btn('📘 '+cut(c.title,40),'t:fc:'+c.id)]),back('t:home')));
}
async function tFilesLessons(env,ctx,w,cid){
 const list=(await q(env.DB,"SELECT l.id,l.title,(SELECT count(*) FROM lesson_files f WHERE f.lesson_id=l.id) AS files FROM lessons l JOIN sections s ON s.id=l.section_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND c.status IN ('draft','published') AND "+ownership+" AND "+licensePredicate+" ORDER BY s.position,l.position LIMIT 40",cid,w.u.id).all()).results;
 if(!list.length)return show(env,ctx,'لا محاضرات في هذا الكورس بعد. أضفها من الاستوديو.',rows(back('t:files')));
 return show(env,ctx,'📎 اختر المحاضرة:',rows(...list.map((l,i)=>[btn(n(i+1)+'. '+cut(l.title,36)+(l.files?' · 📎'+n(l.files):''),'t:fl:'+l.id)]),back('t:files')));
}
async function tAskFile(env,ctx,w,lid){
 const l=await q(env.DB,"SELECT l.id,l.title FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=? AND c.status IN ('draft','published') AND "+ownership+" AND "+licensePredicate,lid,w.u.id).first();
 if(!l)return {toast:'المحاضرة غير متاحة'};
 await setState(env.DB,ctx.chat,w.u.id,'file',{lid:l.id});
 await botCall(env,'sendMessage',{chat_id:ctx.chat,text:'📎 أرسل الآن ملف <b>PDF</b> أو صورة (حتى ٢٠ ميغابايت) لمحاضرة «'+esc(l.title)+'».\nأرسله كـ«ملف» للحفاظ على الجودة. /cancel للإلغاء.',parse_mode:'HTML'},ctx.f);
 return {toast:''};
}

/* ---------- owner (read-only) ---------- */
async function oHome(env,ctx){
 const s=await q(env.DB,`SELECT
  (SELECT count(*) FROM users WHERE status='active') AS users,
  (SELECT count(*) FROM users WHERE status='active' AND created_at>datetime('now','-1 day')) AS new1,
  (SELECT count(*) FROM users WHERE status='active' AND created_at>datetime('now','-7 day')) AS new7,
  (SELECT count(*) FROM instructor_profiles WHERE verification_status='approved') AS teachers,
  (SELECT count(*) FROM instructor_applications WHERE status='pending') AS apps,
  (SELECT count(*) FROM courses WHERE status='published') AS pub,
  (SELECT count(*) FROM courses WHERE status='review') AS review,
  (SELECT count(DISTINCT g.user_id||g.course_id) FROM enrollment_grants g WHERE ${grantSql}) AS subs,
  (SELECT count(*) FROM subscription_requests WHERE status IN ('sent','accepted')) AS reqs,
  (SELECT count(*) FROM course_reports WHERE status='open') AS reports,
  (SELECT count(*) FROM course_reviews WHERE hidden_at IS NULL) AS reviews,
  (SELECT count(*) FROM course_comments WHERE created_at>unixepoch()-86400) AS comments1,
  (SELECT count(*) FROM telegram_links) AS tg`).first();
 return show(env,ctx,'👑 <b>لوحة المالك</b>\n\n👥 المستخدمون: <b>'+n(s.users)+'</b> (+'+n(s.new1)+' اليوم · +'+n(s.new7)+' أسبوع)\n🧑‍🏫 أساتذة معتمدون: <b>'+n(s.teachers)+'</b> · طلبات انضمام: <b>'+n(s.apps)+'</b>\n📚 كورسات منشورة: <b>'+n(s.pub)+'</b> · بانتظار المراجعة: <b>'+n(s.review)+'</b>\n🎟 اشتراكات فعّالة: <b>'+n(s.subs)+'</b> · طلبات مفتوحة: '+n(s.reqs)+'\n⭐ تقييمات: '+n(s.reviews)+' · 💬 تعليقات اليوم: '+n(s.comments1)+'\n⚠️ بلاغات مفتوحة: <b>'+n(s.reports)+'</b>\n🔗 حسابات مرتبطة بتيليجرام: '+n(s.tg)+'\n\n<i>القرارات (القبول، النشر، الإعدادات) تتم من لوحة التحكم في التطبيق بعد التحقق الثنائي.</i>',
  rows([btn('🧑‍🏫 طلبات الأساتذة','o:apps'),btn('📚 بانتظار المراجعة','o:review')],[btn('⚠️ البلاغات','o:reports'),btn('👥 آخر التسجيلات','o:users')],[btn('💬 آخر التقييمات والتعليقات','o:social'),btn('🛠 حالة النظام','o:health')],[{text:'🛡 لوحة التحكم',...app(env,'home')}],back()));
}
async function oList(env,ctx,kind){
 const db=env.DB;let title,lines=[],route='home';
 if(kind==='apps'){title='🧑‍🏫 طلبات انضمام الأساتذة';route='applications';lines=(await q(db,"SELECT u.display_name AS name,a.specialization,a.institution,a.status FROM instructor_applications a JOIN users u ON u.id=a.user_id WHERE a.status='pending' ORDER BY a.submitted_at DESC LIMIT 10").all()).results.map(x=>'• <b>'+esc(x.name)+'</b> — '+esc(cut(x.specialization,40))+(x.institution?' · '+esc(cut(x.institution,30)):''))}
 else if(kind==='review'){title='📚 كورسات بانتظار المراجعة';route='reviews';lines=(await q(db,"SELECT c.title,u.display_name AS t FROM courses c JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id WHERE c.status='review' ORDER BY c.created_at LIMIT 10").all()).results.map(x=>'• <b>'+esc(cut(x.title,50))+'</b> — '+esc(x.t))}
 else if(kind==='reports'){title='⚠️ البلاغات المفتوحة';route='reports';lines=(await q(db,"SELECT c.title,r.reason,r.note FROM course_reports r JOIN courses c ON c.id=r.course_id WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 10").all()).results.map(x=>'• <b>'+esc(cut(x.title,40))+'</b> — سبب '+n(x.reason+1)+(x.note?': '+esc(cut(x.note,80)):''))}
 else if(kind==='users'){title='👥 آخر التسجيلات';lines=(await q(db,"SELECT u.display_name AS name,u.created_at,(SELECT group_concat(provider) FROM identities i WHERE i.user_id=u.id) AS via FROM users u WHERE u.status='active' ORDER BY u.created_at DESC LIMIT 10").all()).results.map(x=>'• '+esc(x.name)+' · '+String(x.created_at).slice(0,16)+(x.via?' · '+esc(x.via):''))}
 else if(kind==='social'){title='💬 آخر التقييمات والتعليقات';const rv=(await q(db,"SELECT r.stars,r.body,u.display_name AS name,c.title FROM course_reviews r JOIN users u ON u.id=r.user_id JOIN courses c ON c.id=r.course_id WHERE r.hidden_at IS NULL ORDER BY r.updated_at DESC LIMIT 5").all()).results.map(x=>'⭐'+x.stars+' <b>'+esc(x.name)+'</b> · '+esc(cut(x.title,30))+(x.body?'\n   «'+esc(cut(x.body,100))+'»':''));const cm=(await q(db,"SELECT k.body,u.display_name AS name,c.title FROM course_comments k JOIN users u ON u.id=k.user_id JOIN courses c ON c.id=k.course_id WHERE k.deleted_at IS NULL AND k.hidden_at IS NULL ORDER BY k.created_at DESC LIMIT 5").all()).results.map(x=>'💬 <b>'+esc(x.name)+'</b> · '+esc(cut(x.title,30))+'\n   «'+esc(cut(x.body,100))+'»');lines=rv.concat(cm)}
 else if(kind==='health'){title='🛠 حالة النظام';const h=await q(db,"SELECT (SELECT count(*) FROM client_errors WHERE at>unixepoch()-86400) AS err,(SELECT max(name) FROM d1_migrations) AS mig,(SELECT count(*) FROM sessions WHERE revoked_at IS NULL AND expires_at>unixepoch()) AS sessions,(SELECT count(*) FROM watch_tickets WHERE created_at>unixepoch()-86400) AS plays").first().catch(()=>({}));lines=['• أخطاء الواجهة آخر ٢٤ ساعة: '+n(h.err),'• جلسات فعّالة: '+n(h.sessions),'• تشغيل محاضرات آخر ٢٤ ساعة: '+n(h.plays),'• آخر ترحيل لقاعدة البيانات: '+esc(h.mig||'—')]}
 return show(env,ctx,'<b>'+title+'</b>\n\n'+(lines.length?lines.join('\n'):'لا شيء الآن ✅'),rows([{text:'🛡 فتح في لوحة التحكم',...app(env,route)}],back('o:home')));
}

/* ---------- state for replies and files ---------- */
async function setState(db,chat,uid,kind,data){await q(db,'INSERT INTO bot_state(chat_id,user_id,kind,data,expires_at) VALUES (?,?,?,?,unixepoch()+900) ON CONFLICT(chat_id) DO UPDATE SET user_id=excluded.user_id,kind=excluded.kind,data=excluded.data,expires_at=excluded.expires_at',chat,uid,kind,JSON.stringify(data)).run()}
async function getState(db,chat){const r=await q(db,'SELECT user_id,kind,data FROM bot_state WHERE chat_id=? AND expires_at>unixepoch()',chat).first();return r?{...r,data:JSON.parse(r.data)}:null}
const clearState=(db,chat)=>q(db,'DELETE FROM bot_state WHERE chat_id=?',chat).run();

async function saveReply(env,ctx,w,st,text){
 const db=env.DB,body=String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/g,'').trim().slice(0,1000);
 if(!body)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'الرد فارغ. اكتب ردّك أو /cancel.'},ctx.f);
 const k=await q(db,"SELECT k.id,k.course_id,k.user_id,c.title FROM course_comments k JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id WHERE k.id=? AND a.owner_id=? AND k.parent_id IS NULL AND k.review_id IS NULL AND k.deleted_at IS NULL",st.data.id,w.u.id).first();
 await clearState(db,ctx.chat);
 if(!k)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'السؤال لم يعد متاحاً.'},ctx.f);
 await db.batch([q(db,'INSERT INTO course_comments(id,course_id,user_id,parent_id,kind,body) VALUES (?,?,?,?,?,?)',crypto.randomUUID(),k.course_id,w.u.id,k.id,'comment',body),
  q(db,"INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,'system',?,?,?)",crypto.randomUUID(),k.user_id,w.u.id,('ردّ الأستاذ على تعليقك — '+k.title).slice(0,120),body.slice(0,500),'#course-'+k.course_id)]);
 const link=await q(db,'SELECT chat_id FROM telegram_links WHERE user_id=? AND blocked_at IS NULL',k.user_id).first();
 if(link)await botCall(env,'sendMessage',{chat_id:link.chat_id,text:'💬 <b>ردّ الأستاذ على سؤالك</b> في «'+esc(k.title)+'»:\n\n'+esc(cut(body,500)),parse_mode:'HTML',reply_markup:rows([{text:'📖 افتح النقاش',...app(env,'course-'+k.course_id)}])},langFetch(ctx.f,await userLang(db,k.user_id)));
 return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'✅ نُشر ردّك تحت السؤال ووصل للطالب.',reply_markup:rows([btn('❓ بقية الأسئلة','t:qs'),btn('🧑‍🏫 لوحة الأستاذ','t:home')])},ctx.f);
}
async function saveFile(env,ctx,w,st,msg){
 const db=env.DB,doc=msg.document||(Array.isArray(msg.photo)?msg.photo[msg.photo.length-1]:null);
 if(!doc)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'أرسل ملف PDF أو صورة، أو /cancel.'},ctx.f);
 if(!env.FILES)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'تخزين الملفات غير متاح الآن.'},ctx.f);
 if((doc.file_size||0)>FILE_MAX)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'الملف أكبر من ٢٠ ميغابايت.'},ctx.f);
 const row=await q(db,"SELECT l.id,l.course_id,l.title FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=? AND c.status IN ('draft','published') AND "+ownership+" AND "+licensePredicate,st.data.lid,w.u.id).first();
 if(!row){await clearState(db,ctx.chat);return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'المحاضرة لم تعد متاحة.'},ctx.f)}
 const cnt=await q(db,'SELECT count(*) AS n FROM lesson_files WHERE lesson_id=?',row.id).first();
 if((cnt?.n||0)>=FILES_PER_LESSON){await clearState(db,ctx.chat);return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'وصلت المحاضرة للحد الأقصى من الملفات ('+FILES_PER_LESSON+').'},ctx.f)}
 const gf=await botCall(env,'getFile',{file_id:doc.file_id},ctx.f);
 if(!gf.ok||!gf.result.file_path)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'تعذّر استلام الملف من تيليجرام. أعد الإرسال.'},ctx.f);
 const res=await (ctx.f||fetch)('https://api.telegram.org/file/bot'+env.TELEGRAM_BOT_TOKEN+'/'+gf.result.file_path);
 const data=new Uint8Array(await res.arrayBuffer());
 if(!data.length||data.length>FILE_MAX)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'الملف فارغ أو كبير جداً.'},ctx.f);
 const mime=sniff(data);
 if(!mime)return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'النوع غير مدعوم. المسموح: PDF، PNG، JPG، WebP.'},ctx.f);
 const raw=String(msg.document?.file_name||msg.caption||row.title).replace(/[\u0000-\u001f\\/:*?"<>|]/g,'_').trim().slice(0,110)||'ملف';
 const name=raw.toLowerCase().endsWith('.'+MIMES[mime])?raw:raw+'.'+MIMES[mime];
 const id=crypto.randomUUID(),key='lf/'+row.course_id+'/'+id;
 await env.FILES.put(key,data,{metadata:{lesson:row.id,mime}});
 try{await db.batch([q(db,"INSERT INTO lesson_files(id,lesson_id,name,mime,size,kv_key,position,created_by) VALUES (?,?,?,?,?,?,COALESCE((SELECT max(position)+1 FROM lesson_files WHERE lesson_id=?),0),?)",id,row.id,name,mime,data.length,key,row.id,w.u.id),
  q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),w.u.id,'lesson_file_added_telegram','lesson',row.id)])}
 catch(e){await env.FILES.delete(key);throw e}
 await clearState(db,ctx.chat);
 return botCall(env,'sendMessage',{chat_id:ctx.chat,text:'✅ أُضيف «'+name+'» إلى محاضرة «'+row.title+'». يظهر للمشتركين تحت الفيديو.',reply_markup:rows([btn('📎 ملف آخر','t:fl:'+row.id),btn('🧑‍🏫 لوحة الأستاذ','t:home')])},ctx.f);
}

/* ---------- entry points (called from telegram.mjs) ---------- */
export const PANEL_COMMANDS=['/menu','/courses','/me','/teacher','/owner','/qbank','/ask','/cancel','/emoji_reset','/lang'];
export async function panelMessage(env,msg,fetcher){
 const chat=String(msg.chat.id),tgid=String(msg.from.id),ctx={chat,f:fetcher},w=await who(env,tgid);
 const text=typeof msg.text==='string'?msg.text.trim():'',c=text.split(/\s+/)[0].replace(/@\w+$/,'').toLowerCase();
 // An owner sends custom (Premium) emoji: each one replaces its ordinary emoji in the bot's buttons and messages.
 const ce=(msg.entities||[]).filter(e=>e&&e.type==='custom_emoji'&&/^\d{5,25}$/.test(String(e.custom_emoji_id)));
 if(ce.length&&w.owner){
  const pairs=ce.map(e=>{const s=text.slice(e.offset,e.offset+e.length);return [s,String(e.custom_emoji_id)]}).filter(p=>p[0]&&p[0].length<=16);
  for(const [alt,id] of pairs)await q(env.DB,'INSERT INTO bot_emoji(alt,emoji_id,set_by) VALUES (?,?,?) ON CONFLICT(alt) DO UPDATE SET emoji_id=excluded.emoji_id,set_by=excluded.set_by,updated_at=unixepoch()',alt,id,tgid).run();
  const {_resetBotEmoji}=await import('./telegram.mjs');_resetBotEmoji();
  return botCall(env,'sendMessage',{chat_id:chat,text:'✨ حُفظت '+n(pairs.length)+' إيموجي مميّزة:\n'+pairs.map(p=>p[0]+' ← '+p[1]).join('\n')+'\n\nتظهر الآن مكان الإيموجي العادية في أزرار البوت ورسائله (يلزم أن يكون مالك البوت مشتركاً في Telegram Premium). لحذفها أرسل /emoji_reset',reply_markup:rows([btn('🏠 لوحتي','m:home')])},fetcher);
 }
 // deleting the saved emoji asks first: one mistaken tap or command must not lose them
 if(c==='/emoji_reset'&&w.owner)return botCall(env,'sendMessage',{chat_id:chat,text:'⚠️ هل تريد حذف كل الإيموجي المميّزة المحفوظة؟ لا يمكن التراجع.',reply_markup:rows([btn('🗑 نعم، احذفها','er:yes')],[btn('↩️ إلغاء','er:no')])},fetcher);
 if(c==='/cancel'){await clearState(env.DB,chat);return botCall(env,'sendMessage',{chat_id:chat,text:'تم الإلغاء.',reply_markup:{remove_keyboard:true}},fetcher)}
 const st=w.u?await getState(env.DB,chat):null;
 if(st&&st.user_id===w.u.id&&!text.startsWith('/')){
  if(st.kind==='reply'&&w.teacher&&text)return saveReply(env,ctx,w,st,text);
  if(st.kind==='file'&&w.teacher&&(msg.document||msg.photo))return saveFile(env,ctx,w,st,msg);
 }
 if(w.u&&!w.teacher&&msg.photo&&msg.chat.type==='private')return askPrivate(env,msg,w,String(msg.caption||''),fetcher);
 if(msg.document||msg.photo)return w.teacher?botCall(env,'sendMessage',{chat_id:chat,text:'لإضافة ملف لمحاضرة: لوحة الأستاذ ← 📎 إضافة ملف، ثم اختر المحاضرة وأرسل الملف.',reply_markup:rows([btn('📎 إضافة ملف لمحاضرة','t:files')])},fetcher):null;
 if(c==='/lang'){await switchLang(env,ctx,w,tgid,msg.from.language_code);return home(env,ctx,w)}
 if(c==='/courses'&&w.u)return myCourses(env,ctx,w);
 if(c==='/me'&&w.u)return profile(env,ctx,w);
 if(w.u&&msg.reply_to_message&&msg.reply_to_message.from&&msg.reply_to_message.from.is_bot&&ASK_PROMPT.test(String(msg.reply_to_message.text||''))&&text&&!text.startsWith('/'))return askPrivate(env,msg,w,text,fetcher);
 if(c==='/ask'&&w.u)return askPrivate(env,msg,w,text.replace(/^\/ask(?:@\w+)?\s*/i,''),fetcher);
 if(c==='/qbank'&&w.u)return qbPanel(env,{data:'q:home'},ctx,w,()=>null,QH);
 if(c==='/teacher'&&w.teacher)return tHome(env,ctx,w);
 if(c==='/owner'&&w.owner)return oHome(env,ctx);
 if(w.u&&text&&!text.startsWith('/')&&!msg.via_bot&&msg.chat.type==='private')return askPrivate(env,msg,w,text,fetcher);
 return home(env,ctx,w);
}

// t.me/<bot>?start=qq_<question> or qs_<set>: the shared card from inline mode opens that question or set for a linked student.
export async function qbDeepLink(env,msg,kind,id,fetcher){
 const chat=String(msg.chat.id),w=await who(env,String(msg.from.id)),ctx={chat,f:fetcher};
 if(!w.u)return botCall(env,'sendMessage',{chat_id:chat,text:'🧠 <b>بنك الأسئلة</b>\n\nلحل الأسئلة داخل البوت اربط حسابك أولاً: <b>حسابي ← الحسابات المرتبطة ← تيليجرام</b>.',parse_mode:'HTML',reply_markup:{inline_keyboard:[[{text:'📱 افتح بنك الأسئلة',...app(env,'qbank')}]]}},fetcher);
 return qbPanel(env,{data:kind==='qs'?'q:st:'+id:'q:qo:'+id},ctx,w,()=>null,QH);
}
export async function panelCallback(env,cb,fetcher){
 const data=typeof cb.data==='string'?cb.data:'',tgid=String(cb.from?.id||''),chat=String(cb.message?.chat?.id||'');
 const answer=t=>botCall(env,'answerCallbackQuery',{callback_query_id:cb.id,text:t||''},fetcher);
 if(!chat||cb.message?.chat?.type!=='private')return answer('');
 const ctx={chat,msgId:cb.message.message_id,f:fetcher},w=await who(env,tgid);
 if(data==='m:ask'){await answer();return w.u?askPrompt(env,chat,fetcher):home(env,ctx,w)}
 if(data.startsWith('er:')){
  if(!w.owner)return answer();
  if(data==='er:yes'){await q(env.DB,'DELETE FROM bot_emoji').run();const {_resetBotEmoji}=await import('./telegram.mjs');_resetBotEmoji()}
  await answer();
  return botCall(env,'editMessageText',{chat_id:ctx.chat,message_id:cb.message?.message_id,text:data==='er:yes'?'تمت إعادة الإيموجي العادية.':'أُلغي الحذف، الإيموجي باقية.'},fetcher);
 }
 if(data.startsWith('q:')){if(!w.u){await answer();return home(env,ctx,w)}return qbPanel(env,cb,ctx,w,answer,QH)}
 const m=/^([mtwo]):([a-z]+)(?::([A-Za-z0-9_-]{1,40}))?$/.exec(data)||/^(w):([A-Za-z0-9_-]{1,40})$/.exec(data);
 if(!m)return answer('');
 const [_,area,a,id]=m;
 if(area==='m'&&a==='lang'){const l=await switchLang(env,ctx,w,tgid,cb.from?.language_code);await botCall(env,'answerCallbackQuery',{callback_query_id:cb.id,text:l==='en'?'🌐 English':'🌐 العربية'},ctx.f);return home(env,ctx,w)}
 if(area==='o'){if(!w.owner)return answer('غير مسموح');await answer();return a==='home'?oHome(env,ctx):oList(env,ctx,a)}
 if(!w.u){await answer();return home(env,ctx,w)}
 if(area==='w'){await answer('جارٍ تجهيز الرابط…');return watchLink(env,ctx,w,a)}
 if(area==='m'){
  await answer();
  if(a==='home')return home(env,ctx,w);
  if(a==='my')return myCourses(env,ctx,w);
  if(a==='notes')return notes(env,ctx,w);
  if(a==='me')return profile(env,ctx,w);
  if(a==='browse')return browse(env,ctx,w);
  if(a==='c'&&id&&ID.test(id))return courseCard(env,ctx,w,id);
  if(a==='l'&&id&&ID.test(id))return lessons(env,ctx,w,id);
  return home(env,ctx,w);
 }
 if(area==='t'){
  if(!w.teacher)return answer('هذه اللوحة للأساتذة المعتمدين');
  let r=null;
  if(a==='ra'||a==='rd'){r=await tDecide(env,ctx,w,id,a==='ra');await answer(r.toast);return tReqs(env,ctx,w)}
  if(a==='qr'){r=await tAskReply(env,ctx,w,id);return answer(r.toast)}
  if(a==='fl'){r=await tAskFile(env,ctx,w,id);return answer(r.toast)}
  await answer();
  if(a==='courses')return tCourses(env,ctx,w);
  if(a==='c'&&id)return tCourse(env,ctx,w,id);
  if(a==='reqs')return tReqs(env,ctx,w);
  if(a==='qs')return tQuestions(env,ctx,w);
  if(a==='files')return tFilesCourses(env,ctx,w);
  if(a==='fc'&&id)return tFilesLessons(env,ctx,w,id);
  return tHome(env,ctx,w);
 }
 return answer('');
}
