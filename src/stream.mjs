// Stream read-only candidate. NOT imported or routed by the deployed Worker.
// A dedicated private R2 binding and rate limiter must be explicitly configured after acceptance.
import {cookie,tokenFormat,hash,allowed} from './security.mjs';
import {MAX_VIDEO_BYTES,sha256Hex} from './stream-intake.mjs';
const baseHeaders={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
const response=(status,extra={})=>new Response(null,{status,headers:{...baseHeaders,...extra}});
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const keyOk=x=>typeof x==='string'&&x.length<=512&&/^video\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.mp4$/.test(x);
export function parseVideoRange(value,size){
 if(!Number.isSafeInteger(size)||size<=0)return false;
 if(value===null)return null;
 if(typeof value!=='string'||value.length>80)return false;
 const m=/^bytes=(\d*)-(\d*)$/i.exec(value.trim());if(!m||(!m[1]&&!m[2]))return false;
 const a=m[1]?Number(m[1]):null,b=m[2]?Number(m[2]):null;
 if((a!==null&&!Number.isSafeInteger(a))||(b!==null&&!Number.isSafeInteger(b)))return false;
 if(a===null){if(b<=0)return false;const length=Math.min(size,b);return {offset:size-length,length};}
 if(a>=size||(b!==null&&b<a))return false;
 return {offset:a,length:Math.min(size-1,b??size-1)-a+1};
}
function validObject(o,asset){return !!o&&o.size===asset.bytes&&o.etag===asset.etag&&sha256Hex(o.checksums?.sha256)===asset.sha256&&o.httpMetadata?.contentType==='video/mp4'&&(!o.httpMetadata.contentEncoding||o.httpMetadata.contentEncoding==='identity')&&typeof o.etag==='string'&&o.etag.length>0&&typeof o.httpEtag==='string'&&/^"[A-Za-z0-9_-]+"$/.test(o.httpEtag);}
export async function streamVideo(req,env,p){
 const url=new URL(req.url);
 if(url.pathname!=='/api/stream/video')return response(404);
 if(!['GET','HEAD'].includes(req.method))return response(405,{Allow:'GET, HEAD'});
 if(env.STREAM_ENABLED!=='true'||!env.DB||!env.VIDEO_PRIVATE||!env.STREAM_RATE_LIMIT)return response(503);
 if(url.origin!==env.PUBLIC_ORIGIN||req.headers.get('Sec-Fetch-Site')==='cross-site')return response(403);
 if(!allowed(p,['student']))return response(p?403:401);
 const token=cookie(req,'__Host-pharmosia_session');if(!tokenFormat(token))return response(401);
 const lesson=url.searchParams.get('lesson');if(!idOk(lesson)||url.searchParams.getAll('lesson').length!==1)return response(400);
 try{
  if(!(await env.STREAM_RATE_LIMIT.limit({key:'video:'+p.id})).success)return response(429,{'Retry-After':'60'});
  // Authorize every GET/HEAD, including every range, before touching object storage.
  // Never accept an object key from the client. Rights declaration alone is not final publication approval.
  const rows=await env.DB.prepare("SELECT v.object_key,v.bytes,sv.etag,sv.sha256 FROM assets v JOIN stream_asset_verifications sv ON sv.asset_id=v.id AND sv.object_key=v.object_key AND sv.bytes=v.bytes JOIN stream_release_approvals ra ON ra.asset_id=v.id JOIN lessons l ON l.id=v.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id WHERE l.id=? AND l.kind='video' AND v.status='ready' AND v.media_type='video/mp4' AND c.status='published' AND c.reviewed_by IS NOT NULL AND c.reviewed_at IS NOT NULL AND a.status='active' AND ip.verification_status='approved' AND teacher.status='active' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=teacher.id AND r.role_code='instructor') AND EXISTS(SELECT 1 FROM course_review_submissions cr WHERE cr.id=ra.submission_id AND cr.course_id=c.id AND cr.instructor_id=a.owner_id AND cr.id=(SELECT latest.id FROM course_review_submissions latest WHERE latest.course_id=c.id ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1)) AND NOT EXISTS(SELECT 1 FROM stream_release_revocations rr WHERE rr.approval_id=ra.id) AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='student' WHERE s.token_hash=? AND s.user_id=? AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active') AND (l.preview=1 OR EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=? AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))) LIMIT 2").bind(lesson,await hash(token),p.id,p.id).all();
  if(rows.results.length!==1)return response(404);
  const asset=rows.results[0];if(!keyOk(asset.object_key)||!Number.isSafeInteger(asset.bytes)||asset.bytes<=0||asset.bytes>MAX_VIDEO_BYTES)return response(404);
  const head=await env.VIDEO_PRIVATE.head(asset.object_key);if(!validObject(head,asset))return response(404);
  const rangeValue=req.method==='HEAD'?null:req.headers.get('Range');
  const range=parseVideoRange(rangeValue,asset.bytes);if(range===false)return response(416,{'Content-Range':'bytes */'+asset.bytes,'Accept-Ranges':'bytes'});
  // If-Range is not forwarded to R2. A nonmatching validator requires the full representation.
  const selected=range&&req.headers.has('If-Range')&&req.headers.get('If-Range')!==head.httpEtag?null:range;
  const length=selected?selected.length:asset.bytes;
  const headers={...baseHeaders,'Content-Type':'video/mp4','Content-Disposition':'inline','Accept-Ranges':'bytes','Content-Length':String(length),'ETag':head.httpEtag};
  if(selected)headers['Content-Range']='bytes '+selected.offset+'-'+(selected.offset+selected.length-1)+'/'+asset.bytes;
  if(req.method==='HEAD')return new Response(null,{status:200,headers});
  const obj=await env.VIDEO_PRIVATE.get(asset.object_key,{onlyIf:{etagMatches:head.etag},...(selected?{range:selected}:{})});
  if(!validObject(obj,asset)||obj.etag!==head.etag||!obj.body||(selected&&(!obj.range||obj.range.offset!==selected.offset||obj.range.length!==selected.length))){if(obj?.body)await obj.body.cancel().catch(()=>{});return response(503);}
  return new Response(obj.body,{status:selected?206:200,headers});
 }catch{return response(503);}
}
