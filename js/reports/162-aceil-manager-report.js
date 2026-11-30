
(function(){
"use strict";
if(window.__A_CEIL_ManagerReportV2)return;
window.__A_CEIL_ManagerReportV2=true;

function clone(v){try{return JSON.parse(JSON.stringify(v));}catch(_){return v}}
function parse(v){try{return typeof v==="string"?JSON.parse(v||"{}"):(v&&typeof v==="object"?v:{});}catch(_){return{}}}
function n(v){var x=parseFloat(String(v==null?"":v).replace(/\s/g,"").replace(",",".").replace(/[^\d.-]/g,""));return Number.isFinite(x)?x:0}
function fmt(v,d){return new Intl.NumberFormat("uk-UA",{minimumFractionDigits:d||0,maximumFractionDigits:d==null?2:d}).format(n(v))}
function money(v){return fmt(v,2)+" грн"}
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function projects(){try{return window.A·CEIL.ProjectRepository.list({clone:true})}catch(_){try{return clone(getProjects())||[]}catch(__){return[]}}}
function match(p,id){return !!p&&id!=null&&[p.id,p._dbId,p._localId].some(function(v){return v!=null&&String(v)===String(id)})}
function activeObject(){
  var id=null;
  try{if(typeof _activeObjectId!=="undefined"&&_activeObjectId!=null)id=_activeObjectId}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(id==null&&typeof _currentProjectId!=="undefined"&&_currentProjectId!=null)id=_currentProjectId}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  try{if(id==null&&window.__A·CEILPendingMultiRoomReportId!=null)id=window.__A·CEILPendingMultiRoomReportId}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var list=projects(),hit=list.find(function(p){return match(p,id)})||null;
  if(hit)return hit;
  try{
    if(typeof getProjects==="function"&&typeof _currentProjName!=="undefined"&&_currentProjName){
      return (getProjects()||[]).find(function(p){return p&&p.multiRoom&&String(p.name||"")===String(_currentProjName||"")})||null;
    }
  }catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return null;
}
function currentSingleState(){
  var st={};
  try{st.pts=clone(typeof pts!=="undefined"?pts:[])}catch(_){st.pts=[]}
  try{st.lengths=clone(typeof lengths!=="undefined"?lengths:[])}catch(_){st.lengths=[]}
  try{st.realPts=clone(typeof realPts!=="undefined"?realPts:[])}catch(_){st.realPts=[]}
  try{st.closed=!!closed}catch(_){st.closed=false}
  try{st.diagonals=clone(typeof diagonals!=="undefined"?diagonals:[])}catch(_){st.diagonals=[]}
  try{st.diagonalOverrides=clone(typeof diagonalOverrides!=="undefined"?diagonalOverrides:{})}catch(_){st.diagonalOverrides={}}
  try{st.circleMode=!!circleMode}catch(_){st.circleMode=false}
  try{st.circleDiamCm=n(typeof circleDiamCm!=="undefined"?circleDiamCm:0)}catch(_){st.circleDiamCm=0}
  try{st.notes=clone(typeof notes!=="undefined"?notes:[])}catch(_){st.notes=[]}
  try{st.elemItems=clone(typeof elemItems!=="undefined"?elemItems:[])}catch(_){st.elemItems=[]}
  try{st.elemGroups=clone(typeof elemGroups!=="undefined"?elemGroups:[])}catch(_){st.elemGroups=[]}
  try{st.lightMarks=clone(typeof lightMarks!=="undefined"?lightMarks:[])}catch(_){st.lightMarks=[]}
  try{st.wallMarks=clone(typeof wallMarks!=="undefined"?wallMarks:[])}catch(_){st.wallMarks=[]}
  try{st.linearElements=clone(typeof linearElements!=="undefined"?linearElements:[])}catch(_){st.linearElements=[]}
  try{st.wallTypes=clone(typeof wallTypes!=="undefined"?wallTypes:[])}catch(_){st.wallTypes=[]}
  try{st.arcPoints=clone(typeof arcPoints!=="undefined"?arcPoints:[])}catch(_){st.arcPoints=[]}
  return st;
}
function currentMetric(id){var el=document.getElementById(id);return el?String(el.textContent||"").trim():""}
function reportObject(){
  var obj=activeObject();
  if(obj&&Array.isArray(obj.rooms)&&obj.rooms.length)return obj;
  var live=currentSingleState(),saved=obj?parse(obj.state):{},hasSaved=(Array.isArray(saved.pts)&&saved.pts.length>=3)||(saved.circleMode&&n(saved.circleDiamCm)>0)||Array.isArray(saved.elemItems)&&saved.elemItems.length;
  var st=hasSaved?saved:live,hasContent=(Array.isArray(st.pts)&&st.pts.length>=3)||(st.circleMode&&n(st.circleDiamCm)>0)||(Array.isArray(st.elemItems)&&st.elemItems.length)||(Array.isArray(st.lightMarks)&&st.lightMarks.length);
  if(!obj&&!hasContent)return null;
  var area=obj&&obj.area!=null?obj.area:currentMetric("area"),per=obj&&obj.per!=null?obj.per:currentMetric("per"),inC=obj&&obj.inC!=null?obj.inC:currentMetric("inCorners"),outC=obj&&obj.outC!=null?obj.outC:currentMetric("outCorners"),thumb=String(obj&&obj.thumb||"");
  if(!thumb&&!hasSaved)try{if(typeof getCanvasThumb==="function")thumb=getCanvasThumb(.4)||""}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var base=obj?clone(obj):{};
  base.name=String(base.name||((typeof _currentProjName!=="undefined"&&_currentProjName)||"Поточний проєкт"));
  base.addr=String(base.addr||((typeof _currentProjAddr!=="undefined"&&_currentProjAddr)||""));
  base.phone=String(base.phone||((typeof _currentProjPhone!=="undefined"&&_currentProjPhone)||""));
  base.multiRoom=false;
  base.rooms=[{id:"single",name:String(base.roomName||base.comment||"Кімната 1"),area:area,per:per,inC:inC,outC:outC,thumb:thumb,state:st}];
  return base;
}
function sbClient(){
  try{if(typeof _sb!=="undefined"&&_sb)return _sb}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return window._sb||null;
}
function signedUser(){
  try{if(typeof _sbUser!=="undefined"&&_sbUser)return _sbUser}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return window._sbUser||null;
}
function appReturnUrl(){
  try{
    var u=new URL(window.location.href);
    u.search="";u.hash="";
    if(/^\/(?:r|report)\/[a-f0-9]{20,64}\/?$/i.test(u.pathname))u.pathname="/";
    return u.href;
  }catch(_){return "https://a-ceil.pp.ua/"}
}
function groupRows(st){
  try{if(typeof _modernGetNomenclatureGroupsFromState==="function")return clone(_modernGetNomenclatureGroupsFromState(st||{}))||[]}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  var items=Array.isArray(st&&st.elemItems)?st.elemItems:[],groups=Array.isArray(st&&st.elemGroups)?st.elemGroups:[],by={},out=[];
  items.filter(function(i){return n(i&&i.qty)>0}).forEach(function(it){var gid=String(it.groupId||"_none");(by[gid]||(by[gid]=[])).push(it)});
  groups.forEach(function(g){if(by[String(g.id)]&&by[String(g.id)].length)out.push({name:g.name||"Група",items:by[String(g.id)]})});
  if(by._none&&by._none.length)out.push({name:"Інше",items:by._none});
  return out;
}
function category(groupName,itemName){
  var g=String(groupName||"").toLowerCase(),i=String(itemName||"").toLowerCase();
  if(/захист.*стін|стін.*захист|захис.*плів|укрит.*стін/.test(i))return"other";
  if(/додатков|робот|матеріал|захист|сервіс/.test(g))return"other";
  if(/проф|карниз|багет|тіньов|парящ|паряч|shadow/.test(g))return"profiles";
  if(/плів|полотн|premium|msd|teqtum|pongs|clipso|ткан/.test(g))return"canvas";
  if(/встав|шнур|маскув/.test(g))return"insert";
  if(/освіт|світ|люстр|трек|бра|led|ламп|світиль|точков/.test(g))return"lighting";
  if(g)return"other";
  if(/проф|карниз|багет|тіньов|парящ|паряч|shadow/.test(i))return"profiles";
  if(/плів|полотн|premium|msd|teqtum|pongs|clipso|ткан/.test(i))return"canvas";
  if(/встав|шнур|маскув/.test(i))return"insert";
  if(/освіт|світ|люстр|трек|бра|led|ламп|світиль|точков/.test(i))return"lighting";
  return"other";
}
/* Неінвазивний експорт для js/reports/183-aceil-estimate-variants-v1.js та
   js/reports/184-aceil-estimate-variants-ui.js: щоб не дублювати regex-класифікацію
   "профіль/плівка/вставка/світло/інше" по кількох файлах. */
if(!window.A·CEILReportCategory)window.A·CEILReportCategory=category;
function unitNorm(v){return String(v||"шт").replace(/\s+/g," ").trim()}
function addAgg(map,key,row){
  var k=String(key||"Позиція").trim()+"|"+unitNorm(row.unit);
  if(!map[k])map[k]={name:String(key||"Позиція"),unit:unitNorm(row.unit),qty:0,sum:0};
  map[k].qty+=n(row.qty);map[k].sum+=n(row.total);
}
function vals(map){return Object.keys(map).map(function(k){return map[k]}).sort(function(a,b){return b.qty-a.qty})}
function planImage(room,st){
  var saved=String(room&&room.thumb||"");
  if(/^data:image\/(?:png|jpe?g|webp);base64,/i.test(saved))return saved;
  var pts=Array.isArray(st&&st.pts)?st.pts.filter(function(p){return p&&isFinite(+p.x)&&isFinite(+p.y)}):[];
  var W=160,H=96,pad=9,svg="";
  if(pts.length>=3){
    var xs=pts.map(function(p){return +p.x}),ys=pts.map(function(p){return +p.y});
    var minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
    var scale=Math.min((W-2*pad)/Math.max(1,maxX-minX),(H-2*pad)/Math.max(1,maxY-minY));
    var ox=(W-(maxX-minX)*scale)/2-minX*scale,oy=(H-(maxY-minY)*scale)/2-minY*scale;
    function px(x){return Math.round((+x*scale+ox)*10)/10}function py(y){return Math.round((+y*scale+oy)*10)/10}
    svg+='<polygon points="'+pts.map(function(p){return px(p.x)+","+py(p.y)}).join(" ")+'" fill="#f8fbff" stroke="#172554" stroke-width="2.4" stroke-linejoin="round"/>';
    (Array.isArray(st.wallMarks)?st.wallMarks:[]).forEach(function(m,i){
      var si=Math.max(0,Math.min(pts.length-1,Number(m&&m.sideIndex)||0)),a=pts[si],b=pts[(si+1)%pts.length];if(!a||!b)return;
      var sideCm=Number(st.lengths&&st.lengths[si])||Math.hypot(b.x-a.x,b.y-a.y)||1;
      var allowOverhang=/карниз/i.test(String(m.type||"")),offset=Number(m.offsetCm)||0,markLen=Number(m.lenCm)||sideCm;
      var t1=allowOverhang?offset/sideCm:Math.max(0,Math.min(1,offset/sideCm));
      var t2=allowOverhang?(offset+markLen)/sideCm:Math.max(t1,Math.min(1,(offset+markLen)/sideCm));
      var color=/^#[0-9a-f]{3,8}$/i.test(String(m.color||""))?m.color:["#f97316","#7c3aed","#16a34a","#dc2626"][i%4];
      svg+='<line x1="'+px(a.x+(b.x-a.x)*t1)+'" y1="'+py(a.y+(b.y-a.y)*t1)+'" x2="'+px(a.x+(b.x-a.x)*t2)+'" y2="'+py(a.y+(b.y-a.y)*t2)+'" stroke="'+color+'" stroke-width="5" stroke-linecap="round"/>';
    });
    (Array.isArray(st.lightMarks)?st.lightMarks:[]).forEach(function(m){if(!m||!isFinite(+m.x)||!isFinite(+m.y))return;var type=String(m.type||"").toLowerCase();if(type==="chandelier")svg+='<circle cx="'+px(m.x)+'" cy="'+py(m.y)+'" r="4.5" fill="#facc15" stroke="#ca8a04" stroke-width="1.2"/>';else if(/vent|exhaust/.test(type))svg+='<circle cx="'+px(m.x)+'" cy="'+py(m.y)+'" r="4.6" fill="#fff" stroke="#0891b2" stroke-width="2"/><circle cx="'+px(m.x)+'" cy="'+py(m.y)+'" r="1.4" fill="#0891b2"/>';else svg+='<circle cx="'+px(m.x)+'" cy="'+py(m.y)+'" r="4.1" fill="#fff0a3" stroke="#d69e00" stroke-width="1.2"/><circle cx="'+px(m.x)+'" cy="'+py(m.y)+'" r="1.2" fill="#d69e00"/>'});
  }else if(st&&st.circleMode&&n(st.circleDiamCm)>0)svg='<circle cx="80" cy="48" r="36" fill="#f8fbff" stroke="#172554" stroke-width="2.4"/>';
  else svg='<rect x="18" y="15" width="124" height="66" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="5 4"/><path d="M59 54l14-13 12 10 15-17 18 20" fill="none" stroke="#94a3b8" stroke-width="2"/>';
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'+svg+'</svg>');
}
function roomStats(room){
  var st=parse(room&&room.state),area=n(room&&room.area),per=n(room&&room.per),inC=n(room&&room.inC),outC=n(room&&room.outC);
  var groups=groupRows(st),total=0,profiles={},canvas={},insert={},lighting={},other={};
  groups.forEach(function(g){(g.items||[]).forEach(function(it){var qty=n(it.qty),price=n(it.price),sum=qty*price;if(qty<=0)return;total+=sum;var row={qty:qty,unit:it.unit||"шт",total:sum},c=category(g.name,it.name);addAgg(c==="profiles"?profiles:c==="canvas"?canvas:c==="insert"?insert:c==="lighting"?lighting:other,it.name,row)})});
  var lightCount=0;try{lightCount=window.A·CEILFixtureLightCount?window.A·CEILFixtureLightCount(st.lightMarks||[]):(st.lightMarks||[]).length}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  return{name:String(room&&room.name||"Кімната"),plan:planImage(room,st),area:area,per:per,corners:inC+outC,lights:lightCount,total:total,profiles:profiles,canvas:canvas,insert:insert,lighting:lighting,other:other};
}
function aggregate(obj){
  var rooms=(obj.rooms||[]).map(roomStats),a={area:0,per:0,corners:0,lights:0,total:0,profiles:{},canvas:{},insert:{},lighting:{},other:{}};
  rooms.forEach(function(r){a.area+=r.area;a.per+=r.per;a.corners+=r.corners;a.lights+=r.lights;a.total+=r.total;["profiles","canvas","insert","lighting","other"].forEach(function(k){Object.keys(r[k]).forEach(function(key){var row=r[k][key];addAgg(a[k],row.name,row)})})});
  return{rooms:rooms,total:a};
}
function block(title,map,totalLabel){
  var rows=vals(map),total=rows.reduce(function(s,r){return s+r.qty},0),max=rows.reduce(function(m,r){return Math.max(m,r.qty)},0)||1;
  return '<section class="md-card"><div class="md-card-title">'+esc(title)+(totalLabel?'<small>'+esc(totalLabel)+'</small>':'')+'</div>'+
    (rows.length?rows.map(function(r){
      var pct=Math.max(4,Math.round(r.qty/max*100));
      return '<div class="md-metric-row"><div><strong>'+esc(r.name)+'</strong><div class="md-bar"><i style="width:'+pct+'%"></i></div></div><b>'+fmt(r.qty,2)+' '+esc(r.unit)+'</b></div>';
    }).join(""):'<div class="md-empty">Немає даних</div>')+
    (rows.length?'<div class="md-card-total"><span>Разом</span><b>'+fmt(total,2)+'</b></div>':'')+'</section>';
}
function makeHtml(obj,data){
  var html=makeHtmlSource(obj,data),api=window.A·CEIL&&window.A·CEIL.i18n;
  if(api)html=html.replace(/"(✓ Хмарне посилання|✓ Скопійовано|Копіювати|Менеджерський звіт A·CEIL)"/g,function(_,label){return JSON.stringify(api.t(label));});
  return api&&api.translateHTML?api.translateHTML(html):html;
}
function makeHtmlSource(obj,data){
  var a=data.total,rooms=data.rooms,returnUrl=appReturnUrl();
  var modeLabel=rooms.length>1?"Багатокімнатний":"Однокімнатний",roomsTitle=rooms.length>1?"Розбивка по кімнатах":"Кімната";
  var fin=[
    ["Профілі",vals(a.profiles).reduce(function(s,x){return s+x.sum},0),"#3b82f6"],
    ["Полотно",vals(a.canvas).reduce(function(s,x){return s+x.sum},0),"#22c55e"],
    ["Освітлення",vals(a.lighting).reduce(function(s,x){return s+x.sum},0),"#f59e0b"],
    ["Інше",vals(a.insert).concat(vals(a.other)).reduce(function(s,x){return s+x.sum},0),"#8b5cf6"]
  ].filter(function(x){return x[1]>0});
  var finTotal=fin.reduce(function(s,x){return s+x[1]},0)||1;
  var roomsHtml=rooms.map(function(r,i){
    var prof=vals(r.profiles).reduce(function(s,x){return s+x.qty},0);
    return '<div class="md-room"><div class="md-room-num">'+(i+1)+'</div><button class="md-plan-btn" type="button" aria-label="Відкрити план '+esc(r.name)+'" onclick="document.getElementById(\'mdPlanModalImg\').src=this.querySelector(\'img\').src;document.getElementById(\'mdPlanModalTitle\').textContent=this.getAttribute(\'data-room\');document.getElementById(\'mdPlanModal\').classList.add(\'show\')" data-room="'+esc(r.name)+'"><img src="'+esc(r.plan)+'" alt="План '+esc(r.name)+'"></button><div class="md-room-name">'+esc(r.name)+'</div><div><small>Площа</small><b>'+fmt(r.area,2)+' м²</b></div><div><small>Периметр</small><b>'+fmt(r.per,2)+' м</b></div><div><small>Світло</small><b>'+fmt(r.lights,0)+' шт</b></div><div><small>Профілі</small><b>'+fmt(prof,2)+' м</b></div><div class="md-room-sum">'+money(r.total)+'</div></div>';
  }).join("");
  var finLegend=fin.map(function(x){return '<div class="md-fin-item"><i style="background:'+x[2]+'"></i><span>'+esc(x[0])+'</span><b>'+money(x[1])+'</b><small>'+Math.round(x[1]/finTotal*100)+'%</small></div>'}).join("");
  var lightingRows=vals(a.lighting).slice(0,8).map(function(r){return '<div class="md-simple-row"><span>'+esc(r.name)+'</span><b>'+fmt(r.qty,2)+' '+esc(r.unit)+'</b></div>'}).join("")||'<div class="md-empty">Немає даних</div>';
  var otherRows=vals(a.insert).concat(vals(a.other)).slice(0,8).map(function(r){return '<div class="md-simple-row"><span>'+esc(r.name)+'</span><b>'+fmt(r.qty,2)+' '+esc(r.unit)+'</b></div>'}).join("")||'<div class="md-empty">Немає даних</div>';

  return '<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Менеджерський звіт</title><style>'+
  '*{box-sizing:border-box}body{margin:0;background:#f7f9fc;color:#111827;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif}.md-wrap{max-width:1180px;margin:auto;padding:18px}.md-top{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;margin-bottom:14px}.md-brand{font-weight:950;font-size:22px}.md-brand b{color:#2563eb}.md-titlebox h1{font-size:24px;margin:0}.md-titlebox .md-brand{margin-bottom:2px}.md-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.md-actions button,.md-back{border:1px solid #dbe4ef;background:#fff;border-radius:12px;padding:10px 13px;font-weight:850;color:#0f172a;box-shadow:none}.md-actions .blue{background:#2563eb;color:#fff;border-color:#2563eb}.md-actions .cloud{background:#eef6ff;color:#1d4ed8;border-color:#bfdbfe}.md-back{min-width:44px;padding:10px}.md-cloudbox{display:none;margin:-2px 0 14px;background:#fff;border:1px solid #bfdbfe;border-radius:15px;padding:10px;grid-template-columns:1fr auto;gap:8px;align-items:center}.md-cloudbox.show{display:grid}.md-cloudbox input{width:100%;border:0;background:#f8fafc;border-radius:10px;padding:10px;color:#334155;font-size:12px;min-width:0}.md-cloudbox button{border:0;background:#dbeafe;color:#1d4ed8;border-radius:10px;padding:10px 12px;font-weight:850}.md-object{background:#fff;border:1px solid #dbe4ef;border-radius:20px;padding:18px;display:grid;grid-template-columns:1.4fr repeat(4,.7fr);gap:16px;align-items:center}.md-object-main small,.md-object div small{display:block;color:#64748b;font-size:10px;font-weight:900;text-transform:uppercase}.md-object-main h2{margin:4px 0 4px;font-size:23px}.md-object-main p{margin:2px 0;color:#64748b}.md-object b{display:block;margin-top:4px}.md-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:14px 0}.md-kpi{background:#fff;border:1px solid #dbe4ef;border-radius:18px;padding:16px}.md-kpi small{font-size:10px;font-weight:950;text-transform:uppercase}.md-kpi b{display:block;font-size:28px;margin-top:7px}.md-kpi.blue{background:#eff6ff}.md-kpi.green{background:#f0fdf4}.md-kpi.orange{background:#fff7ed}.md-kpi.violet{background:#f5f3ff}.md-grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.md-grid4{display:grid;grid-template-columns:1fr 1fr 1fr 1.2fr;gap:12px;margin-top:12px}.md-card{background:#fff;border:1px solid #dbe4ef;border-radius:18px;padding:15px}.md-card-title{font-size:15px;font-weight:950;color:#1e3a8a;margin-bottom:12px}.md-card-title small{font-weight:800;color:#64748b;margin-left:6px}.md-metric-row{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:8px 0}.md-metric-row strong{font-size:13px}.md-metric-row>b{font-size:13px}.md-bar{height:4px;background:#eef2f7;border-radius:99px;margin-top:6px;overflow:hidden}.md-bar i{display:block;height:100%;background:#2563eb;border-radius:99px}.md-card-total{margin-top:8px;padding:10px 11px;border:1px solid #dbeafe;background:#f8fbff;border-radius:12px;display:flex;justify-content:space-between;color:#1d4ed8;font-weight:900}.md-simple-row{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #edf2f7;font-size:13px}.md-simple-row:last-child{border-bottom:0}.md-fin{display:grid;grid-template-columns:130px 1fr;gap:15px;align-items:center}.md-donut{width:120px;height:120px;border-radius:50%;background:conic-gradient(#3b82f6 0 50%,#22c55e 50% 82%,#f59e0b 82% 95%,#8b5cf6 95% 100%);position:relative}.md-donut:after{content:"";position:absolute;inset:27px;background:#fff;border-radius:50%}.md-fin-item{display:grid;grid-template-columns:10px 1fr auto;gap:7px;align-items:center;font-size:12px;margin:8px 0}.md-fin-item i{width:9px;height:9px;border-radius:3px}.md-fin-item small{grid-column:2/4;color:#94a3b8}.md-fin-total{margin-top:12px;border:1px solid #dbeafe;border-radius:12px;padding:10px;text-align:right;color:#1d4ed8;font-size:23px;font-weight:950}.md-rooms{margin-top:12px;background:#fff;border:1px solid #dbe4ef;border-radius:18px;padding:15px}.md-rooms h3{margin:0 0 12px;color:#1e3a8a}.md-room{display:grid;grid-template-columns:30px 116px 1.2fr repeat(4,.8fr) 1fr;gap:10px;align-items:center;padding:9px 8px;border-bottom:1px solid #edf2f7}.md-room:last-child{border-bottom:0}.md-room-num{width:25px;height:25px;border-radius:8px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-weight:900}.md-plan-btn{width:108px;height:68px;padding:0;border:1px solid #dbeafe;border-radius:11px;overflow:hidden;background:#f8fbff;box-shadow:none;cursor:zoom-in}.md-plan-btn img{display:block;width:100%;height:100%;object-fit:contain}.md-room-name{font-weight:900}.md-room small{display:block;color:#94a3b8;font-size:9px;text-transform:uppercase;font-weight:900}.md-room b{display:block;margin-top:3px;font-size:12px}.md-room-sum{text-align:right;color:#1d4ed8;font-weight:950}.md-plan-modal{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.78);padding:20px;display:none;align-items:center;justify-content:center}.md-plan-modal.show{display:flex}.md-plan-card{width:min(920px,96vw);max-height:92vh;background:#fff;border-radius:20px;padding:14px;box-shadow:0 25px 70px rgba(0,0,0,.35)}.md-plan-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;font-weight:950}.md-plan-close{border:0;background:#eef2ff;color:#1e40af;border-radius:10px;width:38px;height:38px;font-size:22px}.md-plan-card img{display:block;width:100%;max-height:calc(92vh - 78px);object-fit:contain;border-radius:12px;background:#f8fafc}.md-empty{color:#94a3b8;font-size:13px;padding:8px 0}@media(max-width:780px){.md-wrap{padding:8px}.md-top{grid-template-columns:auto 1fr;align-items:start}.md-titlebox h1{font-size:20px}.md-actions{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));justify-content:stretch}.md-actions button{flex:1;padding:9px 8px;font-size:12px}.md-cloudbox{grid-template-columns:1fr auto}.md-object{grid-template-columns:1fr 1fr}.md-object-main{grid-column:1/-1}.md-kpis{grid-template-columns:1fr 1fr}.md-grid3,.md-grid4{grid-template-columns:1fr}.md-room{grid-template-columns:28px 82px 1fr;gap:7px;padding:8px 2px}.md-plan-btn{width:78px;height:54px}.md-room>div:nth-child(4),.md-room>div:nth-child(5),.md-room>div:nth-child(6),.md-room>div:nth-child(7){display:none}.md-room-sum{grid-column:3;text-align:left}.md-fin{grid-template-columns:100px 1fr}.md-donut{width:90px;height:90px}.md-donut:after{inset:21px}}@media print{body{background:#fff}.md-actions,#mdBack,#mdCloudBox{display:none!important}.md-plan-modal{display:none!important}.md-wrap{max-width:none;padding:0}.md-card,.md-object,.md-kpi,.md-rooms{break-inside:avoid}}'+
  '</style></head><body><div class="md-wrap"><div class="md-top"><button class="md-back" id="mdBack" type="button" aria-label="Назад у A·CEIL">← Назад</button><div class="md-titlebox"><div class="md-brand">A·CEIL <b>PRO</b></div><h1>МЕНЕДЖЕРСЬКИЙ ЗВІТ</h1></div><div class="md-actions"><button onclick="window.print()">🖨 Друк / PDF</button><button type="button" id="mdDownloadPdf" class="blue">⬇ Завантажити PDF</button><button class="cloud" id="mdCloud">🔗 Хмарне посилання</button><button class="blue" id="mdShare">↗ Поділитися</button></div></div><div class="md-cloudbox" id="mdCloudBox"><input id="mdCloudUrl" readonly><button id="mdCopy" type="button">Копіювати</button></div>'+
  '<section class="md-object"><div class="md-object-main"><small>Обʼєкт</small><h2>'+esc(obj.name||"—")+'</h2><p>'+esc(obj.addr||"")+'</p><p>'+esc(obj.phone||"")+'</p></div><div><small>Кімнат</small><b>'+rooms.length+'</b></div><div><small>Дата</small><b>'+new Date().toLocaleDateString("uk-UA")+'</b></div><div><small>Режим</small><b>'+modeLabel+'</b></div><div><small>Статус</small><b>Актуальний</b></div></section>'+
  '<section class="md-kpis"><div class="md-kpi blue"><small>Загальна площа</small><b>'+fmt(a.area,2)+' м²</b></div><div class="md-kpi green"><small>Загальний периметр</small><b>'+fmt(a.per,2)+' м</b></div><div class="md-kpi orange"><small>Кількість кутів</small><b>'+fmt(a.corners,0)+' шт</b></div><div class="md-kpi violet"><small>Загальна сума</small><b>'+money(a.total)+'</b></div></section>'+
  '<section class="md-grid3">'+block("Профілі",a.profiles,"по всьому обʼєкту")+block("Полотно",a.canvas,"по всьому обʼєкту")+block("Вставка",a.insert,"по всьому обʼєкту")+'</section>'+
  '<section class="md-grid4"><section class="md-card"><div class="md-card-title">Освітлення</div>'+lightingRows+'</section><section class="md-card"><div class="md-card-title">Додаткові роботи / матеріали</div>'+otherRows+'</section><section class="md-card"><div class="md-card-title">Підсумок</div><div class="md-simple-row"><span>Площа</span><b>'+fmt(a.area,2)+' м²</b></div><div class="md-simple-row"><span>Периметр</span><b>'+fmt(a.per,2)+' м</b></div><div class="md-simple-row"><span>Профілі</span><b>'+fmt(vals(a.profiles).reduce(function(s,x){return s+x.qty},0),2)+' м</b></div><div class="md-simple-row"><span>Світло</span><b>'+fmt(a.lights,0)+' шт</b></div></section><section class="md-card"><div class="md-card-title">Фінанси</div><div class="md-fin"><div class="md-donut"></div><div>'+finLegend+'</div></div><div class="md-fin-total">'+money(a.total)+'</div></section></section>'+
  '<section class="md-rooms"><h3>'+roomsTitle+'</h3>'+roomsHtml+'</section></div><div class="md-plan-modal" id="mdPlanModal" onclick="if(event.target===this)this.classList.remove(\'show\')"><div class="md-plan-card"><div class="md-plan-head"><span id="mdPlanModalTitle">План кімнати</span><button class="md-plan-close" type="button" onclick="document.getElementById(\'mdPlanModal\').classList.remove(\'show\')">×</button></div><img id="mdPlanModalImg" alt="План кімнати"></div></div><script>(function(){var publicToken=new URLSearchParams(location.search).get("r");if(!new RegExp("^/(?:r|report)/[a-f0-9]{20,64}/?$","i").test(location.pathname)&&!new RegExp("^[a-f0-9]{20,64}$","i").test(publicToken||""))return;var appUrl='+JSON.stringify(returnUrl)+',back=document.getElementById("mdBack"),cloud=document.getElementById("mdCloud"),share=document.getElementById("mdShare"),box=document.getElementById("mdCloudBox"),inp=document.getElementById("mdCloudUrl"),copy=document.getElementById("mdCopy");function reportUrl(){return location.origin+"/r/"+(publicToken||location.pathname.split("/").filter(Boolean).pop())}function showUrl(){inp.value=reportUrl();box.classList.add("show");cloud.textContent="✓ Хмарне посилання";return inp.value}back.onclick=function(){location.href=appUrl||"/"};cloud.onclick=showUrl;copy.onclick=async function(){var u=showUrl();try{await navigator.clipboard.writeText(u);copy.textContent="✓ Скопійовано";setTimeout(function(){copy.textContent="Копіювати"},1500)}catch(e){inp.focus();inp.select()}};share.onclick=async function(){var u=reportUrl();try{if(navigator.share)await navigator.share({title:"Менеджерський звіт A·CEIL",url:u});else{await navigator.clipboard.writeText(u);showUrl()}}catch(e){window.__diagSilent&&window.__diagSilent(e)}};})();<\/script></body></html>';
}
window.A_CEIL_PublishManagerReport=async function(){
  var obj=reportObject();
  if(!obj||!Array.isArray(obj.rooms)||!obj.rooms.length)throw new Error("Немає даних для менеджерського звіту");
  var client=sbClient(),user=signedUser();
  if(!client)throw new Error("Supabase ще не підключений");
  if(!user||!user.id)throw new Error("Потрібна авторизація");
  if(!window.A_CEIL_ReportLinks)throw new Error("Модуль захищених посилань не завантажено");
  var html=makeHtml(obj,aggregate(obj));
  var payload={version:3,createdAt:new Date().toISOString(),reportType:"manager",managerHtml:html,meta:{name:String(obj.name||"Менеджерський звіт")}};
  return window.A_CEIL_ReportLinks.publishPayload(payload,{projectId:obj._dbId||obj.id});
};
function bindLocalReport(win,onBack){
  function tr(label){var api=window.A·CEIL&&window.A·CEIL.i18n;return api?api.t(label):label;}
  var doc=win.document,back=doc.getElementById("mdBack"),cloud=doc.getElementById("mdCloud"),share=doc.getElementById("mdShare"),box=doc.getElementById("mdCloudBox"),inp=doc.getElementById("mdCloudUrl"),copy=doc.getElementById("mdCopy");
  var downloadPdf=doc.getElementById("mdDownloadPdf");
  if(downloadPdf)downloadPdf.onclick=function(){
    var exporter=window.A_CEIL_ReportPdf;
    if(!exporter||!exporter.downloadManager){downloadPdf.textContent=tr("Модуль PDF недоступний");return;}
    var title=doc.querySelector(".md-object h2");
    exporter.downloadManager(doc,title&&title.textContent,downloadPdf).catch(function(error){downloadPdf.textContent="⚠️ "+String(error&&error.message||error);setTimeout(function(){downloadPdf.textContent=tr("⬇ Завантажити PDF")},4500)});
  };
  if(!back||!cloud||!share||!box||!inp||!copy)throw new Error("Не вдалося підключити кнопки звіту");
  function showUrl(url){inp.value=url;box.classList.add("show");cloud.textContent=tr("✓ Хмарне посилання");return url}
  async function getCloud(){
    if(inp.value)return inp.value;
    cloud.disabled=true;cloud.textContent=tr("⏳ Завантаження…");
    try{return showUrl(await window.A_CEIL_PublishManagerReport())}
    catch(e){
      cloud.textContent="⚠️ "+tr(e&&e.message?e.message:"Помилка");
      try{var log=window.A·CEIL&&window.A·CEIL.DebugLog;if(log&&log.error)log.error("manager_report_cloud_failed",{message:String(e&&e.message||e),name:String(e&&e.name||"")})}catch(_){window.__diagSilent&&window.__diagSilent(_)}
      throw e;
    }
    finally{cloud.disabled=false}
  }
  back.addEventListener("click",function(){
    if(typeof onBack==="function"){onBack();return}
    try{window.focus()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    try{win.close()}catch(_){window.__diagSilent&&window.__diagSilent(_)}
    setTimeout(function(){try{if(!win.closed)win.location.replace(appReturnUrl())}catch(_){window.__diagSilent&&window.__diagSilent(_)}},180);
  });
  cloud.addEventListener("click",function(){getCloud().catch(function(){})});
  copy.addEventListener("click",async function(){
    if(!inp.value)return;
    try{await navigator.clipboard.writeText(inp.value);copy.textContent=tr("✓ Скопійовано");setTimeout(function(){copy.textContent=tr("Копіювати")},1500)}
    catch(_){try{inp.focus();inp.select();doc.execCommand("copy")}catch(__){window.__diagSilent&&window.__diagSilent(__)}}
  });
  function shareReadyUrl(url){
    var nav=win.navigator||navigator;
    if(nav&&typeof nav.share==="function"){
      nav.share({title:tr("Менеджерський звіт A·CEIL"),text:tr("Менеджерський звіт A·CEIL"),url:url}).catch(function(e){
        if(e&&e.name==="AbortError")return;
        try{var log=window.A·CEIL&&window.A·CEIL.DebugLog;if(log&&log.warn)log.warn("manager_report_native_share_failed",{message:String(e&&e.message||e)})}catch(_){window.__diagSilent&&window.__diagSilent(_)}
      });
      return;
    }
    navigator.clipboard.writeText(url).then(function(){share.textContent=tr("✓ Посилання скопійовано");setTimeout(function(){share.textContent=tr("↗ Поділитися")},1800)}).catch(function(){try{inp.focus();inp.select();doc.execCommand("copy")}catch(_){window.__diagSilent&&window.__diagSilent(_)}});
  }
  share.addEventListener("click",function(){
    /* iOS Safari only opens the native share sheet during the original tap.
       If the URL already exists, share synchronously. Otherwise prepare it and
       ask for one deliberate second tap instead of silently acting like Cloud. */
    if(inp.value){shareReadyUrl(inp.value);return;}
    share.disabled=true;share.textContent=tr("⏳ Готуємо посилання…");
    getCloud().then(function(){share.disabled=false;share.textContent=tr("↗ Натисніть ще раз")}).catch(function(){share.disabled=false;share.textContent=tr("↗ Поділитися")});
  });
}
function isInstalledApp(){
  try{return navigator.standalone===true||window.matchMedia("(display-mode: standalone)").matches||window.matchMedia("(display-mode: window-controls-overlay)").matches}catch(_){return false}
}
function openManagerReportInApp(html){
  var old=document.getElementById("A_CEIL_InAppManagerReport");if(old)old.remove();
  var previousOverflow=document.body.style.overflow;
  var layer=document.createElement("div");layer.id="A_CEIL_InAppManagerReport";
  layer.style.cssText="position:fixed;inset:0;z-index:2147483000;background:#f7f9fc;display:block";
  var frame=document.createElement("iframe");frame.title="Менеджерський звіт";frame.setAttribute("aria-label","Менеджерський звіт");
  frame.style.cssText="display:block;width:100%;height:100%;border:0;background:#f7f9fc";
  layer.appendChild(frame);document.body.appendChild(layer);document.body.style.overflow="hidden";
  var closed=false;
  function close(){if(closed)return;closed=true;document.body.style.overflow=previousOverflow;layer.remove();window.removeEventListener("keydown",onKey)}
  function onKey(e){if(e.key==="Escape")close()}
  window.addEventListener("keydown",onKey);
  frame.addEventListener("load",function(){try{bindLocalReport(frame.contentWindow,close)}catch(e){close();throw e}},{once:true});
  frame.srcdoc=html;
}
window.A_CEIL_OpenManagerReport=async function(){
  var obj=reportObject();
  if(!obj||!Array.isArray(obj.rooms)||!obj.rooms.length){try{showToast("Спочатку створіть контур або відкрийте проєкт")}catch(_){window.__diagSilent&&window.__diagSilent(_)}return}
  var html=makeHtml(obj,aggregate(obj));
  if(isInstalledApp()){try{openManagerReportInApp(html)}catch(e){try{showToast(e&&e.message?e.message:"Не вдалося відкрити звіт")}catch(_){window.__diagSilent&&window.__diagSilent(_)} }return}
  var win=window.open("","_blank");if(!win){try{showToast("Дозвольте спливаючі вікна")}catch(_){window.__diagSilent&&window.__diagSilent(_)}return}
  try{win.document.open();win.document.write(html);win.document.close();bindLocalReport(win)}
  catch(e){try{win.close()}catch(_){window.__diagSilent&&window.__diagSilent(_)}try{showToast(e&&e.message?e.message:"Не вдалося відкрити звіт")}catch(_){window.__diagSilent&&window.__diagSilent(_)} }
};
function injectManagerCard(){
  var modal=document.getElementById("reportSettingsModal");if(!modal)return;
  var obj=reportObject(),old=document.getElementById("A_CEIL_ManagerReportCard");
  if(!obj||!Array.isArray(obj.rooms)||!obj.rooms.length){if(old)old.remove();return}
  if(old)return;
  var target=document.getElementById("reportAudienceCard")||document.getElementById("rsToggles")||modal.firstElementChild;
  var card=document.createElement("div");card.id="A_CEIL_ManagerReportCard";
  card.innerHTML='<div class="mr-kicker">'+(obj.rooms.length>1?'Багатокімнатний':'Однокімнатний')+' режим</div><div class="mr-title">📊 Менеджерський звіт</div><div class="mr-sub">Ключові показники, профілі, полотно, вставка, освітлення, фінанси та план одним екраном.</div><button type="button">Відкрити менеджерський звіт</button>';
  card.querySelector("button").onclick=function(){try{if(typeof closeReportSettings==="function")closeReportSettings()}catch(_){window.__diagSilent&&window.__diagSilent(_)}setTimeout(window.A_CEIL_OpenManagerReport,60)};
  if(target&&target.parentNode)target.parentNode.insertBefore(card,target);else modal.appendChild(card);
}
window.A·CEIL.pipeline.get("openReportSettings").stage("managerCard",{around:function(next){var r=next();setTimeout(injectManagerCard,30);setTimeout(injectManagerCard,160);return r}});
document.addEventListener("click",function(e){try{var m=document.getElementById("reportSettingsModal");if(m&&m.style.display!=="none")setTimeout(injectManagerCard,20)}catch(_){window.__diagSilent&&window.__diagSilent(_)}},true);
setTimeout(injectManagerCard,500);
})();
