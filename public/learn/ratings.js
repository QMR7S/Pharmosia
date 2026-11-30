(()=>{'use strict';
const host=document.getElementById('course-ratings');if(!host)return;
let rev=0,writePending=false;
const mk=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const api=async(path,body)=>{const opt={credentials:'same-origin',mode:'same-origin',cache:'no-store'};if(body!==undefined)Object.assign(opt,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const r=await fetch('/api/marketplace/ratings/'+path,opt);if(!r.ok)throw Error(String(r.status));return r.json()};
const words={ar:{title:'تقييم الكورس',loading:'جاري تحميل التقييم…',none:'لا توجد تقييمات كافية لعرض المعدل.',average:'المعدل',own:'تقييمك',pending:'قيد المراجعة',approve:'معتمد',reject:'مرفوض',withdrawn:'مسحوب',submit:'إرسال التقييم',choose:'اختر من 1 إلى 5',once:'تقييم واحد فقط؛ السحب لا يتيح إعادة التقييم.',error:'تعذر التحقق من الحالة. حدّث صفحة الكورس قبل إعادة الإرسال.',refresh:'تحديث التقييم',saved:'تم إرسال التقييم للمراجعة.',notEnrolled:'التقييم متاح للمشتركين المؤهلين.'},en:{title:'Course rating',loading:'Loading rating…',none:'Not enough ratings to display an average.',average:'Average',own:'Your rating',pending:'Pending',approve:'Approved',reject:'Rejected',withdrawn:'Withdrawn',submit:'Submit rating',choose:'Choose 1 to 5',once:'One rating only; withdrawal does not permit a second rating.',error:'Could not verify the outcome. Refresh the course before retrying.',refresh:'Refresh rating',saved:'Rating submitted for review.',notEnrolled:'Ratings are available to eligible enrolled students.'}};
function close(){rev++;host.hidden=true;host.replaceChildren();}
async function open({id,enrolled,locale}){close();const r=rev,w=words[locale==='en'?'en':'ar'];host.hidden=false;host.append(mk('h2',w.title));const status=mk('p',w.loading);status.setAttribute('role','status');host.append(status);
try{const [summary,mine]=await Promise.all([api('summary?'+new URLSearchParams({course:id})),api('mine?'+new URLSearchParams({course:id}))]);if(r!==rev)return;
status.textContent=summary.rating_count===null?w.none:w.average+': '+summary.average_stars+'/5 ('+summary.rating_count+')';
if(mine.rating){host.append(mk('p',w.own+': '+mine.rating.stars+'/5 · '+(w[mine.rating.status]||'')));return;}
if(!enrolled){host.append(mk('p',w.notEnrolled));return;}
const form=mk('form'),label=mk('label',w.choose),select=mk('select');select.required=true;const empty=mk('option','—');empty.value='';select.append(empty);for(let i=1;i<=5;i++){const opt=mk('option',String(i));opt.value=String(i);select.append(opt)}label.append(select);const submit=mk('button',w.submit);submit.type='submit';submit.disabled=writePending;form.append(label,submit,mk('p',w.once));host.append(form);
form.addEventListener('submit',async e=>{e.preventDefault();if(r!==rev||writePending||submit.disabled||!['1','2','3','4','5'].includes(select.value))return;writePending=true;submit.disabled=true;
try{await api('submit',{course_id:id,stars:Number(select.value)});if(r===rev){form.remove();status.textContent=w.saved;}}
catch{if(r===rev){form.remove();status.textContent=w.error;const refresh=mk('button',w.refresh);refresh.type='button';refresh.addEventListener('click',()=>open({id,enrolled,locale}));host.append(refresh);}}
finally{writePending=false;}});
}catch(e){if(r===rev){status.textContent=w.error;}}
}
globalThis.PharmosiaRatings=Object.freeze({open,close});
addEventListener('pagehide',close);
})();
