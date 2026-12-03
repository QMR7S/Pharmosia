// Phase 3: Google sign-in for the Android app. Google refuses its sign-in page inside an embedded WebView, so the app
// opens it in a Custom Tab (the phone's browser) and gets the result back through a one-time code:
//   1. The app keeps a random verifier and opens GET /api/auth/google/app?c=SHA-256(verifier) in the Custom Tab.
//      That browser gets the usual state cookie, so the normal callback checks still apply.
//   2. The callback opens NO session in that browser. It stores a 2-minute, single-use code bound to the challenge
//      and sends the browser back to the app (intent://auth?code=…, package-locked to the app).
//   3. Inside the app, POST /api/auth/app/claim {code, verifier} opens the session in the app's own WebView.
// A link sent by someone else can't be used to take over an account: the code lands only on the device that finished
// sign-in, and it is useless without the verifier that never left the app that started it.
import {epoch,hash,randomToken,tokenFormat,sameOrigin,sessionCookie,stateCookie} from './security.mjs';
import {openSession,SESSION_TTL} from './sessions.mjs';
export const APP_ID='com.pharmosia.app', HANDOFF_TTL=120;
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
// Called by the Google callback once the person is known: a one-time code for the app that asked.
export async function appHandoff(db,userId,challenge){
 const code=randomToken(),now=epoch();
 await db.batch([q(db,'DELETE FROM app_handoffs WHERE expires_at<=?',now),q(db,'INSERT INTO app_handoffs(code_hash,user_id,challenge,expires_at) VALUES (?,?,?,?)',await hash(code),userId,challenge,now+HANDOFF_TTL)]);
 return code;
}
const escAttr=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
// The page the Custom Tab lands on. It hands over to the app at once; the button is there for browsers that wait for a tap.
export function appReturn(env,{code=null,error=null}={},cookies=[]){
 const query=code?'code='+code:'error='+(/^[a-z_]{1,40}$/.test(error||'')?error:'login');
 const fallback=env.PUBLIC_ORIGIN+'/app/auth.html'+(code?'':'?error='+(error==='closed'?'closed':'login'));
 const intent='intent://auth?'+query+'#Intent;scheme=pharmosia;package='+APP_ID+';S.browser_fallback_url='+encodeURIComponent(fallback)+';end';
 const n=randomToken(),ok=!!code;
 const html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>فارموسيا</title>'+
  '<style nonce="'+n+'">html,body{margin:0;height:100%;background:#081522;color:#F4F7FA;font:16px/1.6 system-ui,sans-serif}main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;text-align:center;box-sizing:border-box}h1{font-size:20px;margin:0}p{margin:0;color:#A9BCCB}a{display:inline-block;margin-top:10px;padding:14px 28px;border-radius:999px;background:#2BD4B4;color:#06202A;font-weight:700;text-decoration:none}</style></head><body><main>'+
  '<h1>'+(ok?'تم التحقق من حسابك':'لم يكتمل تسجيل الدخول')+'</h1><p>'+(ok?'نعيدك الآن إلى تطبيق فارموسيا…':(error==='closed'?'التسجيل مغلق حالياً.':'حاول مرة أخرى من التطبيق.'))+'</p>'+
  '<a id="go" href="'+escAttr(intent)+'">العودة إلى التطبيق</a></main>'+
  '<script nonce="'+n+'">location.replace(document.getElementById("go").href)</script></body></html>';
 const h=new Headers({'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; style-src 'nonce-"+n+"'; script-src 'nonce-"+n+"'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
 for(const c of [stateCookie('',0),...cookies])h.append('Set-Cookie',c);
 return new Response(html,{status:200,headers:h});
}
// Step 3: the app's WebView trades the code (+ its verifier) for a session of its own.
export async function appClaim(req,env,json){
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 let b=null;try{b=await req.json()}catch{b=null}
 const code=b&&b.code,verifier=b&&b.verifier;
 if(!tokenFormat(code)||!tokenFormat(verifier))return json({error:'invalid_request'},400);
 const row=await q(env.DB,'DELETE FROM app_handoffs WHERE code_hash=? AND expires_at>? RETURNING user_id,challenge',await hash(code),epoch()).first();
 if(!row)return json({error:'code_expired'},400);
 if(await hash(verifier)!==row.challenge)return json({error:'code_mismatch'},403);   // the code is spent either way
 const u=await q(env.DB,'SELECT status FROM users WHERE id=?',row.user_id).first();
 if(!u||u.status!=='active')return json({error:'login'},403);
 const {token,statements}=await openSession(env.DB,row.user_id,req);
 await env.DB.batch(statements);
 return json({ok:true},200,{'Set-Cookie':sessionCookie(token,SESSION_TTL)});
}
