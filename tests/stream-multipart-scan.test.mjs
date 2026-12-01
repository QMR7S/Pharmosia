import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runMultipartScan} from '../src/stream-multipart-scan.mjs';
const job={job_id:'job',reservation_id:'res',object_key:'quarantine/multipart/res.mp4',bytes:8388609,sha256:'a'.repeat(64),etag:'etag'};
const valid={bytes:job.bytes,sha256:job.sha256,scanner_version:'pharmosia-large-scanner-v1',malware_clean:true,codec_profile:'h264-aac',container_valid:true};
function fixture(fetch,objectOverrides={}){
 const results=[];let calls=0;
 const env={PREVIEW_MODE:'true',STREAM_MULTIPART_ENABLED:'true',MULTIPART_SCAN_ENABLED:'true',MULTIPART_SCAN_VERSION:valid.scanner_version,
  VIDEO_PRIVATE:{},VIDEO_QUARANTINE:{get:async()=>({key:job.object_key,etag:job.etag,size:job.bytes,httpMetadata:{contentType:'video/mp4'},body:new Response('fixture').body,...objectOverrides})},
  MULTIPART_SCANNER:{fetch:async(...a)=>{calls++;return fetch(...a)}},
  DB:{prepare(sql){return{bind(...params){return{first:async()=>job,run:async()=>{if(sql.includes('multipart_scan_results'))results.push(params[1]);}}}}}}};
 return {env,results,calls:()=>calls};
}
test('large scanner refuses every malformed or non-clean verdict and never marks integrity alone as clean',async()=>{
 for(const bad of [{...valid,sha256:'b'.repeat(64)},{...valid,bytes:1},{...valid,scanner_version:'wrong'},{...valid,malware_clean:false},{...valid,codec_profile:'unknown'},{...valid,container_valid:false},{...valid,extra:true},{bytes:job.bytes,sha256:job.sha256,integrity_verified:true}]){
  const f=fixture(async()=>Response.json(bad));
  assert.equal((await runMultipartScan(f.env,'job')).status,'scan_unverified_reconciliation_required');assert.deepEqual(f.results,['unverified']);
 }
 for(const make of [()=>new Response('x'.repeat(4097),{headers:{'Content-Type':'application/json'}}),()=>new Response('bad',{status:503}),()=>new Response(JSON.stringify(valid),{headers:{'Content-Type':'text/plain'}}),()=>new Response(new Uint8Array([255]),{headers:{'Content-Type':'application/json'}})]){
  const f=fixture(async()=>make());assert.equal((await runMultipartScan(f.env,'job')).status,'scan_unverified_reconciliation_required');assert.deepEqual(f.results,['unverified']);
 }
});
test('large scanner denies changed R2 metadata and disabled environments; hard timeout records unverified',async()=>{
 const changed=fixture(async()=>Response.json(valid),{etag:'changed'});
 assert.equal((await runMultipartScan(changed.env,'job')).status,'scan_unverified_reconciliation_required');assert.equal(changed.calls(),0);
 const f=fixture(async()=>new Promise(()=>{}));
 assert.equal((await runMultipartScan({...f.env,PREVIEW_MODE:'false'},'job')).status,'disabled');
 assert.equal((await runMultipartScan({...f.env,MULTIPART_SCAN_VERSION:'wrong'},'job')).status,'disabled');
 assert.equal(f.calls(),0);
 assert.equal((await runMultipartScan(f.env,'job',{timeoutMs:10})).status,'scan_unverified_reconciliation_required');assert.deepEqual(f.results,['unverified']);
});
