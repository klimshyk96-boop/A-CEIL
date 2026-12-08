
/* JSON Export / Import проєктів. Формат самоописовий; імпорт лише додає копії, нічого не перетирає. */
(function(){
  "use strict";
  var FMT='A·CEIL.projects', VER=1;

  function projects(){
    try{
      if(window.A·CEIL.ProjectRepository&&typeof window.A·CEIL.ProjectRepository.list==='function')
        return window.A·CEIL.ProjectRepository.list();
      if(typeof getProjects==='function') return getProjects()||[];
    }catch(_){window.__diagSilent&&window.__diagSilent(_)}
    return [];
  }
  function writeProjects(arr){
    if(window.A·CEIL.ProjectRepository&&typeof window.A·CEIL.ProjectRepository.replaceAll==='function')
      return window.A·CEIL.ProjectRepository.replaceAll(arr);
    if(typeof setProjects==='function') return setProjects(arr);
    throw new Error('Немає сховища проєктів');
  }
  function stamp(){ var d=new Date(),p=function(n){return(n<10?'0':'')+n;};
    return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes()); }

  window.exportProjectsJSON=function(){
    try{
      var list=projects();
      if(!list.length){ if(typeof showToast==='function') showToast('⚠️ Немає проєктів для експорту'); return; }
      var payload={format:FMT,version:VER,exportedAt:new Date().toISOString(),
        appVersion:(window.A·CEIL&&window.A·CEIL.VERSION)||'',count:list.length,projects:list};
      var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
      var url=URL.createObjectURL(blob), a=document.createElement('a');
      a.href=url; a.download='A·CEIL_backup_'+stamp()+'.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ try{URL.revokeObjectURL(url);}catch(_){window.__diagSilent&&window.__diagSilent(_)} },1000);
      if(typeof showToast==='function') showToast('⬇️ Експортовано: '+list.length+' проєктів');
    }catch(e){
      try{ window.A·CEIL&&window.A·CEIL.DebugLog&&window.A·CEIL.DebugLog.error('json_export_failed',{message:String(e&&e.message||e)}); }catch(_){window.__diagSilent&&window.__diagSilent(_)}
      if(typeof showToast==='function') showToast('⚠️ Не вдалося експортувати');
    }
  };

  /* Валідація + нормалізація. Повертає {ok,projects,error} */
  window.parseProjectsJSON=function(text){
    var data; try{ data=JSON.parse(text); }catch(e){ return {ok:false,error:'Файл не є коректним JSON'}; }
    var list=null;
    if(data&&data.format===FMT&&Array.isArray(data.projects)) list=data.projects;
    else if(Array.isArray(data)) list=data;                        // сирий масив проєктів
    else if(data&&Array.isArray(data.rooms)) list=[data];          // один обʼєкт
    if(!list) return {ok:false,error:'Не схоже на бекап A·CEIL'};
    var out=[];
    for(var i=0;i<list.length;i++){
      var p=list[i];
      if(!p||typeof p!=='object') continue;
      if(typeof p.name!=='string'||!p.name) continue;
      out.push(p);
    }
    if(!out.length) return {ok:false,error:'У файлі немає жодного проєкту'};
    return {ok:true,projects:out,version:data&&data.version||null};
  };

  /* Імпорт — ТІЛЬКИ додавання копій. Наявні проєкти не змінюються і не видаляються. */
  window.importProjectsJSON=function(text){
    var res=window.parseProjectsJSON(text);
    if(!res.ok){ if(typeof showToast==='function') showToast('⚠️ '+res.error); return res; }
    try{
      var cur=projects(), now=Date.now(), added=0;
      var incoming=res.projects.map(function(p,i){
        var c=JSON.parse(JSON.stringify(p));
        delete c._dbId; delete c._localId;                 // не претендуємо на чужі хмарні id
        c.id='imp_'+now+'_'+i;
        c.name=String(c.name)+' (імпорт)';
        c.timestamp=new Date().toISOString();
        c._dirty=true; c._syncStatus='pending_create';
        c._localUpdatedAt=now; c._roomRevision=now;
        added++; return c;
      });
      writeProjects(cur.concat(incoming)); try{window.rmRaiseNomenclature&&window.rmRaiseNomenclature({toast:false});}catch(_){window.__diagSilent&&window.__diagSilent(_)}
      try{ if(typeof renderProjects==='function') renderProjects(); }catch(_){window.__diagSilent&&window.__diagSilent(_)}
      if(typeof showToast==='function') showToast('✅ Імпортовано: '+added+' проєктів');
      return {ok:true,added:added};
    }catch(e){
      try{ window.A·CEIL&&window.A·CEIL.DebugLog&&window.A·CEIL.DebugLog.error('json_import_failed',{message:String(e&&e.message||e)}); }catch(_){window.__diagSilent&&window.__diagSilent(_)}
      if(typeof showToast==='function') showToast('⚠️ Не вдалося імпортувати');
      return {ok:false,error:String(e&&e.message||e)};
    }
  };

  window.pickProjectsJSON=function(){
    var inp=document.getElementById('rmJsonFile');
    if(!inp){
      inp=document.createElement('input');
      inp.type='file'; inp.accept='application/json,.json'; inp.id='rmJsonFile'; inp.style.display='none';
      inp.addEventListener('change',function(){
        var f=inp.files&&inp.files[0]; if(!f) return;
        var fr=new FileReader();
        fr.onload=function(){ window.importProjectsJSON(String(fr.result||'')); inp.value=''; };
        fr.onerror=function(){ if(typeof showToast==='function') showToast('⚠️ Не вдалося прочитати файл'); inp.value=''; };
        fr.readAsText(f);
      });
      document.body.appendChild(inp);
    }
    inp.click();
  };
})();

/* RoomPlan/OpenPlan3D JSON: local-only draft geometry, never upload raw scan. */
(function(){
'use strict';
const MAX_ROOMS=40, MAX_POINTS=160, EPS=1e-6;
const fail=m=>{throw Error(m)}, finite=n=>typeof n==='number'&&Number.isFinite(n), round=n=>Math.round(n*10)/10;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y},0)/2;
const near=(a,b)=>dist(a,b)<EPS;
function projection(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));return {x:a.x+dx*t,y:a.y+dy*t,t}}
function onSegment(p,a,b){return dist(p,projection(p,a,b))<EPS}
function intersects(a,b,c,d){const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);return x*y<0&&z*w<0||Math.abs(x)<EPS&&onSegment(c,a,b)||Math.abs(y)<EPS&&onSegment(d,a,b)||Math.abs(z)<EPS&&onSegment(a,c,d)||Math.abs(w)<EPS&&onSegment(b,c,d)}
function inside(q,p){let result=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if(onSegment(q,a,b))return true;if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)result=!result}return result}
function clean(p){
 if(!Array.isArray(p)||p.length<3||p.length>MAX_POINTS)fail('Непідтримувана кількість кутів');
 let a=[];for(const v of p){if(!v||!finite(v.x)||!finite(v.y)||Math.abs(v.x)>50000||Math.abs(v.y)>50000)fail('Некоректні координати');if(!a.length||!near(a[a.length-1],v))a.push({x:v.x,y:v.y})}
 if(a.length>1&&near(a[0],a[a.length-1]))a.pop();
 if(a.length<3||Math.abs(area(a))<100)fail('Контур не утворює приміщення');
 for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){if(j===i+1||i===0&&j===a.length-1)continue;if(intersects(a[i],a[(i+1)%a.length],a[j],a[(j+1)%a.length]))fail('Контур перетинає сам себе')}
 if(area(a)<0)a.reverse();return a;
}
function transform(surface,p){const m=surface.transform;if(!Array.isArray(m)||m.length!==16||!m.every(finite)||!Array.isArray(p)||p.length!==3||!p.every(finite))fail('Некоректна матриця RoomPlan');return {x:100*(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12]),y:100*(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])}}
function metrics(p){const lengths=p.map((a,i)=>round(dist(a,p[(i+1)%p.length])));return {lengths,area:Math.abs(area(p))/10000,per:lengths.reduce((a,b)=>a+b,0)/100}}
function parse(data){
 if(!data||!Array.isArray(data.floors)||!data.floors.length||data.floors.length>MAX_ROOMS)fail('Потрібен JSON RoomPlan / OpenPlan3D з контурами підлоги');
 const rooms=data.floors.map((f,i)=>{
   if(f.curve)fail('Криволінійний контур потребує ручного креслення');
   if(!Array.isArray(f.polygonCorners)||f.polygonCorners.length<3)fail('У підлоги відсутній точний контур — прямокутник не підставляється');
   if(f.polygonCorners.length>MAX_POINTS)fail('Забагато кутів');
   const points=clean(f.polygonCorners.map(p=>transform(f,p)));
   return {name:'Кімната '+(i+1),points,story:Number.isInteger(f.story)?f.story:0};
 });
 const walls=[];
 if(Array.isArray(data.walls)&&data.walls.length<=1000)for(const w of data.walls){try{if(w.curve||!finite(w.dimensions?.[0])||w.dimensions[0]<=0)continue;const half=w.dimensions[0]/2;walls.push({a:transform(w,[-half,0,0]),b:transform(w,[half,0,0]),story:Number.isInteger(w.story)?w.story:0})}catch(_){}}
 return {rooms,walls,ignoredObjects:Array.isArray(data.objects)?data.objects.length:0};
}
function nearestBoundary(p,q){let best=null;for(let i=0;i<p.length;i++){const v=projection(q,p[i],p[(i+1)%p.length]),d=dist(q,v);if(!best||d<best.d)best={...v,d,edge:i};}return best}
function split(p,q,r){
 const a=nearestBoundary(p,q),b=nearestBoundary(p,r);
 if(a.edge===b.edge||near(a,b))fail('Обери дві різні межі приміщення');
 const start={x:a.x,y:a.y},end={x:b.x,y:b.y};
 for(let i=0;i<p.length;i++){const c=p[i],d=p[(i+1)%p.length];if(i===a.edge||i===b.edge||onSegment(start,c,d)||onSegment(end,c,d))continue;if(intersects(start,end,c,d))fail('Лінія виходить за межі приміщення')}
 for(const t of [.1,.25,.5,.75,.9])if(!inside({x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t},p))fail('Лінія має проходити всередині кімнати');
 const walk=(x,y)=>{const out=[{x:x.x,y:x.y}];for(let i=(x.edge+1)%p.length;;i=(i+1)%p.length){out.push(p[i]);if(i===y.edge)break;}out.push({x:y.x,y:y.y});return clean(out)};
 const result=[walk(a,b),walk(b,a)];
 if(Math.abs(Math.abs(area(p))-result.reduce((s,v)=>s+Math.abs(area(v)),0))>1)fail('Не вдалося коректно розділити контур');
 return result;
}
function roomState(room,base,width,height,estimate){
 const p=clean(room.points),minX=Math.min(...p.map(v=>v.x)),minY=Math.min(...p.map(v=>v.y));
 const local=p.map(v=>({x:v.x-minX,y:v.y-minY}));
 const w=Math.max(...local.map(v=>v.x)),h=Math.max(...local.map(v=>v.y)),s=Math.min(Math.max(60,width-64)/w,Math.max(60,height-64)/h);
 const m=metrics(p),pts=local.map(v=>({x:32+v.x*s,y:32+v.y*s}));
 return {...base,projectType:'room',closed:true,pts,realPts:estimate?local:[],lengths:estimate?m.lengths:p.map(()=>0),diagonals:[],diagonalOverrides:{},circleMode:false,circleDiamCm:0,notes:[],lightMarks:[],wallMarks:[],linearElements:[],wallTypes:[],arcPoints:[]};
}
const api={parse,metrics,split,roomState,nearestBoundary};
window.ACEILLidarImport=api;
const svgNS='http://www.w3.org/2000/svg';
let model=null,active=0,first=null,undo=null,session=null;
const currentUser=()=>{const u=typeof _sbUser!=='undefined'?_sbUser:window._sbUser;return u&&u.id||null};
const el=(tag,txt)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e};
function close(){const modal=document.getElementById('aceilLidarModal');if(modal)modal.remove();model=null;first=null;undo=null;session=null}
function notify(msg){if(typeof showToast==='function')showToast(msg);else window.alert(msg)}
function importProject(name,estimate){
 if(!model||currentUser()!==session)fail('Сеанс змінився. Відкрий файл повторно');
 const repo=window.A·CEIL?.ProjectRepository,nom=window.A·CEIL?.RoomNomenclature;
 if(!repo||!nom)fail('Сховище ще не готове');
 if(window.A_CEIL_NOMENCLATURE_DENIED===true)fail('Доступ до роботи обмежено');
 const cv=document.getElementById('cv'),width=cv?.clientWidth||360,height=cv?.clientHeight||420;
 const now=Date.now(),id='obj_lidar_'+now+'_'+Math.random().toString(36).slice(2,9);
 const rooms=model.rooms.map((room,i)=>{const m=metrics(room.points),state=roomState(room,nom.newRoomState(),width,height,estimate);return {id:id+'_r'+i,name:room.name.trim()||'Кімната '+(i+1),area:estimate?m.area.toFixed(2):'',per:estimate?m.per.toFixed(2):'',inC:'',outC:'',thumb:'',state:JSON.stringify(state),elemItems:state.elemItems,elemGroups:state.elemGroups}});
 const comment='LiDAR — ЧЕРНЕТКА, не для виробництва. Контрольні заміри обов’язкові.\n'+model.rooms.map((r,i)=>r.name+': '+metrics(r.points).lengths.join(' / ')+' см').join('\n');
 const obj={id,_localId:id,_dbId:null,name:name.trim()+' · LiDAR',addr:'',phone:'',comment,date:new Date().toLocaleDateString('uk-UA'),timestamp:new Date().toISOString(),projectType:'apartment',multiRoom:true,rooms,state:JSON.stringify({projectType:'apartment',multiRoom:true,rooms}),_dirty:true,_syncStatus:'pending_create',_localUpdatedAt:now,_roomRevision:now};
 const list=repo.list({clone:true});repo.replaceAll([obj,...list],{reason:'lidar-import',immediateSnapshot:true});
 if(!repo.list().some(p=>p.id===id))fail('Не вдалося створити чернетку');
 close();if(typeof renderProjects==='function')renderProjects();notify('Створено '+rooms.length+' приміщень. Перевір розміри.');
}
function preview(data){
 close();model=parse(data);session=currentUser();active=0;
 const modal=el('div');modal.id='aceilLidarModal';modal.className='modal-overlay open';modal.style.cssText='display:flex;z-index:15000;align-items:center;justify-content:center;';
 const card=el('div');card.className='modal';card.style.cssText='width:min(94vw,600px);max-height:88dvh;overflow-y:auto;padding:16px;box-sizing:border-box;';
 const title=el('h3','Імпорт LiDAR · чернетка');card.append(title);
 const description=el('p','Меблі пропущено: '+model.ignoredObjects+'. Контури підлоги приблизні. Перевір усі розміри стелі.');card.append(description);
 const name=el('input');name.value='Об’єкт '+new Date().toLocaleDateString('uk-UA');name.setAttribute('aria-label','Назва об’єкта');name.style.width='100%';card.append(name);
 const select=el('select');select.setAttribute('aria-label','Приміщення');select.style.cssText='width:100%;margin:8px 0;padding:8px';card.append(select);
 const roomName=el('input');roomName.style.width='100%';roomName.setAttribute('aria-label','Назва кімнати');card.append(roomName);
 const svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 320 240');svg.style.cssText='width:100%;max-height:42dvh;display:block;background:#f1f5f9;border-radius:8px;touch-action:manipulation';card.append(svg);
 const stats=el('p'),hint=el('p','Для розділення обери дві точки на межах вибраної кімнати.');card.append(stats,hint);
 const controls=el('div');controls.style.cssText='display:flex;gap:8px;flex-wrap:wrap';card.append(controls);
 const btn=(text,fn,parent=controls)=>{const b=el('button',text);b.type='button';b.style.cssText='padding:10px;margin:3px 0;';b.onclick=fn;parent.append(b);return b};
 let cutting=false,map=null;
 const cut=btn('Розділити',()=>{cutting=!cutting;first=null;render()});
 const back=btn('Скасувати поділ',()=>{if(undo){model.rooms=undo;undo=null;active=0;first=null;cutting=false;render()}});
 const label=el('label');label.style.cssText='display:flex;gap:8px;align-items:flex-start;margin:12px 0';
 const check=el('input');check.type='checkbox';label.append(check,el('span','Заповнити розміри приблизними значеннями LiDAR (можливий неточний прорахунок). Без галочки — лише контур, заміри вводяться вручну.'));card.append(label);
 btn('Створити об’єкт',()=>{try{if(!name.value.trim())fail('Введи назву об’єкта');if(check.checked&&!window.confirm('Ці розміри не підтверджені рулеткою. Створити чернетку з приблизними розмірами?'))return;importProject(name.value,check.checked)}catch(e){hint.textContent=e.message}},card);
 btn('Закрити',close,card);modal.append(card);document.body.append(modal);
 function render(){
  select.replaceChildren(...model.rooms.map((r,i)=>{const o=el('option',r.name+' · поверх '+r.story);o.value=String(i);return o}));select.value=String(active);
  const room=model.rooms[active],p=room.points;roomName.value=room.name;
  const same=model.rooms.filter(r=>r.story===room.story),all=same.flatMap(r=>r.points),x=Math.min(...all.map(v=>v.x)),y=Math.min(...all.map(v=>v.y)),w=Math.max(...all.map(v=>v.x))-x,h=Math.max(...all.map(v=>v.y))-y,k=Math.min(270/w,190/h);
  map={x,y,k};const pos=v=>({x:25+(v.x-x)*k,y:25+(v.y-y)*k});
  svg.replaceChildren();
  const draw=(tag,attrs,text)=>{const n=document.createElementNS(svgNS,tag);Object.entries(attrs).forEach(([a,b])=>n.setAttribute(a,b));if(text!=null)n.textContent=text;svg.append(n);return n};
  same.forEach(r=>{const n=draw('polygon',{points:r.points.map(v=>{const t=pos(v);return t.x+','+t.y}).join(' '),fill:r===room?'#bfdbfe':'#e2e8f0',stroke:r===room?'#2563eb':'#64748b','stroke-width':2});if(!cutting)n.addEventListener('click',()=>{active=model.rooms.indexOf(r);first=null;render()})});
  model.walls.filter(w=>w.story===room.story).forEach(w=>{const a=pos(w.a),b=pos(w.b);draw('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:'#64748b','stroke-dasharray':'3 3','stroke-width':1,'pointer-events':'none'})});
  p.forEach((v,i)=>{const a=pos(v),b=pos(p[(i+1)%p.length]);draw('circle',{cx:a.x,cy:a.y,r:2.8,fill:'#2563eb','pointer-events':'none'});draw('text',{x:(a.x+b.x)/2,y:(a.y+b.y)/2-4,fill:'#0f172a','font-size':8,'text-anchor':'middle','pointer-events':'none'},String(round(dist(v,p[(i+1)%p.length]))))});
  if(first){const a=pos(first);draw('circle',{cx:a.x,cy:a.y,r:5,fill:'#dc2626','pointer-events':'none'})}
  const m=metrics(p);stats.textContent=model.rooms.length+' прим. · '+m.area.toFixed(2)+' м² · '+m.per.toFixed(2)+' м · розміри в см';
  cut.textContent=cutting?'Вийти з поділу':'Розділити';back.disabled=!undo;hint.textContent=cutting?(first?'Торкнись другої межі':'Торкнись першої межі'):'Пунктир — виявлені стіни. Якщо кілька кімнат у одному контурі, розділи їх.';
 }
 select.onchange=()=>{active=Number(select.value);first=null;cutting=false;render()};
 roomName.oninput=()=>{model.rooms[active].name=roomName.value.slice(0,100);select.options[active].textContent=roomName.value};
 svg.addEventListener('click',e=>{if(!cutting||!map)return;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const matrix=svg.getScreenCTM();if(!matrix)return;const v=pt.matrixTransform(matrix.inverse()),room=model.rooms[active],q=nearestBoundary(room.points,{x:map.x+(v.x-25)/map.k,y:map.y+(v.y-25)/map.k});if(q.d*map.k>22){hint.textContent='Торкнись ближче до межі';return}if(!first){first=q;render();return}try{if(model.rooms.length>=MAX_ROOMS)fail('Максимум 40 кімнат');const p=split(room.points,first,q);undo=model.rooms.slice();model.rooms.splice(active,1,{...room,points:p[0]},{...room,name:room.name+' (2)',points:p[1]});first=null;cutting=false;render()}catch(err){first=null;render();hint.textContent=err.message}});
 render();
}
api.preview=preview;
api.pick=function(){
 const input=el('input');input.type='file';input.accept='.json,application/json';input.style.display='none';document.body.append(input);
 input.addEventListener('change',async()=>{try{const f=input.files?.[0];if(!f)return;if(f.size>15*1024*1024)fail('Файл більший за 15 МБ');preview(JSON.parse(await f.text()))}catch(e){notify('LiDAR: '+e.message)}finally{input.remove()}},{once:true});
 input.addEventListener('cancel',()=>input.remove(),{once:true});input.click();
};
})();
