import {test} from 'node:test';
import assert from 'node:assert/strict';
import {planLectureParts,validateLectureManifest,completionParts,PART_BYTES,MAX_MULTIPART_BYTES} from '../src/stream-multipart-plan.mjs';
const a='a'.repeat(64),b='b'.repeat(64);
test('Multipart planning: fixed aligned parts, bounded total, short final part only',()=>{
 assert.equal(planLectureParts(PART_BYTES),null);assert.equal(planLectureParts(MAX_MULTIPART_BYTES+1),null);assert.equal(planLectureParts(Infinity),null);assert.equal(planLectureParts(9.5),null);
 assert.deepEqual(planLectureParts(PART_BYTES+1),[{partNumber:1,offset:0,bytes:PART_BYTES},{partNumber:2,offset:PART_BYTES,bytes:1}]);
 const full=planLectureParts(MAX_MULTIPART_BYTES);assert.equal(full.length,64);assert.ok(full.every(p=>p.bytes===PART_BYTES));assert.equal(full.at(-1).offset+full.at(-1).bytes,MAX_MULTIPART_BYTES);
});
test('Multipart manifest rejects wrong size, duplicates, reorder and invalid hashes',()=>{
 const input={bytes:PART_BYTES+1,sha256:a,parts:[{partNumber:1,bytes:PART_BYTES,sha256:a},{partNumber:2,bytes:1,sha256:b}]};
 const m=validateLectureManifest(input);assert.ok(m);assert.ok(Object.isFrozen(m.parts[0]));
 for(const p of [[input.parts[1],input.parts[0]],[input.parts[0],input.parts[0]],[input.parts[0]], [{...input.parts[0],bytes:1},input.parts[1]], [{...input.parts[0],sha256:'bad'},input.parts[1]]])assert.equal(validateLectureManifest({...input,parts:p}),null);
 assert.equal(validateLectureManifest({...input,sha256:'bad'}),null);
});
test('Completion requires all exact server receipts, orders parts, rejects duplicates and changed hashes',()=>{
 const m=validateLectureManifest({bytes:PART_BYTES+1,sha256:a,parts:[{partNumber:1,bytes:PART_BYTES,sha256:a},{partNumber:2,bytes:1,sha256:b}]});
 const r=[{partNumber:1,bytes:PART_BYTES,sha256:a,etag:'one'},{partNumber:2,bytes:1,sha256:b,etag:'two'}];
 assert.deepEqual(completionParts(m,[r[1],r[0]]),[{partNumber:1,etag:'one'},{partNumber:2,etag:'two'}]);
 assert.equal(completionParts(m,[r[0]]),null);assert.equal(completionParts(m,[r[0],r[0]]),null);assert.equal(completionParts(m,[r[0],{...r[1],sha256:a}]),null);assert.equal(completionParts(m,[r[0],{...r[1],etag:'bad etag'}]),null);
});
