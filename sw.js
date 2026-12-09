/* A·CEIL offline shell — fast activation and versioned runtime cache. */
"use strict";

const BUILD_ID="20261209-optimized-assets52";
const SHELL_CACHE="aceil-shell-20261209-optimized-assets52";
const STATIC_DESTINATIONS=new Set(["script","style","image","font"]);
const CORE_SHELL=[
  "/index.html",
  "/manifest.webmanifest?v="+BUILD_ID,
  "/assets/pwa/aceil-icon-180.png?v="+BUILD_ID,
  "/assets/pwa/aceil-icon-192.png?v="+BUILD_ID,
  "/assets/pwa/aceil-icon-512.png?v="+BUILD_ID,
  "/assets/pwa/aceil-icon-maskable-512.png?v="+BUILD_ID,
  "/assets/app.css?v="+BUILD_ID,
  "/assets/theme.css?v="+BUILD_ID,
  "/assets/layout.css?v="+BUILD_ID,
  "/assets/theme-mode.css?v="+BUILD_ID,
  "/js/core/229-aceil-theme-selector.js?v="+BUILD_ID,
  "/js/projects/230-aceil-project-archive.js?v="+BUILD_ID,
  "/js/admin/166-aceil-admin.js?v="+BUILD_ID,
  "/vendor/jspdf-2.5.2.umd.min.js"
];

function isReportRequest(request){
  try{
    const url=new URL(request.url);
    // Static report JS is application code, not private report content.
    if(/^\/js\/reports\/[^/]+\.js$/i.test(url.pathname))return false;
    // The public calculator module is code, not a cloud API or private report.
    if(url.origin===self.location.origin&&url.pathname==="/calculator/cloud.js"&&!url.searchParams.has("report")&&!url.searchParams.has("view"))return false;
    return /\/(?:reports?|export|pdf|print|download|share|public|cloud)/i.test(url.pathname)
      || url.searchParams.has("report")
      || url.searchParams.has("view");
  }catch(_){return false}
}

function isStaticAsset(request){
  if(STATIC_DESTINATIONS.has(request.destination))return true;
  try{return /\.(?:js|css|png|jpe?g|webp|svg|gif|woff2?|ttf)$/i.test(new URL(request.url).pathname)}catch(_){return false}
}

function isVersionedLocalAsset(request){
  try{
    const url=new URL(request.url);
    return url.origin===self.location.origin&&url.searchParams.has("v")&&/\.(?:js|css)$/i.test(url.pathname);
  }catch(_){return false}
}

async function putIfUsable(cache,request,response){
  if(response&&(response.ok||response.type==="opaque")){
    try{await cache.put(request,response.clone())}catch(_){/* Cache quota must not break the app. */}
  }
  return response;
}

async function purgeCachedReports(){
  const cache=await caches.open(SHELL_CACHE);
  const requests=await cache.keys();
  await Promise.all(requests.filter(isReportRequest).map(request=>cache.delete(request)));
}

async function precacheCoreShell(){
  const cache=await caches.open(SHELL_CACHE);
  let entryLoaded=false;
  await Promise.all(CORE_SHELL.map(async url=>{
    // A temporarily unavailable icon or script must not block installation of
    // the entire new version. Only the HTML shell is mandatory for offline use.
    try{
      const request=new Request(url,{cache:"reload"});
      const response=await fetch(request);
      await putIfUsable(cache,request,response);
      // A 200 response alone is insufficient: iOS can reject cache.put
      // because of storage quota, leaving offline clients without HTML.
      if(url==="/index.html"&&response.ok)entryLoaded=!!(await cache.match(request));
    }catch(_){ /* Retry optional assets on their first normal request. */ }
  }));
  if(!entryLoaded)throw new Error("A·CEIL shell index unavailable; preserve previous worker");
}

self.addEventListener("install",event=>{
  /* Do not block an update on downloading all 159 scripts. The versioned files
     fill this cache during the first controlled load. */
  event.waitUntil(precacheCoreShell().then(()=>self.skipWaiting()));
});

self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith("aceil-shell-")&&key!==SHELL_CACHE).map(key=>caches.delete(key)));
    await purgeCachedReports();
    await self.clients.claim();
    const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    clients.forEach(client=>client.postMessage({type:"A_CEIL_UPDATE_READY",cache:SHELL_CACHE}));
  })());
});

async function navigationResponse(request){
  if(isReportRequest(request)){
    try{ return await fetch(request,{cache:"no-store"}); }
    catch(_){ return Response.error(); }
  }

  const cache=await caches.open(SHELL_CACHE);
  const path=new URL(request.url).pathname;
  const isAppEntry=path==="/"||path==="/index.html";
  try{
    const networkRequest=new Request(request,{cache:"reload"});
    const network=await Promise.race([
      fetch(networkRequest),
      new Promise((_,reject)=>setTimeout(()=>reject(new Error("offline timeout")),2500))
    ]);
    if(isAppEntry)await putIfUsable(cache,new Request("/index.html"),network);
    return network;
  }catch(_){
    if(!isAppEntry)return Response.error();
    return await cache.match("/index.html")||Response.error();
  }
}

async function versionedAssetResponse(request){
  const cache=await caches.open(SHELL_CACHE);
  const cached=await cache.match(request);
  if(cached)return cached;
  const response=await fetch(request);
  return putIfUsable(cache,request,response);
}

async function ordinaryAssetResponse(request){
  if(isReportRequest(request)){
    try{ return await fetch(request,{cache:"no-store"}); }
    catch(_){ return Response.error(); }
  }
  try{
    const response=await Promise.race([
      fetch(request),
      new Promise((_,reject)=>setTimeout(()=>reject(new Error("asset timeout")),2500))
    ]);
    const cache=await caches.open(SHELL_CACHE);
    return await putIfUsable(cache,request,response);
  }catch(_){return await caches.match(request)||Response.error()}
}

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;

  if(request.mode==="navigate"){
    event.respondWith(navigationResponse(request));
    return;
  }

  if(isReportRequest(request)){
    event.respondWith(ordinaryAssetResponse(request));
    return;
  }

  if(!isStaticAsset(request))return;
  event.respondWith(isVersionedLocalAsset(request)?versionedAssetResponse(request):ordinaryAssetResponse(request));
});
