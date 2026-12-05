(function(){
  "use strict";
  if(window.__A_CEIL_HONEST_GEOMETRY_V1)return;
  window.__A_CEIL_HONEST_GEOMETRY_V1=true;
  // Re-entering dimensions must not use a previous solver deformation as intent.
  // Key by the actual output array; room loads, undo and new contours get a new basis.
  var rebuildBases=new WeakMap();
  function pointSignature(list){return list.map(function(p){return p.x+","+p.y}).join(";")}

  function finitePoint(p){return p&&Number.isFinite(Number(p.x))&&Number.isFinite(Number(p.y))}
  function distance(a,b){
    var geometry=window["A·CEILGeometry"];
    return geometry&&typeof geometry.distance==="function"?geometry.distance(a,b):Math.hypot(Number(b.x)-Number(a.x),Number(b.y)-Number(a.y));
  }
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function copyPoints(list){return list.map(function(p){return{x:Number(p.x)||0,y:Number(p.y)||0}})}
  function median(values){
    values=values.filter(function(v){return Number.isFinite(v)&&v>0}).sort(function(a,b){return a-b});
    if(!values.length)return 1;
    var m=Math.floor(values.length/2);
    return values.length%2?values[m]:(values[m-1]+values[m])/2;
  }
  function labelPoint(i){
    var s="",n=i+1;
    while(n>0){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}
    return s;
  }
  function interiorAngle(list,i){
    var n=list.length,a=list[(i-1+n)%n],b=list[i],c=list[(i+1)%n];
    var ax=a.x-b.x,ay=a.y-b.y,bx=c.x-b.x,by=c.y-b.y;
    var la=Math.hypot(ax,ay),lb=Math.hypot(bx,by);if(!la||!lb)return NaN;
    return Math.acos(clamp((ax*bx+ay*by)/(la*lb),-1,1))*180/Math.PI;
  }
  function angleStats(before,after){
    var maxChange=0,maxRightError=0,rightCount=0;
    for(var i=0;i<before.length;i++){
      var a=interiorAngle(before,i),b=interiorAngle(after,i);
      if(!Number.isFinite(a)||!Number.isFinite(b))continue;
      maxChange=Math.max(maxChange,Math.abs(a-b));
      if(Math.abs(a-90)<=6){rightCount++;maxRightError=Math.max(maxRightError,Math.abs(b-90))}
    }
    return{maxChange:maxChange,maxRightError:maxRightError,sourceMostlyRight:rightCount>=Math.max(3,before.length-1)};
  }
  function legacyClosure(source,target){
    var n=source.length,chain=[{x:0,y:0}];
    for(var i=0;i<n-1;i++){
      var dx=source[i+1].x-source[i].x,dy=source[i+1].y-source[i].y,d=Math.hypot(dx,dy)||1;
      chain.push({x:chain[i].x+dx/d*target[i],y:chain[i].y+dy/d*target[i]});
    }
    var implied=distance(chain[n-1],chain[0]),entered=target[n-1];
    return{impliedCm:implied,enteredCm:entered,diffCm:Math.abs(implied-entered),sideLabel:labelPoint(n-1)+labelPoint(0)};
  }
  function polygonFeasibility(target){
    var sum=target.reduce(function(s,v){return s+v},0),max=Math.max.apply(null,target);
    return{ok:max<=sum-max+0.01,sum:sum,max:max,shortBy:Math.max(0,max-(sum-max))};
  }
  function diagonalConstraints(n){
    var out=[],arr=[],overrides={};
    try{arr=Array.isArray(diagonals)?diagonals:[]}catch(_){arr=[]}
    try{overrides=diagonalOverrides||{}}catch(_){overrides={}}
    var geometry=window["A·CEILGeometry"];
    if(geometry&&typeof geometry.measuredDiagonals==="function")return geometry.measuredDiagonals(n,arr,overrides);
    // Standalone solver compatibility when loaded without the app core.
    arr.forEach(function(pair){
      if(!Array.isArray(pair)||pair.length<2)return;
      var a=Number(pair[0]),b=Number(pair[1]);
      if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=n||b>=n||a===b)return;
      var lo=Math.min(a,b),hi=Math.max(a,b),key=labelPoint(lo)+labelPoint(hi),reverseKey=labelPoint(hi)+labelPoint(lo),value=Number(overrides[key]||overrides[reverseKey]);
      if(value>0)out.push({a:a,b:b,length:value,key:key});
    });
    return out;
  }
  function projectPair(points,a,b,target,weight){
    var p=points[a],q=points[b],dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy);
    if(!(d>1e-8)){dx=1;dy=0;d=1}
    var correction=(d-target)/d*.5*(weight==null?1:weight);
    p.x+=dx*correction;p.y+=dy*correction;
    q.x-=dx*correction;q.y-=dy*correction;
  }
  function normalizePose(points,originAngle){
    var tx=points[0].x,ty=points[0].y;
    points.forEach(function(p){p.x-=tx;p.y-=ty});
    var now=Math.atan2(points[1].y,points[1].x),da=originAngle-now,c=Math.cos(da),s=Math.sin(da);
    points.forEach(function(p){var x=p.x,y=p.y;p.x=x*c-y*s;p.y=x*s+y*c});
  }
  function maxConstraintError(points,target,extra){
    var max=0,n=points.length;
    for(var i=0;i<n;i++)max=Math.max(max,Math.abs(distance(points[i],points[(i+1)%n])-target[i]));
    (extra||[]).forEach(function(c){max=Math.max(max,Math.abs(distance(points[c.a],points[c.b])-c.length))});
    return max;
  }
  function maxExtraConstraintError(points,extra){
    var max=0;
    (extra||[]).forEach(function(c){max=Math.max(max,Math.abs(distance(points[c.a],points[c.b])-c.length))});
    return max;
  }
  function wrapAngle(value){
    while(value<=-Math.PI)value+=Math.PI*2;
    while(value>Math.PI)value-=Math.PI*2;
    return value;
  }
  function solveExactOrthogonal(source,target,extra){
    var n=source.length,quarter=Math.PI/2,rawAngles=[],angles=[];
    for(var i=0;i<n;i++){
      var a=source[i],b=source[(i+1)%n];
      if(distance(a,b)<1e-6)return null;
      rawAngles.push(Math.atan2(b.y-a.y,b.x-a.x));
    }
    // If the sketch already contains exact screen-axis walls, a remaining
    // clear oblique edge is intentional. Do not rotate the entire basis to
    // absorb that bevel. Keep the legacy rotated/noisy-room fitting otherwise.
    var axisErrors=rawAngles.map(function(raw){return Math.abs(wrapAngle(raw-Math.round(raw/quarter)*quarter))});
    if(axisErrors.filter(function(e){return e<1e-6}).length>=2&&axisErrors.some(function(e){return e>15*Math.PI/180+1e-8}))return null;
    // Fit the common orthogonal axes to the entire sketch, not the first wall.
    // Search candidate orientations within one quarter-turn; reject genuinely
    // oblique walls rather than silently forcing all edges onto the axes.
    var base=0,best=Infinity,bestMean=Infinity;
    for(var deg=-45;deg<45;deg+=.25){
      var candidate=deg*Math.PI/180,errors=rawAngles.map(function(raw){
        return Math.abs(wrapAngle(raw-candidate-Math.round(wrapAngle(raw-candidate)/quarter)*quarter));
      });
      var worst=Math.max.apply(null,errors),mean=errors.reduce(function(t,e){return t+e*e},0);
      if(worst<best-1e-9||(Math.abs(worst-best)<1e-9&&mean<bestMean)){base=candidate;best=worst;bestMean=mean}
    }
    if(best>15*Math.PI/180)return null;
    // Prefer horizontal/vertical on screen when all sides are close to them.
    if(rawAngles.every(function(raw){return Math.abs(wrapAngle(raw-Math.round(raw/quarter)*quarter))<=15*Math.PI/180}))base=0;
    rawAngles.forEach(function(raw){angles.push(base+Math.round(wrapAngle(raw-base)/quarter)*quarter)});
    var endX=0,endY=0;
    for(var j=0;j<n;j++){endX+=target[j]*Math.cos(angles[j]);endY+=target[j]*Math.sin(angles[j])}
    var closureCm=Math.hypot(endX,endY);
    var seed=[{x:0,y:0}];
    for(var p=0;p<n-1;p++)seed.push({
      x:seed[p].x+target[p]*Math.cos(angles[p]),
      y:seed[p].y+target[p]*Math.sin(angles[p])
    });

    /* Never turn an entered 49 cm wall into 50 cm just to keep mathematical
       right angles.  Preserve every measured length and close the contour by
       the smallest possible angular change from its orthogonal topology. */
    var diagonalMismatch=maxExtraConstraintError(seed,extra||[]);
    // Exact orthogonal solution wins when measured sides and diagonals agree.
    // For incompatible measured diagonals, keep the original measured values
    // and use the existing solver, but never label it exact orthogonal.
    var solved=closureCm<.01&&diagonalMismatch<.025?
      {points:seed,maxErrorCm:maxConstraintError(seed,target,extra||[])}:
      solveClosedPolygon(seed,target,extra||[]);
    solved.orthogonalDiagonalMismatchCm=diagonalMismatch;
    solved.closureCorrectionCm=closureCm;
    solved.maxSideAdjustmentCm=0;
    solved.exactOrthogonal=closureCm<.01&&diagonalMismatch<.025;
    solved.nearOrthogonal=true;
    return solved;
  }
  function solveClosedPolygon(source,target,extra){
    var n=source.length,angles=[];
    for(var i=0;i<n;i++){
      var a=source[i],b=source[(i+1)%n];
      angles.push(Math.atan2(b.y-a.y,b.x-a.x));
    }

    /* Close the vector chain by changing all directions as little as possible.
       Every side is treated equally, so moving the letter A to another corner
       cannot change the resulting area. The whole result is rotated back only
       after solving to keep the orientation drawn by the measurer. */
    var sourceFirstAngle=angles[0];
    for(var step=0;step<320;step++){
      var rx=0,ry=0;
      for(var s=0;s<n;s++){rx+=target[s]*Math.cos(angles[s]);ry+=target[s]*Math.sin(angles[s])}
      if(Math.hypot(rx,ry)<.0001)break;
      var m00=0,m01=0,m11=0;
      for(var j=0;j<n;j++){
        var jx=-target[j]*Math.sin(angles[j]),jy=target[j]*Math.cos(angles[j]);
        m00+=jx*jx;m01+=jx*jy;m11+=jy*jy;
      }
      var det=m00*m11-m01*m01;
      if(Math.abs(det)<1e-9)break;
      var ux=(-rx*m11+ry*m01)/det,uy=(rx*m01-ry*m00)/det;
      for(var k=0;k<n;k++){
        var kx=-target[k]*Math.sin(angles[k]),ky=target[k]*Math.cos(angles[k]);
        var delta=clamp((kx*ux+ky*uy)*.78,-.35,.35);
        angles[k]+=delta;
      }
    }
    var rotateBack=sourceFirstAngle-angles[0];
    for(var r=0;r<n;r++)angles[r]+=rotateBack;
    var result=[{x:0,y:0}];
    for(var p=0;p<n-1;p++)result.push({
      x:result[p].x+target[p]*Math.cos(angles[p]),
      y:result[p].y+target[p]*Math.sin(angles[p])
    });

    /* Confirmed diagonals add real information. Refine the already sensible
       closed solution against them without returning to the tapped template. */
    if(extra.length){
      var firstAngle=angles[0],iterations=Math.max(1800,Math.min(5000,n*420));
      for(var it=0;it<iterations;it++){
        var reverse=it%2===1;
        for(var q=0;q<n;q++){
          var side=reverse?n-1-q:q;
          projectPair(result,side,(side+1)%n,target[side],1);
        }
        for(var e=0;e<extra.length;e++)projectPair(result,extra[e].a,extra[e].b,extra[e].length,.72);
        normalizePose(result,firstAngle);
        if(it>120&&it%30===0&&maxConstraintError(result,target,extra)<.025)break;
      }
    }
    return{points:result,maxErrorCm:maxConstraintError(result,target,extra)};
  }
  function polygonArea(list){
    var geometry=window["A·CEILGeometry"];
    if(geometry&&typeof geometry.area==="function")return geometry.area(list);
    var sum=0;
    for(var i=0;i<list.length;i++){var j=(i+1)%list.length;sum+=list[i].x*list[j].y-list[j].x*list[i].y}
    return Math.abs(sum)/2;
  }
  function fitForCanvas(list){
    var width=750,height=750;
    try{if(cv&&!window.ACEILPcWideViewport){width=Number(ACEILCanvas.width(cv))||width;height=Number(ACEILCanvas.height(cv))||height}}catch(_){}
    var xs=list.map(function(p){return p.x}),ys=list.map(function(p){return p.y});
    var minX=Math.min.apply(null,xs),maxX=Math.max.apply(null,xs),minY=Math.min.apply(null,ys),maxY=Math.max.apply(null,ys);
    var pad=Math.max(56,Math.min(85,Math.min(width,height)*.115));
    var scale=Math.min((width-2*pad)/Math.max(1,maxX-minX),(height-2*pad)/Math.max(1,maxY-minY));
    var usedW=(maxX-minX)*scale,usedH=(maxY-minY)*scale;
    var offX=(width-usedW)/2,offY=(height-usedH)/2;
    return list.map(function(p){return{x:(p.x-minX)*scale+offX,y:(p.y-minY)*scale+offY}});
  }
  function ensureWarning(){
    var el=document.getElementById("aceilGeometryWarning");if(el)return el;
    var canvas=document.getElementById("cv"),host=canvas&&canvas.parentElement;if(!host)return null;
    el=document.createElement("button");el.id="aceilGeometryWarning";el.type="button";
    el.style.cssText="display:none;position:absolute;z-index:24;top:64px;right:12px;width:36px;height:36px;padding:0;border:2px solid rgba(255,255,255,.96);border-radius:50%;background:#fbbf24;color:#78350f;box-shadow:0 5px 16px rgba(120,53,15,.25);font:900 22px/32px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;text-align:center";
    el.innerHTML='<span aria-hidden="true">!</span>';
    el.addEventListener("click",function(){
      var opened=false;
      try{var confidence=window["A·CEILMeasureConfidence"];if(confidence&&typeof confidence.open==="function"){confidence.open();opened=true}}catch(_){}
      if(!opened&&el._aceilWarningResult){try{if(typeof showToast==="function")showToast(el._aceilWarningResult.warning,4800)}catch(_){}}
    });
    host.appendChild(el);
    return el;
  }
  function setWarning(result){
    var el=ensureWarning();if(!el)return;
    var confidence=window["A·CEILMeasureConfidence"],confirmed=confidence&&confidence.isCurrentConfirmed&&confidence.isCurrentConfirmed();
    if(confirmed&&result&&result.warning){
      el.textContent="✓";el.title="Кривизна підтверджена замірником";el.setAttribute("aria-label",el.title);el.style.display="block";el.style.background="#d1fae5";el.style.color="#047857";el.style.borderColor="#fff";return;
    }
    el.textContent="!";
    if(!result||!result.warning){el.style.display="none";el.removeAttribute("title");el.removeAttribute("aria-label");return}
    el._aceilWarningResult=result;
    el.title=result.warning;el.setAttribute("aria-label",result.warning);el.style.display="block";
    el.style.borderColor=result.invalid?"#ef4444":"#fff";
    el.style.background=result.invalid?"#fee2e2":"#fbbf24";
    el.style.color=result.invalid?"#991b1b":"#78350f";
  }
  function notifyWarning(result){
    if(!result||!result.warning)return;
    var confidence=window["A·CEILMeasureConfidence"];if(confidence&&confidence.isCurrentConfirmed&&confidence.isCurrentConfirmed())return;
    try{if(typeof showToast==="function")showToast(result.warning,result.invalid?5600:4800)}catch(_){}
  }
  function finishUi(){
    try{if(typeof updateDiagList==="function")updateDiagList()}catch(_){}
    try{if(typeof updateCornerCount==="function")updateCornerCount()}catch(_){}
    try{if(typeof updateChecks==="function")updateChecks()}catch(_){}
    try{if(typeof draw==="function")draw()}catch(_){}
  }
  // An explicit diagonal edit must not replace a valid outline with a
  // self-intersecting, collapsed or mirrored contour, even at low residual.
  function safeExplicitContour(source,candidate){
    var core=window["A·CEILGeometry"];
    if(!core||candidate.length!==source.length||candidate.some(function(p){return !p||!Number.isFinite(p.x)||!Number.isFinite(p.y)}))return false;
    var before=core.signedArea(source),after=core.signedArea(candidate);
    if(!Number.isFinite(before)||!Number.isFinite(after)||Math.abs(after)<1e-4||before*after<=0)return false;
    function turn(a,b,c){var d=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);return Math.abs(d)<1e-6?0:Math.sign(d)}
    function on(a,b,c){return c.x>=Math.min(a.x,b.x)-1e-6&&c.x<=Math.max(a.x,b.x)+1e-6&&c.y>=Math.min(a.y,b.y)-1e-6&&c.y<=Math.max(a.y,b.y)+1e-6}
    function intersects(a,b,c,d){
      var u=turn(a,b,c),v=turn(a,b,d),w=turn(c,d,a),z=turn(c,d,b);
      return (u*v<0&&w*z<0)||(!u&&on(a,b,c))||(!v&&on(a,b,d))||(!w&&on(c,d,a))||(!z&&on(c,d,b));
    }
    for(var i=0;i<candidate.length;i++){
      var ni=(i+1)%candidate.length;
      if(distance(candidate[i],candidate[ni])<1e-6)return false;
      for(var j=i+1;j<candidate.length;j++){
        var nj=(j+1)%candidate.length;
        if(ni===j||nj===i)continue;
        if(intersects(candidate[i],candidate[ni],candidate[j],candidate[nj]))return false;
      }
    }
    return true;
  }
  function honestRebuild(options){
    try{
      if(!closed||circleMode||!Array.isArray(pts)||pts.length<3){
        window.A_CEIL_HonestGeometry.lastResult=null;setWarning(null);return;
      }
      var n=pts.length,previous=rebuildBases.get(pts),source=copyPoints(pts),target=[];
      if(previous&&previous.signature===pointSignature(pts))source=copyPoints(previous.source);
      // Diagnostics belong to the current set of dimensions, never the last build.
      window.A_CEIL_HonestGeometry.lastResult=null;setWarning(null);
      for(var i=0;i<n;i++){
        var value=Number(lengths[i]);
        if(!(Number.isFinite(value)&&value>0)){
          var missing=[];
          for(var m=0;m<n;m++)if(!(Number(lengths[m])>0))missing.push(labelPoint(m)+labelPoint((m+1)%n));
          realPts=[];
          // Never keep the former room's displayed area: every automatic
          // film/estimate reader must see an incomplete, not billable contour.
          var pendingArea=document.getElementById("area");
          if(pendingArea)pendingArea.textContent="—";
          var warning={pendingMeasurements:true,unconfirmedGeometry:true,
            missingSides:missing.slice(),warning:"⚠️ Не введені розміри "+missing.join(", ")+
              ". Площа й автоматичний прорахунок полотна ще недоступні."};
          window.A_CEIL_HonestGeometry.lastResult=warning;
          setWarning(warning);finishUi();
          try{
            if(typeof autoFillNomenclature==="function")autoFillNomenclature({silent:true});
            if(typeof recalcElemTotal==="function")recalcElemTotal();
          }catch(_){window.__diagSilent&&window.__diagSilent(_)}
          return warning;
        }
      }
      for(var j=0;j<n;j++)target.push(Number(lengths[j]));
      var beforeClosure=legacyClosure(source,target),feasible=polygonFeasibility(target),extra=diagonalConstraints(n);
      if(!feasible.ok){
        var invalid={invalid:true,warning:"❌ Контур неможливо замкнути: найдовша сторона більша за суму інших на "+Math.round(feasible.shortBy)+" см"};
        window.A_CEIL_HonestGeometry.lastResult=invalid;setWarning(invalid);notifyWarning(invalid);
        var areaEl=document.getElementById("area");if(areaEl)areaEl.textContent="—";
        finishUi();return;
      }
      var solved=solveExactOrthogonal(source,target,extra)||solveClosedPolygon(source,target,extra);
      if(options&&options.preserveOnConflict&&(!Number.isFinite(solved.maxErrorCm)||solved.maxErrorCm>1.5||!safeExplicitContour(pts,solved.points))){
        var rejected={invalid:true,warning:"❌ Контрольна діагональ не узгоджується з розмірами стін. Перевірте замір.",maxSideErrorCm:solved.maxErrorCm};
        window.A_CEIL_HonestGeometry.lastResult=rejected;
        setWarning(rejected);finishUi();notifyWarning(rejected);return rejected;
      }
      realPts=copyPoints(solved.points);
      pts=fitForCanvas(realPts);
      rebuildBases.set(pts,{source:copyPoints(source),signature:pointSignature(pts)});
      var area=polygonArea(realPts),areaEl2=document.getElementById("area");
      if(areaEl2)areaEl2.textContent=(area/1e4).toFixed(2);
      var stats=angleStats(source,pts);
      /* Up to 5 cm is absorbed without skewing a right-angled contour. Above
         that limit the user gets a measurement warning. */
      var closureTolerance=5;
      var changed=!solved.exactOrthogonal&&(
        solved.nearOrthogonal?solved.closureCorrectionCm>closureTolerance:beforeClosure.diffCm>closureTolerance
      );
      var result={
        invalid:solved.maxErrorCm>1.5,
        closureBefore:beforeClosure,
        maxSideErrorCm:Math.max(solved.maxErrorCm,solved.maxSideAdjustmentCm||0),
        closureCorrectionCm:solved.closureCorrectionCm||0,
        maxAngleChange:stats.maxChange,
        areaCm2:area,
        warning:""
      };
      if(result.invalid){
        result.warning="❌ Розміри суперечать контрольним вимірам. Максимальна похибка "+solved.maxErrorCm.toFixed(1)+" см";
      }else if(solved.nearOrthogonal&&solved.orthogonalDiagonalMismatchCm>5&&extra.length){
        result.unconfirmedGeometry=true;
        result.warning="⚠️ Введена діагональ не узгоджується з прямими кутами (різниця "+solved.orthogonalDiagonalMismatchCm.toFixed(1)+" см). Перевірте замір; косина не підтверджена.";
      }else if(changed&&extra.length===0){
        result.unconfirmedGeometry=true;
        result.warning="ℹ️ Кімната має значний перекіс. Введіть реальну діагональ для підтвердження форми та площі";
      }else if(n>3&&extra.length===0&&!solved.exactOrthogonal&&!stats.sourceMostlyRight){
        result.unconfirmedGeometry=true;
        result.warning="⚠️ Косі стіни не підтверджені діагоналлю — площа орієнтовна";
      }
      window.A_CEIL_HonestGeometry.lastResult=result;
      if(result.invalid){
        var invalidArea=document.getElementById("area");
        if(invalidArea)invalidArea.textContent="—";
        try{
          if(typeof autoFillNomenclature==="function")autoFillNomenclature({silent:true});
          if(typeof recalcElemTotal==="function")recalcElemTotal();
        }catch(_){window.__diagSilent&&window.__diagSilent(_)}
      }
      /* Guidance is available on tap from the canvas icon.  Only a truly
         contradictory measurement interrupts the measurer with a toast. */
      setWarning(result);finishUi();if(result.invalid)notifyWarning(result);
      return result;
    }catch(error){
      try{window.__diagSilent&&window.__diagSilent(error)}catch(_){}
    }
  }
  function syncWarning(){
    try{
      if(!closed||circleMode||!Array.isArray(pts)||pts.length<3){
        window.A_CEIL_HonestGeometry.lastResult=null;setWarning(null);return;
      }
    }catch(_){window.A_CEIL_HonestGeometry.lastResult=null;setWarning(null);return}
    var current=window.A_CEIL_HonestGeometry.lastResult;
    if(current&&current.warning){setWarning(current);return}
    try{
      if(pts.length<4){setWarning(null);return}
      var hasManual=false;Object.keys(diagonalOverrides||{}).forEach(function(key){if(Number(diagonalOverrides[key])>0)hasManual=true});
      var crooked=false;for(var i=0;i<pts.length;i++){var a=interiorAngle(pts,i);if(Number.isFinite(a)&&Math.abs(a-90)>3){crooked=true;break}}
      setWarning(crooked&&!hasManual?{unconfirmedGeometry:true,warning:"ℹ️ Коса кімната — введіть реальну діагональ для підтвердження форми та площі"}:null);
    }catch(_){}
  }
  function clearWarningState(){
    rebuildBases=new WeakMap();
    window.A_CEIL_HonestGeometry.lastResult=null;
    setWarning(null);
  }

  window.A_CEIL_HonestGeometry={
    version:"1.8",
    solve:solveClosedPolygon,
    solveExactOrthogonal:solveExactOrthogonal,
    safeExplicitContour:safeExplicitContour,
    closure:legacyClosure,
    rebuild:honestRebuild,
    sync:syncWarning,
    clear:clearWarningState,
    lastResult:null
  };
  try{rebuild=honestRebuild}catch(_){}
  window.rebuild=honestRebuild;
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",syncWarning,{once:true});else syncWarning();
  document.addEventListener("visibilitychange",function(){if(!document.hidden)syncWarning()});
})();
