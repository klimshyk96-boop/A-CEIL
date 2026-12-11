import {bounds,planDistance,eyeFrame,lookDirection,dragEye,zoomFov,clamp,orbitFit,orbitPose,orbitDrag,panOrbit,walkEye,moveEye,relocateEye,referenceEye} from './camera-math.mjs';
// One pointer controller for all room views. OrbitControls is used only in the detail library.
export function createRoomCamera({camera,controls,canvas,stage,schedule,getModel,getHeight,getMode,isLibrary,onEye=()=>{}}){
 let eye=null,plan=null,orbit=null,points=new Map(),previous=null,activeMode='',eyeZoom=76;
 const enabled=()=>!isLibrary()&&!!getModel();
 const polygon=()=>getModel().polygon;
 function apply(){
 if(activeMode==='inside'&&eye){const d=lookDirection(eye.yaw,eye.pitch);camera.up.set(0,1,0);camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(eye.x+d.x,eye.y+d.y,eye.z+d.z);onEye({...eye});}
 else if(activeMode==='plan'&&plan){camera.up.set(0,0,1);camera.position.set(plan.x,getHeight()-plan.distance,plan.z);camera.lookAt(plan.x,getHeight(),plan.z);}
 else if(activeMode==='orbit'&&orbit){const p=orbitPose(orbit);camera.up.set(0,1,0);camera.position.set(p.position.x,p.position.y,p.position.z);camera.lookAt(p.target.x,p.target.y,p.target.z);}
 camera.updateProjectionMatrix();schedule();
 }
 function reset(which){
 points.clear();previous=null;activeMode=which;controls.enabled=false;const p=polygon(),h=getHeight(),b=bounds(p);
 camera.near=.015;camera.far=Math.max(200,Math.max(b.w,b.d)*40);camera.up.set(0,1,0);
 if(which==='inside'){eye=referenceEye(getModel(),h,[],camera.aspect);camera.fov=eyeZoom=90;}
 else if(which==='plan'){camera.fov=52;plan={x:b.x,z:b.z,distance:planDistance(p,camera.aspect,52),zoom:1};}
 else{camera.fov=56;orbit={x:b.x,y:h-.08,z:b.z,yaw:.55,elevation:1.04,zoom:1,distance:orbitFit(p,camera.aspect,56)};}
 apply();
 }
 function zoom(ratio,render=true){
 if(!enabled()||!Number.isFinite(ratio)||ratio<=0)return;
 if(activeMode==='inside'){eyeZoom=zoomFov(eyeZoom,ratio);camera.fov=eyeZoom;}
 else if(activeMode==='plan'&&plan){plan.zoom=clamp(plan.zoom*ratio,.5,5);plan.distance=planDistance(polygon(),camera.aspect,52)/plan.zoom;}
 else if(activeMode==='orbit'&&orbit){orbit.zoom=clamp(orbit.zoom*ratio,.5,5);orbit.distance=orbitFit(polygon(),camera.aspect,camera.fov)/orbit.zoom;}
 if(render)apply();
 }
 function fit(){if(!enabled())return;if(activeMode==='plan'&&plan){plan.distance=planDistance(polygon(),camera.aspect,52)/plan.zoom;apply();}
 else if(activeMode==='orbit'&&orbit){orbit.distance=orbitFit(polygon(),camera.aspect,camera.fov)/orbit.zoom;apply();}}
 function pan(dx,dy){
 const b=bounds(polygon()),w=Math.max(.25,b.w),d=Math.max(.25,b.d);
 if(activeMode==='plan'&&plan){const scale=2*plan.distance*Math.tan(camera.fov*Math.PI/360)/Math.max(1,stage.clientHeight);plan.x=clamp(plan.x-dx*scale,b.x-w,b.x+w);plan.z=clamp(plan.z+dy*scale,b.z-d,b.z+d);}
 else if(activeMode==='orbit'&&orbit)orbit=panOrbit(orbit,dx,dy,stage.clientHeight,camera.fov,{...b,w,d});
 else if(activeMode==='inside'&&eye){const scale=.0035,rx=Math.cos(eye.yaw),rz=Math.sin(eye.yaw),fx=Math.sin(eye.yaw),fz=-Math.cos(eye.yaw);eye=walkEye(polygon(),eye,(-dx*rx+dy*fx)*scale,(-dx*rz+dy*fz)*scale);}
 }
 function snapshot(){const p=[...points.values()];if(!p.length)return null;if(p.length===1)return{x:p[0].x,y:p[0].y,d:0,n:1};return{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),n:2};}
 canvas.addEventListener('pointerdown',e=>{if(!enabled()||(e.pointerType==='mouse'&&e.button!==0)||points.size>=2)return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{canvas.setPointerCapture(e.pointerId)}catch{}previous=snapshot();});
 canvas.addEventListener('pointermove',e=>{if(!enabled()||!points.has(e.pointerId))return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});const next=snapshot(),last=previous;previous=next;if(!last||!next||last.n!==next.n)return;
 const dx=next.x-last.x,dy=next.y-last.y;
 if(next.n===2){if(last.d>8&&next.d>8){const ratio=next.d/last.d;zoom(ratio,false);if(activeMode!=='inside'||Math.abs(Math.log(ratio))<.025)pan(dx,dy);}apply();return;}
 if(activeMode==='inside'&&eye)eye=dragEye(eye,dx,dy,stage.clientWidth,stage.clientHeight);
 else if(activeMode==='orbit'&&orbit){if(e.shiftKey)pan(dx,dy);else orbit=orbitDrag(orbit,dx,dy,stage.clientWidth,stage.clientHeight);}
 else if(activeMode==='plan')pan(dx,dy);apply();
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{points.delete(e.pointerId);previous=snapshot();});
 canvas.addEventListener('wheel',e=>{if(!enabled())return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0015));},{passive:false});
 canvas.addEventListener('dblclick',e=>{if(!enabled())return;e.preventDefault();reset(activeMode);});
 return {reset,zoom,fit,reference(segments){if(!enabled()||activeMode!=='inside')return;eye=referenceEye(getModel(),getHeight(),segments,camera.aspect);camera.fov=eyeZoom=90;apply();},capture(){return {mode:activeMode,eye:eye?{...eye}:null,plan:plan?{...plan}:null,orbit:orbit?{...orbit}:null,fov:camera.fov};},restore(v){if(!enabled()||!v||v.mode!==activeMode)return false;if(activeMode==='inside'&&v.eye){const n=relocateEye(polygon(),v.eye,v.eye.x,v.eye.z);if(!n)return false;eye={...n,y:Math.min(n.y,getHeight()-.35)};eyeZoom=clamp(v.fov,35,105);camera.fov=eyeZoom;}else if(activeMode==='orbit'&&v.orbit){orbit={...v.orbit,y:getHeight()-.08};camera.fov=clamp(v.fov,35,105);fit();}else if(activeMode==='plan'&&v.plan){plan={...v.plan};fit();}else return false;apply();return true;},walk(right,forward,seconds){if(!enabled()||activeMode!=='inside'||!eye)return false;const n=moveEye(polygon(),eye,right,forward,seconds),moved=Math.hypot(n.x-eye.x,n.z-eye.z)>1e-8;eye=n;if(moved)apply();return moved;},relocate(x,z){if(!enabled()||activeMode!=='inside'||!eye)return false;const n=relocateEye(polygon(),eye,x,z);if(!n)return false;eye=n;apply();return true;},lookUp(){if(!enabled()||activeMode!=='inside'||!eye)return;eye.pitch=eye.pitch>.65?.035:1.40;apply();},level(){if(!enabled()||activeMode!=='inside'||!eye)return;eye.pitch=0;apply();},angle(fov){if(!enabled()||activeMode==='plan')return;camera.fov=clamp(fov,35,105);if(activeMode==='inside')eyeZoom=camera.fov;else fit();apply();}};
}
