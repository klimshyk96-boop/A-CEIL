
(function(){
  'use strict';
  if(window.A·CEILGeometry) return;
  const finite=v=>Number.isFinite(Number(v));
  const num=(v,fallback=0)=>finite(v)?Number(v):fallback;
  const clonePoint=p=>({x:num(p&&p.x),y:num(p&&p.y)});
  function normalizePoints(input,options){
    const opts=options&&typeof options==='object'?options:{};
    if(!Array.isArray(input)) return [];
    const out=[];
    for(const raw of input){
      if(!raw||!finite(raw.x)||!finite(raw.y)) continue;
      const point=clonePoint(raw);
      const prev=out[out.length-1];
      if(opts.keepDuplicates||!prev||prev.x!==point.x||prev.y!==point.y) out.push(point);
    }
    if(!opts.keepClosingPoint&&out.length>1){
      const first=out[0],last=out[out.length-1];
      if(first.x===last.x&&first.y===last.y) out.pop();
    }
    return out;
  }
  function distance(a,b){return Math.hypot(num(b&&b.x)-num(a&&a.x),num(b&&b.y)-num(a&&a.y));}
  function sideLengths(points,options){
    const pts=normalizePoints(points,options),closed=!(options&&options.closed===false),result=[];
    if(pts.length<2) return result;
    const limit=closed?pts.length:pts.length-1;
    for(let i=0;i<limit;i++) result.push(distance(pts[i],pts[(i+1)%pts.length]));
    return result;
  }
  function perimeter(points,options){return sideLengths(points,options).reduce((sum,v)=>sum+v,0);}
  function signedArea(points){
    const pts=normalizePoints(points);
    if(pts.length<3) return 0;
    let sum=0;
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];sum+=a.x*b.y-b.x*a.y;}
    return sum/2;
  }
  function area(points){return Math.abs(signedArea(points));}
  function bounds(points){
    const pts=normalizePoints(points);
    if(!pts.length) return null;
    let minX=pts[0].x,maxX=pts[0].x,minY=pts[0].y,maxY=pts[0].y;
    for(let i=1;i<pts.length;i++){const p=pts[i];if(p.x<minX)minX=p.x;if(p.x>maxX)maxX=p.x;if(p.y<minY)minY=p.y;if(p.y>maxY)maxY=p.y;}
    return {minX,maxX,minY,maxY,width:maxX-minX,height:maxY-minY};
  }
  function centroid(points){
    const pts=normalizePoints(points);
    if(!pts.length) return null;
    if(pts.length<3){const b=bounds(pts);return{x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2};}
    let crossSum=0,cx=0,cy=0;
    for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],cross=a.x*b.y-b.x*a.y;crossSum+=cross;cx+=(a.x+b.x)*cross;cy+=(a.y+b.y)*cross;}
    if(Math.abs(crossSum)<1e-12){const b=bounds(pts);return{x:(b.minX+b.maxX)/2,y:(b.minY+b.maxY)/2};}
    return{x:cx/(3*crossSum),y:cy/(3*crossSum)};
  }
  function pointInPolygon(point,points){
    const pts=normalizePoints(points);if(!point||!finite(point.x)||!finite(point.y)||pts.length<3)return false;
    if(window.A·CEILUtils&&typeof window.A·CEILUtils.pointInPolygon==='function') return window.A·CEILUtils.pointInPolygon(clonePoint(point),pts);
    let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const a=pts[i],b=pts[j];if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;
  }
  function validate(points,options){
    const pts=normalizePoints(points),issues=[];
    if(!Array.isArray(points)) issues.push('points не є масивом');
    if(pts.length<3) issues.push('Для замкненого контуру потрібно щонайменше 3 точки');
    if(pts.length>=3&&area(pts)<=0) issues.push('Площа контуру дорівнює нулю');
    if(sideLengths(pts).some(v=>v<=0)) issues.push('Контур містить сторону нульової довжини');
    return issues;
  }
  // One unfinished side means the room polygon is only a sketch. The
  // perimeter of entered sides is useful while measuring, but its area must
  // never be used to automatically price film or full-contour services.
  function dimensionsStatus(source){
    let data=source&&typeof source==='object'?source:{};
    if(data.state&&typeof data.state==='object')data=data.state;
    else if(typeof data.state==='string'){try{data=JSON.parse(data.state)}catch(_){return {ok:false,missing:[],reason:'invalid_state'}}}
    if(data.circleMode||data.geometry&&data.geometry.type==='circle'){
      const d=Number(data.circleDiamCm||data.circleDiameterCm||data.geometry&&data.geometry.diameterCm);
      return {ok:Number.isFinite(d)&&d>0,missing:[],reason:d>0?'':'missing_circle_diameter'};
    }
    const pts=Array.isArray(data.pts)?data.pts:Array.isArray(data.points)?data.points:Array.isArray(data.realPts)?data.realPts:[];
    const lengths=Array.isArray(data.lengths)?data.lengths:[];
    if(data.closed===false||pts.length<3||lengths.length!==pts.length){
      return {ok:false,missing:[],reason:'unfinished_polygon'};
    }
    const missing=[];
    for(let i=0;i<lengths.length;i++){
      const val=Number(lengths[i]);
      if(!Number.isFinite(val)||val<=0)missing.push(i);
    }
    return {ok:missing.length===0,missing,reason:missing.length?'missing_dimensions':''};
  }
  // One read-only decoder for measured diagonals. Keep the persisted legacy
  // keys unchanged (including old reversed pairs); never count sketch lengths.
  function measuredDiagonals(n,pairs,overrides){
    if(!Number.isInteger(n)||n<3||!Array.isArray(pairs))return [];
    const values=overrides&&typeof overrides==='object'?overrides:{},seen=new Set(),out=[];
    function label(i){let s='',k=i+1;while(k>0){k--;s=String.fromCharCode(65+k%26)+s;k=Math.floor(k/26);}return s;}
    for(const d of pairs){
      if(!Array.isArray(d)||d.length<2)continue;
      const a=Math.min(Number(d[0]),Number(d[1])),b=Math.max(Number(d[0]),Number(d[1]));
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>=n||b-a<2||b-a===n-1)continue;
      const id=a+':'+b;if(seen.has(id))continue;
      const key=label(a)+label(b),reverse=label(b)+label(a);
      const oldA=String.fromCharCode(65+a),oldB=String.fromCharCode(65+b);
      const keys=[key,reverse,oldA+oldB,oldB+oldA];
      let length=0;
      for(const k of keys){const v=Number(values[k]);if(Number.isFinite(v)&&v>0){length=v;break;}}
      if(length>0){seen.add(id);out.push({a,b,key,length});}
    }
    return out;
  }
  // Local rigidity diagnostic for a straight-wall polygon. A full rank is
  // necessary for local uniqueness, not proof of global uniqueness or accuracy.
  // Only entered lengths count; an estimated diagonal is never a measurement.
  function constraintCoverage(points,lengths,measuredPairs){
    const n=Array.isArray(points)?points.length:0;
    if(n<3||n>80||!points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y))||
       !Array.isArray(lengths)||lengths.length!==n||lengths.some(v=>!(Number.isFinite(Number(v))&&Number(v)>0)))
      return {available:false,reason:'incomplete_or_unsupported'};
    const basis=[],seen=new Set(),target=2*n-3;
    function row(a,b){
      const dx=points[b].x-points[a].x,dy=points[b].y-points[a].y,d=Math.hypot(dx,dy);
      if(!(d>1e-8))return null;
      const r=new Float64Array(2*n);r[2*a]=-dx/d;r[2*a+1]=-dy/d;r[2*b]=dx/d;r[2*b+1]=dy/d;return r;
    }
    function residual(r){
      if(!r)return null;
      // Reorthogonalized modified Gram-Schmidt to avoid counting dependent rows.
      for(let pass=0;pass<2;pass++)for(const q of basis){
        let dot=0;for(let k=0;k<r.length;k++)dot+=r[k]*q[k];
        for(let k=0;k<r.length;k++)r[k]-=dot*q[k];
      }
      return Math.hypot(...r);
    }
    function add(a,b){
      const r=row(a,b),norm=residual(r);
      if(norm!==null&&norm>1e-7&&basis.length<target){
        for(let k=0;k<r.length;k++)r[k]/=norm;basis.push(r);return true;
      }
      return false;
    }
    const key=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
    for(let i=0;i<n;i++){seen.add(key(i,(i+1)%n));add(i,(i+1)%n);}
    for(const pair of measuredPairs||[]){
      if(!Array.isArray(pair)||pair.length<2)continue;
      const a=Number(pair[0]),b=Number(pair[1]);
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n||b>=n||a===b||seen.has(key(a,b)))continue;
      seen.add(key(a,b));add(a,b);
    }
    const rank=basis.length,missing=Math.max(0,target-rank);
    // A candidate must lie inside the polygon; touching an unrelated vertex
    // or running along its boundary is not an unobstructed laser sightline.
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    function on(a,b,c){return Math.abs(cross(a,b,c))<1e-8&&c.x>=Math.min(a.x,b.x)-1e-8&&c.x<=Math.max(a.x,b.x)+1e-8&&c.y>=Math.min(a.y,b.y)-1e-8&&c.y<=Math.max(a.y,b.y)+1e-8;}
    function visible(i,j){
      const a=points[i],b=points[j];
      for(let k=0;k<n;k++){
        const l=(k+1)%n;
        if(k===i||l===i||k===j||l===j)continue;
        const c=points[k],d=points[l];
        if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b))return false;
      }
      for(const t of [.1,.5,.9])if(!pointInPolygon({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},points))return false;
      return true;
    }
    // Recommend one independent, well-conditioned measurement at a time.
    // No scan of candidates is needed once the local constraint rank is full.
    let next=null,best=1e-6;
    if(missing)for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){
      if(seen.has(key(i,j))||!visible(i,j))continue;
      const r=row(i,j),v=residual(r);
      if(v!==null&&v>best){best=v;next={a:i,b:j};}
    }
    return {available:true,rank,target,missing,next,locallyConstrained:missing===0};
  }
  function parseState(project){
    if(!project||typeof project!=='object') return null;
    let state=project.state;
    if(typeof state==='string'){try{state=JSON.parse(state);}catch(_){state=null;}}
    return state&&typeof state==='object'?state:project;
  }
  function extract(project){
    const state=parseState(project)||{};
    const circle=!!(state.circleMode||state.geometry&&state.geometry.type==='circle');
    const diameterCm=num(state.circleDiamCm||state.circleDiameterCm||state.geometry&&state.geometry.diameterCm,0);
    const points=normalizePoints(state.realPts||state.points||state.pts||state.geometry&&state.geometry.points||[]);
    const explicitLengths=Array.isArray(state.lengths)?state.lengths.map(v=>num(v,0)).filter(v=>v>=0):[];
    return {state,circle,diameterCm,points,explicitLengths};
  }
  function calculate(input,options){
    const opts=options&&typeof options==='object'?options:{},unitScale=num(opts.unitScale,100),data=Array.isArray(input)?{circle:false,diameterCm:0,points:normalizePoints(input),explicitLengths:[]}:extract(input);
    let rawArea=0,rawPerimeter=0,b=null,sides=[],cornerCount=0,type='empty';
    if(data.circle&&data.diameterCm>0){
      type='circle';const r=data.diameterCm/2;rawArea=Math.PI*r*r;rawPerimeter=Math.PI*data.diameterCm;b={minX:0,maxX:data.diameterCm,minY:0,maxY:data.diameterCm,width:data.diameterCm,height:data.diameterCm};cornerCount=0;
    }else if(data.points.length){
      type='polygon';rawArea=area(data.points);sides=data.explicitLengths.length===data.points.length?data.explicitLengths.slice():sideLengths(data.points);rawPerimeter=sides.reduce((sum,v)=>sum+v,0);b=bounds(data.points);cornerCount=data.points.length;
      const curve=data.state&&window.A·CEILCurveGeometryV306&&window.A·CEILCurveGeometryV306.measureState(data.state);
      if(curve){rawArea=curve.areaCm2;rawPerimeter=curve.perimeterCm;sides=curve.sideLengthsCm;b=curve.boundsCm;}
    }
    const divisor=unitScale>0?unitScale:100;
    return Object.freeze({type,points:data.points.slice(),sideLengthsCm:sides,perimeterCm:rawPerimeter,perimeterM:rawPerimeter/divisor,areaCm2:rawArea,areaM2:rawArea/(divisor*divisor),boundsCm:b,boundsM:b?{minX:b.minX/divisor,maxX:b.maxX/divisor,minY:b.minY/divisor,maxY:b.maxY/divisor,width:b.width/divisor,height:b.height/divisor}:null,cornerCount,centroidCm:type==='polygon'?centroid(data.points):type==='circle'?{x:data.diameterCm/2,y:data.diameterCm/2}:null,issues:type==='polygon'?validate(data.points):[]});
  }
  window.A·CEILGeometry=Object.freeze({normalizePoints,distance,sideLengths,perimeter,signedArea,area,bounds,centroid,pointInPolygon,validate,extract,calculate,dimensionsStatus,constraintCoverage,measuredDiagonals});
})();
