// Candidate-only pure multipart planning. Does not allocate storage or authorize an upload.
export const PART_BYTES=8*1024*1024;
export const MAX_MULTIPART_BYTES=512*1024*1024;
const digestOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function planLectureParts(bytes){
 if(!Number.isSafeInteger(bytes)||bytes<=PART_BYTES||bytes>MAX_MULTIPART_BYTES)return null;
 return Array.from({length:Math.ceil(bytes/PART_BYTES)},(_,i)=>Object.freeze({partNumber:i+1,offset:i*PART_BYTES,bytes:Math.min(PART_BYTES,bytes-i*PART_BYTES)}));
}
// Manifest is an immutable expectation, NOT evidence that uploaded bytes are verified.
// The final object's SHA-256 must be recomputed by a trusted bounded streaming verifier.
export function validateLectureManifest(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||!digestOk(input.sha256)||!Array.isArray(input.parts))return null;
 const plan=planLectureParts(input.bytes);if(!plan||input.parts.length!==plan.length)return null;
 const parts=[];
 for(let i=0;i<plan.length;i++){
  const p=input.parts[i],expected=plan[i];if(!p||typeof p!=='object'||p.partNumber!==expected.partNumber||p.bytes!==expected.bytes||!digestOk(p.sha256))return null;
  parts.push(Object.freeze({...expected,sha256:p.sha256}));
 }
 return Object.freeze({bytes:input.bytes,sha256:input.sha256,parts:Object.freeze(parts)});
}
// Receipts MUST originate from the server's own verified upload journal, not the browser.
export function completionParts(manifest,receipts){
 if(!manifest||!Array.isArray(manifest.parts)||!Array.isArray(receipts)||receipts.length!==manifest.parts.length)return null;
 const indexed=new Map();for(const r of receipts){if(!r||!Number.isSafeInteger(r.partNumber)||indexed.has(r.partNumber)||typeof r.etag!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(r.etag))return null;indexed.set(r.partNumber,r);}
 const complete=[];
 for(const p of manifest.parts){const r=indexed.get(p.partNumber);if(!r||r.bytes!==p.bytes||r.sha256!==p.sha256)return null;complete.push(Object.freeze({partNumber:p.partNumber,etag:r.etag}));}
 return Object.freeze(complete);
}
