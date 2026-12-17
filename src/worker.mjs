import {codes,activeLicense} from './codes.mjs';
import {candidateHandler,isCandidatePath} from './candidate-routes.mjs';
import {scheduledIntegrity} from './stream-multipart-scheduler.mjs';
import {staffEnroll} from './staff.mjs';
import {previewControlAsset} from './preview-control-assets.mjs';
import {support} from './support.mjs';
import {adminMfa} from './admin-mfa.mjs';
import {control} from './control.mjs';
import {studio} from './studio.mjs';
import {learn} from './learn.mjs';
import {account,finalizeDueDeletions} from './account.mjs';
import {lecture} from './lecture.mjs';
import {engage} from './engage.mjs';
import {platformPublic,platformSwitch} from './platform.mjs';
import {assistant} from './assistant.mjs';
import {telegram,telegramAuth,botInfo} from './telegram.mjs';
import {openSession,SESSION_TTL} from './sessions.mjs';
import {notePre,noteAfter,noteSignup} from './notify.mjs';
import {clientError,dailyDigest} from './monitor.mjs';
import {appHandoff,appReturn,appClaim} from './appauth.mjs';
import {social,image} from './social.mjs';
import {watch} from './watch.mjs';
import {tgMini} from './tgmini.mjs';
import {qbank} from './qbank.mjs';
import {eveningRun,NUDGE_CRON} from './nudges.mjs';
import {epoch,randomToken,hash,cookie,sessionCookie,stateCookie,nextCookie,tokenFormat,sameOrigin,allowed,verifyGoogleToken,previewAllowed,previewIdentityBound,fetchNoRedirect} from './security.mjs';
const ATTEMPT=300;
const headers={'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{...headers,...extra}});
function redirect(location,cookies=[]){const h=new Headers({...headers,Location:location});for(const c of cookies)h.append('Set-Cookie',c);return new Response(null,{status:303,headers:h})}
const query=(db,sql,...params)=>db.prepare(sql).bind(...params);
const authReady=env=>env.AUTH_ENABLED==='true'&&!!env.DB&&!!env.GOOGLE_CLIENT_ID&&!!env.GOOGLE_CLIENT_SECRET&&!!env.PUBLIC_ORIGIN&&!!env.AUTH_RATE_LIMIT&&(env.PREVIEW_MODE!=='true'||!!env.PREVIEW_TEST_EMAIL);
async function principal(req,db){
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return null;
 const rows=await query(db,'SELECT u.id,u.display_name,u.locale,u.status,r.role_code FROM sessions s JOIN users u ON u.id=s.user_id LEFT JOIN user_roles r ON r.user_id=u.id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status=\'active\'',await hash(token),epoch()).all();
 if(!rows.results.length)return null;const p=rows.results[0];return {id:p.id,display_name:p.display_name,locale:p.locale,status:p.status,roles:rows.results.map(r=>r.role_code).filter(Boolean)};
}
async function start(req,env,appChallenge=null){
 // The Android app opens this as a plain GET in the phone's browser (?c=challenge); the web app POSTs it from its own page.
 if(!appChallenge&&!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const state=randomToken(),verifier=randomToken(),nonce=randomToken(),now=epoch();
 // Cap cleanup work and require edge rate limiting before production.
 await query(env.DB,'DELETE FROM oauth_attempts WHERE state_hash IN (SELECT state_hash FROM oauth_attempts WHERE expires_at<=? LIMIT 100)',now).run();
 await query(env.DB,'INSERT INTO oauth_attempts(state_hash,verifier,nonce,expires_at,app_challenge) VALUES (?,?,?,?,?)',await hash(state),verifier,nonce,now+ATTEMPT,appChallenge).run();
 const p=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.PUBLIC_ORIGIN+'/api/auth/google/callback',response_type:'code',scope:env.PREVIEW_MODE==='true'?'openid profile email':'openid profile',state,nonce,code_challenge:await hash(verifier),code_challenge_method:'S256',access_type:'online'});
 p.set('prompt','select_account');   // always let people pick which Google account (e.g. after a refused one)
 const authorizationUrl='https://accounts.google.com/o/oauth2/v2/auth?'+p;
 if(appChallenge)return redirect(authorizationUrl,[stateCookie(state,ATTEMPT)]);
 const toApp=req.headers.get('X-Pharmosia-Next')==='app';
 if(req.headers.get('X-Pharmosia-Auth')==='start'){const h=new Headers({...headers});h.append('Set-Cookie',stateCookie(state,ATTEMPT));if(toApp)h.append('Set-Cookie',nextCookie('app',ATTEMPT));return new Response(JSON.stringify({authorizationUrl}),{status:200,headers:h})}
 return redirect(authorizationUrl,toApp?[stateCookie(state,ATTEMPT),nextCookie('app',ATTEMPT)]:[stateCookie(state,ATTEMPT)]);
}
// The new /app/ interface asks (via a short-lived cookie set at start) to land back on /app/; the classic /account/ pages stay the default.
const toApp=req=>cookie(req,'__Host-pharmosia_next')==='app';
const landing=req=>toApp(req)?'/app/auth.html':'/account/';
const clearing=req=>toApp(req)?[stateCookie('',0),nextCookie('',0)]:[stateCookie('',0)];
function callbackFailure(req,env,reason){return redirect(landing(req)+'?error='+(env.PREVIEW_MODE==='true'?reason:'login'),clearing(req))}
async function callback(req,env,url,ctxRef){
 const state=url.searchParams.get('state'),code=url.searchParams.get('code');
 const providerError=url.searchParams.get('error');
 if(providerError)return callbackFailure(req,env,providerError==='access_denied'?'google_access_denied': 'google_authorization_error');
 if(!tokenFormat(state))return callbackFailure(req,env,'state_invalid');
 const storedState=cookie(req,'__Host-pharmosia_oauth');
 if(!storedState)return callbackFailure(req,env,'state_cookie_missing');
 if(state!==storedState)return callbackFailure(req,env,'state_mismatch');
 if(!code||code.length>4096)return callbackFailure(req,env,'code_missing');
 const attempt=await query(env.DB,'DELETE FROM oauth_attempts WHERE state_hash=? AND expires_at>? RETURNING verifier,nonce,app_challenge',await hash(state),epoch()).first();
 if(!attempt)return callbackFailure(req,env,'state_expired_or_used');
 // From here on, an attempt the Android app started is answered with a hand-back page instead of a session in this browser.
 const fromApp=tokenFormat(attempt.app_challenge);
 const fail=reason=>fromApp?appReturn(env,{error:reason==='closed'?'closed':'login'}):callbackFailure(req,env,reason);
 let stage='google_exchange';
 try{
 const tokenRes=await fetchNoRedirect('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},signal:AbortSignal.timeout(12000),body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code,code_verifier:attempt.verifier,redirect_uri:env.PUBLIC_ORIGIN+'/api/auth/google/callback',grant_type:'authorization_code'})});
 if(!tokenRes.ok){const error=await tokenRes.json().catch(()=>({}));const known=['invalid_client','invalid_grant','redirect_uri_mismatch','unauthorized_client','invalid_request'];return fail(known.includes(error.error)?'google_'+error.error:'google_exchange_failed')}const data=await tokenRes.json();
 stage='identity_verification';
 const identity=await verifyGoogleToken(data.id_token,{clientId:env.GOOGLE_CLIENT_ID,nonce:attempt.nonce});
 if(env.PREVIEW_MODE==='true'&&!previewAllowed(identity,env.PREVIEW_TEST_EMAIL,env.PREVIEW_ADDITIONAL_TEST_EMAILS))return fail('account_not_allowed');
 stage='database_user';
 let user=await query(env.DB,"SELECT u.id,u.status FROM identities i JOIN users u ON u.id=i.user_id WHERE i.provider='google' AND i.provider_subject=? AND i.verified_at IS NOT NULL",identity.subject).first();
 if(env.PREVIEW_MODE==='true'&&!previewIdentityBound(identity,env.PREVIEW_TEST_EMAIL,user?.id??null,env.OWNER_BOOTSTRAP_USER_ID))return fail('account_not_allowed');
 if(!user){
  if(env.REGISTRATION_ENABLED!=='true'&&env.PREVIEW_MODE!=='true')return fail('closed');
  if(!(await platformSwitch(env.DB,'student_signup')))return fail('closed');   // owner switch in Control
  const id=crypto.randomUUID();
  await env.DB.batch([query(env.DB,"INSERT INTO users(id,display_name,status) VALUES (?,?,'active')",id,identity.name||'Student'),query(env.DB,"INSERT INTO identities(id,user_id,provider,provider_subject,verified_at) VALUES (?,?,'google',?,CURRENT_TIMESTAMP)",crypto.randomUUID(),id,identity.subject),query(env.DB,"INSERT INTO user_roles(user_id,role_code) VALUES (?,'student')",id),query(env.DB,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'register','user',?)",crypto.randomUUID(),id,id)]);
  user={id,status:'active'};
  if(ctxRef&&ctxRef.waitUntil)ctxRef.waitUntil(noteSignup(env,id,'google').catch(()=>{}));
 }
 if(user.status!=='active')return fail('login');
 if(fromApp)return appReturn(env,{code:await appHandoff(env.DB,user.id,attempt.app_challenge)});
 stage='database_session';
 const {token,statements}=await openSession(env.DB,user.id,req);
 await env.DB.batch(statements);
 return redirect(toApp(req)?'/app/index.html#home':'/account/',clearing(req).concat([sessionCookie(token,SESSION_TTL)]));
 }catch{return fail(stage)}
}
export const ACCOUNT_DELETION_CRON='23 2 * * *';
export default {async scheduled(controller,env){if(controller?.cron===ACCOUNT_DELETION_CRON){if(env.ACCOUNT_DELETION_ENABLED==='true')await finalizeDueDeletions(env.DB,'schedule').catch(()=>{});await dailyDigest(env).catch(()=>{});return}if(controller?.cron===NUDGE_CRON){await eveningRun(env).catch(()=>{});await botInfo(env).catch(()=>{});return}await scheduledIntegrity(controller,env);},async fetch(req,env,ctx){
 // Phase 2, batch 5: after a successful action, the people it concerns are told through the bot (never blocks the answer)
 let pre=null;try{pre=env.DB&&env.TELEGRAM_BOT_TOKEN?await notePre(req,()=>principal(req,env.DB)):null}catch{pre=null}
 const res=await route(req,env,ctx);
 if(pre&&res&&res.status>=200&&res.status<300){const w=noteAfter(env,pre).catch(()=>{});if(ctx&&ctx.waitUntil)ctx.waitUntil(w);}
 return res;
}};
async function route(req,env,ctx){
 const url=new URL(req.url);
 if(url.pathname!=='/api'&&!url.pathname.startsWith('/api/')){if(env.PREVIEW_MODE==='true'){const asset=previewControlAsset(req,{fallback:!env.ASSETS||typeof env.ASSETS.fetch!=='function'});if(asset)return asset;}if(!env.ASSETS||typeof env.ASSETS.fetch!=='function')return json({error:'assets_unavailable'},503);return env.ASSETS.fetch(req);}
 if(url.pathname==='/api/health'&&req.method==='GET')return json({service:'pharmosia',version:'0.29.0',authentication:authReady(env)?'configured':'disabled',registration:env.REGISTRATION_ENABLED==='true'&&!!env.DB&&await platformSwitch(env.DB,'student_signup')?'open':'closed',telegram:!!env.TELEGRAM_BOT_TOKEN});
 if(!authReady(env))return json({error:'authentication_unavailable'},503);
 if(url.origin!==env.PUBLIC_ORIGIN)return json({error:'host_origin_rejected'},403);
 try{
  if(url.pathname.startsWith('/api/auth/')){const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);const limit=await env.AUTH_RATE_LIMIT.limit({key:ip});if(!limit.success)return json({error:'rate_limited'},429,{'Retry-After':'60'});}
  if(env.PREVIEW_MODE==='true'&&(url.pathname==='/api/studio/access'||(url.pathname.startsWith('/api/control/')&&env.CONTROL_ENABLED!=='true')))return json({error:'forbidden'},403);
  if(url.pathname.startsWith('/api/auth/telegram/'))return await telegramAuth(req,env);
  if(url.pathname==='/api/auth/google/start'&&req.method==='POST')return await start(req,env);
  if(url.pathname==='/api/auth/google/callback'&&req.method==='GET')return await callback(req,env,url,ctx);
  if(url.pathname==='/api/auth/google/app'&&req.method==='GET'){const c=url.searchParams.get('c');if(!tokenFormat(c))return json({error:'invalid_request'},400);return await start(req,env,c);}
  if(url.pathname==='/api/auth/app/claim'&&req.method==='POST')return await appClaim(req,env,json);
  if(url.pathname==='/api/auth/logout'&&req.method==='POST'){
   if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
   const token=cookie(req,'__Host-pharmosia_session');if(tokenFormat(token))await query(env.DB,'UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',epoch(),await hash(token)).run();
   if(req.headers.get('X-Pharmosia-Next')==='app')return json({ok:true},200,{'Set-Cookie':sessionCookie('',0)});
   return redirect('/account/',[sessionCookie('',0)]);
  }
  // Preview-only candidate dispatch, disabled unless both master and feature route flags are explicit.
  const candidate=candidateHandler(url.pathname,env);if(candidate)return await candidate(req,env,await principal(req,env.DB));
  if(isCandidatePath(url.pathname))return json({error:'not_found'},404);
  if(url.pathname.startsWith('/api/codes/'))return await codes(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/staff/'))return await staffEnroll(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/admin-mfa/'))return await adminMfa(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/support/'))return await support(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/control/'))return await control(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/studio/')&&url.pathname!=='/api/studio/access')return await studio(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/learn/'))return await learn(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/account/'))return await account(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/lecture/'))return await lecture(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/qbank/'))return await qbank(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/engage/'))return await engage(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/tg/'))return await tgMini(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/watch/'))return await watch(req,env,url.pathname==='/api/watch/link'?await principal(req,env.DB):null,json);
  if(url.pathname.startsWith('/api/social/'))return await social(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/img/'))return await image(req,env,await principal(req,env.DB),json);
  if(url.pathname.startsWith('/api/assistant/'))return await assistant(req,env,await principal(req,env.DB),json);
  if(url.pathname==='/api/log/error')return await clientError(req,env,json);
  if(url.pathname.startsWith('/api/telegram/'))return await telegram(req,env,url.pathname==='/api/telegram/webhook'||url.pathname==='/api/telegram/info'?null:await principal(req,env.DB),json,{wait:ctx&&ctx.waitUntil?x=>ctx.waitUntil(x):undefined});
  if(url.pathname.startsWith('/api/platform/'))return await platformPublic(req,env,await principal(req,env.DB),json);
  if(['/api/me','/api/studio/access'].includes(url.pathname)&&req.method==='GET'){
   const p=await principal(req,env.DB);if(!p)return json({error:'unauthenticated'},401);
   if(url.pathname==='/api/studio/access'){
    if(!allowed(p,['instructor']))return json({error:'forbidden'},403);
    const profile=await query(env.DB,"SELECT user_id FROM instructor_profiles WHERE user_id=? AND verification_status='approved'",p.id).first();
    if(!profile)return json({error:'instructor_not_approved'},403);
    if(!await activeLicense(env.DB,p.id))return json({error:'instructor_license_required'},403);
   }
   if(url.pathname==='/api/me'){const th=await hash(cookie(req,'__Host-pharmosia_session'));const touch=query(env.DB,'UPDATE sessions SET last_seen=unixepoch() WHERE token_hash=? AND (last_seen IS NULL OR last_seen<unixepoch()-3600)',th).run().catch(()=>{});if(ctx&&ctx.waitUntil)ctx.waitUntil(touch);else await touch;}
   return json({user:p});
  }
  return json({error:'not_found'},404);
 }catch{return json({error:'temporarily_unavailable'},503)}
}
