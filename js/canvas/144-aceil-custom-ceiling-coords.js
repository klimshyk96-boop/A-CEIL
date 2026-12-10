
(function(){
"use strict";
if(window.__rmCustomCeilingCoordsV327)return;
window.__rmCustomCeilingCoordsV327=true;

function gid(id){return document.getElementById(id)}
function esc(v){return String(v==null?"":v).replace(/[&<>'"]/g,function(ch){return{"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[ch]})}
function marks(){
  try{if(typeof lightMarks!=="undefined"&&Array.isArray(lightMarks))return lightMarks}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  if(!Array.isArray(window.lightMarks))window.lightMarks=[];
  return window.lightMarks;
}
function types(){
  try{if(typeof lightTypes!=="undefined"&&Array.isArray(lightTypes))return lightTypes}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{var a=JSON.parse(localStorage.getItem("lightTypes_v1")||"[]");return Array.isArray(a)?a:[]}catch(_){return[]}
}
function typeObj(id){
  id=String(id||"");
  var a=types();
  for(var i=0;i<a.length;i++)if(String(a[i]&&a[i].id||"")===id)return a[i];
  return null;
}
function isExhaust(type){
  try{if(typeof window.rmIsExhaustLightType==="function")return !!window.rmIsExhaustLightType(type)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var t=typeObj(type)||{},s=(String(type||"")+" "+String(t.label||"")).toLowerCase();
  return /vent|exhaust|hood|витяж|вентиляц/.test(s);
}
function isCustomCeiling(type){
  var id=String(type||""),t=typeObj(type)||{};
  /* User-created items stay custom even if the visible name contains
     "витяжка", "люстра" or another reserved word. */
  if(id.indexOf("ce_")===0 || t.ceilingElement===true)return true;
  if(isExhaust(type))return false;
  if(id==="spot"||id==="chandelier")return false;
  return false;
}
function roomCenter(){
  try{
    if(Array.isArray(pts)&&pts.length>=3){
      var A=0,cx=0,cy=0;
      for(var i=0;i<pts.length;i++){
        var p=pts[i],q=pts[(i+1)%pts.length],f=p.x*q.y-q.x*p.y;
        A+=f;cx+=(p.x+q.x)*f;cy+=(p.y+q.y)*f;
      }
      A/=2;
      if(Math.abs(A)>.01)return{x:cx/(6*A),y:cy/(6*A)};
    }
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var c=gid("cv");
  return{x:(c&&c.width?c.width:800)/2,y:(c&&c.height?c.height:600)/2};
}
function baseOptions(selected){
  var html="";
  try{
    if(Array.isArray(pts)&&pts.length){
      html=pts.map(function(p,i){
        var n=typeof N==="function"?N(i):String.fromCharCode(65+i);
        return '<option value="'+i+'" '+(String(i)===String(selected)?"selected":"")+">"+esc(n)+'</option>';
      }).join("");
    }
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return html||'<option value="0">A</option>';
}
function draft(){
  var id=window.__rmCustomCeilingDraftV327;
  if(!id)return null;
  var a=marks();
  for(var i=0;i<a.length;i++)if(a[i]&&a[i].id===id)return a[i];
  return null;
}
function closeModalOnly(){
  var m=gid("lightEditModal");
  if(m)m.classList.remove("open");
}
window.rmCancelCustomCeilingDraftV327=function(){
  var d=draft(),a=marks();
  if(d){
    var i=a.indexOf(d);
    if(i>=0)a.splice(i,1);
  }
  window.__rmCustomCeilingDraftV327=null;
  try{selectedLightId=null}catch(_){window.selectedLightId=null}
  closeModalOnly();
  try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
};
window.rmApplyCustomCeilingDraftV327=function(){
  var d=draft();if(!d)return;
  var base=parseInt((gid("lightEditBase")||{}).value||"0",10)||0;
  var x=parseFloat((gid("lightEditX")||{}).value);
  var y=parseFloat((gid("lightEditY")||{}).value);
  if(!isFinite(x)||!isFinite(y)){
    try{if(typeof showToast==="function")showToast("Введіть X та Y")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    return;
  }
  try{
    var p=typeof lightCoordsToCanvas==="function"?lightCoordsToCanvas(x,y,base):null;
    if(p){d.x=Math.round(p.x);d.y=Math.round(p.y)}
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  d.baseIndex=base;
  d.coordX=Math.round(x*10)/10;
  d.coordY=Math.round(y*10)/10;
  delete d._draftCustomCeiling;
  window.__rmCustomCeilingDraftV327=null;
  window.__A·CEILCeilingOneShotV325=null;
  try{selectedLightId=null}catch(_){window.selectedLightId=null}
  closeModalOnly();
  try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof saveState==="function")saveState()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{
    var t=typeObj(d.type)||{};
    if(typeof showToast==="function")showToast("✓ "+String(t.label||"Елемент")+" додано");
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
};
function openDraftEditor(type){
  try{
    if(typeof closed!=="undefined"&&!closed && !(typeof circleMode!=="undefined"&&circleMode)){
      if(typeof showToast==="function")showToast("Спочатку замкніть контур");
      return false;
    }
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var t=typeObj(type)||{id:type,label:"Елемент стелі",icon:"◉"};
  var c=roomCenter();
  var m={
    id:"ce_draft_"+Date.now(),
    type:String(type),
    x:Math.round(c.x),y:Math.round(c.y),
    _draftCustomCeiling:true
  };
  try{m.baseIndex=typeof _nearestLightBaseIndex==="function"?_nearestLightBaseIndex(m.x,m.y):0}catch(_){m.baseIndex=0}
  try{if(typeof _updateLightCoords==="function")_updateLightCoords(m)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  if(!isFinite(Number(m.coordX)))m.coordX=0;
  if(!isFinite(Number(m.coordY)))m.coordY=0;
  marks().push(m);
  window.__rmCustomCeilingDraftV327=m.id;
  try{selectedLightId=m.id}catch(_){window.selectedLightId=m.id}
  try{lightMode=null}catch(_){window.lightMode=null}
  window.__A·CEILCeilingOneShotV325=null;

  var modal=gid("lightEditModal"),box=modal&&modal.querySelector(".modal");
  if(!modal||!box)return false;
  box.innerHTML=
    '<div class="rmle-head"><div><div class="rmle-title">'+esc(t.icon||"◉")+' Розташування '+esc(t.label||"елемента")+'</div>'+
    '<div class="rmle-sub">Точні координати елемента стелі</div></div></div>'+
    '<input id="lightEditType" type="hidden" value="'+esc(type)+'">'+
    '<label class="rmle-label">Від якої точки рахувати?</label>'+
    '<select id="lightEditBase" class="rmle-select" onchange="refreshLightEditCoordsFromBase&&refreshLightEditCoordsFromBase()">'+baseOptions(m.baseIndex)+'</select>'+
    '<label class="rmle-label">Координати, см</label>'+
    '<div class="rmle-grid2">'+
      '<input id="lightEditX" class="rmle-input" type="number" inputmode="decimal" placeholder="X" value="'+esc(m.coordX)+'">'+
      '<input id="lightEditY" class="rmle-input" type="number" inputmode="decimal" placeholder="Y" value="'+esc(m.coordY)+'">'+
    '</div>'+
    '<div class="light-hint-small">X — вздовж сторони від вибраної точки A/B/C, Y — всередину кімнати.</div>'+
    '<div class="rmle-footer">'+
      '<button type="button" class="rmle-cancel" onclick="rmCancelCustomCeilingDraftV327()">Відміна</button>'+
      '<button type="button" class="rmle-ok" onclick="rmApplyCustomCeilingDraftV327()">✓ Застосувати</button>'+
    '</div>';
  modal.classList.add("open");
  try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  setTimeout(function(){var x=gid("lightEditX");if(x){x.focus();x.select()}},70);
  return true;
}


var sharedSession=null;
function closeShared(){if(sharedSession){sharedSession.modal.remove();sharedSession=null;}}
function sharedContext(){
 var u=typeof _sbUser!=="undefined"?_sbUser:window._sbUser;
 return JSON.stringify([u?.id,typeof _activeObjectId!=="undefined"?_activeObjectId:null,window._activeRoomId||null,typeof _currentProjectId!=="undefined"?_currentProjectId:null,typeof _activeRoomIdx!=="undefined"?_activeRoomIdx:null]);
}
function sharedWritable(){
 var u=typeof _sbUser!=="undefined"?_sbUser:window._sbUser;
 return !!u?.id&&!window.A_CEIL_NOMENCLATURE_DENIED&&!window.__A·CEILReportRendering&&!window.__A·CEILSessionSwitching&&((typeof closed!=="undefined"&&closed)||(typeof circleMode!=="undefined"&&circleMode));
}
window.ACEILOpenSharedCeiling=function(){
 if(!sharedWritable()){window.showToast?.("Спочатку замкніть контур та увійдіть в акаунт");return;}
 closeShared();
 var store=window.ACEILSharedListStore,api=window.ACEILManagedCatalogs;
 if(!store||!api)return;
 function node(tag,label,parent){var el=document.createElement(tag);if(label!=null)el.textContent=label;if(parent)parent.appendChild(el);return el;}
 function btn(label,parent,fn){var el=node("button",label,parent);el.type="button";el.style.cssText="padding:10px;margin:4px 0;min-height:40px";el.onclick=fn;return el;}
 var modal=node("div",null,document.body);modal.id="aceilSharedCeilingModal";modal.className="modal-overlay open";modal.style.cssText="z-index:17000;display:flex;align-items:center;justify-content:center";
 var card=node("div",null,modal);card.className="modal";card.style.cssText="width:min(94vw,480px);max-height:85dvh;overflow:auto;padding:16px";card.setAttribute("role","dialog");card.setAttribute("aria-modal","true");
 node("h3","Спільні елементи стелі",card);btn("Закрити",card,closeShared);
 var status=node("p","",card),search=node("input",null,card);search.type="search";search.placeholder="Пошук елемента";search.style.cssText="width:100%;font-size:16px";
 var list=node("div",null,card),x={modal,status,search,list,busy:false,rows:[],context:sharedContext(),marks:marks(),points:typeof pts!=="undefined"?pts:null};sharedSession=x;
 function current(){return sharedSession===x&&modal.isConnected&&sharedWritable()&&x.context===sharedContext()&&x.marks===marks()&&x.points===(typeof pts!=="undefined"?pts:null);}
 function clear(){x.rows=[];list.replaceChildren();}
 function entries(){return store.get("ceiling").flatMap(sec=>api.ceilingRows(sec.data).map(row=>({owner:sec.owner_id,row})));}
 function coordinates(r){
  if(!current()||x.busy)return;
  list.replaceChildren();node("b",r.row.label,list);
  var base=node("select",null,list);base.innerHTML=baseOptions(0);base.style.cssText="width:100%;padding:10px";
  var center=roomCenter(),temp={x:center.x,y:center.y,baseIndex:0};
  if(typeof _updateLightCoords==="function")_updateLightCoords(temp);
  function input(label,val){var lab=node("label",label,list),i=node("input",null,lab);i.type="number";i.inputMode="decimal";i.step="0.1";i.value=String(Number(val)||0);i.style.cssText="display:block;width:100%;padding:10px;margin:5px 0";return i;}
  var cx=input("X, см",temp.coordX),cy=input("Y, см",temp.coordY);
  btn("Назад",list,render);
  btn("Застосувати",list,async()=>{
   if(!current()||x.busy)return;
   var a=Number(cx.value),b=Number(cy.value),bi=Number(base.value);
   if(!cx.value.trim()||!cy.value.trim()||!Number.isFinite(a)||!Number.isFinite(b)||!Number.isInteger(bi)||bi<0||!x.points?.[bi]){status.textContent="Вкажіть коректні координати.";return;}
   x.busy=true;status.textContent="Перевірка доступу…";
   try{
    var live=await store.select("ceiling",r.owner,data=>api.ceilingRows(data).find(row=>row.id===r.row.id));
    if(!current())return;
    if(!live){clear();status.textContent="Доступ закрито або елемент видалено.";return;}
    if(JSON.stringify(live)!==JSON.stringify(r.row)){x.rows=entries();render();status.textContent="Елемент змінено. Оберіть повторно.";return;}
    var point=typeof lightCoordsToCanvas==="function"?lightCoordsToCanvas(a,b,bi):null;
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)){status.textContent="Не вдалося визначити розташування.";return;}
    var id="scm_"+(window.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2)).replace(/-/g,"");
    var mark=api.ceilingSnapshot(live,r.owner,id,{x:point.x,y:point.y,baseIndex:bi,coordX:a,coordY:b});
    x.marks.push(mark);closeShared();window.closeRmLightStart?.();
    if(typeof syncLightMarksToElems==="function")syncLightMarksToElems();
    window.rmUniversalAutoCountV319?.({noSave:true});
    if(typeof updateLightBadge==="function")updateLightBadge();
    if(typeof saveState==="function")saveState();
    if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw();
    window.showToast?.("✓ "+mark.label+" додано");
   }catch(e){if(current())status.textContent="Не вдалося додати елемент.";}
   finally{x.busy=false;}
  });
 }
 function render(){
  list.replaceChildren();var q=search.value.trim().toLowerCase(),shown=x.rows.filter(r=>r.row.label.toLowerCase().includes(q));
  if(!shown.length){node("p","Немає доступних елементів",list);return;}
  shown.forEach(r=>{var b=btn(r.row.icon+" "+r.row.label,list,()=>coordinates(r));b.style.display="block";b.style.width="100%";});
 }
 async function load(){
  if(!current()||x.busy)return;x.busy=true;clear();status.textContent="Завантаження…";
  try{if(!await store.refresh()){if(current())status.textContent="Доступ не підтверджено.";return;}
   if(!current())return;x.rows=entries();render();status.textContent="Заготовки не копіюються в особистий список.";
  }finally{x.busy=false;}
 }
 btn("Оновити доступ",card,load);search.oninput=()=>{if(current()&&!x.busy)render();};modal.onclick=e=>{if(e.target===modal)closeShared();};load();
};
window.addEventListener("aceil:managed-catalogs-changed",()=>{var x=sharedSession;if(x&&!x.busy){x.rows=[];x.list.replaceChildren();x.status.textContent="Доступ потребує оновлення.";}});
window.addEventListener("aceil:user-storage-changed",closeShared);window.addEventListener("offline",closeShared);
document.addEventListener("visibilitychange",closeShared);window.addEventListener("keydown",e=>{if(e.key==="Escape")closeShared();});

/* Перехоплюємо тільки кастомні елементи стелі.
   Споти, люстра і витяжка продовжують працювати своїми чинними механізмами. */
var prevSet=window.setLightMode;
window.setLightMode=function(type){
  if(isCustomCeiling(type)){
    return openDraftEditor(type);
  }
  if(typeof prevSet==="function")return prevSet.apply(this,arguments);
  try{lightMode=type}catch(_){window.lightMode=type}
};
try{setLightMode=window.setLightMode}catch(_){window.__diagSilent&&window.__diagSilent(_)}

/* Закриття через загальний closeModal не повинно залишати чернетку. */
var prevClose=window.closeModal;
window.closeModal=function(id){
  if(id==="lightEditModal"&&draft()){
    window.rmCancelCustomCeilingDraftV327();
    return;
  }
  if(typeof prevClose==="function")return prevClose.apply(this,arguments);
  var m=gid(id);if(m)m.classList.remove("open");
};
})();
