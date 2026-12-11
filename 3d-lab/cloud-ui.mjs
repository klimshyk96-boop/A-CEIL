import {createProjectReader,readOnlyFetch,projectRooms} from './cloud-projects.mjs';
import {roomsFromBackup} from './model.mjs';
export function setupCloud({onRooms,onClear,onDemo}){
 const $=id=>document.getElementById(id),status=m=>$('cloudNote').textContent=m;
 let reader=null,rows=[],offset=0,busy=false,cloudActive=false,version=0,loadingScript=null,account=null;
 const hide=(id,b)=>$(id).hidden=b;
 function draw(){
 const q=$('cloudSearch').value.trim().toLocaleLowerCase('uk-UA'),sel=$('cloudProject'),old=sel.value,visible=rows.filter(r=>String(r.name||'').toLocaleLowerCase('uk-UA').includes(q));sel.replaceChildren();
 const first=document.createElement('option');first.value='';first.textContent=visible.length?'Оберіть проєкт':'Немає проєктів';sel.append(first);
 for(const r of visible){const o=document.createElement('option');o.value=r.id;const d=r.created_at?new Date(r.created_at).toLocaleDateString('uk-UA'):'';o.textContent=(r.name||'Без назви')+(d?' · '+d:'');sel.append(o);}
 if(visible.some(x=>x.id===old))sel.value=old;$('cloudOpen').disabled=!sel.value||busy;
 }
 function setBusy(v){busy=v;for(const id of ['cloudLogin','cloudMore','cloudRefresh','cloudLogout','cloudDemo'])$(id).disabled=v;draw();}
 async function boot(){
 if(reader)return reader;
 if(!loadingScript)loadingScript=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='../vendor/supabase-js-2.117.3.js';s.onload=resolve;s.onerror=()=>reject(Error('Не завантажено клієнт Supabase'));document.head.append(s);}).catch(e=>{loadingScript=null;throw e});
 await loadingScript;const res=await fetch('./cloud-config.json',{cache:'no-store'});if(!res.ok)throw Error('Конфігурація LAB недоступна');const c=await res.json();
 const client=window.supabase.createClient(c.url,c.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'aceil-3d-lab-memory'},global:{fetch:readOnlyFetch(c.url,window.fetch.bind(window))}});reader=createProjectReader(client);return reader;
 }
 async function page(reset){if(reset){rows=[];offset=0;draw();}const p=await reader.list(offset);rows.push(...p.filter(r=>!rows.some(x=>x.id===r.id)));offset+=p.length;hide('cloudMore',p.length<50);draw();status(rows.length?'Завантажено проєктів: '+rows.length+'. Оберіть потрібний.':'Немає доступних проєктів.');}
 function clearCloud(){if(cloudActive){cloudActive=false;onClear();}}
 async function close(message){++version;account=null;clearCloud();rows=[];offset=0;draw();hide('cloudChooser',true);hide('cloudForm',false);$('cloudPassword').value='';try{if(reader?.authenticated)await reader.logout()}catch{}status(message||'Ви вийшли з 3D LAB.');}
 $('cloudForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;setBusy(true);const t=++version,email=$('cloudEmail').value.trim(),password=$('cloudPassword').value;$('cloudPassword').value='';status('Перевіряємо доступ…');try{account=await(await boot()).login(email,password);if(t!==version)return;await page(true);hide('cloudChooser',false);hide('cloudForm',true);}catch(err){await close('Не вдалося увійти: '+err.message);}finally{setBusy(false);}});
 $('cloudSearch').oninput=draw;$('cloudProject').onchange=()=>{$('cloudOpen').disabled=!$('cloudProject').value||busy;};
 for(const [id,reset] of [['cloudMore',false],['cloudRefresh',true]])$(id).onclick=async()=>{if(busy)return;setBusy(true);try{await page(reset)}catch(e){await close(e.message)}finally{setBusy(false)}};
 $('cloudOpen').onclick=async()=>{if(busy||!$('cloudProject').value)return;setBusy(true);const id=$('cloudProject').value,t=version;status('Читаємо креслення…');try{const row=await reader.project(id);if(t!==version)return;const list=projectRooms(row,roomsFromBackup);cloudActive=true;onRooms(list,'cloud:'+account+':'+id);status('Відкрито: '+String(row.name||'Проєкт')+' · кімнат: '+list.length+'. Зміни 3D не записуються.');}catch(e){clearCloud();status(e.message);}finally{setBusy(false);}};
 $('cloudLogout').onclick=async()=>{if(busy)return;setBusy(true);try{await close()}finally{setBusy(false)}};
 $('cloudDemo').onclick=()=>{cloudActive=false;onDemo();status(reader?.authenticated?'Демо. Можна знову обрати проєкт.':'Демонстраційна кімната.');};
 async function recheck(){if(busy||!reader?.authenticated||document.visibilityState==='hidden')return;setBusy(true);try{await reader.verify()}catch(e){await close('Сесія завершилась або доступ змінено. Увійдіть повторно.');}finally{setBusy(false);}}
 window.addEventListener('offline',()=>{if(cloudActive&&!busy)close('Без мережі хмарний проєкт закрито. JSON можна відкривати локально.');});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')recheck();});
 return {local(){cloudActive=false;}};
}
