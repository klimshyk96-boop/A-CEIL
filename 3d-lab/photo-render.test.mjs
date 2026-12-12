// Photo render engine: budgets, GPU support check, job lifecycle, cancel, fallback and scene restore.
// Runs without a GPU by injecting a fake path tracer and a fake renderer.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {planRender,pathTracingSupport,createPhotoJob,detectPhone,RENDER_PRESETS,MAX_PIXELS,adaptPhotoMaterials,createPhotoLights} from './photo-render.mjs';

// ---- budgets ----
const fast=planRender({stageW:1600,stageH:900,quality:'fast',phone:false});
assert.equal(fast.width,1024,'desktop fast landscape: long edge 1024');
assert.equal(fast.height,576,'keeps the stage aspect');
assert.equal(fast.samples,RENDER_PRESETS.fast.samples);
const phoneHigh=planRender({stageW:390,stageH:844,quality:'high',phone:true});
assert.equal(phoneHigh.height,RENDER_PRESETS.high.phoneMaxEdge,'phone portrait: long edge is the phone edge');
assert.equal(phoneHigh.samples,RENDER_PRESETS.high.phoneSamples,'phone gets fewer samples');
assert.ok(phoneHigh.width*phoneHigh.height<=MAX_PIXELS.phone,'phone pixel budget respected');assert.equal(phoneHigh.textureEdge,256);assert.ok(phoneHigh.bounces<=4);assert.equal(phoneHigh.height,800);
const square=planRender({stageW:800,stageH:800,quality:'high',phone:false});
assert.ok(square.width*square.height<=MAX_PIXELS.desktop,'desktop pixel cap clamps large square frames');
assert.ok(square.width===square.height,'square stage stays square after clamping');
assert.equal(planRender({stageW:800,stageH:800,quality:'bogus'}).quality,'fast','unknown quality falls back to fast');

// ---- GPU support check ----
function fakeGl({version='WebGL 2.0 (test)',exts=['EXT_color_buffer_float','EXT_float_blend'],maxTex=16384}={}){
  const gl={VERSION:0x1f02,MAX_TEXTURE_SIZE:0x0d33,getParameter:p=>p===gl.VERSION?version:p===gl.MAX_TEXTURE_SIZE?maxTex:null,getExtension:n=>exts.includes(n)?{}:null};
  return gl;
}
const rendererWith=gl=>({getContext:()=>gl});
assert.equal(pathTracingSupport(rendererWith(fakeGl())).ok,true,'WebGL 2 with float blend is supported');
assert.match(pathTracingSupport(rendererWith(fakeGl({version:'WebGL 1.0'}))).reason,/WebGL 2/,'WebGL 1 is refused with a reason');
assert.match(pathTracingSupport(rendererWith(fakeGl({exts:['EXT_color_buffer_float']}))).reason,/EXT_float_blend/,'missing float blend is named');
assert.match(pathTracingSupport(rendererWith(fakeGl({exts:['EXT_float_blend']}))).reason,/EXT_color_buffer_float/,'missing colour buffer float is named');
assert.match(pathTracingSupport(rendererWith(fakeGl({maxTex:2048}))).reason,/текстур/,'small max texture size is refused');
assert.equal(pathTracingSupport({getContext:()=>null}).ok,false,'no context: not supported');

// ---- device detection ----
assert.equal(detectPhone({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari',maxTouchPoints:5}),true);
assert.equal(detectPhone({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari',maxTouchPoints:5}),true,'iPad in desktop mode');
assert.equal(detectPhone({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome',maxTouchPoints:0}),false);

// ---- job lifecycle with fakes ----
function fakeRenderer(){
  const r={pixelRatio:2,size:{x:300,y:200},
    getPixelRatio(){return this.pixelRatio;},setPixelRatio(v){this.pixelRatio=v;},
    getSize(v){v.set(this.size.x,this.size.y);return v;},setSize(w,h){this.size={x:w,y:h};},
    domElement:{toBlob(cb){cb(new Blob(['png'],{type:'image/png'}));}},
    getContext:()=>fakeGl()};
  return r;
}
function fakeTracerFactory({failOnCreate=false}={}){
  const made=[];
  class FakeTracer{constructor(){if(failOnCreate)throw new Error('GPU lost');this.samples=0;this.disposed=false;made.push(this);}
    setScene(scene){this.scene=scene;}
    renderSample(){this.samples++;}
    dispose(){this.disposed=true;}}
  return{FakeTracer,made};
}
function harness({samples=5,failOnCreate=false,withGlow=true}={}){
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x111111);
  const world=new THREE.Group();scene.add(world);
  const glow=new THREE.Sprite(new THREE.SpriteMaterial());glow.name='custom-glow';glow.visible=true;world.add(glow);
  const camera=new THREE.PerspectiveCamera();
  const renderer=fakeRenderer();
  const queue=[];let clock=0;const cancelled=[];let releases=0,progress=[],done=[],errors=[];
  const {FakeTracer,made}=fakeTracerFactory({failOnCreate});
  const job=createPhotoJob({renderer,scene,camera,world,glowObjects:withGlow?[glow]:[],
    plan:{width:640,height:360,samples,bounces:4},PathTracer:FakeTracer,
    raf:fn=>{queue.push(fn);return queue.length;},caf:id=>{cancelled.push(id);},
    now:()=>{clock+=20;return clock;},
    onProgress:p=>progress.push(p),onDone:d=>done.push(d),onError:e=>errors.push(e),onRelease:()=>releases++});
  const frames=(n=1)=>{for(let i=0;i<n;i++){const q=queue.splice(0);q.forEach(f=>f());}};
  return{scene,world,glow,camera,renderer,job,queue,frames,cancelled,made,get releases(){return releases;},progress,done,errors};
}

// full run: progress, done, snapshot, close restores everything
{
  const h=harness({samples:3});
  assert.equal(h.world.parent,h.scene,'before start: world in the room scene');
  h.job.start();
  assert.equal(h.job.state,'running');
  assert.equal(h.world.parent.type,'Scene','while running: world moved into the path-trace scene');
  assert.notEqual(h.world.parent,h.scene,'while running: not in the raster scene');
  assert.equal(h.glow.visible,false,'raster glow hidden while path tracing');
  assert.equal(h.renderer.size.x,640,'renderer sized to the render plan');
  assert.equal(h.renderer.pixelRatio,1,'pixel ratio forced to 1');
  h.frames(10);
  assert.equal(h.job.state,'done','reaches the sample target');
  assert.equal(h.made[0].samples,3,'exactly the planned samples are rendered');
  assert.equal(h.done.length,1,'onDone called once');
  assert.ok(h.progress.at(-1).fraction===1,'progress ends at 100%');
  const blob=await h.job.snapshot();
  assert.ok(blob instanceof Blob && blob.type==='image/png','snapshot returns a PNG blob');
  h.job.close();
  assert.equal(h.world.parent,h.scene,'close: world back in the room scene');
  assert.equal(h.glow.visible,true,'close: glow restored');
  assert.equal(h.renderer.size.x,300,'close: renderer size restored');
  assert.equal(h.renderer.pixelRatio,2,'close: pixel ratio restored');
  assert.equal(h.made[0].disposed,true,'close: path tracer disposed');
  assert.equal(h.releases,1,'release happens exactly once');
  assert.equal(h.job.state,'closed');
}

// cancel while running: stops the loop, frees resources, restores the scene
{
  const h=harness({samples:50});
  h.job.start();h.frames(2);
  assert.equal(h.made[0].samples>0&&h.made[0].samples<50,true,'partial progress before cancel');
  h.job.cancel();
  assert.equal(h.job.state,'cancelled');
  assert.equal(h.cancelled.length>=1,true,'pending animation frame is cancelled');
  assert.equal(h.made[0].disposed,true,'cancel disposes the path tracer');
  assert.equal(h.world.parent,h.scene,'cancel restores world');
  assert.equal(h.glow.visible,true,'cancel restores glow');
  const before=h.made[0].samples;h.frames(5);
  assert.equal(h.made[0].samples,before,'no samples after cancel');
  await assert.rejects(h.job.snapshot(),/Немає готового кадру/,'no snapshot after cancel');
  h.job.cancel();assert.equal(h.releases,1,'second cancel is a no-op');
}

// repeat: a new job after cancel starts clean and does not duplicate the world
{
  const h=harness({samples:2});
  h.job.start();h.frames(1);h.job.cancel();
  const again=createPhotoJob({renderer:h.renderer,scene:h.scene,camera:h.camera,world:h.world,plan:{width:320,height:180,samples:2,bounces:4},glowObjects:[h.glow],PathTracer:fakeTracerFactory().FakeTracer,raf:fn=>{h.queue.push(fn);return h.queue.length;},caf:()=>{},now:()=>0,onDone:()=>{}});
  again.start();
  assert.equal(h.world.parent.type,'Scene','repeat: world moved again');
  let n=0;while(again.state==='running'&&n<10){h.queue.splice(0).forEach(f=>f());n++;}
  assert.equal(again.state,'done','repeat job completes');
  again.close();
  assert.equal(h.world.parent,h.scene,'repeat: world restored once');
  assert.equal(h.scene.children.filter(c=>c===h.world).length,1,'world not duplicated in the scene');
}

// fallback path: path tracer construction fails, the scene is still restored and the error is reported
{
  const h=harness({failOnCreate:true});
  h.job.start();
  assert.equal(h.job.state,'failed');
  assert.match(h.errors[0].message,/GPU lost/);
  assert.equal(h.world.parent,h.scene,'failed start restores world');
  assert.equal(h.glow.visible,true,'failed start restores glow');
  assert.equal(h.renderer.size.x,300,'failed start restores renderer size');
  assert.equal(h.releases,1);
}

// snapshot while running adds a sample and still yields a PNG
{
  const h=harness({samples:10});
  h.job.start();h.frames(1);
  const before=h.made[0].samples;
  const blob=await h.job.snapshot();
  assert.equal(h.made[0].samples,before+1,'snapshot adds one sample while running');
  assert.equal(blob.type,'image/png');
  h.job.cancel();
}

console.log('photo render PASS: budgets, GPU support check, device detection, job lifecycle, cancel, repeat, fallback, scene restore');

// Raster-only bake channels are not physical emitters; supported textures and real emission remain.
{const w=new THREE.Group();const floor=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshStandardMaterial({color:0xaaaaaa,map:new THREE.Texture(),emissive:0xffffff,emissiveIntensity:.75,emissiveMap:new THREE.Texture()}));floor.material.emissiveMap.channel=1;floor.name='room-floor';w.add(floor);const line=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshStandardMaterial({emissive:0xffffff,emissiveIntensity:3.6}));line.name='continuous-light-diffuser';w.add(line);const ext=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial({color:0xffffff,map:new THREE.Texture()}));ext.name='window-exterior';w.add(ext);const a=floor.material,b=line.material,c=ext.material;const undo=adaptPhotoMaterials(w);assert.equal(floor.material.map,null);assert.ok(floor.geometry.attributes.color);assert.equal(floor.material.emissiveMap,null);assert.equal(floor.material.emissiveIntensity,0);assert.ok(line.material.emissiveIntensity>3.6);assert.ok(ext.material.isMeshStandardMaterial);assert.equal(ext.material.emissiveMap,null);assert.ok(ext.material.emissiveIntensity>0);undo();assert.equal(floor.material,a);assert.equal(line.material,b);assert.equal(ext.material,c);}
console.log('PHOTO MATERIAL PASS — compatible material conversion, no baked emission, real emitters, source restored');

// Explicit source sampling: correct direction, measured dimensions, selected tint and dimmer.
{const w=new THREE.Group();w.userData.photoLighting={lines:[{x:1,z:0,y:2.694,L:2,width:.035,ux:1,uz:0}],daylight:[{x:0,y:1,z:-2,width:1.2,height:1.1,ux:1,uz:0,nx:0,nz:1}],tint:0xffe5aa,brightness:50};const lights=createPhotoLights(w),l=lights.children[0];assert.equal(lights.children.length,2);assert.ok(l.isRectAreaLight);assert.equal(l.intensity,600);assert.equal(l.color.getHex(),0xffe5aa);assert.ok(Math.abs(l.width-1.998)<1e-8);assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(l.quaternion).distanceTo(new THREE.Vector3(0,-1,0))<1e-8);assert.ok(new THREE.Vector3(0,0,-1).applyQuaternion(lights.children[1].quaternion).distanceTo(new THREE.Vector3(0,0,1))<1e-8);w.userData.photoLighting.brightness=0;assert.equal(createPhotoLights(w).children.length,1);assert.equal(createPhotoLights(new THREE.Group()).children.length,0);}
console.log('PHOTO AREA LIGHT PASS — sampled LED geometry, tint, dimmer, daylight direction, no lights in raster');
