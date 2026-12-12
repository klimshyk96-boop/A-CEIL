import assert from 'node:assert/strict';import * as T from 'three';
import {roomModel,demo} from './model.mjs';import {effectiveProfiles} from './project-profiles.mjs';import {profileContour} from './room-geometry.mjs';import {makeRoom} from './room-scene.mjs';
const d=demo(),opts={height:2.7,profile:'auto',film:'#fff',wall:'#dedede',floor:'wood',finish:'matte',kelvin:'neutral',quality:'mobile',insert:'white',lightMode:'both'};
for(const [offsetCm,lenCm,color] of [[0,320,'white'],[50,150,'black']]){
 const state={...d,lightMarks:[],linearElements:[],wallMarks:[{type:'Карниз прихований',sideIndex:1,offsetCm,lenCm,profileColor:color},{type:'Тіньовий чорний',sideIndex:0,offsetCm:0,lenCm:520}]};const before=JSON.stringify(state);
 const m=roomModel(state),segments=effectiveProfiles(m),seg=segments.find(x=>x.id==='cornice_'+color);assert.ok(seg);assert.equal(seg.side,1);assert.equal(seg.startCm,offsetCm);assert.equal(seg.endCm,offsetCm+lenCm);
 assert.ok(effectiveProfiles(m,'floating_black',{1:'shadow_black'}).some(x=>x.id===seg.id));
 const c=profileContour(m.polygon,segments);assert.ok(!c.warning);const e=c.parts.find(x=>x.id===seg.id);assert.equal(e.gap,.1124);
 const r=makeRoom(m,opts);assert.ok(r.profileSummary.includes('Прихований карниз'));assert.ok(r.group.getObjectByName('profile:'+seg.id));assert.ok(r.group.getObjectByName('wall-cornice-recess-back'));
 r.group.updateMatrixWorld(true);const x=(e.start.x+e.end.x)/2+e.n.x*.0562,z=(e.start.z+e.end.z)/2+e.n.z*.0562;
 const hits=new T.Raycaster(new T.Vector3(x,2.5,z),new T.Vector3(0,1,0)).intersectObject(r.group,true);
 assert.ok(hits.length);assert.ok(!hits.some(h=>h.object.name==='ceiling-membrane'),'film must not cover the wall cornice');
 r.group.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});assert.equal(JSON.stringify(state),before);
}
const legacy=roomModel({...d,wallMarks:[{type:'Карниз прихований',sideIndex:1,offsetCm:0,lenCm:320}]});assert.ok(legacy.profiles.segments.some(x=>x.id==='cornice_white'));assert.ok(!legacy.warnings.some(x=>x.includes('Настінний карниз')));
console.log('WALL CORNICE PASS — exact marked wall intervals, real open recess, colors and overrides');