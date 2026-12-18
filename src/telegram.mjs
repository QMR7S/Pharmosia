// Stage T1 — Telegram account linking and one-time codes through the platform bot (@Pharmoapp).
// The bot token is the Worker secret TELEGRAM_BOT_TOKEN and is never returned, logged or sent to the browser.
// The webhook secret is derived from the token (HMAC), so no second secret is needed and rotating the token rotates it.
//   GET  /api/telegram/info     public: bot identity (username, Main Mini App) and webhook health; keeps the webhook set
//   GET  /api/telegram/status   signed in: is this account linked, to which Telegram username
//   POST /api/telegram/link     signed in: a one-use 10-minute deep link https://t.me/<bot>?start=link_<token>
//   POST /api/telegram/unlink   signed in: remove the link (the bot says goodbye)
//   POST /api/telegram/code     signed in: send a 6-digit code to the linked chat (purpose "verify")
//   POST /api/telegram/verify   signed in: check that code (5 tries, 10 minutes, one use)
//   POST /api/telegram/webhook  Telegram only (X-Telegram-Bot-Api-Secret-Token)
import {hash,randomToken,sameOrigin,allowed,cookie,sessionCookie,tokenFormat} from './security.mjs';
import {platformSwitch} from './platform.mjs';
import {verifyMiniAppInitData} from './connect-telegram.mjs';
import {openSession,SESSION_TTL,deviceLabel} from './sessions.mjs';
import {panelMessage,panelCallback,qbDeepLink,PANEL_COMMANDS} from './botpanel.mjs';
import {onInlineQuery,onChosenInline,onChannelPost,onGroupForward,onBotChatMember,onInlineReveal,onGuestMessage,onAiCallback} from './inline.mjs';
import {onPollAnswer} from './qbbot.mjs';
import {langFetch,botLang,localize} from './botlang.mjs';
const enc=new TextEncoder();
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const TOKEN_RX=/^[0-9]{1,20}:[A-Za-z0-9_-]{20,128}$/;
const LINK_TTL=600, CODE_TTL=600;
export const tgReady=env=>typeof env.TELEGRAM_BOT_TOKEN==='string'&&TOKEN_RX.test(env.TELEGRAM_BOT_TOKEN)&&!!env.DB&&env.TELEGRAM_ENABLED!=='false';
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('');
export async function webhookSecret(token){
 const k=await crypto.subtle.importKey('raw',enc.encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',k,enc.encode('pharmosia-telegram-webhook-v1')));
}
export function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let m=0;for(let i=0;i<a.length;i++)m|=a.charCodeAt(i)^b.charCodeAt(i);return m===0;}
const escHtml=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ---------- Bot API ---------- */
/* Bot API 9.4: coloured buttons for every bot, and custom (Premium) emoji icons when the bot's owner has Telegram Premium.
   BOT_EMOJI (optional var) maps an ordinary emoji at the start of a button to a custom emoji id, e.g. {"📚":"5368…"};
   the ordinary emoji then gives way to the custom one. Without it, buttons keep their ordinary emoji. */
let EMO=null;
function emojiMap(env){if(EMO&&EMO.src===env.BOT_EMOJI)return {...EMO.map,...(DBEMO.map||{})};let map={};try{const o=JSON.parse(env.BOT_EMOJI||'{}');for(const k of Object.keys(o))if(/^\d{5,25}$/.test(String(o[k])))map[k]=String(o[k]);}catch{map={}}EMO={src:env.BOT_EMOJI,map};return {...map,...(DBEMO.map||{})}}
// emoji an owner sent to the bot (table bot_emoji), refreshed at most every 5 minutes per isolate
let DBEMO={at:0,map:null};
export async function loadBotEmoji(env){if(!env.DB||Date.now()-DBEMO.at<300000)return;DBEMO.at=Date.now();try{const r=await q(env.DB,'SELECT alt,emoji_id FROM bot_emoji').all();const m={};for(const x of r.results)m[x.alt]=x.emoji_id;DBEMO.map=m}catch{DBEMO.map={}}}
export function _resetBotEmoji(){DBEMO={at:0,map:null}}
function styleOf(b){const d=String(b.callback_data||''),t=String(b.text||'');
 if(/^t:ra:|^lok:/.test(d)||/^▶️ تشغيل/.test(t))return 'success';
 if(/^t:rd:|^lno:/.test(d))return 'danger';
 if(b.web_app&&/افتح فارموسيا|🚀/.test(t))return 'primary';
 return null}
export function decorate(env,markup){
 if(!markup||!Array.isArray(markup.inline_keyboard))return markup;
 const map=emojiMap(env),keys=Object.keys(map);
 return {...markup,inline_keyboard:markup.inline_keyboard.map(row=>row.map(b=>{
  const o={...b},st=styleOf(b);if(st&&!o.style)o.style=st;
  const k=keys.find(e=>String(o.text||'').startsWith(e));
  if(k&&!o.icon_custom_emoji_id){o.icon_custom_emoji_id=map[k];o.text=String(o.text).slice(k.length).trim()||o.text}
  return o}))}
}
export async function botCall(env,method,body,fetcher=fetch,plain=false){
 // English reader: translate first, so custom emoji are matched on the final text
 if(fetcher&&fetcher.lang==='en'){body=localize(body);fetcher=fetcher.raw}
 const raw=body;
 if(!plain&&body&&body.reply_markup&&body.reply_markup.inline_keyboard)body={...body,reply_markup:decorate(env,body.reply_markup)};
 if(!plain&&body&&body.parse_mode==='HTML'&&typeof body.text==='string'){const map=emojiMap(env),ks=Object.keys(map);if(ks.length){let t=body.text;for(const k of ks)t=t.split(k).join('<tg-emoji emoji-id="'+map[k]+'">'+k+'</tg-emoji>');body={...body,text:t}}}
 // rich messages and drafts: the owner's animated emoji replace the plain ones too (e.g. the ⏳ before "Thinking…"); a refusal retries the plain text below
 if(!plain&&body&&body.rich_message&&typeof body.rich_message.html==='string'){const map=emojiMap(env),ks=Object.keys(map);if(ks.length){let h=body.rich_message.html;for(const k of ks)h=h.split(k).join('<tg-emoji emoji-id="'+map[k]+'">'+k+'</tg-emoji>');if(h!==body.rich_message.html)body={...body,rich_message:{...body.rich_message,html:h}}}}
 let out;
 try{
  const r=await fetcher('https://api.telegram.org/bot'+env.TELEGRAM_BOT_TOKEN+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});
  const d=await r.json().catch(()=>null);
  out=d&&d.ok?{ok:true,result:d.result}:{ok:false,code:d?.error_code||r.status,description:typeof d?.description==='string'?d.description.slice(0,120):''};
 }catch{return {ok:false,code:0,description:'network'};}
 // Older clients or a bot without custom-emoji rights: send it again exactly as written.
 if(!out.ok&&out.code===400&&body!==raw&&!/not modified/.test(out.description))return botCall(env,method,raw,fetcher,true);
 // Newer Telegram features (button colours, message effects): a client or chat that refuses them gets the classic message instead.
 if(!out.ok&&out.code===400&&!/not modified/.test(out.description)){const c=classic(raw);if(c)return botCall(env,method,c,fetcher,plain)}
 return out;
}
function classic(b){
 if(!b||typeof b!=='object')return null;let changed=false,o={...b};
 if('message_effect_id' in o){delete o.message_effect_id;changed=true}
 const kb=o.reply_markup&&o.reply_markup.inline_keyboard;
 if(Array.isArray(kb)&&kb.some(r=>Array.isArray(r)&&r.some(x=>x&&('style' in x||'icon_custom_emoji_id' in x)))){
  o.reply_markup={...o.reply_markup,inline_keyboard:kb.map(r=>r.map(x=>{if(!x||!('style' in x||'icon_custom_emoji_id' in x))return x;const {style,icon_custom_emoji_id,...rest}=x;return rest}))};changed=true;
 }
 return changed?o:null;
}
const appUrl=env=>env.PUBLIC_ORIGIN+'/app/tg.html';
const openKb=env=>({inline_keyboard:[[{text:'افتح فارموسيا',web_app:{url:appUrl(env)}}]]});
async function send(env,chatId,text,extra={},fetcher){return botCall(env,'sendMessage',{chat_id:chatId,text,parse_mode:'HTML',disable_web_page_preview:true,...extra},fetcher);}

/* ---------- identity cache + webhook upkeep (per isolate) ---------- */
let INFO={at:0,data:null};
export function _resetInfoCache(){INFO={at:0,data:null};CMDS_SET=false;}
const COMMANDS=[{command:'menu',description:'لوحتي في فارموسيا'},{command:'courses',description:'كورساتي'},{command:'me',description:'ملفي'},{command:'teacher',description:'لوحة الأستاذ'},{command:'qbank',description:'بنك الأسئلة'},{command:'ask',description:'اسأل المساعد الذكي'},{command:'lang',description:'English / العربية'},{command:'start',description:'البداية وفتح فارموسيا'},{command:'status',description:'حالة ربط حسابك'},{command:'unlink',description:'فصل حسابك عن تيليجرام'},{command:'help',description:'المساعدة'}];
const COMMANDS_EN=[{command:'menu',description:'My Pharmosia dashboard'},{command:'courses',description:'My courses'},{command:'me',description:'My profile'},{command:'teacher',description:'Instructor dashboard'},{command:'qbank',description:'Question bank'},{command:'ask',description:'Ask the AI assistant'},{command:'lang',description:'العربية / English'},{command:'start',description:'Start and open Pharmosia'},{command:'status',description:'Your account link status'},{command:'unlink',description:'Unlink your account from Telegram'},{command:'help',description:'Help'}];
let CMDS_SET=false;
const PLACEHOLDER='اكتب كلمة للبحث، أو ؟ ثم سؤالك';
const UPDATES=['message','my_chat_member','callback_query','inline_query','chosen_inline_result','channel_post','poll_answer','guest_message'];
export async function botInfo(env,fetcher=fetch){
 if(INFO.data&&Date.now()-INFO.at<600000)return INFO.data;
 const me=await botCall(env,'getMe',{},fetcher);
 if(!me.ok)return {ok:false,error:me.code===401||me.code===404?'token_rejected':'unreachable'};
 const url=env.PUBLIC_ORIGIN+'/api/telegram/webhook',secret=await webhookSecret(env.TELEGRAM_BOT_TOKEN);
 let wh=await botCall(env,'getWebhookInfo',{},fetcher),set=false;
 if(wh.ok&&(wh.result.url!==url||!['callback_query','inline_query','chosen_inline_result','channel_post','poll_answer','guest_message'].every(k=>(wh.result.allowed_updates||[]).includes(k)))){
  const s=await botCall(env,'setWebhook',{url,secret_token:secret,allowed_updates:UPDATES,max_connections:20},fetcher);
  set=s.ok;if(s.ok){await botCall(env,'setMyCommands',{commands:COMMANDS},fetcher);wh=await botCall(env,'getWebhookInfo',{},fetcher);}
 }
 if(!CMDS_SET){const c=await botCall(env,'setMyCommands',{commands:COMMANDS},fetcher);CMDS_SET=c.ok;if(c.ok)await botCall(env,'setMyCommands',{commands:COMMANDS_EN,language_code:'en'},fetcher);if(c.ok)await botCall(env,'setMyDefaultAdministratorRights',{rights:{can_manage_chat:true,can_post_messages:true,can_edit_messages:false,can_delete_messages:true,can_invite_users:false,can_restrict_members:false,can_pin_messages:false,can_promote_members:false,can_change_info:false,can_manage_video_chats:false,is_anonymous:false},for_channels:true},fetcher);if(c.ok)await botCall(env,'setMyDefaultAdministratorRights',{rights:{can_manage_chat:true,can_delete_messages:true,can_invite_users:false,can_restrict_members:false,can_pin_messages:false,can_promote_members:false,can_change_info:false,can_manage_video_chats:false,is_anonymous:false}},fetcher);
  if(c.ok)await botCall(env,'setChatMenuButton',{menu_button:{type:'web_app',text:'فارموسيا',web_app:{url:appUrl(env)}}},fetcher);
  if(c.ok){
   await botCall(env,'setMyShortDescription',{short_description:'منصة طلبة الصيدلة: كورسات، بنك أسئلة، ومساعد ذكي 💊'},fetcher);
   await botCall(env,'setMyShortDescription',{short_description:'The pharmacy students platform: courses, a question bank and an AI assistant 💊',language_code:'en'},fetcher);
   await botCall(env,'setMyDescription',{description:'فارموسيا — منصة طلبة الصيدلة.\n\n🧠 بنك أسئلة بشرح كل خيار ومراجعة ذكية لأخطائك\n🤖 مساعد ذكي: اكتب /ask أو @Pharmoapp ثم ؟ وسؤالك\n📚 كورسات الأساتذة وتنبيهات حسابك\n\nاضغط «ابدأ» وأربط حسابك من التطبيق.'},fetcher);
   await botCall(env,'setMyDescription',{description:'Pharmosia — the pharmacy students platform.\n\n🧠 A question bank with an explanation for every option and smart review of your mistakes\n🤖 An AI assistant: type /ask, or @Pharmoapp then ? and your question\n📚 Instructors\' courses and your account alerts\n\nTap Start and link your account from the app.',language_code:'en'},fetcher);
  }}
 // Bot API 10.5: inline mode, its placeholder and the chosen-result feedback are switched on from here (guest mode is not: it needs a paid username) — checked on
 // every refresh (not once per isolate), then read back from Telegram so the result is known, not assumed.
 let settings=null;
 if(me.result.supports_inline_queries!==true||me.result.inline_query_placeholder!==PLACEHOLDER){
  const st=await botCall(env,'setMySettings',{supports_inline_queries:true,inline_query_placeholder:PLACEHOLDER,inline_feedback_share_denominator:1},fetcher);
  settings={ok:st.ok===true,error:st.ok?null:String(st.description||('code '+st.code)).slice(0,140)};
  if(st.ok){const again=await botCall(env,'getMe',{},fetcher);if(again.ok)me.result=again.result}
 }
 const r=me.result,w=wh.ok?wh.result:{},allowed=w.allowed_updates||[];
 const data={ok:true,bot:{username:r.username,name:r.first_name,has_main_web_app:r.has_main_web_app===true,inline:r.supports_inline_queries===true,guest:r.supports_guest_queries===true,groups:r.can_join_groups===true},
  settings,
  webhook:{ok:w.url===url,pending:Number(w.pending_update_count)||0,guest_updates:allowed.includes('guest_message'),last_error:w.last_error_date?{at:w.last_error_date,message:String(w.last_error_message||'').slice(0,120)}:null,just_set:set}};
 await ensureSecondBot(env,fetcher).catch(()=>{});
 INFO={at:Date.now(),data};return data;
}
/* @Pharmosiabot (secret TELEGRAM_VERIFY_BOT_TOKEN): reserved second bot. Telegram lets a bot write only to people who
   started it, so account codes stay on @Pharmoapp; this bot answers and points people to the official app. */
const second=env=>typeof env.TELEGRAM_VERIFY_BOT_TOKEN==='string'&&TOKEN_RX.test(env.TELEGRAM_VERIFY_BOT_TOKEN)?{...env,TELEGRAM_BOT_TOKEN:env.TELEGRAM_VERIFY_BOT_TOKEN}:null;
async function ensureSecondBot(env,fetcher){
 const e2=second(env);if(!e2)return;
 const url=env.PUBLIC_ORIGIN+'/api/telegram/webhook2',wh=await botCall(e2,'getWebhookInfo',{},fetcher);
 if(wh.ok&&wh.result.url!==url)await botCall(e2,'setWebhook',{url,secret_token:await webhookSecret(e2.TELEGRAM_BOT_TOKEN),allowed_updates:['message'],max_connections:5},fetcher);
}

/* ---------- linking ---------- */
async function linkStatus(db,userId){
 return q(db,'SELECT username,first_name,linked_at,blocked_at FROM telegram_links WHERE user_id=?',userId).first();
}
async function makeLink(env,userId,fetcher=fetch){
 const db=env.DB,recent=await q(db,'SELECT count(*) AS n FROM telegram_link_tokens WHERE user_id=? AND created_at>unixepoch()-600',userId).first();
 if((recent?.n||0)>=5)return {error:'rate_limited',status:429};
 const info=await botInfo(env,fetcher);if(!info.ok)return {error:'bot_unavailable',status:503};
 const token=randomToken();
 await q(db,'INSERT INTO telegram_link_tokens(token_hash,user_id,expires_at) VALUES (?,?,unixepoch()+?)',await hash(token),userId,LINK_TTL).run();
 return {url:'https://t.me/'+info.bot.username+'?start=link_'+token,bot:info.bot.username,expires_in:LINK_TTL};
}
async function audit(db,actor,action){await q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),actor,action,'user',actor).run();}

/* ---------- one-time codes ---------- */
function sixDigits(){const a=new Uint32Array(1);for(;;){crypto.getRandomValues(a);if(a[0]<4294000000)return String(a[0]%1000000).padStart(6,'0');}}
const codeHash=(userId,purpose,code)=>hash('tgcode:'+userId+':'+purpose+':'+code);
const PURPOSE_TEXT={verify:'تأكيد ربط حسابك',reset:'استعادة الدخول إلى حسابك',login:'تسجيل الدخول',sensitive:'تأكيد إجراء حساس'};
export async function issueTelegramCode(env,userId,purpose,fetcher=fetch){
 if(!PURPOSE_TEXT[purpose])return {error:'invalid_input',status:400};
 const db=env.DB,link=await q(db,'SELECT chat_id,blocked_at FROM telegram_links WHERE user_id=?',userId).first();
 if(!link)return {error:'not_linked',status:409};
 if(link.blocked_at)return {error:'bot_blocked',status:409};
 const recent=await q(db,'SELECT count(*) AS n FROM telegram_codes WHERE user_id=? AND created_at>unixepoch()-600',userId).first();
 if((recent?.n||0)>=3)return {error:'rate_limited',status:429};
 const code=sixDigits(),id=crypto.randomUUID();
 // A new code replaces older unused ones for the same purpose.
 await db.batch([q(db,'UPDATE telegram_codes SET used_at=unixepoch() WHERE user_id=? AND purpose=? AND used_at IS NULL',userId,purpose),
  q(db,'INSERT INTO telegram_codes(id,user_id,purpose,code_hash,expires_at) VALUES (?,?,?,?,unixepoch()+?)',id,userId,purpose,await codeHash(userId,purpose,code),CODE_TTL)]);
 const s=await send(env,link.chat_id,'🔐 <b>رمز فارموسيا</b>\n\n<code>'+code+'</code>\n\nلـ'+PURPOSE_TEXT[purpose]+'. صالح ١٠ دقائق ولمرة واحدة.\nلا تشاركه مع أي أحد، ولن نطلبه منك أبداً في رسالة.',{protect_content:true},fetcher);
 if(!s.ok){await q(db,'UPDATE telegram_codes SET used_at=unixepoch() WHERE id=?',id).run();if(s.code===403)await q(db,'UPDATE telegram_links SET blocked_at=unixepoch() WHERE user_id=?',userId).run();return {error:s.code===403?'bot_blocked':'send_failed',status:s.code===403?409:502};}
 return {status:'sent',expires_in:CODE_TTL};
}
export async function verifyTelegramCode(env,userId,purpose,code){
 if(typeof code!=='string'||!/^[0-9]{6}$/.test(code))return {error:'invalid_code',status:400};
 const db=env.DB,row=await q(db,'SELECT id,code_hash,attempts FROM telegram_codes WHERE user_id=? AND purpose=? AND used_at IS NULL AND expires_at>unixepoch() ORDER BY created_at DESC LIMIT 1',userId,purpose).first();
 if(!row)return {error:'code_expired',status:410};
 if(row.attempts>=5)return {error:'too_many_attempts',status:429};
 if(!same(row.code_hash,await codeHash(userId,purpose,code))){
  await q(db,'UPDATE telegram_codes SET attempts=attempts+1,used_at=CASE WHEN attempts+1>=5 THEN unixepoch() ELSE used_at END WHERE id=?',row.id).run();
  return {error:'wrong_code',status:400,left:Math.max(0,4-row.attempts)};
 }
 const u=await q(db,'UPDATE telegram_codes SET used_at=unixepoch() WHERE id=? AND used_at IS NULL',row.id).run();
 if(!u.meta||u.meta.changes!==1)return {error:'code_expired',status:410};
 return {status:'verified'};
}

/* ---------- webhook ---------- */
const HELP='<b>بوت فارموسيا الرسمي</b>\n\nأربط حسابك من داخل التطبيق: <b>حسابي ← الحسابات المرتبطة ← تيليجرام</b>.\nبعد الربط تصلك هنا رموز التحقق وتنبيهات حسابك ولوحتك.\n\n/menu لوحتي\n/courses كورساتي\n/me ملفي\n/teacher لوحة الأستاذ\n/qbank بنك الأسئلة\n/ask اسأل المساعد\n/lang English / العربية\n/status حالة الربط\n/unlink فصل الحساب\n\n💡 اكتب سؤالك هنا مباشرة (أو أرسل صورة) وسيجيبك المساعد، وردّ على إجابته لتكمل. وفي أي محادثة أو مجموعة اذكر <b>@Pharmoapp</b> مع سؤالك، أو اكتبه ثم كلمة للبحث ومشاركة الكورسات وبنك الأسئلة.\n\nالدعم: @Farmosia';
async function onStart(env,msg,payload,fetcher){
 const db=env.DB,from=msg.from,chat=String(msg.chat.id),tgid=String(from.id);
 const route={qbank:'/qbank',qb:'/qbank',menu:'/menu',home:'/menu',courses:'/courses',me:'/me',ask:'/ask',assistant:'/ask'}[String(payload||'').toLowerCase()];
 if(route){
  const l=await q(db,'SELECT 1 FROM telegram_links WHERE telegram_user_id=?',tgid).first();
  if(l)return panelMessage(env,{...msg,text:route},fetcher);
  return send(env,chat,'أهلاً بك في <b>فارموسيا</b> 👋\n\nاربط حسابك أولاً لتستخدم بنك الأسئلة والمساعد من هنا.\n\n'+HELP,{reply_markup:openKb(env)},fetcher);
 }
 const dl=/^(qq|qs)_([A-Za-z0-9_-]{1,40})$/.exec(payload||'');
 if(dl)return qbDeepLink(env,msg,dl[1],dl[2],fetcher);
 const lg=/^login_([A-Za-z0-9_-]{43})$/.exec(payload||'');
 if(lg)return onLoginStart(env,msg,lg[1],fetcher);
 const m=/^link_([A-Za-z0-9_-]{43})$/.exec(payload||'');
 if(!m){
  const l=await q(db,'SELECT u.display_name FROM telegram_links l JOIN users u ON u.id=l.user_id WHERE l.telegram_user_id=?',tgid).first();
  if(l||String(env.OWNER_TELEGRAM_IDS||'').split(/[\s,]+/).includes(tgid))return panelMessage(env,{...msg,text:'/menu'},fetcher);
  return send(env,chat,'أهلاً بك في <b>فارموسيا</b> 👋\n'+(l?'حسابك مرتبط بـ <b>'+escHtml(l.display_name)+'</b>.':'')+'\n\n'+HELP,{reply_markup:openKb(env)},fetcher);
 }
 const th=await hash(m[1]);
 const t=await q(db,"SELECT t.user_id,u.display_name FROM telegram_link_tokens t JOIN users u ON u.id=t.user_id WHERE t.token_hash=? AND t.used_at IS NULL AND t.expires_at>unixepoch() AND u.status='active'",th).first();
 if(!t)return send(env,chat,'⏳ انتهت صلاحية رابط الربط أو استُخدم من قبل.\nارجع إلى التطبيق واضغط «ربط تيليجرام» مرة أخرى.',{reply_markup:openKb(env)},fetcher);
 const other=await q(db,'SELECT user_id FROM telegram_links WHERE telegram_user_id=?',tgid).first();
 if(other&&other.user_id!==t.user_id)return send(env,chat,'⚠️ حسابك في تيليجرام مرتبط بحساب آخر في فارموسيا.\nأرسل /unlink لفصله أولاً، ثم أعد المحاولة من التطبيق.',{},fetcher);
 const used=await q(db,'UPDATE telegram_link_tokens SET used_at=unixepoch() WHERE token_hash=? AND used_at IS NULL',th).run();
 if(!used.meta||used.meta.changes!==1)return send(env,chat,'⏳ هذا الرابط استُخدم للتو. ارجع إلى التطبيق.',{},fetcher);
 const uname=typeof from.username==='string'&&/^[A-Za-z0-9_]{1,64}$/.test(from.username)?from.username:null,first=typeof from.first_name==='string'?from.first_name.slice(0,128):null;
 await db.batch([q(db,'INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET telegram_user_id=excluded.telegram_user_id,chat_id=excluded.chat_id,username=excluded.username,first_name=excluded.first_name,linked_at=unixepoch(),blocked_at=NULL',t.user_id,tgid,chat,uname,first),
  q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),t.user_id,'telegram_linked','user',t.user_id)]);
 return send(env,chat,'✅ <b>تم ربط حسابك</b>\n\n'+escHtml(t.display_name)+'\nستصلك هنا رموز التحقق وتنبيهات حسابك، ولوحتك: /menu\nيمكنك فصل الربط في أي وقت من التطبيق أو بـ /unlink.',{reply_markup:{inline_keyboard:[[{text:'🏠 لوحتي',callback_data:'m:home'}],[{text:'افتح فارموسيا',web_app:{url:appUrl(env)}}]]}},fetcher);
}
export async function handleUpdate(env,u,fetcher=fetch){
 const db=env.DB;
 await loadBotEmoji(env);
 if(!u||!Number.isSafeInteger(u.update_id))return;
 if(u.inline_query)return onInlineQuery(env,u.inline_query,fetcher);   // idempotent, and fired on every keystroke: no dedupe row
 const fresh=await q(db,'INSERT OR IGNORE INTO telegram_updates(update_id) VALUES (?)',u.update_id).run();
 if(!fresh.meta||fresh.meta.changes!==1)return;
 if(u.update_id%50===0)await q(db,'DELETE FROM telegram_updates WHERE received_at<unixepoch()-259200').run();
 // Inline mode, channel posts and discussion groups: public places, outside the panel language wrapper (inline.mjs speaks the reader's language itself).
 await botInfo(env,fetcher).catch(()=>{});   // applies and verifies the bot's settings (inline, guest mode…) at most every ten minutes
 if(u.chosen_inline_result)return onChosenInline(env,u.chosen_inline_result,fetcher);
 if(u.poll_answer)return onPollAnswer(env,u.poll_answer,fetcher);
 if(u.callback_query&&/^ia:/.test(String(u.callback_query.data||'')))return onInlineReveal(env,u.callback_query,fetcher);
 if(u.guest_message)return onGuestMessage(env,u.guest_message,fetcher);
 if(u.channel_post)return onChannelPost(env,u.channel_post,fetcher);
 if(u.my_chat_member&&u.my_chat_member.chat&&u.my_chat_member.chat.type!=='private')return onBotChatMember(env,u.my_chat_member,fetcher);
 if(u.message&&u.message.is_automatic_forward)return onGroupForward(env,u.message,fetcher);
 // Everything the bot sends in reply speaks this reader's language (see botlang.mjs).
 const from=u.callback_query?.from||u.message?.from;
 if(from&&from.id)fetcher=langFetch(fetcher,await botLang(db,String(from.id),from.language_code));
 const cm=u.my_chat_member;
 if(cm&&cm.chat&&cm.chat.type==='private'&&cm.new_chat_member){
  const st=cm.new_chat_member.status;
  await q(db,'UPDATE telegram_links SET blocked_at='+(st==='kicked'?'unixepoch()':'NULL')+' WHERE telegram_user_id=?',String(cm.from.id)).run();
  return;
 }
 if(u.callback_query&&/^ai:/.test(String(u.callback_query.data||'')))return onAiCallback(env,u.callback_query,fetcher);
 if(u.callback_query&&/^([mtwoq]|er):/.test(String(u.callback_query.data||'')))return panelCallback(env,u.callback_query,fetcher);
 if(u.callback_query)return onCallback(env,u.callback_query,fetcher);
 const msg=u.message;
 if(msg&&msg.chat&&msg.chat.type==='private'&&msg.from&&!msg.from.is_bot&&msg.contact)return onContact(env,msg,fetcher);
 if(msg&&msg.chat&&msg.chat.type==='private'&&msg.from&&!msg.from.is_bot&&(msg.document||msg.photo))return panelMessage(env,msg,fetcher);
 if(!msg||!msg.chat||msg.chat.type!=='private'||!msg.from||msg.from.is_bot||typeof msg.text!=='string')return;
 const [cmd,arg]=msg.text.trim().split(/\s+/,2),c=cmd.replace(/@\w+$/,'').toLowerCase(),chat=String(msg.chat.id),tgid=String(msg.from.id);
 if(c==='/start')return onStart(env,msg,arg,fetcher);
 if(c==='/status'){
  const l=await q(db,'SELECT u.display_name,l.linked_at FROM telegram_links l JOIN users u ON u.id=l.user_id WHERE l.telegram_user_id=?',tgid).first();
  return send(env,chat,l?'🔗 مرتبط بـ <b>'+escHtml(l.display_name)+'</b> منذ '+new Date(l.linked_at*1000).toISOString().slice(0,10)+'.':'غير مرتبط بعد. اربطه من التطبيق: حسابي ← الحسابات المرتبطة.',{reply_markup:openKb(env)},fetcher);
 }
 if(c==='/unlink'){
  const l=await q(db,'SELECT user_id FROM telegram_links WHERE telegram_user_id=?',tgid).first();
  if(!l)return send(env,chat,'لا يوجد حساب مرتبط.',{},fetcher);
  await db.batch([q(db,'DELETE FROM telegram_links WHERE user_id=?',l.user_id),q(db,'UPDATE telegram_codes SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL',l.user_id),
   q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),l.user_id,'telegram_unlinked','user',l.user_id)]);
  return send(env,chat,'تم فصل حسابك عن تيليجرام. لن تصلك رموز أو تنبيهات هنا بعد الآن.',{},fetcher);
 }
 // Panels: /menu /courses /me /teacher /owner /cancel /help, and plain text (an instructor's reply waiting for it).
 if(PANEL_COMMANDS.includes(c)||!c.startsWith('/'))return panelMessage(env,msg,fetcher);
 return send(env,chat,HELP,{reply_markup:openKb(env)},fetcher);
}

/* ---------- HTTP ---------- */
async function readJson(req,max=4096){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const t=await req.text().catch(()=>null);if(t===null||t.length>max)return null;
 try{const o=JSON.parse(t);return o&&typeof o==='object'&&!Array.isArray(o)?o:null;}catch{return null;}
}
const ERR_STATUS={rate_limited:429,bot_unavailable:503};
export async function telegram(req,env,p,json,{fetcher=fetch,wait}={}){
 const path=new URL(req.url).pathname;
 if(!tgReady(env))return json({error:'telegram_disabled'},503);
 if(path==='/api/telegram/webhook'){
  if(req.method!=='POST')return json({error:'method'},405);
  if(!same(req.headers.get('X-Telegram-Bot-Api-Secret-Token')||'',await webhookSecret(env.TELEGRAM_BOT_TOKEN)))return json({error:'forbidden'},403);
  const u=await readJson(req,65536);if(!u)return json({ok:true});
  const work=handleUpdate(env,u,fetcher).catch(()=>{});
  if(wait)wait(work);else await work;
  return json({ok:true});
 }
 if(path==='/api/telegram/webhook2'){
  const e2=second(env);if(!e2||req.method!=='POST')return json({error:'not_found'},404);
  if(!same(req.headers.get('X-Telegram-Bot-Api-Secret-Token')||'',await webhookSecret(e2.TELEGRAM_BOT_TOKEN)))return json({error:'forbidden'},403);
  const u=await readJson(req,65536),m=u&&u.message;
  if(m&&m.chat&&m.chat.type==='private'&&m.from&&!m.from.is_bot){
   const info=await botInfo(env,fetcher),main=info.ok?info.bot.username:'Pharmoapp';
   const w=send(e2,String(m.chat.id),'👋 أهلاً بك في <b>فارموسيا</b>.\n\nالحساب والدخول ورموز التحقق عبر البوت الرسمي @'+main+'.\nاضغط الزر لفتحه، أو افتح التطبيق مباشرة.',{reply_markup:{inline_keyboard:[[{text:'البوت الرسمي @'+main,url:'https://t.me/'+main}],[{text:'افتح فارموسيا',web_app:{url:appUrl(env)}}]]}},fetcher).catch(()=>{});
   if(wait)wait(w);else await w;
  }
  return json({ok:true});
 }
 if(path==='/api/telegram/info'){
  if(req.method!=='GET')return json({error:'method'},405);
  const i=await botInfo(env,fetcher);return json(i.ok?{enabled:true,bot:i.bot,settings:i.settings?{ok:i.settings.ok,error:i.settings.error}:null,webhook:{ok:i.webhook.ok,pending:i.webhook.pending,guest_updates:i.webhook.guest_updates,has_error:!!i.webhook.last_error,last_error:i.webhook.last_error?i.webhook.last_error.message:null}}:{enabled:false,error:i.error},i.ok?200:503,{'Cache-Control':'no-store'});
 }
 if(!p)return json({error:'unauthenticated'},401);
 if(!allowed(p,['student','instructor','owner','admin','support']))return json({error:'forbidden'},403);
 if(path==='/api/telegram/status'){
  if(req.method!=='GET')return json({error:'method'},405);
  const l=await linkStatus(env.DB,p.id),i=await botInfo(env,fetcher);
  return json({linked:!!l,username:l?.username||null,name:l?.first_name||null,linked_at:l?.linked_at||null,blocked:!!l?.blocked_at,bot:i.ok?i.bot.username:null});
 }
 if(req.method!=='POST')return json({error:'method'},405);
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 if(path==='/api/telegram/link'){const r=await makeLink(env,p.id,fetcher);return r.error?json({error:r.error},r.status):json(r,201);}
 if(path==='/api/telegram/unlink'){
  const l=await q(env.DB,'SELECT chat_id FROM telegram_links WHERE user_id=?',p.id).first();
  if(!l)return json({status:'not_linked'});
  await env.DB.batch([q(env.DB,'DELETE FROM telegram_links WHERE user_id=?',p.id),q(env.DB,'UPDATE telegram_codes SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL',p.id)]);
  await audit(env.DB,p.id,'telegram_unlinked');
  const bye=send(env,l.chat_id,'تم فصل حسابك في فارموسيا عن تيليجرام من داخل التطبيق.',{},fetcher).catch(()=>{});if(wait)wait(bye);else await bye;
  return json({status:'unlinked'});
 }
 if(path==='/api/telegram/code'){const r=await issueTelegramCode(env,p.id,'verify',fetcher);return r.error?json({error:r.error},r.status):json(r,201);}
 if(path==='/api/telegram/verify'){
  const b=await readJson(req);const r=await verifyTelegramCode(env,p.id,'verify',b&&b.code);
  return r.error?json({error:r.error,left:r.left},r.status):json(r);
 }
 return json({error:'not_found'},404);
}
export {ERR_STATUS};

/* ================= Stage T2: passwordless sign-in / sign-up with Telegram ================= */
const LOGIN_TTL=600, SESSION=SESSION_TTL, LOGIN_COOKIE='__Host-pharmosia_tglogin';
const loginCookie=(v,age)=>LOGIN_COOKIE+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
export {deviceLabel};
function iqPhone(raw){
 const d=String(raw||'').replace(/[^0-9]/g,'');
 const local=d.startsWith('964')?d.slice(3):d.startsWith('0')?d.slice(1):null;
 return local&&/^7\d{8,9}$/.test(local)?local:null;
}
const removeKb={remove_keyboard:true};
async function accountFor(db,tgid){
 return q(db,"SELECT u.id,u.display_name FROM telegram_links l JOIN users u ON u.id=l.user_id WHERE l.telegram_user_id=? AND u.status='active'",tgid).first();
}
async function signupOpen(env){return env.REGISTRATION_ENABLED==='true'&&await platformSwitch(env.DB,'student_signup');}
async function onLoginStart(env,msg,token,fetcher){
 const db=env.DB,chat=String(msg.chat.id),tgid=String(msg.from.id);
 const a=await q(db,"SELECT id,device FROM telegram_logins WHERE token_hash=? AND status IN ('pending','contact') AND expires_at>unixepoch() AND (telegram_user_id IS NULL OR telegram_user_id=?)",await hash(token),tgid).first();
 if(!a)return send(env,chat,'⏳ انتهت صلاحية طلب الدخول أو استُخدم.\nارجع إلى فارموسيا واضغط «المتابعة عبر تيليجرام» من جديد.',{reply_markup:removeKb},fetcher);
 const acct=await accountFor(db,tgid);
 if(acct){
  await q(db,"UPDATE telegram_logins SET telegram_user_id=?,status='pending' WHERE id=?",tgid,a.id).run();
  return send(env,chat,'🔐 <b>طلب تسجيل دخول إلى فارموسيا</b>\n\nالحساب: <b>'+escHtml(acct.display_name)+'</b>\nالجهاز: '+escHtml(a.device||'متصفح')+'\n\nاضغط «نعم» فقط إذا كنت أنت من يحاول الدخول الآن.',{reply_markup:{inline_keyboard:[[{text:'✅ نعم، سجّل دخولي',callback_data:'lok:'+a.id}],[{text:'✖️ ليس أنا',callback_data:'lno:'+a.id}]]}},fetcher);
 }
 if(!(await signupOpen(env))){
  await q(db,"UPDATE telegram_logins SET telegram_user_id=?,status='denied' WHERE id=?",tgid,a.id).run();
  return send(env,chat,'التسجيل الجديد متوقف مؤقتاً، ولا يوجد حساب مرتبط بتيليجرام هذا.\nإن كان لديك حساب عبر Google فادخل به ثم اربط تيليجرام من «حسابي». الدعم: @Farmosia',{reply_markup:removeKb},fetcher);
 }
 await q(db,"UPDATE telegram_logins SET telegram_user_id=?,status='contact' WHERE id=?",tgid,a.id).run();
 return send(env,chat,'👋 <b>أهلاً بك في فارموسيا</b>\n\nلإنشاء حسابك برقم هاتفك اضغط الزر في الأسفل «📱 مشاركة رقم هاتفي».\nنستخدم الرقم لحسابك فقط، ولا يظهر للأساتذة أو الطلاب.',{reply_markup:{keyboard:[[{text:'📱 مشاركة رقم هاتفي',request_contact:true}]],resize_keyboard:true,one_time_keyboard:true,is_persistent:false,input_field_placeholder:'اضغط مشاركة رقم هاتفي'}},fetcher);
}
async function onContact(env,msg,fetcher){
 const db=env.DB,chat=String(msg.chat.id),tgid=String(msg.from.id),c=msg.contact;
 if(String(c.user_id||'')!==tgid)return send(env,chat,'شارك رقمك أنت عبر زر «📱 مشاركة رقم هاتفي» فقط.',{},fetcher);
 const a=await q(db,"SELECT id FROM telegram_logins WHERE telegram_user_id=? AND status='contact' AND expires_at>unixepoch() ORDER BY created_at DESC LIMIT 1",tgid).first();
 if(!a)return send(env,chat,'⏳ انتهت مهلة إنشاء الحساب. ارجع إلى فارموسيا وابدأ من جديد.',{reply_markup:removeKb},fetcher);
 const existing=await accountFor(db,tgid);
 if(existing){
  await q(db,"UPDATE telegram_logins SET status='approved',user_id=? WHERE id=? AND status='contact'",existing.id,a.id).run();
  return send(env,chat,'✅ لديك حساب مسبقاً: <b>'+escHtml(existing.display_name)+'</b>. ارجع إلى المتصفح، سيُكمل الدخول تلقائياً.',{reply_markup:removeKb},fetcher);
 }
 if(!(await signupOpen(env))){await q(db,"UPDATE telegram_logins SET status='denied' WHERE id=?",a.id).run();return send(env,chat,'التسجيل الجديد متوقف مؤقتاً. الدعم: @Farmosia',{reply_markup:removeKb},fetcher);}
 const name=[c.first_name,c.last_name].filter(x=>typeof x==='string'&&x.trim()).join(' ').replace(/[\u0000-\u001f]/g,'').trim().slice(0,60)||'طالب فارموسيا';
 const id=crypto.randomUUID(),phone=iqPhone(c.phone_number),from=msg.from;
 const uname=typeof from.username==='string'&&/^[A-Za-z0-9_]{1,64}$/.test(from.username)?from.username:null;
 try{
  await db.batch([q(db,"INSERT INTO users(id,display_name,status) VALUES (?,?,'active')",id,name),
   q(db,"INSERT INTO identities(id,user_id,provider,provider_subject,verified_at) VALUES (?,?,'telegram',?,CURRENT_TIMESTAMP)",crypto.randomUUID(),id,tgid),
   q(db,"INSERT INTO user_roles(user_id,role_code) VALUES (?,'student')",id),
   q(db,'INSERT INTO user_profiles(user_id,phone) VALUES (?,?)',id,phone),
   q(db,'INSERT INTO telegram_links(user_id,telegram_user_id,chat_id,username,first_name) VALUES (?,?,?,?,?)',id,tgid,chat,uname,typeof from.first_name==='string'?from.first_name.slice(0,128):null),
   q(db,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'register_telegram','user',?)",crypto.randomUUID(),id,id),
   q(db,"UPDATE telegram_logins SET status='approved',user_id=?,created_user=1 WHERE id=? AND status='contact'",id,a.id)]);
  try{const {noteSignup}=await import('./notify.mjs');await noteSignup(env,id,'telegram');}catch{}
 }catch{return send(env,chat,'تعذّر إنشاء الحساب الآن. حاول مرة أخرى من التطبيق، أو راسل @Farmosia.',{reply_markup:removeKb},fetcher);}
 await send(env,chat,'✅ <b>تم إنشاء حسابك في فارموسيا</b>\n'+escHtml(name)+(phone?'\nالرقم: +964 '+phone:''),{reply_markup:removeKb},fetcher);
 return send(env,chat,'ارجع الآن إلى المتصفح أو التطبيق، سيُكمل الدخول تلقائياً.\nستصلك هنا رموز التحقق وتنبيهات حسابك.',{reply_markup:openKb(env)},fetcher);
}
async function onCallback(env,cb,fetcher){
 const db=env.DB,m=/^(lok|lno):([0-9a-f-]{36})$/.exec(typeof cb.data==='string'?cb.data:''),tgid=String(cb.from&&cb.from.id);
 const answer=t=>botCall(env,'answerCallbackQuery',{callback_query_id:cb.id,text:t},fetcher);
 const edit=t=>cb.message?botCall(env,'editMessageText',{chat_id:cb.message.chat.id,message_id:cb.message.message_id,text:t,parse_mode:'HTML'},fetcher):null;
 if(!m)return answer('');
 if(m[1]==='lno'){
  await q(db,"UPDATE telegram_logins SET status='denied' WHERE id=? AND telegram_user_id=? AND status='pending'",m[2],tgid).run();
  await answer('تم الرفض');return edit('✖️ رفضت طلب الدخول. لم يُسجَّل دخول أي جهاز.\nإن تكرر هذا ولم تكن أنت، راسل @Farmosia.');
 }
 const acct=await accountFor(db,tgid);
 const r=acct?await q(db,"UPDATE telegram_logins SET status='approved',user_id=? WHERE id=? AND telegram_user_id=? AND status='pending' AND expires_at>unixepoch()",acct.id,m[2],tgid).run():null;
 if(!r||!r.meta||r.meta.changes!==1){await answer('انتهت صلاحية الطلب');return edit('⏳ انتهت صلاحية هذا الطلب. ابدأ من جديد من فارموسيا.');}
 await q(db,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'login_telegram_approved','user',?)",crypto.randomUUID(),acct.id,acct.id).run();
 await answer('تم التأكيد');return edit('✅ <b>تم تأكيد الدخول</b>\nارجع إلى المتصفح، سيُكمل الدخول تلقائياً.');
}
function withCookies(body,status,cookies){
 const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
 for(const c of cookies)h.append('Set-Cookie',c);return new Response(JSON.stringify(body),{status,headers:h});
}
// /api/auth/telegram/start  POST  → {url, expires_in} + cookie
// /api/auth/telegram/poll   POST  → {status:'waiting'|'contact'|'denied'|'expired'|'signed_in', next}
export async function telegramAuth(req,env,{fetcher=fetch}={}){
 const path=new URL(req.url).pathname;
 if(req.method!=='POST')return withCookies({error:'method'},405,[]);
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return withCookies({error:'request_origin_rejected'},403,[]);
 if(!tgReady(env))return withCookies({error:'telegram_disabled'},503,[]);
 const db=env.DB;
 if(path==='/api/auth/telegram/start'){
  const info=await botInfo(env,fetcher);if(!info.ok)return withCookies({error:'bot_unavailable'},503,[]);
  const token=randomToken(),secret=randomToken(),id=crypto.randomUUID();
  await q(db,'INSERT INTO telegram_logins(id,token_hash,browser_hash,device,expires_at) VALUES (?,?,?,?,unixepoch()+?)',id,await hash(token),await hash(secret),deviceLabel(req),LOGIN_TTL).run();
  return withCookies({url:'https://t.me/'+info.bot.username+'?start=login_'+token,bot:info.bot.username,expires_in:LOGIN_TTL},201,[loginCookie(secret,LOGIN_TTL)]);
 }
 // Inside Telegram (Mini App): the signed launch data proves the Telegram account; a linked account signs in at once.
 if(path==='/api/auth/telegram/webapp'){
  const t=await req.text().catch(()=>'');let b=null;try{b=t.length<=12288?JSON.parse(t):null;}catch{b=null;}
  const proof=await verifyMiniAppInitData(b&&b.init_data,env.TELEGRAM_BOT_TOKEN,{maxAge:300});
  if(!proof)return withCookies({error:'invalid_proof'},403,[]);
  const acct=await accountFor(db,proof.telegramUserId);
  if(!acct)return withCookies({status:'not_linked'},200,[]);
  try{await q(db,"INSERT INTO telegram_logins(id,token_hash,browser_hash,status,telegram_user_id,user_id,device,expires_at) VALUES (?,?,?,'consumed',?,?,?,unixepoch()+300)",crypto.randomUUID(),'webapp:'+proof.replayKey,'webapp:'+randomToken(),proof.telegramUserId,acct.id,'Telegram Mini App').run();}
  catch{return withCookies({error:'replayed'},409,[]);}
  const {token,statements:st}=await openSession(db,acct.id,req,{device:'Telegram Mini App'});
  st.push(q(db,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'login_telegram_webapp','user',?)",crypto.randomUUID(),acct.id,acct.id));
  await db.batch(st);
  return withCookies({status:'signed_in',next:'/app/index.html#home'},200,[sessionCookie(token,SESSION)]);
 }
 // Inside Telegram the web view's cookies are shared by every Telegram account on the phone. When the Mini App opens,
 // the signed launch data says which Telegram account this is; a Pharmosia session that belongs to someone else
 // (linked to another Telegram account, or this Telegram account is linked to another Pharmosia account) is closed.
 if(path==='/api/auth/telegram/check'){
  const t=await req.text().catch(()=>'');let b=null;try{b=t.length<=12288?JSON.parse(t):null;}catch{b=null;}
  const proof=await verifyMiniAppInitData(b&&b.init_data,env.TELEGRAM_BOT_TOKEN,{maxAge:300});
  if(!proof)return withCookies({status:'unverified'},200,[]);
  const tok=cookie(req,'__Host-pharmosia_session'),mine=await accountFor(db,proof.telegramUserId);
  if(!tokenFormat(tok))return withCookies({status:mine?'can_sign_in':'no_session'},200,[]);
  const th=await hash(tok),s=await q(db,"SELECT s.user_id,(SELECT telegram_user_id FROM telegram_links l WHERE l.user_id=s.user_id) AS tg FROM sessions s WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch()",th).first();
  if(!s)return withCookies({status:mine?'can_sign_in':'no_session'},200,[]);
  const other=(s.tg&&s.tg!==proof.telegramUserId)||(mine&&mine.id!==s.user_id);
  if(!other)return withCookies({status:'ok'},200,[]);
  await db.batch([q(db,'UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=? AND revoked_at IS NULL',th),
   q(db,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'session_closed_other_telegram','user',?)",crypto.randomUUID(),s.user_id,s.user_id)]);
  return withCookies({status:'signed_out',can_sign_in:!!mine},200,[sessionCookie('',0)]);
 }
 if(path==='/api/auth/telegram/poll'){
  const secret=cookie(req,LOGIN_COOKIE);if(!tokenFormat(secret))return withCookies({status:'expired'},410,[]);
  const bh=await hash(secret);
  const a=await q(db,'SELECT id,status,expires_at>unixepoch() AS live,created_user FROM telegram_logins WHERE browser_hash=?',bh).first();
  if(!a||!a.live||a.status==='consumed')return withCookies({status:'expired'},410,[loginCookie('',0)]);
  if(a.status==='denied')return withCookies({status:'denied'},200,[loginCookie('',0)]);
  if(a.status!=='approved')return withCookies({status:a.status==='contact'?'contact':'waiting'},200,[]);
  const won=await q(db,"UPDATE telegram_logins SET status='consumed' WHERE id=? AND status='approved' AND expires_at>unixepoch() RETURNING user_id",a.id).first();
  if(!won)return withCookies({status:'expired'},410,[loginCookie('',0)]);
  const u=await q(db,"SELECT id FROM users WHERE id=? AND status='active'",won.user_id).first();
  if(!u)return withCookies({status:'denied'},200,[loginCookie('',0)]);
  const {token,statements:st}=await openSession(db,u.id,req);
  await db.batch(st);
  return withCookies({status:'signed_in',new_account:a.created_user===1,next:'/app/index.html#home'},200,[sessionCookie(token,SESSION),loginCookie('',0)]);
 }
 return withCookies({error:'not_found'},404,[]);
}
