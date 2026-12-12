const assert=require('node:assert/strict');
const test=require('node:test');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=rel=>fs.readFileSync(path.join(__dirname,'..',rel),'utf8');
const loader=src('js/projects/023-aceil-projects-store-and-list.js');
const isolation=src('js/nomenclature/149-aceil-room-calc-isolation.js');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(withCatalog=true){
 const catalog=[{id:'h',name:'H',qty:0,price:999},{id:'fly',name:'Парящий',qty:0,price:999,fullContourSelected:true,fullContourPresetName:'stale',fullContourColor:'black'}];
 const base={id:'original',name:'Бурса 9.1',state:JSON.stringify({closed:true,pts:[{x:0,y:0},{x:1,y:0},{x:1,y:1}],elemItems:[{id:'h',name:'H',qty:12,price:150},{id:'fly',name:'Парящий',qty:0,price:500}],elemGroups:[]})};
 const alt={id:'alternative',name:'Бурса 9.1 — Безвставочний',_comparisonSourceId:'original',state:JSON.stringify({closed:true,pts:[{x:0,y:0},{x:1,y:0},{x:1,y:1}],elemItems:[{id:'h',name:'H',qty:0,price:150},{id:'fly',name:'Парящий',qty:12,price:500,fullContourSelected:true,fullContourPresetName:'Fly',fullContourColor:'black',manualQtyOverride:true}],elemGroups:[]})};
 const projects=[base,alt],before=copy(projects),errors=[];
 const c={console,JSON,Array,Date,Math,elemItems:copy(catalog),elemGroups:[],pts:[],lengths:[],realPts:[],closed:false,diagonals:[],diagonalOverrides:{},circleMode:false,circleDiamCm:0,notes:[],lightMarks:[],
 document:{getElementById(){return null}},draw(){},saveState(){},updateElemBadge(){},_restoreCanvasStats(){},_hideAddRoomBtn(){},_hideRoomSaveBar(){},closeModal(){},aceilDefaultInsertSelection(){return false},showToast(m){errors.push(m)}};
 c.window=c;c['A·CEIL']={ProjectRepository:{list:()=>projects}};
 if(withCatalog)c.__A·CEILNomenCatalogV339={items:copy(catalog),groups:[]};
 vm.createContext(c);vm.runInContext(loader,c);vm.runInContext(isolation,c);
 function open(id){vm.runInContext('loadProject('+JSON.stringify(id)+')',c);assert.equal(errors.length,0);return copy(c.elemItems);}
 return {open,projects,before};
}
for(const withCatalog of [true,false]){
 test('opening independent single quotes restores contour flags, saved prices and quantities '+(withCatalog?'with catalog':'before catalog arrives'),()=>{
  const f=fixture(withCatalog);
  const a=f.open('original');assert.equal(a[0].qty,12);assert.equal(a[1].qty,0);assert.equal(a[1].fullContourSelected,false);assert.equal(a[1].fullContourPresetName,undefined);assert.equal(a[0].price,150);
  const b=f.open('alternative');assert.equal(b[0].qty,0);assert.equal(b[1].qty,12);assert.equal(b[1].fullContourSelected,true);assert.equal(b[1].fullContourPresetName,'Fly');assert.equal(b[1].manualQtyOverride,true);assert.equal(b[1].price,500);
  const again=f.open('original');assert.deepEqual(again,a);assert.deepEqual(f.open('alternative'),b);
  assert.deepEqual(f.projects,f.before,'opening either estimate must not modify stored drawings');
 });
}
