import {allowed} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const textOk=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.trim().length<=max;
const slugOk=s=>typeof s==='string'&&s.length>=2&&s.length<=64&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
async function body(req){if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;try{const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}}
export async function catalogAdmin(req,env,p,mfa,json){
 const db=env.DB,url=new URL(req.url),path=url.pathname;
 if(!['/api/control/catalog/decision','/api/control/catalog-audit','/api/control/system-audit','/api/control/service-status'].includes(path))return null;
 if(!allowed(p,['owner']))return json({error:'forbidden'},403);
 // Recheck actual owner role even for read-only owner-only routes.
 const active=await q(db,"SELECT 1 ok FROM user_roles WHERE user_id=? AND role_code='owner'",p.id).first();
 if(!active)return json({error:'forbidden'},403);
 if(req.method==='GET'&&path==='/api/control/service-status')return json({items:[{environment:env.PREVIEW_MODE==='true'?'preview':'production',authentication:env.AUTH_ENABLED==='true',registration:env.REGISTRATION_ENABLED==='true',control:env.CONTROL_ENABLED==='true',mfa:env.ADMIN_MFA_ENABLED==='true',bootstrap:env.OWNER_BOOTSTRAP_ENABLED==='true',staff:env.STAFF_ENABLED==='true',support:env.SUPPORT_ENABLED==='true',commercial_publishing:false,payments:'not_available'}],has_more:false});
 if(req.method==='GET'&&['/api/control/catalog-audit','/api/control/system-audit'].includes(path)){
 const page=Number(url.searchParams.get('page')||'0');if(!Number.isInteger(page)||page<0||page>1000)return json({error:'invalid_page'},400);
 const listing=path.endsWith('catalog-audit')?"SELECT id,actor_id,target_id,action,slug,name_ar,name_en,previous_ar,previous_en,reason,created_at FROM catalog_decisions":"SELECT id,actor_id,action,target_type,target_id,created_at FROM audit_events";
 const rows=await q(db,listing+" ORDER BY created_at DESC,id LIMIT 31 OFFSET ?",page*30).all();return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(path!=='/api/control/catalog/decision'||req.method!=='POST')return json({error:'method'},405);
 const b=await body(req);if(!b||!textOk(b.reason,3,500)||!['discipline_create','discipline_rename','entitlement_revoke'].includes(b.action))return json({error:'invalid_input'},400);
 let target=b.target_id,slug=null,ar=null,en=null,oldAr=null,oldEn=null;
 if(b.action.startsWith('discipline_')){
 if(!textOk(b.name_ar,2,100)||!textOk(b.name_en,2,100))return json({error:'invalid_input'},400);
 ar=b.name_ar.trim();en=b.name_en.trim();
 if(b.action==='discipline_create'){if(!slugOk(b.slug))return json({error:'invalid_input'},400);slug=b.slug;target=crypto.randomUUID();}
 else{if(!idOk(target)||!textOk(b.previous_ar,2,100)||!textOk(b.previous_en,2,100))return json({error:'invalid_input'},400);const row=await q(db,"SELECT slug FROM disciplines WHERE id=?",target).first();if(!row)return json({error:'decision_denied'},409);slug=row.slug;oldAr=b.previous_ar;oldEn=b.previous_en;}
 }
 if(!idOk(target))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 try{await q(db,"INSERT INTO catalog_decisions(id,actor_id,mfa_id,target_id,action,slug,name_ar,name_en,reason,previous_ar,previous_en) VALUES (?,?,?,?,?,?,?,?,?,?,?)",id,p.id,mfa.id,target,b.action,slug,ar,en,b.reason.trim(),oldAr,oldEn).run();}
 catch(e){if(/catalog_(actor|transition)_denied/.test(String(e)))return json({error:'decision_denied'},409);throw e}
 return json({reference:id,target_id:target,status:'recorded'},201);
}
