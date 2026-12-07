import {api,element,showError,busy,dateText,emptyState,toast,clearToken} from './api.js';
const list=document.getElementById('admin-list'),filters=document.getElementById('filters'),dialog=document.getElementById('wish-dialog');
const prev=document.getElementById('admin-prev'),next=document.getElementById('admin-next');
const readButton=document.getElementById('toggle-read'),publicButton=document.getElementById('toggle-public'),deleteButton=document.getElementById('delete-wish');
let page=1,current=null,sequence=0,mutating=false;
function handle(error,target='dashboard-error'){if(error.status===401){dialog.close();list.replaceChildren();location.replace('/admin/login');return;}showError(target,error);}
async function load(){
  const request=++sequence;showError('dashboard-error',null);prev.disabled=true;next.disabled=true;
  const params=new URLSearchParams(new FormData(filters));params.set('page',String(page));
  try {
    const data=await api('/api/admin/wishes?'+params);
    if(request!==sequence)return;
    if(!data.items.length&&page>1){page--;return load();}
    for(const key of ['total','unread','read'])document.getElementById('stat-'+key).textContent=data.stats[key].toLocaleString();
    document.getElementById('result-count').textContent=data.total+' matching '+(data.total===1?'wish':'wishes');
    document.getElementById('admin-page').textContent='Page '+page+' of '+Math.max(1,Math.ceil(data.total/20));
    list.replaceChildren();
    if(!data.items.length)list.append(emptyState(data.stats.total?'No wishes match these filters.':'Your inbox is quiet for now.',data.stats.total?'Try another word, category, or date.':'Perhaps a beautiful wish is already on its way.'));
    data.items.forEach(w=>{
      const card=element('article','wish-card'),open=element('button','open-wish');open.type='button';open.setAttribute('aria-label','Open wish from '+w.sender_name);
      open.append(element('span','card-icon','✉'),element('span','badge',(w.is_read?'Read':'New wish')+(w.is_public?' · Shared':'')),element('h3','','From '+w.sender_name),element('p','message',w.wish_message.slice(0,160)+(w.wish_message.length>160?'…':'')));
      const bottom=element('div','card-bottom');bottom.append(element('span','',w.category),element('time','',dateText(w.created_at)));open.append(bottom);open.addEventListener('click',()=>openWish(w.id,open));card.append(open);list.append(card);
    });
    prev.disabled=page===1;next.disabled=page*20>=data.total;
  }catch(error){if(request===sequence){list.replaceChildren();handle(error);}}
}
function renderReader(){
  document.getElementById('read-sender').textContent=current.sender_name;
  document.getElementById('read-message').textContent=current.wish_message;
  document.getElementById('read-category').textContent=current.category;
  document.getElementById('read-date').textContent=dateText(current.created_at);
  document.getElementById('read-visibility').textContent=current.is_public?'Shared publicly with the sender’s permission.':current.allow_public?'Private. The sender allows you to share this wish if you choose.':'Private. The sender has not allowed public sharing.';
  readButton.textContent=current.is_read?'Mark as unread':'Mark as read';
  publicButton.textContent=current.is_public?'Remove from public':'Share publicly';
  publicButton.disabled=!current.allow_public;
}
async function openWish(id,button){
  if(button.disabled)return;button.disabled=true;showError('dashboard-error',null);
  try{current=await api('/api/admin/wishes/'+id);showError('read-error',null);renderReader();dialog.showModal();document.body.classList.add('modal-open');}
  catch(error){handle(error);}finally{button.disabled=false;}
}
async function mutate(body){
  if(mutating||!current)return;mutating=true;readButton.disabled=true;publicButton.disabled=true;deleteButton.disabled=true;showError('read-error',null);
  try{current=await api('/api/admin/wishes/'+current.id,{method:'PATCH',body});renderReader();await load();toast('Your wish has been updated.');}
  catch(error){handle(error,'read-error');}
  finally{mutating=false;readButton.disabled=false;deleteButton.disabled=false;publicButton.disabled=!current?.allow_public;}
}
readButton.addEventListener('click',()=>mutate({is_read:!current.is_read}));
publicButton.addEventListener('click',()=>{if(current.is_public||confirm('Share this wish publicly? The sender’s name and complete message will be visible to everyone.'))mutate({is_public:!current.is_public});});
deleteButton.addEventListener('click',async()=>{
  if(mutating||!current||!confirm('Permanently delete this wish? This also removes it from Sent Wishes and cannot be undone in the app.'))return;
  mutating=true;readButton.disabled=true;publicButton.disabled=true;busy(deleteButton,true,'Deleting…');showError('read-error',null);
  try{await api('/api/admin/wishes/'+current.id,{method:'DELETE',body:{}});dialog.close();current=null;await load();toast('The wish has been deleted.');}
  catch(error){handle(error,'read-error');}finally{mutating=false;busy(deleteButton,false);readButton.disabled=false;publicButton.disabled=!current?.allow_public;}
});
document.getElementById('close-wish').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{document.body.classList.remove('modal-open');});
filters.addEventListener('submit',event=>{event.preventDefault();page=1;load();});filters.addEventListener('reset',()=>{setTimeout(()=>{page=1;load();},0);});
prev.addEventListener('click',()=>{if(page>1){page--;load();}});next.addEventListener('click',()=>{page++;load();});
document.getElementById('refresh').addEventListener('click',load);
document.getElementById('logout').addEventListener('click',async event=>{busy(event.target,true,'Locking…');try{await api('/api/auth/logout',{method:'POST',body:{}});clearToken();list.replaceChildren();location.replace('/admin/login');}catch(error){handle(error);busy(event.target,false);}});
load();
