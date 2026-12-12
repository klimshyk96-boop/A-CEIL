// Photo render with path tracing (three-gpu-pathtracer). Local GPU only: no paid API, no server.
// The raster scene stays untouched: its room geometry is moved into a separate path-trace scene
// for the duration of a job, and the raster-only glow sprites are hidden so light is counted once.
import * as THREE from 'three';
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
export function adaptPhotoMaterials(world){
 const changes=[],owned=new Set();let released=false;
 world.traverse(o=>{if(!o.isMesh||!o.visible||!o.material||Array.isArray(o.material))return;const src=o.material;
 if(o.name==='floating-wall-wash'||o.name==='custom-glow'){changes.push({o,visible:o.visible});o.visible=false;return;}
 let m;if(src.isMeshBasicMaterial){const luminous=o.name==='window-exterior'||o.name==='floating-recessed-diffuser';m=new THREE.MeshStandardMaterial({color:src.color,roughness:.8,map:src.map,side:THREE.DoubleSide,emissive:luminous?src.color:0,emissiveMap:luminous?src.map:null,emissiveIntensity:luminous?(o.name==='window-exterior'?.85:1.8):0});}else if(src.isMeshStandardMaterial){m=src.clone();m.lightMap=null;m.aoMap=null;m.bumpMap=null;if(src.emissiveMap?.channel>0){m.emissiveMap=null;m.emissive.set(0);m.emissiveIntensity=0;}if(o.name==='ceiling-membrane'||o.name==='wall-cornice-membrane-strip'){m.emissive.set(0);m.emissiveIntensity=0;}if(o.name==='window-glazing'&&m.isMeshPhysicalMaterial){m.transmission=.94;m.ior=1.45;m.roughness=.08;m.transparent=false;m.opacity=1;m.depthWrite=true;m.color.set(0xf5faff);m.metalness=0;}if(o.name==='continuous-light-diffuser'||src.emissiveIntensity>1&&src.emissive?.getHex()!==0){m.emissiveIntensity=src.emissiveIntensity*3;}}
 else return;
 changes.push({o,src});owned.add(m);o.material=m;
 });
 return()=>{if(released)return;released=true;for(const c of changes){if(c.src)c.o.material=c.src;else c.o.visible=c.visible;}for(const m of owned)m.dispose();};
}

export function createPhotoJob({renderer,scene,camera,world,plan,glowObjects=[],environment=null,PathTracer=WebGLPathTracer,raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame,now=()=>performance.now(),onProgress=()=>{},onDone=()=>{},onError=()=>{},onRelease=()=>{}}){
  // Nothing is moved until start(): creating a job never touches the raster scene.
  const parent=world.parent;
  const savedPixelRatio=renderer.getPixelRatio();
  const savedSize=new THREE.Vector2();renderer.getSize(savedSize);
  const renderScene=new THREE.Scene();
  renderScene.background=scene.background;renderScene.environment=environment;
  let hidden=[],attached=false;
  let pt=null,denoise=null,restoreMaterials=null,frame=0,state='starting',startedAt=0,released=false;

  function attach(){
    renderScene.add(world);
    hidden=glowObjects.filter(o=>o.visible);hidden.forEach(o=>{o.visible=false;});
    attached=true;restoreMaterials=adaptPhotoMaterials(world);
  }
  function release(){
    if(released)return;released=true;
    try{pt?.dispose();}catch{}
    pt=null;denoise?.dispose();denoise=null;restoreMaterials?.();restoreMaterials=null;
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
        if(pt.tiles?.set)pt.tiles.set(plan.phone?3:2,plan.phone?3:2);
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
