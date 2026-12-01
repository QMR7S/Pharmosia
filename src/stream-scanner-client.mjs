// Internal scanner service binding client. No public URL, credential or browser-supplied verdict.
const LIMIT=8*1024*1024,MAX_RESPONSE=4096;
const invalid=()=>({ok:false,reason:'scan_unavailable'});
const rejected=()=>({ok:false,reason:'scan_not_approved'});
export async function requestScannerVerdict(binding,bytes,sha256,version,{timeoutMs=30000}={}){
 if(!binding||typeof binding.fetch!=='function'||!(bytes instanceof Uint8Array)||bytes.byteLength<32||bytes.byteLength>LIMIT||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256)||typeof version!=='string'||!/^[A-Za-z0-9._-]{1,128}$/.test(version)||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>30000)return invalid();
 const controller=new AbortController();let reader,timer,expired=false;
 const deadline=new Promise(resolve=>{timer=setTimeout(()=>{expired=true;controller.abort();if(reader)void reader.cancel().catch(()=>{});resolve(invalid());},timeoutMs)});
 const task=(async()=>{try{
  const response=await binding.fetch('https://scanner.internal/scan',{method:'POST',redirect:'manual',headers:{'Content-Type':'video/mp4','X-Content-SHA256':sha256},body:bytes,signal:controller.signal});
  if(expired||response.status!==200||response.redirected||response.type==='opaqueredirect'||(response.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json'||!['','identity'].includes((response.headers.get('Content-Encoding')||'').toLowerCase())){if(response.body)void response.body.cancel().catch(()=>{});return invalid();}
  reader=response.body?.getReader();if(!reader)return invalid();
  const chunks=[];let n=0;while(true){const {done,value}=await reader.read();if(expired)return invalid();if(done)break;n+=value.byteLength;if(n>MAX_RESPONSE){void reader.cancel().catch(()=>{});return invalid()}chunks.push(value)}
  const data=new Uint8Array(n);let off=0;for(const x of chunks){data.set(x,off);off+=x.byteLength;}
  const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));if(!v||typeof v!=='object'||Array.isArray(v))return invalid();
  const keys=['sha256','scanner_version','malware_clean','codec_profile','container_valid'];if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))return invalid();
  if(v.sha256!==sha256||v.scanner_version!==version||v.malware_clean!==true||v.codec_profile!=='h264-aac'||v.container_valid!==true)return rejected();
  return {ok:true};
 }catch{return invalid();}})();
 try{return await Promise.race([task,deadline]);}finally{clearTimeout(timer);}
}
