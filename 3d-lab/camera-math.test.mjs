import assert from 'node:assert/strict';import {bounds,planDistance,eyeFrame,insidePoint,lookDirection,dragEye,zoomFov} from './camera-math.mjs';
const p=[{x:0,z:0},{x:5,z:0},{x:5,z:3},{x:2,z:3},{x:2,z:5},{x:0,z:5}];for(const aspect of [.42,1,2]){const d=planDistance(p,aspect),b=bounds(p),t=d*Math.tan(52*Math.PI/360);assert.ok(t>b.d/2);assert.ok(t*aspect>b.w/2);}
const eye=eyeFrame(p,2.7);assert.ok(insidePoint(p,eye.x,eye.z));assert.equal(eye.y,1.6);const d=lookDirection(eye.yaw,eye.pitch);assert.ok(d.y>0);assert.ok(Math.abs(Math.hypot(d.x,d.y,d.z)-1)<1e-10);const move=dragEye(eye,80,80,400,600);assert.equal(move.x,eye.x);assert.equal(move.y,eye.y);assert.equal(move.z,eye.z);assert.notEqual(move.yaw,eye.yaw);assert.ok(move.pitch>=eye.pitch);assert.equal(zoomFov(76,100),35);assert.equal(zoomFov(76,.01),105);assert.ok(zoomFov(76,2)<76);console.log('MOBILE CAMERA PASS');

// Orbit camera framing/drag and pan are tested with an irregular room on portrait displays.
import {orbitFit,orbitPose,orbitDrag,panOrbit,walkEye} from './camera-math.mjs';
for(const aspect of [.38,.65,1,2]){
 const b=bounds(p),dist=orbitFit(p,aspect,56),half=Math.atan(Math.tan(28*Math.PI/180)*Math.min(1,aspect));
 assert.ok(dist*Math.sin(half)>Math.max(...p.map(q=>Math.hypot(q.x-b.x,q.z-b.z,.38))));
 const v={x:b.x,z:b.z,y:2.62,distance:dist,yaw:.55,elevation:1.04,zoom:1};
 for(const dx of [-1000,0,1000])for(const dy of [-1000,0,1000]){
 const n=orbitDrag(v,dx,dy,400,650),pose=orbitPose(n);assert.ok(pose.position.y<n.y);assert.equal(n.distance,v.distance);assert.equal(n.x,v.x);assert.equal(n.z,v.z);assert.ok(n.elevation>=Math.PI/6&&n.elevation<Math.PI/2);
 }
 const moved=panOrbit(v,50,30,650,56,b);assert.notEqual(moved.x,v.x);assert.notEqual(moved.z,v.z);assert.equal(moved.distance,v.distance);
}
const walk=walkEye(p,eye,50,50);assert.ok(insidePoint(p,walk.x,walk.z));assert.equal(walk.y,eye.y);
console.log('ORBIT FRAMING AND COLLISION PASS');
