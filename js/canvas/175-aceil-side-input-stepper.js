/* A·CEIL — введення розмірів стін (кнопка «Розміри»).

   Режими:
   • «Усі сторони» (за замовчуванням) — компактна таблиця AB, BC, CD… внизу екрана + прев'ю канваса зверху.
   • «По одній стороні» — одне велике поле з навігацією ‹ ›.

   Як це влаштовано:
   • Власний шар #aceilDimsV18 (CSS у assets/ui2.css). Старе вікно #sideInputModal НЕ переписується —
     воно лишається для редагування кривих стін (див. openSideInputModalLegacy) і працює як раніше.
   • Шар прив'язаний до visualViewport, тому на iPhone таблиця стоїть прямо над клавіатурою.
     Прев'ю зверху — жива копія канваса #cv (із червоною підсвіткою активної стіни),
     тож геометрія, draw(), undo/redo та інші модулі не чіпаються.
   • Розміри застосовуються лише по «Побудувати»: lengths[] → rebuild() → saveState() (той самий шлях, що й у старому вікні). */
(function(){
"use strict";
if(window.__A_CEIL_SIDE_INPUT_DOCK_V18)return;
window.__A_CEIL_SIDE_INPUT_DOCK_V18=true;

var legacyOpen=window.openSideInputModal;   /* оригінальне вікно з редактором дуг (#019 + обгортка #129) */
var layer=null,view=null,pv=null,pctx=null,sheet=null,body=null,countEl=null,modeBtn=null,prevBtn=null,nextBtn=null;
var isOpen=false,mode="all",activeIndex=0,draft=[],bound=false,layoutRaf=0,syncRaf=0;
var draftPoints=null,draftLengths=null,openGeneration=0;
var autoFocus=true,miniMap=true,hints=true,focusBtn=null,focusCamera=null,focusFrame=0,focusKey='',replaceOnDigit=true;
function touchEntry(){return innerWidth<700||matchMedia('(pointer:coarse)').matches&&innerWidth<1024;}
function keypadActive(){return touchEntry();}
function activeField(){return mode==='all'?body.querySelector('input[data-di="'+activeIndex+'"]'):body.querySelector('input[data-di]');}
var voice={rec:null,on:false,seen:{},timer:0,btn:null,hint:null};

function nm(i){try{return NL(i);}catch(_){return String.fromCharCode(65+(i%26));}}
function sideName(i){return nm(i)+nm((i+1)%pts.length);}
function num(v){var x=parseFloat(String(v==null?"":v).replace(",","."));return isFinite(x)&&x>0?x:0;}
function fmt(v){return v?String(Math.round(v*100)/100):"";}
function isArc(i){try{return wallTypes[i]==="arc";}catch(_){return false;}}
function inputs(){return body?body.querySelectorAll("input[data-di]"):[];}

/* ---------- прев'ю канваса ---------- */
function sync(){
  if(!isOpen||!pv)return;
  var src=document.getElementById("cv");if(!src||!src.width||!src.height)return;
  var w=Math.min(src.width,1000),h=Math.round(w*src.height/src.width);
  try{
    if(window.ACEILMeasureFocus&&!pts.some((p,i)=>isArc(i))&&pts.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))){
      var aw=Math.max(1,view.clientWidth-12),ah=Math.max(1,view.clientHeight-12),k=Math.min(2,1000/aw,1000/ah);if(!layer.classList.contains('aceil-dims--float')&&aw>30&&ah>30){w=Math.round(aw*k);h=Math.round(ah*k);pv.style.width=aw+'px';pv.style.height=ah+'px';}if(pv.width!==w||pv.height!==h){pv.width=w;pv.height=h;}
      var end=ACEILMeasureFocus.target(pts,activeIndex,(activeIndex+1)%pts.length,w,h,autoFocus),key=[activeIndex,w,h,autoFocus,miniMap].join(':');if(key!==focusKey){focusKey=key;cancelAnimationFrame(focusFrame);var from=focusCamera||ACEILMeasureFocus.target(pts,activeIndex,(activeIndex+1)%pts.length,w,h,false),start=performance.now(),generation=openGeneration;function animate(now){if(!isOpen||generation!==openGeneration||focusKey!==key)return;var t=Math.min(1,(now-start)/180),e=1-Math.pow(1-t,3);focusCamera={k:from.k+(end.k-from.k)*e,x:from.x+(end.x-from.x)*e,y:from.y+(end.y-from.y)*e};ACEILMeasureFocus.render(pctx,pts,activeIndex,(activeIndex+1)%pts.length,focusCamera,{name:nm,focus:autoFocus,minimap:miniMap});if(t<1)focusFrame=requestAnimationFrame(animate);}focusFrame=requestAnimationFrame(animate);}else if(focusCamera)ACEILMeasureFocus.render(pctx,pts,activeIndex,(activeIndex+1)%pts.length,focusCamera,{name:nm,focus:autoFocus,minimap:miniMap});return;
    }
    focusKey='';focusCamera=null;cancelAnimationFrame(focusFrame);if(pv.width!==w||pv.height!==h){pv.width=w;pv.height=h;}fitPreview();
    pctx.clearRect(0,0,w,h);pctx.drawImage(src,0,0,w,h);
    // Draw on top of profile colors in the measurement preview only.
    var a=pts[activeIndex],b=pts[(activeIndex+1)%pts.length];
    if(a&&b){
      var sx=w/ACEILCanvas.width(src),sy=h/ACEILCanvas.height(src);
      pctx.save();
      pctx.strokeStyle="#ff0000";pctx.globalAlpha=1;pctx.lineWidth=Math.max(4,7*w/750);pctx.lineCap="round";
      pctx.beginPath();
      pctx.moveTo((a.x*viewScale+viewOffsetX)*sx,(a.y*viewScale+viewOffsetY)*sy);
      pctx.lineTo((b.x*viewScale+viewOffsetX)*sx,(b.y*viewScale+viewOffsetY)*sy);
      pctx.stroke();pctx.restore();
    }
  }catch(_){}
}
function scheduleSync(){
  sync();
  cancelAnimationFrame(syncRaf);
  syncRaf=requestAnimationFrame(function(){sync();syncRaf=requestAnimationFrame(sync);});
}
function paintWall(i){
  try{_wallSideFlash=i;draw();}catch(_){}
  scheduleSync();
}
function fitPreview(){
  if(!view||!pv||layer.classList.contains("aceil-dims--float"))return;
  var src=document.getElementById("cv");if(!src||!src.width)return;
  var cs=getComputedStyle(view);
  var aw=view.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  var ah=view.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  if(aw<=0||ah<=0)return;
  var k=Math.min(aw/src.width,ah/src.height);
  pv.style.width=Math.floor(src.width*k)+"px";pv.style.height=Math.floor(src.height*k)+"px";
}

/* ---------- розкладка під visualViewport (клавіатура iPhone) ---------- */
function layout(){
  if(!isOpen||!layer)return;
  var vv=window.visualViewport;
  var w=vv?vv.width:innerWidth,h=vv?vv.height:innerHeight;
  var top=vv?vv.offsetTop:0,left=vv?vv.offsetLeft:0;
  var coarse=false;try{coarse=matchMedia("(pointer:coarse)").matches;}catch(_){}
  var floating=!(coarse||w<700);
  var kb=(innerHeight-h)>120;
  layer.classList.toggle("aceil-dims--float",floating);
  layer.classList.toggle("aceil-dims--kb",kb);
  if(floating){
    layer.style.top="0";layer.style.left="0";layer.style.width="100%";layer.style.height="100%";
    sheet.style.maxHeight="";
  }else{
    layer.style.top=Math.round(top)+"px";layer.style.left=Math.round(left)+"px";
    layer.style.width=Math.round(w)+"px";layer.style.height=Math.round(h)+"px";
    sheet.style.maxHeight=Math.max(150,Math.round(h*(keypadActive()&&mode==="all"?0.79:0.66)))+"px";
  }
  fitPreview();scheduleSync();
}
function scheduleLayout(){cancelAnimationFrame(layoutRaf);layoutRaf=requestAnimationFrame(layout);}
function bindViewport(){
  if(bound)return;bound=true;
  if(window.visualViewport){visualViewport.addEventListener("resize",scheduleLayout);visualViewport.addEventListener("scroll",scheduleLayout);}
  window.addEventListener("resize",scheduleLayout);
  window.addEventListener("orientationchange",function(){setTimeout(scheduleLayout,150);});
  document.addEventListener("keydown",function(e){if(isOpen&&e.key==="Escape"){e.preventDefault();hide(true);}});
}

/* ---------- дані ---------- */
function readMeasurement(value){
  var raw=String(value==null?"":value).trim().replace(",",".");
  if(!raw)return 0;
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw))return null;
  var value=Number(raw);return Number.isFinite(value)&&value>=0?value:null;
}
function commit(){
  var f=inputs(),pending=draft.slice();
  for(var k=0;k<f.length;k++){
    var i=Number(f[k].dataset.di),value=readMeasurement(f[k].value);
    if(!Number.isInteger(i)||i<0||i>=pending.length||value===null){
      try{showToast("Перевірте розмір "+sideName(i)+": введіть число у сантиметрах");}catch(_){}
      return false;
    }
    pending[i]=value;
  }
  draft=pending;return true;
}

/* ---------- UI ---------- */
function build(){
  if(!document.getElementById("aceilDimsSelectionStyle")){
    var style=document.createElement("style");
    style.id="aceilDimsSelectionStyle";
    style.textContent=
      '#aceilDimsV18 .aceil-dims-cell.active{border-color:#2563eb!important;background:#eff6ff!important}'+
      '#aceilDimsV18 .aceil-dims-cell.active .aceil-dims-lab{color:#1d4ed8!important}'+
      '#aceilDimsV18 .aceil-dims-single strong{color:#1d4ed8!important}'+
      '#aceilDimsV18 .aceil-dims-field{border-color:#2563eb!important;background:#eff6ff!important}'+
      '#aceilDimsV18 .aceil-dims-voice-btn{margin-left:auto!important;height:32px!important;min-height:32px!important;width:40px!important;padding:0!important;border:0!important;border-radius:10px!important;background:#eff6ff!important;color:#1d4ed8!important;font-size:16px!important;box-shadow:none!important}'+
      '#aceilDimsV18 .aceil-dims-voice-btn[hidden]{display:none!important}'+
      '#aceilDimsV18 .aceil-dims-voice-btn+.aceil-dims-mode{margin-left:0!important}'+
      '#aceilDimsV18 .aceil-dims-voice-btn.on{background:#dc2626!important;color:#fff!important}'+
      '#aceilDimsV18 .aceil-dims-voice-hint{flex:0 0 auto;padding:0 2px 4px;font-size:13px;font-weight:700;color:#1d4ed8}'+
      '#aceilDimsV18 .aceil-dims-voice-hint.bad{color:#b45309}'+
      '#aceilDimsV18 .aceil-dims-voice-hint[hidden]{display:none!important}';
    document.head.appendChild(style);
  }
  layer=document.createElement("div");
  layer.id="aceilDimsV18";layer.className="aceil-dims";layer.hidden=true;
  layer.setAttribute("role","dialog");layer.setAttribute("aria-label","Розміри стін");
  layer.innerHTML=
    '<div class="aceil-dims-view"><canvas class="aceil-dims-cv" aria-hidden="true"></canvas></div>'+
    '<div class="aceil-dims-sheet">'+
      '<div class="aceil-dims-head"><h3>📋 Розміри</h3><span class="aceil-dims-count"></span>'+
        '<button type="button" class="aceil-dims-voice-btn" aria-label="Голосовий ввід розмірів" hidden>🎤</button>'+
        '<button type="button" class="aceil-dims-focus" aria-expanded="false" aria-label="Налаштування замірів">⚙</button>'+
        '<button type="button" class="aceil-dims-mode"></button>'+
        '<button type="button" class="aceil-dims-x" aria-label="Закрити">×</button></div>'+
      '<div class="aceil-dims-prefs" hidden><label><input type="checkbox" data-pref="focus" checked> Автофокус</label><label><input type="checkbox" data-pref="map" checked> Мінікарта</label><label><input type="checkbox" data-pref="hints" checked> Підказки</label></div>'+
      '<div class="aceil-dims-tip">Розміри у см · міряйте на рівні стелі</div>'+
      '<div class="aceil-dims-voice-hint" hidden></div>'+
      '<div class="aceil-dims-body"></div>'+
      '<div class="aceil-dims-actions">'+
        '<button type="button" class="aceil-dims-nav" data-nav="-1" aria-label="Попередня сторона">‹</button>'+
        '<button type="button" class="aceil-dims-nav" data-nav="1" aria-label="Наступна сторона">›</button>'+
        '<button type="button" class="aceil-dims-apply">Побудувати</button>'+
      '</div>'+
    '</div>';
  document.body.appendChild(layer);
  view=layer.querySelector(".aceil-dims-view");pv=layer.querySelector(".aceil-dims-cv");pctx=pv.getContext("2d");
  sheet=layer.querySelector(".aceil-dims-sheet");body=layer.querySelector(".aceil-dims-body");
  countEl=layer.querySelector(".aceil-dims-count");modeBtn=layer.querySelector(".aceil-dims-mode");
  prevBtn=layer.querySelector('[data-nav="-1"]');nextBtn=layer.querySelector('[data-nav="1"]');
  voice.btn=layer.querySelector(".aceil-dims-voice-btn");voice.hint=layer.querySelector(".aceil-dims-voice-hint");

  /* кнопки не забирають фокус із поля (на ПК) — клавіатура не мигає */
  layer.querySelectorAll("button").forEach(function(b){b.addEventListener("mousedown",function(e){e.preventDefault();});});
  layer.querySelector(".aceil-dims-x").onclick=function(){hide(true);};
  layer.querySelector(".aceil-dims-apply").onclick=apply;
  focusBtn=layer.querySelector('.aceil-dims-focus');focusBtn.onclick=function(){var prefs=layer.querySelector('.aceil-dims-prefs');prefs.hidden=!prefs.hidden;focusBtn.setAttribute('aria-expanded',String(!prefs.hidden));scheduleLayout();};
  layer.querySelector('.aceil-dims-prefs').addEventListener('change',function(e){var k=e.target.dataset.pref;if(k==='focus')autoFocus=e.target.checked;if(k==='map')miniMap=e.target.checked;if(k==='hints'){hints=e.target.checked;layer.querySelector('.aceil-dims-tip').hidden=!hints;}focusKey='';scheduleLayout();});
  modeBtn.onclick=function(){setMode(mode==="all"?"single":"all");};
  prevBtn.onclick=function(){go(activeIndex-1,true);};
  nextBtn.onclick=function(){next();};
  voice.btn.onclick=function(){if(voice.on)voiceStop();else voiceStart();};   /* старт — у жесті дотику: iOS інакше не дасть мікрофон */
  /* не гортаємо сторінку під шаром (iOS) — крім самої таблиці */
  layer.addEventListener("touchmove",function(e){if(!e.target.closest||!e.target.closest(".aceil-dims-body"))e.preventDefault();},{passive:false});
}

function renderBody(){
  var n=pts.length,h="",i;layer.classList.toggle('aceil-dims--pad',keypadActive());layer.classList.toggle('aceil-dims--all-pad',keypadActive()&&mode==='all');
  if(mode==="all"){
    h='<div class="aceil-dims-grid">';
    for(i=0;i<n;i++){
      h+='<div class="aceil-dims-cell'+(draft[i]?' filled':'')+'" data-row="'+i+'">'+
         '<button type="button" class="aceil-dims-lab" data-lab="'+i+'" tabindex="-1">'+sideName(i)+(isArc(i)?'<i>〜</i>':'')+'</button>'+
         '<input data-di="'+i+'" type="text" inputmode="'+(keypadActive()?'none':'decimal')+'" '+(keypadActive()?'readonly':'')+' autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="'+(i===n-1?'done':'next')+'" value="'+fmt(draft[i])+'" placeholder="0" aria-label="'+sideName(i)+', см">'+
         '<em>см</em></div>';
    }
    h+='</div>';
    if(keypadActive())h+='<div class="aceil-dims-current"><span class="aceil-dims-current-value" aria-live="polite"></span><button type="button" class="aceil-dims-apply aceil-dims-inline-apply">Побудувати</button></div>';
  }else{
    h='<div class="aceil-dims-chips" aria-label="Сторони кімнати">';
    for(i=0;i<n;i++)h+='<button type="button" class="aceil-dims-chip" data-chip="'+i+'">'+sideName(i)+'</button>';
    h+='</div><div class="aceil-dims-single"><strong></strong><div class="aceil-dims-field">'+
      '<input data-di="0" type="text" inputmode="'+(keypadActive()?'none':'decimal')+'" '+(keypadActive()?'readonly':'')+' autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="0"><em>см</em></div>'+(keypadActive()?'<button type="button" class="aceil-dims-apply aceil-dims-inline-apply">Побудувати</button>':'')+'</div>';
  }
  if(keypadActive()){h+='<div class="aceil-dims-pad" aria-label="Цифрова клавіатура">';for(var key of ['7','8','9','4','5','6','1','2','3',',','0','⌫'])h+='<button type="button" data-key="'+key+'" aria-label="'+(key==='⌫'?'Видалити цифру':key===','?'Десятковий роздільник':key)+'">'+key+'</button>';h+='</div>';}
  body.innerHTML=h;
  var inlineApply=body.querySelector('.aceil-dims-inline-apply');if(inlineApply)inlineApply.onclick=apply;
  var f=inputs();
  for(i=0;i<f.length;i++)bindField(f[i]);
  body.querySelectorAll("[data-lab]").forEach(function(b){b.onclick=function(){go(+b.dataset.lab,true);};});
  body.querySelectorAll('[data-chip]').forEach(function(b){b.onclick=function(){go(+b.dataset.chip,true);};});
  body.querySelectorAll('[data-key]').forEach(function(b){b.onclick=function(){var field=activeField();if(!field||!isOpen||!keypadActive())return;var result=window.ACEILMeasureFocus.keyValue(field.value,b.dataset.key,replaceOnDigit);if(result===null)return;replaceOnDigit=false;field.value=result;field.dispatchEvent(new Event('input',{bubbles:true}));};});
}

function bindField(f){
  f.addEventListener("click",function(){if(keypadActive()&&mode==='all'){go(+f.dataset.di,true);}});
  f.addEventListener("focus",function(){
    var i=+f.dataset.di;
    if(i!==activeIndex){activeIndex=i;replaceOnDigit=true;paint();paintWall(i);}
  });
  function capture(e){
    // Safari may finalize a decimal-keyboard edit at change/compositionend.
    // Do not rewrite the focused field or turn an unfinished value into zero.
    if(e&&e.isComposing)return;
    var i=+f.dataset.di,value=readMeasurement(f.value);
    if(value===null)return;
    draft[i]=value;
    if(mode==='single'){var chip=body.querySelector('[data-chip="'+i+'"]');if(chip)chip.classList.toggle('filled',value>0);}
    var cell=f.closest(".aceil-dims-cell");if(cell)cell.classList.toggle("filled",value>0);
    if(mode==='all'&&i===activeIndex)paintCurrent();
  }
  f.addEventListener("input",capture);
  f.addEventListener("change",capture);
  f.addEventListener("compositionend",capture);
  f.addEventListener("keydown",function(e){
    if(e.key!=="Enter"&&e.key!=="Go"&&e.key!=="Next")return;
    e.preventDefault();next();
  });
}

/* Оновлює підсвітку/лічильники (у режимі «По одній» — ще й вміст єдиного поля, не пересоздаючи його: клавіатура лишається). */
function paintCurrent(){var el=body.querySelector('.aceil-dims-current-value'),f=activeField();if(el)el.textContent=sideName(activeIndex)+' · '+(f?.value||'—')+' см';}
function paint(){
  var n=pts.length;
  if(mode==="all"){
    body.querySelectorAll(".aceil-dims-cell").forEach(function(c,k){c.classList.toggle("active",k===activeIndex);});paintCurrent();
  }else{
    var f=body.querySelector("input[data-di]"),lab=body.querySelector(".aceil-dims-single strong");
    if(f){if(f.dataset.di!==String(activeIndex)||f.dataset.boundWall!=="1"){f.dataset.di=String(activeIndex);f.value=fmt(draft[activeIndex]);f.dataset.boundWall="1";}f.setAttribute("aria-label",sideName(activeIndex)+", см");
      f.setAttribute("enterkeyhint",activeIndex===n-1?"done":"next");}
    if(lab)lab.textContent=sideName(activeIndex)+(isArc(activeIndex)?" 〜":"");
    body.querySelectorAll('[data-chip]').forEach(function(b){var i=+b.dataset.chip;b.classList.toggle('active',i===activeIndex);b.classList.toggle('filled',!!draft[i]);b.setAttribute('aria-pressed',String(i===activeIndex));});
    var chip=body.querySelector('[data-chip="'+activeIndex+'"]'),rail=body.querySelector('.aceil-dims-chips');if(chip&&rail){if(chip.offsetLeft<rail.scrollLeft)rail.scrollLeft=chip.offsetLeft;else if(chip.offsetLeft+chip.offsetWidth>rail.scrollLeft+rail.clientWidth)rail.scrollLeft=chip.offsetLeft+chip.offsetWidth-rail.clientWidth;}
  }
  countEl.textContent=(activeIndex+1)+"/"+n;
  prevBtn.disabled=activeIndex===0;
  modeBtn.textContent=mode==="all"?"По одній":"Усі стіни";
  nextBtn.textContent=keypadActive()?'Далі ›':'›';nextBtn.disabled=keypadActive()&&activeIndex===n-1;
}

function ensureVisible(){
  if(mode!=="all")return;
  var row=body.querySelector('.aceil-dims-cell[data-row="'+activeIndex+'"]');if(!row)return;
  var host=keypadActive()?body.querySelector('.aceil-dims-grid'):body;if(!host)return;
  var top=row.getBoundingClientRect().top-host.getBoundingClientRect().top+host.scrollTop,bottom=top+row.offsetHeight;
  if(top<host.scrollTop)host.scrollTop=Math.max(0,top-2);
  else if(bottom>host.scrollTop+host.clientHeight)host.scrollTop=bottom-host.clientHeight+2;
}
function focusField(){
  var f=mode==="all"?body.querySelector('input[data-di="'+activeIndex+'"]'):body.querySelector("input[data-di]");
  if(!f)return;
  if(keypadActive()){replaceOnDigit=true;ensureVisible();return;}
  try{f.focus({preventScroll:true});}catch(_){f.focus();}
  try{f.setSelectionRange(0,String(f.value).length);}catch(_){try{f.select();}catch(__){}}
  ensureVisible();
}

function go(i,focus){
  var n=pts.length;
  if(!commit())return;                            /* read the current fields before any navigation */
  activeIndex=Math.max(0,Math.min(n-1,i));
  paint();paintWall(activeIndex);
  if(focus!==false)focusField();
  else ensureVisible();
}
function next(){
  if(!commit())return;
  if(activeIndex<pts.length-1)go(activeIndex+1,true);
  else if(!keypadActive())apply();                                    /* після останньої сторони — «Побудувати» */
}
function setMode(m){
  if(!commit())return;if(document.activeElement&&body.contains(document.activeElement))document.activeElement.blur();mode=m;
  renderBody();paint();layout();paintWall(activeIndex);focusField();
}

/* ---------- відкриття / закриття / застосування ---------- */
function open(initialIndex){
  // A delayed auto-open or second gesture must never recreate a live draft.
  if(isOpen)return;
  if(typeof closed==="undefined"||!closed||pts.length<3){try{showToast("Спочатку замкніть контур");}catch(_){}return;}
  if(!layer)build();
  var n=pts.length,i;draft=[];draftPoints=pts;draftLengths=lengths;
  var generation=++openGeneration;
  for(i=0;i<n;i++)draft[i]=num(lengths[i]);
  mode=touchEntry()?"single":"all";activeIndex=Math.max(0,Math.min(n-1,Number.isFinite(+initialIndex)?+initialIndex:0));
  renderBody();
  layer.querySelector('.aceil-dims-prefs').hidden=true;focusBtn.setAttribute('aria-expanded','false');
  voiceStop();voice.btn.hidden=!(voiceSR()&&window.A_CEIL_VoiceNumber);
  isOpen=true;layer.hidden=false;document.body.classList.add("aceil-dims-open");
  bindViewport();paint();layout();paintWall(activeIndex);
  focusField();                                    /* синхронно в жесті дотику — інакше iOS не покаже клавіатуру */
  setTimeout(function(){if(isOpen&&generation===openGeneration)layout();},120);
}
function hide(redraw){
  if(!isOpen)return;
  isOpen=false;openGeneration++;cancelAnimationFrame(focusFrame);cancelAnimationFrame(syncRaf);focusCamera=null;focusKey='';draftPoints=null;draftLengths=null;voiceStop();layer.hidden=true;document.body.classList.remove("aceil-dims-open");
  try{if(layer.contains(document.activeElement))document.activeElement.blur();}catch(_){}
  try{_wallSideFlash=-1;}catch(_){}
  if(redraw!==false){try{draw();}catch(_){}}
}
// Both the original mobile stepper and PC inspector use this single commit path.
function commitMeasurements(values){
  var n=pts.length,i;
  for(i=0;i<n;i++)lengths[i]=num(values[i]);          /* preserve array identity */
  document.querySelectorAll("#tbl input[data-i]").forEach(function(f){
    var k=+f.dataset.i||0;f.value=lengths[k]||"";f.classList.toggle("filled",!!lengths[k]);
  });
  var per=document.getElementById("per");if(per)per.textContent=(_totalPerimeterCm()/100).toFixed(2);
  rebuild();saveState();
  setTimeout(function(){try{window["A·CEILMeasureConfidence"]&&typeof window["A·CEILMeasureConfidence"].notify==="function"&&window["A·CEILMeasureConfidence"].notify(true);}catch(e){window.__diagSilent&&window.__diagSilent(e);}},250);
}
function apply(){
  if(!isOpen)return;
  if(pts!==draftPoints||lengths!==draftLengths||pts.length!==draft.length){
    try{showToast("Креслення змінилося. Закрийте та знову відкрийте розміри.");}catch(_){}
    return;
  }
  if(!commit())return;
  var values=draft.slice();
  hide(false);
  commitMeasurements(values);
}
// Desktop caller must provide current room identity, never write a stale draft.
window.ACEILCommitDesktopMeasurements=function(values,expectedPoints,expectedLengths){
  if(!matchMedia("(min-width:1024px)").matches||isOpen||!closed||circleMode||
     pts!==expectedPoints||lengths!==expectedLengths||!Array.isArray(values)||values.length!==pts.length)return false;
  if(values.some(function(v){return v!==""&&(!Number.isFinite(Number(v))||Number(v)<=0)}))return false;
  commitMeasurements(values);return true;
};

/* ---------- голосовий ввід ----------
   Одна безперервна сесія розпізнавання (без перезапусків із таймера: iOS Safari їх блокує).
   Сказане число стає значенням активної сторони, далі те саме next(), що й по Enter;
   після останньої сторони next() викликає apply() — тобто «Побудувати» (мікрофон гаситься в hide()). */
function voiceSR(){return window.SpeechRecognition||window.webkitSpeechRecognition||null;}
function voiceSetHint(text,bad){
  if(!voice.hint)return;
  voice.hint.hidden=!text;voice.hint.textContent=text||"";voice.hint.classList.toggle("bad",!!bad);
}
function voiceUi(){
  if(!voice.btn)return;
  voice.btn.classList.toggle("on",voice.on);
  voice.btn.textContent=voice.on?"⏹":"🎤";
  voice.btn.setAttribute("aria-pressed",voice.on?"true":"false");
}
function voiceStop(keepHint){
  var r=voice.rec;voice.rec=null;voice.on=false;clearTimeout(voice.timer);voice.seen={};
  try{if(r)r.stop();}catch(_){}
  voiceUi();if(!keepHint)voiceSetHint("");
}
function voiceField(){
  return mode==="all"?body.querySelector('input[data-di="'+activeIndex+'"]'):body.querySelector("input[data-di]");
}
function voiceSetValue(v){
  var f=voiceField();if(!f)return;
  replaceOnDigit=false;f.value=v;f.dispatchEvent(new Event("input",{bubbles:true}));   /* той самий шлях, що й ручне введення */
}
function voiceHandle(raw){
  var VN=window.A_CEIL_VoiceNumber;if(!VN||!isOpen)return;
  var cmd=VN.command(raw),n=pts.length;
  if(cmd==="stop"){voiceStop();return;}
  if(cmd==="back"){go(activeIndex-1,true);voiceSetHint("Назад: "+sideName(activeIndex));return;}
  if(cmd==="next"){go(Math.min(n-1,activeIndex+1),true);voiceSetHint("Далі: "+sideName(activeIndex));return;}
  if(cmd==="clear"){voiceSetValue("");voiceSetHint("Очищено: "+sideName(activeIndex));return;}
  var r=VN.parse(raw);
  if(!r){voiceSetHint("Не зрозумів: «"+raw+"»",true);return;}
  var name=sideName(activeIndex);
  voiceSetValue(String(r.cm));
  voiceSetHint(name+" = "+r.cm+" см"+((r.cm<10||r.cm>3000)?" — перевірте":""),r.cm<10||r.cm>3000);
  next();
}
function voiceFlush(){
  Object.keys(voice.seen).forEach(function(k){
    var o=voice.seen[k],t=o.cur;
    if(!t||t===o.done)return;
    var add=(o.done&&t.indexOf(o.done)===0)?t.slice(o.done.length).trim():t;   /* Safari іноді віддає текст наростаючим рядком */
    o.done=t;
    if(add)voiceHandle(add);
  });
}
function voiceStart(){
  var SR=voiceSR();if(!SR||!isOpen)return;
  var r=new SR();
  r.lang="uk-UA";r.continuous=true;r.interimResults=true;r.maxAlternatives=1;
  voice.seen={};
  r.onresult=function(e){
    if(voice.rec!==r)return;
    var changed=false,last=e.results.length-1;
    for(var i=e.resultIndex;i<e.results.length;i++){
      var t=String(e.results[i][0].transcript||"").trim();
      var o=voice.seen[i]=voice.seen[i]||{done:"",cur:""};
      if(o.final&&t!==o.cur)o.done="";               /* той самий номер, нове висловлювання */
      o.cur=t;o.final=e.results[i].isFinal;changed=true;
    }
    if(changed){clearTimeout(voice.timer);voice.timer=setTimeout(voiceFlush,e.results[last].isFinal?50:1100);}
  };
  r.onerror=function(e){
    if(voice.rec!==r||e.error==="no-speech"||e.error==="aborted")return;
    var denied=e.error==="not-allowed"||e.error==="service-not-allowed";
    voiceStop(true);
    voiceSetHint(denied?"Мікрофон недоступний. Дозвольте його для сайту в Safari (або відкрийте сайт у вкладці Safari)":"Помилка мікрофона: "+e.error,true);
  };
  r.onend=function(){
    if(voice.rec!==r)return;
    voice.rec=null;voice.on=false;voiceUi();
    voiceSetHint("Мікрофон зупинився. Натисніть 🎤, щоб продовжити з "+sideName(activeIndex));
  };
  voice.rec=r;voice.on=true;
  try{r.start();}catch(_){voice.rec=null;voice.on=false;voiceSetHint("Не вдалося запустити мікрофон",true);}
  voiceUi();
  if(voice.on)voiceSetHint("Слухаю: "+sideName(activeIndex)+" (скажіть розмір у см)");
}

/* ---------- публічні точки входу ---------- */
function wallControlAt(clientX,clientY){
  var c=document.getElementById("cv"),rows=(window.__aceilShortWallHits||[]).concat(window.__aceilWLRows||[]);
  if(!c||!rows.length)return null;
  var r=c.getBoundingClientRect();if(!r.width||!r.height)return null;
  var px=(clientX-r.left)*(ACEILCanvas.width(c)/r.width),py=(clientY-r.top)*(ACEILCanvas.height(c)/r.height);
  for(var i=0;i<rows.length;i++){
    var q=rows[i];
    if(px>=q.x&&px<=q.x+q.w&&py>=q.y&&py<=q.y+q.h)return{i:q.i,action:q.action||"dimensions"};
  }
  return null;
}
function canvasGestureAllowed(e){
  var c=document.getElementById("cv"),t=e&&e.target;
  if(isOpen||!c||!t||t!==c)return false;
  /* The listeners below are intentionally installed in capture phase so the
     canvas control wins over the canvas' own drawing handlers.  Without this
     target guard, however, a tap inside a modal was interpreted only by its
     screen coordinates and could activate a wall/dimensions control hidden
     behind that modal (most visibly on the black-insert row on iPhone). */
  try{
    if(document.querySelector('.modal-overlay.open, [id$="Modal"].open'))return false;
  }catch(_){}
  return true;
}
function openWallListRow(e,point){
  if(!canvasGestureAllowed(e)||("button" in e&&(e.button!==0||(e.shiftKey&&matchMedia("(min-width:1024px)").matches))))return;
  try{if(typeof closed!=="undefined"&&!closed)return;}catch(_){}
  var hit=wallControlAt(point.clientX,point.clientY);if(!hit)return;
  if(hit.action==="wall"){
    if(typeof window.rmWallTapOpenV84!=="function")return;
    if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();
    try{if(typeof flashWallSide==="function")flashWallSide(hit.i);}catch(_){}
    window.__A_CEILSelectedSideV89=hit.i;
    window.rmWallTapOpenV84(hit.i);
    return;
  }
  if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();open(hit.i);
}
document.addEventListener("touchstart",function(e){var t=e.touches&&e.touches[0];if(e.touches&&e.touches.length===1&&t)openWallListRow(e,t)},{capture:true,passive:false});
document.addEventListener("mousedown",function(e){openWallListRow(e,e)},true);

window.openSideInputModal=open;                        /* плитка «Розміри», меню стіни, ПК-сайдбар */
window.openSideInputModalLegacy=legacyOpen;            /* старе вікно з дугами — для редактора кривих (#130) */
window.openAllSideInputsModalV11=open;                 /* кнопка «Ввести всі розміри» у старому вікні → нова таблиця */
try{openSideInputModal=open;}catch(_){}
try{openAllSideInputsModalV11=open;}catch(_){}
})();
