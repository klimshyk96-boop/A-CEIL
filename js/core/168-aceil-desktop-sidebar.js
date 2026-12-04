
(function(){
"use strict";
if(window.__aceilDesktopSidebarV1)return;
window.__aceilDesktopSidebarV1=true;

/* ============================================================
   A·CEIL — постійна бічна панель номенклатури для desktop (≥1024px)
   Не замінює модалку #elementsModal (вона й далі працює для
   редагування — на desktop просто центрується замість шторки знизу,
   див. CSS). Ця панель — легкий, синхронізований "вітринний" вигляд
   поруч із канвасом, щоб не відкривати модалку заради погляду на суму.
   ============================================================ */

function gid(x){return document.getElementById(x)}
function esc(s){
  try{if(typeof escapeHtml==="function")return escapeHtml(s)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]});
}
function items(){
  try{if(typeof elemItems!=="undefined"&&Array.isArray(elemItems))return elemItems}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return Array.isArray(window.elemItems)?window.elemItems:[];
}
function groups(){
  try{if(typeof elemGroups!=="undefined"&&Array.isArray(elemGroups))return elemGroups}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return Array.isArray(window.elemGroups)?window.elemGroups:[];
}
function money(v){
  var n=Number(v)||0;
  try{return new Intl.NumberFormat("uk-UA",{minimumFractionDigits:0,maximumFractionDigits:2}).format(n)+" ₴"}catch(_){return n.toFixed(2)+" ₴"}
}

function installDesktopCanvasStroke(){
  if(!window.matchMedia||!window.matchMedia("(min-width:901px)").matches)return;
  var canvas=gid("cv"),ctx=canvas&&canvas.getContext&&canvas.getContext("2d");
  if(!ctx||ctx.__aceilDesktopStrokeV1)return;
  var nativeStroke=ctx.stroke;
  var nativeFillText=ctx.fillText;
  var nativeStrokeText=ctx.strokeText;
  function smallerFont(font){
    return String(font||"").replace(/(\d+(?:\.\d+)?)px/,function(_,size){
      return Math.max(9,Number(size)*.9).toFixed(1)+"px";
    });
  }
  ctx.stroke=function(){
    var original=this.lineWidth;
    /* На великому екрані canvas масштабується сильніше, тому базовий
       контур візуально ставав грубим. Не потовщуємо його до 4 px, як у
       попередньому desktop-патчі, а акуратно обмежуємо двома пікселями. */
    if(String(this.strokeStyle).toLowerCase()==="#1d1d1f"&&original>=1.5)this.lineWidth=1.5;
    try{return nativeStroke.apply(this,arguments)}finally{this.lineWidth=original}
  };
  ctx.fillText=function(){
    var original=this.font;
    this.font=smallerFont(original);
    try{return nativeFillText.apply(this,arguments)}finally{this.font=original}
  };
  ctx.strokeText=function(){
    var original=this.font;
    this.font=smallerFont(original);
    try{return nativeStrokeText.apply(this,arguments)}finally{this.font=original}
  };
  ctx.__aceilDesktopStrokeV1=true;
}

/* PC camera: fixed fitted canvas; zoom/pan changes only the drawing view.
   Never change stored points, lengths or physical measurements. */
function installPcCamera(host,canvas){
  var desktop=window.matchMedia("(min-width:1024px)");
  var control=document.createElement("div");
  control.id="aceilDesktopCanvasZoom";
  control.innerHTML='<button type="button" data-dir="-1" aria-label="Зменшити масштаб">−</button><span id="aceilDesktopZoomValue">100%</span><button type="button" data-dir="1" aria-label="Збільшити масштаб">+</button><button type="button" class="adcz-fit" data-fit="1" aria-label="Скинути масштаб">1:1</button><button type="button" class="adcz-fit" data-whole="1" aria-label="Вмістити кімнату">Вмістити</button>';
  host.appendChild(control);
  var value=control.querySelector("span"),drag=null;
  function enabled(){return desktop.matches&&getComputedStyle(canvas).visibility!=="hidden"}
  function update(){if(value)value.textContent=Math.round(viewScale*100)+"%"}
  function fit(){
    if(!desktop.matches){
      canvas.style.removeProperty("width");canvas.style.removeProperty("height");
      canvas.style.removeProperty("max-width");control.style.display="none";window.ACEILPcWideViewport=false;window.ACEILExternalWallDimensions=false;ACEILCanvas.setSize(750,750);requestDraw();return;
    }
    control.style.display="";
    var toolbarHeight=parseFloat(getComputedStyle(host).getPropertyValue('--pc-toolbar'))||96;
    var w=Math.max(1,host.clientWidth-2),h=Math.max(1,host.clientHeight-toolbarHeight-2);
    // Uniform scale in both axes; extra width is a real drawable viewport.
    // Keep a 750-unit minimum on each axis for legacy geometry.
    var unit=750/Math.min(w,h),lw=Math.round(w*unit),lh=Math.round(h*unit);
    canvas.style.setProperty("width",w+"px","important");
    canvas.style.setProperty("height",h+"px","important");
    canvas.style.setProperty("max-width","none","important");
    window.ACEILPcWideViewport=true;
    window.ACEILExternalWallDimensions=true;
    var previous=ACEILCanvas.inspect();
    if(previous.width!==lw||previous.height!==lh){
      ACEILCanvas.setSize(lw,lh);
      requestDraw();
    }
    update();
  }
  function coordinates(clientX,clientY){
    var r=canvas.getBoundingClientRect();
    if(!r.width||!r.height)return null;
    return {x:(clientX-r.left)*ACEILCanvas.width(canvas)/r.width,y:(clientY-r.top)*ACEILCanvas.height(canvas)/r.height};
  }
  function zoom(next,anchor){
    var old=viewScale||1;
    next=Math.max(.5,Math.min(5,next));
    if(!anchor)anchor={x:ACEILCanvas.width(canvas)/2,y:ACEILCanvas.height(canvas)/2};
    viewOffsetX=anchor.x-(anchor.x-viewOffsetX)*next/old;
    viewOffsetY=anchor.y-(anchor.y-viewOffsetY)*next/old;
    viewScale=next;update();requestDraw();
  }
  canvas.addEventListener("wheel",function(e){
    if(!enabled()||e.ctrlKey||e.metaKey||!e.deltaY)return;
    e.preventDefault();
    zoom(viewScale*(e.deltaY<0?1.15:1/1.15),coordinates(e.clientX,e.clientY));
  },{passive:false});
  canvas.addEventListener("mousedown",function(e){
    if(!enabled()||e.button!==1)return;
    var p=coordinates(e.clientX,e.clientY);if(!p)return;
    e.preventDefault();e.stopImmediatePropagation();
    drag={p:p,x:viewOffsetX,y:viewOffsetY};
    canvas.classList.add("aceil-pc-panning");
  },true);
  window.addEventListener("mousemove",function(e){
    if(!drag)return;
    if(!(e.buttons&4)||!enabled()){end();return;}
    var p=coordinates(e.clientX,e.clientY);if(!p)return;
    e.preventDefault();e.stopImmediatePropagation();
    viewOffsetX=drag.x+p.x-drag.p.x;viewOffsetY=drag.y+p.y-drag.p.y;requestDraw();
  },true);
  function end(){drag=null;canvas.classList.remove("aceil-pc-panning")}
  window.addEventListener("mouseup",function(e){if(drag&&e.button===1){e.preventDefault();e.stopImmediatePropagation();end()}},true);
  window.addEventListener("blur",end);
  canvas.addEventListener("auxclick",function(e){if(enabled()&&e.button===1)e.preventDefault()});
  control.addEventListener("click",function(e){
    if(!enabled())return;
    var btn=e.target.closest("button");if(!btn)return;
    if(btn.dataset.whole){window.A·CEILShowWholeRoom();update();return;}
    if(btn.dataset.fit){resetZoom();update();return;}
    zoom(viewScale*(Number(btn.dataset.dir)>0?1.25:.8));
  });
  var frame=0;
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit)}
  window.addEventListener("resize",schedule);
  if(window.ResizeObserver)new ResizeObserver(schedule).observe(host);
  // Keep the zoom label synchronized with existing reset/room actions.
  if(window.ACEILCanvas)ACEILCanvas.afterDraw("pc-camera-label",update);
  var lastRoomPoints=null;
  ACEILCanvas.afterDraw("pc-center-loaded-room",function(){
    if(!desktop.matches||window.__A·CEILReportRendering||_reportMode||!closed||circleMode||pts.length<3)return;
    if(lastRoomPoints===pts)return;
    lastRoomPoints=pts;
    var ref=pts;
    requestAnimationFrame(function(){
      if(pts!==ref||!closed||!desktop.matches||window.__A·CEILReportRendering)return;
      if(viewScale===1&&viewOffsetX===0&&viewOffsetY===0&&typeof window.A·CEILShowWholeRoom==="function")window.A·CEILShowWholeRoom();
    });
  });
  fit();requestAnimationFrame(fit);
}

function installDesktopCanvasZoom(){
  if(!window.matchMedia||!window.matchMedia("(min-width:901px)").matches)return;
  var host=document.querySelector(".canvas-container"),canvas=gid("cv");
  if(!host||!canvas||gid("aceilDesktopCanvasZoom"))return;
  if(window.matchMedia("(min-width:1024px)").matches){installPcCamera(host,canvas);return;}
  var steps=[75,100,125,150],saved=Number(localStorage.getItem("aceil_desktop_canvas_zoom")||100);
  if(steps.indexOf(saved)<0)saved=100;
  var isUltrawide=window.matchMedia("(min-width:2400px) and (min-aspect-ratio:2/1)").matches;
  var fitOn=isUltrawide&&localStorage.getItem("aceil_desktop_canvas_fit")!=="0";
  var zoom=saved,control=document.createElement("div");
  control.id="aceilDesktopCanvasZoom";
  control.innerHTML='<button type="button" data-dir="-1" aria-label="Зменшити масштаб">−</button><span id="aceilDesktopZoomValue">100%</span><button type="button" data-dir="1" aria-label="Збільшити масштаб">+</button>'+
    (isUltrawide?'<button type="button" class="adcz-fit" data-fit="1" aria-label="Підігнати під висоту екрана">На всю висоту</button>':"");
  function fittedSize(){
    /* На desktop контейнер може бути значно більшим або меншим за нативні
       750 px canvas. Раніше 100% завжди означало 750 px, тому сітка навколо
       виглядала робочою, хоча події приймала лише центральна ділянка. */
    var style=window.getComputedStyle?getComputedStyle(host):null;
    var px=style?(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0):0;
    var py=style?(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0):0;
    var availableW=Math.max(240,host.clientWidth-px-4);
    var availableH=Math.max(240,host.clientHeight-py-56);
    return Math.max(240,Math.min(900,availableW,availableH));
  }
  function apply(){
    if(fitOn){
      var availH=host.clientHeight-96;
      if(availH<200)availH=window.innerHeight-260; // container not laid out yet on first call
      canvas.style.setProperty("height",Math.round(availH)+"px","important");
      canvas.style.setProperty("width","auto","important");
      canvas.style.setProperty("max-width","none","important");
    }else{
      canvas.style.setProperty("width",Math.round(fittedSize()*zoom/100)+"px","important");
      canvas.style.setProperty("max-width","none","important");
      canvas.style.setProperty("height","auto","important");
    }
    var value=gid("aceilDesktopZoomValue");if(value)value.textContent=zoom+"%";
    var fitBtn=control.querySelector(".adcz-fit");if(fitBtn)fitBtn.classList.toggle("on",fitOn);
    try{localStorage.setItem("aceil_desktop_canvas_zoom",String(zoom))}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }
  control.addEventListener("click",function(e){
    var fitBtn=e.target.closest&&e.target.closest("button[data-fit]");
    if(fitBtn){
      fitOn=!fitOn;
      try{localStorage.setItem("aceil_desktop_canvas_fit",fitOn?"1":"0")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
      apply();return;
    }
    var btn=e.target.closest&&e.target.closest("button[data-dir]");if(!btn)return;
    if(fitOn){fitOn=false;try{localStorage.setItem("aceil_desktop_canvas_fit","0")}catch(_){window.__diagSilent&&window.__diagSilent(_)}}
    var i=steps.indexOf(zoom),next=Math.max(0,Math.min(steps.length-1,i+Number(btn.getAttribute("data-dir"))));
    zoom=steps[next];apply();
  });
  var resizeFrame=0;
  function onResize(){
    if(resizeFrame)cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(function(){resizeFrame=0;apply()});
  }
  window.addEventListener("resize",onResize);
  if(window.ResizeObserver){
    try{new ResizeObserver(onResize).observe(host)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }
  host.appendChild(control);apply();
  requestAnimationFrame(apply);setTimeout(apply,300);
}

/* Той самий принцип іконки-за-назвою, що й isFilmItem()/category() у проєкті —
   тільки тут повертаємо id символу з вже існуючого спрайту #A·CEIL-icons-v1. */
function groupIconId(name){
  var n=String(name||"").toLowerCase();
  if(n.indexOf("плів")>=0||n.indexOf("полотно")>=0)return"rmi-film";
  if(n.indexOf("проф")>=0||n.indexOf("карниз")>=0||n.indexOf("багет")>=0||n.indexOf("тіньов")>=0||n.indexOf("парящ")>=0||n.indexOf("паряч")>=0)return"rmi-wrench";
  if(n.indexOf("встав")>=0||n.indexOf("шнур")>=0)return"rmi-insert";
  if(n.indexOf("освіт")>=0||n.indexOf("світ")>=0||n.indexOf("люстр")>=0||n.indexOf("led")>=0)return"rmi-light";
  return"rmi-folder";
}
function ico(id,cls){return '<svg class="'+(cls||"rm-ico")+'" aria-hidden="true"><use href="#'+id+'"></use></svg>'}

function textOf(id,fallback){var el=gid(id);return el?String(el.textContent||"").trim():(fallback||"—")}
function switchDesktopTab(name){
  var estimate=gid("adsbEstimatePanel"),room=gid("adsbRoomPanel");
  if(estimate)estimate.hidden=name!=="estimate";
  if(room)room.hidden=name!=="room";
  document.querySelectorAll("#aceilDesktopSidebar .adsb-tab").forEach(function(btn){
    btn.classList.toggle("active",btn.getAttribute("data-tab")===name);
  });
}
function applyDesktopSearch(){
  var input=gid("adsbSearch"),q=String(input&&input.value||"").toLowerCase().trim();
  document.querySelectorAll("#adsbGroups .adsb-grp").forEach(function(group){
    var groupMatch=String(group.getAttribute("data-name")||"").indexOf(q)>=0,visible=0;
    group.querySelectorAll(".adsb-row").forEach(function(row){
      var show=!q||groupMatch||String(row.getAttribute("data-name")||"").indexOf(q)>=0;
      row.style.display=show?"":"none";if(show)visible++;
    });
    group.style.display=(!q||groupMatch||visible)?"":"none";
  });
}

/* Desktop inspector: draft stays separate from the current room until Apply.
   Existing mobile stepper is always available via the full editor button. */
var pcDraft=null,pcFrame=0;
function pcActive(){return matchMedia("(min-width:1024px)").matches}
function pcRoomReady(){return typeof closed!=="undefined"&&closed&&!circleMode&&Array.isArray(pts)&&pts.length>=3}
function pcSnapshot(){
  if(!pcRoomReady())return null;
  return {points:pts,lengths:lengths,signature:JSON.stringify([pts,lengths,wallTypes]),values:pts.map(function(_,i){return Number(lengths[i])>0?String(lengths[i]):""})};
}
function pcMatches(snapshot,current){
  return snapshot&&current&&snapshot.points===current.points&&snapshot.lengths===current.lengths&&snapshot.signature===current.signature;
}
function pcMessage(message){var el=gid("adsbDimsMessage");if(el)el.textContent=message||""}
function pcRenderDimensions(){
  var form=gid("adsbDimensions"),fields=gid("adsbDimsFields");
  if(!form||!fields)return;
  form.hidden=!pcActive();if(!pcActive())return;
  var current=pcSnapshot(),old=pcDraft,stale=old&&old.dirty&&!pcMatches(old,current);
  if(pcMatches(old,current))return;
  pcDraft=current;
  fields.replaceChildren();
  fields.style.setProperty('--pc-dim-rows',String(current?Math.ceil(current.values.length/2):1));
  if(!current){
    pcMessage(stale?"Кімната змінилася — чернетку скасовано.":"Спочатку замкніть контур.");
    gid("adsbDimsApply").disabled=true;gid("adsbDimsCancel").disabled=true;
    return;
  }
  current.dirty=false;
  current.values.forEach(function(value,i){
    var row=document.createElement("label"),name=document.createElement("span"),input=document.createElement("input");
    row.className="adsb-dim-row";
    name.textContent=NL(i)+NL((i+1)%current.values.length)+(wallTypes[i]==="arc"?" · хорда":"");
    input.type="text";input.inputMode="decimal";input.autocomplete="off";input.dataset.side=String(i);
    input.value=value;input.placeholder="см";input.setAttribute("aria-label",name.textContent+" (см)");
    row.append(name,input);fields.appendChild(row);
  });
  gid("adsbDimsApply").disabled=true;gid("adsbDimsCancel").disabled=true;
  pcMessage(stale?"Кімната або розміри змінилися — чернетку скасовано.":"Розміри в сантиметрах. Enter — наступне поле.");
}
function pcCancel(){
  pcDraft=null;pcRenderDimensions();
}
function pcOpenDimensions(){
  gid("main-area")?.classList.remove("aceil-pc-side-collapsed");
  if(!pcRoomReady()){showToast("Спочатку замкніть контур");return}
  switchDesktopTab("room");pcRenderDimensions();
  var first=gid("adsbDimsFields")?.querySelector("input");if(first){first.focus();first.select();}
}
function pcEditorAvailable(){
  var canvas=gid("cv"),auth=gid("authScreen");
  return pcActive()&&canvas&&getComputedStyle(canvas).visibility!=="hidden"&&
    (!auth||auth.classList.contains("hidden")||getComputedStyle(auth).display==="none")&&
    !document.body.classList.contains("aceil-dims-open")&&
    !document.querySelector('.modal-overlay.open,[id$="Modal"].open,#rmWallTapMenuV84.open');
}
/* PC selection overlay is a DOM sibling of the live canvas, never part of
   the renderer, report, thumbnail or room snapshot. Existing tools keep
   their normal clicks; a normal click selects a wall/vertex/light for inspection. */
function installPcWorkspace(card){
  var canvas=gid("cv"),host=canvas.parentElement,main=gid("main-area"),zoomBar=gid("aceilDesktopCanvasZoom");
  var ns="http://www.w3.org/2000/svg",overlay=document.createElementNS(ns,"svg");
  overlay.id="aceilPcSelectionOverlay";overlay.setAttribute("aria-hidden","true");
  overlay.setAttribute("pointer-events","none");host.appendChild(overlay);
  var toolbar=document.createElement("div");toolbar.id="aceilPcPanelControls";
  toolbar.innerHTML='<button type="button" data-panel="tools" aria-label="Панель інструментів" aria-pressed="false" title="Згорнути або повернути інструменти">☰</button><button type="button" data-panel="side" aria-label="Права панель" aria-pressed="false" title="Згорнути або повернути властивості">▥</button>';
  host.appendChild(toolbar);
  var rail=gid("A·CEILToolPanel"),heading=document.createElement("h2");
  heading.id="aceilPcRailHeading";heading.textContent="Інструменти";heading.style.margin="0";rail.prepend(heading);
  var lightButton=document.createElement("button");lightButton.type="button";lightButton.id="aceilPcLightTool";lightButton.className="tile-btn tile-blue";lightButton.innerHTML='<span class="tile-icon">'+ico("rmi-light")+'</span><span class="tile-btn-label">Освітлення</span>';lightButton.addEventListener("click",function(){openRmLightStart()});
  var reportButton=rail.querySelector('button[onclick="openReportSettings()"]');
  // Dedicated desktop shortcut follows the approved seven-card rail.
  lightButton.hidden=false;lightButton.innerHTML+='<span class="tile-sub">Світильники та схеми</span>';rail.insertBefore(lightButton,rail.querySelector(".tile-red"));
  var view=document.createElement("section");view.id="aceilPcViewControls";
  view.innerHTML='<h3>Вигляд</h3><label><input type="checkbox" data-view="grid" checked> Сітка</label><label><input type="checkbox" data-view="snap" checked> Прив’язка 90°</label><label><input type="checkbox" data-view="dimensions" checked> Розміри</label><label><input type="checkbox" data-view="angles" checked> Кути</label>';
  rail.insertBefore(view,rail.querySelector(".tile-red"));
  window.ACEILPcView={grid:true,dimensions:true,angles:true,snap:ACEILContour.snapEnabled()};
  view.querySelector('[data-view="snap"]').checked=ACEILContour.snapEnabled();
  view.addEventListener("change",function(e){var key=e.target.dataset.view;if(!key)return;if(key==='snap')ACEILContour.setSnap(e.target.checked);else window.ACEILPcView[key]=e.target.checked;canvas.classList.toggle("aceil-pc-no-grid",!window.ACEILPcView.grid);requestDraw()});
  var brand=document.querySelector("#rpCockpit .rpc-brand");
  if(brand&&!gid("aceilPcWordmark")){var word=document.createElement("span");word.id="aceilPcWordmark";word.textContent="A-CEIL PRO";brand.insertBefore(word,gid("rpcProjectName"));}

  // Use one explicit vector icon family on the desktop, preserving mobile markup.
  var shapes=[
    '<rect x="4" y="4" width="16" height="16"/><circle cx="4" cy="4" r="1.8"/><circle cx="20" cy="4" r="1.8"/><circle cx="20" cy="20" r="1.8"/><circle cx="4" cy="20" r="1.8"/>',
    '<path d="M4 20 20 4M4 13v7h7M13 4h7v7"/>',
    '<path d="M3 5v14M21 5v14M3 12h18"/>',
    '<path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
    '<rect x="5" y="4" width="14" height="18" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M8 10h8M8 14h8M8 18h6"/>',
    '<path d="m12 2 10 5v10l-10 5-10-5V7Zm0 10 10-5M12 12 2 7m10 5v10"/>',
    '<path d="M8 16c0-2-3-3.5-3-7a7 7 0 0 1 14 0c0 3.5-3 5-3 7l-1 2H9Zm2 5h4"/>'
  ];
  function pcIcon(body){return '<svg class="pc-outline-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'}
  var cards=Array.from(rail.querySelectorAll(".tile-btn")).filter(function(b){return !b.classList.contains("tile-red")});
  cards.forEach(function(b,i){var icon=b.querySelector(".tile-icon");if(icon&&shapes[i])icon.innerHTML=pcIcon(shapes[i])});
  var metrics=document.querySelectorAll("#rpCockpit .rpc-metric:not(.rpc-metric-sum) .rpc-metric-icon");
  [shapes[0],shapes[2],'<path d="M4 20h16M4 20 18 4M11 20a7 7 0 0 0-2-5"/>',shapes[5]].forEach(function(shape,i){if(metrics[i])metrics[i].innerHTML=pcIcon(shape)});
  var roomMetrics=gid("adsbRoomPanel").querySelectorAll(".adsb-room-grid>div");
  [shapes[0],shapes[2],'<path d="M4 20h16M4 20 18 4"/>','<path d="M4 20h16M4 20 18 4"/>'].forEach(function(shape,i){if(roomMetrics[i])roomMetrics[i].insertAdjacentHTML("afterbegin",pcIcon(shape))});
  var emptyHint=document.createElement("div");emptyHint.id="aceilPcEmptyHint";
  emptyHint.innerHTML="<strong>Нова кімната</strong>Натисніть на поле, щоб поставити першу вершину.<br>Або виберіть готову фігуру ліворуч.";
  host.appendChild(emptyHint);
  var badge=document.createElement("span");badge.id="aceilPcWorkspaceBadge";badge.textContent="PC Workspace 7";badge.title="ПК-редактор · прямокутне полотно";toolbar.appendChild(badge);
  var grip=document.createElement("button");grip.type="button";grip.id="aceilPcInspectorGrip";grip.setAttribute("aria-label","Змінити ширину правої панелі");grip.title="Перетягніть або використайте стрілки";
  main.appendChild(grip);
  function resizeInspector(width){main.style.setProperty("--aceil-pc-inspector",Math.round(Math.max(240,Math.min(Math.min(640,innerWidth*.36),width)))+"px");}
  grip.addEventListener("pointerdown",function(e){
    if(e.button!==0)return;e.preventDefault();grip.setPointerCapture(e.pointerId);
    var start=e.clientX,w=card.getBoundingClientRect().width;
    function move(ev){resizeInspector(w+start-ev.clientX)}
    function stop(){grip.removeEventListener("pointermove",move);grip.removeEventListener("pointerup",stop);grip.removeEventListener("pointercancel",stop)}
    grip.addEventListener("pointermove",move);grip.addEventListener("pointerup",stop);grip.addEventListener("pointercancel",stop);
  });
  grip.addEventListener("keydown",function(e){if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;e.preventDefault();resizeInspector(card.getBoundingClientRect().width+(e.key==="ArrowLeft"?24:-24));});
  var selection=document.createElement("section");selection.id="adsbSelection";
  selection.innerHTML='<b>Вибраний елемент</b><div id="adsbSelectionInfo">Натисніть на стіну, вершину або світильник</div><div class="adsb-selection-actions"><button type="button" id="adsbSelectionEdit" hidden>Редагувати</button><button type="button" id="adsbSelectionClear" hidden>Зняти вибір</button></div>';
  gid("adsbRoomPanel").insertBefore(selection,gid("adsbDimensions"));
  var nav=document.createElement("div");nav.id="adsbRoomNavigation";
  nav.innerHTML='<button type="button" data-step="-1" aria-label="Попередня кімната">‹</button><select aria-label="Кімната проєкту"></select><button type="button" data-step="1" aria-label="Наступна кімната">›</button>';
  gid("adsbRoomPanel").insertBefore(nav,selection);
  var film=gid("adsbRoomFilm");if(film){film.tabIndex=0;film.setAttribute("role","button");film.title="Обрати колір і фактуру полотна";film.addEventListener("click",function(){window.A_CEILColorPicker?.open()});film.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();window.A_CEILColorPicker?.open()}});}
  var pick=nav.querySelector("select"),navKey="",selected=null,hover=null,frame=0;
  function identity(){return [pts,lightMarks,typeof _activeObjectId==="undefined"?null:_activeObjectId,window._activeRoomId,typeof _activeRoomIdx==="undefined"?null:_activeRoomIdx]}
  function same(a,b){return !!a&&!!b&&a.length===b.length&&a.every(function(v,i){return v===b[i]})}
  function valid(item){
    return item&&same(item.identity,identity())&&
      (item.kind==="light"?lightMarks[item.i]===item.ref:pts[item.i]&&pts[item.i]===item.ref);
  }
  function hit(e){
    if(!pcEditorAvailable()||!closed||circleMode||lightMode||diagonalMode||window.A·CEILCanvasCleanView)return null;
    var r=canvas.getBoundingClientRect(),sc=viewScale||1;
    function screen(p){return{x:r.left+(p.x*sc+viewOffsetX)*r.width/ACEILCanvas.width(canvas),y:r.top+(p.y*sc+viewOffsetY)*r.height/ACEILCanvas.height(canvas)}}
    function distance(p){var q=screen(p);return Math.hypot(q.x-e.clientX,q.y-e.clientY)}
    var best=null,d=11;
    lightMarks.forEach(function(m,i){if(!m)return;var n=distance(m);if(n<d){d=n;best={kind:"light",i:i,ref:m}}});
    if(!best)pts.forEach(function(p,i){var n=distance(p);if(n<d){d=n;best={kind:"vertex",i:i,ref:p}}});
    if(!best){
      var p=getCanvasPoint(e.clientX,e.clientY),i=findWallSideHit(p.x,p.y);
      // Straight walls only: do not highlight the chord of a curved wall.
      if(i>=0&&wallTypes[i]!=="arc"&&!(arcPoints[i]&&arcPoints[i].length))best={kind:"wall",i:i,ref:pts[i]};
    }
    if(best)best.identity=identity();
    return best;
  }
  function syncNav(){
    var row=gid("roomTabsRow"),buttons=row?Array.from(row.querySelectorAll("button")):[];
    var index=typeof _activeRoomIdx==="number"?_activeRoomIdx:0;
    var key=JSON.stringify([buttons.map(function(b){return b.textContent}),index]);
    nav.hidden=buttons.length<2;
    if(key===navKey)return;
    navKey=key;pick.replaceChildren();
    buttons.forEach(function(b,i){var o=document.createElement("option");o.value=String(i);o.textContent=b.textContent.trim();pick.appendChild(o)});
    pick.value=String(index);
    nav.querySelector('[data-step="-1"]').disabled=index<=0;
    nav.querySelector('[data-step="1"]').disabled=index>=buttons.length-1;
  }
  function switchRoom(index){
    var row=gid("roomTabsRow"),buttons=row?row.querySelectorAll("button"):[];
    if(!buttons[index])return;
    if(pcDraft&&pcDraft.dirty){pcMessage("Спочатку застосуйте або скасуйте розміри.");syncNav();pick.value=String(_activeRoomIdx);return;}
    buttons[index].click();selected=null;hover=null;schedule();
  }
  nav.addEventListener("click",function(e){var b=e.target.closest("button[data-step]");if(b)switchRoom(Number(pick.value)+Number(b.dataset.step))});
  pick.addEventListener("change",function(){switchRoom(Number(pick.value))});
  function info(){
    var label=gid("adsbSelectionInfo"),edit=gid("adsbSelectionEdit"),clear=gid("adsbSelectionClear"),s=valid(selected)?selected:null;
    edit.hidden=!s||s.kind==="vertex";clear.hidden=!s;
    if(!s){label.textContent="Натисніть на стіну, вершину або світильник";return;}
    if(s.kind==="wall"){var n=Number(lengths[s.i]);label.textContent="Стіна "+NL(s.i)+NL((s.i+1)%pts.length)+" · "+(n>0?n+" см":"розмір не введено");}
    else if(s.kind==="vertex"){label.textContent="Вершина "+NL(s.i);}
    else{var m=lightMarks[s.i],t=(lightTypes||DEFAULT_LIGHT_TYPES).find(function(t){return t.id===m.type});label.textContent=(t?t.label:"Світильник")+(Number.isFinite(m.coordX)&&Number.isFinite(m.coordY)?" · X "+m.coordX+" см / Y "+m.coordY+" см":"");}
  }
  function paint(){
    frame=0;syncNav();
    emptyHint.hidden=!pcEditorAvailable()||pts.length>0||circleMode;
    if(!valid(selected))selected=null;
    if(!valid(hover))hover=null;
    info();overlay.replaceChildren();
    if(!pcEditorAvailable()||window.A·CEILCanvasCleanView)return;
    var r=canvas.getBoundingClientRect(),hr=host.getBoundingClientRect();
    if(!r.width||!r.height)return;
    overlay.style.left=(r.left-hr.left-host.clientLeft+host.scrollLeft)+"px";
    overlay.style.top=(r.top-hr.top-host.clientTop+host.scrollTop)+"px";
    overlay.style.width=r.width+"px";overlay.style.height=r.height+"px";
    overlay.setAttribute("viewBox","0 0 "+r.width+" "+r.height);
    function screen(p){return{x:(p.x*viewScale+viewOffsetX)*r.width/ACEILCanvas.width(canvas),y:(p.y*viewScale+viewOffsetY)*r.height/ACEILCanvas.height(canvas)}}
    function mark(item,color){
      if(!item)return;
      var p=screen(item.ref),shape=document.createElementNS(ns,item.kind==="wall"?"line":"circle");
      if(item.kind==="wall"){var q=screen(pts[(item.i+1)%pts.length]);shape.setAttribute("x1",p.x);shape.setAttribute("y1",p.y);shape.setAttribute("x2",q.x);shape.setAttribute("y2",q.y);}
      else{shape.setAttribute("cx",p.x);shape.setAttribute("cy",p.y);shape.setAttribute("r",item.kind==="light"?12:8);}
      shape.setAttribute("stroke",color);shape.setAttribute("stroke-width",item.kind==="wall"?4:2.5);shape.setAttribute("fill","none");shape.setAttribute("stroke-linecap","round");overlay.appendChild(shape);
    }
    mark(selected,"#2563eb");if(!selected||!hover||selected.kind!==hover.kind||selected.i!==hover.i)mark(hover,"#f59e0b");
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  canvas.addEventListener("mousemove",function(e){if(e.buttons){hover=null;schedule();return;}hover=hit(e);schedule()});
  canvas.addEventListener("mouseleave",function(){hover=null;schedule()});
  // Native dimension chips, wall marks and diagonal controls keep priority.
  // Selection needs no keyboard modifier and never intercepts tool modes.
  function selectionHit(e){
    if(e.target!==canvas||e.button!==0)return null;
    var item=hit(e);if(!item)return null;
    var p=getCanvasPoint(e.clientX,e.clientY);
    if(item.kind==="wall"&&findWallMarkHit(p.x,p.y)>=0)return null;
    if(item.kind!=="light"&&typeof _autoDiagHitAt==="function"&&_autoDiagHitAt(e.clientX,e.clientY))return null;
    return item;
  }
  document.addEventListener("click",function(e){
    var item=selectionHit(e);if(!item)return;
    e.preventDefault();e.stopImmediatePropagation();selected=item;
    main.classList.remove("aceil-pc-side-collapsed");syncPanels();
    switchDesktopTab("room");schedule();
    if(item.kind==="wall"&&typeof window.rmWallTapOpenV84==="function")window.rmWallTapOpenV84(item.i);
  },true);
  canvas.addEventListener("dblclick",function(e){
    var item=selectionHit(e);if(!item)return;
    selected=item;gid("adsbSelectionEdit").click();schedule();
  });
  gid("adsbSelectionClear").addEventListener("click",function(){selected=null;schedule()});
  gid("adsbSelectionEdit").addEventListener("click",function(){
    if(!valid(selected))return;
    if(selected.kind==="wall"){pcOpenDimensions();var input=gid("adsbDimsFields").querySelector('input[data-side="'+selected.i+'"]');if(input){input.focus();input.select()}}
    else if(selected.kind==="light"&&selected.ref.id)openLightEditModal(selected.ref.id);
  });
  function syncPanels(){
    toolbar.querySelectorAll("button").forEach(function(b){b.setAttribute("aria-pressed",String(main.classList.contains("aceil-pc-"+b.dataset.panel+"-collapsed")))});
    schedule();
  }
  toolbar.addEventListener("click",function(e){var b=e.target.closest("button[data-panel]");if(!b)return;main.classList.toggle("aceil-pc-"+b.dataset.panel+"-collapsed");syncPanels()});
  // Native room tabs remain the source of truth, including save/switch flow.
  var observer=new MutationObserver(function(records){if(records.some(function(rec){return Array.from(rec.addedNodes).concat(Array.from(rec.removedNodes)).some(function(n){return n.id==="roomTabsRow"})}))schedule()});
  observer.observe(host,{childList:true});
  ACEILCanvas.afterDraw("pc-selection-overlay",schedule);
  window.addEventListener("resize",schedule);
  schedule();
}

function installPcInspector(card){
  if(!pcActive())return;
  var form=document.createElement("form");
  form.id="adsbDimensions";
  form.innerHTML='<div class="adsb-dim-head"><b>Розміри стін, см</b><button type="button" id="adsbDimsFull">Повний редактор</button></div><div id="adsbDimsFields"></div><div id="adsbDimsMessage" role="status"></div><div class="adsb-dim-actions"><button type="button" id="adsbDimsCancel" disabled>Скасувати</button><button type="submit" id="adsbDimsApply" disabled>Побудувати</button></div>';
  gid("adsbRoomPanel").appendChild(form);
  form.addEventListener("input",function(e){
    if(!pcDraft||!e.target.matches("input[data-side]"))return;
    pcDraft.dirty=true;gid("adsbDimsApply").disabled=false;gid("adsbDimsCancel").disabled=false;
    pcMessage("Є незастосовані зміни");
  });
  form.addEventListener("keydown",function(e){
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();pcCancel();return;}
    if(e.key!=="Enter"||!e.target.matches("input[data-side]"))return;
    e.preventDefault();
    var next=form.querySelector('input[data-side="'+(Number(e.target.dataset.side)+1)+'"]');
    if(next){next.focus();next.select()}else if(!gid("adsbDimsApply").disabled)form.requestSubmit();
  });
  form.addEventListener("submit",function(e){
    e.preventDefault();
    if(!pcDraft||!pcDraft.dirty)return;
    if(!pcMatches(pcDraft,pcSnapshot())){pcRenderDimensions();return;}
    var values=Array.from(form.querySelectorAll("input[data-side]")).map(function(f){return f.value.trim().replace(",",".")});
    if(values.some(function(v){return v!==""&&(!/^\d+(?:\.\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<=0)})){
      pcMessage("Введіть додатні числа або залиште невідомий розмір порожнім.");return;
    }
    var draft=pcDraft;
    if(typeof window.ACEILCommitDesktopMeasurements!=="function"||!window.ACEILCommitDesktopMeasurements(values,draft.points,draft.lengths)){
      pcMessage("Не вдалося застосувати. Перевірте поточну кімнату.");return;
    }
    pcDraft=null;pcRenderDimensions();pcMessage("Розміри застосовано.");
  });
  gid("adsbDimsCancel").addEventListener("click",pcCancel);
  gid("adsbDimsFull").addEventListener("click",function(){
    if(pcDraft&&pcDraft.dirty){pcMessage("Спочатку застосуйте або скасуйте зміни.");return}
    window.openSideInputModal();
  });
  document.addEventListener("click",function(e){
    if(!pcActive())return;
    var button=e.target.closest&&e.target.closest('button[onclick="openSideInputModal()"]');
    if(!button||!button.closest("#A·CEILToolPanel,#adsbRoomPanel"))return;
    e.preventDefault();e.stopImmediatePropagation();pcOpenDimensions();
  },true);
  document.addEventListener("keydown",function(e){
    if(!pcEditorAvailable()||e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
       e.target.closest("input,textarea,select,button,a,[contenteditable], [role=dialog]"))return;
    if(e.code==="KeyD"){e.preventDefault();pcOpenDimensions();}
    else if(e.code==="KeyE"){e.preventDefault();switchDesktopTab("estimate");}
    else if(e.code==="Digit0"){e.preventDefault();resetZoom();}
  });
  var canvas=gid("cv");
  canvas.addEventListener("contextmenu",function(e){
    if(!pcEditorAvailable()||!pcRoomReady()||lightMode||diagonalMode)return;
    var p=getCanvasPoint(e.clientX,e.clientY),side=findWallSideHit(p.x,p.y);
    if(side<0||typeof window.rmWallTapOpenV84!=="function")return;
    e.preventDefault();e.stopImmediatePropagation();
    flashWallSide(side);window.rmWallTapOpenV84(side);
  });
  ACEILCanvas.afterDraw("pc-dimension-inspector",function(){
    if(pcFrame)return;
    pcFrame=requestAnimationFrame(function(){pcFrame=0;pcRenderDimensions()});
  });
  pcRenderDimensions();
  installPcWorkspace(card);
}

function buildShell(){
  var host=document.querySelector(".panel-column");
  if(!host)return false;
  if(!gid("aceilDesktopSidebar")){
    var card=document.createElement("div");
    card.id="aceilDesktopSidebar";
    card.innerHTML=
      '<div class="adsb-tabs">'+
        '<button type="button" class="adsb-tab active" data-tab="estimate">Кошторис</button>'+
        '<button type="button" class="adsb-tab" data-tab="room">Кімната</button>'+
      '</div>'+
      '<div id="adsbEstimatePanel" class="adsb-panel">'+
        '<div class="adsb-head"><div><div class="adsb-title">Номенклатура</div><div class="adsb-meta" id="adsbMeta">0 груп · 0 позицій</div></div><button type="button" class="adsb-head-action" onclick="openElementsModal()" aria-label="Налаштувати">'+ico("rmi-wrench")+'</button></div>'+
        '<label class="adsb-search">⌕<input id="adsbSearch" type="search" placeholder="Пошук позиції…"></label>'+
        '<div id="adsbCatalogSummary"></div><div id="adsbGroups"></div>'+
        '<div class="adsb-total"><div><span>До сплати</span><b id="adsbTotal">₴0</b></div></div>'+
        '<div class="adsb-actions"><button type="button" onclick="openElementsModal()">'+ico("rmi-pencil")+' Редагувати</button><button type="button" class="primary" onclick="openReportSettings()">'+ico("rmi-report")+' Створити звіт</button></div>'+
      '</div>'+
      '<div id="adsbRoomPanel" class="adsb-panel" hidden>'+
        '<div class="adsb-head"><div><div class="adsb-title">Параметри кімнати</div><div class="adsb-meta">Поточний макет</div></div></div>'+
        '<div class="adsb-room-grid"><div><span>Площа</span><b id="adsbRoomArea">—</b></div><div><span>Периметр</span><b id="adsbRoomPer">—</b></div><div><span>Внутр. кути</span><b id="adsbRoomIn">—</b></div><div><span>Зовн. кути</span><b id="adsbRoomOut">—</b></div></div>'+
        '<div class="adsb-property"><span>Кімната</span><b id="adsbRoomName">1</b></div>'+
        '<div class="adsb-property"><span>Полотно</span><b id="adsbRoomFilm">M303 · AUTO</b></div>'+
        '<div class="adsb-room-actions"><button type="button" onclick="openSideInputModal()">'+ico("rmi-measure")+' Розміри</button><button type="button" onclick="openRmLightStart()">'+ico("rmi-light")+' Світло</button><button type="button" onclick="openElementsModal()">'+ico("rmi-elements")+' Елементи</button><button type="button" onclick="openProjectsModal()">'+ico("rmi-folder")+' Проєкти</button></div>'+
      '</div>';
    host.insertBefore(card,host.firstChild);
    card.querySelectorAll(".adsb-tab").forEach(function(btn){btn.addEventListener("click",function(){switchDesktopTab(btn.getAttribute("data-tab"))})});
    var search=gid("adsbSearch");if(search)search.addEventListener("input",applyDesktopSearch);
    installPcInspector(card);
    if(pcActive())switchDesktopTab("room");
  }
  var legacy=gid("aceilDesktopQuickActions");if(legacy)legacy.remove();
  return true;
}

function render(){
  if(!buildShell())return;
  var body=gid("adsbGroups"),badge=gid("adsbBadge"),totalEl=gid("adsbTotal");
  if(!body)return;

  var byGroup={},allItems=items().filter(Boolean);
  allItems.forEach(function(it){
    var qty=Number(it&&it.qty)||0;
    if(qty<=0)return;
    var gidKey=String(it.groupId||"_none");
    (byGroup[gidKey]=byGroup[gidKey]||[]).push(it);
  });

  var rows=[],grandTotal=0,groupCount=0,itemCount=0;
  var displayGroups=groups().filter(Boolean).slice(),known=new Set(displayGroups.map(function(g){return String(g.id)}));
  Object.keys(byGroup).forEach(function(id){if(!known.has(id))displayGroups.push({id:id,name:"Без групи"})});
  displayGroups.forEach(function(g){
    var list=byGroup[String(g.id)];
    if(!list||!list.length)return;
    groupCount++;itemCount+=list.length;
    var subtotal=0;
    var itemsHtml=list.map(function(it){
      var line=(Number(it.qty)||0)*(Number(it.price)||0);
      subtotal+=line;
      return '<div class="adsb-row" data-name="'+esc(String(it.name||"").toLowerCase())+'">'+
        '<div class="adsb-rn">'+esc(it.name||"Позиція")+'</div>'+
        '<div class="adsb-rq">'+(Number(it.qty)||0)+' '+esc(it.unit||"")+'</div>'+
        '<div class="adsb-rp">'+money(line)+'</div>'+
      '</div>';
    }).join("");
    grandTotal+=subtotal;
    rows.push(
      '<div class="adsb-grp" data-name="'+esc(String(g.name||"").toLowerCase())+'">'+
        '<div class="adsb-grp-head">'+ico(groupIconId(g.name),"rm-ico adsb-grp-ico")+
          '<div class="adsb-grp-name">'+esc(g.name||"Група")+'</div>'+
          '<div class="adsb-grp-sum">'+money(subtotal)+'</div>'+
        '</div>'+itemsHtml+
      '</div>'
    );
  });

  body.innerHTML=rows.length?rows.join(""):'<div class="adsb-empty">'+ico("rmi-folder")+'<div>Ще немає заповнених позицій</div></div>';
  if(badge)badge.textContent=groupCount+(groupCount===1?" група":groupCount>=2&&groupCount<=4?" групи":" груп");
  var meta=gid("adsbMeta");if(meta)meta.textContent=groupCount+" груп · "+itemCount+" позицій";
  if(totalEl)totalEl.textContent=money(grandTotal);
  var summary=gid("adsbCatalogSummary");
  if(summary){
    var catalog=window.__A·CEILNomenCatalogV339,fullCount=catalog&&Array.isArray(catalog.items)?catalog.items.length:null;
    summary.replaceChildren();
    summary.append(document.createTextNode("У кошторисі: "+itemCount+" · Каталог: "+(fullCount===null?allItems.length:fullCount)+" поз. "));
    var openCatalog=document.createElement("button");openCatalog.type="button";openCatalog.textContent="Усі позиції";openCatalog.onclick=function(){openElementsModal()};summary.append(openCatalog);
    summary.append(document.createTextNode(" · "));
    var refresh=document.createElement("button");refresh.type="button";refresh.textContent="Оновити з хмари";refresh.onclick=async function(){try{var ok=await window.ACEILRefreshCatalogNow?.();showToast(ok?"Номенклатуру оновлено":"Не вдалося завантажити номенклатуру")}catch(e){showToast("Помилка завантаження номенклатури")}};summary.append(refresh);
  }
  var area=gid("adsbRoomArea"),per=gid("adsbRoomPer"),inc=gid("adsbRoomIn"),out=gid("adsbRoomOut"),roomName=gid("adsbRoomName"),film=gid("adsbRoomFilm");
  if(area)area.textContent=textOf("area","0.00")+" м²";
  if(per)per.textContent=textOf("per","0.00")+" м";
  if(inc)inc.textContent=textOf("inCorners","0");
  if(out)out.textContent=textOf("outCorners","0");
  if(roomName)roomName.textContent=textOf("rpcRoomName","1");
  if(film){var code=document.querySelector("#aceilColorPickerBtn .acpb-code"),width=document.querySelector("#aceilColorPickerBtn .acpb-width");film.textContent=[code&&code.textContent,width&&width.textContent].filter(Boolean).join(" · ")||"M303 · AUTO"}
  applyDesktopSearch();
  pcRenderDimensions();
}

/* Синхронізація: чіпляємось до вже існуючого renderElemList (той самий
   патерн, що й в інших наших файлах) — панель оновлюється кожного разу,
   коли оновлюється сама номенклатура, без окремих таймерів/спостерігачів. */
function installHook(){
  (function(p){if(p)p.stage("desktopSidebar",{around:function(next,args){var r=next();render();return r}})})(window["A\u00b7CEIL"]&&window["A\u00b7CEIL"].pipeline&&window["A\u00b7CEIL"].pipeline.get("renderElemList"));
}

function boot(){installDesktopCanvasZoom();installHook();render()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
var _tries=0,_timer=setInterval(function(){
  _tries++;
  if(!gid("aceilDesktopSidebar"))boot();else render();
  if(_tries>80)clearInterval(_timer);
},500);
})();
