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
root.calculationInputs=Object.freeze({version:1,capture:capture,captureCurrent:captureCurrent});
})();
