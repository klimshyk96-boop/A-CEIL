import assert from 'node:assert/strict';import {oakSample,oakTextures,floorContact,wallFloorContact} from './presentation-materials.mjs';import {makeRoom} from './room-scene.mjs';import {roomModel,demo} from './model.mjs';
const p=[{x:0,z:0},{x:5,z:0},{x:5,z:5},{x:0,z:5}];assert.ok(floorContact(.01,2.5,p)<floorContact(2.5,2.5,p));assert.ok(floorContact(2.5,2.5,p)>.99);assert.ok(wallFloorContact(0)<wallFloorContact(.5));
assert.deepEqual(oakSample(0,.2),oakSample(1,.2));assert.deepEqual(oakSample(.2,0),oakSample(.2,1));assert.ok(oakSample(0,0).r<oakSample(.1,.2).r);
for(const high of [false,true]){const t=oakTextures(high);assert.equal(t.map.image.width,high?512:256);assert.equal(!!t.bumpMap,high);assert.ok(new Set(t.map.image.data).size>50);assert.ok(t.map.image.data[0]<t.map.image.data[4*129]);t.map.dispose();t.bumpMap?.dispose();}
const m=roomModel(demo()),opts={height:2.7,profile:'auto',film:'#fff',wall:'#c7c9cc',floor:'wood',finish:'matte',kelvin:'neutral',lightMode:'both',quality:'high',insert:'white'};
const r=makeRoom(m,opts),mat=r.floor.material,uv=r.floor.geometry.attributes;assert.ok(mat.bumpMap&&mat.aoMap);assert.equal(mat.aoMap.channel,2);assert.equal(uv.uv2.count,uv.position.count);assert.ok(uv.uv1&&uv.uv);assert.ok(uv.uv2.array.every(v=>v>=-.000001&&v<=1.000001));assert.notEqual(mat.map,mat.aoMap);
const fast=makeRoom(m,{...opts,quality:'mobile'});assert.ok(!fast.floor.material.aoMap&&!fast.floor.material.bumpMap);assert.equal(fast.floor.material.map.image.width,256);
const tile=makeRoom(m,{...opts,floor:'tile'});assert.ok(tile.floor.material.aoMap);assert.equal(tile.floor.material.map.image.width,128);
console.log('ROOM MATERIAL POLISH PASS — staggered oak joints, fine grain, floor contact shading, independent UVs, mobile budget');
