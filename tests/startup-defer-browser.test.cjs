'use strict';
/* Browser-level assurance for parser-safe deferring of the initial 173 classic scripts.
   All network responses use local repository files; no users/cloud/credentials. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {open}=require('./browser-review.cjs');

(async()=>{
  const browser=await chromium.launch({headless:true,
    executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
  try{
    // Slow first deferred script on a genuinely fresh browser context:
    // observe the login screen while ordered editor startup is still blocked.
    for(const cached of [false,true]){
      const {page,errors,missing}=await open(browser,390,1,undefined,async p=>{
        await p.addInitScript(cached=>{
          if(cached)localStorage.setItem('A_CEIL_offline_user_v1','{}');
          window.__earlyAuthPaint=null;
          const inspect=()=>{
            const a=document.getElementById('authScreen'),b=document.getElementById('aceilBootOverlay');
            if(!a||!b||document.readyState==='complete'||typeof window.draw==='function'){
              if(!window.__earlyAuthPaint)requestAnimationFrame(inspect);
              return;
            }
            // Wait for the existing blocking styles to apply.
            if(getComputedStyle(a).position!=='fixed'){requestAnimationFrame(inspect);return;}
            window.__earlyAuthPaint={guest:document.documentElement.hasAttribute('data-aceil-guest-boot'),overlay:getComputedStyle(b).display,auth:getComputedStyle(a).display,inert:a.inert};
          };
          requestAnimationFrame(inspect);
        },cached);
        await p.route('**/js/core/000-aceil-diag-silent-capture.js*',async route=>{
          await new Promise(resolve=>setTimeout(resolve,1800));
          await route.fallback();
        });
      });
      const early=await page.evaluate(()=>window.__earlyAuthPaint);
      assert(early,'auth must be painted while deferred startup is pending');
      assert.equal(early.guest,!cached);
      assert.equal(early.overlay==='none',!cached);
      assert.notEqual(early.auth,'none');
      assert.equal(early.inert,true);
      assert.equal(await page.locator('#authScreen').evaluate(a=>a.inert),false);
      assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
      console.log('PASS early auth paint '+JSON.stringify({cached,early}));
      await page.close();
    }
    for(const width of [390,1440]){
      const {page,errors,missing}=await open(browser,width,1,undefined,async p=>{
        if(width===390){
          const cdp=await p.context().newCDPSession(p);
          await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
        }
        await p.addInitScript(()=>{
          const describe=node=>{
            if(!node||node.nodeType!==1)return null;
            return node.tagName.toLowerCase()+(node.id?'#'+node.id:'')+
              [...node.classList].slice(0,4).map(c=>'.'+c).join('');
          };
          const rect=r=>r?{x:r.x,y:r.y,width:r.width,height:r.height}:null;
          const data=window.__aceilPaintAudit={lcp:[],shifts:[],overlay:[]};
          const observe=(type,fn)=>{
            if(!PerformanceObserver.supportedEntryTypes.includes(type))return;
            new PerformanceObserver(list=>list.getEntries().forEach(fn))
              .observe({type,buffered:true});
          };
          observe('largest-contentful-paint',e=>data.lcp.push({
            time:Math.round(e.startTime),renderTime:Math.round(e.renderTime),
            loadTime:Math.round(e.loadTime),size:e.size,element:describe(e.element)
          }));
          observe('layout-shift',e=>{
            if(!e.hadRecentInput)data.shifts.push({
              time:Math.round(e.startTime),value:e.value,
              sources:(e.sources||[]).map(s=>({node:describe(s.node),
                previous:rect(s.previousRect),current:rect(s.currentRect)}))
            });
          });
          let state;
          const record=()=>{
            const el=document.getElementById('aceilBootOverlay');
            const next=el?(el.classList.contains('aceil-hide')?'hiding':'visible'):'absent';
            if(next!==state){state=next;data.overlay.push({time:Math.round(performance.now()),state:next});}
          };
          new MutationObserver(record).observe(document,{subtree:true,childList:true,
            attributes:true,attributeFilter:['class']});
          record();
        });
      });
      // Observe late startup changes past the existing 4s overlay watchdog.
      const remaining=await page.evaluate(()=>Math.max(0,8000-performance.now()));
      if(remaining)await page.waitForTimeout(remaining);
      const paintAudit=await page.evaluate(()=>{
        const audit=window.__aceilPaintAudit;
        let best=0,sum=0,first=-1,last=-1;
        for(const e of audit.shifts){
          if(first<0||e.time-last>=1000||e.time-first>=5000){first=e.time;sum=0;}
          sum+=e.value;last=e.time;best=Math.max(best,sum);
        }
        return {lcp:audit.lcp,cls:best,shifts:audit.shifts,overlay:audit.overlay,
          authVisible:!!document.querySelector('#authScreen:not(.hidden)'),
          viewport:{width:innerWidth,height:innerHeight}};
      });
      console.log('STARTUP_PAINT_AUDIT '+JSON.stringify({width,...paintAudit}));
      const authControls=await page.evaluate(()=>{
        const reset=document.getElementById('aceilPwResetLink');
        return {resetCount:document.querySelectorAll('#aceilPwResetLink').length,
          resetBound:typeof reset?.onclick==='function',
          editorVisibility:getComputedStyle(document.getElementById('main-area')).visibility};
      });
      assert.equal(authControls.resetCount,1,'one pre-rendered reset link');
      assert.equal(authControls.resetBound,true,'reset link must retain its handler');
      if(paintAudit.authVisible)assert.equal(authControls.editorVisibility,'hidden');
      // Test the existing reset UI without making any network calls.
      if(paintAudit.authVisible){
        await page.locator('#aceilPwResetLink').evaluate(el=>el.click());
        assert.equal(await page.locator('#aceilPwResetOverlay').count(),1);
        await page.locator('#aceilPwResetCancel').evaluate(el=>el.click());
        assert.equal(await page.locator('#aceilPwResetOverlay').count(),0);
      }
      const result=await page.evaluate(()=>{
        const nav=performance.getEntriesByType('navigation')[0];
        const painted=performance.getEntriesByType('paint')
          .filter(entry=>entry.name==='first-contentful-paint')[0];
        return {
          scriptCount:document.querySelectorAll('script[src]').length,
          blockingScripts:[...document.querySelectorAll('script[src]')]
            .filter(node=>!node.defer).map(node=>node.src),
          ready:document.readyState,
          hasCanvas:!!document.querySelector('canvas'),
          draw:typeof window.draw,
          save:typeof window.saveState,
          projects:typeof window.renderProjects,
          reports:!!window.A_CEIL_ReportPdf,
          admin:!!window.A_CEIL_Admin,
          archive:!!window.A_CEIL_ProjectArchive,
          nav:nav?{responseEnd:Math.round(nav.responseEnd),
            dcl:Math.round(nav.domContentLoadedEventEnd),
            load:Math.round(nav.loadEventEnd)}:null,
          fcp:painted?Math.round(painted.startTime):null,
          viewport:document.querySelector('meta[name="viewport"]')?.content
        };
      });
      assert.equal(result.scriptCount,173);
      assert.deepEqual(result.blockingScripts,[]);
      assert.equal(result.ready,'complete');
      assert.equal(result.hasCanvas,true);
      assert.equal(result.draw,'function');
      assert.equal(result.save,'function');
      assert.equal(result.projects,'function');
      assert.equal(result.reports,true);
      assert.equal(result.admin,true);
      assert.equal(result.archive,true);
      assert.equal(missing.length,0,'missing local scripts/assets: '+missing.join(','));
      assert.equal(errors.length,0,'browser errors: '+errors.join(' | '));
      assert(result.nav&&result.nav.dcl>0&&result.nav.load>=result.nav.dcl,
        'navigation events must complete after ordered deferred modules');
      assert(!/user-scalable=no|maximum-scale=1/.test(result.viewport));
      console.log('PASS startup',JSON.stringify({width,...result}));
      // Use the real canvas input listeners, including the mobile touch guard.
      // The sketch uses logical coordinates, independently of CSS size/DPR.
      const sketch=await page.evaluate(mobile=>{
        const results=[];
        if(!ACEILContour.snapEnabled())throw Error('90 degree mode must be enabled on startup');
        ACEILContour.setSnap(false);
        for(const angle of [0,2,10,25,35,45,60,75,88,90,-30,145,220]){
          pts=[]; lengths=[]; realPts=[]; closed=false; circleMode=false;
          lightMode=null; diagonalMode=false;
          viewScale=1; viewOffsetX=0; viewOffsetY=0;
          const a={x:375,y:375};
          const rad=angle*Math.PI/180;
          const b={x:a.x+180*Math.cos(rad),y:a.y+180*Math.sin(rad)};
          function tap(p,id){
            const r=cv.getBoundingClientRect();
            const clientX=r.left+p.x*r.width/ACEILCanvas.width(cv);
            const clientY=r.top+p.y*r.height/ACEILCanvas.height(cv);
            if(mobile){
              const t=new Touch({identifier:id,target:cv,clientX,clientY});
              cv.dispatchEvent(new TouchEvent('touchstart',{touches:[t],targetTouches:[t],changedTouches:[t],bubbles:true,cancelable:true}));
              cv.dispatchEvent(new TouchEvent('touchend',{touches:[],targetTouches:[],changedTouches:[t],bubbles:true,cancelable:true}));
            }else{
              cv.dispatchEvent(new MouseEvent('click',{clientX,clientY,bubbles:true,cancelable:true}));
            }
          }
          tap(a,angle*2+500);tap(b,angle*2+501);
          const p=pts[0],q=pts[1];
          results.push({angle,count:pts.length,endpointError:q?Math.hypot(q.x-b.x,q.y-b.y):null,
            length:p&&q?Math.hypot(q.x-p.x,q.y-p.y):null,
            actualAngle:p&&q?Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI:null});
        }
        return results;
      },width===390);
      // MouseEvent clientX/clientY are integer CSS pixels in Chromium.
      // Touch supports fractional coordinates. Bound desktop tolerance by
      // the actual logical canvas units per CSS pixel, not an arbitrary angle.
      const tolerance=width===390?0.01:await page.evaluate(()=>{
        const r=cv.getBoundingClientRect();
        return Math.hypot(ACEILCanvas.width(cv)/r.width,ACEILCanvas.height(cv)/r.height)+0.01;
      });
      for(const segment of sketch){
        assert.equal(segment.count,2,'two vertices at '+segment.angle+'°');
        assert(segment.endpointError!==null&&segment.endpointError<tolerance,'exact endpoint: '+JSON.stringify(segment));
        assert(Math.abs(segment.length-180)<2*tolerance,'preserve segment length: '+JSON.stringify(segment));
      }
      console.log('FREE_ANGLE_SKETCH '+JSON.stringify({width,segments:sketch}));
      const smart=await page.evaluate(mobile=>{
        ACEILContour.setSnap(true);
        const results=[];
        for(const a of [2,6,10,25,44,46,84,88,90,-30,145,220]){
          pts=[];lengths=[];realPts=[];closed=false;circleMode=false;viewScale=1;viewOffsetX=0;viewOffsetY=0;
          const rad=a*Math.PI/180,x=375+180*Math.cos(rad),y=375+180*Math.sin(rad);
          const r=cv.getBoundingClientRect();
          function tap(x,y,id){
            const clientX=r.left+x*r.width/ACEILCanvas.width(cv),clientY=r.top+y*r.height/ACEILCanvas.height(cv);
            if(mobile){
              const t=new Touch({identifier:id,target:cv,clientX,clientY});
              cv.dispatchEvent(new TouchEvent('touchstart',{touches:[t],targetTouches:[t],changedTouches:[t],bubbles:true,cancelable:true}));
              cv.dispatchEvent(new TouchEvent('touchend',{touches:[],targetTouches:[],changedTouches:[t],bubbles:true,cancelable:true}));
            }else cv.dispatchEvent(new MouseEvent('click',{clientX,clientY,bubbles:true,cancelable:true}));
          }
          tap(375,375,901);tap(x,y,902);
          const p=pts[0],q=pts[1];results.push({a,count:pts.length,dx:q&&p?q.x-p.x:null,dy:q&&p?q.y-p.y:null});
        }
        return results;
      },width===390);
      for(const row of smart){
        assert.equal(row.count,2);
        const rad=row.a*Math.PI/180,x=180*Math.cos(rad),y=180*Math.sin(rad);
        assert((row.dx===0)!==(row.dy===0),'strict orthogonal edge: '+JSON.stringify(row));
        // The projection preserves the dominant coordinate, not radial length.
        // Near 45 degrees integer mouse coordinates can choose either axis.
        const horizontal=Math.abs(row.dx-x)<2*tolerance&&row.dy===0;
        const vertical=Math.abs(row.dy-y)<2*tolerance&&row.dx===0;
        assert(horizontal||vertical,'dominant coordinate projection: '+JSON.stringify(row));
        if(Math.abs(Math.abs(x)-Math.abs(y))>4*tolerance)
          assert(Math.abs(x)>Math.abs(y)?horizontal:vertical,'nearest axis: '+JSON.stringify(row));
      }
      console.log('ORTHOGONAL_AXIS_SKETCH '+JSON.stringify({width,segments:smart}));
      assert.equal(errors.length,0,'canvas input errors: '+errors.join(' | '));
      await page.close();
    }
  }finally{await browser.close();}
})().catch(err=>{console.error('FAIL startup browser:',err);process.exitCode=1;});
