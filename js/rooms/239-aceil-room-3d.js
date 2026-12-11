/* Read-only 3D viewer bridge: never save or apply editor state. */
(function(){
"use strict";
const origin=location.origin;
const copy=v=>JSON.parse(JSON.stringify(v));
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>v&&Object.prototype.hasOwnProperty.call(v,k)).map(k=>[k,v[k]]));
const records=(v,keys)=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object').map(x=>pick(x,keys)):[];
function snapshot(s,cornices){
 const result=pick(s,['closed','circleMode','circleDiamCm','pts','realPts','lengths','wallTypes','arcPoints']);
 result.elemItems=records(s.elemItems,['source','autoMatchedSource','sourceVariant','profileColor','color','type','name','title','qty','fullContourSelected','manualQtyOverride','insertSelected','filmPickerManaged','filmRoomSelected','filmSelected','filmSwatch']);
 result.wallMarks=records(s.wallMarks,['type','name','title','source','profileSource','autoCountSource','profileColor','sourceVariant','color','sideIndex','offsetCm','lenCm']);
 result.lightMarks=records(s.lightMarks,['type','name','sharedSourceId','profileColor','sourceVariant','color','baseIndex','coordX','coordY','x','y']);
 result.linearElements=records(s.linearElements,['elementType','type','name','profileColor','sourceVariant','color','center','centerCanvasPx','baseIndex','rotation','segments','segmentAngles','shape','lightShapeMode','rhombusSide','rhombusAngle','flipX','flipY','profileWidth','trackFixtureCount']);
 result.ceilingCornices=records(cornices||s.ceilingCornices,['shape','placementMode','lengthA','lengthB','offsetX','offsetY','baseIndex','flipX','flipY','profileColor','sourceVariant','color','profileName']);
 return copy(result);
}
let active=null;
function close(){if(!active)return;const old=active;active=null;clearTimeout(old.timer);window.removeEventListener('message',old.receive);old.dialog.remove();if(old.focus?.isConnected)old.focus.focus();}
function open(){
 try{
 if(active){close();return;}
 if(typeof _currentDraftState!=='function')throw Error('Редактор ще завантажується');
 // This established recovery reader accesses lexical canvas variables, not Window.closed.
 const state=snapshot(_currentDraftState(),window.ceilingCornices);
 if(!state.closed&&!state.circleMode)throw Error('Спочатку замкніть контур кімнати');
 const text=JSON.stringify(state);if(text.length>4*1024*1024)throw Error('Креслення надто велике для 3D');
 const dialog=document.createElement('dialog'),header=document.createElement('div'),title=document.createElement('strong'),status=document.createElement('span'),button=document.createElement('button'),settings=document.createElement('button'),frame=document.createElement('iframe');
 dialog.setAttribute('aria-label','3D-візуалізація поточної кімнати');dialog.style.cssText='position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;padding:0;border:0;background:#111820;color:#fff;overflow:hidden;box-sizing:border-box';
 header.style.cssText='display:flex;align-items:center;gap:10px;padding:8px 12px;padding-top:max(8px,env(safe-area-inset-top));height:auto;min-height:52px;box-sizing:border-box;background:#19232e';
 title.textContent='A·CEIL 3D';title.style.cssText='font-size:16px;white-space:nowrap';status.textContent='Будуємо кімнату…';status.style.cssText='flex:1;font-size:12px;min-width:0';button.type='button';button.textContent='← Креслення';button.style.cssText='min-height:40px;padding:8px 12px;border-radius:9px;border:1px solid #72818b;color:#fff;background:#26333e;font:inherit;white-space:nowrap';
 settings.type='button';settings.textContent='⚙ Вигляд';settings.disabled=true;settings.setAttribute('aria-label','Налаштування вигляду 3D');settings.setAttribute('aria-expanded','false');settings.style.cssText='min-height:40px;padding:7px 9px;border-radius:9px;border:1px solid #72818b;background:#26333e;color:#fff;font-size:12px;white-space:nowrap;touch-action:manipulation';settings.onclick=()=>{if(active&&!settings.disabled)frame.contentWindow.postMessage({type:'aceil-3d-toggle-settings'},origin);};frame.title='3D поточної кімнати';frame.style.cssText='display:block;flex:1;width:100%;height:100%;min-height:0;border:0';frame.src='/3d-lab/?embedded=1&ui=162';
 const body=document.createElement('div');body.style.cssText='display:flex;flex-direction:column;height:100%;height:100dvh;min-height:0';header.append(title,status,settings,button);body.append(header,frame);dialog.append(body);
 const focus=document.activeElement;let sent=false;
 function receive(e){if(!active||e.origin!==origin||e.source!==frame.contentWindow||!e.data)return;if(e.data.type==='aceil-3d-ready'&&!sent){sent=true;frame.contentWindow.postMessage({type:'aceil-3d-room',state,name:'Поточна кімната'},origin);}else if(e.data.type==='aceil-3d-loaded'){clearTimeout(active.timer);status.textContent=e.data.ok?'':'Перевірте контур';settings.disabled=!e.data.ok;}else if(e.data.type==='aceil-3d-settings-state'){settings.setAttribute('aria-expanded',String(e.data.open===true));settings.textContent=e.data.open===true?'✕ Вигляд':'⚙ Вигляд';}else if(e.data.type==='aceil-3d-close')close();}
 window.addEventListener('message',receive);active={dialog,receive,focus,timer:setTimeout(()=>{status.textContent='Не вдалося завантажити 3D. Закрийте та спробуйте ще раз.'},15000)};
 button.onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});document.body.append(dialog);try{if(typeof window.closeA·CEILRoomMenu==='function')window.closeA·CEILRoomMenu();dialog.showModal();}catch(e){close();throw e;}
 }catch(e){if(typeof showToast==='function')showToast('⚠️ '+e.message);else alert(e.message);}
}
window.ACEILOpenRoom3D=open;
window.ACEILRoom3D={snapshot,close};
})();
