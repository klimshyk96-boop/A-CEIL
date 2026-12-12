// Photo PRO screen. The raster renderer canvas is never moved: the job draws into its own output canvas,
// which this screen shows while it fills in. "До 3D" restores the room camera pose it found.
import {proPlan,proSupport,createProJob,detectPhone} from './photo-pro.mjs';

const CSS=`
#photoProScreen{position:fixed;inset:0;z-index:2100;display:none;flex-direction:column;background:#15171b;color:#e9ecef;font:14px/1.4 system-ui,sans-serif}
#photoProScreen.open{display:flex}
#photoProScreen .pro-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid #2b2f36}
#photoProScreen h2{font-size:16px;margin:0 8px 0 0;flex:1 1 auto}
#photoProScreen button,#photoProScreen select{font:inherit;color:inherit;background:#262a31;border:1px solid #3a4049;border-radius:8px;padding:8px 12px;min-height:40px}
#photoProScreen button:disabled{opacity:.45}
#photoProScreen .stage{flex:1 1 auto;display:flex;align-items:center;justify-content:center;min-height:0;padding:8px;overflow:hidden}
#photoProScreen .stage canvas{max-width:100%;max-height:100%;object-fit:contain;background:#000}
#photoProScreen footer{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-top:1px solid #2b2f36}
#photoProScreen progress{width:100%;height:10px}
#photoProScreen .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
#photoProScreen .note{color:#c9cdd3;font-size:13px}
#photoProScreen .warn{color:#ffd28a}
`;

function ensureStyle(){if(document.getElementById('photoProStyle'))return;const s=document.createElement('style');s.id='photoProStyle';s.textContent=CSS;document.head.append(s);}

export function setupPhotoPro({button,getContext,onFallback=()=>{},notify=()=>{},clientButton=null}){
  ensureStyle();
  const root=document.createElement('section');
  root.id='photoProScreen';root.setAttribute('role','dialog');root.setAttribute('aria-label','Photo PRO');
  root.innerHTML=`<div class="pro-toolbar">
      <h2>📷 Photo PRO</h2>
      <label class="row">Якість <select id="proQuality"><option value="fast">Швидка · 1–3 с</option><option value="high">Якісна · 3–8 с</option></select></label>
      <button id="proStart" type="button">Почати</button>
      <button id="proCancel" type="button">Скасувати</button>
      <button id="proRepeat" type="button">Повторити</button>
      <button id="proBack" type="button">До 3D</button>
    </div>
    <div class="stage" id="proStage"></div>
    <footer>
      <progress id="proProgress" value="0" max="1"></progress>
      <div class="row"><span id="proStatus" class="note">Готово до запуску</span></div>
      <div class="row">
        <button id="proSave" type="button" disabled>Зберегти PNG</button>
        <button id="proHD" type="button" hidden>Фото HD (растрове, без покращень PRO)</button>
      </div>
    </footer>`;
  document.body.append(root);

  const $=id=>root.querySelector('#'+id);
  let job=null,pose=null,lastPlan=null,oldOverflow='',saving=false;

  function setStatus(text,warn=false){const el=$('proStatus');el.textContent=text;el.classList.toggle('warn',warn);}
  function setProgress(p){$('proProgress').value=Math.max(0,Math.min(1,p));}
  function syncButtons(){
    const ctx=getContext();const busy=job?.state==='running'||job?.state==='starting';const ready=job?.state==='done';
    $('proStart').disabled=busy;$('proCancel').disabled=!busy;$('proRepeat').disabled=!lastPlan;
    $('proSave').disabled=!(ready||job?.state==='running')||saving;
    $('proQuality').disabled=busy;
  }
  function open(){root.classList.add('open');oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
  function close(){root.classList.remove('open');document.body.style.overflow=oldOverflow;}
  function stopJob(){if(job){const j=job;job=null;j.cancel();}}

  function start(){
    const ctx=getContext();
    if(!ctx||!ctx.world||ctx.library){notify('Спочатку побудуйте кімнату');return;}
    const support=proSupport(ctx.renderer);
    if(!support.ok){
      setStatus('Photo PRO недоступний на цьому пристрої ('+support.reason+'). Можна відкрити Фото HD, він без покращень PRO.',true);
      $('proHD').hidden=false;syncButtons();return;
    }
    $('proHD').hidden=true;
    pose=ctx.roomCamera.capture();
    const plan=proPlan({stageW:ctx.stage.clientWidth,stageH:ctx.stage.clientHeight,quality:$('proQuality').value,phone:detectPhone()});
    lastPlan=plan;
    setProgress(0);setStatus('Підготовка · '+plan.width+' × '+plan.height+' px · '+plan.passes+' проходів'+(plan.ss>1?' · ×'+plan.ss+' згладжування':''));
    ctx.onEnter();
    open();
    const created=createProJob({
      renderer:ctx.renderer,scene:ctx.scene,camera:ctx.camera,plan,
      ensureHigh:()=>ctx.ensureHigh(),
      onProgress:p=>{setProgress(p.fraction);setStatus('Прохід '+p.samples+' / '+p.target+' · '+(p.elapsedMs/1000).toFixed(1)+' с');syncButtons();},
      onDone:d=>{setStatus('Готово · '+d.samples+' проходів · '+(d.elapsedMs/1000).toFixed(1)+' с. Збережіть PNG або повторіть.');syncButtons();},
      onError:e=>{setStatus('Photo PRO зупинено: '+(e?.message||e)+'. Можна відкрити Фото HD.',true);$('proHD').hidden=false;syncButtons();},
      onRelease:()=>{ctx.onExit();},
    });
    job=created;
    created.start();
    if(created.state==='failed'){syncButtons();return;}
    if(created.canvas)$('proStage').replaceChildren(created.canvas);
    // The room may have been rebuilt for the high-quality build; put the camera back where the user was.
    ctx.roomCamera.restore(pose);
    syncButtons();
  }

  function back(){
    const ctx=getContext();
    const j=job;job=null;
    if(j)j.close();
    $('proStage').replaceChildren();
    close();
    if(ctx){if(pose)ctx.roomCamera.restore(pose);ctx.schedule();}
    syncButtons();
  }

  $('proStart').onclick=start;
  $('proCancel').onclick=()=>{stopJob();setStatus('Скасовано. Камеру й налаштування не змінено.');setProgress(0);syncButtons();};
  $('proRepeat').onclick=()=>{stopJob();$('proStage').replaceChildren();start();};
  $('proBack').onclick=back;
  $('proHD').onclick=()=>{back();onFallback();};
  $('proSave').onclick=async()=>{
    if(!job||saving)return;
    saving=true;syncButtons();
    try{
      const blob=await job.snapshot();
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='A-CEIL-PRO-'+lastPlan.width+'x'+lastPlan.height+'.png';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      notify('PNG збережено · '+lastPlan.width+' × '+lastPlan.height+' px');
    }catch(e){setStatus('PNG не збережено: '+(e?.message||e),true);}
    finally{saving=false;syncButtons();}
  };
  button?.addEventListener('click',()=>{if(root.classList.contains('open'))return;start();});
  clientButton?.addEventListener('click',()=>{if(root.classList.contains('open'))return;start();});
  syncButtons();

  return{
    contextLost(){if(!root.classList.contains('open'))return;stopJob();setStatus('Графічний контекст втрачено. Поверніться до 3D і спробуйте ще раз.',true);$('proHD').hidden=false;syncButtons();},
    isOpen:()=>root.classList.contains('open'),
    back,
  };
}
