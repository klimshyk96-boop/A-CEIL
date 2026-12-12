// Camera framing and gestures, independent of WebGL.
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function bounds(p){const xs=p.map(q=>q.x),zs=p.map(q=>q.z);return {x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs)};}
export function planDistance(p,aspect,fov=52){const b=bounds(p);return Math.max(b.d/2,b.w/(2*Math.max(.1,aspect)),.25)/Math.tan(fov*Math.PI/360)*1.13;}
export function insidePoint(p,x,z){let ok=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)ok=!ok;}return ok;}
function clearance(p,x,z){return Math.min(...p.map((a,i)=>{const b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);}));}
export function rayWallDistance(p,x,z,yaw){
 const dx=Math.sin(yaw),dz=-Math.cos(yaw);let nearest=Infinity;
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=b.x-a.x,v=b.z-a.z,det=dx*v-dz*u;if(Math.abs(det)<1e-9)continue;const ax=a.x-x,az=a.z-z,t=(ax*v-az*u)/det,s=(ax*dz-az*dx)/det;if(t>1e-6&&s>=-1e-8&&s<=1+1e-8)nearest=Math.min(nearest,t);}
 return nearest;
}
export function interiorFraming(p,height,targets=[],aspect=.55,fov=90){
 const b=bounds(p),eyeY=Math.min(1.60,height-.4),half=fov*Math.PI/360,hh=Math.atan(Math.tan(half)*Math.max(.25,aspect));
 let best=null;
 for(let i=1;i<16;i++)for(let j=1;j<16;j++){const x=b.x-b.w/2+b.w*i/16,z=b.z-b.d/2+b.d*j/16;if(!insidePoint(p,x,z))continue;const c=clearance(p,x,z);if(c<.16)continue;
 for(let a=0;a<24;a++){const yaw=a*Math.PI/12,d=rayWallDistance(p,x,z,yaw);if(!Number.isFinite(d)||d<.2)continue;
 const top=Math.atan2(height-eyeY,d),bottom=-Math.atan2(eyeY,d),pitch=clamp((top+bottom)/2+.075,.025,.15);
 const margin=half-Math.max(top-pitch,pitch-bottom);let score=Math.min(d,8)*.62+Math.min(c,.8)*.7+Math.min(margin,.32)*6;
 if(margin<.10)score-=20*(.10-margin);
 for(const t of targets){const tx=t.x-x,tz=t.z-z,td=Math.hypot(tx,tz);if(td<.25)continue;const ang=Math.atan2(tx,-tz),diff=Math.atan2(Math.sin(ang-yaw),Math.cos(ang-yaw));if(Math.abs(diff)>hh*.90||td>rayWallDistance(p,x,z,ang)+.015)continue;const elev=Math.atan2(height-eyeY,td);if(elev-pitch<half*.90)score+=(t.weight||1)*.22;}
 if(!best||score>best.score)best={x,y:eyeY,z,yaw,pitch,score};
 }}
 if(!best){for(let i=1;i<32&&!best;i++)for(let j=1;j<32;j++){const x=b.x-b.w/2+b.w*i/32,z=b.z-b.d/2+b.d*j/32;if(insidePoint(p,x,z)){best={x,y:eyeY,z,yaw:0,pitch:.025};break;}}}
 if(!best)throw Error('Немає точки огляду всередині кімнати');
 const {x,y,z,yaw,pitch}=best;return {x,y,z,yaw,pitch};
}
export function eyeFrame(p,height){return interiorFraming(p,height);}
export function lookDirection(yaw,pitch){return {x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};}
export function dragEye(v,dx,dy,w,h){return {...v,yaw:v.yaw-dx/Math.max(1,w)*Math.PI*1.15,pitch:clamp(v.pitch+dy/Math.max(1,h)*Math.PI*.72,-Math.PI/2+.035,Math.PI/2-.015)};}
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
export function referenceEye(model,height,segments=model.profiles?.segments||[],aspect=.55){
 const p=model.polygon,targets=[];
 for(const e of segments){if(!/^(floating|shadow|cornice)/.test(e.id))continue;const a=p[e.side],q=p[(e.side+1)%p.length],len=Math.hypot(q.x-a.x,q.z-a.z),t=clamp((e.startCm+e.endCm)/200/len,0,1);targets.push({x:a.x+(q.x-a.x)*t,z:a.z+(q.z-a.z)*t,weight:/^(floating|cornice)/.test(e.id)?3:1});}
 for(const l of model.lines||[])for(let i=1;i<l.points.length;i++){const a=l.points[i-1],q=l.points[i];targets.push({x:(a.x+q.x)/2,z:(a.z+q.z)/2,weight:2});}
 for(const c of model.cornices||[])for(const q of c.points)targets.push({...q,weight:2});for(const f of model.lights||[])targets.push({...f,weight:1});
 const samples=[];for(const weight of [3,2,1]){const group=targets.filter(t=>t.weight===weight),count=Math.min(group.length,8);for(let i=0;i<count;i++)samples.push(group[Math.floor(i*group.length/count)]);}
 return interiorFraming(p,height,samples,aspect,90);
}
