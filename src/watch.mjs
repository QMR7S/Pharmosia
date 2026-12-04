// Phase 4, batch 4 — one-tap lesson playback outside the app web view.
// POST /api/watch/link      signed in: a 4-hour ticket for a lesson the person may watch (preview, current access, or
//                           their own course) that has a YouTube video → {url:'<origin>/learn/watch.html#t=<ticket>'}
// POST /api/watch/open      ticket: the lesson to play (YouTube id, titles, chapters, resume position, name for the watermark)
// POST /api/watch/progress  ticket: saves the position like /api/lecture/watch (only while access still holds)
// The ticket travels in the address fragment, so it never reaches server logs or referrers; only its SHA-256 is stored.
import {sameOrigin,hash,randomToken} from './security.mjs';
import {visible,joins} from './learn.mjs';
import {lecture} from './lecture.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const TTL=4*3600;
const grant="EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))";
const lessonJoins=joins.replace('FROM courses c','FROM lessons l JOIN courses c ON c.id=l.course_id');
// The person may watch: a visible course's preview lesson or any lesson with current access, or a lesson of their own course.
const MAY="((("+visible+") AND (l.preview=1 OR "+grant+")) OR a.owner_id=?)";
async function body(req){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 try{const t=await req.text();if(t.length>2048)return null;const v=JSON.parse(t);return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
export async function watch(req,env,p,json){
 const url=new URL(req.url),path=url.pathname,db=env.DB;
 if(req.method!=='POST')return json({error:'method'},405);
 if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'watch:'+ip})).success)return json({error:'rate_limited'},429);
 const b=await body(req);if(!b)return json({error:'invalid_body'},400);
 const none=()=>json({error:'not_found'},404);

 if(path==='/api/watch/link'){
  if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
  if(!idOk(b.lesson_id))return json({error:'invalid_input'},400);
  const row=await q(db,"SELECT l.id,l.course_id,m.youtube_id "+lessonJoins+" JOIN lesson_media m ON m.lesson_id=l.id WHERE l.id=? AND m.youtube_id IS NOT NULL AND "+MAY,b.lesson_id,p.id,p.id).first();
  if(!row)return none();
  const token=randomToken();
  await db.batch([q(db,'DELETE FROM watch_tickets WHERE expires_at<unixepoch()-86400'),
   q(db,'INSERT INTO watch_tickets(token_hash,user_id,lesson_id,course_id,expires_at) VALUES (?,?,?,?,unixepoch()+?)',await hash(token),p.id,row.id,row.course_id,TTL)]);
  return json({url:env.PUBLIC_ORIGIN+'/learn/watch.html#t='+token,expires_in:TTL},201);
 }
 if(typeof b.t!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(b.t))return json({error:'invalid_ticket'},400);
 const th=await hash(b.t);
 const tk=await q(db,"SELECT w.user_id,w.lesson_id,w.course_id,u.display_name FROM watch_tickets w JOIN users u ON u.id=w.user_id AND u.status='active' WHERE w.token_hash=? AND w.expires_at>unixepoch()",th).first();
 if(!tk)return json({error:'ticket_expired'},410);
 // Access is checked again on every call: a revoked subscription stops the ticket too.
 const row=await q(db,"SELECT l.id,l.title,l.course_id,c.title AS course,teacher.display_name AS instructor,m.youtube_id,(SELECT position_seconds FROM lesson_watch w WHERE w.user_id=? AND w.lesson_id=l.id) AS position "+lessonJoins+" JOIN lesson_media m ON m.lesson_id=l.id WHERE l.id=? AND m.youtube_id IS NOT NULL AND "+MAY,tk.user_id,tk.lesson_id,tk.user_id,tk.user_id).first();
 if(!row)return json({error:'no_access'},403);

 if(path==='/api/watch/open'){
  await q(db,'UPDATE watch_tickets SET opened_at=coalesce(opened_at,unixepoch()) WHERE token_hash=?',th).run();
  const chapters=(await q(db,'SELECT at_seconds AS at,title FROM lesson_chapters WHERE lesson_id=? ORDER BY position',row.id).all()).results;
  let videos=[];try{videos=(await q(db,'SELECT youtube_id AS youtube,title FROM lesson_videos WHERE lesson_id=? ORDER BY position',row.id).all()).results}catch{/* before 0040 */}
  if(!videos.length)videos=[{youtube:row.youtube_id,title:null}];
  return json({youtube:row.youtube_id,videos,lesson:row.title,course:row.course,instructor:row.instructor,course_id:row.course_id,lesson_id:row.id,viewer:tk.display_name,position:row.position||0,chapters,app:'/app/index.html#course-'+row.course_id});
 }
 // The lesson's own tools on the player page — discussion, notes, chapters — through the same rules as in the app,
 // acting as the ticket's owner and only for the ticket's lesson.
 if(path==='/api/watch/lecture'){
  const op=b.op,d=b.data&&typeof b.data==='object'&&!Array.isArray(b.data)?b.data:{};
  const ops={lesson:1,thread:1,reply:1,like:1,note:1,'note/delete':1,answer:1};if(!ops[op])return json({error:'invalid_input'},400);
  if(op==='thread'||op==='note'){if(d.lesson_id!==tk.lesson_id)return json({error:'not_found'},404)}
  if(op==='reply'){const x=await q(db,'SELECT lesson_id FROM lesson_threads WHERE id=?',String(d.thread_id||'')).first();if(!x||x.lesson_id!==tk.lesson_id)return json({error:'not_found'},404)}
  if(op==='like'){const x=d.kind==='t'?await q(db,'SELECT lesson_id FROM lesson_threads WHERE id=?',String(d.id||'')).first():await q(db,'SELECT t.lesson_id FROM lesson_replies r JOIN lesson_threads t ON t.id=r.thread_id WHERE r.id=?',String(d.id||'')).first();if(!x||x.lesson_id!==tk.lesson_id)return json({error:'not_found'},404)}
  if(op==='answer'){const x=await q(db,'SELECT lesson_id FROM lesson_questions WHERE id=?',String(d.question_id||'')).first();if(!x||x.lesson_id!==tk.lesson_id)return json({error:'not_found'},404)}
  const roles=(await q(db,'SELECT role_code FROM user_roles WHERE user_id=?',tk.user_id).all()).results.map(r=>r.role_code);
  const who={id:tk.user_id,status:'active',roles,display_name:tk.display_name};
  const h={Origin:env.PUBLIC_ORIGIN,'CF-Connecting-IP':req.headers.get('CF-Connecting-IP')||ip,'Content-Type':'application/json'};
  const inner=op==='lesson'?new Request(env.PUBLIC_ORIGIN+'/api/lecture/lesson?id='+encodeURIComponent(tk.lesson_id),{headers:h}):new Request(env.PUBLIC_ORIGIN+'/api/lecture/'+op,{method:'POST',headers:h,body:JSON.stringify(d)});
  return lecture(inner,env,who,json);
 }
 if(path==='/api/watch/progress'){
  const pos=b.position,dur=b.duration;
  if(!Number.isInteger(dur)||dur<1||dur>86400||!Number.isInteger(pos)||pos<0||pos>dur+5)return json({error:'invalid_input'},400);
  const cur=await q(db,'SELECT max_seconds,slices FROM lesson_watch WHERE user_id=? AND lesson_id=?',tk.user_id,row.id).first();
  const s=(cur?.slices||'0'.repeat(20)).split(''),i=Math.min(19,Math.floor(Math.min(pos,dur)/dur*20));s[i]='1';
  const at=Math.min(pos,dur),max=Math.max(cur?.max_seconds||0,at);
  await q(db,"INSERT INTO lesson_watch(user_id,lesson_id,course_id,position_seconds,max_seconds,duration_seconds,slices) VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET position_seconds=excluded.position_seconds,max_seconds=excluded.max_seconds,duration_seconds=excluded.duration_seconds,slices=excluded.slices,updated_at=CURRENT_TIMESTAMP",tk.user_id,row.id,row.course_id,at,max,dur,s.join('')).run();
  return json({position:at});
 }
 return none();
}
