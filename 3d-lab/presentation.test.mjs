import assert from 'node:assert/strict';
import {renderSize,plasterTexture,wallContact,ceilingContact} from './presentation-materials.mjs';
import {roomModel,showcase} from './model.mjs';import {makeRoom} from './room-scene.mjs';
for(const [w,h,dpr] of [[390,844,3],[1920,1080,2],[4000,3000,2]]){const s=renderSize(w,h,dpr);assert.ok(s.width*s.height<=1000000);assert.ok(Math.abs(s.width/s.height-w/h)<.01);}
const tex=plasterTexture();assert.equal(tex.image.data.length,128*128*4);assert.ok(new Set(tex.image.data).size>20);tex.dispose();
assert.ok(wallContact(.01,.01,3)<wallContact(1.5,1,3));
const m=roomModel(showcase());assert.equal(m.cornices.length,1);assert.ok(m.profiles.segments.some(x=>x.id==='floating_black'));assert.ok(m.profiles.segments.some(x=>x.id==='floating_white'));
const opts={height:2.7,profile:'auto',film:'#ffffff',wall:'#dedede',floor:'wood',finish:'gloss',kelvin:'neutral',lightMode:'both',quality:'high',wallFinish:'plaster',insert:'white'};
const r=makeRoom(m,opts),ceiling=r.group.getObjectByName('ceiling-membrane');assert.equal(ceiling.material.isMeshPhysicalMaterial,true);assert.ok(ceiling.material.clearcoat>.5);assert.equal(ceiling.material.map.image.data.length,256*256*4);
assert.ok(r.walls.every(w=>w.mesh.material.bumpMap));assert.ok(r.stats.lightCount<=8);assert.ok(r.group.children.some(x=>x.name==='cornice:white'));assert.ok(r.group.getObjectByName('floating-recessed-diffuser').material.color.r>1);
assert.ok(ceilingContact(m.polygon[0].x,m.polygon[0].z,m.polygon,[])<ceilingContact(0,0,m.polygon,[]));
const fast=makeRoom(m,{...opts,quality:'mobile'});assert.ok(!fast.group.getObjectByName('ceiling-membrane').material.map);assert.ok(fast.walls.every(w=>!w.mesh.material.bumpMap));assert.ok(fast.stats.lightCount<=4);
for(const x of [r,fast])x.group.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});
console.log('PRESENTATION PASS — HDR source, PBR, contact map, wall bump, showcase and mobile budget');
