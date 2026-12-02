/* A·CEIL: pure coverage resolver for overlapping wall profile marks.
   A physical interval belongs to exactly one profile and colour.
   Family priority follows contour corner ownership: no-insert, shadow, floating.
   Within the same family a later mark replaces the earlier one.
   No stored project geometry is ever rewritten by this resolver. */
(function(){
"use strict";
window.A_CEIL_ProfileMarkCoverage=function(raw,lengths,familyOf){
  var bySide={},resolved=[],rank={noinsert_profile:0,shadow_profile:1,floating_profile:2};
  (Array.isArray(raw)?raw:[]).forEach(function(mark,index){
    var family=familyOf(mark),hasSide=!!(mark&&mark.sideIndex!=null&&String(mark.sideIndex).trim()!==""),
      side=hasSide?Number(mark.sideIndex):NaN,
      len=Math.max(0,Number(mark&&mark.lenCm)||0),
      wallLen=hasSide&&Number.isInteger(side)?Number((lengths||[])[side])||0:0;
    if(!family||!(len>0))return;
    // Legacy unpositioned marks have no reliable intersection to resolve.
    if(!hasSide||!Number.isInteger(side)||side<0||!(wallLen>0)){resolved.push(mark);return;}
    var start=Math.min(Math.max(0,Number(mark.offsetCm)||0),wallLen),
      end=Math.min(wallLen,start+len);
    if(end<=start)return;
    (bySide[side]||(bySide[side]=[])).push({
      mark:mark,index:index,family:family,start:start,end:end
    });
  });
  Object.keys(bySide).forEach(function(side){
    var entries=bySide[side],cuts=[],last=null;
    entries.forEach(function(e){cuts.push(e.start,e.end)});
    cuts.sort(function(a,b){return a-b});
    for(var i=1;i<cuts.length;i++){
      var a=cuts[i-1],b=cuts[i];
      if(b-a<=.00001)continue;
      var middle=(a+b)/2,winner=null;
      entries.forEach(function(e){
        if(e.start>middle||e.end<middle)return;
        if(!winner||rank[e.family]<rank[winner.family]
          ||rank[e.family]===rank[winner.family]&&e.index>winner.index)winner=e;
      });
      if(!winner)continue;
      if(last&&last.index===winner.index&&Math.abs(last.end-a)<.00001)last.end=b;
      else {
        last={index:winner.index,mark:winner.mark,start:a,end:b,side:Number(side)};
        resolved.push(last);
      }
    }
  });
  return resolved.map(function(e){
    if(!e||!e.mark)return e;
    return Object.assign({},e.mark,{
      sideIndex:e.side,offsetCm:e.start,lenCm:e.end-e.start
    });
  });
};
function mergedProfileLengthCm(marks,sideLengths){
  var bySide={},loose=0;
  marks.forEach(function(mark){
    var len=Math.max(0,Number(mark&&mark.lenCm)||0);if(!(len>0))return;
    var side=Number(mark.sideIndex);
    if(!isFinite(side)||side<0){loose+=len;return;}
    var sideLen=Math.max(0,Number(sideLengths[side])||0),start=Math.max(0,Number(mark.offsetCm)||0),end=start+len;
    if(sideLen>0){start=Math.min(start,sideLen);end=Math.min(Math.max(start,end),sideLen);}
    (bySide[side]||(bySide[side]=[])).push([start,end]);
  });
  Object.keys(bySide).forEach(function(side){
    var intervals=bySide[side].sort(function(a,b){return a[0]-b[0]}),start=null,end=null;
    intervals.forEach(function(pair){
      if(start===null){start=pair[0];end=pair[1];return;}
      if(pair[0]<=end+.01){end=Math.max(end,pair[1]);return;}
      loose+=Math.max(0,end-start);start=pair[0];end=pair[1];
    });
    if(start!==null)loose+=Math.max(0,end-start);
  });
  return loose;
}
function profileCornerSet(marks,sideLengths,total){
  var set={};
  marks.forEach(function(mark){
    var side=Number(mark&&mark.sideIndex),sideLen=Math.max(0,Number(sideLengths[side])||0);
    if(!isFinite(side)||side<0||!(sideLen>0)||!(total>0))return;
    var start=Math.max(0,Number(mark.offsetCm)||0),end=start+Math.max(0,Number(mark.lenCm)||0),tolerance=Math.max(1,sideLen*.003);
    if(start<=tolerance)set[((side%total)+total)%total]=1;
    if(end>=sideLen-tolerance)set[(side+1)%total]=1;
  });
  return set;
}
function mergeCornerSets(target,source){Object.keys(source||{}).forEach(function(key){target[key]=1});return target;}
function fillUnmarked(marks,sideLengths,familyOf,baseline,color,name){
    marks=marks.slice();
    
    sideLengths.forEach(function(rawLen,side){
      var len=Number(rawLen)||0;if(!(len>0))return;
      var occupied=marks.filter(function(m){return familyOf(m)&&m.sideIndex!=null&&Number(m.sideIndex)===side})
        .map(function(m){var start=Math.min(len,Math.max(0,Number(m.offsetCm)||0));return [start,Math.min(len,start+Math.max(0,Number(m.lenCm)||0))]})
        .sort(function(a,b){return a[0]-b[0]});
      var cursor=0;
      function gap(end){if(end-cursor>.01)marks.push({sideIndex:side,offsetCm:cursor,lenCm:end-cursor,profileSource:baseline,profileColor:color,type:name});}
      occupied.forEach(function(pair){gap(pair[0]);cursor=Math.max(cursor,pair[1])});gap(len);
    });
  return marks;
}
window.A_CEIL_ProfileCoverageMath={length:mergedProfileLengthCm,corners:profileCornerSet,merge:mergeCornerSets,fill:fillUnmarked};
})();
