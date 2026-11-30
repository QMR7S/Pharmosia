// Source-only owner recovery. No provider mutations, no automatic retry, no release.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||req.headers.has('Content-Encoding'))return null;
 const reader=req.body?.getReader();if(!reader)return null;
 const bytes=new Uint8Array(4096);let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;if(n+value.byteLength>bytes.length){void reader.cancel().catch(()=>{});return null;}bytes.set(value,n);n+=value.byteLength;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));}catch{return null;}
}
export async function multipartOwner(req,env,p){
 const url=new URL(req.url),op=url.pathname.split('/').at(-1);
 if(!['list','freeze','recover','verify'].includes(op)||url.pathname!=='/api/control/multipart/'+op)return json({error:'not_found'},404);
 if(req.method!==(op==='list'?'GET':'POST'))return json({error:'method'},405);
 if(env.PREVIEW_MODE!=='true'||env.STREAM_MULTIPART_ENABLED!=='true'||env.MULTIPART_OWNER_ENABLED!=='true'||env.CONTROL_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'||!env.DB||!env.STREAM_RATE_LIMIT||!env.VIDEO_QUARANTINE||!env.VIDEO_PRIVATE||env.VIDEO_QUARANTINE===env.VIDEO_PRIVATE)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||(op!=='list'&&!sameOrigin(req,env.PUBLIC_ORIGIN)))return json({error:'origin'},403);
 if(!allowed(p,['owner']))return json({error:'forbidden'},p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 try{
 const db=env.DB,sh=await hash(token);
 if(!(await env.STREAM_RATE_LIMIT.limit({key:'multipart-owner:'+p.id})).success)return json({error:'rate_limited'},429);
 const m=await q(db,"SELECT m.id FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE m.session_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() ORDER BY m.verified_at DESC,m.id DESC LIMIT 1",sh,p.id).first();
 if(!m)return json({error:'mfa_required'},403);
 if(op==='list'){
  const raw=url.searchParams.get('page')??'0',page=Number(raw);if(!/^(0|[1-9][0-9]{0,2})$/.test(raw)||page>100||url.searchParams.getAll('page').length>1)return json({error:'invalid_page'},400);
  const rows=await q(db,`SELECT reservation_id,lesson_id,bytes,expires_at,expected_parts,received_parts,status FROM ${env.MULTIPART_SCAN_ENABLED==='true'?'multipart_scan_journal_status':'multipart_journal_status'} WHERE owner_id<>? ORDER BY expires_at DESC,reservation_id LIMIT 31 OFFSET ?`,p.id,page*30).all();
  return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 const b=await body(req);
 if(!idOk(b?.reservation_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500||b.confirm!==true)return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 if(op==='freeze'){
  await q(db,"INSERT INTO multipart_owner_actions(id,reservation_id,actor_id,session_hash,mfa_id,action,reason) VALUES (?,?,?,?,?,'freeze',?)",id,b.reservation_id,p.id,sh,m.id,b.reason.trim()).run();
  return json({reference:id,status:'frozen_reconciliation_required'},201);
 }
 if(op==='verify'){
  const t=await q(db,"SELECT q.reservation_id,q.bytes,q.sha256,q.etag FROM multipart_quarantined_objects q JOIN multipart_reservations r ON r.id=q.reservation_id WHERE q.reservation_id=? AND r.owner_id<>?",b.reservation_id,p.id).first();
  if(!t)return json({error:'reconciliation_conflict'},409);
  await q(db,'INSERT INTO multipart_integrity_jobs(id,reservation_id,actor_id,session_hash,mfa_id,bytes,sha256,etag,reason) VALUES (?,?,?,?,?,?,?,?,?)',id,t.reservation_id,p.id,sh,m.id,t.bytes,t.sha256,t.etag,b.reason.trim()).run();
  return json({reference:id,status:'integrity_queued'},201);
 }
 const t=await q(db,"SELECT r.id,r.object_key,r.bytes FROM multipart_reservations r JOIN multipart_completion_intents i ON i.reservation_id=r.id WHERE r.id=? AND r.owner_id<>? AND NOT EXISTS(SELECT 1 FROM multipart_completion_receipts x WHERE x.reservation_id=r.id) AND NOT EXISTS(SELECT 1 FROM multipart_owner_actions a WHERE a.reservation_id=r.id)",b.reservation_id,p.id).first();
 if(!t||t.object_key!=='quarantine/multipart/'+t.id+'.mp4')return json({error:'reconciliation_conflict'},409);
 const o=await env.VIDEO_QUARANTINE.head(t.object_key);
 if(!o||o.key!==t.object_key||o.size!==t.bytes||!idOk(o.etag)||o.httpMetadata?.contentType!=='video/mp4'||(o.httpMetadata.contentEncoding&&o.httpMetadata.contentEncoding!=='identity'))return json({error:'object_not_confirmed'},409);
 // HEAD establishes observed metadata only; independent full SHA-256 and scanning remain required.
 await q(db,"INSERT INTO multipart_owner_actions(id,reservation_id,actor_id,session_hash,mfa_id,action,reason,observed_bytes,observed_etag) VALUES (?,?,?,?,?,'recover_completion',?,?,?)",id,t.id,p.id,sh,m.id,b.reason.trim(),o.size,o.etag).run();
 return json({reference:id,status:'quarantined_integrity_pending'},201);
 }catch(e){if(/multipart_owner_denied|multipart_integrity_job_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'reconciliation_conflict'},409);return json({error:'unavailable'},503);}
}
