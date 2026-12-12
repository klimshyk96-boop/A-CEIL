import assert from 'node:assert/strict';import * as T from 'three';import {floatingWash} from './room-scene.mjs';import {renderSize} from './presentation-materials.mjs';import fs from 'node:fs';
const s=renderSize(390,650,3);assert.ok(s.width>624&&s.width*s.height<=1000000);
const src=fs.readFileSync(new URL('./presentation-renderer.mjs',import.meta.url),'utf8');assert.match(src,/composer.addPass\(output\);composer.addPass\(aa\)/);assert.match(src,/1\/s.width,1\/s.height/);assert.match(src,/aa.dispose\(\)/);
const g=new T.Group(),wash=floatingWash(g,{x:0,z:0},{x:4,z:0},2.7,new T.Color('#fff'),0,1,[{start:1,width:1.4,sill:.9,height:1.5}]);g.updateMatrixWorld(true);
const ray=(x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(wash,false);assert.equal(ray(1.6,2.1).length,0);assert.ok(ray(.5,2.1).length);assert.ok(ray(1.6,2.55).length);
console.log('OPENING RENDER PASS — bounded sharper frame, final FXAA, wall glow does not cover glazing');