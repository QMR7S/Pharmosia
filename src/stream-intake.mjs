// Candidate only: bounded container preflight, not a codec/malware scanner or upload endpoint.
export const MAX_VIDEO_BYTES=512*1024*1024;
const brands=new Set(['isom','iso2','mp41','mp42','avc1','iso5','iso6']);
const padding=new Set(['free','skip','wide']);
const code=(a,i)=>String.fromCharCode(...a.subarray(i,i+4));
export async function inspectMp4Layout(readAt,size){
 const invalid=reason=>({ok:false,reason});
 if(typeof readAt!=='function'||!Number.isSafeInteger(size)||size<32||size>MAX_VIDEO_BYTES)return invalid('size');
 let reads=0;
 const read=async(offset,length)=>{if(!Number.isSafeInteger(offset)||offset<0||length<1||length>4096||offset+length>size||++reads>520)throw Error('bounds');const b=await readAt(offset,length);if(!(b instanceof Uint8Array)||b.byteLength!==length)throw Error('short_read');return b;};
 try{
  let pos=0,boxes=0,ftyp=false,moov=false,mdat=false;
  while(pos<size){
   if(++boxes>256||size-pos<8)return invalid('box_count_or_truncated');
   const h=await read(pos,8),v=new DataView(h.buffer,h.byteOffset,h.byteLength),type=code(h,4);let len=v.getUint32(0),header=8;
   if(len===1){const extra=await read(pos+8,8),n=new DataView(extra.buffer,extra.byteOffset,8).getBigUint64(0);if(n>BigInt(size-pos))return invalid('box_size');len=Number(n);header=16;}
   // Restrict initial Preview format to explicit sizes and progressive fast-start MP4.
   if(len<header||len>size-pos)return invalid('box_size');
   if(!ftyp&&type!=='ftyp')return invalid('signature');
   if(type==='ftyp'){
    if(ftyp||pos!==0||len-header<8||len-header>4096||(len-header)%4!==0)return invalid('ftyp');
    const data=await read(pos+header,len-header);let supported=brands.has(code(data,0));
    for(let i=8;i<data.length;i+=4)supported ||= brands.has(code(data,i));
    if(!supported)return invalid('brand');ftyp=true;
   }else if(type==='moov'){
    if(moov||mdat||len-header<8||len>16*1024*1024)return invalid('moov');moov=true;
   }else if(type==='mdat'){
    if(!moov||mdat||len===header)return invalid('mdat');mdat=true;
   }else if(!padding.has(type))return invalid('unsupported_box');
   pos+=len;
  }
  return ftyp&&moov&&mdat?{ok:true,format:'progressive-mp4',bytes:size,requiresCodecAndSecurityScan:true}:invalid('missing_box');
 }catch{return invalid('read_failure');}
}
export function sha256Hex(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==32)return null;
 return Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
}
