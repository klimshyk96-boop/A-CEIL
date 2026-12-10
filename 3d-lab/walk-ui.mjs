import {miniMapFrame} from './camera-math.mjs';
export function setupWalkUI({camera,getModel,isActive,root,stick,knob,map,outline,marker,message}){
 let id=null,raf=0,last=0,vector={x:0,y:0},frame=null,keys=new Set();
 const center=()=>{knob.style.transform='translate(-50%,-50%)';};
 function stop(){id=null;keys.clear();vector={x:0,y:0};if(raf)cancelAnimationFrame(raf);raf=0;last=0;center();}
 function tick(now){
 raf=0;if(!isActive()){stop();return;}const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;
 let x=vector.x+(keys.has('d')||keys.has('ArrowRight')?1:0)-(keys.has('a')||keys.has('ArrowLeft')?1:0),y=vector.y+(keys.has('w')||keys.has('ArrowUp')?1:0)-(keys.has('s')||keys.has('ArrowDown')?1:0);
 if(Math.hypot(x,y)>.04)camera.walk(x,y,dt);
 if(id!==null||keys.size)raf=requestAnimationFrame(tick);else last=0;
 }
 function start(){if(!raf){last=0;raf=requestAnimationFrame(tick);}}
 function read(e){const r=stick.getBoundingClientRect(),radius=Math.min(r.width,r.height)*.34,dx=(e.clientX-r.left-r.width/2)/radius,dy=(e.clientY-r.top-r.height/2)/radius,n=Math.max(1,Math.hypot(dx,dy));vector={x:dx/n,y:-dy/n};knob.style.transform='translate(-50%,-50%) translate('+vector.x*radius+'px,'+(-vector.y)*radius+'px)';}
 stick.addEventListener('pointerdown',e=>{if(!isActive()||id!==null)return;e.preventDefault();id=e.pointerId;try{stick.setPointerCapture(id)}catch{}read(e);start();});
 stick.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;e.preventDefault();read(e);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(event,e=>{if(e.pointerId===id){id=null;vector={x:0,y:0};center();if(!keys.size)stop();}});
 const allowed=new Set(['w','a','s','d','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
 window.addEventListener('keydown',e=>{if(!isActive()||/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName)||!allowed.has(e.key))return;e.preventDefault();keys.add(e.key);start();});
 window.addEventListener('keyup',e=>{keys.delete(e.key);if(id===null&&!keys.size)stop();});
 window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 map.addEventListener('click',e=>{if(!isActive()||!frame)return;const r=map.getBoundingClientRect(),q=frame.unproject((e.clientX-r.left)*132/r.width,(e.clientY-r.top)*110/r.height);if(!camera.relocate(q.x,q.z)){message.textContent='Торкнись усередині контуру';return;}message.textContent='Торкнись плану — перейти';});
 function refresh(){stop();root.hidden=!isActive();if(root.hidden)return;frame=miniMapFrame(getModel().polygon);outline.setAttribute('points',getModel().polygon.map(q=>{const a=frame.project(q.x,q.z);return a.x+','+a.y;}).join(' '));message.textContent='Торкнись плану — перейти';}
 function update(eye){if(!frame||!isActive())return;const q=frame.project(eye.x,eye.z);marker.setAttribute('transform','translate('+q.x+' '+q.y+') rotate('+(eye.yaw*180/Math.PI)+')');}
 return {refresh,update,stop};
}
