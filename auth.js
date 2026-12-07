import {api,busy,showError,clearToken} from './api.js';
const form=document.getElementById('login-form');
document.getElementById('show-password').addEventListener('click',event=>{const input=document.getElementById('password');const visible=input.type==='password';input.type=visible?'text':'password';event.target.textContent=visible?'Hide':'Show';event.target.setAttribute('aria-label',visible?'Hide password':'Show password');event.target.setAttribute('aria-pressed',String(visible));});
form.addEventListener('submit',async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const button=form.querySelector('button[type=submit]');if(button.disabled)return;
  showError('login-error',null);busy(button,true,'Opening your little world…');
  try{await api('/api/auth/login',{method:'POST',body:{username:form.elements.username.value.trim(),password:form.elements.password.value}});clearToken();form.elements.password.value='';location.replace('/admin');}
  catch(error){showError('login-error',error);}finally{busy(button,false);}
});
