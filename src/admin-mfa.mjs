import {allowed,cookie,tokenFormat,hash,epoch,sameOrigin,randomToken,sessionCookie} from './security.mjs';
import {base32,equal,matchingCounter,seal,unseal} from './totp.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
export const recoveryHash=code=>hash('pharmosia-owner-recovery:'+code);
const bad=()=>({error:'verification_failed'});
const bootstrapReady=(env,p)=>env.OWNER_BOOTSTRAP_ENABLED==='true'&&env.OWNER_BOOTSTRAP_USER_ID===p.id&&tokenFormat(env.OWNER_BOOTSTRAP_CODE_HASH)&&allowed(p,['student'])&&!allowed(p,['owner','admin','support','instructor']);
async function limitedBody(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 try{const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return null}chunks.push(value)}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}
}
export async function adminMfa(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(env.ADMIN_MFA_ENABLED!=='true'||!tokenFormat(env.ADMIN_MFA_ENCRYPTION_KEY))return json({error:'mfa_disabled'},503);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const db=env.DB,uid=p.id,now=epoch(),sh=await hash(token),path=new URL(req.url).pathname;
 const session=await q(db,"SELECT s.created_at,s.expires_at,s.auth_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'",sh,uid,now).first();
 if(!session)return json({error:'unauthenticated'},401);
 const admin=allowed(p,['owner','admin'])||(env.STAFF_ENABLED==='true'&&allowed(p,['support']));
 const fresh=session.auth_at>=now-300&&session.auth_at<=now;
 const eligible=bootstrapReady(env,p)&&fresh&&!!await q(db,"SELECT 1 AS ok FROM identities WHERE user_id=? AND provider='google' AND verified_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM user_roles WHERE role_code='owner') AND NOT EXISTS(SELECT 1 FROM owner_bootstrap_events)",uid).first();
 const canRecover=allowed(p,['owner'])&&fresh&&!!await q(db,'SELECT user_id FROM owner_recovery_credentials WHERE user_id=?',uid).first();
 if(!admin&&!eligible)return json({error:'forbidden'},403);
 if(req.method==='GET'&&path==='/api/admin-mfa/status')return json({bootstrap:eligible,recovery:canRecover,stepup:admin&&!!await q(db,'SELECT user_id FROM admin_totp_credentials WHERE user_id=?',uid).first()});
 if(req.method!=='POST')return json({error:'method'},405);
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');
 if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'admin-mfa:'+ip})).success)return json({error:'rate_limited'},429);
 const bootstrap=path==='/api/admin-mfa/bootstrap/start'||path==='/api/admin-mfa/bootstrap/confirm';
 const recovery=path==='/api/admin-mfa/recovery/start'||path==='/api/admin-mfa/recovery/confirm';
 if(bootstrap&&!eligible||recovery&&!canRecover||!bootstrap&&!recovery&&(!admin||path!=='/api/admin-mfa/stepup'))return json({error:'forbidden'},403);
 const purpose=bootstrap?'bootstrap':'stepup',win=Math.floor(now/300);
 // D1 account-bound limit complements the edge IP limiter, including distributed attempts.
 const attempt=await q(db,"INSERT INTO admin_mfa_attempts(user_id,purpose,window,attempts) VALUES (?,?,?,1) ON CONFLICT(user_id,purpose,window) DO UPDATE SET attempts=attempts+1 WHERE attempts<5 RETURNING attempts",uid,purpose,win).first();
 if(!attempt)return json({error:'rate_limited'},429);
 const b=await limitedBody(req);if(!b)return json({error:'invalid_input'},400);
 if(bootstrap&&(!tokenFormat(b.proof)||!equal(await hash(b.proof),env.OWNER_BOOTSTRAP_CODE_HASH)))return json(bad(),403);
 if(path==='/api/admin-mfa/bootstrap/start'){
 const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint8Array(20)),sealed=await seal(seed,env.ADMIN_MFA_ENCRYPTION_KEY,uid+':'+id),recoveryCode=randomToken(),rh=await recoveryHash(recoveryCode);
 // Only a freshly authenticated explicitly designated identity can request an enrollment.
 const result=await q(db,"INSERT INTO admin_mfa_enrollments(id,user_id,session_hash,ciphertext,iv,expires_at,recovery_hash) SELECT ?,u.id,s.token_hash,?,?,?,? FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>? AND s.auth_at>=? AND NOT EXISTS(SELECT 1 FROM user_roles WHERE role_code='owner') AND NOT EXISTS(SELECT 1 FROM owner_bootstrap_events) AND EXISTS(SELECT 1 FROM identities i WHERE i.user_id=u.id AND i.provider='google' AND i.verified_at IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code IN ('owner','admin','support','instructor')) ON CONFLICT(session_hash) DO UPDATE SET id=excluded.id,ciphertext=excluded.ciphertext,iv=excluded.iv,expires_at=excluded.expires_at,recovery_hash=excluded.recovery_hash",id,sealed.ciphertext,sealed.iv,Math.min(now+300,session.expires_at),rh,sh,uid,now,now-300).run();
 if(!result.meta?.changes)return json(bad(),403);
 return json({enrollment_id:id,secret:base32(seed),recovery_code:recoveryCode,expires_in:Math.min(300,session.expires_at-now)},201);
 }
 if(path==='/api/admin-mfa/bootstrap/confirm'){
 if(typeof b.enrollment_id!=='string'||!/^[0-9a-f-]{36}$/.test(b.enrollment_id))return json(bad(),403);
 const row=await q(db,"SELECT id,ciphertext,iv,recovery_hash FROM admin_mfa_enrollments WHERE id=? AND user_id=? AND session_hash=? AND expires_at>?",b.enrollment_id,uid,sh,now).first();if(!row||!tokenFormat(b.recovery_code)||!equal(await recoveryHash(b.recovery_code),row.recovery_hash))return json(bad(),403);
 const counter=await matchingCounter(await unseal(row,env.ADMIN_MFA_ENCRYPTION_KEY,uid+':'+row.id),b.code,now);if(counter===null)return json(bad(),403);
 try{await q(db,"INSERT INTO owner_bootstrap_events(singleton,reference,user_id,enrollment_id,counter) VALUES(1,?,?,?,?)",crypto.randomUUID(),uid,row.id,counter).run();}catch(e){if(/bootstrap_denied|UNIQUE constraint failed: owner_bootstrap_events/.test(String(e)))return json(bad(),403);throw e}
 return json({status:'owner_created',reauthenticate:true},201,{'Set-Cookie':sessionCookie('',0)});
 }
 if(recovery){
 if(!tokenFormat(b.proof))return json(bad(),403);
 const oldHash=await recoveryHash(b.proof);
 const current=await q(db,'SELECT code_hash FROM owner_recovery_credentials WHERE user_id=?',uid).first();
 if(!current||!equal(oldHash,current.code_hash))return json(bad(),403);
 if(path==='/api/admin-mfa/recovery/start'){
 const id=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint8Array(20)),sealed=await seal(seed,env.ADMIN_MFA_ENCRYPTION_KEY,uid+':'+id),code=randomToken(),newHash=await recoveryHash(code);
 const r=await q(db,"INSERT INTO owner_recovery_enrollments(id,user_id,session_hash,old_hash,new_hash,ciphertext,iv,expires_at) SELECT ?,u.id,s.token_hash,?,?,?,?,? FROM sessions s JOIN users u ON u.id=s.user_id JOIN owner_recovery_credentials c ON c.user_id=u.id WHERE s.token_hash=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>? AND s.auth_at>=? AND s.auth_at<=? AND u.status='active' AND c.code_hash=? AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='owner') AND EXISTS(SELECT 1 FROM identities WHERE user_id=u.id AND provider='google' AND verified_at IS NOT NULL) ON CONFLICT(session_hash) DO UPDATE SET id=excluded.id,old_hash=excluded.old_hash,new_hash=excluded.new_hash,ciphertext=excluded.ciphertext,iv=excluded.iv,expires_at=excluded.expires_at",id,oldHash,newHash,sealed.ciphertext,sealed.iv,Math.min(now+300,session.expires_at),sh,uid,now,now-300,now,oldHash).run();
 if(!r.meta?.changes)return json(bad(),403);
 return json({enrollment_id:id,secret:base32(seed),recovery_code:code,expires_in:Math.min(300,session.expires_at-now)},201);
 }
 if(typeof b.enrollment_id!=='string'||!/^[0-9a-f-]{36}$/.test(b.enrollment_id)||!tokenFormat(b.recovery_code))return json(bad(),403);
 const row=await q(db,"SELECT id,ciphertext,iv,new_hash FROM owner_recovery_enrollments WHERE id=? AND user_id=? AND session_hash=? AND old_hash=? AND expires_at>?",b.enrollment_id,uid,sh,oldHash,now).first();
 if(!row||!equal(await recoveryHash(b.recovery_code),row.new_hash))return json(bad(),403);
 const counter=await matchingCounter(await unseal(row,env.ADMIN_MFA_ENCRYPTION_KEY,uid+':'+row.id),b.code,now);if(counter===null)return json(bad(),403);
 try{await q(db,"INSERT INTO owner_recovery_events(id,user_id,enrollment_id,counter) VALUES(?,?,?,?)",crypto.randomUUID(),uid,row.id,counter).run();}catch(e){if(/owner_recovery_denied|UNIQUE constraint failed: owner_recovery_events/.test(String(e)))return json(bad(),403);throw e}
 return json({status:'recovered',reauthenticate:true},201,{'Set-Cookie':sessionCookie('',0)});
 }
 const credential=await q(db,'SELECT enrollment_id,ciphertext,iv,last_counter FROM admin_totp_credentials WHERE user_id=?',uid).first();if(!credential)return json(bad(),403);
 const counter=await matchingCounter(await unseal(credential,env.ADMIN_MFA_ENCRYPTION_KEY,uid+':'+credential.enrollment_id),b.code,now,credential.last_counter);if(counter===null)return json(bad(),403);
 const newToken=randomToken(),id=crypto.randomUUID();
 try{await q(db,"INSERT INTO admin_stepup_commands(id,user_id,old_hash,new_hash,counter) VALUES(?,?,?,?,?)",id,uid,sh,await hash(newToken),counter).run();}catch(e){if(/stepup_denied/.test(String(e)))return json(bad(),403);throw e}
 return json({status:'verified',expires_in:Math.min(1800,session.expires_at-now)},200,{'Set-Cookie':sessionCookie(newToken,Math.max(1,session.expires_at-epoch()))});
}
