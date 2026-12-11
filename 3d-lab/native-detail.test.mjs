import assert from 'node:assert/strict';import * as T from 'three';import {roomModel,demo} from './model.mjs';import {makeRoom} from './room-scene.mjs';import {effectiveProfiles} from './project-profiles.mjs';import {profileContour} from './room-geometry.mjs';import {magneticModule,detailScene} from './details.mjs';
const m=roomModel(demo()),opts={height:2.7,film:'#fff',wall:'#c7c9cc',floor:'wood',finish:'matte',kelvin:'neutral',quality:'high',insert:'white',lightMode:'both'};
for(const profile of ['shadow_black','shadow_white']){
 const c=profileContour(m.polygon,effectiveProfiles(m,profile)),r=makeRoom(m,{...opts,profile});assert.ok(!c.warning);
 const joints=r.group.children.filter(o=>o.name==='profile:'+profile);assert.equal(joints.length,c.parts.length);
 r.group.updateMatrixWorld(true);
 for(let i=0;i<joints.length;i++){const part=c.parts[i],mesh=joints[i].getObjectByName('shadow-recess');assert.ok(mesh.material.isMeshBasicMaterial&&!mesh.material.toneMapped);assert.ok(Math.abs(mesh.position.y-2.7015)<1e-9);assert.equal(part.gap,.006);const p=mesh.geometry.attributes.position;for(let j=0;j<p.count;j++){const v=new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld);const d=(v.x-part.start.x)*part.n.x+(v.z-part.start.z)*part.n.z;assert.ok(d>=-1e-6&&d<=.006001);}}
 // A ray from a normal in-room eye, aimed into the 6mm aperture,
 // reaches the dark optical backing before the deep engineering geometry.
 const part=c.parts[0],a={x:(part.start.x+part.end.x)/2,z:(part.start.z+part.end.z)/2},target=new T.Vector3(a.x+part.n.x*.003,2.7015,a.z+part.n.z*.003),eye=new T.Vector3(a.x+part.n.x*.6,1.6,a.z+part.n.z*.6),ray=new T.Raycaster(eye,target.clone().sub(eye).normalize());
 assert.equal(ray.intersectObject(r.group,true)[0]?.object.name,'shadow-recess');
}
for(const kind of ['linear','grille','spot']){
 const module=magneticModule(kind,{width:.026,length:.18,on:true});module.updateMatrixWorld(true);const b=new T.Box3().setFromObject(module),size=b.getSize(new T.Vector3());assert.ok(size.x>0&&size.y>0&&size.z>0&&size.x<=.181);
 let emitters=0;module.traverse(o=>{if(o.material?.emissive?.getHex()>0&&o.material.emissiveIntensity>0)emitters++;if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));});assert.ok(emitters);
 const off=magneticModule(kind,{on:false});off.traverse(o=>{if(o.material?.emissive?.getHex()>0)assert.equal(o.material.emissiveIntensity,0);});
 assert.ok(detailScene('magnetic_'+kind,'installed').group.children.length>1);
 const model={...m,lights:[],lines:[{kind:'magneticTrack',points:[{x:-1,z:0},{x:1,z:0}],width:.035,color:'black',fixtureCount:3}]};const room=makeRoom(model,{...opts,profile:'shadow_black',magneticStyle:kind});assert.equal(room.group.children.filter(o=>o.name==='native-magnetic-'+kind).length,3);assert.ok(room.stats.lightCount<=8);
}
const mixed=makeRoom({...m,lights:[],lines:[{kind:'magneticTrack',points:[{x:-1,z:0},{x:1,z:0}],width:.035,fixtureCount:3}]},{...opts,profile:'shadow_black',magneticStyle:'mixed'});
assert.deepEqual(mixed.group.children.filter(o=>o.name.startsWith('native-magnetic-')).map(o=>o.name),['native-magnetic-linear','native-magnetic-grille','native-magnetic-spot']);
console.log('NATIVE DETAIL PASS — true 6 mm shadow joint, visible ray path, 3 native magnetic geometries, unchanged counts and light limit');
