const button=document.querySelector('#owner-logout');
if(button){
 const status=document.querySelector('#studio-status');
 button.addEventListener('click',async()=>{
  button.disabled=true;
  try{
   const r=await fetch('/api/owner/logout',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error'});
   if(!r.ok)throw new Error();
   location.replace('/owner-login.html');
  }catch{if(status)status.textContent='Sign out failed / تعذر تسجيل الخروج';button.disabled=false;}
 });
}
