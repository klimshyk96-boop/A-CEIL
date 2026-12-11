import {lightTint} from './light-temperature.mjs';
import * as T from 'three';
import {catalog,insetPolygon,corners} from './detail-spec.mjs';
// Millimetre-based procedural geometry. Scaled once at the scene boundary.
const std=(color,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
function put(g,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;}
function box(g,x,y,z,a,b,c,mat){return put(g,new T.BoxGeometry(a,b,c),mat,x,y,z);}
function cylinder(g,x,y,z,r1,r2,h,mat,n=48){return put(g,new T.CylinderGeometry(r1,r2,h,n),mat,x,y,z);}
function shape(poly){const s=new T.Shape();poly.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
function extrude(g,poly,len,mat,cap=mat,holes=[]){
 const s=shape(poly);for(const h of holes){const path=new T.Path();h.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();s.holes.push(path);}
 const mesh=put(g,new T.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:8}),[cap,mat],len/2,0,0);mesh.rotation.y=-Math.PI/2;return mesh;
}
function stroke(g,pts,t,len,mat,cap){for(let i=1;i<pts.length;i++){const [x,y]=pts[i-1],[a,b]=pts[i],d=Math.hypot(a-x,b-y);if(d<.01)continue;const u=-(b-y)/d*t/2,v=(a-x)/d*t/2;extrude(g,[[x+u,y+v],[a+u,y+v],[a-u,b-v],[x-u,y-v]],len,mat,cap);}}
function plane(g,p,y,mat,holes=[]){const s=shape(p.map(v=>[v.x,-v.z]));for(const hole of holes){const h=new T.Path();hole.forEach((v,i)=>i?h.lineTo(v.x,-v.z):h.moveTo(v.x,-v.z));h.closePath();s.holes.push(h);}
 const m=put(g,new T.ShapeGeometry(s),mat,0,y,0);m.rotation.x=-Math.PI/2;return m;}
const rect=(x1,z1,x2,z2)=>[{x:x1,z:z1},{x:x2,z:z1},{x:x2,z:z2},{x:x1,z:z2}];
function ring(g,x,y,z,inner,outer,h,mat){const s=new T.Shape();s.absarc(0,0,outer,0,Math.PI*2,false);const hole=new T.Path();hole.absarc(0,0,inner,0,Math.PI*2,true);s.holes.push(hole);const m=put(g,new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:40}),mat,x,y,z);m.rotation.x=-Math.PI/2;return m;}
function rod(g,a,b,r,mat){const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p),m=put(g,new T.CylinderGeometry(r,r,d.length(),10),mat,...p.clone().add(q).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;}
function profile(g,id,len,m,section){
 const a=m.body,c=section?m.cut:m.body,st=(p,t=1.25)=>stroke(g,p,t,len,a,c);
 if(id==='shadow'){
 // traced from user diagram; exact vertical extent and membrane attachment offset.
 st([[.7,30.9],[.7,20.8],[11.1,18.9],[8.5,6.4],[10.1,6.4]],1.35);
 st([[4.6,20.1],[3.1,10.2],[4.0,9.8]],1.25);
 st([[8.5,6.4],[10.5,5.9],[11.7,6.5]],1.3);
 st([[9.6,5.1],[10.5,4.4],[6,0.7]],1.4);
 }else if(id==='floating'){
 st([[.8,34],[.8,49.3],[8.0,49.3],[8.0,38],[5,38],[5,34],[39.3,34],[39.3,22],[34,15],[28,7],[25,.7],[29,.7]],1.35);
 st([[30,34],[30,23],[35,19]],1.35);st([[30,23],[25,16],[25,20]],1.35);
 box(g,0,33.1,19,len,.8,10,m.board);
 for(let z=14;z<=24;z+=5)box(g,0,32.4,z,len,.65,2,m.led);
 stroke(g,[[24.5,33],[23.3,28],[23.3,24],[24.5,20]],1.3,len,m.diffuser,m.diffuser);
 }else if(id==='classic'){
 st([[.8,28],[.8,10],[12,10],[12,1],[8,1]],1.5);st([[4,10],[4,3],[6,3]],1.2);
 extrude(g,[[0,0],[.96,-.45],[2.56,-.85],[5.76,-.85],[7.2,-.45],[8,0],[6,1.2],[2,1.2]],len,m.insert,m.insert);
 }else if(id==='gamma'){
 st([[-23,34.9],[23,34.9],[23,18],[16.5,.6]],1.35);st([[-23,34.9],[-23,18],[-16.5,.6]],1.35);
 st([[-23,18],[-16,18],[-13,12],[-11,18],[11,18],[13,12],[16,18],[23,18]],1.35);
 for(const sign of [-1,1]){st([[sign*13,12],[sign*12,9],[sign*14,8]],1.2);st([[sign*20,10],[sign*23,10],[sign*22,7]],1.1);
 box(g,0,17.0,sign*6,len,.8,9,m.board);box(g,0,16.4,sign*6,len,.6,7,m.led);}
 box(g,0,.55,0,len,1.1,33,m.diffuser);
 }else if(id==='cornice'){
 const w=112.4/2;st([[-w+.65,39.05],[w-.65,39.05]],1.3);
 for(const s of [-1,1]){st([[s*(w-.65),39],[s*(w-.65),16],[s*43,.65],[s*41,.65]],1.3);st([[s*52,17],[s*44,29],[s*34,29],[s*34,39]],1.3);st([[s*48,13],[s*43,9],[s*46,6]],1.3);}
 // Three separate rails: two faces and open longitudinal slot on each.
 for(const z of [-25,0,25]){st([[z-8.4,39],[z-8.4,29.2],[z-2.2,29.2]],1.3);st([[z+8.4,39],[z+8.4,29.2],[z+2.2,29.2]],1.3);}
 if(m.on){box(g,0,28,35,len,1.3,7,m.led);box(g,0,26.8,35,len,1,8,m.diffuser);}
 for(let x=-len*.33;x<=len*.34;x+=len*.33)for(const z of [-25,0,25]){cylinder(g,x,28.5,z,3.8,3.8,2,m.runner,16);rod(g,[x,27,z],[x,18,z],1,m.runner);const r=put(g,new T.TorusGeometry(4,1,8,20),m.runner,x,15,z);r.rotation.y=Math.PI/2;}
 }else if(id==='magnetic'){
 st([[-14.3,.6],[-14.3,44.3],[14.3,44.3],[14.3,.6]],1.4);
 for(const s of [-1,1]){st([[s*12,3],[s*12,38],[s*9,38]],1.2);for(const h of [23,30])box(g,0,h,s*10.2,len,1.1,1.3,m.copper);}
 box(g,0,37,0,len,2,20,m.black);
 }else if(id==='surface'||id==='recessed'){
 const surface=id==='surface',y=surface?-18:0;
 st([[-15,y+.7],[-15,y+17],[15,y+17],[15,y+.7]],1.4);
 st([[-15,y+4],[-11,y+4]],1.2);st([[15,y+4],[11,y+4]],1.2);
 for(const z of [-8,8])box(g,0,y+10,z,len,1,2,m.copper);
 }
}
function opticFacets(g,x,y,z,r,m){
 // Small individually faceted lens relief, instanced to keep draw calls low.
 const geo=new T.OctahedronGeometry(1,0),mat=new T.MeshStandardMaterial({color:0xe9edf0,roughness:.24,metalness:.25,emissive:m.tint,emissiveIntensity:m.on?.42:0});
 const count=37,inst=new T.InstancedMesh(geo,mat,count),matrix=new T.Matrix4(),rot=new T.Quaternion(),axis=new T.Vector3(0,1,0),scale=new T.Vector3(r*.12,.8,r*.12);let n=0;
 for(let ring=0;ring<3;ring++){const num=ring===0?1:ring===1?12:24;for(let i=0;i<num;i++){const a=i*2*Math.PI/num;rot.setFromAxisAngle(axis,a);matrix.compose(new T.Vector3(x+r*ring*.38*Math.cos(a),y,z+r*ring*.38*Math.sin(a)),rot,scale);inst.setMatrixAt(n++,matrix);}}inst.name='faceted-optics';g.add(inst);
}
// Six alternating diagonal fields, real open spaces, dark recessed backing.
// One instanced slat geometry keeps the detail inexpensive on mobile.
export function ventGrille(g,m){
 box(g,0,8,0,240,12,75,m.black).name='vent-recess-back';
 for(const z of [-36,36])box(g,0,-.5,z,240,1.2,3,m.body);
 for(const x of [-118.5,118.5,-39,39])box(g,x,-.5,0,3,1.2,72,m.body);
 box(g,0,-.5,0,234,1.2,2,m.body);
 const slats=[];
 for(let col=0;col<3;col++)for(let row=0;row<2;row++){
  const x0=-115+col*78,x1=x0+74,z0=row===0?-33:2,z1=z0+31,dir=(col+row)%2?1:-1;
  for(let k=-36;k<110;k+=5.5){
   const a=x0+k,dx=dir*(z1-z0),u=(x0-a)/dx,v=(x1-a)/dx,t0=Math.max(0,Math.min(u,v)),t1=Math.min(1,Math.max(u,v));
   if(t1-t0<.03)continue;
   const p={x:a+dx*t0,z:z0+(z1-z0)*t0},q={x:a+dx*t1,z:z0+(z1-z0)*t1};slats.push([p,q]);
  }
 }
 const inst=new T.InstancedMesh(new T.BoxGeometry(1,1,1),m.body,slats.length),mtx=new T.Matrix4(),quat=new T.Quaternion(),axis=new T.Vector3(0,1,0);
 for(let i=0;i<slats.length;i++){const [a,b]=slats[i],dx=b.x-a.x,dz=b.z-a.z;quat.setFromAxisAngle(axis,-Math.atan2(dz,dx));mtx.compose(new T.Vector3((a.x+b.x)/2,-.5,(a.z+b.z)/2),quat,new T.Vector3(Math.hypot(dx,dz),1.4,1.65));inst.setMatrixAt(i,mtx);}
 inst.name='vent-diagonal-slats';inst.instanceMatrix.needsUpdate=true;g.add(inst);
}

function spotlight(g,x,z,m){
 // ring face and baffle are independent, aperture is genuinely open.
 ring(g,x,-.7,z,32,42.5,1.4,m.body);
 const baffle=put(g,new T.CylinderGeometry(28,32,20,48,1,true),m.black,x,10,z);baffle.name='spot-antiglare-baffle';
 ring(g,x,-1.25,z,40.8,42.5,.65,m.body);ring(g,x,1.2,z,30.6,32,1.1,m.black);
 ring(g,x,20,z,0.1,28,2,m.black);
 cylinder(g,x,17,z,25,25,3,m.lens);
 opticFacets(g,x,14.8,z,25,m);for(let i=0;i<3;i++){const r=put(g,new T.TorusGeometry(9+i*6,.3,6,32),m.glass,x,15.2,z);r.rotation.x=Math.PI/2;}
}
function trackHead(g,x,z,y,m,angle){
 box(g,x,y-4,z,42,8,21,m.body);box(g,x,y-8,z,30,2,17,m.black);
 rod(g,[x,y-8,z],[x,y-23,z],4,m.body);
 cylinder(g,x,y-12,z,6,6,3,m.body,24).name='track-adapter-collar';
 const h=new T.Group();g.add(h);h.position.set(x,y-23,z);h.rotation.z=angle;
 put(h,new T.CylinderGeometry(25,25,70,48,1,true),m.body,0,-36,0);cylinder(h,0,-2,0,25,25,2,m.body);put(h,new T.CylinderGeometry(19,21,14,48,1,true),m.black,0,-64,0);ring(h,0,-72,0,19,25,2,m.body);cylinder(h,0,-65,0,18,18,2,m.lens);opticFacets(h,0,-66.2,0,17,m);
 ring(h,0,-69.7,0,23.8,25.3,1.1,m.body);ring(h,0,-7,0,24,25.2,1.3,m.body);
 const pivot=cylinder(h,0,-1,0,6.5,6.5,28,m.black,24);pivot.rotation.x=Math.PI/2;pivot.name='track-pivot';
 const source=new T.Object3D();source.name='native-track-emitter';source.position.set(0,-74,0);h.add(source);
}
function materials(color,on,kelvin){
 const tint=lightTint(kelvin),body=std(color==='white'?0xe9e8e2:0x222427,.48,.23),diffuser=new T.MeshStandardMaterial({color:0xe7e9e6,roughness:.82,emissive:tint,emissiveIntensity:on?1.8:0,side:T.DoubleSide});
 return {body,insert:std(color==='white'?0xf7f7f4:0x161719,.78,0),cut:std(0xaeb5b9,.32,.58),black:std(0x111317,.87),board:std(0xeceae0,.9),led:new T.MeshStandardMaterial({color:0xfff0cf,emissive:tint,emissiveIntensity:on?2.4:0}),diffuser,runner:std(0xe1e2e0),copper:std(0xa56a3c,.33,.55),lens:new T.MeshStandardMaterial({color:0xd7d9d9,roughness:.2,metalness:.15,emissive:tint,emissiveIntensity:on?1.2:0}),glass:std(0xf4f6f8,.17,.12),on,tint,wall:std(0xcac5bb,.97),film:std(0xf2f1ec,.83),back:std(0x303136,.94),gold:std(0xa27a35,.32,.72)};
}
// Vertex-color wall wash: zero texture requests, smooth falloff, not photometric simulation.
function wall(g,a,b,height,m,lit){
 const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz),geo=new T.PlaneGeometry(l,height,1,40),pos=geo.attributes.position,colors=[];
 const base=new T.Color(0xbeb9af),light=new T.Color(m.tint);
 for(let i=0;i<pos.count;i++){const y=pos.getY(i),d=height/2-y,t=lit?.52*Math.exp(-d/92):.07*Math.exp(-d/45),c=base.clone().lerp(light,t);colors.push(c.r,c.g,c.b);}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.98,side:T.DoubleSide,emissive:lit?m.tint:0x000000,emissiveIntensity:lit?.025:0});
 const mesh=put(g,geo,mat,(a.x+b.x)/2,25-height/2,(a.z+b.z)/2);mesh.rotation.y=-Math.atan2(dz,dx);
 return mesh;
}
function edgeSegment(g,id,a,b,m,section){const q=new T.Group(),dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);q.position.set((a.x+b.x)/2,0,(a.z+b.z)/2);q.rotation.y=-Math.atan2(dz,dx);g.add(q);profile(q,id,len,m,section);}
function corner(g,id,kind,m){const p=corners[kind],gap=catalog[id].gap,inner=insetPolygon(p,gap);
 // Only real ceiling polygon is inset. A separate back surface above the opening gives the real dark cavity.
 plane(g,inner,0,m.film);plane(g,p,28,m.back);
 const indices=kind==='outside'?[2,3,4]:[0,3];
 for(const i of indices){const a=p[i],b=p[(i+1)%p.length];wall(g,a,b,730,m,id==='floating'&&m.on);edgeSegment(g,id,a,b,m,false);}
 // other edges are free cutaway boundaries, not arbitrary black trim.
 return kind==='outside'?{target:[.48,-.035,.48],camera:[.78,-.52,.18],fov:62,near:.012,far:10}:{target:[.12,-.045,.12],camera:[.73,-.52,.73],fov:63,near:.012,far:10};
}
function central(g,id,m,section){
 const d=catalog[id],len=id==='cornice'?520:420,w=d.opening||d.width||30;
 const isSurface=id==='surface';
 if(section){profile(g,id,len,m,true);box(g,0,(d.height||30)+11,0,len,12,Math.max(100,d.width||0)+50,m.wall);
 if(!isSurface){for(const s of [-1,1])box(g,0,-.65,s*(w/2+54),len,1.3,108,m.film);}
 }else{
 const cut=isSurface?[]:[rect(-len/2,-w/2,len/2,w/2)];
 plane(g,rect(-len/2-140,-170,len/2+140,170),0,m.film,cut);
 profile(g,id,len,m,false);
 if(!isSurface){box(g,0,(d.height||30)+6,0,len,8,Math.max(w,30),m.back);}
 }
 if(id==='magnetic'){for(const x of [-len*.24,len*.19]){box(g,x,6,0,90,10,w-2,m.black);box(g,x,.6,0,84,1.2,w-4,m.diffuser);}}
 if(id==='surface'||id==='recessed'){trackHead(g,-len*.25,0,isSurface?-18:0,m,.28);trackHead(g,len*.22,0,isSurface?-18:0,m,-.24);}
 return section?{target:[0,.025,0],camera:[.37,.14,.24],fov:45,near:.005,far:10}:{target:[0,-.005,0],camera:[.24,-.48,.37],fov:52,near:.01,far:10};
}
export function detailScene(id,variant,{color='black',on=true,kelvin='warm'}={}){
 const d=catalog[id];if(!d)throw Error('Невідомий вузол');
 const g=new T.Group(),m=materials(color,on,kelvin);let view;
 if(d.edge&&variant!=='section'){view=corner(g,id,variant==='outside'?'outside':'inside',m);}
 else if(d.edge){
 profile(g,id,340,m,true);box(g,0,-40,-24,340,220,48,m.wall);box(g,0,-.5,d.gap+55,340,1,110,m.film);
 view={target:[0,.012,.006],camera:[.24,.10,.17],fov:48,near:.004,far:10};
 }else if(id==='spot'){
 const s=new T.Shape();s.moveTo(-200,-200);s.lineTo(200,-200);s.lineTo(200,200);s.lineTo(-200,200);s.closePath();const hole=new T.Path();hole.absarc(0,0,0,0,Math.PI*2,true); // use measured aperture radius below
 const h=new T.Path();h.absarc(0,0,32,0,Math.PI*2,true);s.holes.push(h);
 const o=put(g,new T.ShapeGeometry(s),m.film);o.rotation.x=-Math.PI/2;spotlight(g,0,0,m);
 view={target:[0,.008,0],camera:[.10,-.19,.13],fov:43,near:.003,far:10};
 }else if(id==='vent'){
 plane(g,rect(-245,-150,245,150),0,m.film,[rect(-120,-37.5,120,37.5)]);
 ventGrille(g,m);
 view={target:[0,0,0],camera:[.11,-.25,.22],fov:48,near:.005,far:10};
 }else if(id.startsWith('magnetic_')){
 const type=id.slice(9),q=magneticModule(type,{on,color,kelvin,length:.22,width:.026});q.scale.setScalar(1);g.add(q);plane(g,rect(-240,-130,240,130),0,m.film,[rect(-180,-16,180,16)]);profile(g,'magnetic',360,m,false);view={target:[0,-.02,0],camera:[.24,-.36,.20],fov:48,near:.005,far:10};
 }else if(id==='chandelier'){
 plane(g,rect(-650,-650,650,650),0,m.film);chandelier(g,m);
 view={target:[0,-.15,0],camera:[.55,-.72,.58],fov:48,near:.01,far:10};
 }else view=central(g,id,m,variant==='section');
 g.scale.setScalar(.001);return {group:g,view,description:d.notes,dimensions:d.dimensions};
}

function chandelier(g,m){cylinder(g,0,-13,0,48,48,26,m.gold);ring(g,0,-225,0,285,300,22,m.gold);
 for(let i=0;i<8;i++){const a=i*Math.PI/4;rod(g,[35*Math.cos(a),-26,35*Math.sin(a)],[291*Math.cos(a),-204,291*Math.sin(a)],.8,m.gold);}
 const geom=new T.CylinderGeometry(7,5,53,5),crystal=new T.MeshStandardMaterial({color:0xe7eef1,metalness:.24,roughness:.19,transparent:true,opacity:.82,emissive:m.tint,emissiveIntensity:m.on?.14:0});
 const crystals=new T.InstancedMesh(geom,crystal,84),mat=new T.Matrix4();
 for(let i=0;i<84;i++){const a=i*2*Math.PI/84;mat.makeRotationY(a);mat.setPosition(291*Math.cos(a),-252,291*Math.sin(a));crystals.setMatrixAt(i,mat);}g.add(crystals);
 ring(g,0,-278,0,286,295,3,m.diffuser);
}

// Illustrative native magnetic modules; sizes adapt to the actual track width.
// Dimensions are not manufacturer-certified product specifications.
export function magneticModule(kind,{on=true,kelvin='neutral',color='black',length=.22,width=.035}={}){
 const g=new T.Group(),m=materials(color,on,kelvin),L=Math.max(15,Math.min(600,length*1000)),W=Math.max(7,Math.min(140,width*1000)),baffle=std(0x101113,.88);
 g.name='native-magnetic-'+kind;
 if(kind==='spot'){
  const s=Math.min(1,W/30,L/46),head=new T.Group();trackHead(head,0,0,0,m,.24);head.scale.setScalar(s);g.add(head);
  box(g,0,3,0,Math.min(L,48),8,W,m.body);
 }else{
  // Slim dark housing with recessed face, narrow retaining lips and end caps.
  const rim=Math.min(1.8,W*.12),face=kind==='grille'?11:5;
  box(g,0,face/2+2,0,L,face,W,m.body);
  for(const z of [-W/2+rim/2,W/2-rim/2])box(g,0,.6,z,L,2.2,rim,m.body);
  for(const x of [-L/2+rim/2,L/2-rim/2])box(g,x,.6,0,rim,2.2,W,m.body);
  if(kind==='grille'){
   const n=Math.max(1,Math.min(12,Math.floor((L-2*rim)/Math.max(16,W*.85)))),pitch=(L-2*rim)/n,r=Math.max(1,Math.min(W*.32,pitch*.34));
   box(g,0,1.9,0,L-2*rim,1.2,W-2*rim,baffle);
   for(let i=0;i<n;i++){const x=-L/2+rim+pitch*(i+.5);
    // Individual deep black louver rings and recessed faceted optics.
    ring(g,x,-.3,0,r*.73,r,2.1,baffle);
    cylinder(g,x,-.36,0,r*.68,r*.68,.7,m.lens,20).name='magnetic-grille-lens';
   }
  }else{
   const panel=box(g,0,-.3,0,L-2*rim,1,W-2*rim,m.diffuser);panel.name='magnetic-linear-diffuser';
   // A narrow gasket separates the diffuser from the body.
   for(const z of [-W/2+rim,W/2-rim])box(g,0,-.25,z,L-2*rim,.7,.5,baffle);
  }
 }
 const used=new Set();g.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(x=>used.add(x));});for(const x of [...Object.values(m),baffle])if(x?.isMaterial&&!used.has(x))x.dispose();
 g.scale.setScalar(.001);return g;
}

export function roomFixture(kind,{on=true,kelvin='neutral',color='black'}={}){
 const g=new T.Group(),m=materials(color,on,kelvin);
 if(kind==='spot')spotlight(g,0,0,m);
 else if(kind==='double'){spotlight(g,-51,0,m);spotlight(g,51,0,m);}
 else if(kind==='chandelier')chandelier(g,m);
 else if(kind==='track')trackHead(g,0,0,0,m,.24);
 else if(kind==='vent'){
 ventGrille(g,m);
 }else return null;
 const used=new Set();g.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(a=>used.add(a));});for(const x of Object.values(m))if(x?.isMaterial&&!used.has(x))x.dispose();
 g.scale.setScalar(.001);return g;
}

export function roomProfile(kind,length,{color='black',on=true,kelvin='neutral',sign=1,startMiter=0,endMiter=0}={}){
 const g=new T.Group(),m=materials(color,on,kelvin);
 if(kind==='noinsert')box(g,0,2,.5,length*1000,4,1,m.body);else profile(g,kind,length*1000,m,false);
 const used=new Set();g.updateMatrixWorld(true);
 if(kind!=='cornice'&&(startMiter||endMiter)){
 const len=length*1000;g.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.attributes.position,inv=o.matrixWorld.clone().invert(),v=new T.Vector3();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);const t=Math.max(0,Math.min(1,(v.x+len/2)/len));v.x+=v.z*((1-t)*startMiter+t*endMiter);v.applyMatrix4(inv);pos.setXYZ(i,v.x,v.y,v.z);}pos.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();});
 }
 g.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(a=>used.add(a));});for(const x of Object.values(m))if(x?.isMaterial&&!used.has(x))x.dispose();g.scale.set(.001,.001,.001*sign);return g;
}
