// Source-only authenticated release API. Trusted scanner and publication workflow remain separate gates.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return null;}chunks.push(value);}const buf=new Uint8Array(size);let off=0;for(const b of chunks){buf.set(b,off);off+=b.length;}const o=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));return o&&typeof o==='object'&&!Array.isArray(o)?o:null;}catch{return null;}
}
export async function streamControl(req,env,p){
 const url=new URL(req.url),path=url.pathname,approve=path==='/api/control/stream/approve',revoke=path==='/api/control/stream/revoke';
 if(!approve&&!revoke)return json({error:'not_found'},404);
 if(req.method!=='POST')return json({error:'method'},405);
 if(env.STREAM_CONTROL_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'||env.CONTROL_ENABLED!=='true'||!env.DB||!env.STREAM_RATE_LIMIT)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'origin'},403);
 if(!allowed(p,['owner']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'stream-control:'+p.id})).success)return json({error:'rate_limited'},429);
  const db=env.DB,sh=await hash(token),m=await q(db,"SELECT m.id FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE s.token_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() ORDER BY m.verified_at DESC,m.id DESC LIMIT 1",sh,p.id).first();
  if(!m)return json({error:'mfa_required'},403);
  const b=await body(req);
  if(!b||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500||(approve&&(!idOk(b.asset_id)||!idOk(b.submission_id)||b.rights_confirmed!==true))||(revoke&&!idOk(b.approval_id)))return json({error:'invalid_input'},400);
  const id=crypto.randomUUID();
  try{
   if(approve)await q(db,'INSERT INTO stream_release_approvals(id,asset_id,submission_id,actor_id,session_hash,mfa_id,reason,rights_confirmed) VALUES (?,?,?,?,?,?,?,1)',id,b.asset_id,b.submission_id,p.id,sh,m.id,b.reason.trim()).run();
   else await q(db,'INSERT INTO stream_release_revocations(id,approval_id,actor_id,session_hash,mfa_id,reason) VALUES (?,?,?,?,?,?)',id,b.approval_id,p.id,sh,m.id,b.reason.trim()).run();
  }catch(e){if(/stream_release_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'release_conflict'},409);throw e;}
  return json({reference:id,status:approve?'approved':'withdrawn'},201);
 }catch{return json({error:'unavailable'},503);}
}
