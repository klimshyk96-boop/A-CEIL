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
assert.deepEqual(C.TYPES.slice(0,8).map(t=>t.id),['chandelier','pendant','surface','recessed','double_spot','track_std','track_magnetic','wall']);
assert.equal(C.TYPES.length,11,'8 from the brief plus 3 magnetic types');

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

// ---- v2: transparency guard, rails, replacement, placement ----
const opaque=new Uint8ClampedArray([1,2,3,255,4,5,6,255]);
assert.equal(C.allOpaque(opaque),true);
assert.equal(C.allOpaque(new Uint8ClampedArray([1,2,3,0])),false,'transparent pixel makes it non-opaque');
assert.equal(C.hasVisiblePixels(new Uint8ClampedArray(16),2,2),false,'fully transparent is rejected');
assert.equal(C.hasVisiblePixels(new Uint8ClampedArray([0,0,0,0, 0,0,0,1]),2,1),true);

for(const t of ['magnetic_linear','magnetic_grille','magnetic_spot']){
  assert.ok(C.TYPES.some(x=>x.id===t),t+' present');
  assert.equal(C.railOf(t),'magnetic');
}
assert.equal(C.railOf('track_std'),'standard');
assert.equal(C.railOf('pendant'),null);

// editor rail element types -> rail kind
assert.equal(C.railKindOfElement('magneticTrack'),'magnetic');
assert.equal(C.railKindOfElement('recessedTrack'),'standard');
assert.equal(C.railKindOfElement('surfaceTrack'),'standard');
assert.equal(C.railKindOfElement('lightLine'),null,'a plain light line is not a rail');

const std={id:'rail-std',kind:'standard'}, mag={id:'rail-mag',kind:'magnetic'};
assert.equal(C.bindToRail({id:'a',type:'track_std'},std).railId,'rail-std');
assert.equal(C.bindToRail({id:'a',type:'track_std'},mag).error,'rail_mismatch','standard on magnetic refused');
assert.equal(C.bindToRail({id:'b',type:'magnetic_spot'},std).error,'rail_mismatch','magnetic on standard refused');
assert.equal(C.bindToRail({id:'b',type:'magnetic_spot'},mag).railId,'rail-mag');
assert.equal(C.bindToRail({id:'c',type:'pendant'},null).railId,null,'non-rail fixtures need no rail');

// placement record keeps legacy fields for counting and reports
const libRec={id:'lib1',type:'recessed',name:'Точка 90',widthMm:90,heightMm:60,photoUrl:'blob:x',mmPerPixel:0.5};
const placed=C.makePlacement('p1',libRec,{x:120.4,y:80.6});
assert.equal(placed.id,'p1');
assert.equal(placed.type,'spot','legacy type for counting');
assert.equal(placed.custom.kind,'recessed');
assert.equal(placed.custom.libraryId,'lib1');
assert.equal(placed.x,120);assert.equal(placed.y,81);
assert.equal(C.groupKeyOf(placed),'custom:recessed');
assert.equal(C.groupKeyOf({id:'s',type:'spot'}),'spot','standard spots form their own group');
assert.equal(C.legacyTypeFor('chandelier'),'chandelier');
assert.equal(C.legacyTypeFor('double_spot'),'double_spot');

// replacement keeps position, id, base reference and temperature
const spot={id:'s1',type:'spot',x:120,y:80,baseIndex:1,coordX:12.5,coordY:40,rotation:15};
const rep=C.replaceFixture(spot,libRec,[]);
assert.equal(rep.mark.id,'s1');
assert.deepEqual([rep.mark.x,rep.mark.y,rep.mark.baseIndex,rep.mark.coordX,rep.mark.coordY,rep.mark.rotation],[120,80,1,12.5,40,15],'coordinates unchanged');
assert.equal(rep.mark.custom.libraryId,'lib1');
const warm=C.setKelvin(rep.mark,3000).mark;
const repAgain=C.replaceFixture(warm,{id:'lib2',type:'pendant',widthMm:300,heightMm:200},[]);
assert.equal(repAgain.mark.custom.kelvin,3000,'temperature survives a product swap');

// rail-mounted replacement keeps the rail only when it still matches
const railSpot={id:'r1',type:'track_std',x:50,y:50,railId:'rail-std'};
assert.equal(C.replaceFixture(railSpot,{id:'l2',type:'track_std',widthMm:60,heightMm:90},[std]).mark.railId,'rail-std');
assert.equal(C.replaceFixture(railSpot,{id:'l3',type:'magnetic_spot',widthMm:50,heightMm:50},[std]).error,'rail_mismatch');

// group replacement: all marks of one group change; positions kept; mismatches reported
const marks=[
  {id:'a',type:'spot',x:1,y:1},
  {id:'b',type:'spot',x:2,y:2},
  {id:'c',type:'track_std',x:3,y:3,railId:'rail-std'},
  {id:'d',type:'track_std',x:4,y:4,railId:'rail-std'},
  {id:'e',type:'pendant',x:5,y:5}
];
const bulk=C.replaceAllOfGroup(marks,'spot',libRec,[]);
assert.equal(bulk.count,2);
assert.deepEqual(bulk.marks.filter(m=>C.groupKeyOf(m)==='custom:recessed').map(m=>[m.x,m.y]),[[1,1],[2,2]]);
assert.equal(bulk.marks.find(m=>m.id==='e').x,5,'other groups untouched');
const bulkTrack=C.replaceAllOfGroup(marks,'track_std',{id:'lib9',type:'magnetic_spot',widthMm:50,heightMm:50},[std]);
assert.equal(bulkTrack.count,0);
assert.deepEqual(bulkTrack.skipped,['c','d'],'mismatched rails reported, not moved');

// temperature switch order
assert.equal(C.nextKelvin(3000),4000);assert.equal(C.nextKelvin(4000),6500);assert.equal(C.nextKelvin(6500),3000);
assert.equal(C.nextKelvin(null),3000,'unset starts at 3000');
assert.equal(C.setKelvin({id:'x',type:'spot'},4000).error,'not_custom');
assert.equal(C.setKelvin(placed,5000).error,'kelvin');

console.log('custom-lighting-core v2 OK');
