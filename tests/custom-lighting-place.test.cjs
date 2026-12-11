// Browser test for Stage A placement: tap to place, rail binding, replace one / all,
// temperature switch, persistence without base64, and the 3D snapshot.
// Every page error and unhandled rejection fails the test (no filtering by module).
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {open,reveal}=require('./browser-review.cjs');

function png(page,fn){return page.evaluate(fn).then(d=>Buffer.from(d.split(',')[1],'base64'))}

async function withFlow(browser,width,body){
  const {page,errors}=await open(browser,width,1,undefined,async p=>{
    await p.addInitScript(()=>{
      window.__rejections=[];
      window.addEventListener('unhandledrejection',e=>window.__rejections.push(String(e.reason&&e.reason.message||e.reason)));
    });
  });
  await reveal(page);
  try{await body(page)}finally{
    const rej=await page.evaluate(()=>window.__rejections);
    assert.deepEqual(rej,[],'no unhandled promise rejections');
    assert.deepEqual(errors,[],'no page errors');
    await page.close();
  }
}

/* Creates a library item through the real card UI. */
async function addLibraryItem(page,{name,type,w,h,pendant}){
  await page.evaluate(()=>window.openRmLightStart&&window.openRmLightStart());
  await page.locator('[data-custom-light="1"]').waitFor({timeout:5000});
  await page.locator('[data-custom-light="1"]').click();
  await page.locator('#aceilCustomLightCard.open .cl-modal').waitFor();
  const img=await png(page,()=>{const c=document.createElement('canvas');c.width=60;c.height=40;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,60,40);x.fillStyle='#c00';x.fillRect(20,10,20,20);return c.toDataURL('image/png')});
  await page.locator('#clFile').setInputFiles({name:name+'.png',mimeType:'image/png',buffer:img});
  await page.locator('#clPreview').waitFor();
  await page.locator('[data-f="name"]').fill(name);
  await page.locator('[data-f="type"]').selectOption(type);
  await page.locator('[data-f="widthMm"]').fill(String(w));
  await page.locator('[data-f="heightMm"]').fill(String(h));
  if(pendant){await page.locator('.cl-more summary').click();await page.locator('[data-f="pendantHeightMm"]').fill(String(pendant))}
  await page.locator('[data-act="save"]').click();
  await page.waitForFunction(n=>window.ACEILCustomLightLibrary.list().some(i=>i.name===n),name,{timeout:5000});
  return page.evaluate(n=>window.ACEILCustomLightLibrary.list().find(i=>i.name===n).id,name);
}

/* Taps are relative to the canvas box, so they land on the drawing at any width. */
async function tapCanvas(page,fx,fy){
  const box=await page.locator('#cv').boundingBox();
  await page.mouse.click(box.x+box.width*fx,box.y+box.height*fy);
}

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
 try{
  for(const width of [390,1440]){

   // 1. place a pendant by tap; it is a mark with a custom record, saved, and drawn
   await withFlow(browser,width,async page=>{
     const id=await addLibraryItem(page,{name:'Підвіс А',type:'pendant',w:400,h:300,pendant:900});
     await page.evaluate(()=>window.ACEILCustomLightPlace.openLibrary());
     await page.locator('[data-pick]').first().click();
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightPlace.isPlacing()),true,'placing mode on');
     await tapCanvas(page,0.5,0.5);
     await page.waitForTimeout(200);
     const marks=await page.evaluate(()=>lightMarks.filter(m=>m.custom));
     assert.equal(marks.length,1,'one placed custom mark');
     assert.equal(marks[0].custom.libraryId,id);
     assert.equal(marks[0].custom.kind,'pendant');
     assert.equal(marks[0].type,'spot','legacy type keeps counting working');
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightPlace.isPlacing()),false,'placing mode ends after one tap');
     const stored=await page.evaluate(()=>localStorage.getItem('ceiling_v18')||'');
     assert.ok(stored.includes('"custom"'),'mark is saved');
     assert.equal(stored.includes('data:image'),false,'no base64 photo in project storage');
     // 3D bridge sees the custom record
     const snap=await page.evaluate(()=>window.ACEILRoom3D&&window.ACEILRoom3D.snapshot(_currentDraftState(),[]));
     assert.ok(snap&&snap.lightMarks.some(m=>m.custom&&m.custom.kind==='pendant'),'3D snapshot carries the custom fixture');
   });

   // 2. rail-mounted item needs a rail nearby; with a matching rail it binds to that rail
   await withFlow(browser,width,async page=>{
     const id=await addLibraryItem(page,{name:'Трек',type:'track_std',w:60,h:90});
     await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),id);
     /* no rail: placement refused, nothing added */
     await tapCanvas(page,0.5,0.5);
     await page.waitForTimeout(150);
     assert.equal(await page.evaluate(()=>lightMarks.filter(m=>m.custom).length),0,'no rail: no fixture');
     /* add a standard track element next to the tap point */
     const rail=await page.evaluate(()=>{
       const box=document.getElementById('cv').getBoundingClientRect();
       const pt=window.ACEILCustomLightPlace.drawingPoint(box.left+box.width*0.5,box.top+box.height*0.5);
       const el={id:'rail-std-1',type:'linearElement',elementType:'recessedTrack',shape:'free',centerCanvasPx:{x:pt.x+10,y:pt.y},baseIndex:0,center:{x:0,y:0},rotation:0};
       linearElements.push(el);return el.id;
     });
     await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),id);
     await tapCanvas(page,0.5,0.5);
     await page.waitForTimeout(150);
     const track=await page.evaluate(()=>lightMarks.find(m=>m.custom&&m.custom.kind==='track_std'));
     assert.ok(track,'placed on the standard rail');
     assert.equal(track.railId,rail,'bound to that rail');
     /* a magnetic item on the standard rail is refused */
     const magId=await addLibraryItem(page,{name:'Магніт',type:'magnetic_spot',w:50,h:50});
     await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),magId);
     await tapCanvas(page,0.5,0.5);
     await page.waitForTimeout(150);
     assert.equal(await page.evaluate(()=>lightMarks.filter(m=>m.custom&&m.custom.kind==='magnetic_spot').length),0,'magnetic spot refused on standard rail');
   });

   // 3. replace one, replace all of a group, keep coordinates; temperature switch
   await withFlow(browser,width,async page=>{
     const a=await addLibraryItem(page,{name:'Ориг',type:'recessed',w:90,h:60});
     const b=await addLibraryItem(page,{name:'Нова',type:'surface',w:120,h:80});
     await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),a);
     await tapCanvas(page,0.3,0.4);
     await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),a);
     await tapCanvas(page,0.7,0.4);
     await page.waitForTimeout(150);
     const before=await page.evaluate(()=>lightMarks.filter(m=>m.custom).map(m=>({id:m.id,x:m.x,y:m.y,bi:m.baseIndex,cx:m.coordX,cy:m.coordY})));
     assert.equal(before.length,2);
     /* select the first and replace it through the panel */
     await page.evaluate(id=>{selectedLightId=id;window.selectedLightId=id;window.ACEILCustomLightPlace.refreshPanel()},before[0].id);
     await page.waitForFunction(()=>document.querySelector('#clPanel.open'),null,{timeout:2000});
     await page.locator('#clPanel [data-p="replace"]').click();
     await page.locator('#clLibrary.open').waitFor();
     await page.locator('#clLibrary [data-pick="'+b+'"]').click();
     await page.waitForFunction(([id,lib])=>{const m=lightMarks.find(x=>x.id===id);return !!(m&&m.custom&&m.custom.libraryId===lib)},[before[0].id,b],{timeout:3000});
     const one=await page.evaluate(id=>lightMarks.find(m=>m.id===id),before[0].id);
     assert.equal(one.custom.libraryId,b,'library item swapped: '+JSON.stringify({one:one.custom,b}));
     assert.deepEqual([one.x,one.y,one.baseIndex,one.coordX,one.coordY],[before[0].x,before[0].y,before[0].bi,before[0].cx,before[0].cy],'coordinates unchanged');
     /* replace all of the old group (recessed) with the new product */
     await page.evaluate(id=>{selectedLightId=id;window.selectedLightId=id;window.ACEILCustomLightPlace.refreshPanel()},before[1].id);
     await page.waitForFunction(()=>document.querySelector('#clPanel.open'),null,{timeout:2000});
     await page.locator('#clPanel [data-p="replaceAll"]').click();
     await page.locator('#clLibrary [data-pick="'+b+'"]').click();
     await page.waitForFunction(b=>lightMarks.filter(m=>m.custom).every(m=>m.custom.libraryId===b),b,{timeout:3000});
     const kinds=await page.evaluate(()=>lightMarks.filter(m=>m.custom).map(m=>m.custom.libraryId));
     assert.deepEqual(kinds,[b,b],'both marks of the group replaced');
     /* temperature switch cycles 3000 -> 4000 -> 6500 and is saved */
     await page.evaluate(id=>{selectedLightId=id;window.selectedLightId=id;window.ACEILCustomLightPlace.refreshPanel()},before[0].id);
     await page.waitForFunction(()=>document.querySelector('#clPanel.open'),null,{timeout:2000});
     await page.locator('#clPanel [data-p="temp"]').click();
     await page.waitForFunction(id=>lightMarks.find(m=>m.id===id).custom.kelvin===3000,before[0].id,{timeout:3000});
     await page.locator('#clPanel [data-p="temp"]').click();
     await page.waitForFunction(id=>lightMarks.find(m=>m.id===id).custom.kelvin===4000,before[0].id,{timeout:3000});
     await page.locator('#clPanel [data-p="temp"]').click();
     await page.locator('#clPanel [data-p="temp"]').click();
     assert.equal(await page.evaluate(id=>lightMarks.find(m=>m.id===id).custom.kelvin,before[0].id),3000,'cycle wraps');
     assert.ok((await page.evaluate(()=>localStorage.getItem('ceiling_v18')||'')).includes('"kelvin":3000'),'temperature saved');
   });

   // 4. every type from the brief can be saved and placed (not only chandeliers)
   await withFlow(browser,width,async page=>{
     const types=['chandelier','pendant','surface','recessed','double_spot','wall','magnetic_linear','magnetic_grille'];
     for(const t of types){
       const id=await addLibraryItem(page,{name:'T '+t,type:t,w:150,h:100});
       await page.evaluate(id=>window.ACEILCustomLightPlace.startPlacement(id),id);
       await tapCanvas(page,0.15+0.09*types.indexOf(t),0.7);
       await page.waitForTimeout(120);
     }
     const kinds=await page.evaluate(()=>lightMarks.filter(m=>m.custom).map(m=>m.custom.kind));
     const freeTypes=['chandelier','pendant','surface','recessed','double_spot','wall'];
     assert.deepEqual([...kinds].sort(),[...freeTypes].sort(),'free-standing types placed; magnetic types without a rail refused');
   });
  }
  console.log('custom-lighting-place OK');
 } finally{
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
