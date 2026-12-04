import {epoch,allowed,sameOrigin} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
export const visible="c.status='published' AND a.status='active' AND ip.verification_status='approved' AND teacher.status='active' AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=teacher.id AND ur.role_code='instructor')";
export const joins="FROM courses c JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN disciplines d ON d.id=c.discipline_id";
const fields="c.id,c.title,c.description,c.price_iqd,d.id AS discipline_id,d.name_ar,d.name_en,a.name AS academy,teacher.display_name AS instructor";
// Batch 3: covers, the instructor's photo, ratings and subscriber counts for cards; the course page also gets the showcase.
const extra=", teacher.id AS instructor_id, c.created_at, cs.cover_id, ish.photo_id AS instructor_photo, ish.headline AS instructor_headline, (SELECT count(*) FROM course_reviews rv JOIN users ru ON ru.id=rv.user_id AND ru.status='active' WHERE rv.course_id=c.id AND rv.hidden_at IS NULL) AS rating_count, (SELECT round(avg(rv.stars),2) FROM course_reviews rv JOIN users ru ON ru.id=rv.user_id AND ru.status='active' WHERE rv.course_id=c.id AND rv.hidden_at IS NULL) AS rating, (SELECT count(DISTINCT eg.user_id) FROM enrollment_grants eg WHERE eg.course_id=c.id AND eg.revoked_at IS NULL) AS students";
const sjoin=" LEFT JOIN course_showcase cs ON cs.course_id=c.id LEFT JOIN instructor_showcase ish ON ish.user_id=teacher.id";
const showcase=", cs.telegram_channel, cs.outcomes, cs.requirements, ish.cover_id AS instructor_cover, ish.telegram AS instructor_telegram, ish.telegram_channel AS instructor_channel, ish.whatsapp AS instructor_whatsapp, ish.instagram AS instructor_instagram, ish.youtube AS instructor_youtube, ish.reply_time AS instructor_reply_time, ish.hours AS instructor_hours, ish.terms AS instructor_terms";
const grant="EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=? AND (g.ends_at IS NULL OR g.ends_at>?))";
const ratingsAvailable=env=>env.PREVIEW_MODE==='true'&&env.CANDIDATE_ROUTES_ENABLED==='true'&&env.CANDIDATE_RATINGS_ROUTES_ENABLED==='true'&&env.RATINGS_ENABLED==='true'&&!!env.RATINGS_RATE_LIMIT;
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
async function body(req){
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return null;
 const reader=req.body?.getReader();if(!reader)return null;
 const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}const obj=JSON.parse(new TextDecoder().decode(bytes));return obj&&typeof obj==='object'&&!Array.isArray(obj)?obj:null}catch{return null}
}
export async function learn(req,env,p,json){
 if(!allowed(p,['student']))return json({error:p?'forbidden':'unauthenticated'},p?403:401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,now=epoch();
 const args=[uid,now,now];
 const get=req.method==='GET';
 if(!get&&req.method!=='POST'&&req.method!=='DELETE')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'learn:'+ip})).success)return json({error:'rate_limited'},429);
 }
 if(get&&path==='/api/learn/catalog'){
  const term=(url.searchParams.get('q')||'').trim();const discipline=url.searchParams.get('discipline')||'';
  const page=Number(url.searchParams.get('page')||'0');if(term.length>100||(discipline&&!idOk(discipline))||!Number.isInteger(page)||page<0||page>100)return json({error:'invalid_filter'},400);
  const rows=await q(db,"SELECT "+fields+extra+", EXISTS(SELECT 1 FROM favorites f WHERE f.user_id=? AND f.course_id=c.id) AS saved, "+grant+" AS enrolled "+joins+sjoin+" WHERE "+visible+" AND (?='' OR c.discipline_id=?) AND (?='' OR instr(lower(c.title||' '||c.description||' '||a.name||' '||teacher.display_name),lower(?))>0) ORDER BY c.id LIMIT 31 OFFSET ?",uid,...args,discipline,discipline,term,term,page*30).all();
  return json({courses:rows.results.slice(0,30),has_more:rows.results.length>30,...(ratingsAvailable(env)?{features:{ratings:true}}:{})});
 }
 if(get&&path==='/api/learn/disciplines'){
  const rows=await q(db,"SELECT d.id,d.name_ar,d.name_en,count(c.id) AS course_count,count(DISTINCT teacher.id) AS instructor_count "+joins+" WHERE "+visible+" GROUP BY d.id,d.name_ar,d.name_en ORDER BY d.name_ar,d.id LIMIT 200").all();return json({disciplines:rows.results});
 }
 if(get&&(path==='/api/learn/library'||path==='/api/learn/favorites')){
  const library=path.endsWith('/library');const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>100)return json({error:'invalid_filter'},400);
  const condition=library?grant:"EXISTS(SELECT 1 FROM favorites f WHERE f.user_id=? AND f.course_id=c.id)";
  const rows=await q(db,"SELECT "+fields+extra+", EXISTS(SELECT 1 FROM favorites f WHERE f.user_id=? AND f.course_id=c.id) AS saved, "+grant+" AS enrolled, (SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lesson_count, (SELECT count(*) FROM progress pr WHERE pr.user_id=? AND pr.course_id=c.id AND pr.completed=1) AS completed_count "+joins+sjoin+" WHERE "+visible+" AND "+condition+" ORDER BY c.id LIMIT 31 OFFSET ?",uid,...args,uid,...(library?args:[uid]),page*30).all();return json({courses:rows.results.slice(0,30),has_more:rows.results.length>30,...(ratingsAvailable(env)?{features:{ratings:true}}:{})});
 }
 if(get&&path==='/api/learn/course'){
  const id=url.searchParams.get('id');if(!idOk(id))return json({error:'invalid_course'},400);
  const course=await q(db,"SELECT "+fields+extra+showcase+", "+grant+" AS enrolled "+joins+sjoin+" WHERE "+visible+" AND c.id=?",...args,id).first();if(!course)return json({error:'not_found'},404);
  // Never expose non-preview lesson metadata to unenrolled users, nor any asset keys.
  const lessons=await q(db,"SELECT l.id,l.title,l.kind,l.preview,s.title AS section,COALESCE(pr.completed,0) AS completed FROM lessons l JOIN sections s ON s.id=l.section_id AND s.course_id=l.course_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id LEFT JOIN progress pr ON pr.user_id=? AND pr.lesson_id=l.id WHERE "+visible+" AND c.id=? AND (l.preview=1 OR "+grant+") ORDER BY s.position,l.position LIMIT 500",uid,id,...args).all();return json({course,lessons:lessons.results,...(ratingsAvailable(env)?{features:{ratings:true}}:{})});
 }
 if(path==='/api/learn/favorite'&&(req.method==='POST'||req.method==='DELETE')){
  const b=await body(req);if(!idOk(b?.course_id))return json({error:'invalid_course'},400);
  if(req.method==='DELETE'){await q(db,"DELETE FROM favorites WHERE user_id=? AND course_id=?",uid,b.course_id).run();return json({saved:false})}
  const saved=await q(db,"INSERT OR IGNORE INTO favorites(user_id,course_id) SELECT ?,c.id "+joins+" WHERE "+visible+" AND c.id=?",uid,b.course_id).run();
  const row=await q(db,"SELECT f.course_id FROM favorites f JOIN courses c ON c.id=f.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id WHERE f.user_id=? AND f.course_id=? AND "+visible,uid,b.course_id).first();return row?json({saved:true}):json({error:'not_found'},404);
 }
 if(path==='/api/learn/progress'&&req.method==='POST'){
  const b=await body(req);if(!idOk(b?.lesson_id)||typeof b.completed!=='boolean')return json({error:'invalid_progress'},400);
  // Manual checklist only. No playback-duration claims. Authorization and write are one SQL statement.
  const r=await q(db,"INSERT INTO progress(user_id,course_id,lesson_id,completed) SELECT ?,c.id,l.id,? FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id WHERE "+visible+" AND l.id=? AND "+grant+" ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=excluded.completed,updated_at=CURRENT_TIMESTAMP",uid,b.completed?1:0,b.lesson_id,...args).run();return r.meta?.changes?json({completed:b.completed}):json({error:'not_found_or_not_enrolled'},404);
 }
 if(path==='/api/learn/preferences'&&req.method==='POST'){
  const b=await body(req);if(!['ar','en'].includes(b?.locale))return json({error:'invalid_locale'},400);await q(db,"UPDATE users SET locale=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='active'",b.locale,uid).run();return json({locale:b.locale});
 }
 return json({error:'not_found'},404);
}
