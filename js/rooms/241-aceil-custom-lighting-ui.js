/* Custom lighting (Stage A): "+ Свій світильник" entry point, card, photo pipeline.
   Photos live in memory for this session only (no localStorage / base64 in the project).
   Placement on the drawing and pseudo-3D are not in this module yet. */
(function(){
"use strict";
if(window.__aceilCustomLightingUiV1)return;
window.__aceilCustomLightingUiV1=true;

var Core=window.ACEILCustomLightingCore;
if(!Core)return;

(function injectStyle(){
  if(document.getElementById("clStyleV1"))return;
  var st=document.createElement("style");st.id="clStyleV1";
  st.textContent=
   ".modal-overlay#aceilCustomLightCard{display:none;position:fixed;inset:0;z-index:13500;background:rgba(15,23,42,.45);align-items:flex-end;justify-content:center;padding:10px}"+
   "#aceilCustomLightCard.open{display:flex}"+
   ".cl-modal{width:min(96vw,520px);max-height:92vh;overflow:auto;background:#fff;border-radius:24px 24px 16px 16px;padding:16px;box-sizing:border-box;color:#0f172a}"+
   ".cl-title{font-size:20px;font-weight:900;margin-bottom:10px}"+
   ".cl-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}"+
   ".cl-field{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:800;color:#64748b}"+
   ".cl-field input,.cl-field select,.cl-crop input[type=number]{height:42px;box-sizing:border-box;border:1.5px solid #e2e8f0;border-radius:14px;padding:8px 10px;font-size:15px;color:#0f172a;background:#fff}"+
   ".cl-photo{margin-top:10px;display:flex;flex-direction:column;gap:8px}"+
   ".cl-hint{font-size:12px;color:#64748b}"+
   ".cl-preview{max-width:100%;border-radius:12px;border:1px solid #e2e8f0}"+
   ".cl-crop{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:11px;font-weight:800;color:#64748b}"+
   ".cl-crop input[type=range]{width:100%}"+
   ".cl-warn{font-size:12px;color:#b45309;background:#fffbeb;border-radius:12px;padding:8px}"+
   ".cl-more{margin-top:10px;font-weight:800;color:#334155}"+
   ".cl-more summary{padding:8px 0;cursor:pointer}"+
   ".cl-err{min-height:18px;color:#be123c;font-size:12px;font-weight:800;margin-top:8px}"+
   ".cl-actions{display:grid;grid-template-columns:1fr 1.4fr;gap:8px;margin-top:6px}"+
   ".cl-btn{min-height:44px;border-radius:14px;border:1px solid #dbe2ea;background:#fff;color:#172033;font-weight:900;font-size:14px;padding:8px 12px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}"+
   ".cl-btn.primary{background:linear-gradient(135deg,#2563eb,#6366f1);color:#fff;border:0}"+
   ".cl-btn.ghost{background:#f1f5f9;border:0}"+
   "@media(max-width:520px){.cl-grid,.cl-crop{grid-template-columns:1fr}}";
  document.head.appendChild(st);
})();

var MAX_UPLOAD_SIDE=1600;   /* decode size: keeps iPhone memory in check */
var MAX_STORED_SIDE=1024;   /* stored PNG size */
var library=[];             /* [{id,name,type,photoUrl,widthMm,heightMm,...}] in memory only */
var photos={};              /* photoId -> {canvas, width, height} */
var draft=null;             /* card being edited */
var seq=0;

function $(id){return document.getElementById(id)}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}

/* ---------- photo pipeline ---------- */

function loadImageFile(file){
  return new Promise(function(resolve,reject){
    var url=URL.createObjectURL(file),img=new Image();
    img.onload=function(){
      var s=Core.fitScale(img.naturalWidth,img.naturalHeight,MAX_UPLOAD_SIDE);
      var w=Math.max(1,Math.round(img.naturalWidth*s)),h=Math.max(1,Math.round(img.naturalHeight*s));
      var c=document.createElement("canvas");c.width=w;c.height=h;
      var ctx=c.getContext("2d");ctx.drawImage(img,0,0,w,h);
      URL.revokeObjectURL(url);
      resolve({canvas:c,width:w,height:h});
    };
    img.onerror=function(){URL.revokeObjectURL(url);reject(new Error("decode"))};
    img.src=url;
  });
}

/* Applies crop + background removal and returns a canvas with alpha. */
function processPhoto(src,crop,tolerance){
  var r=Core.cropRect(src.width,src.height,crop);
  var c=document.createElement("canvas");c.width=r.w;c.height=r.h;
  var ctx=c.getContext("2d");
  ctx.drawImage(src.canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
  var id=ctx.getImageData(0,0,r.w,r.h);
  var out=Core.removeUniformBackground(id.data,r.w,r.h,{tolerance:tolerance});
  id.data.set(out.data);
  ctx.putImageData(id,0,0);
  var bbox=Core.opaqueBBox(out.data,r.w,r.h);
  /* Downscale to the stored size, keeping alpha. */
  var s=Core.fitScale(r.w,r.h,MAX_STORED_SIDE);
  var fw=Math.max(1,Math.round(r.w*s)),fh=Math.max(1,Math.round(r.h*s));
  var o=document.createElement("canvas");o.width=fw;o.height=fh;
  var octx=o.getContext("2d");octx.imageSmoothingQuality="high";
  octx.drawImage(c,0,0,fw,fh);
  return{canvas:o,width:fw,height:fh,removed:out.removed,uniformity:out.uniformity,warning:out.warning,bbox:bbox};
}

function toPngBlob(canvas){
  return new Promise(function(resolve){canvas.toBlob(function(b){resolve(b)},"image/png")});
}

/* ---------- card ---------- */

function typeOptions(sel){
  return Core.TYPES.map(function(t){
    return '<option value="'+esc(t.id)+'"'+(t.id===sel?' selected':'')+'>'+esc(t.label)+'</option>';
  }).join("");
}

function field(name,label,value,attrs){
  return '<label class="cl-field"><span>'+esc(label)+'</span><input data-f="'+name+'" value="'+esc(value)+'" '+(attrs||'')+'></label>';
}

function openCard(){
  draft={id:"cl"+(++seq),name:"",type:"pendant",photoId:null,widthMm:"",heightMm:"",
         crop:{left:0,top:0,right:0,bottom:0},tolerance:40,processed:null};
  render();
}

function render(){
  var host=$("aceilCustomLightCard");
  if(!host){
    host=document.createElement("div");host.id="aceilCustomLightCard";host.className="modal-overlay";
    document.body.appendChild(host);
    host.addEventListener("click",function(e){if(e.target===host)closeCard()});
  }
  var d=draft;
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
     '<label class="cl-btn">Фото *<input type="file" id="clFile" accept="image/*" multiple="false" hidden></label>'+
     (d.processed?'<canvas id="clPreview" class="cl-preview"></canvas>':'<div class="cl-hint">PNG, JPG, WebP або фото з iPhone. Фото обробляється на пристрої.</div>')+
     (d.photoId?'<div class="cl-crop">'+
        ['left','top','right','bottom'].map(function(k){
          return '<label>'+({left:"Зліва",top:"Зверху",right:"Справа",bottom:"Знизу"})[k]+' %<input type="range" min="0" max="45" step="1" data-crop="'+k+'" value="'+d.crop[k]+'"></label>';
        }).join("")+
        '<label>Допуск фону<input type="range" min="0" max="120" step="1" data-f="tolerance" value="'+d.tolerance+'"></label>'+
        '<button type="button" class="cl-btn ghost" data-act="process">Оновити обробку</button>'+
      '</div>':'')+
     (d.processed&&d.processed.warning?'<div class="cl-warn">Фон неоднотонний. Автоматичне видалення може бути неточним: підрежте фото або відрегулюйте допуск.</div>':'')+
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
   '<button type="button" class="cl-btn primary" data-act="save">Зберегти в бібліотеку</button></div>'+
   '</div>';
  host.classList.add("open");
  bind(host);
  if(d.processed)drawPreview();
}

function drawPreview(){
  var cv=$("clPreview");if(!cv||!draft.processed)return;
  var p=draft.processed,max=320,s=Math.min(1,max/Math.max(p.width,p.height));
  cv.width=Math.round(p.width*s);cv.height=Math.round(p.height*s);
  var ctx=cv.getContext("2d");
  /* Checkerboard behind the cut-out so transparency is visible. */
  for(var y=0;y<cv.height;y+=8)for(var x=0;x<cv.width;x+=8){
    ctx.fillStyle=((x+y)/8)%2?"#e2e8f0":"#ffffff";ctx.fillRect(x,y,8,8);
  }
  ctx.drawImage(p.canvas,0,0,cv.width,cv.height);
}

function readField(host,name){
  var el=host.querySelector('[data-f="'+name+'"]');
  return el?el.value:"";
}

function collect(host){
  ["name","type","widthMm","heightMm","lengthMm","sku","maker","pendantHeightMm","color","watt","beamAngle","kelvin","price","url"].forEach(function(k){
    draft[k]=readField(host,k);
  });
  draft.tolerance=Number(readField(host,"tolerance"))||40;
  ["left","top","right","bottom"].forEach(function(k){
    var el=host.querySelector('[data-crop="'+k+'"]');if(el)draft.crop[k]=Number(el.value)||0;
  });
}

function bind(host){
  host.querySelector('[data-act="cancel"]').onclick=closeCard;
  host.querySelector('[data-act="save"]').onclick=function(){save(host)};
  var proc=host.querySelector('[data-act="process"]');
  if(proc)proc.onclick=function(){collect(host);runProcess().then(function(){render()})};
  var file=$("clFile");
  if(file)file.onchange=function(){
    var f=file.files&&file.files[0];if(!f)return;
    collect(host);
    loadImageFile(f).then(function(src){
      draft.photoId="ph"+(++seq);
      photos[draft.photoId]=src;
      draft.crop={left:0,top:0,right:0,bottom:0};
      return runProcess();
    }).then(function(){render()}).catch(function(){showErr("Не вдалося відкрити фото")});
  };
  host.querySelectorAll('input[type="range"]').forEach(function(r){
    r.oninput=function(){collect(host)};
    r.onchange=function(){collect(host);runProcess().then(function(){render()})};
  });
}

function runProcess(){
  if(!draft||!draft.photoId||!photos[draft.photoId])return Promise.resolve();
  draft.processed=processPhoto(photos[draft.photoId],draft.crop,draft.tolerance);
  return Promise.resolve();
}

function showErr(msg){var e=$("clErr");if(e)e.textContent=msg}

function save(host){
  collect(host);
  if(draft.photoId&&!draft.processed)runProcess();
  var res=Core.validateCard({name:draft.name,type:draft.type,photoId:draft.photoId,
    widthMm:draft.widthMm,heightMm:draft.heightMm,lengthMm:draft.lengthMm,
    pendantHeightMm:draft.pendantHeightMm,beamAngle:draft.beamAngle,kelvin:draft.kelvin,
    price:draft.price,url:draft.url,sku:draft.sku,maker:draft.maker,color:draft.color,watt:draft.watt});
  if(!res.ok){
    var msgs={name:"Вкажіть назву",type:"Оберіть тип",photo:"Додайте фото",widthMm:"Діаметр або ширина: 1–5000 мм",
      heightMm:"Висота: 1–5000 мм",lengthMm:"Довжина: 1–5000 мм",pendantHeightMm:"Висота підвісу: 0–5000 мм",
      beamAngle:"Кут: 1–180°",kelvin:"Оберіть 3000, 4000 або 6500 К",price:"Ціна не може бути від’ємною",url:"Посилання має починатися з http(s)://"};
    showErr(msgs[Object.keys(res.errors)[0]]||"Перевірте поля");
    return;
  }
  var v=res.value;
  var mmpx=Core.mmPerPixel(v.widthMm,draft.processed&&draft.processed.bbox);
  toPngBlob(draft.processed.canvas).then(function(blob){
    library.push({
      id:draft.id,name:v.name,type:v.type,
      photoUrl:URL.createObjectURL(blob),photoBytes:blob.size,
      widthMm:v.widthMm,heightMm:v.heightMm,mmPerPixel:mmpx,
      fields:v,createdAt:Date.now()
    });
    closeCard();
    if(typeof window.showToast==="function")try{window.showToast("Світильник збережено в бібліотеку")}catch(_){}
    window.dispatchEvent(new CustomEvent("aceil:custom-light-saved",{detail:{id:draft.id}}));
  });
}

function closeCard(){
  var h=$("aceilCustomLightCard");if(h)h.classList.remove("open");
  draft=null;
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
    try{if(typeof window.closeRmLightStart==="function")window.closeRmLightStart()}catch(_){}
    openCard();
    return false;
  };
  var settings=grid.querySelector(".settings");
  grid.insertBefore(btn,settings||null);
}

/* Watch the menu instead of wrapping openRmLightStart (no new layer on that global). */
function watchMenu(){
  var host=$("rmLightStartModal");
  if(!host||host.dataset.customLightObserved==="1"||typeof MutationObserver!=="function")return;
  host.dataset.customLightObserved="1";
  var queued=false;
  new MutationObserver(function(){
    if(queued)return;queued=true;
    Promise.resolve().then(function(){queued=false;addButton()});
  }).observe(host,{childList:true,subtree:true});
}

/* Read-only access for the next stages (placement, persistence). */
window.ACEILCustomLightLibrary={
  list:function(){return library.slice()},
  get:function(id){for(var i=0;i<library.length;i++)if(library[i].id===id)return library[i];return null}
};

watchMenu();
setTimeout(function(){watchMenu();addButton()},50);
})();
