/* Custom lighting (Stage A): "+ Свій світильник" entry point, card, photo pipeline.
   Photos live in memory for this session only (no localStorage / base64 in the project).
   Every async step checks a session token so a closed or replaced card never writes. */
(function(){
"use strict";
if(window.__aceilCustomLightingUiV2)return;
window.__aceilCustomLightingUiV2=true;

var Core=window.ACEILCustomLightingCore;
if(!Core)return;

var MAX_UPLOAD_SIDE=1600;   /* decode size: keeps iPhone memory in check */
var MAX_STORED_SIDE=1024;   /* stored PNG size */
var library=[];            /* [{id,name,type,photoUrl,...}] in memory only */
var session=0;             /* bumps on every open/close; stale async work is dropped */
var draft=null;            /* card being edited */
var saving=false;
var seq=0;

function $(id){return document.getElementById(id)}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fail(e){try{if(window.__diagSilent)window.__diagSilent(e)}catch(_){}}
/* A pending callback may write only if the SAME draft object is still the open
   card AND no open/close happened since the callback started. */
function isCurrent(d,tok){return draft===d&&session===tok}

/* ---------- photo pipeline ---------- */

function decodeFile(file){
  return new Promise(function(resolve,reject){
    var url=URL.createObjectURL(file),img=new Image();
    img.onload=function(){
      var s=Core.fitScale(img.naturalWidth,img.naturalHeight,MAX_UPLOAD_SIDE);
      var w=Math.max(1,Math.round(img.naturalWidth*s)),h=Math.max(1,Math.round(img.naturalHeight*s));
      var c=document.createElement("canvas");c.width=w;c.height=h;
      var ctx=c.getContext("2d");ctx.drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url);
      var px=ctx.getImageData(0,0,w,h).data;
      resolve({canvas:c,width:w,height:h,hasAlpha:!Core.allOpaque(px)});
    };
    img.onerror=function(){URL.revokeObjectURL(url);reject(new Error("decode"))};
    img.src=url;
  });
}

/* Crop, optional background removal, then downscale. The mm-per-pixel scale
   is taken from the FINAL canvas, so it matches what is stored. */
function processPhoto(src,crop,tolerance,removeBg){
  var r=Core.cropRect(src.width,src.height,crop);
  var c=document.createElement("canvas");c.width=r.w;c.height=r.h;
  var ctx=c.getContext("2d");
  ctx.drawImage(src.canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
  var id=ctx.getImageData(0,0,r.w,r.h);
  var removed=0,uniformity=1,warning=null;
  if(removeBg){
    var out=Core.removeUniformBackground(id.data,r.w,r.h,{tolerance:tolerance});
    id.data.set(out.data);ctx.putImageData(id,0,0);
    removed=out.removed;uniformity=out.uniformity;warning=out.warning;
  }
  var s=Core.fitScale(r.w,r.h,MAX_STORED_SIDE);
  var fw=Math.max(1,Math.round(r.w*s)),fh=Math.max(1,Math.round(r.h*s));
  var o=document.createElement("canvas");o.width=fw;o.height=fh;
  var octx=o.getContext("2d");octx.imageSmoothingQuality="high";
  octx.drawImage(c,0,0,fw,fh);
  var fin=octx.getImageData(0,0,fw,fh).data;
  var visible=Core.hasVisiblePixels(fin,fw,fh);
  return{canvas:o,width:fw,height:fh,removed:removed,uniformity:uniformity,warning:warning,
         bbox:visible?Core.opaqueBBox(fin,fw,fh):null,visible:visible,removeBg:removeBg};
}

function toPngBlob(canvas){
  return new Promise(function(resolve,reject){
    canvas.toBlob(function(b){b?resolve(b):reject(new Error("png"))},"image/png");
  });
}

/* ---------- card ---------- */

function typeOptions(sel){
  return Core.TYPES.map(function(t){
    return '<option value="'+esc(t.id)+'"'+(t.id===sel?' selected':'')+'>'+esc(t.label)+'</option>';
  }).join("");
}

function field(name,label,value,attrs){
  return '<label class="cl-field"><span>'+esc(label)+'</span><input data-f="'+name+'" value="'+esc(value==null?"":value)+'" '+(attrs||'')+'></label>';
}

function ensureHost(){
  var host=$("aceilCustomLightCard");
  if(!host){
    host=document.createElement("div");host.id="aceilCustomLightCard";host.className="modal-overlay";
    document.body.appendChild(host);
    host.addEventListener("click",function(e){if(e.target===host)closeCard()});
  }
  return host;
}

function openCard(){
  closeCard();
  session++;
  draft={id:"cl"+(++seq),session:session,name:"",type:"pendant",photoId:null,widthMm:"",heightMm:"",
         crop:{left:0,top:0,right:0,bottom:0},tolerance:40,removeBg:true,processed:null,hasAlpha:false};
  render();
}

function render(){
  var host=ensureHost(),d=draft;
  if(!d){host.classList.remove("open");return}
  host.innerHTML=
   '<div class="modal cl-modal" role="dialog" aria-label="Свій світильник">'+
   '<div class="cl-title">Свій світильник</div>'+
   '<div class="cl-grid">'+
     field("name","Назва *",d.name,'placeholder="Наприклад: Люстра Ла Манш"')+
     '<label class="cl-field"><span>Тип *</span><select data-f="type">'+typeOptions(d.type)+'</select></label>'+
     field("widthMm","Діаметр або ширина, мм *",d.widthMm,'inputmode="decimal"')+
     field("heightMm","Висота, мм *",d.heightMm,'inputmode="decimal"')+
   '</div>'+
   '<div class="cl-photo">'+
     '<label class="cl-btn">Фото *<input type="file" id="clFile" accept="image/*" hidden></label>'+
     (d.processed&&d.processed.visible?'<canvas id="clPreview" class="cl-preview"></canvas>':'<div class="cl-hint">PNG, JPG, WebP або фото з iPhone. Обробка виконується на пристрої.</div>')+
     (d.photoId?'<div class="cl-crop">'+
        ['left','top','right','bottom'].map(function(k){
          return '<label>'+({left:"Зліва",top:"Зверху",right:"Справа",bottom:"Знизу"})[k]+' %<input type="range" min="0" max="45" step="1" data-crop="'+k+'" value="'+d.crop[k]+'"></label>';
        }).join("")+
        '<label class="cl-switch"><input type="checkbox" data-f="removeBg"'+(d.removeBg?' checked':'')+'> Видалити однотонний фон</label>'+
        '<label>Допуск фону<input type="range" min="0" max="120" step="1" data-f="tolerance" value="'+d.tolerance+'"></label>'+
        (d.hasAlpha&&!d.removeBg?'<div class="cl-hint">Прозорий PNG збережено без змін.</div>':'')+
      '</div>':'')+
     (d.processed&&!d.processed.visible?'<div class="cl-err">Після обробки фото повністю прозоре. Зменшіть допуск або вимкніть видалення фону.</div>':'')+
     (d.processed&&d.processed.warning?'<div class="cl-warn">Фон неоднотонний. Автоматичне видалення може бути неточним: підрежте фото або змініть допуск, або вимкніть видалення.</div>':'')+
   '</div>'+
   '<details class="cl-more"><summary>Більше налаштувань</summary><div class="cl-grid">'+
     field("lengthMm","Довжина, мм",d.lengthMm||"",'inputmode="decimal"')+
     field("sku","Артикул",d.sku||"")+
     field("maker","Виробник",d.maker||"")+
     field("pendantHeightMm","Висота підвісу, мм",d.pendantHeightMm||"",'inputmode="decimal"')+
     field("color","Колір корпусу",d.color||"")+
     field("watt","Потужність, Вт",d.watt||"",'inputmode="decimal"')+
     field("beamAngle","Кут розсіювання, °",d.beamAngle||"",'inputmode="decimal"')+
     '<label class="cl-field"><span>Температура, К</span><select data-f="kelvin"><option value="">—</option>'+Core.KELVIN.map(function(k){return '<option value="'+k+'"'+(Number(d.kelvin)===k?' selected':'')+'>'+k+'</option>'}).join("")+'</select></label>'+
     field("price","Ціна",d.price||"",'inputmode="decimal"')+
     field("url","Посилання на товар",d.url||"",'type="url"')+
   '</div></details>'+
   '<div class="cl-err" id="clErr"></div>'+
   '<div class="cl-actions"><button type="button" class="cl-btn ghost" data-act="cancel">Відміна</button>'+
   '<button type="button" class="cl-btn primary" data-act="save"'+(saving?' disabled':'')+'>Зберегти в бібліотеку</button></div>'+
   '</div>';
  host.classList.add("open");
  bind(host);
  drawPreview();
}

function drawPreview(){
  var cv=$("clPreview");if(!cv||!draft||!draft.processed||!draft.processed.visible)return;
  var p=draft.processed,max=320,s=Math.min(1,max/Math.max(p.width,p.height));
  cv.width=Math.max(1,Math.round(p.width*s));cv.height=Math.max(1,Math.round(p.height*s));
  var ctx=cv.getContext("2d");
  for(var y=0;y<cv.height;y+=8)for(var x=0;x<cv.width;x+=8){
    ctx.fillStyle=((x+y)/8)%2?"#e2e8f0":"#ffffff";ctx.fillRect(x,y,8,8);
  }
  ctx.drawImage(p.canvas,0,0,cv.width,cv.height);
}

var TEXT_FIELDS=["name","type","widthMm","heightMm","lengthMm","sku","maker","pendantHeightMm","color","watt","beamAngle","kelvin","price","url"];

function collect(host){
  if(!draft)return;
  TEXT_FIELDS.forEach(function(k){var el=host.querySelector('[data-f="'+k+'"]');if(el)draft[k]=el.value});
  var tol=host.querySelector('[data-f="tolerance"]');if(tol)draft.tolerance=Number(tol.value)||40;
  var rb=host.querySelector('[data-f="removeBg"]');if(rb)draft.removeBg=!!rb.checked;
  host.querySelectorAll('[data-crop]').forEach(function(el){draft.crop[el.dataset.crop]=Number(el.value)||0});
}

/* Re-runs crop/removal on the decoded source. Result is stale if the card
   changed meanwhile, so it is applied only when the token still matches. */
function reprocess(token){
  var d=draft;
  if(!d||session!==token||!d.photoId||!photos[d.photoId])return;
  d.processed=processPhoto(photos[d.photoId],d.crop,d.tolerance,d.removeBg);
}

var photos={};   /* photoId -> decoded source; released on close/save */

function releasePhoto(photoId){
  if(photoId&&photos[photoId]){delete photos[photoId]}
}

function bind(host){
  var token=session;
  host.querySelector('[data-act="cancel"]').onclick=closeCard;
  host.querySelector('[data-act="save"]').onclick=function(){save(host)};
  var file=host.querySelector("#clFile");
  if(file)file.onchange=function(){
    var f=file.files&&file.files[0];if(!f||!draft||session!==token)return;
    collect(host);
    var d0=draft;
    decodeFile(f).then(function(src){
      if(!isCurrent(d0,token)){return}  /* card closed or replaced while decoding */
      var pid="ph"+(++seq);
      photos[pid]=src;
      if(d0.photoId)releasePhoto(d0.photoId);
      d0.photoId=pid;d0.hasAlpha=src.hasAlpha;
      d0.removeBg=!src.hasAlpha;               /* keep an existing transparent PNG by default */
      d0.crop={left:0,top:0,right:0,bottom:0};
      reprocess(token);
      render();
    }).catch(function(){if(isCurrent(d0,token))showErr("Не вдалося відкрити фото")});
  };
  host.querySelectorAll('input[type="range"],input[type="checkbox"]').forEach(function(r){
    r.oninput=function(){collect(host)};
    r.onchange=function(){collect(host);reprocess(token);render()};
  });
}

function showErr(msg){var e=$("clErr");if(e)e.textContent=msg}

function save(host){
  if(saving||!draft)return;
  collect(host);
  var d=draft,token=session;
  if(!d.photoId){showErr("Додайте фото");return}
  reprocess(token);
  if(!d.processed||!d.processed.visible){
    showErr("Після обробки фото повністю прозоре. Зменшіть допуск або вимкніть видалення фону.");
    return;
  }
  var res=Core.validateCard({name:d.name,type:d.type,photoId:d.photoId,
    widthMm:d.widthMm,heightMm:d.heightMm,lengthMm:d.lengthMm,
    pendantHeightMm:d.pendantHeightMm,beamAngle:d.beamAngle,kelvin:d.kelvin,
    price:d.price,url:d.url,sku:d.sku,maker:d.maker,color:d.color,watt:d.watt});
  if(!res.ok){
    var msgs={name:"Вкажіть назву",type:"Оберіть тип",photo:"Додайте фото",widthMm:"Діаметр або ширина: 1–5000 мм",
      heightMm:"Висота: 1–5000 мм",lengthMm:"Довжина: 1–5000 мм",pendantHeightMm:"Висота підвісу: 0–5000 мм",
      beamAngle:"Кут: 1–180°",kelvin:"Оберіть 3000, 4000 або 6500 К",price:"Ціна не може бути від’ємною",url:"Посилання має починатися з http(s)://"};
    showErr(msgs[Object.keys(res.errors)[0]]||"Перевірте поля");
    return;
  }
  var v=res.value,mmpx=Core.mmPerPixel(v.widthMm,d.processed.bbox);
  var canvas=d.processed.canvas,photoId=d.photoId,id=d.id;
  saving=true;
  var btn=host.querySelector('[data-act="save"]');if(btn)btn.disabled=true;
  toPngBlob(canvas).then(function(blob){
    if(!isCurrent(d,token)){return}   /* closed or replaced while encoding: drop the result */
    library.push({
      id:id,name:v.name,type:v.type,
      photoUrl:URL.createObjectURL(blob),photoBytes:blob.size,
      widthMm:v.widthMm,heightMm:v.heightMm,lengthMm:v.lengthMm||null,pendantHeightMm:v.pendantHeightMm||0,kelvin:v.kelvin||null,mmPerPixel:mmpx,bbox:d.processed.bbox,
      fields:v,createdAt:Date.now()
    });
    releasePhoto(photoId);
    closeCard();
    if(typeof window.showToast==="function")try{window.showToast("Світильник збережено в бібліотеку")}catch(e){fail(e)}
    window.dispatchEvent(new CustomEvent("aceil:custom-light-saved",{detail:{id:id}}));
  }).catch(function(){
    if(isCurrent(d,token)){saving=false;showErr("Не вдалося зберегти зображення")}
  });
}

function closeCard(){
  session++;
  if(draft&&draft.photoId)releasePhoto(draft.photoId);
  draft=null;saving=false;
  var h=$("aceilCustomLightCard");if(h){h.classList.remove("open");h.innerHTML=""}
}

/* ---------- entry point in the lighting menu ---------- */

function addButton(){
  var host=$("rmLightStartModal");if(!host)return;
  var grid=host.querySelector(".rm-ce-grid, .rm-ls-grid");if(!grid||grid.querySelector('[data-custom-light="1"]'))return;
  var modern=grid.classList.contains("rm-ce-grid");
  var btn=document.createElement("button");
  btn.type="button";btn.className=modern?"rm-ce-card":"rm-ls-btn";btn.setAttribute("data-custom-light","1");
  btn.innerHTML=modern
    ?'<span class="rm-ce-icon">＋</span><span><b>Свій світильник</b><small>фото або модель</small></span>'
    :'<span class="rm-ls-icon">＋</span><span><b>Свій світильник</b><small>фото або модель</small></span>';
  btn.onclick=function(e){
    e.preventDefault();e.stopPropagation();
    try{if(typeof window.closeRmLightStart==="function")window.closeRmLightStart()}catch(e2){fail(e2)}
    openCard();
    return false;
  };
  var settings=grid.querySelector(".settings");
  grid.insertBefore(btn,settings||null);
  if(!grid.querySelector('[data-custom-lib="1"]')){
    var lib=btn.cloneNode(false);lib.removeAttribute("data-custom-light");lib.setAttribute("data-custom-lib","1");
    lib.innerHTML=modern
      ?'<span class="rm-ce-icon">▦</span><span><b>Мої світильники</b><small>розмістити з бібліотеки</small></span>'
      :'<span class="rm-ls-icon">▦</span><span><b>Мої світильники</b><small>розмістити з бібліотеки</small></span>';
    lib.onclick=function(e){
      e.preventDefault();e.stopPropagation();
      try{if(typeof window.closeRmLightStart==="function")window.closeRmLightStart()}catch(e2){fail(e2)}
      if(window.ACEILCustomLightPlace)window.ACEILCustomLightPlace.openLibrary();
      return false;
    };
    grid.insertBefore(lib,settings||null);
  }
}

/* Watch the menu instead of wrapping openRmLightStart (no new layer on that global). */
function watchMenu(){
  var host=$("rmLightStartModal");
  if(!host||host.dataset.customLightObserved==="1"||typeof MutationObserver!=="function")return;
  host.dataset.customLightObserved="1";
  var queued=false;
  new MutationObserver(function(){
    if(queued)return;queued=true;
    Promise.resolve().then(function(){queued=false;addButton()}).catch(fail);
  }).observe(host,{childList:true,subtree:true});
}

/* Read-only access for the next stages. remove() frees the blob URL. */
window.ACEILCustomLightLibrary={
  list:function(){return library.slice()},
  get:function(id){for(var i=0;i<library.length;i++)if(library[i].id===id)return library[i];return null},
  remove:function(id){
    for(var i=0;i<library.length;i++)if(library[i].id===id){
      try{URL.revokeObjectURL(library[i].photoUrl)}catch(e){fail(e)}
      library.splice(i,1);return true;
    }
    return false;
  }
};

/* Narrow hooks for tests only; they expose no draft contents. */
window.ACEILCustomLightCard={open:openCard,isOpen:function(){return !!draft},draftId:function(){return draft?draft.id:null}};

watchMenu();
setTimeout(function(){watchMenu();addButton()},50);
})();
