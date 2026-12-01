import {allowed} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const transitions=Object.freeze({
 user:Object.freeze({suspend:['active','suspended'],reactivate:['suspended','active'],revoke_sessions:['active','active']}),
 academy:Object.freeze({activate:['draft','active'],suspend:['active','suspended'],restore_draft:['suspended','draft'],archive:['draft','archived']}),
 role:Object.freeze({revoke_admin:['admin','revoked'],revoke_support:['support','revoked']})
});
export function managementTransition(type,action){if(!Object.hasOwn(transitions,type)||!Object.hasOwn(transitions[type],action))return null;return [...transitions[type][action]];}
export async function management(req,env,p,mfa,json){
 const db=env.DB,url=new URL(req.url),path=url.pathname,owner=allowed(p,['owner']);
 const listing={
 '/api/control/users':"SELECT u.id,u.display_name,u.status,u.locale,u.created_at,COALESCE((SELECT group_concat(role_code,',') FROM user_roles WHERE user_id=u.id),'') AS roles FROM users u ORDER BY u.created_at DESC,u.id",
 '/api/control/academies':"SELECT a.id,a.name,a.status,a.owner_id,u.display_name AS instructor,(SELECT count(*) FROM courses WHERE academy_id=a.id) AS courses FROM academies a JOIN users u ON u.id=a.owner_id ORDER BY a.created_at DESC,a.id",
 '/api/control/roles':"SELECT u.id,u.display_name,u.status,r.role_code,r.granted_at FROM user_roles r JOIN users u ON u.id=r.user_id WHERE r.role_code IN ('owner','admin','support') ORDER BY r.role_code,u.id",
 '/api/control/management-audit':"SELECT id,actor_id,target_type,target_id,action,previous_status,next_status,reason,created_at FROM management_decisions ORDER BY created_at DESC,id",
 '/api/control/disciplines':"SELECT id,name_ar,name_en,slug FROM disciplines ORDER BY name_ar,id",
 '/api/control/enrollments':"SELECT g.id,g.user_id,g.course_id,g.source,g.starts_at,g.ends_at,g.revoked_at FROM enrollment_grants g ORDER BY g.starts_at DESC,g.id"
 };
 if(req.method==='GET'&&Object.hasOwn(listing,path)){
 if(['/api/control/roles','/api/control/users','/api/control/enrollments'].includes(path)&&!owner)return json({error:'forbidden'},403);
 const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>1000)return json({error:'invalid_page'},400);
 const rows=await q(db,listing[path]+" LIMIT 31 OFFSET ?",page*30).all();return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(path!=='/api/control/manage'||req.method!=='POST')return null;
 if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return json({error:'invalid_input'},400);
 let b;try{const reader=req.body?.getReader();if(!reader)return json({error:'invalid_input'},400);let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return json({error:'invalid_input'},400)}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{return json({error:'invalid_input'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b)||typeof b.target_type!=='string'||typeof b.action!=='string'||!idOk(b.target_id)||typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.trim().length>500)return json({error:'invalid_input'},400);
 if(b.target_type!=='academy'&&!owner)return json({error:'forbidden'},403);
 const next=managementTransition(b.target_type,b.action);if(!next)return json({error:'transition_unavailable'},409);
 const id=crypto.randomUUID();
 try{await q(db,"INSERT INTO management_decisions(id,actor_id,mfa_id,target_type,target_id,action,previous_status,next_status,reason) VALUES (?,?,?,?,?,?,?,?,?)",id,p.id,mfa.id,b.target_type,b.target_id,b.action,...next,b.reason.trim()).run();}
 catch(e){if(/management_(actor|transition)_denied/.test(String(e)))return json({error:'decision_denied'},409);throw e}
 return json({reference:id,status:next[1]},201);
}
