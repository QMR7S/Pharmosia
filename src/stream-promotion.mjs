// Unrouted source candidate. Scanner must be an isolated, trusted service binding, not a URL supplied by a user.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
import {sha256Hex,inspectMp4Layout} from './stream-intake.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const etagOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function bounded(reader,limit,exact=false){
 if(!reader)return null;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null;}chunks.push(value);}if(exact&&size!==limit)return null;const out=new Uint8Array(size);let off=0;for(const x of chunks){out.set(x,off);off+=x.byteLength;}return out;}catch{return null;}
}
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 try{const b=await bounded(req.body?.getReader(),4096);if(!b)return null;const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null;}catch{return null;}
}
const metadataMatches=(o,t)=>!!o&&o.size===t.bytes&&sha256Hex(o.checksums?.sha256)===t.sha256&&etagOk(o.etag)&&o.httpMetadata?.contentType==='video/mp4'&&(!o.httpMetadata.contentEncoding||o.httpMetadata.contentEncoding==='identity');
export async function streamPromotion(req,env,p){
 const url=new URL(req.url),promote=url.pathname==='/api/control/stream/promote',publish=url.pathname==='/api/control/stream/publish';
 if(!promote&&!publish)return json({error:'not_found'},404);
 if(req.method!=='POST')return json({error:'method'},405);
 if(env.STREAM_CONTROL_ENABLED!=='true'||env.CONTROL_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'||!env.DB||!env.STREAM_RATE_LIMIT)return json({error:'disabled'},503);
 if(promote&&(env.STREAM_PROMOTION_ENABLED!=='true'||!env.VIDEO_PRIVATE||!env.VIDEO_QUARANTINE||env.VIDEO_PRIVATE===env.VIDEO_QUARANTINE||!env.STREAM_SCANNER||typeof env.STREAM_SCANNER_VERSION!=='string'||!/^[A-Za-z0-9._-]{1,128}$/.test(env.STREAM_SCANNER_VERSION)))return json({error:'disabled'},503);
 if(publish&&(env.STREAM_PUBLICATION_ENABLED!=='true'||env.STREAM_ENABLED!=='true'||!env.VIDEO_PRIVATE))return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'origin'},403);
 if(!allowed(p,['owner']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'stream-promotion:'+p.id})).success)return json({error:'rate_limited'},429);
  const db=env.DB,sh=await hash(token),m=await q(db,"SELECT m.id FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE s.token_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() ORDER BY m.verified_at DESC,m.id DESC LIMIT 1",sh,p.id).first();
  if(!m)return json({error:'mfa_required'},403);
  const b=await body(req);
  if(publish){
   if(!idOk(b?.course_id)||!idOk(b.submission_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500||b.rights_confirmed!==true||b.delivery_confirmed!==true)return json({error:'invalid_input'},400);
   // Storage existence and exact immutable metadata must still be checked at publication time.
   const rows=await q(db,"SELECT v.object_key,v.bytes,sv.etag,sv.sha256 FROM assets v JOIN lessons l ON l.id=v.lesson_id JOIN courses c ON c.id=l.course_id JOIN stream_asset_verifications sv ON sv.asset_id=v.id AND sv.object_key=v.object_key AND sv.bytes=v.bytes JOIN stream_release_approvals ra ON ra.asset_id=v.id WHERE c.id=? AND c.status='review' AND l.kind='video' AND v.status='ready' AND v.media_type='video/mp4' AND ra.submission_id=? AND NOT EXISTS(SELECT 1 FROM stream_release_revocations rr WHERE rr.approval_id=ra.id) LIMIT 501",b.course_id,b.submission_id).all();
   if(!rows.results.length||rows.results.length>500)return json({error:'delivery_not_verified'},409);
   for(const a of rows.results){if(typeof a.object_key!=='string'||!/^video\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.mp4$/.test(a.object_key))return json({error:'delivery_not_verified'},409);const o=await env.VIDEO_PRIVATE.head(a.object_key);if(!metadataMatches(o,a)||o.etag!==a.etag)return json({error:'delivery_not_verified'},409);}
   const id=crypto.randomUUID();
   await q(db,'INSERT INTO stream_course_publications(id,course_id,submission_id,actor_id,session_hash,mfa_id,reason,rights_confirmed,delivery_confirmed) VALUES (?,?,?,?,?,?,?,1,1)',id,b.course_id,b.submission_id,p.id,sh,m.id,b.reason.trim()).run();
   return json({reference:id,status:'published'},201);
  }
  if(!idOk(b?.attempt_id))return json({error:'invalid_input'},400);
  const t=await q(db,"SELECT t.id,t.object_key,t.bytes,t.sha256,r.etag FROM stream_upload_attempts t JOIN stream_upload_results r ON r.attempt_id=t.id AND r.status='stored' JOIN lessons l ON l.id=t.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id WHERE t.id=? AND t.owner_id=a.owner_id AND a.owner_id<>? AND l.kind='video' AND c.status IN ('draft','review') AND a.status IN ('draft','active') AND u.status='active' AND ip.verification_status='approved' AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=u.id AND ur.role_code='instructor') AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch())) AND NOT EXISTS(SELECT 1 FROM assets v WHERE v.lesson_id=l.id AND v.status='ready') AND NOT EXISTS(SELECT 1 FROM stream_promotions sp WHERE sp.attempt_id=t.id)",b.attempt_id,p.id).first();
  if(!t||t.object_key!=='quarantine/'+t.id+'.mp4'||!Number.isSafeInteger(t.bytes)||t.bytes<32||t.bytes>8388608)return json({error:'promotion_conflict'},409);
  const obj=await env.VIDEO_QUARANTINE.get(t.object_key,{onlyIf:{etagMatches:t.etag}});
  if(!metadataMatches(obj,t)||obj.etag!==t.etag||!obj.body){if(obj?.body)await obj.body.cancel().catch(()=>{});return json({error:'integrity_mismatch'},409);}
  const bytes=await bounded(obj.body.getReader(),t.bytes,true);
  if(!bytes)return json({error:'integrity_mismatch'},409);
  const checksum=await crypto.subtle.digest('SHA-256',bytes);
  if(sha256Hex(checksum)!==t.sha256||!(await inspectMp4Layout(async(o,n)=>bytes.subarray(o,o+n),t.bytes)).ok)return json({error:'integrity_mismatch'},409);
  // Private service binding; no URL or scanner verdict from browser input.
  const scan=await env.STREAM_SCANNER.fetch('https://scanner.internal/scan',{method:'POST',headers:{'Content-Type':'video/mp4','X-Content-SHA256':t.sha256},body:bytes,signal:AbortSignal.timeout(30000)});
  if(scan.status!==200){if(scan.body)await scan.body.cancel().catch(()=>{});return json({error:'scan_unavailable'},503);}
  const raw=await bounded(scan.body?.getReader(),4096);let v;
  try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{return json({error:'scan_unavailable'},503);}
  if(v?.sha256!==t.sha256||v.scanner_version!==env.STREAM_SCANNER_VERSION||v.malware_clean!==true||v.codec_profile!=='h264-aac'||v.container_valid!==true)return json({error:'scan_not_approved'},422);
  const dest='video/'+t.id+'.mp4';
  // Deterministic destination; never overwrite. Safe reconciliation only for identical verified bytes.
  let stored=await env.VIDEO_PRIVATE.head(dest);
  if(!stored)stored=await env.VIDEO_PRIVATE.put(dest,bytes,{onlyIf:new Headers({'If-None-Match':'*'}),sha256:checksum,httpMetadata:{contentType:'video/mp4',cacheControl:'private, no-store'}});
  if(!stored)stored=await env.VIDEO_PRIVATE.head(dest);
  if(!metadataMatches(stored,t))return json({error:'promotion_reconciliation_required'},409);
  const id=crypto.randomUUID();
  await q(db,'INSERT INTO stream_promotions(id,attempt_id,asset_id,actor_id,session_hash,mfa_id,etag,sha256,scanner_version) VALUES (?,?,?,?,?,?,?,?,?)',id,t.id,t.id,p.id,sh,m.id,stored.etag,t.sha256,env.STREAM_SCANNER_VERSION).run();
  return json({reference:id,asset_id:t.id,status:'verified_awaiting_release'},201);
 }catch(e){if(/stream_(promotion|publication)_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'decision_conflict'},409);return json({error:'reconciliation_required'},503);}
}
