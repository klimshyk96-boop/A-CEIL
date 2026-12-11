// Camera framing and gestures, independent of WebGL.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function bounds(p){const xs=p.map(q=>q.x),zs=p.map(q=>q.z);return {x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)};}
export function planDistance(p,aspect,fov=52){const b=bounds(p);return Math.max(b.d/2,b.w/(2*Math.max(.1,aspect)),.25)/Math.tan(fov*Math.PI/360)*1.13;}
export function insidePoint(p,x,z){let ok=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)ok=!ok;}return ok;}
function clearance(p,x,z){return Math.min(...p.map((a,i)=>{const b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);}));}
export function eyeFrame(p,height){const b=bounds(p),points=[];for(let i=1;i<24;i++)for(let j=1;j<24;j++){const x=b.x-b.w/2+b.w*i/24,z=b.z-b.d/2+b.d*j/24;if(insidePoint(p,x,z))points.push({x,z,c:clearance(p,x,z)});}
 if(!points.length)throw Error('Немає точки огляду всередині кімнати');
 const target=points.reduce((a,b)=>b.c>a.c?b:a);
 const candidates=points.filter(q=>q.c>=Math.min(.25,target.c*.5));
 const start=(candidates.length?candidates:[target]).reduce((a,q)=>Math.hypot(q.x-target.x,q.z-target.z)>Math.hypot(a.x-target.x,a.z-target.z)?q:a);
 const eyeY=Math.min(1.60,height-.4),dx=target.x-start.x,dz=target.z-start.z;
 return {x:start.x,y:eyeY,z:start.z,yaw:Math.atan2(dx,-dz),pitch:clamp(Math.atan2(height-eyeY,Math.hypot(dx,dz)*.68),.70,1.25)};
}
export function lookDirection(yaw,pitch){return {x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};}
export function dragEye(v,dx,dy,w,h){return {...v,yaw:v.yaw-dx/Math.max(1,w)*Math.PI*1.15,pitch:clamp(v.pitch+dy/Math.max(1,h)*Math.PI*.72,.10,Math.PI/2-.015)};}
export function zoomFov(fov,ratio){return clamp(fov/Math.max(.1,ratio),35,105);}

// Orbit always looks from below, never through the ceiling. Radius fits every azimuth.
export function orbitFit(p,aspect,fov=56,depth=.38){
 const b=bounds(p),radius=Math.max(.35,...p.map(q=>Math.hypot(q.x-b.x,q.z-b.z,depth)));
 const half=Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,Math.max(.1,aspect)));
 return radius/Math.sin(half)*1.12;
}
export function orbitPose(v){
 const {yaw,elevation,distance,x,z,y}=v,s=Math.sin(yaw),c=Math.cos(yaw),h=Math.cos(elevation),k=Math.sin(elevation);
 return {position:{x:x+distance*s*h,y:y-distance*k,z:z+distance*c*h},target:{x,y,z},right:{x:c,z:-s},up:{x:s*k,y:h,z:c*k}};
}
export function orbitDrag(v,dx,dy,w,h){return {...v,yaw:v.yaw-dx/Math.max(1,w)*Math.PI*1.35,elevation:clamp(v.elevation+dy/Math.max(1,h)*Math.PI*.85,Math.PI/6,Math.PI/2-.025)};}
export function panOrbit(v,dx,dy,h,fov,limit){
 const p=orbitPose(v),scale=2*v.distance*Math.tan(fov*Math.PI/360)/Math.max(1,h),k=Math.sin(v.elevation);
 return {...v,x:clamp(v.x+scale*(-dx*p.right.x+dy*p.up.x/(k*k)),limit.x-limit.w,limit.x+limit.w),z:clamp(v.z+scale*(-dx*p.right.z+dy*p.up.z/(k*k)),limit.z-limit.d,limit.z+limit.d)};
}
export function walkEye(p,eye,dx,dz){
 // Incremental collision checks keep the eye inside concave rooms even during a long gesture.
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.05));let x=eye.x,z=eye.z;
 for(let i=0;i<steps;i++){const a=x+dx/steps,b=z+dz/steps;if(!insidePoint(p,a,b)||clearance(p,a,b)<.10)break;x=a;z=b;}
 return {...eye,x,z};
}

// Ground-relative movement: independent of the vertical viewing angle.
export function moveEye(p,eye,right,forward,seconds,speed=1.7){
 if(![right,forward,seconds,speed].every(Number.isFinite))return eye;
 const n=Math.max(1,Math.hypot(right,forward)),d=clamp(seconds,0,.1)*speed/n;
 return walkEye(p,eye,(Math.cos(eye.yaw)*right+Math.sin(eye.yaw)*forward)*d,(Math.sin(eye.yaw)*right-Math.cos(eye.yaw)*forward)*d);
}
// A map tap is an explicit camera relocation, not a simulated walk through walls.
export function relocateEye(p,eye,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!insidePoint(p,x,z)||clearance(p,x,z)<.12)return null;
 return {...eye,x,z};
}
export function miniMapFrame(p,w=132,h=110,pad=9){
 const b=bounds(p),s=Math.min((w-2*pad)/Math.max(.01,b.w),(h-2*pad)/Math.max(.01,b.d));
 return {scale:s,project:(x,z)=>({x:w/2+(x-b.x)*s,y:h/2+(z-b.z)*s}),unproject:(x,y)=>({x:b.x+(x-w/2)/s,z:b.z+(y-h/2)/s})};
}

// Choose a view of the actual room's installed features, with a clear line of sight.
export function referenceEye(model,height,segments=model.profiles?.segments||[]){
 const p=model.polygon,b=bounds(p),fallback=eyeFrame(p,height),targets=[];
 for(const e of segments){if(!/^(floating|shadow)/.test(e.id))continue;const a=p[e.side],q=p[(e.side+1)%p.length],len=Math.hypot(q.x-a.x,q.z-a.z),t=clamp((e.startCm+e.endCm)/200/len,0,1);targets.push({x:a.x+(q.x-a.x)*t,z:a.z+(q.z-a.z)*t,weight:e.id.startsWith('floating')?3:1});}
 for(const l of model.lines||[])for(let i=1;i<l.points.length;i++){const a=l.points[i-1],q=l.points[i];targets.push({x:(a.x+q.x)/2,z:(a.z+q.z)/2,weight:2});}
 for(const c of model.cornices||[])for(const q of c.points)targets.push({...q,weight:2});
 for(const f of model.lights||[])targets.push({...f,weight:1});
 if(!targets.length)return fallback;
 // Bound the camera search on large projects; sample within each feature family.
 const samples=[];for(const weight of [3,2,1]){const group=targets.filter(t=>t.weight===weight),count=Math.min(group.length,16);for(let i=0;i<count;i++)samples.push(group[Math.floor(i*group.length/count)]);}
 const y=Math.min(1.60,height-.4),dy=height-y;let best=null;
 const visible=(a,q)=>{for(let k=1;k<12;k++)if(!insidePoint(p,a.x+(q.x-a.x)*k/12,a.z+(q.z-a.z)*k/12))return false;return true;};
 for(let i=1;i<16;i++)for(let j=1;j<16;j++){const x=b.x-b.w/2+b.w*i/16,z=b.z-b.d/2+b.d*j/16;if(!insidePoint(p,x,z)||clearance(p,x,z)<.20)continue;const a={x,z},seen=samples.filter(q=>visible(a,q));if(!seen.length)continue;
 for(const q of seen){const d=Math.hypot(q.x-x,q.z-z);if(d<.35)continue;const yaw=Math.atan2(q.x-x,z-q.z),pitch=clamp(Math.atan2(dy,d),.43,1.25),dir=lookDirection(yaw,pitch);let score=0;
 for(const t of seen){const dx=t.x-x,dz=t.z-z,l=Math.hypot(dx,dy,dz),dot=(dir.x*dx+dir.y*dy+dir.z*dz)/l;score+=t.weight*Math.max(0,(dot-.74)/.26);}
 score+=Math.min(clearance(p,x,z),.5)*.2;if(!best||score>best.score)best={x,y,z,yaw,pitch,score};
 }}
 return best?{x:best.x,y,z:best.z,yaw:best.yaw,pitch:best.pitch}:fallback;
}
