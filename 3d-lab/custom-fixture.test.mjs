import assert from 'node:assert/strict';
import {roomModel,demo} from './model.mjs';
import {customPose,customFixtureMesh,mountOf} from './custom-fixture.mjs';

// ---- real millimetre sizes and mount points ----
const ceiling=2.6;
const pendant={x:1,z:2,custom:{kind:'pendant',widthMm:400,heightMm:300,pendantHeightMm:900}};
let p=customPose(pendant,ceiling);
assert.equal(p.mount,'hanging');
assert.ok(Math.abs(p.w-0.4)<1e-9 && Math.abs(p.h-0.3)<1e-9,'400x300 mm is 0.4 x 0.3 m');
assert.ok(Math.abs(p.cord-0.9)<1e-9,'cord equals the requested pendant height');
assert.ok(Math.abs((p.y+p.h/2)-(ceiling-0.9))<1e-9,'top of the fixture hangs 900 mm below the ceiling');

// chandelier diameter 600 mm, height 350 mm, pendant 1000 mm (the brief's control case)
const chand=customPose({x:0,z:0,custom:{kind:'chandelier',widthMm:600,heightMm:350,pendantHeightMm:1000}},ceiling);
assert.ok(Math.abs(chand.w-0.6)<1e-9 && Math.abs(chand.h-0.35)<1e-9,'control case: 600 x 350 mm');
assert.ok(Math.abs(chand.cord-1.0)<1e-9);

// flush types sit just under the ceiling, no cord
const rec=customPose({x:0,z:0,custom:{kind:'recessed',widthMm:90,heightMm:60}},ceiling);
assert.equal(rec.mount,'flush');assert.equal(rec.cord,0);
assert.ok(rec.y<ceiling && rec.y>ceiling-0.05);
// wall fixture stays at 1.5 m or below the ceiling
const wall=customPose({x:0,z:0,custom:{kind:'wall',widthMm:200,heightMm:300}},ceiling);
assert.ok(Math.abs(wall.y-1.5)<1e-9);
assert.equal(mountOf('magnetic_spot'),'flush');assert.equal(mountOf('pendant'),'hanging');

// defaults for missing dimensions are finite and positive
const bare=customPose({x:0,z:0,custom:{kind:'surface'}},ceiling);
assert.ok(bare.w>0 && bare.h>0 && Number.isFinite(bare.y));

// mesh: sprite at real size, cord only when hanging
const meshP=customFixtureMesh(pendant,ceiling);
const sprite=meshP.group.children.find(c=>c.name==='custom-fixture');
assert.ok(Math.abs(sprite.scale.x-0.4)<1e-9 && Math.abs(sprite.scale.y-0.3)<1e-9,'sprite scaled to real mm');
assert.ok(meshP.group.children.some(c=>c.name==='custom-cord'),'pendant has a cord');
const meshR=customFixtureMesh({x:0,z:0,custom:{kind:'recessed',widthMm:90,heightMm:60}},ceiling);
assert.ok(!meshR.group.children.some(c=>c.name==='custom-cord'),'recessed has no cord');

// ---- model: a placed custom mark becomes a custom light; junk is dropped ----
const d=demo();
const base=roomModel(d).lights.length;
const withCustom=structuredClone(d);
withCustom.lightMarks.push({id:'c1',type:'spot',x:120,y:120,baseIndex:0,custom:{kind:'pendant',name:'Тест',widthMm:400,heightMm:300,pendantHeightMm:900,kelvin:4000,photoUrl:'blob:http://aceil.test/abc'}});
const mm=roomModel(withCustom);
const cl=mm.lights.filter(l=>l.kind==='custom');
assert.equal(cl.length,1,'one custom light is produced');
assert.equal(cl[0].custom.widthMm,400);assert.equal(cl[0].custom.kelvin,4000);
assert.equal(cl[0].custom.photoUrl,'blob:http://aceil.test/abc');
assert.equal(mm.lights.length,base+1,'standard lights are unchanged');

const junk=structuredClone(d);
junk.lightMarks.push({id:'c2',type:'spot',x:120,y:120,baseIndex:0,custom:{kind:'hacker',widthMm:-5,heightMm:99999,kelvin:5000,photoUrl:'https://evil.example/x.png',name:'x'.repeat(200)}});
const jm=roomModel(junk);
assert.equal(jm.lights.filter(l=>l.kind==='custom').length,0,'unknown kind falls back to standard classification');
const jmCustom=structuredClone(d);
jmCustom.lightMarks.push({id:'c3',type:'spot',x:120,y:120,baseIndex:0,custom:{kind:'surface',widthMm:-5,heightMm:99999,kelvin:5000,photoUrl:'https://evil.example/x.png',name:'x'.repeat(200)}});
const cj=roomModel(jmCustom).lights.find(l=>l.kind==='custom').custom;
assert.equal(cj.widthMm,null,'negative width dropped');assert.equal(cj.heightMm,null,'oversized height dropped');
assert.equal(cj.kelvin,null,'unknown temperature dropped');
assert.equal(cj.photoUrl,null,'non-blob photo URL dropped (no external resources)');
assert.equal(cj.name.length,80,'name capped');

console.log('custom fixture PASS: sizes, mount points, cord, sprite scale, sanitized model input');
