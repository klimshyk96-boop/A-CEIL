import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {transformSync} from 'esbuild';
const source=fs.readFileSync(new URL('../js/auth/033-aceil-supabase-auth-offline-access.js',import.meta.url),'utf8');
const initial=source.slice(source.indexOf('let _sb=null'),source.indexOf('function A·CEILMergeCloudProjects'));
const save=source.slice(source.indexOf('function _nomenSaveBlocked'),source.indexOf('async function loadNomenclatureFromCloud'));
assert.ok(initial.includes('window.ACEILNomenCanWrite=_nomenHasVerifiedWrite'));assert.ok(source.indexOf('window.ACEILNomenCanWrite=')<source.indexOf('window._initSupabase='));
for(const compact of [false,true]){
 let reads=0,writes=0;let pending;
 const row={items:[{id:'a',name:'A',qty:0}],groups:[],wall_presets:[],light_types:[]};
 const window={_nomenCloudLoaded:true,__diagSilent:()=>{},dispatchEvent:()=>{}};
 const client={from(){return{select(){return{eq(){return{maybeSingle(){reads++;return pending||Promise.resolve({data:row,error:null});}}}}},upsert(){writes++;return Promise.resolve({error:null});}}}};
 const c=vm.createContext({window,navigator:{onLine:true},client,row,console,CustomEvent:class{},localStorage:{getItem:()=>null},lightTypes:[]});
 const body=initial+'\n'+save+'\nfunction _nomenVerifiedFingerprint(r){return JSON.stringify([r.items||[],r.groups||[],r.wall_presets||[],r.light_types||[]])}function _nomenV339CaptureCatalog(){return {items:[{id:"a",name:"Changed",qty:0}],groups:[]}}function _nomenV339Key(it){return it.id}function _nomenRecordServerRead(){};window.test={save:saveNomenclatureToCloud,verify(){_sb=client;_sbUser={id:"u"};_nomenVerified={user:"u",client,fingerprint:_nomenVerifiedFingerprint(row),row};},switchUser(){_sbUser={id:"other"};},guard:_nomenHasVerifiedWrite};';
 vm.runInContext(compact?transformSync(body,{loader:'js',target:'esnext',minifyWhitespace:true,minifySyntax:false,minifyIdentifiers:false}).code:body,c);
 const t=window.test,original=window.ACEILNomenCanWrite;
 assert.equal(await t.save(),false);assert.equal(reads,0);t.verify();
 delete window.ACEILNomenCanWrite;assert.equal(await t.save(),false);assert.equal(reads,0);assert.equal(writes,0);
 window.ACEILNomenCanWrite=()=>{throw Error('uninitialized')};assert.equal(await t.save(),false);assert.equal(reads,0);
 window.ACEILNomenCanWrite=original;window.A_CEIL_NOMENCLATURE_DENIED=true;assert.equal(await t.save(),false);assert.equal(reads,0);window.A_CEIL_NOMENCLATURE_DENIED=false;
 let resolve;pending=new Promise(r=>resolve=r);const job=t.save();assert.equal(reads,1);delete window.ACEILNomenCanWrite;resolve({data:row,error:null});assert.equal(await job,false);assert.equal(writes,0);pending=null;
 window.ACEILNomenCanWrite=original;assert.equal(await t.save(),true);assert.equal(writes,1);
 t.switchUser();window.ACEILNomenCanWrite=()=>true;assert.equal(await t.save(),false);assert.equal(writes,1);
}
console.log('NOMENCLATURE STARTUP WRITE GUARD PASS — missing API, offline, revoked access, mid-read removal, valid write, account switch; source and minified');
