// Photo PRO regression tests. No GPU: renderer, camera, composer and canvases are injected fakes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {proPlan,proSupport,haltonOffset,passOffset,createProJob,PRO_LIMITS,PRO_PRESETS} from './photo-pro.mjs';

// Budgets
{
  const d=proPlan({stageW:1280,stageH:800,quality:'high',phone:false});
  assert.ok(Math.max(d.width,d.height)<=PRO_LIMITS.maxExport,'PNG long edge capped at 2048');
  assert.ok(d.width*d.height<=PRO_LIMITS.outDesktop,'desktop output pixels capped');
  assert.equal(d.ss,2,'desktop high uses 2x supersampling');
  assert.equal(d.passes,PRO_PRESETS.high.passes);
  assert.ok(d.renderWidth*d.renderHeight<=PRO_LIMITS.renderDesktop,'desktop render buffer capped');
  assert.equal(d.renderWidth,d.width*2);
  const f=proPlan({stageW:1280,stageH:800,quality:'fast',phone:false});
  assert.equal(f.ss,1);assert.equal(f.passes,1);
  const p=proPlan({stageW:390,stageH:844,quality:'high',phone:true});
  assert.equal(p.ss,1,'phone never supersamples');
  assert.equal(p.passes,PRO_PRESETS.high.phonePasses);
  assert.ok(p.width*p.height<=PRO_LIMITS.outPhone,'phone output pixels capped');
  assert.ok(Math.max(p.width,p.height)<=PRO_PRESETS.high.phoneMaxEdge);
  assert.ok(p.renderWidth*p.renderHeight<=PRO_LIMITS.renderPhone);
  const huge=proPlan({stageW:9000,stageH:3000,quality:'high',phone:false});
  assert.ok(Math.max(huge.width,huge.height)<=PRO_LIMITS.maxExport,'wide stage still capped');
  assert.ok(huge.renderWidth*huge.renderHeight<=PRO_LIMITS.renderDesktop);
  assert.equal(proPlan({stageW:800,stageH:800,quality:'bogus'}).quality,'fast','unknown quality falls back to fast');
}

// Support check
{
  const gl=(o={})=>({VERSION:'WebGL 2.0',ext:{EXT_color_buffer_float:{}},max:4096,...o});
  const mk=g=>({getContext:()=>({getParameter:p=>p===g.VERSION_KEY?g.VERSION:(p==='VERSION'?g.VERSION:g.max),
    getExtension:n=>g.ext[n]||null,VERSION:'VERSION',MAX_TEXTURE_SIZE:'MAX_TEXTURE_SIZE'})});
  const fake=g=>({getContext:()=>({VERSION:'VERSION',MAX_TEXTURE_SIZE:'MAX_TEXTURE_SIZE',getParameter:p=>p==='VERSION'?g.VERSION:g.max,getExtension:n=>g.ext[n]||null})});
  assert.equal(proSupport(fake(gl())).ok,true);
  assert.match(proSupport(fake(gl({VERSION:'WebGL 1.0'}))).reason,/WebGL 2/);
  assert.match(proSupport(fake(gl({ext:{}}))).reason,/EXT_color_buffer_float/);
  assert.match(proSupport(fake(gl({max:1024}))).reason,/текстур/);
  assert.equal(proSupport({getContext:()=>null}).ok,false);
  void mk;
}

// Jitter is distinct, centred, and bounded
{
  const seen=new Set();
  for(let i=0;i<8;i++){const o=passOffset(i);assert.ok(o.x>-.5&&o.x<.5&&o.y>-.5&&o.y<.5);seen.add(o.x.toFixed(4)+','+o.y.toFixed(4));}
  assert.equal(seen.size,8,'eight passes get eight distinct offsets');
  assert.ok(Math.abs(haltonOffset(1,2)-.5)<1e-9);
}

// Fakes
function fakeEnv({passes=3,throwAtPass=-1,throwOnEnsure=false}={}){
  const log={restoreCalls:0,composerDisposed:0,rendered:0,clearOffset:0,setOffsets:[],draws:[],sizes:[],toBlobs:0,ensureCalls:0,released:0,errors:[],done:[],progress:[],canvases:[]};
  let queue=[];let rafId=0;
  const raf=cb=>{const id=++rafId;queue.push({id,cb});return id;};
  const caf=id=>{queue=queue.filter(q=>q.id!==id);};
  const frames=()=>{const q=queue;queue=[];q.forEach(x=>x.cb());};
  const renderer={pixelRatio:2,size:{x:800,y:600},getPixelRatio(){return this.pixelRatio},getSize(v){v.set(this.size.x,this.size.y)},setPixelRatio(p){this.pixelRatio=p},setSize(w,h){this.size={x:w,y:h};log.sizes.push([w,h])},getContext:()=>({VERSION:'WebGL 2.0',getParameter:()=>4096,getExtension:()=>({})}),domElement:{}};
  const camera={clearViewOffset(){log.clearOffset++},setViewOffset(...a){log.setOffsets.push(a)}};
  const ensureHigh=()=>{log.ensureCalls++;if(throwOnEnsure)throw new Error('ensure failed');return()=>{log.restoreCalls++};};
  const createComposer=()=>({render(){if(log.rendered===throwAtPass)throw new Error('gpu lost');log.rendered++;},dispose(){log.composerDisposed++}});
  const makeCanvas=(w,h)=>{const c={width:w,height:h,ops:[]};c.getContext=()=>({set fillStyle(v){},fillRect(){},imageSmoothingEnabled:false,imageSmoothingQuality:'',globalAlpha:1,drawImage(src,x,y,w2,h2){log.draws.push({alpha:this.globalAlpha,w:w2,h:h2})}});c.toBlob=cb=>{log.toBlobs++;cb({type:'image/png',size:10});};log.canvases.push(c);return c;};
  return{log,renderer,camera,raf,caf,frames,ensureHigh,createComposer,makeCanvas,get pending(){return queue.length}};
}
function runJob(env,plan,extra={}){
  const job=createProJob({renderer:env.renderer,scene:{},camera:env.camera,plan,ensureHigh:env.ensureHigh,createComposer:env.createComposer,raf:env.raf,caf:env.caf,now:()=>0,makeCanvas:env.makeCanvas,
    onProgress:p=>env.log.progress.push(p.fraction),onDone:d=>env.log.done.push(d),onError:e=>env.log.errors.push(e),onRelease:()=>{env.log.released++;},...extra});
  return job;
}
const plan={width:40,height:30,renderWidth:80,renderHeight:60,ss:2,passes:3,quality:'high',phone:false};

// Lifecycle: three passes, progress, accumulation weights, done, PNG, release restores everything
{
  const env=fakeEnv();const job=runJob(env,plan);
  job.start();assert.equal(job.state,'running');
  assert.equal(env.log.ensureCalls,1);assert.deepEqual(env.log.sizes[0],[80,60],'renderer uses supersampled size');
  assert.equal(env.renderer.pixelRatio,1,'pixel ratio pinned to 1 during the job');
  assert.equal(env.pending,1);
  env.frames();env.frames();env.frames();
  assert.equal(job.state,'done');
  assert.deepEqual(env.log.progress,[1/3,2/3,1],'real progress per pass');
  assert.deepEqual(env.log.draws.map(d=>+d.alpha.toFixed(3)),[1,.5,+(1/3).toFixed(3)],'running average weights');
  assert.equal(env.log.setOffsets.length,3,'each pass is jittered');
  assert.equal(env.log.clearOffset,3,'view offset cleared after every pass');
  assert.equal(env.log.released,0,'done keeps the output until the screen closes');
  const blob=await job.snapshot();assert.equal(blob.type,'image/png');assert.equal(env.log.toBlobs,1);
  job.close();
  assert.equal(job.state,'closed');
  assert.equal(env.log.restoreCalls,1,'quality restored once');
  assert.equal(env.log.composerDisposed,1,'composer disposed');
  assert.equal(env.log.released,1,'onRelease once');
  assert.deepEqual(env.renderer.size,{x:800,y:600},'renderer size restored');
  assert.equal(env.renderer.pixelRatio,2,'pixel ratio restored');
  assert.equal(env.log.canvases[0].width,0,'output canvas freed');
  job.close();job.cancel();env.frames();
  assert.equal(env.log.released,1,'release is idempotent');
  assert.equal(env.log.restoreCalls,1);
  await assert.rejects(job.snapshot(),/Немає готового кадру/,'no PNG after the output is freed');
}

// Cancel mid-run: stops frames, restores everything, nothing renders afterwards
{
  const env=fakeEnv();const job=runJob(env,plan);
  job.start();env.frames();
  assert.equal(env.log.rendered,1);
  job.cancel();
  assert.equal(job.state,'cancelled');
  assert.equal(env.pending,0,'pending frame cancelled');
  env.frames();
  assert.equal(env.log.rendered,1,'no pass after cancel');
  assert.equal(env.log.restoreCalls,1);assert.equal(env.log.composerDisposed,1);assert.equal(env.log.released,1);
  job.cancel();assert.equal(env.log.released,1,'second cancel does nothing');
  await assert.rejects(job.snapshot());
}

// GPU error during a pass: reported, released, no black frame saved
{
  const env=fakeEnv({throwAtPass:1});const job=runJob(env,plan);
  job.start();env.frames();env.frames();
  assert.equal(job.state,'failed');
  assert.equal(env.log.errors.length,1);assert.match(String(env.log.errors[0].message),/gpu lost/);
  assert.equal(env.log.restoreCalls,1);assert.equal(env.log.released,1);
  await assert.rejects(job.snapshot());
}

// Failure before the first pass (quality rebuild throws): nothing is left half-applied
{
  const env=fakeEnv({throwOnEnsure:true});const job=runJob(env,plan);
  job.start();
  assert.equal(job.state,'failed');
  assert.equal(env.log.errors.length,1);
  assert.equal(env.log.restoreCalls,0,'no restore for a rebuild that never happened');
  assert.equal(env.log.composerDisposed,0,'no composer was created');
  assert.equal(env.log.released,1);
  assert.equal(env.renderer.pixelRatio,2,'renderer pixel ratio restored');
}

// Source checks: the lab no longer loads the path tracer; Photo PRO UI keeps the screen contract
{
  const lab=fs.readFileSync(new URL('./lab.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(lab,/photo-render-ui\.mjs/,'path tracing UI is not wired');
  assert.match(lab,/setupPhotoPro\(/);
  assert.match(lab,/ensureHigh:photoHighQuality/);
  const ui=fs.readFileSync(new URL('./photo-pro-ui.mjs',import.meta.url),'utf8');
  assert.match(ui,/z-index:2100/);
  for(const id of ['proStart','proCancel','proRepeat','proBack','proSave','proHD','proQuality','proProgress','proStatus'])assert.match(ui,new RegExp('id="'+id+'"'));
  assert.doesNotMatch(ui,/<header>/);
  assert.match(ui,/roomCamera\.restore\(pose\)/,'camera restored after start and back');
  assert.doesNotMatch(ui,/appendChild\(ctx\.renderer|stage\.append\(ctx\.renderer/,'renderer canvas is never moved');
}
console.log('photo pro PASS: budgets, support check, jitter, lifecycle, progress, cancel, error, rebuild failure, source contract');
