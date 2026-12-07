import {api} from './api.js';
try {const data=await api('/api/public/wishes');document.getElementById('shared-count').textContent=new Intl.NumberFormat().format(data.total);document.getElementById('counter-label').textContent='Wishes shared with permission';}
catch {document.getElementById('shared-count').textContent='♡';document.getElementById('counter-label').textContent='Every kind word matters';}
