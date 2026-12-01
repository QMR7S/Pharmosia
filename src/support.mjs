import {allowed,sameOrigin,epoch,cookie,tokenFormat,hash} from './security.mjs';
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const textOk=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.trim().length<=max;
async function body(req){if((req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')return null;try{const reader=req.body?.getReader();if(!reader)return null;let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){await reader.cancel();return null}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}const b=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return b&&typeof b==='object'&&!Array.isArray(b)?b:null}catch{return null}}
const pageOf=url=>{const page=Number(url.searchParams.get('page')||'0');return Number.isInteger(page)&&page>=0&&page<=1000?page:null};
const fields="t.id,t.category,t.subject,t.message,t.status,t.created_at,r.reply,r.created_at AS resolved_at";
export async function support(req,env,p,json){
 if(!p||p.status!=='active')return json({error:'unauthenticated'},401);
 if(!allowed(p,['student','instructor','owner','admin','support']))return json({error:'forbidden'},403);
 if(env.SUPPORT_ENABLED!=='true')return json({error:'support_disabled'},503);
 const url=new URL(req.url),db=env.DB;
 if(url.pathname!=='/api/support/tickets')return json({error:'not_found'},404);
 if(req.method!=='GET'&&req.method!=='POST')return json({error:'method'},405);
 if(req.method==='POST'&&!sameOrigin(req,env.PUBLIC_ORIGIN))return json({error:'request_origin_rejected'},403);
 const ip=req.headers.get('CF-Connecting-IP');if(!ip)return json({error:'client_ip_unavailable'},403);
 if(!(await env.AUTH_RATE_LIMIT.limit({key:'support:'+ip})).success)return json({error:'rate_limited'},429);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return json({error:'unauthenticated'},401);const sh=await hash(token),now=epoch();
 if(req.method==='GET'){
 const page=pageOf(url);if(page===null)return json({error:'invalid_page'},400);
 const rows=await q(db,"SELECT "+fields+" FROM support_tickets t LEFT JOIN support_resolutions r ON r.ticket_id=t.id WHERE t.user_id=? AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=t.user_id AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active') ORDER BY t.created_at DESC,t.id LIMIT 31 OFFSET ?",p.id,sh,now,page*30).all();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 const b=await body(req);if(!b||!['account','course','technical','other'].includes(b.category)||!textOk(b.subject,3,150)||!textOk(b.message,10,2000))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 try{const x=await q(db,"INSERT INTO support_tickets(id,user_id,category,subject,message) SELECT ?,u.id,?,?,? FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND u.id=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='active'",id,b.category,b.subject.trim(),b.message.trim(),sh,p.id,now).run();if(!x.meta?.changes)return json({error:'unauthenticated'},401)}catch(e){if(String(e).includes('support_ticket_denied'))return json({error:'ticket_limit'},429);throw e}
 return json({id,status:'open'},201);
}
export async function supportAdmin(req,env,p,mfa,json){
 const url=new URL(req.url),path=url.pathname,db=env.DB;
 if(!['/api/control/support','/api/control/support/resolve'].includes(path))return null;
 if(env.SUPPORT_ENABLED!=='true')return json({error:'support_disabled'},503);
 if(req.method==='GET'&&path==='/api/control/support'){
 const page=pageOf(url);if(page===null)return json({error:'invalid_page'},400);
 const rows=await q(db,"SELECT "+fields+",t.user_id,u.display_name FROM support_tickets t JOIN users u ON u.id=t.user_id LEFT JOIN support_resolutions r ON r.ticket_id=t.id ORDER BY CASE t.status WHEN 'open' THEN 0 ELSE 1 END,t.created_at DESC,t.id LIMIT 31 OFFSET ?",page*30).all();
 return json({items:rows.results.slice(0,30),has_more:rows.results.length>30});
 }
 if(req.method!=='POST'||path!=='/api/control/support/resolve')return json({error:'method'},405);
 const b=await body(req);if(!b||!idOk(b.ticket_id)||!textOk(b.reply,3,2000))return json({error:'invalid_input'},400);
 const id=crypto.randomUUID();
 try{await q(db,"INSERT INTO support_resolutions(id,ticket_id,actor_id,mfa_id,reply) VALUES (?,?,?,?,?)",id,b.ticket_id,p.id,mfa.id,b.reply.trim()).run();}
 catch(e){if(String(e).includes('support_resolution_denied'))return json({error:'decision_denied'},409);throw e}
 return json({reference:id,status:'closed'},201);
}
