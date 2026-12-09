'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {open}=require('./browser-review.cjs');
(async()=>{
 const browser=await chromium.launch({headless:true,
  executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
 try{
  const requests=[];
  const {page,errors,missing}=await open(browser,390,1,undefined,async p=>{
    p.on('request',req=>requests.push(new URL(req.url()).pathname));
  });
  const heavy='/js/admin/166-aceil-admin.js';
  const initial=await page.evaluate(()=>({
    facade:!!window.A_CEIL_Admin,
    support:!!window.A_CEIL_Support,
    tel:window.A_CEIL_Support.link('phone','+380 67 000 00 00'),
    scripts:document.querySelectorAll('script[src]').length,
    editor:typeof window.draw,
    projects:typeof window.renderProjects
  }));
  assert.equal(initial.facade,true);
  assert.equal(initial.support,true);
  assert.equal(initial.tel,'tel:+380670000000');
  assert.equal(initial.editor,'function');
  assert.equal(initial.projects,'function');
  assert.equal(initial.scripts,require('../scripts/runtime-order.json').length);
  assert.equal(requests.filter(p=>p===heavy).length,0,'full admin should not block startup');
  // Simulate a signed-in non-owner without using real credentials or cloud.
  // The old #121 facade downloaded full admin for EVERY user here.
  const regular=await page.evaluate(async()=>{
    _sbUser={id:'synthetic-regular',email:'regular@example.test'};
    window._sbUser=_sbUser;
    _sb={rpc:async()=>({data:[],error:null})};
    return window.A_CEIL_Admin.refreshOwner(_sbUser);
  });
  assert.equal(regular,false);
  assert.equal(requests.filter(p=>p===heavy).length,0,
    'signed-in non-owner must not download admin code');
  const owner=await page.evaluate(async()=>{
    _sbUser={id:'synthetic-owner',email:'owner@example.test'};
    window._sbUser=_sbUser;
    _sb={rpc:async(name)=>({data:name==='admin_list_users'?
      [{user_id:'synthetic-owner',app_role:'owner',is_active:true}]:[],error:null})};
    return window.A_CEIL_Admin.refreshOwner(_sbUser);
  });
  assert.equal(owner,true,'protected RPC grants owner UI');
  assert.equal(requests.filter(p=>p===heavy).length,0,
    'even owner should not download full module until opening admin');
  const ownerControl=await page.evaluate(()=>
    !!document.getElementById('A_CEIL_OwnerAdminButton'));
  assert.equal(ownerControl,true,'owner must retain admin launch button');
  // Reset synthetic session so the support-only flow remains isolated.
  await page.evaluate(()=>{_sbUser=null;window._sbUser=null;});
  await page.evaluate(()=>window.A_CEIL_Support.open());
  await page.waitForFunction(()=>!!document.getElementById('aceilSupportModal'),{timeout:5000});
  assert.equal(requests.filter(p=>p===heavy).length,1,'support loads the original module once');
  const after=await page.evaluate(()=>({
    modal:!!document.getElementById('aceilSupportModal'),
    adminOpen:typeof window.A_CEIL_Admin.open,
    supportLink:window.A_CEIL_Support.link('telegram','@support_user')
  }));
  assert.equal(after.modal,true);
  assert.equal(after.adminOpen,'function');
  assert.equal(after.supportLink,'https://t.me/support_user');
  assert.equal(requests.filter(p=>p==='/js/admin/ai-scan-lab.js').length,0,'AI Scan is not loaded by support');
  assert.equal(await page.locator('button[onclick*="openAiScan"]').count(),0,'retired photo scan menu must not be exposed');
  // Verify lazy loading in the real application, with no user and no paid request.
  await page.evaluate(async()=>{window.A_CEIL_Support.close();await A_CEIL_Admin.openAiScan()});
  assert.equal(requests.filter(p=>p==='/js/admin/ai-scan-lab.js').length,0,'retired loader must not fetch the experiment');
  assert.equal(await page.locator('#aceilAiScanLab').count(),0,'signed-out user cannot open lab');
  // Isolate the lab's actual DOM, click handlers and transport from the unrelated
  // full-app session timers. Production auth is unchanged; server auth is tested separately.
  const scanPage=await browser.newPage({viewport:{width:390,height:844}});
  const scanErrors=[];scanPage.on('pageerror',e=>scanErrors.push(e.message));
  await scanPage.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
  await scanPage.goto('http://aceil.test/ai-scan-fixture');
  await scanPage.evaluate(async()=>{
    window._sbUser={id:'synthetic-owner'};
    window.__aiCalls=[];
    window.__aiModes=[];window.__aiJobs={};window.__longCalls=[];
    window._sb={auth:{getSession:async()=>({data:{session:{access_token:'synthetic-token'}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{id:"synthetic-owner",app_role:"owner",is_active:true,approval_status:"approved"},error:null})})})}),rpc:async(name)=>({data:name==="aceil_demo_session"?{mode:"full"}:name==="get_my_access"?[{app_role:"owner",is_active:true,can_edit_catalog:true}]:[],error:null}),functions:{invoke:async(name,{body})=>{
      __aiCalls.push(body.action);
      if(body.action==='status')return {data:{configured:true,provider:'api.scopto.xyz',models:['claude-opus-5-5'],limits:{scan:3000,ping:256,probe:512,extended:16000}},error:null};
      if(body.action==='ping')return {data:{ok:true,answer:'OK',output_limit:256},error:null};
      if(body.action==='scan_start'){
        __aiModes.push({mode:body.mode,image:body.image.startsWith('data:image/jpeg;base64,'),low_effort:body.low_effort,extended:body.extended});
        __aiJobs[body.job_id]={mode:body.mode,extended:body.extended};
        return {data:{state:'running',job_id:body.job_id},error:null};
      }
      if(body.action!=='job_status')throw Error('Unexpected action');
      const base={ok:true,model_requested:'claude-opus-5-5',model_reported:'test',usage:{total_tokens:123}};
      const result=__aiJobs[body.job_id]?.mode==='floorplan'?{...base,mode:'floorplan',result:{kind:'floorplan',rooms:[{name:'Кухня',points:[[0,0],[200,0],[200,100],[0,100]],lengths_cm:[null,100,null,100],printed_area_m2:null}],notes:[]},metrics:{known_edges:2,total_edges:4}}:__aiJobs[body.job_id]?.mode==='probe'?{...base,answer:'75.8',output_limit:512}:{...base,output_limit:__aiJobs[body.job_id]?.extended?16000:3000,result:{walls:['east','south','west','north'].map(direction=>({direction,length_cm:100,raw:'100',doubtful:false,alternatives_cm:[]})),diagonals:[],notes:[]},metrics:{perimeter_cm:400,closure:{error_cm:0}}};
      return {data:{state:'done',result},error:null};
    }}};
    const invoke=window._sb.functions.invoke;
    window.fetch=async(url,options)=>{
      if(url!=='/api/ai-scan-long')throw Error('Unexpected network');
      if(options.headers.Authorization!=='Bearer synthetic-token')throw Error('Missing session token');
      const body=JSON.parse(options.body);__longCalls.push(body.action);
      if(body.action==='status')return Response.json({configured:true,runtime:'vercel',floorplan:true,models:['claude-opus-5-5'],limits:{extended:16000}});
      const r=await invoke('long',{body});return Response.json(r.data);
    };
  });
  await scanPage.addScriptTag({path:require("path").join(__dirname,"../js/admin/ai-scan-lab.js")});
  await scanPage.evaluate(()=>A_CEIL_AI_Scan.open());
  await scanPage.waitForFunction(()=>!document.querySelector('#aceilAiScanLab [data-ping]')?.disabled);
  assert.deepEqual(await scanPage.evaluate(()=>__aiCalls),['status']);
  const png=await scanPage.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=30;return c.toDataURL('image/png').split(',')[1]});
  await scanPage.locator('#aceilAiScanLab [data-file]').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await scanPage.waitForFunction(()=>!document.querySelector('#aceilAiScanLab [data-scan]')?.disabled);
  assert.deepEqual(await scanPage.evaluate(()=>__aiCalls),['status'],'choosing photo does not spend tokens');
  await scanPage.locator('#aceilAiScanLab [data-effort]').check();
  await scanPage.locator('#aceilAiScanLab [data-probe]').click();
  await scanPage.waitForFunction(()=>document.querySelector('#aceilAiScanLab [data-result]')?.textContent.includes('75.8'));
  assert.deepEqual(await scanPage.evaluate(()=>__aiCalls),['status','scan_start','job_status']);
  assert.deepEqual(await scanPage.evaluate(()=>__aiModes),[{mode:'probe',image:true,low_effort:true,extended:false}]);
  await scanPage.waitForFunction(()=>!document.querySelector('#aceilAiScanLab [data-extended]')?.disabled);
  await scanPage.locator('#aceilAiScanLab [data-extended]').check();
  await scanPage.locator('#aceilAiScanLab [data-scan]').click();
  await scanPage.waitForFunction(()=>document.querySelector('#aceilAiScanLab [data-result]')?.textContent.includes('4.000'));
  assert.deepEqual(await scanPage.evaluate(()=>__aiCalls),['status','scan_start','job_status','scan_start','job_status']);
  assert.deepEqual(await scanPage.evaluate(()=>__aiModes.map(x=>x.mode)),['probe','scan']);
  assert.equal(await scanPage.evaluate(()=>__aiModes[1].extended),true);
  assert.deepEqual(await scanPage.evaluate(()=>__longCalls),['status','scan_start','job_status']);
  assert.match(await scanPage.locator('#aceilAiScanLab [data-result]').textContent(),/738/);
  await scanPage.locator('#aceilAiScanLab [data-close]').click();
  await scanPage.evaluate(()=>A_CEIL_AI_Scan.open());
  await scanPage.waitForFunction(()=>document.querySelector('#aceilAiScanLab [data-result]')?.textContent.includes('4.000'));
  assert.deepEqual(await scanPage.evaluate(()=>__aiCalls),['status','scan_start','job_status','scan_start','job_status','status','job_status'],'reopening reads result without paid repeat');
  await scanPage.locator('#aceilAiScanLab [data-close]').click();
  await scanPage.evaluate(()=>A_CEIL_AI_Scan.open());
  await scanPage.locator('#aceilAiScanLab [data-file]').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
  await scanPage.waitForFunction(()=>!document.querySelector('#aceilAiScanLab [data-floorplan]')?.disabled);
  await scanPage.locator('#aceilAiScanLab [data-floorplan]').click();
  await scanPage.waitForFunction(()=>document.querySelector('#aceilAiScanLab [data-plan-preview] polygon'));
  assert.match(await scanPage.locator('#aceilAiScanLab [data-result]').textContent(),/Кухня/);
  assert.equal(await scanPage.evaluate(()=>__aiModes.at(-1).mode),'floorplan');
  assert.equal(await scanPage.evaluate(()=>__aiModes.at(-1).low_effort),true);
  assert.deepEqual(scanErrors,[]);
  await scanPage.close();
  assert.deepEqual(missing,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS admin lazy',JSON.stringify({initialScripts:initial.scripts,
    heavyRequestsAtBoot:0,heavyRequestsAfterSupport:1,modal:after.modal}));
  await page.close();
 }finally{await browser.close();}
})().catch(e=>{console.error('FAIL admin lazy',e);process.exitCode=1;});
