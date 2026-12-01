// Login UI controller. Load from the dedicated owner login document only.
const form=document.querySelector('#owner-login');
const status=document.querySelector('#login-status');
if(form && status){
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  if(button.disabled)return;
  button.disabled=true;form.setAttribute('aria-busy','true');
  status.textContent='Verifying…';
  const fields=new FormData(form);
  try{
   const response=await fetch('/api/owner/login',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:fields.get('email'),password:fields.get('password'),code:fields.get('code')})});
   if(response.ok){form.reset();location.replace('/');return;}
   status.textContent='Unable to sign in. Check your credentials or try again later.';
  }catch{status.textContent='Service unavailable. Try again later.';}
  finally{form.elements.namedItem('password').value='';form.elements.namedItem('code').value='';button.disabled=false;form.removeAttribute('aria-busy');}
 });
}
