const SUPABASE_URL="https://twuvpnxkfmpbzoprcgyd.supabase.co",SUPABASE_ANON="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR3dXZwbnhrZm1wYnpvcHJjZ3lkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4OTA4ODAsImV4cCI6MjA5NzQ2Njg4MH0.UjdmQ2_bhwDEOpo8sCsf4kxVIwp1avrvt-xpVp6j2uk";let _sb=null,_sbUser=null,_authMode="login";function A·CEILMergeCloudProjects(converted){converted=Array.isArray(converted)?converted:[];let local=[];try{local=window.A·CEIL.ProjectRepository.list()}catch{local=[]}let queue=[];try{queue="function"==typeof getPendingQueue?getPendingQueue():JSON.parse(localStorage.getItem("ceiling_pendingSync")||"[]")}catch{queue=[]}const byKey=new Map,order=[];function keysOf(p){const keys=[];return p?(null!=p._dbId&&keys.push("db:"+String(p._dbId)),null!=p.id&&keys.push("id:"+String(p.id)),null!=p._localId&&keys.push("id:"+String(p._localId)),keys):keys}function put(p,preferLocal){if(!p)return;const keys=keysOf(p);let existingIndex=-1;for(const k of keys)if(byKey.has(k)){existingIndex=byKey.get(k);break}if(existingIndex<0){order.push(p);const idx=order.length-1;return void keys.forEach(k=>byKey.set(k,idx))}preferLocal&&(order[existingIndex]=Object.assign({},order[existingIndex],p),keysOf(order[existingIndex]).forEach(k=>byKey.set(k,existingIndex)))}converted.forEach(p=>put(p,!1));const pendingLocalIds=new Set,pendingDbIds=new Set;queue.forEach(op=>{const payload=op&&op.payload||{};null!=payload.localId&&pendingLocalIds.add(String(payload.localId)),null!=payload.dbId&&pendingDbIds.add(String(payload.dbId))}),local.forEach(p=>{const id=p&&null!=p.id?String(p.id):"",dbId=p&&null!=p._dbId?String(p._dbId):"",localOnly=!!p&&(!p._dbId||id.startsWith("local_")||id.startsWith("obj_")),pending=pendingLocalIds.has(id)||dbId&&pendingDbIds.has(dbId),dirty=p&&(p._syncStatus||p._localUpdatedAt||!0===p._dirty);(localOnly||pending||dirty)&&put(p,!0)});try{window.A·CEIL.ProjectRepository.replaceAll(order)}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}return order}const A_CEIL_OFFLINE_USER_KEY="A_CEIL_offline_user_v1",A_CEIL_OFFLINE_ACCESS_KEY="A_CEIL_offline_access_v1";function A_CEIL_isPreviewHost(){return /\.vercel\.app$/i.test(String(location.hostname||""))}function A_CEIL_isNetworkError(e){return !navigator.onLine||/load failed|failed to fetch|networkerror|network request failed|timeout|таймаут/i.test(String(e&&e.message||e||""))}function A_CEIL_cacheOfflineUser(user){if(!user||!user.id)return;try{localStorage.setItem(A_CEIL_OFFLINE_USER_KEY,JSON.stringify({id:user.id,email:user.email||"",user_metadata:user.user_metadata||{},savedAt:Date.now()}))}catch(e){window.__diagSilent&&window.__diagSilent(e)}}function A_CEIL_cachedOfflineUser(){try{const user=JSON.parse(localStorage.getItem(A_CEIL_OFFLINE_USER_KEY)||"null");return user&&user.id?user:null}catch(e){return null}}// Offline permission is a bounded lease granted only after a successful online check.
const A_CEIL_OFFLINE_LEASE_MS=24*60*60*1000;
function A_CEIL_cacheOfflineAccess(user){
  if(!user||!user.id)return;
  try{localStorage.setItem(A_CEIL_OFFLINE_ACCESS_KEY,JSON.stringify({version:2,userId:user.id,active:true,savedAt:Date.now()}))}catch(e){window.__diagSilent&&window.__diagSilent(e)}
}
function A_CEIL_hasOfflineAccess(user){
  try{const a=JSON.parse(localStorage.getItem(A_CEIL_OFFLINE_ACCESS_KEY)||"null"),age=Date.now()-Number(a&&a.savedAt);
    return !!(user&&a&&a.version===2&&a.active===true&&String(a.userId)===String(user.id)&&Number.isFinite(age)&&age>=0&&age<A_CEIL_OFFLINE_LEASE_MS&&!A_CEIL_demoExpiredLocally(user))
  }catch(e){return false}
}
function A_CEIL_revokeLocalAccess(user,mode){
  if(!user||!user.id||(_sbUser&&_sbUser.id!==user.id))return false;
  try{
    var previous=JSON.parse(localStorage.getItem(A_CEIL_OFFLINE_ACCESS_KEY)||"null");
    if(mode==="inactive"&&previous&&previous.userId===user.id&&previous.active===false&&previous.mode)mode=previous.mode;
    localStorage.setItem(A_CEIL_OFFLINE_ACCESS_KEY,JSON.stringify({version:2,userId:user.id,active:false,mode:mode||"inactive",savedAt:Date.now()}));
    localStorage.removeItem("A_CEIL_access_snapshot_v1");
  }catch(e){window.__diagSilent&&window.__diagSilent(e)}
  window.A_CEIL_MY_ACCESS=null;
  window.__A_CEIL_OFFLINE_ACTIVE=false;
  A_CEIL_hideDemoBanner();A_CEIL_showAccessGate(mode||"inactive");
  return false;
}
function A_CEIL_enterOfflineMode(user){
  user=user||A_CEIL_cachedOfflineUser();if(!user)return false;
  const preview=A_CEIL_isPreviewHost()&&user.id==="preview-local";
  if(!preview&&!A_CEIL_hasOfflineAccess(user)){
    var mode=A_CEIL_demoExpiredLocally(user)?"demo_expired":"error";
    try{var cached=JSON.parse(localStorage.getItem(A_CEIL_OFFLINE_ACCESS_KEY)||"null");if(cached&&cached.userId===user.id&&cached.active===false)mode=cached.mode||"inactive"}catch(_){}
    A_CEIL_showAccessGate(mode);return false;
  }
  window.__A_CEIL_OFFLINE_ACTIVE=true;
  _sbUser=user;window._sbUser=user;A_CEIL_hideAccessGate();hideAuthScreen();setUserPill(user);
  const cloud=$("cloudStatus");if(cloud)cloud.textContent="⚠️ офлайн · локальні дані";hideSync();return true
}
/* One-hour DEMO. UI is informational; the server's restrictive RLS is
   authoritative even when Safari is suspended or the device clock differs. */
var _aceilDemoClock=null,_aceilDemoDeadline=0,_aceilDemoUser="";
function A_CEIL_demoCached(user){
  if(!user||!user.id)return null;
  try{
    var x=JSON.parse(localStorage.getItem("aceil_demo_"+user.id)||"null");
    return x&&x.userId===user.id?x:null;
  }catch(_){return null}
}
function A_CEIL_demoExpiredLocally(user){
  var x=A_CEIL_demoCached(user);
  return !!(x&&Number(x.expiresLocal)>0&&Date.now()>=Number(x.expiresLocal));
}
function A_CEIL_hideDemoBanner(){
  clearInterval(_aceilDemoClock);_aceilDemoClock=null;
  var banner=document.getElementById("aceilDemoBanner");
  if(banner)banner.remove();
}
function A_CEIL_applyDemoStatus(user,state){
  A_CEIL_hideDemoBanner();
  if(!user||!user.id||!state)return;
  if(state.mode==="full"){
    try{localStorage.removeItem("aceil_demo_"+user.id)}catch(_){}
    return;
  }
  if(state.mode!=="demo_active"&&state.mode!=="demo_expired")return;
  var seconds=Math.max(0,Number(state.remaining_seconds)||0);
  _aceilDemoUser=user.id;
  _aceilDemoDeadline=Date.now()+seconds*1000;
  try{localStorage.setItem("aceil_demo_"+user.id,JSON.stringify({
    userId:user.id,expiresLocal:_aceilDemoDeadline,serverExpiresAt:state.expires_at||null
  }))}catch(_){}
  if(state.mode==="demo_expired"||!seconds){
    A_CEIL_showAccessGate("demo_expired");
    return;
  }
  // Visible, tappable DEMO + support strip lives BELOW the app header.
  // It must not cover the iPhone navigation or block taps as the old fixed pill did.
  var bar=document.createElement("section");
  bar.id="aceilDemoBanner";bar.className="aceil-demo-strip";
  bar.setAttribute("aria-label","Демо-доступ і контакти підтримки");
  var head=document.createElement("div");head.className="aceil-demo-strip-head";
  var timer=document.createElement("span");timer.className="aceil-demo-strip-timer";
  timer.setAttribute("role","timer");
  var button=document.createElement("button");button.type="button";button.className="aceil-demo-strip-help";
  button.textContent="💬 Усі контакти";button.onclick=function(){
    if(window.A_CEIL_Support&&typeof window.A_CEIL_Support.open==="function")window.A_CEIL_Support.open();
  };
  head.appendChild(timer);head.appendChild(button);
  var links=document.createElement("div");links.className="aceil-demo-strip-links";
  var heading=document.createElement("span");heading.className="aceil-demo-strip-prompt";
  heading.textContent="Потрібна допомога або повний доступ?";
  bar.appendChild(head);bar.appendChild(heading);bar.appendChild(links);
  var header=document.querySelector("header.app-header");
  if(header&&header.parentNode)header.parentNode.insertBefore(bar,header.nextSibling);
  else document.body.appendChild(bar);
  // Only the DEMO audience gets one small read-only contacts request;
  // normal app startup and project editor load no extra support data.
  if(typeof _sb!=="undefined"&&_sb&&typeof _sb.rpc==="function"){
    Promise.resolve(_sb.rpc("aceil_support_public")).then(function(r){
      if(!bar.isConnected||_aceilDemoUser!==user.id||r.error)return;
      var data=r.data&&typeof r.data==="object"?r.data:{};
      var displayLinks=function(){
        if(!bar.isConnected||_aceilDemoUser!==user.id)return true;
        var linkApi=window.A_CEIL_Support&&window.A_CEIL_Support.link;
        if(typeof linkApi!=="function")return false;
        var options=[["phone","📞 Телефон"],["telegram","✈️ Telegram"],
        ["whatsapp","WhatsApp"],["viber","Viber"],["email","Email"],
        ["instagram","Instagram"],["facebook","Facebook"]];
      options.forEach(function(row){
        var key=row[0],value=String(data[key]||"").trim();
        if(!value||links.childElementCount>=3)return;
        var url=linkApi(key,value);if(!url)return;
        var item=document.createElement("a");item.className="aceil-demo-strip-link";
        item.href=url;
        item.textContent=row[1]+": "+value;
        item.setAttribute("aria-label","Зв'язатися: "+row[1]);
        if(!url.startsWith("tel:")&&!url.startsWith("mailto:")){
          item.target="_blank";item.rel="noopener noreferrer";
        }
        links.appendChild(item);
      });
        return true;
      };
      // Auth can finish before the admin/support script at page end is ready.
      if(!displayLinks()&&document.readyState==="loading"){
        document.addEventListener("DOMContentLoaded",displayLinks,{once:true});
      }
    }).catch(function(){});
  }
  function tick(){
    if(_aceilDemoUser!==user.id||!bar.isConnected){clearInterval(_aceilDemoClock);return}
    var left=Math.max(0,Math.ceil((_aceilDemoDeadline-Date.now())/1000));
    timer.textContent="⏳ ДЕМО · залишилось "+String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");
    if(left===0){A_CEIL_hideDemoBanner();A_CEIL_showAccessGate("demo_expired");}
  }
  tick();
  _aceilDemoClock=setInterval(tick,1000);
}

async function A_CEIL_checkActive(user){
  if(!_sb||!user||!user.id)return false;
  const client=_sb,uid=user.id;
  const same=()=>_sb===client&&_sbUser&&_sbUser.id===uid;
  try{
    const {data,error}=await withTimeout(client.from("profiles").select("id,app_role,is_active,approval_status").eq("id",uid).maybeSingle(),8000,"Перевірка доступу");
    if(!same())return false;if(error)throw error;
    if(!data||data.is_active!==true||data.approval_status!=="approved")return A_CEIL_revokeLocalAccess(user,data&&data.approval_status==="rejected"?"rejected":data&&data.approval_status==="pending"?"pending":"inactive");
    var response=await withTimeout(_sb.rpc("aceil_demo_session"),8000,"Статус DEMO");
    if(!same())return false;if(response.error)throw response.error;
    var state=response.data||{mode:"blocked"};
    if(state.mode==="demo_expired"){A_CEIL_applyDemoStatus(user,state);return A_CEIL_revokeLocalAccess(user,"demo_expired")}
    if(state.mode!=="full"&&state.mode!=="demo_active")return A_CEIL_revokeLocalAccess(user,"inactive");
    A_CEIL_applyDemoStatus(user,state);A_CEIL_cacheOfflineUser(user);A_CEIL_cacheOfflineAccess(user);
    window.__A_CEIL_OFFLINE_ACTIVE=false;A_CEIL_hideAccessGate();return true;
  }catch(e){
    if(!same())return false;
    if(A_CEIL_isNetworkError(e)&&A_CEIL_hasOfflineAccess(user))return A_CEIL_enterOfflineMode(user);
    A_CEIL_showAccessGate("error");return false;
  }
}
// Recheck when returning to the app or reconnecting, and while it is open.
// Repeated focus/visibility events share one request; do not touch projects.
let _aceilAccessRecheck=null;
async function A_CEIL_revalidateAccess(){
  const u=_sbUser;if(!u||!u.id||document.visibilityState==="hidden")return false;
  if(!navigator.onLine||!_sb)return A_CEIL_enterOfflineMode(u);
  if(_aceilAccessRecheck&&_aceilAccessRecheck.uid===u.id)return _aceilAccessRecheck.promise;
  const ticket={uid:u.id};_aceilAccessRecheck=ticket;
  ticket.promise=A_CEIL_checkActive(u).finally(()=>{if(_aceilAccessRecheck===ticket)_aceilAccessRecheck=null});
  return ticket.promise;
}
window.A_CEIL_hasOfflineAccess=A_CEIL_hasOfflineAccess;
window.A_CEIL_revokeLocalAccess=A_CEIL_revokeLocalAccess;
window.A_CEIL_revalidateAccess=A_CEIL_revalidateAccess;
function A_CEIL_showAccessGate(mode){
  let el=document.getElementById("A_CEIL_AccessGate");
  if(!el){
    el=document.createElement("div");el.id="A_CEIL_AccessGate";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");
    el.style.cssText="position:fixed;inset:0;z-index:2147483646;background:radial-gradient(circle at 50% -10%,#12366f 0,#081b3a 38%,#030b1b 100%);display:flex;align-items:center;justify-content:center;padding:24px;color:#f8fafc;font-family:inherit;text-align:center";
    document.body.appendChild(el);
  }
  const isErr=mode==="error",isDemoExpired=mode==="demo_expired",isRejected=mode==="rejected",isInactive=mode==="inactive";
  el.innerHTML='<div style="width:min(100%,390px);background:rgba(15,33,63,.94);border:1px solid rgba(148,163,184,.25);border-radius:24px;padding:28px 22px;box-shadow:0 24px 60px rgba(0,0,0,.38)"><div style="font-size:42px;margin-bottom:12px">'+(isErr?'⚠️':'⏳')+'</div><div style="font-size:22px;font-weight:800;margin-bottom:10px">'+(isDemoExpired?'Демо-доступ завершився':isRejected?'Реєстрацію відхилено':isInactive?'Доступ заблоковано':isErr?'Не вдалося перевірити доступ':'Очікуємо підтвердження')+'</div><div style="font-size:14px;line-height:1.55;color:#cbd5e1;margin-bottom:20px">'+(isDemoExpired?'Ваша тестова година в A·CEIL завершилася. Ваші проєкти збережені. Для повного доступу зверніться до адміністратора A·CEIL і домовтеся про придбання. Після активації натисніть «Перевірити ще раз».':isErr?'A·CEIL не відкриває робочий інтерфейс, доки не перевірить статус акаунта. Перевірте інтернет і спробуйте ще раз.':(isRejected||isInactive)?'Адміністратор закрив доступ до A·CEIL. Ваші збережені проєкти не видаляються. Зверніться до адміністратора.':'Ваш акаунт створено. Адміністратор A·CEIL отримав повідомлення про реєстрацію. Після активації увійдіть знову.')+'</div><button type="button" onclick="A_CEIL_Support.open()" style="width:100%;border:1px solid rgba(147,197,253,.5);border-radius:14px;padding:13px 16px;background:#1e40af;color:white;font-weight:800;font-size:15px;margin-bottom:10px">✉️ Зв’язатися з підтримкою</button><button type="button" onclick="A_CEIL_retryAccess()" style="width:100%;border:0;border-radius:14px;padding:13px 16px;background:#2563eb;color:white;font-weight:800;font-size:15px;margin-bottom:10px">Перевірити ще раз</button><button type="button" onclick="A_CEIL_accessSignOut()" style="width:100%;border:1px solid rgba(148,163,184,.3);border-radius:14px;padding:12px 16px;background:transparent;color:#e2e8f0;font-weight:700;font-size:14px">Вийти з акаунта</button></div>';
  el.style.display="flex";
  document.body.classList.add("aceil-access-blocked");
}
function A_CEIL_hideAccessGate(){const el=document.getElementById("A_CEIL_AccessGate");if(el)el.style.display="none";document.body.classList.remove("aceil-access-blocked")}
async function A_CEIL_retryAccess(){if(await A_CEIL_checkActive(_sbUser)){hideAuthScreen();setUserPill(_sbUser);window.A_CEIL_Admin&&await window.A_CEIL_Admin.refreshOwner(_sbUser);await loadProjectsFromCloud()}}
async function A_CEIL_accessSignOut(){try{localStorage.removeItem(A_CEIL_OFFLINE_ACCESS_KEY);localStorage.removeItem(A_CEIL_OFFLINE_USER_KEY);localStorage.removeItem("A_CEIL_access_snapshot_v1")}catch(_){}A_CEIL_hideDemoBanner();try{_sb&&await _sb.auth.signOut()}catch(e){window.__diagSilent&&window.__diagSilent(e)}A_CEIL_hideAccessGate();_sbUser=null;showAuthScreen()}
window.A_CEIL_retryAccess=A_CEIL_retryAccess;window.A_CEIL_accessSignOut=A_CEIL_accessSignOut;
window._initSupabase=function(){if(A_CEIL_isPreviewHost()){_sb=null;A_CEIL_enterOfflineMode({id:"preview-local",email:"preview@a-ceil.local",user_metadata:{name:"Preview"}});return}try{if(_sb)return;const noOpLock=async(name,acquireTimeout,fn)=>await fn();_sb=supabase.createClient(SUPABASE_URL,SUPABASE_ANON,{auth:{lock:noOpLock}}),$("cloudStatus").textContent="☁️ підключення...";const authStartupGuard=setTimeout(()=>{_sbUser||(A_CEIL_enterOfflineMode()||(hideSync(),$("cloudStatus").textContent="⚠️ потрібен вхід",showAuthScreen()))},8e3);_sb.auth.onAuthStateChange(async(event,session)=>{session?.user?(clearTimeout(authStartupGuard),_sbUser=session.user,A_CEIL_cacheOfflineUser(_sbUser),setUserPill(_sbUser),(await A_CEIL_checkActive(_sbUser))?(hideAuthScreen(),window.A_CEIL_Admin&&!("SIGNED_IN"===event&&window.__A_CEIL_AUTH_CLOUD_UID===session.user.id)&&window.A_CEIL_Admin.refreshOwner(_sbUser),"SIGNED_IN"===event&&window.__A_CEIL_AUTH_CLOUD_UID!==session.user.id&&await loadProjectsFromCloud()):hideAuthScreen()):("SIGNED_OUT"!==event&&!navigator.onLine&&A_CEIL_enterOfflineMode()?0:(_sbUser=null,window._sbUser=null,window.__A_CEIL_AUTH_CLOUD_UID=null,A_CEIL_hideAccessGate(),"SIGNED_OUT"===event&&showAuthScreen()))}),(async()=>{try{const{data:data,error:error}=await withTimeout(_sb.auth.getSession(),8e3,"Відновлення сесії");if(error)throw error;if(data.session?.user){const{data:userData,error:userError}=await withTimeout(_sb.auth.getUser(),8e3,"Перевірка авторизації");if(userError||!userData?.user){if(A_CEIL_isNetworkError(userError)&&A_CEIL_enterOfflineMode(data.session.user)){clearTimeout(authStartupGuard);return}return await resetBrokenSession(),clearTimeout(authStartupGuard),hideSync(),void showAuthScreen()}clearTimeout(authStartupGuard),_sbUser=userData.user,setUserPill(_sbUser),(await A_CEIL_checkActive(_sbUser))?(hideAuthScreen(),window.A_CEIL_Admin&&await window.A_CEIL_Admin.refreshOwner(_sbUser),await loadProjectsFromCloud()):hideAuthScreen()}else clearTimeout(authStartupGuard),hideSync(),showAuthScreen()}catch(e){clearTimeout(authStartupGuard);if(A_CEIL_isNetworkError(e)&&A_CEIL_enterOfflineMode())return;await resetBrokenSession(),$("cloudStatus").textContent="⚠️ офлайн",hideSync(),showAuthScreen()}})()}catch(e){$("cloudStatus").textContent="⚠️ офлайн",A_CEIL_enterOfflineMode()||showAuthScreen()}},setTimeout(function(){if(_sbUser)return;const authEl=$("authScreen");if(authEl&&!authEl.classList.contains("hidden"))return;try{const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);k&&(k.includes("supabase")||k.includes("sb-"))&&keys.push(k)}keys.forEach(k=>localStorage.removeItem(k))}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}const b=$("syncBadge");b&&b.classList.remove("show"),$("cloudStatus").textContent="⚠️ потрібен вхід",authEl&&authEl.classList.remove("hidden")},2e4),"undefined"!=typeof supabase?window._initSupabase():setTimeout(()=>{"undefined"!=typeof supabase?window._initSupabase():($("cloudStatus").textContent="⚠️ офлайн",A_CEIL_enterOfflineMode()||showAuthScreen())},3e3);window.addEventListener("offline",()=>{A_CEIL_enterOfflineMode(_sbUser)});window.addEventListener("online",()=>{window.__A_CEIL_OFFLINE_ACTIVE=false;const cloud=$("cloudStatus");if(cloud)cloud.textContent="☁️ відновлення зв’язку...";setTimeout(async()=>{if(_sbUser&&await A_CEIL_revalidateAccess()&&typeof loadProjectsFromCloud==="function")loadProjectsFromCloud()},250)});document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")A_CEIL_revalidateAccess()});window.addEventListener("focus",()=>A_CEIL_revalidateAccess());setInterval(()=>{if(_sbUser&&document.visibilityState==="visible")A_CEIL_revalidateAccess()},60000);let _appWasHidden=!1,_appHiddenAt=0;async function resetBrokenSession(){try{localStorage.removeItem("supabase.auth.token");const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);k&&(k.includes("supabase")||k.includes("sb-"))&&keys.push(k)}keys.forEach(k=>localStorage.removeItem(k)),_sb&&await _sb.auth.signOut()}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}hideSync(),showAuthScreen()}function showAuthScreen(){$("authScreen").classList.remove("hidden")}function hideAuthScreen(){$("authScreen").classList.add("hidden")}function toggleAuthMode(){_authMode="login"===_authMode?"register":"login";const isReg="register"===_authMode;document.getElementById("authSubtitle").textContent=isReg?"Реєстрація нового замірника":"Вхід для замірника",document.getElementById("authBtn").textContent=isReg?"Зареєструватися":"Увійти",document.getElementById("authToggleText").textContent=isReg?"Вже є акаунт?":"Немає акаунта?",document.querySelector("#authScreen .auth-toggle a").textContent=isReg?" Увійти":" Реєстрація",document.getElementById("authNameField").style.display=isReg?"block":"none",document.getElementById("authPhoneField").style.display=isReg?"block":"none",document.getElementById("rememberRow").style.display=isReg?"none":"flex";const topSwitch=document.getElementById("authModeSwitch");if(topSwitch){topSwitch.textContent=isReg?"← Повернутися до входу":"Створити акаунт";topSwitch.setAttribute("aria-label",isReg?"Повернутися до входу в A·CEIL":"Створити новий акаунт A·CEIL")}$("authError").style.display="none"}function setAuthError(msg){const el=$("authError");el.textContent=msg,el.style.display="block"}function _loginToEmail(login){const clean=login.trim().toLowerCase().replace(/[^a-z0-9._-]/g,"");return clean?login.includes("@")?login.trim():clean+"@nomenclature-app.com":""}function _padPassword(pw){return pw.length>=6?pw:(pw+"——padding——").slice(0,6)}async function doAuth(){const btn=document.getElementById("authBtn"),loginRaw=document.getElementById("authEmail").value,pwRaw=document.getElementById("authPassword").value,email=_loginToEmail(loginRaw),password=_padPassword(pwRaw),rememberMe=!1!==document.getElementById("rememberMe")?.checked;if(email&&pwRaw)if(_sb){btn.disabled=!0,btn.textContent="...",$("authError").style.display="none";try{let result;if("register"===_authMode){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginRaw.trim())||loginRaw.trim().toLowerCase().endsWith("@nomenclature-app.com")){setAuthError("Для реєстрації вкажіть справжню адресу e-mail, щоб отримувати повідомлення.");btn.disabled=!1;btn.textContent="Зареєструватися";return}const name=document.getElementById("authName").value.trim()||loginRaw.trim();const phoneRaw=document.getElementById("authPhone").value;const contactPhone=window.A_CEIL_ContactPhone?.normalizePhone(phoneRaw)||"";if(!contactPhone){setAuthError("Введіть номер телефону, наприклад +380 67 123 45 67");btn.disabled=!1;btn.textContent="Зареєструватися";return}result=await _sb.auth.signUp({email:email,password:password,options:{data:{name:name,contact_phone:contactPhone,contact_phone_updated_at:new Date().toISOString()}}})}else result=await _sb.auth.signInWithPassword({email:email,password:password}),!rememberMe&&result.data?.session&&localStorage.removeItem("sb-"+new URL(SUPABASE_URL).hostname.split(".")[0]+"-auth-token");if(result.error)throw result.error;if("register"===_authMode&&result.data?.user&&!result.data.session)return setAuthError("Перевірте email — надіслано лист для підтвердження"),btn.disabled=!1,void(btn.textContent="Зареєструватися")}catch(e){const msg=e.message||"Помилка";setAuthError(msg.includes("Invalid login")?"Невірний логін або пароль":msg.includes("already registered")?"Цей логін вже зайнятий":msg.includes("Password")?"Пароль надто короткий":msg),btn.disabled=!1,btn.textContent="register"===_authMode?"Зареєструватися":"Увійти"}}else setAuthError("Немає підключення до сервера. Відкрийте файл у браузері з інтернетом.");else setAuthError("Введіть логін і пароль")}async function signInWithGoogle(){const btn=document.getElementById("googleAuthBtn");if(!_sb)return setAuthError("Немає підключення до сервера."),void 0;try{btn&&(btn.disabled=!0);$("authError").style.display="none";const redirectTo=location.origin+location.pathname;const{data,error}=await _sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:redirectTo,skipBrowserRedirect:!1}});if(error)throw error;return data}catch(e){try{window.__diagSilent&&window.__diagSilent(e)}catch(_){window.__diagSilent&&window.__diagSilent(_)}setAuthError("Google: "+(e&&e.message?e.message:"помилка входу"));btn&&(btn.disabled=!1)}}/* window.signInWithGoogle: superseded by a later layer, removed */function setUserPill(user){A_CEIL_cacheOfflineUser(user);const name=user.user_metadata?.name||(user.email||"").split("@")[0];$("userPillName").textContent=name,$("cloudStatus").textContent="☁️ синхронізовано"}function _aceilProtectActiveProjectRow(data){
  try{
    const activeId=typeof _currentProjectId!=="undefined"&&null!=_currentProjectId?String(_currentProjectId):typeof _activeObjectId!=="undefined"&&null!=_activeObjectId?String(_activeObjectId):null;
    if(!activeId)return;
    const localList=window.A·CEIL&&window.A·CEIL.ProjectRepository?window.A·CEIL.ProjectRepository.list():[],
      localActive=localList.find(p=>p&&[p.id,p._dbId,p._localId].some(v=>null!=v&&String(v)===activeId)),
      row=localActive&&data.find(r=>r&&String(r.id)===activeId);
    // A clean active record is only a cache. Another browser/PWA may have
    // added lighting since it was loaded; never replace that fresh cloud state.
    const ids=localActive?[localActive.id,localActive._dbId,localActive._localId].filter(v=>v!=null).map(String):[],
      queued=localActive&&typeof getPendingQueue==='function'&&getPendingQueue().some(op=>op&&op.type==='save'&&op.payload&&[op.payload.localId,op.payload.dbId].some(id=>id!=null&&ids.includes(String(id)))),
      pending=localActive&&(localActive._dirty||localActive._localUpdatedAt||/^(pending|sync|upload|error|failed)/.test(String(localActive._syncStatus||''))||queued);
    if(!pending)return;
    row&&(row.state="string"==typeof localActive.state?localActive.state:JSON.stringify(localActive.state||{}),row.area=localActive.area||row.area,row.per=localActive.per||row.per,row.in_corners=localActive.inC||row.in_corners,row.out_corners=localActive.outC||row.out_corners,row.thumb=localActive.thumb||row.thumb)
  }catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"){_appWasHidden=!0;_appHiddenAt=Date.now();return}if(!_appWasHidden)return;const hiddenFor=Date.now()-(_appHiddenAt||Date.now());_appWasHidden=!1;if(!_sbUser||!_sb||hiddenFor<5e3)return;getProjects().length>0&&($("cloudStatus").textContent="☁️ синхронізовано");setTimeout(async()=>{try{const{data:data,error:error}=await Promise.race([_sb.from("projects").select("*").order("created_at",{ascending:!1}),new Promise((_,rej)=>setTimeout(()=>rej(new Error("bg timeout")),5e3))]);if(error||!data)return;_aceilProtectActiveProjectRow(data);A·CEILMergeCloudProjects(data.map(p=>({id:p.id,_dbId:p.id,name:p.name,addr:p.addr||"",phone:p.phone||"",comment:p.comment||"",area:p.area||"",per:p.per||"",inC:p.in_corners||"",outC:p.out_corners||"",thumb:p.thumb||"",date:p.created_at?new Date(p.created_at).toLocaleDateString("uk-UA"):"",state:"string"==typeof p.state?p.state:JSON.stringify(p.state||{})}))),$("cloudStatus").textContent="☁️ синхронізовано";const modal=$("projectsModal");modal&&modal.classList.contains("open")&&renderProjects()}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}},900)});let _syncWatchdog=null;function showSync(text){const b=$("syncBadge");$("syncText").textContent=text,b.classList.add("show"),clearTimeout(_syncWatchdog),_syncWatchdog=setTimeout(()=>{hideSync(),$("cloudStatus").textContent="⚠️ офлайн"},15e3)}function hideSync(){clearTimeout(_syncWatchdog);const b=$("syncBadge");b&&b.classList.remove("show")}let _cloudLoadPromise=null,_cloudLoadActiveUid="",_cloudLoadSuccessUid="",_cloudLoadSuccessAt=0;
/* Read-only status for the access layer, so login hydration and startup don't
   download every project snapshot independently. Never exposes project data. */
window.A_CEIL_CloudLoadState=function(){
  return {userId:_cloudLoadPromise?_cloudLoadActiveUid:_cloudLoadSuccessUid,
    inFlight:_cloudLoadPromise,completedAt:_cloudLoadSuccessAt};
};
function withTimeout(promise,ms,label){return Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error((label||"Запит")+": таймаут")),ms))])}async function loadProjectsFromCloud(){if(!_sbUser||!_sb)return void hideSync();window.__A_CEIL_AUTH_CLOUD_UID=_sbUser.id;if(_cloudLoadPromise)return _cloudLoadPromise;_cloudLoadActiveUid=_sbUser.id;const nomPromise=Promise.resolve(loadNomenclatureFromCloud()).catch(function(e){window.__diagSilent&&window.__diagSilent(e);return false});return _cloudLoadPromise=(async()=>{getProjects().length?hideSync():showSync("Завантаження...");try{const{data:data,error:error}=await withTimeout(_sb.from("projects").select("*").order("created_at",{ascending:!1}),12e3,"Завантаження проєктів");if(error)throw error;_aceilProtectActiveProjectRow(data||[]);A·CEILMergeCloudProjects((data||[]).map(p=>{let stateObj={};try{stateObj="string"==typeof p.state?JSON.parse(p.state):p.state||{}}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}const modeProbe={state:stateObj,multiRoom:stateObj.multiRoom,projectType:stateObj.projectType,rooms:stateObj.rooms},isMultiRoom=window.A_CEIL_ProjectMode?window.A_CEIL_ProjectMode.isMulti(modeProbe):!0===stateObj.multiRoom;isMultiRoom||!window.A_CEIL_ProjectMode||(stateObj=window.A_CEIL_ProjectMode.cleanSingleState(modeProbe));return{id:p.id,_dbId:p.id,_cloudRevision:p.sync_revision==null?null:String(p.sync_revision),_ownerId:p.user_id||null,_shared:!!(p.user_id&&_sbUser&&String(p.user_id)!==String(_sbUser.id)),name:p.name,addr:p.addr||"",phone:p.phone||"",comment:p.comment||"",area:p.area||"",per:p.per||"",inC:p.in_corners||"",outC:p.out_corners||"",thumb:p.thumb||"",date:p.created_at?new Date(p.created_at).toLocaleDateString("uk-UA"):"",report_token:p.report_token||null,report_published_at:p.report_published_at||null,report_expires_at:p.report_expires_at||null,archivedAt:stateObj.archivedAt||null,_comparisonSourceId:stateObj.comparisonSourceId||null,_recoverySourceId:stateObj.recoverySourceId||null,multiRoom:isMultiRoom,rooms:isMultiRoom?stateObj.rooms||[]:void 0,state:isMultiRoom?null:"string"==typeof p.state?p.state:JSON.stringify(stateObj)}})),$("cloudStatus").textContent="☁️ синхронізовано",await nomPromise,
  _sbUser&&_sbUser.id===_cloudLoadActiveUid&&(_cloudLoadSuccessUid=_cloudLoadActiveUid,_cloudLoadSuccessAt=Date.now()),
  getPendingQueue().length>0&&await flushPendingQueue()}catch{getProjects().length>0?$("cloudStatus").textContent="☁️ локальні дані":($("cloudStatus").textContent="⚠️ офлайн",showToast("Не вдалося завантажити хмару. Працюємо з локальними даними.",4e3)) }finally{hideSync(),_cloudLoadPromise=null,_cloudLoadActiveUid=""}})(),_cloudLoadPromise}function _nomenV339Clone(v){
  try{return JSON.parse(JSON.stringify(v));}catch(_){return Array.isArray(v)?v.slice():v;}
}
function _nomenV339CatalogItems(source){
  var items=_nomenV339Clone((Array.isArray(source)?source:[]).filter(it=>it?.roomScopedKind!=="lighting-product"));
  items.forEach(function(it){
    if(!it||typeof it!=="object")return;
    /* Room-local results must NEVER become catalog authority. */
    it.qty=0;
    it.manualQtyOverride=false;
    delete it.filmRoomSelected;
    it.autoFilled=false;
    it.autoZero=true;
    delete it.manualCornerQty;delete it.qtyCleared;delete it.fullContourSelected;delete it.fullContourPresetName;delete it.fullContourColor;delete it.contourInsertSuppressed;it.insertSelected=aceilDefaultInsertSelection(it);
    ["calculatedQty","autoQty","resultQty","computedQty","lineTotal","total","sum","amount"].forEach(function(k){
      if(Object.prototype.hasOwnProperty.call(it,k))delete it[k];
    });
  });
  return items;
}
function _nomenV339Key(it){return it&&it.id!=null?"id:"+String(it.id):"n:"+String(it&&it.name||"").trim().toLowerCase()+"|g:"+String(it&&it.groupId==null?"":it.groupId)+"|u:"+String(it&&it.unit||"")}
function _nomenV339RoomFilmItems(source){return (Array.isArray(source)?source:[]).filter(function(it){return it&&it.roomScoped===true&&(it.filmPickerManaged===true||it.roomScopedKind==="lighting-product")})}
function _nomenV339RoomFilmGroups(source){return (Array.isArray(source)?source:[]).filter(function(g){return g&&g.roomScoped===true&&g.roomScopedKind==="film-color"})}
function _nomenV339MergeCatalogWithRoom(catalog,current){
  var scoped=_nomenV339RoomFilmItems(current),scopedGroups={},by={};
  scoped.forEach(function(it){scopedGroups[String(it.groupId)]=true});
  (Array.isArray(current)?current:[]).forEach(function(it){by[_nomenV339Key(it)]=it});
  var fields=["qty","manualQtyOverride","manualCornerQty","qtyCleared","fullContourSelected","fullContourPresetName","fullContourColor","contourInsertSuppressed","autoFilled","autoZero","insertSelected","calculatedQty","autoQty","resultQty","computedQty","lineTotal","total","sum","amount","price","optionalEstimateEnabled"];
  var out=(Array.isArray(catalog)?catalog:[]).filter(function(it){return !(scopedGroups[String(it&&it.groupId)]&&Number(it&&it.filmWidth)>0)}).map(function(src){
    var it=_nomenV339Clone(src||{}),old=by[_nomenV339Key(src)];
    if(it.source==="main_profile"&&/безвстав|без вставк/i.test(String(it.name||"")))it.source="noinsert_profile";
    delete it.manualCornerQty;delete it.qtyCleared;delete it.fullContourSelected;delete it.fullContourPresetName;delete it.fullContourColor;delete it.contourInsertSuppressed;it.insertSelected=aceilDefaultInsertSelection(it);
    if(old)fields.forEach(function(f){if(Object.prototype.hasOwnProperty.call(old,f))it[f]=_nomenV339Clone(old[f])});
    return it;
  });
  return out.concat(_nomenV339Clone(scoped));
}
function _nomenV339MergeGroupsWithRoom(catalog,current){
  var out=_nomenV339Clone(Array.isArray(catalog)?catalog:[]),seen={};out.forEach(function(g){seen[String(g&&g.id)]=true});
  _nomenV339RoomFilmGroups(current).forEach(function(g){if(!seen[String(g.id)])out.unshift(_nomenV339Clone(g))});
  return out;
}
function _nomenV339CaptureCatalog(){
  if(window.A_CEILColorPicker&&window.A_CEILColorPicker.captureDefinitions)window.A_CEILColorPicker.captureDefinitions();
  var runtimeItems=_nomenV339Clone(typeof elemItems!=="undefined"&&Array.isArray(elemItems)?elemItems:[]),runtimeGroups=_nomenV339Clone(typeof elemGroups!=="undefined"&&Array.isArray(elemGroups)?elemGroups:[]),previous=window.__A·CEILNomenCatalogV339||{items:[],groups:[]};
  var managed=_nomenV339RoomFilmItems(runtimeItems),managedGroups={},cleanItems=runtimeItems.filter(function(it){return !(it&&it.roomScoped===true)}),cleanGroups=runtimeGroups.filter(function(g){return !(g&&g.roomScoped===true)}),seenItems={},seenGroups={};
  managed.forEach(function(it){managedGroups[String(it.groupId)]=true});
  cleanItems.forEach(function(it){seenItems[_nomenV339Key(it)]=true});
  (Array.isArray(previous.items)?previous.items:[]).forEach(function(it){if((it&&it.filmWidthDefinition===true||managedGroups[String(it&&it.groupId)]&&Number(it&&it.filmWidth)>0)&&!seenItems[_nomenV339Key(it)])cleanItems.push(_nomenV339Clone(it))});
  cleanGroups.forEach(function(g){seenGroups[String(g&&g.id)]=true});
  (Array.isArray(previous.groups)?previous.groups:[]).forEach(function(g){if((managedGroups[String(g&&g.id)]||cleanItems.some(function(it){return it&&it.filmWidthDefinition===true&&String(it.groupId)===String(g&&g.id)}))&&!seenGroups[String(g.id)])cleanGroups.push(_nomenV339Clone(g))});
  // A room may contain only a subset. Never replace the in-memory catalog
  // with that subset. Preserve ordinary definitions from the verified row.
  var verified=window.ACEILNomenVerifiedCatalog&&window.ACEILNomenVerifiedCatalog();
  if(verified){
    verified.items.forEach(function(it){var k=_nomenV339Key(it);if(!seenItems[k]&&!cleanItems.some(function(row){return _nomenV339Key(row)===k})){cleanItems.push(_nomenV339Clone(it));seenItems[k]=true}});
    verified.groups.forEach(function(g){var k=String(g.id);if(!seenGroups[k]&&!cleanGroups.some(function(row){return String(row.id)===k})){cleanGroups.push(_nomenV339Clone(g));seenGroups[k]=true}});
  }
  // A room's saved rates cannot become the global catalogue rates.
  if(window.A_CEIL_HasSavedEstimate?.()){
    var priceRows=new Map((previous.items||[]).filter(Boolean).map(function(it){return [_nomenV339Key(it),it]}));
    cleanItems.forEach(function(it){var prior=priceRows.get(_nomenV339Key(it));if(prior&&Object.prototype.hasOwnProperty.call(prior,"price"))it.price=prior.price});
  }
  var catalog={
    items:_nomenV339CatalogItems(cleanItems),
    groups:_nomenV339Clone(cleanGroups)
  };
  window.__A·CEILNomenCatalogV339=catalog;
  return catalog;
}
// Only a successful, account-bound server read authorizes catalog writes.
function _nomenVerifiedFingerprint(row){
  // PostgreSQL jsonb may return properties in a different order from the
  // JS payload just saved. Object key order is not a catalogue revision.
  return JSON.stringify(row==null?null:[row.items||[],row.groups||[],row.wall_presets||[],row.light_types||[]],function(key,value){
    if(!value||typeof value!=="object"||Array.isArray(value))return value;
    var sorted={};Object.keys(value).sort().forEach(function(k){Object.defineProperty(sorted,k,{value:value[k],enumerable:true,configurable:true,writable:true})});return sorted;
  });
}
var _nomenVerified=null,_nomenWriteBusy=false,_nomenWriteTask=null,_nomenDeletedItems=new Set(),_nomenDeletedGroups=new Set();
window.ACEILNomenConfirmDelete=function(kind,id){if(!window.ACEILNomenCanWrite())return;(kind==="group"?_nomenDeletedGroups:_nomenDeletedItems).add(String(id))};
function _nomenRecordServerRead(client,user,row){
  if(!_sbUser||_sbUser.id!==user||_sb!==client)return false;
  _nomenVerified={client:client,user:user,fingerprint:_nomenVerifiedFingerprint(row),row:JSON.parse(JSON.stringify(row||{items:[],groups:[]}))};
  window._nomenCloudLoaded=true;
  return true;
}
window.ACEILNomenRecordServerRead=_nomenRecordServerRead;
 // The last verified server row is independent of mutable room/catalog caches.
 // Confirmed deletes are the only missing ordinary rows we may accept.
 window.ACEILNomenVerifiedCatalog=function(){
   if(!_nomenVerified||!_sbUser||_nomenVerified.user!==_sbUser.id||_nomenVerified.client!==_sb||window.A_CEIL_NOMENCLATURE_DENIED)return null;
   var row=_nomenVerified.row;
   return JSON.parse(JSON.stringify({
     items:(row.items||[]).filter(function(it){return it&&!_nomenDeletedItems.has(String(it.id))&&!_nomenDeletedGroups.has(String(it.groupId))}),
     groups:(row.groups||[]).filter(function(g){return g&&!_nomenDeletedGroups.has(String(g.id))})
   }));
 };

window.ACEILNomenCanWrite=function(){return !!(_nomenVerified&&_sbUser&&_nomenVerified.user===_sbUser.id&&_nomenVerified.client===_sb&&!window.A_CEIL_NOMENCLATURE_DENIED&&window._nomenCloudLoaded)};
window.addEventListener("aceil:user-storage-changed",function(){_nomenVerified=null;_nomenDeletedItems.clear();_nomenDeletedGroups.clear();window._nomenCloudLoaded=false});
function _nomenSaveBlocked(reason){
  window.ACEILNomenSaveStatus=reason;return false;
}
async function saveNomenclatureToCloud(manual){
  var uid=_sbUser&&_sbUser.id,client=_sb;
  if(_nomenWriteTask){
    if(manual!==true)return _nomenWriteTask;
    await _nomenWriteTask;
    if(!_sbUser||_sbUser.id!==uid||_sb!==client)return _nomenSaveBlocked("Акаунт змінився");
    return saveNomenclatureToCloud(true);
  }
  var task=_nomenSaveOnce();_nomenWriteTask=task;
  try{return await task}finally{if(_nomenWriteTask===task)_nomenWriteTask=null}
}
async function _nomenSaveOnce(){
  if(navigator.onLine===false)return _nomenSaveBlocked("Немає інтернету");
  if(!window.ACEILNomenCanWrite())return _nomenSaveBlocked("Хмарний каталог ще не підтверджено. Оновіть його з хмари.");
  window.ACEILNomenSaveStatus="";
  var verified=_nomenVerified,client=verified.client,uid=verified.user;
  _nomenWriteBusy=true;
  try{
    // Room saves also invoke this function. Do not publish a room subset
    // over a full catalog changed on another device.
    var previous=await client.from("nomenclature").select("items, groups, wall_presets, light_types").eq("user_id",uid).maybeSingle();
    if(previous.error)throw previous.error;
    if(!window.ACEILNomenCanWrite()||_nomenVerified!==verified)return _nomenSaveBlocked("Каталог або акаунт змінився під час запису. Повторіть збереження.");
    if(_nomenVerifiedFingerprint(previous.data)!==verified.fingerprint){
      window._nomenCloudLoaded=false;
      window.__ACEILNomenSyncConflict=true;
      if(typeof showToast==="function")showToast("Каталог змінено на іншому пристрої. Оновіть номенклатуру перед збереженням.",5000);
      return _nomenSaveBlocked("Каталог змінено на іншому пристрої. Запис зупинено.");
    }
    var oldCatalog=window.__A·CEILNomenCatalogV339;
    var catalog=_nomenV339CaptureCatalog();
    var ids=new Set(catalog.items.map(_nomenV339Key)),gids=new Set(catalog.groups.map(function(g){return String(g.id)}));
    var missing=(previous.data?.items||[]).filter(function(it){
      return it&&!it.filmWidth&&!it.filmWidthDefinition&&!it.roomScoped&&!ids.has(_nomenV339Key(it))&&!_nomenDeletedItems.has(String(it.id))&&!_nomenDeletedGroups.has(String(it.groupId));
    });
    if(missing.length){
      window.__A·CEILNomenCatalogV339=oldCatalog;
      window._nomenCloudLoaded=false;
      window.__ACEILNomenSyncConflict=true;
      if(typeof showToast==="function")showToast("Неповний каталог не записано в хмару. Відкрийте номенклатуру для повторного завантаження.",5000);
      return _nomenSaveBlocked("Локальний каталог неповний. Хмарні позиції захищено.");
    }
    if(!catalog.items.length&&!catalog.groups.length)return _nomenSaveBlocked("Порожній каталог не записано.");
    var wallPresets=[];
    try{wallPresets=JSON.parse(localStorage.getItem("A·CEIL_wall_presets_v32")||"[]")}catch(_){}
    var payload={user_id:uid,items:catalog.items,groups:catalog.groups,wall_presets:wallPresets,light_types:typeof lightTypes!=="undefined"&&Array.isArray(lightTypes)?lightTypes:[]};
    if(_nomenVerifiedFingerprint(payload)===verified.fingerprint){window.ACEILNomenSaveStatus="";return true}
    if(!window.ACEILNomenCanWrite()||_nomenVerified!==verified)return false;
    var result=await client.from("nomenclature").upsert(payload,{onConflict:"user_id"});
    if(result.error)throw result.error;
    if(_nomenVerified===verified){_nomenRecordServerRead(client,uid,payload);_nomenDeletedItems.clear();_nomenDeletedGroups.clear()}
    window.dispatchEvent(new CustomEvent("aceil:nomenclature-saved",{detail:{userId:uid}}));
    return true;
  }catch(e){window.__diagSilent&&window.__diagSilent(e);return _nomenSaveBlocked("Помилка запису: "+String(e&&e.message||e||"невідома").slice(0,160))}
  finally{_nomenWriteBusy=false}
}

async function loadNomenclatureFromCloud(){
  if(_sbUser&&_sb)try{
    const client=_sb,uid=_sbUser.id;
    const query=client.from("nomenclature").select("items, groups, wall_presets, light_types").eq("user_id",uid).maybeSingle();
    const res=typeof withTimeout==="function"?await withTimeout(query,12000,"Завантаження номенклатури"):await query;
    const {data,error}=res;
    if(error||!_nomenRecordServerRead(client,uid,data))return false;
    if(!data)return true;

    window.__A·CEILNomenCatalogV339={items:_nomenV339Clone(Array.isArray(data.items)?data.items:[]),groups:_nomenV339Clone(Array.isArray(data.groups)?data.groups:[])};

    var _currentRoomGroups=[];
    try{_currentRoomGroups=_nomenV339Clone(Array.isArray(elemGroups)?elemGroups:[])}catch(_){_currentRoomGroups=[]}
    if(data.groups&&Array.isArray(data.groups)&&data.groups.length)elemGroups=_nomenV339MergeGroupsWithRoom(data.groups,_currentRoomGroups);
    if(data.items&&Array.isArray(data.items)&&data.items.length){
      var _currentRoomItems=[];
      try{_currentRoomItems=JSON.parse(JSON.stringify(Array.isArray(elemItems)?elemItems:[]))}catch(_){_currentRoomItems=[]}
      var _byRoom={};
      _currentRoomItems.forEach(function(x){
        var k=x&&x.id!=null?"id:"+String(x.id):"n:"+String(x&&x.name||"").trim().toLowerCase()+"|g:"+String(x&&x.groupId==null?"":x.groupId)+"|u:"+String(x&&x.unit||"");
        _byRoom[k]=x;
      });
      elemItems=data.items.map(function(src){
        var it=JSON.parse(JSON.stringify(src||{}));
        delete it.manualCornerQty;delete it.qtyCleared;delete it.fullContourSelected;delete it.fullContourPresetName;delete it.fullContourColor;delete it.contourInsertSuppressed;it.insertSelected=aceilDefaultInsertSelection(it);
        if(!it.unit)it.unit="шт";
        if(it.groupId===undefined)it.groupId=null;
        if(it.price===undefined)it.price=0;
        if(!it.inputMode)it.inputMode="manual";
        if(!it.icon)it.icon="📦";
        var k=it.id!=null?"id:"+String(it.id):"n:"+String(it.name||"").trim().toLowerCase()+"|g:"+String(it.groupId==null?"":it.groupId)+"|u:"+String(it.unit||"");
        var old=_byRoom[k];
        if(old){
          ["qty","manualQtyOverride","manualCornerQty","qtyCleared","fullContourSelected","fullContourPresetName","fullContourColor","contourInsertSuppressed","autoFilled","autoZero","insertSelected","calculatedQty","autoQty","resultQty","computedQty","lineTotal","total","sum","amount","price","optionalEstimateEnabled"].forEach(function(f){
            if(Object.prototype.hasOwnProperty.call(old,f))it[f]=old[f];
          });
        }
        return it;
      });
      elemItems=_nomenV339MergeCatalogWithRoom(elemItems,_currentRoomItems);
    }

    if(data.wall_presets&&Array.isArray(data.wall_presets)&&data.wall_presets.length){
      localStorage.setItem("A·CEIL_wall_presets_v32",JSON.stringify(data.wall_presets));
      if(typeof window.setWallPresets==="function")window.setWallPresets(data.wall_presets.map(function(p){return p.name||p;}));
      if(typeof window.rwe2WallPresetRender==="function"){
        const sel=document.getElementById("rwe2Preset");
        window.rwe2WallPresetRender(sel?sel.value:"");
      }
    }

    if(data.light_types&&Array.isArray(data.light_types)&&data.light_types.length){
      localStorage.setItem("lightTypes_v1",JSON.stringify(data.light_types));
      try{lightTypes=data.light_types}catch{window.lightTypes=data.light_types}
      if(typeof warmSvgCache==="function")warmSvgCache();
      if(typeof renderLightMenu==="function")renderLightMenu();
      if(typeof rmRenderDynamicLightSlots==="function")rmRenderDynamicLightSlots();
    }

    _nomenV339CaptureCatalog();
    saveState();
    updateElemBadge();
    if(typeof renderElemList==="function")renderElemList();
  }catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}
}async function saveProject(){const name=document.getElementById("projName").value.trim(),addr=document.getElementById("projAddr").value.trim(),phone=document.getElementById("projPhone").value.trim(),comment=document.getElementById("projComment").value.trim();if(!name)return void showToast("Введіть назву проєкту");const thumb=getCanvasThumb(.35),areaVal=document.getElementById("area").textContent,perVal=document.getElementById("per").textContent,inCVal=document.getElementById("inCorners").textContent,outCVal=document.getElementById("outCorners").textContent,stateObj={schemaVersion:window.A·CEILProjectSchema?window.A·CEILProjectSchema.CURRENT_VERSION:3,pts:pts,lengths:lengths,realPts:realPts,closed:closed,diagonals:diagonals,circleMode:circleMode,circleDiamCm:circleDiamCm,diagonalOverrides:diagonalOverrides,notes:notes,elemItems:elemItems,elemGroups:elemGroups,lightMarks:lightMarks,wallMarks:wallMarks,linearElements:linearElements,wallTypes:wallTypes,arcPoints:arcPoints},projects=getProjects();let idx=_currentProjectId?projects.findIndex(x=>String(x.id)===String(_currentProjectId)||String(x._dbId)===String(_currentProjectId)):-1;const currentIdText=_currentProjectId==null?"":String(_currentProjectId),orphanCloudId=idx<0&&currentIdText&&!currentIdText.startsWith("local_")&&!currentIdText.startsWith("obj_")&&!currentIdText.startsWith("room_")?currentIdText:null;if(idx<0&&orphanCloudId){projects.unshift({id:orphanCloudId,_dbId:orphanCloudId,name:_currentProjName||"Чернетка",addr:_currentProjAddr||"",phone:_currentProjPhone||"",comment:_currentProjComment||"",date:(new Date).toLocaleDateString("uk-UA"),thumb:"",state:""}),idx=0}const isUpdate=idx>=0,localId=isUpdate?projects[idx].id:"local_"+Date.now(),dbId=isUpdate?projects[idx]._dbId||(String(projects[idx].id).startsWith("local_")?null:projects[idx].id):null,localProj={id:localId,_dbId:dbId,name:name,addr:addr,phone:phone,comment:comment,area:areaVal,per:perVal,inC:inCVal,outC:outCVal,date:isUpdate&&projects[idx].date||(new Date).toLocaleDateString("uk-UA"),thumb:thumb,state:JSON.stringify(stateObj),_localUpdatedAt:Date.now(),_syncStatus:dbId?"pending_update":"pending_create"};isUpdate?projects[idx]=Object.assign({},projects[idx],localProj):projects.unshift(localProj),setProjects(projects),_currentProjectId=localId,_currentProjName=name,_currentProjAddr=addr,_currentProjPhone=phone,_currentProjComment=comment,closeModal("saveProjectModal");const pendingPayload={localId:localId,dbId:dbId,name:name,addr:addr,phone:phone,comment:comment,area:areaVal,per:perVal,inC:inCVal,outC:outCVal,thumb:thumb,stateObj:stateObj};if(!_sb)return addToPendingQueue({type:"save",payload:pendingPayload,addedAt:Date.now()}),void showToast(isUpdate?"💾 Оновлено локально. Синхронізується при підключенні.":"💾 Збережено локально. Синхронізується при підключенні.",4e3);showSync(isUpdate?"Оновлення в хмарі...":"Збереження в хмару...");try{if(!_sbUser){const{data:userData,error:userError}=await withTimeout(_sb.auth.getUser(),8e3,"Перевірка авторизації");if(userError||!userData?.user)return hideSync(),showToast("Помилка авторизації — увійдіть знову",5e3),void showAuthScreen();_sbUser=userData.user}const payload={user_id:_sbUser.id,name:name,addr:addr,phone:phone,comment:comment,area:areaVal,per:perVal,in_corners:inCVal,out_corners:outCVal,thumb:thumb,state:stateObj};let data,error;if(dbId){const updatePayload=Object.assign({},payload);delete updatePayload.user_id;const res=await withTimeout(_sb.from("projects").update(updatePayload).eq("id",dbId).select().single(),12e3,"Оновлення проєкту");data=res.data,error=res.error}else{const res=await withTimeout(_sb.from("projects").insert(payload).select().single(),12e3,"Збереження проєкту");data=res.data,error=res.error}if(error)throw error;const updProjects=getProjects(),updIdx=updProjects.findIndex(x=>String(x.id)===String(localId)||dbId&&String(x._dbId)===String(dbId));updIdx>=0&&data&&(updProjects[updIdx].id=data.id,updProjects[updIdx]._dbId=data.id,updProjects[updIdx].date=data.created_at?new Date(data.created_at).toLocaleDateString("uk-UA"):updProjects[updIdx].date,delete updProjects[updIdx]._syncStatus,delete updProjects[updIdx]._dirty,delete updProjects[updIdx]._localUpdatedAt,setProjects(updProjects),_currentProjectId=data.id),removeFromPendingQueue(localId),dbId&&removeFromPendingQueue(dbId),"function"==typeof markRecoveryClean&&markRecoveryClean(),$("cloudStatus").textContent="☁️ синхронізовано",showToast(isUpdate?"✓ Проєкт оновлено":"✓ Збережено в хмару")}catch{addToPendingQueue({type:"save",payload:pendingPayload,addedAt:Date.now()}),$("cloudStatus").textContent="⏳ не збережено в хмару",showToast("💾 Дані збережені локально. Хмара оновиться при підключенні.",5e3)}finally{hideSync()}}async function deleteProject(id,btn){const p=getProjects().find(x=>x.id===id);confirmTap(btn,"⚠️ Ще раз — видалити",async function(){if(setProjects(getProjects().filter(x=>String(x.id)!==String(id))),renderProjects(),_sbUser&&p&&p._dbId)try{const{error:error}=await _sb.from("projects").delete().eq("id",p._dbId);if(error)throw error}catch{addToPendingQueue({type:"delete",payload:{dbId:p._dbId},addedAt:Date.now()}),showToast("🗑 Видалено локально. Синхронізується при підключенні.",3500)}else p&&!p._dbId&&removeFromPendingQueue(p.id)})}function openProjectsModal(){const modal=$("projectsModal");if(!modal)return;modal.classList.add("open");renderProjects();if(modal&&!modal.querySelector("#signOutBtn")){const hdr=modal.querySelector("h3");if(hdr){const outBtn=document.createElement("button");outBtn.id="signOutBtn",outBtn.textContent="Вийти",outBtn.onclick=()=>{closeModal("projectsModal"),signOut()},outBtn.style.cssText="background:none;box-shadow:none;color:#dc2626;font-size:12px;font-weight:700;padding:4px 8px;border-radius:8px;border:1.5px solid #fecaca",hdr.parentNode.insertBefore(outBtn,hdr.nextSibling)}}modal.classList.add("open")}async function signOut(){try{localStorage.removeItem(A_CEIL_OFFLINE_ACCESS_KEY);localStorage.removeItem(A_CEIL_OFFLINE_USER_KEY);localStorage.removeItem("A_CEIL_access_snapshot_v1")}catch(_){}_sb&&await _sb.auth.signOut(),window.A·CEIL.ProjectRepository.clear(),_sbUser=null,window.A_CEIL_Admin&&window.A_CEIL_Admin.reset(),showAuthScreen()}!function(){function turnOffLightModeForOtherTool(){try{"undefined"!=typeof lightMode&&lightMode&&("function"==typeof clearLightMode?clearLightMode():(lightMode=null,"function"==typeof updateLightBadge&&updateLightBadge(),"function"==typeof requestDraw?requestDraw():"function"==typeof draw&&draw()))}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}}window.turnOffLightModeForOtherTool=turnOffLightModeForOtherTool,["toggleShapeMenu","openRectModal","openCircleModal","toggleDiagMenu","toggleDiag","autoDiagonals","openSideInputModal","openReportSettings","openElementsModal","openSaveProjectModal","openProjectsModal","resetAll","resetAllSilent"].forEach(function(name){try{const fn=window[name];if("function"!=typeof fn||fn.__lightAutoOffWrapped)return;const wrapped=function(){return turnOffLightModeForOtherTool(),fn.apply(this,arguments)};wrapped.__lightAutoOffWrapped=!0,window[name]=wrapped}catch(__diagE913){window.__diagSilent&&window.__diagSilent(__diagE913)}}),document.addEventListener("click",function(e){const btn=e.target.closest&&e.target.closest("button.tile-btn");if(!btn)return;const on=btn.getAttribute("onclick")||"";on.includes("toggleLightMenu")||on.includes("setLightMode")||on.includes("openLightSettings")||turnOffLightModeForOtherTool()},!0)}()
