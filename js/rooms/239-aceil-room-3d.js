/* 3D bridge: detached snapshots; only explicit architectural edits via parent editor. */
(function(){
"use strict";
const origin=location.origin;
const copy=v=>JSON.parse(JSON.stringify(v));
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>v&&Object.prototype.hasOwnProperty.call(v,k)).map(k=>[k,v[k]]));
const records=(v,keys)=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object').map(x=>pick(x,keys)):[];
function premiumCatalog(){const r=window.ACEIL_COLOR_CATALOG_BY_SERIES?.premium;return Array.isArray(r)?records(r.slice(0,1000),['code','displayCode','colorName','texture','swatch']):null;}
function snapshot(s,cornices){
 const result=pick(s,['closed','circleMode','circleDiamCm','pts','realPts','lengths','wallTypes','arcPoints']);
 result.elemItems=records(s.elemItems,['source','autoMatchedSource','sourceVariant','profileColor','color','type','name','title','qty','fullContourSelected','manualQtyOverride','insertSelected','filmPickerManaged','filmRoomSelected','filmSelected','filmSwatch','filmCode','filmTexture','texture','seriesId','filmSeriesId']);
 result.wallMarks=records(s.wallMarks,['id','type','name','title','source','profileSource','autoCountSource','profileColor','sourceVariant','color','sideIndex','offsetCm','lenCm','wallDistanceCm','openingKind','openingHeightCm','openingSillCm','openingColor','openingState']);
 result.lightMarks=records(s.lightMarks,['id','type','name','sharedSourceId','profileColor','sourceVariant','color','baseIndex','coordX','coordY','x','y','railId','custom']);
 result.linearElements=records(s.linearElements,['id','elementType','type','name','profileColor','sourceVariant','color','center','centerCanvasPx','baseIndex','rotation','segments','segmentAngles','shape','lightShapeMode','rhombusSide','rhombusAngle','flipX','flipY','profileWidth','trackFixtureCount']);
 result.ceilingCornices=records(cornices||s.ceilingCornices,['shape','placementMode','lengthA','lengthB','offsetX','offsetY','baseIndex','flipX','flipY','profileColor','sourceVariant','color','profileName']);
 // Only the live editor owns the canonical measured-curve solver. Transfer
 // its solved centimetre coordinates, not a second interpretation of arcs.
 const geometry=window.A·CEILCurveGeometryV306;
 if(!s.circleMode&&Array.isArray(s.wallTypes)&&s.wallTypes.includes('arc')){
  result.curvedSides=s.wallTypes.map((kind,i)=>{if(kind!=='arc')return null;try{if(!geometry?.solve(i)?.ok)return null;const path=geometry.fullRealSide(i);if(!Array.isArray(path)||path.length>8192)return null;return path.map(q=>({x:Number(q.x),y:Number(q.y)}));}catch{return null;}});
 }
 if(s.circleMode&&typeof cv!=='undefined'&&typeof ACEILCanvas!=='undefined'){
  const w=ACEILCanvas.width(cv),h=ACEILCanvas.height(cv),pc=!!window.ACEILPcWideViewport,r=pc?315:.42*Math.min(w,h);
  if(r>0)result.circleCanvas={x:pc?375:w/2,y:pc?375:h/2,r};
 }
 return copy(result);
}
// Parent-owned settings surface. Never alter the iframe dimensions or canvas
// compositing tree when opening/closing controls. The real controls in the
// same-origin viewer remain the only source of settings state.
function settingsDock(frame,host,trigger){
 let root=null,panel=null,source=null,opened=false;
 function original(el){
  if(el.id)return source.ownerDocument.getElementById(el.id);
  if(el.dataset.settingsTab)return [...source.querySelectorAll('[data-settings-tab]')].find(q=>q.dataset.settingsTab===el.dataset.settingsTab);
  if(el.dataset.color)return [...source.ownerDocument.getElementById(el.parentElement.id).children].find(q=>q.dataset.color===el.dataset.color);
  if(el.dataset.value){const choice=el.closest('[data-choice]')?.dataset.choice;return [...source.querySelectorAll('[data-choice]')].find(q=>q.dataset.choice===choice)?.querySelector('button[data-value="'+el.dataset.value+'"]');}
  return null;
 }
 function sync(){
  if(!panel||!source)return;
  for(const el of panel.querySelectorAll('[id]')){const src=original(el);if(!src)continue;el.hidden=src.hidden; if('disabled' in el)el.disabled=src.disabled;
   if(el.tagName==='SELECT'&&el.innerHTML!==src.innerHTML)el.innerHTML=src.innerHTML;
   if(/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)){if(el.type==='checkbox')el.checked=src.checked;else if(el.type!=='text'||root.activeElement!==el)el.value=src.value;if(src.hasAttribute('aria-invalid'))el.setAttribute('aria-invalid',src.getAttribute('aria-invalid'));else el.removeAttribute('aria-invalid');}
   if(/^(P|OUTPUT|BUTTON)$/.test(el.tagName)&&!el.dataset.bulb)el.textContent=src.textContent;if(el.dataset.bulb)el.setAttribute('aria-pressed',src.getAttribute('aria-pressed')||'false');
  }
  for(const el of panel.querySelectorAll('button[data-settings-tab],button[data-color],button[data-value]')){const src=original(el);if(src)el.setAttribute('aria-pressed',src.getAttribute('aria-pressed')||'false');}
  for(const el of panel.querySelectorAll('[data-settings-page]')){const src=[...source.querySelectorAll('[data-settings-page]')].find(q=>q.dataset.settingsPage===el.dataset.settingsPage);if(src)el.hidden=src.hidden;}
 }
 function close(){opened=false;host.hidden=true;trigger.setAttribute('aria-expanded','false');trigger.textContent='⚙ Вигляд';}
 function open(){
  if(opened){close();return;}
  source=frame.contentDocument?.getElementById('visualPanel');if(!source)throw Error('Налаштування ще не завантажені');
  if(!root){root=host.attachShadow({mode:'open'});const style=document.createElement('style');style.textContent=`
  :host{color:#eef3f5;font:14px system-ui,-apple-system,sans-serif;color-scheme:dark}
  *{box-sizing:border-box}[hidden]{display:none!important}
  .panel{padding:10px 14px 16px;background:#1b252f}
  .visual-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:2;background:#1b252f;padding:4px 0}
  h2{font-size:15px;margin:0}.visual-heading button{width:42px}
  button,select,input[type=text]{border:1px solid #536570;border-radius:9px;background:#26333e;color:#f3f6f7;min-height:40px;padding:7px 9px;font:inherit}
  button{cursor:pointer;touch-action:manipulation;width:100%}button[aria-pressed=true]{background:#d0e3e6;color:#182b35;font-weight:650}button:disabled{opacity:.5}
  .settings-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;position:sticky;top:48px;z-index:1;background:#1b252f;padding:4px 0;margin-bottom:6px}.settings-tabs button{font-size:12px;padding:5px 2px}
  label{display:flex;flex-direction:column;gap:5px;margin:9px 0}label.switch{flex-direction:row;align-items:center}select,input[type=range]{width:100%}input[type=range]{accent-color:#a7d1d4}
  .choices{display:flex;gap:5px}.choices button{flex:1;width:auto;font-size:12px;min-width:0;padding:5px}
  fieldset{border:0;padding:5px 0;margin:8px 0;min-width:0}legend{font-weight:600}
  .light-toggle{display:flex;align-items:center;gap:12px;width:100%;margin:5px 0;text-align:left;background:#25323d;color:#eef3f5;font-size:13px}.light-toggle[aria-pressed=true]{background:#293a43;color:#fff;border-color:#9f9465}.bulb-icon{display:block;width:29px;height:29px;flex:none;overflow:visible;stroke:#83909a;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;fill:none}.bulb-glass{fill:#34424c}.bulb-rays{opacity:0}.light-toggle[aria-pressed=true] .bulb-glass{fill:#ffdd76;stroke:#ffe6a1}.light-toggle[aria-pressed=true] .bulb-rays{opacity:1;stroke:#ffe6a1}.temperature-bulb{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:6px}.temperature-bulb[data-temp=warm]{--lamp:#ffbf58}.temperature-bulb[data-temp=neutral]{--lamp:#fff6df}.temperature-bulb[data-temp=daylight]{--lamp:#a9d6ff}.temperature-bulb .bulb-glass{fill:var(--lamp);stroke:var(--lamp)}.temperature-bulb[aria-pressed=true] .bulb-rays{opacity:1;stroke:#42657c}.temperature-bulb:not([aria-pressed=true]) .bulb-icon{opacity:.65}.temperature-bulb[aria-pressed=true]{border:2px solid #8ec8e9}.light-toggle[aria-pressed=false]{color:#aeb8c1}
  .palette{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:5px;margin-bottom:7px}
  .palette button{height:36px;min-height:36px;background:var(--swatch);padding:0}.palette button[aria-pressed=true]{background:var(--swatch);border:3px solid #65d0eb}
  .color-entry{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:7px;align-items:center}.color-entry input[type=color]{width:44px;height:40px;padding:2px}.color-entry input[type=text]{min-width:0;width:100%;font-size:16px}.color-entry span{font-size:10px}
  p{font-size:12px;color:#b6c4cc;line-height:1.4;margin:7px 0}.color-error:empty{display:none}.color-error{color:#ffb4ab}
  #embeddedRef{display:grid;gap:5px;margin:8px 0}#image,#projectColor,#profileReset{margin-top:6px}details{margin:8px 0}summary{cursor:pointer;font-size:13px}
  `;root.append(style);
  }
  if(panel)panel.remove();panel=source.cloneNode(true);root.append(panel);sync();
  panel.addEventListener('click',e=>{const el=e.target.closest('button');if(!el)return;if(el.id==='settingsClose'){close();return;}const src=original(el);if(src){if(el.id==='photoRenderOpen')close();src.click();sync();}});
  function forward(e){const el=e.target;if(!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))return;const src=original(el);if(!src)return;if(el.type==='checkbox')src.checked=el.checked;else src.value=el.value;src.dispatchEvent(new frame.contentWindow.Event(e.type,{bubbles:true}));sync();}
  panel.addEventListener('input',forward);panel.addEventListener('change',forward);
  panel.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type==='text'){e.preventDefault();const el=e.target;const src=original(el);if(src){src.value=el.value;src.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));el.blur();sync();}}});
  opened=true;host.hidden=false;host.scrollTop=0;trigger.setAttribute('aria-expanded','true');trigger.textContent='✕ Вигляд';
 }
 return {open,close,sync,isOpen:()=>opened};
}

let active=null;
function close(){if(!active)return;const old=active;active=null;clearTimeout(old.timer);window.removeEventListener('message',old.receive);document.getElementById?.('aceilOpeningDialog')?.remove();old.dialog.remove();if(old.focus?.isConnected)old.focus.focus();}
function open(){
 try{
 if(active){close();return;}
 if(typeof _currentDraftState!=='function')throw Error('Редактор ще завантажується');
 // This established recovery reader accesses lexical canvas variables, not Window.closed.
 const state=snapshot(_currentDraftState(),window.ceilingCornices);
 if(!state.closed&&!state.circleMode)throw Error('Спочатку замкніть контур кімнати');
 const text=JSON.stringify(state);if(text.length>4*1024*1024)throw Error('Креслення надто велике для 3D');
 const dialog=document.createElement('dialog'),header=document.createElement('div'),title=document.createElement('strong'),status=document.createElement('span'),button=document.createElement('button'),settings=document.createElement('button'),frame=document.createElement('iframe'),dock=document.createElement('div');
 dialog.setAttribute('aria-label','3D-візуалізація поточної кімнати');dialog.style.cssText='position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#111820;color:#fff;overflow:hidden;box-sizing:border-box';
 header.style.cssText='display:flex;align-items:center;gap:10px;padding:8px 12px;padding-top:max(8px,env(safe-area-inset-top));height:auto;min-height:52px;box-sizing:border-box;background:#19232e';
 title.textContent='A·CEIL 3D';title.style.cssText='font-size:16px;white-space:nowrap';status.textContent='Будуємо кімнату…';status.style.cssText='flex:1;font-size:12px;min-width:0';button.type='button';button.textContent='← Креслення';button.style.cssText='min-height:40px;padding:8px 12px;border-radius:9px;border:1px solid #72818b;color:#fff;background:#26333e;font:inherit;white-space:nowrap';
 settings.type='button';settings.textContent='⚙ Вигляд';settings.disabled=true;settings.setAttribute('aria-label','Налаштування вигляду 3D');settings.setAttribute('aria-expanded','false');settings.style.cssText='min-height:40px;padding:7px 9px;border-radius:9px;border:1px solid #72818b;background:#26333e;color:#fff;font-size:12px;white-space:nowrap;touch-action:manipulation';dock.hidden=true;dock.style.cssText='position:absolute;bottom:0;left:0;right:0;max-height:44%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;background:#1b252f;border-top:1px solid #70838c;border-radius:14px 14px 0 0;z-index:10';const appearance=settingsDock(frame,dock,settings);settings.onclick=()=>{if(active&&!settings.disabled)try{appearance.open()}catch(e){status.textContent=e.message;}};frame.title='3D поточної кімнати';frame.style.cssText='display:block;flex:1;width:100%;height:100%;min-height:0;border:0';frame.setAttribute('allow','web-share');frame.src='/3d-lab/?embedded=1&ui=1730';
 const body=document.createElement('div');body.style.cssText='display:flex;position:relative;flex-direction:column;height:100%;height:100dvh;min-height:0';header.append(title,status,settings,button);body.append(header,frame,dock);dialog.append(body);
 const focus=document.activeElement;let sent=false;const roomIdentity={pts,room:window._activeRoomId,index:typeof _activeRoomIdx==='undefined'?null:_activeRoomIdx};function sameRoom(){return pts===roomIdentity.pts&&window._activeRoomId===roomIdentity.room&&(typeof _activeRoomIdx==='undefined'?null:_activeRoomIdx)===roomIdentity.index;}
 function receive(e){if(!active||e.origin!==origin||e.source!==frame.contentWindow||!e.data)return;if(e.data.type==='aceil-3d-ready'&&!sent){sent=true;frame.contentWindow.postMessage({type:'aceil-3d-room',state,name:'Поточна кімната',premiumCatalog:premiumCatalog()},origin);}else if(e.data.type==='aceil-3d-loaded'){clearTimeout(active.timer);status.textContent=e.data.ok?'':'Перевірте контур';settings.disabled=!e.data.ok;}else if(e.data.type==='aceil-3d-photo-mode'){if(e.data.active===true){appearance.close();settings.disabled=true;}else settings.disabled=e.data.clientMode===true;}else if(e.data.type==='aceil-3d-client-mode'){if(e.data.active===true){appearance.close();settings.disabled=true;}else settings.disabled=false;}else if(e.data.type==='aceil-3d-edit-opening'&&sent&&sameRoom()&&!settings.disabled){const side=e.data.side,offset=e.data.offsetCm,id=typeof e.data.id==='string'?e.data.id:null;if(!Number.isInteger(side)||side<0||side>=pts.length||!Number.isFinite(offset))return;appearance.close();window.ACEILOpenArchitecturalEditor?.(side,id,offset,()=>{if(!active||!sameRoom())return;frame.contentWindow.postMessage({type:'aceil-3d-openings-updated',wallMarks:snapshot(_currentDraftState(),window.ceilingCornices).wallMarks},origin);});}else if(e.data.type==='aceil-3d-close')close();}
 window.addEventListener('message',receive);active={dialog,receive,focus,timer:setTimeout(()=>{status.textContent='Не вдалося завантажити 3D. Закрийте та спробуйте ще раз.'},15000)};
 button.onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});document.body.append(dialog);try{if(typeof window.closeA·CEILRoomMenu==='function')window.closeA·CEILRoomMenu();dialog.showModal();}catch(e){close();throw e;}
 }catch(e){if(typeof showToast==='function')showToast('⚠️ '+e.message);else alert(e.message);}
}
window.ACEILOpenRoom3D=open;
window.ACEILRoom3D={snapshot,close,settingsDock};
})();
