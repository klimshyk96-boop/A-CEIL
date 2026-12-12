import * as T from 'three';
// Continuous diffuse approximation of a finite linear emitter.
export function linearEmitters(lines,height){
 const out=[];for(const l of lines||[]){if(l.kind!=='lightLine')continue;for(let i=1;i<l.points.length;i++){const a=l.points[i-1],b=l.points[i],dx=b.x-a.x,dz=b.z-a.z,L=Math.hypot(dx,dz);if(L>.0001)out.push({x:a.x,z:a.z,y:height-.012,ux:dx/L,uz:dz/L,L});}}return out;
}
export function lineIrradiance(e,x,y,z,nx,ny,nz){
 const dy=e.y-y;if(dy<=0)return 0;
 const dx=x-e.x,dz=z-e.z,t=dx*e.ux+dz*e.uz,tc=Math.max(0,Math.min(e.L,t)),sx=e.x+e.ux*tc-x,sz=e.z+e.uz*tc-z;
 const r=Math.sqrt(sx*sx+dy*dy+sz*sz+.16),cos=Math.max(0,(nx*sx+ny*dy+nz*sz)/r),p=Math.sqrt((dx-e.ux*t)**2+(dz-e.uz*t)**2+dy*dy+.16);
 return Math.max(0,(Math.atan((e.L-t)/p)+Math.atan(t/p))/p*cos*dy/r);
}
export function diffuseLineValue(emitters,x,y,z,nx,ny,nz){
 let v=0;for(const e of emitters)v+=lineIrradiance(e,x,y,z,nx,ny,nz);return .48*(1-Math.exp(-v*.8));
}
export function lineFieldTexture(emitters,sample,size=48){
 const data=new Uint8Array(size*size*4);for(let j=0;j<size;j++)for(let i=0;i<size;i++){const q=sample(i/(size-1),j/(size-1)),v=Math.round(255*diffuseLineValue(emitters,...q)),k=(j*size+i)*4;data.set([v,v,v,255],k);}
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.channel=1;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
// Independent UV channel keeps light fields independent of tile/plaster repeat.
export function applyLinearDiffuse(walls,floor,p,height,emitters,tint){
 if(!emitters.length)return [];
 const xs=p.map(q=>q.x),zs=p.map(q=>q.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),d=Math.max(.001,Math.max(...zs)-z0);
 const size=Math.max(12,Math.min(64,Math.floor(Math.sqrt(900000/Math.max(1,emitters.length*(walls.length+1))))));
 const materials=[];function apply(o,t,color){o.material.emissiveMap=t;o.material.emissive.copy(color);o.material.emissiveIntensity=.75;o.material.needsUpdate=true;materials.push(o.material);}
 for(let i=0;i<walls.length;i++){const q=walls[i],a=p[i],b=p[(i+1)%p.length],pos=q.mesh.geometry.attributes.position,uv=new Float32Array(pos.count*2),len=Math.hypot(b.x-a.x,b.z-a.z);for(let j=0;j<pos.count;j++){uv[2*j]=pos.getX(j)/len+.5;uv[2*j+1]=pos.getY(j)/(height+.035)+.5;}q.mesh.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2));
 const t=lineFieldTexture(emitters,(u,v)=>{const angle=q.smooth?q.smooth[0]*(1-u)+q.smooth[1]*u:0,c=Math.cos(angle),s=Math.sin(angle);return[a.x+(b.x-a.x)*u,v*(height+.035),a.z+(b.z-a.z)*u,q.nx*c+q.nz*s,0,q.nz*c-q.nx*s];},size);apply(q.mesh,t,tint.clone().multiply(q.mesh.material.color));}
 const pos=floor.geometry.attributes.position,uv=new Float32Array(pos.count*2);for(let j=0;j<pos.count;j++){uv[2*j]=(pos.getX(j)-x0)/w;uv[2*j+1]=(-pos.getY(j)-z0)/d;}floor.geometry.setAttribute('uv1',new T.BufferAttribute(uv,2));
 apply(floor,lineFieldTexture(emitters,(u,v)=>[x0+w*u,0,z0+d*v,0,1,0],size),tint.clone().multiplyScalar(.55));return materials;
}
