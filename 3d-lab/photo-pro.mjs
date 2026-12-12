// Photo PRO: an improved raster render of the current room, not path tracing and not AI.
// It uses the same scene, camera pose, materials, colours and lights as the interactive 3D.
// Improvements over "Фото HD": supersampling with jittered accumulation (real anti-aliasing),
// screen-space ambient occlusion for contact shadows (GTAO), and a progressive frame that
// fills in pass by pass. Nothing is moved out of the raster scene; all temporary state is
// restored in release(), including after cancel, error and context loss.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';

// fast: one pass, about 1–3 s on a desktop GPU target. high: jittered passes at 2x supersampling.
export const PRO_PRESETS={
  fast:{ss:1,passes:1,phoneSs:1,phonePasses:1,maxEdge:1600,phoneMaxEdge:1024},
  high:{ss:2,passes:8,phoneSs:1,phonePasses:4,maxEdge:2048,phoneMaxEdge:1280},
};
// Limits: exported PNG long edge never exceeds 2048 px. Render buffers are capped per device.
export const PRO_LIMITS={outDesktop:2500000,outPhone:1200000,renderDesktop:12000000,renderPhone:4200000,maxExport:2048};
export const FRAME_MS=34;

export function detectPhone(nav=globalThis.navigator){
  const ua=nav?.userAgent||'';
  return /iPhone|iPad|iPod|Android/i.test(ua)||(/Macintosh/.test(ua)&&(nav?.maxTouchPoints||0)>1);
}

// Plan the frame. Returns output size (PNG), supersampling factor, and number of accumulated passes.
export function proPlan({stageW,stageH,quality='fast',phone=false}){
  const preset=PRO_PRESETS[quality]||PRO_PRESETS.fast,q=PRO_PRESETS[quality]?quality:'fast';
  const aspect=Math.max(1,stageW)/Math.max(1,stageH),edge=Math.min(PRO_LIMITS.maxExport,phone?preset.phoneMaxEdge:preset.maxEdge);
  let w=aspect>=1?edge:edge*aspect,h=aspect>=1?edge/aspect:edge;
  const outLimit=phone?PRO_LIMITS.outPhone:PRO_LIMITS.outDesktop;
  const k=Math.min(1,Math.sqrt(outLimit/(w*h)));
  w=Math.max(16,Math.round(w*k));h=Math.max(16,Math.round(h*k));
  const renderLimit=phone?PRO_LIMITS.renderPhone:PRO_LIMITS.renderDesktop;
  let ss=phone?preset.phoneSs:preset.ss;
  while(ss>1&&(w*ss)*(h*ss)>renderLimit)ss-=1;
  if((w*ss)*(h*ss)>renderLimit){const s=Math.sqrt(renderLimit/((w*ss)*(h*ss)));w=Math.max(16,Math.floor(w*s));h=Math.max(16,Math.floor(h*s));}
  return{width:w,height:h,renderWidth:w*ss,renderHeight:h*ss,ss,passes:phone?preset.phonePasses:preset.passes,quality:q,phone};
}

// Halton sequence gives well-spread sub-pixel offsets for accumulation.
export function haltonOffset(index,base){let f=1,r=0,i=index;while(i>0){f/=base;r+=f*(i%base);i=Math.floor(i/base);}return r;}
export function passOffset(i){return{x:haltonOffset(i+1,2)-.5,y:haltonOffset(i+1,3)-.5};}

// Support check: WebGL 2 with float color buffers, which the composer needs.
export function proSupport(renderer){
  const gl=renderer?.getContext?.();
  if(!gl)return{ok:false,reason:'WebGL недоступний'};
  if(!/WebGL 2/.test(String(gl.getParameter(gl.VERSION)||'')))return{ok:false,reason:'потрібен WebGL 2'};
  if(!gl.getExtension('EXT_color_buffer_float'))return{ok:false,reason:'немає EXT_color_buffer_float'};
  const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE)||0;
  if(maxTexture<2048)return{ok:false,reason:'замала максимальна текстура ('+maxTexture+')'};
  return{ok:true,reason:'',maxTexture};
}

// Creates the job. Everything device-specific is injected, so the lifecycle is testable without a GPU.
// ensureHigh() switches the room to the high-quality build and returns a restore function.
export function createProJob({renderer,scene,camera,plan,ensureHigh=()=>()=>{},createComposer=defaultComposer,
  raf=globalThis.requestAnimationFrame,caf=globalThis.cancelAnimationFrame,now=()=>performance.now(),
  makeCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;},
  onProgress=()=>{},onDone=()=>{},onError=()=>{},onRelease=()=>{}}){
  const savedPixelRatio=renderer.getPixelRatio();
  const savedSize=new THREE.Vector2();renderer.getSize(savedSize);
  let state='starting',frame=0,pass=0,startedAt=0,released=false,restoreQuality=null,composer=null,out=null,ctx2d=null;

  function release(){
    if(released)return;released=true;
    try{composer?.dispose?.();}catch{}
    composer=null;
    try{camera.clearViewOffset();}catch{}
    try{renderer.setPixelRatio(savedPixelRatio);renderer.setSize(savedSize.x,savedSize.y,false);}catch{}
    const restore=restoreQuality;restoreQuality=null;
    try{restore?.();}catch{}
    if(out){out.width=0;out.height=0;}out=null;ctx2d=null;
    onRelease();
  }
  function fail(e){state='failed';frame=0;try{onError(e);}finally{release();}}

  // One pass: jittered render, then composite it into the accumulated output (2D, in the same task).
  function renderPass(){
    const o=passOffset(pass),w=plan.renderWidth,h=plan.renderHeight;
    camera.setViewOffset(w,h,o.x,o.y,w,h);
    composer.render();
    camera.clearViewOffset();
    ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='high';
    ctx2d.globalAlpha=1/(pass+1);
    ctx2d.drawImage(renderer.domElement,0,0,plan.width,plan.height);
    ctx2d.globalAlpha=1;
    pass+=1;
    const fraction=pass/plan.passes;
    onProgress({samples:pass,target:plan.passes,fraction,elapsedMs:now()-startedAt,state,stage:'render'});
  }
  function step(){
    frame=0;if(state!=='running')return;
    try{
      renderPass();
      if(pass>=plan.passes){state='done';onDone({samples:pass,elapsedMs:now()-startedAt});return;}
      frame=raf(step);
    }catch(e){fail(e);}
  }

  return{
    get state(){return state;},
    get canvas(){return out;},
    get progress(){return plan.passes?pass/plan.passes:0;},
    start(){
      if(state!=='starting')return;
      try{
        startedAt=now();
        restoreQuality=ensureHigh()||null;
        renderer.setPixelRatio(1);renderer.setSize(plan.renderWidth,plan.renderHeight,false);
        out=makeCanvas(plan.width,plan.height);ctx2d=out.getContext('2d',{alpha:false});
        ctx2d.fillStyle='#000';ctx2d.fillRect(0,0,plan.width,plan.height);
        composer=createComposer(renderer,scene,camera,plan);
        state='running';
        frame=raf(step);
      }catch(e){fail(e);}
    },
    // The accumulated output only holds whole passes, so it can be read at any time while running or done.
    snapshot(){
      if(!out||(state!=='done'&&state!=='running'))return Promise.reject(new Error('Немає готового кадру'));
      return new Promise((resolve,reject)=>{out.toBlob(b=>b?resolve(b):reject(new Error('PNG не сформовано')),'image/png');});
    },
    cancel(){
      if(state==='cancelled'||state==='failed'||state==='closed')return;
      if(state==='running'||state==='starting')caf?.(frame);
      frame=0;state='cancelled';release();
    },
    close(){
      if(state==='running')caf?.(frame);
      frame=0;if(state!=='failed'&&state!=='cancelled')state='closed';
      release();
    },
    release,
  };
}

// Default composer: scene pass, GTAO contact occlusion, light bloom, output tone mapping, FXAA only at 1x.
export function defaultComposer(renderer,scene,camera,plan){
  const composer=new EffectComposer(renderer);composer.setPixelRatio(1);composer.setSize(plan.renderWidth,plan.renderHeight);
  const parts=[];
  const render=new RenderPass(scene,camera);composer.addPass(render);parts.push(render);
  const gtao=new GTAOPass(scene,camera,plan.renderWidth,plan.renderHeight);
  gtao.output=GTAOPass.OUTPUT.Default;gtao.blendIntensity=.85;
  gtao.updateGtaoMaterial({radius:.12,distanceExponent:1,thickness:1,scale:1,samples:plan.phone?8:16});
  gtao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:4,rings:2,samples:plan.phone?8:16});
  composer.addPass(gtao);parts.push(gtao);
  const bloom=new UnrealBloomPass(new THREE.Vector2(plan.renderWidth,plan.renderHeight),.08,.2,1.5);
  composer.addPass(bloom);parts.push(bloom);
  const output=new OutputPass();composer.addPass(output);parts.push(output);
  if(plan.ss===1){const aa=new ShaderPass(FXAAShader);aa.uniforms.resolution.value.set(1/plan.renderWidth,1/plan.renderHeight);composer.addPass(aa);parts.push(aa);}
  const dispose=composer.dispose.bind(composer);
  composer.dispose=()=>{for(const p of parts)p.dispose?.();dispose();};
  return composer;
}
