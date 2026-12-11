// Custom fixture pose and mesh for the 3D lab. Pure math is exported for tests.
// Photo bodies are drawn untinted; the light temperature of each fixture is shown
// by a separate glow sprite and by the per-fixture spot light in room-scene.mjs.
import * as T from 'three';
import {lightPresets} from './light-temperature.mjs';

const MM=1/1000;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const HANGING=new Set(['pendant','chandelier']),WALL=new Set(['wall']);
// Rail-bound linear fixtures stay parallel to the track; recessed fixtures lie in the ceiling plane.
const RAIL_LINEAR=new Set(['magnetic_linear','magnetic_grille']),CEILING_PLANE=new Set(['recessed']);
const MODE_OF_KELVIN={3000:'warm',4000:'neutral',6500:'daylight'};

export function mountOf(kind){
  if(HANGING.has(kind))return 'hanging';
  if(WALL.has(kind))return 'wall';
  if(RAIL_LINEAR.has(kind))return 'rail';
  if(CEILING_PLANE.has(kind))return 'ceiling';
  return 'flush';
}

/* Hex colour of a fixture's own temperature, or null when the fixture follows the room. */
export function kelvinColor(kelvin){
  const mode=MODE_OF_KELVIN[kelvin];
  return mode?lightPresets[mode].hex:null;
}

/* Pose in metres. x/z come from the drawing; y depends on the mount type:
   hanging = top attached to the ceiling by a cord of pendantHeightMm,
   flush   = camera-facing card just below the ceiling,
   wall    = fixed 1.5 m (or below ceiling),
   rail    = flat card in the ceiling plane, long side along the track,
   ceiling = flat card in the ceiling plane. */
export function customPose(f,ceiling){
  const c=f.custom||{};
  const mount=mountOf(c.kind);
  const wMm=finite(c.widthMm)&&c.widthMm>0?c.widthMm:100;
  const hMm=finite(c.heightMm)&&c.heightMm>0?c.heightMm:100;
  const lenMm=finite(c.lengthMm)&&c.lengthMm>0?c.lengthMm:null;
  const w=wMm*MM,h=hMm*MM;
  if(mount==='rail'){
    // along the track = length (fallback width); across the track = width
    const along=(lenMm??wMm)*MM;
    return{x:f.x,y:Math.max(.05,ceiling-.002),z:f.z,w:along,h:w,cord:0,mount};
  }
  if(mount==='ceiling'){
    return{x:f.x,y:Math.max(.05,ceiling-.002),z:f.z,w,h,cord:0,mount};
  }
  let y,cord=0;
  if(mount==='hanging'){
    const drop=(finite(c.pendantHeightMm)&&c.pendantHeightMm>0?c.pendantHeightMm:0)*MM;
    y=ceiling-drop-h/2;
    cord=Math.max(0,ceiling-(y+h/2));
  }else if(mount==='wall'){
    y=Math.min(ceiling-h/2,1.5);
  }else{
    y=ceiling-h/2-.002;
  }
  y=Math.max(.05,y);
  return{x:f.x,y,z:f.z,w,h,cord,mount};
}

/* Glow texture: a soft radial gradient, used as an additive halo in the fixture's own colour. */
function glowTexture(){
  const n=64,data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const dx=(i+.5)/n*2-1,dy=(j+.5)/n*2-1,r=Math.min(1,Math.hypot(dx,dy)),a=Math.max(0,1-r)**2;
    const k=(j*n+i)*4;data[k]=data[k+1]=data[k+2]=255;data[k+3]=Math.round(a*255);
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.needsUpdate=true;return t;
}

/* Photo loads asynchronously. When it arrives the material is marked for update and
   onLoad asks the host to redraw, so the photo appears without another user action. */
function attachPhoto(material,url,opts){
  if(!url)return;
  const loader=opts.loader||(typeof document!=='undefined'?new T.TextureLoader():null);
  if(!loader)return;
  loader.load(url,tex=>{
    tex.colorSpace=T.SRGBColorSpace;
    material.map=tex;
    material.needsUpdate=true;
    if(typeof opts.onLoad==='function')opts.onLoad();
  },undefined,()=>{ if(typeof opts.onError==='function')opts.onError(); });
}

/* Group with the fixture body, its glow and (for hanging) its cord.
   opts.railAngle: track direction in radians (x/z plane), used by rail mounts.
   opts.onLoad: called after the photo texture arrives. opts.loader: injectable for tests.
   opts.lit: false when the room lighting is off, so no glow is drawn. */
export function customFixtureMesh(f,ceiling,opts={}){
  const pose=customPose(f,ceiling),g=new T.Group();
  const kelvin=f.custom&&f.custom.kelvin;
  const tint=kelvinColor(kelvin);
  const url=f.custom&&f.custom.photoUrl;

  if(pose.mount==='rail'||pose.mount==='ceiling'){
    // Flat card. Rail mounts are wrapped so that the track angle is applied after the lay-flat rotation.
    const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,color:0xffffff});
    const plane=new T.Mesh(new T.PlaneGeometry(pose.w,pose.h),mat);
    plane.rotation.x=-Math.PI/2;
    plane.name='custom-fixture';
    const holder=new T.Group();
    holder.add(plane);
    if(pose.mount==='rail'&&finite(opts.railAngle))holder.rotation.y=-opts.railAngle;
    holder.position.set(pose.x,pose.y,pose.z);
    g.add(holder);
    attachPhoto(mat,url,opts);
  }else{
    const mat=new T.SpriteMaterial({transparent:true,depthWrite:false,color:0xffffff});
    const s=new T.Sprite(mat);
    s.scale.set(pose.w,pose.h,1);
    s.position.set(pose.x,pose.y,pose.z);
    s.name='custom-fixture';
    g.add(s);
    attachPhoto(mat,url,opts);
  }

  let glowMaterial=null;
  if(tint!==null&&opts.lit!==false){
    glowMaterial=new T.SpriteMaterial({map:glowTexture(),color:tint,transparent:true,opacity:.35,depthWrite:false,blending:T.AdditiveBlending});
    const glow=new T.Sprite(glowMaterial);
    const size=Math.max(pose.w,pose.h)*2.2;
    glow.scale.set(size,size,1);
    glow.position.set(pose.x,pose.y-pose.h*.1,pose.z);
    glow.name='custom-glow';
    g.add(glow);
  }

  if(pose.cord>0){
    const cord=new T.Mesh(new T.CylinderGeometry(.0015,.0015,pose.cord,6),new T.MeshBasicMaterial({color:0x222222}));
    cord.position.set(pose.x,ceiling-pose.cord/2,pose.z);
    cord.name='custom-cord';
    g.add(cord);
  }
  return{group:g,pose,tint,glowMaterial};
}
