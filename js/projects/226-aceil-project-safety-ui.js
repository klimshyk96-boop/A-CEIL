(function(){
"use strict";
if(window.__A_CEIL_PROJECT_SAFETY_UI)return;
window.__A_CEIL_PROJECT_SAFETY_UI=true;
function root(){return window["A·CEIL"]||{}}
function api(){return root().ProjectSafety||window.A_CEIL_ProjectSafety||null}
function esc(value){return String(value==null?"":value).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fmt(ts){if(!ts)return"—";try{return new Date(ts).toLocaleString("uk-UA",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}catch(_){return"—"}}

// Trash snapshots deliberately strip heavy images. Rebuild a lightweight preview
// from saved physical coordinates, never by loading the project into the editor.
function decoded(value){try{return typeof value==="string"?JSON.parse(value):value||{}}catch(_){return {}}}
function preview(project){
 var state=decoded(project.state),rooms=Array.isArray(project.rooms)&&project.rooms.length?project.rooms:Array.isArray(state.rooms)&&state.rooms.length?state.rooms:[project];
 var count=rooms.length;
 var tiles=rooms.slice(0,4).map(function(room){
  var d=decoded(room.state),pts=Array.isArray(d.realPts)&&d.realPts.length>=3?d.realPts:d.pts;
  if(d.circleMode&&Number(d.circleDiamCm)>0)return '<svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="50" cy="40" r="32" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/></svg>';
  if(!Array.isArray(pts)||pts.length<2||pts.length>5000)return '<span class="aceil-trash-no-preview">—</span>';
  var points=pts.map(function(p){return [Number(p&&p.x),Number(p&&p.y)]});
  if(points.some(function(p){return !Number.isFinite(p[0])||!Number.isFinite(p[1])}))return '<span class="aceil-trash-no-preview">—</span>';
  var xs=points.map(function(p){return p[0]}),ys=points.map(function(p){return p[1]}),x=Math.min.apply(null,xs),y=Math.min.apply(null,ys),w=Math.max.apply(null,xs)-x,h=Math.max.apply(null,ys)-y,k=Math.min(84/Math.max(w,1),64/Math.max(h,1));
  var xy=points.map(function(p){return ((p[0]-x)*k+(100-w*k)/2).toFixed(2)+","+((p[1]-y)*k+(80-h*k)/2).toFixed(2)}).join(" ");
  var tag=d.closed?"polygon":"polyline";
  return '<svg viewBox="0 0 100 80" aria-hidden="true"><'+tag+' points="'+xy+'" fill="'+(d.closed?"#dbeafe":"none")+'" stroke="#2563eb" stroke-width="2" stroke-linejoin="round"/></svg>';
 });
 return '<div class="aceil-trash-preview" data-rooms="'+count+'" aria-label="Мініатюра: '+count+' кімн.">'+tiles.join("")+(count>1?'<span class="aceil-trash-count">'+count+'</span>':"")+'</div>';
}
function bounded(task,ms){return new Promise(function(resolve,reject){var timer=setTimeout(function(){reject(new Error("Тайм-аут завантаження кошика"))},ms);Promise.resolve().then(task).then(function(value){clearTimeout(timer);resolve(value)},function(error){clearTimeout(timer);reject(error)})})}
function storageIdentity(){try{return window.A_CEIL_UserStorage?String(window.A_CEIL_UserStorage.getUserId()||""):""}catch(_){return ""}}
function ensureStyle(){
 if(document.getElementById("aceilProjectSafetyStyle"))return;
 var s=document.createElement("style");s.id="aceilProjectSafetyStyle";
 s.textContent="#projectsModal>.modal{width:100vw!important;height:100dvh!important;max-width:none!important;max-height:100dvh!important;border-radius:0!important}#projectsModal>.modal>div:first-child{padding:calc(env(safe-area-inset-top) + 8px) 8px 7px!important}#projectsModal h3,#projectsModal button[onclick='openNewObjectModal()']{display:none!important}#projectsModal>.modal>div:first-child>div:first-child>div:last-child{margin-left:auto!important}#projectsModal #projectsList{padding:5px 0 calc(env(safe-area-inset-bottom) + 8px)!important}#projectsModal .rp-project-card{width:100%!important;margin:0 0 8px!important;border-radius:0!important;box-shadow:0 2px 8px rgba(15,23,42,.07)!important}#aceilProjectSafetyBar{margin:0 6px 6px;padding:5px 7px;border:1px solid #dbeafe;border-radius:9px;background:#f8fbff;color:#475569;font-size:9px;font-weight:750;display:flex;align-items:center;gap:4px;flex-wrap:wrap;line-height:1.15}#aceilProjectSafetyBar b{color:#0f172a}#aceilProjectSafetyBar button{border:0;border-radius:7px;padding:4px 6px;background:#e0ecff;color:#1d4ed8;font-size:9px;font-weight:900;box-shadow:none}#aceilSafetyTrash{position:fixed;inset:0;z-index:2147483200;background:rgba(15,23,42,.55);display:flex;align-items:flex-end;justify-content:center;padding:10px}#aceilSafetyTrash>div{width:min(520px,96vw);max-height:78vh;overflow:auto;background:#fff;border-radius:22px;padding:16px;box-sizing:border-box}#aceilSafetyTrash h3{margin:0 0 6px}.aceil-safety-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid #eef2f7}.aceil-safety-row small{display:block;color:#64748b;margin-top:3px}.aceil-safety-row button{border:0;border-radius:10px;padding:8px 10px;background:#dcfce7;color:#15803d;font-weight:900}";
 s.textContent+=".aceil-safety-row{display:grid;grid-template-columns:76px minmax(0,1fr);gap:6px 10px}.aceil-safety-row>[data-actions]{grid-column:2;display:flex;gap:6px;flex-wrap:wrap}.aceil-trash-preview{position:relative;grid-row:1/3;width:76px;height:76px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);align-items:center;background:#eff6ff;border:1px solid #dbeafe;border-radius:10px;overflow:hidden}.aceil-trash-preview[data-rooms=\"1\"]{grid-template-columns:1fr}.aceil-trash-preview svg{width:100%;height:100%}.aceil-trash-count{position:absolute;right:3px;bottom:3px;background:#2563eb;color:#fff;border-radius:6px;padding:1px 5px;font-size:10px}.aceil-trash-no-preview{text-align:center;color:#94a3b8}";
 document.head.appendChild(s);
}
async function render(){
 var list=document.getElementById("projectsList"),safety=api();if(!list||!safety)return;
 ensureStyle();var bar=document.getElementById("aceilProjectSafetyBar");
 if(!bar){bar=document.createElement("div");bar.id="aceilProjectSafetyBar";list.parentNode.insertBefore(bar,list)}
 try{
  var st=await safety.status(),pending=typeof getPendingQueue==="function"?getPendingQueue().length:0;
  bar.innerHTML="<span>"+(pending?"⏳ <b>"+pending+"</b> очікує":"🛡️ Захист")+"</span><span><b>"+fmt(st.currentAt)+"</b></span><button type=\"button\" data-safety-previous>Копія</button><button type=\"button\" data-safety-trash>Кошик</button>";
  bar.querySelector("[data-safety-previous]").onclick=restorePrevious;
  bar.querySelector("[data-safety-trash]").onclick=openTrash;
 }catch(e){bar.textContent="🛡️ Локальний захист активний"}
}
async function restorePrevious(){
 var safety=api();if(!safety||!confirm("Відновити попередню локальну копію проєктів? Поточні проєкти не видаляться."))return;
 var result=await safety.restore("previous");
 if(typeof showToast==="function")showToast(result.ok?"♻️ Попередню копію відновлено":"Попередньої копії немає",3500);
 try{if(typeof renderProjects==="function")renderProjects()}catch(_){}
 render();
}
async function openTrash(){
 var safety=api(),cloud=window.A_CEIL_CloudProjectTrash;if(!safety)return;
 ensureStyle();
 var old=document.getElementById("aceilSafetyTrash");if(old)old.remove();
 var identity=storageIdentity(),modal=document.createElement("div");modal.id="aceilSafetyTrash";
 modal.innerHTML='<div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div><h3>Кошик проєктів</h3><small>Видалені копії зберігаються до 30 днів</small></div><button type="button" data-close style="border:0;background:#f1f5f9;border-radius:10px;padding:8px 11px">×</button></div><p data-status role="status" style="color:#64748b;font-size:12px">Завантажуємо кошик…</p><div data-list></div></div>';
 var host=modal.querySelector("[data-list]"),status=modal.querySelector("[data-status]"),localRows=[],cloudRows=[],localDone=false,cloudDone=!cloud,failed=false,removed=new Set(),acting=false;
 function current(){return document.getElementById("aceilSafetyTrash")===modal&&identity===storageIdentity()}
 function drawRows(){
  if(!current()||acting)return;
  var byId=Object.create(null);
  localRows.forEach(function(row){var p=row.project||{},id=String(p._dbId||p.id||p._localId||"");if(id)byId[id]=Object.assign({local:true},row)});
  cloudRows.forEach(function(row){var id=String(row.project_id||"");if(id)byId[id]=Object.assign({},byId[id]||{},row,{cloud:true,project:row.project||byId[id]&&byId[id].project})});
  var rows=Object.keys(byId).filter(function(id){return !removed.has(id)}).map(function(id){return byId[id]}).sort(function(a,b){return Number(b.deletedAt||0)-Number(a.deletedAt||0)});
  host.replaceChildren();
  status.textContent=!(localDone&&cloudDone)?"Завантажуємо видалені проєкти…":failed?"Не всі копії вдалося завантажити · перевірте з’єднання":rows.length?"":"Кошик порожній";
  rows.forEach(function(row){
   var p=row.project||{},id=row.project_id||p._dbId||p.id||p._localId||"",el=document.createElement("div");el.className="aceil-safety-row";
   el.innerHTML=preview(p)+'<div style="min-width:0;overflow-wrap:anywhere"><b>'+esc(p.name||"Без назви")+'</b><small>Видалено '+fmt(row.deletedAt)+(row.cloud?" · ☁️ хмара":" · 📱 цей пристрій")+'</small></div><div data-actions><button type="button" data-restore>Відновити</button><button type="button" data-purge style="background:#fff1f2;color:#be123c">Назавжди</button></div>';
   // Wait for cloud identity before enabling destructive/local restore actions:
   // a local backup may refer to the same server project.
   var restoreBtn=el.querySelector("[data-restore]"),purgeBtn=el.querySelector("[data-purge]");
   restoreBtn.disabled=purgeBtn.disabled=!(localDone&&cloudDone)||failed&&!row.cloud&&!!p._dbId;
   restoreBtn.onclick=async function(){if(!current()||acting)return;acting=true;this.disabled=true;try{var result=row.cloud&&cloud?await cloud.restore(id):await safety.restoreTrash(id);if(result.ok&&current()){if(row.cloud&&safety.discardTrash)await safety.discardTrash(id);modal.remove();if(typeof showToast==="function")showToast("♻️ Проєкт відновлено",4000);try{if(typeof renderProjects==="function")renderProjects()}catch(_){}}}catch(e){if(current()&&typeof showToast==="function")showToast("Не вдалося відновити: "+(e&&e.message||"помилка"),5000)}finally{acting=false;drawRows();render()}};
   purgeBtn.onclick=async function(){if(!current()||acting||!confirm("Видалити проєкт назавжди? Відновити його буде неможливо."))return;acting=true;this.disabled=true;try{if(row.cloud&&cloud){var result=await cloud.purge(id);if(!result.ok)throw new Error("Хмара не підтвердила видалення")}if(current()&&safety.discardTrash)await safety.discardTrash(id);removed.add(String(id));if(current()&&typeof showToast==="function")showToast("Проєкт видалено назавжди",3500)}catch(e){if(current()&&typeof showToast==="function")showToast("Не вдалося видалити: "+(e&&e.message||"помилка"),5000)}finally{acting=false;drawRows()}};
   host.appendChild(el);
  });
 }
 modal.querySelector("[data-close]").onclick=function(){modal.remove()};modal.addEventListener("click",function(e){if(e.target===modal)modal.remove()});document.body.appendChild(modal);
 // First paint must not depend on IndexedDB or the network.
 var localTask=Promise.resolve().then(function(){return safety.listTrash()}).then(function(rows){localRows=rows||[]},function(){failed=true}).finally(function(){localDone=true;drawRows()});
 var cloudTask=cloud?bounded(function(){return cloud.list()},8000).then(function(rows){cloudRows=rows||[]},function(e){failed=true;if(!e||!e.aceilTrashUnavailable)window.__diagSilent&&window.__diagSilent(e)}).finally(function(){cloudDone=true;drawRows()}):Promise.resolve();
 await Promise.all([localTask,cloudTask]);
}
function installDeleteBridge(){
 var previous=window.deleteProject;
 if(typeof previous!=="function"||previous.__safetyDeleteBridge)return;
 var wrapped=function(id,btn){
  var repository=root().ProjectRepository;
  if(!repository||typeof repository.list!=="function"||typeof repository.remove!=="function")return previous.apply(this,arguments);
  var project=repository.list({clone:true}).find(function(p){return[p&&p.id,p&&p._dbId,p&&p._localId].some(function(value){return value!=null&&String(value)===String(id)})});
  if(!project)return previous.apply(this,arguments);
  var remove=async function(){
   var reference=project.id!=null?project.id:(project._dbId!=null?project._dbId:project._localId);
   if(!repository.remove(reference))return false;
   try{if(typeof renderProjects==="function")renderProjects()}catch(_){}
   if(project._dbId!=null&&typeof window.addToPendingQueue==="function"){
    window.addToPendingQueue({type:"delete",payload:{localId:project.id||project._localId||null,dbId:project._dbId},addedAt:Date.now()});
    try{if(typeof window.flushPendingQueue==="function")await window.flushPendingQueue()}catch(_){}
   }else if(typeof window.removeFromPendingQueue==="function"){
    [project.id,project._localId].filter(function(value){return value!=null}).forEach(window.removeFromPendingQueue);
   }
   var safety=api();try{if(safety&&typeof safety.flush==="function")await safety.flush()}catch(_){}
   await render();
   return true;
  };
  var confirmFn=window.confirmTap||typeof confirmTap==="function"&&confirmTap;
  return typeof confirmFn==="function"?confirmFn(btn,"⚠️ Ще раз — видалити",remove):remove();
 };
 wrapped.__safetyDeleteBridge=true;window.deleteProject=wrapped;try{deleteProject=wrapped}catch(_){}
}
function install(){
 var old=window.openProjectsModal;if(typeof old==="function"&&!old.__safetyUi){var wrap=function(){var r=old.apply(this,arguments);setTimeout(render,0);return r};wrap.__safetyUi=true;window.openProjectsModal=wrap;try{openProjectsModal=wrap}catch(_){}}
 installDeleteBridge();
 window.addEventListener("aceil:sync-status-change",render);window.addEventListener("aceil:project-recovered",render);window.addEventListener("aceil:user-storage-changed",function(){var trash=document.getElementById("aceilSafetyTrash");if(trash)trash.remove();render()});
 setTimeout(render,500);
}
window.A_CEIL_ProjectSafetyUI={render:render,trash:openTrash,restorePrevious:restorePrevious,preview:preview};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install();
})();
