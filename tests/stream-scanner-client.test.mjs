import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requestScannerVerdict} from '../src/stream-scanner-client.mjs';
const bytes=new Uint8Array(64),digest='a'.repeat(64),version='scanner-v1';
const verdict={sha256:digest,scanner_version:version,malware_clean:true,codec_profile:'h264-aac',container_valid:true};
const call=(fetch,options)=>requestScannerVerdict({fetch},bytes,digest,version,options);
test('Scanner binding uses fixed endpoint, no redirects and exact verified response',async()=>{
 const result=await call(async(url,init)=>{assert.equal(url,'https://scanner.internal/scan');assert.equal(init.redirect,'manual');assert.equal(init.method,'POST');assert.equal(init.headers['X-Content-SHA256'],digest);assert.deepEqual(init.body,bytes);return Response.json(verdict)});
 assert.deepEqual(result,{ok:true});
 for(const v of [{...verdict,sha256:'b'.repeat(64)},{...verdict,scanner_version:'old'},{...verdict,malware_clean:false},{...verdict,container_valid:false},{...verdict,codec_profile:'other'}])assert.deepEqual(await call(async()=>Response.json(v)),{ok:false,reason:'scan_not_approved'});
});
test('Scanner binding rejects redirects, oversized and malformed or extra verdict data',async()=>{
 const invalid={ok:false,reason:'scan_unavailable'};
 for(const factory of [()=>new Response(null,{status:302,headers:{Location:'https://example.test'}}),()=>new Response(JSON.stringify(verdict)),()=>Response.json({...verdict,extra:true}),()=>Response.json([verdict]),()=>new Response('x'.repeat(4097),{headers:{'Content-Type':'application/json'}}),()=>new Response(new Uint8Array([255]),{headers:{'Content-Type':'application/json'}}),()=>new Response(JSON.stringify(verdict),{headers:{'Content-Type':'application/json','Content-Encoding':'gzip'}})])assert.deepEqual(await call(async()=>factory()),invalid);
});
test('Scanner deadline covers stalled fetch and stalled response body',async()=>{
 let aborted=false;
 assert.equal((await call(async(_u,o)=>{o.signal.addEventListener('abort',()=>{aborted=true});return new Promise(()=>{});},{timeoutMs:25})).ok,false);assert.equal(aborted,true);
 let cancelled=false;
 assert.equal((await call(async()=>new Response(new ReadableStream({start(){},cancel(){cancelled=true}}),{headers:{'Content-Type':'application/json'}}),{timeoutMs:25})).ok,false);assert.equal(cancelled,true);
});
