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
