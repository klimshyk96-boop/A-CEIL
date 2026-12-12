import * as T from 'three';
// Six quadrature samples per opening approximate diffuse skylight from an area.
// Linear irradiance; this is not a solar-position or measured photometry solver.
export function windowSamples(windows){
 const out=[];for(const w of [...windows].sort((a,b)=>b.area-a.area).slice(0,2)){
 for(const u of [-1/3,0,1/3])for(const v of [-.25,.25])out.push({x:w.x+w.ux*w.width*u,z:w.z+w.uz*w.width*u,y:w.y+w.height*v,nx:w.nx,nz:w.nz,area:w.area/6});
 }return out;
}
export function daylightValue(samples,x,y,z,nx,ny,nz){
 let total=0;for(const s of samples){const dx=s.x-x,dy=s.y-y,dz=s.z-z,r2=dx*dx+dy*dy+dz*dz+.18,r=Math.sqrt(r2);
 const receiver=Math.max(0,(nx*dx+ny*dy+nz*dz)/r),source=Math.max(0,-(s.nx*dx+s.nz*dz)/r);
 total+=s.area*source*(receiver+.10)/r2;
 }return .82*(1-Math.exp(-total*1.6));
}
function field(samples,size,position){
 const data=new Uint8Array(size*size*4);for(let j=0;j<size;j++)for(let i=0;i<size;i++){const v=daylightValue(samples,...position(i/(size-1),j/(size-1))),k=(j*size+i)*4;data.set([Math.round(255*v*.89),Math.round(255*v*.95),Math.round(255*v),255],k);}
 const tex=new T.DataTexture(data,size,size,T.RGBAFormat);tex.channel=3;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
export function applyDaylight(walls,floor,ceiling,p,height,windows){
 const samples=windowSamples(windows);if(!samples.length)return 0;
 const xs=p.map(q=>q.x),zs=p.map(q=>q.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),d=Math.max(.001,Math.max(...zs)-z0),size=Math.max(8,Math.min(48,Math.floor(Math.sqrt(650000/(samples.length*(walls.length+2))))));
 function install(mesh,uv,position){mesh.geometry.setAttribute('uv3',new T.BufferAttribute(uv,2));mesh.material.lightMap=field(samples,size,position);mesh.material.lightMapIntensity=1.1;mesh.material.needsUpdate=true;}
 for(let i=0;i<walls.length;i++){const q=walls[i],a=p[i],b=p[(i+1)%p.length],len=Math.hypot(b.x-a.x,b.z-a.z),pos=q.mesh.geometry.attributes.position,uv=new Float32Array(pos.count*2);for(let j=0;j<pos.count;j++){uv[2*j]=pos.getX(j)/len+.5;uv[2*j+1]=pos.getY(j)/(height+.035)+.5;}install(q.mesh,uv,(u,v)=>{const angle=q.smooth?q.smooth[0]*(1-u)+q.smooth[1]*u:0,c=Math.cos(angle),s=Math.sin(angle);return[a.x+(b.x-a.x)*u,v*(height+.035),a.z+(b.z-a.z)*u,q.nx*c+q.nz*s,0,q.nz*c-q.nx*s];});}
 for(const [mesh,y,n] of [[floor,0,1],[ceiling,height,-1]]){const pos=mesh.geometry.attributes.position,uv=new Float32Array(pos.count*2);for(let j=0;j<pos.count;j++){uv[2*j]=(pos.getX(j)-x0)/w;uv[2*j+1]=(-pos.getY(j)-z0)/d;}install(mesh,uv,(u,v)=>[x0+w*u,y,z0+d*v,0,n,0]);}
 return walls.length+2;
}
export function bounceIntensity(power,area){return Math.min(.30,Math.max(0,power)*.008/Math.max(1,area));}
