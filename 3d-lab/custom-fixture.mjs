// Custom fixture pose and mesh for the 3D lab. Pure math is exported for tests;
// the photo is shown as a camera-facing sprite at real millimetre size.
import * as T from 'three';
import {lightTint} from './light-temperature.mjs';

const MM=1/1000;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const HANGING=new Set(['pendant','chandelier']),WALL=new Set(['wall']);

export function mountOf(kind){return HANGING.has(kind)?'hanging':WALL.has(kind)?'wall':'flush'}

/* Pose in metres. x/z come from the drawing; y depends on the mount type:
   hanging = top attached to the ceiling by a cord of pendantHeightMm,
   flush   = centre just below the ceiling, wall = fixed 1.5 m (or below ceiling). */
export function customPose(f,ceiling){
  const c=f.custom||{};
  const w=(finite(c.widthMm)&&c.widthMm>0?c.widthMm:100)*MM;
  const h=(finite(c.heightMm)&&c.heightMm>0?c.heightMm:100)*MM;
  const mount=mountOf(c.kind);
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

/* Sprite + cord group. photo is loaded in browsers only; without it a neutral card is shown. */
export function customFixtureMesh(f,ceiling){
  const pose=customPose(f,ceiling),g=new T.Group();
  const kelvinMode=({3000:'warm',4000:'neutral',6500:'daylight'})[f.custom&&f.custom.kelvin]||'neutral';
  const mat=new T.SpriteMaterial({transparent:true,depthWrite:false,color:new T.Color(lightTint(kelvinMode))});
  if(f.custom&&f.custom.photoUrl&&typeof document!=='undefined'){
    mat.map=new T.TextureLoader().load(f.custom.photoUrl);
    mat.map.colorSpace=T.SRGBColorSpace;
  }
  const s=new T.Sprite(mat);
  s.scale.set(pose.w,pose.h,1);
  s.position.set(pose.x,pose.y,pose.z);
  s.name='custom-fixture';
  g.add(s);
  if(pose.cord>0){
    const cord=new T.Mesh(new T.CylinderGeometry(.0015,.0015,pose.cord,6),new T.MeshBasicMaterial({color:0x222222}));
    cord.position.set(pose.x,ceiling-pose.cord/2,pose.z);
    cord.name='custom-cord';
    g.add(cord);
  }
  return{group:g,pose};
}
