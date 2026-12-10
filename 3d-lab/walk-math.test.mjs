import assert from 'node:assert/strict';import {moveEye,relocateEye,miniMapFrame,insidePoint} from './camera-math.mjs';
const p=[{x:0,z:0},{x:5,z:0},{x:5,z:2},{x:2,z:2},{x:2,z:5},{x:0,z:5}],eye={x:1,z:1,y:1.6,yaw:0,pitch:1.2};
const moved=moveEye(p,eye,1,0,.1);assert.ok(moved.x>1);assert.equal(moved.z,1);assert.equal(moved.pitch,eye.pitch);
let n=eye;for(let i=0;i<100;i++)n=moveEye(p,n,0,1,.1);assert.ok(insidePoint(p,n.x,n.z));assert.ok(n.z>=.10-1e-8);
assert.equal(relocateEye(p,eye,4,4),null);assert.equal(relocateEye(p,eye,0,0),null);assert.equal(relocateEye(p,eye,1,4).z,4);
const map=miniMapFrame(p),a=map.project(1,4),b=map.unproject(a.x,a.y);assert.ok(Math.abs(b.x-1)<1e-9&&Math.abs(b.z-4)<1e-9);
console.log('WALK MATH PASS');
