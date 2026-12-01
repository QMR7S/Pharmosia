// Independent owner login service; caller must enforce HTTPS, same-origin POST and bounded JSON.
import {verifyPassword} from './owner-crypto.mjs';
import {matchingStep,consumeStep} from './owner-totp.mjs';
import {OWNER_EMAIL,createSession} from './owner-session.mjs';
export async function loginOwner(env,input){
  if(env.CMS_OWNER_AUTH_MODE!=='independent'||!env.CMS_DB||!env.CMS_RATE_LIMIT||
     !env.CMS_OWNER_PASSWORD_HASH||!env.CMS_OWNER_PASSWORD_SALT||!env.CMS_OWNER_TOTP_SECRET) return null;
  const rate=await env.CMS_RATE_LIMIT.limit({key:'owner-login-global'});
  if(!rate.success)return null;
  if(!input||typeof input.email!=='string'||input.email.trim().toLowerCase()!==OWNER_EMAIL||
     typeof input.password!=='string'||typeof input.code!=='string')return null;
  const now=Math.floor(Date.now()/1000);
  const window=Math.floor(now/900)*900;
  const attempt=await env.CMS_DB.prepare("INSERT INTO owner_auth_attempts(bucket_hash,window_start,attempts) VALUES ('owner-login',?,1) ON CONFLICT(bucket_hash) DO UPDATE SET attempts=CASE WHEN window_start=excluded.window_start THEN attempts+1 ELSE 1 END,window_start=excluded.window_start RETURNING attempts").bind(window).first();
  if(!attempt||attempt.attempts>5)return null;
  if(!await verifyPassword(input.password,env.CMS_OWNER_PASSWORD_SALT,env.CMS_OWNER_PASSWORD_HASH))return null;
  const step=await matchingStep(env.CMS_OWNER_TOTP_SECRET,input.code);
  if(step===null||!await consumeStep(env.CMS_DB,'pharmosia-owner',step))return null;
  return createSession(env.CMS_DB);
}
