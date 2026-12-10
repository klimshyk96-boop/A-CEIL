/* Volatile, read-only shared lists. Intentionally NOT connected to persistent
 * personal catalog writers. Wire to the final picker boundaries before release. */
(function(root){
"use strict";
function create({user,client,online,onChange,now=Date.now,maxAgeMs=10000,schedule=null,cancel=null}){
 const keys=["walls","ceiling","items","films"];
 let rows=[],uid=null,generation=0,ready=false,activeClient=null,expiresAt=0,managedUid=null,expiryTimer=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const current=()=>user()?.id||null;
 function invalidate(){if(expiryTimer!==null&&cancel)cancel(expiryTimer);expiryTimer=null;generation++;rows=[];uid=null;ready=false;activeClient=null;expiresAt=0;if(managedUid!==current())managedUid=null;if(onChange)onChange();}
 function usable(){
  if(ready&&(uid!==current()||activeClient!==client()||!online()||now()>=expiresAt)){invalidate();return false;}
  return !!(ready&&uid&&uid===current()&&activeClient===client()&&online()&&now()<expiresAt);
 }
 function snapshot(){return usable()?copy(rows):[];}
 // A lost/expired connection must not restore legacy default lists for a known managed account.
 function managed(){return !!(managedUid&&managedUid===current());}
 function get(kind){
  if(!keys.includes(kind)||!usable())return [];
  return copy(rows.filter(r=>r[kind]!==null&&r[kind]!==undefined).map(r=>({owner_id:r.owner_id,data:r[kind]})));
 }
 async function refresh(){
  const id=current(),c=client();invalidate();
  const token=generation;
  if(!id||!c||!online())return false;
  try{
   const r=await c.rpc("aceil_get_managed_catalogs");
   if(token!==generation||id!==current()||c!==client()||!online())return false;
   if(r.error||!Array.isArray(r.data))return false;
   const seen=new Set();
   const checked=r.data.map(x=>{
    if(!x||typeof x.owner_id!=="string"||!x.owner_id||seen.has(x.owner_id)||x.managed!==true)throw Error("invalid managed catalog");
    seen.add(x.owner_id);
    const out={owner_id:x.owner_id,managed:true};
    keys.forEach(k=>{
     const v=x[k];
     if(v===null){out[k]=null;return;}
     if((k==="walls"||k==="ceiling")?!Array.isArray(v):!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid section");
     if(k==="items"&&(!Array.isArray(v.items)||!Array.isArray(v.groups)))throw Error("invalid item catalog");
     out[k]=copy(v);
    });
    return out;
   });
   rows=checked;uid=id;activeClient=c;expiresAt=now()+maxAgeMs;managedUid=checked.length?id:null;ready=true;
   if(schedule&&cancel)expiryTimer=schedule(()=>{if(token===generation)invalidate();},maxAgeMs);
   if(onChange)onChange();return true;
  }catch(_){return false;}
 }
 // Revalidate a selection against the server immediately before applying it.
 async function select(kind,ownerId,match){
  if(typeof match!=="function"||!keys.includes(kind))return null;
  if(!(await refresh())||!usable())return null;
  const section=get(kind).find(row=>row.owner_id===ownerId);
  if(!section)return null;
  const value=match(section.data);
  return value==null?null:copy(value);
 }
 return Object.freeze({refresh,invalidate,snapshot,managed,get,select,ready:usable});
}

function sharedItem(row){
 if(!row||typeof row!=="object"||row.roomScoped===true||row.filmPickerManaged===true||Number(row.filmWidth)>0)return null;
 const id=String(row.id??""),name=typeof row.name==="string"?row.name.trim():"",unit=String(row.unit||"шт").trim();
 const price=typeof row.price==="number"||typeof row.price==="string"&&row.price.trim()!==""?Number(row.price):NaN;
 if(!id||id.length>160||!name||name.length>200||!unit||unit.length>20||!Number.isFinite(price)||price<0||price>100000000)return null;
 return {id,name,unit,price,groupId:String(row.groupId??"")};
}
function sharedRows(data){
 if(!data||!Array.isArray(data.items)||!Array.isArray(data.groups))return [];
 const counts=new Map();data.items.forEach(row=>{const id=String(row?.id??"");counts.set(id,(counts.get(id)||0)+1)});
 return data.items.map(sharedItem).filter(row=>row&&counts.get(row.id)===1).map(row=>{
  const group=data.groups.find(g=>g&&String(g.id)===row.groupId);
  return {...row,groupName:typeof group?.name==="string"?group.name.trim().slice(0,100):"Без групи"};
 });
}
function quantity(value){
 const raw=String(value??"").trim().replace(",",".");
 if(!/^\d+(?:\.\d{1,3})?$/.test(raw))return null;
 const n=Number(raw);return Number.isFinite(n)&&n>0&&n<=100000?n:null;
}
function snapshotItem(row,owner,qty,id,groupId){
 const item=sharedItem(row),n=quantity(qty);
 if(!item||n===null||!owner||!/^sc_[a-z0-9_]+$/i.test(id)||!/^sg_[a-z0-9_]+$/i.test(groupId))throw Error("Некоректна позиція");
 return {id,groupId,name:item.name,unit:item.unit,price:item.price,qty:n,icon:"📋",source:"",inputMode:"manual",manualQtyOverride:true,autoFilled:false,autoZero:false,roomScoped:true,roomScopedKind:"shared-item",sharedOwnerId:owner,sharedSourceId:item.id};
}
function installItems(root,store){
 const kind="shared-item";
 const user=()=>typeof _sbUser!=="undefined"?_sbUser:root._sbUser;
 const items=()=>typeof elemItems!=="undefined"?elemItems:root.elemItems;
 const groups=()=>typeof elemGroups!=="undefined"?elemGroups:root.elemGroups;
 const get=id=>document.getElementById(id);
 const openModal=()=>get("elementsModal");
 const writable=()=>!!user()?.id&&!!openModal()?.classList.contains("open")&&openModal()?.getAttribute("data-aceilv-readonly")!=="1"&&!root.A_CEIL_NOMENCLATURE_DENIED&&!root.__A·CEILReportRendering&&!root.__A·CEILSessionSwitching;
 const context=()=>JSON.stringify([user()?.id,typeof _activeObjectId!=="undefined"?_activeObjectId:null,root._activeRoomId||null,typeof _currentProjectId!=="undefined"?_currentProjectId:null,typeof _activeRoomIdx!=="undefined"?_activeRoomIdx:null]);
 const unique=prefix=>prefix+(root.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2)).replace(/-/g,"");
 const refresh=()=>{renderElemList();recalcElemTotal();updateElemBadge();saveState()};
 const isItem=row=>row?.roomScoped===true&&row.roomScopedKind===kind;
 let session=null;
 function close(){if(session){session.modal.remove();session=null;}}
 function current(x){return session===x&&x.modal.isConnected&&writable()&&x.context===context()&&x.items===items()&&x.groups===groups();}
 function node(tag,text,parent){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(parent)parent.appendChild(el);return el;}
 function btn(text,parent,action){const b=node("button",text,parent);b.type="button";b.style.cssText="padding:10px;margin:4px 0;min-height:40px";b.onclick=action;return b;}
 function clear(x){x.list.replaceChildren();x.rows=[];x.search.value="";}
 function render(x){
  x.list.replaceChildren();const q=x.search.value.trim().toLowerCase();
  const shown=x.rows.filter(r=>!q||(r.row.name+" "+r.row.groupName).toLowerCase().includes(q));
  if(!shown.length){node("p","Немає доступних позицій",x.list);return;}
  for(const r of shown){
   const line=node("div",null,x.list);line.style.cssText="display:grid;gap:4px;border-bottom:1px solid #ddd;padding:8px 0";
   node("small",r.row.groupName,line);
   const label=node("b",r.row.name+" · "+r.row.price+" грн/"+r.row.unit,line);
   const qty=node("input",null,line);qty.type="text";qty.inputMode="decimal";qty.value="1";qty.setAttribute("aria-label","Кількість "+r.row.name);
   btn("Додати в кошторис",line,async()=>{
    if(!current(x)||x.busy)return;
    const n=quantity(qty.value);if(n===null){x.status.textContent="Вкажіть додатну кількість";return;}
    x.busy=true;x.status.textContent="Перевірка актуальних прав і ціни…";
    try{
     const live=await store.select("items",r.owner,data=>sharedRows(data).find(row=>row.id===r.row.id));
     if(!current(x))return;
     if(!live){clear(x);x.status.textContent="Доступ закрито або позицію видалено.";return;}
     if(live.price!==r.row.price||live.name!==r.row.name||live.unit!==r.row.unit||live.groupId!==r.row.groupId||live.groupName!==r.row.groupName){
      x.rows=store.get("items").flatMap(sec=>sharedRows(sec.data).map(row=>({owner:sec.owner_id,row})));render(x);x.status.textContent="Каталог змінився. Перевірте нові дані та оберіть повторно.";return;
     }
     let group=x.groups.find(g=>g&&g.roomScoped===true&&g.roomScopedKind===kind&&g.sharedOwnerId===r.owner&&g.sharedSourceGroupId===live.groupId);
     if(!group){group={id:unique("sg_"),name:"Спільні · "+live.groupName,collapsed:false,roomScoped:true,roomScopedKind:kind,sharedOwnerId:r.owner,sharedSourceGroupId:live.groupId};}
     const snap=snapshotItem(live,r.owner,n,unique("sc_"),group.id);
     if(!x.groups.includes(group))x.groups.push(group);x.items.push(snap);
     close();refresh();
    }catch(e){if(current(x))x.status.textContent="Не вдалося додати позицію.";}
    finally{x.busy=false;}
   });
  }
 }
 async function load(x){
  if(!current(x)||x.busy)return;x.busy=true;clear(x);x.status.textContent="Завантаження…";
  try{const ok=await store.refresh();if(!current(x))return;
   if(!ok){x.status.textContent="Не вдалося підтвердити доступ. Перевірте інтернет.";return;}
   x.rows=store.get("items").flatMap(sec=>sharedRows(sec.data).map(row=>({owner:sec.owner_id,row})));render(x);x.status.textContent="Ціна фіксується у поточному кошторисі.";
  }finally{x.busy=false;}
 }
 function open(){
  if(!writable())return;close();
  const modal=node("div",null,document.body);modal.id="aceilSharedItemsModal";modal.className="modal-overlay open";modal.style.cssText="z-index:16000;display:flex;align-items:center;justify-content:center";
  const card=node("div",null,modal);card.className="modal";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");card.style.cssText="width:min(94vw,480px);max-height:85dvh;overflow:auto;padding:16px";
  node("h3","Спільна номенклатура",card);btn("Закрити",card,close);
  const status=node("p","",card),search=node("input",null,card);search.type="search";search.placeholder="Пошук позиції або групи";search.style.cssText="width:100%;font-size:16px";
  const list=node("div",null,card),x={modal,status,search,list,rows:[],busy:false,context:context(),items:items(),groups:groups()};session=x;
  btn("Оновити доступ",card,()=>load(x));search.oninput=()=>{if(current(x)&&!x.busy)render(x);};modal.onclick=e=>{if(e.target===modal)close();};
  load(x);
 }
 function edit(id,remove){
  if(!writable())return;
  const row=items().find(it=>isItem(it)&&String(it.id)===String(id));if(!row)return;
  if(remove){if(!root.confirm("Видалити позицію лише з цього кошторису?"))return;const at=items().indexOf(row);if(at<0)return;items().splice(at,1);const gi=groups().findIndex(g=>g?.id===row.groupId&&g.roomScopedKind===kind);if(gi>=0&&!items().some(it=>it?.groupId===row.groupId))groups().splice(gi,1);}
  else{const value=root.prompt("Кількість ("+row.unit+")",String(row.qty));if(value===null)return;const n=quantity(value);if(n===null){root.showToast?.("Вкажіть додатну кількість");return;}row.qty=n;}
  refresh();
 }
 root.ACEILSharedItems=Object.freeze({open,edit,isItem,close});
 root.addEventListener("aceil:managed-catalogs-changed",()=>{const x=session;if(x&&!x.busy){clear(x);x.status.textContent="Доступ потребує оновлення."; }});
 root.addEventListener("aceil:user-storage-changed",close);root.addEventListener("offline",close);
 document.addEventListener("visibilitychange",close);
 root.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
}


function filmSnapshot(entry,owner,id,groupId){
 if(!entry||typeof owner!=="string"||!owner||!/^sf_[a-z0-9_]+$/i.test(id)||!/^sfg_[a-z0-9_]+$/i.test(groupId)||!["mat","lak","satin","fabric"].includes(entry.texture)||!/^[MLS]\d{3}$/.test(entry.code)||!Array.isArray(entry.widths)||!entry.widths.length)throw Error("Некоректне полотно");
 const seen=new Set();
 const rows=entry.widths.map((w,i)=>{
  if(!Number.isFinite(w.nominal)||!Number.isFinite(w.max)||w.nominal<=0||w.max<w.nominal||w.max>30||!Number.isFinite(w.price)||w.price<0||w.price>100000000||seen.has(w.nominal))throw Error("Некоректні ширини");
  seen.add(w.nominal);
  return {id:id+"_"+i,groupId,name:entry.display+" "+w.nominal+"м",filmDisplayCode:entry.display,filmSeriesName:entry.seriesName,filmSwatch:entry.swatch,filmWidth:w.nominal,filmMaxWidth:w.max,qty:0,price:w.price,unit:"м²",icon:"svg:selected-film-roll",source:"",inputMode:"manual",manualQtyOverride:false,filmSelected:true,filmRoomSelected:true,colorCode:entry.code,colorTexture:entry.texture,seriesId:id,filmSeriesId:id,filmPickerManaged:true,filmWidthDefinition:false,roomScoped:true,roomScopedKind:"film-color",sharedFilmSnapshot:true,sharedOwnerId:owner,sharedSourceSeries:entry.sourceSeries,sharedSourceColor:entry.code};
 });
 return {rows,group:{id:groupId,name:"Плівка "+entry.seriesName+" · "+entry.display,collapsed:false,roomScoped:true,roomScopedKind:"film-color",filmSeriesId:id,filmCode:entry.code,sharedFilmSnapshot:true}};
}

if(typeof module==="object"&&module.exports)module.exports={create,sharedRows,snapshotItem,quantity,filmSnapshot};
else {
 root.ACEILManagedCatalogs=Object.freeze({create,filmSnapshot});
 const store=create({
  // Auth is declared with top-level let in the auth module, not reliably a window property.
  user:()=>typeof _sbUser!=='undefined'?_sbUser:(root._sbUser||null),
  client:()=>typeof _sb!=='undefined'?_sb:(root._sb||null),
  online:()=>navigator.onLine===true,
  schedule:(fn,ms)=>root.setTimeout(fn,ms),cancel:id=>root.clearTimeout(id),
  onChange:()=>root.dispatchEvent(new CustomEvent("aceil:managed-catalogs-changed"))
 });
 root.ACEILSharedListStore=store;
 installItems(root,store);
 root.addEventListener("aceil:user-storage-changed",store.invalidate);
 root.addEventListener("offline",store.invalidate);
 document.addEventListener("visibilitychange",store.invalidate);
}
})(typeof window==="undefined"?globalThis:window);
