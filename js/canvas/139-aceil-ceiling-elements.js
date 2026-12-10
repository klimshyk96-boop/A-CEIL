
(function(){
"use strict";
if(window.__rmCeilingElementsV318)return;
window.__rmCeilingElementsV318=true;
function gid(x){return document.getElementById(x)}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(ch){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]})}
function types(){
  try{if(typeof lightTypes!=="undefined"&&Array.isArray(lightTypes))return lightTypes.slice()}catch(_){}
  try{if(Array.isArray(window.lightTypes))return window.lightTypes.slice()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{var a=JSON.parse(localStorage.getItem("lightTypes_v1")||"[]");return Array.isArray(a)?a:[]}catch(_){return[]}
}
function typeIsVent(t){var s=(String(t&&t.id||"")+" "+String(t&&t.label||"")).toLowerCase();return /vent|exhaust|hood|витяж|вентил/.test(s)}
function typeIsCustom(t){
  var id=String(t&&t.id||"").toLowerCase();
  return !!(t&&t.ceilingElement)||id.indexOf("ce_")===0;
}
/* A custom element may legitimately contain words such as "витяжка" or
   "люстра". Only built-in ids are system cards; labels must not hide it. */
function typeIsSystem(t){
  var id=String(t&&t.id||"").toLowerCase();
  if(typeIsCustom(t))return false;
  return id==="spot"||id==="double_spot"||id==="chandelier"||id==="vent"||id==="exhaust"||id==="hood";
}
function findVent(){
  var a=types(),i;
  for(i=0;i<a.length;i++)if(!typeIsCustom(a[i])&&String(a[i]&&a[i].id||"").toLowerCase()==="vent")return a[i];
  for(i=0;i<a.length;i++)if(!typeIsCustom(a[i])&&typeIsVent(a[i]))return a[i];
  return null;
}
function setMode(id){
  try{
    var lm=(typeof lightMarks!=="undefined"&&Array.isArray(lightMarks))?lightMarks:(Array.isArray(window.lightMarks)?window.lightMarks:[]);
    window.__A·CEILCeilingOneShotV325={
      type:String(id),
      before:lm.filter(function(m){return m&&String(m.type)===String(id)}).length
    };
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var ok=false;
  try{
    if(typeof window.setLightMode==="function"){
      window.setLightMode(id);
      ok=true;
    }
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  if(!ok){
    try{lightMode=id;ok=true}catch(_){window.lightMode=id;ok=true}
    try{if(typeof closeLightMenu==="function")closeLightMenu()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    try{if(typeof draw==="function")draw()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }
  try{
    var a=types(),t=a.find(function(x){return String(x&&x.id||"")===String(id)});
    if(typeof showToast==="function")showToast("Тапніть на кресленні, щоб поставити: "+String(t&&t.label||"елемент"));
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return ok;
}
function closeMain(){try{if(typeof window.closeRmLightStart==="function")window.closeRmLightStart()}catch(_){window.__diagSilent&&window.__diagSilent(_)}}
var editMode=false;
var menuNames={linear_lightLine:{label:"Світлові лінії",icon:"━"},linear_surfaceTrack:{label:"Накладний шинопровід",icon:"▭"},linear_recessedTrack:{label:"Вмонтований шинопровід",icon:"▰"},linear_magneticTrack:{label:"Магнітний шинопровід",icon:"▭"},ceiling_bathroomCornice:{label:"Карниз ванної",icon:"⌜"}};
function isNamedGeometry(id){return Object.prototype.hasOwnProperty.call(menuNames,String(id||""));}
function saveNames(arr){
  try{lightTypes=arr;}catch(_){}
  window.lightTypes=arr;
  try{localStorage.setItem("lightTypes_v1",JSON.stringify(arr));}catch(_){}
  try{if(typeof saveState==="function")saveState();}catch(_){}
}
function ensureNames(){
  if(window.ACEILAllowPersonalDefaults&&!window.ACEILAllowPersonalDefaults())return;
  var all=types(),changed=false;
  Object.keys(menuNames).forEach(function(id){if(!all.some(function(t){return t&&t.id===id;})){all.push(Object.assign({id:id},menuNames[id]));changed=true;}});
  if(changed)saveNames(all);
}
window.ceilingElementMenuName=function(id){var found=types().find(function(t){return t&&t.id===id;});return found&&found.label||(menuNames[id]||{}).label||"";};
window.rmCeRenameGeometryV318=function(id){
  if(!isNamedGeometry(id))return;
  var all=types(),item=all.find(function(t){return t&&t.id===id;});if(!item)return;
  var name=prompt("Нова назва елемента:",item.label);if(!name||!name.trim())return;
  item.label=name.trim();saveNames(all);render();
};
function geometryCard(id,action,icon,color){
  var label=window.ceilingElementMenuName(id);
  return '<div class="rm-ce-custom-wrap"><button type="button" class="rm-ce-card" onclick="'+action+'"><span class="rm-ce-icon" style="color:'+color+'">'+icon+'</span><span><b>'+esc(label)+'</b><small>готові фігури або малювання</small></span></button>'
    +'<button type="button" class="rm-ce-delete" onclick="event.stopPropagation();rmCeRenameGeometryV318(\''+id+'\')" aria-label="Змінити назву" title="Змінити назву">✎</button></div>';
}
function customCards(){
  return types().filter(function(t){return t&&!isNamedGeometry(t.id)&&!typeIsSystem(t)&&String(t.label||"").trim()}).map(function(t){
    return '<div class="rm-ce-custom-wrap">'
      +'<button type="button" class="rm-ce-card" data-custom-ce="'+esc(t.id)+'" onclick="rmCeUseCustomV318(this.getAttribute(\'data-custom-ce\'))">'
      +'<span class="rm-ce-icon">'+esc(t.icon||"◉")+'</span><span><b>'+esc(t.label)+'</b><small>розмістити на плані</small></span></button>'
      +'<button type="button" class="rm-ce-delete" data-delete-ce="'+esc(t.id)+'" onclick="event.stopPropagation();rmCeDeleteCustomV318(this.getAttribute(\'data-delete-ce\'))" aria-label="Видалити '+esc(t.label)+'" title="Видалити">🗑</button>'
      +'</div>';
  }).join("");
}
function render(){
  var card=gid("rmLightStartModal")&&gid("rmLightStartModal").querySelector(".modal");if(!card)return;
  ensureNames();
  var vent=findVent(), ventBtn=vent
    ?'<button type="button" class="rm-ce-card" onclick="rmCeVentV318()"><span class="rm-ce-icon">◯</span><span><b>Витяжка</b><small>розташування + кількість</small></span></button>'
    :"";
  var custom=customCards();
  var editBtn=true
    ?'<button type="button" class="rm-ce-edit-toggle'+(editMode?" on":"")+'" onclick="rmCeToggleEditV318()" aria-label="Редагувати список" title="Редагувати список">✎</button>'
    :"";
  card.innerHTML=
    '<div class="rm-ce-head"><div><div class="rm-ce-title">Елементи стелі</div><div class="rm-ce-sub">Розміщення елементів і автоматичний прорахунок</div></div>'
    +'<div class="rm-ce-head-actions">'+editBtn+'<button type="button" class="rm-ce-close" onclick="closeRmLightStart()">×</button></div></div>'
    +'<div class="rm-ce-grid'+(editMode?" rm-ce-edit-mode":"")+'">'
    +'<button type="button" class="rm-ce-card primary wide" data-flp="1" onclick="rmOpenLinearLightingV317()"><span class="rm-ce-icon">━</span><span><b>Лінійне освітлення</b><small>Світлові лінії та шинопроводи</small></span></button>'
    +'<button type="button" class="rm-ce-card" onclick="rmStartChandelier()"><span class="rm-ce-icon">✶</span><span><b>Люстра</b><small>центр або ручне розташування</small></span></button>'
    +'<button type="button" class="rm-ce-card" onclick="rmStartSpotFlow()"><span class="rm-ce-icon">⊙</span><span><b>Точковий світильник</b><small>один / ряд / сітка</small></span></button>'
    +'<button type="button" class="rm-ce-card" onclick="rmStartDoubleSpotV1()"><span class="rm-ce-icon" style="letter-spacing:-3px">⊙⊙</span><span><b>Подвійний точковий світильник</b><small>горизонтально / вертикально</small></span></button>'
    +ventBtn
    +custom
    +'<button type="button" class="rm-ce-card wide" onclick="window.ACEILOpenSharedCeiling?.()"><span class="rm-ce-icon">＋</span><span><b>Спільні елементи стелі</b><small>Доступні за дозволом власника</small></span></button>'
    +'</div>'
    +'<button type="button" class="rm-ce-new" onclick="rmOpenNewCeilingElementV318()">＋ Новий елемент</button>';
  var lightName=card.querySelector("[data-flp] b");if(lightName)lightName.textContent="Лінійне освітлення";
  var api=window.A·CEIL&&window.A·CEIL.i18n;
  if(api)api.translatePage(card);
}
window.rmCeToggleEditV318=function(){editMode=!editMode;render()};
window.rmRenderCeilingElementsV318=render;
window.rmCeUseCustomV318=function(id){closeMain();setMode(id)};
window.rmCeDeleteCustomV318=function(id){
  id=String(id||"");
  var all=types(),target=all.find(function(t){return t&&String(t.id)===id});
  if(!target||typeIsSystem(target))return;
  var marks=[];
  try{marks=(typeof lightMarks!=="undefined"&&Array.isArray(lightMarks))?lightMarks:(Array.isArray(window.lightMarks)?window.lightMarks:[])}catch(_){marks=Array.isArray(window.lightMarks)?window.lightMarks:[]}
  var placed=marks.filter(function(m){return m&&String(m.type)===id}).length;
  var question='Видалити «'+String(target.label||"Елемент")+'» зі списку?';
  if(placed)question+=' Також буде видалено з плану: '+placed+' шт.';
  if(typeof confirm==="function"&&!confirm(question))return;
  // Remember explicit removals so catalog recovery cannot resurrect them.
  try{
    var prefs=JSON.parse(localStorage.getItem("aceil_ce_catalog_prefs_v2")||"{}");
    prefs.deleted=Array.isArray(prefs.deleted)?prefs.deleted:[];
    if(prefs.deleted.indexOf(id)<0)prefs.deleted.push(id);
    localStorage.setItem("aceil_ce_catalog_prefs_v2",JSON.stringify(prefs));
  }catch(_){}
  var next=all.filter(function(t){return !t||String(t.id)!==id});
  try{localStorage.setItem("lightTypes_v1",JSON.stringify(next))}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{window.lightTypes=next;lightTypes=next}catch(_){window.lightTypes=next}
  for(var i=marks.length-1;i>=0;i--)if(marks[i]&&String(marks[i].type)===id)marks.splice(i,1);
  try{
    var items=(typeof elemItems!=="undefined"&&Array.isArray(elemItems))?elemItems:(Array.isArray(window.elemItems)?window.elemItems:[]);
    items.forEach(function(it){
      if(it&&String(it.source||"")==="lighttype:"+id){
        it.source="";it.sourceLightType=null;
        if(it.autoFilled){it.qty=0;it.autoFilled=false;it.autoZero=true}
      }
    });
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof lightMode!=="undefined"&&String(lightMode)===id)lightMode=null}catch(_){window.lightMode=null}
  try{if(typeof renderLightTypeRowsV2==="function")renderLightTypeRowsV2()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof renderElemList==="function")renderElemList()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof saveState==="function")saveState()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  render();
  try{if(typeof showToast==="function")showToast("✓ "+String(target.label||"Елемент")+" видалено")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return true;
};

/* Built-in double spot: one placed mark = one nomenclature item. */
function ensureDoubleSpotType(){
  var arr=types(),idx=arr.findIndex(function(t){return t&&String(t.id)==="double_spot"});
  if(idx<0&&(!window.ACEILAllowPersonalDefaults||window.ACEILAllowPersonalDefaults())){
    var spotIdx=arr.findIndex(function(t){return t&&String(t.id)==="spot"});
    var item={id:"double_spot",label:"Подвійний точковий світильник",icon:"⊙⊙",ceilingElement:false,builtIn:true};
    arr.splice(spotIdx>=0?spotIdx+1:0,0,item);
    try{localStorage.setItem("lightTypes_v1",JSON.stringify(arr))}catch(_){}
    try{window.lightTypes=arr;lightTypes=arr}catch(_){window.lightTypes=arr}
  }
  return arr.find(function(t){return t&&String(t.id)==="double_spot"});
}
window.rmStartDoubleSpotV1=function(){
  ensureDoubleSpotType();
  closeMain();
  var old=document.getElementById("rmDoubleSpotOrientationV1");if(old)old.remove();
  var m=document.createElement("div");m.id="rmDoubleSpotOrientationV1";m.className="modal-overlay open";
  m.innerHTML='<div class="modal rm-double-orient-modal"><div class="rm-ce-head rm-double-orient-head"><div><div class="rm-ce-title">Положення світильника</div></div><button type="button" class="rm-ce-close" onclick="this.closest(\'.modal-overlay\').remove()">×</button></div><div class="rm-double-orient-grid"><button type="button" class="rm-double-orient-btn" aria-label="Горизонтально" title="Горизонтально" onclick="rmUseDoubleSpotV1(\'horizontal\')"><span class="rm-double-icon horizontal"><i></i><i></i></span></button><button type="button" class="rm-double-orient-btn" aria-label="Вертикально" title="Вертикально" onclick="rmUseDoubleSpotV1(\'vertical\')"><span class="rm-double-icon vertical"><i></i><i></i></span></button></div></div>';
  document.body.appendChild(m);
};
window.rmUseDoubleSpotV1=function(orientation){
  window.__aceilDoubleSpotOrientation=orientation==="vertical"?"vertical":"horizontal";
  var m=document.getElementById("rmDoubleSpotOrientationV1");if(m)m.remove();
  window.__aceilLightPlacementType="double_spot";
  try{if(typeof openLightFlowModal==="function")openLightFlowModal();else setMode("double_spot")}catch(_){setMode("double_spot")}
};
/* Generic placement creates the mark. Stamp the chosen orientation onto that new mark. */
document.addEventListener("pointerup",function(){
  var orientation=window.__aceilDoubleSpotOrientation;if(!orientation)return;
  setTimeout(function(){
    try{
      var marks=(typeof lightMarks!=="undefined"&&Array.isArray(lightMarks))?lightMarks:(window.lightMarks||[]);
      for(var i=marks.length-1;i>=0;i--){var mk=marks[i];if(mk&&String(mk.type)==="double_spot"&&!mk.orientation){mk.orientation=orientation;break}}
      if(typeof saveState==="function")saveState();
      if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw();
    }catch(_){}
  },0);
},true);
ensureDoubleSpotType();

var hostClick=gid("rmLightStartModal");
if(hostClick)hostClick.addEventListener("click",function(e){
  var b=e.target&&e.target.closest?e.target.closest("[data-custom-ce]"):null;
  if(b&&b.getAttribute("onclick")==null){
    e.preventDefault();
    window.rmCeUseCustomV318(b.getAttribute("data-custom-ce"));
  }
});
window.rmCeVentV318=function(){var t=findVent();if(t){closeMain();setMode(t.id)}};
window.rmCeTrackV318=function(){
  closeMain();
  try{
    if(typeof window.rmOpenLinearElement==="function")window.rmOpenLinearElement();
    if(typeof window.leChooseType==="function")window.leChooseType("magneticTrack");
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
};
window.rmCeSurfaceTrackV318=function(){closeMain();if(typeof window.rmOpenLinearElement==="function")window.rmOpenLinearElement();if(typeof window.leChooseType==="function")window.leChooseType("surfaceTrack");};
window.rmCeRecessedTrackV318=function(){
  closeMain();
  try{
    if(typeof window.rmOpenLinearElement==="function")window.rmOpenLinearElement();
    if(typeof window.leChooseType==="function")window.leChooseType("recessedTrack");
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
};
window.rmOpenNewCeilingElementV318=function(){
  closeMain();
  var m=gid("rmNewCeilingElementV318");if(!m)return;
  gid("rmNceNameV318").value="";
  gid("rmNceIconV318").value="◉";
  m.classList.add("open");m.setAttribute("aria-hidden","false");
  setTimeout(function(){try{gid("rmNceNameV318").focus()}catch(_){window.__diagSilent&&window.__diagSilent(_)}},80);
};
window.rmCloseNewCeilingElementV318=function(){
  var m=gid("rmNewCeilingElementV318");if(m){m.classList.remove("open");m.setAttribute("aria-hidden","true")}
};
window.rmNceIconV318=function(v){var e=gid("rmNceIconV318");if(e)e.value=v};
window.rmSaveNewCeilingElementV318=function(){
  var name=String(gid("rmNceNameV318")&&gid("rmNceNameV318").value||"").trim();
  var icon=String(gid("rmNceIconV318")&&gid("rmNceIconV318").value||"◉").trim().slice(0,3)||"◉";
  if(!name){try{if(typeof showToast==="function")showToast("Введіть назву елемента")}catch(_){window.__diagSilent&&window.__diagSilent(_)};return}
  var arr=types();
  var same=arr.find(function(t){return t&&typeIsCustom(t)&&String(t.label||"").trim().toLowerCase()===name.toLowerCase()});
  if(same){
    window.rmCloseNewCeilingElementV318();
    setMode(same.id);
    try{if(typeof showToast==="function")showToast("Такий елемент уже є — оберіть місце на плані")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    return;
  }
  var id="ce_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,6);
  arr.push({id:id,label:name,icon:icon,ceilingElement:true});
  try{localStorage.setItem("lightTypes_v1",JSON.stringify(arr))}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{window.lightTypes=arr;lightTypes=arr}catch(_){window.lightTypes=arr}
  try{if(typeof renderLightTypeRowsV2==="function")renderLightTypeRowsV2()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  /* Persist the newly-created type immediately; placement is a separate step. */
  try{if(typeof saveState==="function")saveState()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  window.rmCloseNewCeilingElementV318();
  setMode(id);
  try{if(typeof showToast==="function")showToast("✓ "+name+": вкажіть розташування на плані")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
};
var newModal=gid("rmNewCeilingElementV318");
if(newModal)newModal.addEventListener("click",function(e){if(e.target===newModal)window.rmCloseNewCeilingElementV318()});

/* Final wrapper: every opening of the old Light button now shows Ceiling Elements. */
var prevOpen=window.openRmLightStart;
window.openRmLightStart=function(){
  var r;
  try{if(typeof prevOpen==="function")r=prevOpen.apply(this,arguments)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  editMode=false;
  render();
  var m=gid("rmLightStartModal");if(m)m.classList.add("open");
  return r;
};
try{openRmLightStart=window.openRmLightStart}catch(_){window.__diagSilent&&window.__diagSilent(_)}

/* Keep the old v3.17 observer satisfied: our linear-lighting tile owns data-flp and the correct label. */
var host=gid("rmLightStartModal");
if(host){
  try{new MutationObserver(function(){
    var card=host.querySelector(".modal");
    if(!card)return;
    // Translation changes text, not ownership of this layout.
    if(!card.querySelector(".rm-ce-grid"))render();
  }).observe(host,{childList:true,subtree:true})}catch(_){window.__diagSilent&&window.__diagSilent(_)}
}
setTimeout(render,120);
})();
