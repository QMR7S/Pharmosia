'use strict';
const by=id=>document.getElementById(id);let busy=false,page=0;
async function api(body){const res=await fetch('/api/support/tickets?page='+page,{cache:'no-store',credentials:'same-origin',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(!res.ok)throw Error(String(res.status));return res.json();}
function fail(e){by('status').textContent=e.message==='401'?'سجّل الدخول أولاً.':e.message==='429'?'بلغت حد التذاكر أو الطلبات.':e.message==='503'?'الدعم غير مفعّل في هذه النسخة.':'لم تنجح العملية.';if(['401','403','503'].includes(e.message))by('panel').hidden=true;}
async function load(reset=true){const d=await api();if(reset)by('items').replaceChildren();for(const t of d.items){const a=document.createElement('article');for(const v of [t.subject,t.status==='open'?'قيد المعالجة':'مغلقة',t.message,t.reply||'لم يصدر رد بعد']){const p=document.createElement('p');p.textContent=v;a.append(p)}by('items').append(a)}by('more').hidden=!d.has_more;by('panel').hidden=false;}
by('ticket').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;try{await api({category:by('category').value,subject:by('subject').value,message:by('message').value});by('ticket').reset();page=0;await load();by('status').textContent='تم استلام التذكرة.';}catch(e){fail(e)}finally{busy=false}});
by('more').addEventListener('click',async()=>{if(busy)return;busy=true;try{page++;await load(false)}catch(e){fail(e)}finally{busy=false}});
load().then(()=>by('status').textContent='تذاكر الدعم الخاصة بحسابك.').catch(fail);
