
(function(){
"use strict";
if(window.__rmLightClean353)return;window.__rmLightClean353=true;
var S={mode:"one",qty:5,method:"room",orient:"auto",gridCols:4,gridRows:2,gridQ:8};
var D={edge:50};
function g(id){return document.getElementById(id)}
function call(n){var f=window[n];if(typeof f==="function")return f.apply(window,[].slice.call(arguments,1))}
function modeFromOld(){
 var row=g("rmLfRow"),grid=g("rmLfGrid");
 if(grid&&!grid.classList.contains("rm-lf-hidden"))return"grid";
 if(row&&!row.classList.contains("rm-lf-hidden"))return"row";
 return"one";
}
function syncOld(){
 try{call("rmLfSetMode",S.mode)}catch(_){}
 if(S.mode!=="one")try{call("rmLfSetQty",S.mode==="grid"?S.gridCols*S.gridRows:S.qty)}catch(_){}
 if(S.mode==="row")try{call("rmLfSetOrient",S.orient)}catch(_){}
 if(S.mode==="one")try{call("rmLfSetOnePlace",S.method==="zone"?"zone":S.method==="manual"?"manual":"room")}catch(_){}
}
function roomBox(){
 var cv=g("cv")||{width:800,height:600},list=[];
 try{list=typeof pts!=="undefined"&&Array.isArray(pts)?pts:[]}catch(_){list=Array.isArray(window.pts)?window.pts:[]}
 if(!list.length){
   var cw=window.ACEILCanvas&&typeof ACEILCanvas.width==="function"?Number(ACEILCanvas.width(cv)):Number(cv.width),ch=window.ACEILCanvas&&typeof ACEILCanvas.height==="function"?Number(ACEILCanvas.height(cv)):Number(cv.height);
   cw=cw||800;ch=ch||600;
   try{if(typeof circleMode!=="undefined"&&circleMode&&Number(circleDiamCm)>0){var pc=window.ACEILPcWideViewport&&!window.__A·CEILReportRendering,rr=pc?315:.42*Math.min(cw,ch),cx=pc?375:cw/2,cy=pc?375:ch/2;return{left:cx-rr,top:cy-rr,right:cx+rr,bottom:cy+rr,poly:[],circle:{x:cx,y:cy,r:rr}}}}catch(_){}
   return{left:0,top:0,right:cw,bottom:ch,poly:[]};
 }
 var xs=list.map(function(p){return Number(p.x)||0}),ys=list.map(function(p){return Number(p.y)||0});
 return{left:Math.min.apply(null,xs),top:Math.min.apply(null,ys),right:Math.max.apply(null,xs),bottom:Math.max.apply(null,ys),poly:list};
}
function pxPerCm(){
 try{if(typeof scale!=="undefined"&&Number(scale)>0)return Number(scale)}catch(_){}
 try{if(typeof _pxPerCm==="function"){var v=Number(_pxPerCm());if(v>0)return v}}catch(_){}
 return 1;
}
function insidePoly(point,poly){
 if(!Array.isArray(poly)||poly.length<3)return true;
 var inside=false;
 for(var i=0,j=poly.length-1;i<poly.length;j=i++){
   var xi=Number(poly[i].x),yi=Number(poly[i].y),xj=Number(poly[j].x),yj=Number(poly[j].y);
   var cross=(yi>point.y)!==(yj>point.y)&&point.x<(xj-xi)*(point.y-yi)/(yj-yi||1e-9)+xi;
   if(cross)inside=!inside;
 }
 return inside;
}
function insideRoom(point,box){
 if(box.circle)return Math.hypot(point.x-box.circle.x,point.y-box.circle.y)<=box.circle.r+.001;
 return insidePoly(point,box.poly);
}
function placementType(){return window.__aceilLightPlacementType==="double_spot"?"double_spot":"spot"}
function placementOrientation(){return window.__aceilDoubleSpotOrientation==="vertical"?"vertical":"horizontal"}
function spot(mark){return String(mark&&mark.type||"").toLowerCase()===placementType()}
function replaceSpots(points){
 var list=null;
 try{list=typeof lightMarks!=="undefined"&&Array.isArray(lightMarks)?lightMarks:null}catch(_){}
 if(!list)list=Array.isArray(window.lightMarks)?window.lightMarks:null;
 if(!list)return false;
 for(var i=list.length-1;i>=0;i--)if(spot(list[i]))list.splice(i,1);
 var base=Date.now();
 points.forEach(function(p,index){
   var mark={id:"light_dim_"+base+"_"+index,type:placementType(),x:Math.round(p.x),y:Math.round(p.y)};if(mark.type==="double_spot")mark.orientation=placementOrientation();
   try{if(typeof _nearestLightBaseIndex==="function")mark.baseIndex=_nearestLightBaseIndex(mark.x,mark.y)}catch(_){}
   try{if(typeof _updateLightCoords==="function")_updateLightCoords(mark)}catch(_){}
   list.push(mark);
 });
 try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){}
 try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){}
 try{if(typeof saveState==="function")saveState()}catch(_){}
 try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){}
 return true;
}
function addOne(point,baseIndex){
 var list=null;
 try{list=typeof lightMarks!=="undefined"&&Array.isArray(lightMarks)?lightMarks:null}catch(_){}
 if(!list)list=Array.isArray(window.lightMarks)?window.lightMarks:null;
 if(!list)return false;
 var mark={id:"light_one_"+Date.now(),type:placementType(),x:Math.round(point.x),y:Math.round(point.y)};
 if(mark.type==="double_spot")mark.orientation=placementOrientation();
 try{if(Number.isInteger(baseIndex))mark.baseIndex=baseIndex;else if(typeof _nearestLightBaseIndex==="function")mark.baseIndex=_nearestLightBaseIndex(mark.x,mark.y)}catch(_){}
 try{if(typeof _updateLightCoords==="function")_updateLightCoords(mark)}catch(_){}
 list.push(mark);
 try{selectedLightId=mark.id}catch(_){window.selectedLightId=mark.id}
 try{if(typeof updateLightBadge==="function")updateLightBadge()}catch(_){}
 try{if(typeof syncLightMarksToElems==="function")syncLightMarksToElems()}catch(_){}
 try{if(typeof saveState==="function")saveState()}catch(_){}
 try{if(typeof requestDraw==="function")requestDraw();else if(typeof draw==="function")draw()}catch(_){}
 return true;
}
function centerPoint(box){
 var p={x:(box.left+box.right)/2,y:(box.top+box.bottom)/2};
 if(insideRoom(p,box))return p;
 var poly=box.poly||[],area=0,cx=0,cy=0;
 for(var i=0;i<poly.length;i++){var a=poly[i],b=poly[(i+1)%poly.length],cross=a.x*b.y-b.x*a.y;area+=cross;cx+=(a.x+b.x)*cross;cy+=(a.y+b.y)*cross}
 if(Math.abs(area)>1e-7){p={x:cx/(3*area),y:cy/(3*area)};if(insideRoom(p,box))return p}
 for(var n=0;n<=20;n++)for(var m=0;m<=20;m++){p={x:box.left+(box.right-box.left)*m/20,y:box.top+(box.bottom-box.top)*n/20};if(insideRoom(p,box))return p}
 return{x:(box.left+box.right)/2,y:(box.top+box.bottom)/2};
}
// Largest rectangular zone of an orthogonal room, independent of corner order.
// A non-orthogonal/circular room uses its ordinary interior centre.
function zoneCenter(box){
 var poly=box.poly||[];
 if(poly.length<4||poly.some(function(p,i){var b=poly[(i+1)%poly.length];return Math.abs(p.x-b.x)>.01&&Math.abs(p.y-b.y)>.01;}))return centerPoint(box);
 var xs=Array.from(new Set(poly.map(function(p){return p.x;}))).sort(function(a,b){return a-b;}),ys=Array.from(new Set(poly.map(function(p){return p.y;}))).sort(function(a,b){return a-b;});
 if(xs.length>60||ys.length>60)return centerPoint(box);
 var best=null,bestArea=0;
 for(var left=0;left<xs.length-1;left++){
   var valid=ys.slice(1).map(function(){return true;});
   for(var right=left+1;right<xs.length;right++){
     var start=-1;
     for(var y=0;y<ys.length-1;y++){
       valid[y]=valid[y]&&insideRoom({x:(xs[right-1]+xs[right])/2,y:(ys[y]+ys[y+1])/2},box);
       if(!valid[y]){start=-1;continue;}
       if(start<0)start=y;
       var area=(xs[right]-xs[left])*(ys[y+1]-ys[start]);
       if(area>bestArea){bestArea=area;best={x:(xs[left]+xs[right])/2,y:(ys[start]+ys[y+1])/2};}
     }
   }
 }
 return best||centerPoint(box);
}
function openCoordinatePlacement(){
 call("rmLfClose");call("clearLightMode");
 var room=typeof pts!=="undefined"?pts:[],type=placementType(),orientation=placementOrientation();
 if(room.length<3){call("showToast","Для введення від точки потрібен контур із точками A, B, C…");return;}
 var old=g("aceilLightCoordinates");if(old)old.remove();
 var modal=document.createElement("div");modal.id="aceilLightCoordinates";modal.className="modal-overlay open";
 var options=room.map(function(_,i){return '<option value="'+i+'">'+(typeof NL==="function"?NL(i):String.fromCharCode(65+i))+'</option>';}).join("");
 modal.innerHTML='<div class="modal" style="max-width:430px"><h3>Розміщення світильника</h3><label class="rmle-label" for="aceilLightBase">Від точки</label><select id="aceilLightBase" class="rmle-select">'+options+'</select><div class="rmle-grid2"><label class="rmle-label">X уздовж стіни, см<input id="aceilLightX" class="rmle-input" type="text" inputmode="decimal" placeholder="Наприклад, 50"></label><label class="rmle-label">Y усередину, см<input id="aceilLightY" class="rmle-input" type="text" inputmode="decimal" placeholder="Наприклад, 50"></label></div><p id="aceilLightCoordinateError" role="alert" style="color:#b91c1c;font-size:13px"></p><div class="rmle-grid2"><button type="button" data-coordinate-cancel class="rmle-cancel">Скасувати</button><button type="button" data-coordinate-apply class="rmle-ok">Поставити світильник</button></div></div>';
 function close(){modal.remove();}
 modal.querySelector('[data-coordinate-cancel]').onclick=close;
 modal.addEventListener("click",function(e){if(e.target===modal)close();});
 modal.addEventListener("keydown",function(e){if(e.key==="Escape")close();if(e.key==="Enter"){e.preventDefault();apply();}});
 function apply(){
   var error=g("aceilLightCoordinateError"),base=Number(g("aceilLightBase").value),xs=g("aceilLightX").value.trim(),ys=g("aceilLightY").value.trim(),x=Number(xs.replace(",",".")),y=Number(ys.replace(",","."));
   if(!xs||!ys||!isFinite(x)||!isFinite(y)){error.textContent="Введіть обидва відступи в сантиметрах";return;}
   if(typeof pts==="undefined"||pts!==room){error.textContent="Кімната змінилася — відкрийте введення координат знову";return;}
   var point=typeof lightCoordsToCanvas==="function"?lightCoordsToCanvas(x,y,base):null;
   if(!point){error.textContent="Спочатку задайте довжину стіни від вибраної точки";return;}
   if(!insideRoom(point,roomBox())){error.textContent="Ці координати виходять за межі кімнати";return;}
   window.__aceilLightPlacementType=type;window.__aceilDoubleSpotOrientation=orientation;
   if(addOne(point,base)){close();call("showToast","Світильник поставлено за координатами");}
 }
 modal.querySelector('[data-coordinate-apply]').onclick=apply;
 document.body.appendChild(modal);g("aceilLightX").focus();
}
function buildByOffset(edgeCm,isAutomatic){
 var box=roomBox(),k=pxPerCm(),edge=Math.max(0,Number(edgeCm)||0)*k,points=[];
 var left=box.left+edge,right=box.right-edge,top=box.top+edge,bottom=box.bottom-edge;
 if(right<left||bottom<top){try{showToast("Відступ завеликий для цієї кімнати")}catch(_){};return}
 if(S.mode==="row"){
   var vertical=S.orient==="v"||(S.orient==="auto"&&(box.bottom-box.top)>(box.right-box.left));
   var fixedX=(box.left+box.right)/2,fixedY=(box.top+box.bottom)/2;
   for(var i=0;i<S.qty;i++){
     var t=S.qty===1?.5:i/(S.qty-1);
     points.push(vertical?{x:fixedX,y:top+(bottom-top)*t}:{x:left+(right-left)*t,y:fixedY});
   }
 }else{
   var cols=S.gridCols,rows=S.gridRows;
   for(var r=0;r<rows;r++)for(var c=0;c<cols;c++)points.push({
     x:cols===1?(left+right)/2:left+c*(right-left)/(cols-1),
     y:rows===1?(top+bottom)/2:top+r*(bottom-top)/(rows-1)
   });
 }
 var outside=points.some(function(p){return p.x<box.left||p.x>box.right||p.y<box.top||p.y>box.bottom||!insideRoom(p,box)});
 if(outside){try{showToast("Частина світильників виходить за контур — змініть відступ")}catch(_){};return}
 if(replaceSpots(points)){
   try{call("rmLfClose")}catch(_){}
   try{showToast((isAutomatic?"Розміщено автоматично: ":"Створено з відступом: ")+points.length+" світильників")}catch(_){}
 }
}
function dimensionsHtml(){
 if(S.method!=="manual"||S.mode==="one")return"";
 return '<div class="rm353-card rm353-dimcard"><label class="rm353-edge"><span>Відступ від стін</span><input type="number" inputmode="decimal" min="0" step="1" data-dim="edge" value="'+D.edge+'"><small>см</small></label><div class="rm353-tip">Інші проміжки A·CEIL розрахує рівномірно.</div></div>';
}
function ensureDimCss(){
 if(g("rm353DimCss"))return;var st=document.createElement("style");st.id="rm353DimCss";
 st.textContent="#rmLightClean353 .rm353-gridcounts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}#rmLightClean353 .rm353-countbox{border:1.5px solid #dbe2ea;border-radius:13px;padding:7px;background:#fff}#rmLightClean353 .rm353-countbox>span{display:block;font-size:9px;font-weight:900;color:#64748b;text-transform:uppercase;margin:0 0 4px}#rmLightClean353 .rm353-mini{display:grid;grid-template-columns:32px 1fr 32px;align-items:center}#rmLightClean353 .rm353-mini button{height:32px!important;min-height:32px!important;padding:0!important;border:0!important;background:#f5f3ff!important;color:#2563eb!important;box-shadow:none!important;border-radius:9px!important;font-size:19px!important;font-weight:950!important}#rmLightClean353 .rm353-mini b{text-align:center;font-size:17px;color:#0f172a}#rmLightClean353[data-rm356-one=\"1\"]:before,#rmLightClean353 .rm356-oneqty{display:none!important}#rmLightClean353 .rm353-methods{grid-template-columns:1fr 1fr!important;gap:8px!important}#rmLightClean353 .rm353-method{min-height:52px!important;padding:8px 27px 8px 10px!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;text-align:center!important;font-size:12px!important;line-height:1.12!important}#rmLightClean353 .rm353-method:before{display:none!important;content:none!important}#rmLightClean353 .rm353-method small{margin-top:3px!important;font-size:8.5px!important;line-height:1.15!important}#rmLightClean353 .rm353-method.wide{grid-column:1/-1!important}#rmLightClean353 .rm353-dimcard{margin-bottom:8px!important}#rmLightClean353 .rm353-edge{position:relative;display:block;border:1.5px solid #93c5fd;border-radius:13px;background:#eff6ff;padding:7px 42px 7px 11px}#rmLightClean353 .rm353-edge span{display:block;font-size:9px;font-weight:900;color:#64748b;text-transform:uppercase}#rmLightClean353 .rm353-edge input{width:100%;height:28px;border:0!important;outline:0;background:transparent;font-size:17px;font-weight:950;color:#0f172a;padding:0!important;box-shadow:none!important}#rmLightClean353 .rm353-edge small{position:absolute;right:12px;bottom:13px;font-size:10px;font-weight:850;color:#64748b}#rm357SketchLaunch{min-height:0!important;margin:8px 0 0!important;padding:10px 12px!important;border-radius:13px!important}#rm357SketchLaunch .t{font-size:12px!important;line-height:1.2!important}#rm357SketchLaunch .s{display:none!important}@media(max-width:370px){#rmLightClean353 .rm353-methods{grid-template-columns:1fr 1fr!important}}";
 document.head.appendChild(st);
}
function btn(txt,method,wide){
 return '<button type="button" class="rm353-method'+(S.method===method?' active':'')+(wide?' wide':'')+'" data-method="'+method+'">'+txt+'</button>';
}
function render(){
 var host=g("rmLightClean353");if(!host)return;
 S.mode=modeFromOld();
 S.gridQ=S.gridCols*S.gridRows;
 var html="";
 if(S.mode==="row")html+='<div class="rm353-card"><div class="rm353-qty"><div><div class="rm353-label">Кількість</div><div class="rm353-qtytitle">Світильників у ряду</div></div><div class="rm353-step"><button data-step="-1">−</button><div class="rm353-num">'+S.qty+'</div><button data-step="1">+</button></div></div></div>';
 if(S.mode==="grid")html+='<div class="rm353-gridcounts"><div class="rm353-countbox"><span>По ширині</span><div class="rm353-mini"><button data-grid-axis="cols" data-delta="-1">−</button><b>'+S.gridCols+'</b><button data-grid-axis="cols" data-delta="1">+</button></div></div><div class="rm353-countbox"><span>Рядів</span><div class="rm353-mini"><button data-grid-axis="rows" data-delta="-1">−</button><b>'+S.gridRows+'</b><button data-grid-axis="rows" data-delta="1">+</button></div></div></div>';
 html+='<div class="rm353-card"><div class="rm353-label">Спосіб розміщення</div><div class="rm353-methods">';
 if(S.mode==="one"){
   html+=btn("◉ По центру зони","zone",false)+btn("◎ По центру кімнати","room",false)+btn("⌖ Вказати місце","manual",false)+btn("⌘ Вказати місце за точками<small>Виберіть A/B/C… та введіть відступи</small>","points",false);
 }else{
   html+=btn("✦ Вирівняти по ескізу<small>тикаєте приблизно — A·CEIL вирівнює</small>","sketch",true);
   html+=btn("◎ Автоматично","room",false)+btn("⌖ Відступ від стін","manual",false);
 }
 html+='</div></div>';
 if(S.mode==="row"){
   html+='<div class="rm353-card"><div class="rm353-label">Напрямок ряду</div><div class="rm353-orient"><button data-orient="auto" class="'+(S.orient==="auto"?"active":"")+'">Авто</button><button data-orient="h" class="'+(S.orient==="h"?"active":"")+'">↔ По ширині</button><button data-orient="v" class="'+(S.orient==="v"?"active":"")+'">↕ По довжині</button></div></div>';
 }
 html+=dimensionsHtml();
 var label=S.method==="sketch"?"Почати розстановку по ескізу":S.method==="manual"?"Створити з відступом":S.mode==="one"?"Поставити світильник":S.mode==="row"?"Створити ряд":"Створити сітку";
 if(S.mode!=="one")html+='<button type="button" class="rm353-main" id="rm353Main">'+label+'</button>';
 host.innerHTML=html;
}
function ensure(){
 var modal=g("lightFlowModal"),box=modal&&modal.querySelector(".modal"),tabs=g("rmLfTabs");if(!box||!tabs)return;
 var host=g("rmLightClean353");
 if(!host){host=document.createElement("div");host.id="rmLightClean353";tabs.insertAdjacentElement("afterend",host)}
 ensureDimCss();
 render();
}
function action(){
 syncOld();
 if(S.method==="sketch"){
   var q=(S.mode==="grid"?S.gridQ:S.qty);
   try{call("rmLfSetQty",q)}catch(_){}
   try{call("rmLfClose")}catch(_){}
   /* Direct start: skip rmSa347Open(), because its dialog asks quantity again. */
   return call("rmSa347Start",q);
 }
 if(S.mode==="one"&&S.method==="points")return openCoordinatePlacement();
 if(S.method==="manual"){
   if(S.mode!=="one")return buildByOffset(D.edge,false);
   try{call("rmLfClose")}catch(_){};return call("setLightMode",placementType())
 }
 if(S.method==="room"&&(S.mode==="grid"||S.mode==="row"))return buildByOffset(50,true);
 if(S.mode==="one"&&(S.method==="room"||S.method==="zone")){
   var box=roomBox(),p=S.method==="zone"?zoneCenter(box):centerPoint(box);
   call("clearLightMode");
   if(addOne(p)){try{call("rmLfClose")}catch(_){};try{showToast(S.method==="zone"?"Світильник поставлено по центру основної зони":"Світильник поставлено по центру кімнати")}catch(_){} }
   return;
 }
 return call("rmLfApply");
}
document.addEventListener("click",function(e){
 var modal=e.target&&e.target.closest&&e.target.closest("#lightFlowModal");if(!modal)return;
 var t=e.target.closest("button");if(!t)return;
 if(t.dataset.step){var d=Number(t.dataset.step)||0;S.qty=Math.max(2,Math.min(24,S.qty+d));syncOld();render();return}
 if(t.dataset.gridAxis){var axis=t.dataset.gridAxis,delta=Number(t.dataset.delta)||0;if(axis==="cols")S.gridCols=Math.max(1,Math.min(12,S.gridCols+delta));else S.gridRows=Math.max(1,Math.min(12,S.gridRows+delta));S.gridQ=S.gridCols*S.gridRows;syncOld();render();return}
 if(t.dataset.method){S.method=t.dataset.method;if(S.mode==="one"){e.preventDefault();e.stopPropagation();action();}else render();return}
 if(t.dataset.orient){S.orient=t.dataset.orient;try{call("rmLfSetOrient",S.orient)}catch(_){};render();return}
 if(t.id==="rm353Main"){e.preventDefault();e.stopPropagation();action();return}
 if(t.closest("#rmLfTabs"))setTimeout(function(){S.mode=modeFromOld();S.method=S.mode==="one"?"room":"sketch";ensure()},0);
},true);
document.addEventListener("input",function(e){
 var input=e.target&&e.target.closest&&e.target.closest("#rmLightClean353 input[data-dim]");if(!input)return;
 var key=input.dataset.dim,value=parseFloat(String(input.value||"").replace(",","."));if(isFinite(value)&&value>=0)D[key]=value;
},true);
var oldOpen=window.openLightFlowModal;
if(typeof oldOpen==="function"&&!oldOpen.__v353){
 var op=function(){var r=oldOpen.apply(this,arguments);setTimeout(ensure,0);return r};op.__v353=true;window.openLightFlowModal=op;try{openLightFlowModal=op}catch(_){}
}
/* Normal spot flow must clear a previously selected double-spot type. */
var oldSpotFlow=window.rmStartSpotFlow;
if(typeof oldSpotFlow==="function"&&!oldSpotFlow.__v353type){
 var spotFlow=function(){window.__aceilLightPlacementType="spot";window.__aceilDoubleSpotOrientation="horizontal";return oldSpotFlow.apply(this,arguments)};
 spotFlow.__v353type=true;window.rmStartSpotFlow=spotFlow;try{rmStartSpotFlow=spotFlow}catch(_){}
}
var m=g("lightFlowModal");
if(m)try{new MutationObserver(function(){if(m.classList.contains("open"))setTimeout(ensure,0)}).observe(m,{attributes:true,attributeFilter:["class"]})}catch(_){}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ensure,{once:true});else ensure();
/* window.A·CEIL_BUILD_LABEL superseded in 156-aceil-light-ref.js */
})();
