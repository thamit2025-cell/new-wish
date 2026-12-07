let token;
export async function api(url,options={}) {
  const method=options.method || 'GET';
  if(method!=='GET'&&!token) {
    const response=await fetch('/api/csrf',{credentials:'same-origin',cache:'no-store'});
    const data=await response.json();
    if(!response.ok) throw Object.assign(new Error(data.error || 'Unable to verify this session.'),{status:response.status});
    token=data.csrf;
  }
  const headers={...(method!=='GET'?{'Content-Type':'application/json','X-CSRF-Token':token}:{}),...options.headers};
  const response=await fetch(url,{method,credentials:'same-origin',cache:'no-store',headers,...(options.body?{body:JSON.stringify(options.body)}:{})});
  const data=await response.json().catch(()=>({error:'The server could not complete this request.'}));
  if(!response.ok) {
    if(response.status===403) token=undefined;
    throw Object.assign(new Error(data.error || 'Something went wrong.'),{status:response.status});
  }
  return data;
}
export function clearToken(){token=undefined;}
export function element(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
export function showError(id,error){const el=document.getElementById(id);el.textContent=error?.message || '';el.hidden=!error;}
export function busy(button,active,label){if(active){button.dataset.label=button.textContent;button.textContent=label || 'One little moment…';}else{button.textContent=button.dataset.label || button.textContent;}button.disabled=active;button.setAttribute('aria-busy',String(active));}
export function dateText(value,time=true){return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',...(time?{timeStyle:'short'}:{})}).format(new Date(value));}
export function emptyState(title,text){const box=element('div','empty-state');box.append(element('span','','♡'),element('h3','',title),element('p','',text));return box;}
let timer;
export function toast(text){const el=document.getElementById('toast');el.textContent=text;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{el.hidden=true;},4000);}
