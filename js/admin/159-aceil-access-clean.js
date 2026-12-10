
(function(){
'use strict';
var busy=false, ACCESS=null, NOM_DENIED=false, lastAccessSig='', lastResumeRightsAt=0;
var ACCESS_CACHE_KEY='A_CEIL_access_snapshot_v1';
var projectsRefresh=null,projectsLoadedAt=0,projectsLoadedUid='',projectsLoadedClient=null,projectsRequest=null;
var lastRightsAt=0,lastRightsUid='',lastRightsClient=null;
function verifiedRights(c,u){
  return !!(c&&u&&ACCESS&&lastRightsUid===u.id&&lastRightsClient===c
    &&Date.now()-lastRightsAt<10000)?ACCESS:null;
}
function canonicalCloudState(c,u){
  if(!c||!u||!u.id||typeof window.A_CEIL_CloudLoadState!=='function')return null;
  try{
    var state=window.A_CEIL_CloudLoadState();
    return state&&String(state.userId)===String(u.id)?state:null;
  }catch(_){return null}
}
function noteFreshCanonical(c,u,state){
  if(!state||!state.completedAt||Date.now()-state.completedAt>15000)return false;
  projectsLoadedAt=state.completedAt;projectsLoadedUid=u.id;projectsLoadedClient=c;
  return true;
}
try{if(!localStorage.getItem('A_CEIL_access_log_cleanup_v50')){localStorage.setItem('A_CEIL_access_log_cleanup_v50','1');var dp=window.A·CEIL&&window.A·CEIL.DebugPanel;if(dp&&typeof dp.clear==='function')dp.clear()}}catch(_cleanupError){window.__diagSilent&&window.__diagSilent(_cleanupError)}
function accessSig(a){if(!a)return'';return [a.app_role,a.is_active,a.owner_id,a.nomenclature_access,a.projects_access,a.projects_edit,a.projects_scope,a.access_until].map(function(v){return String(v==null?'':v)}).join('|')}
function sb(){try{var c=(typeof _sb!=='undefined'&&_sb)||window._sb||null;if(c&&!window._sb)window._sb=c;return c}catch(e){return window._sb||null}}
function usr(){try{var u=(typeof _sbUser!=='undefined'&&_sbUser)||window._sbUser||null;if(u&&!window._sbUser)window._sbUser=u;return u}catch(e){return window._sbUser||null}}
function clone(v){try{return JSON.parse(JSON.stringify(v))}catch(e){return v}}
function setGlobal(n,v){try{window[n]=v}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{if(n==='elemItems')elemItems=v;if(n==='elemGroups')elemGroups=v;if(n==='lightTypes')lightTypes=v}catch(e){window.__diagSilent&&window.__diagSilent(e)}}
function refreshNomUI(){try{if(typeof renderElemList==='function')renderElemList()}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{if(typeof updateElemBadge==='function')updateElemBadge()}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{if(typeof recalcElemTotal==='function')recalcElemTotal()}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{if(typeof renderLightMenu==='function')renderLightMenu()}catch(e){window.__diagSilent&&window.__diagSilent(e)}}
function clearNom(){setGlobal('elemItems',[]);setGlobal('elemGroups',[]);setGlobal('lightTypes',[]);refreshNomUI()}
function applyNomGate(a){NOM_DENIED=!a||a.is_active!==true;window.A_CEIL_NOMENCLATURE_DENIED=NOM_DENIED;if(NOM_DENIED)clearNom();return NOM_DENIED}
function saveAccessSnapshot(a,u){if(!a||!u||!u.id)return;try{localStorage.setItem(ACCESS_CACHE_KEY,JSON.stringify({userId:String(u.id),savedAt:Date.now(),access:a}))}catch(e){window.__diagSilent&&window.__diagSilent(e)}}
function offlineAccess(u){
  if(!u||!u.id||!window.A_CEIL_hasOfflineAccess||!window.A_CEIL_hasOfflineAccess(u))return null;
  try{var row=JSON.parse(localStorage.getItem(ACCESS_CACHE_KEY)||'null');return row&&String(row.userId)===String(u.id)&&row.access&&row.access.is_active===true?row.access:null}catch(e){return null}
}
function enterOffline(u){
  try{if(typeof window.A_CEIL_enterOfflineMode==='function')return window.A_CEIL_enterOfflineMode(u)}catch(e){window.__diagSilent&&window.__diagSilent(e)}
  return false;
}
async function rights(){
  var c=sb(),u=usr();if(!u)return null;
  if(!navigator.onLine||!c){var cached=offlineAccess(u);if(cached){ACCESS=cached;window.A_CEIL_MY_ACCESS=cached}return cached}
  try{
    var r=await("function"==typeof withTimeout?withTimeout(c.rpc('get_my_access'),6000,"Перевірка доступу"):c.rpc('get_my_access'));
    if(!usr()||usr().id!==u.id||sb()!==c)return null;if(r.error)throw r.error;
    var a=Array.isArray(r.data)?r.data[0]:r.data;
    // An empty successful response is an authoritative denial, not an outage.
    if(!a||a.is_active!==true){
      ACCESS=null;lastRightsAt=0;lastRightsUid='';lastRightsClient=null;
      window.A_CEIL_MY_ACCESS=null;
      if(window.A_CEIL_revokeLocalAccess)window.A_CEIL_revokeLocalAccess(u,"inactive");
      return null;
    }
    lastRightsAt=Date.now();lastRightsUid=u.id;lastRightsClient=c;
    ACCESS=a;window.A_CEIL_MY_ACCESS=a;saveAccessSnapshot(a,u);applyNomGate(a);
    if(window.ACEILSharedListStore){await window.ACEILSharedListStore.refreshMode();if(!usr()||usr().id!==u.id||sb()!==c)return null;}
    return a;
  }catch(e){
    if(!usr()||usr().id!==u.id||sb()!==c)return null;
    if(!isTransientNetworkError(e))throw e;
    var fallback=offlineAccess(u);if(fallback){ACCESS=fallback;window.A_CEIL_MY_ACCESS=fallback}return fallback;
  }
}
function nomItemKey(it){if(!it)return'';if(it.id!=null)return'id:'+String(it.id);return'n:'+String(it.name||'').trim().toLowerCase()+'|g:'+String(it.groupId==null?'':it.groupId)+'|u:'+String(it.unit||'')}
function currentNomItems(){try{return clone(typeof elemItems!=='undefined'&&Array.isArray(elemItems)?elemItems:(window.elemItems||[]))}catch(e){return clone(window.elemItems||[])}}
function mergeCatalogWithRoomResults(catalog,current){
  var cur=Array.isArray(current)?current:[],scoped=cur.filter(function(it){return it&&it.roomScoped===true&&(it.filmPickerManaged===true||it.roomScopedKind==="lighting-product"||it.roomScopedKind==="shared-item")}),scopedGroups={};
  scoped.forEach(function(it){scopedGroups[String(it.groupId)]=true});
  var by={};cur.forEach(function(it){var k=nomItemKey(it);if(k)by[k]=it});
  var roomFields=['qty','manualQtyOverride','manualCornerQty','qtyCleared','fullContourSelected','fullContourPresetName','fullContourColor','contourInsertSuppressed','autoFilled','autoZero','insertSelected','calculatedQty','autoQty','resultQty','computedQty','lineTotal','total','sum','amount','price'];
  var out=(Array.isArray(catalog)?catalog:[]).filter(function(it){return !(scopedGroups[String(it&&it.groupId)]&&Number(it&&it.filmWidth)>0)}).map(function(src){
    var it=clone(src||{}),old=by[nomItemKey(src)];
    // Historical catalog mistake: no-insert is not a second default H.
    if(it.source==="main_profile"&&/безвстав|без вставк/i.test(String(it.name||"")))it.source="noinsert_profile";
    if(!it.unit)it.unit='шт';
    if(it.groupId===undefined)it.groupId=null;
    if(it.price===undefined)it.price=0;
    if(!it.inputMode)it.inputMode='manual';
    if(!it.icon)it.icon='📦';
    it.qty=0;it.manualQtyOverride=false;delete it.manualCornerQty;delete it.qtyCleared;delete it.fullContourSelected;delete it.fullContourPresetName;delete it.fullContourColor;delete it.contourInsertSuppressed;it.insertSelected=aceilDefaultInsertSelection(it);
    if(old){
      roomFields.forEach(function(k){
        if(Object.prototype.hasOwnProperty.call(old,k))it[k]=clone(old[k]);
      });
    }
    return it;
  });
  return out.concat(scoped.map(clone));
}
function mergeCatalogGroupsWithRoom(catalog,current){var out=clone(Array.isArray(catalog)?catalog:[]),seen={},local=new Map((Array.isArray(current)?current:[]).filter(Boolean).map(function(g){return [String(g.id),g]}));out.forEach(function(g){var key=String(g&&g.id),prior=local.get(key);seen[key]=true;if(g&&prior&&typeof prior.collapsed==='boolean')g.collapsed=prior.collapsed;});(Array.isArray(current)?current:[]).filter(function(g){return g&&g.roomScoped===true&&(g.roomScopedKind==='film-color'||g.roomScopedKind==='shared-item')}).forEach(function(g){if(!seen[String(g.id)])out.unshift(clone(g))});return out}
// A successful read is not sufficient if a later room load replaced the runtime list.
function nomRuntimeIncomplete(){
  var catalog=(window.ACEILNomenVerifiedCatalog&&window.ACEILNomenVerifiedCatalog())||window.__A·CEILNomenCatalogV339;
  if(!catalog||!Array.isArray(catalog.items))return true;
  var keys=new Set(currentNomItems().map(nomItemKey));
  return catalog.items.some(function(it){return it&&!it.roomScoped&&!it.filmWidth&&!it.filmWidthDefinition&&!keys.has(nomItemKey(it))});
}
window.ACEILNomenRuntimeIncomplete=nomRuntimeIncomplete;
// Repair missing definitions at the final render boundary, not just at boot.
// Only the verified account's ordinary catalog is used. Keep room quantities,
// prices, selected film and existing edits untouched.
function restoreVerifiedRuntime(){
  if(NOM_DENIED||window.__A·CEILReportRendering||window.__A·CEILSessionSwitching)return false;
  var catalog=window.ACEILNomenVerifiedCatalog&&window.ACEILNomenVerifiedCatalog();
  if(!catalog)return false;
  var rows=currentNomItems(),gs=clone(typeof elemGroups!=='undefined'&&Array.isArray(elemGroups)?elemGroups:(window.elemGroups||[]));
  var keys=new Set(rows.map(nomItemKey)),gkeys=new Set(gs.map(function(g){return String(g.id)})),changed=false;
  var missing=catalog.items.filter(function(it){return it&&!it.roomScoped&&!it.filmWidth&&!it.filmWidthDefinition&&!keys.has(nomItemKey(it))});
  missing.forEach(function(it){rows.push(mergeCatalogWithRoomResults([it],[])[0]);keys.add(nomItemKey(it));changed=true});
  var used=new Set(rows.map(function(it){return String(it.groupId)}));
  catalog.groups.forEach(function(g){if(used.has(String(g.id))&&!gkeys.has(String(g.id))){gs.push(clone(g));gkeys.add(String(g.id));changed=true}});
  if(changed){setGlobal('elemItems',rows);setGlobal('elemGroups',gs);}
  return changed;
}
window.ACEILRestoreVerifiedRuntime=restoreVerifiedRuntime;
async function loadNom(a){var c=sb(),u=usr();if(!c||!u)return false;if(applyNomGate(a))return false;var source=u.id;var request=c.from('nomenclature').select('user_id,items,groups,wall_presets,light_types').eq('user_id',source).maybeSingle();var r=await(typeof withTimeout==='function'?withTimeout(request,12000,'Завантаження номенклатури'):request);if(r.error)throw r.error;if(!usr()||usr().id!==u.id||sb()!==c)return false;if(window.ACEILNomenRecordServerRead&&!window.ACEILNomenRecordServerRead(c,u.id,r.data))return false;if(!r.data){window.__A·CEILNomenCatalogV339={items:[],groups:[]};return true}var d=r.data,current=currentNomItems(),currentGroups=clone(typeof elemGroups!=='undefined'&&Array.isArray(elemGroups)?elemGroups:(window.elemGroups||[]));setGlobal('elemGroups',mergeCatalogGroupsWithRoom(d.groups,currentGroups));var items=mergeCatalogWithRoomResults(clone(Array.isArray(d.items)?d.items:[]),current);setGlobal('elemItems',items);try{window.__A·CEILNomenCatalogV339={items:clone(Array.isArray(d.items)?d.items:[]),groups:clone(Array.isArray(d.groups)?d.groups:[])}}catch(e){window.__diagSilent&&window.__diagSilent(e)}if(Array.isArray(d.wall_presets)){try{localStorage.setItem('A·CEIL_wall_presets_v32',JSON.stringify(d.wall_presets))}catch(e){window.__diagSilent&&window.__diagSilent(e)}}if(Array.isArray(d.light_types)){var cloudLightTypes=clone(d.light_types);setGlobal('lightTypes',cloudLightTypes);try{localStorage.setItem('lightTypes_v1',JSON.stringify(cloudLightTypes))}catch(e){window.__diagSilent&&window.__diagSilent(e)}try{if(typeof window.rmRenderCeilingElementsV318==='function')window.rmRenderCeilingElementsV318()}catch(e){window.__diagSilent&&window.__diagSilent(e)}}refreshNomUI();return true}
function mapProject(p){var st={};try{st=typeof p.state==='string'?JSON.parse(p.state):p.state||{}}catch(e){window.__diagSilent&&window.__diagSilent(e)};var probe={state:st,multiRoom:st.multiRoom,projectType:st.projectType,rooms:st.rooms},multi=window.A_CEIL_ProjectMode?window.A_CEIL_ProjectMode.isMulti(probe):st.multiRoom===true;if(!multi&&window.A_CEIL_ProjectMode)st=window.A_CEIL_ProjectMode.cleanSingleState(probe);var u=usr(),ownerId=p.user_id||null;return {id:p.id,_dbId:p.id,_cloudRevision:p.sync_revision==null?null:String(p.sync_revision),_ownerId:ownerId,_shared:!!(u&&ownerId&&String(ownerId)!==String(u.id)),name:p.name,addr:p.addr||'',phone:p.phone||'',comment:p.comment||'',area:p.area||'',per:p.per||'',inC:p.in_corners||'',outC:p.out_corners||'',thumb:p.thumb||'',date:p.created_at?new Date(p.created_at).toLocaleDateString('uk-UA'):'',order_source:p.order_source,deal_status:p.deal_status,report_token:p.report_token,report_published_at:p.report_published_at,report_expires_at:p.report_expires_at,archivedAt:st.archivedAt||null,_comparisonSourceId:st.comparisonSourceId||null,_recoverySourceId:st.recoverySourceId||null,multiRoom:multi,rooms:multi?(st.rooms||[]):undefined,state:multi?null:(typeof p.state==='string'?p.state:JSON.stringify(st))}}
function replaceProjects(rows,preserveLocal){var mapped=(rows||[]).map(mapProject);try{if(preserveLocal&&typeof A·CEILMergeCloudProjects==='function')A·CEILMergeCloudProjects(mapped);else if(window.A·CEIL&&window.A·CEIL.ProjectRepository)window.A·CEIL.ProjectRepository.replaceAll(mapped);else if(typeof setProjects==='function')setProjects(mapped)}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{if(typeof renderProjects==='function')renderProjects()}catch(e){window.__diagSilent&&window.__diagSilent(e)}}
async function loadProjects(a){
  var c=sb(),u=usr();if(!c||!u||!a||a.is_active!==true)return false;
  if(projectsRequest&&projectsRequest.uid===u.id&&projectsRequest.client===c)return projectsRequest.promise;
  var request={uid:u.id,client:c};
  projectsRequest=request;
  request.promise=(async function(){
    var r=await("function"==typeof withTimeout
      ?withTimeout(c.from('projects').select('*').order('created_at',{ascending:false}),8000,"Список проєктів")
      :c.from('projects').select('*').order('created_at',{ascending:false}));
    if(!usr()||usr().id!==u.id||sb()!==c)return false;
    if(r.error)throw r.error;
    if(typeof _aceilProtectActiveProjectRow==='function')_aceilProtectActiveProjectRow(r.data||[]);
    replaceProjects(r.data||[],true);
    projectsLoadedAt=Date.now();projectsLoadedUid=u.id;projectsLoadedClient=c;
    return true;
  })();
  try{return await request.promise}finally{if(projectsRequest===request)projectsRequest=null}
}
async function refresh(){if(busy)return false;var c=sb(),u=usr();if(!u)return false;if(!navigator.onLine){var cached=offlineAccess(u);if(cached){ACCESS=cached;applyNomGate(cached);lastAccessSig=accessSig(cached)}enterOffline(u);return true}if(!c)return false;busy=true;try{var a=await rights();if(!a)return false;await Promise.all([loadNom(a),loadProjects(a)]);applyNomGate(a);lastAccessSig=accessSig(a);return true}catch(e){enterOffline(u);return true}finally{busy=false}}
async function refreshOnResume(){if(busy)return false;var now=Date.now();if(now-lastResumeRightsAt<1200)return true;lastResumeRightsAt=now;var c=sb(),u=usr();if(!u)return false;if(!navigator.onLine){enterOffline(u);return true}if(!c)return false;busy=true;try{var prev=lastAccessSig||accessSig(ACCESS),a=await rights();if(!a)return false;var sig=accessSig(a);if(sig!==prev){await Promise.all([loadNom(a),loadProjects(a)])}else{applyNomGate(a);if(!window.ACEILNomenCanWrite||!window.ACEILNomenCanWrite()||nomRuntimeIncomplete())await loadNom(a)}lastAccessSig=sig;return true}catch(e){enterOffline(u);return true}finally{busy=false}}
/* Nomenclature window remains available. OFF means its catalogue is empty for a non-owner. */
// Show the actual cloud response and rendered group count, rather than
// treating an old room cache or a successful rights check as a complete catalog.
var nomReadStatus=null,nomRefreshPending=null;
function nomStatus(message){
  var list=document.getElementById('elemList'),u=usr();if(!list||!u)return;
  var el=document.getElementById('aceilNomCloudStatus');
  if(!el){
    el=document.createElement('div');el.id='aceilNomCloudStatus';el.hidden=true;el.setAttribute('aria-hidden','true');
    el.style.cssText='padding:8px 12px;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;flex-shrink:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap';
    var label=document.createElement('span');label.id='aceilNomCloudStatusText';el.appendChild(label);
    list.parentNode.insertBefore(el,list);
  }
  var count=list.querySelectorAll('.grp-card').length;
  var details=nomReadStatus&&nomReadStatus.uid===u.id?nomReadStatus:null;
  var account=String(u.email||'').replace(/^(.{2})[^@]*(@.*)$/,'$1…$2')||String(u.id).slice(-6);
  document.getElementById('aceilNomCloudStatusText').textContent=account+' · '+(message||(details?'Хмара: '+details.items+' поз. / '+details.groups+' груп · На екрані: '+count+' груп':'Хмарний каталог не підтверджено'));
}
var oldElements=window.openElementsModal||(typeof openElementsModal==='function'?openElementsModal:null);
if(typeof oldElements==='function'){
  var openElementsClean=async function(){
    var c=sb(),u=usr();
    if(c&&u&&navigator.onLine)await window.ACEILRefreshCatalogNow();
    if(u&&(!usr()||usr().id!==u.id||sb()!==c))return false;
    if(!NOM_DENIED)restoreVerifiedRuntime();
    var result=await oldElements.apply(this,arguments);
    if(NOM_DENIED)clearNom();
    else if(restoreVerifiedRuntime())refreshNomUI();
    nomStatus(nomReadStatus&&nomReadStatus.error);
    return result;
  };
  window.openElementsModal=openElementsClean;try{openElementsModal=openElementsClean}catch(e){window.__diagSilent&&window.__diagSilent(e)}
}
/* Prevent room/project snapshots from resurrecting catalogue rows while access is OFF. */
var oldRoomLoad=window._loadRoomToCanvas||(typeof _loadRoomToCanvas==='function'?_loadRoomToCanvas:null);if(typeof oldRoomLoad==='function'){var roomLoadGated=function(){var r=oldRoomLoad.apply(this,arguments);if(NOM_DENIED){clearNom();setTimeout(clearNom,0)}var roomNomen=window.A·CEIL&&window.A·CEIL.RoomNomenclature;if(roomNomen)roomNomen.refreshPrice();return r};window._loadRoomToCanvas=roomLoadGated;try{_loadRoomToCanvas=roomLoadGated}catch(e){window.__diagSilent&&window.__diagSilent(e)}}
/* If any older module adds an item later (lights, room restore, local state), purge it before nomenclature renders. */
(function(p){if(p)p.stage("accessGate",{around:function(next,args){if(NOM_DENIED){setGlobal('elemItems',[]);setGlobal('elemGroups',[])}else restoreVerifiedRuntime();return next()}})})(window["A\u00b7CEIL"]&&window["A\u00b7CEIL"].pipeline&&window["A\u00b7CEIL"].pipeline.get("renderElemList"));
function projectsStatus(message){
  var list=document.getElementById('projectsList');if(!list)return;
  var status=document.getElementById('projectsRefreshStatus');
  if(!status){status=document.createElement('div');status.id='projectsRefreshStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.cssText='padding:0 4px 10px;color:#64748b;font-size:12px';list.parentNode.insertBefore(status,list);}
  status.textContent=message;
  if(typeof getProjects==='function'&&!getProjects().length&&message!=='Список оновлено'){var placeholder=document.createElement('div');placeholder.style.cssText='text-align:center;padding:32px 16px;color:#64748b';placeholder.textContent=message;list.replaceChildren(placeholder);}
}
function refreshProjectsInBackground(){
  if(!navigator.onLine){projectsStatus('Локальні проєкти · немає з’єднання');return;}
  var c=sb(),u=usr();if(!c||!u)return;
  if(projectsRefresh&&projectsRefresh.client===c&&projectsRefresh.uid===u.id)return;
  var canonical=canonicalCloudState(c,u);
  if(canonical&&canonical.inFlight){
    projectsStatus('Список проєктів · синхронізація триває…');
    Promise.resolve(canonical.inFlight).then(function(){
      var current=canonicalCloudState(c,u);
      if(current&&noteFreshCanonical(c,u,current)){
        if(typeof renderProjects==='function')renderProjects();
        projectsStatus('Список оновлено');
      }else refreshProjectsInBackground();
    }).catch(function(){refreshProjectsInBackground()});
    return;
  }
  if(noteFreshCanonical(c,u,canonical)||
     (projectsLoadedClient===c&&projectsLoadedUid===u.id&&Date.now()-projectsLoadedAt<15000)){
    projectsStatus('Список оновлено');return;
  }
  var request={client:c,uid:u.id};projectsRefresh=request;
  projectsStatus('Збережені проєкти · оновлюємо з хмари…');
  setTimeout(async function(){
    function current(){return projectsRefresh===request&&sb()===c&&usr()&&usr().id===request.uid;}
    try{
      if(!current())return;
      if(typeof flushPendingQueue==='function'&&typeof getPendingQueue==='function'&&getPendingQueue().length){try{await flushPendingQueue()}catch(syncError){window.__diagSilent&&window.__diagSilent(syncError)}}
      if(!current())return;
      var a=await rights();if(!current())return;
      var loaded=await loadProjects(a);if(!current())return;
      projectsStatus(loaded?'Список оновлено':'Не вдалося оновити список · показано локальні проєкти');
    }catch(e){if(current()){projectsStatus('Не вдалося оновити список · показано локальні проєкти');if(!isTransientNetworkError(e))console.error('[A·CEIL projects]',e);}}
    finally{if(projectsRefresh===request)projectsRefresh=null;}
  },0);
}
var oldProjects=window.openProjectsModal||(typeof openProjectsModal==='function'?openProjectsModal:null);
if(typeof oldProjects==='function'){
  var openProjectsClean=function(){var result=oldProjects.apply(this,arguments);setTimeout(refreshProjectsInBackground,0);return result;};
  window.openProjectsModal=openProjectsClean;try{openProjectsModal=openProjectsClean}catch(e){window.__diagSilent&&window.__diagSilent(e)}
}
window.forceLoadNomenclature=async function(){if(!navigator.onLine)return false;var a=await rights();return a?loadNom(a):false};try{forceLoadNomenclature=window.forceLoadNomenclature}catch(e){window.__diagSilent&&window.__diagSilent(e)};try{loadNomenclatureFromCloud=window.forceLoadNomenclature}catch(e){window.__diagSilent&&window.__diagSilent(e)}
window.A_CEIL_forceAccessRefresh=refresh;
window.ACEILRefreshCatalogNow=function(){
  var c=sb(),u=usr();if(!c||!u||!navigator.onLine){nomStatus('Немає підключення до хмари');return Promise.resolve(false)}
  if(nomRefreshPending&&nomRefreshPending.client===c&&nomRefreshPending.uid===u.id)return nomRefreshPending.promise;
  var token={client:c,uid:u.id};nomRefreshPending=token;
  token.promise=(async function(){
    nomStatus('Завантаження з хмари…');
    try{
      var a=await rights();if(!usr()||usr().id!==u.id||sb()!==c)return false;
      if(!a||applyNomGate(a)){nomReadStatus={uid:u.id,error:'Доступ до каталогу не підтверджено'};nomStatus(nomReadStatus.error);return false}
      var ok=await loadNom(a);
      if(!usr()||usr().id!==u.id||sb()!==c)return false;
      if(!ok){nomReadStatus={uid:u.id,error:'Не вдалося підтвердити хмарний каталог'};nomStatus(nomReadStatus.error);return false}
      window.__A_CEIL_OFFLINE_ACTIVE=false;restoreVerifiedRuntime();refreshNomUI();
      var catalog=window.ACEILNomenVerifiedCatalog&&window.ACEILNomenVerifiedCatalog();
      nomReadStatus={uid:u.id,items:catalog?catalog.items.length:0,groups:catalog?catalog.groups.length:0};
      nomStatus();
      if(window.A_CEIL_OfflineNomenclature)window.A_CEIL_OfflineNomenclature.capture();
      return true;
    }catch(e){
      if(usr()&&usr().id===u.id&&sb()===c){
        nomReadStatus={uid:u.id,error:'Помилка хмари: '+String(e&&e.message||'невідома').slice(0,160)};
        nomStatus(nomReadStatus.error);
      }
      return false;
    }finally{if(nomRefreshPending===token)nomRefreshPending=null}
  })();
  return token.promise;
};
function boot(n){
  if(n>4||window.__A_CEIL_OFFLINE_ACTIVE===true)return;
  setTimeout(async function(){
    var c=sb(),u=usr(),canonical=canonicalCloudState(c,u);
    // Auth already owns the initial download of large project snapshots and
    // nomenclature. Do not race it with a second full Supabase download.
    if(canonical&&canonical.inFlight){
      try{await canonical.inFlight}catch(_){}
      canonical=canonicalCloudState(c,u);
    }
    if(noteFreshCanonical(c,u,canonical)){
      try{
        var a=await rights();
        if(a&&a.is_active===true){applyNomGate(a);if(!window.ACEILNomenCanWrite||!window.ACEILNomenCanWrite()||nomRuntimeIncomplete())await loadNom(a);lastAccessSig=accessSig(a);return}
      }catch(_){}
    }
    if(await refresh())return;
    boot(n+1);
  },500)
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){boot(0)},{once:true});else boot(0);
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')setTimeout(refreshOnResume,200)});

/* LIVE ACCESS — Supabase Realtime. Rights changes on another device are applied immediately. */
var liveChannel=null, liveTimer=null, liveUid=null, liveRetryCount=0;
function isTransientNetworkError(e){return !navigator.onLine||/load failed|failed to fetch|networkerror|network request failed|timeout|таймаут/i.test(String(e&&e.message||e||''))}
function scheduleLiveRefresh(){
  if(window.ACEILSharedListStore)window.ACEILSharedListStore.invalidate();
  lastRightsAt=0; // Realtime permission changes invalidate short-lived UI cache immediately.
  clearTimeout(liveTimer);
  liveTimer=setTimeout(async function(){
    try{
      var a=await rights();
      if(!a){ return; }
      await Promise.all([loadNom(a),loadProjects(a)]);
      applyNomGate(a);lastAccessSig=accessSig(a);liveRetryCount=0;
    }catch(e){
      if(isTransientNetworkError(e)){
        if(navigator.onLine&&liveRetryCount<2){liveRetryCount++;setTimeout(scheduleLiveRefresh,1000*liveRetryCount);return;}
        try{var log=window.A·CEIL&&window.A·CEIL.DebugLog;if(log&&log.warn)log.warn('realtime_access_network_unavailable',{attempts:liveRetryCount+1,message:String(e&&e.message||e)})}catch(_){window.__diagSilent&&window.__diagSilent(_)}
        liveRetryCount=0;return;
      }
      enterOffline(usr());
    }
  },60);
}
function safeRemoveLiveChannel(client,ch){
  if(!client||!ch)return;
  try{var p=client.removeChannel(ch);if(p&&typeof p.catch==='function')p.catch(function(){})}catch(e){window.__diagSilent&&window.__diagSilent(e)}
}
function startLiveAccess(n){
  n=n||0;
  if(!navigator.onLine)return;
  var c=sb(),u=usr();
  if(!c||!u||!u.id){ if(n<30)setTimeout(function(){startLiveAccess(n+1)},300); return; }
  if(liveChannel && liveUid===u.id)return;
  if(liveChannel){var oldCh=liveChannel;liveChannel=null;safeRemoveLiveChannel(c,oldCh)}
  liveUid=u.id;
  var ch=c.channel('aceil-access-'+u.id+'-'+Date.now())
    .on('postgres_changes',{event:'*',schema:'public',table:'user_access',filter:'user_id=eq.'+u.id},scheduleLiveRefresh)
    .on('postgres_changes',{event:'*',schema:'public',table:'project_access',filter:'user_id=eq.'+u.id},scheduleLiveRefresh)
    .on('postgres_changes',{event:'UPDATE',schema:'public',table:'profiles',filter:'id=eq.'+u.id},scheduleLiveRefresh);
  liveChannel=ch;
  ch.subscribe(function(status){
    if(status==='SUBSCRIBED')scheduleLiveRefresh();
    if((status==='CHANNEL_ERROR'||status==='TIMED_OUT')&&navigator.onLine)setTimeout(function(){
      if(liveChannel!==ch)return;
      liveChannel=null;
      safeRemoveLiveChannel(c,ch);
      startLiveAccess(0);
    },1000);
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){startLiveAccess(0)},{once:true});else startLiveAccess(0);
window.addEventListener('online',function(){setTimeout(function(){refresh();startLiveAccess(0)},250)});
/* Session changes (login/logout/account switch) rebuild the live subscription. */
try{var _liveSb=sb();if(_liveSb&&_liveSb.auth&&_liveSb.auth.onAuthStateChange)_liveSb.auth.onAuthStateChange(function(){var ch=liveChannel;liveChannel=null;liveUid=null;safeRemoveLiveChannel(_liveSb,ch);setTimeout(function(){startLiveAccess(0)},100)})}catch(e){window.__diagSilent&&window.__diagSilent(e)}
})();

/* Canonical post-password hydration is part of the access/auth authority. */
(function(){
  'use strict';

  var originalDoAuth = window.doAuth;
  if (typeof originalDoAuth !== 'function' || originalDoAuth.__aCeilHydrationWrapped) return;

  var state = window.A_CEIL_AuthHydrationStatus = window.A_CEIL_AuthHydrationStatus || {
    version: 'CLEAN-TEST10',
    attempts: 0,
    lastMethod: null,
    lastStartedAt: 0,
    lastFinishedAt: 0,
    sessionUser: null,
    projectsAfter: null,
    nomenclatureLoaded: null,
    ok: null,
    error: null
  };

  function sleep(ms){ return new Promise(function(resolve){ setTimeout(resolve, ms); }); }

  async function getSessionUser(){
    try{
      if (!window._sb || !window._sb.auth || typeof window._sb.auth.getSession !== 'function') return null;
      var r = await window._sb.auth.getSession();
      return r && r.data && r.data.session ? r.data.session.user : null;
    }catch(e){ return null; }
  }

  async function waitForSession(maxMs){
    var started = Date.now();
    var user = null;
    while (Date.now() - started < maxMs){
      user = await getSessionUser();
      if (user) return user;
      await sleep(180);
    }
    return null;
  }

  async function hydrateAfterPasswordLogin(){
    state.attempts += 1;
    state.lastStartedAt = Date.now();
    state.lastMethod = 'password';
    state.error = null;
    state.ok = false;

    try{
      var user = await waitForSession(5000);
      if (!user) return false;

      state.sessionUser = user.id || user.email || 'session';
      try{ window._sbUser = user; }catch(_e){window.__diagSilent&&window.__diagSilent(_e)}

      // Respect the same access gate as the original application.
      if (typeof window.A_CEIL_checkActive === 'function'){
        var allowed = await window.A_CEIL_checkActive(user);
        if (!allowed) return false;
      }

      try{ if (typeof window.hideAuthScreen === 'function') window.hideAuthScreen(); }catch(_e){window.__diagSilent&&window.__diagSilent(_e)}

      // Canonical existing loader: it fetches projects AND nomenclature.
      // Do not rely on SIGNED_IN timing after password auth.
      if (typeof window.loadProjectsFromCloud === 'function'){
        await window.loadProjectsFromCloud();
      } else {
        // Fallback only if the canonical loader is unavailable.
        if (typeof window.forceLoadNomenclature === 'function') await window.forceLoadNomenclature();
      }

      // A second read is harmless and closes a Safari/auth-event race where
      // the first call was coalesced with an older in-flight promise.
      await sleep(350);
      if (typeof window.getProjects === 'function'){
        var ps = window.getProjects();
        if ((!Array.isArray(ps) || ps.length === 0) && typeof window.loadProjectsFromCloud === 'function'){
          await window.loadProjectsFromCloud();
        }
      }

      state.projectsAfter = (typeof window.getProjects === 'function' && Array.isArray(window.getProjects()))
        ? window.getProjects().length : null;
      state.nomenclatureLoaded = !!window._nomenCloudLoaded;
      state.ok = true;
      state.lastFinishedAt = Date.now();
      return true;
    }catch(e){
      state.error = String(e && (e.message || e) || 'unknown');
      state.lastFinishedAt = Date.now();
      try{ if (window.__diagSilent) window.__diagSilent(e); }catch(_e){window.__diagSilent&&window.__diagSilent(_e)}
      return false;
    }
  }

  var wrapped = async function(){
    var wasLogin = true;
    try{ wasLogin = (typeof _authMode === 'undefined' || _authMode === 'login'); }catch(_e){window.__diagSilent&&window.__diagSilent(_e)}

    var result = await originalDoAuth.apply(this, arguments);
    if (wasLogin){
      // Explicit post-password hydration. The session check prevents this
      // from running after a failed login.
      await hydrateAfterPasswordLogin();
    }
    return result;
  };
  wrapped.__aCeilHydrationWrapped = true;
  wrapped.__original = originalDoAuth;

  window.doAuth = wrapped;
  try{ doAuth = wrapped; }catch(_e){window.__diagSilent&&window.__diagSilent(_e)}
  window.A_CEIL_HydrateAfterPasswordLogin = hydrateAfterPasswordLogin;
  window.A_CEIL_HydrateAfterAuth = hydrateAfterPasswordLogin;
  window.A_CEIL_Test5AuthStatus = state;
})();
