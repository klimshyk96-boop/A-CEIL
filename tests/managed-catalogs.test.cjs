const assert=require('node:assert/strict');
const {create}=require('../js/admin/managed-catalogs.js');
(async()=>{
 let uid='recipient',isOnline=true,pending,rows=[{owner_id:'owner',managed:true,walls:[{name:'A'}],ceiling:null,items:null,films:null}];
 const client={rpc:async name=>{assert.equal(name,'aceil_get_managed_catalogs');return pending?await pending:{data:rows}}};
 const s=create({user:()=>({id:uid}),client:()=>client,online:()=>isOnline});
 assert.equal(s.ready(),false);assert.deepEqual(s.get('walls'),[]);
 assert.equal(await s.refresh(),true);assert.equal(s.managed(),true);assert.equal(s.get('walls')[0].data[0].name,'A');assert.deepEqual(s.get('films'),[]);
 const local=s.get('walls');local[0].data[0].name='Changed';assert.equal(s.get('walls')[0].data[0].name,'A');
 rows=[{...rows[0],walls:null}];assert.equal(await s.refresh(),true);assert.deepEqual(s.get('walls'),[]);
 rows=[{...rows[0],walls:[{name:'A'}]}];await s.refresh();isOnline=false;assert.deepEqual(s.get('walls'),[]);isOnline=true;
 let resolve;pending=new Promise(r=>resolve=r);const old=s.refresh();uid='other';s.invalidate();resolve({data:rows});assert.equal(await old,false);assert.deepEqual(s.get('walls'),[]);
 pending=null;await s.refresh();assert.equal(s.ready(),true);s.invalidate();assert.equal(s.ready(),false);
 rows=[{owner_id:'owner',managed:true,walls:null,ceiling:[{id:'ce1'}],items:{items:[{id:'i1'}],groups:[]},films:{v:1,custom:{},pricing:{}}}];
 assert.equal(await s.refresh(),true);assert.deepEqual(s.get('walls'),[]);assert.equal(s.get('ceiling')[0].data[0].id,'ce1');assert.equal(s.get('items')[0].data.items[0].id,'i1');assert.equal(s.get('films')[0].data.v,1);
 rows=[{...rows[0],items:{items:[]}}];assert.equal(await s.refresh(),false);assert.deepEqual(s.get('walls'),[]);
 console.log('PASS managed list isolation, revocation, offline, account switch, invalid data');
})().catch(e=>{console.error(e);process.exitCode=1});
