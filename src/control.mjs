import {codeAdmin,codeFeatures} from './codes.mjs';
import {catalogAdmin} from './catalog-admin.mjs';
import {staffOwner} from './staff.mjs';
import {supportAdmin} from './support.mjs';
import {management} from './management.mjs';
import {platformAdmin} from './platform.mjs';
import {aiAdmin} from './assistant.mjs';
import {qbankAdmin} from './qbank.mjs';
import {allowed,cookie,tokenFormat,hash,epoch,sameOrigin} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const transitions=Object.freeze({
 instructor:Object.freeze({approve:['pending','approved'],reject:['pending','rejected'],suspend:['approved','suspended'],reactivate:['suspended','approved']}),
 course:Object.freeze({approve:['review','published'],return:['review','draft'],reject:['review','rejected'],archive:['published','archived']})
});
export function transition(type,action){
 if(!Object.hasOwn(transitions,type)||!Object.hasOwn(transitions[type],action))return null;
 return [...transitions[type][action]];
}
export async function control(req,env,p,json){
 // Deployment gate is independent of OAuth and roles.
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 const path0=new URL(req.url).pathname,staffOnly=!allowed(p,['owner','admin'])&&allowed(p,['support']);
 if(!allowed(p,['owner','admin'])&&!(staffOnly&&env.STAFF_ENABLED==='true'&&['/api/control/access','/api/control/support','/api/control/support/resolve'].includes(path0)))return json({error:'forbidden'},403);
 if(env.CONTROL_ENABLED!=='true')return json({error:'control_disabled'},503);
 const token=cookie(req,'__Host-pharmosia_session');
 if(!tokenFormat(token))return json({error:'mfa_required'},403);
 const db=env.DB,now=epoch(),url=new URL(req.url),path=url.pathname,method=req.method;
 if(method!=='GET'&&method!=='POST')return json({error:'method'},405);
 if(method==='POST'&&!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');
 if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'control:'+ip})).success)return json({error:'rate_limited'},429);
 const mfa=await q(db,"SELECT m.id,m.expires_at FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id WHERE m.session_hash=? AND u.id=? AND u.status='active' AND ((?=1 AND ur.role_code='support') OR (?=0 AND ur.role_code IN ('owner','admin'))) AND s.revoked_at IS NULL AND s.expires_at>? AND m.revoked_at IS NULL AND m.verified_at<=? AND m.expires_at>?",await hash(token),p.id,staffOnly?1:0,staffOnly?1:0,now,now,now).first();
 if(!mfa)return json({error:'mfa_required'},403);
 const ticket=await supportAdmin(req,env,p,mfa,json);if(ticket)return ticket;
 if(staffOnly){if(method==='GET'&&path==='/api/control/access')return json({user:{id:p.id,display_name:p.display_name,roles:p.roles},mfa:'verified',mfa_expires_at:mfa.expires_at,mfa_expires_in:Math.max(0,mfa.expires_at-now),scope:'support'});return json({error:'forbidden'},403);}
 const staff=await staffOwner(req,env,p,mfa,json);if(staff)return staff;
 const code=await codeAdmin(req,env,p,mfa,json);if(code)return code;
 const catalog=await catalogAdmin(req,env,p,mfa,json);if(catalog)return catalog;
 const managed=await management(req,env,p,mfa,json);if(managed)return managed;
 const plat=await platformAdmin(req,env,p,mfa,json);if(plat)return plat;
 const ai=await aiAdmin(req,env,p,mfa,json);if(ai)return ai;
 const qb=await qbankAdmin(req,env,p,mfa,json);if(qb)return qb;
 if(method==='GET'&&path==='/api/control/access')return json({user:{id:p.id,display_name:p.display_name,roles:p.roles},mfa:'verified',mfa_expires_at:mfa.expires_at,mfa_expires_in:Math.max(0,mfa.expires_at-now),features:{codes:true,code_operations:codeFeatures(env),staff:env.STAFF_ENABLED==='true',support:env.SUPPORT_ENABLED==='true',...((allowed(p,['owner'])&&(env.PREVIEW_MODE==='true'&&env.CANDIDATE_ROUTES_ENABLED==='true'&&env.CANDIDATE_RATINGS_ROUTES_ENABLED==='true'&&env.RATINGS_ENABLED==='true'&&!!env.RATINGS_RATE_LIMIT))?{ratings:true}:{})}});
 if(method==='GET'&&path==='/api/control/overview'){
 const counts=await q(db,"SELECT (SELECT count(*) FROM users) AS users,(SELECT count(*) FROM instructor_applications WHERE status='pending') AS pending_applications,(SELECT count(*) FROM instructor_profiles WHERE verification_status='approved') AS approved_instructors,(SELECT count(*) FROM academies) AS academies,(SELECT count(*) FROM courses WHERE status='review') AS courses_in_review,(SELECT count(*) FROM courses WHERE status='published') AS published_courses,(SELECT count(*) FROM disciplines) AS disciplines,(SELECT count(*) FROM enrollment_grants WHERE revoked_at IS NULL AND starts_at<=? AND (ends_at IS NULL OR ends_at>?)) AS active_enrollments",now,now).first();
 return json({counts,commercial_publishing:false,payments:'not_available'});
 }
 if(method==='GET'&&path==='/api/control/course-review'){
 const id=url.searchParams.get('id');if(!idOk(id))return json({error:'invalid_course'},400);
 const course=await q(db,"SELECT c.id,c.title,c.description,c.status,c.price_iqd,a.name AS academy,a.status AS academy_status,a.owner_id,u.display_name AS instructor,ip.verification_status,d.name_ar,d.name_en,(SELECT cr.id FROM course_review_submissions cr WHERE cr.course_id=c.id ORDER BY cr.created_at DESC,cr.rowid DESC LIMIT 1) AS review_reference FROM courses c JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id LEFT JOIN instructor_profiles ip ON ip.user_id=u.id JOIN disciplines d ON d.id=c.discipline_id WHERE c.id=?",id).first();if(!course)return json({error:'not_found'},404);
 const sections=await q(db,"SELECT id,title,position FROM sections WHERE course_id=? ORDER BY position LIMIT 100",id).all();
 const lessons=await q(db,"SELECT l.id,l.section_id,l.title,l.position,l.kind,l.preview,(SELECT count(*) FROM assets a WHERE a.lesson_id=l.id AND a.status='ready' AND a.bytes>0) AS ready_asset_records,(SELECT count(*) FROM assets a WHERE a.lesson_id=l.id AND a.status='quarantined') AS quarantined_records FROM lessons l JOIN sections s ON s.id=l.section_id AND s.course_id=l.course_id WHERE l.course_id=? ORDER BY s.position,l.position LIMIT 500",id).all();
 const declaration=await q(db,"SELECT id AS reference,policy_version,created_at FROM course_review_submissions WHERE course_id=? AND id=?",id,course.review_reference).first();
 const current=await q(db,"SELECT c.status,(SELECT cr.id FROM course_review_submissions cr WHERE cr.course_id=c.id ORDER BY cr.created_at DESC,cr.rowid DESC LIMIT 1) AS review_reference FROM courses c WHERE c.id=?",id).first();
 if(!current||current.status!==course.status||current.review_reference!==course.review_reference)return json({error:'review_changed'},409);
 return json({course,sections:sections.results,lessons:lessons.results,declaration:declaration||null,rights_verified:false,delivery_verified:false,publication_allowed:false});
 }
 const page=Number(url.searchParams.get('page')||'0');
 if(!Number.isInteger(page)||page<0||page>1000)return json({error:'invalid_page'},400);
 const listing={
 '/api/control/applications':"SELECT a.user_id,u.display_name,a.specialization,a.institution,a.bio,a.status,a.submitted_at,a.reviewed_at,m.reference,m.revision,m.action_required,m.public_message FROM instructor_applications a JOIN instructor_application_state m ON m.user_id=a.user_id JOIN users u ON u.id=a.user_id ORDER BY a.submitted_at DESC,a.user_id",
 '/api/control/instructors':"SELECT p.user_id,u.display_name,p.institution,p.verification_status FROM instructor_profiles p JOIN users u ON u.id=p.user_id ORDER BY p.user_id",
 '/api/control/courses':"SELECT c.id,c.title,c.status,c.price_iqd,a.name AS academy,(SELECT count(*) FROM lessons l WHERE l.course_id=c.id) AS lessons FROM courses c JOIN academies a ON a.id=c.academy_id ORDER BY c.created_at DESC,c.id",
 '/api/control/audit':"SELECT id,actor_id,target_type,target_id,action,previous_status,next_status,reason,created_at,review_submission_id FROM control_decisions ORDER BY created_at DESC,id"
 };
 if(method==='GET'&&Object.hasOwn(listing,path)){
 const reference=url.searchParams.get('reference');
 if(path==='/api/control/applications'&&reference!==null&&reference!==''){
  if(!/^PHM-[A-F0-9]{20}$/.test(reference))return json({error:'invalid_reference'},400);
  const sql=listing[path].replace(' ORDER BY a.submitted_at DESC,a.user_id',' WHERE m.reference=? ORDER BY a.submitted_at DESC,a.user_id');
  const rows=await q(db,sql+" LIMIT 31 OFFSET ?",reference,page*30).all();
  return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 const rows=await q(db,listing[path]+" LIMIT 31 OFFSET ?",page*30).all();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(method==='POST'&&path==='/api/control/decision'){
 const ct=(req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
 if(ct!=='application/json')return json({error:'invalid_input'},400);
 let b;
 try{const reader=req.body?.getReader();if(!reader)return json({error:'invalid_input'},400);
 const parts=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({error:'invalid_input'},400)}parts.push(value)}
 const data=new Uint8Array(size);let offset=0;for(const part of parts){data.set(part,offset);offset+=part.length}b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));}catch{return json({error:'invalid_input'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.target_type!=='string'||typeof b.action!=='string'||!idOk(b.target_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500)return json({error:'invalid_input'},400);
 const appDecision=b.target_type==='instructor'&&['approve','reject','request_info','allow_reapply'].includes(b.action);
 const message=b.applicant_message==null||b.applicant_message===''?null:typeof b.applicant_message==='string'?b.applicant_message.trim():false;
 if(appDecision&&(!Number.isSafeInteger(b.expected_revision)||b.expected_revision<1||message===false||(message!==null&&(message.length<3||message.length>500))))return json({error:'invalid_application_revision'},400);
 const id=crypto.randomUUID();
 if(b.target_type==='instructor'&&['request_info','allow_reapply'].includes(b.action)){
  if(!message)return json({error:'applicant_message_required'},400);
  try{await q(db,"INSERT INTO instructor_application_events(id,user_id,actor_id,action,expected_revision,session_hash,mfa_id,reason,public_message) VALUES (?,?,?,?,?,?,?,?,?)",id,b.target_id,p.id,b.action,b.expected_revision,await hash(token),mfa.id,b.reason.trim(),message).run();}
  catch(e){if(/application_workflow_denied/.test(String(e)))return json({error:'decision_denied'},409);throw e}
  return json({reference:id,status:b.action==='request_info'?'needs_info':'reapply_allowed'},201);
 }
 const next=transition(b.target_type,b.action);if(!next)return json({error:'transition_unavailable'},409);
 const courseReview=b.target_type==='course'&&['approve','return','reject'].includes(b.action);
 if(courseReview&&!idOk(b.expected_submission_id))return json({error:'invalid_review_reference'},400);
 try{
 const fields="INSERT INTO control_decisions(id,actor_id,mfa_id,target_type,target_id,action,previous_status,next_status,reason,application_revision,applicant_message,review_submission_id)";
 const args=[id,p.id,mfa.id,b.target_type,b.target_id,b.action,...next,b.reason.trim(),appDecision?b.expected_revision:null,appDecision?message:null,courseReview?b.expected_submission_id:null];
 const result=courseReview?await q(db,fields+" SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM courses c WHERE c.id=? AND c.status='review' AND ?=(SELECT cr.id FROM course_review_submissions cr WHERE cr.course_id=c.id ORDER BY cr.created_at DESC,cr.rowid DESC LIMIT 1))",...args,b.target_id,b.expected_submission_id).run():await q(db,fields+" VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",...args).run();
 if(courseReview&&!result.meta?.changes)return json({error:'review_changed'},409);
 }
 catch(e){if(/control_(actor|target|transition)_denied|application_workflow_denied|course_review_reference_denied/.test(String(e)))return json({error:'decision_denied'},409);throw e;}
 return json({reference:id,status:next[1],...(courseReview?{review_reference:b.expected_submission_id}:{})},201);
 }
 return json({error:'not_found'},404);
}
