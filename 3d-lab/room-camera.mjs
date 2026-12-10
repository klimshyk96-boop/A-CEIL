import {bounds,planDistance,eyeFrame,lookDirection,dragEye,zoomFov,clamp} from './camera-math.mjs';
// Inside: fixed eye, one-finger look. Plan: one-finger pan. Pinch: zoom, no orbit through walls.
export function createRoomCamera({camera,controls,canvas,stage,schedule,getModel,getHeight,getMode,isLibrary}){
 let eye=null,plan=null,points=new Map(),previous=null,activeMode='';
 const enabled=()=>!isLibrary()&&['inside','plan'].includes(getMode());
 function apply(){
 if(activeMode==='inside'&&eye){const d=lookDirection(eye.yaw,eye.pitch);camera.up.set(0,1,0);camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(eye.x+d.x,eye.y+d.y,eye.z+d.z);}
 if(activeMode==='plan'&&plan){camera.up.set(0,0,-1);camera.position.set(plan.x,getHeight()-plan.distance,plan.z);camera.lookAt(plan.x,getHeight(),plan.z);}
 camera.updateProjectionMatrix();schedule();
 }
 function reset(which){points.clear();previous=null;activeMode=which;controls.enabled=which==='orbit';const p=getModel().polygon,h=getHeight(),b=bounds(p);
 camera.near=.015;camera.far=200;camera.up.set(0,1,0);
 if(which==='inside'){eye=eyeFrame(p,h);camera.fov=76;apply();}
 else if(which==='plan'){camera.fov=52;plan={x:b.x,z:b.z,distance:planDistance(p,camera.aspect,52),zoom:1};apply();}
 else{camera.fov=58;controls.enablePan=true;controls.enableRotate=true;controls.minDistance=.65;controls.maxDistance=Math.max(b.w,b.d,2)*5;controls.minPolarAngle=1.72;controls.maxPolarAngle=3.02;controls.rotateSpeed=.7;controls.zoomSpeed=.85;controls.panSpeed=.8;controls.target.set(b.x,h-.08,b.z);const d=planDistance(p,camera.aspect,58)*1.23;camera.position.set(b.x+d*.37,h-d*.82,b.z+d*.44);camera.updateProjectionMatrix();controls.update();schedule();}
 }
 function zoom(ratio){
 if(!getModel()||isLibrary())return;
 if(activeMode==='inside'){camera.fov=zoomFov(camera.fov,ratio);apply();}
 else if(activeMode==='plan'&&plan){plan.zoom=clamp(plan.zoom*ratio,.45,5);plan.distance=planDistance(getModel().polygon,camera.aspect,52)/plan.zoom;apply();}
 else if(activeMode==='orbit'){const d=camera.position.clone().sub(controls.target),len=clamp(d.length()/ratio,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(d.setLength(len));controls.update();schedule();}
 }
 function fit(){if(activeMode==='plan'&&plan&&getModel()){plan.distance=planDistance(getModel().polygon,camera.aspect,52)/plan.zoom;apply();}}
 function snapshot(){const p=[...points.values()];if(!p.length)return null;if(p.length===1)return{x:p[0].x,y:p[0].y,d:0,n:1};return{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),n:2};}
 canvas.addEventListener('pointerdown',e=>{if(!enabled()||!getModel())return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);previous=snapshot();});
 canvas.addEventListener('pointermove',e=>{if(!enabled()||!points.has(e.pointerId))return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});const next=snapshot(),last=previous;previous=next;if(!last||!next||last.n!==next.n)return;
 if(next.n===2&&last.d>5&&next.d>5){zoom(next.d/last.d);return;}
 const dx=next.x-last.x,dy=next.y-last.y;
 if(activeMode==='inside'&&eye){eye=dragEye(eye,dx,dy,stage.clientWidth,stage.clientHeight);apply();}
 else if(activeMode==='plan'&&plan){const scale=2*plan.distance*Math.tan(camera.fov*Math.PI/360)/Math.max(1,stage.clientHeight);plan.x-=dx*scale;plan.z+=dy*scale;apply();}
 });
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{points.delete(e.pointerId);previous=snapshot();});
 canvas.addEventListener('wheel',e=>{if(!enabled())return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0015));},{passive:false});
 return {reset,zoom,fit,angle(fov){if(activeMode==='inside'||activeMode==='orbit'){camera.fov=fov;camera.updateProjectionMatrix();schedule();}}};
}
