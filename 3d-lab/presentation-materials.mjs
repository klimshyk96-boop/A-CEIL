// Deterministic local material/contact textures. No remote assets or account resources.
import * as T from 'three';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function renderSize(w,h,dpr=1,maxPixels=1000000){
 w=Math.max(1,w);h=Math.max(1,h);const s=Math.min(2,Math.max(1,dpr),Math.sqrt(maxPixels/(w*h)));return {width:Math.max(1,Math.floor(w*s)),height:Math.max(1,Math.floor(h*s))};
}
function hash(x,y){let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
function smooth(t){return t*t*(3-2*t);}
function noise(x,y,period){const ix=Math.floor(x),iy=Math.floor(y),tx=smooth(x-ix),ty=smooth(y-iy),wrap=n=>((n%period)+period)%period,a=hash(wrap(ix),wrap(iy)),b=hash(wrap(ix+1),wrap(iy)),c=hash(wrap(ix),wrap(iy+1)),d=hash(wrap(ix+1),wrap(iy+1));return (a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty;}
export function plasterTexture(size=128){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=x/size,b=y/size,v=.52+.18*(noise(a*8,b*8,8)-.5)+.19*(noise(a*32,b*32,32)-.5)+.11*(hash(x,y)-.5),c=Math.round(clamp(v,0,1)*255),i=(y*size+x)*4;data.set([c,c,c,255],i);}
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function openingContact(x,y,openings){
 let shade=0;for(const o of openings){const dx=Math.max(o.start-x,0,x-o.start-o.width),dy=Math.max(o.sill-y,0,y-o.sill-o.height);if(dx===0&&dy===0)continue;const d=Math.hypot(dx,dy);shade=Math.max(shade,.16*Math.exp(-d/.045)+.045*Math.exp(-d/.14));}return 1-shade;
}
export function membraneMicroTexture(finish,w,h){
 const size=128,data=new Uint8Array(size*size*4),amplitude=finish==='gloss'?0:finish==='satin'?9:20;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const u=x/size,v=y/size,c=Math.round(128+amplitude*(.65*(noise(u*32,v*32,32)-.5)+.35*(noise(u*64,v*64,64)-.5)));data.set([c,c,c,255],(y*size+x)*4);}
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.repeat.set(Math.max(1,w/.24),Math.max(1,h/.24));t.needsUpdate=true;return t;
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
 const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),h=Math.max(.001,Math.max(...zs)-z0),size=Math.min(256,Math.max(64,Math.floor(Math.sqrt(3500000/Math.max(1,polygon.length+fixtures.length))))),arr=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const x=x0+(i+.5)/size*w,z=z0+(j+.5)/size*h,v=Math.round(255*ceilingContact(x,z,polygon,fixtures)),k=(j*size+i)*4;arr.set([v,v,v,255],k);}
 const pos=geometry.attributes.position,uv=geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)-x0)/w,(-pos.getY(i)-z0)/h);uv.needsUpdate=true;
 const t=new T.DataTexture(arr,size,size,T.RGBAFormat);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}

// Local oak texture: periodic grain, staggered plank joints, individual boards.
// Four 180 mm wide planks per repeat; two 900 mm lengths, with stagger.
export function oakSample(u,v){
 const x=((u%1)+1)%1,y=((v%1)+1)%1,p=x*4,col=Math.floor(p),shift=[0,.25,.50,.75][col],along=((y*2+shift)%2+2)%2,row=Math.floor(along),local=along-row,cross=p-col;
 const seam=Math.min(cross,1-cross)*.18,join=Math.min(local,1-local)*.9,edge=Math.min(seam,join);
 const grain=noise(x*64,y*4,64),fine=noise(x*128,y*8,128),flow=Math.sin(2*Math.PI*(x*75+.30*Math.sin(2*Math.PI*y*2)+.15*Math.sin(2*Math.PI*y*5)));
 const shade=(hash(col+31,row+7)-.5)*22;
 const grainValue=12*(grain-.5)+6*(fine-.5)+2.1*flow;
 const bevel=Math.max(0,1-edge/.0026),joint=Math.max(0,1-edge/.0009);
 const base=154+shade*1.25+grainValue*1.25-24*bevel-37*joint;
 return {r:clamp(base,0,255),g:clamp(base*.89+5,0,255),b:clamp(base*.76+8,0,255),relief:clamp(.55+.11*(grain-.5)+.04*flow-.31*bevel,0,1)};
}
function periodicTexture(data,size,srgb=false){
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
}
export function oakTextures(high=false){
 const size=high?512:256,color=new Uint8Array(size*size*4),bump=high?new Uint8Array(size*size*4):null;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const c=oakSample(i/size,j/size),k=(j*size+i)*4;color.set([c.r,c.g,c.b,255],k);if(bump){const v=Math.round(c.relief*255);bump.set([v,v,v,255],k);}}
 return {map:periodicTexture(color,size,true),bumpMap:bump?periodicTexture(bump,size):null};
}
export function floorContact(x,z,polygon){
 let d=Infinity;for(let i=0;i<polygon.length;i++)d=Math.min(d,distance(x,z,polygon[i],polygon[(i+1)%polygon.length]));
 return 1-.27*Math.exp(-d/.14)-.09*Math.exp(-d/.40);
}
export function floorContactMap(geometry,polygon){
 const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),h=Math.max(.001,Math.max(...zs)-z0),size=Math.min(256,Math.max(64,Math.floor(Math.sqrt(1200000/polygon.length)))),arr=new Uint8Array(size*size*4);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){const v=Math.round(255*floorContact(x0+i/(size-1)*w,z0+j/(size-1)*h,polygon)),k=(j*size+i)*4;arr.set([v,v,v,255],k);}
 const pos=geometry.attributes.position,uv=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){uv[i*2]=(pos.getX(i)-x0)/w;uv[i*2+1]=(-pos.getY(i)-z0)/h;}geometry.setAttribute('uv2',new T.BufferAttribute(uv,2));
 const t=new T.DataTexture(arr,size,size,T.RGBAFormat);t.channel=2;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export function wallFloorContact(y){return 1-.13*Math.exp(-Math.max(0,y)/.10);}
