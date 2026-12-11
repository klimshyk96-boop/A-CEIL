/* Custom lighting (Stage A): pure logic, no DOM.
   Card validation, crop math, uniform-background removal on RGBA buffers,
   mm-per-pixel scale. Everything here runs in Node for tests. */
(function(root){
"use strict";
if(root.__aceilCustomLightingCoreV1)return;
root.__aceilCustomLightingCoreV1=true;

var TYPES=[
  {id:"chandelier",label:"Люстра"},
  {id:"pendant",label:"Підвісний світильник"},
  {id:"surface",label:"Накладний світильник"},
  {id:"recessed",label:"Вбудований точковий"},
  {id:"double_spot",label:"Подвійний точковий"},
  {id:"track_std",label:"Світильник для звичайного шинопроводу"},
  {id:"track_magnetic",label:"Світильник для магнітного шинопроводу"},
  {id:"wall",label:"Настінний світильник"},
  {id:"magnetic_linear",label:"Магнітний лінійний світильник"},
  {id:"magnetic_grille",label:"Магнітна решітка"},
  {id:"magnetic_spot",label:"Магнітний прожектор"}
];
/* Which rail a fixture type mounts on. null = not rail-mounted. */
var RAIL_OF={track_std:"standard",track_magnetic:"magnetic",magnetic_linear:"magnetic",magnetic_grille:"magnetic",magnetic_spot:"magnetic"};
var KELVIN=[3000,4000,6500];
var MAX_MM=5000;

function typeIds(){return TYPES.map(function(t){return t.id})}
function railOf(typeId){return RAIL_OF[String(typeId)]||null}
function isKnownType(id){return typeIds().indexOf(String(id))!==-1}

/* Accepts "600", "600,5", " 600.5 "; returns NaN for anything else. */
function parseMm(v){
  if(typeof v==="number")return v;
  var s=String(v==null?"":v).trim().replace(",",".");
  if(!/^\d+(\.\d+)?$/.test(s))return NaN;
  return Number(s);
}

function isHttpUrl(u){
  if(!u)return true;
  return /^https?:\/\/[^\s]+$/i.test(String(u));
}

/* Returns {ok, errors:{field:code}, value}. Required: name, type, photo,
   diameter-or-width (mm), height (mm). Everything else is optional. */
function validateCard(card){
  var c=card||{},errors={},v={};
  v.name=String(c.name||"").trim();
  if(!v.name)errors.name="required";
  v.type=String(c.type||"");
  if(!isKnownType(v.type))errors.type="required";
  v.photoId=c.photoId||null;
  if(!v.photoId)errors.photo="required";

  var d=parseMm(c.widthMm);
  if(!(d>0&&d<=MAX_MM))errors.widthMm="range";
  v.widthMm=d;
  var h=parseMm(c.heightMm);
  if(!(h>0&&h<=MAX_MM))errors.heightMm="range";
  v.heightMm=h;

  if(c.lengthMm!=null&&c.lengthMm!==""){
    var l=parseMm(c.lengthMm);
    if(!(l>0&&l<=MAX_MM))errors.lengthMm="range";
    v.lengthMm=l;
  }
  if(c.pendantHeightMm!=null&&c.pendantHeightMm!==""){
    var p=parseMm(c.pendantHeightMm);
    if(!(p>=0&&p<=MAX_MM))errors.pendantHeightMm="range";
    v.pendantHeightMm=p;
  }
  if(c.beamAngle!=null&&c.beamAngle!==""){
    var b=Number(c.beamAngle);
    if(!(b>0&&b<=180))errors.beamAngle="range";
    v.beamAngle=b;
  }
  if(c.kelvin!=null&&c.kelvin!==""){
    if(KELVIN.indexOf(Number(c.kelvin))===-1)errors.kelvin="range";
    v.kelvin=Number(c.kelvin);
  }
  if(c.price!=null&&c.price!==""){
    var pr=parseMm(c.price);
    if(!(pr>=0))errors.price="range";
    v.price=pr;
  }
  if(c.url){
    if(!isHttpUrl(c.url))errors.url="url";
    v.url=String(c.url).trim();
  }
  ["sku","maker","color","watt"].forEach(function(k){
    if(c[k]!=null&&String(c[k]).trim()!=="")v[k]=String(c[k]).trim();
  });
  return{ok:Object.keys(errors).length===0,errors:errors,value:v};
}

/* Crop given as percentages of each side, e.g. {left:5,top:0,right:10,bottom:0}.
   Returns an integer rect clamped to the image, at least 1px. */
function cropRect(width,height,pct){
  var p=pct||{},clamp=function(n){n=Number(n)||0;return Math.min(100,Math.max(0,n))};
  var l=clamp(p.left),t=clamp(p.top),r=clamp(p.right),b=clamp(p.bottom);
  if(l+r>=99)r=99-l;
  if(t+b>=99)b=99-t;
  var x=Math.floor(width*l/100),y=Math.floor(height*t/100);
  var w=Math.max(1,Math.round(width*(100-l-r)/100));
  var h=Math.max(1,Math.round(height*(100-t-b)/100));
  return{x:x,y:y,w:Math.min(w,width-x),h:Math.min(h,height-y)};
}

/* Scale factor so that the longest side fits maxSide (never upscales). */
function fitScale(width,height,maxSide){
  var m=Math.max(width,height);
  if(!(m>0))return 1;
  return Math.min(1,(maxSide||1024)/m);
}

function colorDist(data,i,r,g,b){
  var dr=data[i]-r,dg=data[i+1]-g,db=data[i+2]-b;
  return Math.sqrt(dr*dr+dg*dg+db*db);
}

/* Estimate background as the mean colour of the 1px border. Returns
   {r,g,b,uniformity} where uniformity is the share of border pixels within
   tol of that mean. Low uniformity means the background is not single-tone. */
function borderBackground(data,width,height,tol){
  var n=0,sr=0,sg=0,sb=0,i,x,y;
  function add(px){var k=px*4;sr+=data[k];sg+=data[k+1];sb+=data[k+2];n++;}
  for(x=0;x<width;x++){add(x);add((height-1)*width+x);}
  for(y=1;y<height-1;y++){add(y*width);add(y*width+width-1);}
  if(!n)return{r:0,g:0,b:0,uniformity:0};
  var r=sr/n,g=sg/n,b=sb/n,ok=0;
  for(x=0;x<width;x++){if(colorDist(data,x*4,r,g,b)<=tol)ok++;if(colorDist(data,((height-1)*width+x)*4,r,g,b)<=tol)ok++;}
  for(y=1;y<height-1;y++){if(colorDist(data,y*width*4,r,g,b)<=tol)ok++;if(colorDist(data,(y*width+width-1)*4,r,g,b)<=tol)ok++;}
  return{r:r,g:g,b:b,uniformity:ok/n};
}

/* Removes a single-tone background that is connected to the image border.
   Works on a copy of RGBA data. Pixels reachable from the border through
   similar-colour pixels become transparent. Interior pixels of the same
   colour (e.g. white glass inside a white fixture) are kept unless connected
   to the border. Returns {data,width,height,removed,uniformity,warning}. */
function removeUniformBackground(rgba,width,height,opts){
  var o=opts||{},tol=o.tolerance!=null?o.tolerance:40;
  var src=rgba instanceof Uint8ClampedArray?rgba:new Uint8ClampedArray(rgba);
  var data=new Uint8ClampedArray(src);
  var bg=borderBackground(data,width,height,tol);
  var seen=new Uint8Array(width*height);
  var queue=new Int32Array(width*height),qh=0,qt=0,removed=0,px,x,y;

  function push(p){
    if(seen[p])return;
    seen[p]=1;
    if(colorDist(data,p*4,bg.r,bg.g,bg.b)<=tol){queue[qt++]=p;}
  }
  for(x=0;x<width;x++){push(x);push((height-1)*width+x);}
  for(y=0;y<height;y++){push(y*width);push(y*width+width-1);}
  while(qh<qt){
    var p=queue[qh++];
    data[p*4+3]=0;removed++;
    x=p%width;y=(p-x)/width;
    if(x>0)push(p-1);
    if(x<width-1)push(p+1);
    if(y>0)push(p-width);
    if(y<height-1)push(p+width);
  }
  var warning=bg.uniformity<0.6?"complex_background":null;
  return{data:data,width:width,height:height,removed:removed,uniformity:bg.uniformity,warning:warning};
}

/* Bounding box of non-transparent pixels, or null if fully transparent. */
function opaqueBBox(rgba,width,height){
  var minX=width,minY=height,maxX=-1,maxY=-1,x,y;
  for(y=0;y<height;y++)for(x=0;x<width;x++){
    if(rgba[(y*width+x)*4+3]>0){
      if(x<minX)minX=x;if(x>maxX)maxX=x;
      if(y<minY)minY=y;if(y>maxY)maxY=y;
    }
  }
  if(maxX<0)return null;
  return{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1};
}

/* True when at least one pixel is visible. A fully transparent cut-out
   must never be saved as a fixture photo. */
function allOpaque(rgba){
  for(var i=3,n=rgba.length;i<n;i+=4)if(rgba[i]!==255)return false;
  return true;
}
function hasVisiblePixels(rgba,width,height){
  for(var i=3,n=width*height*4;i<n;i+=4)if(rgba[i]>0)return true;
  return false;
}

/* Millimetres per image pixel, from the real width of the fixture (mm) and
   the opaque width of its photo (px). Null if either is missing. */
function mmPerPixel(widthMm,bbox){
  if(!(widthMm>0)||!bbox||!(bbox.w>0))return null;
  return widthMm/bbox.w;
}

/* ---- placement model (pure; the drawing and 3D read these records) ---- */

/* The fixture "kind" is the library type. Rail-mounted kinds need a rail. */
function kindOf(mark){return mark&&mark.custom?String(mark.custom.kind):String(mark&&mark.type)}

/* Editor linear-element types that act as rails. */
function railKindOfElement(elementType){
  if(elementType==="magneticTrack")return"magnetic";
  if(elementType==="recessedTrack"||elementType==="surfaceTrack")return"standard";
  return null;
}

/* Legacy light type the existing pipeline understands for counting and icons. */
function legacyTypeFor(kind){
  if(kind==="chandelier")return"chandelier";
  if(kind==="double_spot")return"double_spot";
  return"spot";
}

/* Marks of one group are replaced together: a standard spot is "spot", a
   library item is "custom:<kind>". */
function groupKeyOf(mark){
  return mark&&mark.custom?"custom:"+mark.custom.kind:String(mark&&mark.type);
}

function customFrom(item,kelvin){
  return{
    libraryId:item.id,kind:String(item.type),name:String(item.name||""),
    widthMm:Number(item.widthMm)||0,heightMm:Number(item.heightMm)||0,
    lengthMm:Number(item.lengthMm)||null,pendantHeightMm:Number(item.pendantHeightMm)||0,
    kelvin:KELVIN.indexOf(Number(kelvin))!==-1?Number(kelvin):null,
    photoUrl:item.photoUrl||null,mmPerPixel:item.mmPerPixel||null
  };
}

/* Mark for a new placement. Keeps the usual legacy fields (id, type, x, y,
   baseIndex, coordX, coordY) so existing counting and reports still work. */
function makePlacement(id,item,point){
  return{
    id:id,type:legacyTypeFor(String(item.type)),x:Math.round(point.x),y:Math.round(point.y),
    custom:customFrom(item,null),railId:null
  };
}

/* Track binding: a rail-mounted fixture must sit on a rail of its own kind. */
function bindToRail(mark,rail){
  var need=railOf(kindOf(mark));
  if(!need)return Object.assign({},mark,{railId:null});
  if(!rail||rail.kind!==need)return{error:"rail_mismatch",need:need};
  return Object.assign({},mark,{railId:rail.id});
}

/* Replace one placed fixture with a library item. Keeps id, position, base
   reference, rotation and (if still valid) the rail. No re-placement. */
function replaceFixture(mark,item,rails){
  if(!mark||!item)return{error:"missing"};
  var kelvin=mark.custom&&mark.custom.kelvin;
  var next=Object.assign({},mark,{
    type:legacyTypeFor(String(item.type)),custom:customFrom(item,kelvin),
    x:mark.x,y:mark.y,baseIndex:mark.baseIndex,coordX:mark.coordX,coordY:mark.coordY,
    rotation:mark.rotation||0
  });
  if(railOf(item.type)){
    var rail=rails&&rails.find(function(r){return r.id===mark.railId});
    var bound=bindToRail(next,rail||null);
    if(bound.error)return bound;
    next=bound;
  }else{next.railId=null}
  return{mark:next};
}

/* Replace every placed fixture of one group (same kind). Positions stay;
   rail mismatches are reported and the mark is left untouched. */
function replaceAllOfGroup(marks,groupKey,item,rails){
  var out=[],count=0,skipped=[];
  (marks||[]).forEach(function(m){
    if(!m||groupKeyOf(m)!==String(groupKey)){out.push(m);return}
    var r=replaceFixture(m,item,rails);
    if(r.error){skipped.push(m.id);out.push(m);return}
    out.push(r.mark);count++;
  });
  return{marks:out,count:count,skipped:skipped};
}

function setKelvin(mark,kelvin){
  if(!mark||!mark.custom)return{error:"not_custom"};
  if(KELVIN.indexOf(Number(kelvin))===-1)return{error:"kelvin"};
  return{mark:Object.assign({},mark,{custom:Object.assign({},mark.custom,{kelvin:Number(kelvin)})})};
}

/* Next temperature in the switch order: 3000 -> 4000 -> 6500 -> 3000. */
function nextKelvin(current){
  var i=KELVIN.indexOf(Number(current));
  return KELVIN[(i+1)%KELVIN.length];
}

root.ACEILCustomLightingCore={
  TYPES:TYPES,KELVIN:KELVIN,MAX_MM:MAX_MM,RAIL_OF:RAIL_OF,railOf:railOf,
  kindOf:kindOf,railKindOfElement:railKindOfElement,legacyTypeFor:legacyTypeFor,groupKeyOf:groupKeyOf,
  makePlacement:makePlacement,bindToRail:bindToRail,replaceFixture:replaceFixture,
  replaceAllOfGroup:replaceAllOfGroup,setKelvin:setKelvin,nextKelvin:nextKelvin,
  hasVisiblePixels:hasVisiblePixels,allOpaque:allOpaque,
  isKnownType:isKnownType,parseMm:parseMm,
  validateCard:validateCard,cropRect:cropRect,fitScale:fitScale,
  borderBackground:borderBackground,removeUniformBackground:removeUniformBackground,
  opaqueBBox:opaqueBBox,mmPerPixel:mmPerPixel
};
})(typeof window!=="undefined"?window:globalThis);
