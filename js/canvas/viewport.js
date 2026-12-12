/* Logical drawing units are independent of the screen's backing-store pixels.
   Report exporters temporarily resize the canvas; those sizes remain unmanaged. */
(function () {
  'use strict';
  var canvas = null, logicalWidth = 750, logicalHeight = 750, ratio = 1;
  var resizeFrame = 0, before = new Map(), after = new Map();
  function managed(c) {
    return c === canvas && c.width === Math.round(logicalWidth * ratio) &&
      c.height === Math.round(logicalHeight * ratio);
  }
  function width(c) { return managed(c) ? logicalWidth : c.width; }
  function height(c) { return managed(c) ? logicalHeight : c.height; }
  function scale(c) { return managed(c) ? ratio : 1; }
  function screenTransform(c) {
    var r = scale(c.canvas);
    c.setTransform(r, 0, 0, r, 0, 0);
  }
  function resize() {
    if (!canvas || (typeof _reportMode !== 'undefined' && _reportMode) ||
        window.__A·CEILReportRendering) return;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    var next = Math.max(1, Math.min(3, Math.ceil(rect.width * (window.devicePixelRatio || 1) / logicalWidth)));
    ratio = next;
    var w = Math.round(logicalWidth * ratio), h = Math.round(logicalHeight * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      if (typeof requestDraw === 'function') requestDraw();
    }
  }
  function scheduleResize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(resize);
  }
  function setSize(w, h) {
    logicalWidth = Math.max(1, Number(w) || 750);
    logicalHeight = Math.max(1, Number(h) || 750);
    resize();
  }
  function run(hooks) {
    hooks.forEach(function (fn) {
      try { fn(); } catch (error) {
        if (window.__diagSilent) window.__diagSilent(error);
      }
    });
  }
  function render(scene, context) {
    run(before);
    context.save();
    try {
      screenTransform(context);
      scene();
      run(after);
    } finally { context.restore(); }
  }
  function init() {
    canvas = document.getElementById('cv');
    if (!canvas) return;
    resize();
    window.addEventListener('resize', scheduleResize, {passive: true});
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(scheduleResize).observe(canvas);
    }
  }
  window.ACEILCanvas = Object.freeze({
    width: width, height: height, scale: scale, setSize: setSize,
    screenTransform: screenTransform, render: render,
    beforeDraw: function (name, fn) { before.set(name, fn); },
    afterDraw: function (name, fn) { after.set(name, fn); },
    inspect: function () { return {width:logicalWidth, height:logicalHeight, pixelRatio:ratio,
      before:Array.from(before.keys()), after:Array.from(after.keys())}; }
  });
  // A plan created on an ultrawide PC can contain points outside the old
  // 750-unit board. On mobile, fit newly loaded out-of-bounds contours using
  // camera only. Do not normalize points or re-run measurements.
  var lastMobilePoints=null;
  after.set("mobile-fit-wide-project",function(){
    if(matchMedia("(min-width:1024px)").matches||window.__A·CEILReportRendering||
       typeof _reportMode==="undefined"||_reportMode||!closed||circleMode||pts.length<3||lastMobilePoints===pts)return;
    lastMobilePoints=pts;
    var ref=pts,w=width(canvas),h=height(canvas);
    var xs=pts.map(function(p){return p.x}),ys=pts.map(function(p){return p.y});
    var left=Math.min.apply(null,xs),right=Math.max.apply(null,xs),top=Math.min.apply(null,ys),bottom=Math.max.apply(null,ys);
    if(left>=0&&top>=0&&right<=w&&bottom<=h)return;
    requestAnimationFrame(function(){
      if(pts!==ref||!closed||_reportMode||window.__A·CEILReportRendering||matchMedia("(min-width:1024px)").matches)return;
      var k=Math.min((w*.80)/Math.max(1,right-left),(h*.80)/Math.max(1,bottom-top),5);
      if(!(k>0))return;
      viewScale=k;viewOffsetX=w/2-(left+right)/2*k;viewOffsetY=h/2-(top+bottom)/2*k;
      requestDraw();
    });
  });
  document.addEventListener('DOMContentLoaded', init, {once:true});
})();

// Measurement-only preview camera. No editor transforms, history or geometry writes.
(function(){
'use strict';
function fit(points,w,h,pad,max){var xs=points.map(p=>p.x),ys=points.map(p=>p.y),l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);var k=Math.min((w-2*pad)/Math.max(1,r-l),(h-2*pad)/Math.max(1,b-t),max||Infinity);return {k:k,x:w/2-(l+r)/2*k,y:h/2-(t+b)/2*k};}
function target(points,a,b,w,h,focus){var full=fit(points,w,h,Math.min(w,h)*.11);if(!focus)return full;return fit([points[a],points[b]],w,h,Math.min(w,h)*.20,full.k*12);}
function pair(points,key,name){for(var i=0;i<points.length;i++)for(var j=i+1;j<points.length;j++)if(name(i)+name(j)===key||name(j)+name(i)===key)return [i,j];return null;}
function render(c,points,a,b,cam,opt){var w=c.canvas.width,h=c.canvas.height, dark=document.documentElement.dataset.aceilTheme==='dark',fg=dark?'#dbeafe':'#263b55',bg=dark?'#101c2b':'#f4f8fd',accent='#e44756',u=Math.max(1,w/440);
 function xy(p,q){return {x:p.x*q.k+q.x,y:p.y*q.k+q.y};}
 function contour(q,mini){c.beginPath();points.forEach((p,i)=>{var s=xy(p,q);i?c.lineTo(s.x,s.y):c.moveTo(s.x,s.y);});c.closePath();c.fillStyle=dark?'#223751':'#e2edfa';c.fill();c.strokeStyle=fg;c.lineWidth=(mini?1.1:1.7)*u;c.stroke();var p=xy(points[a],q),r=xy(points[b],q);c.beginPath();c.moveTo(p.x,p.y);c.lineTo(r.x,r.y);c.strokeStyle=accent;c.lineWidth=(mini?2:4)*u;c.lineCap='round';if(opt.diagonal)c.setLineDash([7*u,5*u]);c.stroke();c.setLineDash([]);if(!mini){for(var i of [a,b]){var t=xy(points[i],q);c.beginPath();c.arc(t.x,t.y,12*u,0,2*Math.PI);c.fillStyle=accent;c.fill();c.font='bold '+12*u+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(opt.name(i),t.x,t.y);} }}
 c.save();c.fillStyle=bg;c.fillRect(0,0,w,h);contour(cam,false);if(opt.minimap!==false&&opt.focus&&h>70){var mw=Math.min(w*.25,105*u),mh=Math.min(h*.25,85*u),x=8*u,y=h-mh-8*u;c.save();c.translate(x,y);c.fillStyle=bg;c.fillRect(0,0,mw,mh);c.strokeStyle=fg;c.lineWidth=u;c.strokeRect(0,0,mw,mh);contour(fit(points,mw,mh,8*u),true);c.restore();}c.restore();
}
function diagonal(key,a,b){var modal=document.getElementById('diagEditModal'),label=document.getElementById('diagEditLabel');if(!modal||!label)return;var canvas=document.getElementById('aceilDiagFocus');if(!canvas){canvas=document.createElement('canvas');canvas.id='aceilDiagFocus';canvas.style.cssText='display:block;width:100%;height:auto;max-height:140px;object-fit:contain;margin:0 0 8px;border-radius:10px';canvas.width=640;canvas.height=260;label.before(canvas);}
 var p=typeof pts!=='undefined'?pts:[],valid=Number.isInteger(a)&&Number.isInteger(b)&&a!==b&&p[a]&&p[b],ab=valid?[a,b]:pair(p,key,N);canvas.hidden=true;canvas.style.display='none';if(!ab||!p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y))||wallTypes.some(t=>t==='arc'))return;canvas.hidden=false;canvas.style.display='block';render(canvas.getContext('2d'),p,ab[0],ab[1],target(p,ab[0],ab[1],640,260,true),{name:NL,diagonal:true,focus:true});
}
function keyValue(value,key,replace){var raw=String(value||'');if(key==='⌫')return raw.slice(0,-1);if(!/^[0-9,]$/.test(key))return null;if(replace)raw='';if(key===','){if(/[.,]/.test(raw))return null;return (raw||'0')+',';}if(raw.length>=12)return null;return raw==='0'?key:raw+key;}
window.ACEILMeasureFocus=Object.freeze({fit,target,pair,render,diagonal,keyValue});
})();
