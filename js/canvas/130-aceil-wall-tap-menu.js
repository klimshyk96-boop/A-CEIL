
(function(){
"use strict";
if(window.__A·CEILWallTapMenuV84)return;
window.__A·CEILWallTapMenuV84=true;
var selectedSide=-1;

function sideName(i){
  try{return NL(i)+NL((i+1)%pts.length)}catch(_){return "№"+(i+1)}
}
function sideLength(i){
  try{return Number(typeof _sideLenCm==="function"?_sideLenCm(i):lengths[i])||0}catch(_){return 0}
}
function hasCurve(i){
  try{return typeof _isArcSide==="function"&&_isArcSide(i)}catch(_){return false}
}
function close(){
  var m=document.getElementById("rmWallTapMenuV84");
  if(m){m.classList.remove("open");m.style.display="none";m.setAttribute("aria-hidden","true")}
}
function open(i){
  selectedSide=Number(i); window.__A·CEILSelectedSideV89=selectedSide;
  var m=document.getElementById("rmWallTapMenuV84");
  if(!m)return;
  var title=document.getElementById("rmWallTapTitleV84");
  var sub=document.getElementById("rmWallTapSubV84");
  var label=document.getElementById("rmWallTapCurveLabelV84");
  if(title)title.textContent="Стіна "+sideName(selectedSide);
  var len=sideLength(selectedSide);
  if(sub)sub.textContent=(len>0?"Довжина "+window._formatReportCm(len)+" см · ":"")+"оберіть дію";
  if(label)label.textContent=hasCurve(selectedSide)?"Редагувати криволінійну ділянку":"Криволінійна ділянка";
  m.style.display="flex";
  m.style.pointerEvents="auto";
  m.classList.add("open");
  m.setAttribute("aria-hidden","false");
}
// Architectural openings use the existing per-room wallMarks persistence and undo.
var openingTypes={window:{label:'Вікно',width:140,height:140,sill:90,color:'#ffffff'},panoramic:{label:'Панорамне вікно',width:220,height:220,sill:0,color:'#34383c'},door:{label:'Двері',width:90,height:210,sill:0,color:'#9b7755'}};
const openingPalette=[['#ffffff','Білий'],['#f2eee5','Молочний'],['#b8b9b7','Сірий'],['#34383c','Антрацит'],['#18191b','Чорний'],['#b38b61','Дуб'],['#79583e','Горіх'],['#49342a','Темне дерево']];
function normalizeOpeningColor(v){v=String(v||'').trim();if(/^#?[0-9a-f]{6}$/i.test(v))return '#'+v.replace(/^#/,'').toLowerCase();if(/^#?[0-9a-f]{3}$/i.test(v))return '#'+v.replace(/^#/,'').split('').map(c=>c+c).join('').toLowerCase();return null;}
function isOpening(m){return !!(m&&Object.prototype.hasOwnProperty.call(openingTypes,m.openingKind));}
function openingEditor(side,existing,onSaved,hitCm){
  close();if(side<0||!closed||circleMode||hasCurve(side)){if(typeof showToast==='function')showToast('Оберіть пряму стіну замкненої кімнати');return;}
  var L=sideLength(side);if(!(L>=20)){if(typeof showToast==='function')showToast('Спочатку задайте довжину стіни');return;}
  var old=document.getElementById('aceilOpeningDialog');if(old?.open)return false;if(old)old.remove();
  var dlg=document.createElement('dialog');dlg.id='aceilOpeningDialog';dlg.setAttribute('aria-label','Вікна та двері');
  dlg.style.cssText='width:min(420px,calc(100% - 24px));max-height:85dvh;overflow:auto;border:1px solid #d5deea;border-radius:20px;padding:18px;background:#fff;color:#18263c;box-sizing:border-box;font:15px system-ui;box-shadow:0 16px 60px #0004';
  dlg.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between"><strong style="font-size:18px">Вікна та двері</strong><button type="button" data-x aria-label="Закрити" style="background:#edf2f7;color:#243447;min-width:38px">×</button></div><p data-wall></p><div data-list style="display:grid;gap:6px"></div><label>Тип<select data-kind><option value="window">Звичайне вікно</option><option value="panoramic">Панорамне вікно</option><option value="door">Двері</option></select></label><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Ширина, см<input data-width type="number" min="20" step="1" inputmode="decimal"></label><label>Висота, см<input data-height type="number" min="20" max="600" step="1" inputmode="decimal"></label><label>Від початку стіни, см<input data-offset type="number" min="0" step="1" inputmode="decimal"></label><label data-sill-label>Від підлоги, см<input data-sill type="number" min="0" max="500" step="1" inputmode="decimal"></label></div><label data-state-label>Стулка<select data-state><option value="closed">Закрита</option><option value="open">Відкрита</option><option value="wide">Широко відкрита</option></select></label><fieldset style="border:0;padding:0;margin:8px 0;min-width:0"><legend data-color-title style="font-weight:700;font-size:14px">Колір рами</legend><div data-palette style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0"></div><div style="display:grid;grid-template-columns:56px 1fr;gap:8px;align-items:center"><input data-color type="color" aria-label="Вибрати власний колір" style="height:44px;padding:4px"><input data-hex type="text" maxlength="7" aria-label="HEX кольору" placeholder="#FFFFFF" autocomplete="off" spellcheck="false"></div><small data-color-name style="display:block;color:#64748b;margin-top:5px"></small></fieldset><p data-error role="alert" style="color:#b91c1c;font-size:13px"></p><div style="display:flex;gap:8px"><button type="button" data-delete style="background:#fee2e2;color:#b91c1c">Видалити</button><button type="button" data-save style="flex:1;background:#2563eb;color:white">Застосувати</button></div>';
  dlg.querySelectorAll('label').forEach(el=>el.style.cssText='display:grid;gap:5px;margin:10px 0;font-weight:600;font-size:13px');
  dlg.querySelectorAll('input,select').forEach(el=>{el.style.cssText+=';width:100%;box-sizing:border-box;min-height:44px;border:1px solid #cbd5e1;border-radius:9px;padding:8px;font-size:16px;background:white;color:#18263c';});
  var $=s=>dlg.querySelector('[data-'+s+']'),activeId=existing?.id||null,context=pts,room=window._activeRoomId;
  $('wall').textContent='Стіна '+sideName(side)+' · '+Math.round(L)+' см';
  function list(){return Array.isArray(wallMarks)?wallMarks:[];}
  function setColor(value){const v=normalizeOpeningColor(value);if(!v)return false;$('color').value=v;$('hex').value=v.toUpperCase();$('hex').removeAttribute('aria-invalid');for(const b of $('palette').children){const active=b.dataset.value===v;b.setAttribute('aria-pressed',String(active));b.style.outline=active?'2px solid #2563eb':'none';b.style.outlineOffset='1px';}$('color-name').textContent=(openingPalette.find(q=>q[0]===v)?.[1]||'Власний колір');return true;}
  for(const [v,name] of openingPalette){const button=document.createElement('button');button.type='button';button.dataset.value=v;button.title=name;button.setAttribute('aria-label',name);button.style.cssText='display:grid;justify-items:center;gap:4px;min-width:0;padding:5px 2px;background:#f1f5f9;color:#243447;border:1px solid #dbe1e9;border-radius:9px;font:11px system-ui;touch-action:manipulation';const chip=document.createElement('span');chip.style.cssText='height:24px;width:100%;border-radius:5px;border:1px solid #0002;background:'+v;button.append(chip,document.createTextNode(name));button.onclick=()=>setColor(v);$('palette').append(button);}
  $('color').addEventListener('input',()=>setColor($('color').value));$('color').addEventListener('change',()=>setColor($('color').value));$('hex').addEventListener('change',()=>{if(!setColor($('hex').value))$('hex').setAttribute('aria-invalid','true');});
  function defaults(){var d=openingTypes[$('kind').value];$('width').value=Math.min(L,d.width);$('height').value=d.height;$('sill').value=d.sill;$('offset').value=Math.max(0,Math.min(L-Number($('width').value),Math.round((Number.isFinite(hitCm)?hitCm:L/2)-Number($('width').value)/2)));setColor(d.color);$('state').value='closed';sync();}
  function sync(){$('state-label').style.display=$('kind').value==='door'?'none':'grid';$('color-title').textContent=$('kind').value==='door'?'Колір дверей':'Колір віконної рами';$('sill-label').style.display=$('kind').value==='window'?'grid':'none';$('delete').style.display=activeId?'':'none';$('save').textContent=activeId?'Зберегти зміни':'Додати';}
  function select(mark){activeId=mark?.id||null;$('kind').value=mark?.openingKind||'window';defaults();if(mark){$('width').value=mark.lenCm;$('height').value=mark.openingHeightCm;$('offset').value=mark.offsetCm;$('sill').value=mark.openingSillCm||0;setColor(normalizeOpeningColor(mark.openingColor)||openingTypes[mark.openingKind].color);$('state').value=['open','wide'].includes(mark.openingState)?mark.openingState:'closed';}sync();}
  for(const m of list().filter(m=>isOpening(m)&&Number(m.sideIndex)===side)){var btn=document.createElement('button');btn.type='button';btn.style.cssText='background:#edf2f7;color:#243447;text-align:left;padding:9px';btn.textContent=openingTypes[m.openingKind].label+' · '+m.lenCm+' × '+m.openingHeightCm+' см';btn.onclick=()=>select(m);$('list').append(btn);}
  if($('list').children.length){var add=document.createElement('button');add.type='button';add.textContent='+ Новий елемент';add.style.cssText='background:#edf2f7;color:#2563eb;padding:8px';add.onclick=()=>select(null);$('list').append(add);}
  function dismiss(){dlg.close();dlg.remove();}
  function current(){return pts===context&&window._activeRoomId===room;}
  function commit(){window.wallMarks=wallMarks;saveState();if(typeof requestDraw==='function')requestDraw();else if(typeof draw==='function')draw();dismiss();if(typeof onSaved==='function')onSaved();}
  $('x').onclick=dismiss;dlg.addEventListener('cancel',e=>{e.preventDefault();dismiss();});$('kind').onchange=defaults;
  $('delete').onclick=()=>{if(!current())return dismiss();var i=list().findIndex(m=>m.id===activeId&&isOpening(m));if(i>=0){wallMarks.splice(i,1);commit();}};
  $('save').onclick=()=>{if(!current())return dismiss();var kind=$('kind').value,d=openingTypes[kind],w=Number($('width').value),h=Number($('height').value),o=Number($('offset').value),sill=kind==='window'?Number($('sill').value):0;
    const selectedColor=normalizeOpeningColor($('hex').value);if(!selectedColor){$('error').textContent='Вкажіть коректний HEX, наприклад #34383C.';return;}setColor(selectedColor);
    if(![w,h,o,sill].every(Number.isFinite)||w<20||h<20||h>600||o<0||sill<0||sill>500||o+w>L+.01){$('error').textContent='Перевірте розміри та відступ: елемент має поміститися на стіні.';return;}
    if(list().some(m=>isOpening(m)&&m.id!==activeId&&Number(m.sideIndex)===side&&o<Number(m.offsetCm)+Number(m.lenCm)&&o+w>Number(m.offsetCm))){$('error').textContent='Елемент перетинається з іншим вікном або дверима.';return;}
    var mark={id:activeId||('opening_'+(window.crypto?.randomUUID?.()||Date.now()+'_'+Math.random())),sideIndex:side,type:d.label,lenCm:w,offsetCm:o,anchor:'start',color:kind==='door'?'#92400e':'#0891b2',openingKind:kind,openingHeightCm:h,openingSillCm:sill,openingColor:selectedColor,openingState:kind==='door'?'closed':$('state').value};
    var i=list().findIndex(m=>m.id===activeId&&isOpening(m));if(i>=0)wallMarks[i]=mark;else wallMarks.push(mark);commit();
  };
  select(existing);document.body.append(dlg);dlg.showModal();
}
function addElement(){
  var i=selectedSide;close();
  if(i<0)return;
  try{if(typeof flashWallSide==="function")flashWallSide(i)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  if(typeof window.createWallMarkOnSide==="function")window.createWallMarkOnSide(i);
  else if(typeof createWallMarkOnSide==="function")createWallMarkOnSide(i);
}
function openCurveEditorForSide(i){
  if(i<0)return;
  try{
    if(typeof window.rmCurveMeasureOpenV301==="function"){
      window.rmCurveMeasureOpenV301(i);
      return;
    }
    if(typeof window.rmCurveOpenV87==="function"){
      window.rmCurveOpenV87(i);
      return;
    }
    throw new Error("curve editor unavailable");
  }catch(e){
    try{showToast("Не вдалося відкрити редактор кривої")}catch(_){window.__diagSilent&&window.__diagSilent(_)}
  }
}
function curve(){
  var i=selectedSide;close();
  openCurveEditorForSide(i);
}
function install(){
  var current=window.handleWallTap;
  if(current&&current.__wallTapMenuV84)return;
  var previous=current;
  var wrapped=function(x,y){
    try{
      if(typeof closed!=="undefined"&&!closed)return false;
      if((typeof circleMode!=="undefined"&&circleMode)||
         (typeof diagonalMode!=="undefined"&&diagonalMode)||
         (typeof lightMode!=="undefined"&&lightMode))return false;

      /* Existing wall element remains directly editable. */
      if(typeof window.findWallMarkHit==="function"){
        var markHit=window.findWallMarkHit(x,y);
        if(markHit>=0&&Array.isArray(window.wallMarks)&&window.wallMarks[markHit]){
          if(typeof window.openWallEditModal==="function")window.openWallEditModal(window.wallMarks[markHit].id);
          return true;
        }
      }

      if(typeof window.findWallSideHit==="function"){
        var side=window.findWallSideHit(x,y);
        if(side>=0){
          try{if(typeof window.flashWallSide==="function")window.flashWallSide(side)}catch(_){window.__diagSilent&&window.__diagSilent(_)}
          open(side);
          return true;
        }
      }
    }catch(_){window.__diagSilent&&window.__diagSilent(_)}
    return typeof previous==="function"?previous.apply(this,arguments):false;
  };
  wrapped.__wallTapMenuV84=true;
  window.handleWallTap=wrapped;
  try{handleWallTap=wrapped}catch(_){window.__diagSilent&&window.__diagSilent(_)}
}
window.ACEILOpeningColors=Object.freeze({normalize:normalizeOpeningColor,palette:openingPalette.map(x=>x[0])});
window.ACEILOpenArchitecturalEditor=function(side,id,hitCm,onSaved){if(!Number.isInteger(side)||side<0||side>=pts.length)return false;const existing=wallMarks.find(m=>isOpening(m)&&m.id===id&&Number(m.sideIndex)===side);return openingEditor(side,existing,onSaved,hitCm);};
window.rmWallTapCloseV84=close;
window.rmWallTapAddElementV84=addElement;
window.rmWallTapCurveV84=curve;
window.rmWallTapOpenV84=open;

function boot(){
  install();
  [100,350,800,1600,3200].forEach(function(ms){setTimeout(install,ms)});
  var modal=document.getElementById("rmWallTapMenuV84");
  if(modal)modal.addEventListener("click",function(e){if(e.target===modal)close()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});
else boot();
})();
