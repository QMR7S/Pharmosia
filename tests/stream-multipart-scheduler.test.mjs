import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scheduledIntegrity,INTEGRITY_CRON} from '../src/stream-multipart-scheduler.mjs';
function fixture(rows=[]){
 let calls=[];
 return {calls,env:{PREVIEW_MODE:'true',MULTIPART_SCHEDULER_ENABLED:'true',STREAM_MULTIPART_ENABLED:'true',MULTIPART_INTEGRITY_ENABLED:'true',MULTIPART_DISPATCH_ENABLED:'true',VIDEO_QUARANTINE:{},VIDEO_PRIVATE:{},MULTIPART_INTEGRITY:{fetch(){throw Error('unexpected network')}},DB:{prepare(sql){calls.push(sql);return {bind(){return {first:async()=>rows.shift()??null}}}}}}};
}
test('scheduler denies absent or wrong cron, production, missing switches and missing/distinct bindings before DB access',async()=>{
 const {env,calls}=fixture();
 for(const controller of [null,{}, {cron:'* * * * *'}])assert.deepEqual(await scheduledIntegrity(controller,env),{status:'disabled'});
 for(const key of ['PREVIEW_MODE','MULTIPART_SCHEDULER_ENABLED','STREAM_MULTIPART_ENABLED','MULTIPART_INTEGRITY_ENABLED','MULTIPART_DISPATCH_ENABLED','DB','VIDEO_QUARANTINE','VIDEO_PRIVATE','MULTIPART_INTEGRITY'])assert.deepEqual(await scheduledIntegrity({cron:INTEGRITY_CRON},{...env,[key]:undefined}),{status:'disabled'});
 assert.deepEqual(await scheduledIntegrity({cron:INTEGRITY_CRON},{...env,VIDEO_PRIVATE:env.VIDEO_QUARANTINE}),{status:'disabled'});
 assert.equal(calls.length,0);
});
test('scheduler stops for stalled work; idle dispatch performs only read queries',async()=>{
 for(const status of ['running_unconfirmed','stalled_reconciliation_required']){
  const {env,calls}=fixture([{status}]);
  assert.deepEqual(await scheduledIntegrity({cron:INTEGRITY_CRON},env),{status});
  assert.equal(calls.length,1);assert.match(calls[0],/^SELECT /);
 }
 const {env,calls}=fixture();
 assert.deepEqual(await scheduledIntegrity({cron:INTEGRITY_CRON},env),{status:'idle'});
 assert.equal(calls.length,2);assert.ok(calls.every(s=>s.startsWith('SELECT ')));
});
