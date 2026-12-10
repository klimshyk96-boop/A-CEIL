// Deterministic local material/contact textures. No remote assets or account resources.
import * as T from 'three';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function renderSize(w,h,dpr=1,maxPixels=1000000){
 w=Math.max(1,w);h=Math.max(1,h);const s=Math.min(1.6,Math.max(1,dpr),Math.sqrt(maxPixels/(w*h)));return {width:Math.max(1,Math.floor(w*s)),height:Math.max(1,Math.floor(h*s))};
}
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function smooth(t){return t*t*(3-2*t);}
function noise(x,y,period){const ix=Math.floor(x),iy=Math.floor(y),tx=smooth(x-ix),ty=smooth(y-iy),wrap=n=>((n%period)+period)%period,a=hash(wrap(ix),wrap(iy)),b=hash(wrap(ix+1),wrap(iy)),c=hash(wrap(ix),wrap(iy+1)),d=hash(wrap(ix+1),wrap(iy+1));return (a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty;}
export function plasterTexture(size=128){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=x/size,b=y/size,v=.52+.18*(noise(a*8,b*8,8)-.5)+.19*(noise(a*32,b*32,32)-.5)+.11*(hash(x,y)-.5),c=Math.round(clamp(v,0,1)*255),i=(y*size+x)*4;data.set([c,c,c,255],i);}
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function wallContact(x,depth,len){
 const side=Math.min(x,len-x),edge=.15*Math.exp(-Math.max(0,side)/.075),top=.14*Math.exp(-Math.max(0,depth)/.055);return 1-Math.min(.28,edge+top);
}
function distance(x,z,a,b){const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/Math.max(1e-12,dx*dx+dz*dz),0,1);return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);}
export function ceilingContact(x,z,polygon,fixtures){
 let d=Infinity;for(let i=0;i<polygon.length;i++)d=Math.min(d,distance(x,z,polygon[i],polygon[(i+1)%polygon.length]));
 let v=.19*Math.exp(-d/.075);
 for(const f of fixtures){const radius=f.kind==='chandelier'?.048:f.kind==='vent'?.055:.043,delta=Math.max(0,Math.hypot(x-f.x,z-f.z)-radius);v=Math.max(v,.24*Math.exp(-delta/.025));}
 return 1-Math.min(.32,v);
}
export function ceilingContactMap(geometry,polygon,fixtures){
 const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),h=Math.max(.001,Math.max(...zs)-z0),size=256,arr=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=x0+(i+.5)/size*w,z=z0+(j+.5)/size*h,v=Math.round(255*ceilingContact(x,z,polygon,fixtures)),k=(j*size+i)*4;arr.set([v,v,v,255],k);}
 const pos=geometry.attributes.position,uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)-x0)/w,(-pos.getY(i)-z0)/h);uv.needsUpdate=true;
 const t=new T.DataTexture(arr,size,size,T.RGBAFormat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
