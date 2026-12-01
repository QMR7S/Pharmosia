// Offline recovery code primitives. Not exposed as a login endpoint.
import {randomToken,tokenHash} from './owner-crypto.mjs';
export async function generateRecoveryCodes(count=8){
  if(!Number.isInteger(count)||count<1||count>10)throw new Error('Invalid count');
  return Promise.all(Array.from({length:count},async()=>{
    const code=randomToken();
    return {code,hash:await tokenHash(code)};
  }));
}
export async function consumeRecoveryCode(db,code){
  if(typeof code!=='string'||! /^[a-f0-9]{64}$/.test(code))return false;
  const result=await db.prepare('UPDATE owner_auth_recovery SET used_at=? WHERE code_hash=? AND used_at IS NULL').bind(Math.floor(Date.now()/1000),await tokenHash(code)).run();
  return result.success===true&&result.meta?.changes===1;
}
// Provision hashes only through a trusted offline administrative procedure.
// Recovery must also require password verification, rate limiting, session
// revocation and secure TOTP re-enrollment before normal access is restored.
