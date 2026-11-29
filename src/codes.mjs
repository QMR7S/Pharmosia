import {allowed,cookie,tokenFormat,hash,epoch,sameOrigin,randomToken} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const reasonOk=x=>typeof x==='string'&&x.trim().length>=3&&x.trim().length<=500;
const durationOk=x=>x===null||(Number.isInteger(x)&&x>=1&&x<=3650);
const codeHash=x=>hash('pharmosia-access-code:v1:'+x);
const intRange=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const boolFields=['instructor_enabled','course_enabled','instructor_lifetime','course_lifetime','acknowledge_renewal_invalidation'];
async function issuancePolicy(db){return q(db,"SELECT p.version AS issuance_version,p.unused_course_cap AS unused,p.daily_course_cap AS daily,p.validity_days,p.max_duration_days,p.instructor_lifetime,p.course_lifetime FROM code_issuance_policies p JOIN code_issuance_settings s ON s.active_version=p.version WHERE s.singleton=1").first()}
async function currentPolicy(db){return q(db,"SELECT r.version,r.instructor_enabled,r.course_enabled,r.mode,r.created_at,p.version AS issuance_version,p.unused_course_cap AS unused_course_code_cap,p.daily_course_cap AS daily_course_code_cap,p.validity_days AS unused_code_valid_days,p.max_duration_days AS max_custom_duration_days,p.instructor_lifetime,p.course_lifetime,(SELECT count(*) FROM code_renewal_intents i JOIN access_codes c ON c.id=i.code_id WHERE i.policy_version=r.version AND c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>unixepoch()) AS pending_renewals FROM code_renewal_settings rs JOIN code_renewal_policies r ON r.version=rs.active_version CROSS JOIN code_issuance_settings s JOIN code_issuance_policies p ON p.version=s.active_version WHERE rs.singleton=1 AND s.singleton=1").first()}
async function policyHistory(db,url,json){const page=pagination(url);if(page===null)return json({error:'invalid_filter'},400);const rows=await q(db,"SELECT c.id,c.actor_id,c.expected_issuance_version,c.expected_renewal_version,c.instructor_enabled,c.course_enabled,c.unused_course_cap,c.daily_course_cap,c.validity_days,c.max_duration_days,c.instructor_lifetime,c.course_lifetime,c.acknowledge_renewal_invalidation,c.reason,c.created_at,CASE WHEN EXISTS(SELECT 1 FROM code_renewal_policies p WHERE p.version=c.id) THEN c.id ELSE c.expected_renewal_version END AS resulting_renewal_version FROM code_policy_changes c ORDER BY c.created_at DESC,c.id DESC LIMIT 31 OFFSET ?",page*30).all();return json({items:rows.results.slice(0,30),has_more:rows.results.length>30})}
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
// Status of the one-use code is distinct from the current status of the canonical entitlement.
const codeState="CASE WHEN c.revoked_at IS NOT NULL THEN 'revoked' WHEN c.consumed_at IS NOT NULL THEN 'redeemed' WHEN c.expires_at<=unixepoch() THEN 'expired' ELSE 'unused' END";
const termState=a=>"CASE WHEN "+a+".id IS NULL THEN NULL WHEN "+a+".revoked_at IS NOT NULL THEN 'revoked' WHEN "+a+".starts_at>unixepoch() THEN 'scheduled' WHEN "+a+".ends_at IS NOT NULL AND "+a+".ends_at<=unixepoch() THEN 'expired' ELSE 'active' END";
const listFrom=" FROM access_codes c LEFT JOIN courses co ON co.id=c.course_id LEFT JOIN code_renewals r ON r.code_id=c.id LEFT JOIN instructor_licenses l ON c.kind='instructor' AND l.id=COALESCE(r.license_id,c.id) LEFT JOIN enrollment_grants g ON c.kind='course' AND g.id=COALESCE(r.grant_id,c.id) AND g.source='manual' AND g.source_ref=g.id";
function pagination(url){const raw=url.searchParams.get('page')??'0';return /^\d{1,4}$/.test(raw)&&Number(raw)<=1000?Number(raw):null;}
function filterValue(url,name,allowed){const v=url.searchParams.get(name)||'';return !v||allowed.includes(v)?v:null;}
function searchValue(url){const v=(url.searchParams.get('q')||'').trim();return v.length<=128?v:null;}
async function listCodes(db,url,p,owner,json){
 const page=pagination(url),status=filterValue(url,'status',['unused','redeemed','expired','revoked']),kind=filterValue(url,'kind',['instructor','course']),search=searchValue(url),course=url.searchParams.get('course_id')||'';
 if(page===null||status===null||kind===null||search===null||(course&&!idOk(course))||(!owner&&kind==='instructor'))return json({error:'invalid_filter'},400);
 const scope=owner?['1=1']:["c.issuer_id=?","c.kind='course'"],baseParams=owner?[]:[p.id];
 const where=[...scope],params=[...baseParams];
 if(kind){where.push('c.kind=?');params.push(kind)}
 if(course){where.push('c.course_id=?');params.push(course)}
 if(search){where.push("(c.id=? OR c.recipient_id=? OR c.course_id=? OR instr(lower(COALESCE(co.title,'')),lower(?))>0)");params.push(search,search,search,search)}
 if(status){where.push('('+codeState+')=?');params.push(status)}
 const fields="c.id,c.kind,c.issuer_id,c.recipient_id,c.course_id,co.title AS course_title,c.duration_days,c.expires_at,c.created_at,c.consumed_at,c.revoked_at,"+codeState+" AS status,COALESCE(l.id,g.id) AS entitlement_id,COALESCE(l.starts_at,g.starts_at) AS entitlement_starts_at,CASE WHEN l.id IS NOT NULL THEN l.ends_at ELSE g.ends_at END AS entitlement_ends_at,COALESCE("+termState('l')+","+termState('g')+") AS entitlement_status,r.mode AS renewal_mode,CASE WHEN c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM code_renewal_intents i JOIN code_renewal_settings s ON s.singleton=1 WHERE i.code_id=c.id AND i.policy_version<>s.active_version) THEN 1 ELSE 0 END AS renewal_policy_stale";
 const rows=await q(db,"SELECT "+fields+listFrom+" WHERE "+where.join(' AND ')+" ORDER BY c.created_at DESC,c.id DESC LIMIT 31 OFFSET ?",...params,page*30).all();
 const counts=await q(db,"SELECT count(*) AS total,COALESCE(sum(("+codeState+")='unused'),0) AS unused,COALESCE(sum(("+codeState+")='redeemed'),0) AS redeemed,COALESCE(sum(("+codeState+")='expired'),0) AS expired,COALESCE(sum(("+codeState+")='revoked'),0) AS revoked,COALESCE(sum(c.created_at>=unixepoch()-86400),0) AS issued_24h FROM access_codes c WHERE "+scope.join(' AND '),...baseParams).first();
 const limits=await issuancePolicy(db);if(!limits)return json({error:'code_policy_unavailable'},503);
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30,counts,limits});
}
async function listLicenses(db,url,json){
 const page=pagination(url),status=filterValue(url,'status',['active','expiring','lifetime','expired','revoked','scheduled']),search=searchValue(url);
 if(page===null||status===null||search===null)return json({error:'invalid_filter'},400);
 const where=['1=1'],params=[];
 if(search){where.push("(l.id=? OR l.user_id=? OR instr(lower(u.display_name),lower(?))>0)");params.push(search,search,search)}
 if(status==='expiring')where.push("l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND l.ends_at>unixepoch() AND l.ends_at<=unixepoch()+2592000");
 else if(status==='lifetime')where.push("l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND l.ends_at IS NULL");
 else if(status){where.push('('+termState('l')+')=?');params.push(status)}
 const rows=await q(db,"SELECT l.id,l.user_id,u.display_name,l.starts_at,l.ends_at,l.revoked_at,"+termState('l')+" AS status,ip.verification_status,u.status AS account_status,EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=l.user_id AND ur.role_code='instructor') AS instructor_role,(SELECT count(*) FROM code_renewals r WHERE r.license_id=l.id) AS renewal_count FROM instructor_licenses l JOIN users u ON u.id=l.user_id LEFT JOIN instructor_profiles ip ON ip.user_id=l.user_id WHERE "+where.join(' AND ')+" ORDER BY l.starts_at DESC,l.id DESC LIMIT 31 OFFSET ?",...params,page*30).all();
 const counts=await q(db,"SELECT count(*) AS total,COALESCE(sum(("+termState('l')+")='active'),0) AS active,COALESCE(sum(("+termState('l')+")='expired'),0) AS expired,COALESCE(sum(("+termState('l')+")='revoked'),0) AS revoked,COALESCE(sum(l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND l.ends_at IS NULL),0) AS lifetime,COALESCE(sum(l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND l.ends_at>unixepoch() AND l.ends_at<=unixepoch()+2592000),0) AS expiring FROM instructor_licenses l").first();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30,counts});
}
async function listRenewals(db,url,p,owner,json){
 const page=pagination(url),search=searchValue(url);
 if(page===null||search===null)return json({error:'invalid_filter'},400);
 const where=owner?['1=1']:["c.issuer_id=?","c.kind='course'"],params=owner?[]:[p.id];
 if(search){where.push("(r.code_id=? OR c.recipient_id=? OR r.license_id=? OR r.grant_id=? OR c.course_id=?)");params.push(search,search,search,search,search)}
 const rows=await q(db,"SELECT r.redemption_id,r.code_id,r.policy_version,r.kind,c.recipient_id,c.course_id,r.license_id,r.grant_id,r.previous_ends_at,r.result_starts_at,r.result_ends_at,r.mode,r.created_at FROM code_renewals r JOIN access_codes c ON c.id=r.code_id WHERE "+where.join(' AND ')+" ORDER BY r.created_at DESC,r.redemption_id DESC LIMIT 31 OFFSET ?",...params,page*30).all();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
}
async function perform(req,env,p,json,{owner=false,mfa=null}={}){
 const db=env.DB,url=new URL(req.url),op=url.pathname.split('/').at(-1),token=cookie(req,'__Host-pharmosia_session');
 if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const sh=await hash(token),now=epoch();
 if(req.method==='GET'&&op==='status'){
 const eligible=await q(db,"SELECT 1 AS eligible FROM instructor_profiles ip JOIN users u ON u.id=ip.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor' WHERE ip.user_id=? AND ip.verification_status='approved' AND u.status='active'",p.id).first();
 const rows=eligible?await q(db,"SELECT starts_at,ends_at FROM instructor_licenses WHERE user_id=? AND revoked_at IS NULL AND starts_at<=? AND (ends_at IS NULL OR ends_at>?) ORDER BY ends_at IS NULL DESC,ends_at DESC LIMIT 1",p.id,now,now).first():null;
 // Only safe metadata for the authenticated approved instructor's own unused code.
 // A pending code is not a guarantee of successful redemption (policy/entitlement may change).
 const pending=eligible?await q(db,"SELECT c.duration_days,c.expires_at,CASE WHEN EXISTS(SELECT 1 FROM code_renewal_intents i JOIN code_renewal_settings s ON s.singleton=1 WHERE i.code_id=c.id AND i.policy_version<>s.active_version) THEN 1 ELSE 0 END AS renewal_policy_stale FROM access_codes c WHERE c.recipient_id=? AND c.kind='instructor' AND c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>? ORDER BY c.created_at DESC,c.id DESC LIMIT 1",p.id,now).first():null;
 const policy=await issuancePolicy(db);if(!policy)return json({error:'code_policy_unavailable'},503);
 return json({active:!!rows,license:rows||null,pending_instructor_code:pending||null,features:codeFeatures(env),limits:{unused:policy.unused,daily:policy.daily,validity_days:policy.validity_days,max_duration_days:policy.max_duration_days,course_lifetime:policy.course_lifetime}});
 }
 if(req.method==='GET'&&op==='list')return listCodes(db,url,p,owner,json);
 if(req.method==='GET'&&op==='renewals')return listRenewals(db,url,p,owner,json);
 if(req.method==='GET'&&owner&&op==='licenses')return listLicenses(db,url,json);
 if(req.method==='GET'&&owner&&op==='policy'){
 const row=await currentPolicy(db);if(!row)return json({error:'code_policy_unavailable'},503);
 return json({items:[row],has_more:false});
 }
 if(req.method==='GET'&&owner&&op==='policy-history')return policyHistory(db,url,json);
 if(req.method!=='POST'||!['issue','redeem','cancel','policy'].includes(op))return json({error:'method'},405);
 const b=await body(req);if(!b)return json({error:'invalid_input'},400);
 try{
 if(op==='policy'){
 if(!owner||!mfa)return json({error:'forbidden'},403);
 if(!idOk(b.expected_issuance_version)||!idOk(b.expected_renewal_version)||!reasonOk(b.reason)||!boolFields.every(k=>typeof b[k]==='boolean')||!intRange(b.unused_course_cap,0,50)||!intRange(b.daily_course_cap,0,200)||!intRange(b.validity_days,1,30)||!intRange(b.max_duration_days,1,3650))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 await q(db,"INSERT INTO code_policy_changes(id,actor_id,session_hash,mfa_id,expected_issuance_version,expected_renewal_version,instructor_enabled,course_enabled,unused_course_cap,daily_course_cap,validity_days,max_duration_days,instructor_lifetime,course_lifetime,acknowledge_renewal_invalidation,reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",id,p.id,sh,mfa.id,b.expected_issuance_version,b.expected_renewal_version,Number(b.instructor_enabled),Number(b.course_enabled),b.unused_course_cap,b.daily_course_cap,b.validity_days,b.max_duration_days,Number(b.instructor_lifetime),Number(b.course_lifetime),Number(b.acknowledge_renewal_invalidation),b.reason.trim()).run();
 return json({reference:id,status:'updated'},201);
 }
 if(op==='issue'){
 if(!idOk(b.recipient_id)||!durationOk(b.duration_days)||!reasonOk(b.reason)||(!owner&&!idOk(b.course_id)))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID(),code=randomToken(),kind=owner?'instructor':'course';
 const row=await q(db,"INSERT INTO access_codes(id,kind,issuer_id,recipient_id,course_id,session_hash,mfa_id,code_hash,duration_days,expires_at,reason) SELECT ?,?,?,?,?,?,?,?,?,unixepoch()+p.validity_days*86400,? FROM code_issuance_settings s JOIN code_issuance_policies p ON p.version=s.active_version WHERE s.singleton=1 RETURNING expires_at",id,kind,p.id,b.recipient_id,owner?null:b.course_id,sh,mfa?.id??null,await codeHash(code),b.duration_days,b.reason.trim()).first();
 if(!row)return json({error:'code_policy_unavailable'},503);
 return json({id,code,kind,expires_at:row.expires_at,duration_days:b.duration_days},201);
 }
 if(op==='cancel'){
 if(!idOk(b.code_id)||!reasonOk(b.reason))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();await q(db,"INSERT INTO code_cancellations(id,code_id,actor_id,mfa_id,session_hash,reason) VALUES (?,?,?,?,?,?)",id,b.code_id,p.id,mfa?.id??null,sh,b.reason.trim()).run();return json({reference:id,status:'cancelled'},201);
 }
 if(owner||!tokenFormat(b.code))return json({error:'invalid_code'},400);
 const row=await q(db,"SELECT id,kind FROM access_codes WHERE code_hash=? AND recipient_id=?",await codeHash(b.code),p.id).first();if(!row)return json({error:'code_unavailable'},409);
 const id=crypto.randomUUID();await q(db,"INSERT INTO code_redemptions(id,code_id,user_id,session_hash) VALUES (?,?,?,?)",id,row.id,p.id,sh).run();const renewal=await q(db,'SELECT mode,result_starts_at,result_ends_at,policy_version FROM code_renewals WHERE redemption_id=?',id).first();return json({reference:id,kind:row.kind,status:renewal?'renewed':'activated',renewal:renewal||null},201);
 }catch(e){if(/code_policy_denied/.test(String(e)))return json({error:'policy_conflict_or_denied'},409);if(/code_policy_limit_denied/.test(String(e)))return json({error:'code_policy_limit_reached'},409);if(/code_(issue|redeem|cancel)_denied|UNIQUE constraint failed: code_redemptions/.test(String(e)))return json({error:'code_unavailable'},409);throw e}
}
export async function codeAdmin(req,env,p,mfa,json){
 const path=new URL(req.url).pathname;
 if(!path.startsWith('/api/control/codes/'))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 if(!['list','issue','cancel','licenses','renewals','policy','policy-history'].some(op=>path==='/api/control/codes/'+op))return json({error:'not_found'},404);
 if(!operationEnabled(req,env))return json({error:'codes_disabled'},503);
 return perform(req,env,p,json,{owner:true,mfa});
}
export async function codes(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(!operationEnabled(req,env))return json({error:'codes_disabled'},503);
 const path=new URL(req.url).pathname;
 if(!['/api/codes/status','/api/codes/redeem','/api/codes/issue','/api/codes/list','/api/codes/cancel','/api/codes/renewals'].includes(path))return json({error:'not_found'},404);
 if(!allowed(p,['student']))return json({error:'forbidden'},403);
 if(['/api/codes/issue','/api/codes/list','/api/codes/cancel','/api/codes/renewals'].includes(path)){
 if(!allowed(p,['instructor']))return json({error:'forbidden'},403);
 const verified=await q(env.DB,"SELECT ip.user_id FROM instructor_profiles ip JOIN users u ON u.id=ip.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor' WHERE ip.user_id=? AND ip.verification_status='approved' AND u.status='active'",p.id).first();
 if(!verified)return json({error:'instructor_not_approved'},403);
 // Approved instructors may review and cancel their own unused codes even after license expiry, for containment.
 if(path==='/api/codes/issue'&&!await activeLicense(env.DB,p.id))return json({error:'instructor_license_required'},403);
 }
 if(req.method!=='GET'&&!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'codes:'+ip})).success)return json({error:'rate_limited'},429);
 return perform(req,env,p,json);
}
