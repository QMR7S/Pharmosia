// Source-only asynchronous large scanner consumer. Never called by public HTTP or cron yet.
const VERSION='pharmosia-large-scanner-v1';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
function enabled(env){
 return env?.PREVIEW_MODE==='true'&&env.STREAM_MULTIPART_ENABLED==='true'&&env.MULTIPART_SCAN_ENABLED==='true'&&env.MULTIPART_SCAN_VERSION===VERSION&&!!env.DB&&!!env.VIDEO_QUARANTINE&&!!env.VIDEO_PRIVATE&&env.VIDEO_QUARANTINE!==env.VIDEO_PRIVATE&&typeof env.MULTIPART_SCANNER?.fetch==='function';
}
async function verdict(response,job,signal){
 if(response.status!==200||response.redirected||response.type==='opaqueredirect'||(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||response.headers.has('Content-Encoding')){void response.body?.cancel().catch(()=>{});return false;}
 const reader=response.body?.getReader();if(!reader)return false;const buffer=new Uint8Array(4096);let size=0;
 const cancel=()=>{void reader.cancel().catch(()=>{});};
 if(signal.aborted){cancel();return false;}signal.addEventListener('abort',cancel,{once:true});
 try{
  while(true){const {done,value}=await reader.read();if(signal.aborted)return false;if(done)break;if(size+value.byteLength>buffer.length){cancel();return false;}buffer.set(value,size);size+=value.byteLength;}
  const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)));
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===6&&v.bytes===job.bytes&&v.sha256===job.sha256&&v.scanner_version===VERSION&&v.malware_clean===true&&v.codec_profile==='h264-aac'&&v.container_valid===true;
 }catch{return false;}finally{signal.removeEventListener('abort',cancel);}
}
export async function runMultipartScan(env,jobId,{timeoutMs=900000}={}){
 if(!enabled(env)||!idOk(jobId)||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>900000)return {status:'disabled'};
 const db=env.DB;let job;
 try{
  job=await q(db,'SELECT job_id,reservation_id,object_key,bytes,sha256,etag FROM multipart_scan_eligible WHERE job_id=?',jobId).first();
  if(!job||!idOk(job.reservation_id)||job.object_key!=='quarantine/multipart/'+job.reservation_id+'.mp4'||!idOk(job.etag)||!Number.isSafeInteger(job.bytes)||job.bytes<=8388608||job.bytes>536870912||!/^[a-f0-9]{64}$/.test(job.sha256))return {status:'not_claimed'};
  await q(db,'INSERT INTO multipart_scan_claims(job_id,scanner_version) VALUES (?,?)',jobId,VERSION).run();
 }catch{return {status:'not_claimed'};}
 const ac=new AbortController();let timer;
 const deadline=new Promise(resolve=>{timer=setTimeout(()=>{ac.abort();resolve(false)},timeoutMs)});
 const task=(async()=>{try{
  const object=await env.VIDEO_QUARANTINE.get(job.object_key,{onlyIf:{etagMatches:job.etag}});
  if(ac.signal.aborted||!object||object.key!==job.object_key||object.etag!==job.etag||object.size!==job.bytes||object.httpMetadata?.contentType!=='video/mp4'||(object.httpMetadata.contentEncoding&&object.httpMetadata.contentEncoding!=='identity')||!object.body){void object?.body?.cancel().catch(()=>{});return false;}
  const response=await env.MULTIPART_SCANNER.fetch('https://large-scanner.internal/scan',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/octet-stream','X-Expected-Bytes':String(job.bytes),'X-Content-SHA256':job.sha256},body:object.body,signal:ac.signal});
  return !ac.signal.aborted&&await verdict(response,job,ac.signal);
 }catch{return false;}})();
 let verified=false;try{verified=await Promise.race([task,deadline]);}finally{clearTimeout(timer);ac.abort();}
 try{
  await q(db,'INSERT INTO multipart_scan_results(job_id,outcome) VALUES (?,?)',jobId,verified?'verified':'unverified').run();
  return {status:verified?'scan_verified_release_required':'scan_unverified_reconciliation_required'};
 }catch{return {status:'reconciliation_required'};}
}
export async function runNextMultipartScan(env,options){
 if(!enabled(env)||env.MULTIPART_SCAN_DISPATCH_ENABLED!=='true')return {status:'disabled'};
 try{
  const blocked=await q(env.DB,"SELECT status FROM multipart_scan_watchdog WHERE status IN ('running_unconfirmed','stalled_reconciliation_required') ORDER BY claimed_at LIMIT 1").first();
  if(blocked)return {status:blocked.status};
  const next=await q(env.DB,"SELECT job_id FROM multipart_scan_watchdog WHERE status='queued' ORDER BY queued_at,job_id LIMIT 1").first();
  return next?runMultipartScan(env,next.job_id,options):{status:'idle'};
 }catch{return {status:'unavailable'};}
}
