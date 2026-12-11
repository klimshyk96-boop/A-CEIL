// Stage A of the custom lighting task: pure logic, no browser needed.
const assert=require('node:assert/strict');
require('../js/rooms/240-aceil-custom-lighting-core.js');
const C=globalThis.ACEILCustomLightingCore;
assert.ok(C,'core module loads');

// ---- validation: required fields and ranges ----
const base={name:'Люстра Ла Манш',type:'chandelier',photoId:'ph1',widthMm:'600',heightMm:'350'};
let r=C.validateCard(base);
assert.equal(r.ok,true,JSON.stringify(r.errors));
assert.equal(r.value.widthMm,600);
assert.equal(r.value.heightMm,350);

assert.equal(C.validateCard({...base,name:'  '}).errors.name,'required');
assert.equal(C.validateCard({...base,type:'lamp'}).errors.type,'required');
assert.equal(C.validateCard({...base,photoId:null}).errors.photo,'required');
assert.equal(C.validateCard({...base,widthMm:''}).errors.widthMm,'range');
assert.equal(C.validateCard({...base,heightMm:'0'}).errors.heightMm,'range');
assert.equal(C.validateCard({...base,widthMm:'6000'}).errors.widthMm,'range');

// decimal comma accepted; non-numeric rejected
assert.equal(C.parseMm('600,5'),600.5);
assert.ok(Number.isNaN(C.parseMm('600mm')));

// optional fields are checked only when filled
r=C.validateCard({...base,kelvin:'5000'});
assert.equal(r.errors.kelvin,'range');
assert.equal(C.validateCard({...base,kelvin:'4000'}).ok,true);
assert.equal(C.validateCard({...base,beamAngle:'200'}).errors.beamAngle,'range');
assert.equal(C.validateCard({...base,price:'-1'}).errors.price,'range');
assert.equal(C.validateCard({...base,url:'javascript:alert(1)'}).errors.url,'url');
assert.equal(C.validateCard({...base,url:'https://shop.example/item'}).ok,true);
assert.equal(C.validateCard({...base,lengthMm:''}).ok,true,'empty optional is fine');

// all eight types from the task are present
assert.deepEqual(C.TYPES.map(t=>t.id),['chandelier','pendant','surface','recessed','double_spot','track_std','track_magnetic','wall']);

// ---- crop ----
assert.deepEqual(C.cropRect(100,50,{left:0,top:0,right:0,bottom:0}),{x:0,y:0,w:100,h:50});
assert.deepEqual(C.cropRect(100,50,{left:10,top:20,right:10,bottom:30}),{x:10,y:10,w:80,h:25});
const extreme=C.cropRect(100,50,{left:60,top:0,right:60,bottom:0});
assert.ok(extreme.w>=1 && extreme.x+extreme.w<=100,'crop never leaves the image');

// ---- scale ----
assert.equal(C.fitScale(800,600,1024),1,'never upscale');
assert.equal(C.fitScale(4000,3000,1024),1024/4000);

// ---- background removal on synthetic RGBA ----
function canvasBuf(w,h,fill){const a=new Uint8ClampedArray(w*h*4);for(let p=0;p<w*h;p++){a.set(fill(p%w,Math.floor(p/w)),p*4)}return a}
const W=10,H=10;
// white background, red 4x4 block in the middle, one white pixel enclosed by the red block
const img=canvasBuf(W,H,(x,y)=>{
  if(x>=3&&x<=6&&y>=3&&y<=6){ if(x===4&&y===4)return[255,255,255,255]; return[200,0,0,255]; }
  return[255,255,255,255];
});
const out=C.removeUniformBackground(img,W,H,{tolerance:30});
assert.equal(out.removed,100-16,'border-connected white removed, red block kept');
assert.equal(out.data[(0*W+0)*4+3],0,'corner transparent');
assert.equal(out.data[(5*W+5)*4+3],255,'red block pixel stays opaque');
assert.equal(out.data[(4*W+4)*4+3],255,'enclosed white pixel inside the fixture is kept');
assert.equal(out.warning,null,'single-tone background gives no warning');
// input buffer is not mutated
assert.equal(img[3],255,'source unchanged');

// noisy background -> warning instead of a confident cut-out
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%256};
const noisy=canvasBuf(20,20,()=>[rnd(),rnd(),rnd(),255]);
const nout=C.removeUniformBackground(noisy,20,20,{tolerance:20});
assert.equal(nout.warning,'complex_background');

// ---- bbox + mm per pixel ----
const bb=C.opaqueBBox(out.data,W,H);
assert.deepEqual(bb,{x:3,y:3,w:4,h:4});
assert.equal(C.opaqueBBox(new Uint8ClampedArray(16),2,2),null);
assert.equal(C.mmPerPixel(600,{x:0,y:0,w:300,h:150}),2,'600 mm over 300 px = 2 mm/px');
assert.equal(C.mmPerPixel(600,null),null);

console.log('custom-lighting-core OK');
