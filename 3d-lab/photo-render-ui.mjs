// Render screen for the path-tracing photo render. The 3D view keeps its camera and settings:
// this screen never moves the room camera, and "До 3D" restores the viewport it found.
import {planRender,pathTracingSupport,createPhotoJob,createSkyEnvironment,detectPhone} from './photo-render.mjs';

const CSS=`
#photoRenderScreen{position:fixed;inset:0;z-index:2100;display:none;flex-direction:column;background:#15171b;color:#e9ecef;font:14px/1.4 system-ui,sans-serif}
#photoRenderScreen.open{display:flex}
#photoRenderScreen .photo-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid #2b2f36}
#photoRenderScreen h2{font-size:16px;margin:0 8px 0 0;flex:1 1 auto}
#photoRenderScreen button,#photoRenderScreen select{font:inherit;color:inherit;background:#262a31;border:1px solid #3a4049;border-radius:8px;padding:8px 12px;min-height:40px}
#photoRenderScreen button:disabled{opacity:.45}
#photoRenderScreen .stage{flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:0;padding:8px;overflow:hidden}
#photoRenderScreen canvas{max-width:100%;max-height:100%;object-fit:contain;background:#000}
#photoRenderScreen footer{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-top:1px solid #2b2f36}
#photoRenderScreen progress{width:100%;height:10px}
#photoRenderScreen .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#photoRenderScreen .note{color:#c9cdd3;font-size:13px}
#photoRenderScreen .warn{color:#ffd28a}
`;

function ensureStyle(){if(document.getElementById('photoRenderStyle'))return;const s=document.createElement('style');s.id='photoRenderStyle';s.textContent=CSS;document.head.append(s);}

function collectGlows(world){const out=[];world.traverse(o=>{if(o.name==='custom-glow')out.push(o);});return out;}

export function setupPhotoRender({button,getContext,onFallback=()=>{},notify=()=>{}}){
  ensureStyle();
  const root=document.createElement('section');
  root.id='photoRenderScreen';root.setAttribute('role','dialog');root.setAttribute('aria-label','Фоторендер');
  root.innerHTML=`<div class="photo-toolbar">
      <h2>Фоторендер · path tracing</h2>
      <label class="row">Якість <select id="prQuality"><option value="fast">Швидка</option><option value="high">Висока</option></select></label>
      <button id="prStart" type="button">Почати</button>
      <button id="prCancel" type="button">Скасувати</button>
      <button id="prRepeat" type="button">Повторити</button>
      <button id="prBack" type="button">До 3D</button>
    </div>
    <div class="stage" id="prStage"></div>
    <footer>
      <progress id="prProgress" value="0" max="1"></progress>
      <div class="row"><span id="prStatus" class="note">Готово до запуску</span></div>
      <div class="row">
        <button id="prSave" type="button" disabled>Зберегти PNG</button>
        <button id="prHD" type="button" hidden>Растровий HD (не path tracing)</button>
      </div>
    </footer>`;
  document.body.append(root);

  const $=id=>root.querySelector('#'+id);
  let job=null,pose=null,lastPlan=null,context=null,oldOverflow='',saving=false;

  function setStatus(text,warn=false){const el=$('prStatus');el.textContent=text;el.classList.toggle('warn',warn);}
  function setProgress(p){$('prProgress').value=Math.max(0,Math.min(1,p));}
  function syncButtons(){
    const running=job?.state==='running',done=job?.state==='done',busy=running||job?.state==='starting';
    $('prStart').disabled=busy;$('prCancel').disabled=!busy;$('prRepeat').disabled=!lastPlan;
    $('prSave').disabled=saving||!done;$('prQuality').disabled=busy;$('prStart').disabled=busy||done;
  }
  function hideHD(){$('prHD').hidden=true;}

  function open(){if(root.classList.contains('open'))return;context=getContext();if(!context?.world||context.library){notify('Спочатку побудуйте кімнату');return;}pose=context.roomCamera.capture();oldOverflow=document.body.style.overflow;root.classList.add('open');document.body.style.overflow='hidden';context.onEnter();$('prStage').append(context.renderer.domElement);setStatus('Оберіть якість і натисніть «Почати».');setProgress(0);hideHD();lastPlan=null;const support=pathTracingSupport(context.renderer);if(!support.ok){setStatus('Path tracing недоступний: '+support.reason+'. Доступний растровий HD.',true);$('prHD').hidden=false;}syncButtons();}
  function close(){root.classList.remove('open');document.body.style.overflow=oldOverflow;}

  function start(){
    const ctx=context;
    if(!ctx||!ctx.world||ctx.library||job?.state==='running'||job?.state==='starting')return;
    if(job){job.close();job=null;}
    const support=pathTracingSupport(ctx.renderer);
    if(!support.ok){
      setStatus('Path tracing недоступний на цьому пристрої ('+support.reason+'). Можна запустити растровий HD-рендер, він не є path tracing.',true);
      $('prHD').hidden=false;syncButtons();return;
    }
    hideHD();
    const stageW=ctx.stage.clientWidth,stageH=ctx.stage.clientHeight;
    lastPlan=planRender({stageW,stageH,quality:$('prQuality').value,phone:detectPhone()});
    setStatus('Запуск · '+lastPlan.width+' × '+lastPlan.height+' px · ціль '+lastPlan.samples+' семплів');
    setProgress(0);
    // Indirect light from a neutral sky, owned by this job and disposed with it.
    const sky=createSkyEnvironment();
    const disposeEnv=()=>{sky.dispose();};
    job=createPhotoJob({
      environment:sky,
      renderer:ctx.renderer,scene:ctx.scene,camera:ctx.camera,world:ctx.world,plan:lastPlan,glowObjects:collectGlows(ctx.world),
      onProgress:p=>{setProgress(p.fraction);setStatus('Семпли '+p.samples+' / '+p.target+' · '+(p.elapsedMs/1000).toFixed(1)+' с');syncButtons();},
      onDone:d=>{setStatus('Готово · '+d.samples+' семплів · '+(d.elapsedMs/1000).toFixed(1)+' с. Збережіть PNG або повторіть.');syncButtons();},
      onError:e=>{setStatus('Фоторендер зупинено: '+(e?.message||e)+'. Можна запустити растровий HD.',true);$('prHD').hidden=false;syncButtons();},
      onRelease:()=>{disposeEnv();},
    });
    // The renderer's own canvas is moved into this overlay while the job runs; back() puts it back.
    syncButtons();job.start();
    syncButtons();
    setTimeout(syncButtons,0);
  }

  function stopJob(){if(job){job.cancel();job=null;}}
  function back(){
    const ctx=context;
    if(job){job.close();job=null;}
    close();context=null;lastPlan=null;
    if(ctx){ctx.stage.append(ctx.renderer.domElement);ctx.onExit();if(pose)ctx.roomCamera.restore(pose);ctx.schedule();}pose=null;
  }

  $('prStart').onclick=start;
  $('prCancel').onclick=()=>{stopJob();setStatus('Скасовано. Камеру й налаштування не змінено.');setProgress(0);syncButtons();};
  $('prRepeat').onclick=()=>{if(saving)return;stopJob();start();};
  $('prBack').onclick=back;
  $('prHD').onclick=()=>{back();onFallback();};
  $('prSave').onclick=async()=>{
    try{
      if(!job||job.state!=='done'||saving)return;saving=true;syncButtons();const plan=lastPlan;
      const blob=await job.snapshot();
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='A-CEIL-path-'+plan.width+'x'+plan.height+'-'+plan.samples+'.png';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      setStatus('PNG підготовлено · '+plan.width+' × '+plan.height+' px');
    }catch(e){setStatus('PNG не збережено: '+(e?.message||e),true);}finally{saving=false;syncButtons();}
  };
  button?.addEventListener('click',open);
  syncButtons();

  return{
    open,
    contextLost(){if(!root.classList.contains('open'))return;stopJob();setStatus('Графічний контекст втрачено. Поверніться до 3D або спробуйте HD після відновлення GPU.',true);$('prHD').hidden=false;syncButtons();},
    isOpen:()=>root.classList.contains('open'),
    back,
  };
}
