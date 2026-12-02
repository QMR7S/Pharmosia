// I4 — owner platform controls.
//  platformAdmin: /api/control/platform/* — reached only through control() after session + admin MFA; owner only.
//  platformPublic: /api/platform/* — signed-in users read the notice, their announcements and the added
//  universities, and may suggest a missing university.
import {allowed,sameOrigin} from './security.mjs';
import {finalizeDueDeletions} from './account.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const txt=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.trim().length<=max;
const clean=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim();
const bit=v=>typeof v==='boolean';
async function body(req,limit=8192){
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;
 const reader=req.body?.getReader();if(!reader)return null;const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();return null}chunks.push(value)}const b=new Uint8Array(size);let o=0;for(const c of chunks){b.set(c,o);o+=c.length}const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));return v&&typeof v==='object'&&!Array.isArray(v)?v:null}catch{return null}
}
const settingsSql="SELECT ai_daily_limit,student_signup,instructor_applications,notice_on,notice_text,version,updated_at FROM platform_settings WHERE singleton=1";
const shape=r=>r?{ai_daily_limit:r.ai_daily_limit,student_signup:!!r.student_signup,instructor_applications:!!r.instructor_applications,notice_on:!!r.notice_on,notice_text:r.notice_text,version:r.version,updated_at:r.updated_at}:null;
const notify=(db,user,actor,kind,title,text,link)=>q(db,'INSERT INTO user_notifications(id,user_id,actor_id,kind,title,body,link) VALUES (?,?,?,?,?,?,?)',crypto.randomUUID(),user,actor,kind,title,text.slice(0,500),link);
const audit=(db,actor,action,type,id)=>q(db,'INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES (?,?,?,?,?)',crypto.randomUUID(),actor,action,type,id);

/* A switch other modules consult (sign-up, instructor applications). A missing table counts as open. */
export async function platformSwitch(db,name){
 if(!['student_signup','instructor_applications'].includes(name))return true;
 try{const r=await q(db,'SELECT '+name+' AS v FROM platform_settings WHERE singleton=1').first();return !r||r.v===1}catch{return true}
}

export async function platformAdmin(req,env,p,mfa,json){
 const url=new URL(req.url),path=url.pathname;
 if(!path.startsWith('/api/control/platform'))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 const db=env.DB,uid=p.id,get=req.method==='GET',none=()=>json({error:'not_found'},404),bad=e=>json({error:e||'invalid_input'},400);
 if(get&&path==='/api/control/platform'){
  const s=shape(await q(db,settingsSql).first());
  const c=await q(db,"SELECT (SELECT count(*) FROM university_requests WHERE status='open') AS universities,(SELECT count(*) FROM course_reports WHERE status='open') AS reports,(SELECT count(*) FROM announcements WHERE withdrawn_at IS NULL) AS announcements").first();
  return json({settings:s,open:c});
 }
 if(get&&path==='/api/control/platform/announcements'){
  const r=await q(db,"SELECT a.id,a.title,a.body,a.audience,a.field,a.priority,a.created_at,a.withdrawn_at,u.display_name AS author FROM announcements a JOIN users u ON u.id=a.created_by ORDER BY a.created_at DESC LIMIT 50").all();
  return json({items:r.results});
 }
 if(get&&path==='/api/control/platform/universities'){
  const r=await q(db,"SELECT r.id,r.name,r.governorate,r.kind,r.site,r.status,r.note,r.university_id,r.created_at,u.display_name AS suggested_by FROM university_requests r JOIN users u ON u.id=r.user_id ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 100").all();
  const added=await q(db,"SELECT id,name_ar,name_en,governorate,kind,created_at FROM universities ORDER BY created_at DESC LIMIT 200").all();
  return json({items:r.results,universities:added.results});
 }
 if(get&&path==='/api/control/platform/reports'){
  const r=await q(db,"SELECT cr.id,cr.course_id,c.title AS course,c.status AS course_status,a.name AS academy,ui.display_name AS instructor,cr.reason,cr.note,cr.status,cr.reply,cr.created_at,cr.resolved_at,u.display_name AS reporter FROM course_reports cr JOIN courses c ON c.id=cr.course_id JOIN academies a ON a.id=c.academy_id JOIN users ui ON ui.id=a.owner_id JOIN users u ON u.id=cr.user_id ORDER BY CASE cr.status WHEN 'open' THEN 0 ELSE 1 END,cr.created_at DESC LIMIT 100").all();
  return json({items:r.results});
 }
 if(get&&path==='/api/control/platform/deletions'){
  const r=await q(db,"SELECT d.id,d.user_id,u.display_name,d.requested_at,d.scheduled_for,d.cancelled_at,d.completed_at,d.completed_by FROM account_deletions d JOIN users u ON u.id=d.user_id ORDER BY CASE WHEN d.cancelled_at IS NULL AND d.completed_at IS NULL THEN 0 ELSE 1 END,d.scheduled_for DESC LIMIT 100").all();
  return json({items:r.results,scheduled_job:env.ACCOUNT_DELETION_ENABLED==='true'});
 }
 if(get)return none();
 if(req.method!=='POST')return json({error:'method'},405);
 if(path==='/api/control/platform/deletions/run'){const r=await finalizeDueDeletions(db,'owner');await audit(db,uid,'account_deletions_run','platform',String(r.completed)).run();return json(r)}
 const b=await body(req);if(!b)return bad('invalid_body');

 if(path==='/api/control/platform/settings'){
  const cur=await q(db,settingsSql).first();if(!cur)return json({error:'settings_unavailable'},503);
  if(!Number.isInteger(b.expected_version))return bad();
  if(b.expected_version!==cur.version)return json({error:'settings_changed',settings:shape(cur)},409);
  const next={...shape(cur)};let changed=0;
  if('ai_daily_limit' in b){if(!Number.isInteger(b.ai_daily_limit)||b.ai_daily_limit<5||b.ai_daily_limit>200)return bad();next.ai_daily_limit=b.ai_daily_limit;changed++}
  for(const k of ['student_signup','instructor_applications','notice_on'])if(k in b){if(!bit(b[k]))return bad();next[k]=b[k];changed++}
  if('notice_text' in b){if(b.notice_text!==null&&!txt(b.notice_text,1,200))return bad();next.notice_text=b.notice_text?clean(b.notice_text):null;changed++}
  const extra=Object.keys(b).filter(k=>!['expected_version','ai_daily_limit','student_signup','instructor_applications','notice_on','notice_text'].includes(k));
  if(extra.length||!changed)return bad();
  if(next.notice_on&&!next.notice_text)return bad('notice_text_required');
  const prev=shape(cur);delete prev.updated_at;const nx={...next};delete nx.updated_at;nx.version=cur.version+1;
  const r=await q(db,"UPDATE platform_settings SET ai_daily_limit=?,student_signup=?,instructor_applications=?,notice_on=?,notice_text=?,version=version+1,updated_by=?,updated_at=unixepoch() WHERE singleton=1 AND version=?",next.ai_daily_limit,next.student_signup?1:0,next.instructor_applications?1:0,next.notice_on?1:0,next.notice_text,uid,cur.version).run();
  if(!r.meta?.changes)return json({error:'settings_changed'},409);
  await db.batch([q(db,'INSERT INTO platform_setting_changes(id,actor_id,mfa_id,previous,next) VALUES (?,?,?,?,?)',crypto.randomUUID(),uid,mfa.id,JSON.stringify(prev),JSON.stringify(nx)),audit(db,uid,'platform_settings_changed','platform','settings')]);
  return json({settings:shape(await q(db,settingsSql).first())});
 }
 if(path==='/api/control/platform/announce'){
  if(!txt(b.title,4,80)||!txt(b.body,10,400)||!['all','student','instructor'].includes(b.audience)||!['info','important'].includes(b.priority)||(b.field!=null&&!(typeof b.field==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(b.field))))return bad();
  const id=crypto.randomUUID();
  await db.batch([q(db,'INSERT INTO announcements(id,title,body,audience,field,priority,created_by,mfa_id) VALUES (?,?,?,?,?,?,?,?)',id,clean(b.title),clean(b.body),b.audience,b.field||null,b.priority,uid,mfa.id),audit(db,uid,'announcement_sent','announcement',id)]);
  return json({id},201);
 }
 if(path==='/api/control/platform/withdraw'){
  if(!idOk(b.id))return bad();
  const r=await q(db,'UPDATE announcements SET withdrawn_at=unixepoch(),withdrawn_by=? WHERE id=? AND withdrawn_at IS NULL',uid,b.id).run();if(!r.meta?.changes)return none();
  await audit(db,uid,'announcement_withdrawn','announcement',b.id).run();return json({withdrawn:true});
 }
 if(path==='/api/control/platform/university'){
  if(!idOk(b.id)||!['add','decline'].includes(b.action)||(b.note!=null&&!txt(b.note,1,200)))return bad();
  const r=await q(db,"SELECT id,user_id,name,governorate,kind FROM university_requests WHERE id=? AND status='open'",b.id).first();if(!r)return none();
  if(b.action==='decline'){
   await db.batch([q(db,"UPDATE university_requests SET status='declined',note=?,decided_by=?,decided_at=unixepoch() WHERE id=? AND status='open'",b.note?clean(b.note):null,uid,r.id),audit(db,uid,'university_declined','university_request',r.id),
    notify(db,r.user_id,uid,'system','لم تُضف الجامعة المقترحة · University not added',r.name+(b.note?' — '+clean(b.note):''),'#account')]);
   return json({status:'declined'});
  }
  const ar=b.name_ar!=null?(txt(b.name_ar,3,120)?clean(b.name_ar):null):r.name,en=b.name_en!=null?(txt(b.name_en,3,120)?clean(b.name_en):null):r.name;if(!ar||!en)return bad();
  const uniId='u-'+crypto.randomUUID().replace(/-/g,'').slice(0,10);
  await db.batch([q(db,'INSERT INTO universities(id,name_ar,name_en,governorate,kind,created_by) VALUES (?,?,?,?,?,?)',uniId,ar,en,r.governorate,r.kind,uid),
   q(db,"UPDATE university_requests SET status='added',university_id=?,note=?,decided_by=?,decided_at=unixepoch() WHERE id=? AND status='open'",uniId,b.note?clean(b.note):null,uid,r.id),
   audit(db,uid,'university_added','university',uniId),
   notify(db,r.user_id,uid,'system','أُضيفت جامعتك · Your university was added',ar,'#account')]);
  return json({status:'added',university_id:uniId});
 }
 if(path==='/api/control/platform/report'){
  if(!idOk(b.id)||!txt(b.reply,3,500))return bad();
  const r=await q(db,"SELECT cr.id,cr.user_id,c.title FROM course_reports cr JOIN courses c ON c.id=cr.course_id WHERE cr.id=? AND cr.status='open'",b.id).first();if(!r)return none();
  await db.batch([q(db,"UPDATE course_reports SET status='resolved',reply=?,resolved_by=?,resolved_at=unixepoch() WHERE id=? AND status='open'",clean(b.reply),uid,r.id),audit(db,uid,'course_report_resolved','course_report',r.id),
   notify(db,r.user_id,uid,'report','رددنا على بلاغك · We replied to your report',r.title+' — '+clean(b.reply),'#notifications')]);
  return json({status:'resolved'});
 }
 return none();
}

export async function platformPublic(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const url=new URL(req.url),path=url.pathname,db=env.DB,uid=p.id;
 if(req.method==='GET'&&path==='/api/platform/state'){
  const s=shape(await q(db,settingsSql).first());
  const instructor=allowed(p,['instructor']),owner=allowed(p,['owner']);
  const prof=await q(db,'SELECT field FROM user_profiles WHERE user_id=?',uid).first();
  const ann=owner?[]:(await q(db,"SELECT id,title,body,priority,created_at FROM announcements WHERE withdrawn_at IS NULL AND created_at>unixepoch()-30*86400 AND (audience='all' OR audience=?) AND (field IS NULL OR field=?) ORDER BY created_at DESC LIMIT 20",instructor?'instructor':'student',prof?.field||'').all()).results;
  const unis=(await q(db,'SELECT id,name_ar,name_en,governorate,kind FROM universities ORDER BY name_ar LIMIT 500').all()).results;
  const mine=await q(db,"SELECT id,name,status,created_at FROM university_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 1",uid).first();
  return json({notice:s&&s.notice_on&&!owner?s.notice_text:null,ai_daily_limit:s?s.ai_daily_limit:20,announcements:ann,universities:unis,my_university_request:mine||null});
 }
 if(req.method==='POST'&&path==='/api/platform/university-request'){
  if(!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
  const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
  if(!(await env.AUTH_RATE_LIMIT.limit({key:'platform:'+ip})).success)return json({error:'rate_limited'},429);
  const b=await body(req,2048);
  if(!b||!txt(b.name,3,120)||!['gov','priv'].includes(b.kind)||(b.governorate!=null&&!txt(b.governorate,2,60))||(b.site!=null&&!(typeof b.site==='string'&&/^[^\s<>"]{4,200}$/.test(b.site))))return json({error:'invalid_input'},400);
  const id=crypto.randomUUID(),owners=(await q(db,"SELECT user_id FROM user_roles WHERE role_code='owner' LIMIT 5").all()).results;
  try{await db.batch([q(db,'INSERT INTO university_requests(id,user_id,name,governorate,kind,site) VALUES (?,?,?,?,?,?)',id,uid,clean(b.name),b.governorate?clean(b.governorate):null,b.kind,b.site||null),...owners.map(o=>notify(db,o.user_id,uid,'system','جامعة مقترحة جديدة · New university suggestion',clean(b.name),'#unis'))])}
  catch(e){if(/UNIQUE/.test(String(e)))return json({error:'request_open'},409);throw e}
  return json({id,status:'open'},201);
 }
 return json({error:'not_found'},404);
}
