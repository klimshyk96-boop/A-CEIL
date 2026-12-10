import assert from 'node:assert/strict';
import * as T from 'three';
import {createRoomCamera} from './room-camera.mjs';
const p=[{x:0,z:0},{x:5,z:0},{x:5,z:3},{x:2,z:3},{x:2,z:5},{x:0,z:5}];
const handlers={},canvas={addEventListener(k,fn){(handlers[k]??=[]).push(fn)},setPointerCapture(){}},camera=new T.PerspectiveCamera(56,.55,.015,200),controls={enabled:true};
let mode='orbit',library=false,frames=0;
const c=createRoomCamera({camera,controls,canvas,stage:{clientWidth:400,clientHeight:700},schedule:()=>frames++,getModel:()=>({polygon:p}),getHeight:()=>2.7,getMode:()=>mode,isLibrary:()=>library});
const emit=(type,id,x,y)=>{for(const f of handlers[type]||[])f({pointerId:id,clientX:x,clientY:y,pointerType:'touch',preventDefault(){}})};
const pos=()=>camera.position.clone();const q=()=>camera.quaternion.clone();
c.reset(mode);assert.equal(controls.enabled,false);const original=pos();emit('pointerdown',1,100,100);emit('pointermove',1,180,160);assert.ok(pos().distanceTo(original)>.2);emit('pointerup',1,180,160);
const before=pos();emit('pointerdown',1,100,100);emit('pointerdown',2,200,100);emit('pointermove',2,260,100);assert.ok(pos().distanceTo(before)>.1);const after=pos();emit('pointerup',2,260,100);assert.ok(pos().distanceTo(after)<1e-9);emit('pointercancel',1,100,100);
c.reset(mode);assert.ok(pos().distanceTo(original)<1e-9);
for(const aspect of [.4,.7,1.8]){camera.aspect=aspect;c.fit();camera.updateMatrixWorld(true);for(const a of p){const v=new T.Vector3(a.x,2.7,a.z).project(camera);assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1);}}
mode='inside';c.reset(mode);const fixed=pos(),dir=q();emit('pointerdown',1,100,100);emit('pointermove',1,160,120);emit('pointerup',1,160,120);assert.ok(pos().distanceTo(fixed)<1e-9);assert.ok(q().angleTo(dir)>.01);c.zoom(1.2);assert.ok(camera.fov<76);
mode='plan';c.reset(mode);const a=pos();emit('pointerdown',1,100,100);emit('pointermove',1,150,100);emit('pointerup',1,150,100);assert.ok(pos().x<a.x);library=true;const b=pos();emit('pointerdown',1,100,100);emit('pointermove',1,200,100);assert.ok(pos().distanceTo(b)<1e-9);assert.ok(frames>10);
console.log('CAMERA POINTER INTEGRATION PASS');


// Real camera walk and relocation: move beyond the original corner and keep yaw/pitch.
mode='inside';library=false;c.reset(mode);const eye0=pos(),rotation0=q();
for(let i=0;i<25;i++)c.walk(0,1,.05);
assert.ok(pos().distanceTo(eye0)>.25);assert.ok(Math.abs(pos().y-eye0.y)<1e-9);assert.ok(q().angleTo(rotation0)<1e-6);
assert.equal(c.relocate(1,4),true);assert.equal(pos().x,1);assert.equal(pos().z,4);
assert.equal(c.relocate(4,4),false);assert.equal(pos().x,1);assert.equal(pos().z,4);
assert.equal(c.relocate(4,1),true);assert.equal(pos().x,4);assert.equal(pos().z,1);
c.lookUp();assert.ok(camera.getWorldDirection(new T.Vector3()).y>.95);
mode='orbit';c.reset(mode);assert.equal(c.walk(0,1,.05),false);assert.equal(c.relocate(1,1),false);
console.log('WALK AND MAP RELOCATION PASS');
