// Unrouted source candidate, notification-only two-step linking. No Telegram requests, login or session creation.
import {allowed,cookie,tokenFormat,hash,randomToken,sameOrigin} from './security.mjs';
import {verifyMiniAppInitData} from './connect-telegram.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12288){await reader.cancel();return null;}chunks.push(value);}const buf=new Uint8Array(size);let off=0;for(const b of chunks){buf.set(b,off);off+=b.length;}const o=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));return o&&typeof o==='object'&&!Array.isArray(o)?o:null;}catch{return null;}
}
export async function connectLink(req,env,p){
 const url=new URL(req.url),path=url.pathname,claim=path==='/api/connect/claim';
 if(!['/api/connect/challenge','/api/connect/claim','/api/connect/status','/api/connect/confirm','/api/connect/unlink'].includes(path))return json({error:'not_found'},404);
 if(req.method!==(path.endsWith('/status')?'GET':'POST'))return json({error:'method'},405);
 if(env.CONNECT_ENABLED!=='true'||!env.DB||!env.CONNECT_RATE_LIMIT||!env.TELEGRAM_BOT_TOKEN)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||(req.method==='POST'&&!sameOrigin(req,env.PUBLIC_ORIGIN)))return json({error:'origin'},403);
 const db=env.DB;
 try{
  if(claim){
   const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'forbidden'},403);
   if(!(await env.CONNECT_RATE_LIMIT.limit({key:'claim:'+ip})).success)return json({error:'rate_limited'},429);
   const b=await body(req),proof=await verifyMiniAppInitData(b?.init_data,env.TELEGRAM_BOT_TOKEN);
   if(!proof||!tokenFormat(proof.startParam))return json({error:'invalid_proof'},403);
   const c=await q(db,'SELECT id FROM connect_challenges WHERE challenge_hash=? AND expires_at>unixepoch()',await hash(proof.startParam)).first();
   if(!c)return json({error:'link_denied'},409);
   await q(db,'INSERT INTO connect_claims(challenge_id,telegram_user_id,proof_hash,auth_date) VALUES (?,?,?,?)',c.id,proof.telegramUserId,proof.replayKey,proof.authDate).run();
   return json({status:'confirmation_required'},201);
  }
  if(!allowed(p,['student','instructor','owner','admin','support']))return json({error:'forbidden'},p?403:401);
  const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
  const sh=await hash(token);
  const user=await q(db,"SELECT u.id,EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code IN ('owner','admin','support')) AS elevated,EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='student') AS student FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active'",sh,p.id).first();
  if(!user)return json({error:'unauthenticated'},401);
  if(!(await env.CONNECT_RATE_LIMIT.limit({key:'user:'+p.id})).success)return json({error:'rate_limited'},429);
  if(path.endsWith('/unlink')){
   const b=await body(req);if(!idOk(b?.link_id))return json({error:'invalid_input'},400);
   const id=crypto.randomUUID();await q(db,'INSERT INTO connect_unlinks(id,link_id,user_id,session_hash) VALUES (?,?,?,?)',id,b.link_id,p.id,sh).run();return json({status:'unlinked'},201);
  }
  if(user.elevated||!user.student)return json({error:'forbidden'},403);
  if(path.endsWith('/challenge')){
   const challenge=randomToken(),id=crypto.randomUUID();
   await q(db,'INSERT INTO connect_challenges(id,user_id,session_hash,challenge_hash,expires_at) VALUES (?,?,?,?,unixepoch()+300)',id,p.id,sh,await hash(challenge)).run();
   return json({id,challenge,expires_in:300},201);
  }
  if(path.endsWith('/status')){
   const id=url.searchParams.get('id');if(id!==null&&!idOk(id))return json({error:'invalid_input'},400);
   const link=await q(db,'SELECT l.id,l.telegram_user_id,CASE WHEN w.id IS NULL THEN 1 ELSE 0 END AS active FROM connect_links l LEFT JOIN connect_unlinks w ON w.link_id=l.id WHERE l.user_id=?',p.id).first();
   const pending=id?await q(db,'SELECT c.id,c.expires_at,cl.telegram_user_id FROM connect_challenges c LEFT JOIN connect_claims cl ON cl.challenge_id=c.id WHERE c.id=? AND c.user_id=? AND c.session_hash=? AND c.expires_at>unixepoch()',id,p.id,sh).first():null;
   return json({link:link||null,pending:pending||null});
  }
  const b=await body(req);
  if(!idOk(b?.challenge_id)||typeof b.telegram_user_id!=='string'||!/^[1-9][0-9]{0,15}$/.test(b.telegram_user_id)||b.notifications_opt_in!==true)return json({error:'invalid_input'},400);
  const id=crypto.randomUUID();
  await q(db,'INSERT INTO connect_links(id,challenge_id,user_id,telegram_user_id,session_hash,notifications_opt_in) VALUES (?,?,?,?,?,1)',id,b.challenge_id,p.id,b.telegram_user_id,sh).run();
  return json({id,status:'linked'},201);
 }catch(e){if(/connect_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'link_denied'},409);return json({error:'unavailable'},503);}
}
