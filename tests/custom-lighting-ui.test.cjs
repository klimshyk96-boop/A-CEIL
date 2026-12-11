// Browser smoke test for Stage A: button in the lighting menu, card, photo to library.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {open,reveal}=require('./browser-review.cjs');

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
 try{
  for(const width of [390,1440]){
   const {page,errors}=await open(browser,width);await reveal(page);
   await page.evaluate(()=>{window.openRmLightStart&&window.openRmLightStart()});
   await page.locator('[data-custom-light="1"]').waitFor({timeout:5000});
   assert.equal(await page.locator('[data-custom-light="1"]').count(),1,'button added once');
   await page.locator('[data-custom-light="1"]').click();
   await page.locator('#aceilCustomLightCard.open .cl-modal').waitFor();

   // empty save shows an error and saves nothing
   await page.locator('[data-act="save"]').click();
   assert.match(await page.locator('#clErr').textContent(),/назву/);
   assert.equal(await page.evaluate(()=>window.ACEILCustomLightLibrary.list().length),0);

   // photo: a 60x40 white image with a red 20x20 block in the middle
   const png=await page.evaluate(()=>{
     const c=document.createElement('canvas');c.width=60;c.height=40;const x=c.getContext('2d');
     x.fillStyle='#fff';x.fillRect(0,0,60,40);x.fillStyle='#c00';x.fillRect(20,10,20,20);
     return c.toDataURL('image/png').split(',')[1];
   });
   await page.locator('#clFile').setInputFiles({name:'lustra.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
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
   assert.ok(item,'saved to in-memory library');
   assert.equal(item.name,'Люстра тест');
   assert.equal(item.type,'pendant','default type is pendant');
   assert.equal(item.widthMm,600);
   assert.ok(item.photoUrl.startsWith('blob:'),'photo stored as blob URL, not base64');
   assert.ok(item.mmPerPixel>0,'mm per pixel computed');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ceiling_v18')===null||!localStorage.getItem('ceiling_v18').includes('data:image')),true,'no base64 photo in project storage');

   const mine=errors.filter(m=>/custom|aceilCustom|cl-|clFile|clPreview|removeUniform|ACEILCustomLighting/i.test(m));
   assert.deepEqual(mine,[],'no errors from custom lighting modules');
   await page.close();
  }
  console.log('custom-lighting-ui OK');
 } finally{
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
