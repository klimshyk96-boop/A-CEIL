// Photo render with path tracing (three-gpu-pathtracer). Local GPU only: no paid API, no server.
// The raster scene stays untouched: its room geometry is moved into a separate path-trace scene
// for the duration of a job, and the raster-only glow sprites are hidden so light is counted once.
import * as THREE from 'three';
import {WebGLPathTracer,GradientEquirectTexture} from 'three-gpu-pathtracer';

export const RENDER_PRESETS={
  fast:{maxEdge:1024,phoneMaxEdge:800,samples:48,phoneSamples:24,bounces:4},
  high:{maxEdge:1920,phoneMaxEdge:1200,samples:192,phoneSamples:96,bounces:6},
};
// Memory budget (float render targets): about 16 bytes per pixel per buffer.
export const MAX_PIXELS={desktop:2500000,phone:1200000};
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
  return{width:w,height:h,samples:phone?preset.phoneSamples:preset.samples,bounces:preset.bounces,quality:RENDER_PRESETS[quality]?quality:'fast',phone};
}

// The job. Injectable pieces (PathTracer, timers) keep it testable without a GPU.
// Neutral sky for indirect light. The path tracer needs an equirect map, so the raster room environment is not used.
export function createSkyEnvironment(){
  const sky=new GradientEquirectTexture(16);
  sky.topColor.set(0xd4dce6);sky.bottomColor.set(0x6d6860);sky.update();
  return sky;
}

export function createPhotoJob({renderer,scene,camera,world,plan,glowObjects=[],environment=null,PathTracer=WebGLPathTracer,raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame,now=()=>performance.now(),onProgress=()=>{},onDone=()=>{},onError=()=>{},onRelease=()=>{}}){
  // Nothing is moved until start(): creating a job never touches the raster scene.
  const parent=world.parent;
  const savedPixelRatio=renderer.getPixelRatio();
  const savedSize=new THREE.Vector2();renderer.getSize(savedSize);
  const renderScene=new THREE.Scene();
  renderScene.background=scene.background;renderScene.environment=environment;
  let hidden=[],attached=false;
  let pt=null,frame=0,state='starting',startedAt=0,released=false;

  function attach(){
    renderScene.add(world);
    hidden=glowObjects.filter(o=>o.visible);hidden.forEach(o=>{o.visible=false;});
    attached=true;
  }
  function release(){
    if(released)return;released=true;
    try{pt?.dispose();}catch{}
    pt=null;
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
      const t0=now();
      do{pt.renderSample();}while(samplesNow()<plan.samples&&now()-t0<FRAME_BUDGET_MS);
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
