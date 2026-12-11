/* Custom lighting (Stage A): placement on the drawing, drawing of photos at real
   scale, replace one or all of a group, rail binding, temperature switch.
   Uses the existing lightMarks pipeline; the only hook in the base code is one
   line at the start of drawLightMarks (calls ACEILCustomLightDraw). */
(function(){
"use strict";
if(window.__aceilCustomLightingPlaceV1)return;
window.__aceilCustomLightingPlaceV1=true;

var Core=window.ACEILCustomLightingCore;
if(!Core||!window.ACEILCustomLightLibrary)return;


(function injectPlaceStyle(){
  if(document.getElementById("clStylePlaceV1"))return;
  var st=document.createElement("style");st.id="clStylePlaceV1";
  st.textContent=
   ".cl-place-hint{position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));z-index:13600;display:flex;gap:8px;align-items:center;justify-content:space-between;background:#0f172a;color:#fff;border-radius:14px;padding:9px 12px;font-size:13px;font-weight:700}"+
   ".cl-place-hint button{min-height:36px;border-radius:10px;border:0;background:#334155;color:#fff;font-weight:800;padding:6px 10px}"+
   ".cl-panel{display:none;position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));z-index:13400;background:#fff;color:#0f172a;border-radius:18px;padding:10px;box-shadow:0 8px 24px rgba(15,23,42,.25)}"+
   ".cl-panel.open{display:block}"+
   ".cl-panel-title{font-size:13px;font-weight:900;margin-bottom:8px}"+
   ".cl-panel-row{display:grid;grid-template-columns:1fr 1fr;gap:6px}"+
   ".cl-panel-row button{min-height:40px;border-radius:12px;border:1px solid #dbe2ea;background:#f8fafc;font-weight:800;font-size:13px;color:#172033}"+
   ".cl-panel-row button.danger{color:#be123c;background:#fff1f2;border-color:#fecdd3}"+
   ".modal-overlay#clLibrary{display:none;position:fixed;inset:0;z-index:13500;background:rgba(15,23,42,.45);align-items:flex-end;justify-content:center;padding:10px}"+
   "#clLibrary.open{display:flex}"+
   ".cl-lib{display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow:auto;margin:8px 0}"+
   ".cl-lib-row{display:grid;grid-template-columns:56px 1fr auto;gap:8px;align-items:center;border:1px solid #e2e8f0;border-radius:14px;padding:6px}"+
   ".cl-lib-thumb{width:56px;height:56px;object-fit:contain;background:repeating-conic-gradient(#e2e8f0 0 25%,#fff 0 50%) 0 0/12px 12px;border-radius:10px}"+
   ".cl-lib-meta{display:flex;flex-direction:column;font-size:13px}.cl-lib-meta small{color:#64748b}";
  document.head.appendChild(st);
})();

var imgCache=new Map();      /* photoUrl -> {img, ok} ; blob URLs live in the library */
var placing=null;            /* library item waiting for a tap, or null */
var lastSelected=null,lastModal=false;

function fail(e){try{if(window.__diagSilent)window.__diagSilent(e)}catch(_){}}
function $(id){return document.getElementById(id)}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function toast(msg){try{if(typeof window.showToast==="function")window.showToast(msg)}catch(e){fail(e)}}
function redraw(){try{if(typeof window.requestDraw==="function")window.requestDraw();else if(typeof window.draw==="function")window.draw()}catch(e){fail(e)}}

function marksList(){
  try{if(typeof lightMarks!=="undefined"&&Array.isArray(lightMarks))return lightMarks}catch(e){fail(e)}
  return Array.isArray(window.lightMarks)?window.lightMarks:null;
}
function railsList(){
  try{if(typeof linearElements!=="undefined"&&Array.isArray(linearElements))return linearElements}catch(e){fail(e)}
  return Array.isArray(window.linearElements)?window.linearElements:[];
}
function selectedId(){
  try{if(typeof selectedLightId!=="undefined")return selectedLightId}catch(e){fail(e)}
  return window.selectedLightId||null;
}
function setSelected(id){
  try{selectedLightId=id}catch(e){fail(e)}
  window.selectedLightId=id;
}
function pxPerCm(){
  try{var v=typeof _pxPerCm==="function"?Number(_pxPerCm()):0;if(v>0)return v}catch(e){fail(e)}
  return 1;
}
function persist(){
  try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(e){fail(e)}
  try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(e){fail(e)}
  try{if(typeof saveState==="function")saveState()}catch(e){fail(e)}
  redraw();
}

/* ---------- drawing ---------- */

function imageFor(url){
  if(!url)return null;
  var e=imgCache.get(url);
  if(e)return e.ok?e.img:null;
  var img=new Image();
  e={img:img,ok:false};
  imgCache.set(url,e);
  img.onload=function(){e.ok=true;redraw()};
  img.onerror=function(){e.ok=false};
  img.src=url;
  return null;
}

/* Footprint in drawing px at real scale: width x (length or width). */
function footprint(c){
  var k=pxPerCm()/10;  /* px per mm */
  var w=Math.max(4,(Number(c.widthMm)||0)*k);
  var l=Number(c.lengthMm)>0?Number(c.lengthMm):Number(c.widthMm)||0;
  return{w:w,h:Math.max(4,l*k)};
}

/* Called from drawLightMarks for marks that carry a custom record.
   Returns true when the mark was drawn here. */
function drawMark(ctx,m,idx){
  var c=m.custom;if(!c)return false;
  var x=+m.x||0,y=+m.y||0,fp=footprint(c),selected=m.id&&m.id===selectedId();
  var img=imageFor(c.photoUrl);
  ctx.save();
  if(img){
    ctx.drawImage(img,x-fp.w/2,y-fp.h/2,fp.w,fp.h);
  }else{
    /* no photo (e.g. after reload: photos are in memory only) */
    ctx.beginPath();
    ctx.ellipse(x,y,fp.w/2,fp.h/2,0,0,2*Math.PI);
    ctx.fillStyle="rgba(255,255,255,.85)";ctx.fill();
    ctx.strokeStyle="#ca8a04";ctx.lineWidth=1.4;ctx.stroke();
  }
  if(selected){
    ctx.beginPath();
    ctx.strokeStyle="#2563eb";ctx.lineWidth=2;
    ctx.strokeRect(x-fp.w/2-3,y-fp.h/2-3,fp.w+6,fp.h+6);
  }
  ctx.fillStyle="#334155";ctx.font="700 9px Arial";ctx.textAlign="center";ctx.textBaseline="top";
  var tag=String(idx+1)+(c.kelvin?" · "+c.kelvin+"K":"");
  ctx.fillText(tag,x,y+fp.h/2+3);
  ctx.restore();
  return true;
}

/* ---------- placement ---------- */

function viewState(){
  var s=1,ox=0,oy=0;
  try{if(typeof viewScale!=="undefined"&&isFinite(viewScale))s=Number(viewScale)||1}catch(e){fail(e)}
  try{if(typeof viewOffsetX!=="undefined"&&isFinite(viewOffsetX))ox=Number(viewOffsetX)||0}catch(e){fail(e)}
  try{if(typeof viewOffsetY!=="undefined"&&isFinite(viewOffsetY))oy=Number(viewOffsetY)||0}catch(e){fail(e)}
  return{s:s,ox:ox,oy:oy};
}

/* Screen point (client px) -> drawing point, same mapping as the editor. */
function drawingPoint(clientX,clientY){
  var cv=$("cv");if(!cv)return null;
  var r=cv.getBoundingClientRect();
  var size={width:ACEILCanvas.width(cv),height:ACEILCanvas.height(cv)};
  var px=(clientX-r.left)*size.width/r.width,py=(clientY-r.top)*size.height/r.height;
  var v=viewState();
  return{x:(px-v.ox)/v.s,y:(py-v.oy)/v.s};
}

function nearestRail(pt,kind){
  var best=null,bestD=Infinity;
  railsList().forEach(function(el){
    if(!el||!el.id)return;
    var rk=Core.railKindOfElement(el.elementType);
    if(rk!==kind)return;
    var c=el.centerCanvasPx;if(!c||!isFinite(c.x)||!isFinite(c.y))return;
    var d=Math.hypot(c.x-pt.x,c.y-pt.y);
    if(d<bestD){bestD=d;best=el}
  });
  return bestD<=90?best:null;  /* must be close to a rail */
}

function placeAt(item,pt){
  var list=marksList();
  if(!list){toast("Креслення ще не готове");return false}
  var need=Core.railOf(item.type),rail=null;
  if(need){
    rail=nearestRail(pt,need);
    if(!rail){toast(need==="magnetic"?"Поставте точку на магнітний шинопровід":"Поставте точку на звичайний шинопровід");return false}
    pt={x:rail.centerCanvasPx.x,y:rail.centerCanvasPx.y};  /* fixture sits on the rail centre */
  }
  var mark=Core.makePlacement("cust_"+Date.now()+"_"+Math.floor(Math.random()*1e4),item,pt);
  if(rail)mark.railId=rail.id;
  try{if(typeof _nearestLightBaseIndex==="function")mark.baseIndex=_nearestLightBaseIndex(mark.x,mark.y)}catch(e){fail(e)}
  try{if(typeof _updateLightCoords==="function")_updateLightCoords(mark)}catch(e){fail(e)}
  list.push(mark);
  setSelected(mark.id);
  persist();
  toast("Світильник розміщено");
  return true;
}

function stopPlacing(){
  placing=null;
  var b=$("clPlaceHint");if(b)b.remove();
  window.removeEventListener("pointerdown",onPointerDown,true);
  window.removeEventListener("keydown",onKey,true);
}

function onPointerDown(e){
  if(!placing)return;
  var cv=$("cv");
  if(!cv||e.target!==cv)return;
  e.preventDefault();e.stopImmediatePropagation();
  var item=placing,pt=drawingPoint(e.clientX,e.clientY);
  stopPlacing();
  if(pt&&item)placeAt(item,pt);
}
function onKey(e){if(e.key==="Escape"&&placing){stopPlacing();toast("Розміщення скасовано")}}

function startPlacement(id){
  var item=window.ACEILCustomLightLibrary.get(id);
  if(!item){toast("Світильник не знайдено");return}
  stopPlacing();
  try{if(typeof window.closeRmLightStart==="function")window.closeRmLightStart()}catch(e){fail(e)}
  placing=item;
  window.addEventListener("pointerdown",onPointerDown,true);
  window.addEventListener("keydown",onKey,true);
  var hint=document.createElement("div");hint.id="clPlaceHint";
  hint.className="cl-place-hint";
  hint.innerHTML='<span>Натисніть на креслення, щоб розмістити: '+esc(item.name)+'</span><button type="button">Скасувати</button>';
  hint.querySelector("button").onclick=function(){stopPlacing()};
  document.body.appendChild(hint);
  closeLibrary();
}

/* ---------- selected-fixture panel ---------- */

function selectedCustomMark(){
  var id=selectedId(),list=marksList();
  if(!id||!list)return null;
  for(var i=0;i<list.length;i++)if(list[i]&&list[i].id===id&&list[i].custom)return list[i];
  return null;
}

/* Actions resolve the mark by id at the moment of the action, never from a
   stale panel closure: the panel can lag the selection by one refresh. */
function markById(id){
  var list=marksList();if(!list||!id)return null;
  for(var i=0;i<list.length;i++)if(list[i]&&list[i].id===id)return{list:list,index:i,mark:list[i]};
  return null;
}

function replaceMarkById(id,item,bulk){
  var hit=markById(id);if(!hit)return;
  var list=hit.list,rails=railsList();
  if(bulk){
    var res=Core.replaceAllOfGroup(list,Core.groupKeyOf(hit.mark),item,rails);
    if(res.skipped.length){toast("Пропущено "+res.skipped.length+": інший тип шинопроводу")}
    if(res.count){
      list.splice.apply(list,[0,list.length].concat(res.marks));
      toast("Замінено "+res.count);
    }
  }else{
    var r=Core.replaceFixture(hit.mark,item,rails);
    if(r.error){toast("Потрібен шинопровід відповідного типу");return}
    list[hit.index]=r.mark;
    toast("Світильник замінено");
  }
  persist();
  renderPanel();
}

function setTempById(id){
  var hit=markById(id);if(!hit)return;
  var r=Core.setKelvin(hit.mark,Core.nextKelvin(hit.mark.custom.kelvin));
  if(r.error)return;
  hit.list[hit.index]=r.mark;
  persist();renderPanel();
}

function removeById(id){
  var hit=markById(id);if(!hit)return;
  hit.list.splice(hit.index,1);
  setSelected(null);persist();renderPanel();
}

var panel=null;
function ensurePanel(){
  if(panel)return panel;
  panel=document.createElement("div");panel.id="clPanel";panel.className="cl-panel";
  document.body.appendChild(panel);
  return panel;
}

/* Any open modal (menu, card, dialogs) hides the panel so it never covers them. */
function modalOpen(){return !!document.querySelector(".modal-overlay.open")}

function renderPanel(){
  var mark=selectedCustomMark();
  var p=ensurePanel();
  if(!mark){p.classList.remove("open");p.innerHTML="";return}
  if(modalOpen()){p.classList.remove("open");return}
  var c=mark.custom,id=mark.id;
  p.innerHTML=
    '<div class="cl-panel-title">'+esc(c.name||"Світильник")+' · '+esc(c.kelvin?c.kelvin+" К":"температура не задана")+'</div>'+
    '<div class="cl-panel-row">'+
      '<button type="button" data-p="replace">Замінити</button>'+
      '<button type="button" data-p="replaceAll">Замінити всі такі</button>'+
      '<button type="button" data-p="temp">Температура</button>'+
      '<button type="button" data-p="remove" class="danger">Видалити</button>'+
    '</div>';
  p.classList.add("open");
  p.querySelectorAll("button").forEach(function(b){
    b.onclick=function(){
      var a=b.dataset.p;
      if(a==="temp")setTempById(id);
      else if(a==="remove")removeById(id);
      else if(a==="replace"||a==="replaceAll")pickReplacement(id,a==="replaceAll");
    };
  });
}

/* Watch the selection: panel follows the selected fixture, even after taps. */
function watchSelection(){
  var id=selectedId(),open=modalOpen();
  if(id!==lastSelected||open!==lastModal){lastSelected=id;lastModal=open;renderPanel()}
}

/* ---------- library and replacement dialog ---------- */

var dialog=null;
function ensureDialog(){
  if(dialog)return dialog;
  dialog=document.createElement("div");dialog.id="clLibrary";dialog.className="modal-overlay";
  document.body.appendChild(dialog);
  dialog.addEventListener("click",function(e){if(e.target===dialog)closeLibrary()});
  return dialog;
}
function closeLibrary(){if(dialog){dialog.classList.remove("open");dialog.innerHTML=""}}

function listHtml(items,action){
  if(!items.length)return '<div class="cl-hint">Бібліотека порожня. Додайте світильник через «+ Свій світильник».</div>';
  return items.map(function(it){
    return '<div class="cl-lib-row">'+
      '<img alt="" src="'+esc(it.photoUrl)+'" class="cl-lib-thumb">'+
      '<div class="cl-lib-meta"><b>'+esc(it.name)+'</b><small>'+esc(it.type)+' · '+esc(it.widthMm)+' мм × '+esc(it.heightMm)+' мм</small></div>'+
      '<button type="button" class="cl-btn primary" data-pick="'+esc(it.id)+'">'+action+'</button></div>';
  }).join("");
}

function openLibrary(){
  var d=ensureDialog();
  d.innerHTML='<div class="modal cl-modal" role="dialog" aria-label="Мої світильники">'+
    '<div class="cl-title">Мої світильники</div>'+
    '<div class="cl-lib">'+listHtml(window.ACEILCustomLightLibrary.list(),"Розмістити")+'</div>'+
    '<div class="cl-actions"><button type="button" class="cl-btn ghost" data-close="1">Закрити</button></div></div>';
  d.classList.add("open");
  d.querySelector('[data-close]').onclick=closeLibrary;
  d.querySelectorAll('[data-pick]').forEach(function(b){b.onclick=function(){startPlacement(b.dataset.pick)}});
}

function pickReplacement(id,bulk){
  var d=ensureDialog();
  var items=window.ACEILCustomLightLibrary.list();
  d.innerHTML='<div class="modal cl-modal" role="dialog" aria-label="Заміна світильника">'+
    '<div class="cl-title">'+(bulk?"Замінити всі такі":"Замінити світильник")+'</div>'+
    '<div class="cl-hint">Положення, номер і прив’язка залишаються. Змінюється лише товар.</div>'+
    '<div class="cl-lib">'+listHtml(items,"Замінити")+'</div>'+
    '<div class="cl-actions"><button type="button" class="cl-btn ghost" data-close="1">Відміна</button></div></div>';
  d.classList.add("open");
  d.querySelector('[data-close]').onclick=closeLibrary;
  d.querySelectorAll('[data-pick]').forEach(function(b){
    b.onclick=function(){
      var item=window.ACEILCustomLightLibrary.get(b.dataset.pick);
      closeLibrary();
      if(item)replaceMarkById(id,item,bulk);
    };
  });
}

/* ---------- wiring ---------- */

/* Read-only temperature of a custom mark, for the 3D bridge and tests. */
window.ACEILCustomLightPlace={
  startPlacement:startPlacement,openLibrary:openLibrary,refreshPanel:renderPanel,
  selectedCustomMark:selectedCustomMark,drawingPoint:drawingPoint,
  isPlacing:function(){return !!placing}
};

window.ACEILCustomLightDraw=drawMark;

setInterval(watchSelection,300);
})();
