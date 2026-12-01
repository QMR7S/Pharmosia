// Unrouted source candidate. No public page integration or payment processing.
import {allowed,cookie,tokenFormat,hash,sameOrigin} from './security.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
const visible="c.status='published' AND a.status='active' AND ip.verification_status='approved' AND teacher.status='active' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=teacher.id AND r.role_code='instructor')";
const joins="FROM courses c JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id";
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return null;}chunks.push(value);}const buf=new Uint8Array(size);let off=0;for(const b of chunks){buf.set(b,off);off+=b.length;}const o=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));return o&&typeof o==='object'&&!Array.isArray(o)?o:null;}catch{return null;}
}
export async function marketplaceRatings(req,env,p){
 const url=new URL(req.url),path=url.pathname,summary=path==='/api/marketplace/ratings/summary',own=path==='/api/marketplace/ratings/mine',submit=path==='/api/marketplace/ratings/submit',listing=path==='/api/control/ratings/list',decision=path==='/api/control/ratings/decision',withdraw=path==='/api/control/ratings/withdraw',selfWithdraw=path==='/api/marketplace/ratings/withdraw',history=path==='/api/marketplace/ratings/history';
 if(!summary&&!own&&!submit&&!listing&&!decision&&!withdraw&&!selfWithdraw&&!history)return json({error:'not_found'},404);
 if(req.method!==((summary||own||listing||history)?'GET':'POST'))return json({error:'method'},405);
 if(env.RATINGS_ENABLED!=='true'||!env.DB||!env.RATINGS_RATE_LIMIT)return json({error:'disabled'},503);
 if(url.origin!==env.PUBLIC_ORIGIN||(req.method==='POST'&&!sameOrigin(req,env.PUBLIC_ORIGIN)))return json({error:'origin'},403);
 const admin=listing||decision||withdraw;
 if(!allowed(p,admin?['owner']:(selfWithdraw||history)?['student','instructor','owner','admin','support']:['student']))return json({error:'forbidden'},p?403:401);
 if(admin&&(env.CONTROL_ENABLED!=='true'||env.ADMIN_MFA_ENABLED!=='true'))return json({error:'disabled'},503);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);
 const db=env.DB;
 try{
  const sh=await hash(token),session=await q(db,"SELECT u.id,EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='student') AS student,EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='owner') AS owner FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active'",sh,p.id).first();
  if(!session)return json({error:'unauthenticated'},401);
  if(admin?!session.owner:!selfWithdraw&&!history&&!session.student)return json({error:'forbidden'},403);
  if(!(await env.RATINGS_RATE_LIMIT.limit({key:(admin?'admin:':'student:')+p.id})).success)return json({error:'rate_limited'},429);
  if(history){
   const page=Number(url.searchParams.get('page')||'0');if(url.searchParams.getAll('page').length>1||!Number.isInteger(page)||page<0||page>100)return json({error:'invalid_page'},400);
   const rows=await q(db,"SELECT r.id,r.course_id,r.stars,r.created_at,CASE WHEN w.id IS NOT NULL OR sw.id IS NOT NULL THEN 'withdrawn' ELSE COALESCE(d.decision,'pending') END AS status FROM marketplace_ratings r LEFT JOIN marketplace_rating_decisions d ON d.rating_id=r.id LEFT JOIN marketplace_rating_withdrawals w ON w.rating_id=r.id LEFT JOIN marketplace_rating_self_withdrawals sw ON sw.rating_id=r.id WHERE r.user_id=? ORDER BY r.created_at DESC,r.id LIMIT 31 OFFSET ?",p.id,page*30).all();
   return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
  }
  if(summary||own){
   const course=url.searchParams.get('course');if(!idOk(course)||url.searchParams.getAll('course').length!==1)return json({error:'invalid_input'},400);
   if(own){
    const row=await q(db,"SELECT r.id,r.stars,CASE WHEN w.id IS NOT NULL OR sw.id IS NOT NULL THEN 'withdrawn' ELSE COALESCE(d.decision,'pending') END AS status FROM marketplace_ratings r LEFT JOIN marketplace_rating_decisions d ON d.rating_id=r.id LEFT JOIN marketplace_rating_withdrawals w ON w.rating_id=r.id LEFT JOIN marketplace_rating_self_withdrawals sw ON sw.rating_id=r.id WHERE r.course_id=? AND r.user_id=?",course,p.id).first();return json({rating:row||null});
   }
   const row=await q(db,"SELECT c.id,COALESCE(s.rating_count,0) AS rating_count,s.average_stars "+joins+" LEFT JOIN marketplace_rating_summary s ON s.course_id=c.id WHERE c.id=? AND "+visible,course).first();
   if(!row)return json({error:'not_found'},404);
   // Suppress both count and average below three ratings in this pilot to reduce reidentification.
   return json({course_id:row.id,rating_count:row.rating_count>=3?row.rating_count:null,average_stars:row.rating_count>=3?row.average_stars:null,minimum_ratings:3});
  }
  if(selfWithdraw){
   const b=await body(req);if(!idOk(b?.rating_id)||b.confirm!==true)return json({error:'invalid_input'},400);
   const id=crypto.randomUUID();
   await q(db,'INSERT INTO marketplace_rating_self_withdrawals(id,rating_id,user_id,session_hash) VALUES (?,?,?,?)',id,b.rating_id,p.id,sh).run();
   return json({reference:id,status:'withdrawn'},201);
  }
  if(submit){
   const b=await body(req);if(!idOk(b?.course_id)||!Number.isInteger(b.stars)||b.stars<1||b.stars>5)return json({error:'invalid_input'},400);
   const id=crypto.randomUUID();
   await q(db,'INSERT INTO marketplace_ratings(id,user_id,course_id,session_hash,stars) VALUES (?,?,?,?,?)',id,p.id,b.course_id,sh,b.stars).run();
   return json({id,status:'pending'},201);
  }
  const m=await q(db,"SELECT m.id FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE s.token_hash=? AND u.id=? AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() ORDER BY m.verified_at DESC,m.id DESC LIMIT 1",sh,p.id).first();
  if(!m)return json({error:'mfa_required'},403);
  if(listing){
   const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>100)return json({error:'invalid_page'},400);
   const rows=await q(db,"SELECT r.id,r.course_id,r.stars,r.created_at,CASE WHEN w.id IS NOT NULL OR sw.id IS NOT NULL THEN 'withdrawn' ELSE COALESCE(d.decision,'pending') END AS status FROM marketplace_ratings r LEFT JOIN marketplace_rating_decisions d ON d.rating_id=r.id LEFT JOIN marketplace_rating_withdrawals w ON w.rating_id=r.id LEFT JOIN marketplace_rating_self_withdrawals sw ON sw.rating_id=r.id ORDER BY r.created_at DESC,r.id LIMIT 31 OFFSET ?",page*30).all();
   return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
  }
  const b=await body(req);if(!idOk(b?.rating_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500||(decision&&!['approve','reject'].includes(b.decision)))return json({error:'invalid_input'},400);
  const id=crypto.randomUUID();
  if(decision)await q(db,'INSERT INTO marketplace_rating_decisions(id,rating_id,actor_id,session_hash,mfa_id,decision,reason) VALUES (?,?,?,?,?,?,?)',id,b.rating_id,p.id,sh,m.id,b.decision,b.reason.trim()).run();
  else await q(db,'INSERT INTO marketplace_rating_withdrawals(id,rating_id,actor_id,session_hash,mfa_id,reason) VALUES (?,?,?,?,?,?)',id,b.rating_id,p.id,sh,m.id,b.reason.trim()).run();
  return json({reference:id,status:decision?b.decision:'withdrawn'},201);
 }catch(e){if(/rating_denied|UNIQUE constraint|FOREIGN KEY constraint/.test(String(e)))return json({error:'rating_denied'},409);return json({error:'unavailable'},503);}
}
