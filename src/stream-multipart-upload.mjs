// Source-only, deliberately not registered in the Worker router.
// External mutations are attempted once only, after durable SQL intent.
// No publication, overwrite, deletion, or automatic retry.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
import {sha256Hex} from './stream-intake.mjs';
import {validateLectureManifest,completionParts} from './stream-multipart-plan.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const uploadIdOk=x=>typeof x==='string'&&x.length>0&&x.length<=2048&&!/[\x00-\x1f\x7f]/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function read(req,limit,exact=false){
 const reader=req.body?.getReader();if(!reader)return null;
 const out=new Uint8Array(limit);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.byteLength>limit){void reader.cancel().catch(()=>{});return null;}out.set(value,n);n+=value.byteLength;}return exact&&n!==limit?null:out.subarray(0,n);}catch{return null;}
}
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||req.headers.has('Content-Encoding'))return null;
 const b=await read(req,20000);try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));}catch{return null;}
}
const conflict=()=>json({error:'operation_not_allowed'},409);
const uncertain=id=>json({id,status:'reconciliation_required'},503);
const keyFor=id=>'quarantine/multipart/'+id+'.mp4';
export async function multipartUpload(req,env,p){
 const url=new URL(req.url),op=url.pathname.split('/').at(-1);
 if(!['reserve','part','complete','status','list'].includes(op)||url.pathname!=='/api/studio/multipart/'+op)return json({error:'not_found'},404);
 if(req.method!==(['status','list'].includes(op)?'GET':'POST'))return json({error:'method'},405);
 if(env.PREVIEW_MODE!=='true'||env.STREAM_MULTIPART_ENABLED!=='true'||!env.DB||!env.STREAM_RATE_LIMIT||!env.VIDEO_QUARANTINE||!env.VIDEO_PRIVATE||env.VIDEO_QUARANTINE===env.VIDEO_PRIVATE)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||(!['status','list'].includes(op)&&!sameOrigin(req,env.PUBLIC_ORIGIN)))return json({error:'origin'},403);
 if(!allowed(p,['instructor']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const db=env.DB,bucket=env.VIDEO_QUARANTINE,sh=await hash(token);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'multipart:'+p.id})).success)return json({error:'rate_limited'},429);
  // Recheck actual live account and role for all requests, including read-only status.
  if(!await q(db,"SELECT 1 AS ok FROM sessions s JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor' WHERE s.token_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch()",sh,p.id).first())return json({error:'unauthenticated'},401);
  if(op==='reserve'){
   const b=await body(req),m=validateLectureManifest(b);if(!m||!idOk(b.lesson_id))return json({error:'invalid_manifest'},400);
   const id=crypto.randomUUID(),key=keyFor(id);
   // Trigger repeats ownership, current license, quota and unique lesson checks atomically.
   await q(db,'INSERT INTO multipart_reservations(id,lesson_id,owner_id,session_hash,object_key,bytes,sha256,manifest,expires_at) VALUES (?,?,?,?,?,?,?,?,unixepoch()+86400)',id,b.lesson_id,p.id,sh,key,m.bytes,m.sha256,JSON.stringify(m.parts)).run();
   try{
    const upload=await bucket.createMultipartUpload(key,{httpMetadata:{contentType:'video/mp4',cacheControl:'private, no-store'}});
    if(upload?.key!==key||!uploadIdOk(upload.uploadId))return uncertain(id);
    await q(db,'INSERT INTO multipart_storage_receipts(reservation_id,upload_id) VALUES (?,?)',id,upload.uploadId).run();
    return json({id,status:'awaiting_parts',parts:m.parts.length},201);
   }catch{return uncertain(id);}
  }
  if(op==='list'){
   const raw=url.searchParams.get('page')??'0',page=Number(raw);
   if(!/^(0|[1-9][0-9]{0,2})$/.test(raw)||page>100||url.searchParams.getAll('page').length>1)return json({error:'invalid_page'},400);
   const rows=await q(db,`SELECT reservation_id,lesson_id,bytes,expires_at,expected_parts,received_parts,status FROM ${env.MULTIPART_SCAN_ENABLED==='true'?'multipart_scan_journal_status':'multipart_journal_status'} WHERE owner_id=? ORDER BY expires_at DESC,reservation_id LIMIT 31 OFFSET ?`,p.id,page*30).all();
   return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
  }
  const id=url.searchParams.get('id');if(!idOk(id)||url.searchParams.getAll('id').length!==1)return json({error:'invalid_id'},400);
  if(op==='status'){
   const status=await q(db,`SELECT reservation_id,lesson_id,bytes,expires_at,expected_parts,received_parts,status FROM ${env.MULTIPART_SCAN_ENABLED==='true'?'multipart_scan_journal_status':'multipart_journal_status'} WHERE reservation_id=? AND owner_id=?`,id,p.id).first();
   return status?json(status):json({error:'not_found'},404);
  }
  const row=await q(db,'SELECT r.id,r.object_key,r.bytes,r.sha256,r.manifest,s.upload_id FROM multipart_reservations r JOIN multipart_storage_receipts s ON s.reservation_id=r.id JOIN multipart_eligible_sessions e ON e.lesson_id=r.lesson_id AND e.owner_id=r.owner_id AND e.session_hash=? WHERE r.id=? AND r.owner_id=? AND r.expires_at>unixepoch()',sh,id,p.id).first();
  if(!row||row.object_key!==keyFor(id)||!uploadIdOk(row.upload_id))return json({error:'not_found_or_not_editable'},404);
  const manifest=validateLectureManifest({bytes:row.bytes,sha256:row.sha256,parts:JSON.parse(row.manifest)});if(!manifest)return conflict();
  if(op==='part'){
   const raw=url.searchParams.get('part'),n=Number(raw);
   if(!/^[1-9][0-9]?$/.test(raw||'')||url.searchParams.getAll('part').length!==1||!manifest.parts[n-1])return json({error:'invalid_part'},400);
   const part=manifest.parts[n-1];
   if(req.headers.get('Content-Type')!=='application/octet-stream'||req.headers.has('Content-Encoding')||req.headers.get('Content-Length')!==String(part.bytes))return json({error:'invalid_part_headers'},400);
   const bytes=await read(req,part.bytes,true);if(!bytes||sha256Hex(await crypto.subtle.digest('SHA-256',bytes))!==part.sha256)return json({error:'part_integrity_mismatch'},422);
   const claim=crypto.randomUUID();
   // Only one successful claim may call uploadPart, even on concurrent requests.
   await q(db,'INSERT INTO multipart_part_claims(id,reservation_id,part_number,session_hash,lease_until) VALUES (?,?,?,?,unixepoch()+120)',claim,id,n,sh).run();
   try{
    const upload=bucket.resumeMultipartUpload(row.object_key,row.upload_id);
    const result=await upload.uploadPart(n,bytes);
    if(result?.partNumber!==n||!idOk(result.etag))return uncertain(id);
    await q(db,'INSERT INTO multipart_part_receipts(claim_id,bytes,sha256,etag) VALUES (?,?,?,?)',claim,part.bytes,part.sha256,result.etag).run();
    return json({id,part:n,status:'part_recorded'},201);
   }catch{return uncertain(id);}
  }
  if(req.body!==null)return json({error:'unexpected_body'},400);
  const receipts=await q(db,'SELECT part_number AS partNumber,bytes,sha256,etag FROM multipart_completion_parts WHERE reservation_id=? ORDER BY part_number',id).all();
  const parts=completionParts(manifest,receipts.results);if(!parts)return conflict();
  await q(db,'INSERT INTO multipart_completion_intents(reservation_id,session_hash) VALUES (?,?)',id,sh).run();
  try{
   const upload=bucket.resumeMultipartUpload(row.object_key,row.upload_id),object=await upload.complete(parts);
   if(object?.key!==row.object_key||object.size!==row.bytes||!idOk(object.etag)||object.httpMetadata?.contentType!=='video/mp4')return uncertain(id);
   await q(db,'INSERT INTO multipart_completion_receipts(reservation_id,bytes,etag) VALUES (?,?,?)',id,object.size,object.etag).run();
   return json({id,status:'quarantined_integrity_pending'},201);
  }catch{return uncertain(id);}
 }catch(e){if(/multipart_(reservation|quota|manifest|claim|completion)_denied|UNIQUE constraint/.test(String(e)))return conflict();return json({error:'unavailable'},503);}
}
