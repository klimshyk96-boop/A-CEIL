// Scene-level check for custom fixtures: every brief type through makeRoom,
// both light modes, shadow and floating profiles. Geometry must stay finite.
import assert from 'node:assert/strict';
import {roomModel,demo} from './model.mjs';
import {makeRoom,railAngleAt} from './room-scene.mjs';

const types=['chandelier','pendant','surface','recessed','double_spot','track_std','track_magnetic','wall','magnetic_linear','magnetic_grille','magnetic_spot'];
const d=demo();
const base=structuredClone(d);
// inside the demo room (x,y in drawing px); the room spans roughly 0..520 x 0..440 in model units
const spots=[[120,120],[260,120],[400,120],[120,300],[260,300],[400,300],[200,220],[330,220],[70,380],[450,380],[260,380]];
types.forEach((t,i)=>{
  base.lightMarks.push({id:'c'+i,type:'spot',x:spots[i][0],y:spots[i][1],baseIndex:0,custom:{kind:t,name:t,widthMm:t==='chandelier'?600:300,heightMm:t==='chandelier'?350:120,pendantHeightMm:t==='pendant'||t==='chandelier'?900:0,kelvin:[3000,4000,6500][i%3],photoUrl:null}});
});
const model=roomModel(base);
const custom=model.lights.filter(l=>l.kind==='custom');
assert.ok(custom.length>=8,'most custom fixtures land inside the room: '+custom.length);
const opts={height:2.7,film:'#f5f3ed',wall:'#ddd7cd',floor:'wood',finish:'matte',kelvin:'neutral',quality:'mobile',insert:'white'};
for(const profile of ['shadow','floating'])for(const lightMode of ['ambient','both','lamps']){
  const x=makeRoom(model,{...opts,profile,lightMode});
  let sprites=0,cords=0;
  x.group.traverse(o=>{
    if(o.name==='custom-fixture')sprites++;
    if(o.name==='custom-cord')cords++;
    if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),'finite geometry');
  });
  assert.equal(sprites,custom.length,profile+'/'+lightMode+': one sprite per custom fixture');
  assert.equal(cords,custom.filter(l=>l.custom.kind==='pendant'||l.custom.kind==='chandelier').length,'cords only for hanging fixtures');
  assert.ok(!x.warnings?.some(w=>/Невідомі точкові/.test(w)),'custom fixtures are not reported as unknown');
}
// railAngleAt: nearest straight segment within 12 cm gives its direction, otherwise null
assert.equal(railAngleAt([{a:{x:0,z:0},b:{x:1,z:0}}],0.5,0.05),0,'horizontal rail: angle 0');
assert.ok(Math.abs(railAngleAt([{a:{x:0,z:0},b:{x:0,z:1}}],0.05,0.5)-Math.PI/2)<1e-9,'rail along z: angle pi/2');
assert.equal(railAngleAt([{a:{x:0,z:0},b:{x:1,z:0}}],0.5,0.5),null,'too far from the rail: no angle');

// magnetic linear on a magnetic track: the card follows the track's own direction
const railed=structuredClone(d);
railed.linearElements=[{elementType:'magneticTrack',shape:'line',segments:[300],center:{x:260,y:120},baseIndex:0,rotation:30,profileWidth:35,trackFixtureCount:3,color:'black'}];
railed.lightMarks=[{id:'L1',type:'spot',x:260,y:120,coordX:260,coordY:120,baseIndex:0,custom:{kind:'magnetic_linear',name:'Лінійка',widthMm:40,heightMm:40,lengthMm:900,kelvin:4000}}];
const rm=roomModel(railed);
const track=rm.lines.find(l=>l.kind==='magneticTrack');
assert.ok(track&&track.points.length>=2,'magnetic track reached the model');
assert.ok(Math.abs(track.points[1].z-track.points[0].z)>1e-3,'track is tilted, so the check below is not trivial');
const ta=Math.atan2(track.points[1].z-track.points[0].z,track.points[1].x-track.points[0].x);
const rx=makeRoom(rm,{...opts,profile:'shadow',lightMode:'both'});
let holder=null;rx.group.traverse(o=>{if(o.children&&o.children.some(c=>c.name==='custom-fixture'))holder=o;});
assert.ok(holder,'rail card present');
assert.ok(Math.abs(Math.sin(holder.rotation.y+ta))<1e-6,'card direction equals the track direction');
assert.ok(!rx.warnings.some(w=>/поза прямим/.test(w)),'no off-rail warning for a card on the track');

// per-fixture temperature reaches the spot lights: 3000 K fixtures add warm spots while the room is 4000 K
const one=structuredClone(d);one.lightMarks.push({id:'w',type:'spot',x:120,y:120,baseIndex:0,custom:{kind:'chandelier',widthMm:600,heightMm:350,pendantHeightMm:900,kelvin:3000}});
const lit=makeRoom(roomModel(one),{...opts,quality:'high',profile:'shadow',lightMode:'both'});
let warmSpots=0;
lit.group.traverse(o=>{if(o.isSpotLight&&o.color.getHex()===0xffb978)warmSpots++;});
assert.ok(warmSpots>=1,'a 3000 K custom fixture adds a warm spot light: '+warmSpots);
// same placement at 4000 K (room colour): no warm spot
const cool=structuredClone(one);cool.lightMarks[cool.lightMarks.length-1].custom.kelvin=null;
let coolWarm=0;makeRoom(roomModel(cool),{...opts,quality:'high',profile:'shadow',lightMode:'both'}).group.traverse(o=>{if(o.isSpotLight&&o.color.getHex()===0xffb978)coolWarm++;});
assert.equal(coolWarm,0,'without its own temperature the fixture follows the room');

// glow follows the room lighting and the shared brightness control
const glowOf=room=>{let n=0;room.group.traverse(o=>{if(o.name==='custom-glow')n++;});return n;};
const glowMat=room=>{let m=null;room.group.traverse(o=>{if(o.name==='custom-glow')m=o.material;});return m;};
const ambientOnly=makeRoom(roomModel(one),{...opts,quality:'high',profile:'shadow',lightMode:'ambient'});
assert.equal(glowOf(ambientOnly),0,'lights off: no glow is drawn');
const lamp=makeRoom(roomModel(one),{...opts,quality:'high',profile:'shadow',lightMode:'both',lightIntensity:100});
assert.equal(glowOf(lamp),1,'lights on: glow drawn');
const gm=glowMat(lamp);
assert.ok(Math.abs(gm.opacity-0.35)<1e-9,'full brightness: base glow opacity');
lamp.setBrightness(0);
assert.equal(gm.opacity,0,'brightness 0: glow goes dark with the room');
lamp.setBrightness(50);
assert.ok(Math.abs(gm.opacity-0.175)<1e-9,'brightness 50%: glow halves');
lamp.setBrightness(100);
assert.ok(Math.abs(gm.opacity-0.35)<1e-9,'brightness restored');

console.log('custom scene PASS: all brief types, both light modes, sprites and cords, rail angle, per-fixture spot colour, glow follows lights and brightness');
