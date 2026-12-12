import {swatchHex,finishFor} from './premium-films.mjs';
import {resolveProfiles,variant} from './project-profiles.mjs';
// Read-only measured geometry adapter. Units in source: centimetres.
const finite=n=>typeof n==='number'&&Number.isFinite(n),pt=p=>p&&finite(p.x)&&finite(p.y);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.y-b.x*a.y},0)/2;
const on=(a,b,c)=>Math.abs(cross(a,b,c))<1e-6&&c.x>=Math.min(a.x,b.x)-1e-6&&c.x<=Math.max(a.x,b.x)+1e-6&&c.y>=Math.min(a.y,b.y)-1e-6&&c.y<=Math.max(a.y,b.y)+1e-6;
const intersects=(a,b,c,d)=>cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
function inside(p,poly){if(!p)return false;let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(on(a,b,p))return true;if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit;}return hit;}
const parse=x=>typeof x==='string'?JSON.parse(x):x;
export function roomsFromBackup(data){
 data=parse(data);const roots=Array.isArray(data)?data:Array.isArray(data?.projects)?data.projects:[data],out=[];
 function read(r,name,depth){if(!r||depth>3||out.length>=250)return;let s;try{s=parse(r.state??r)}catch{return}
 const children=Array.isArray(r.rooms)&&r.rooms.length?r.rooms:s?.rooms;
 if(Array.isArray(children)&&children.length){children.slice(0,250).forEach((c,i)=>read(c,name+' / '+String(c.name||'Кімната '+(i+1)),depth+1));return;}
 if(Array.isArray(s?.pts))out.push({name,state:s});
 }
 roots.slice(0,250).forEach((r,i)=>read(r,String(r?.name||'Проєкт '+(i+1)),0));
 if(!out.length)throw Error('У JSON не знайдено кімнат A·CEIL');return out;
}
function base(poly,i,x,y){if(!Number.isInteger(i)||i<0||i>=poly.length||!finite(x)||!finite(y))return null;const a=poly[i],b=poly[(i+1)%poly.length],d=dist(a,b),u=(b.x-a.x)/d,v=(b.y-a.y)/d,k=area(poly)>0?1:-1;return{x:a.x+x*u-y*v*k,y:a.y+x*v+y*u*k};}
function similarity(c,p){
 if(!Array.isArray(c)||c.length!==p.length||c.some(x=>!pt(x)))return null;
 let i=1;for(let j=2;j<c.length;j++)if(dist(c[0],c[j])>dist(c[0],c[i]))i=j;
 const a=c[0],b=c[i],d=p[0],e=p[i],dx=b.x-a.x,dy=b.y-a.y,den=dx*dx+dy*dy;if(den<1)return null;
 const u=((e.x-d.x)*dx+(e.y-d.y)*dy)/den,v=((e.y-d.y)*dx-(e.x-d.x)*dy)/den;
 const map=q=>({x:d.x+u*(q.x-a.x)-v*(q.y-a.y),y:d.y+v*(q.x-a.x)+u*(q.y-a.y)});
 if(c.some((q,j)=>dist(map(q),p[j])>Math.max(2,dist(d,e)*.008)))return null;
 return{map,angle:Math.atan2(v,u)};
}
function path(el,center,angle){
 const s=el.segments;if(!Array.isArray(s)||!s.length||s.length>80||s.some(x=>!finite(x)||x<=0||x>10000))return null;
 const [a,b]=s;let raw;
 if(el.lightShapeMode==='rhombus'){const r=el.rhombusSide,t=el.rhombusAngle*Math.PI/180;if(!finite(r)||r<=0||!finite(t)||t<=0||t>=Math.PI)return null;const x=r*Math.cos(t),y=r*Math.sin(t);raw=[[0,0],[r,0],[r+x,y],[x,y],[0,0]];}
 else if(el.shape==='free'||el.lightShapeMode==='free'){if(!Array.isArray(el.segmentAngles)||s.some((_,i)=>!finite(el.segmentAngles[i])))return null;let x=0,y=0;raw=[[0,0]];s.forEach((l,i)=>{const t=el.segmentAngles[i]*Math.PI/180;x+=l*Math.cos(t);y+=l*Math.sin(t);raw.push([x,y])});}
 else if(el.shape==='line')raw=[[0,0],[a,0]];
 else if(el.shape==='L'&&b)raw=[[0,0],[a,0],[a,b]];
 else if(el.shape==='U'&&b)raw=[[0,a],[0,0],[b,0],[b,a]];
 else if(el.shape==='rectangle'&&b)raw=[[0,0],[a,0],[a,b],[0,b],[0,0]];
 else return null;
 const ox=(Math.min(...raw.map(p=>p[0]))+Math.max(...raw.map(p=>p[0])))/2,oy=(Math.min(...raw.map(p=>p[1]))+Math.max(...raw.map(p=>p[1])))/2,t=(finite(el.rotation)?el.rotation:0)*Math.PI/180+angle,c=Math.cos(t),n=Math.sin(t);
 return raw.map(q=>{const x=(q[0]-ox)*(el.flipX?-1:1),y=(q[1]-oy)*(el.flipY?-1:1);return{x:center.x+x*c-y*n,y:center.y+x*n+y*c}});
}
/* Custom library fixture from a placed mark. Only numbers, a known kind and a blob: photo URL survive. */
const KELVIN_OK=[3000,4000,6500],FIXTURE_KINDS=['chandelier','pendant','surface','recessed','double_spot','track_std','track_magnetic','wall','magnetic_linear','magnetic_grille','magnetic_spot'];
function customOf(c){if(!c||typeof c!=='object')return null;const kind=FIXTURE_KINDS.includes(c.kind)?c.kind:null;if(!kind)return null;const mm=(v,max)=>finite(v)&&v>0&&v<=max?v:null;return{kind,name:String(c.name||'').slice(0,80),widthMm:mm(c.widthMm,5000),heightMm:mm(c.heightMm,5000),lengthMm:mm(c.lengthMm,5000),pendantHeightMm:finite(c.pendantHeightMm)&&c.pendantHeightMm>=0&&c.pendantHeightMm<=5000?c.pendantHeightMm:0,kelvin:KELVIN_OK.includes(c.kelvin)?c.kelvin:null,photoUrl:typeof c.photoUrl==='string'&&c.photoUrl.startsWith('blob:')?c.photoUrl:null}}
export function roomModel(input){
 const s=parse(input);if(!s||(!s.closed&&!s.circleMode))throw Error('Спочатку замкніть контур');
 if(s.circleMode||(s.arcPoints||[]).some(x=>Array.isArray(x)?x.length>0:x!=null&&x!==false)||(s.wallTypes||[]).some(x=>x&&x!=='straight'))throw Error('Круглі та криволінійні кімнати — наступний етап');
 const p=s.realPts;if(!Array.isArray(p)||p.length<3||p.length>160||p.some(x=>!pt(x)||Math.abs(x.x)>50000||Math.abs(x.y)>50000)||Math.abs(area(p))<100||!Array.isArray(s.pts)||s.pts.length!==p.length||!Array.isArray(s.lengths)||s.lengths.length!==p.length)throw Error('Потрібні виміряні координати та всі довжини стін');
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],v=s.lengths[i];if(!finite(v)||v<=0||Math.abs(dist(a,b)-v)>Math.max(2,v*.012))throw Error('Контур не відповідає введеним розмірам');for(let j=i+2;j<p.length;j++){if(!i&&j===p.length-1)continue;if(intersects(a,b,p[j],p[(j+1)%p.length]))throw Error('Самоперетин контуру');}}
 const ox=(Math.min(...p.map(q=>q.x))+Math.max(...p.map(q=>q.x)))/2,oy=(Math.min(...p.map(q=>q.y))+Math.max(...p.map(q=>q.y)))/2,m=q=>({x:(q.x-ox)/100,z:(q.y-oy)/100}),sim=similarity(s.pts,p),warnings=[],lights=[],lines=[];
 const marks=Array.isArray(s.lightMarks)?s.lightMarks:[];
 for(const q of marks.slice(0,250)){if(!q)continue;const pos=base(p,q.baseIndex,q.coordX,q.coordY)??(sim&&pt(q)?sim.map(q):null);if(!inside(pos,p)){warnings.push('Пропущено елемент без надійної прив’язки');continue}const cu=customOf(q.custom);if(cu){lights.push({...m(pos),color:null,kind:'custom',railId:q.railId==null?null:String(q.railId).slice(0,100),custom:cu});continue}const t=String(q.sharedSourceId||q.type||'');lights.push({...m(pos),color:variant(q)||null,kind:/fingerprint/i.test(t)?'fingerprint':/barrel/i.test(t)?'barrel':/chandelier/i.test(t)?'chandelier':/double/i.test(t)?'double':/spot/i.test(t)?'spot':/vent|exhaust/i.test(t)?'vent':'other'});}
 const linear=Array.isArray(s.linearElements)?s.linearElements:[];
 for(const el of linear.slice(0,80)){if(!el)continue;const center=base(p,el.baseIndex,el.center?.x,el.center?.y)??(sim&&pt(el.centerCanvasPx)?sim.map(el.centerCanvasPx):null);if(!center||!sim||!['lightLine','magneticTrack','recessedTrack','surfaceTrack'].includes(el.elementType)){warnings.push('Пропущено лінійний елемент без надійної прив’язки або типу');continue}
 const q=path(el,center,sim.angle);
 if(!q||q.some(x=>!inside(x,p))||q.slice(1).some((b,i)=>p.some((a,j)=>{const c=p[(j+1)%p.length];return cross(q[i],b,a)*cross(q[i],b,c)<-1e-6&&cross(a,c,q[i])*cross(a,c,b)<-1e-6}))) {warnings.push('Пропущено лінію поза контуром або непідтримувану форму');continue;}
 lines.push({id:el.id==null?null:String(el.id).slice(0,100),kind:el.elementType,color:variant(el)||null,width:finite(el.profileWidth)&&el.profileWidth>=5&&el.profileWidth<=200?el.profileWidth/1000:.035,points:q.map(m),fixtureCount:Number.isInteger(el.trackFixtureCount)&&el.trackFixtureCount>=0?Math.min(40,el.trackFixtureCount):null});
 }
 if(marks.length>250||linear.length>80)warnings.push('Обмеження кількості елементів у LAB');
 const profiles=resolveProfiles(s,s.lengths);warnings.push(...profiles.warnings);
 const cornices=[];for(const el of (Array.isArray(s.ceilingCornices)?s.ceilingCornices:[]).slice(0,80)){if(!el)continue;const a=Number(el.lengthA),x=Number(el.offsetX)||0,y=Number(el.offsetY)||0;if(el.placementMode==='corner'||el.shape!=='straight'||!(a>0)){warnings.push('Кутовий карниз потребує окремого вузла');continue;}const q=[base(p,el.baseIndex,x,y),base(p,el.baseIndex,x+(el.flipX?-a:a),y)];if(q.some(v=>!inside(v,p))){warnings.push('Карниз поза контуром');continue;}cornices.push({points:q.map(m),color:variant(el)||'white',name:String(el.profileName||'Карниз')});}
 const openings=[];for(const el of (Array.isArray(s.wallMarks)?s.wallMarks:[]).filter(x=>x?.openingKind).slice(0,80)){
 const kind=el.openingKind,side=Number(el.sideIndex),start=Number(el.offsetCm)/100,width=Number(el.lenCm)/100,height=Number(el.openingHeightCm)/100,sill=kind==='window'?Number(el.openingSillCm)/100:0;
 if(!['window','panoramic','door'].includes(kind)||!Number.isInteger(side)||side<0||side>=p.length||![start,width,height,sill].every(Number.isFinite)||start<0||width<.2||height<.2||sill<0||start+width>s.lengths[side]/100+.001){warnings.push('Вікно або двері: некоректні розміри');continue;}
 const color=/^#[0-9a-f]{6}$/i.test(el.openingColor||'')?el.openingColor:kind==='door'?'#9b7755':kind==='panoramic'?'#34383c':'#ffffff';
 openings.push({id:typeof el.id==='string'?el.id:null,kind,side,start,width,height,sill,color,openingState:['open','wide'].includes(el.openingState)?el.openingState:'closed'});
 }
 const films=(Array.isArray(s.elemItems)?s.elemItems:[]).filter(x=>x?.filmPickerManaged),f=films.find(x=>x.filmRoomSelected&&x.qty>0)||films.find(x=>x.filmRoomSelected)||films.find(x=>x.filmSelected&&x.qty>0);
 return{polygon:p.map(m),area:Math.abs(area(p))/10000,perimeter:p.reduce((sum,q,i)=>sum+dist(q,p[(i+1)%p.length]),0)/100,lights,lines,cornices,openings,profiles,warnings,color:swatchHex(f?.filmSwatch)||'#ffffff',filmCode:String(f?.filmCode||'').slice(0,64),filmSeries:String(f?.seriesId||f?.filmSeriesId||''),filmFinish:finishFor[f?.filmTexture]||finishFor[f?.texture]||finishFor[({M:'mat',S:'satin',L:'lak'})[String(f?.filmCode||'')[0]]]||null};
}
export function demo(){const realPts=[[0,0],[520,0],[520,320],[380,320],[380,440],[0,440]].map(([x,y])=>({x,y}));return{closed:true,elemItems:[{source:'shadow_profile',sourceVariant:'black',name:'Тіньовий чорний',qty:19.2,fullContourSelected:true}],pts:realPts.map(p=>({x:p.x+20,y:p.y+20})),realPts,lengths:[520,320,140,120,380,440],wallTypes:realPts.map(()=> 'straight'),lightMarks:[[65,70],[65,365],[315,365],[455,70],[195,255]].map(([coordX,coordY],i)=>({type:i===4?'chandelier':'spot',baseIndex:0,coordX,coordY})),linearElements:[{elementType:'lightLine',shape:'L',center:{x:250,y:105},baseIndex:0,rotation:0,segments:[280,100],profileWidth:35},{elementType:'magneticTrack',shape:'line',center:{x:420,y:210},baseIndex:0,rotation:90,segments:[170],profileWidth:30,trackFixtureCount:2}]};}

export function showcase(){
 // Synthetic room, no real project data. Mix of all reference construction families.
 const d=demo();return {...d,wallMarks:[{type:'Парящий чорний',sideIndex:0,offsetCm:0,lenCm:520,profileColor:'black'},{type:'Парящий білий',sideIndex:1,offsetCm:0,lenCm:320,profileColor:'white'}],ceilingCornices:[{shape:'straight',baseIndex:0,offsetX:55,offsetY:405,lengthA:270,profileColor:'white',profileName:'Прихований білий'}],lightMarks:[...d.lightMarks.map((x,i)=>({...x,profileColor:i%2?'white':'black'})),...[[110,200,'barrel','black'],[340,220,'barrel','white'],[110,285,'fingerprint','white'],[345,290,'fingerprint','black']].map(([coordX,coordY,type,profileColor])=>({coordX,coordY,type,profileColor,baseIndex:0}))],linearElements:[...d.linearElements,{elementType:'surfaceTrack',shape:'line',center:{x:180,y:310},baseIndex:0,rotation:0,segments:[160],profileWidth:32,trackFixtureCount:2}]};
}
