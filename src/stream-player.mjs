// Source-only native player controller. No public page imports it yet.
const idOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
export function createStreamPlayer(video,status,{enabled=false}={}){
 let disposed=false,active=false;
 const say=t=>{status.textContent=t;};
 const clear=()=>{active=false;video.pause();video.removeAttribute('src');video.load();video.hidden=true;};
 const onError=()=>{if(active){clear();say('تعذر تشغيل الفيديو. تحقق من الاشتراك والاتصال ثم أعد فتح المحاضرة.');}};
 const onReady=()=>{if(active)say('الفيديو جاهز للتشغيل.');};
 video.controls=true;video.preload='none';video.playsInline=true;video.autoplay=false;video.hidden=true;
 video.addEventListener('error',onError);video.addEventListener('loadedmetadata',onReady);
 return Object.freeze({
  open(lesson){if(disposed)return false;clear();if(!enabled||!idOk(lesson)){say('الفيديو غير متاح حالياً.');return false;}active=true;video.hidden=false;video.src='/api/stream/video?lesson='+encodeURIComponent(lesson);say('جاري تجهيز الفيديو…');video.load();return true;},
  close(){if(!disposed){clear();say('');}},
  dispose(){if(disposed)return;clear();disposed=true;video.removeEventListener('error',onError);video.removeEventListener('loadedmetadata',onReady);say('');}
 });
}
