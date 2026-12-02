'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),
  fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../js/projects/238-aceil-conflict-resolver.js'),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(options={}){
  let local=Object.assign({id:'project-1',_dbId:'project-1',_cloudRevision:null,
    name:'Сьогодні — Копія',state:JSON.stringify({closed:true,lengths:[300,300,300,300]}),
    _dirty:true,_syncStatus:'conflict'},options.local||{});
  let cloud=Object.assign({id:'project-1',user_id:'user-1',sync_revision:7,
    name:'Сьогодні — Копія',state:{closed:true,lengths:[300,300,300,300]}},options.cloud||{});
  let projects=[local],queue=[{type:'save',payload:{localId:'project-1',dbId:'project-1'},
    _manualConflictRequired:true,_lastError:'Немає ревізії'}];
  let reads=0,flushes=0,downloads=0,updated=0,closed=false,toasts=[];
  function element(tag='div'){
    const o={tagName:tag,className:'',children:[],dataset:{},style:{cssText:''},textContent:'',
      appendChild(x){this.children.push(x);return x},
      replaceChildren(...x){this.children=x},
      querySelector(sel){
        if(sel==='.aceil-conflict-resolver')return this.children.find(x=>x.className==='aceil-conflict-resolver')||null;
        if(sel==='[data-resolve-status]')return this.children.find(x=>x.dataset.resolveStatus==='1')||null;
        return null
      },
      click(){downloads++;},remove(){},setAttribute(){}
    };
    return o;
  }
  const host=element();host.dataset.projectId='project-1';host.remove=()=>{closed=true};
  const document={getElementById(id){return id==='aceilSyncRescuePanel'&&!closed?host:null},
    createElement:element,body:{appendChild(){}}
  };
  const client={from(table){
    assert.equal(table,'projects');
    return {select(){return this},eq(field,val){
      if(field==='id')assert.equal(val,'project-1');
      if(field==='user_id')assert.equal(val,'user-1');return this
    },async single(){reads++;return {data:copy(cloud),error:null}}}
  }};
  const w={
    _sb:client,_sbUser:{id:'user-1'},navigator:{onLine:true},document,Blob,
    URL:{createObjectURL(){return 'blob:backup'},revokeObjectURL(){}},
    confirm:()=>true,Date,JSON,Promise,setTimeout(){return 1},clearTimeout(){},
    getPendingQueue(){return copy(queue)},setPendingQueue(next){queue=copy(next);return true},
    addToPendingQueue(op){queue.push(copy(op))},
    flushPendingQueue:async()=>{flushes++;
      if(queue.some(op=>op._manualConflictRequired))return false;
      queue=[];projects[0]._cloudRevision='8';delete projects[0]._dirty;
      delete projects[0]._localUpdatedAt;return true;
    },
    renderProjects(){},_updatePendingBadge(){},showToast(text){toasts.push(text)}
  };
  w.window=w;w['A·CEIL']={ProjectRepository:{
    list(){return copy(projects)},replaceAll(next){updated++;projects=copy(next)}
  }};
  const c={window:w,document,navigator:w.navigator,Blob,URL:w.URL,Date,JSON,Promise,
    setTimeout:w.setTimeout,clearTimeout:w.clearTimeout,console};
  vm.createContext(c);vm.runInContext(source,c);
  function buttons(){const section=host.querySelector('.aceil-conflict-resolver');
    return section?section.children.filter(x=>x.tagName==='button'):[]}
  return {w,host,buttons,local:()=>copy(projects[0]),queue:()=>copy(queue),
    reads:()=>reads,flushes:()=>flushes,downloads:()=>downloads,updated:()=>updated,
    closed:()=>closed,toasts:()=>toasts.slice(),
    setCloud(next){cloud=Object.assign({},cloud,next)},api:w.A_CEIL_ConflictResolver};
}
test('missing revision resolves automatically only when local and cloud contents are identical',async()=>{
  const f=fixture();
  assert.equal(await f.api.open('project-1'),true);
  const buttons=f.buttons();assert.equal(buttons.length,1);
  assert.match(buttons[0].textContent,/Підтвердити синхронізацію/);
  await buttons[0].onclick();
  assert.equal(f.local()._cloudRevision,'7');
  assert.equal(f.local()._dirty,undefined);
  assert.equal(f.queue().length,0);
  assert.equal(f.flushes(),0,'no remote write for exactly equal project');
  assert.equal(f.closed(),true,'successful exact-match acknowledgement must dismiss stale panel');
  assert.match(f.toasts().at(-1),/Синхронізацію підтверджено/);
});
test('same drawing with local inC/outC aliases and cloud-only metadata is not a false conflict',async()=>{
  const f=fixture({local:{inC:6,outC:2},
    cloud:{in_corners:6,out_corners:2,report_token:'share-token',deal_status:'new'}});
  assert.equal(await f.api.open('project-1'),true);
  assert.equal(f.buttons().length,1);
  await f.buttons()[0].onclick();
  assert.equal(f.local()._cloudRevision,'7');
  assert.equal(f.queue().length,0);
  assert.equal(f.flushes(),0,'only local acknowledgement; no cloud write');
});
test('different versions cannot overwrite without a downloaded backup and explicit selection',async()=>{
  const f=fixture({cloud:{state:{closed:true,lengths:[333,300,300,300]}}});
  assert.equal(await f.api.open('project-1'),true);
  let buttons=f.buttons();assert.equal(buttons.length,3);
  assert.equal(buttons[1].hidden,true,'dangerous choices remain hidden until backup');
  assert.equal(buttons[2].hidden,true);
  await buttons[1].onclick();
  assert.equal(f.local()._cloudRevision,null,'no changes without backup');
  assert.equal(f.flushes(),0);
  buttons[0].onclick();assert.equal(f.downloads(),1);
  assert.equal(buttons[1].hidden,false);
  assert.equal(buttons[2].hidden,false);
  assert.equal(await buttons[1].onclick(),undefined);
  assert.equal(f.flushes(),1,'queued CAS save resumes only after verified download and manual choice');
  assert.equal(f.queue().length,0);
  assert.equal(f.local()._cloudRevision,'8');
  assert.equal(f.local().state,JSON.stringify({closed:true,lengths:[300,300,300,300]}));
  assert.equal(f.closed(),true,'confirmed CAS write should dismiss sync panel');
});
test('cloud version changed during confirmation: CAS is not even attempted',async()=>{
  const f=fixture({cloud:{state:{closed:true,lengths:[333,300,300,300]}}});
  await f.api.open('project-1');const b=f.buttons();b[0].onclick();
  f.setCloud({sync_revision:8,state:{closed:true,lengths:[344,300,300,300]}});
  await b[1].onclick();
  assert.equal(f.flushes(),0);
  assert.equal(f.queue()[0]._manualConflictRequired,true);
  assert.equal(f.local()._cloudRevision,null);
  assert.equal(f.closed(),false,'unresolved conflict must not be dismissed');
});
test('explicit cloud choice restores latest server drawing and leaves downloaded two-way JSON backup',async()=>{
  const f=fixture({cloud:{state:{closed:true,lengths:[333,300,300,300]}}});
  await f.api.open('project-1');const b=f.buttons();b[0].onclick();
  await b[2].onclick();
  assert.equal(f.local()._cloudRevision,'7');
  assert.deepEqual(JSON.parse(f.local().state).lengths,[333,300,300,300]);
  assert.equal(f.local()._dirty,undefined);
  assert.equal(f.queue().length,0);
  assert.equal(f.flushes(),0,'choosing cloud must not send another cloud write');
  assert.equal(f.closed(),true,'replaced local drawing must close old helper panel');
});
test('resolution never closes a panel for a different project',async()=>{
  const f=fixture();f.host.dataset.projectId='different-project';
  await f.api.open('project-1');
  await f.buttons()[0].onclick();
  assert.equal(f.local()._cloudRevision,'7');
  assert.equal(f.closed(),false);
});

test('conflict resolver keeps changes when logged-in user switches before second read',async()=>{
  const f=fixture({cloud:{state:{closed:true,lengths:[333,300,300,300]}}});
  await f.api.open('project-1');const b=f.buttons();b[0].onclick();
  f.w._sbUser={id:'different-user'};
  await b[1].onclick();
  assert.equal(f.flushes(),0);
  assert.equal(f.queue()[0]._manualConflictRequired,true);
});


test('preview differences and collapsed groups are not conflicts; historical rates still are',async()=>{
 const state={closed:true,lengths:[300,300,300,300],elemGroups:[{id:'g',collapsed:true}],elemItems:[{id:'i',qty:2,price:500}]};
 const f=fixture({local:{thumb:'local',state:JSON.stringify(state)},cloud:{thumb:'cloud',state:{...state,elemGroups:[{id:'g',collapsed:false}]}}});
 await f.api.open('project-1');assert.match(f.buttons()[0].textContent,/Підтвердити синхронізацію/);
 const g=fixture({local:{state:JSON.stringify(state)},cloud:{state:{...state,elemItems:[{id:'i',qty:2,price:550}]}}});
 await g.api.open('project-1');assert.match(g.buttons()[0].textContent,/Зберегти обидві версії/);assert.equal(g.flushes(),0);
});
