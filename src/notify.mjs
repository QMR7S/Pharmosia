// Phase 2, batch 5 — account and platform alerts through the official bot (@Pharmoapp).
// After an action succeeds, the people it concerns get a short Telegram message if their account is linked to Telegram
// and they have not stopped the bot. Nothing is sent to anyone who did not link Telegram; nothing here can fail a request.
import {tgReady,botCall} from './telegram.mjs';
import {langFetch} from './botlang.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// POST paths whose success is worth telling someone about (the body is read before the request is handled).
export const NOTIFY_PATHS=new Set(['/api/studio/application','/api/studio/application/respond','/api/studio/course/submit','/api/engage/request','/api/engage/request/decide','/api/engage/request/link','/api/engage/report','/api/control/decision']);
export async function notePre(req,principalFn){
 const path=new URL(req.url).pathname;
 if(req.method!=='POST'||!NOTIFY_PATHS.has(path))return null;
 let body={};try{const t=await req.clone().text();body=t&&t.length<=8192?JSON.parse(t):{}}catch{body={}}
 return {path,body,actor:principalFn?await principalFn().catch(()=>null):null};
}
async function sendTo(env,userIds,text,route){
 if(!tgReady(env)||!userIds.length)return 0;
 const ids=[...new Set(userIds.filter(Boolean))];
 const rows=(await q(env.DB,'SELECT l.chat_id,u.locale FROM telegram_links l JOIN users u ON u.id=l.user_id WHERE l.blocked_at IS NULL AND l.user_id IN ('+ids.map(()=>'?').join(',')+')',...ids).all()).results;
 const url=env.PUBLIC_ORIGIN+'/app/'+(route?'#'+route:'');
 let n=0;
 for(const r of rows){const s=await botCall(env,'sendMessage',{chat_id:r.chat_id,text,parse_mode:'HTML',disable_web_page_preview:true,reply_markup:{inline_keyboard:[[{text:'افتح فارموسيا',web_app:{url}}]]}},langFetch(fetch,r.locale));if(s.ok)n++;else if(s.code===403)await q(env.DB,'UPDATE telegram_links SET blocked_at=unixepoch() WHERE chat_id=?',r.chat_id).run();}
 return n;
}
async function owners(db){return (await q(db,"SELECT DISTINCT user_id FROM user_roles WHERE role_code IN ('owner','admin')").all()).results.map(r=>r.user_id);}
export async function noteAfter(env,pre){
 const db=env.DB,b=pre.body||{},me=pre.actor;
 switch(pre.path){
  case '/api/studio/application':case '/api/studio/application/respond':
   return sendTo(env,await owners(db),'🧑‍🏫 <b>'+(pre.path.endsWith('respond')?'ردّ على طلب انضمام':'طلب انضمام أستاذ جديد')+'</b>\n'+esc(me?.display_name||'')+(b.specialization?' · '+esc(String(b.specialization).slice(0,80)):'')+'\nراجعه من لوحة التحكم.','apps');
  case '/api/studio/course/submit':{
   const c=await q(db,'SELECT title FROM courses WHERE id=?',b.course_id).first();
   return sendTo(env,await owners(db),'📚 <b>كورس بانتظار المراجعة</b>\n'+esc(c?.title||'')+' — '+esc(me?.display_name||''),'reviews');
  }
  case '/api/engage/report':
   return sendTo(env,await owners(db),'⚠️ <b>بلاغ جديد عن كورس</b>\nراجعه من لوحة التحكم.','reports');
  case '/api/engage/request':{
   const c=await q(db,'SELECT c.title,a.owner_id FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=?',b.course_id).first();
   return c?sendTo(env,[c.owner_id],'🔔 <b>طلب اشتراك جديد</b>\n'+esc(me?.display_name||'طالب')+' يطلب الاشتراك في «'+esc(c.title)+'».','subs'):0;
  }
  case '/api/engage/request/decide':{
   const r=await q(db,'SELECT r.student_id,c.title FROM subscription_requests r JOIN courses c ON c.id=r.course_id WHERE r.id=?',b.id).first();
   if(!r)return 0;
   return sendTo(env,[r.student_id],b.action==='accept'?'✅ <b>قبل الأستاذ طلب اشتراكك</b>\nفي «'+esc(r.title)+'». أكمل الخطوات في التطبيق.':'ℹ️ <b>اعتذر الأستاذ عن طلب اشتراكك</b>\nفي «'+esc(r.title)+'».'+(b.note?'\nالسبب: '+esc(String(b.note).slice(0,300)):''),'my');
  }
  case '/api/engage/request/link':{
   const r=await q(db,'SELECT r.student_id,c.title FROM subscription_requests r JOIN courses c ON c.id=r.course_id WHERE r.id=?',b.id).first();
   return r?sendTo(env,[r.student_id],'🎉 <b>أصدر الأستاذ اشتراكك</b>\nفي «'+esc(r.title)+'». افتح التطبيق وفعّله بضغطة واحدة.','my'):0;
  }
  case '/api/control/decision':{
   if(b.target_type==='instructor'){
    const msg={approve:'🎉 <b>قُبل طلب انضمامك كأستاذ</b>\nالخطوة التالية: تفعيل ترخيص الأستاذ بالكود الذي تصلك من الإدارة.',reject:'ℹ️ <b>لم يُقبل طلب انضمامك كأستاذ</b>\nالتفاصيل في التطبيق.',request_info:'📝 <b>طلبت الإدارة معلومات إضافية</b>\nلطلب انضمامك كأستاذ. أكملها من التطبيق.',allow_reapply:'🔁 <b>يمكنك تقديم طلب انضمام جديد</b>\nالتفاصيل في التطبيق.'}[b.action];
    return msg?sendTo(env,[b.target_id],msg,'home'):0;
   }
   if(b.target_type==='course'){
    const c=await q(db,'SELECT c.title,a.owner_id FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=?',b.target_id).first();
    if(!c)return 0;
    const msg={approve:'✅ <b>نُشر كورسك</b>\n«'+esc(c.title)+'» متاح الآن للطلاب.',publish:'✅ <b>نُشر كورسك</b>\n«'+esc(c.title)+'» متاح الآن للطلاب.',reject:'📝 <b>أُعيد كورسك للتعديل</b>\n«'+esc(c.title)+'». التفاصيل في الاستوديو.',return:'📝 <b>أُعيد كورسك للتعديل</b>\n«'+esc(c.title)+'». التفاصيل في الاستوديو.',suspend:'⏸ <b>أُوقف كورسك مؤقتاً</b>\n«'+esc(c.title)+'». التفاصيل في الاستوديو.'}[b.action];
    return msg?sendTo(env,[c.owner_id],msg,'studio'):0;
   }
   return 0;
  }
 }
 return 0;
}
// a new account: the owners hear about it (sign-ups are rare enough today to read one by one)
export async function noteSignup(env,userId,via){
 const u=await q(env.DB,'SELECT display_name FROM users WHERE id=?',userId).first();
 return sendTo(env,await owners(env.DB),'👋 <b>حساب جديد</b>\n'+esc(u?.display_name||'')+' · عبر '+(via==='telegram'?'تيليجرام':'Google'),'');
}
export const pushTelegram=(env,ids,text,route)=>sendTo(env,ids,text,route).catch(()=>0);
