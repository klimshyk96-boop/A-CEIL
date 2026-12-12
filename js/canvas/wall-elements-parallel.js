
(function(){
  'use strict';
  if(window.__A_CEIL_WallElementsParallelLanes20260828) return;
  window.__A_CEIL_WallElementsParallelLanes20260828 = true;

  var FALLBACK = ['#16a34a','#7c3aed','#d97706','#2563eb','#dc2626','#0891b2'];
  function num(v){ v=Number(v); return Number.isFinite(v)?v:0; }
  function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
  function getPts(){ try{return Array.isArray(pts)?pts:[]}catch(_){return []} }
  function getMarks(){
    try{ if(typeof wallMarks!=='undefined' && Array.isArray(wallMarks)) return wallMarks; }catch(_){ }
    return Array.isArray(window.wallMarks)?window.wallMarks:[];
  }
  function getSideLen(i,a,b){
    try{ if(typeof _sideLenCm==='function'){ var v=Number(_sideLenCm(i)); if(v>0)return v; } }catch(_){ }
    try{ if(Array.isArray(lengths) && Number(lengths[i])>0)return Number(lengths[i]); }catch(_){ }
    return Math.hypot(num(b.x)-num(a.x),num(b.y)-num(a.y))||1;
  }
  function color(v,i){
    v=String(v||'').trim();
    return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)?v:FALLBACK[Math.abs(i||0)%FALLBACK.length];
  }
  function rr(c,x,y,w,h,r){
    c.beginPath();
    if(c.roundRect)c.roundRect(x,y,w,h,r); else c.rect(x,y,w,h);
  }
  function geometry(m){
    var p=getPts();
    if(p.length<2||!m||m.openingKind)return null;
    var i=Number(m.sideIndex)||0, a=p[i], b=p[(i+1)%p.length];
    if(!a||!b)return null;
    var sideLen=getSideLen(i,a,b), len=Math.max(0,Number(m.lenCm)||0), allowOverhang=/карниз/i.test(String(m.type||""));
    var off=allowOverhang?num(m.offsetCm):Math.max(0,Number(m.offsetCm)||0);
    if(!sideLen||!len)return null;
    if(!allowOverhang&&off+len>sideLen)off=Math.max(0,sideLen-len);
    var t1=allowOverhang?off/sideLen:clamp(off/sideLen,0,1);
    var t2=allowOverhang?(off+len)/sideLen:clamp((off+len)/sideLen,0,1);
    var dx=num(b.x)-num(a.x), dy=num(b.y)-num(a.y), L=Math.hypot(dx,dy)||1;
    var nx=-dy/L, ny=dx/L;
    var x1=num(a.x)+dx*t1, y1=num(a.y)+dy*t1, x2=num(a.x)+dx*t2, y2=num(a.y)+dy*t2;
    var mx=(x1+x2)/2, my=(y1+y2)/2;
    // The mean of polygon VERTICES is not guaranteed to lie inside a
    // concave ceiling. On a recessed wall (e.g. HI on the 18-sided plan),
    // using that point silently puts the positive 10 cm distance OUTSIDE.
    // The signed shoelace area fixes the interior side of EVERY directed
    // edge of a simple polygon, irrespective of concave/re-entrant corners.
    // Canvas Y grows downward: positive signed area means left normal
    // (-dy, dx) points INWARD; negative signed area means right normal.
    var twiceArea=0;
    if(p.length>=3){
      for(var k=0;k<p.length;k++){
        var v=p[k],w=p[(k+1)%p.length];
        twiceArea+=num(v.x)*num(w.y)-num(w.x)*num(v.y);
      }
    }
    if(Math.abs(twiceArea)>1e-4){
      if(twiceArea>0){nx=-nx;ny=-ny;} // keep nx/ny as OUTWARD normals
    }else{
      // For an open/degenerate figure there is no reliable interior.
      // Preserve the old approximate placement rather than inventing one.
      var cx=p.reduce(function(s,q){return s+num(q.x)},0)/(p.length||1);
      var cy=p.reduce(function(s,q){return s+num(q.y)},0)/(p.length||1);
      if((cx-mx)*nx+(cy-my)*ny>0){nx=-nx;ny=-ny;}
    }
    return {i:i,x1:x1,y1:y1,x2:x2,y2:y2,mx:mx,my:my,nx:nx,ny:ny,dx:dx,dy:dy,len:len,pxPerCm:L/sideLen};
  }
  function laneIndex(list, mark, geom){
    var idx=0;
    for(var j=0;j<list.length;j++){
      var q=list[j];
      if(q===mark) return idx;
      var g=geometry(q);
      if(g && g.i===geom.i) idx++;
    }
    return idx;
  }
  function displayedGeometry(list,mark){
    var g=geometry(mark);if(!g)return null;
    var requested=Math.max(0,Number(mark.wallDistanceCm)||0);
    var lane=laneIndex(list,mark,g);
    /* Zero means exactly on the selected wall.  The former automatic 7 px
       lane made one cornice look like two parallel cornices because the
       legacy renderer also paints the wall-bound stroke.  Only an explicitly
       entered distance may move the element away from the wall. */
    var dist=requested>0?requested*g.pxPerCm:0;
    var sx=-g.nx*dist,sy=-g.ny*dist;
    return {i:g.i,x1:g.x1+sx,y1:g.y1+sy,x2:g.x2+sx,y2:g.y2+sy,mx:g.mx+sx,my:g.my+sy,nx:g.nx,ny:g.ny,dx:g.dx,dy:g.dy,len:g.len,pxPerCm:g.pxPerCm,lane:lane};
  }
  function drawLabel(c,g,m,col,lane,report){
    var title=String(m.type||'Елемент').replace(/\s+/g,' ').trim()||'Елемент';
    c.save();
    c.font='800 10px -apple-system,BlinkMacSystemFont,Arial';
    var rawW=Math.min(Math.max(74,c.measureText(title).width+22),184), rawH=report?40:24;
    var vertical=Math.abs(g.dy)>1.15*Math.abs(g.dx);
    // Put labels in separate rows too: 24px, 52px, 80px... from the wall.
    var labelDist=24 + lane*28;
    var lx=g.mx-g.nx*labelDist, ly=g.my-g.ny*labelDist;
    var cw=(c.canvas&&ACEILCanvas.width(c.canvas))||9999, ch=(c.canvas&&ACEILCanvas.height(c.canvas))||9999;
    var boxW=vertical?rawH:rawW, boxH=vertical?rawW:rawH;
    lx=clamp(lx,10+boxW/2,cw-10-boxW/2);
    ly=clamp(ly,10+boxH/2,ch-10-boxH/2);
    c.translate(lx,ly);
    if(vertical)c.rotate(-Math.PI/2);
    c.fillStyle='rgba(255,255,255,.97)';
    rr(c,-rawW/2,-rawH/2,rawW,rawH,8); c.fill();
    c.strokeStyle=col; c.lineWidth=1.15;
    rr(c,-rawW/2,-rawH/2,rawW,rawH,8); c.stroke();
    c.fillStyle=col; c.textAlign='center'; c.textBaseline='middle';
    c.font='800 10px -apple-system,BlinkMacSystemFont,Arial';
    c.fillText(title,0,report?-7:0);
    if(report){c.font='700 10px Arial';c.fillStyle='#0f172a';c.fillText(window._formatReportCm(g.len)+' см',0,9);}
    c.restore();
  }

  window.drawWallMarks=function(c){
    try{
      var report=typeof _reportMode!=='undefined'&&!!_reportMode;
      if(report&&typeof _loadRS==='function'&&_loadRS().showWallMarks===false)return;
      var list=getMarks(), p=getPts();
      if(!Array.isArray(list)||!list.length||p.length<2)return;
      c.save();
      c.lineCap='round'; c.lineJoin='round'; c.setLineDash([]);
      list.forEach(function(m,i){
        var g=displayedGeometry(list,m); if(!g)return;
        var lane=g.lane;
        var col=color(m.color,i);
        c.strokeStyle=col; c.lineWidth=5.8;
        c.beginPath(); c.moveTo(g.x1,g.y1); c.lineTo(g.x2,g.y2); c.stroke();
        drawLabel(c,g,m,col,lane,report);
      });
      c.restore();
    }catch(e){
      try{c.restore()}catch(_){ }
      try{window.__diagSilent&&window.__diagSilent(e)}catch(_){ }
    }
  };
  try{ drawWallMarks=window.drawWallMarks; }catch(_){ }

  /* Keep tap editing aligned with the actually drawn (possibly offset)
     segment. This generic hit test works for present and future wall types
     because placement belongs to the mark, not to a preset name. */
  window.findWallMarkHit=function(x,y){
    var list=getMarks(),best={idx:-1,dist:Infinity};
    list.forEach(function(mark,index){
      var g=displayedGeometry(list,mark);if(!g)return;
      var d=(function(px,py,a,b){
        var vx=b.x-a.x,vy=b.y-a.y,c2=vx*vx+vy*vy||1;
        var t=clamp(((px-a.x)*vx+(py-a.y)*vy)/c2,0,1);
        return Math.hypot(px-(a.x+t*vx),py-(a.y+t*vy));
      })(x,y,{x:g.x1,y:g.y1},{x:g.x2,y:g.y2});
      if(d<best.dist)best={idx:index,dist:d};
    });
    return best.dist<=34?best.idx:-1;
  };
  try{findWallMarkHit=window.findWallMarkHit;}catch(_){ }

  /* Wall elements now share the same placement in the canvas and report.
     The old report-only bindings redrew the whole curved wall in the mark's
     colour, and painted a second element without its wallDistanceCm. Light
     marks themselves are rendered separately by drawLightMarks. */
  window.drawLightBindings=function(){};
  try{drawLightBindings=window.drawLightBindings;}catch(_){ }
})();
