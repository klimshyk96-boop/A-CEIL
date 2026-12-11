import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {roomModel,roomsFromBackup,demo,showcase} from './model.mjs';
import {catalog} from './detail-spec.mjs';
import {detailScene} from './details.mjs';
import {makeRoom} from './room-scene.mjs';
import {profileOptions,effectiveProfiles} from './project-profiles.mjs';
import {referenceBook,visualFields} from './room-reference.mjs';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {setupCloud} from './cloud-ui.mjs';
import {createRoomCamera} from './room-camera.mjs';
import {setupWalkUI} from './walk-ui.mjs';
import {createPresentation} from './presentation-renderer.mjs';
const $=id=>document.getElementById(id),stage=$('stage');
let library=false,selected='shadow',variant='inside',roomFloor=null,envTarget=null,cloudUI=null,roomCamera=null,walkUI=null,wallOverrides={},presentation=null,presentationFailed=false,clientMode=false;
const references=referenceBook();
let renderer,scene,camera,controls,world,model,rooms=[{name:'Демонстраційна кімната',state:demo()}],mode='orbit',walls=[],height=2.7,frame=0,lost=false;
const show=m=>$('notice').textContent=m||'';
function draw(){if(!world||lost)return;const c=camera.position,band=mode==='orbit'&&$('wallBand').getAttribute('aria-pressed')==='true';for(const w of walls){const mesh=w.mesh,full=mode==='inside';mesh.visible=full||(band&&(c.x-w.a.x)*w.nx+(c.z-w.a.z)*w.nz>=-.04);const h=height+.035,shown=full?h:Math.min(.30,h);mesh.scale.y=shown/h;mesh.position.y=h-shown/2;}if(roomFloor)roomFloor.visible=mode==='inside';if(presentation&&!library){try{presentation.render()}catch(e){presentation.dispose();presentation=null;presentationFailed=true;$('qualityStatus').textContent='Bloom недоступний на цьому пристрої — базовий рендер';renderer.render(scene,camera);}}else renderer.render(scene,camera);}
function schedule(){if(!renderer||lost||frame)return;frame=requestAnimationFrame(()=>{frame=0;draw()});}
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);presentation?.resize(w,h,devicePixelRatio||1);camera.aspect=w/h;camera.updateProjectionMatrix();if(!library)roomCamera?.fit();schedule();}
function dispose(){if(!world)return;const materials=new Set();world.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m))});const textures=new Set();materials.forEach(m=>{for(const k of ['map','bumpMap'])if(m[k])textures.add(m[k]);m.dispose()});textures.forEach(t=>t.dispose());world.traverse(o=>{if(o.isLight&&o.shadow?.map)o.shadow.dispose()});scene.remove(world);world=null;roomFloor=null;}
function applyQuality(){
 const high=$('quality').value==='high';renderer.setPixelRatio(Math.min(devicePixelRatio||1,high?1.6:1.25));renderer.shadowMap.enabled=high;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 if(high&&!envTarget){const generator=new THREE.PMREMGenerator(renderer),env=new RoomEnvironment();envTarget=generator.fromScene(env,.07);env.dispose();generator.dispose();}
 scene.environment=high?envTarget?.texture||null:null;scene.environmentIntensity=high?.32:.65;
 if(high&&!presentation&&!presentationFailed){try{presentation=createPresentation(renderer,scene,camera);$('qualityStatus').textContent='Презентація: HDR-світіння, фактура, контактні тіні';}catch(e){presentationFailed=true;$('qualityStatus').textContent='Bloom недоступний — матеріали й тіні залишаються';}}
 if(!high){presentation?.dispose();presentation=null;presentationFailed=false;$('qualityStatus').textContent='Швидкий режим без постобробки';}resize();
}
function build(){
 if(library){buildLibrary(false);return;}if(!model)return;
 height=Number($('height').value);$('heightText').textContent=height.toFixed(2).replace('.',',')+' м';
 const r=makeRoom(model,{height,profile:$('profile').value,overrides:wallOverrides,film:$('ceiling').value,wall:$('walls').value,floor:$('floor').value,finish:$('finish').value,kelvin:$('roomKelvin').value,lightMode:$('lightMode').value,quality:$('quality').value,wallFinish:$('wallFinish').value,insert:$('insertColor').value});
 dispose();world=r.group;scene.add(world);walls=r.walls;roomFloor=r.floor;$('profileSummary').textContent=r.profileSummary;$('profileBadge').textContent=r.profileCount?r.profileSummary:'Примикання не побудовано';
 scene.background=new THREE.Color(0xc8cbd0);renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.05;const a=scene.getObjectByName('ambient'),sun=scene.getObjectByName('sun');a.color.setHex(0xffffff);a.groundColor.setHex(0xececec);a.intensity=r.ambient;sun.position.set(3,-4,2);sun.intensity=r.sun;
 $('metrics').textContent=model.area.toFixed(2)+' м² · '+model.perimeter.toFixed(2)+' м';show([...new Set(r.warnings)].join(' · '));schedule();
}
function view(which){
 if(!model||library)return;mode=which;walkUI?.refresh();for(const id of ['inside','orbit','plan'])$(id).setAttribute('aria-pressed',String(id===which));$('wallBand').hidden=which!=='orbit';$('gestureHint').textContent=which==='inside'?'Пальцем — погляд · джойстик — ходьба':which==='plan'?'1 палець — рух · 2 — масштаб':'1 палець — поворот · 2 — масштаб / рух';roomCamera.reset(which);$('angle').disabled=which==='plan';$('angle').value=String(camera.fov);
}
function load(i){if(library)return;try{const next=roomModel(rooms[i].state);model=next;$('label').textContent=rooms[i].name;$('ceiling').value=next.color;$('walls').value='#dedede';wallOverrides={};$('profile').value='auto';$('sideProfile').value='auto';$('profileSide').replaceChildren(...next.polygon.map((a,i)=>{const o=document.createElement('option');o.value=i;o.textContent='Стіна '+(i+1)+' · '+Math.hypot(next.polygon[(i+1)%next.polygon.length].x-a.x,next.polygon[(i+1)%next.polygon.length].z-a.z).toFixed(2)+' м';return o}));build();view('orbit');updateReference();}catch(e){dispose();model=null;walkUI?.refresh();renderer.clear();updateReference();$('label').textContent='Кімната не підтримується';$('metrics').textContent='';show(e.message)}}
function options(list){exitClient();references.clear();if(library)switchTab(false);rooms=list;$('room').replaceChildren(...list.map((r,i)=>{const o=document.createElement('option');o.value=i;o.textContent=r.name;return o}));load(0);}
function updateReference(){const ok=!!model&&!library,key=Number($('room').value);for(const id of ['referenceRoom','saveReference','clientView','restoreReference'])$(id).disabled=!ok;$('referenceStatus').textContent=ok?(references.has(key)?'Еталон цієї кімнати збережено до закриття сторінки.':'Еталон: '+rooms[key].name+' · ще не налаштовано'):'Відкрийте підтримувану кімнату';}
function saveReference(){if(!model||library)return;const key=Number($('room').value);references.save(key,Object.fromEntries(visualFields.map(id=>[id,$(id).value])),wallOverrides,roomCamera.capture());updateReference();}
function restoreReference(){if(!model||library)return;const v=references.get(Number($('room').value));if(!v){makeReference();return;}for(const id of visualFields)$(id).value=v.settings[id];wallOverrides={...v.overrides};$('sideProfile').value=wallOverrides[$('profileSide').value]||'auto';applyQuality();build();view(v.view.mode);roomCamera.restore(v.view);}
function makeReference(){if(!model||library)return;$('quality').value='high';$('wallFinish').value='plaster';$('lightMode').value='both';applyQuality();build();view('inside');roomCamera.reference(effectiveProfiles(model,$('profile').value,wallOverrides,$('insertColor').value));saveReference();}
function exitClient(){if(!clientMode)return;clientMode=false;document.body.classList.remove('client-show');$('clientExit').hidden=true;$('clientReset').hidden=true;if(document.querySelector('.viewer').classList.contains('expanded'))$('expand').click();}
function enterClient(){if(!model||library)return;restoreReference();clientMode=true;document.body.classList.add('client-show');$('clientExit').hidden=false;$('clientReset').hidden=false;if(!document.querySelector('.viewer').classList.contains('expanded'))$('expand').click();resize();}
function initLibrary(){
 $('construction').replaceChildren(...Object.entries(catalog).map(([id,d])=>{const o=document.createElement('option');o.value=id;o.textContent=d.name;return o}));
 $('construction').onchange=()=>{selected=$('construction').value;variant=catalog[selected].edge?'inside':'installed';refreshLibraryOptions();buildLibrary(true)};
 $('detailVariant').onchange=()=>{variant=$('detailVariant').value;buildLibrary(true)};
 for(const id of ['detailColor','detailOn','detailKelvin'])$(id).onchange=()=>buildLibrary(false);
 $('libraryTab').onclick=()=>switchTab(true);$('roomTab').onclick=()=>switchTab(false);
 refreshLibraryOptions();
}
function refreshLibraryOptions(){
 const d=catalog[selected],vs=d.edge?[['inside','Внутрішній кут'],['outside','Зовнішній кут'],['section','Технічний розріз']]:[['installed','Змонтовано'],...(['gamma','cornice','magnetic','surface','recessed'].includes(selected)?[['section','Технічний розріз']]:[])];
 $('detailVariant').replaceChildren(...vs.map(([value,name])=>{const o=document.createElement('option');o.value=value;o.textContent=name;return o}));$('detailVariant').value=variant;
 $('detailColor').replaceChildren(...d.colors.map(value=>{const o=document.createElement('option');o.value=value;o.textContent=({black:'Чорний',white:'Білий',gold:'Золотистий'})[value];return o}));
 $('detailLightOptions').hidden=!d.led;$('detailNote').textContent=d.notes;
}
function switchTab(value){
 exitClient();library=value;walkUI?.refresh();$('libraryTab').setAttribute('aria-pressed',String(value));$('roomTab').setAttribute('aria-pressed',String(!value));$('libraryPanel').hidden=!value;$('profileBadge').hidden=value;$('roomPanels').hidden=value;for(const id of ['inside','orbit','plan','zoomIn','zoomOut','wallBand'])$(id).hidden=value;$('gestureHint').textContent=value?'Один палець — обертати · два — масштаб':'';
 if(value)buildLibrary(true);else load(Number($('room').value)||0);
}
function buildLibrary(reset){
 try{const r=detailScene(selected,variant,{color:$('detailColor').value,on:$('detailOn').checked,kelvin:$('detailKelvin').value});dispose();world=r.group;scene.add(world);walls=[];scene.background=new THREE.Color(0x343b43);renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.05;const a=scene.getObjectByName('ambient'),sun=scene.getObjectByName('sun');a.color.setHex(0xffffff);a.groundColor.setHex(0xececec);a.intensity=1.8;sun.position.set(4,8,3);sun.intensity=1.15;controls.enabled=true;
 $('label').textContent=catalog[selected].name;$('metrics').textContent=r.dimensions;show('');
 if(reset){camera.up.set(0,1,0);controls.enableRotate=true;controls.rotateSpeed=.7;const v=r.view;camera.near=v.near;camera.far=v.far;camera.fov=v.fov;controls.target.fromArray(v.target);camera.position.fromArray(v.camera);controls.enablePan=true;controls.minDistance=.035;controls.maxDistance=3;controls.minPolarAngle=.03;controls.maxPolarAngle=Math.PI-.03;camera.updateProjectionMatrix();controls.update();}schedule();
 }catch(e){show(e.message)}
}
try{
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;stage.appendChild(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;show('Графічний контекст втрачено. Перезавантажте LAB.');});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;resize();schedule()});
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(70,1,.03,100);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.addEventListener('change',schedule);const ambient=new THREE.HemisphereLight(0xffffff,0xececec,1.7);ambient.name='ambient';scene.add(ambient);const sun=new THREE.DirectionalLight(0xffffff,1.4);sun.position.set(4,8,3);sun.name='sun';scene.add(sun);
 roomCamera=createRoomCamera({camera,controls,canvas:renderer.domElement,stage,schedule,getModel:()=>model,getHeight:()=>height,getMode:()=>mode,isLibrary:()=>library,onEye:e=>walkUI?.update(e)});walkUI=setupWalkUI({camera:roomCamera,getModel:()=>model,isActive:()=>!library&&!!model&&mode==='inside',root:$('walkNav'),stick:$('walkStick'),knob:$('walkKnob'),map:$('walkMap'),outline:$('walkOutline'),marker:$('walkMarker'),message:$('walkMessage')});$('lookUp').onclick=()=>roomCamera.lookUp();new ResizeObserver(resize).observe(stage);resize();initLibrary();applyQuality();switchTab(false);
 $('file').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>20*1024*1024)throw Error('Файл понад 20 МБ');const list=roomsFromBackup(await f.text());cloudUI?.local();options(list);}catch(err){show(err.message)}finally{e.target.value=''}};
 $('referenceRoom').onclick=makeReference;$('saveReference').onclick=saveReference;$('restoreReference').onclick=restoreReference;$('clientView').onclick=enterClient;$('clientExit').onclick=exitClient;$('clientReset').onclick=restoreReference;$('showcase').onclick=()=>{cloudUI?.local();$('quality').value='high';$('wallFinish').value='plaster';applyQuality();options([{name:'Еталонна кімната · конструкції',state:showcase()}]);view('inside');};$('room').onchange=()=>load(Number($('room').value));$('demo').onclick=()=>{cloudUI?.local();options([{name:'Демонстраційна кімната',state:demo()}]);};
 $('inside').onclick=()=>view('inside');$('orbit').onclick=()=>view('orbit');$('plan').onclick=()=>view('plan');$('reset').onclick=()=>library?buildLibrary(true):view(mode);$('zoomIn').onclick=()=>roomCamera.zoom(1.2);$('zoomOut').onclick=()=>roomCamera.zoom(1/1.2);$('wallBand').onclick=()=>{$('wallBand').setAttribute('aria-pressed',String($('wallBand').getAttribute('aria-pressed')!=='true'));schedule();};$('whiteReset').onclick=()=>{$('ceiling').value='#ffffff';$('walls').value='#dedede';$('roomKelvin').value='neutral';build();};$('expand').onclick=()=>{if(clientMode){exitClient();return;}const v=document.querySelector('.viewer'),on=!v.classList.contains('expanded');v.classList.toggle('expanded',on);document.body.classList.toggle('viewer-open',on);$('expand').textContent=on?'Згорнути':'На весь екран';$('expand').setAttribute('aria-pressed',String(on));resize();};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&clientMode)exitClient();else if(e.key==='Escape'&&document.body.classList.contains('viewer-open'))$('expand').click();});
 for(const id of ['height','ceiling','walls','floor','finish','roomKelvin','lightMode','insertColor','wallFinish'])$(id).addEventListener('change',()=>{try{build();if(id==='height')view(mode)}catch(e){show(e.message)}});
 for(const id of ['profile','sideProfile']){const sel=$(id);for(const [value,d] of Object.entries(profileOptions)){const o=document.createElement('option');o.value=value;o.textContent=d.label;sel.append(o);}}$('profileSide').onchange=()=>{$('sideProfile').value=wallOverrides[$('profileSide').value]||'auto';};$('sideProfile').onchange=()=>{const side=$('profileSide').value,v=$('sideProfile').value;if(v==='auto')delete wallOverrides[side];else wallOverrides[side]=v;build();};$('profileReset').onclick=()=>{wallOverrides={};$('profile').value='auto';$('sideProfile').value='auto';build();};$('profile').onchange=()=>{wallOverrides={};$('sideProfile').value='auto';build();};
 $('quality').onchange=()=>{try{applyQuality();build()}catch(e){show(e.message)}};$('angle').onchange=()=>{if(!library){roomCamera.angle(Number($('angle').value))}};cloudUI=setupCloud({onRooms:list=>options(list),onClear:()=>{dispose();model=null;options([{name:'Демонстраційна кімната',state:demo()}]);},onDemo:()=>options([{name:'Демонстраційна кімната',state:demo()}])});$('detailExport').onclick=()=>$('image').click();
 $('image').onclick=()=>{try{draw();renderer.domElement.toBlob(blob=>{if(!blob){show('Не вдалося сформувати PNG');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='A-CEIL-3D.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)},'image/png')}catch(e){show(e.message)}};
}catch(e){show('WebGL недоступний на цьому пристрої. '+e.message);}
