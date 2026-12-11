import {premiumRows,filmSelection} from './premium-films.mjs';
export function parseColor(raw){
 const s=String(raw??'').trim(),hex=s.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);if(hex){const t=hex[1].toLowerCase();return '#'+(t.length===3?[...t].map(c=>c+c).join(''):t);}
 const inner=/^rgb\(/i.test(s)?s.match(/^rgb\((.*)\)$/i)?.[1]:s;const rgb=inner?.match(/^\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*$/);return rgb&&rgb.slice(1).every(x=>Number(x)<=255)?'#'+rgb.slice(1).map(x=>Number(x).toString(16).padStart(2,'0')).join(''):null;
}
export const palettes={ceiling:[['Білий','#ffffff'],['Молочний','#f4f1e8'],['Слонова кістка','#eae1cf'],['Світло-сірий','#d8d9da'],['Бежевий','#c6b7a4'],['Графіт','#42464b'],['Чорний','#17191b'],['Блакитний','#b9d6e8']],walls:[['Білий','#ffffff'],['Світло-сірий','#dedede'],['Теплий білий','#eeeae2'],['Грейдж','#c8bfb2'],['Пісочний','#d6bd9b'],['Шавлія','#a7b5a0'],['Сірий','#92999e'],['Графіт','#45484d']]};
export function setupSettings({$,onColor,onBrightness,onOpen,onClose,onStateChange=()=>{},onFilm=()=>{},embedded=false}){
 const panel=$('visualPanel'),home=$('visualHome'),dock=$('visualDock');let open=false;const viewer=dock.parentElement;if(embedded)dock.append(panel);let films=[];
 function setPremium(rows){films=premiumRows(rows);const select=$('premiumFilm'),old=select.value;select.innerHTML='';const empty=document.createElement('option');empty.value='';empty.textContent='Власний колір / вибрати полотно';select.append(empty);for(const [finish,label] of [['matte','Мат'],['satin','Сатин'],['gloss','Глянець']]){const group=document.createElement('optgroup');group.label=label;for(const f of films.filter(r=>r.finish===finish)){const o=document.createElement('option');o.value=f.code;o.textContent=f.label+(f.hex?'':' · без зразка');o.disabled=!f.hex;group.append(o);}select.append(group);}select.value=filmSelection(films,old)?old:'';$('premiumCount').textContent=films.length+' полотен · '+films.filter(f=>!f.hex).length+' без кольорового зразка';}
 function syncFilm(){const s=$('premiumFilm'),f=filmSelection(films,s.value);if(!f||f.hex!==$('ceiling').value.toLowerCase()||f.finish!==$('finish').value)s.value='';$('premiumSelected').textContent=s.value?'MSD Premium · '+(f?.label||s.value):'Власний колір полотна';}
 $('premiumFilm').addEventListener('change',()=>{const f=filmSelection(films,$('premiumFilm').value);if(f){$('ceiling').value=f.hex;$('finish').value=f.finish;onFilm(f);}sync();});
 function sync(){for(const id of ['ceiling','walls']){const v=$(id).value.toLowerCase();$(id+'Code').value=v.toUpperCase();$(id+'Code').removeAttribute('aria-invalid');$(id+'Error').textContent='';for(const b of $(id+'Palette').children)b.setAttribute('aria-pressed',String(b.dataset.color===v));}syncFilm();$('brightnessText').textContent=$('lightIntensity').value+'%';for(const group of panel.querySelectorAll('[data-choice]'))for(const b of group.querySelectorAll('button'))b.setAttribute('aria-pressed',String($(group.dataset.choice).value===b.dataset.value));}
 function color(id,v){$(id).value=v;onColor();sync();}
 for(const id of ['ceiling','walls']){const input=$(id),code=$(id+'Code'),palette=$(id+'Palette');for(const [name,value] of palettes[id]){const b=document.createElement('button');b.type='button';b.dataset.color=value;b.title=name+' '+value;b.setAttribute('aria-label',b.title);b.style.setProperty('--swatch',value);b.onclick=()=>color(id,value);palette.append(b);}
 input.addEventListener('input',()=>{onColor();sync();});input.addEventListener('change',()=>{onColor();sync();});
 function commit(){const v=parseColor(code.value);if(!v){code.setAttribute('aria-invalid','true');$(id+'Error').textContent='Введіть HEX (#FFFFFF) або RGB (255,255,255).';return;}color(id,v);}
 code.addEventListener('change',commit);code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();commit();code.blur();}});code.addEventListener('input',()=>{code.removeAttribute('aria-invalid');$(id+'Error').textContent='';});
 }
 for(const group of panel.querySelectorAll('[data-choice]'))for(const b of group.querySelectorAll('button'))b.onclick=()=>{const el=$(group.dataset.choice);el.value=b.dataset.value;el.dispatchEvent(new Event('change'));sync();};
 $('lightIntensity').addEventListener('input',()=>{onBrightness();$('brightnessText').textContent=$('lightIntensity').value+'%';});
 function tab(name){for(const b of panel.querySelectorAll('[data-settings-tab]'))b.setAttribute('aria-pressed',String(b.dataset.settingsTab===name));for(const p of panel.querySelectorAll('[data-settings-page]'))p.hidden=p.dataset.settingsPage!==name;if(open)dock.scrollTop=0;}
 for(const b of panel.querySelectorAll('[data-settings-tab]'))b.onclick=()=>tab(b.dataset.settingsTab);
 function state(value){open=value;dock.hidden=!value;viewer.classList.toggle('settings-opened',value);dock.scrollTop=0;$('settingsOpen').setAttribute('aria-expanded',String(value));onStateChange(value);}
 function close(){if(!open)return;state(false);if(!embedded)home.append(panel);onClose();}
 function show(){if(open){close();return false;}if(!onOpen())return false;if(!embedded)dock.append(panel);state(true);sync();return true;}
 $('settingsOpen').onclick=show;$('settingsClose').onclick=close;tab('color');setPremium();sync();return{sync,close,setPremium,toggle:show,isOpen:()=>open};
}
