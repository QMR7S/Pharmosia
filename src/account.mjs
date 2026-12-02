// I1 — the signed-in user's own account: profile, synced interface preferences, notification read state.
// Every route acts only on the session's user id; nothing here reads or writes another account.
import {sameOrigin} from './security.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=(x,max)=>typeof x==='string'&&x.length>=1&&x.length<=max&&/^[A-Za-z0-9_-]+$/.test(x);
const clean=s=>String(s).replace(/[\u0000-\u001f\u007f]/g,'').replace(/\s+/g,' ').trim();
async function body(req,limit=4096){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const one=list=>v=>list.includes(v);
const bool=v=>typeof v==='boolean';
const hour=v=>Number.isInteger(v)&&v>=0&&v<=23;
// Whitelist: anything not listed is rejected, so the stored object never grows beyond this shape.
export const PREFS=Object.freeze({
 lang:one(['ar','en',null]),theme:one(['light','dark',null]),fs:one(['m','l','xl']),nums:one(['ar','en']),
 goal:v=>Number.isInteger(v)&&v>=60&&v<=900,autoNext:bool,
 playSpeed:one([1,1.25,1.5,2]),playQual:one(['auto','480','720','1080']),resume:bool,saver:bool,
 aiVoice:bool,aiRate:one([0.85,1,1.2]),motion:one(['auto','reduce']),contrast:bool,haptics:bool,
 newCourses:bool,live:bool,expiry:bool,offers:bool,showName:bool,visible:bool,
 quiet:v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>['on','from','to'].includes(k))&&bool(v.on)&&hour(v.from)&&hour(v.to)
});
export function validProfile(b){
 const out={},err=[];
 if('name' in b){const n=typeof b.name==='string'?clean(b.name):'';if(n.length<2||n.length>60)err.push('name');else out.name=n}
 if('field' in b){if(b.field===null)out.field=null;else if(idOk(b.field,32))out.field=b.field;else err.push('field')}
 if('university' in b){if(b.university===null)out.university=null;else if(idOk(b.university,64))out.university=b.university;else err.push('university')}
 if('study_year' in b){if(b.study_year===null)out.study_year=null;else if(Number.isInteger(b.study_year)&&b.study_year>=0&&b.study_year<=7)out.study_year=b.study_year;else err.push('study_year')}
 if('college' in b){const c=b.college===null?'':typeof b.college==='string'?clean(b.college):null;if(c===null||c.length>80)err.push('college');else out.college=c||null}
 if('phone' in b){const d=b.phone===null?'':typeof b.phone==='string'?b.phone.replace(/[\s-]/g,'').replace(/^(\+?964|0)/,''):null;if(d===null||(d&&!/^7\d{8,9}$/.test(d)))err.push('phone');else out.phone=d||null}
 const extra=Object.keys(b).filter(k=>!['name','field','university','study_year','college','phone'].includes(k));
 if(extra.length)err.push('unknown:'+extra[0].slice(0,32));
 return {out,err};
}
export function validPrefs(b){
 const keys=Object.keys(b);
 if(!keys.length||keys.length>40)return null;
 for(const k of keys)if(!Object.hasOwn(PREFS,k)||!PREFS[k](b[k]))return null;
 return b;
}
export async function account(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET';
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'account:'+ip})).success)return json({error:'rate_limited'},429);
 }
 if(path==='/api/account/profile'&&get){
  const r=await q(db,"SELECT u.display_name AS name,u.locale,pr.field,pr.university,pr.study_year,pr.college,pr.phone,pf.prefs FROM users u LEFT JOIN user_profiles pr ON pr.user_id=u.id LEFT JOIN user_preferences pf ON pf.user_id=u.id WHERE u.id=? AND u.status='active'",uid).first();
  if(!r)return json({error:'unauthenticated'},401);
  let prefs={};try{prefs=r.prefs?JSON.parse(r.prefs):{}}catch{prefs={}}
  return json({profile:{name:r.name,field:r.field,university:r.university,study_year:r.study_year,college:r.college,phone:r.phone},prefs,locale:r.locale});
 }
 if(path==='/api/account/profile'){
  const b=await body(req);if(!b)return json({error:'invalid_body'},400);
  const {out,err}=validProfile(b);if(err.length)return json({error:'invalid_profile',fields:err},400);
  const cols=['field','university','study_year','college','phone'].filter(k=>k in out);
  const st=[];
  if('name' in out)st.push(q(db,"UPDATE users SET display_name=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",out.name,uid));
  if(cols.length)st.push(q(db,"INSERT INTO user_profiles(user_id,"+cols.join(',')+") VALUES (?"+",?".repeat(cols.length)+") ON CONFLICT(user_id) DO UPDATE SET "+cols.map(c=>c+'=excluded.'+c).join(',')+",updated_at=CURRENT_TIMESTAMP",uid,...cols.map(c=>out[c])));
  if(!st.length)return json({error:'invalid_profile',fields:['empty']},400);
  await db.batch(st);return json({saved:true,profile:out});
 }
 if(path==='/api/account/prefs'&&!get){
  const b=await body(req);const v=b&&validPrefs(b);if(!v)return json({error:'invalid_prefs'},400);
  const cur=await q(db,'SELECT prefs FROM user_preferences WHERE user_id=?',uid).first();
  let merged={};try{merged=cur?JSON.parse(cur.prefs):{}}catch{merged={}}
  for(const k of Object.keys(merged))if(!Object.hasOwn(PREFS,k))delete merged[k];
  Object.assign(merged,v);const text=JSON.stringify(merged);if(text.length>2048)return json({error:'invalid_prefs'},400);
  const st=[q(db,"INSERT INTO user_preferences(user_id,prefs) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET prefs=excluded.prefs,updated_at=CURRENT_TIMESTAMP",uid,text)];
  if(typeof v.lang==='string')st.push(q(db,"UPDATE users SET locale=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",v.lang,uid));
  await db.batch(st);return json({prefs:merged});
 }
 if(path==='/api/account/notifications'&&get){
  const r=await q(db,'SELECT note_id FROM notification_reads WHERE user_id=? ORDER BY read_at DESC LIMIT 500',uid).all();
  return json({read:r.results.map(x=>x.note_id)});
 }
 if(path==='/api/account/notifications'){
  const b=await body(req);const ids=b?.read;
  if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(x=>typeof x==='string'&&/^[A-Za-z0-9:_.-]{1,96}$/.test(x)))return json({error:'invalid_ids'},400);
  await db.batch([...new Set(ids)].map(id=>q(db,'INSERT OR IGNORE INTO notification_reads(user_id,note_id) VALUES (?,?)',uid,id)));
  return json({marked:new Set(ids).size});
 }
 return json({error:'not_found'},404);
}
