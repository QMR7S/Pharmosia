import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../scanner/verify_object.py',import.meta.url));
const data=Buffer.alloc(8388609,42),digest=createHash('sha256').update(data).digest('hex');
function run(input,n=data.length,sha=digest){return spawnSync('python3',[script,String(n),sha],{input,encoding:'utf8',timeout:15000,maxBuffer:16384});}
test('Whole multipart object integrity: streamed full SHA-256 matches exact length',()=>{
 const r=run(data);assert.equal(r.status,0,r.stderr);assert.deepEqual(JSON.parse(r.stdout),{bytes:data.length,sha256:digest,integrity_verified:true});
});
test('Whole object verifier rejects truncated, excess, modified and invalid inputs',()=>{
 const changed=Buffer.from(data);changed[changed.length-1]=43;
 for(const r of [run(data.subarray(0,-1)),run(Buffer.concat([data,Buffer.from([1])])),run(changed),run(data,data.length,'0'.repeat(64)),run(Buffer.alloc(0),536870913),run(Buffer.alloc(0),8388608),run(Buffer.alloc(0),data.length,'invalid')]){
  assert.equal(r.status,1,r.stderr);assert.deepEqual(JSON.parse(r.stdout),{error:'integrity_not_verified'});
 }
});
