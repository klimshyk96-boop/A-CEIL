'use strict';
/* Validate the actual optimized deployment, not just the source tree. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{open,reveal}=require('./browser-review.cjs');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
const stats=JSON.parse(fs.readFileSync(path.join(root,'qa-artifacts/production-build.json'),'utf8'));
const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
assert(stats.productionScripts<stats.sourceScripts);
assert(stats.startupJsGzipAfter<stats.startupJsGzipBefore);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'scripts/runtime-order.json'),'utf8'));
const actual=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)].flatMap(m=>{
 const file=m[1].split('?')[0],bundle=stats.bundles.find(b=>b.file===file);
 return bundle?bundle.modules:[file];
});
assert.deepEqual(actual,manifest,'bundles must preserve exact execution order');
for(const p of manifest)assert(fs.existsSync(path.join(dist,p)),'original URL missing: '+p);

if(stats.criticalMode==='extracted'){
 assert(html.includes('id="aceil-auth-critical"'));
 assert(!/<link\b[^>]*rel="stylesheet"/.test(html.slice(0,html.indexOf('</head>'))));
}else{
 assert.equal(stats.criticalMode,'blocking-fallback');
 assert(stats.criticalFallback);
 assert(/<link\b[^>]*rel="stylesheet"/.test(html.slice(0,html.indexOf('</head>'))));
}
async function inspect(page){
 return page.evaluate(()=>{
  const controls=['#authScreen','.rm-auth-logo','.rm-auth-wordmark','.rm-auth-panel','#authEmail','#authPassword','#googleAuthBtn','#authBtn'];
  return Object.fromEntries(controls.map(sel=>{
   const e=document.querySelector(sel),s=getComputedStyle(e),r=e.getBoundingClientRect();
   return [sel,{x:r.x,y:r.y,w:r.width,h:r.height,color:s.color,bg:s.backgroundColor,font:s.fontSize,weight:s.fontWeight,display:s.display}];
  }));
 });
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
 try{
  for(const width of [320,390,1440]){
   const before=await open(browser,width,1,root);
   const after=await open(browser,width,1,dist);
   const a=await inspect(before.page),b=await inspect(after.page);
   for(const sel of Object.keys(a)){
    for(const k of ['x','y','w','h'])assert(Math.abs(a[sel][k]-b[sel][k])<2,sel+' '+k+' '+JSON.stringify([a[sel],b[sel]]));
    for(const k of ['color','bg','font','weight','display'])assert.equal(b[sel][k],a[sel][k],sel+' '+k);
   }
   const health=await after.page.evaluate(()=>({
    draw:typeof draw,save:typeof saveState,auth:typeof doAuth,report:!!window.A_CEIL_ReportPdf,admin:!!window.A_CEIL_Admin,
    archive:!!window.A_CEIL_ProjectArchive,ready:document.readyState,
    scripts:document.querySelectorAll('script[src]').length
   }));
   assert.equal(health.draw,'function');assert.equal(health.save,'function');assert.equal(health.auth,'function');
   assert(health.report&&health.admin&&health.archive);assert.equal(health.ready,'complete');
   assert.equal(health.scripts,stats.productionScripts);
   assert.deepEqual(after.errors,[]);assert.deepEqual(after.missing,[]);
   assert.deepEqual(before.errors,[]);assert.deepEqual(before.missing,[]);
   await reveal(after.page);assert.equal(await after.page.evaluate(()=>typeof window.renderProjects),'function');
   assert.equal(await after.page.evaluate(()=>typeof window.A_CEIL_CloudFirst?.syncNow),'function');
   assert.equal(await after.page.evaluate(()=>typeof window.ACEILRoomProduct?.openIcon),'function');
   console.log('PASS optimized auth geometry and runtime '+width+'px '+JSON.stringify(health));
   await before.page.close();await after.page.close();
  }
  // Deliberately delay both large stylesheets, then record the earliest
  // auth geometry and paint timing. Never substitute a synthetic score.
  if(stats.criticalMode==='extracted'){
  const delayed=await open(browser,390,1,dist,async page=>{
   await page.addInitScript(()=>{
    window.__authEarly=null;window.__perfPaint=[];
    try{new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__perfPaint.push({name:e.name,time:e.startTime}))).observe({type:'paint',buffered:true});}catch(_){}
    const inspect=()=>{const e=document.getElementById('authScreen'),btn=document.getElementById('authBtn');
     if(!window.__authEarly&&e&&btn&&getComputedStyle(e).position==='fixed'){
      window.__authEarly={at:performance.now(),ready:document.readyState,buttonWidth:btn.getBoundingClientRect().width};
     }
     if(!window.__authEarly)requestAnimationFrame(inspect);
    };requestAnimationFrame(inspect);
   });
   await page.route(/\/assets\/(?:app|theme)\.css\?/,async route=>{await new Promise(r=>setTimeout(r,1500));await route.fallback();});
  });
  const metrics=await delayed.page.evaluate(()=>({early:window.__authEarly,paint:window.__perfPaint,
   navigation:performance.getEntriesByType('navigation').map(n=>({dcl:n.domContentLoadedEventEnd,load:n.loadEventEnd}))}));
  assert(metrics.early&&metrics.early.buttonWidth>0);
  assert.deepEqual(delayed.errors,[]);assert.deepEqual(delayed.missing,[]);
  console.log('OPTIMIZED_STARTUP '+JSON.stringify(metrics));
  await delayed.page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
