// Photo PRO screen. The raster renderer canvas is never moved: the job draws into its own output canvas,
// which this screen shows while it fills in. "До 3D" restores the room camera pose it found.
import {proPlan,proSupport,createProJob,detectPhone} from './photo-pro.mjs';
import {makePhotoFile,canSharePhoto,sharePhoto} from './photo-share.mjs';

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
  root.id='photoProScreen';root.setAttribute('role','dialog');root.setAttribute('aria-label','Зберегти фото');
  root.innerHTML=`<div class="pro-toolbar">
      <h2>📷 Зберегти фото</h2>
      <button id="proCancel" type="button">Скасувати</button>
      <button id="proRepeat" type="button">Повторити</button>
      <button id="proBack" type="button">До 3D</button>
    </div>
    <div class="stage" id="proStage"></div>
    <footer>
      <progress id="proProgress" value="0" max="1"></progress>
      <div class="row"><span id="proStatus" class="note">Готово до запуску</span></div>
      <div class="row">
        <button id="proShare" type="button" disabled>↗ Поділитися</button>
        <button id="proSave" type="button" disabled>Зберегти PNG</button>
        <button id="proHD" type="button" hidden>Зберегти стандартне фото</button>
      </div>
    </footer>`;
  document.body.append(root);

  const $=id=>root.querySelector('#'+id);
  let job=null,pose=null,lastPlan=null,oldOverflow='',saving=false,readyFile=null,sharing=false;

  function setStatus(text,warn=false){const el=$('proStatus');el.textContent=text;el.classList.toggle('warn',warn);}
  function setProgress(p){$('proProgress').value=Math.max(0,Math.min(1,p));}
  function syncButtons(){
    const busy=job?.state==='running'||job?.state==='starting';const ready=job?.state==='done';
    $('proCancel').disabled=!busy;$('proRepeat').disabled=busy||saving||sharing||!lastPlan;
    $('proSave').disabled=!ready||saving||!readyFile||sharing;
    $('proShare').disabled=!ready||!readyFile||sharing||saving;
    $('proBack').disabled=sharing;
  }
  function open(){if(root.classList.contains('open'))return;oldOverflow=document.body.style.overflow;root.classList.add('open');document.body.style.overflow='hidden';}
  function close(){root.classList.remove('open');document.body.style.overflow=oldOverflow;}
  function stopJob(){readyFile=null;if(job){const j=job;job=null;j.cancel();}}

  function start(){
    if(saving||sharing||job?.state==='running'||job?.state==='starting')return;
    readyFile=null;
    const ctx=getContext();
    if(!ctx||!ctx.world||ctx.library){notify('Спочатку побудуйте кімнату');return;}
    const support=proSupport(ctx.renderer);
    if(!support.ok){
      if(root.classList.contains('open')){setStatus('Покращене фото недоступне: '+support.reason,true);$('proHD').hidden=false;syncButtons();return;}
      notify('Збереження стандартного фото: '+support.reason);onFallback();return;
    }
    $('proHD').hidden=true;
    pose=ctx.roomCamera.capture();
    const plan=proPlan({stageW:ctx.stage.clientWidth,stageH:ctx.stage.clientHeight,quality:'high',phone:detectPhone()});
    lastPlan=plan;
    setProgress(0);setStatus('Підготовка · '+plan.width+' × '+plan.height+' px · '+plan.passes+' проходів'+(plan.ss>1?' · ×'+plan.ss+' згладжування':''));
    ctx.onEnter();
    open();
    const created=createProJob({
      renderer:ctx.renderer,scene:ctx.scene,camera:ctx.camera,plan,
      ensureHigh:()=>ctx.ensureHigh(),
      onProgress:p=>{setProgress(p.fraction);setStatus('Прохід '+p.samples+' / '+p.target+' · '+(p.elapsedMs/1000).toFixed(1)+' с');syncButtons();},
      onDone:async d=>{setStatus('Готово · '+d.samples+' проходів · '+(d.elapsedMs/1000).toFixed(1)+' с. Підготовка PNG…');syncButtons();try{const file=makePhotoFile(await created.snapshot(),plan);if(job!==created||created.state!=='done')return;readyFile=file;setStatus(canSharePhoto(file)?'Готово. Поділіться фото або збережіть PNG.':'Готово. Якщо передавання файлів недоступне, збережіть PNG.');}catch(e){if(job===created){setStatus('PNG не сформовано: '+(e?.message||e),true);$('proHD').hidden=false;}}finally{syncButtons();}},
      onError:e=>{setStatus('Не вдалося підготувати покращене фото: '+(e?.message||e)+'. Доступне стандартне фото.',true);$('proHD').hidden=false;syncButtons();},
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
    if(sharing)return;const j=job;job=null;readyFile=null;
    if(j)j.close();
    $('proStage').replaceChildren();
    close();
    if(ctx){if(pose)ctx.roomCamera.restore(pose);ctx.schedule();}
    syncButtons();
  }

  $('proCancel').onclick=()=>{stopJob();setStatus('Скасовано. Камеру й налаштування не змінено.');setProgress(0);syncButtons();};
  $('proRepeat').onclick=()=>{if(saving||sharing||job?.state==='running'||job?.state==='starting')return;stopJob();$('proStage').replaceChildren();start();};
  $('proBack').onclick=back;
  $('proHD').onclick=()=>{back();onFallback();};
  $('proSave').onclick=async()=>{
    if(!job||job.state!=='done'||saving||sharing||!readyFile)return;
    saving=true;syncButtons();
    try{
      const url=URL.createObjectURL(readyFile),a=document.createElement('a');
      a.href=url;a.download=readyFile.name;
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
      setStatus('PNG підготовлено · '+lastPlan.width+' × '+lastPlan.height+' px');
    }catch(e){setStatus('PNG не збережено: '+(e?.message||e),true);}
    finally{saving=false;syncButtons();}
  };
  $('proShare').onclick=()=>{if(!readyFile||sharing||saving||job?.state!=='done')return;if(!canSharePhoto(readyFile)){setStatus('Цей браузер не підтримує передавання файлів. Збережіть PNG і поділіться ним через застосунок.',true);return;}sharing=true;syncButtons();try{const pending=sharePhoto(readyFile);Promise.resolve(pending).then(()=>{setStatus('Фото передано до системного меню.');},e=>{if(e?.name!=='AbortError')setStatus('Не вдалося поділитися. Спробуйте ще раз або збережіть PNG.',true);}).finally(()=>{sharing=false;syncButtons();});}catch(e){sharing=false;setStatus('Не вдалося відкрити меню. Збережіть PNG.',true);syncButtons();}};
  button?.addEventListener('click',()=>{if(root.classList.contains('open'))return;start();});
  clientButton?.addEventListener('click',()=>{if(root.classList.contains('open'))return;start();});
  syncButtons();

  return{
    contextLost(){if(!root.classList.contains('open'))return;stopJob();setStatus('Графічний контекст втрачено. Поверніться до 3D і спробуйте ще раз.',true);$('proHD').hidden=false;syncButtons();},
    isOpen:()=>root.classList.contains('open'),
    back,
  };
}
