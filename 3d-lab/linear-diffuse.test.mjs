import assert from 'node:assert/strict';import {linearEmitters,diffuseLineValue} from './linear-diffuse.mjs';import {makeRoom} from './room-scene.mjs';import {roomModel,demo} from './model.mjs';
const emit=linearEmitters([{kind:'lightLine',points:[{x:0,z:1},{x:6,z:1}]}],2.7);
assert.equal(emit.length,1);
const values=Array.from({length:41},(_,i)=>diffuseLineValue(emit,1+i*.1,1.35,0,0,0,1));
assert.ok(Math.max(...values)-Math.min(...values)<.035,'continuous strip must not produce scallops');
assert.ok(values.every(x=>x>0&&x<.48));assert.equal(diffuseLineValue(emit,3,1.35,0,0,0,-1),0);
const split=linearEmitters([{kind:'lightLine',points:[{x:0,z:1},{x:3,z:1},{x:6,z:1}]}],2.7);
assert.ok(Math.abs(diffuseLineValue(emit,3,1.35,0,0,0,1)-diffuseLineValue(split,3,1.35,0,0,0,1))<1e-9);
const m=roomModel(demo()),only={...m,lights:[],lines:m.lines.filter(l=>l.kind==='lightLine')};assert.ok(only.lines.length);
const opts={height:2.7,profile:'auto',film:'#fff',wall:'#c7c9cc',floor:'wood',finish:'matte',kelvin:'neutral',lightMode:'both',quality:'high',insert:'white'};
for(const quality of ['high','mobile']){const r=makeRoom(only,{...opts,quality});assert.equal(r.stats.lightCount,0);assert.equal(r.stats.linearDiffuseSurfaces,m.polygon.length+1);assert.ok(r.walls.every(w=>w.mesh.material.emissiveMap&&w.mesh.geometry.attributes.uv1));assert.equal(r.floor.material.emissiveMap.channel,1);assert.ok(r.floor.material.map);r.setBrightness(0);assert.ok(r.walls.every(w=>w.mesh.material.emissiveIntensity===0));r.setBrightness(100);assert.ok(r.walls.every(w=>w.mesh.material.emissiveIntensity===.75));r.setColors('#ffffff','#333333');assert.ok(r.walls.every(w=>w.mesh.material.emissive.r<.1));}
const off=makeRoom(only,{...opts,lightMode:'ambient'});assert.equal(off.stats.linearDiffuseSurfaces,0);
console.log('CONTINUOUS LED DIFFUSE PASS — no artificial spotlights, smooth wall gradient, separate UVs, dimmer and color');
