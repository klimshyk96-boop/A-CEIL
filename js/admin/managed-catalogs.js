/* Volatile, read-only shared lists. Intentionally NOT connected to persistent
 * personal catalog writers. Wire to the final picker boundaries before release. */
(function(root){
"use strict";
function create({user,client,online,onChange,now=Date.now,maxAgeMs=10000,schedule=null,cancel=null}){
 const keys=["walls","ceiling","items","films"];
 let rows=[],uid=null,generation=0,ready=false,activeClient=null,expiresAt=0,managedUid=null,expiryTimer=null,modeUid=null,modeValue=null,modeGeneration=0;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const current=()=>user()?.id||null;
 function invalidate(){if(expiryTimer!==null&&cancel)cancel(expiryTimer);expiryTimer=null;generation++;rows=[];uid=null;ready=false;activeClient=null;expiresAt=0;if(managedUid!==current())managedUid=null;if(modeUid!==current()){modeUid=null;modeValue=null;modeGeneration++;}if(onChange)onChange();}
 function usable(){
  if(ready&&(uid!==current()||activeClient!==client()||!online()||now()>=expiresAt)){invalidate();return false;}
  return !!(ready&&uid&&uid===current()&&activeClient===client()&&online()&&now()<expiresAt);
 }
 function snapshot(){return usable()?copy(rows):[];}
 // A lost/expired connection must not restore legacy default lists for a known managed account.
 function mode(){return modeUid&&modeUid===current()?modeValue:null;}
 function managed(){return mode()===true||!!(managedUid&&managedUid===current());}
 function maySeedPersonalDefaults(){return !current()||online()&&mode()===false&&!managed();}
 async function refreshMode(){
  const id=current(),c=client(),token=++modeGeneration;
  if(!id||!c||!online())return false;
  try{const r=await c.rpc('aceil_get_catalog_mode');if(token!==modeGeneration||id!==current()||c!==client()||!online()||r.error||typeof r.data!=='boolean')return false;
   const changed=modeUid!==id||modeValue!==r.data;modeUid=id;modeValue=r.data;if(r.data)managedUid=id;else managedUid=null;if(changed&&onChange)onChange();return true;
  }catch(_){return false;}
 }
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
   rows=checked;uid=id;activeClient=c;expiresAt=now()+maxAgeMs;if(checked.length){managedUid=id;modeUid=id;modeValue=true;modeGeneration++;}ready=true;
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
 return Object.freeze({refresh,refreshMode,mode,maySeedPersonalDefaults,invalidate,snapshot,managed,get,select,ready:usable});
}


function ceilingRows(data){
 if(!Array.isArray(data))return [];
 const counts=new Map();data.forEach(x=>{if(x&&x.id!=null){const id=String(x.id);counts.set(id,(counts.get(id)||0)+1);}});
 return data.filter(x=>x&&typeof x.id==="string"&&x.id.length&&x.id.length<=160&&counts.get(x.id)===1&&typeof x.label==="string"&&x.label.trim()&&x.label.length<=200&&!/^(linear_|ceiling_bathroomCornice$)/.test(x.id)).map(x=>({id:x.id,label:x.label.trim(),icon:typeof x.icon==="string"&&x.icon.length<=12?x.icon:"◉",svgId:typeof x.svgId==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(x.svgId)?x.svgId:null}));
}
function ceilingSnapshot(entry,owner,id,xy){
 const row=ceilingRows([entry])[0];
 if(!row||typeof owner!=="string"||!owner||!/^scm_[a-z0-9_]+$/i.test(id)||!xy||!Number.isFinite(xy.x)||!Number.isFinite(xy.y)||!Number.isFinite(xy.coordX)||!Number.isFinite(xy.coordY)||!Number.isInteger(xy.baseIndex)||xy.baseIndex<0)throw Error("Некоректний елемент");
 // Namespace by owner and original definition; a mark is not a catalogue row.
 const hex=s=>Array.from(s,c=>c.codePointAt(0).toString(16).padStart(6,"0")).join("");
 const type="ce_shared_"+hex(owner)+"_"+hex(row.id);
 return {id,type,x:Math.round(xy.x),y:Math.round(xy.y),baseIndex:xy.baseIndex,coordX:Math.round(xy.coordX*10)/10,coordY:Math.round(xy.coordY*10)/10,label:row.label,icon:row.icon,svgId:row.svgId,sharedCeilingSnapshot:true,sharedOwnerId:owner,sharedSourceId:row.id};
}
function sharedAutoSource(row){
 const src=typeof row?.source==="string"?row.source.trim():"";
 if(src.length>300)return "";
 // Explicit supported sources only; never derive a binding by name.
 if(/^(main_profile|noinsert_profile|shadow_profile|floating_profile|white_insert|corners|noinsert_corners|shadow_corners|floating_corners|cornice_break|area|perimeter|ventilation|lineartrack:(fixtures|corners))$/.test(src)||/^(lighttype|walltype|walltypecolor|lineartype|ceilingcornice|ceilingcornicebreaks|ceilingcornicecorners):.+$/.test(src))return src;
 return "";
}
function historicalCeilingType(type,marks){const snap=(marks||[]).find(m=>m&&m.sharedCeilingSnapshot===true&&m.type===type);return snap?{id:type,label:snap.label,icon:snap.icon||"◉",svgId:snap.svgId,ceilingElement:true}:null;}
function sharedLightCount(row,marks){
 const id=String(row.sharedAutoSource||"").slice(10);
 return (Array.isArray(marks)?marks:[]).filter(m=>m&&m.sharedCeilingSnapshot===true&&m.sharedOwnerId===row.sharedOwnerId&&m.sharedSourceId===id).length;
}

function projectFilm(doc,builtinCatalogs,sharedDefaults,sharedSeries){
    if(!doc||doc.v!==1||!doc.custom||typeof doc.custom!=="object")return [];
    var data=doc.custom,colors=Array.isArray(data.colors)?data.colors:[],series=Array.isArray(data.series)?data.series:[],deleted=data.deleted||{},out=[];
    var validCode=c=>typeof c==="string"&&/^[MLS]\d{3}$/.test(c);
    var validId=id=>typeof id==="string"&&id.length>0&&id.length<=160;
    var safeText=(v,max)=>typeof v==="string"?v.trim().slice(0,max):"";
    var safeSwatch=v=>typeof v==="string"&&/^#[a-f0-9]{6}$/i.test(v)?v:null;
    var price=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=100000000?v:null;
    var isDeleted=(id,c)=>["s:"+id,"c:"+id+":"+c.code,c.cid?"k:"+c.cid:""].some(k=>k&&Object.prototype.hasOwnProperty.call(deleted,k)&&Number(deleted[k])>=Number(c.u||0));
    function append(meta,c,widths,display){
      if(!validCode(c.code)||!["mat","lak","satin","fabric"].includes(c.texture)||isDeleted(meta.id,c))return;
      var seen=new Set(),clean=[];
      for(var w of widths){
        var n=Number(w.nominal),m=Number(w.max),p=price(w.price);
        if(!Number.isFinite(n)||!Number.isFinite(m)||n<=0||m<n||m>30||p===null||seen.has(n))return;
        seen.add(n);clean.push({nominal:n,max:m,price:p});
      }
      if(!clean.length)return;
      out.push({sourceSeries:meta.id,manufacturer:safeText(meta.manufacturer,100)||safeText(meta.name,100),seriesName:safeText(meta.name,120),code:c.code,cid:safeText(c.cid,160),display:safeText(display,100)||c.code,colorName:safeText(c.colorName,120),texture:c.texture,swatch:safeSwatch(c.swatch),widths:clean.sort((a,b)=>a.nominal-b.nominal)});
    }
    sharedSeries.forEach(function(meta){
      var rates=(doc.pricing&&doc.pricing[meta.id]&&doc.pricing[meta.id].rates)||{};
      (builtinCatalogs[meta.id]||[]).forEach(function(base){
        var edits=colors.filter(c=>c&&c.builtin===true&&c.seriesId===meta.id&&c.code===base.code);
        if(edits.length>1)return;
        var edit=edits[0],c=Object.assign({},base,edit?{u:edit.u,cid:edit.cid,colorName:edit.colorName,swatch:edit.swatch}:{});
        var widths=Array.isArray(base.filmWidths)&&base.filmWidths.length?base.filmWidths:[{nominal:3.6,max:3.6,priceKey:"narrow"}].concat(base.wide510?[{nominal:5.1,max:5.6,priceKey:"wide"}]:[]);
        append(meta,c,widths.map(w=>({nominal:w.nominal,max:w.max,price:rates[base.texture]?.[w.priceKey]??sharedDefaults[meta.id]?.[base.texture]?.[w.priceKey]})),edit?.display||base.displayCode||base.code);
      });
    });
    series.forEach(function(meta){
      if(!meta||!validId(meta.id)||sharedSeries.some(s=>s.id===meta.id)||series.filter(s=>s&&s.id===meta.id).length!==1)return;
      colors.filter(c=>c&&c.builtin!==true&&c.seriesId===meta.id).forEach(function(c){
        if(!Array.isArray(c.widths)||colors.filter(x=>x&&x.builtin!==true&&x.seriesId===meta.id&&x.code===c.code).length!==1)return;
        append(meta,c,c.widths,c.display);
      });
    });
    return out;
}

function installFilmPicker(root,store){
 let sharedFilmSession=null,binding=null;
 function closeSharedFilms(){if(sharedFilmSession){sharedFilmSession.modal.remove();sharedFilmSession=null;}}
 function sharedFilmWritable(){return !!binding&&binding.writable()}
 function filmSelectionContext(){return binding.context()}
 function items(){return binding.items()}
 function groups(){return binding.groups()}
 function applySharedFilm(entry,owner){return binding.apply(entry,owner)}
 function labels(){return binding.labels()}
 function norm(v){return String(v||"").trim().toLowerCase()}
 function openSharedFilmCatalogs(){
 if(!sharedFilmWritable())return;closeSharedFilms();
 var project=root.ACEILProjectSharedFilm;
 function node(tag,label,parent){var e=document.createElement(tag);if(label!=null)e.textContent=label;if(parent)parent.appendChild(e);return e}
 function button(label,parent,fn){var b=node("button",label,parent);b.type="button";b.style.cssText="padding:10px;min-height:40px;margin:4px 0";b.onclick=fn;return b}
 var modal=node("div",null,document.body);modal.id="aceilSharedFilmsModal";modal.className="modal-overlay open";modal.style.cssText="z-index:17000;display:flex;align-items:center;justify-content:center";
 var card=node("div",null,modal);card.className="modal";card.style.cssText="width:min(94vw,480px);max-height:85dvh;overflow:auto;padding:16px";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");
 node("h3","Спільний каталог полотен",card);button("Закрити",card,closeSharedFilms);
 var status=node("p","",card),search=node("input",null,card);search.type="search";search.placeholder="Виробник, серія або колір";search.style.cssText="width:100%;font-size:16px";
 var list=node("div",null,card),x={modal,list,status,search,busy:false,rows:[],context:filmSelectionContext(),items:items(),groups:groups()};sharedFilmSession=x;
 function current(){return sharedFilmSession===x&&modal.isConnected&&sharedFilmWritable()&&x.context===filmSelectionContext()&&x.items===items()&&x.groups===groups();}
 function clear(){x.rows=[];list.replaceChildren();}
 function entries(){return store.get("films").flatMap(sec=>project(sec.data).map(row=>({owner:sec.owner_id,row})));}
 function render(){
  list.replaceChildren();var q=norm(search.value),filtered=x.rows.filter(r=>norm([r.row.manufacturer,r.row.seriesName,r.row.display,r.row.code,r.row.colorName].join(" ")).includes(q));
  if(!filtered.length){node("p","Немає доступних полотен",list);return}
  filtered.forEach(r=>{
   var line=node("div",null,list);line.style.cssText="border-bottom:1px solid #ddd;padding:8px 0;display:grid;gap:4px";
   node("small",r.row.manufacturer+" · "+r.row.seriesName,line);
   var label=node("b",r.row.display+" · "+(labels()[r.row.texture]||r.row.texture),line);
   if(r.row.swatch){var sample=node("span",null,line);sample.style.cssText="display:block;width:100%;height:22px;border:1px solid #bbb;border-radius:4px";sample.style.backgroundColor=r.row.swatch;}
   node("small",r.row.widths.map(w=>w.nominal+" м ("+w.max+" м) · "+w.price+" грн/м²").join(" | "),line);
   button("Обрати полотно",line,async()=>{
    if(!current()||x.busy)return;x.busy=true;status.textContent="Перевірка доступу та ціни…";
    try{
     var live=await store.select("films",r.owner,data=>project(data).find(row=>row.sourceSeries===r.row.sourceSeries&&row.code===r.row.code&&row.cid===r.row.cid));
     if(!current())return;
     if(!live){clear();status.textContent="Доступ закрито або полотно видалено.";return;}
     if(JSON.stringify(live)!==JSON.stringify(r.row)){x.rows=entries();render();status.textContent="Каталог змінився. Перевірте актуальні дані.";return;}
     applySharedFilm(live,r.owner);
    }catch(e){if(current())status.textContent="Не вдалося обрати полотно.";}
    finally{x.busy=false;}
   });
  });
 }
 async function load(){
  if(!current()||x.busy)return;x.busy=true;clear();status.textContent="Завантаження…";
  try{if(!store||!project||!await store.refresh()){if(current())status.textContent="Доступ не підтверджено.";return;}
   if(!current())return;x.rows=entries();render();status.textContent="Обране полотно та ціни зберігаються лише в кошторисі.";
  }finally{x.busy=false;}
 }
 button("Оновити доступ",card,load);search.oninput=()=>{if(current()&&!x.busy)render()};modal.onclick=e=>{if(e.target===modal)closeSharedFilms()};
 load();
}

 root.addEventListener("aceil:managed-catalogs-changed",function(){var x=sharedFilmSession;if(x&&!x.busy){x.rows=[];x.list.replaceChildren();x.status.textContent="Доступ потребує оновлення.";}});
 root.addEventListener("aceil:user-storage-changed",closeSharedFilms);root.addEventListener("offline",closeSharedFilms);document.addEventListener("visibilitychange",closeSharedFilms);root.addEventListener("keydown",e=>{if(e.key==="Escape")closeSharedFilms();});
 root.ACEILSharedFilmPicker=Object.freeze({open:function(deps){closeSharedFilms();binding=deps;openSharedFilmCatalogs();},close:closeSharedFilms});
}

function applyQuantity(it,{marks,compute,area,perimeter}){
 if(!it||it.manualQtyOverride===true||!it.sharedAutoSource)return false;
 const src=it.sharedAutoSource;let computed=null;
 try{
 if(src.indexOf("lighttype:")===0)computed={qty:sharedLightCount(it,marks()),unit:"шт"};
 else if(src==="area")computed={qty:area(),unit:"м²"};
 else if(src==="perimeter")computed={qty:perimeter(),unit:"м"};
 else computed=compute(src,{name:it.name,source:src,sourceVariant:it.sharedAutoVariant});
 }catch(_){return false}
 if(!computed||!Number.isFinite(Number(computed.qty))||Number(computed.qty)<0||computed.unit!==it.unit)return false;
 it.qty=Math.round(Number(computed.qty)*1000)/1000;it.autoFilled=true;it.autoZero=!(it.qty>0);return true;
}

function sharedItem(row){
 if(!row||typeof row!=="object"||row.roomScoped===true||row.filmPickerManaged===true||Number(row.filmWidth)>0)return null;
 const id=String(row.id??""),name=typeof row.name==="string"?row.name.trim():"",unit=String(row.unit||"шт").trim();
 const price=typeof row.price==="number"||typeof row.price==="string"&&row.price.trim()!==""?Number(row.price):NaN;
 if(!id||id.length>160||!name||name.length>200||!unit||unit.length>20||!Number.isFinite(price)||price<0||price>100000000)return null;
 return {id,name,unit,price,groupId:String(row.groupId??""),source:sharedAutoSource(row),sourceVariant:row.sourceVariant==="white"||row.sourceVariant==="black"?row.sourceVariant:""};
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
function snapshotItem(row,owner,qty,id,groupId,automatic=false){
 const item=sharedItem(row),src=automatic&&item?.source||"",n=src?0:quantity(qty);
 if(!item||n===null||!owner||!/^sc_[a-z0-9_]+$/i.test(id)||!/^sg_[a-z0-9_]+$/i.test(groupId))throw Error("Некоректна позиція");
 return {id,groupId,name:item.name,unit:item.unit,price:item.price,qty:n,icon:"📋",source:"",inputMode:"manual",manualQtyOverride:!src,autoFilled:false,autoZero:!!src,roomScoped:true,roomScopedKind:"shared-item",sharedOwnerId:owner,sharedSourceId:item.id,sharedAutoSource:src,sharedAutoVariant:item.sourceVariant};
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
   const automatic=node("input",null,line);automatic.type="checkbox";automatic.checked=!!r.row.source;automatic.disabled=!r.row.source;automatic.style.width="18px";automatic.setAttribute("aria-label","Автоматична кількість");
   const al=node("label",r.row.source?"Автоматична кількість":"Ручна кількість (немає підтримуваного джерела)",line);al.prepend(automatic);qty.disabled=automatic.checked;automatic.onchange=()=>{qty.disabled=automatic.checked};
   btn("Додати в кошторис",line,async()=>{
    if(!current(x)||x.busy)return;
    const auto=automatic.checked,n=auto?0:quantity(qty.value);if(n===null){x.status.textContent="Вкажіть додатну кількість";return;}
    x.busy=true;x.status.textContent="Перевірка актуальних прав і ціни…";
    try{
     const live=await store.select("items",r.owner,data=>sharedRows(data).find(row=>row.id===r.row.id));
     if(!current(x))return;
     if(!live){clear(x);x.status.textContent="Доступ закрито або позицію видалено.";return;}
     if(live.price!==r.row.price||live.name!==r.row.name||live.unit!==r.row.unit||live.groupId!==r.row.groupId||live.groupName!==r.row.groupName||live.source!==r.row.source||live.sourceVariant!==r.row.sourceVariant){
      x.rows=store.get("items").flatMap(sec=>sharedRows(sec.data).map(row=>({owner:sec.owner_id,row})));render(x);x.status.textContent="Каталог змінився. Перевірте нові дані та оберіть повторно.";return;
     }
     let group=x.groups.find(g=>g&&g.roomScoped===true&&g.roomScopedKind===kind&&g.sharedOwnerId===r.owner&&g.sharedSourceGroupId===live.groupId);
     if(!group){group={id:unique("sg_"),name:"Спільні · "+live.groupName,collapsed:false,roomScoped:true,roomScopedKind:kind,sharedOwnerId:r.owner,sharedSourceGroupId:live.groupId};}
     const snap=snapshotItem(live,r.owner,n,unique("sc_"),group.id,auto);
     if(!x.groups.includes(group))x.groups.push(group);x.items.push(snap);
     if(auto)root.rmUniversalAutoCountV319?.({noSave:true});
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
  else{const value=root.prompt("Кількість ("+row.unit+")",String(row.qty));if(value===null)return;const n=quantity(value);if(n===null){root.showToast?.("Вкажіть додатну кількість");return;}row.qty=n;row.manualQtyOverride=true;row.sharedAutoSource="";row.autoFilled=false;}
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

if(typeof module==="object"&&module.exports)module.exports={create,sharedRows,snapshotItem,quantity,filmSnapshot,ceilingRows,ceilingSnapshot,sharedLightCount,projectFilm,applyQuantity,historicalCeilingType};
else {
 root.ACEILManagedCatalogs=Object.freeze({create,filmSnapshot,ceilingRows,ceilingSnapshot,sharedLightCount,projectFilm,applyQuantity,historicalCeilingType});
 const store=create({
  // Auth is declared with top-level let in the auth module, not reliably a window property.
  user:()=>typeof _sbUser!=='undefined'?_sbUser:(root._sbUser||null),
  client:()=>typeof _sb!=='undefined'?_sb:(root._sb||null),
  online:()=>navigator.onLine===true,
  schedule:(fn,ms)=>root.setTimeout(fn,ms),cancel:id=>root.clearTimeout(id),
  onChange:()=>root.dispatchEvent(new CustomEvent("aceil:managed-catalogs-changed"))
 });
 root.ACEILSharedListStore=store;
 root.ACEILAllowPersonalDefaults=()=>{const uid=typeof _sbUser!=='undefined'?_sbUser?.id:root._sbUser?.id;if(!uid&&root.A_CEIL_UserStorage?.getUserId())return false;return store.maySeedPersonalDefaults();};
 installItems(root,store);
 installFilmPicker(root,store);
 root.addEventListener("aceil:user-storage-changed",store.invalidate);
 root.addEventListener("offline",store.invalidate);
 document.addEventListener("visibilitychange",store.invalidate);
}
})(typeof window==="undefined"?globalThis:window);
