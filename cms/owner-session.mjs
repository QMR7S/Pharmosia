// Independent owner sessions. No production routing until security review.
import {randomToken,tokenHash,sessionCookie} from './owner-crypto.mjs';
export const OWNER_EMAIL='supportpharmosia@gmail.com';
export async function createSession(db, now=Math.floor(Date.now()/1000)){
  const token=randomToken();
  const result=await db.prepare('INSERT INTO owner_auth_sessions(token_hash,created_at,expires_at,verified_at) VALUES (?,?,?,?)').bind(await tokenHash(token),now,now+3600,now).run();
  if(!result.success || result.meta?.changes!==1) throw new Error('Session creation failed');
  return sessionCookie(token);
}
function readToken(request){
  const matches=(request.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-pharmosia_owner='));
  if(matches.length!==1)return null;
  const token=matches[0].slice('__Host-pharmosia_owner='.length);
  return /^[a-f0-9]{64}$/.test(token)?token:null;
}
export async function sessionIdentity(request,env,critical=false){
  if(env.CMS_OWNER_AUTH_MODE!=='independent'||!env.CMS_DB||new URL(request.url).protocol!=='https:'||new URL(request.url).origin!==env.CMS_ADMIN_ORIGIN)return null;
  const token=readToken(request);if(!token)return null;
  const now=Math.floor(Date.now()/1000);
  const row=await env.CMS_DB.prepare('SELECT created_at,expires_at,verified_at FROM owner_auth_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?').bind(await tokenHash(token),now).first();
  if(!row||!Number.isSafeInteger(row.created_at)||!Number.isSafeInteger(row.expires_at)||!Number.isSafeInteger(row.verified_at)||row.expires_at<=now||row.created_at>now||row.verified_at>now||(critical&&now-row.verified_at>300))return null;
  return {id:'pharmosia-owner',email:OWNER_EMAIL};
}
export async function revokeSession(request,db){
  const token=readToken(request);
  if(token){const result=await db.prepare('UPDATE owner_auth_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL').bind(Math.floor(Date.now()/1000),await tokenHash(token)).run();if(result.success!==true)throw new Error('Session revocation failed');}
  return '__Host-pharmosia_owner=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
}
