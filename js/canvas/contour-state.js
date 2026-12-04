(function () {
  'use strict';
  function clearOpenCurves() {
    if (typeof closed === 'undefined' || closed) return;
    if (Array.isArray(wallTypes)) {
      wallTypes.length = 0;
      for (var i = 0; i < Math.max(0, pts.length - 1); i++) wallTypes.push('straight');
    }
    if (Array.isArray(arcPoints)) {
      arcPoints.length = 0;
      for (var j = 0; j < Math.max(0, pts.length - 1); j++) arcPoints.push([]);
    }
  }
  function reset() {
    var project = typeof _activeObjectId !== 'undefined' && _activeObjectId != null ? String(_activeObjectId) : 'none';
    var room = typeof _activeRoomId !== 'undefined' && _activeRoomId != null ? String(_activeRoomId) : 'single';
    window.A·CEILCurves = {};
    window.A·CEILComplexWalls = {};
    try {
      localStorage.removeItem('A·CEIL_curves_v1::' + project + '::' + room);
      localStorage.removeItem('A·CEIL_complex_walls_v1::' + project + '::' + room);
    } catch (error) { if (window.__diagSilent) window.__diagSilent(error); }
  }
  // Sketch-only assistance. Measurements, saved geometry and curves never pass here.
  var sketchSnap=true;
  function snapEnabled() { return sketchSnap; }
  function setSnap(value) {
    sketchSnap=value!==false;
    if(window.ACEILPcView)window.ACEILPcView.snap=sketchSnap;
    document.querySelectorAll('#aceilSketchSnap, #aceilPcViewControls [data-view="snap"]').forEach(function(el){el.checked=sketchSnap;});
  }
  function axis(a,b) {
    var dx=b.x-a.x,dy=b.y-a.y;
    if(Math.abs(dx)<1e-6&&Math.abs(dy)>1e-6)return 'v';
    if(Math.abs(dy)<1e-6&&Math.abs(dx)>1e-6)return 'h';
    return null;
  }
  function orient(a,b,c) {return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
  function onSegment(a,b,c) {
    return Math.abs(orient(a,b,c))<1e-6&&c.x>=Math.min(a.x,b.x)-1e-6&&c.x<=Math.max(a.x,b.x)+1e-6&&c.y>=Math.min(a.y,b.y)-1e-6&&c.y<=Math.max(a.y,b.y)+1e-6;
  }
  function intersects(a,b,c,d) {
    var u=orient(a,b,c),v=orient(a,b,d),w=orient(c,d,a),z=orient(c,d,b);
    return (u*v<0&&w*z<0)||onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
  }
  function simplePolygon(list) {
    var n=list.length,area=0;
    for(var i=0;i<n;i++){
      var a=list[i],b=list[(i+1)%n];
      if(Math.hypot(b.x-a.x,b.y-a.y)<1e-6)return false;
      var c=list[(i+2)%n];
      if(Math.abs(orient(a,b,c))<1e-6&&((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))<0)return false;
      area+=a.x*b.y-b.x*a.y;
      for(var j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        if(intersects(a,b,list[j],list[(j+1)%n]))return false;
      }
    }
    return Math.abs(area)>1e-6;
  }
  function closingPoint(list,tolerance) {
    if(list.length<3)return null;
    var first=list[0],last=list[list.length-1],prev=list[list.length-2];
    if(axis(last,first))return simplePolygon(list)?{x:last.x,y:last.y}:null;
    var direction=axis(prev,last),p={x:last.x,y:last.y};
    if(direction==='v')p.y=first.y;
    else if(direction==='h')p.x=first.x;
    else return null;
    if(Math.hypot(p.x-last.x,p.y-last.y)>tolerance)return null;
    if((p.x-prev.x)*(last.x-prev.x)+(p.y-prev.y)*(last.y-prev.y)<=0)return null;
    var candidate=list.slice(0,-1).concat([p]);
    return axis(p,first)&&simplePolygon(candidate)?p:null;
  }
  function snapPoint(list,point,tolerance) {
    if(!list.length||!snapEnabled())return {x:point.x,y:point.y};
    var last=list[list.length-1],dx=point.x-last.x,dy=point.y-last.y;
    var p=Math.abs(dx)>=Math.abs(dy)?{x:point.x,y:last.y}:{x:last.x,y:point.y};
    if(p.x===last.x&&p.y===last.y)return null;
    // When the new corner is near the first wall's alignment, show the
    // prospective closing edge straight before the final tap.
    if(list.length>=3&&tolerance>0){
      var aligned=closingPoint(list.concat([p]),tolerance);
      if(aligned)p=aligned;
    }
    return p;
  }
  ACEILCanvas.beforeDraw('open-contour-curves', clearOpenCurves);
  window.ACEILContour = Object.freeze({reset:reset,snapEnabled:snapEnabled,setSnap:setSnap,snapPoint:snapPoint,closingPoint:closingPoint});
})();
