import {base64url,tokenFormat} from './security.mjs';
const enc=new TextEncoder();
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let bits=0,v=0,s='';for(const b of bytes){v=(v<<8)|b;bits+=8;while(bits>=5){s+=alphabet[(v>>>(bits-5))&31];bits-=5}}if(bits)s+=alphabet[(v<<(5-bits))&31];return s}
function decode(s){if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('invalid encoded bytes');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
export function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
export async function totpCode(seed,counter,digits=6){
 if(!Number.isSafeInteger(counter)||counter<0||![6,8].includes(digits))throw Error('invalid counter');
 const key=await crypto.subtle.importKey('raw',seed,{name:'HMAC',hash:'SHA-1'},false,['sign']);
 const bytes=new Uint8Array(8);new DataView(bytes.buffer).setBigUint64(0,BigInt(counter));
 const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes));
 const offset=digest[digest.length-1]&15;
 const value=new DataView(digest.buffer).getUint32(offset)&0x7fffffff;
 return String(value%10**digits).padStart(digits,'0');
}
export async function matchingCounter(seed,code,now,last=-1){
 if(typeof code!=='string'||!/^\d{6}$/.test(code))return null;
 const n=Math.floor(now/30);let matched=null;
 for(const counter of [n-1,n,n+1])if(counter>=0){const c=await totpCode(seed,counter);if(equal(c,code)&&counter>last)matched=counter;}
 return matched;
}
async function aes(key){if(!tokenFormat(key))throw Error('mfa key not configured');const bytes=decode(key);if(bytes.length!==32)throw Error('invalid mfa key');return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])}
export async function seal(seed,key,context){const iv=crypto.getRandomValues(new Uint8Array(12));const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(context)},await aes(key),seed);return {iv:base64url(iv),ciphertext:base64url(new Uint8Array(ciphertext))}}
export async function unseal(row,key,context){const seed=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(row.iv),additionalData:enc.encode(context)},await aes(key),decode(row.ciphertext)));if(seed.length!==20)throw Error('invalid seed');return seed}
