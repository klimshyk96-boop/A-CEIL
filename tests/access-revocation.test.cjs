'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const auth=read('js/auth/033-aceil-supabase-auth-offline-access.js'),clean=read('js/admin/159-aceil-access-clean.js');
function fixture(){
  let now=Date.now(),profile={is_active:true,approval_status:'approved'},state={mode:'full'},failure=null,reads=0,gate=null;
  const user={id:'test-user',email:'test@example.test'},cache=new Map(),doc={visibilityState:'visible'};
  const c={console,JSON,Promise,Number,String,Date:{now:()=>now},location:{hostname:'a-ceil.pp.ua'},navigator:{onLine:true},document:doc,
    localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)},
    A_CEIL_demoExpiredLocally:()=>state.mode==='demo_expired',A_CEIL_hideDemoBanner(){},A_CEIL_applyDemoStatus(){},
    A_CEIL_showAccessGate:m=>gate=m,A_CEIL_hideAccessGate:()=>gate=null,hideAuthScreen(){},setUserPill(){},hideSync(){},$:()=>({}),
    _sbUser:user,withTimeout:x=>x};
  const q={select(){return q},eq(){return q},async maybeSingle(){reads++;return failure?{error:failure}:{data:profile}}};
  c._sb={from:()=>q,rpc:async()=>({data:state})};c.window=c;
  vm.createContext(c);
  vm.runInContext(auth.slice(auth.indexOf('const A_CEIL_OFFLINE_USER_KEY'),auth.indexOf('/* One-hour DEMO.')),c);
  vm.runInContext(auth.slice(auth.indexOf('async function A_CEIL_checkActive(user){'),auth.indexOf('function A_CEIL_showAccessGate(mode)')),c);
  return {c,user,cache,gate:()=>gate,reads:()=>reads,setProfile:p=>profile=p,setState:s=>state=s,setFailure:e=>failure=e,advance:ms=>now+=ms};
}
test('offline needs a fresh permission bound to the account, not just cached identity or legacy flag',async()=>{
  const f=fixture(),{c,user,cache}=f;
  assert.equal(c.A_CEIL_enterOfflineMode(user),false);
  cache.set('A_CEIL_offline_access_v1',JSON.stringify({userId:user.id,active:true,savedAt:Date.now()}));
  assert.equal(c.A_CEIL_enterOfflineMode(user),false);
  assert.equal(await c.A_CEIL_checkActive(user),true);
  assert.equal(c.A_CEIL_enterOfflineMode(user),true);
  assert.equal(c.A_CEIL_hasOfflineAccess({id:'different'}),false);
  f.advance(24*60*60*1000);
  assert.equal(c.A_CEIL_enterOfflineMode(user),false);
});
test('rejected, inactive and pending accounts revoke even a fresh local permission',async()=>{
  for(const [profile,reason] of [[{is_active:true,approval_status:'rejected'},'rejected'],[{is_active:false,approval_status:'approved'},'inactive'],[{is_active:true,approval_status:'pending'},'pending']]){
    const f=fixture(),{c,user,cache}=f;
    assert.equal(await c.A_CEIL_checkActive(user),true);
    cache.set('A_CEIL_access_snapshot_v1','old grant');
    f.setProfile(profile);
    assert.equal(await c.A_CEIL_checkActive(user),false);
    assert.equal(f.gate(),reason);assert.equal(cache.has('A_CEIL_access_snapshot_v1'),false);
    assert.equal(c.A_CEIL_hasOfflineAccess(user),false);
    c.navigator.onLine=false;
    assert.equal(c.A_CEIL_enterOfflineMode(user),false);
    assert.equal(f.gate(),reason);
  }
});
test('foreground recheck recognizes revocation and only a fresh positive server response restores permission',async()=>{
  const f=fixture(),{c,user}=f;
  assert.equal(await c.A_CEIL_checkActive(user),true);
  f.setProfile({is_active:false,approval_status:'approved'});
  assert.equal(await c.A_CEIL_revalidateAccess(),false);
  f.setFailure(new Error('Failed to fetch'));
  assert.equal(await c.A_CEIL_checkActive(user),false);
  f.setFailure(null);f.setProfile({is_active:true,approval_status:'approved'});
  assert.equal(await c.A_CEIL_revalidateAccess(),true);
  assert.equal(c.A_CEIL_hasOfflineAccess(user),true);
});
test('a true outage can use a valid lease but expired demo cannot',async()=>{
  const f=fixture(),{c,user}=f;
  assert.equal(await c.A_CEIL_checkActive(user),true);
  f.setFailure(new Error('Failed to fetch'));
  assert.equal(await c.A_CEIL_checkActive(user),true);
  f.setState({mode:'demo_expired'});
  assert.equal(c.A_CEIL_enterOfflineMode(user),false);
});
test('an empty rights RPC is authoritative and never revives cached access',async()=>{
  const f=fixture(),{c,user,cache}=f;
  assert.equal(await c.A_CEIL_checkActive(user),true);
  const src=clean.slice(clean.indexOf('function offlineAccess(u)'),clean.indexOf('function nomItemKey'));
  Object.assign(c,{ACCESS_CACHE_KEY:'A_CEIL_access_snapshot_v1',ACCESS:null,lastRightsAt:0,lastRightsUid:'',lastRightsClient:null,
    sb:()=>c._sb,usr:()=>c._sbUser,saveAccessSnapshot(){},applyNomGate(){},isTransientNetworkError:()=>false});
  vm.runInContext(src,c);
  cache.set('A_CEIL_access_snapshot_v1',JSON.stringify({userId:user.id,access:{is_active:true}}));
  c._sb.rpc=async()=>({data:[],error:null});
  assert.equal(await c.rights(),null);assert.equal(c.A_CEIL_hasOfflineAccess(user),false);
  assert.equal(c.offlineAccess(user),null);
});
