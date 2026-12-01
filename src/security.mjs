const enc=new TextEncoder();
export const epoch=()=>Math.floor(Date.now()/1000);
export const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export const randomToken=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
export async function hash(value){return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))))}
export function cookie(req,name){const all=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));return all.length===1?all[0].slice(name.length+1):null}
export function sessionCookie(token,age){return '__Host-pharmosia_session='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age}
export function stateCookie(token,age){return '__Host-pharmosia_oauth='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age}
// Where to land after Google sign-in: the classic /account/ pages (default) or the new /app/ interface. Only these two fixed values are accepted.
export function nextCookie(value,age){return '__Host-pharmosia_next='+(value==='app'?'app':'')+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age}
export const tokenFormat=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
export function sameOrigin(req,origin){return req.headers.get('Origin')===origin&&(!req.headers.has('Sec-Fetch-Site')||req.headers.get('Sec-Fetch-Site')==='same-origin')}
export function allowed(principal,roles){return principal?.status==='active'&&Array.isArray(principal.roles)&&roles.some(role=>principal.roles.includes(role))}
export function owns(principal,ownerId){return typeof ownerId==='string'&&allowed(principal,['instructor'])&&principal.id===ownerId}
function decode(s){if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('jwt encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))}
function jsonPart(s){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(s)))}
export function verifyClaims(c,{clientId,nonce,now=epoch()}){
 if(!c||!['https://accounts.google.com','accounts.google.com'].includes(c.iss)||c.aud!==clientId||
 (c.azp!==undefined&&c.azp!==clientId)||!Number.isInteger(c.exp)||c.exp<=now||!Number.isInteger(c.iat)||c.iat>now+60||c.iat<now-900||
 c.nonce!==nonce||typeof nonce!=='string'||!nonce||typeof c.sub!=='string'||!c.sub||c.sub.length>255)throw Error('invalid identity claims');
 return {subject:c.sub,verifiedEmail:c.email_verified===true&&typeof c.email==='string'?c.email.toLowerCase():null,name:typeof c.name==='string'?c.name.trim().slice(0,120):''};
}
// Workers does not implement redirect:"error". Manual mode must never forward credentials.
export async function fetchNoRedirect(url,init={},fetcher=fetch){
 const response=await fetcher(url,{...init,redirect:'manual'});
 if(response.redirected||response.type==='opaqueredirect'||(response.status>=300&&response.status<400))throw Error('unexpected upstream redirect');
 return response;
}
export async function verifyGoogleToken(jwt,opts,fetcher=fetch){
 if(typeof jwt!=='string'||jwt.length>12000)throw Error('bad token');
 const parts=jwt.split('.');if(parts.length!==3)throw Error('bad token');
 const h=jsonPart(parts[0]);if(h.alg!=='RS256'||typeof h.kid!=='string'||!h.kid||h.crit!==undefined)throw Error('bad algorithm');
 const response=await fetchNoRedirect('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(8000)},fetcher);
 if(!response.ok)throw Error('key service unavailable');
 const data=await response.json();const keys=Array.isArray(data.keys)?data.keys.filter(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')):[];
 if(keys.length!==1)throw Error('unknown key');
 const key=await crypto.subtle.importKey('jwk',keys[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),enc.encode(parts[0]+'.'+parts[1])))throw Error('bad signature');
 return verifyClaims(jsonPart(parts[1]),opts);
}

// Accept only exact verified Gmail addresses. Additional identities are optional,
// capped at two and configured outside source control. Malformed additions fail
// closed without locking out the pre-existing primary identity.
const previewEmail=x=>typeof x==='string'&&x.length<=254&&/^[a-z0-9]+(?:\.[a-z0-9]+)*@gmail\.com$/.test(x);
export function previewAdditionalEmails(primary,raw){
 if(!previewEmail(primary)||typeof raw!=='string'||raw.length>600)return [];
 try{const a=JSON.parse(raw);return Array.isArray(a)&&a.length<=2&&a.every(x=>previewEmail(x)&&x!==primary)&&new Set(a).size===a.length?a:[]}catch{return []}
}
export function previewAllowed(identity,email,additional){
 if(!previewEmail(email)||!previewEmail(identity?.verifiedEmail))return false;
 return identity.verifiedEmail===email||previewAdditionalEmails(email,additional).includes(identity.verifiedEmail);
}
// The designated owner account cannot be recreated or reached via a test
// identity, even if a verified email on an existing Google subject changes.
export function previewIdentityBound(identity,primary,userId,ownerId){
 if(!previewEmail(primary)||!previewEmail(identity?.verifiedEmail))return false;
 if(typeof ownerId!=='string'||!ownerId)return identity.verifiedEmail===primary;
 return identity.verifiedEmail===primary?userId===ownerId:userId!==ownerId;
}
