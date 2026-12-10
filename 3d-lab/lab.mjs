import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {roomModel,roomsFromBackup,demo} from './model.mjs';
import {catalog} from './detail-spec.mjs';
import {detailScene} from './details.mjs';
const $=id=>document.getElementById(id),stage=$('stage');
let library=true,selected='shadow',variant='inside';
let renderer,scene,camera,controls,world,model,rooms=[{name:'Демонстраційна кімната',state:demo()}],mode='inside',walls=[],height=2.7,frame=0,lost=false;
const show=m=>$('notice').textContent=m||'';
function draw(){if(!world||lost)return;const c=camera.position;walls.forEach(w=>w.mesh.visible=mode==='inside'||(c.x-w.a.x)*w.nx+(c.z-w.a.z)*w.nz>=-.04);renderer.render(scene,camera);}
function schedule(){if(!renderer||lost||frame)return;frame=requestAnimationFrame(()=>{frame=0;draw()});}
function resize(){const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();schedule();}
function dispose(){if(!world)return;const materials=new Set();world.traverse(o=>{o.geometry?.dispose();if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m))});materials.forEach(m=>m.dispose());scene.remove(world);world=null;}
const material=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness,side:THREE.DoubleSide});
function mesh(geo,mat,x,y,z){const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);world.add(o);return o;}
function plane(p,y,mat){const shape=new THREE.Shape();p.forEach((a,i)=>i?shape.lineTo(a.x,-a.z):shape.moveTo(a.x,-a.z));shape.closePath();const o=mesh(new THREE.ShapeGeometry(shape),mat,0,y,0);o.rotation.x=-Math.PI/2;return o;}
function block(a,b,y,w,d,mat){const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);if(l<.001)return;const o=mesh(new THREE.BoxGeometry(l,d,w),mat,(a.x+b.x)/2,y,(a.z+b.z)/2);o.rotation.y=-Math.atan2(dz,dx);return o;}
const cylinder=(x,z,y,r,h,mat)=>mesh(new THREE.CylinderGeometry(r,r,h,24),mat,x,y,z);
function build(){
 if(library){buildLibrary(false);return;}
 dispose();world=new THREE.Group();scene.add(world);walls=[];height=Number($('height').value);$('heightText').textContent=height.toFixed(2).replace('.',',')+' м';
 const night=$('night').checked,p=model.polygon,ceiling=material($('ceiling').value),wall=material($('walls').value),floor=material(0x9e8870),dark=material(0x20252a),white=material(0xe5e6e2),glow=new THREE.MeshStandardMaterial({color:0xfff4d8,emissive:0xffda99,emissiveIntensity:night?2.5:.8}),trackInset=material(0x58636b);
 plane(p,0,floor);plane(p,height,ceiling);
 let winding=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];winding+=a.x*b.z-b.x*a.z});const sign=winding>=0?1:-1;
 p.forEach((a,i)=>{const b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),nx=-dz/d*sign,nz=dx/d*sign;walls.push({mesh:block(a,b,height/2,.055,height,wall),a,nx,nz});const profile=$('profile').value;if(profile!=='classic'){const inset=profile==='floating'?.028:.009;block({x:a.x+nx*inset,z:a.z+nz*inset},{x:b.x+nx*inset,z:b.z+nz*inset},height-.014,profile==='floating'?.032:.018,.018,profile==='floating'?glow:dark);}});
 model.lights.forEach((m,i)=>{
 if(m.kind==='chandelier'){cylinder(m.x,m.z,height-.045,.07,.09,dark);cylinder(m.x,m.z,height-.18,.009,.24,dark);cylinder(m.x,m.z,height-.32,.18,.055,glow);}
 else if(m.kind==='double'){for(const dx of [-.07,.07]){cylinder(m.x+dx,m.z,height-.02,.055,.04,white);cylinder(m.x+dx,m.z,height-.045,.039,.012,glow);}}
 else if(m.kind==='spot'){cylinder(m.x,m.z,height-.018,.052,.035,white);cylinder(m.x,m.z,height-.04,.037,.009,glow);}
 else cylinder(m.x,m.z,height-.028,m.kind==='vent'?.085:.04,.05,white);
 if(i<4&&['spot','double','chandelier'].includes(m.kind)){const l=new THREE.SpotLight(0xffeedb,night?30:17,6,Math.PI/4,.6,2);l.position.set(m.x,height-.15,m.z);l.target.position.set(m.x,0,m.z);world.add(l,l.target);}
 });
 model.lines.forEach(line=>{for(let i=1;i<line.points.length;i++){const a=line.points[i-1],b=line.points[i];block(a,b,height-.018,line.width,.035,line.kind==='lightLine'?glow:dark);if(line.kind!=='lightLine')block(a,b,height-.038,Math.min(.013,line.width*.45),.006,trackInset);}});
 scene.background=new THREE.Color(night?0x101820:0x586873);scene.getObjectByName('ambient').intensity=night?.28:1.7;scene.getObjectByName('sun').intensity=night?.18:1.4;
 $('metrics').textContent=model.area.toFixed(2)+' м² · '+model.perimeter.toFixed(2)+' м';show([...new Set(model.warnings)].join(' · '));schedule();
}
function inside(x,z){const p=model.polygon;let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit}return hit;}
function view(which){
 camera.near=.03;camera.far=100;mode=which;$('inside').setAttribute('aria-pressed',String(which==='inside'));$('orbit').setAttribute('aria-pressed',String(which==='orbit'));const p=model.polygon,x=Math.max(...p.map(p=>Math.abs(p.x))),z=Math.max(...p.map(p=>Math.abs(p.z))),size=Math.max(x,z,1.2);
 controls.enablePan=which==='orbit';controls.minDistance=which==='inside'?.24:.8;controls.maxDistance=which==='inside'?Math.max(2,size):size*5;
 if(which==='inside'){let cx=0,cz=0;if(!inside(0,0)){outer:for(let i=1;i<20;i++)for(let j=1;j<20;j++){let a=-x+2*x*i/20,b=-z+2*z*j/20;if(inside(a,b)){cx=a;cz=b;break outer}}}controls.target.set(cx,height-.03,cz);camera.position.set(cx,Math.max(.35,height-1.8),cz+.45);camera.fov=88;controls.minPolarAngle=1.48;controls.maxPolarAngle=Math.PI-.03;}
 else{controls.target.set(0,height*.68,0);camera.position.set(size*1.8,height*.6,size*2.35);camera.fov=52;controls.minPolarAngle=1.57;controls.maxPolarAngle=2.03;}
 camera.updateProjectionMatrix();controls.update();schedule();
}
function load(i){if(library)return;try{const next=roomModel(rooms[i].state);model=next;$('label').textContent=rooms[i].name;$('ceiling').value=next.color;build();view(mode);}catch(e){show(e.message)}}
function options(list){if(library)switchTab(false);rooms=list;$('room').replaceChildren(...list.map((r,i)=>{const o=document.createElement('option');o.value=i;o.textContent=r.name;return o}));load(0);}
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
 library=value;$('libraryTab').setAttribute('aria-pressed',String(value));$('roomTab').setAttribute('aria-pressed',String(!value));$('libraryPanel').hidden=!value;$('roomPanels').hidden=value;$('inside').hidden=value;$('orbit').hidden=value;
 if(value)buildLibrary(true);else load(Number($('room').value)||0);
}
function buildLibrary(reset){
 try{const r=detailScene(selected,variant,{color:$('detailColor').value,on:$('detailOn').checked,kelvin:$('detailKelvin').value});dispose();world=r.group;scene.add(world);walls=[];scene.background=new THREE.Color(0x343b43);scene.getObjectByName('ambient').intensity=1.8;scene.getObjectByName('sun').intensity=1.15;
 $('label').textContent=catalog[selected].name;$('metrics').textContent=r.dimensions;show('');
 if(reset){const v=r.view;camera.near=v.near;camera.far=v.far;camera.fov=v.fov;controls.target.fromArray(v.target);camera.position.fromArray(v.camera);controls.enablePan=true;controls.minDistance=.035;controls.maxDistance=3;controls.minPolarAngle=.03;controls.maxPolarAngle=Math.PI-.03;camera.updateProjectionMatrix();controls.update();}schedule();
 }catch(e){show(e.message)}
}
try{
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;stage.appendChild(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;show('Графічний контекст втрачено. Перезавантажте LAB.');});renderer.domElement.addEventListener('webglcontextrestored',()=>{lost=false;resize();schedule()});
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(70,1,.03,100);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=false;controls.addEventListener('change',schedule);const ambient=new THREE.HemisphereLight(0xf6f7ff,0xd5bc9b,1.7);ambient.name='ambient';scene.add(ambient);const sun=new THREE.DirectionalLight(0xffffff,1.4);sun.position.set(4,8,3);sun.name='sun';scene.add(sun);
 new ResizeObserver(resize).observe(stage);resize();initLibrary();switchTab(true);
 $('file').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>20*1024*1024)throw Error('Файл понад 20 МБ');options(roomsFromBackup(await f.text()));}catch(err){show(err.message)}finally{e.target.value=''}};
 $('room').onchange=()=>load(Number($('room').value));$('demo').onclick=()=>options([{name:'Демонстраційна кімната',state:demo()}]);
 $('inside').onclick=()=>view('inside');$('orbit').onclick=()=>view('orbit');$('reset').onclick=()=>library?buildLibrary(true):view(mode);
 for(const id of ['height','ceiling','walls','profile','night'])$(id).addEventListener('change',()=>{try{build();if(id==='height')view(mode)}catch(e){show(e.message)}});
 $('detailExport').onclick=()=>$('image').click();
 $('image').onclick=()=>{try{draw();renderer.domElement.toBlob(blob=>{if(!blob){show('Не вдалося сформувати PNG');return}const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='A-CEIL-3D.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)},'image/png')}catch(e){show(e.message)}};
}catch(e){show('WebGL недоступний на цьому пристрої. '+e.message);}
