const assert=require('node:assert/strict');
const {create,sharedRows,snapshotItem,quantity,filmSnapshot,ceilingRows,ceilingSnapshot,sharedLightCount,applyQuantity,projectFilm}=require('../js/admin/managed-catalogs.js');
(async()=>{
 let uid='recipient',isOnline=true,pending,clock=0,rows=[{owner_id:'owner',managed:true,walls:[{name:'A'}],ceiling:null,items:null,films:null}];
 const client={rpc:async name=>{assert.equal(name,'aceil_get_managed_catalogs');return pending?await pending:{data:rows}}};
 const s=create({user:()=>({id:uid}),client:()=>client,online:()=>isOnline,now:()=>clock,maxAgeMs:10000});
 assert.equal(s.ready(),false);assert.deepEqual(s.get('walls'),[]);
 assert.equal(await s.refresh(),true);assert.equal(s.managed(),true);assert.equal(s.get('walls')[0].data[0].name,'A');assert.deepEqual(s.get('films'),[]);
 const local=s.get('walls');local[0].data[0].name='Changed';assert.equal(s.get('walls')[0].data[0].name,'A');
 assert.deepEqual(await s.select('walls','owner',data=>data.find(x=>x.name==='A')),{name:'A'});
 clock=10001;assert.equal(s.ready(),false);assert.equal(s.managed(),true);assert.deepEqual(s.get('walls'),[]);
 rows=[{...rows[0],walls:null}];assert.equal(await s.select('walls','owner',data=>data.find(x=>x.name==='A')),null);assert.deepEqual(s.get('walls'),[]);assert.equal(s.managed(),true);
 rows=[{...rows[0],walls:[{name:'A'}]}];await s.refresh();isOnline=false;assert.deepEqual(s.get('walls'),[]);isOnline=true;assert.deepEqual(s.get('walls'),[],'reconnecting does not revive a stale snapshot');
 let resolve;pending=new Promise(r=>resolve=r);const old=s.refresh();uid='other';s.invalidate();resolve({data:rows});assert.equal(await old,false);assert.deepEqual(s.get('walls'),[]);assert.equal(s.managed(),false);
 pending=null;await s.refresh();assert.equal(s.ready(),true);s.invalidate();assert.equal(s.ready(),false);
 rows=[{owner_id:'owner',managed:true,walls:null,ceiling:[{id:'ce1'}],items:{items:[{id:'i1'}],groups:[]},films:{v:1,custom:{},pricing:{}}}];
 assert.equal(await s.refresh(),true);assert.deepEqual(s.get('walls'),[]);assert.equal(s.get('ceiling')[0].data[0].id,'ce1');assert.equal(s.get('items')[0].data.items[0].id,'i1');assert.equal(s.get('films')[0].data.v,1);
 rows=[{...rows[0],items:{items:[]}}];assert.equal(await s.refresh(),false);assert.deepEqual(s.get('walls'),[]);
 rows=[{owner_id:'owner',managed:true,walls:[],ceiling:null,items:null,films:null}];await s.refresh();assert.equal(s.managed(),true);rows=[rows[0],rows[0]];assert.equal(await s.refresh(),false);assert.equal(s.managed(),true);assert.deepEqual(s.get('walls'),[]);
 rows=[{owner_id:'owner',managed:true,walls:[{name:'A'}],ceiling:null,items:null,films:null}];await s.refresh();
 uid='logout';assert.deepEqual(s.get('walls'),[]);uid='other';assert.deepEqual(s.get('walls'),[],'switching back cannot revive previous rows');
 let timerFn=null,canceled=0,notifications=0;
 const exp=create({user:()=>({id:uid}),client:()=>client,online:()=>isOnline,schedule:fn=>{timerFn=fn;return 7;},cancel:()=>{canceled++;},onChange:()=>{notifications++;}});
 assert.equal(await exp.refresh(),true);const staleTimer=timerFn;assert.equal(await exp.refresh(),true);staleTimer();assert.equal(exp.ready(),true,'old timer must not erase a new grant');
 const before=notifications;timerFn();assert.equal(notifications,before+1,'expiry closes already open pickers without another read');assert.deepEqual(exp.get('walls'),[]);assert.ok(canceled>=2);assert.equal(exp.managed(),true);

 // Execute the actual registered save stage, not a separate implementation.
 const wallSource=require('node:fs').readFileSync(require('node:path').join(__dirname,'../js/canvas/185-aceil-wall-menu-simplify.js'),'utf8');
 const start=wallSource.indexOf('window.A·CEIL.pipeline.get("rwe2Save").stage("sharedWall"');
 const end=wallSource.indexOf('  // Re-apply whenever',start);
 assert.ok(start>=0&&end>start);
 function wallFixture(){
   let stage,commits=0,clears=0,valid=true,available=true,live={name:'A'},busyReply=null,notices=[];
   const form={value:'A'},choice={token:1,uid:'recipient',mark:{id:'w'},owner:'owner',name:'A'};
   const window={'A·CEIL':{pipeline:{get:()=>({stage:(name,handler)=>{assert.equal(name,'sharedWall');stage=handler;}})}}};
   const getStore=()=>available?{select:async(kind,owner,match)=>{assert.equal(kind,'walls');assert.equal(owner,'owner');return busyReply?await busyReply:match(live?[live]:[]);}}:null;
   const api=new Function('window','sharedWallStore','sharedWallCurrent','clear','sharedWallToast','byId','initialChoice',
     'var sharedWallChoice=initialChoice,sharedWallBusy=false;function sharedWallClear(){sharedWallChoice=null;clear();}'+wallSource.slice(start,end)+';return {setChoice:x=>{sharedWallChoice=x;},setBusy:x=>{sharedWallBusy=x;},busy:()=>sharedWallBusy};')
       (window,getStore,()=>valid,()=>{clears++;},m=>notices.push(m),()=>form,choice);
   return {save:()=>stage.around(()=>{commits++;return 'saved';}),commits:()=>commits,clears:()=>clears,
     setLive:x=>{live=x;},setValid:x=>{valid=x;},setAvailable:x=>{available=x;},setName:x=>{form.value=x;},
     setReply:x=>{busyReply=x;},notices,api};
 }
 let wall=wallFixture();wall.setLive(null);assert.equal(await wall.save(),false);assert.equal(wall.commits(),0);assert.equal(wall.clears(),1);
 wall=wallFixture();assert.equal(await wall.save(),'saved');assert.equal(wall.commits(),1);assert.equal(wall.api.busy(),false);
 wall=wallFixture();wall.setAvailable(false);assert.equal(wall.save(),false);assert.equal(wall.commits(),0);
 wall=wallFixture();wall.setName('Changed');assert.equal(await wall.save(),false);assert.equal(wall.commits(),0);
 wall=wallFixture();let release;wall.setReply(new Promise(r=>release=r));const saving=wall.save();assert.equal(wall.api.busy(),true);assert.equal(wall.save(),false);wall.setValid(false);release({name:'A'});assert.equal(await saving,false);assert.equal(wall.commits(),0);
 wall=wallFixture();wall.api.setChoice(null);wall.api.setBusy(true);assert.equal(wall.save(),false,'save cannot bypass an in-flight initial picker');assert.equal(wall.commits(),0);
 wall.api.setBusy(false);assert.equal(wall.save(),'saved','personal save remains synchronous');assert.equal(wall.commits(),1);
 console.log('PASS shared wall save boundary: revoked, unavailable, changed form, stale account, repeated click, personal save');


 const catalog={items:[{id:'a',name:'Робота',price:120,unit:'м',groupId:'g',source:'main_profile',qty:20},{id:'bad',name:'Bad',price:-10},{id:'dup',name:'A',price:5},{id:'dup',name:'B',price:6},{id:'film',name:'Roll',price:10,filmWidth:3.6},{id:'scope',name:'Private',price:10,roomScoped:true}],groups:[{id:'g',name:'Монтаж'}]};
 const list=sharedRows(catalog);assert.equal(list.length,1);assert.equal(list[0].groupName,'Монтаж');assert.equal(list[0].price,120);
 const saved=snapshotItem(list[0],'owner','2,5','sc_test','sg_test');
 assert.equal(saved.qty,2.5);assert.equal(saved.price,120);assert.equal(saved.source,'');assert.equal(saved.roomScopedKind,'shared-item');assert.equal(saved.roomScoped,true);assert.equal(saved.sharedSourceId,'a');assert.equal(saved.manualQtyOverride,true);
 catalog.items[0].price=200;assert.equal(saved.price,120);assert.equal(catalog.items[0].qty,20);
 assert.equal(quantity('-1'),null);assert.equal(quantity('1e5'),null);assert.equal(quantity('0'),null);

 const filmEntry={sourceSeries:'custom',seriesName:'Owner Film',display:'White',code:'M901',texture:'mat',swatch:'#ffffff',widths:[{nominal:3.6,max:4,price:125},{nominal:5.1,max:5.6,price:250}]};
 const film=filmSnapshot(filmEntry,'owner','sf_test','sfg_test');
 assert.equal(film.rows.length,2);assert.equal(film.rows[0].price,125);assert.equal(film.rows[1].filmMaxWidth,5.6);
 assert.equal(film.rows[0].sharedFilmSnapshot,true);assert.equal(film.rows[0].roomScoped,true);assert.equal(film.rows[0].filmWidthDefinition,false);
 assert.equal(film.group.filmSeriesId,'sf_test');filmEntry.widths[0].price=700;assert.equal(film.rows[0].price,125);

 const ceiling=ceilingRows([{id:'ce_cam',label:'Camera',icon:'◌',svgId:'camera'},{id:'dup',label:'A'},{id:'dup',label:'B'},{id:'linear_lightLine',label:'Line'}]);
 assert.equal(ceiling.length,1);const mark=ceilingSnapshot(ceiling[0],'owner','scm_test',{x:100,y:200,coordX:10,coordY:20,baseIndex:0});
 assert.equal(mark.label,'Camera');assert.equal(mark.svgId,'camera');assert.equal(mark.sharedSourceId,'ce_cam');assert.equal(mark.sharedCeilingSnapshot,true);
 const autoItem=snapshotItem({id:'a',name:'Camera installation',unit:'шт',price:125,source:'lighttype:ce_cam'},'owner',0,'sc_auto','sg_auto',true);
 assert.equal(autoItem.manualQtyOverride,false);assert.equal(autoItem.sharedAutoSource,'lighttype:ce_cam');
 assert.equal(sharedLightCount(autoItem,[mark,{...mark,sharedOwnerId:'other'},{type:'ce_cam'}]),1);
 assert.equal(autoItem.price,125);assert.equal(autoItem.qty,0);

 assert.equal(applyQuantity(autoItem,{marks:()=>[mark],compute:()=>null,area:()=>0,perimeter:()=>0}),true);assert.equal(autoItem.qty,1);
 assert.equal(applyQuantity(autoItem,{marks:()=>[],compute:()=>null,area:()=>0,perimeter:()=>0}),true);assert.equal(autoItem.qty,0);
 const fixture={v:1,custom:{series:[{id:'owner',name:'Owner'}],colors:[{seriesId:'owner',code:'M901',display:'White',texture:'mat',widths:[{nominal:3,max:4,price:150}]}],deleted:{}},pricing:{}};
 assert.equal(projectFilm(fixture,{}, {},[])[0].widths[0].price,150);
 assert.deepEqual(projectFilm(null,{}, {},[]),[]);
 console.log('PASS shared ceiling snapshot and owner-scoped light quantity');

 let modeUid='new',modeValue=true,modeOnline=true;const modeClient={rpc:async name=>({data:name==='aceil_get_catalog_mode'?modeValue:[]})};
 const modeStore=create({user:()=>({id:modeUid}),client:()=>modeClient,online:()=>modeOnline});
 assert.equal(modeStore.maySeedPersonalDefaults(),false,'unknown signed-in account must not seed defaults');
 assert.equal(await modeStore.refreshMode(),true);assert.equal(modeStore.managed(),true);assert.equal(modeStore.maySeedPersonalDefaults(),false);
 modeStore.invalidate();assert.equal(modeStore.managed(),true);assert.equal(await modeStore.refresh(),true);assert.equal(modeStore.managed(),true,'empty/expired snapshot cannot clear known mode');
 modeUid='legacy';assert.equal(modeStore.maySeedPersonalDefaults(),false);modeValue=false;assert.equal(await modeStore.refreshMode(),true);assert.equal(modeStore.maySeedPersonalDefaults(),true);
 modeOnline=false;assert.equal(modeStore.maySeedPersonalDefaults(),false,'offline never generates an unverified default');
 console.log('PASS managed mode known before default generation and preserved on expiry');
 console.log('PASS shared film snapshot: widths and prices frozen independently');
 console.log('PASS shared item snapshot: filtered rows, independent historical price, manual room quantity');
 console.log('PASS managed list isolation, selection revalidation, expiry, revocation, offline, account switch, invalid data');
})().catch(e=>{console.error(e);process.exitCode=1});
