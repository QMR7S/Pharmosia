// Source-only internal job consumer. No HTTP route or scheduled trigger.
// The integrity binding must be a private, independently reviewed streaming verifier service.
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
async function strictVerdict(response,job,signal){
 if(response.status!==200||response.redirected||response.type==='opaqueredirect'||(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||response.headers.has('Content-Encoding')){void response.body?.cancel().catch(()=>{});return false;}
 const reader=response.body?.getReader();if(!reader)return false;const bytes=new Uint8Array(4096);let n=0;
 const cancel=()=>{void reader.cancel().catch(()=>{});};if(signal.aborted){cancel();return false;}signal.addEventListener('abort',cancel,{once:true});
 try{while(true){const {done,value}=await reader.read();if(signal.aborted)return false;if(done)break;if(n+value.byteLength>bytes.length){void reader.cancel().catch(()=>{});return false;}bytes.set(value,n);n+=value.byteLength;}
 const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,n)));
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&v.bytes===job.bytes&&v.sha256===job.sha256&&v.integrity_verified===true;
 }catch{return false;}finally{signal.removeEventListener('abort',cancel);}
}
export async function runMultipartIntegrity(env,jobId,{timeoutMs=180000}={}){
 if(env.PREVIEW_MODE!=='true'||env.STREAM_MULTIPART_ENABLED!=='true'||env.MULTIPART_INTEGRITY_ENABLED!=='true'||!env.DB||!env.VIDEO_QUARANTINE||!env.VIDEO_PRIVATE||env.VIDEO_QUARANTINE===env.VIDEO_PRIVATE||typeof env.MULTIPART_INTEGRITY?.fetch!=='function'||!idOk(jobId)||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>180000)return {status:'disabled'};
 const db=env.DB;
 let job;
 try{
 job=await q(db,'SELECT j.id,j.bytes,j.sha256,j.etag,q.object_key,q.reservation_id FROM multipart_integrity_jobs j JOIN multipart_quarantined_objects q ON q.reservation_id=j.reservation_id AND q.etag=j.etag AND q.bytes=j.bytes AND q.sha256=j.sha256 WHERE j.id=?',jobId).first();
 if(!job||job.object_key!=='quarantine/multipart/'+job.reservation_id+'.mp4'||!idOk(job.etag)||!Number.isSafeInteger(job.bytes)||job.bytes<=8388608||job.bytes>536870912||!/^[a-f0-9]{64}$/.test(job.sha256))return {status:'not_claimed'};
 await q(db,'INSERT INTO multipart_integrity_claims(job_id) VALUES (?)',jobId).run();
 }catch{return {status:'not_claimed'};}
 // Never retry a claimed job automatically, including after a timeout.
 const ac=new AbortController();let timer;
 const deadline=new Promise(resolve=>{timer=setTimeout(()=>{ac.abort();resolve(false)},timeoutMs)});
 const task=(async()=>{try{
 const object=await env.VIDEO_QUARANTINE.get(job.object_key,{onlyIf:{etagMatches:job.etag}});
 if(ac.signal.aborted||!object||object.key!==job.object_key||object.etag!==job.etag||object.size!==job.bytes||object.httpMetadata?.contentType!=='video/mp4'||(object.httpMetadata.contentEncoding&&object.httpMetadata.contentEncoding!=='identity')||!object.body){void object?.body?.cancel().catch(()=>{});return false;}
 const response=await env.MULTIPART_INTEGRITY.fetch('https://integrity.internal/verify',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/octet-stream','X-Expected-Bytes':String(job.bytes),'X-Content-SHA256':job.sha256},body:object.body,signal:ac.signal});
 return !ac.signal.aborted&&await strictVerdict(response,job,ac.signal);
 }catch{return false;}})();
 let verified=false;try{verified=await Promise.race([task,deadline]);}finally{clearTimeout(timer);ac.abort();}
 try{
 await q(db,'INSERT INTO multipart_integrity_results(job_id,outcome) VALUES (?,?)',jobId,verified?'verified':'unverified').run();
 return {status:verified?'integrity_verified_scan_required':'integrity_unverified_reconciliation_required'};
 }catch{return {status:'reconciliation_required'};}
}

// Trusted internal dispatcher candidate only. No public or cron route.
// Runs at most one queued job; SQL serial guard is the authoritative concurrency gate.
export async function runNextMultipartIntegrity(env,options){
 if(env.PREVIEW_MODE!=='true'||env.STREAM_MULTIPART_ENABLED!=='true'||env.MULTIPART_INTEGRITY_ENABLED!=='true'||env.MULTIPART_DISPATCH_ENABLED!=='true'||!env.DB)return {status:'disabled'};
 try{
  const blocked=await q(env.DB,"SELECT status FROM multipart_integrity_watchdog WHERE status IN ('running_unconfirmed','stalled_reconciliation_required') ORDER BY claimed_at LIMIT 1").first();
  if(blocked)return {status:blocked.status};
  const next=await q(env.DB,"SELECT job_id FROM multipart_integrity_watchdog WHERE status='queued' ORDER BY queued_at,job_id LIMIT 1").first();
  return next?runMultipartIntegrity(env,next.job_id,options):{status:'idle'};
 }catch{return {status:'unavailable'};}
}
