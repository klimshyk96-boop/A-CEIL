'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const src=read('js/projects/227-aceil-cloud-first-autosave.js');
function fixture(){
 let rows=[{id:'A',_dbId:'A',state:'{"old":"A"}',multiRoom:true,rooms:[{id:'rA'}]},{id:'B',_dbId:'B',state:'{"old":"B"}'}],writes=[],timers=[],release;
 const c={_activeObjectId:'A',_activeRoomIdx:0,_activeRoomId:'rA',_currentProjectId:'A',_sbUser:{id:'owner'},_sb:{},pts:[{x:1,y:2}],closed:true,document:{readyState:'loading',getElementById:()=>({textContent:'0'}),addEventListener(){}},navigator:{onLine:true},setTimeout:(f)=>{timers.push(f);return f},clearTimeout(){},localStorage:{getItem:()=>null},saveCurrentRoom:()=>new Promise(r=>release=r)};
 c.window=c;c['A·CEIL']={ProjectRepository:{list:()=>structuredClone(rows),replaceAll:next=>{rows=structuredClone(next)}},ProjectPersistence:{syncProject:async p=>{writes.push(p.id);return true}}};
 vm.createContext(c);vm.runInContext(src,c);return {c,api:c.A_CEIL_CloudFirst,rows:()=>rows,writes,timers,release:()=>release(true)};
}
(async()=>{
 const f=fixture(),p=f.api.syncNow('race');
 f.c._activeObjectId=null;f.c._activeRoomIdx=null;f.c._activeRoomId=null;f.c._currentProjectId='B';f.release();
 assert.equal(await p,false);assert.deepEqual(f.writes,[]);assert.equal(f.rows()[1].state,'{"old":"B"}');
 const g=fixture();g.api.schedule('old drawing');g.api.cancel();g.c._activeObjectId=null;g.c._activeRoomIdx=null;g.c._activeRoomId=null;g.c._currentProjectId=null;g.c.pts=[{x:99,y:99}];for(const fn of g.timers)fn();await Promise.resolve();assert.deepEqual(g.writes,[]);
 const h=fixture();h.c._activeObjectId=null;h.c._activeRoomIdx=null;h.c._activeRoomId=null;h.c._currentProjectId='B';assert.equal(await h.api.syncNow('edit B'),true);assert.deepEqual(h.writes,['B']);assert.equal(h.rows()[0].state,'{"old":"A"}');
 const k=fixture(),switched=k.api.syncNow('account race');k.c._sbUser={id:'other'};k.release();assert.equal(await switched,false);assert.deepEqual(k.writes,[]);
 const nom=read('js/nomenclature/025-aceil-state-persistence-nomenclature.js'),i=nom.indexOf('function fillAllMeterItemsFromPerimeter()'),j=nom.indexOf('function clearElemQuantities()',i),items=[{unit:'м',qty:2},{unit:'м',qty:2,price:1500,roomScopedKind:'lighting-product'}];
 const n={elemItems:items,getProjectPerimeterMeters:()=>20,renderElemList(){},recalcElemTotal(){},updateElemBadge(){},saveState(){},showToast(){}};vm.createContext(n);vm.runInContext(nom.slice(i,j)+';fillAllMeterItemsFromPerimeter()',n);
 assert.equal(items[0].qty,20);assert.equal(items[1].qty*items[1].price,3000);
 const old=read('js/nomenclature/118-aceil-nomen-raise.js'),w={window:{}};vm.createContext(w);vm.runInContext(old,w);assert.equal(w.window.rmRaiseNomenclature(),0);
 const reset=read('js/core/019-aceil-core-ui-rooms-bulk-walls.js').split('function resetAll(){')[1].split('/* Натискання')[0];assert.ok(reset.indexOf('_currentProjectId=null')<reset.indexOf('resetAllSilent()'));
 assert.match(nom,/project:\{id:null,name:/);assert.doesNotMatch(nom,/_currentProjectId=d\.project\.id/);
 const legacy=read('js/nomenclature/145-aceil-cloud-first.js');assert.doesNotMatch(legacy,/setInterval|setTimeout|syncProject\(/);
 const auth=read('js/auth/033-aceil-supabase-auth-offline-access.js');
 const a=auth.indexOf('async function saveProject(){'),b=auth.indexOf('async function deleteProject(',a),source=auth.slice(a,b);
 let rows=[{id:'A',_dbId:'A',name:'Old A',state:'{}'}],release;
 const fields={projName:{value:'Saved A'},projAddr:{value:''},projPhone:{value:''},projComment:{value:''},area:{textContent:'12'},per:{textContent:'14'},inCorners:{textContent:'4'},outCorners:{textContent:'0'}};
 const c={_currentProjectId:'A',_currentProjName:'',_currentProjAddr:'',_currentProjPhone:'',_currentProjComment:'',pts:[{x:1,y:1}],lengths:[300],realPts:[],closed:true,diagonals:[],circleMode:false,circleDiamCm:0,diagonalOverrides:{},notes:[],elemItems:[],elemGroups:[],lightMarks:[],wallMarks:[],linearElements:[],wallTypes:[],arcPoints:[],_sb:{},document:{getElementById:id=>fields[id]},showToast(){},getCanvasThumb:()=>'',closeModal(){},markRecoveryClean(){},'A·CEIL':{ProjectRepository:{list:()=>structuredClone(rows),replaceAll:next=>{rows=structuredClone(next)}},ProjectPersistence:{syncProject:()=>new Promise(r=>release=r)}},A_CEIL_CloudFirst:{cancel(){}}};
 c.window=c;vm.createContext(c);vm.runInContext(source,c);
 const pending=c.saveProject();c._currentProjectId=null;c.pts=[{x:99,y:99}];release(true);assert.equal(await pending,true);assert.equal(c._currentProjectId,null);assert.equal(JSON.parse(rows[0].state).pts[0].x,1);
 c._currentProjectId='orphan';assert.equal(await c.saveProject(),false);assert.equal(rows.length,1);
 console.log('PASS project/owner switch, clear/new draft isolation, late save response, orphan ID, single autosave, product quantities, retired catalog recovery');
})().catch(e=>{console.error(e);process.exitCode=1});
