import {api,element,dateText,emptyState} from './api.js';
let page=1,loading=false;
const list=document.getElementById('public-list'),prev=document.getElementById('public-prev'),next=document.getElementById('public-next');
async function load(){
  if(loading)return;loading=true;prev.disabled=true;next.disabled=true;
  list.replaceChildren(element('p','loading-state','Gathering the little wishes…'));
  try {
    const data=await api('/api/public/wishes?page='+page);
    list.replaceChildren();
    if(!data.items.length)list.append(emptyState('Beautiful wishes are waiting to be shared.','Only wishes approved by Afsana, with their senders’ permission, appear here.'));
    data.items.forEach(w=>{
      const card=element('article','wish-card');
      card.append(element('span','card-icon','♡'),element('span','badge',w.category),element('h3','','A little wish for Afsana'));
      if(w.wish_message.length>350){card.append(element('p','message',w.wish_message.slice(0,350)+'…'));const detail=element('details');detail.append(element('summary','','Read the complete wish'),element('p','message',w.wish_message));card.append(detail);}else{card.append(element('p','message',w.wish_message));}
      const bottom=element('div','card-bottom');bottom.append(element('span','','From '+w.sender_name),element('time','',dateText(w.created_at,false)));card.append(bottom);list.append(card);
    });
    document.getElementById('public-page').textContent='Page '+page+' of '+Math.max(1,Math.ceil(data.total/12));
    prev.disabled=page===1;next.disabled=page*12>=data.total;
  }catch(error){const box=emptyState('The wishes are taking a little moment.',error.message);const retry=element('button','button secondary small','Try again');retry.type='button';retry.addEventListener('click',load);box.append(retry);list.replaceChildren(box);}finally{loading=false;}
}
prev.addEventListener('click',()=>{if(page>1){page--;load();}});next.addEventListener('click',()=>{page++;load();});load();
