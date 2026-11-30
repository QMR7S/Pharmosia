// Unrouted pilot endpoint. Separate quarantine binding; no automatic release or asset readiness.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
import {inspectMp4Layout,sha256Hex} from './stream-intake.mjs';
const LIMIT=8*1024*1024;
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function readBounded(req,size){
 const reader=req.body?.getReader();if(!reader)return null;
 const out=new Uint8Array(size);let offset=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>size){await reader.cancel();return null;}out.set(value,offset);offset+=value.length;}return offset===size?out:null;}catch{return null;}
}
export async function uploadQuarantine(req,env,p){
 const url=new URL(req.url);
 if(url.pathname!=='/api/stream/upload')return json({error:'not_found'},404);
 if(req.method!=='POST')return json({error:'method'},405);
 if(env.STREAM_UPLOAD_ENABLED!=='true'||!env.DB||!env.VIDEO_QUARANTINE||!env.VIDEO_PRIVATE||env.VIDEO_QUARANTINE===env.VIDEO_PRIVATE||!env.STREAM_RATE_LIMIT)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'origin'},403);
 if(!allowed(p,['instructor']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const lesson=url.searchParams.get('lesson'),length=req.headers.get('Content-Length'),size=Number(length);
 if(!idOk(lesson)||url.searchParams.getAll('lesson').length!==1||!/^[0-9]{1,8}$/.test(length||'')||!Number.isSafeInteger(size)||size<32||size>LIMIT)return json({error:'invalid_size_or_lesson'},400);
 if(req.headers.get('Content-Type')!=='video/mp4'||req.headers.has('Content-Encoding'))return json({error:'invalid_media_type'},415);
 const db=env.DB,sh=await hash(token);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'upload:'+p.id})).success)return json({error:'rate_limited'},429);
  // Cheap ownership/session/license check before consuming the upload; SQL trigger repeats atomically.
  const eligible=await q(db,"SELECT 1 AS ok FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor' JOIN sessions s ON s.user_id=u.id WHERE l.id=? AND l.kind='video' AND c.status='draft' AND a.status IN ('draft','active') AND u.id=? AND u.status='active' AND ip.verification_status='approved' AND s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch())) AND NOT EXISTS(SELECT 1 FROM stream_upload_attempts WHERE lesson_id=l.id)",lesson,p.id,sh).first();
  if(!eligible)return json({error:'not_found_or_not_editable'},404);
  const bytes=await readBounded(req,size);if(!bytes)return json({error:'length_mismatch'},400);
  const layout=await inspectMp4Layout(async(o,n)=>bytes.subarray(o,o+n),size);if(!layout.ok)return json({error:'invalid_container'},422);
  const checksum=await crypto.subtle.digest('SHA-256',bytes),digest=sha256Hex(checksum),id=crypto.randomUUID(),key='quarantine/'+id+'.mp4';
  try{await q(db,'INSERT INTO stream_upload_attempts(id,lesson_id,owner_id,session_hash,object_key,bytes,sha256) VALUES (?,?,?,?,?,?,?)',id,lesson,p.id,sh,key,size,digest).run();}catch(e){if(/stream_upload_denied/.test(String(e)))return json({error:'upload_not_allowed'},409);throw e;}
  try{
   const stored=await env.VIDEO_QUARANTINE.put(key,bytes,{onlyIf:new Headers({'If-None-Match':'*'}),sha256:checksum,httpMetadata:{contentType:'video/mp4',cacheControl:'private, no-store'}});
   if(!stored||stored.size!==size||sha256Hex(stored.checksums?.sha256)!==digest||!/^[A-Za-z0-9_-]{1,128}$/.test(stored.etag||''))throw Error('uncertain');
   await q(db,"INSERT INTO stream_upload_results(attempt_id,status,etag) VALUES (?,'stored',?)",id,stored.etag).run();
   return json({id,status:'quarantined',bytes:size,requires_scan:true},201);
  }catch{
   // Never retry or overwrite automatically. An ambiguous write requires operator reconciliation.
   try{await q(db,"INSERT OR IGNORE INTO stream_upload_results(attempt_id,status) VALUES (?,'uncertain')",id).run();}catch{}
   return json({id,status:'reconciliation_required'},503);
  }
 }catch{return json({error:'unavailable'},503);}
}
