import {profileOptions} from './project-profiles.mjs';
import {insetPolygon} from './detail-spec.mjs';
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const signed=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a.x*b.z-b.x*a.z},0)/2;
const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
function on(a,b,c){return Math.abs(cross(a,b,c))<1e-9&&c.x>=Math.min(a.x,b.x)-1e-8&&c.x<=Math.max(a.x,b.x)+1e-8&&c.z>=Math.min(a.z,b.z)-1e-8&&c.z<=Math.max(a.z,b.z)+1e-8}
function hit(a,b,c,d){return cross(a,b,c)*cross(a,b,d)<-1e-16&&cross(c,d,a)*cross(c,d,b)<-1e-16||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)}
export function inside(p,poly){let yes=false;for(const [a,b] of edges(poly)){if(on(a,b,p))return true;if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)yes=!yes;}return yes}
function simple(p){if(p.length<3||Math.abs(signed(p))<1e-8)return false;for(let i=0;i<p.length;i++){if(dist(p[i],p[(i+1)%p.length])<1e-8)return false;for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;if(hit(p[i],p[(i+1)%p.length],p[j],p[(j+1)%p.length]))return false;}}return true;}
function overlap(a,b){return a.some(p=>inside(p,b))||b.some(p=>inside(p,a))||edges(a).some(([p,q])=>edges(b).some(([r,s])=>hit(p,q,r,s)))}
export function ceilingContour(p,kind){const gap=kind==='floating'?.025:kind==='shadow'?.006:kind==='classic'?.008:0;if(!gap)return {p,gap};let inner;try{inner=insetPolygon(p,gap)}catch{return{p,gap:0,warning:'Неможливо побудувати примикання для цього контуру'}};if(!simple(inner)||Math.sign(signed(inner))!==Math.sign(signed(p))||Math.abs(signed(inner))>=Math.abs(signed(p))||inner.some(q=>!inside(q,p))||edges(inner).some(([a,b])=>edges(p).some(([c,d])=>hit(a,b,c,d))))return{p,gap:0,warning:'Занадто вузький або складний контур для примикання'};return{p:inner,gap};}
export function aperture(p,holes,q){if(!simple(q)||!q.every(v=>inside(v,p))||edges(q).some(([a,b])=>edges(p).some(([c,d])=>hit(a,b,c,d)))||holes.some(h=>overlap(h,q)))return false;holes.push(q);return true;}
export const circle=(x,z,r,n=32)=>Array.from({length:n},(_,i)=>({x:x+r*Math.cos(i*2*Math.PI/n),z:z+r*Math.sin(i*2*Math.PI/n)}));
export function strip(a,b,w){const l=dist(a,b);if(l<1e-8)return [];const x=-(b.z-a.z)*w/2/l,z=(b.x-a.x)*w/2/l;return[{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z},{x:b.x-x,z:b.z-z},{x:a.x-x,z:a.z-z}]}
export function lineLocations(points,count){const parts=points.slice(1).map((b,i)=>({a:points[i],b,l:dist(points[i],b)})),sum=parts.reduce((s,p)=>s+p.l,0);if(!sum||!Number.isInteger(count)||count<=0)return[];return Array.from({length:Math.min(count,40)},(_,i)=>{let d=sum*(i+.5)/Math.min(count,40);for(const s of parts){if(d<=s.l&&s.l>0){const t=d/s.l;return{x:s.a.x+(s.b.x-s.a.x)*t,z:s.a.z+(s.b.z-s.a.z)*t,angle:Math.atan2(s.b.z-s.a.z,s.b.x-s.a.x),clearance:Math.min(d,s.l-d)};}d-=s.l;}return null}).filter(Boolean)}

export function profileContour(p,segments){
 const sign=Math.sign(signed(p)),lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
 const parts=segments.map(e=>{const a=p[e.side],b=p[(e.side+1)%p.length],l=dist(a,b),max=Math.max(...segments.filter(q=>q.side===e.side).map(q=>q.endCm)),u={x:(b.x-a.x)/l,z:(b.z-a.z)/l},n={x:-u.z*sign,z:u.x*sign},spec=profileOptions[e.id],center=spec.kind==='cornice'?Math.max(spec.gap/2,(e.distanceCm||0)/100):0,gap=spec.kind==='cornice'?center+spec.gap/2:spec.gap,start=lerp(a,b,e.startCm/max),end=lerp(a,b,e.endCm/max);return {...e,start,end,u,n,gap,center,from:{x:start.x+n.x*gap,z:start.z+n.z*gap},to:{x:end.x+n.x*gap,z:end.z+n.z*gap}};});
 for(let i=0;i<parts.length;i++){const a=parts[i],b=parts[(i+1)%parts.length];if(a.side===b.side)continue;const den=a.u.x*b.u.z-a.u.z*b.u.x;if(Math.abs(den)<1e-8)continue;const dx=b.from.x-a.to.x,dz=b.from.z-a.to.z,t=(dx*b.u.z-dz*b.u.x)/den,q={x:a.to.x+a.u.x*t,z:a.to.z+a.u.z*t};if(dist(q,a.end)>Math.max(.3,a.gap*2+b.gap*2))return{p,parts:[],warning:'Складний кут: точне примикання не побудовано'};a.to=q;b.from=q;}
 const inner=[];for(const a of parts)for(const q of [a.from,a.to])if(!inner.length||dist(inner.at(-1),q)>1e-8)inner.push(q);
 if(inner.length>1&&dist(inner[0],inner.at(-1))<1e-8)inner.pop();
 if(!simple(inner)||Math.sign(signed(inner))!==sign||inner.some(q=>!inside(q,p))||Math.abs(signed(inner))>=Math.abs(signed(p)))return{p,parts:[],warning:'Занадто вузька ділянка: точне примикання не побудовано'};
 return{p:inner,parts};
}

// Continuous open or closed mitered ribbon. Closed paths retain an interior island.
export function lineRibbon(points,width){
 if(!Array.isArray(points)||points.length<2||points.length>81||!Number.isFinite(width)||width<=0 )return null;
 const closed=dist(points[0],points.at(-1))<1e-8;if(closed&&points.length<4)return null;
 const half=width/2,unit=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],l=dist(a,b);if(l<1e-8)return null;unit.push({x:(b.x-a.x)/l,z:(b.z-a.z)/l});}
 const sides=[-1,1].map(sign=>points.map((p,i)=>{
 const a=unit[closed?(i-1+unit.length)%unit.length:Math.max(0,i-1)],b=unit[closed?i%unit.length:Math.min(unit.length-1,i)],n={x:-a.z*sign,z:a.x*sign},m={x:-b.z*sign,z:b.x*sign},dot=1+n.x*m.x+n.z*m.z;
 if(dot<.25)return null;return{x:p.x+half*(n.x+m.x)/dot,z:p.z+half*(n.z+m.z)/dot};}));
 if(sides.some(s=>s.some(q=>!q)))return null;
 if(closed){const rings=sides.map(s=>s.slice(0,-1));const outer=Math.abs(signed(rings[0]))>Math.abs(signed(rings[1]))?0:1,outline=rings[outer],hole=rings[1-outer];if(!simple(outline)||!simple(hole)||!hole.every(v=>inside(v,outline))||edges(outline).some(([a,b])=>edges(hole).some(([c,d])=>hit(a,b,c,d))))return null;return{outline,hole,sides,closed:true,outer};}
 const outline=[...sides[0],...sides[1].slice().reverse()];return simple(outline)?{outline,sides}:null;
}

// Reserve a ring aperture without erasing fixtures inside its membrane island.
export function reserveRibbon(panels,ribbon){for(const panel of panels){if(!ribbon.closed){if(aperture(panel.p,panel.holes,ribbon.outline))return true;continue;}const nested=[],outside=[];let valid=true;for(const h of panel.holes){if(h.every(v=>inside(v,ribbon.hole))&&!edges(h).some(([a,b])=>edges(ribbon.hole).some(([c,d])=>hit(a,b,c,d))))nested.push(h);else if(overlap(h,ribbon.outline)){valid=false;break;}else outside.push(h);}if(!valid||!aperture(panel.p,outside,ribbon.outline))continue;panel.holes.splice(0,panel.holes.length,...outside);panels.push({p:ribbon.hole,holes:nested});return true;}return false;}
