import assert from 'node:assert/strict';import * as T from 'three';import {roomModel,demo,showcase} from './model.mjs';import {referenceEye,rayWallDistance,lookDirection,dragEye} from './camera-math.mjs';import {makeRoom} from './room-scene.mjs';
for(const source of [demo(),showcase()]){
 const m=roomModel(source);for(const aspect of [.42,.60,1.5]){
 const eye=referenceEye(m,2.7,undefined,aspect),d=rayWallDistance(m.polygon,eye.x,eye.z,eye.yaw),dir=lookDirection(eye.yaw,eye.pitch);
 assert.ok(d>2);assert.ok(eye.pitch<=.15);const camera=new T.PerspectiveCamera(90,aspect,.015,200);camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(eye.x+dir.x,eye.y+dir.y,eye.z+dir.z);camera.updateMatrixWorld(true);
 const x=eye.x+Math.sin(eye.yaw)*(d-.05),z=eye.z-Math.cos(eye.yaw)*(d-.05);
 const floor=new T.Vector3(x,0,z).project(camera),ceiling=new T.Vector3(x,2.7,z).project(camera);assert.ok(floor.y>-.95&&floor.y<0);assert.ok(ceiling.y<.95&&ceiling.y>0);
 assert.ok(dragEye(eye,0,-600,400,600).pitch<-.8);
 }}
for(const floor of ['tile','wood']){const r=makeRoom(roomModel(demo()),{height:2.7,profile:'auto',film:'#fff',wall:'#c7c9cc',floor,finish:'matte',kelvin:'neutral',lightMode:'both',quality:'high',insert:'white'});assert.equal(r.floor.name,'room-floor');assert.ok(r.floor.material.map);assert.ok(r.ambient<1&&r.sun<.5);assert.ok(r.floor.material.map.image.data[0]<r.floor.material.map.image.data[4*129]);}
console.log('INTERIOR FRAMING PASS — floor and ceiling visible at portrait aspect, downward view, bounded lighting and floor textures');
