'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','js/nomenclature/163-aceil-price-stability.js'),'utf8');

function room(id,amount){return {id,state:JSON.stringify({elemItems:[{qty:1,price:amount}]})};}
function fixture(){
  const projects=[
    {id:'o1',_dbId:'o1',multiRoom:true,rooms:[room('r-A',200),room('r-B',900)]},
    {id:'o2',_dbId:'o2',multiRoom:true,rooms:[room('r-C',330),room('r-D',770)]}
  ];
  const events={},fields={rpcTotal:{textContent:''},rpcTotalPill:{querySelector(){return fields.pillText;}},
    pillText:{textContent:''}};
  const c={console,Date,Math,Number,JSON,Array,Promise,
    setTimeout(){return 1},
    document:{visibilityState:'hidden',getElementById(id){return fields[id]||null},
      addEventListener(type,fn){events['doc:'+type]=fn}},
    addEventListener(type,fn){events[type]=fn},
    elemItems:[{qty:4,price:100}],
    _activeObjectId:'o1',_activeRoomIdx:0,_activeRoomId:'r-A'
  };
  c.window=c;
  c['A·CEIL']={ProjectRepository:{list(){return projects;}}};
  vm.createContext(c);vm.runInContext(source,c);
  return {c,projects,fields,events,total(){return c.A_CEIL_GetStableProjectTotal()}};
}

test('live amount contributes only to the room whose stable ID matches the open object',()=>{
  const f=fixture();
  assert.equal(f.total(),1300,'400 live + 900 from other saved room');
  f.c._activeRoomId='r-B';f.c._activeRoomIdx=0;
  assert.equal(f.total(),600,'stable room identity overrides stale index: 200 + 400');
  f.c._activeRoomId=null;
  assert.equal(f.total(),1100,'no room identity means saved-only estimate');
});

test('switching objects cannot mix another object canvas into the displayed total',()=>{
  const f=fixture();
  const original=JSON.stringify(f.projects);
  f.c._activeObjectId='o2';f.c._activeRoomIdx=0;
  // Old r-A ID still points to a room of object o1.
  assert.equal(f.total(),1100,'new object total must use only its saved room states');
  f.c._activeRoomId='r-D';
  assert.equal(f.total(),730,'330 saved + 400 live for r-D');
  assert.equal(JSON.stringify(f.projects),original,'display function never writes back prices');
});

test('cloud refresh and foreground wake update total chip without repricing rooms',()=>{
  const f=fixture();
  assert.equal(typeof f.events['aceil:sync-status-change'],'function');
  assert.equal(typeof f.events['doc:visibilitychange'],'function');
  f.events['aceil:sync-status-change']();
  assert.match(f.fields.rpcTotal.textContent,/1.?300/);
  assert.equal(f.fields.pillText.textContent,f.fields.rpcTotal.textContent);
  f.c._activeRoomId='invalid-room';
  f.c.document.visibilityState='visible';
  f.events['doc:visibilitychange']();
  assert.match(f.fields.rpcTotal.textContent,/1.?100/);
});

test('catalog writes require verified same-account read, do not erase missing ordinary items or overwrite newer cloud data',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','js/auth/033-aceil-supabase-auth-offline-access.js'),'utf8');
  // Execute the real write-session state and permission gate as well as the save
  // functions. Isolating only the latter omitted the task and verification globals.
  const stateStart=src.indexOf('var _nomenVerified=null,');
  const stateEnd=src.indexOf('function A·CEILMergeCloudProjects(');
  assert.ok(stateStart>=0&&stateEnd>stateStart);
  const code=src.slice(stateStart,stateEnd)+'\n'+src.slice(src.indexOf('function _nomenVerifiedFingerprint('),src.indexOf('async function loadNomenclatureFromCloud()'));
  const clone=x=>JSON.parse(JSON.stringify(x));
  let row={items:[{id:'profile',groupId:'g'},{id:'extra',groupId:'g'}],groups:[{id:'g'}],wall_presets:[],light_types:[]};
  let local=clone(row),writes=0;
  const events={};
  const client={from(){return {select(){return {eq(){return {maybeSingle:async()=>({data:clone(row),error:null})}}}},upsert:async p=>{writes++;row=clone(p);return {error:null}}}}};
  const c={console,JSON,Set,Promise,navigator:{onLine:true},_sb:client,_sbUser:{id:'owner'},_nomenCloudLoaded:true,localStorage:{getItem(){return '[]'}},lightTypes:[],_nomenV339Key:it=>'id:'+it.id,_nomenV339CaptureCatalog:()=>clone(local),CustomEvent:function(type,opt){this.type=type;this.detail=opt.detail},addEventListener(type,fn){events[type]=fn},dispatchEvent(){},showToast(){}};
  c.window=c;
  vm.createContext(c);vm.runInContext(code,c);
  assert.equal(await c.saveNomenclatureToCloud(),false);
  assert.equal(writes,0,'failed/unverified startup may not write catalog');
  c.ACEILNomenRecordServerRead(client,'owner',row);
  c.A_CEIL_NOMENCLATURE_DENIED=true;
  assert.equal(await c.saveNomenclatureToCloud(),false);
  assert.equal(writes,0,'revoked catalogue permission must not write even with a verified read');
  c.A_CEIL_NOMENCLATURE_DENIED=false;
  local.items.pop();
  assert.equal(await c.saveNomenclatureToCloud(),false);
  assert.equal(writes,0,'partial room must not erase cloud extra');
  c.ACEILNomenRecordServerRead(client,'owner',row);
  c.ACEILNomenConfirmDelete('item','extra');
  assert.equal(await c.saveNomenclatureToCloud(),true);
  assert.equal(writes,1,'explicitly confirmed deletion can save');
  row.items.push({id:'added-on-phone',groupId:'g'});
  local.items[0].price=123;
  assert.equal(await c.saveNomenclatureToCloud(),false);
  assert.equal(writes,1,'stale desktop cannot overwrite new mobile item');
  c.ACEILNomenRecordServerRead(client,'owner',row);
  c._sbUser={id:'other'};
  assert.equal(await c.saveNomenclatureToCloud(),false);
  assert.equal(writes,1,'verified read from previous account is insufficient');
});

test('verified catalog may still be missing from a room runtime; non-film rows must be recovered',()=>{
  const source=fs.readFileSync(path.join(__dirname,'..','js/admin/159-aceil-access-clean.js'),'utf8');
  const code=source.slice(source.indexOf('function nomRuntimeIncomplete()'),source.indexOf('async function loadNom(a)'));
  const c={Set,Array,nomItemKey:it=>'id:'+it.id,currentNomItems:()=>[{id:'profile'},{id:'film-M303',roomScoped:true}]};
  c.window=c;
  c.__A·CEILNomenCatalogV339={items:[{id:'profile'},{id:'cornice'},{id:'light'},{id:'film-M303',filmWidth:5}]};
  vm.createContext(c);vm.runInContext(code,c);
  assert.equal(c.ACEILNomenRuntimeIncomplete(),true);
  c.currentNomItems=()=>[{id:'profile'},{id:'cornice'},{id:'light'}];
  assert.equal(c.ACEILNomenRuntimeIncomplete(),false,'inactive film definitions may be absent from room');
});

test('verified source restores missing ordinary rows and groups without changing current room data',()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','js/admin/159-aceil-access-clean.js'),'utf8');
  const code=src.slice(src.indexOf('function nomRuntimeIncomplete()'),src.indexOf('async function loadNom(a)'));
  const clone=v=>JSON.parse(JSON.stringify(v));
  const c={Set,Array,clone,NOM_DENIED:false,nomItemKey:it=>'id:'+it.id,
    elemItems:[{id:'profile',groupId:'p',qty:20,price:200},{id:'selected-film',groupId:'f',roomScoped:true,qty:18.75}],
    elemGroups:[{id:'p'},{id:'f'}],
    mergeCatalogWithRoomResults:items=>items.map(it=>({...it,qty:0})),
    ACEILNomenVerifiedCatalog:()=>({items:[{id:'profile',groupId:'p'},{id:'cornice',groupId:'c',price:750},{id:'light',groupId:'l',price:350},{id:'film-width',filmWidth:5,groupId:'f'}],groups:[{id:'p'},{id:'c'},{id:'l'},{id:'f'}]})};
  c.window=c;c.currentNomItems=()=>clone(c.elemItems);c.setGlobal=(name,val)=>c[name]=val;
  c.__A·CEILNomenCatalogV339={items:[{id:'profile'}],groups:[{id:'p'}]};
  vm.createContext(c);vm.runInContext(code,c);
  assert.equal(c.ACEILNomenRuntimeIncomplete(),true);
  assert.equal(c.ACEILRestoreVerifiedRuntime(),true);
  assert.deepEqual(c.elemItems.map(it=>it.id),['profile','selected-film','cornice','light']);
  assert.equal(c.elemItems[0].qty,20);assert.equal(c.elemItems[0].price,200);
  assert.equal(c.elemItems[1].qty,18.75);assert.equal(c.elemItems[2].qty,0);
  assert.deepEqual(Array.from(c.elemGroups,g=>g.id),['p','f','c','l']);
  assert.equal(c.ACEILRestoreVerifiedRuntime(),false);
  c.NOM_DENIED=true;c.elemItems=[];assert.equal(c.ACEILRestoreVerifiedRuntime(),false);assert.equal(c.elemItems.length,0);
});

test('manual catalogue save waits for auto-save and ignores jsonb property order',async()=>{
  const src=fs.readFileSync(path.join(__dirname,'..','js/auth/033-aceil-supabase-auth-offline-access.js'),'utf8');
  // Execute the real write-session state and permission gate as well as the save
  // functions. Isolating only the latter omitted the task and verification globals.
  const stateStart=src.indexOf('var _nomenVerified=null,');
  const stateEnd=src.indexOf('function A·CEILMergeCloudProjects(');
  assert.ok(stateStart>=0&&stateEnd>stateStart);
  const code=src.slice(stateStart,stateEnd)+'\n'+src.slice(src.indexOf('function _nomenVerifiedFingerprint('),src.indexOf('async function loadNomenclatureFromCloud()'));
  const clone=x=>JSON.parse(JSON.stringify(x));
  let row={items:[{id:'a',groupId:'g',price:400,settings:{b:2,a:1}}],groups:[{id:'g',name:'Профілі'}],wall_presets:[],light_types:[]};
  let local=clone(row),writes=0,release,started;
  const pending=new Promise(resolve=>{release=resolve});
  const entered=new Promise(resolve=>{started=resolve});
  const reverseKeys=x=>Array.isArray(x)?x.map(reverseKeys):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).reverse().map(k=>[k,reverseKeys(x[k])])):x;
  const client={from(){return {select(){return {eq(){return {maybeSingle:async()=>({data:reverseKeys(row),error:null})}}}},upsert:async p=>{writes++;if(writes===1){started();await pending}row=clone(p);return {error:null}}}}};
  const c={console,JSON,Set,Promise,navigator:{onLine:true},_sb:client,_sbUser:{id:'owner'},localStorage:{getItem(){return '[]'}},lightTypes:[],_nomenV339Key:it=>'id:'+it.id,_nomenV339CaptureCatalog:()=>clone(local),CustomEvent:function(){},addEventListener(){},dispatchEvent(){},showToast(){}};
  c.window=c;vm.createContext(c);vm.runInContext(code,c);
  c.ACEILNomenRecordServerRead(client,'owner',row);
  local.items[0].price=420;
  const auto=c.saveNomenclatureToCloud();
  await entered;
  local.items[0].price=440;
  const manual=c.saveNomenclatureToCloud(true);
  release();
  assert.equal(await auto,true);
  assert.equal(await manual,true);
  assert.equal(writes,2);
  assert.equal(row.items[0].price,440);
  assert.equal(c.ACEILNomenSaveStatus,'');
  assert.equal(await c.saveNomenclatureToCloud(true),true);
  assert.equal(writes,2,'identical server content needs no second write');
  c.navigator.onLine=false;
  assert.equal(await c.saveNomenclatureToCloud(true),false);
  assert.equal(c.ACEILNomenSaveStatus,'Немає активного хмарного сеансу');
});


test('reopening a saved room preserves historical rates even when current catalogue rises or falls',()=>{
 const code=fs.readFileSync(path.join(__dirname,'..','js/nomenclature/149-aceil-room-calc-isolation.js'),'utf8');
 const items=[{id:'floating',name:'Floating',price:1350,qty:0},{id:'shadow',name:'Shadow',price:500,qty:0},{id:'zero',name:'Free',price:100,qty:0},{id:'new',name:'New',price:800,qty:0}];
 const c={console,JSON,Array,Number,Set,structuredClone,aceilDefaultInsertSelection:()=>false,elemItems:structuredClone(items),elemGroups:[],setTimeout(){}};c.window=c;c.__A·CEILNomenCatalogV339={items:structuredClone(items),groups:[]};
 vm.createContext(c);vm.runInContext(code,c);
 const saved={id:'r',state:JSON.stringify({elemItems:[{...items[0],price:1300,qty:5.5},{...items[1],price:550,qty:20.16},{...items[2],price:0,qty:1}],elemGroups:[]})};
 const api=c['A·CEIL'].RoomNomenclature,obj={rooms:[saved]};
 const before=JSON.stringify(saved);let loaded=api.prepareLoad(obj,0);
 assert.deepEqual(Array.from(loaded.items,r=>r.price),[1300,550,0,800]);
 assert.deepEqual(Array.from(loaded.items,r=>r.qty),[5.5,20.16,1,0]);
 c.__A·CEILNomenCatalogV339.items[0].price=9999;c.__A·CEILNomenCatalogV339.items[1].price=100;
 loaded=api.prepareLoad(obj,0);assert.deepEqual(Array.from(loaded.items,r=>r.price),[1300,550,0,800]);
 assert.equal(JSON.stringify(saved),before,'preparing a saved estimate cannot reprice persisted data');
 assert.deepEqual(Array.from(api.newRoomState().elemItems,r=>r.price),[9999,100,100,800]);
});


test('active saved estimate is detected without mistaking a new canvas for a project',()=>{
 const code=fs.readFileSync(path.join(__dirname,'..','js/nomenclature/149-aceil-room-calc-isolation.js'),'utf8');
 const c={console,JSON,Array,Number,Set,structuredClone,aceilDefaultInsertSelection:()=>false,_currentProjectId:null,_activeObjectId:null};c.window=c;vm.createContext(c);vm.runInContext(code,c);
 assert.equal(c.A_CEIL_HasSavedEstimate(),false);c._currentProjectId='saved';assert.equal(c.A_CEIL_HasSavedEstimate(),true);c._currentProjectId=null;c._activeObjectId='apartment';assert.equal(c.A_CEIL_HasSavedEstimate(),true);
});
