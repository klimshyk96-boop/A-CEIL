(function(){
"use strict";
if(window.__A_CEIL_CLOUD_FIRST_PASS1)return;
window.__A_CEIL_CLOUD_FIRST_PASS1=true;
var timer=null,firstChangeAt=0,running=false,queued=null,rerun=null,epoch=0,lastSignature=null,lastOk=0,status="idle",installed=false;
function root(){return window["A\u00b7CEIL"]||{}}
function repo(){return root().ProjectRepository}
function persistence(){return root().ProjectPersistence}
function clone(v){return JSON.parse(JSON.stringify(v))}
function keys(p){return p?[p.id,p._dbId,p._localId].filter(v=>v!=null).map(String):[]}
function same(p,id){return id!=null&&keys(p).includes(String(id))}
function owner(){return window.A_CEIL_UserStorage?.getUserId?.()||(typeof _sbUser!=="undefined"?_sbUser?.id:null)||""}
function client(){return typeof _sb!=="undefined"?_sb:window._sb}
function activeId(){return typeof _activeObjectId!=="undefined"&&_activeObjectId!=null?_activeObjectId:(typeof _currentProjectId!=="undefined"?_currentProjectId:null)}
function blocked(){return !!(window.__A·CEILReportRendering||window.__A·CEILSessionSwitching)}
function multi(p){return window.A_CEIL_ProjectMode?.isMulti?.(p)??!!(p&&(p.multiRoom||p.projectType==="apartment"||Array.isArray(p.rooms)))}
function context(){
 var id=activeId(),p=id!=null&&repo()?.list({clone:true}).find(x=>same(x,id));
 if(!p)return null;
 return {owner:owner(),client:client(),epoch:epoch,project:p,room:window._activeRoomId||null,index:typeof _activeRoomIdx!=="undefined"?_activeRoomIdx:null};
}
function lookup(c){return repo()?.list({clone:true}).find(p=>keys(p).some(k=>keys(c.project).includes(k)))||null}
function current(c){return !!c&&!blocked()&&c.epoch===epoch&&c.owner===owner()&&c.client===client()&&(same(c.project,activeId())||same(lookup(c),activeId()))&&c.room===(window._activeRoomId||null)&&c.index===(typeof _activeRoomIdx!=="undefined"?_activeRoomIdx:null)}
function cancel(){epoch++;clearTimeout(timer);timer=null;queued=null;rerun=null;firstChangeAt=0;lastSignature=null}
function liveState(){
  return {
    schemaVersion:window.A·CEILProjectSchema?window.A·CEILProjectSchema.CURRENT_VERSION:3,
    projectType:"room",
    pts:clone(typeof pts!=="undefined"?pts:[]),
    lengths:clone(typeof lengths!=="undefined"?lengths:[]),
    realPts:clone(typeof realPts!=="undefined"?realPts:[]),
    closed:typeof closed!=="undefined"?!!closed:false,
    diagonals:clone(typeof diagonals!=="undefined"?diagonals:[]),
    circleMode:typeof circleMode!=="undefined"?!!circleMode:false,
    circleDiamCm:typeof circleDiamCm!=="undefined"?circleDiamCm:0,
    diagonalOverrides:clone(typeof diagonalOverrides!=="undefined"?diagonalOverrides:{}),
    notes:clone(typeof notes!=="undefined"?notes:[]),
    elemItems:clone(typeof elemItems!=="undefined"?elemItems:[]),
    elemGroups:clone(typeof elemGroups!=="undefined"?elemGroups:[]),
    lightMarks:clone(typeof lightMarks!=="undefined"?lightMarks:[]),
    wallMarks:clone(typeof wallMarks!=="undefined"?wallMarks:[]),
    linearElements:clone(typeof linearElements!=="undefined"?linearElements:[]),
    wallTypes:clone(typeof wallTypes!=="undefined"?wallTypes:[]),
    arcPoints:clone(typeof arcPoints!=="undefined"?arcPoints:[]),ceilingCornices:clone(window.ceilingCornices||[]),geometryConfirmation:window.A·CEILMeasureConfidence?.exportConfirmation?.()||null
  };
}

function canvasState(){
 if(typeof pts!=="undefined")return liveState();
 try{return JSON.parse(localStorage.getItem("ceiling_v18")||"null")}catch(_){return null}
}
function meaningful(st){return !!(st&&(st.circleMode||st.closed||[st.pts,st.realPts,st.wallMarks,st.lightMarks,st.linearElements,st.ceilingCornices].some(v=>Array.isArray(v)&&v.length)))}
function text(id){return document.getElementById(id)?.textContent||""}
function signature(c,st){return JSON.stringify([c.owner,keys(c.project),c.room,c.index,st])}
function schedule(reason,delay){
 if(blocked())return;
 var c=context();if(!c)return;
 var now=Date.now();if(!firstChangeAt)firstChangeAt=now;
 clearTimeout(timer);var job={c,reason:reason||"change"};queued=job;
 timer=setTimeout(function(){if(queued!==job)return;queued=null;timer=null;firstChangeAt=0;if(current(job.c))syncNow(job.reason,job.c)},Math.max(0,Math.min(delay??900,3500-(now-firstChangeAt))));
}
async function syncNow(reason,c){
 c=c||context();
 if(!current(c)||!persistence())return false;
 if(running){rerun={c,reason:reason||"rerun"};return false}
 var st=canvasState();if(!meaningful(st))return false;
 var sig=signature(c,st);
 if(sig===lastSignature)return true;
 running=true;
 try{
  var p=lookup(c);if(!p)return false;
  if(multi(p)){
   if(typeof window.saveCurrentRoom!=="function"||c.room==null||!Number.isInteger(c.index))return false;
   var saved=await window.saveCurrentRoom({silent:true,skipCloud:true});
   if(!saved||!current(c))return false;
   p=lookup(c);if(!p)return false;
  }else{
   if(!current(c))return false;
   var old;try{old=typeof p.state==="string"?JSON.parse(p.state):p.state}catch(_){old={}}
   p.state=JSON.stringify(Object.assign({},old||{},st));
   p.area=text("area");p.per=text("per");p.inC=text("inCorners");p.outC=text("outCorners");
   if(typeof getCanvasThumb==="function")p.thumb=getCanvasThumb(.4)||p.thumb;
   p._dirty=true;p._localUpdatedAt=Date.now();p._syncStatus=p._dbId?"pending_update":"pending_create";
   var all=repo().list({clone:true}),i=all.findIndex(x=>keys(x).some(k=>keys(c.project).includes(k)));
   if(i<0||!current(c))return false;
   all[i]=p;repo().replaceAll(all,{reason:"cloud_first_autosave"});
  }
  if(!current(c))return false;
  var ok=await persistence().syncProject(p);
  if(current(c)){
   if(ok&&sig===signature(c,canvasState())){lastSignature=sig;lastOk=Date.now();status="saved"}
   else status="pending";
   if(sig!==signature(c,canvasState()))rerun={c,reason:"changed_during_save"};
  }
  return !!ok
 }catch(e){if(current(c))status="pending";window.__diagSilent?.(e,"cloud-first-autosave");return false}
 finally{running=false;var next=rerun;rerun=null;if(next&&current(next.c))schedule(next.reason,250)}
}
function wrapSaveState(){
 var previous=window.saveState||typeof saveState==="function"&&saveState;
 if(typeof previous!=="function"||previous.__cloudFirstPass1)return false;
 var wrapped=function(){var before=context(),result=previous.apply(this,arguments);if(current(before))schedule("canvas_change");return result};
 wrapped.__cloudFirstPass1=true;window.saveState=wrapped;try{saveState=wrapped}catch(_){}return true
}
function unsynced(p){return !!(p&&(p._dirty||String(p._syncStatus||"").startsWith("pending")||!p._dbId))}
async function migrateLocal(){
 var r=repo(),sync=persistence(),uid=owner(),c=client();
 if(!navigator.onLine||!r||!sync||blocked())return;
 for(var p of r.list({clone:true}).filter(unsynced)){
  if(owner()!==uid||client()!==c||blocked())return;
  try{await sync.syncProject(p)}catch(e){window.__diagSilent?.(e,"cloud-first-migration")}
 }
}
function retry(){if(typeof window.flushPendingQueue==="function")window.flushPendingQueue();setTimeout(migrateLocal,100)}
function install(){
 if(installed)return;installed=true;
 wrapSaveState();setTimeout(wrapSaveState,700);setTimeout(wrapSaveState,1800);
 window.addEventListener("online",retry);
 document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="visible")retry();
  else if(queued&&current(queued.c)){var job=queued;clearTimeout(timer);timer=null;queued=null;firstChangeAt=0;syncNow("page_hidden",job.c)}
 });
 setTimeout(migrateLocal,1800);
 if(typeof setInterval==="function")setInterval(function(){var c=context(),st=canvasState();if(current(c)&&meaningful(st)&&signature(c,st)!==lastSignature)schedule("watchdog",0)},60000)
}
window.A_CEIL_CloudFirst={schedule,syncNow,migrateLocal,cancel,status:function(){return{state:status,lastOk,running,scheduled:!!timer,activeId:activeId()}}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});else install()
})();
