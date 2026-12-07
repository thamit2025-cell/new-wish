import {api,busy,showError} from './api.js';
const form=document.getElementById('wish-form'), message=document.getElementById('wish-message'),button=document.getElementById('submit-wish'), success=document.getElementById('wish-success');
let key=crypto.randomUUID(), lastPayload='';
message.addEventListener('input',()=>{document.getElementById('char-count').textContent=message.value.length.toLocaleString()+' / 5,000';});
form.addEventListener('submit',async event=>{
  event.preventDefault();if(button.disabled||!form.reportValidity())return;
  showError('wish-error',null);
  const data=new FormData(form);
  const payload={sender_name:String(data.get('sender_name')).trim(),wish_message:String(data.get('wish_message')).trim(),category:String(data.get('category')),allow_public:document.getElementById('allow-public').checked};
  if(!payload.sender_name||!payload.wish_message){showError('wish-error',new Error('Please add your name and a little wish. Spaces alone do not count.'));return;}
  const signature=JSON.stringify(payload);
  if(lastPayload&&lastPayload!==signature)key=crypto.randomUUID();lastPayload=signature;
  busy(button,true,'Delivering your little wish…');
  try {
    await api('/api/wishes',{method:'POST',headers:{'Idempotency-Key':key},body:payload});
    form.hidden=true;success.hidden=false;success.focus();success.scrollIntoView({block:'center'});
  } catch(error){showError('wish-error',error);}finally{busy(button,false);}
});
document.getElementById('send-another').addEventListener('click',()=>{form.reset();key=crypto.randomUUID();lastPayload='';document.getElementById('char-count').textContent='0 / 5,000';success.hidden=true;form.hidden=false;showError('wish-error',null);document.getElementById('sender-name').focus();});
