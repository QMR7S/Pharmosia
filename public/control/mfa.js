'use strict';
const by=id=>document.getElementById(id),statusEl=by('status');
let enrollment=null,proof=null,busy=false;
async function api(path,body){const res=await fetch('/api/admin-mfa/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});if(!res.ok)throw Error(String(res.status));return res.json();}
function msg(e){statusEl.textContent=e.message==='429'?'تجاوزت حد المحاولات.':e.message==='401'?'أعد تسجيل الدخول.':e.message==='503'?'المصادقة الإدارية غير مفعّلة.':'لم يتم التحقق. تأكد من صلاحية الجلسة والرمز.';}
function bind(id,fn){by(id).addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;const button=by(id).querySelector('button');button.disabled=true;try{await fn()}catch(e){msg(e)}finally{busy=false;button.disabled=false;}});}
bind('bootstrap',async()=>{proof=by('proof').value;const data=await api('bootstrap/start',{proof});by('proof').value='';enrollment=data.enrollment_id;by('seed').textContent=data.secret;by('bootstrap').hidden=true;by('enroll').hidden=false;statusEl.textContent='أضف المفتاح في تطبيق المصادقة ثم أكد.';});
bind('confirm',async()=>{const code=by('first-code').value;by('first-code').value='';await api('bootstrap/confirm',{proof,enrollment_id:enrollment,code});proof=null;enrollment=null;by('seed').textContent='';by('enroll').hidden=true;statusEl.textContent='تم التأسيس. أعد تسجيل الدخول ثم تحقق برمز جديد.';});
bind('stepup',async()=>{const code=by('code').value;by('code').value='';await api('stepup',{code});location.assign('/control/');});
addEventListener('pagehide',()=>{proof=null;enrollment=null;by('seed').textContent='';by('proof').value='';});
(async()=>{try{const data=await api('status');by('bootstrap').hidden=!data.bootstrap;by('stepup').hidden=!data.stepup;statusEl.textContent=data.bootstrap?'تأسيس المالك يتطلب رمزاً مستقلاً ومصادقة TOTP.':data.stepup?'أدخل رمز المصادقة.':'لا توجد وسيلة إدارية مفعّلة لهذا الحساب.';}catch(e){msg(e)}})();
