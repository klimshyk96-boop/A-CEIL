/* A·CEIL auto-fill pipeline: the ONE owner of window.autoFillNomenclature (built on core/007 pipeline factory).
   Stages are registered by 110 (linear), 140 (universal), 148 (colorFix), 170 (cornices), 179 (insertChoice), 187 (filmFix).
   Changing the order changes estimate results: update tests/golden.json deliberately. */
(function(){
"use strict";
var NS="A\u00b7CEIL",root=window[NS]||(window[NS]={});
if(root.autofill||!root.pipeline)return;
var base=window.autoFillNomenclature||(typeof autoFillNomenclature==="function"?autoFillNomenclature:null);
if(typeof base!=="function")return; /* same outcome as the old wrappers: nothing gets installed without a base */
root.autofill=root.pipeline.define("autoFillNomenclature",{order:["linear","universal","colorFix","cornices","insertChoice","filmFix"],base:base});
// Stage 1 of a shared calculation context. Explicit read-only capture for
// parity tests and future pure rules. Do not replace any legacy input or run
// a second mutating calculation. No persistence, cache, or cloud calls.
function freezeTree(value){
  if(value&&typeof value==="object"){
    Object.keys(value).forEach(function(key){freezeTree(value[key])});
    Object.freeze(value);
  }
  return value;
}
function capture(input){
  if(!input||typeof input!=="object")throw new TypeError("calculation input required");
  return freezeTree(JSON.parse(JSON.stringify(input)));
}
function captureCurrent(){
  return capture({
    geometry:{pts:pts,realPts:realPts,lengths:lengths,closed:closed,circleMode:circleMode,
      circleDiamCm:circleDiamCm,wallTypes:wallTypes,arcPoints:arcPoints,diagonals:diagonals,diagonalOverrides:diagonalOverrides},
    layout:{lightMarks:lightMarks,wallMarks:wallMarks,linearElements:linearElements,
      ceilingCornices:Array.isArray(window.ceilingCornices)?window.ceilingCornices:[]},
    estimate:{items:elemItems,groups:elemGroups},
    autoEnabled:!window.A_CEIL_AutoCount||window.A_CEIL_AutoCount.isEnabled(),
    display:{area:document.getElementById("area")?.textContent||"",
      perimeter:document.getElementById("per")?.textContent||"",
      inCorners:document.getElementById("inCorners")?.textContent||"",
      outCorners:document.getElementById("outCorners")?.textContent||""}
  });
}
// Compare complete estimate rows, not just totals: offsetting mistakes,
// changed prices, manual flags and material selection must remain visible.
function compareEstimates(reference,candidate){
  function index(estimate){
    if(!estimate||!Array.isArray(estimate.items)||!Array.isArray(estimate.groups))throw new TypeError("estimate items and groups required");
    function rows(list){
      var map=new Map();
      list.forEach(function(row){
        if(!row||row.id==null||String(row.id)===""||map.has(String(row.id)))throw new Error("missing or duplicate estimate id");
        map.set(String(row.id),row);
      });
      return map;
    }
    return {items:rows(estimate.items),groups:rows(estimate.groups)};
  }
  var a=index(reference),b=index(candidate),differences=[];
  function equal(x,y){
    if(Object.is(x,y))return true;
    if(!x||!y||typeof x!=="object"||typeof y!=="object"||Array.isArray(x)!==Array.isArray(y))return false;
    var keys=Object.keys(x).sort(),other=Object.keys(y).sort();
    return keys.length===other.length&&keys.every(function(k,i){return k===other[i]&&equal(x[k],y[k])});
  }
  ["items","groups"].forEach(function(kind){
    var ids=new Set([...a[kind].keys(),...b[kind].keys()]);
    if(!equal([...a[kind].keys()],[...b[kind].keys()]))differences.push({kind:kind,field:"order"});
    ids.forEach(function(id){
      var x=a[kind].get(id),y=b[kind].get(id);
      if(!x||!y){differences.push({kind:kind,id:id,field:x?"removed":"added"});return}
      new Set([...Object.keys(x),...Object.keys(y)]).forEach(function(field){
        if(!equal(x[field],y[field]))differences.push({kind:kind,id:id,field:field});
      });
    });
  });
  function total(estimate){
    return estimate.items.reduce(function(sum,row){return sum+(parseFloat(row.qty)||0)*(parseFloat(row.price)||0)},0).toFixed(2);
  }
  var referenceTotal=total(reference),candidateTotal=total(candidate);
  return freezeTree({equal:differences.length===0&&referenceTotal===candidateTotal,
    referenceTotal:referenceTotal,candidateTotal:candidateTotal,differences:differences});
}
// First two source rules in isolation. Explicitly limited to measured straight
// polygons, since curves and circle rules have different legacy inputs.
// The result is a preview only and is never applied to live estimates.
function previewStraightSource(snapshot,source){
  var g=snapshot&&snapshot.geometry,d=snapshot&&snapshot.display;
  if(!g||!d||!g.closed||g.circleMode||!Array.isArray(g.pts)||g.pts.length<3||
    !Array.isArray(g.lengths)||g.lengths.length!==g.pts.length||
    !g.lengths.every(function(v){return Number.isFinite(Number(v))&&Number(v)>0})||
    (Array.isArray(g.wallTypes)&&g.wallTypes.some(function(v){return v==="arc"})))return null;
  if(source==="full_perimeter")return freezeTree({qty:Math.round(g.lengths.reduce(function(s,v){return s+Number(v)},0))/100,unit:"м"});
  if(source==="total_area"){
    var area=parseFloat(String(d.area).replace(",","."));
    if(!Number.isFinite(area)||area<=0)return null;
    return freezeTree({qty:Math.round(area*100)/100,unit:"м²"});
  }
  return null;
}
root.calculationInputs=Object.freeze({version:2,capture:capture,captureCurrent:captureCurrent,
  compareEstimates:compareEstimates,previewStraightSource:previewStraightSource});
})();
