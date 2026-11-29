'use strict';
const by=id=>document.getElementById(id),statusEl=by('status');
let enrollment=null,proof=null,mode=null,busy=false;
async function api(path,body){const res=await fetch('/api/admin-mfa/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});if(!res.ok)throw Error(String(res.status));return res.json();}
function msg(e){statusEl.textContent=e.message==='429'?'تجاوزت حد المحاولات.':e.message==='401'?'أعد تسجيل الدخول.':e.message==='503'?'المصادقة الإدارية غير مفعّلة.':'لم يتم التحقق. تأكد من صلاحية الجلسة والرمز.';}
function bind(id,fn){by(id).addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const button=by(id).querySelector('button');button.disabled=true;try{await fn()}catch(e){msg(e)}finally{busy=false;button.disabled=false;}});}
async function start(which,input){mode=which;proof=by(input).value;by(input).value='';let data;try{data=await api(mode+'/start',{proof})}catch(e){proof=null;mode=null;throw e;}enrollment=data.enrollment_id;by('seed').textContent=data.secret;by('recovery-display').textContent=data.recovery_code;by('bootstrap').hidden=true;by('recovery').hidden=true;by('stepup').hidden=true;by('enroll').hidden=false;statusEl.textContent='أضف المفتاح في تطبيق المصادقة واحفظ رمز الاسترداد ثم أكد.';}
bind('bootstrap',()=>start('bootstrap','proof'));
bind('recovery',()=>start('recovery','old-recovery'));
function clear(){proof=null;enrollment=null;mode=null;for(const id of ['seed','recovery-display'])by(id).textContent='';for(const id of ['proof','old-recovery','new-recovery','first-code','code'])by(id).value='';}
bind('confirm',async()=>{if(!mode||!enrollment)return;const code=by('first-code').value,recovery_code=by('new-recovery').value;by('first-code').value='';by('new-recovery').value='';await api(mode+'/confirm',{proof,enrollment_id:enrollment,code,recovery_code});clear();by('enroll').hidden=true;statusEl.textContent='تم الإعداد وإبطال الجلسات السابقة. أعد تسجيل الدخول ثم تحقق برمز جديد.';});
bind('stepup',async()=>{const code=by('code').value;by('code').value='';await api('stepup',{code});location.assign('/control/');});
addEventListener('pagehide',clear);
(async()=>{try{const data=await api('status');by('bootstrap').hidden=!data.bootstrap;by('stepup').hidden=!data.stepup;by('recovery').hidden=!data.recovery;statusEl.textContent=data.bootstrap?'تأسيس المالك يتطلب رمزاً مستقلاً ومصادقة TOTP.':data.stepup?'أدخل رمز المصادقة. للاسترداد أعد تسجيل الدخول واستخدم الرمز المحفوظ.':'لا توجد وسيلة إدارية مفعّلة لهذا الحساب.';}catch(e){msg(e)}})();

let staffProof=null,staffEnrollment=null;async function staffApi(path,body){const res=await fetch('/api/staff/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});if(!res.ok)throw Error(String(res.status));return res.json()}
bind('staff',async()=>{staffProof=by('staff-proof').value;by('staff-proof').value='';let d;try{d=await staffApi('start',{proof:staffProof})}catch(e){staffProof=null;throw e;}staffEnrollment=d.enrollment_id;by('staff-seed').textContent=d.secret;by('staff').hidden=true;by('staff-enroll').hidden=false;statusEl.textContent='أضف المفتاح ثم أكد رمز التطبيق.';});
bind('staff-confirm',async()=>{const code=by('staff-code').value;by('staff-code').value='';await staffApi('confirm',{proof:staffProof,enrollment_id:staffEnrollment,code});staffProof=null;staffEnrollment=null;by('staff-seed').textContent='';by('staff-enroll').hidden=true;statusEl.textContent='تم تعيين الموظف وإبطال الجلسة. أعد تسجيل الدخول ثم تحقق برمز جديد.';});
addEventListener('pagehide',()=>{staffProof=null;staffEnrollment=null;by('staff-seed').textContent='';by('staff-proof').value='';by('staff-code').value='';});
(async()=>{try{const d=await staffApi('status');if(d.eligible){by('staff').hidden=false;statusEl.textContent='هناك دعوة موظف تتطلب رمزاً مستقلاً ومصادقة إضافية.';}}catch{}})();

addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
