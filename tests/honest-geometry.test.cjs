"use strict";

const assert=require("node:assert");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");

const document={readyState:"loading",addEventListener(){},getElementById(){return null}};
const window={document,addEventListener(){},__diagSilent(){}};
window.window=window;
vm.runInNewContext(
  fs.readFileSync(path.resolve(__dirname,"../js/canvas/190-aceil-honest-geometry.js"),"utf8"),
  {window,document,console,Math,Number,WeakMap,Object,Array,String}
);

const geometry=window.A_CEIL_HonestGeometry;
assert(geometry,"honest geometry API must load");

/* Deliberately imprecise phone sketch of an intended L-shaped room. */
const sketch=[
  {x:0,y:0},
  {x:5,y:-100},
  {x:104,y:-91},
  {x:100,y:-41},
  {x:50,y:-45},
  {x:46,y:5}
];
const entered=[100,100,50,50,50,49];
const solved=geometry.solveExactOrthogonal(sketch,entered,[]);
assert(solved&&solved.nearOrthogonal,"near-orthogonal phone sketch must use measured-scale solver");

function distance(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
function angle(points,i){
  const n=points.length,a=points[(i-1+n)%n],b=points[i],c=points[(i+1)%n];
  const ax=a.x-b.x,ay=a.y-b.y,bx=c.x-b.x,by=c.y-b.y;
  return Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by)))))*180/Math.PI;
}

const measured=solved.points.map((point,i)=>distance(point,solved.points[(i+1)%solved.points.length]));
entered.forEach((expected,i)=>assert(Math.abs(measured[i]-expected)<.01,
  `wall ${i} must stay at entered ${expected} cm, got ${measured[i]}`));

const angles=solved.points.map((_,i)=>angle(solved.points,i));
assert(Math.max(...angles.map(value=>Math.abs(value-90)))<1.25,
  `a 1 cm mismatch must remain visually subtle, got ${angles.join(", ")}`);
assert(Math.abs(solved.closureCorrectionCm-1)<.01,
  `test contour must retain its real 1 cm closure mismatch, got ${solved.closureCorrectionCm}`);

const perimeter=entered.reduce((sum,value)=>sum+value,0);
assert.strictEqual((perimeter/100).toFixed(2),"3.99","displayed perimeter must keep entered measurements");

const source=fs.readFileSync(path.resolve(__dirname,"../js/canvas/190-aceil-honest-geometry.js"),"utf8");
assert.match(source,/position:absolute[^\n]+top:64px[^\n]+right:12px/,
  "geometry guidance must be a compact canvas overlay");
assert.doesNotMatch(source,/class="aceil-geometry-warning-text"/,
  "geometry guidance must not render the old full-width text banner");

// Whole-contour fitting: first wall tilted opposite to another wall.
const lSketch=[{x:0,y:0},{x:-58,y:-500},{x:442,y:-420},{x:472,y:-170},{x:222,y:-210},{x:250,y:0}];
const lLengths=[500,500,250,250,250,250];
const l=geometry.solveExactOrthogonal(lSketch,lLengths,[]);
assert(l&&l.exactOrthogonal,'balanced L room must reconstruct exactly orthogonal');
lLengths.forEach((v,i)=>assert(Math.abs(distance(l.points[i],l.points[(i+1)%6])-v)<.01));
l.points.forEach((_,i)=>assert(Math.abs(angle(l.points,i)-90)<.001));
assert(Math.abs(l.points.reduce((sum,p,i)=>{const q=l.points[(i+1)%6];return sum+p.x*q.y-q.x*p.y},0)/2-187500)<.01 || Math.abs(Math.abs(l.points.reduce((sum,p,i)=>{const q=l.points[(i+1)%6];return sum+p.x*q.y-q.x*p.y},0)/2)-187500)<.01);
const conflict=geometry.solveExactOrthogonal(lSketch,lLengths,[{a:1,b:4,length:367,key:'BE'}]);
assert(conflict&&!conflict.exactOrthogonal&&conflict.orthogonalDiagonalMismatchCm>10,'measured diagonal not silently discarded or called exact right-angle');
const oblique=[{x:0,y:0},{x:100,y:0},{x:160,y:60},{x:160,y:120},{x:0,y:120}];
assert.equal(geometry.solveExactOrthogonal(oblique,[100,Math.hypot(60,60),60,160,120],[]),null,'explicit 45-degree wall stays oblique');
console.log("Honest geometry tests: OK");


// Snap the unmeasured sketch, not the measured geometry.
const draftWindow={},draftDocument={querySelectorAll(){return []}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../js/canvas/contour-state.js"),"utf8"),{window:draftWindow,document:draftDocument,ACEILCanvas:{beforeDraw(){}},Math});
const draft=draftWindow.ACEILContour;
assert.equal(draft.snapEnabled(),true);
const taps=[{x:200,y:500},{x:200,y:100},{x:440,y:85},{x:427,y:290},{x:343,y:303},{x:365,y:528}];
let poly=[];
for(const tap of taps)poly.push(draft.snapPoint(poly,tap,36));
assert.equal(poly.length,6);
assert.equal(poly[1].x,poly[0].x);
assert.equal(poly[2].y,poly[1].y);
assert.equal(poly[3].x,poly[2].x);
assert.equal(poly[4].y,poly[3].y);
assert.equal(poly[5].x,poly[4].x);
const last=draft.closingPoint(poly,72);assert(last);poly[5]=last;
poly.forEach((p,i)=>assert(Math.abs(angle(poly,i)-90)<1e-6));
assert.equal(poly[5].y,poly[0].y);
const ideal=geometry.solveExactOrthogonal(poly,[400,240,200,100,200,140],[]);
assert(ideal.exactOrthogonal);
const actual=[400,240,200,100,200,139];
const fitted=geometry.solveExactOrthogonal(poly,actual,[]);
assert(!fitted.exactOrthogonal);
actual.forEach((v,i)=>assert(Math.abs(distance(fitted.points[i],fitted.points[(i+1)%6])-v)<.01));
assert(fitted.points.some((p,i)=>Math.abs(angle(fitted.points,i)-90)>.01));
draft.setSnap(false);
const free=draft.snapPoint([{x:10,y:10}],{x:80,y:85},36);
assert.equal(free.x,80);assert.equal(free.y,85);
draft.setSnap(true);
assert(draft.closingPoint([{x:0,y:0},{x:100,y:0},{x:100,y:100}],72),'triangle closes with its oblique final side');
assert(draft.closingPoint([{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:50,y:100}],30),'oblique closing wall stays available');
console.log("Orthogonal draft and measured deformation tests: OK");

const bayTaps=[{x:100,y:400},{x:100,y:100},{x:240,y:100},{x:300,y:40},{x:400,y:40},{x:460,y:100},{x:600,y:100},{x:600,y:400}];
const bay=[];
for(const tap of bayTaps)bay.push(draft.snapPoint(bay,tap,36));
assert.equal(bay.length,8);
assert.equal(bay[3].x,300);assert.equal(bay[3].y,40);
assert.equal(bay[5].x,460);assert.equal(bay[5].y,100);
assert(draft.closingPoint(bay,72));
const bayLengths=bay.map((p,i)=>distance(p,bay[(i+1)%bay.length]));
assert.equal(geometry.solveExactOrthogonal(bay,bayLengths,[]),null);
const baySolved=geometry.solve(bay,bayLengths,[]);
bayLengths.forEach((v,i)=>assert(Math.abs(distance(baySolved.points[i],baySolved.points[(i+1)%bay.length])-v)<.01));
const shallowBevel=[{x:0,y:0},{x:100,y:0},{x:200,y:36},{x:200,y:100},{x:0,y:100}];
assert.equal(geometry.solveExactOrthogonal(shallowBevel,shallowBevel.map((p,i)=>distance(p,shallowBevel[(i+1)%shallowBevel.length])),[]),null,'20 degree bevel is not absorbed into rotated axes');
const closingBevel=[{x:0,y:0},{x:200,y:0},{x:200,y:200},{x:60,y:200}];
assert.equal(draft.closingPoint(closingBevel,72).x,60);
assert.equal(draft.closingPoint(closingBevel,72).y,200);
assert.equal(draft.closingPoint([{x:0,y:0},{x:100,y:100},{x:0,y:100},{x:100,y:0}],72),null);
console.log("Smart snap, bay windows and deliberate closing bevels: OK");


// Local rigidity: count independent measured constraints, not entered pairs.
const coreWindow={};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../js/core/098-aceil-geometry-core.js"),"utf8"),{window:coreWindow,Math,Number,Float64Array,Set});
const coverage=coreWindow["A·CEILGeometry"].constraintCoverage;
const polygon=Array.from({length:14},(_,i)=>({x:300+200*Math.cos(i*2*Math.PI/14),y:300+200*Math.sin(i*2*Math.PI/14)}));
const sides=polygon.map((p,i)=>distance(p,polygon[(i+1)%14]));
let pairs=[],r=coverage(polygon,sides,pairs);
assert.equal(r.missing,11);
for(let i=0;i<11;i++){
  assert(r.next,"convex polygon has another independent diagonal");
  pairs.push([r.next.a,r.next.b]);
  const next=coverage(polygon,sides,pairs);
  assert.equal(next.missing,r.missing-1);
  r=next;
}
assert.equal(r.locallyConstrained,true);
assert.equal(r.next,null);
assert.equal(coverage(polygon,sides,[[0,2],[2,0],[0,1],[0,2]]).missing,10,"duplicate/reversed/side measurements do not inflate rank");
assert.equal(coverage(polygon,sides.map((v,i)=>i===3?0:v),[]).available,false);
const concave=[{x:0,y:0},{x:200,y:0},{x:200,y:80},{x:80,y:80},{x:80,y:200},{x:0,y:200}];
const concaveLengths=concave.map((p,i)=>distance(p,concave[(i+1)%concave.length]));
let cp=[],cr=coverage(concave,concaveLengths,cp);
for(let i=0;i<3;i++){assert(cr.next);cp.push([cr.next.a,cr.next.b]);cr=coverage(concave,concaveLengths,cp);}
assert.equal(cr.missing,0);
console.log("Independent measurement constraint tests: OK");

const decode=coreWindow["A·CEILGeometry"].measuredDiagonals;
const decoded=decode(8,[[2,0],[0,2],[1,3],[2,3],[7,0],[4,6],[-1,4],[2,9]],{CA:125,BD:98,CD:50,AH:75,EG:0});
assert.equal(JSON.stringify(decoded),JSON.stringify([{a:0,b:2,key:'AC',length:125},{a:1,b:3,key:'BD',length:98}]));
assert.equal(decode(8,[[0,2]],{}).length,0,"a calculated but unentered diagonal is not measured");
assert.equal(decode(8,[[0,2]],{AC:100,CA:120})[0].length,100,"canonical key retains previous priority");
console.log("Shared measured diagonal decoding: OK");
