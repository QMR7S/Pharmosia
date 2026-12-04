// I2 — lecture layer: questions & answers, Q&A threads, notes, watch map, chapters and lesson tools.
// Students act only on lessons they can open (published course + preview lesson or an active grant);
// correct answers and statistics are returned only after the student has answered that question.
// Authoring (questions, chapters, tools), replies and moderation require the licensed course owner.
import {sameOrigin} from './security.mjs';
import {visible,joins} from './learn.mjs';
import {ownership} from './studio.mjs';
import {licensePredicate} from './codes.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const txt=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
const clean=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const grant="EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=? AND (g.ends_at IS NULL OR g.ends_at>?))";
export const TOOL_DEFAULTS=Object.freeze({files:true,notes:true,qa:true,quiz:true,download:true,qtypes:['mcq','multi','sa']});
const TOOL_KEYS=['files','notes','qa','quiz','download'];
async function body(req,limit){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const parse=(s,d)=>{try{return s==null?d:JSON.parse(s)}catch{return d}};
const tools=row=>({...TOOL_DEFAULTS,...parse(row?.tools,{})});
const sameSet=(a,b)=>a.length===b.length&&[...a].sort().join()===[...b].sort().join();

export function validQuestion(x,allowed){
 if(!x||typeof x!=='object'||Array.isArray(x))return null;
 if(!['mcq','multi','sa'].includes(x.kind)||!allowed.includes(x.kind))return null;
 if(!txt(x.prompt,3,1000))return null;
 if(x.explanation!=null&&!txt(x.explanation,0,2000))return null;
 if(x.id!=null&&!idOk(x.id))return null;
 const out={id:x.id||null,kind:x.kind,prompt:clean(x.prompt),explanation:x.explanation?clean(x.explanation)||null:null};
 if(x.kind==='sa'){if(!txt(x.answer,1,2000))return null;out.options=null;out.answer=clean(x.answer);return out}
 if(!Array.isArray(x.options)||x.options.length<2||x.options.length>8||!x.options.every(o=>txt(o,1,300)))return null;
 const n=x.options.length,a=x.answer;
 if(!Array.isArray(a)||!a.every(i=>int(i,0,n-1))||new Set(a).size!==a.length)return null;
 if(x.kind==='mcq'&&a.length!==1)return null;
 if(x.kind==='multi'&&(a.length<1||a.length>n))return null;
 out.options=x.options.map(clean);out.answer=[...a].sort((p,r)=>p-r);return out;
}

export const FILE_MAX=20*1024*1024, FILES_PER_LESSON=10;
export const MIMES={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
// The 11-character id of a YouTube video, from a link or the id itself.
export function youtubeId(v){
 if(typeof v!=='string')return null;const s=v.trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
 const m=/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/i.exec(s);
 return m?m[1]:null;
}
// The file's real type from its first bytes (the name and the browser's label are not trusted).
export function sniff(b){
 if(b.length>=5&&b[0]===0x25&&b[1]===0x50&&b[2]===0x44&&b[3]===0x46&&b[4]===0x2d)return 'application/pdf';
 if(b.length>=8&&b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)return 'image/png';
 if(b.length>=3&&b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)return 'image/jpeg';
 if(b.length>=12&&b[0]===0x52&&b[1]===0x49&&b[2]===0x46&&b[3]===0x46&&b[8]===0x57&&b[9]===0x45&&b[10]===0x42&&b[11]===0x50)return 'image/webp';
 return null;
}
async function rawBody(req,limit){
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return 'too_large'}chunks.push(value)}
 const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}return b;
}
export async function lecture(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET',now=Math.floor(Date.now()/1000);
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'lecture:'+ip})).success)return json({error:'rate_limited'},429);
 }
 const none=()=>json({error:'not_found'},404),bad=e=>json({error:e||'invalid_input'},400);
 const own="a.status IN ('draft','active') AND "+ownership+' AND '+licensePredicate;
 // in-app notification (+ the bot) for a new lesson post or reply: the instructor, the post's author, the person replied to
 const tell=async(lid,tid,what,kind,text,replyTo)=>{
  const info=await q(db,"SELECT l.title AS lesson,c.id AS cid,c.title AS course,a.owner_id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=?",lid).first();if(!info)return;
  const me=await q(db,'SELECT display_name FROM users WHERE id=?',uid).first(),name=me?.display_name||'',to=new Set(),short=String(text).slice(0,160);
  let title;
  if(what==='thread'){if(info.owner_id!==uid)to.add(info.owner_id);title=(kind==='q'?'سؤال جديد في «':'تعليق جديد في «')+info.lesson+'» — '+name}
  else{const th=await q(db,'SELECT user_id FROM lesson_threads WHERE id=?',tid).first();if(th&&th.user_id!==uid)to.add(th.user_id);
   if(replyTo){const r=await q(db,'SELECT user_id FROM lesson_replies WHERE id=?',replyTo).first();if(r&&r.user_id!==uid)to.add(r.user_id)}
   if(info.owner_id!==uid)to.add(info.owner_id);
   title=(uid===info.owner_id?'ردّ الأستاذ في «':'ردّ جديد من '+name+' في «')+info.lesson+'»'}
  if(!to.size)return;
  const link='#course-'+info.cid;
  await db.batch([...to].map(u=>q(db,"INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,'system',?,?,?)",crypto.randomUUID(),u,uid,title.slice(0,120),short,link)));
  try{const {pushTelegram}=await import('./notify.mjs');await pushTelegram(env,[...to],'💬 <b>'+title.replace(/[<>&]/g,'')+'</b>\n'+short.replace(/[<>&]/g,''),'course-'+info.cid)}catch{/* the in-app one is there */}
 };
 // A lesson the user may open as a student. enrolled=1 only with an active grant.
 const asStudent=lid=>q(db,"SELECT l.id,l.course_id,l.preview,"+grant+" AS enrolled,ct.tools FROM lessons l "+joins.replace('FROM courses c','JOIN courses c ON c.id=l.course_id')+" LEFT JOIN course_tools ct ON ct.course_id=c.id WHERE l.id=? AND "+visible+" AND (l.preview=1 OR "+grant+")",uid,now,now,lid,uid,now,now).first();
 // A lesson of a course this user owns and may edit (licensed, course draft or published).
 const asOwner=lid=>q(db,"SELECT l.id,l.course_id,ct.tools FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id LEFT JOIN course_tools ct ON ct.course_id=c.id WHERE l.id=? AND c.status IN ('draft','published') AND "+own,lid,uid).first();
 const audit=(action,type,id)=>q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,action,type,id);
 async function stats(lid){
  const s=await q(db,"SELECT la.question_id AS id,count(*) AS n,sum(CASE WHEN la.correct=1 THEN 1 ELSE 0 END) AS ok FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id WHERE lq.lesson_id=? AND lq.removed_at IS NULL GROUP BY la.question_id",lid).all();
  const d=await q(db,"SELECT la.question_id AS id,j.value AS pick,count(*) AS n FROM lesson_answers la JOIN lesson_questions lq ON lq.id=la.question_id, json_each(la.picks) j WHERE lq.lesson_id=? AND lq.removed_at IS NULL AND la.picks IS NOT NULL GROUP BY la.question_id,j.value",lid).all();
  const out={};for(const r of s.results)out[r.id]={answered:r.n,correct:r.ok,picks:{}};for(const r of d.results)if(out[r.id])out[r.id].picks[r.pick]=r.n;return out;
 }

 if(get&&path==='/api/lecture/lesson'){
  const lid=url.searchParams.get('id');if(!idOk(lid))return bad();
  let row=await asStudent(lid),owner=false;
  if(!row){row=await q(db,"SELECT l.id,l.course_id,ct.tools FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id LEFT JOIN course_tools ct ON ct.course_id=c.id WHERE l.id=? AND a.owner_id=?",lid,uid).first();owner=!!row}
  if(!row)return none();
  const t=tools(row),out={lesson_id:lid,course_id:row.course_id,tools:t,owner,enrolled:owner||!!row.enrolled};
  out.chapters=(await q(db,'SELECT at_seconds AS at,title FROM lesson_chapters WHERE lesson_id=? ORDER BY position',lid).all()).results;
  if(t.quiz||owner){
   const qs=(await q(db,"SELECT lq.id,lq.kind,lq.prompt,lq.options,lq.answer,lq.explanation,lq.position,la.picks,la.text_answer,la.correct FROM lesson_questions lq LEFT JOIN lesson_answers la ON la.question_id=lq.id AND la.user_id=? WHERE lq.lesson_id=? AND lq.removed_at IS NULL ORDER BY lq.position",uid,lid).all()).results;
   const st=qs.length?await stats(lid):{};
   out.questions=qs.map(x=>{const answered=x.picks!=null||x.text_answer!=null,show=answered||owner;
    return {id:x.id,kind:x.kind,prompt:x.prompt,options:parse(x.options,null),position:x.position,
     mine:answered?{picks:parse(x.picks,null),text:x.text_answer,correct:x.correct==null?null:!!x.correct}:null,
     ...(show?{answer:parse(x.answer,null),explanation:x.explanation,stats:st[x.id]||{answered:0,correct:0,picks:{}}}:{})}});
  }else out.questions=[];
  out.notes=owner?[]:(await q(db,'SELECT id,at_seconds AS at,body FROM lesson_notes WHERE user_id=? AND lesson_id=? ORDER BY at_seconds,created_at LIMIT 200',uid,lid).all()).results;
  const w=owner?null:await q(db,'SELECT position_seconds AS position,max_seconds AS max,duration_seconds AS duration,slices FROM lesson_watch WHERE user_id=? AND lesson_id=?',uid,lid).first();out.watch=w||null;
  if(t.qa||owner){
   const th=(await q(db,"SELECT t.id,t.kind,t.body,t.created_at,t.hidden_at,t.user_id,(t.user_id=?) AS mine,u.display_name AS author FROM lesson_threads t JOIN users u ON u.id=t.user_id WHERE t.lesson_id=? AND (t.hidden_at IS NULL OR ?=1) ORDER BY t.created_at DESC LIMIT 100",uid,lid,owner?1:0).all()).results;
   const rp=th.length?(await q(db,"SELECT r.id,r.thread_id,r.body,r.created_at,(r.user_id=?) AS mine,u.display_name AS author,(r.user_id=a.owner_id) AS instructor FROM lesson_replies r JOIN lesson_threads t ON t.id=r.thread_id JOIN users u ON u.id=r.user_id JOIN courses c ON c.id=t.course_id JOIN academies a ON a.id=c.academy_id WHERE t.lesson_id=? AND r.hidden_at IS NULL ORDER BY r.created_at LIMIT 500",uid,lid).all()).results:[];
   // likes and "reply to a reply" (0041); quietly absent on an older database
   let likes=[],rto={};
   try{
    likes=th.length?(await q(db,"SELECT target_kind AS k,target_id AS id,count(*) AS n,max(user_id=?) AS me FROM lesson_likes WHERE (target_kind='t' AND target_id IN (SELECT id FROM lesson_threads WHERE lesson_id=?)) OR (target_kind='r' AND target_id IN (SELECT r.id FROM lesson_replies r JOIN lesson_threads t ON t.id=r.thread_id WHERE t.lesson_id=?)) GROUP BY target_kind,target_id",uid,lid,lid).all()).results:[];
    for(const r of (th.length?(await q(db,"SELECT r.id,u.display_name AS to_name FROM lesson_replies r JOIN lesson_threads t ON t.id=r.thread_id JOIN lesson_replies p ON p.id=r.reply_to JOIN users u ON u.id=p.user_id WHERE t.lesson_id=?",lid).all()).results:[]))rto[r.id]=r.to_name;
   }catch{/* before 0041 */}
   const lk=(k,id)=>likes.find(x=>x.k===k&&x.id===id)||{n:0,me:0};
   const ownerId=(await q(db,'SELECT a.owner_id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=?',lid).first())?.owner_id;
   out.threads=th.map(x=>({id:x.id,kind:x.kind,body:x.body,created_at:x.created_at,author:x.author,mine:!!x.mine,hidden:!!x.hidden_at,likes:lk('t',x.id).n,liked:!!lk('t',x.id).me,instructor:x.user_id===ownerId,
    replies:rp.filter(r=>r.thread_id===x.id).map(r=>({id:r.id,body:r.body,created_at:r.created_at,author:r.author,mine:!!r.mine,instructor:!!r.instructor,to:rto[r.id]||null,likes:lk('r',r.id).n,liked:!!lk('r',r.id).me}))}));
   out.can_post=!!(owner||row.enrolled);
  }else out.threads=[];
  try{
   const m=await q(db,'SELECT youtube_id FROM lesson_media WHERE lesson_id=?',lid).first();
   out.media={youtube:m?.youtube_id||null,videos:[]};
   try{out.media.videos=(await q(db,'SELECT youtube_id AS youtube,title FROM lesson_videos WHERE lesson_id=? ORDER BY position',lid).all()).results}catch{/* before 0040 */}
   if(!out.media.videos.length&&out.media.youtube)out.media.videos=[{youtube:out.media.youtube,title:null}];
   out.files=t.files||owner?(await q(db,'SELECT id,name,mime,size FROM lesson_files WHERE lesson_id=? ORDER BY position,created_at',lid).all()).results:[];
  }catch{out.media={youtube:null};out.files=[];}
  return json(out);
 }
 // a lecture file, streamed from KV only to someone who may open its lesson
 if(get&&path==='/api/lecture/file'){
  const fid=url.searchParams.get('id');if(!idOk(fid))return bad();
  const f=await q(db,'SELECT id,lesson_id,name,mime,kv_key FROM lesson_files WHERE id=?',fid).first();if(!f||!env.FILES)return none();
  let ok=await asStudent(f.lesson_id);
  if(ok&&!ok.preview&&!ok.enrolled)ok=null;
  if(ok&&!tools(ok).files)ok=null;
  if(!ok)ok=await q(db,"SELECT l.id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=? AND a.owner_id=?",f.lesson_id,uid).first();
  if(!ok)return none();
  const obj=await env.FILES.get(f.kv_key,{type:'stream'});if(!obj)return none();
  return new Response(obj,{headers:{'Content-Type':f.mime,'Content-Disposition':"inline; filename*=UTF-8''"+encodeURIComponent(f.name),'Cache-Control':'private, max-age=600','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'}});
 }
 // «My downloads»: which saved lecture files this person may still open (an ended subscription removes them from the phone)
 if(get&&path==='/api/lecture/files/check'){
  const ids=String(url.searchParams.get('ids')||'').split(',').filter(Boolean);if(!ids.length||ids.length>100||!ids.every(idOk))return bad();
  const ok=[];
  for(const fid of ids){
   const f=await q(db,'SELECT lesson_id FROM lesson_files WHERE id=?',fid).first();if(!f)continue;
   let a=await asStudent(f.lesson_id);if(a&&!a.preview&&!a.enrolled)a=null;if(a&&!tools(a).files)a=null;
   if(!a)a=await q(db,"SELECT l.id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies ac ON ac.id=c.academy_id WHERE l.id=? AND ac.owner_id=?",f.lesson_id,uid).first();
   if(a)ok.push(fid);
  }
  return json({ok});
 }
 // the lesson's video (an unlisted YouTube video) — set or cleared by the course owner
 if(!get&&path==='/api/lecture/media'){
  const b=await body(req,2048);if(!b||!idOk(b.lesson_id))return bad();
  const row=await asOwner(b.lesson_id);if(!row)return json({error:'forbidden'},403);
  const yt=b.youtube===null||b.youtube===''?null:youtubeId(b.youtube);
  if(b.youtube&&!yt)return bad('invalid_youtube');
  const sync=yt?q(db,"INSERT INTO lesson_videos(id,lesson_id,youtube_id,title,position,created_by) VALUES (?,?,?,NULL,0,?) ON CONFLICT(lesson_id,position) DO UPDATE SET youtube_id=excluded.youtube_id",crypto.randomUUID(),b.lesson_id,yt,uid):q(db,'DELETE FROM lesson_videos WHERE lesson_id=?',b.lesson_id);
  await db.batch([sync,q(db,'INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES (?,?,?) ON CONFLICT(lesson_id) DO UPDATE SET youtube_id=excluded.youtube_id,updated_by=excluded.updated_by,updated_at=unixepoch()',b.lesson_id,yt,uid),audit(yt?'lesson_video_set':'lesson_video_cleared','lesson',b.lesson_id)]);
  return json({youtube:yt});
 }
 // the lesson's videos (parts, in order, up to 20): replaces the list; the first part is also the lesson's main video
 if(!get&&path==='/api/lecture/videos'){
  const b=await body(req,8192);if(!b||!idOk(b.lesson_id)||!Array.isArray(b.videos)||b.videos.length>20)return bad();
  const list=[];for(const v of b.videos){if(!v||typeof v!=='object')return bad();const yt=youtubeId(v.youtube);if(!yt)return bad('invalid_youtube');const t=v.title==null||v.title===''?null:clean(String(v.title)).slice(0,120);list.push({yt,t:t||null})}
  const row=await asOwner(b.lesson_id);if(!row)return json({error:'forbidden'},403);
  const st=[q(db,'DELETE FROM lesson_videos WHERE lesson_id=?',b.lesson_id),...list.map((v,i)=>q(db,'INSERT INTO lesson_videos(id,lesson_id,youtube_id,title,position,created_by) VALUES (?,?,?,?,?,?)',crypto.randomUUID(),b.lesson_id,v.yt,v.t,i,uid)),
   q(db,'INSERT INTO lesson_media(lesson_id,youtube_id,updated_by) VALUES (?,?,?) ON CONFLICT(lesson_id) DO UPDATE SET youtube_id=excluded.youtube_id,updated_by=excluded.updated_by,updated_at=unixepoch()',b.lesson_id,list[0]?.yt||null,uid),
   audit('lesson_videos_saved','lesson',b.lesson_id)];
  await db.batch(st);
  return json({videos:list.map(v=>({youtube:v.yt,title:v.t}))});
 }
 // attach a file to a lesson: raw body, ?lesson_id=&name= ; PDF/PNG/JPEG/WebP checked by its bytes, ≤ 20 MB
 if(!get&&path==='/api/lecture/file/upload'){
  const lid=url.searchParams.get('lesson_id'),name=clean(String(url.searchParams.get('name')||'')).replace(/[\\/:*?"<>|]/g,'_').slice(0,120);
  if(!idOk(lid)||!name)return bad();
  if(!env.FILES)return json({error:'storage_unavailable'},503);
  const row=await asOwner(lid);if(!row)return json({error:'forbidden'},403);
  const n0=await q(db,'SELECT count(*) AS n FROM lesson_files WHERE lesson_id=?',lid).first();if((n0?.n||0)>=FILES_PER_LESSON)return json({error:'too_many_files'},409);
  const len=+(req.headers.get('Content-Length')||0);if(len>FILE_MAX)return json({error:'too_large'},413);
  const data=await rawBody(req,FILE_MAX);if(data==='too_large')return json({error:'too_large'},413);if(!data||!data.length)return bad('empty_file');
  const mime=sniff(data);if(!mime)return json({error:'unsupported_type'},415);
  const id=crypto.randomUUID(),key='lf/'+row.course_id+'/'+id;
  const fname=name.toLowerCase().endsWith('.'+MIMES[mime])?name:name+'.'+MIMES[mime];
  await env.FILES.put(key,data,{metadata:{lesson:lid,mime}});
  try{await db.batch([q(db,"INSERT INTO lesson_files(id,lesson_id,name,mime,size,kv_key,position,created_by) VALUES (?,?,?,?,?,?,COALESCE((SELECT max(position)+1 FROM lesson_files WHERE lesson_id=?),0),?)",id,lid,fname,mime,data.length,key,lid,uid),audit('lesson_file_added','lesson',lid)]);}
  catch(e){await env.FILES.delete(key);throw e}
  return json({id,name:fname,mime,size:data.length},201);
 }
 if(!get&&path==='/api/lecture/file/delete'){
  const b=await body(req,1024);if(!b||!idOk(b.file_id))return bad();
  const f=await q(db,'SELECT id,lesson_id,kv_key FROM lesson_files WHERE id=?',b.file_id).first();if(!f)return none();
  const row=await asOwner(f.lesson_id);if(!row)return json({error:'forbidden'},403);
  await db.batch([q(db,'DELETE FROM lesson_files WHERE id=?',f.id),audit('lesson_file_removed','lesson',f.lesson_id)]);
  if(env.FILES)await env.FILES.delete(f.kv_key);
  return json({deleted:true});
 }
 // the owner's overview of a course: tools + per-lesson counts (questions, chapters, unanswered Q&A)
 if(get&&path==='/api/lecture/course'){
  const cid=url.searchParams.get('id');if(!idOk(cid))return bad();
  const c=await q(db,"SELECT c.id,c.status,ct.tools FROM courses c JOIN academies a ON a.id=c.academy_id LEFT JOIN course_tools ct ON ct.course_id=c.id WHERE c.id=? AND a.owner_id=?",cid,uid).first();if(!c)return none();
  const rows=(await q(db,"SELECT l.id,(SELECT count(*) FROM lesson_questions x WHERE x.lesson_id=l.id AND x.removed_at IS NULL) AS questions,(SELECT count(*) FROM lesson_chapters x WHERE x.lesson_id=l.id) AS chapters,(SELECT count(*) FROM lesson_threads t WHERE t.lesson_id=l.id AND t.hidden_at IS NULL AND t.kind='q' AND NOT EXISTS(SELECT 1 FROM lesson_replies r WHERE r.thread_id=t.id AND r.hidden_at IS NULL AND r.user_id=?)) AS waiting FROM lessons l WHERE l.course_id=? ORDER BY l.section_id,l.position LIMIT 500",uid,cid).all()).results;
  return json({course_id:c.id,editable:['draft','published'].includes(c.status),tools:tools(c),lessons:rows});
 }
 if(get)return none();
 const b=await body(req,path==='/api/lecture/questions'?65536:8192);if(!b)return bad('invalid_body');

 if(path==='/api/lecture/answer'){
  if(!idOk(b.question_id))return bad();
  const x=await q(db,"SELECT lq.id,lq.lesson_id,lq.kind,lq.options,lq.answer,lq.explanation FROM lesson_questions lq WHERE lq.id=? AND lq.removed_at IS NULL",b.question_id).first();if(!x)return none();
  const row=await asStudent(x.lesson_id);if(!row||!tools(row).quiz)return none();
  const ans=parse(x.answer,null),opts=parse(x.options,[]);let picks=null,text=null,correct=null;
  if(x.kind==='sa'){
   if(typeof b.self==='boolean'&&b.text===undefined){
    const r=await q(db,'UPDATE lesson_answers SET correct=? WHERE user_id=? AND question_id=? AND text_answer IS NOT NULL',b.self?1:0,uid,x.id).run();
    if(!r.meta?.changes)return bad('answer_first');correct=b.self;
   }else{if(!txt(b.text,1,2000))return bad();text=clean(b.text);
    await q(db,"INSERT INTO lesson_answers(user_id,question_id,text_answer,correct) VALUES (?,?,?,NULL) ON CONFLICT(user_id,question_id) DO UPDATE SET picks=NULL,text_answer=excluded.text_answer,correct=NULL,answered_at=CURRENT_TIMESTAMP",uid,x.id,text).run()}
  }else{
   const pk=b.picks;if(!Array.isArray(pk)||!pk.length||!pk.every(i=>int(i,0,opts.length-1))||new Set(pk).size!==pk.length||(x.kind==='mcq'&&pk.length!==1))return bad();
   picks=[...pk].sort((p1,p2)=>p1-p2);correct=sameSet(picks,ans);
   await q(db,"INSERT INTO lesson_answers(user_id,question_id,picks,correct) VALUES (?,?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET picks=excluded.picks,text_answer=NULL,correct=excluded.correct,answered_at=CURRENT_TIMESTAMP",uid,x.id,JSON.stringify(picks),correct?1:0).run();
  }
  const st=(await stats(x.lesson_id))[x.id];
  return json({question_id:x.id,correct,answer:ans,explanation:x.explanation,stats:st||{answered:0,correct:0,picks:{}}});
 }
 if(path==='/api/lecture/note'){
  if(!idOk(b.lesson_id)||!int(b.at,0,86400)||!txt(b.body,1,500))return bad();
  const row=await asStudent(b.lesson_id);if(!row||!tools(row).notes)return none();
  const n=await q(db,'SELECT count(*) AS n FROM lesson_notes WHERE user_id=? AND lesson_id=?',uid,b.lesson_id).first();if(n.n>=200)return bad('note_limit');
  const id=crypto.randomUUID();await q(db,'INSERT INTO lesson_notes(id,user_id,lesson_id,course_id,at_seconds,body) VALUES (?,?,?,?,?,?)',id,uid,b.lesson_id,row.course_id,b.at,clean(b.body)).run();
  return json({id,at:b.at,body:clean(b.body)});
 }
 if(path==='/api/lecture/note/delete'){
  if(!idOk(b.id))return bad();const r=await q(db,'DELETE FROM lesson_notes WHERE id=? AND user_id=?',b.id,uid).run();return r.meta?.changes?json({deleted:true}):none();
 }
 if(path==='/api/lecture/watch'){
  if(!idOk(b.lesson_id)||!int(b.duration,1,86400)||!int(b.position,0,86400)||b.position>b.duration+5)return bad();
  const row=await asStudent(b.lesson_id);if(!row)return none();
  const cur=await q(db,'SELECT max_seconds,slices FROM lesson_watch WHERE user_id=? AND lesson_id=?',uid,b.lesson_id).first();
  const s=(cur?.slices||'0'.repeat(20)).split(''),i=Math.min(19,Math.floor(Math.min(b.position,b.duration)/b.duration*20));s[i]='1';
  const pos=Math.min(b.position,b.duration),max=Math.max(cur?.max_seconds||0,pos);
  await q(db,"INSERT INTO lesson_watch(user_id,lesson_id,course_id,position_seconds,max_seconds,duration_seconds,slices) VALUES (?,?,?,?,?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET position_seconds=excluded.position_seconds,max_seconds=excluded.max_seconds,duration_seconds=excluded.duration_seconds,slices=excluded.slices,updated_at=CURRENT_TIMESTAMP",uid,b.lesson_id,row.course_id,pos,max,b.duration,s.join('')).run();
  return json({position:pos,max,slices:s.join('')});
 }
 if(path==='/api/lecture/thread'){
  if(!idOk(b.lesson_id)||!['q','c'].includes(b.kind)||!txt(b.body,2,1000))return bad();
  const row=await asStudent(b.lesson_id);if(!row||!row.enrolled||!tools(row).qa)return none();
  const today=await q(db,"SELECT count(*) AS n FROM lesson_threads WHERE user_id=? AND created_at>=datetime('now','-1 day')",uid).first();if(today.n>=20)return json({error:'daily_limit'},429);
  const id=crypto.randomUUID();await q(db,'INSERT INTO lesson_threads(id,lesson_id,course_id,user_id,kind,body) VALUES (?,?,?,?,?,?)',id,b.lesson_id,row.course_id,uid,b.kind,clean(b.body)).run();
  await tell(b.lesson_id,null,'thread',b.kind,clean(b.body)).catch(()=>{});
  return json({id});
 }
 if(path==='/api/lecture/reply'){
  if(!idOk(b.thread_id)||!txt(b.body,1,1000))return bad();
  // the course owner, or a subscriber of the lesson (classmates answer each other, like a social feed)
  let t=await q(db,"SELECT t.id,t.lesson_id FROM lesson_threads t JOIN courses c ON c.id=t.course_id JOIN academies a ON a.id=c.academy_id WHERE t.id=? AND t.hidden_at IS NULL AND c.status IN ('draft','published') AND "+own,b.thread_id,uid).first();
  if(!t){const x=await q(db,'SELECT id,lesson_id FROM lesson_threads WHERE id=? AND hidden_at IS NULL',b.thread_id).first();const r0=x&&await asStudent(x.lesson_id);if(r0&&r0.enrolled&&tools(r0).qa)t=x}
  if(!t)return none();
  let to=null;if(b.reply_to!==undefined&&b.reply_to!==null){if(!idOk(b.reply_to))return bad();to=await q(db,'SELECT id FROM lesson_replies WHERE id=? AND thread_id=? AND hidden_at IS NULL',b.reply_to,t.id).first();if(!to)return none()}
  const today=await q(db,"SELECT count(*) AS n FROM lesson_replies WHERE user_id=? AND created_at>=datetime('now','-1 day')",uid).first();if(today.n>=100)return json({error:'daily_limit'},429);
  const id=crypto.randomUUID();
  try{await q(db,'INSERT INTO lesson_replies(id,thread_id,user_id,body,reply_to) VALUES (?,?,?,?,?)',id,t.id,uid,clean(b.body),to?to.id:null).run()}
  catch(e){if(!/reply_to/.test(String(e)))throw e;await q(db,'INSERT INTO lesson_replies(id,thread_id,user_id,body) VALUES (?,?,?,?)',id,t.id,uid,clean(b.body)).run()}
  await tell(t.lesson_id,t.id,'reply',null,clean(b.body),to?to.id:null).catch(()=>{});
  return json({id});
 }
 // like / unlike a post or a reply (anyone who can see the lesson's discussion)
 if(path==='/api/lecture/like'){
  if(!['t','r'].includes(b.kind)||!idOk(b.id))return bad();
  const x=b.kind==='t'?await q(db,'SELECT lesson_id FROM lesson_threads WHERE id=? AND hidden_at IS NULL',b.id).first():await q(db,'SELECT t.lesson_id FROM lesson_replies r JOIN lesson_threads t ON t.id=r.thread_id WHERE r.id=? AND r.hidden_at IS NULL AND t.hidden_at IS NULL',b.id).first();
  if(!x)return none();
  let ok=await asStudent(x.lesson_id);if(ok&&!(ok.enrolled&&tools(ok).qa))ok=null;
  if(!ok)ok=await q(db,"SELECT l.id FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id WHERE l.id=? AND a.owner_id=?",x.lesson_id,uid).first();
  if(!ok)return none();
  const had=await q(db,'SELECT 1 AS x FROM lesson_likes WHERE target_kind=? AND target_id=? AND user_id=?',b.kind,b.id,uid).first();
  if(had)await q(db,'DELETE FROM lesson_likes WHERE target_kind=? AND target_id=? AND user_id=?',b.kind,b.id,uid).run();
  else await q(db,'INSERT INTO lesson_likes(target_kind,target_id,user_id) VALUES (?,?,?)',b.kind,b.id,uid).run();
  const c=await q(db,'SELECT count(*) AS n FROM lesson_likes WHERE target_kind=? AND target_id=?',b.kind,b.id).first();
  return json({liked:!had,likes:c.n});
 }
 if(path==='/api/lecture/hide'){
  const isThread=idOk(b.thread_id),isReply=idOk(b.reply_id);if(isThread===isReply)return bad();
  const tbl=isThread?'lesson_threads':'lesson_replies',tid=isThread?b.thread_id:b.reply_id,join=isThread?'x.course_id':'(SELECT course_id FROM lesson_threads WHERE id=x.thread_id)';
  // the author may hide their own post; the licensed course owner may hide any post in the course
  const ok=await q(db,"SELECT x.id FROM "+tbl+" x WHERE x.id=? AND x.hidden_at IS NULL AND (x.user_id=? OR EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id="+join+" AND "+own+"))",tid,uid,uid).first();
  if(!ok)return none();
  await db.batch([q(db,'UPDATE '+tbl+' SET hidden_at=?,hidden_by=? WHERE id=?',now,uid,tid),audit(isThread?'lecture_thread_hidden':'lecture_reply_hidden',isThread?'lesson_thread':'lesson_reply',tid)]);
  return json({hidden:true});
 }
 if(path==='/api/lecture/questions'){
  if(!idOk(b.lesson_id)||!Array.isArray(b.questions)||b.questions.length>50)return bad();
  const row=await asOwner(b.lesson_id);if(!row)return none();
  const allowed=tools(row).qtypes||TOOL_DEFAULTS.qtypes,list=b.questions.map(x=>validQuestion(x,allowed));
  if(list.some(x=>!x))return bad('invalid_question');
  const existing=new Set((await q(db,'SELECT id FROM lesson_questions WHERE lesson_id=? AND removed_at IS NULL',b.lesson_id).all()).results.map(r=>r.id));
  if(list.some(x=>x.id&&!existing.has(x.id)))return bad('unknown_question');
  if(new Set(list.filter(x=>x.id).map(x=>x.id)).size!==list.filter(x=>x.id).length)return bad('duplicate_question');
  const keep=new Set(list.filter(x=>x.id).map(x=>x.id)),st=[];
  for(const id of existing)if(!keep.has(id))st.push(q(db,'UPDATE lesson_questions SET removed_at=? WHERE id=?',now,id));
  // positions are rewritten in two passes to avoid transient clashes
  const ids=list.map(x=>x.id||crypto.randomUUID());
  list.forEach((x,i)=>{const opt=x.options?JSON.stringify(x.options):null,ans=JSON.stringify(x.answer);
   if(x.id)st.push(q(db,"UPDATE lesson_questions SET position=?,kind=?,prompt=?,options=?,answer=?,explanation=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND lesson_id=?",i,x.kind,x.prompt,opt,ans,x.explanation,x.id,b.lesson_id));
   else st.push(q(db,'INSERT INTO lesson_questions(id,lesson_id,course_id,position,kind,prompt,options,answer,explanation,created_by) VALUES (?,?,?,?,?,?,?,?,?,?)',ids[i],b.lesson_id,row.course_id,i,x.kind,x.prompt,opt,ans,x.explanation,uid));});
  st.push(audit('lecture_questions_saved','lesson',b.lesson_id));
  await db.batch(st);return json({saved:list.length,ids});
 }
 if(path==='/api/lecture/chapters'){
  if(!idOk(b.lesson_id)||!Array.isArray(b.chapters)||b.chapters.length>30||!b.chapters.every(c=>c&&int(c.at,0,86400)&&txt(c.title,1,120)))return bad();
  const row=await asOwner(b.lesson_id);if(!row)return none();
  const ch=[...b.chapters].sort((x,y)=>x.at-y.at);
  await db.batch([q(db,'DELETE FROM lesson_chapters WHERE lesson_id=?',b.lesson_id),...ch.map((c,i)=>q(db,'INSERT INTO lesson_chapters(lesson_id,course_id,position,at_seconds,title) VALUES (?,?,?,?,?)',b.lesson_id,row.course_id,i,c.at,clean(c.title))),audit('lecture_chapters_saved','lesson',b.lesson_id)]);
  return json({saved:ch.length});
 }
 if(path==='/api/lecture/tools'){
  const t=b.tools;if(!idOk(b.course_id)||!t||typeof t!=='object'||Array.isArray(t))return bad();
  const keys=Object.keys(t);if(!keys.length||keys.some(k=>![...TOOL_KEYS,'qtypes'].includes(k)))return bad();
  if(TOOL_KEYS.some(k=>k in t&&typeof t[k]!=='boolean'))return bad();
  if('qtypes' in t&&(!Array.isArray(t.qtypes)||!t.qtypes.length||!t.qtypes.every(x=>['mcq','multi','sa'].includes(x))||new Set(t.qtypes).size!==t.qtypes.length))return bad();
  const c=await q(db,"SELECT c.id,ct.tools FROM courses c JOIN academies a ON a.id=c.academy_id LEFT JOIN course_tools ct ON ct.course_id=c.id WHERE c.id=? AND c.status IN ('draft','published') AND "+own,b.course_id,uid).first();if(!c)return none();
  const merged={...tools(c),...t};
  await db.batch([q(db,"INSERT INTO course_tools(course_id,tools) VALUES (?,?) ON CONFLICT(course_id) DO UPDATE SET tools=excluded.tools,updated_at=CURRENT_TIMESTAMP",c.id,JSON.stringify(merged)),audit('lecture_tools_saved','course',c.id)]);
  return json({tools:merged});
 }
 return none();
}
