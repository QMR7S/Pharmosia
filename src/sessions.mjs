// Sign-in sessions shared by every way of signing in (Google, Telegram, Telegram Mini App).
// 30 days, at most MAX_DEVICES active at once per account: a new sign-in signs the oldest device out.
import {hash,randomToken,tokenFormat} from './security.mjs';
export const SESSION_TTL=30*86400, MAX_DEVICES=3;
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
export function deviceLabel(req){
 const ua=req.headers.get('User-Agent')||'';
 const os=/iPhone|iPad/.test(ua)?'iPhone':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac OS X/.test(ua)?'Mac':/CrOS/.test(ua)?'ChromeOS':/Linux/.test(ua)?'Linux':'';
 const br=/PharmosiaApp/.test(ua)?'تطبيق فارموسيا':/Telegram/i.test(ua)?'Telegram':/Edg\//.test(ua)?'Edge':/SamsungBrowser/.test(ua)?'Samsung Internet':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'';
 const cf=req.cf||{},place=[typeof cf.city==='string'?cf.city:'',typeof cf.country==='string'?cf.country:''].filter(Boolean).join('، ').slice(0,36);
 return (([br,os].filter(Boolean).join(' · ')||'متصفح')+(place?' — '+place:'')).slice(0,80);
}
// Statements that open a session (and close the previous one in this browser, and the oldest beyond the limit).
export async function openSession(db,userId,req,{device}={}){
 const token=randomToken(),now=Math.floor(Date.now()/1000),th=await hash(token);
 const st=[q(db,'INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at,device,last_seen) VALUES (?,?,?,?,?,?,?)',th,userId,now,now+SESSION_TTL,now,device||deviceLabel(req),now)];
 const cookieHeader=req.headers.get('Cookie')||'',m=/(?:^|;\s*)__Host-pharmosia_session=([^;]+)/.exec(cookieHeader),old=m&&m[1];
 if(tokenFormat(old))st.push(q(db,'UPDATE sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL',now,await hash(old)));
 st.push(q(db,'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL AND expires_at>? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>? ORDER BY created_at DESC, rowid DESC LIMIT ?)',now,userId,now,userId,now,MAX_DEVICES));
 return {token,statements:st};
}
// A public id for a session: the first 16 characters of its token hash (the hash itself never leaves the server).
export const sessionId=h=>String(h).slice(0,16);
