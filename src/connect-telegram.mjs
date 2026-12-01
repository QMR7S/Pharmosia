// Source-only Telegram Mini App data verification. Does NOT create sessions, link identities or send messages.
// Telegram Bot API HMAC validation, not Login Widget or third-party Ed25519 verification.
const enc=new TextEncoder();
const hex=a=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('');
async function sign(key,value){const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);return crypto.subtle.sign('HMAC',k,enc.encode(value));}
function equal(a,b){if(a.length!==b.length)return false;let mismatch=0;for(let i=0;i<a.length;i++)mismatch|=a.charCodeAt(i)^b.charCodeAt(i);return mismatch===0;}
export async function verifyMiniAppInitData(raw,botToken,{now=Math.floor(Date.now()/1000),maxAge=300}={}){
 if(typeof raw!=='string'||raw.length===0||raw.length>8192||typeof botToken!=='string'||!/^[0-9]{1,20}:[A-Za-z0-9_-]{20,128}$/.test(botToken)||!Number.isSafeInteger(now)||!Number.isInteger(maxAge)||maxAge<1||maxAge>300)return null;
 try{
  // Reject ambiguous percent encoding, duplicate fields and line delimiters.
  const fields=new Map();
  for(const entry of raw.split('&')){
   if(fields.size>=32||!entry.includes('='))return null;
   const i=entry.indexOf('='),k=decodeURIComponent(entry.slice(0,i).replace(/\+/g,' ')),v=decodeURIComponent(entry.slice(i+1).replace(/\+/g,' '));
   if(!/^[a-z][a-z0-9_]{0,63}$/.test(k)||fields.has(k)||/[\r\n\u0000]/.test(v))return null;
   fields.set(k,v);
  }
  const supplied=fields.get('hash'),date=fields.get('auth_date');
  if(!/^[a-f0-9]{64}$/.test(supplied||'')||!/^\d{1,12}$/.test(date||''))return null;
  const authDate=Number(date);
  if(!Number.isSafeInteger(authDate)||authDate>now||authDate<now-maxAge)return null;
  const data=[...fields].filter(([k])=>k!=='hash').sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
  const secret=await sign(enc.encode('WebAppData'),botToken),expected=hex(await sign(secret,data));
  if(!equal(expected,supplied))return null;
  const user=JSON.parse(fields.get('user')||'null');
  if(!user||Array.isArray(user)||typeof user!=='object'||!Number.isSafeInteger(user.id)||user.id<=0||user.id>4503599627370495||user.is_bot===true)return null;
  // Do not return names, phone, photo, raw initData or bot token.
  // replayKey MUST be consumed atomically with a separate user-confirmed account-link challenge in future.
  return Object.freeze({telegramUserId:String(user.id),authDate,replayKey:expected,startParam:fields.get('start_param')||null,allowsMessages:user.allows_write_to_pm===true});
 }catch{return null;}
}
