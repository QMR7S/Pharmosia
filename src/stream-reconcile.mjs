// Source-only recovery of uncertain writes; never writes/deletes objects or makes them playable.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
import {sha256Hex,inspectMp4Layout} from './stream-intake.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function bounded(reader,limit,exact=false){
 if(!reader)return null;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null;}chunks.push(value);}if(exact&&size!==limit)return null;const out=new Uint8Array(size);let off=0;for(const x of chunks){out.set(x,off);off+=x.byteLength;}return out;}catch{return null;}
}
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 try{const b=await bounded(req.body?.getReader(),4096);if(!b)return null;const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null;}catch{return null;}
}
export async function streamReconcile(req,env,p){
 const url=new URL(req.url),recover=url.pathname==='/api/control/stream/reconcile',status=url.pathname==='/api/studio/stream/status';
 if(!recover&&!status)return json({error:'not_found'},404);
 if(req.method!==(recover?'POST':'GET'))return json({error:'method'},405);
 if(env.STREAM_UPLOAD_ENABLED!=='true'||!env.DB||!env.STREAM_RATE_LIMIT)return json({error:'disabled'},503);
 if(recover&&(env.STREAM_CONTROL_ENABLED!=='true'||env.CONTROL_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'||!env.VIDEO_QUARANTINE))return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||(recover&&!sameOrigin(req,env.PUBLIC_ORIGIN)))return json({error:'origin'},403);
 if(!allowed(p,recover?['owner']:['instructor']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'stream-reconcile:'+p.id})).success)return json({error:'rate_limited'},429);
  const db=env.DB,sh=await hash(token);
  const session=await q(db,"SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE s.token_hash=? AND u.id=? AND r.role_code=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch()",sh,p.id,recover?'owner':'instructor').first();
  if(!session)return json({error:'unauthenticated'},401);
  if(status){
   const lesson=url.searchParams.get('lesson');if(!idOk(lesson)||url.searchParams.getAll('lesson').length!==1)return json({error:'invalid_input'},400);
   const row=await q(db,"SELECT t.id,t.bytes,CASE WHEN ready.attempt_id IS NOT NULL THEN 'quarantined' WHEN r.attempt_id IS NULL AND t.created_at>unixepoch()-120 THEN 'pending' ELSE 'reconciliation_required' END AS status FROM stream_upload_attempts t JOIN lessons l ON l.id=t.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id LEFT JOIN stream_upload_results r ON r.attempt_id=t.id LEFT JOIN stream_upload_ready ready ON ready.attempt_id=t.id WHERE t.lesson_id=? AND t.owner_id=? AND a.owner_id=t.owner_id",lesson,p.id).first();
   return json({upload:row||null});
  }
  const m=await q(db,"SELECT m.id FROM admin_mfa_sessions m WHERE m.session_hash=? AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()",sh).first();
  if(!m)return json({error:'mfa_required'},403);
  const b=await body(req);
  if(!idOk(b?.attempt_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500)return json({error:'invalid_input'},400);
  const t=await q(db,"SELECT t.id,t.object_key,t.bytes,t.sha256 FROM stream_upload_attempts t JOIN lessons l ON l.id=t.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id LEFT JOIN stream_upload_results r ON r.attempt_id=t.id LEFT JOIN stream_upload_reconciliations x ON x.attempt_id=t.id WHERE t.id=? AND t.owner_id=a.owner_id AND t.owner_id<>? AND c.status IN ('draft','review') AND a.status IN ('draft','active') AND l.kind='video' AND x.id IS NULL AND (r.status='uncertain' OR (r.attempt_id IS NULL AND t.created_at<=unixepoch()-120))",b.attempt_id,p.id).first();
  if(!t||t.object_key!=='quarantine/'+t.id+'.mp4'||!Number.isSafeInteger(t.bytes)||t.bytes<32||t.bytes>8388608)return json({error:'reconciliation_conflict'},409);
  const o=await env.VIDEO_QUARANTINE.get(t.object_key);
  if(!o||o.size!==t.bytes||sha256Hex(o.checksums?.sha256)!==t.sha256||!/^[A-Za-z0-9_-]{1,128}$/.test(o.etag||'')||o.httpMetadata?.contentType!=='video/mp4'||(o.httpMetadata.contentEncoding&&o.httpMetadata.contentEncoding!=='identity')||!o.body){if(o?.body)await o.body.cancel().catch(()=>{});return json({error:'object_not_verified'},409);}
  const bytes=await bounded(o.body.getReader(),t.bytes,true);
  if(!bytes||sha256Hex(await crypto.subtle.digest('SHA-256',bytes))!==t.sha256||!(await inspectMp4Layout(async(o,n)=>bytes.subarray(o,o+n),t.bytes)).ok)return json({error:'object_not_verified'},409);
  const id=crypto.randomUUID();
  await q(db,'INSERT INTO stream_upload_reconciliations(id,attempt_id,actor_id,session_hash,mfa_id,etag,sha256,reason) VALUES (?,?,?,?,?,?,?,?)',id,t.id,p.id,sh,m.id,o.etag,t.sha256,b.reason.trim()).run();
  return json({reference:id,status:'quarantined',requires_scan:true},201);
 }catch(e){if(/stream_reconciliation_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'reconciliation_conflict'},409);return json({error:'unavailable'},503);}
}
