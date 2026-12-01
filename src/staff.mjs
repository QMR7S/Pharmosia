import {allowed,cookie,tokenFormat,hash,epoch,sameOrigin,randomToken,sessionCookie} from './security.mjs';
import {base32,equal,matchingCounter,seal,unseal} from './totp.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const reasonOk=v=>typeof v==='string'&&v.trim().length>=3&&v.trim().length<=500;
const proofHash=v=>hash('pharmosia-staff-invite:'+v);
async function body(req){if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;try{const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}}
export async function staffOwner(req,env,p,mfa,json){
 const url=new URL(req.url),path=url.pathname,db=env.DB;
 if(!['/api/control/staff','/api/control/staff/invite','/api/control/staff/cancel'].includes(path))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 if(env.STAFF_ENABLED!=='true')return json({error:'staff_disabled'},503);
 if(req.method==='GET'&&path==='/api/control/staff'){
 const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>1000)return json({error:'invalid_page'},400);
 const rows=await q(db,"SELECT id,user_id,role_code,reason,created_at,expires_at,consumed_at,revoked_at FROM staff_invites ORDER BY created_at DESC,id LIMIT 31 OFFSET ?",page*30).all();return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(req.method!=='POST'||path==='/api/control/staff')return json({error:'method'},405);
 const b=await body(req);if(!b||!reasonOk(b.reason))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 try{
 if(path.endsWith('/invite')){
 if(!idOk(b.user_id)||!['admin','support'].includes(b.role_code))return json({error:'invalid_input'},400);
 const code=randomToken(),expires=epoch()+900;
 await q(db,"INSERT INTO staff_invites(id,user_id,actor_id,mfa_id,role_code,proof_hash,reason,expires_at) VALUES (?,?,?,?,?,?,?,?)",id,b.user_id,p.id,mfa.id,b.role_code,await proofHash(code),b.reason.trim(),expires).run();
 return json({id,code,expires_at:expires},201);
 }
 if(!idOk(b.invite_id))return json({error:'invalid_input'},400);
 await q(db,"INSERT INTO staff_invite_cancellations(id,invite_id,actor_id,mfa_id,reason) VALUES (?,?,?,?,?)",id,b.invite_id,p.id,mfa.id,b.reason.trim()).run();return json({reference:id,status:'cancelled'},201);
 }catch(e){if(/staff_(invite|cancel)_denied/.test(String(e)))return json({error:'decision_denied'},409);throw e}
}
export async function staffEnroll(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(env.STAFF_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'||!tokenFormat(env.ADMIN_MFA_ENCRYPTION_KEY))return json({error:'staff_disabled'},503);
 if(!allowed(p,['student'])||allowed(p,['owner','admin','support','instructor']))return json({error:'forbidden'},403);
 const db=env.DB,url=new URL(req.url),path=url.pathname,token=cookie(req,'__Host-pharmosia_session'),now=epoch();
 if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const sh=await hash(token);
 const active=await q(db,"SELECT s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>? AND s.auth_at BETWEEN ? AND ? AND u.status='active' AND EXISTS(SELECT 1 FROM identities WHERE user_id=u.id AND provider='google' AND verified_at IS NOT NULL) AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='student') AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code<>'student')",sh,p.id,now,now-300,now).first();
 if(!active)return json({error:'fresh_login_required'},403);
 if(path==='/api/staff/status'&&req.method==='GET'){const row=await q(db,"SELECT role_code FROM staff_invites WHERE user_id=? AND expires_at>? AND consumed_at IS NULL AND revoked_at IS NULL",p.id,now).first();return json({eligible:!!row,role:row?.role_code??null})}
 if(req.method!=='POST'||!['/api/staff/start','/api/staff/confirm'].includes(path))return json({error:'method'},405);
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'staff:'+ip})).success)return json({error:'rate_limited'},429);
 const limit=await q(db,"INSERT INTO admin_mfa_attempts(user_id,purpose,window,attempts) VALUES (?,'bootstrap',?,1) ON CONFLICT(user_id,purpose,window) DO UPDATE SET attempts=attempts+1 WHERE attempts<5 RETURNING attempts",p.id,Math.floor(now/300)).first();
 if(!limit)return json({error:'rate_limited'},429);
 const b=await body(req);if(!b||!tokenFormat(b.proof))return json({error:'verification_failed'},403);
 const invite=await q(db,"SELECT id,proof_hash,expires_at FROM staff_invites WHERE user_id=? AND expires_at>? AND consumed_at IS NULL AND revoked_at IS NULL",p.id,now).first();
 if(!invite||!equal(invite.proof_hash,await proofHash(b.proof)))return json({error:'verification_failed'},403);
 if(path.endsWith('/start')){
 const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint8Array(20)),sealed=await seal(seed,env.ADMIN_MFA_ENCRYPTION_KEY,p.id+':'+id);
 const r=await q(db,"INSERT INTO staff_enrollments(id,invite_id,user_id,session_hash,ciphertext,iv,expires_at) SELECT ?,i.id,i.user_id,s.token_hash,?,?,? FROM staff_invites i JOIN sessions s ON s.user_id=i.user_id JOIN users u ON u.id=s.user_id WHERE i.id=? AND i.user_id=? AND i.consumed_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>? AND s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND s.auth_at BETWEEN ? AND ? AND u.status='active' AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code<>'student') ON CONFLICT(session_hash) DO UPDATE SET id=excluded.id,invite_id=excluded.invite_id,ciphertext=excluded.ciphertext,iv=excluded.iv,expires_at=excluded.expires_at",id,sealed.ciphertext,sealed.iv,Math.min(now+300,invite.expires_at,active.expires_at),invite.id,p.id,now,sh,now,now-300,now).run();
 if(!r.meta?.changes)return json({error:'verification_failed'},403);
 return json({enrollment_id:id,secret:base32(seed)},201);
 }
 if(!idOk(b.enrollment_id))return json({error:'verification_failed'},403);
 const row=await q(db,"SELECT id,ciphertext,iv FROM staff_enrollments WHERE id=? AND invite_id=? AND user_id=? AND session_hash=? AND expires_at>?",b.enrollment_id,invite.id,p.id,sh,now).first();
 if(!row)return json({error:'verification_failed'},403);
 const counter=await matchingCounter(await unseal(row,env.ADMIN_MFA_ENCRYPTION_KEY,p.id+':'+row.id),b.code,now);if(counter===null)return json({error:'verification_failed'},403);
 try{await q(db,"INSERT INTO staff_activation_events(id,invite_id,enrollment_id,user_id,counter) VALUES (?,?,?,?,?)",crypto.randomUUID(),invite.id,row.id,p.id,counter).run()}catch(e){if(/staff_activation_denied|UNIQUE constraint failed: staff_activation_events/.test(String(e)))return json({error:'verification_failed'},403);throw e}
 return json({status:'enrolled',reauthenticate:true},201,{'Set-Cookie':sessionCookie('',0)});
}
