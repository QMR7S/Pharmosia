import {codes,activeLicense} from './codes.mjs';
import {candidateHandler,isCandidatePath} from './candidate-routes.mjs';
import {scheduledIntegrity} from './stream-multipart-scheduler.mjs';
import {staffEnroll} from './staff.mjs';
import {previewControlAsset} from './preview-control-assets.mjs';
import {isPrismPublicPath,prismPublicResponse} from './prism-public.mjs';
import {support} from './support.mjs';
import {adminMfa} from './admin-mfa.mjs';
import {control} from './control.mjs';
import {studio} from './studio.mjs';
import {learn} from './learn.mjs';
import {epoch,randomToken,hash,cookie,sessionCookie,stateCookie,tokenFormat,sameOrigin,allowed,verifyGoogleToken,previewAllowed,previewIdentityBound,fetchNoRedirect} from './security.mjs';
const SESSION=12*3600, ATTEMPT=300;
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
const entryName='__Host-pharmosia_entry';
const entryCookie=(value,age)=>entryName+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const entryModes=['login','student','doctor'];
function appEntry(req,state){
 const value=cookie(req,entryName);
 if(!value)return null;
 const [boundState,mode]=value.split('.');
 return tokenFormat(boundState)&&(!state||state===boundState)&&entryModes.includes(mode)?mode:null;
}
const returnPath=entry=>entry?'/app/':'/account/';
async function start(req,env){
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const state=randomToken(),verifier=randomToken(),nonce=randomToken(),now=epoch();
 // Cap cleanup work and require edge rate limiting before production.
 await query(env.DB,'DELETE FROM oauth_attempts WHERE state_hash IN (SELECT state_hash FROM oauth_attempts WHERE expires_at<=? LIMIT 100)',now).run();
 await query(env.DB,'INSERT INTO oauth_attempts(state_hash,verifier,nonce,expires_at) VALUES (?,?,?,?)',await hash(state),verifier,nonce,now+ATTEMPT).run();
 const p=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:env.PUBLIC_ORIGIN+'/api/auth/google/callback',response_type:'code',scope:env.PREVIEW_MODE==='true'?'openid profile email':'openid profile',state,nonce,code_challenge:await hash(verifier),code_challenge_method:'S256',access_type:'online'});
 if(env.PREVIEW_MODE==='true')p.set('prompt','select_account');
 const authorizationUrl='https://accounts.google.com/o/oauth2/v2/auth?'+p;
 const entry=req.headers.get('X-Pharmosia-Entry');
 const cookies=[stateCookie(state,ATTEMPT)];
 if(entryModes.includes(entry))cookies.push(entryCookie(state+'.'+entry,ATTEMPT));
 else if(cookie(req,entryName))cookies.push(entryCookie('',0));
 if(req.headers.get('X-Pharmosia-Auth')==='start'){
  const response=json({authorizationUrl});
  for(const c of cookies)response.headers.append('Set-Cookie',c);
  return response;
 }
 return redirect(authorizationUrl,cookies);
}
function callbackFailure(env,reason,entry){
 const params=new URLSearchParams({error:env.PREVIEW_MODE==='true'||reason==='signup_required'?reason:'login'});
 const cookies=[stateCookie('',0)];
 if(entry){
  cookies.push(entryCookie('',0));
  if(entry!=='login'){params.set('view','signup');params.set('role',entry);}
 }
 return redirect(returnPath(entry)+'?'+params,cookies);
}
async function callback(req,env,url){
 const state=url.searchParams.get('state'),code=url.searchParams.get('code');
 const entry=appEntry(req,state);
 const fail=reason=>callbackFailure(env,reason,entry);
 const providerError=url.searchParams.get('error');
 if(providerError)return fail(providerError==='access_denied'?'google_access_denied': 'google_authorization_error');
 if(!tokenFormat(state))return fail('state_invalid');
 const storedState=cookie(req,'__Host-pharmosia_oauth');
 if(!storedState)return fail('state_cookie_missing');
 if(state!==storedState)return fail('state_mismatch');
 if(!code||code.length>4096)return fail('code_missing');
 const attempt=await query(env.DB,'DELETE FROM oauth_attempts WHERE state_hash=? AND expires_at>? RETURNING verifier,nonce',await hash(state),epoch()).first();
 if(!attempt)return fail('state_expired_or_used');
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
  if(entry==='login')return fail('signup_required');
  if(env.REGISTRATION_ENABLED!=='true'&&env.PREVIEW_MODE!=='true')return fail('closed');
  const id=crypto.randomUUID();
  await env.DB.batch([query(env.DB,"INSERT INTO users(id,display_name,status) VALUES (?,?,'active')",id,identity.name||'Student'),query(env.DB,"INSERT INTO identities(id,user_id,provider,provider_subject,verified_at) VALUES (?,?,'google',?,CURRENT_TIMESTAMP)",crypto.randomUUID(),id,identity.subject),query(env.DB,"INSERT INTO user_roles(user_id,role_code) VALUES (?,'student')",id),query(env.DB,"INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,'register','user',?)",crypto.randomUUID(),id,id)]);
  user={id,status:'active'};
 }
 if(user.status!=='active')return fail('login');
 stage='database_session';
 const token=randomToken(),now=epoch();const old=cookie(req,'__Host-pharmosia_session');
 const statements=[query(env.DB,'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at) VALUES (?,?,?,?,?)',await hash(token),user.id,now,now+SESSION,now)];
 if(tokenFormat(old))statements.push(query(env.DB,'UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',now,await hash(old)));
 await env.DB.batch(statements);
 const cookies=[stateCookie('',0),sessionCookie(token,SESSION)];
 if(entry)cookies.push(entryCookie('',0));
 return redirect(returnPath(entry)+(entry==='doctor'?'?role=doctor':''),cookies);
 }catch{return fail(stage)}
}
export default {async scheduled(controller,env){await scheduledIntegrity(controller,env);},async fetch(req,env){
 const url=new URL(req.url);
 if(isPrismPublicPath(url.pathname))return prismPublicResponse(req,env);
 if(url.pathname!=='/api'&&!url.pathname.startsWith('/api/')){if(env.PREVIEW_MODE==='true'){const asset=previewControlAsset(req,{fallback:!env.ASSETS||typeof env.ASSETS.fetch!=='function'});if(asset)return asset;}if(!env.ASSETS||typeof env.ASSETS.fetch!=='function')return json({error:'assets_unavailable'},503);return env.ASSETS.fetch(req);}
 if(url.pathname==='/api/health'&&req.method==='GET')return json({service:'pharmosia',version:'0.6.14',authentication:authReady(env)?'configured':'disabled'});
 if(!authReady(env))return json({error:'authentication_unavailable'},503);
 if(url.origin!==env.PUBLIC_ORIGIN)return json({error:'host_origin_rejected'},403);
 try{
  if(url.pathname.startsWith('/api/auth/')){const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);const limit=await env.AUTH_RATE_LIMIT.limit({key:ip});if(!limit.success)return json({error:'rate_limited'},429,{'Retry-After':'60'});}
  if(env.PREVIEW_MODE==='true'&&(url.pathname==='/api/studio/access'||(url.pathname.startsWith('/api/control/')&&env.CONTROL_ENABLED!=='true')))return json({error:'forbidden'},403);
  if(url.pathname==='/api/auth/google/start'&&req.method==='POST')return await start(req,env);
  if(url.pathname==='/api/auth/google/callback'&&req.method==='GET')return await callback(req,env,url);
  if(url.pathname==='/api/auth/logout'&&req.method==='POST'){
   if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
   const token=cookie(req,'__Host-pharmosia_session');if(tokenFormat(token))await query(env.DB,'UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',epoch(),await hash(token)).run();
   return redirect(returnPath(url.searchParams.get('return')==='app'),[sessionCookie('',0)]);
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
  if(['/api/me','/api/studio/access'].includes(url.pathname)&&req.method==='GET'){
   const p=await principal(req,env.DB);if(!p)return json({error:'unauthenticated'},401);
   if(url.pathname==='/api/studio/access'){
    if(!allowed(p,['instructor']))return json({error:'forbidden'},403);
    const profile=await query(env.DB,"SELECT user_id FROM instructor_profiles WHERE user_id=? AND verification_status='approved'",p.id).first();
    if(!profile)return json({error:'instructor_not_approved'},403);
    if(!await activeLicense(env.DB,p.id))return json({error:'instructor_license_required'},403);
   }
   return json({user:p});
  }
  return json({error:'not_found'},404);
 }catch{return json({error:'temporarily_unavailable'},503)}
}};
