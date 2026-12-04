// Phase 2, batch 6 — monitoring. Browser/app errors are recorded (no personal data), and once a day the owners get
// a short summary through the bot: new accounts, active sessions, errors, files stored.
import {deviceLabel} from './sessions.mjs';
import {tgReady,botCall} from './telegram.mjs';
import {langFetch} from './botlang.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const clip=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/https?:\/\/[^\s)]+/g,u=>{try{const x=new URL(u);return x.pathname.split('/').pop()||x.host}catch{return 'url'}}).slice(0,n).trim():null;
export async function clientError(req,env,json){
 if(req.method!=='POST')return json({error:'method'},405);
 const ip=req.headers.get('CF-Connecting-IP')||'none';
 if(env.AUTH_RATE_LIMIT&&!(await env.AUTH_RATE_LIMIT.limit({key:'clienterr:'+ip})).success)return json({ok:true},202);
 let b=null;try{const t=await req.text();b=t.length<=4096?JSON.parse(t):null}catch{b=null}
 const msg=clip(b&&b.message,300);if(!msg)return json({error:'invalid_input'},400);
 if(/^Script error\.?$/.test(msg)&&!/[a-z]/i.test(String(b.source||'').replace(/:0$/,'')))return json({ok:true},202);   // another site's script (Telegram web view): no detail to act on
 const page=typeof b.page==='string'?(/^#?([a-z]{1,30})/i.exec(b.page)||[])[1]||null:null;   // the page name only, never an id after it
 await q(env.DB,'INSERT INTO client_errors(page,message,source,app,device) VALUES (?,?,?,?,?)',page,msg,clip(b.source,120),clip(b.app,40),deviceLabel(req).replace(/ — .*$/,'')).run();
 return json({ok:true},202);
}
export async function dailyDigest(env){
 const db=env.DB;
 await q(db,'DELETE FROM client_errors WHERE at<unixepoch()-30*86400').run();
 if(!tgReady(env))return 0;
 const s=await q(db,"SELECT (SELECT count(*) FROM users WHERE created_at>=datetime('now','-1 day')) AS signups,(SELECT count(*) FROM users WHERE status='active') AS users,(SELECT count(DISTINCT user_id) FROM sessions WHERE revoked_at IS NULL AND expires_at>unixepoch() AND COALESCE(last_seen,created_at)>unixepoch()-86400) AS active,(SELECT count(*) FROM client_errors WHERE at>unixepoch()-86400) AS errors,(SELECT count(*) FROM lesson_files) AS files,(SELECT COALESCE(sum(size),0) FROM lesson_files) AS bytes,(SELECT count(*) FROM instructor_applications WHERE status='pending') AS apps,(SELECT count(*) FROM courses WHERE status='review') AS reviews").first();
 const top=s.errors?(await q(db,'SELECT message,count(*) AS n FROM client_errors WHERE at>unixepoch()-86400 GROUP BY message ORDER BY n DESC LIMIT 3').all()).results:[];
 const owners=(await q(db,"SELECT DISTINCT l.chat_id,u.locale FROM telegram_links l JOIN users u ON u.id=l.user_id JOIN user_roles r ON r.user_id=l.user_id AND r.role_code IN ('owner','admin') WHERE l.blocked_at IS NULL").all()).results;
 if(!owners.length)return 0;
 const mb=(s.bytes/1048576).toFixed(1);
 const text='📊 <b>ملخص فارموسيا اليومي</b>\n'+
  'حسابات جديدة: '+s.signups+' · المجموع: '+s.users+'\n'+
  'نشطون آخر ٢٤ ساعة: '+s.active+'\n'+
  'طلبات أساتذة بانتظارك: '+s.apps+' · كورسات للمراجعة: '+s.reviews+'\n'+
  'ملفات الدروس: '+s.files+' ('+mb+' MB من 1024 MB مجاناً)\n'+
  (s.errors?'⚠️ أخطاء عند المستخدمين: '+s.errors+'\n'+top.map(t=>'• '+String(t.message).replace(/[<>&]/g,'').slice(0,80)+' ×'+t.n).join('\n'):'✅ لا أخطاء عند المستخدمين');
 let n=0;for(const o of owners){const r=await botCall(env,'sendMessage',{chat_id:o.chat_id,text,parse_mode:'HTML'},langFetch(fetch,o.locale));if(r.ok)n++;}
 return n;
}
