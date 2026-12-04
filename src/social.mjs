// Phase 4, batch 3 — showcase and social layer.
// * /api/img/<id>                       pictures stored by media_images (any signed-in account; long cache, ids never reused)
// * /api/social/course?id=&sort=        reviews (summary, distribution, own), comments and questions with one level of replies
// * /api/social/review[/delete]         one review per student per course, only with current access
// * /api/social/comment[/edit|/delete]  comments, questions and replies (Facebook style); replies may sit under a review
// * /api/social/like                    like / unlike a comment or a review
// * /api/social/hide                    owner/admin with a verified admin MFA session hides or restores a review or comment
// * /api/social/instructor?id=          the public page of an approved instructor (only their visible courses)
// * /api/social/showcase                the instructor's own public page: read / save
// * /api/social/course-showcase         the instructor's course cover, Telegram channel, outcomes, requirements
// * /api/social/image                   upload (or remove) an avatar, a profile cover or a course cover
// Every rule is checked in the same SQL statement as the write where it matters (visibility, access, ownership).
import {sameOrigin,cookie,hash,tokenFormat} from './security.mjs';
import {visible,joins} from './learn.mjs';
import {ownership} from './studio.mjs';
import {pushTelegram} from './notify.mjs';
const escH=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const clean=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‪-‮⁦-⁩]/g,'').replace(/\n{3,}/g,'\n\n').trim();
const grant="EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))";
const IMG_MAX=360000;
async function body(req,limit=8192){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const note=(db,user,actor,title,text,link)=>q(db,"INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,'system',?,?,?)",crypto.randomUUID(),user,actor,title.slice(0,120),(text||'').slice(0,500),link);
// Contact handles: stored bare, validated the same way as the table CHECKs.
const HANDLE={
 telegram:v=>{v=String(v).trim().replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i,'').replace(/^@/,'');return /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v)?v:false},
 telegram_channel:v=>{v=String(v).trim().replace(/^(https?:\/\/)?(www\.)?(t\.me|telegram\.me)\//i,'').replace(/^@/,'').replace(/\/$/,'');return /^(\+[A-Za-z0-9_-]{8,40}|joinchat\/[A-Za-z0-9_-]{8,40}|[A-Za-z][A-Za-z0-9_]{4,31})$/.test(v)?v.replace('joinchat/','+'):false},
 whatsapp:v=>{v=String(v).replace(/\D/g,'');if(/^07\d{9}$/.test(v))v='964'+v.slice(1);else if(/^7\d{9}$/.test(v))v='964'+v;return /^\d{10,13}$/.test(v)?v:false},
 instagram:v=>{v=String(v).trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i,'').replace(/^@/,'').replace(/\/$/,'');return /^[A-Za-z0-9_.]{1,30}$/.test(v)?v:false},
 youtube:v=>{v=String(v).trim().replace(/^(https?:\/\/)?(www\.|m\.)?youtube\.com\//i,'').replace(/^@/,'').replace(/\/$/,'');return /^[A-Za-z0-9_.-]{3,60}$/.test(v)?v:false}
};
const SHOW_PUBLIC='s.headline,s.bio,s.photo_id,s.cover_id,s.telegram,s.telegram_channel,s.whatsapp,s.instagram,s.youtube,s.reply_time,s.hours,s.terms';

export async function image(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(req.method!=='GET')return json({error:'method'},405);
 const id=new URL(req.url).pathname.slice('/api/img/'.length);
 if(!/^[A-Za-z0-9_-]{8,64}$/.test(id))return json({error:'not_found'},404);
 const r=await q(env.DB,'SELECT data FROM media_images WHERE id=?',id).first();
 if(!r)return json({error:'not_found'},404);
 const m=/^data:(image\/(?:jpeg|webp));base64,(.+)$/.exec(r.data);if(!m)return json({error:'not_found'},404);
 const bin=Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0));
 return new Response(bin,{status:200,headers:{'Content-Type':m[1],'Cache-Control':'private, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
}

async function mfaOk(db,req,uid){
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return null;
 return await q(db,"SELECT m.id FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash WHERE s.token_hash=? AND s.user_id=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() LIMIT 1",await hash(token),uid).first();
}

export async function social(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET',roles=p.roles||[];
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'social:'+uid})).success)return json({error:'rate_limited'},429);
 }
 const none=()=>json({error:'not_found'},404),bad=e=>json({error:e||'invalid_input'},400);
 const staff=roles.includes('owner')||roles.includes('admin');
 // A course the person may see: visible to everyone, or their own (as its instructor), or any for owner/admin.
 const seeCourse=cid=>q(db,"SELECT c.id,c.title,a.owner_id,("+visible+") AS live "+joins+" WHERE c.id=? AND (("+visible+") OR a.owner_id=? OR ?=1)",cid,uid,staff?1:0).first();

 /* ---------- course: reviews + comments ---------- */
 if(get&&path==='/api/social/course'){
  const cid=url.searchParams.get('id'),sort=url.searchParams.get('sort')||'new';
  if(!idOk(cid)||!['new','top','low','old'].includes(sort))return bad();
  const c=await seeCourse(cid);if(!c)return none();
  const mod=staff?1:0,mine=c.owner_id===uid;
  const access=!!(await q(db,"SELECT 1 AS x FROM courses c WHERE c.id=? AND "+grant,cid,uid).first());
  const sum=(await q(db,"SELECT count(*) AS n,round(avg(stars),2) AS avg,sum(stars=5) AS s5,sum(stars=4) AS s4,sum(stars=3) AS s3,sum(stars=2) AS s2,sum(stars=1) AS s1 FROM course_reviews r JOIN users u ON u.id=r.user_id AND u.status='active' WHERE r.course_id=? AND r.hidden_at IS NULL",cid).first())||{};
  const order={new:'r.updated_at DESC',old:'r.created_at ASC',top:'r.stars DESC,likes DESC,r.updated_at DESC',low:'r.stars ASC,r.updated_at DESC'}[sort];
  const reviews=(await q(db,`SELECT r.id,r.stars,r.body,r.created_at,r.updated_at,r.hidden_at,u.display_name AS name,r.user_id=?2 AS mine,
    (SELECT count(*) FROM review_likes l WHERE l.review_id=r.id) AS likes,EXISTS(SELECT 1 FROM review_likes l WHERE l.review_id=r.id AND l.user_id=?2) AS liked
   FROM course_reviews r JOIN users u ON u.id=r.user_id AND u.status='active' WHERE r.course_id=?1 AND (r.hidden_at IS NULL OR ((?3=1 OR r.user_id=?2) AND r.hidden_reason IS NOT 'removed by author')) ORDER BY ${order} LIMIT 60`,cid,uid,mod).all()).results;
  const threads=(await q(db,`SELECT k.id,k.kind,k.body,k.created_at,k.edited_at,k.hidden_at,u.display_name AS name,k.user_id=?2 AS mine,k.user_id=?4 AS by_instructor,
    (SELECT count(*) FROM comment_likes l WHERE l.comment_id=k.id) AS likes,EXISTS(SELECT 1 FROM comment_likes l WHERE l.comment_id=k.id AND l.user_id=?2) AS liked,
    (SELECT count(*) FROM course_comments x WHERE x.parent_id=k.id AND x.deleted_at IS NULL AND x.hidden_at IS NULL) AS reply_count
   FROM course_comments k JOIN users u ON u.id=k.user_id AND u.status='active' WHERE k.course_id=?1 AND k.parent_id IS NULL AND k.review_id IS NULL AND k.deleted_at IS NULL AND (k.hidden_at IS NULL OR ?3=1 OR k.user_id=?2)
   ORDER BY ${sort==='top'?'likes DESC,':''}k.created_at ${sort==='old'?'ASC':'DESC'} LIMIT 60`,cid,uid,mod,c.owner_id).all()).results;
  const replies=(await q(db,`SELECT k.id,k.parent_id,k.review_id,k.body,k.created_at,k.edited_at,k.hidden_at,u.display_name AS name,k.user_id=?2 AS mine,k.user_id=?4 AS by_instructor,
    (SELECT count(*) FROM comment_likes l WHERE l.comment_id=k.id) AS likes,EXISTS(SELECT 1 FROM comment_likes l WHERE l.comment_id=k.id AND l.user_id=?2) AS liked
   FROM course_comments k JOIN users u ON u.id=k.user_id AND u.status='active' WHERE k.course_id=?1 AND (k.parent_id IS NOT NULL OR k.review_id IS NOT NULL) AND k.deleted_at IS NULL AND (k.hidden_at IS NULL OR ?3=1 OR k.user_id=?2)
   ORDER BY k.created_at ASC LIMIT 600`,cid,uid,mod,c.owner_id).all()).results;
  const by={};for(const r of replies){const k=r.parent_id||('r:'+r.review_id);(by[k]||(by[k]=[])).push(r)}
  for(const t of threads)t.replies=by[t.id]||[];
  for(const r of reviews)r.replies=by['r:'+r.id]||[];
  const own=reviews.find(r=>r.mine)||null;
  return json({course_id:cid,summary:{count:sum.n||0,average:sum.avg||null,dist:[sum.s5||0,sum.s4||0,sum.s3||0,sum.s2||0,sum.s1||0]},mine:own?{id:own.id,stars:own.stars,body:own.body,hidden:!!own.hidden_at}:null,reviews,threads,
   can:{review:access&&!mine,comment:(!!c.live&&access)||mine||staff,moderate:staff,instructor:mine,subscribed:access}});
 }

 /* ---------- public instructor page ---------- */
 if(get&&path==='/api/social/instructor'){
  const id=url.searchParams.get('id');if(!idOk(id))return bad();
  const t=await q(db,"SELECT u.id,u.display_name AS name,ip.institution,"+SHOW_PUBLIC+",(SELECT min(a.created_at) FROM academies a WHERE a.owner_id=u.id) AS since FROM users u JOIN instructor_profiles ip ON ip.user_id=u.id AND ip.verification_status='approved' LEFT JOIN instructor_showcase s ON s.user_id=u.id WHERE u.id=? AND u.status='active' AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=u.id AND ur.role_code='instructor')",id).first();
  if(!t)return none();
  const courses=(await q(db,"SELECT c.id,c.title,c.description,c.price_iqd,c.created_at,d.id AS discipline_id,d.name_ar,d.name_en,a.name AS academy,cs.cover_id,(SELECT count(*) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating_count,(SELECT round(avg(stars),2) FROM course_reviews r WHERE r.course_id=c.id AND r.hidden_at IS NULL) AS rating,(SELECT count(DISTINCT g.user_id) FROM enrollment_grants g WHERE g.course_id=c.id AND g.revoked_at IS NULL) AS students "+joins+" LEFT JOIN course_showcase cs ON cs.course_id=c.id WHERE "+visible+" AND a.owner_id=? ORDER BY c.created_at DESC LIMIT 60",id).all()).results;
  const st=(await q(db,"SELECT count(*) AS n,round(avg(r.stars),2) AS avg FROM course_reviews r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE a.owner_id=? AND c.status='published' AND r.hidden_at IS NULL",id).first())||{};
  const students=courses.reduce((s,c)=>s+(c.students||0),0);
  return json({instructor:t,courses,stats:{courses:courses.length,students,reviews:st.n||0,rating:st.avg||null}});
 }

 /* ---------- instructor: own showcase ---------- */
 const approved=()=>q(db,"SELECT ip.user_id FROM instructor_profiles ip JOIN users u ON u.id=ip.user_id WHERE ip.user_id=? AND ip.verification_status='approved' AND u.status='active' AND EXISTS(SELECT 1 FROM user_roles ur WHERE ur.user_id=u.id AND ur.role_code='instructor')",uid).first();
 if(get&&path==='/api/social/showcase'){
  if(!await approved())return json({error:'forbidden'},403);
  const s=await q(db,"SELECT "+SHOW_PUBLIC+",s.updated_at FROM instructor_profiles ip LEFT JOIN instructor_showcase s ON s.user_id=ip.user_id WHERE ip.user_id=?",uid).first();
  return json({showcase:s,user_id:uid});
 }
 if(get&&path==='/api/social/course-showcase'){
  const cid=url.searchParams.get('course_id');if(!idOk(cid))return bad();
  const c=await q(db,"SELECT c.id,cs.cover_id,cs.telegram_channel,cs.outcomes,cs.requirements FROM courses c JOIN academies a ON a.id=c.academy_id LEFT JOIN course_showcase cs ON cs.course_id=c.id WHERE c.id=? AND c.status!='archived' AND "+ownership,cid,uid).first();
  return c?json({showcase:c}):none();
 }
 if(get)return none();

 if(path==='/api/social/image'){
  const b=await body(req,IMG_MAX+2048);if(!b)return bad('invalid_body');
  if(!['avatar','cover','course'].includes(b.kind))return bad();
  if(!await approved())return json({error:'forbidden'},403);
  let cid=null;
  if(b.kind==='course'){cid=b.course_id;if(!idOk(cid))return bad();const own=await q(db,"SELECT c.id FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND c.status!='archived' AND "+ownership,cid,uid).first();if(!own)return none();}
  let id=null;
  if(b.data!==null){
   if(typeof b.data!=='string'||b.data.length<100||b.data.length>IMG_MAX||!/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(b.data))return bad('invalid_image');
   // Check the actual bytes start like a JPEG or a WebP file.
   const head=atob(b.data.slice(b.data.indexOf(',')+1,b.data.indexOf(',')+25));
   const jpeg=head.charCodeAt(0)===0xff&&head.charCodeAt(1)===0xd8,webp=head.slice(0,4)==='RIFF'&&head.slice(8,12)==='WEBP';
   if(!(b.data.startsWith('data:image/jpeg')?jpeg:webp))return bad('invalid_image');
   id=crypto.randomUUID().replace(/-/g,'');
  }
  const st=[];if(id)st.push(q(db,'INSERT INTO media_images(id,owner_id,kind,data) VALUES (?,?,?,?)',id,uid,b.kind,b.data));
  if(b.kind==='course')st.push(q(db,'INSERT INTO course_showcase(course_id,cover_id,updated_by) VALUES (?,?,?) ON CONFLICT(course_id) DO UPDATE SET cover_id=excluded.cover_id,updated_by=excluded.updated_by,updated_at=unixepoch()',cid,id,uid));
  else{const col=b.kind==='avatar'?'photo_id':'cover_id';st.push(q(db,`INSERT INTO instructor_showcase(user_id,${col}) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET ${col}=excluded.${col},updated_at=unixepoch()`,uid,id))}
  // Pictures no longer used by anyone are removed (never one still referenced).
  st.push(q(db,"DELETE FROM media_images WHERE owner_id=? AND id NOT IN (SELECT photo_id FROM instructor_showcase WHERE photo_id IS NOT NULL UNION SELECT cover_id FROM instructor_showcase WHERE cover_id IS NOT NULL UNION SELECT cover_id FROM course_showcase WHERE cover_id IS NOT NULL)",uid));
  await db.batch(st);
  return json({id},id?201:200);
 }

 const b=await body(req);if(!b)return bad('invalid_body');

 if(path==='/api/social/showcase'){
  if(!await approved())return json({error:'forbidden'},403);
  const out={},err=[];
  const text=(k,max)=>{if(!(k in b))return;if(b[k]===null||b[k]===''){out[k]=null;return}if(typeof b[k]!=='string'){err.push(k);return}const v=clean(b[k]);if(!v)out[k]=null;else if(v.length>max)err.push(k);else out[k]=v};
  text('headline',120);text('bio',2000);text('hours',60);text('terms',1500);
  for(const k of Object.keys(HANDLE))if(k in b){if(b[k]===null||b[k]==='')out[k]=null;else{const v=HANDLE[k](b[k]);if(v===false)err.push(k);else out[k]=v}}
  if('reply_time' in b){if(b.reply_time===null||['hour','hours','day','days'].includes(b.reply_time))out.reply_time=b.reply_time;else err.push('reply_time')}
  const extra=Object.keys(b).filter(k=>!['headline','bio','hours','terms','reply_time',...Object.keys(HANDLE)].includes(k));
  if(err.length||extra.length)return json({error:'invalid_input',fields:err.concat(extra)},400);
  const cols=Object.keys(out);if(!cols.length)return bad();
  await q(db,`INSERT INTO instructor_showcase(user_id,${cols.join(',')}) VALUES (?,${cols.map(()=>'?').join(',')}) ON CONFLICT(user_id) DO UPDATE SET ${cols.map(k=>k+'=excluded.'+k).join(',')},updated_at=unixepoch()`,uid,...cols.map(k=>out[k])).run();
  return json({saved:cols});
 }

 if(path==='/api/social/course-showcase'){
  const cid=b.course_id;if(!idOk(cid))return bad();
  const out={},err=[];
  if('telegram_channel' in b){if(b.telegram_channel===null||b.telegram_channel==='')out.telegram_channel=null;else{const v=HANDLE.telegram_channel(b.telegram_channel);if(v===false)err.push('telegram_channel');else out.telegram_channel=v}}
  for(const [k,max] of [['outcomes',1500],['requirements',800]])if(k in b){if(b[k]===null||b[k]==='')out[k]=null;else if(typeof b[k]!=='string'||clean(b[k]).length>max)err.push(k);else out[k]=clean(b[k])||null}
  if(err.length)return json({error:'invalid_input',fields:err},400);
  const cols=Object.keys(out);if(!cols.length)return bad();
  const r=await q(db,`INSERT INTO course_showcase(course_id,${cols.join(',')},updated_by) SELECT c.id,${cols.map(()=>'?').join(',')},? FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=? AND c.status!='archived' AND ${ownership} ON CONFLICT(course_id) DO UPDATE SET ${cols.map(k=>k+'=excluded.'+k).join(',')},updated_by=excluded.updated_by,updated_at=unixepoch()`,...cols.map(k=>out[k]),uid,cid,uid).run();
  return r.meta?.changes?json({saved:cols}):none();
 }

 if(path==='/api/social/review'){
  const cid=b.course_id,stars=b.stars;
  if(!idOk(cid)||!Number.isInteger(stars)||stars<1||stars>5)return bad();
  let text=null;if(b.body!==undefined&&b.body!==null){if(typeof b.body!=='string')return bad();text=clean(b.body)||null;if(text&&text.length>1000)return bad('too_long')}
  try{
   const r=await q(db,"INSERT INTO course_reviews(id,course_id,user_id,stars,body) SELECT ?,c.id,?,?,? "+joins+" WHERE c.id=? AND "+visible+" AND "+grant+" ON CONFLICT(course_id,user_id) DO UPDATE SET stars=excluded.stars,body=excluded.body,updated_at=unixepoch(),hidden_by=CASE WHEN hidden_reason='removed by author' THEN NULL ELSE hidden_by END,hidden_at=CASE WHEN hidden_reason='removed by author' THEN NULL ELSE hidden_at END,hidden_reason=CASE WHEN hidden_reason='removed by author' THEN NULL ELSE hidden_reason END",crypto.randomUUID(),uid,stars,text,cid,uid).run();
   if(!r.meta?.changes)return json({error:'not_enrolled'},403);
  }catch(e){if(/review_denied/.test(String(e)))return json({error:'own_course'},403);throw e}
  const row=await q(db,'SELECT r.id,a.owner_id,c.title FROM course_reviews r JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id WHERE r.course_id=? AND r.user_id=?',cid,uid).first();
  await note(db,row.owner_id,uid,'تقييم جديد ★'+stars+' — '+row.title,text||'',('#course-'+cid)).run().catch(()=>{});
  await pushTelegram(env,[row.owner_id],'⭐'.repeat(stars)+' <b>تقييم جديد</b> لـ«'+escH(row.title)+'»'+(text?'\n«'+escH(text.slice(0,300))+'»':''),'course-'+cid);
  return json({id:row.id,stars},201);
 }
 if(path==='/api/social/review/delete'){
  const cid=b.course_id;if(!idOk(cid))return bad();
  const r=await q(db,'SELECT id FROM course_reviews WHERE course_id=? AND user_id=?',cid,uid).first();if(!r)return none();
  // The review leaves the page and the average; replies under it go with it. Writing a new review later brings it back.
  await db.batch([q(db,'DELETE FROM review_likes WHERE review_id=?',r.id),q(db,"UPDATE course_comments SET deleted_at=unixepoch(),body='-' WHERE review_id=? AND deleted_at IS NULL",r.id),
   q(db,"UPDATE course_reviews SET body=NULL,hidden_at=unixepoch(),hidden_by=user_id,hidden_reason='removed by author' WHERE id=? AND hidden_at IS NULL",r.id)]);
  return json({deleted:true});
 }

 if(path==='/api/social/comment'){
  const cid=b.course_id;if(!idOk(cid)||typeof b.body!=='string')return bad();
  const text=clean(b.body);if(!text||text.length>1000)return bad(text?'too_long':'empty');
  const kind=b.kind==='question'?'question':'comment',parent=b.parent_id||null,review=b.review_id||null;
  if((parent&&!idOk(parent))||(review&&!idOk(review))||(parent&&review))return bad();
  const c=await seeCourse(cid);if(!c||!(c.live||c.owner_id===uid))return none();
  // Comments and questions are for subscribers (current access), the course's instructor and the platform team.
  if(c.owner_id!==uid&&!staff&&!(await q(db,"SELECT 1 AS x FROM courses c WHERE c.id=? AND "+grant,cid,uid).first()))return json({error:'not_enrolled'},403);
  const id=crypto.randomUUID();
  try{await q(db,'INSERT INTO course_comments(id,course_id,user_id,parent_id,review_id,kind,body) VALUES (?,?,?,?,?,?,?)',id,cid,uid,parent,review,parent||review?'comment':kind,text).run()}
  catch(e){if(/comment_denied|FOREIGN KEY/.test(String(e)))return none();throw e}
  // Tell the person answered (and the instructor about a new top-level question or comment).
  const link='#course-'+cid,short=text.slice(0,140);
  const to=parent?await q(db,'SELECT user_id FROM course_comments WHERE id=?',parent).first():review?await q(db,'SELECT user_id FROM course_reviews WHERE id=?',review).first():null;
  const st=[];
  if(to&&to.user_id!==uid)st.push(note(db,to.user_id,uid,(c.owner_id===uid?'ردّ الأستاذ على ':'ردّ جديد على ')+(review?'تقييمك':'تعليقك')+' — '+c.title,short,link));
  if(c.owner_id!==uid&&(!to||to.user_id!==c.owner_id))st.push(note(db,c.owner_id,uid,(kind==='question'&&!parent&&!review?'سؤال جديد على ':'تعليق جديد على ')+c.title,short,link));
  if(st.length)await db.batch(st).catch(()=>{});
  // the same news on Telegram for linked accounts (never blocks or fails the answer)
  const tasks=[];
  if(to&&to.user_id!==uid)tasks.push(pushTelegram(env,[to.user_id],'💬 <b>'+(c.owner_id===uid?'ردّ الأستاذ':'ردّ جديد')+'</b> على '+(review?'تقييمك':'تعليقك')+' في «'+escH(c.title)+'»:\n'+escH(short),'course-'+cid));
  if(c.owner_id!==uid&&(!to||to.user_id!==c.owner_id))tasks.push(pushTelegram(env,[c.owner_id],(kind==='question'&&!parent&&!review?'❓ <b>سؤال جديد</b>':'💬 <b>تعليق جديد</b>')+' على «'+escH(c.title)+'»:\n'+escH(short)+'\n\nردّ من البوت: /teacher ← الأسئلة','course-'+cid));
  await Promise.all(tasks);
  return json({id},201);
 }
 if(path==='/api/social/comment/edit'){
  if(!idOk(b.id)||typeof b.body!=='string')return bad();const text=clean(b.body);if(!text||text.length>1000)return bad(text?'too_long':'empty');
  const r=await q(db,'UPDATE course_comments SET body=?,edited_at=unixepoch() WHERE id=? AND user_id=? AND deleted_at IS NULL',text,b.id,uid).run();
  return r.meta?.changes?json({edited:true}):none();
 }
 if(path==='/api/social/comment/delete'){
  if(!idOk(b.id))return bad();
  const r=await q(db,"UPDATE course_comments SET deleted_at=unixepoch(),body='-' WHERE id=? AND user_id=? AND deleted_at IS NULL",b.id,uid).run();
  return r.meta?.changes?json({deleted:true}):none();
 }
 if(path==='/api/social/like'){
  if(!idOk(b.id)||!['comment','review'].includes(b.target)||typeof b.on!=='boolean')return bad();
  const t=b.target==='comment'?['comment_likes','comment_id','course_comments','k.deleted_at IS NULL AND k.hidden_at IS NULL']:['review_likes','review_id','course_reviews','k.hidden_at IS NULL'];
  if(b.on){const r=await q(db,`INSERT OR IGNORE INTO ${t[0]}(${t[1]},user_id) SELECT k.id,? FROM ${t[2]} k JOIN courses c ON c.id=k.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id WHERE k.id=? AND ${t[3]} AND (${visible} OR a.owner_id=?)`,uid,b.id,uid).run();if(!r.meta?.changes&&!(await q(db,`SELECT 1 AS x FROM ${t[0]} WHERE ${t[1]}=? AND user_id=?`,b.id,uid).first()))return none()}
  else await q(db,`DELETE FROM ${t[0]} WHERE ${t[1]}=? AND user_id=?`,b.id,uid).run();
  const n=await q(db,`SELECT count(*) AS n FROM ${t[0]} WHERE ${t[1]}=?`,b.id).first();
  return json({liked:b.on,likes:n.n});
 }
 if(path==='/api/social/hide'){
  if(!staff)return json({error:'forbidden'},403);
  if(!idOk(b.id)||!['comment','review'].includes(b.target)||typeof b.hidden!=='boolean')return bad();
  const reason=typeof b.reason==='string'?clean(b.reason):'';if(b.hidden&&(reason.length<3||reason.length>300))return bad('reason');
  if(!await mfaOk(db,req,uid))return json({error:'mfa_required'},403);
  const tb=b.target==='comment'?'course_comments':'course_reviews';
  const r=await q(db,b.hidden?`UPDATE ${tb} SET hidden_at=unixepoch(),hidden_by=?,hidden_reason=? WHERE id=? AND hidden_at IS NULL`:`UPDATE ${tb} SET hidden_at=NULL,hidden_by=NULL,hidden_reason=NULL WHERE id=? AND hidden_at IS NOT NULL AND ?=?`,...(b.hidden?[uid,reason,b.id]:[b.id,1,1])).run();
  if(!r.meta?.changes)return none();
  await q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,b.hidden?'social_hidden':'social_restored',b.target,b.id).run().catch(()=>{});
  return json({hidden:b.hidden});
 }
 return none();
}
