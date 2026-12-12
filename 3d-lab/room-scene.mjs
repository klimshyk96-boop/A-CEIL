import {applyDaylight,bounceIntensity} from './daylight-field.mjs';
import {linearEmitters,applyLinearDiffuse} from './linear-diffuse.mjs';
import {lightTint} from './light-temperature.mjs';
import * as T from 'three';
import {roomFixture,roomProfile,magneticModule} from './details.mjs';
import {customFixtureMesh,mountOf} from './custom-fixture.mjs';
import {plasterTexture,wallContact,ceilingContactMap,oakTextures,floorContactMap,wallFloorContact,openingContact,membraneMicroTexture} from './presentation-materials.mjs';
import {effectiveProfiles,profileOptions,summarizeProfiles} from './project-profiles.mjs';
import {profileContour,aperture,circle,strip,lineLocations,lineRibbon,reserveRibbon} from './room-geometry.mjs';
const standard=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
function mesh(g,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o}
function plane(g,p,y,m,holes=[]){const s=new T.Shape();p.forEach((a,i)=>i?s.lineTo(a.x,-a.z):s.moveTo(a.x,-a.z));s.closePath();for(const q of holes){const h=new T.Path();q.forEach((a,i)=>i?h.lineTo(a.x,-a.z):h.moveTo(a.x,-a.z));h.closePath();s.holes.push(h);}const o=mesh(g,new T.ShapeGeometry(s),m,0,y,0);o.rotation.x=-Math.PI/2;return o;}
function bar(g,a,b,y,w,h,m){const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<.0001)return;const o=mesh(g,new T.BoxGeometry(d,h,w),m,(a.x+b.x)/2,y,(a.z+b.z)/2);o.rotation.y=-Math.atan2(dz,dx);return o}
function texture(mode){
 const n=128,arr=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const hash=((x*73856093)^(y*19349663))>>>0,rand=((hash^(hash>>>13))*1274126177>>>0)%255;let c;
 if(mode==='wood'){const plank=Math.floor(x/32),seam=x%32===0||y%64===(plank%2)*32;const grain=Math.sin(x*2.7+Math.sin(y*.09+plank)*2)*5;c=seam?78:150+grain+(rand%12)-6+plank*5;}else c=126+(rand%13)-6;
 const i=(y*n+x)*4;arr[i]=c;arr[i+1]=mode==='wood'?c*.84:c;arr[i+2]=mode==='wood'?c*.67:c;arr[i+3]=255;}
 const t=new T.DataTexture(arr,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;if(mode==='wood')t.colorSpace=T.SRGBColorSpace;else t.repeat.set(15,15);return t;
}
export function tileTexture(){
 const n=128,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const seam=x===0||y===0||x===n-1||y===n-1,grain=4*Math.sin(x*.12+y*.08)+2*Math.sin(x*.43-y*.35),c=seam?105:174+grain,i=(y*n+x)*4;data.set([c,c*.985,c*.965,255],i);}
 const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
function wallOpeningGeometry(len,total,openings,high){
 if(!openings.length)return new T.PlaneGeometry(len,total,high?Math.max(12,Math.min(160,Math.ceil(len/.05))):1,72);
 const nx=high?Math.max(12,Math.min(160,Math.ceil(len/.05))):1;
 const xs=[...new Set([...Array.from({length:nx+1},(_,i)=>i*len/nx),...openings.flatMap(o=>[o.start,o.start+o.width])])].sort((a,b)=>a-b);
 const ys=[...new Set([...Array.from({length:73},(_,i)=>i*total/72),...openings.flatMap(o=>[o.sill,o.sill+o.height])])].sort((a,b)=>a-b);
 const vertices=[],uv=[],idx=[];for(const y of ys)for(const x of xs){vertices.push(x-len/2,y-total/2,0);uv.push(x/len,y/total);}
 for(let j=0;j<ys.length-1;j++)for(let i=0;i<xs.length-1;i++){const x=(xs[i]+xs[i+1])/2,y=(ys[j]+ys[j+1])/2;if(openings.some(o=>x>o.start&&x<o.start+o.width&&y>o.sill&&y<o.sill+o.height))continue;const a=j*xs.length+i,b=a+1,c=a+xs.length,d=c+1;idx.push(a,b,c,b,d,c);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return geo;
}
// Procedural exterior light plate: sky, soft cloud and distant greenery.
 // A deliberately non-photographic background with depth; no external assets.
export const gardenPhoto='https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Lawn_and_a_bench_below_yellow-green_trees_under_a_blue_sky%2C_Kubota_Garden%2C_Seattle.jpg/960px-Lawn_and_a_bench_below_yellow-green_trees_under_a_blue_sky%2C_Kubota_Garden%2C_Seattle.jpg';
function daylightMap(night,onRedraw){
 const w=128,h=128,data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=y/(h-1),i=(y*w+x)*4,c=night?[18+v*13,24+v*17,34+v*24]:[190-v*20,201-v*12,207-v*3];data.set([...c.map(Math.round),255],i);}
 const t=new T.DataTexture(data,w,h,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;
 // Same fixed public image for all rooms, no project/user data transmitted.
 // Decode into the existing texture; disposal prevents stale callbacks.
 if(!night&&typeof Image!=='undefined'){let disposed=false;t.addEventListener('dispose',()=>{disposed=true;});const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.onload=()=>{if(disposed)return;try{const c=document.createElement('canvas');c.width=768;c.height=512;const ctx=c.getContext('2d');const scale=Math.max(c.width/img.naturalWidth,c.height/img.naturalHeight),ww=img.naturalWidth*scale,hh=img.naturalHeight*scale;ctx.drawImage(img,(c.width-ww)/2,(c.height-hh)/2,ww,hh);const pixels=ctx.getImageData(0,0,c.width,c.height).data,flipped=new Uint8Array(pixels.length);for(let y=0;y<c.height;y++)flipped.set(pixels.subarray(y*c.width*4,(y+1)*c.width*4),(c.height-1-y)*c.width*4);t.image={data:flipped,width:c.width,height:c.height};t.needsUpdate=true;onRedraw?.();}catch{ /* leave neutral fallback */ }};img.src=gardenPhoto;}
 return t;
}
// Neutral wood relief modulates the selected door color, rather than replacing it.
function doorGrainMap(){const n=128,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n,v=y/n,warp=u+.012*Math.sin(v*9)+.007*Math.sin(v*22),grain=Math.sin(warp*190)+.5*Math.sin(warp*405+v*3)+.25*Math.sin(warp*811);const c=Math.round(242+grain*6),i=(y*n+x)*4;data.set([c,c,c,255],i);}const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;}
function wallOpening(g,a,b,o,nx,nz,sideIndex,night,wallColor,high,onRedraw){
 const len=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
 const group=new T.Group();group.name='wall-opening:'+o.kind;group.position.set(a.x+ux*(o.start+o.width/2),o.sill+o.height/2,a.z+uz*(o.start+o.width/2));group.rotation.y=-Math.atan2(uz,ux);g.add(group);
 group.userData.architecturalOpening={id:o.id,side:sideIndex};
 const w=o.width,h=o.height,t=Math.min(o.kind==='panoramic'?.042:o.kind==='door'?.055:.065,w/8,h/8),frame=standard(o.color,.37,o.kind==='panoramic'?.12:0),trim=standard(new T.Color(o.color).multiplyScalar(.86),.46),reveal=standard(wallColor,.85),gasket=standard(0x303438,.82),steel=standard(0xbec1c4,.24,.75);
 const side=Math.sign(-uz*nx+ux*nz)||1,depth=-side*(o.kind==='door'?.045:.115),back=-side*.24;
 const part=(name,x,y,z,ww,hh,dd,mat,parent=group)=>{if(Math.min(ww,hh,dd)<=0)return;const m=mesh(parent,new T.BoxGeometry(ww,hh,dd),mat,x,y,z);m.name=name;m.receiveShadow=true;m.castShadow=!['window-glazing','window-exterior'].includes(name);return m;};
 // Reveal spans the real recess depth; frame sits back from the wall face.
 if(o.kind==='door'){
 // A continuous matching jamb lining meets the front casing at the wall face.
 // Do not project the plaster reveal into the room ahead of the architrave.
 for(const x of [-w/2+.009,w/2-.009])part('door-jamb-liner',x,0,-side*.106,.018,h,.212,frame);
 part('door-jamb-liner-top',0,h/2-.009,-side*.106,w-.036,.018,.212,frame);
 }else{
 for(const x of [-w/2+.005,w/2-.005])part('opening-reveal',x,0,depth,.01,h,.21,reveal);
 part('opening-reveal-top',0,h/2-.005,depth,w,.01,.21,reveal);
 part('opening-reveal-bottom',0,-h/2+.005,depth,w,.01,.21,reveal);
 }
 for(const x of [-w/2+t/2,w/2-t/2]){part('opening-frame',x,0,depth,t,h,.095,frame);part('opening-frame-step',x,0,depth+side*.05,t*.78,h,.012,trim);}
 part('opening-frame',0,h/2-t/2,depth,w-2*t,t,.095,frame);
 if(o.kind==='door'){
 const ww=w-2*t-.006,hh=h-t-.008,leaf=standard(o.color,.52);if(!/^#[0-9a-f]{6}$/i.test(o.color)||new T.Color(o.color).r-new T.Color(o.color).b>.035){leaf.map=doorGrainMap();}
 part('door-leaf',0,-t/2,depth,ww,hh,.042,leaf);
 for(const x of [-w/2+t,w/2-t])part('door-shadow-gap',x,-t/2,depth+side*.023,.003,hh,.002,gasket);
 // Fine shadow gaps and recessed horizontal detail, not a flat colored plane.
 for(const y of [-h*.28,h*.24])part('door-inlay',0,y,depth+side*.022,ww*.72,.008,.004,trim);
 const hx=w*.30,hy=-h*.02;
 part('door-handle-rosette',hx,hy,depth+side*.034,.042,.042,.024,steel);
 part('door-handle',hx-.045,hy,depth+side*.060,.11,.018,.024,steel);
 part('door-keyplate',hx,hy-.095,depth+side*.027,.026,.04,.008,steel);
 // Header and vertical casings meet without intersecting end faces.
 for(const x of [-w/2,w/2]){part('door-casing',x,-.01125,side*.010,.045,h-.0225,.020,frame);part('door-casing-edge',x-Math.sign(x)*.019,-.01125,side*.021,.003,h-.0225,.002,trim);}
 part('door-casing',0,h/2,side*.010,w+.045,.045,.020,frame);
 // Rebate stop and dark gasket bridge the frame to the leaf, not the wall.
 for(const x of [-ww/2-.001,ww/2+.001])part('door-rebate-stop',x,-t/2,depth-side*.014,.012,hh,.014,trim);
 part('door-rebate-stop',0,h/2-t,depth-side*.014,ww,.012,.014,trim);
 }else{
 part('opening-frame',0,-h/2+t/2,depth,w-2*t,t,.095,frame);
 const iw=w-2*t,ih=h-2*t,half=iw/2,pan=o.kind==='panoramic',sash=Math.min(pan?.038:.054,half*.20,ih*.15);
 const sky=new T.MeshBasicMaterial({map:daylightMap(night,onRedraw),color:0xffffff,side:T.DoubleSide,toneMapped:false});
 part('window-exterior',0,0,back,iw,ih,.006,sky);
 const glass=new T.MeshPhysicalMaterial({color:0xe7f1f6,roughness:.18,metalness:0,clearcoat:.22,clearcoatRoughness:.21,envMapIntensity:high?.26:.12,transparent:true,opacity:night?.20:.07,depthWrite:false,side:T.DoubleSide});
 // The left pane is fixed. The right leaf has its own four rails, glass and hardware.
 const mullion=Math.min(.055,half*.2);
 if(!pan)part('window-mullion',0,0,depth,mullion,ih,.085,frame);
 else for(const y of [-ih/2+.008,ih/2-.008])for(const z of [depth-side*.025,depth+side*.025])part('window-slide-track',0,y,z,iw,.012,.018,trim);
 const fixedW=half-(pan?0:mullion/2),fixedX=-iw/2+fixedW/2;
 part('window-glazing',fixedX,0,depth-side*.025,fixedW,ih,.006,glass);
 for(const x of [fixedX-fixedW/2+.009,fixedX+fixedW/2-.009])part('window-gasket',x,0,depth+side*.022,.009,ih,.008,gasket);
 for(const y of [-ih/2+.009,ih/2-.009])part('window-gasket',fixedX,y,depth+side*.022,fixedW,.009,.008,gasket);
 const right=iw/2-.004,left=pan?-.012:mullion/2+.004,sw=right-left,sh=ih-.008;
 const leaf=new T.Group();leaf.name='window-active-sash';leaf.position.set(right,0,depth+side*(pan?.030:.016));group.add(leaf);
 const add=(name,x,y,z,ww,hh,dd,mat)=>part(name,x,y,z,ww,hh,dd,mat,leaf);
 for(const x of [-sw+sash/2,-sash/2]){add('window-sash-stile',x,0,0,sash,sh,.064,frame);add('window-sash-step',x,0,side*.035,sash*.70,sh,.008,trim);}
 for(const y of [-sh/2+sash/2,sh/2-sash/2])add('window-sash-rail',-sw/2,y,0,sw-2*sash,sash,.064,frame);
 add('window-glazing',-sw/2,0,-side*.008,sw-2*sash,sh-2*sash,.006,glass);
 for(const x of [-sw+sash+.004,-sash-.004])add('window-gasket',x,0,side*.019,.006,sh-2*sash,.008,gasket);
 for(const y of [-sh/2+sash+.004,sh/2-sash-.004]){add('window-gasket',-sw/2,y,side*.019,sw-2*sash,.006,.008,gasket);add('window-bead',-sw/2,y+(y<0?-.009:.009),side*.026,sw-2*sash,.012,.012,frame);}
 const hx=-sw+sash/2,hy=0;
 add('window-handle-base',hx,hy,side*.038,Math.min(.028,sash*.64),.055,.015,steel);
 add('window-handle',hx,hy-.035,side*.058,Math.min(.018,sash*.48),.10,.022,steel);
 if(!pan){for(const y of [-sh*.34,sh*.34])add('window-hinge',0,y,side*.016,.020,.064,.032,trim);leaf.rotation.y=side*(o.openingState==='wide'?60:o.openingState==='open'?30:0)*Math.PI/180;}
 else if(o.openingState==='open'||o.openingState==='wide')leaf.position.x-=sw*(o.openingState==='wide'?.88:.48);
 if(o.sill>.02){const sill=standard(0xf2f0e9,.38);part('window-sill',0,-h/2-.014,side*.035,w+.09,.028,.27,sill);part('window-sill-edge',0,-h/2-.014,side*.17,w+.09,.021,.012,sill);}
 }

 return group;
}
function wallMesh(g,a,b,height,base,tint,lit,high=false,bump=null,openings=[],smooth=null,uvOffset=0){
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),geo=wallOpeningGeometry(len,height+.035,openings,high),pos=geo.attributes.position,colors=[];
 for(let i=0;i<pos.count;i++){const depth=height/2-pos.getY(i);const c=new T.Color(1,1,1);if(lit)c.lerp(tint,.50*Math.exp(-Math.max(0,depth)/.18));else c.multiplyScalar(.90+.10*(1-Math.exp(-Math.max(0,depth)/.03)));if(high)c.multiplyScalar((smooth?wallContact(50,Math.max(0,depth),100):wallContact(pos.getX(i)+len/2,Math.max(0,depth),len))*wallFloorContact(pos.getY(i)+(height+.035)/2)*openingContact(pos.getX(i)+len/2,pos.getY(i)+(height+.035)/2,openings));colors.push(c.r,c.g,c.b);}
 if(smooth){const normals=geo.attributes.normal;for(let i=0;i<pos.count;i++){const t=pos.getX(i)/len+.5,angle=smooth[0]*(1-t)+smooth[1]*t;normals.setXYZ(i,Math.sin(angle),0,Math.cos(angle));}normals.needsUpdate=true;}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));const m=new T.MeshStandardMaterial({color:base,vertexColors:true,roughness:.97,side:T.DoubleSide,emissive:lit?tint:0,emissiveIntensity:lit?.016:0});
 if(bump){const uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+len/2+uvOffset)*2,(pos.getY(i)+height/2)*2);uv.needsUpdate=true;m.bumpMap=bump;m.bumpScale=.0011;}
 const o=mesh(g,geo,m,(a.x+b.x)/2,(height+.035)/2,(a.z+b.z)/2);o.rotation.y=-Math.atan2(dz,dx);return o;
}
// Approximated indirect LED wall irradiance, deliberately independent of direct-light limits.
// Depth is metres below membrane. Continuous decay, finite ends, no lighting on unmarked walls.
export function floatingWashAlpha(depth,along,length,joinedStart=false,joinedEnd=false){
 if(depth<0||depth>.90||along<0||along>length)return 0;
 const endFade=Math.min(.065,length*.25),edge=Math.min(1,joinedStart?1:(along+.008)/endFade,joinedEnd?1:(length-along+.008)/endFade);
 const falloff=.90*Math.exp(-depth/.145)+.07*Math.exp(-depth/.36);
 const tail=Math.min(1,Math.max(0,(.90-depth)/.15));
 return Math.max(0,Math.min(.94,falloff*edge*tail));
}
export function floatingWash(g,a,b,height,tint,nx,nz,openings=[],joins={}){
 const len=Math.hypot(b.x-a.x,b.z-a.z),depth=Math.min(.90,height),cuts=openings.map(o=>({start:Math.max(0,o.start),width:Math.min(len,o.start+o.width)-Math.max(0,o.start),sill:Math.max(0,o.sill-(height-depth)),height:Math.min(height,o.sill+o.height)-Math.max(height-depth,o.sill)})).filter(o=>o.width>1e-5&&o.height>1e-5),geo=cuts.length?wallOpeningGeometry(len,depth,cuts,true):new T.PlaneGeometry(len,depth,Math.max(8,Math.min(100,Math.ceil(len/.06))),48),pos=geo.attributes.position,colors=[];
 // MeshBasicMaterial with RGBA vertex colors preserves the illuminated gradient
 // in mobile mode without shadow maps or additional per-pixel light sources.
 for(let i=0;i<pos.count;i++){const x=pos.getX(i)+len/2,d=depth/2-pos.getY(i);colors.push(tint.r,tint.g,tint.b,floatingWashAlpha(d,Math.max(0,Math.min(len,x)),len,!!joins.start,!!joins.end));}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 const o=mesh(g,geo,mat,(a.x+b.x)/2+nx*.001,height-depth/2,(a.z+b.z)/2+nz*.001);o.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);o.name='floating-wall-wash';o.renderOrder=3;return o;
}

// Approximate extended emitters with several bounded samples; balance coverage rather
// than starving all later fixture types when mobile light budget is reached.
export function lineLightSamples(a,b,power=90){const len=Math.hypot(b.x-a.x,b.z-a.z),n=Math.min(4,Math.max(1,Math.ceil(len/.9)));return Array.from({length:n},(_,i)=>{const t=(i+.5)/n;return{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,power:power*Math.max(1,len/1.4)/n};});}
// Direction (radians, x/z plane) of the nearest straight rail segment within maxDist metres, else null.
export function railAngleAt(segments,x,z,maxDist=.12){
 let best=null,bd=maxDist;
 for(const l of segments||[]){
  if(!l||!l.a||!l.b)continue;
  const ax=l.a.x,az=l.a.z,bx=l.b.x-ax,bz=l.b.z-az,L2=bx*bx+bz*bz;
  if(!(L2>0))continue;
  const t=Math.max(0,Math.min(1,((x-ax)*bx+(z-az)*bz)/L2)),d=Math.hypot(ax+bx*t-x,az+bz*t-z);
  if(d<bd){bd=d;best=Math.atan2(bz,bx);}
 }
 return best;
}

// Use the actual emitter position and optical axis of the tilted track head.
export function trackBeam(group){
 const e=group.getObjectByName('native-track-emitter');if(!e)return null;
 group.updateMatrixWorld(true);const p=e.getWorldPosition(new T.Vector3()),d=new T.Vector3(0,-1,0).transformDirection(e.matrixWorld);
 const travel=Math.max(0,p.y)/Math.max(.001,-d.y);
 return{x:p.x,z:p.z,y:p.y,target:{x:p.x+d.x*travel,z:p.z+d.z*travel}};
}
const magneticKinds=new Set(['track_magnetic','magnetic_linear','magnetic_grille','magnetic_spot']);
function compatibleRail(f,l){const kind=f.custom?.kind;return (kind==='track_std'&&(l.kind==='recessedTrack'||l.kind==='surfaceTrack')||magneticKinds.has(kind)&&l.kind==='magneticTrack')&&(!f.railId||String(l.id)===String(f.railId));}
// Suppress only coincident generated placeholders; the project quantities
// and custom items remain unchanged. Explicit track IDs take precedence.
export function nativeSlotCovered(q,l,custom,length){
 return custom.some(f=>{
  if(!compatibleRail(f,l))return false;
  const dx=f.x-q.x,dz=f.z-q.z,along=Math.abs(dx*Math.cos(q.angle)+dz*Math.sin(q.angle)),across=Math.abs(-dx*Math.sin(q.angle)+dz*Math.cos(q.angle));
  const c=f.custom,span=Math.min(5,Math.max(.015,(c.lengthMm||c.widthMm||100)/1000));
  return across<=Math.max(.02,(l.width||.035)*.65)&&along<(length+span)/2;
 });
}

export function selectLightSamples(candidates,limit){
 const rest=candidates.slice(),out=[];while(rest.length&&out.length<limit){let best=0,score=-Infinity;for(let i=0;i<rest.length;i++){const c=rest[i],d=out.length?Math.min(...out.map(q=>Math.hypot(c.x-q.x,c.z-q.z))):1;const value=Math.min(d,4)+Math.min(c.power,180)/180*.25+(out.some(q=>q.family===c.family)?0:.7);if(value>score){score=value;best=i;}}out.push(rest.splice(best,1)[0]);}return out;
}

// Finished PVC trim, not a visible aluminium profile or shadow gap.
// The 8 mm nominal width comes from profileContour; endpoints already mitered.
export function classicInsert(part,height,color){
 const g=new T.Group(),material=new T.MeshStandardMaterial({color:color==='black'?0x161719:0xf7f7f4,roughness:.78,metalness:0,side:T.DoubleSide});
 const rows=[[0,0],[.12,-.00045],[.32,-.00085],[.72,-.00085],[.9,-.00045],[1,0]],positions=[],indices=[];
 for(const [t,y] of rows)for(const [a,b] of [[part.start,part.from],[part.end,part.to]])positions.push(a.x+(b.x-a.x)*t,height+y,a.z+(b.z-a.z)*t);
 for(let i=0;i<rows.length-1;i++){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
 const o=new T.Mesh(geo,material);o.name='classic-pvc-insert';o.receiveShadow=true;g.add(o);return g;
}

// Readable installed shadow joint: exact 6 mm membrane inset, dark recessed
// optical backing. The deep engineering section remains in the detail library.
// Backing depth is a display approximation to keep narrow joints visible at grazing angles.
export function shadowJoint(g,e,height,color){
 const group=new T.Group();group.name='profile:'+e.id;
 const dark=new T.MeshBasicMaterial({color:color==='white'?0x45474a:0x111215,side:T.DoubleSide,toneMapped:false});
 const cavity=plane(group,[e.start,e.end,e.to,e.from],height+.0015,dark);
 cavity.name='shadow-recess';
 const lip=standard(color==='white'?0xe9e8e5:0x151619,.78);
 const edge=bar(group,e.from,e.to,height+.0009,.0008,.002,lip);
 if(edge)edge.name='shadow-membrane-lip';g.add(group);return group;
}

export function makeRoom(model,settings){
 const {height,profile,film,wall,floor,finish,kelvin,lightMode,quality,insert}=settings,on=lightMode!=='ambient',darkMode=lightMode==='lamps',high=quality==='high',pointOn=on&&settings.pointEnabled!==false,trackOn=on&&settings.trackEnabled!==false,lineOn=on&&settings.lineEnabled!==false;
 const g=new T.Group(),warnings=[...model.warnings],walls=[],holes=[],fixturePlans=[],customPlans=[],customGlows=[],linePlans=[],p=model.polygon;
 const segments=effectiveProfiles(model,profile,settings.overrides||{},insert),c=profileContour(p,segments),inner=c.p,panels=[{p:inner,holes}];if(c.warning)warnings.push(c.warning);
 const filmMat=high?new T.MeshPhysicalMaterial({color:film,roughness:finish==='gloss'?.15:finish==='satin'?.45:.86,clearcoat:finish==='gloss'?.7:finish==='satin'?.12:0,clearcoatRoughness:.24,side:T.DoubleSide}):standard(film,finish==='gloss'?.20:finish==='satin'?.48:.87),floorMat=standard(floor==='wood'?0xffffff:0xc5c3bd,floor==='wood'?.72:.43),black=standard(0x141519,.57),insertMat=standard(insert==='black'?0x171719:0xeae7df,.86),tint=new T.Color(lightTint(kelvin)),floatingTint=new T.Color(lightTint(settings.floatingKelvin||kelvin)),diffuser=new T.MeshStandardMaterial({color:0xf5f3eb,roughness:.75,emissive:tint,emissiveIntensity:lineOn?(high?3.6:2.2):0,side:T.DoubleSide}),metal=standard(0x393b40,.52,.25);
 if(floor==='wood'){const t=oakTextures(high);floorMat.map=t.map;if(t.bumpMap){floorMat.bumpMap=t.bumpMap;floorMat.bumpScale=.00065;}}else{floorMat.color.set(0xffffff);floorMat.map=tileTexture();}
 const wallBump=high&&settings.wallFinish!=='smooth'?plasterTexture():null;
 const limit=high?8:4;let lightCount=0;const lightCandidates=[];
 const spot=(x,z,y,power,angle=.80,family='fixture',color=null,target=null)=>{if(family==='track'?trackOn:pointOn)lightCandidates.push({x,z,y,power,angle,family,color,target});};const addSpot=({x,z,y,power,angle,color,target})=>{const l=new T.SpotLight(color??tint,power*.18,8,angle,.86,2);l.position.set(x,y,z);l.target.position.set(target?.x??x,0,target?.z??z);if(quality==='high'&&lightCount<3){l.castShadow=true;const size=lightCount<2?1024:512;l.shadow.mapSize.set(size,size);l.shadow.radius=2.5;l.shadow.bias=-.00015;l.shadow.normalBias=.008;l.shadow.camera.near=.05;l.shadow.camera.far=Math.min(8,height+3);}g.add(l,l.target);lightCount++;};
 for(const f of model.lights){
 if(f.kind==='custom'){customPlans.push(f);continue;}
 if(f.kind==='spot'||f.kind==='double'){
 const centers=f.kind==='double'?[{x:f.x-.051,z:f.z},{x:f.x+.051,z:f.z}]:[f],local=[];let ok=true;
 for(const t of centers){const q=circle(t.x,t.z,.032);if(!aperture(inner,[...holes,...local],q)){ok=false;break}local.push(q);}
 if(!ok){warnings.push('Пропущено точковий світильник: отвір перетинає контур або інший отвір');continue;}holes.push(...local);
 }else if(f.kind==='fingerprint'){
 if(!aperture(inner,holes,circle(f.x,f.z,.0625))){warnings.push('Кругла решітка: недостатньо місця');continue;}
 }else if(f.kind==='barrel'){
 if(!aperture(inner,[...holes],circle(f.x,f.z,.04))){warnings.push('Бочка: недостатньо місця');continue;}
 }else if(f.kind==='vent'){
 const q=[{x:f.x-.12,z:f.z-.0375},{x:f.x+.12,z:f.z-.0375},{x:f.x+.12,z:f.z+.0375},{x:f.x-.12,z:f.z+.0375}];if(!aperture(inner,holes,q)){warnings.push('Пропущено решітку: недостатньо місця');continue;}
 }else if(f.kind!=='chandelier'){warnings.push('Невідомі точкові елементи не візуалізовано');continue;}
 fixturePlans.push(f);
 }
 for(const l of model.lines){
 const width=l.width||.033;
 const ribbon=lineRibbon(l.points,width);
 if(ribbon&&(l.kind==='surfaceTrack'||reserveRibbon(panels,ribbon))){linePlans.push({kind:l.kind,points:l.points,width,open:l.kind!=='surfaceTrack',color:l.color,ribbon});continue;}
 for(let i=1;i<l.points.length;i++){const a=l.points[i-1],b=l.points[i];let recessed=l.kind==='magneticTrack'||l.kind==='recessedTrack'||l.kind==='lightLine';
 const open=recessed&&panels.some(panel=>aperture(panel.p,panel.holes,strip(a,b,width)));
 linePlans.push({kind:l.kind,a,b,width,open,color:l.color});
 }
 }
 const cornicePlans=[];for(const cornice of model.cornices||[]){const [a,b]=cornice.points;if(panels.some(panel=>aperture(panel.p,panel.holes,strip(a,b,.086))))cornicePlans.push({...cornice,a,b});else warnings.push('Карниз: ніша перетинає контур або інший елемент');}
 const f=plane(g,p,0,floorMat);f.name='room-floor';f.receiveShadow=true;if(floorMat.map){const uv=f.geometry.attributes.uv,pos=f.geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/(floor==='wood'?.72:.60),-pos.getY(i)/(floor==='wood'?1.8:.60));uv.needsUpdate=true;}if(high){floorMat.aoMap=floorContactMap(f.geometry,p);floorMat.aoMapIntensity=.85;}
 // The interior face must not inherit a warm ground tint. A small neutral self-fill keeps the selected swatch readable without baking a yellow cast.
 if(!darkMode){filmMat.emissive.set(film);filmMat.emissiveIntensity=high?.035:.06;}
 const ceiling=plane(g,inner,height,filmMat,holes);ceiling.receiveShadow=true;ceiling.name='ceiling-membrane';if(high){filmMat.map=ceilingContactMap(ceiling.geometry,p,[...fixturePlans,...customPlans]);if(finish!=='gloss'){const xs=p.map(q=>q.x),zs=p.map(q=>q.z);filmMat.bumpMap=membraneMicroTexture(finish,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));filmMat.bumpScale=finish==='satin'?.00008:.00017;}}
 for(const panel of panels.slice(1)){const island=plane(g,panel.p,height,filmMat,panel.holes);island.name='ceiling-membrane';island.receiveShadow=true;if(high){const xs=p.map(q=>q.x),zs=p.map(q=>q.z),x0=Math.min(...xs),z0=Math.min(...zs),w=Math.max(.001,Math.max(...xs)-x0),d=Math.max(.001,Math.max(...zs)-z0),pos=island.geometry.attributes.position,uv=island.geometry.attributes.uv,uv3=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){const u=(pos.getX(i)-x0)/w,v=(-pos.getY(i)-z0)/d;uv.setXY(i,u,v);uv3.set([u,v],i*2);}uv.needsUpdate=true;island.geometry.setAttribute('uv3',new T.BufferAttribute(uv3,2));}}
 const daylight=[];
 const sign=Math.sign(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.z-b.x*a.z},0));
 const white=standard(0xe8e8e5,.65),blackEdge=standard(0x121315,.8),corniceFilm=standard(0xffffff,.87);if(!darkMode){corniceFilm.emissive.set(0xffffff);corniceFilm.emissiveIntensity=.035;}
 for(const e of c.parts){const d=profileOptions[e.id],a=e.start,b=e.end;if(d.kind==='cornice'){
 const len=Math.hypot(b.x-a.x,b.z-a.z);
 // Wall-mounted hidden curtain rail: membrane stops at the far edge of
 // the 112.4 mm profile. The open 86 mm channel is not covered by film.
 const q=roomProfile('cornice',len,{color:d.color,on:false,kelvin});
 q.position.set((a.x+b.x)/2+e.n.x*e.center,height,(a.z+b.z)/2+e.n.z*e.center);
 q.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);q.name='profile:'+e.id;q.userData.wallDistanceCm=e.distanceCm||0;g.add(q);
 // Optical backing above the open channel, including mitered end regions.
 const near=Math.max(0,e.center-d.gap/2),shift=(q,n)=>({x:q.x+e.n.x*n,z:q.z+e.n.z*n}),nearA=shift(a,near),nearB=shift(b,near),farA=shift(a,e.gap),farB=shift(b,e.gap);
 if(near>.0001){const strip=plane(g,[a,b,nearB,nearA],height,corniceFilm);strip.name='wall-cornice-membrane-strip';strip.receiveShadow=true;}
 const backing=plane(g,[nearA,nearB,farB,farA],height+.040,d.color==='white'?white:blackEdge);
 backing.name='wall-cornice-recess-back';
 continue;
 }if(d.kind==='classic'){const trim=classicInsert(e,height,d.color);trim.name='profile:'+e.id;g.add(trim);continue;}if(d.kind==='shadow'){shadowJoint(g,e,height,d.color);continue;}const len=Math.hypot(b.x-a.x,b.z-a.z),q=roomProfile(d.kind,len,{color:d.color,on,kelvin:d.kind==='floating'?(settings.floatingKelvin||kelvin):kelvin,sign,startMiter:((e.from.x-a.x)*e.u.x+(e.from.z-a.z)*e.u.z)/d.gap,endMiter:((e.to.x-b.x)*e.u.x+(e.to.z-b.z)*e.u.z)/d.gap});
 q.position.set((a.x+b.x)/2,height,(a.z+b.z)/2);q.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);q.name='profile:'+e.id;g.add(q);
 plane(g,[a,b,e.to,e.from],height+(d.kind==='noinsert'?.006:.034),d.color==='white'?white:blackEdge);
 if(d.kind==='floating'&&on){const f=.44,interp=(p,q)=>({x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f}),a1=interp(a,e.from),b1=interp(b,e.to);const led=new T.MeshBasicMaterial({color:high?floatingTint.clone().multiplyScalar(3.5):floatingTint,toneMapped:high,side:T.DoubleSide});const o=bar(g,a1,b1,height+.014,.009,.0015,led);if(o)o.name='floating-recessed-diffuser';else led.dispose();}
 }
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),nx=-dz/d*sign,nz=dx/d*sign, floats=c.parts.filter(e=>e.side===i&&profileOptions[e.id].kind==='floating');const openings=[];for(const o of (model.openings||[]).filter(o=>o.side===i)){const start=Math.max(0,Math.min(d,o.start)),width=Math.min(o.width,d-start),hh=Math.min(o.height,height-o.sill);if(width<.2||hh<.2||openings.some(q=>start<q.start+q.width&&start+width>q.start)){warnings.push('Вікно або двері: не поміщається на стіні');continue;}if(hh<o.height-.001)warnings.push('Вікно або двері: висота обмежена висотою кімнати');openings.push({...o,start,width,height:hh});}
 const edge=model.edgeSources?.[i],same=j=>model.edgeSources?.[(j+p.length)%p.length]?.sourceSide===edge?.sourceSide,angle=Math.atan2(dz,dx),turn=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y)),previous=p[(i+p.length-1)%p.length],next=p[(i+2)%p.length],smooth=edge?.curved?[same(i-1)?turn(angle,Math.atan2(a.z-previous.z,a.x-previous.x))/2:0,same(i+1)?turn(angle,Math.atan2(next.z-b.z,next.x-b.x))/2:0]:null;
 const mesh=wallMesh(g,a,b,height,new T.Color(wall),tint,false,high,wallBump,openings,smooth,edge?.startCm?edge.startCm/100:0);mesh.receiveShadow=true;mesh.userData.wallSide=i;mesh.userData.curved=!!edge?.curved;walls.push({mesh,a,nx,nz,smooth});for(const o of openings){wallOpening(g,a,b,o,nx,nz,i,darkMode,wall,high,settings.onRedraw);if(o.kind!=='door'&&!darkMode){const t=(o.start+o.width/2)/d;daylight.push({area:o.width*o.height,width:o.width,height:o.height,x:a.x+dx*t+nx*.035,z:a.z+dz*t+nz*.035,y:o.sill+o.height/2,ux:dx/d,uz:dz/d,nx,nz});}}
 if(on)for(const e of floats){const along=((e.start.x-a.x)*dx+(e.start.z-a.z)*dz)/d;const k=c.parts.indexOf(e),prev=c.parts[(k+c.parts.length-1)%c.parts.length],next=c.parts[(k+1)%c.parts.length],connected=(q,r)=>q&&r&&profileOptions[q.id]?.kind==='floating'&&profileOptions[r.id]?.kind==='floating'&&Math.hypot(q.end.x-r.start.x,q.end.z-r.start.z)<.00001;const wash=floatingWash(g,e.start,e.end,height,floatingTint,nx,nz,openings.map(o=>({...o,start:o.start-along})),{start:connected(prev,e),end:connected(e,next)});mesh.attach(wash);}
 }
 for(const e of cornicePlans){const q=roomProfile('cornice',Math.hypot(e.b.x-e.a.x,e.b.z-e.a.z),{color:e.color,on:false,kelvin});q.position.set((e.a.x+e.b.x)/2,height,(e.a.z+e.b.z)/2);q.rotation.y=-Math.atan2(e.b.z-e.a.z,e.b.x-e.a.x);q.name='cornice:'+e.color;g.add(q);}
 for(const a of fixturePlans){const o=roomFixture(a.kind,{on:pointOn,kelvin,color:a.color||(['vent','fingerprint'].includes(a.kind)?'white':'black')});if(!o)continue;o.position.set(a.x,height,a.z);o.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true}});g.add(o);if(a.kind==='double'){spot(a.x-.051,a.z,height-.035,60);spot(a.x+.051,a.z,height-.035,60);}else if(a.kind==='barrel'){const beam=trackBeam(o);if(beam)spot(beam.x,beam.z,beam.y,85,.65,'fixture',null,beam.target);}else if(!['vent','fingerprint'].includes(a.kind))spot(a.x,a.z,height-(a.kind==='chandelier'?.30:.035),a.kind==='chandelier'?130:85);}
  for(const l of linePlans){const {a,b,width,kind,open}=l;
 if(l.ribbon&&kind==='surfaceTrack'){const railMat=l.color==='white'?white:black,roof=plane(g,l.ribbon.outline,height-.001,railMat,l.ribbon.hole?[l.ribbon.hole]:[]);roof.name='track-recess-back';const inset=lineRibbon(l.points,Math.max(.001,width-.004));if(inset){for(let side=0;side<2;side++){const outer=l.ribbon.sides[side],inside=inset.sides[side],shape=new T.Shape();const trace=(sh,q)=>{q.forEach((v,i)=>i?sh.lineTo(v.x,-v.z):sh.moveTo(v.x,-v.z));sh.closePath();};if(l.ribbon.closed){const a=outer.slice(0,-1),b=inside.slice(0,-1),outermost=side===l.ribbon.outer?a:b,innermost=side===l.ribbon.outer?b:a;trace(shape,outermost);const hole=new T.Path();trace(hole,innermost);shape.holes.push(hole);}else trace(shape,[...outer,...inside.slice().reverse()]);const wall=mesh(g,new T.ExtrudeGeometry(shape,{depth:.017,bevelEnabled:false,steps:1}),railMat,0,height-.018,0);wall.rotation.x=-Math.PI/2;wall.name='track-channel-wall';}}continue;}
 if(l.ribbon){const {outline,sides}=l.ribbon,isLine=kind==='lightLine',back=plane(g,outline,height+(isLine?.035:.030),isLine?metal:l.color==='white'?white:black,l.ribbon.hole?[l.ribbon.hole]:[]);back.name=isLine?'line-back':'track-recess-back';for(const side of sides)for(let i=1;i<side.length;i++){const edge=bar(g,side[i-1],side[i],height+.015,.0015,.030,isLine?white:l.color==='white'?white:black);if(edge)edge.name=isLine?'line-channel-wall':'track-channel-wall';if(!isLine){const p0=l.points[i-1],p1=l.points[i],a={x:p0.x+(side[i-1].x-p0.x)*.83,z:p0.z+(side[i-1].z-p0.z)*.83},b={x:p1.x+(side[i].x-p1.x)*.83,z:p1.z+(side[i].z-p1.z)*.83};const contact=bar(g,a,b,height+.009,.0015,.002,metal);if(contact)contact.name='track-contact-strip';}}if(isLine){const o=plane(g,outline,height-.0007,diffuser,l.ribbon.hole?[l.ribbon.hole]:[]);o.name='continuous-light-diffuser';for(let i=1;i<l.points.length;i++){const a=l.points[i-1],b=l.points[i];/* Continuous diffuse lighting below. */}}continue;}
 if(kind==='lightLine'){if(open){bar(g,a,b,height+.018,width,.035,metal);for(const side of [-1,1]){const d=Math.hypot(b.x-a.x,b.z-a.z),dx=-(b.z-a.z)/d*(width/2+.0007)*side,dz=(b.x-a.x)/d*(width/2+.0007)*side;bar(g,{x:a.x+dx,z:a.z+dz},{x:b.x+dx,z:b.z+dz},height+.008,.0014,.018,white);}}bar(g,a,b,height-.0009,width,.0018,diffuser);/* Continuous diffuse lighting below. */}
 else{const surface=kind==='surfaceTrack';const y=surface?height-.009:open?height+.016:height-.001;
 const railMat=l.color==='white'?white:black;if(surface||open){const roof=bar(g,a,b,surface?height-.001:height+.031,width,.002,railMat);if(roof)roof.name='track-recess-back';const d=Math.hypot(b.x-a.x,b.z-a.z);for(const s of [-1,1]){const x=-(b.z-a.z)/d*(width/2-.001)*s,z=(b.x-a.x)/d*(width/2-.001)*s,rail=bar(g,{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},surface?height-.009:height+.015,.002,surface?.018:.03,railMat);if(rail)rail.name='track-channel-wall';}}else bar(g,a,b,y,width,.002,railMat);
 if(open){for(const side of [-1,1]){const d=Math.hypot(b.x-a.x,b.z-a.z),x=-(b.z-a.z)/d*width*.44*side,z=(b.x-a.x)/d*width*.44*side;bar(g,{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},height+.008,.002,.018,metal);}}
 }}
 for(const l of model.lines){if(l.kind==='lightLine')continue;if(l.fixtureCount==null){warnings.push('Кількість світильників на треку не задана — показано лише шинопровід');continue;}let moduleIndex=0;for(const q of lineLocations(l.points,l.fixtureCount)){
 if(l.kind==='magneticTrack'){const len=Math.min(.22,2*q.clearance-.008);if(len<=.015||nativeSlotCovered(q,l,customPlans,len))continue;const choice=settings.magneticStyle||'linear',kind=choice==='mixed'?['linear','grille','spot'][moduleIndex++%3]:['linear','grille','spot'].includes(choice)?choice:'linear',mod=magneticModule(kind,{on:trackOn,kelvin,color:l.color||'black',length:len,width:Math.max(.007,l.width*.76)});mod.position.set(q.x,height-.002,q.z);mod.rotation.y=-q.angle;mod.traverse(o=>{if(o.isMesh)o.castShadow=true;});g.add(mod);const beam=trackBeam(mod);if(beam)spot(beam.x,beam.z,beam.y,65,.65,'track',null,beam.target);else spot(q.x,q.z,height-.035,65,.8,'track');}
 else{if(nativeSlotCovered(q,l,customPlans,.085))continue;const h=roomFixture('track',{on:trackOn,kelvin,color:l.color||'black'});h.position.set(q.x,height-(l.kind==='surfaceTrack'?.018:0),q.z);h.rotation.y=-q.angle;h.traverse(x=>{if(x.isMesh)x.castShadow=true});g.add(h);const beam=trackBeam(h);if(beam)spot(beam.x,beam.z,beam.y,70,.65,'track',null,beam.target);else spot(q.x,q.z,height-.13,70,.8,'track');}
 }}
 if(model.lines.some(l=>l.kind!=='lightLine'&&l.fixtureCount>0))warnings.push('Місця модулів на треку розподілено демонстраційно за кількістю');
 // Custom fixtures are built after the rails so that rail-bound ones can take the track direction.
 const railSegments=[];for(const l of model.lines){if(l.kind==='lightLine'||!Array.isArray(l.points))continue;for(let i=0;i+1<l.points.length;i++)railSegments.push({a:l.points[i],b:l.points[i+1],kind:l.kind,id:l.id});}
 for(const cf of customPlans){
  const kind=cf.custom.kind,mount=mountOf(kind),ra=mount==='rail'?railAngleAt(railSegments.filter(l=>compatibleRail(cf,l)),cf.x,cf.z):null;
  if(mount==='rail'&&ra===null)warnings.push('Магнітний світильник поза прямим шинопроводом: показано без повороту');
  const {group,pose,tint:own,glowMaterial}=customFixtureMesh(cf,height,{railAngle:ra??0,onLoad:settings.onRedraw,lit:mount==='rail'?trackOn:pointOn});
  if(glowMaterial)customGlows.push({material:glowMaterial,base:glowMaterial.opacity});
  group.traverse(q=>{if(q.isMesh)q.castShadow=true});g.add(group);
  spot(pose.x,pose.z,pose.y-.02,kind==='chandelier'?130:85,.8,mount==='rail'?'track':'fixture',own);
 }
 for(const q of selectLightSamples(lightCandidates,limit))addSpot(q);
 // A bounded diffuse daylight approximation, independent of the LED dimmer.
 for(const q of daylight.sort((a,b)=>b.area-a.area).slice(0,2)){const l=new T.PointLight(0xe4efff,Math.min(high?4:13,(high?.65:2.5)*q.area),6,2);l.name='window-daylight';l.position.set(q.x+q.nx*.265,q.y,q.z+q.nz*.265);g.add(l);}
 const daylightSurfaces=high&&!darkMode?applyDaylight(walls,f,ceiling,p,height,daylight):0;
 const lineEmitters=lineOn?linearEmitters(model.lines,height):[];
 // Photo-only rectangular emitters, derived from the measured LED geometry, never added to raster or estimates.
 const photoLines=[];if(lineOn)for(const l of model.lines){if(l.kind!=='lightLine')continue;for(let i=1;i<l.points.length;i++){const a=l.points[i-1],b=l.points[i],L=Math.hypot(b.x-a.x,b.z-a.z);if(L>.001)photoLines.push({x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:height-.006,ux:(b.x-a.x)/L,uz:(b.z-a.z)/L,L,width:l.width||.035});}}
 g.userData.photoLighting={lines:photoLines,daylight:daylight.slice(0,2),tint:tint.getHex(),brightness:100};
 if(high&&on){const power=lightCandidates.reduce((sum,q)=>sum+q.power,0)+lineEmitters.reduce((sum,q)=>sum+q.L*65,0),strength=bounceIntensity(power,model.area);if(strength>0){const bounce=new T.HemisphereLight(tint,new T.Color(tint).lerp(new T.Color(0xffffff),.45),strength);bounce.name='lamp-indirect-fill';g.add(bounce);}}
 const linearMaterials=lineOn?applyLinearDiffuse(walls,f,p,height,lineEmitters,tint):[];
 const used=new Set();g.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>used.add(m));});for(const m of [filmMat,floorMat,black,insertMat,diffuser,metal,white,blackEdge,corniceFilm])if(!used.has(m))m.dispose();
 const lightBases=[],emissiveBases=new Map(),floatingMaterials=new Set(),washMeshes=[],ledBases=[];
 for(const q of g.children)if(q.name.startsWith('profile:floating_'))q.traverse(o=>{if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m.emissive)floatingMaterials.add(m);});
 g.traverse(o=>{if(o.isLight&&o.name!=='window-daylight')lightBases.push([o,o.intensity]);if(o.name==='floating-wall-wash')washMeshes.push(o);if(o.name==='floating-recessed-diffuser')ledBases.push([o.material,o.material.color.clone()]);if(o.material)for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m!==filmMat&&m.emissiveIntensity>0&&!emissiveBases.has(m))emissiveBases.set(m,m.emissiveIntensity);});
 let brightness=100,floatEnabled=settings.floatingEnabled!==false;
 function setColors(film,wall){filmMat.color.set(film);if(!darkMode)filmMat.emissive.set(film);for(const w of walls){const m=w.mesh.material;m.color.set(wall);if(m.emissiveMap)m.emissive.copy(tint).multiply(m.color);}g.traverse(o=>{if(o.name?.startsWith('opening-reveal')&&o.material)o.material.color.set(wall);});}
 function setBrightness(value){brightness=Number.isFinite(value)?Math.min(150,Math.max(0,value)):100;const k=brightness/100,fk=floatEnabled?k:0;g.userData.photoLighting.brightness=brightness;for(const [l,b] of lightBases)l.intensity=b*k;for(const [m,b] of emissiveBases)m.emissiveIntensity=b*(floatingMaterials.has(m)?fk:k);for(const o of washMeshes)o.material.opacity=Math.min(1,fk);for(const c of customGlows)c.material.opacity=Math.min(1,c.base*k);for(const [m,b] of ledBases)m.color.copy(b).multiplyScalar(fk).addScalar(.35*(1-Math.min(1,fk)));}
 function setFloatingTemperature(mode){floatingTint.setHex(lightTint(mode));for(const o of washMeshes){const c=o.geometry.attributes.color;for(let i=0;i<c.count;i++){c.setXYZ(i,floatingTint.r,floatingTint.g,floatingTint.b);}c.needsUpdate=true;}for(const [m,b] of ledBases)b.copy(floatingTint).multiplyScalar(high?3.5:1);for(const m of floatingMaterials)if(emissiveBases.has(m))m.emissive.copy(floatingTint);setBrightness(brightness);}
 function setFloatingEnabled(value){floatEnabled=!!value;setBrightness(brightness);}
 setBrightness(Number(settings.lightIntensity??100));
 return{group:g,walls,floor:f,setColors,setBrightness,setFloatingTemperature,setFloatingEnabled,hasFloating:segments.some(e=>profileOptions[e.id].kind==='floating'),warnings,profileSummary:summarizeProfiles(segments),profileCount:c.parts.length,stats:{holes:panels.reduce((n,p)=>n+p.holes.length,0),fixtures:fixturePlans.length,lightCount,daylightCount:Math.min(2,daylight.length),daylightSurfaces,linearDiffuseSurfaces:linearMaterials.length},ambient:darkMode?.16:high?(daylightSurfaces?.59:.76):lightMode==='ambient'?1.15:1.05,sun:darkMode?.04:high?(daylightSurfaces?.18:.32):.44};
}
