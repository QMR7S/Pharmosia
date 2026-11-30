(()=>{'use strict';
const admin=false,base=admin?'/api/control/ratings/':'/api/marketplace/ratings/';
const el=id=>document.getElementById('rating-'+id),list=el('list'),status=el('status'),prev=el('prev'),next=el('next'),refresh=el('refresh');
let page=0,busy=false,ended=false,deadline=0,timer;
const mk=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const labels={pending:'قيد المراجعة',approve:'معتمد',reject:'مرفوض',withdrawn:'مسحوب'};
function end(message){ended=true;clearTimeout(timer);list.replaceChildren();list.hidden=prev.hidden=next.hidden=refresh.hidden=true;status.textContent=message;}
function expire(){if(deadline&&performance.now()>=deadline)end('انتهت صلاحية التحقق الإضافي.');return ended;}
async function request(path,body){if(expire())throw Error('expired');const opt={credentials:'same-origin',mode:'same-origin',cache:'no-store'};if(body!==undefined)Object.assign(opt,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const r=await fetch(path,opt);if(r.status===401||r.status===403){end('يلزم تسجيل الدخول أو التحقق من الصلاحيات.');throw Error('access');}if(!r.ok)throw Error(String(r.status));const data=await r.json();if(expire())throw Error('expired');return data;}
function controls(row,card){if(row.status==='withdrawn')return;const form=mk('form');let reason;
if(admin){reason=mk('textarea');reason.required=true;reason.minLength=3;reason.maxLength=500;const label=mk('label','سبب القرار');label.append(reason);form.append(label);}
const choices=admin?(row.status==='pending'?[['approve','اعتماد'],['reject','رفض'],['withdraw','سحب']]:[['withdraw','سحب']]):[['withdraw','سحب تقييمي']];
for(const [action,label] of choices){const button=mk('button',label);button.type='button';button.addEventListener('click',async()=>{if(busy||expire())return;if(admin&&(reason.value.trim().length<3||reason.value.trim().length>500)){status.textContent='اكتب سبباً من 3 إلى 500 حرف.';return;}if(!confirm('تأكيد '+label+'؟'))return;busy=true;list.hidden=true;prev.disabled=next.disabled=refresh.disabled=true;const body=admin?{rating_id:row.id,reason:reason.value.trim(),...(action==='withdraw'?{}:{decision:action})}:{rating_id:row.id,confirm:true};
try{await request(base+(admin&&action!=='withdraw'?'decision':'withdraw'),body);if(!ended){list.replaceChildren();status.textContent='تم حفظ القرار. اضغط تحديث للتحقق من الحالة.';}}
catch{if(!ended){list.replaceChildren();status.textContent='تعذر تأكيد نتيجة العملية. حدّث السجل قبل إعادة الإرسال.';}}
finally{busy=false;prev.disabled=next.disabled=true;refresh.disabled=false;}});
form.append(button);}
form.addEventListener('submit',e=>e.preventDefault());card.append(form);}
async function load(){if(busy||expire())return;busy=true;list.hidden=true;list.replaceChildren();prev.disabled=next.disabled=refresh.disabled=true;status.textContent='جاري التحميل…';try{const data=await request(base+(admin?'list':'history')+'?page='+page);if(ended)return;for(const row of data.items){const card=mk('article');card.className='learn-card';card.append(mk('h2','Course: '+row.course_id),mk('p',row.stars+'/5 · '+(labels[row.status]||'—')));controls(row,card);list.append(card);}list.hidden=false;status.textContent=data.items.length?'':'لا توجد تقييمات هنا.';prev.hidden=next.hidden=refresh.hidden=false;prev.disabled=page===0;next.disabled=!data.has_more;}
catch(e){if(!ended){status.textContent='الخدمة غير متاحة أو لم تُفعّل بعد.';refresh.hidden=false;}}
finally{busy=false;refresh.disabled=false;}}
prev.addEventListener('click',()=>{if(!busy&&!prev.disabled&&page>0){page--;load();}});next.addEventListener('click',()=>{if(!busy&&!next.disabled){page++;load();}});refresh.addEventListener('click',()=>load());
addEventListener('pagehide',()=>end('انتهت الجلسة.'));addEventListener('pageshow',e=>{if(e.persisted)location.reload()});document.addEventListener('visibilitychange',expire);
(async()=>{try{if(admin){const access=await request('/api/control/access');if(!access.user.roles.includes('owner')||access.features?.ratings!==true||!Number.isFinite(access.mfa_expires_in)||access.mfa_expires_in<=0||access.mfa_expires_in>600){end('الخدمة غير متاحة لهذا الحساب.');return;}deadline=performance.now()+access.mfa_expires_in*1000;timer=setTimeout(expire,access.mfa_expires_in*1000);}else{await request('/api/me');}await load();}catch{if(!ended)end('الخدمة غير متاحة حالياً.');}})();
})();
