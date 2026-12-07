document.querySelectorAll('nav a').forEach(a=>{if(new URL(a.href).pathname===location.pathname)a.setAttribute('aria-current','page');});
// Never cache private inbox pages in an application service worker or browser storage.
window.addEventListener('pageshow',event=>{if(event.persisted&&document.body.dataset.page==='admin')location.reload();});
