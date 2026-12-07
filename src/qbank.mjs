// Question bank (stage 1): general questions, ministerial-style papers and clinical cases.
// Students (any active account) read published sets and record their own answers, marks and reports.
// Authoring is the platform owner's alone, inside Control (owner + verified admin MFA session).
import {sameOrigin,allowed,hash} from './security.mjs';
import {qbBundlePart,QB_BUNDLE_INFO} from './qbank-bundle.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const clean=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
const txt=(x,min,max)=>typeof x==='string'&&clean(x).length>=min&&clean(x).length<=max;
const opt=(x,max)=>x==null||x===''?true:txt(x,1,max);
const val=(x)=>x==null||x===''?null:clean(x);
const DAY=86400,BOX=[1,3,7];
export const QB_TYPES=['general','ministerial','cases'];
async function body(req,limit=8192){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const parse=s=>{try{return JSON.parse(s)}catch{return []}};
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&[...a].sort().every((x,i)=>x===[...b].sort()[i]);
// A pick is a list of option indexes; single/tf need exactly one.
function validPick(p,n,kind){
 if(!Array.isArray(p)||p.length<1||p.length>n)return false;
 if(!p.every(i=>Number.isInteger(i)&&i>=0&&i<n)||new Set(p).size!==p.length)return false;
 return kind==='multi'||p.length===1;
}
const settings=async db=>(await q(db,'SELECT access,price_text,pay_note FROM qb_settings WHERE singleton=1').first().catch(()=>null))||{access:'free',price_text:null,pay_note:null};
const enrolled=async(db,uid)=>!!await q(db,"SELECT 1 FROM enrollment_grants WHERE user_id=? AND revoked_at IS NULL AND starts_at<=unixepoch() AND (ends_at IS NULL OR ends_at>unixepoch()) LIMIT 1",uid).first();
const SET_COLS="s.id,s.subject_id,s.title,s.description,s.type,s.level,s.curriculum,s.free,s.minutes,s.position,CASE WHEN s.curriculum<>sub.curriculum THEN 1 ELSE 0 END AS outdated";
const LIVE="s.status='published' AND sub.active=1";
const obj=s=>{if(!s)return null;try{const v=JSON.parse(s);return v&&typeof v==='object'?v:null}catch{return null}};
const qRow=r=>({id:r.id,set_id:r.set_id,case_id:r.case_id||null,kind:r.kind,stem:r.stem,options:parse(r.options),answer:parse(r.answer),explanation:r.explanation||null,reference:r.reference||null,rationale:r.rationale?parse(r.rationale):null,pearl:r.pearl||null,topic:r.topic||null,level:r.level||null,extra:obj(r.extra)});
const caseRow=c=>({id:c.id,title:c.title,body:c.body,data:obj(c.data)});
const hasAccess=async(db,uid)=>!!await q(db,'SELECT 1 FROM qb_access WHERE user_id=?',uid).first();
const CODE=/^PQB[A-Z2-9]{16}$/;
const normCode=x=>typeof x==='string'?x.toUpperCase().replace(/[\s-]/g,''):'';

/* ---- shared by the app, the Telegram bot and the Mini App: one place for access, grading and the review boxes ---- */
export const QB_LIVE=LIVE;
export const qbParse=parse;
export const qbSame=same;
export const qbValidPick=validPick;
export async function qbGate(db,uid){
 const cfg=await settings(db),paid=await hasAccess(db,uid);
 return {cfg,paid,open:s=>s.free===1||paid};
}
// Writes one answer per question into the student's own progress (tries, correct, the review box and when it is due).
export async function qbProgressWrites(db,uid,graded,now){
 const ids=[...graded.keys()];if(!ids.length)return [];
 const cur=new Map((await q(db,"SELECT question_id,box FROM qb_progress WHERE user_id=? AND question_id IN ("+ids.map(()=>'?').join(',')+")",uid,...ids).all()).results.map(r=>[r.question_id,r.box]));
 return ids.map(id=>{
  const ok=graded.get(id),had=cur.has(id),box0=had?cur.get(id):null;
  let box=box0,due=null;
  if(!ok){box=0;due=now}else if(box0!=null){box=box0+1;if(box>3)box=null;else due=now+BOX[box-1]*DAY}
  if(box!=null&&due==null)due=now;
  return q(db,"INSERT INTO qb_progress(user_id,question_id,tries,correct,last_ok,box,due_at,updated_at) VALUES (?,?,1,?,?,?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET tries=tries+1,correct=correct+excluded.correct,last_ok=excluded.last_ok,box=excluded.box,due_at=excluded.due_at,updated_at=excluded.updated_at",uid,id,ok?1:0,ok?1:0,box,due,now);
 });
}
// Same daily ceiling as the app: 5000 recorded answers per student per 24 hours.
export async function qbDayCap(db,uid,add){const r=await q(db,"SELECT coalesce(sum(CASE WHEN updated_at>unixepoch()-86400 THEN 1 ELSE 0 END),0) AS n FROM qb_progress WHERE user_id=?",uid).first();return (r?.n||0)+add>5000}
// Grades one pick for a student and records it exactly as the app does (used by the bot).
export async function qbAnswerOne(db,uid,questionId,picks){
 if(!idOk(questionId))return {error:'invalid_input'};
 const {open}=await qbGate(db,uid);
 const r=await q(db,"SELECT x.id,x.kind,x.options,x.answer,s.free FROM qb_questions x JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id WHERE x.status='active' AND "+LIVE+" AND x.id=?",questionId).first();
 if(!r)return {error:'not_found'};
 if(!open(r))return {error:'locked'};
 const options=parse(r.options),answer=parse(r.answer);
 if(!validPick(picks,options.length,r.kind))return {error:'invalid_input'};
 if(await qbDayCap(db,uid,1))return {error:'daily_limit'};
 const ok=same(picks,answer);
 await db.batch(await qbProgressWrites(db,uid,new Map([[r.id,ok]]),Math.floor(Date.now()/1000)));
 return {ok:true,correct:ok,answer};
}
// The student's own totals: answered, accuracy, mistakes due now, saved questions and what is published.
export async function qbSummary(db,uid){
 const r=await q(db,"SELECT coalesce(sum(g.tries),0) AS ans,coalesce(sum(g.correct),0) AS cor,coalesce(sum(CASE WHEN g.box IS NOT NULL AND g.due_at<=unixepoch() THEN 1 ELSE 0 END),0) AS due,coalesce(sum(CASE WHEN g.box IS NOT NULL THEN 1 ELSE 0 END),0) AS wrong,coalesce(sum(g.marked),0) AS marks FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id AND x.status='active' JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id WHERE g.user_id=? AND "+LIVE,uid).first()||{};
 const c=await q(db,"SELECT count(DISTINCT s.id) AS sets,count(x.id) AS questions FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id JOIN qb_questions x ON x.set_id=s.id AND x.status='active' WHERE "+LIVE).first()||{};
 const ans=r.ans||0,cor=r.cor||0;
 return {ans,cor,pct:ans?Math.round(cor*100/ans):0,due:r.due||0,wrong:r.wrong||0,marks:r.marks||0,sets:c.sets||0,questions:c.questions||0};
}

/* ============================ students: /api/qbank/* ============================ */
export async function qbank(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id,get=req.method==='GET';
 if(!get&&req.method!=='POST')return json({error:'method'},405);
 if(!get){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'qbank:'+ip})).success)return json({error:'rate_limited'},429);
 }
 const none=()=>json({error:'not_found'},404),bad=e=>json({error:e||'invalid_input'},400);
 // A set is open when it is free, or for anyone holding the question-bank subscription (one code, unlimited time).
 const cfg=await settings(db),paid=await hasAccess(db,uid);
 const open=s=>s.free===1||paid;
 if(get&&path==='/api/qbank/figure'){
  const id=url.searchParams.get('id');if(typeof id!=='string'||!/^[a-z0-9-]{1,64}$/.test(id))return bad();
  const f=await q(db,'SELECT svg,updated_at FROM qb_figures WHERE id=?',id).first();if(!f)return none();
  return new Response(f.svg,{headers:{'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; font-src data:"}});
 }
 if(get&&path==='/api/qbank/catalog'){
  const subjects=(await q(db,"SELECT id,field,stage,name,curriculum,ministerial,position FROM qb_subjects WHERE active=1 ORDER BY field,stage,position,name LIMIT 300").all()).results;
  const sets=(await q(db,"SELECT "+SET_COLS+",(SELECT count(*) FROM qb_questions x WHERE x.set_id=s.id AND x.status='active') AS count,(SELECT count(*) FROM qb_cases c WHERE c.set_id=s.id) AS cases FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE "+LIVE+" ORDER BY sub.stage,sub.position,s.position,s.created_at LIMIT 1000").all()).results;
  return json({access:cfg.access,unlocked:paid,price_text:cfg.price_text||null,pay_note:cfg.pay_note||null,subjects,sets:sets.filter(s=>s.count>0).map(s=>({...s,locked:!open(s)}))});
 }
 if(get&&path==='/api/qbank/set'){
  const id=url.searchParams.get('id');if(!idOk(id))return bad();
  const s=await q(db,"SELECT "+SET_COLS+",sub.name AS subject FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.id=? AND "+LIVE,id).first();if(!s)return none();
  if(!open(s))return json({error:'locked'},403);
  const qs=(await q(db,"SELECT * FROM qb_questions WHERE set_id=? AND status='active' ORDER BY position,created_at LIMIT 500",id).all()).results.map(qRow);
  const cases=(await q(db,"SELECT id,title,body,data FROM qb_cases WHERE set_id=? ORDER BY position,created_at LIMIT 200",id).all()).results.map(caseRow);
  return json({set:s,questions:qs,cases});
 }
 if(get&&path==='/api/qbank/questions'){
  const ids=[...new Set((url.searchParams.get('ids')||'').split(',').filter(Boolean))];if(!ids.length||ids.length>100||!ids.every(idOk))return bad();
  const rows=(await q(db,"SELECT x.*,s.free,sub.name AS subject,c.title AS case_title,c.body AS case_body,c.data AS case_data FROM qb_questions x JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id LEFT JOIN qb_cases c ON c.id=x.case_id WHERE x.status='active' AND "+LIVE+" AND x.id IN ("+ids.map(()=>'?').join(',')+")",...ids).all()).results;
  return json({questions:rows.filter(open).map(r=>({...qRow(r),subject:r.subject,case:r.case_id?{id:r.case_id,title:r.case_title,body:r.case_body,data:obj(r.case_data)}:null}))});
 }
 if(get&&path==='/api/qbank/me'){
  const rows=(await q(db,"SELECT g.question_id,g.tries,g.correct,g.box,g.due_at,g.marked,sub.name AS subject FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id AND x.status='active' JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id WHERE g.user_id=? AND "+LIVE+" LIMIT 20000",uid).all()).results;
  const sets=(await q(db,"SELECT set_id,max(score*100/total) AS best,(SELECT a2.score*100/a2.total FROM qb_attempts a2 WHERE a2.user_id=a.user_id AND a2.set_id=a.set_id ORDER BY a2.created_at DESC,a2.rowid DESC LIMIT 1) AS last FROM qb_attempts a WHERE user_id=? GROUP BY set_id LIMIT 1000",uid).all()).results;
  const out={ans:0,cor:0,topics:{},sets:{},wrong:{},marks:[]};
  for(const r of rows){out.ans+=r.tries;out.cor+=r.correct;const t=out.topics[r.subject]=out.topics[r.subject]||{a:0,c:0};t.a+=r.tries;t.c+=r.correct;if(r.box!=null)out.wrong[r.question_id]={box:r.box,due:r.due_at*1000};if(r.marked)out.marks.push(r.question_id)}
  for(const s of sets)out.sets[s.set_id]={best:s.best,last:s.last};
  return json(out);
 }
 if(get)return none();
 const b=await body(req,32768);if(!b)return bad('invalid_body');

 // Load the gradable questions a student may answer (published, accessible).
 const gradable=async ids=>{
  if(!ids.length)return new Map();
  const rows=(await q(db,"SELECT x.id,x.kind,x.options,x.answer,x.set_id,s.free FROM qb_questions x JOIN qb_sets s ON s.id=x.set_id JOIN qb_subjects sub ON sub.id=s.subject_id WHERE x.status='active' AND "+LIVE+" AND x.id IN ("+ids.map(()=>'?').join(',')+")",...ids).all()).results;
  return new Map(rows.filter(open).map(r=>[r.id,{...r,options:parse(r.options),answer:parse(r.answer)}]));
 };
 const progressStmts=(graded,now)=>qbProgressWrites(db,uid,graded,now);
 const dayCap=n=>qbDayCap(db,uid,n);

 if(path==='/api/qbank/answers'){
  const items=b.items;if(!Array.isArray(items)||!items.length||items.length>50)return bad();
  if(!items.every(x=>x&&typeof x==='object'&&idOk(x.question_id)))return bad();
  const qs=await gradable([...new Set(items.map(x=>x.question_id))]);
  const graded=new Map();
  for(const x of items){const g=qs.get(x.question_id);if(!g||!validPick(x.picks,g.options.length,g.kind))continue;graded.set(x.question_id,same(x.picks,g.answer))}
  if(!graded.size)return json({ok:true,recorded:0});
  if(await dayCap(graded.size))return json({error:'daily_limit'},429);
  await db.batch(await progressStmts(graded,Math.floor(Date.now()/1000)));
  return json({ok:true,recorded:graded.size,results:Object.fromEntries(graded)});
 }
 if(path==='/api/qbank/attempt'){
  if(!idOk(b.set_id)||!['practice','exam'].includes(b.mode)||!b.answers||typeof b.answers!=='object'||Array.isArray(b.answers))return bad();
  const seconds=b.seconds==null?null:Number(b.seconds);if(seconds!=null&&!(Number.isInteger(seconds)&&seconds>=0&&seconds<=86400))return bad();
  const s=await q(db,"SELECT "+SET_COLS+" FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.id=? AND "+LIVE,b.set_id).first();if(!s)return none();
  if(!open(s))return json({error:'locked'},403);
  if(b.mode==='exam'&&s.type==='ministerial'&&s.outdated)return json({error:'outdated_curriculum'},409);
  const all=(await q(db,"SELECT id,kind,options,answer FROM qb_questions WHERE set_id=? AND status='active' LIMIT 500",s.id).all()).results;if(!all.length)return none();
  const keys=Object.keys(b.answers);if(keys.length>all.length||!keys.every(idOk))return bad();
  const graded=new Map(),results={};let score=0;
  for(const r of all){const pick=b.answers[r.id];if(pick==null)continue;const o=parse(r.options);if(!validPick(pick,o.length,r.kind))return bad();const ok=same(pick,parse(r.answer));graded.set(r.id,ok);results[r.id]=ok;if(ok)score++}
  if(keys.some(k=>!all.find(r=>r.id===k)))return bad();
  const now=Math.floor(Date.now()/1000),recent=await q(db,"SELECT count(*) AS n FROM qb_attempts WHERE user_id=? AND created_at>?",uid,now-DAY).first();
  if((recent?.n||0)>=300)return json({error:'daily_limit'},429);
  // Practice answers were already recorded one by one (/answers); an exam records them now.
  const st=b.mode==='exam'?await progressStmts(graded,now):[];
  st.push(q(db,"INSERT INTO qb_attempts(id,user_id,set_id,mode,score,total,seconds,created_at) VALUES (?,?,?,?,?,?,?,?)",crypto.randomUUID(),uid,s.id,b.mode,score,all.length,seconds,now));
  await db.batch(st);
  return json({ok:true,score,total:all.length,percent:Math.round(score*100/all.length),results});
 }
 if(path==='/api/qbank/redeem'){
  const code=normCode(b.code);if(!CODE.test(code))return bad('invalid_code');
  if(paid)return json({ok:true,already:true});
  const fails=await q(db,'SELECT count(*) AS n FROM qb_redeem_fails WHERE user_id=? AND created_at>unixepoch()-86400',uid).first();
  if((fails?.n||0)>=10)return json({error:'too_many_attempts'},429);
  const row=await q(db,'SELECT id,redeemed_by,revoked_at FROM qb_codes WHERE code_hash=?',await hash(code)).first();
  if(!row||row.revoked_at||row.redeemed_by){await q(db,'INSERT INTO qb_redeem_fails(user_id) VALUES (?)',uid).run();return json({error:row&&row.redeemed_by?'code_used':'invalid_code'},400)}
  const r=await q(db,'UPDATE qb_codes SET redeemed_by=?,redeemed_at=unixepoch() WHERE id=? AND redeemed_by IS NULL AND revoked_at IS NULL',uid,row.id).run();
  if(!r.meta?.changes)return json({error:'code_used'},400);
  await db.batch([q(db,'INSERT OR REPLACE INTO qb_access(user_id,code_id) VALUES (?,?)',uid,row.id),q(db,"INSERT INTO user_notifications(id,user_id,kind,title,body,link) VALUES (?,?,?,?,?,?)",crypto.randomUUID(),uid,'system','فُعّل اشتراك بنك الأسئلة','كل المجموعات والحالات مفتوحة لك الآن.','#qbank')]);
  return json({ok:true});
 }
 if(path==='/api/qbank/mark'){
  if(!idOk(b.question_id)||typeof b.on!=='boolean')return bad();
  const g=await gradable([b.question_id]);if(!g.size)return none();
  if(b.on){const n=await q(db,"SELECT count(*) AS n FROM qb_progress WHERE user_id=? AND marked=1",uid).first();if((n?.n||0)>=2000)return bad('too_many')}
  await q(db,"INSERT INTO qb_progress(user_id,question_id,marked) VALUES (?,?,?) ON CONFLICT(user_id,question_id) DO UPDATE SET marked=excluded.marked,updated_at=unixepoch()",uid,b.question_id,b.on?1:0).run();
  return json({ok:true});
 }
 if(path==='/api/qbank/review/clear'){
  // Leave the mistakes review for one question (or all) without touching totals.
  if(b.question_id!=null&&!idOk(b.question_id))return bad();
  if(b.question_id)await q(db,"UPDATE qb_progress SET box=NULL,due_at=NULL,updated_at=unixepoch() WHERE user_id=? AND question_id=?",uid,b.question_id).run();
  else await q(db,"UPDATE qb_progress SET box=NULL,due_at=NULL,updated_at=unixepoch() WHERE user_id=? AND box IS NOT NULL",uid).run();
  return json({ok:true});
 }
 if(path==='/api/qbank/report'){
  if(!idOk(b.question_id)||!['wrong','unclear','typo','other'].includes(b.reason)||!opt(b.note,500))return bad();
  const g=await gradable([b.question_id]);if(!g.size)return none();
  const n=await q(db,"SELECT count(*) AS n FROM qb_reports WHERE user_id=? AND created_at>unixepoch()-86400",uid).first();if((n?.n||0)>=30)return json({error:'daily_limit'},429);
  const dup=await q(db,"SELECT id FROM qb_reports WHERE question_id=? AND user_id=? AND status='open'",b.question_id,uid).first();
  if(dup)return json({ok:true,duplicate:true});
  await q(db,"INSERT INTO qb_reports(id,question_id,user_id,reason,note) VALUES (?,?,?,?,?)",crypto.randomUUID(),b.question_id,uid,b.reason,val(b.note)).run();
  return json({ok:true});
 }
 return none();
}

/* ============================ owner: /api/control/qbank* ============================ */
const audit=(db,actor,action,type,id)=>q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),actor,action,type,id);
const fieldOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(x);
function validQuestion(b){
 if(!['single','multi','tf'].includes(b.kind)||!txt(b.stem,1,2000))return null;
 const options=Array.isArray(b.options)?b.options.map(o=>typeof o==='string'?clean(o):''):null;
 if(!options||options.length<2||options.length>6||options.some(o=>o.length<1||o.length>500))return null;
 if(new Set(options.map(o=>o.toLowerCase())).size!==options.length)return null;
 if(b.kind==='tf'&&options.length!==2)return null;
 if(!validPick(b.answer,options.length,b.kind))return null;
 if(!opt(b.explanation,3000)||!opt(b.reference,300)||!opt(b.pearl,2000))return null;
 if(b.case_id!=null&&b.case_id!==''&&!idOk(b.case_id))return null;
 return {kind:b.kind,stem:clean(b.stem),options:JSON.stringify(options),answer:JSON.stringify([...b.answer].sort((x,y)=>x-y)),explanation:val(b.explanation),reference:val(b.reference),pearl:val(b.pearl),case_id:b.case_id||null};
}
export async function qbankAdmin(req,env,p,mfa,json){
 const url=new URL(req.url),path=url.pathname;
 if(path!=='/api/control/qbank'&&!path.startsWith('/api/control/qbank/'))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 const db=env.DB,uid=p.id,bad=e=>json({error:e||'invalid_input'},400),none=()=>json({error:'not_found'},404);
 if(req.method==='GET'&&path==='/api/control/qbank'){
  const cfg=await settings(db);
  const subjects=(await q(db,"SELECT sub.*,(SELECT count(*) FROM qb_sets s WHERE s.subject_id=sub.id AND s.status<>'archived') AS sets FROM qb_subjects sub ORDER BY field,stage,position,name LIMIT 300").all()).results;
  const sets=(await q(db,"SELECT s.*,CASE WHEN s.curriculum<>sub.curriculum THEN 1 ELSE 0 END AS outdated,(SELECT count(*) FROM qb_questions x WHERE x.set_id=s.id AND x.status='active') AS count,(SELECT count(*) FROM qb_attempts a WHERE a.set_id=s.id) AS attempts,(SELECT count(*) FROM qb_reports r JOIN qb_questions x ON x.id=r.question_id WHERE x.set_id=s.id AND r.status='open') AS reports FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id ORDER BY sub.field,sub.stage,sub.position,s.position,s.created_at LIMIT 1000").all()).results;
  const reports=(await q(db,"SELECT r.id,r.reason,r.note,r.created_at,x.id AS question_id,x.stem,x.set_id,s.title AS set_title FROM qb_reports r JOIN qb_questions x ON x.id=r.question_id JOIN qb_sets s ON s.id=x.set_id WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 100").all()).results;
  const totals=await q(db,"SELECT (SELECT count(*) FROM qb_questions WHERE status='active') AS questions,(SELECT count(DISTINCT user_id) FROM qb_progress WHERE tries>0) AS students,(SELECT coalesce(sum(tries),0) FROM qb_progress) AS answers").first();
  const codes=await q(db,"SELECT count(*) AS issued,sum(CASE WHEN redeemed_by IS NOT NULL THEN 1 ELSE 0 END) AS redeemed,sum(CASE WHEN revoked_at IS NOT NULL THEN 1 ELSE 0 END) AS revoked FROM qb_codes").first();
  const imported=await q(db,"SELECT count(*) AS n FROM qb_questions WHERE id LIKE 'q\\_%' ESCAPE '\\'").first();
  return json({access:cfg.access,price_text:cfg.price_text||null,pay_note:cfg.pay_note||null,subjects,sets,reports,totals,codes,bundle:{...QB_BUNDLE_INFO,imported:imported?.n||0}});
 }
 if(req.method==='GET'&&path==='/api/control/qbank/set'){
  const id=url.searchParams.get('id');if(!idOk(id))return bad();
  const s=await q(db,"SELECT s.*,sub.name AS subject,sub.curriculum AS subject_curriculum,CASE WHEN s.curriculum<>sub.curriculum THEN 1 ELSE 0 END AS outdated FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.id=?",id).first();if(!s)return none();
  const qs=(await q(db,"SELECT x.*,(SELECT count(*) FROM qb_progress g WHERE g.question_id=x.id AND g.tries>0) AS answered,(SELECT CASE WHEN sum(tries)>0 THEN round(sum(correct)*100.0/sum(tries)) END FROM qb_progress g WHERE g.question_id=x.id) AS rate,(SELECT count(*) FROM qb_reports r WHERE r.question_id=x.id AND r.status='open') AS reports FROM qb_questions x WHERE x.set_id=? AND x.status='active' ORDER BY x.position,x.created_at LIMIT 500",id).all()).results.map(r=>({...qRow(r),answered:r.answered,rate:r.rate,reports:r.reports}));
  const cases=(await q(db,"SELECT id,title,body,data,position FROM qb_cases WHERE set_id=? ORDER BY position,created_at LIMIT 200",id).all()).results.map(c=>({...caseRow(c),position:c.position}));
  return json({set:s,questions:qs,cases});
 }
 if(req.method==='GET'&&path==='/api/control/qbank/codes'){
  const rows=(await q(db,"SELECT c.id,c.note,c.created_at,c.redeemed_at,c.revoked_at,u.display_name AS student FROM qb_codes c LEFT JOIN users u ON u.id=c.redeemed_by ORDER BY c.created_at DESC LIMIT 200").all()).results;
  return json({items:rows});
 }
 if(req.method!=='POST')return json({error:'method'},405);
 const b=await body(req,65536);if(!b)return bad('invalid_body');
 const now=Math.floor(Date.now()/1000);
 const setOf=async id=>idOk(id)?await q(db,"SELECT s.*,sub.curriculum AS subject_curriculum FROM qb_sets s JOIN qb_subjects sub ON sub.id=s.subject_id WHERE s.id=?",id).first():null;

 if(path==='/api/control/qbank/settings'){
  if(b.access!=null&&!['free','sample'].includes(b.access))return bad();
  if(!opt(b.price_text,120)||!opt(b.pay_note,600))return bad();
  const cur=await settings(db);
  await db.batch([q(db,"UPDATE qb_settings SET access=?,price_text=?,pay_note=?,updated_by=?,updated_at=unixepoch() WHERE singleton=1",b.access||cur.access,b.price_text===undefined?cur.price_text:val(b.price_text),b.pay_note===undefined?cur.pay_note:val(b.pay_note),uid),audit(db,uid,'qbank_settings_updated','qb_settings','1')]);
  return json({ok:true});
 }
 // Locks: one set, or every set of a subject / type / the whole bank. free=1 open to all, free=0 subscribers only.
 if(path==='/api/control/qbank/lock'){
  if(![0,1].includes(b.free))return bad();
  if(b.set_id!=null){const r=await q(db,"UPDATE qb_sets SET free=?,updated_at=unixepoch() WHERE id=?",b.free,idOk(b.set_id)?b.set_id:'').run();if(!r.meta?.changes)return none();await audit(db,uid,b.free?'qbank_set_unlocked':'qbank_set_locked','qb_set',b.set_id).run();return json({ok:true,changed:1})}
  if(b.subject_id!=null&&!idOk(b.subject_id))return bad();if(b.type!=null&&!QB_TYPES.includes(b.type))return bad();
  const w=['1=1'],pp=[];if(b.subject_id){w.push('subject_id=?');pp.push(b.subject_id)}if(b.type){w.push('type=?');pp.push(b.type)}
  const r=await q(db,"UPDATE qb_sets SET free=?,updated_at=unixepoch() WHERE "+w.join(' AND ')+" AND free<>?",b.free,...pp,b.free).run();
  await audit(db,uid,b.free?'qbank_bulk_unlocked':'qbank_bulk_locked','qb_settings',b.subject_id||b.type||'all').run();
  return json({ok:true,changed:r.meta?.changes||0});
 }
 // Subscription codes (unlimited time, one student each). The plain code is returned once and never stored.
 if(path==='/api/control/qbank/codes/issue'){
  const count=b.count==null?1:b.count;if(!Number.isInteger(count)||count<1||count>20||!opt(b.note,120))return bad();
  const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',out=[],st=[];
  for(let i=0;i<count;i++){const r=crypto.getRandomValues(new Uint8Array(16));let c='PQB';for(const x of r)c+=A[x%32];const id=crypto.randomUUID();out.push({id,code:c.slice(0,3)+'-'+c.slice(3,7)+'-'+c.slice(7,11)+'-'+c.slice(11,15)+'-'+c.slice(15)});st.push(q(db,"INSERT INTO qb_codes(id,code_hash,note,created_by,mfa_id) VALUES (?,?,?,?,?)",id,await hash(c),val(b.note),uid,mfa?.id||null))}
  st.push(audit(db,uid,'qbank_codes_issued','qb_codes',String(count)));await db.batch(st);
  return json({ok:true,codes:out});
 }
 if(path==='/api/control/qbank/codes/revoke'){
  if(!idOk(b.id))return bad();
  const r=await q(db,"UPDATE qb_codes SET revoked_at=unixepoch() WHERE id=? AND revoked_at IS NULL",b.id).run();if(!r.meta?.changes)return none();
  await db.batch([q(db,"DELETE FROM qb_access WHERE code_id=?",b.id),audit(db,uid,'qbank_code_revoked','qb_codes',b.id)]);
  return json({ok:true});
 }
 // One-click import of the prepared bank (content/qbank → src/qbank-bundle.mjs), part by part. New items only:
 // anything already in the bank (same id) is left exactly as it is, unless refresh:true re-applies the text.
 if(path==='/api/control/qbank/import'){
  const part=b.part;if(!Number.isInteger(part)||part<0||part>=QB_BUNDLE_INFO.parts)return bad();
  const P=qbBundlePart(part),refresh=b.refresh===true,st=[],J=x=>x==null?null:JSON.stringify(x);
  if(P.subjects)for(const x of P.subjects)st.push(q(db,"INSERT OR IGNORE INTO qb_subjects(id,field,stage,name,curriculum,ministerial,active,position) VALUES (?,?,?,?,?,?,1,?)",x.id,'pharm',x.stage,x.name,x.curriculum,x.ministerial?1:0,x.position));
  if(P.sets)for(const x of P.sets){
   st.push(q(db,"INSERT OR IGNORE INTO qb_sets(id,subject_id,title,description,type,level,curriculum,status,free,position,created_by,published_at) SELECT ?,?,?,?,?,?,sub.curriculum,'draft',1,?,?,NULL FROM qb_subjects sub WHERE sub.id=?",x.id,x.subject,x.title,x.description,x.type,x.level,x.position,uid,x.subject));
   if(refresh)st.push(q(db,"UPDATE qb_sets SET title=?,description=?,level=?,updated_at=unixepoch() WHERE id=?",x.title,x.description,x.level,x.id));
  }
  if(P.figures)for(const [id,svg] of Object.entries(P.figures))st.push(q(db,"INSERT INTO qb_figures(id,svg) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET svg=excluded.svg,updated_at=unixepoch()",id,svg));
  if(P.cases)for(const x of P.cases){
   st.push(q(db,"INSERT OR IGNORE INTO qb_cases(id,set_id,title,body,data,position) VALUES (?,?,?,?,?,0)",x.id,x.set,x.title,x.body,J(x.data)));
   if(refresh)st.push(q(db,"UPDATE qb_cases SET title=?,body=?,data=?,updated_at=unixepoch() WHERE id=?",x.title,x.body,J(x.data),x.id));
  }
  if(P.questions)for(const x of P.questions){
   const v=[x.case,x.kind,x.stem,JSON.stringify(x.options),JSON.stringify(x.answer),x.explanation,x.reference,J(x.rationale),x.pearl,x.topic,x.level,J(x.extra),x.position];
   st.push(q(db,"INSERT OR IGNORE INTO qb_questions(id,set_id,case_id,kind,stem,options,answer,explanation,reference,rationale,pearl,topic,level,extra,position) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",x.id,x.set,...v));
   if(refresh)st.push(q(db,"UPDATE qb_questions SET case_id=?,kind=?,stem=?,options=?,answer=?,explanation=?,reference=?,rationale=?,pearl=?,topic=?,level=?,extra=?,position=?,updated_at=unixepoch() WHERE id=? AND status='active'",...v,x.id));
  }
  for(let i=0;i<st.length;i+=60)await db.batch(st.slice(i,i+60));
  const last=part===QB_BUNDLE_INFO.parts-1;
  if(last){
   // publish the imported sets that now have questions (drafts the owner made stay drafts)
   await q(db,"UPDATE qb_sets SET status='published',published_at=coalesce(published_at,unixepoch()),updated_at=unixepoch() WHERE id LIKE 'set\\_%' ESCAPE '\\' AND status='draft' AND published_at IS NULL AND EXISTS(SELECT 1 FROM qb_questions x WHERE x.set_id=qb_sets.id AND x.status='active')").run();
   await audit(db,uid,refresh?'qbank_import_refreshed':'qbank_imported','qb_settings',QB_BUNDLE_INFO.version).run();
  }
  return json({ok:true,part,parts:QB_BUNDLE_INFO.parts,done:last});
 }
 if(path==='/api/control/qbank/subject'){
  if(!fieldOk(b.field)||!Number.isInteger(b.stage)||b.stage<1||b.stage>6||!txt(b.name,1,80)||!txt(b.curriculum,1,24))return bad();
  const pos=Number.isInteger(b.position)&&b.position>=0&&b.position<=1000?b.position:0,min=b.ministerial?1:0,act=b.active===false?0:1;
  if(b.id!=null){
   if(!idOk(b.id))return bad();const cur=await q(db,'SELECT id,curriculum FROM qb_subjects WHERE id=?',b.id).first();if(!cur)return none();
   await db.batch([q(db,"UPDATE qb_subjects SET field=?,stage=?,name=?,curriculum=?,ministerial=?,active=?,position=?,updated_at=unixepoch() WHERE id=?",b.field,b.stage,clean(b.name),clean(b.curriculum),min,act,pos,b.id),audit(db,uid,cur.curriculum!==clean(b.curriculum)?'qbank_curriculum_changed':'qbank_subject_updated','qb_subject',b.id)]);
   return json({ok:true,id:b.id});
  }
  if((await q(db,'SELECT count(*) AS n FROM qb_subjects').first()).n>=300)return bad('too_many');
  const id=crypto.randomUUID();
  await db.batch([q(db,"INSERT INTO qb_subjects(id,field,stage,name,curriculum,ministerial,active,position) VALUES (?,?,?,?,?,?,?,?)",id,b.field,b.stage,clean(b.name),clean(b.curriculum),min,act,pos),audit(db,uid,'qbank_subject_added','qb_subject',id)]);
  return json({ok:true,id});
 }
 if(path==='/api/control/qbank/subject/delete'){
  if(!idOk(b.id))return bad();
  const n=await q(db,"SELECT count(*) AS n FROM qb_sets WHERE subject_id=?",b.id).first();if(n.n)return json({error:'subject_has_sets'},409);
  const r=await q(db,"DELETE FROM qb_subjects WHERE id=?",b.id).run();if(!r.meta?.changes)return none();
  await audit(db,uid,'qbank_subject_deleted','qb_subject',b.id).run();
  return json({ok:true});
 }
 if(path==='/api/control/qbank/set'){
  if(!txt(b.title,1,120)||!QB_TYPES.includes(b.type)||![1,2,3].includes(b.level)||!['draft','published','archived'].includes(b.status||'draft'))return bad();
  if(b.minutes!=null&&!(Number.isInteger(b.minutes)&&b.minutes>=1&&b.minutes<=300))return bad();
  if(b.curriculum!=null&&!txt(b.curriculum,1,24))return bad();
  const free=b.free===false?0:1,status=b.status||'draft',pos=Number.isInteger(b.position)&&b.position>=0&&b.position<=10000?b.position:0;
  if(b.id!=null){
   const cur=await setOf(b.id);if(!cur)return none();
   const subj=b.subject_id&&b.subject_id!==cur.subject_id?await q(db,'SELECT id,curriculum FROM qb_subjects WHERE id=?',idOk(b.subject_id)?b.subject_id:'').first():null;if(b.subject_id&&b.subject_id!==cur.subject_id&&!subj)return bad('invalid_subject');
   if(status==='published'){const c=await q(db,"SELECT count(*) AS n FROM qb_questions WHERE set_id=? AND status='active'",cur.id).first();if(!c.n)return json({error:'set_empty'},409)}
   const curric=b.curriculum!=null?clean(b.curriculum):cur.curriculum;
   await db.batch([q(db,"UPDATE qb_sets SET subject_id=?,title=?,type=?,level=?,curriculum=?,status=?,free=?,minutes=?,position=?,updated_at=unixepoch(),published_at=CASE WHEN ?='published' AND published_at IS NULL THEN unixepoch() ELSE published_at END WHERE id=?",subj?subj.id:cur.subject_id,clean(b.title),b.type,b.level,curric,status,free,b.minutes??null,pos,status,cur.id),audit(db,uid,status!==cur.status?'qbank_set_'+status:'qbank_set_updated','qb_set',cur.id)]);
   return json({ok:true,id:cur.id});
  }
  if(!idOk(b.subject_id))return bad('invalid_subject');
  const subj=await q(db,'SELECT id,curriculum FROM qb_subjects WHERE id=?',b.subject_id).first();if(!subj)return bad('invalid_subject');
  if(status==='published')return json({error:'set_empty'},409);
  if((await q(db,'SELECT count(*) AS n FROM qb_sets').first()).n>=2000)return bad('too_many');
  const id=crypto.randomUUID();
  await db.batch([q(db,"INSERT INTO qb_sets(id,subject_id,title,type,level,curriculum,status,free,minutes,position,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,subj.id,clean(b.title),b.type,b.level,b.curriculum!=null?clean(b.curriculum):subj.curriculum,status,free,b.minutes??null,pos,uid),audit(db,uid,'qbank_set_added','qb_set',id)]);
  return json({ok:true,id});
 }
 if(path==='/api/control/qbank/set/delete'){
  const cur=await setOf(b.id);if(!cur)return none();
  const used=await q(db,"SELECT (SELECT count(*) FROM qb_attempts WHERE set_id=?1)+(SELECT count(*) FROM qb_progress g JOIN qb_questions x ON x.id=g.question_id WHERE x.set_id=?1) AS n",cur.id).first();
  if(cur.status==='published'||used.n){await db.batch([q(db,"UPDATE qb_sets SET status='archived',updated_at=unixepoch() WHERE id=?",cur.id),audit(db,uid,'qbank_set_archived','qb_set',cur.id)]);return json({ok:true,archived:true})}
  await db.batch([q(db,"DELETE FROM qb_sets WHERE id=?",cur.id),audit(db,uid,'qbank_set_deleted','qb_set',cur.id)]);
  return json({ok:true,deleted:true});
 }
 if(path==='/api/control/qbank/case'){
  if(!txt(b.body,1,4000)||!opt(b.title,120))return bad();
  if(b.id!=null){
   if(!idOk(b.id))return bad();const c=await q(db,'SELECT id FROM qb_cases WHERE id=?',b.id).first();if(!c)return none();
   await q(db,"UPDATE qb_cases SET title=?,body=?,updated_at=unixepoch() WHERE id=?",val(b.title),clean(b.body),b.id).run();return json({ok:true,id:b.id});
  }
  const s=await setOf(b.set_id);if(!s)return none();
  if((await q(db,'SELECT count(*) AS n FROM qb_cases WHERE set_id=?',s.id).first()).n>=200)return bad('too_many');
  const id=crypto.randomUUID(),pos=(await q(db,'SELECT coalesce(max(position),-1)+1 AS p FROM qb_cases WHERE set_id=?',s.id).first()).p;
  await q(db,"INSERT INTO qb_cases(id,set_id,title,body,position) VALUES (?,?,?,?,?)",id,s.id,val(b.title),clean(b.body),pos).run();
  return json({ok:true,id});
 }
 if(path==='/api/control/qbank/case/delete'){
  if(!idOk(b.id))return bad();
  const r=await q(db,"DELETE FROM qb_cases WHERE id=?",b.id).run();if(!r.meta?.changes)return none();
  return json({ok:true});
 }
 if(path==='/api/control/qbank/question'){
  const v=validQuestion(b);if(!v)return bad();
  if(b.id!=null){
   if(!idOk(b.id))return bad();const cur=await q(db,"SELECT id,set_id,options FROM qb_questions WHERE id=? AND status='active'",b.id).first();if(!cur)return none();
   if(v.case_id&&!await q(db,'SELECT id FROM qb_cases WHERE id=? AND set_id=?',v.case_id,cur.set_id).first())return bad('invalid_case');
   await db.batch([q(db,"UPDATE qb_questions SET kind=?,stem=?,options=?,answer=?,explanation=?,reference=?,pearl=?,case_id=?,rationale=CASE WHEN options=? THEN rationale ELSE NULL END,updated_at=unixepoch() WHERE id=?",v.kind,v.stem,v.options,v.answer,v.explanation,v.reference,v.pearl,v.case_id,v.options,cur.id),
    q(db,"UPDATE qb_reports SET status='fixed',resolved_at=unixepoch() WHERE question_id=? AND status='open' AND ?=1",cur.id,b.resolve_reports?1:0),
    audit(db,uid,'qbank_question_updated','qb_question',cur.id)]);
   return json({ok:true,id:cur.id});
  }
  const s=await setOf(b.set_id);if(!s)return none();
  if(v.case_id&&!await q(db,'SELECT id FROM qb_cases WHERE id=? AND set_id=?',v.case_id,s.id).first())return bad('invalid_case');
  if((await q(db,"SELECT count(*) AS n FROM qb_questions WHERE set_id=? AND status='active'",s.id).first()).n>=500)return bad('too_many');
  const id=crypto.randomUUID(),pos=(await q(db,'SELECT coalesce(max(position),-1)+1 AS p FROM qb_questions WHERE set_id=?',s.id).first()).p;
  await q(db,"INSERT INTO qb_questions(id,set_id,case_id,kind,stem,options,answer,explanation,reference,pearl,position) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,s.id,v.case_id,v.kind,v.stem,v.options,v.answer,v.explanation,v.reference,v.pearl,pos).run();
  await q(db,"UPDATE qb_sets SET updated_at=unixepoch() WHERE id=?",s.id).run();
  return json({ok:true,id});
 }
 if(path==='/api/control/qbank/question/delete'){
  if(!idOk(b.id))return bad();
  const cur=await q(db,"SELECT x.id,x.set_id,s.status,(SELECT count(*) FROM qb_progress g WHERE g.question_id=x.id) AS used,(SELECT count(*) FROM qb_questions y WHERE y.set_id=x.set_id AND y.status='active') AS left FROM qb_questions x JOIN qb_sets s ON s.id=x.set_id WHERE x.id=? AND x.status='active'",b.id).first();if(!cur)return none();
  if(cur.status==='published'&&cur.left<=1)return json({error:'last_question'},409);
  // Answered questions are retired (students' history stays consistent); unused ones are removed.
  if(cur.used)await db.batch([q(db,"UPDATE qb_questions SET status='removed',updated_at=unixepoch() WHERE id=?",cur.id),q(db,"UPDATE qb_reports SET status='dismissed',resolved_at=unixepoch() WHERE question_id=? AND status='open'",cur.id),audit(db,uid,'qbank_question_retired','qb_question',cur.id)]);
  else await db.batch([q(db,"DELETE FROM qb_questions WHERE id=?",cur.id),audit(db,uid,'qbank_question_deleted','qb_question',cur.id)]);
  return json({ok:true});
 }
 if(path==='/api/control/qbank/question/move'){
  if(!idOk(b.id)||![-1,1].includes(b.dir))return bad();
  const cur=await q(db,"SELECT id,set_id FROM qb_questions WHERE id=? AND status='active'",b.id).first();if(!cur)return none();
  const list=(await q(db,"SELECT id FROM qb_questions WHERE set_id=? AND status='active' ORDER BY position,created_at",cur.set_id).all()).results.map(r=>r.id);
  const i=list.indexOf(cur.id),j=i+b.dir;if(j<0||j>=list.length)return json({ok:true});
  [list[i],list[j]]=[list[j],list[i]];
  await db.batch(list.map((id,k)=>q(db,"UPDATE qb_questions SET position=? WHERE id=?",k,id)));
  return json({ok:true});
 }
 if(path==='/api/control/qbank/report'){
  if(!idOk(b.id)||!['fixed','dismissed'].includes(b.status))return bad();
  const r=await q(db,"UPDATE qb_reports SET status=?,resolved_at=unixepoch() WHERE id=? AND status='open'",b.status,b.id).run();if(!r.meta?.changes)return none();
  return json({ok:true});
 }
 return json({error:'not_found'},404);
}
