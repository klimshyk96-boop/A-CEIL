// Photo render with path tracing (three-gpu-pathtracer). Local GPU only: no paid API, no server.
// The raster scene stays untouched: its room geometry is moved into a separate path-trace scene
// for the duration of a job, and the raster-only glow sprites are hidden so light is counted once.
import * as THREE from 'three';
import {oakSample} from './presentation-materials.mjs';
import {WebGLPathTracer,GradientEquirectTexture,DenoiseMaterial} from 'three-gpu-pathtracer';

export const RENDER_PRESETS={
  fast:{maxEdge:1024,phoneMaxEdge:800,samples:128,phoneSamples:96,bounces:4},
  high:{maxEdge:1920,phoneMaxEdge:800,samples:384,phoneSamples:192,bounces:6},
};
// Memory budget (float render targets): about 16 bytes per pixel per buffer.
export const MAX_PIXELS={desktop:2500000,phone:480000};
// Time slice per frame, so the UI and progress bar stay responsive.
export const FRAME_BUDGET_MS=30;

export function detectPhone(nav=globalThis.navigator){
  const ua=nav?.userAgent||'';
  return /iPhone|iPad|iPod|Android/i.test(ua)||(/Macintosh/.test(ua)&&(nav?.maxTouchPoints||0)>1);
}

// Check that this GPU can run the path tracer before starting. Anything missing returns a reason.
export function pathTracingSupport(renderer){
  const gl=renderer?.getContext?.();
  if(!gl)return{ok:false,reason:'WebGL недоступний'};
  if(!/WebGL 2/.test(String(gl.getParameter(gl.VERSION)||'')))return{ok:false,reason:'потрібен WebGL 2'};
  if(!gl.getExtension('EXT_color_buffer_float'))return{ok:false,reason:'немає EXT_color_buffer_float'};
  if(!gl.getExtension('EXT_float_blend'))return{ok:false,reason:'немає EXT_float_blend'};
  const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE)||0;
  if(maxTexture<4096)return{ok:false,reason:'замала максимальна текстура ('+maxTexture+')'};
  return{ok:true,reason:'',maxTexture};
}

// Resolution and sample budget for a job. Phones get a smaller frame and fewer samples.
export function planRender({stageW,stageH,quality='fast',phone=false}){
  const preset=RENDER_PRESETS[quality]||RENDER_PRESETS.fast;
  const aspect=Math.max(1,stageW)/Math.max(1,stageH);
  const edge=phone?preset.phoneMaxEdge:preset.maxEdge;
  let w=aspect>=1?edge:edge*aspect,h=aspect>=1?edge/aspect:edge;
  const limit=phone?MAX_PIXELS.phone:MAX_PIXELS.desktop;
  const k=Math.min(1,Math.sqrt(limit/(w*h)));
  w=Math.max(16,Math.round(w*k));h=Math.max(16,Math.round(h*k));
  return{width:w,height:h,samples:phone?preset.phoneSamples:preset.samples,bounces:phone?Math.min(4,preset.bounces):preset.bounces,quality:RENDER_PRESETS[quality]?quality:'fast',phone,textureEdge:phone?256:1024};
}

// The job. Injectable pieces (PathTracer, timers) keep it testable without a GPU.
// Neutral sky for indirect light. The path tracer needs an equirect map, so the raster room environment is not used.
export function createSkyEnvironment(){
  const sky=new GradientEquirectTexture(16);
  sky.topColor.set(0xd4dce6);sky.bottomColor.set(0x6d6860);sky.update();
  return sky;
}

// Adapt only the photo job; preserve exact live geometry and restore original materials.
// Vertex-baked floor avoids the mobile texture-array sampling defect without inventing geometry.
export function bakePhotoFloor(geometry,wood=true){
 const src=geometry.index?geometry.toNonIndexed():geometry,positions=src.attributes.position,uv=src.attributes.uv,out=[],colors=[];const c=new THREE.Color();
 const point=i=>[positions.getX(i),positions.getY(i),positions.getZ(i),uv.getX(i),uv.getY(i)],mid=(a,b)=>a.map((v,i)=>(v+b[i])/2),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 let area=0;for(let i=0;i<positions.count;i+=3){const a=point(i),b=point(i+1),d=point(i+2);area+=Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))/2;}const edge=Math.max(.055,Math.sqrt(area/5500));
 const emit=(a,b,d,depth=0)=>{const ds=[dist(a,b),dist(b,d),dist(d,a)],n=ds.indexOf(Math.max(...ds));if(ds[n]>edge&&depth<18&&out.length<540000){const v=[a,b,d],x=v[n],y=v[(n+1)%3],z=v[(n+2)%3],m=mid(x,y);emit(x,m,z,depth+1);emit(m,y,z,depth+1);return;}for(const q of [a,b,d]){out.push(...q.slice(0,3));const rgb=wood?oakSample(q[3],q[4]):{r:168,g:166,b:162};c.setRGB(rgb.r/255,rgb.g/255,rgb.b/255,THREE.SRGBColorSpace);colors.push(c.r,c.g,c.b);}};
 for(let i=0;i<positions.count;i+=3)emit(point(i),point(i+1),point(i+2));if(src!==geometry)src.dispose();const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(out,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(out.length/3*2),2));geo.computeVertexNormals();return geo;
}
export function adaptPhotoMaterials(world){
 const changes=[],owned=new Set(),geometries=new Set();let released=false;
 world.traverse(o=>{if(!o.isMesh||!o.visible||!o.material||Array.isArray(o.material))return;const src=o.material;
 if(o.name==='floating-wall-wash'||o.name==='custom-glow'){changes.push({o,visible:o.visible});o.visible=false;return;}
 let m;if(src.isMeshBasicMaterial){const luminous=o.name==='window-exterior'||o.name==='floating-recessed-diffuser';m=new THREE.MeshStandardMaterial({color:src.color,roughness:.8,map:src.map,side:THREE.DoubleSide,emissive:luminous?src.color:0,emissiveMap:luminous?src.map:null,emissiveIntensity:luminous?(o.name==='window-exterior'?.85:1.8):0});}else if(src.isMeshStandardMaterial){m=src.clone();m.lightMap=null;m.aoMap=null;m.bumpMap=null;if(src.emissiveMap?.channel>0){m.emissiveMap=null;m.emissive.set(0);m.emissiveIntensity=0;}if(o.name==='ceiling-membrane'||o.name==='wall-cornice-membrane-strip'){m.emissive.set(0);m.emissiveIntensity=0;}if(o.name==='window-glazing'&&m.isMeshPhysicalMaterial){m.transmission=.94;m.ior=1.45;m.roughness=.08;m.transparent=false;m.opacity=1;m.depthWrite=true;m.color.set(0xf5faff);m.metalness=0;}if(o.name==='continuous-light-diffuser'||src.emissiveIntensity>1&&src.emissive?.getHex()!==0){m.emissiveIntensity=src.emissiveIntensity*3;}}
 else return;
 const originalGeometry=o.geometry;
 if(o.name==='room-floor'&&src.map&&originalGeometry.attributes.uv){o.geometry=bakePhotoFloor(originalGeometry,src.roughness>.6);geometries.add(o.geometry);m.map=null;m.vertexColors=true;m.color.set(0xffffff);}
 if(o.name==='ceiling-membrane'){m.map=null;m.color.copy(src.color);}
 if(o.name==='window-exterior'){m.map=null;m.emissiveMap=null;const night=src.map?.image?.data?.[0]<60;m.color.set(night?0x1c2634:0xc3d9eb);m.emissive.copy(m.color);m.emissiveIntensity=night?.03:1.2;}
 if(o.name==='window-glazing'){m.transmission=0;m.transparent=true;m.opacity=.035;m.roughness=.12;m.color.set(0xffffff);}
 changes.push({o,src,originalGeometry});owned.add(m);o.material=m;
 });
 return()=>{if(released)return;released=true;for(const c of changes){if(c.src){c.o.material=c.src;c.o.geometry=c.originalGeometry;}else c.o.visible=c.visible;}for(const m of owned)m.dispose();for(const geo of geometries)geo.dispose();};
}

// Physical area lights are explicitly sampled by the path tracer. Emissive meshes alone
// rarely illuminate large enclosed rooms with a narrow LED strip at mobile sample budgets.
export function createPhotoLights(world){
 const d=world.userData.photoLighting||{},factor=Math.max(0,Math.min(1.5,(d.brightness??100)/100)),group=new THREE.Group();group.name='photo-only-area-lights';
 const x=new THREE.Vector3(),y=new THREE.Vector3(),z=new THREE.Vector3(),basis=new THREE.Matrix4();
 function rect(name,color,power,w,h,position,ux,uy,uz,nx,ny,nz){
  if(!(power>0&&w>0&&h>0))return;
  const light=new THREE.RectAreaLight(color,power,w,h);light.name=name;light.position.set(...position);
  x.set(ux,uy,uz).normalize();z.set(-nx,-ny,-nz).normalize();y.crossVectors(z,x).normalize();basis.makeBasis(x,y,z);light.quaternion.setFromRotationMatrix(basis);group.add(light);
 }
 for(const q of (d.lines||[]).slice(0,80))rect('photo-led-area',d.tint??0xffffff,1200*factor,Math.max(.001,q.L-.002),Math.max(.001,q.width*.86),[q.x,q.y,q.z],q.ux,0,q.uz,0,-1,0);
 for(const q of (d.daylight||[]).slice(0,2))rect('photo-window-area',0xe5f1ff,8,Math.max(.01,q.width*.92),Math.max(.01,q.height*.92),[q.x+q.nx*.02,q.y,q.z+q.nz*.02],q.ux,0,q.uz,q.nx,0,q.nz);
 return group;
}

export function createPhotoJob({renderer,scene,camera,world,plan,glowObjects=[],environment=null,PathTracer=WebGLPathTracer,raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame,now=()=>performance.now(),onProgress=()=>{},onDone=()=>{},onError=()=>{},onRelease=()=>{}}){
  // Nothing is moved until start(): creating a job never touches the raster scene.
  const parent=world.parent;
  const savedPixelRatio=renderer.getPixelRatio();
  const savedSize=new THREE.Vector2();renderer.getSize(savedSize);
  const renderScene=new THREE.Scene();
  renderScene.background=scene.background;renderScene.environment=environment;
  let hidden=[],attached=false;
  let pt=null,denoise=null,restoreMaterials=null,photoLights=null,frame=0,state='starting',startedAt=0,released=false;

  function attach(){
    renderScene.add(world);
    hidden=glowObjects.filter(o=>o.visible);hidden.forEach(o=>{o.visible=false;});
    attached=true;restoreMaterials=adaptPhotoMaterials(world);photoLights=createPhotoLights(world);renderScene.add(photoLights);
  }
  function release(){
    if(released)return;released=true;
    try{pt?.dispose();}catch{}
    pt=null;if(photoLights){renderScene.remove(photoLights);photoLights.clear();photoLights=null;}denoise?.dispose();denoise=null;restoreMaterials?.();restoreMaterials=null;
    if(attached){
      renderScene.remove(world);
      if(parent)parent.add(world);
      hidden.forEach(o=>{o.visible=true;});
      attached=false;
    }
    renderer.setPixelRatio(savedPixelRatio);renderer.setSize(savedSize.x,savedSize.y,false);
    onRelease();
  }
  // The path tracer counts fractional passes; only whole samples are reported.
  function samplesNow(){return pt?Math.floor(pt.samples):0;}
  function progress(){
    const samples=samplesNow();
    onProgress({samples,target:plan.samples,fraction:Math.min(1,samples/plan.samples),elapsedMs:now()-startedAt,state});
  }
  function step(){
    frame=0;
    if(state!=='running')return;
    try{
      // Yield to browser between passes; avoid submitting a full queue in one frame.
      pt.renderSample();
      progress();
      if(samplesNow()>=plan.samples){state='done';frame=0;onDone({samples:samplesNow(),elapsedMs:now()-startedAt});return;}
      frame=raf(step);
    }catch(e){state='failed';onError(e);release();}
  }

  return{
    get state(){return state;},
    start(){
      if(state!=='starting')return;
      try{
        attach();
        renderer.setPixelRatio(1);renderer.setSize(plan.width,plan.height,false);
        pt=new PathTracer(renderer);
        pt.bounces=plan.bounces;
        pt.renderDelay=0;pt.minSamples=1;pt.fadeDuration=0;pt.rasterizeScene=false;
        pt.synchronizeRenderSize=true;pt.renderScale=1;
        if(pt.textureSize?.set)pt.textureSize.set(plan.textureEdge||1024,plan.textureEdge||1024);
        if(pt.tiles?.set)pt.tiles.set(plan.phone?3:2,plan.phone?3:2);pt.multipleImportanceSampling=true;
        if(PathTracer===WebGLPathTracer){denoise=new DenoiseMaterial({sigma:2.5,kSigma:2,threshold:.18});pt.renderToCanvasCallback=(target,r,quad)=>{const prev=quad.material,clear=r.autoClear;try{denoise.map=target.texture;quad.material=denoise;r.autoClear=false;quad.render(r);}finally{quad.material=prev;r.autoClear=clear;}};}
        pt.setScene(renderScene,camera);
        state='running';startedAt=now();
        frame=raf(step);
      }catch(e){state='failed';onError(e);release();}
    },
    // Save a PNG of what is on the canvas now. Samples are added first, then the canvas is read in the same task.
    snapshot(){
      if(state==='failed'||state==='cancelled'||!pt)return Promise.reject(new Error('Немає готового кадру'));
      // The canvas is read in this same task, so re-present the accumulated frame first (it is cleared after compositing).
      pt.renderSample();
      return new Promise((resolve,reject)=>{renderer.domElement.toBlob(b=>b?resolve(b):reject(new Error('PNG не сформовано')),'image/png');});
    },
    cancel(){
      if(state==='cancelled'||state==='failed')return;
      if(state==='running'||state==='starting')caf?.(frame);
      state='cancelled';frame=0;release();
    },
    // Called when the user leaves the render screen after a finished or cancelled job.
    close(){
      if(state==='running'){caf?.(frame);frame=0;}
      if(state!=='failed'&&state!=='cancelled'){state='closed';}
      release();
    },
  };
}
