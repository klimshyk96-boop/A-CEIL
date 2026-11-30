/* Offline-safe PDF export of the exact approved report image. No server upload. */
(function(){
  "use strict";
  if(window.A_CEIL_ReportPdf)return;
  var loading=null;
  function library(){
    if(window.jspdf&&window.jspdf.jsPDF)return Promise.resolve(window.jspdf.jsPDF);
    if(loading)return loading;
    loading=new Promise(function(resolve,reject){
      var url=new URL("/vendor/jspdf-2.5.2.umd.min.js",location.origin).href;
      var script=Array.prototype.find.call(document.scripts,function(s){return s.src===url});
      var timeout=setTimeout(function(){reject(new Error("Бібліотека PDF не відповідає. Повторіть."))},15000);
      function done(){clearTimeout(timeout);window.jspdf&&window.jspdf.jsPDF?resolve(window.jspdf.jsPDF):reject(new Error("Бібліотека PDF недоступна"))}
      function fail(){clearTimeout(timeout);reject(new Error("Не вдалося завантажити модуль PDF"))}
      if(script){script.addEventListener("load",done,{once:true});script.addEventListener("error",fail,{once:true})}
      else{
        script=document.createElement("script");script.src=url;script.onload=done;script.onerror=fail;
        document.head.appendChild(script);
      }
    }).catch(function(err){loading=null;throw err});
    return loading;
  }
  function imageFrom(dataUrl){
    if(!/^data:image\/(?:png|jpeg|webp);base64,/i.test(String(dataUrl||"")))
      return Promise.reject(new Error("Немає готового зображення звіту для PDF"));
    return new Promise(function(resolve,reject){
      var img=new Image(),timer=setTimeout(function(){reject(new Error("Не вдалося відкрити зображення звіту"))},15000);
      img.onload=function(){clearTimeout(timer);resolve(img)};
      img.onerror=function(){clearTimeout(timer);reject(new Error("Зображення звіту пошкоджене"))};
      img.src=dataUrl;
    });
  }
  function safeFileName(value){
    var stem=String(value||"A-CEIL-report").replace(/\.(?:png|jpe?g|webp|pdf)$/i,"")
      .replace(/[\\/<>:"|?*\x00-\x1f]/g,"_").trim().slice(0,100);
    return (stem||"A-CEIL-report")+".pdf";
  }

  // Room-aware PDF pagination. Fill A4 sheets instead of balancing content into
  // two half-empty pages. Preserve a modest fit-to-page scale for small overflows.
  function whitespaceNear(source,width,ideal,minY,maxY){
    if(!source||maxY-minY<16)return Math.round(ideal);
    var sample=document.createElement("canvas");
    sample.width=Math.max(1,Math.min(320,Math.round(width)));
    sample.height=Math.max(1,Math.min(140,Math.round((maxY-minY)/3)));
    try{
      var ctx=sample.getContext("2d");
      if(!ctx||typeof ctx.getImageData!=="function")return Math.round(ideal);
      ctx.drawImage(source,0,minY,width,maxY-minY,0,0,sample.width,sample.height);
      var rgba=ctx.getImageData(0,0,sample.width,sample.height).data;
      var best=Math.round(ideal),score=Infinity;
      for(var y=1;y<sample.height-1;y++){
        var light=0;
        for(var x=0;x<sample.width;x++){
          var n=(y*sample.width+x)*4;
          if(rgba[n]>=238&&rgba[n+1]>=238&&rgba[n+2]>=238)light++;
        }
        var ratio=light/sample.width;
        if(ratio>=.987){
          var found=minY+(y+.5)*(maxY-minY)/sample.height;
          var distance=Math.abs(found-ideal);
          if(distance<score){best=Math.round(found);score=distance}
        }
      }
      return best;
    }catch(_){return Math.round(ideal)}
    finally{sample.width=0;sample.height=0}
  }
  function pageSlices(width,height,roomStartsPx,source){
    width=Number(width);height=Number(height);
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)
      throw new Error("Неправильні розміри зображення звіту");
    var maxHeight=Math.max(1,Math.floor(281*width/194));
    var starts=(Array.isArray(roomStartsPx)?roomStartsPx:[])
      .map(Number).filter(function(y){return Number.isFinite(y)&&y>maxHeight*.10&&y<height-maxHeight*.10})
      .sort(function(a,b){return a-b});
    var boundaries=[0];
    starts.forEach(function(value){
      var y=Math.round(value);
      if(y-boundaries[boundaries.length-1]>maxHeight*.10)boundaries.push(y);
    });
    boundaries.push(height);
    var pages=[];
    for(var index=0;index<boundaries.length-1;index++){
      var from=boundaries[index],to=boundaries[index+1];
      var cursor=from;
      // Never split an entire room into half-filled pages just to make them
      // equally long. Fill the first A4 before starting the next one.
      // A modest (<18%) uniform reduction avoids nearly empty orphan sheets.
      while(to-cursor>maxHeight*1.22){
        if(pages.length>=119)throw new Error("Звіт завеликий для PDF");
        var desired=cursor+maxHeight;
        var tail=to-desired;
        // Reserve some visible content on the next sheet if the tail is tiny.
        if(tail<maxHeight*.28)desired-=(maxHeight*.28-tail);
        var lower=Math.max(cursor+maxHeight*.82,desired-maxHeight*.075);
        var upper=Math.min(to-maxHeight*.22,desired+maxHeight*.025);
        var finish=lower<upper
          ?whitespaceNear(source,width,desired,Math.round(lower),Math.round(upper))
          :Math.round(desired);
        finish=Math.max(cursor+1,Math.min(to-1,Math.round(finish)));
        var heightPx=finish-cursor;
        pages.push({y:cursor,height:heightPx,scale:Math.min(1,maxHeight/heightPx)});
        cursor=finish;
      }
      if(cursor<to){
        var lastHeight=to-cursor;
        pages.push({y:cursor,height:lastHeight,scale:Math.min(1,maxHeight/lastHeight)});
      }
      if(pages.length>120)throw new Error("Звіт завеликий для PDF");
    }
    return pages;
  }
  async function createBlob(dataUrl,options){
    var results=await Promise.all([library(),imageFrom(dataUrl)]);
    var Pdf=results[0],image=results[1],width=image.naturalWidth,height=image.naturalHeight;
    if(!width||!height)throw new Error("Порожнє зображення звіту");
    var pdf=new Pdf({orientation:"portrait",unit:"mm",format:"a4",compress:true}),
      margin=8,contentWidth=194,pxPerMm=width/contentWidth,
      slices=pageSlices(width,height,options&&options.roomStartsPx,image);
    slices.forEach(function(slice,page){
      if(page>0)pdf.addPage();
      var srcHeight=slice.height,targetWidth=Math.min(width,1440),
        targetHeight=Math.max(1,Math.round(targetWidth*srcHeight/width)),
        part=document.createElement("canvas");
      part.width=targetWidth;part.height=targetHeight;
      var ctx=part.getContext("2d");
      if(!ctx)throw new Error("Не вдалося підготувати сторінку PDF");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,targetWidth,targetHeight);
      ctx.drawImage(image,0,slice.y,width,srcHeight,0,0,targetWidth,targetHeight);
      var drawScale=slice.scale||1,drawWidth=contentWidth*drawScale,
        drawHeight=srcHeight/pxPerMm*drawScale,
        drawX=margin+(contentWidth-drawWidth)/2;
      pdf.addImage(part.toDataURL("image/jpeg",0.92),"JPEG",drawX,margin,drawWidth,drawHeight,undefined,"FAST");
      part.width=0;part.height=0;
    });
    return pdf.output("blob");
  }
  async function download(dataUrl,fileName,button,options){
    if(button&&button.disabled)return false;
    var old=button&&button.textContent;
    if(button){button.disabled=true;button.textContent="⏳ Створюємо PDF…"}
    try{
      var blob=await createBlob(dataUrl,options),url=URL.createObjectURL(blob),
        name=safeFileName(fileName),a=document.createElement("a");
      a.href=url;a.download=name;
      document.body.appendChild(a);a.click();a.remove();
      // Safari needs the object URL to survive the user gesture/download handoff.
      setTimeout(function(){URL.revokeObjectURL(url)},60000);
      return true;
    }finally{if(button){button.disabled=false;button.textContent=old}}
  }

  // Export the approved manager snapshot, not live project state. For a public
  // report, parse in an inert template: never mount its HTML or execute scripts.
  function managerSnapshot(source){
    var root=source;
    if(typeof source==="string"){
      var template=document.createElement("template");
      template.innerHTML=source;root=template.content;
    }
    if(!root||!root.querySelector(".md-object"))throw new Error("Немає даних менеджерського звіту");
    function txt(el){return String(el&&el.textContent||"").replace(/\s+/g," ").trim()}
    function read(el,sel){return txt(el.querySelector(sel))}
    function list(el,sel){return Array.from(el.querySelectorAll(sel))}
    var object=root.querySelector(".md-object"),main=object.querySelector(".md-object-main");
    var meta=Array.from(object.children).filter(function(el){return el!==main}).map(function(el){return [read(el,"small"),read(el,"b")]});
    var cards=list(root,".md-grid3 .md-card,.md-grid4 .md-card").map(function(card){
      var title=card.querySelector(".md-card-title"),sub=title&&title.querySelector("small");
      var titleText=txt(title);if(sub&&txt(sub))titleText=titleText.slice(0,-txt(sub).length).trim();
      var rows=list(card,".md-metric-row,.md-simple-row,.md-card-total,.md-fin-item").map(function(row){
        if(row.classList.contains("md-fin-item"))return [read(row,"span"),read(row,"b")+" · "+read(row,"small")];
        return [read(row,row.classList.contains("md-metric-row")?"strong":"span"),read(row,"b")];
      });
      var total=read(card,".md-fin-total");if(total)rows.push(["Разом",total]);
      if(!rows.length)rows.push([read(card,".md-empty")||"Немає даних",""]);
      return {title:titleText,rows:rows};
    });
    var rooms=list(root,".md-room").map(function(room){
      var img=room.querySelector(".md-plan-btn img"),metrics=Array.from(room.children).filter(function(el){return el.querySelector("small")&&el.querySelector("b")}).map(function(el){return [read(el,"small"),read(el,"b")]});
      return {number:read(room,".md-room-num"),name:read(room,".md-room-name"),metrics:metrics,total:read(room,".md-room-sum"),plan:img&&img.getAttribute("src")||""};
    });
    return {title:read(root,".md-titlebox h1")||"МЕНЕДЖЕРСЬКИЙ ЗВІТ",name:read(object,"h2"),details:main?list(main,"p").map(txt).filter(Boolean):[],meta:meta,kpis:list(root,".md-kpi").map(function(el){return [read(el,"small"),read(el,"b")]}),cards:cards,roomsTitle:read(root,".md-rooms h3"),rooms:rooms};
  }
  function managerPlan(src){
    // Only embedded report thumbnails. No network requests, external images,
    // HTML or scripts from cloud payloads. SVGs are loaded in image context.
    if(!/^data:image\/(?:(?:png|jpe?g|webp);base64,|svg\+xml;charset=utf-8,)/i.test(src)||src.length>4000000)return Promise.resolve(null);
    return new Promise(function(resolve){
      var img=new Image(),timer=setTimeout(function(){resolve(null)},3000);
      img.onload=function(){clearTimeout(timer);resolve(img)};
      img.onerror=function(){clearTimeout(timer);resolve(null)};
      img.src=src;
    });
  }
  async function createManagerBlob(source){
    var data=managerSnapshot(source),Pdf=await library();
    var pdf=new Pdf({orientation:"portrait",unit:"mm",format:"a4",compress:true});
    var W=1240,H=1754,M=72,R=W-M,limit=H-96,page=0,y=0,canvas,ctx;
    function font(size,bold){ctx.font=(bold?"700 ":"400 ")+size+"px Arial, sans-serif"}
    function text(value,x,yy,size,bold,color,align){
      font(size,bold);ctx.fillStyle=color||"#172033";ctx.textAlign=align||"left";ctx.textBaseline="top";ctx.fillText(String(value||""),x,yy);ctx.textAlign="left";
    }
    function wrap(value,width,size,bold){
      font(size,bold);
      var out=[],line="";
      String(value||"").split(/\s+/).forEach(function(word){
        if(line&&ctx.measureText(line+" "+word).width>width){out.push(line);line=""}
        while(ctx.measureText(word).width>width&&word.length>1){
          var end=1;while(end<word.length&&ctx.measureText(word.slice(0,end+1)).width<=width)end++;
          if(line){out.push(line);line=""}out.push(word.slice(0,end));word=word.slice(end);
        }
        line+=(line?" ":"")+word;
      });
      if(line||!out.length)out.push(line);return out;
    }
    function fill(color,x,yy,w,h){ctx.fillStyle=color;ctx.fillRect(x,yy,w,h)}
    function line(yy){fill("#e0e7f0",M,yy,R-M,2)}
    function flush(){
      if(!canvas)return;
      line(H-78);text(wrap("A·CEIL PRO  ·  "+data.name,R-M-60,20,false)[0],M,H-60,20,false,"#64748b");
      text(String(page),R,H-60,20,true,"#64748b","right");
      if(page>1)pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg",.94),"JPEG",0,0,210,297,undefined,"FAST");
      canvas.width=canvas.height=0;canvas=null;
    }
    function newPage(){
      flush();if(++page>120)throw new Error("Звіт завеликий для PDF");
      canvas=document.createElement("canvas");canvas.width=W;canvas.height=H;ctx=canvas.getContext("2d");
      if(!ctx)throw new Error("Не вдалося підготувати PDF");
      fill("#ffffff",0,0,W,H);text("A·CEIL PRO",M,48,32,true,"#2563eb");
      text(data.title,R,53,24,true,"#172033","right");line(96);y=120;
    }
    function ensure(height){if(y+height>limit)newPage()}
    function paragraph(value,size,bold,color){
      wrap(value,R-M,size,bold).forEach(function(t){ensure(size+12);text(t,M,y,size,bold,color);y+=size+12});
    }
    function heading(title){ensure(100);fill("#edf4ff",M,y,R-M,52);text(title,M+14,y+10,29,true,"#1e40af");y+=64}
    function row(label,value){
      var a=wrap(label,650,27,false),b=wrap(value,R-M-680,27,true),height=Math.max(a.length,b.length)*34+18;
      // Keep ordinary table rows together; unusually long text may span pages.
      if(height<=limit-120)ensure(height);
      var count=Math.max(a.length,b.length);
      for(var i=0;i<count;i++){
        ensure(44);if(i===0)fill("#f8fafc",M,y,R-M,34);
        if(a[i])text(a[i],M+10,y+3,27,false);
        if(b[i])text(b[i],R-10,y+3,27,true,"#172033","right");
        y+=34;
      }
      y+=8;line(y);y+=10;
    }
    newPage();
    paragraph(data.name||"Обʼєкт",43,true);
    data.details.forEach(function(t){paragraph(t,27,false,"#475569")});
    data.meta.forEach(function(r){row(r[0],r[1])});y+=14;
    heading("Загальні показники");
    data.kpis.forEach(function(r){row(r[0],r[1])});y+=14;
    data.cards.forEach(function(card){heading(card.title);card.rows.forEach(function(r){row(r[0],r[1])});y+=14});
    heading(data.roomsTitle||"Розбивка по кімнатах");
    for(var i=0;i<data.rooms.length;i++){
      var room=data.rooms[i],name=wrap((room.number||String(i+1))+". "+room.name, R-M-300,30,true);
      var metrics=room.metrics.map(function(r){return r[0]+": "+r[1]}),metricLines=[];
      metrics.forEach(function(t){metricLines=metricLines.concat(wrap(t,R-M-300,26,false))});
      var h=Math.max(160,name.length*38+metricLines.length*32+48)+30;
      // Real room rows are short; keep thumbnail and metrics together.
      if(h>limit-120)throw new Error("Занадто довга назва кімнати");
      ensure(h);
      var img=await managerPlan(room.plan);
      fill("#f8fafc",M,y,R-M,h-12);
      if(img&&img.naturalWidth&&img.naturalHeight){
        var scale=Math.min(244/img.naturalWidth,144/img.naturalHeight);
        try{ctx.drawImage(img,M+12+(244-img.naturalWidth*scale)/2,y+12+(144-img.naturalHeight*scale)/2,img.naturalWidth*scale,img.naturalHeight*scale)}catch(_){}
      }
      var xx=M+278,yy=y+10;
      name.forEach(function(t){text(t,xx,yy,30,true);yy+=38});
      metricLines.forEach(function(t){text(t,xx,yy,26,false,"#475569");yy+=32});
      text(room.total,R-12,y+h-51,29,true,"#1d4ed8","right");
      y+=h;
    }
    flush();return pdf.output("blob");
  }
  async function downloadManager(source,fileName,button){
    if(button&&button.disabled)return false;
    var old=button&&button.textContent;
    if(button){button.disabled=true;button.textContent="⏳ Створюємо PDF…"}
    try{
      var blob=await createManagerBlob(source),url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download=safeFileName((fileName||"A-CEIL")+" — менеджерський звіт");
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(function(){URL.revokeObjectURL(url)},60000);
      return true;
    }finally{if(button){button.disabled=false;button.textContent=old}}
  }
  window.A_CEIL_ReportPdf={managerSnapshot:managerSnapshot,createManagerBlob:createManagerBlob,downloadManager:downloadManager,createBlob:createBlob,download:download,pageSlices:pageSlices,safeFileName:safeFileName};
})();