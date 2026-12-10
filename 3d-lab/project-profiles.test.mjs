import assert from 'node:assert/strict';import {resolveProfiles,effectiveProfiles} from './project-profiles.mjs';import {roomModel,demo} from './model.mjs';import {profileContour} from './room-geometry.mjs';import {makeRoom} from './room-scene.mjs';
const d=demo(),L=d.lengths,base={source:'main_profile',qty:19.2},insert={source:'white_insert',sourceVariant:'black',qty:19.2,insertSelected:true};
const state={...d,elemItems:[base,insert,{source:'floating_profile',sourceVariant:'black',qty:2}],wallMarks:[{type:'Паряща лінія',profileColor:'black',sideIndex:0,offsetCm:100,lenCm:200}]};
const m=roomModel(state),a=m.profiles.segments;assert.deepEqual(a.filter(x=>x.side===0).map(x=>[x.startCm,x.endCm,x.id]),[[0,100,'classic_black'],[100,300,'floating_black'],[300,520,'classic_black']]);
assert.equal(a.filter(x=>x.id==='floating_black').reduce((s,e)=>s+e.endCm-e.startCm,0),200);
assert.ok(resolveProfiles({elemItems:[{source:'shadow_profile',sourceVariant:'white',qty:19.2,fullContourSelected:true}]},L).segments.every(x=>x.id==='shadow_white'));
const mixed=resolveProfiles({...state,wallMarks:[...state.wallMarks,{type:'Тіньовий білий',sideIndex:0,offsetCm:150,lenCm:50}]},L);assert.ok(mixed.segments.some(x=>x.id==='shadow_white'&&x.startCm===150&&x.endCm===200));
assert.ok(effectiveProfiles(m,'shadow_black',{1:'floating_white'}).filter(x=>x.side===1).every(x=>x.id==='floating_white'));
const c=profileContour(m.polygon,a);assert.equal(c.parts.length,a.length);assert.ok(!c.warning);assert.ok(c.p.length>m.polygon.length);
const opts={height:2.7,profile:'auto',film:'#ffffff',wall:'#dedede',floor:'wood',finish:'matte',kelvin:'neutral',lightMode:'both',quality:'mobile',insert:'white'};
const r=makeRoom(m,opts);assert.equal(r.profileCount,a.length);assert.ok(r.profileSummary.includes('Парящий чорний · 2.00 м'));assert.ok(r.group.children.some(x=>x.name==='profile:floating_black'&&x.children.length>4));assert.ok(r.group.children.some(x=>x.name==='profile:classic_black'));
r.group.traverse(x=>{if(x.isMesh)assert.ok(x.geometry.attributes.position.array.every(Number.isFinite));});
const r2=makeRoom(m,{...opts,profile:'shadow_white'});assert.ok(r2.group.children.filter(x=>x.name.startsWith('profile:')).every(x=>x.name==='profile:shadow_white'));
console.log('PROJECT PROFILE AUTO AND OVERRIDE PASS');

// The float effect must be actual wall illumination, not a second opaque grey wall.
import {floatingWashAlpha} from './room-scene.mjs';
assert.ok(floatingWashAlpha(0,1,2)>.85);
assert.ok(floatingWashAlpha(.15,1,2)>.25);
assert.ok(floatingWashAlpha(.4,1,2)<.10);
assert.equal(floatingWashAlpha(.91,1,2),0);
assert.ok(floatingWashAlpha(0,0,2)<floatingWashAlpha(0,1,2));
const washes=[];r.group.traverse(o=>{if(o.name==='floating-wall-wash')washes.push(o);});
assert.equal(washes.length,1);const w=washes[0];assert.equal(w.material.isMeshBasicMaterial,true);assert.equal(w.material.transparent,true);assert.equal(w.material.depthWrite,false);
const colors=w.geometry.attributes.color;assert.equal(colors.itemSize,4);assert.ok(colors.array.some((v,i)=>i%4===3&&v>.85));
assert.ok(Math.abs(w.geometry.parameters.width-2)<1e-6);assert.ok(Math.abs(w.geometry.parameters.height-.9)<1e-6);
const off=makeRoom(m,{...opts,lightMode:'ambient'});let count=0;off.group.traverse(o=>{if(o.name==='floating-wall-wash'||o.name==='floating-recessed-diffuser')count++;});assert.equal(count,0);
console.log('FLOATING WALL LIGHT FALLOFF PASS');
