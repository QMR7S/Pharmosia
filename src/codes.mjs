import {allowed,cookie,tokenFormat,hash,epoch,sameOrigin,randomToken} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const reasonOk=x=>typeof x==='string'&&x.trim().length>=3&&x.trim().length<=500;
const durationOk=x=>x===null||(Number.isInteger(x)&&x>=1&&x<=3650);
const codeHash=x=>hash('pharmosia-access-code:v1:'+x);
export const licensePredicate="EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=a.owner_id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch()))";
export async function activeLicense(db,uid){return !!await q(db,"SELECT id FROM instructor_licenses WHERE user_id=? AND revoked_at IS NULL AND starts_at<=unixepoch() AND (ends_at IS NULL OR ends_at>unixepoch()) LIMIT 1",uid).first()}
async function body(req){if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;try{const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}}
// Legacy CODES_ENABLED remains a fallback for issuance/redemption only.
// Revocation stays available during an issuance/redemption outage unless explicitly disabled.
export function codeFeatures(env){
 return {issue:(env.CODES_ISSUE_ENABLED??env.CODES_ENABLED)==='true',redeem:(env.CODES_REDEEM_ENABLED??env.CODES_ENABLED)==='true',cancel:(env.CODES_CANCEL_ENABLED??'true')==='true'};
}
function operationEnabled(req,env){
 const op=new URL(req.url).pathname.split('/').at(-1);
 const features=codeFeatures(env);
 return !Object.hasOwn(features,op)||features[op];
}
const publicFields='id,kind,issuer_id,recipient_id,course_id,duration_days,expires_at,created_at,consumed_at,revoked_at';
async function perform(req,env,p,json,{owner=false,mfa=null}={}){
 const db=env.DB,url=new URL(req.url),op=url.pathname.split('/').at(-1),token=cookie(req,'__Host-pharmosia_session');
 if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const sh=await hash(token),now=epoch();
 if(req.method==='GET'&&op==='status'){
 const rows=await q(db,"SELECT starts_at,ends_at FROM instructor_licenses WHERE user_id=? AND revoked_at IS NULL AND starts_at<=? AND (ends_at IS NULL OR ends_at>?) ORDER BY ends_at IS NULL DESC,ends_at DESC LIMIT 1",p.id,now,now).first();
 return json({active:!!rows,license:rows||null,features:codeFeatures(env)});
 }
 if(req.method==='GET'&&op==='list'){
 const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>1000)return json({error:'invalid_page'},400);
 const rows=owner?await q(db,"SELECT "+publicFields+" FROM access_codes ORDER BY created_at DESC,id LIMIT 31 OFFSET ?",page*30).all():await q(db,"SELECT "+publicFields+" FROM access_codes WHERE issuer_id=? AND kind='course' ORDER BY created_at DESC,id LIMIT 31 OFFSET ?",p.id,page*30).all();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(req.method!=='POST'||!['issue','redeem','cancel'].includes(op))return json({error:'method'},405);
 const b=await body(req);if(!b)return json({error:'invalid_input'},400);
 try{
 if(op==='issue'){
 if(!idOk(b.recipient_id)||!durationOk(b.duration_days)||!reasonOk(b.reason)||(!owner&&!idOk(b.course_id)))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID(),code=randomToken(),kind=owner?'instructor':'course';
 await q(db,"INSERT INTO access_codes(id,kind,issuer_id,recipient_id,course_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,kind,p.id,b.recipient_id,owner?null:b.course_id,sh,mfa?.id??null,await codeHash(code),b.duration_days,now+2592000,b.reason.trim()).run();
 return json({id,code,kind,expires_at:now+2592000,duration_days:b.duration_days},201);
 }
 if(op==='cancel'){
 if(!idOk(b.code_id)||!reasonOk(b.reason))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();await q(db,"INSERT INTO code_cancellations(id,code_id,actor_id,mfa_id,session_hash,reason) VALUES (?,?,?,?,?,?)",id,b.code_id,p.id,mfa?.id??null,sh,b.reason.trim()).run();return json({reference:id,status:'cancelled'},201);
 }
 if(owner||!tokenFormat(b.code))return json({error:'invalid_code'},400);
 const row=await q(db,"SELECT id,kind FROM access_codes WHERE code_hash=? AND recipient_id=?",await codeHash(b.code),p.id).first();if(!row)return json({error:'code_unavailable'},409);
 const id=crypto.randomUUID();await q(db,"INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES (?,?,?,?)",id,row.id,p.id,sh).run();const renewal=await q(db,'SELECT mode,result_starts_at,result_ends_at,policy_version FROM code_renewals WHERE redemption_id=?',id).first();return json({reference:id,kind:row.kind,status:renewal?'renewed':'activated',renewal:renewal||null},201);
 }catch(e){if(/code_(issue|redeem|cancel)_denied|UNIQUE constraint failed: code_redemptions/.test(String(e)))return json({error:'code_unavailable'},409);throw e}
}
export async function codeAdmin(req,env,p,mfa,json){
 if(!new URL(req.url).pathname.startsWith('/api/control/codes/'))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 if(!operationEnabled(req,env))return json({error:'codes_disabled'},503);
 return perform(req,env,p,json,{owner:true,mfa});
}
export async function codes(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(!operationEnabled(req,env))return json({error:'codes_disabled'},503);
 const path=new URL(req.url).pathname;
 if(!['/api/codes/status','/api/codes/redeem','/api/codes/issue','/api/codes/list','/api/codes/cancel'].includes(path))return json({error:'not_found'},404);
 if(!allowed(p,['student']))return json({error:'forbidden'},403);
 if(['/api/codes/issue','/api/codes/list','/api/codes/cancel'].includes(path)&&!allowed(p,['instructor']))return json({error:'forbidden'},403);
 if(req.method!=='GET'&&!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'codes:'+ip})).success)return json({error:'rate_limited'},429);
 return perform(req,env,p,json);
}
