// RFC 6238 TOTP primitives. Replay protection must be enforced atomically by the caller.
export function decodeBase32(secret) {
  if (typeof secret !== 'string' || !/^[A-Z2-7]{32,128}$/.test(secret)) throw new Error('Invalid TOTP secret');
  let bits=0, value=0; const out=[];
  for(const c of secret) {
    value=(value<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c); bits+=5;
    if(bits>=8){bits-=8;out.push((value>>>bits)&255);value&=(1<<bits)-1;}
  }
  if(value!==0) throw new Error('Invalid trailing bits');
  return Uint8Array.from(out);
}
export async function totpAt(secret, step) {
  if(!Number.isSafeInteger(step)||step<0) throw new Error('Invalid step');
  const key=await crypto.subtle.importKey('raw',decodeBase32(secret),{name:'HMAC',hash:'SHA-1'},false,['sign']);
  const counter=new ArrayBuffer(8);
  new DataView(counter).setBigUint64(0,BigInt(step));
  const mac=new Uint8Array(await crypto.subtle.sign('HMAC',key,counter));
  const offset=mac[mac.length-1]&15;
  const number=new DataView(mac.buffer).getUint32(offset)&0x7fffffff;
  return String(number%1000000).padStart(6,'0');
}
export async function matchingStep(secret, code, now=Date.now()) {
  if(typeof code!=='string'||!/^\d{6}$/.test(code)||!Number.isFinite(now)||now<30000) return null;
  const step=Math.floor(now/30000);
  let match=null;
  for(const s of [step-1,step,step+1]){
    const expected=await totpAt(secret,s);
    let diff=0;for(let i=0;i<6;i++)diff|=expected.charCodeAt(i)^code.charCodeAt(i);
    if(diff===0)match=s;
  }
  return match;
}
export async function consumeStep(db, ownerId, step) {
  if(!Number.isSafeInteger(step)||step<0||typeof ownerId!=='string'||!ownerId) return false;
  const result=await db.prepare('INSERT INTO owner_auth_totp_state(owner_id,last_accepted_step) VALUES (?,?) ON CONFLICT(owner_id) DO UPDATE SET last_accepted_step=excluded.last_accepted_step WHERE excluded.last_accepted_step > owner_auth_totp_state.last_accepted_step').bind(ownerId,step).run();
  return result.success===true && result.meta?.changes===1;
}
