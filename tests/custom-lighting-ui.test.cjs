// Browser test for Stage A (v2): button, card, photo pipeline, async safety.
// Errors are NOT filtered by module name: every pageerror and unhandledrejection
// that happens during the flow fails the test.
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
  await page.evaluate(()=>{window.openRmLightStart&&window.openRmLightStart()});
  await page.locator('[data-custom-light="1"]').waitFor({timeout:5000});
  try{await body(page)}finally{
    const rej=await page.evaluate(()=>window.__rejections);
    assert.deepEqual(rej,[],'no unhandled promise rejections');
    assert.deepEqual(errors,[],'no page errors');
    await page.close();
  }
}

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
 try{
  for(const width of [390,1440]){

   // 1. main flow: opaque photo, mm scale from the final canvas, magnetic type available
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     await page.locator('#aceilCustomLightCard.open .cl-modal').waitFor();
     const opts=await page.locator('[data-f="type"] option').allTextContents();
     assert.ok(opts.some(t=>/Магнітний прожектор/.test(t)),'magnetic spot type in the list');
     await page.locator('[data-act="save"]').click();
     assert.match(await page.locator("#clErr").textContent(),/фото/);
     const white=await png(page,()=>{const c=document.createElement('canvas');c.width=60;c.height=40;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,60,40);x.fillStyle='#c00';x.fillRect(20,10,20,20);return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'lustra.png',mimeType:'image/png',buffer:white});
     await page.locator('#clPreview').waitFor();
     await page.locator('[data-f="name"]').fill('Люстра тест');
     await page.locator('[data-f="widthMm"]').fill('600');
     await page.locator('[data-f="heightMm"]').fill('350');
     await page.locator('.cl-more summary').click();
     await page.locator('[data-f="kelvin"]').selectOption('4000');
     await page.locator('[data-act="save"]').click();
     await page.locator('#aceilCustomLightCard.open').waitFor({state:'detached',timeout:3000}).catch(()=>{});
     assert.equal(await page.locator('#aceilCustomLightCard.open').count(),0,'card closes after save');
     const item=await page.evaluate(()=>window.ACEILCustomLightLibrary.list()[0]);
     assert.ok(item,'saved');
     assert.equal(item.type,'pendant');
     assert.ok(item.photoUrl.startsWith('blob:'),'blob URL, no base64 in the project');
     assert.ok(item.bbox&&item.bbox.w>0,'bbox kept');
     assert.ok(Math.abs(item.mmPerPixel-600/item.bbox.w)<1e-9,'mm/px taken from the final stored canvas');
     assert.equal(await page.evaluate(()=>{const v=localStorage.getItem('ceiling_v18');return !v||!v.includes('data:image')}),true,'no base64 photo in project storage');
   });

   // 2. double-save must not duplicate
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     const ok=await png(page,()=>{const c=document.createElement('canvas');c.width=30;c.height=30;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,30,30);x.fillStyle='#222';x.fillRect(8,8,14,14);return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'a.png',mimeType:'image/png',buffer:ok});
     await page.locator('#clPreview').waitFor();
     await page.locator('[data-f="name"]').fill('Двічі');
     await page.locator('[data-f="widthMm"]').fill('100');
     await page.locator('[data-f="heightMm"]').fill('100');
     await page.evaluate(()=>{const b=document.querySelector('[data-act="save"]');b.click();b.click()});
     await page.waitForTimeout(400);
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),1,'double click saves once');
   });

   // 3. closing while a photo is still decoding: nothing is saved
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     await page.locator('[data-f="name"]').fill('Закрито');
     const ok=await png(page,()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,400,300);return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'big.png',mimeType:'image/png',buffer:ok});
     await page.locator('[data-act="cancel"]').click();
     await page.waitForTimeout(400);
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),0,'late decode writes nothing');
     assert.equal(await page.locator('#aceilCustomLightCard.open').count(),0);
   });

   // 4. fully transparent result is refused, nothing saved
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     const clear=await png(page,()=>{const c=document.createElement('canvas');c.width=20;c.height=20;return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'clear.png',mimeType:'image/png',buffer:clear});
     await page.waitForTimeout(300);
     await page.locator('[data-f="name"]').fill('Прозорий');
     await page.locator('[data-f="widthMm"]').fill('100');
     await page.locator('[data-f="heightMm"]').fill('100');
     await page.locator('[data-act="save"]').click();
     assert.match(await page.locator('#clErr').textContent(),/повністю прозоре/);
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),0);
   });

   // 5. transparent PNG keeps its alpha by default (no automatic removal) and saves
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     const keep=await png(page,()=>{const c=document.createElement('canvas');c.width=40;c.height=40;const x=c.getContext('2d');x.fillStyle='rgba(200,30,30,1)';x.fillRect(10,10,20,20);return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'keep.png',mimeType:'image/png',buffer:keep});
     await page.locator('#clPreview').waitFor();
     assert.equal(await page.locator('[data-f="removeBg"]').isChecked(),false,'transparent PNG: removal off by default');
     await page.locator('[data-f="name"]').fill('Оригінал');
     await page.locator('[data-f="widthMm"]').fill('200');
     await page.locator('[data-f="heightMm"]').fill('80');
     await page.locator('[data-act="save"]').click();
     await page.waitForTimeout(300);
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),1);
   });

   // 6. regression: save encodes slowly, user closes and opens a NEW card.
   //    The old callback must not write an item nor close the new card.
   await withFlow(browser,width,async page=>{
     await page.locator('[data-custom-light="1"]').click();
     const ok=await png(page,()=>{const c=document.createElement('canvas');c.width=30;c.height=30;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,30,30);x.fillStyle='#222';x.fillRect(8,8,14,14);return c.toDataURL('image/png')});
     await page.locator('#clFile').setInputFiles({name:'a.png',mimeType:'image/png',buffer:ok});
     await page.locator('#clPreview').waitFor();
     await page.locator('[data-f="name"]').fill('Старий');
     await page.locator('[data-f="widthMm"]').fill('100');
     await page.locator('[data-f="heightMm"]').fill('100');
     const oldId=await page.evaluate(()=>{
       window.__origToBlob=window.__origToBlob||HTMLCanvasElement.prototype.toBlob;
       HTMLCanvasElement.prototype.toBlob=function(cb,t){setTimeout(()=>window.__origToBlob.call(this,cb,t),600)};
       return window.ACEILCustomLightCard.draftId();
     });
     await page.locator('[data-act="save"]').click();
     await page.evaluate(()=>{window.ACEILCustomLightCard.open()});  /* closes the old card, opens a new one */
     const newId=await page.evaluate(()=>window.ACEILCustomLightCard.draftId());
     assert.notEqual(newId,oldId,'new draft is a different object/session');
     await page.waitForTimeout(900);
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),0,'stale save wrote nothing');
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightCard.isOpen()),true,'new card still open');
     assert.equal(await page.evaluate(()=>window.ACEILCustomLightCard.draftId()),newId,'same new draft after the stale callback');
     assert.equal(await page.locator('[data-f="name"]').inputValue(),'','new card keeps its empty fields');
     await page.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=window.__origToBlob});
   });
  }
  console.log('custom-lighting-ui v2 OK');
 } finally{
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
