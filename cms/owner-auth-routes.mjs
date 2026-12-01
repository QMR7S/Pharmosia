import {loginOwner} from './owner-login.mjs';
import {revokeSession} from './owner-session.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
function reply(status,body,cookie){return Response.json(body,{status,headers:cookie?{...headers,'Set-Cookie':cookie}:headers});}
export async function ownerAuthRoute(request,env){
 const url=new URL(request.url);
 if(!['/api/owner/login','/api/owner/logout'].includes(url.pathname))return null;
 if(env.CMS_OWNER_AUTH_MODE!=='independent'||!env.CMS_DB||url.protocol!=='https:'||url.origin!==env.CMS_ADMIN_ORIGIN)return reply(403,{error:'access_denied'});
 if(request.method!=='POST')return reply(405,{error:'method_not_allowed'});
 if(request.headers.get('origin')!==url.origin)return reply(403,{error:'origin_denied'});
 try{
  if(url.pathname==='/api/owner/logout')return reply(200,{ok:true},await revokeSession(request,env.CMS_DB));
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply(415,{error:'invalid_content_type'});
  if(!request.body)return reply(400,{error:'invalid_body'});
  const reader=request.body.getReader();const chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return reply(413,{error:'body_too_large'});}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let input;try{input=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return reply(400,{error:'invalid_body'});}
  const cookie=await loginOwner(env,input);
  return cookie?reply(200,{ok:true},cookie):reply(403,{error:'login_denied'});
 }catch{return reply(503,{error:'service_unavailable'});}
}
