/* Volatile, read-only shared lists. Intentionally NOT connected to persistent
 * personal catalog writers. Wire to the final picker boundaries before release. */
(function(root){
"use strict";
function create({user,client,online,onChange,now=Date.now,maxAgeMs=10000,schedule=null,cancel=null}){
 const keys=["walls","ceiling","items","films"];
 let rows=[],uid=null,generation=0,ready=false,activeClient=null,expiresAt=0,managedUid=null,expiryTimer=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const current=()=>user()?.id||null;
 function invalidate(){if(expiryTimer!==null&&cancel)cancel(expiryTimer);expiryTimer=null;generation++;rows=[];uid=null;ready=false;activeClient=null;expiresAt=0;if(managedUid!==current())managedUid=null;if(onChange)onChange();}
 function usable(){
  if(ready&&(uid!==current()||activeClient!==client()||!online()||now()>=expiresAt)){invalidate();return false;}
  return !!(ready&&uid&&uid===current()&&activeClient===client()&&online()&&now()<expiresAt);
 }
 function snapshot(){return usable()?copy(rows):[];}
 // A lost/expired connection must not restore legacy default lists for a known managed account.
 function managed(){return !!(managedUid&&managedUid===current());}
 function get(kind){
  if(!keys.includes(kind)||!usable())return [];
  return copy(rows.filter(r=>r[kind]!==null&&r[kind]!==undefined).map(r=>({owner_id:r.owner_id,data:r[kind]})));
 }
 async function refresh(){
  const id=current(),c=client();invalidate();
  const token=generation;
  if(!id||!c||!online())return false;
  try{
   const r=await c.rpc("aceil_get_managed_catalogs");
   if(token!==generation||id!==current()||c!==client()||!online())return false;
   if(r.error||!Array.isArray(r.data))return false;
   const seen=new Set();
   const checked=r.data.map(x=>{
    if(!x||typeof x.owner_id!=="string"||!x.owner_id||seen.has(x.owner_id)||x.managed!==true)throw Error("invalid managed catalog");
    seen.add(x.owner_id);
    const out={owner_id:x.owner_id,managed:true};
    keys.forEach(k=>{
     const v=x[k];
     if(v===null){out[k]=null;return;}
     if((k==="walls"||k==="ceiling")?!Array.isArray(v):!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid section");
     if(k==="items"&&(!Array.isArray(v.items)||!Array.isArray(v.groups)))throw Error("invalid item catalog");
     out[k]=copy(v);
    });
    return out;
   });
   rows=checked;uid=id;activeClient=c;expiresAt=now()+maxAgeMs;managedUid=checked.length?id:null;ready=true;
   if(schedule&&cancel)expiryTimer=schedule(()=>{if(token===generation)invalidate();},maxAgeMs);
   if(onChange)onChange();return true;
  }catch(_){return false;}
 }
 // Revalidate a selection against the server immediately before applying it.
 async function select(kind,ownerId,match){
  if(typeof match!=="function"||!keys.includes(kind))return null;
  if(!(await refresh())||!usable())return null;
  const section=get(kind).find(row=>row.owner_id===ownerId);
  if(!section)return null;
  const value=match(section.data);
  return value==null?null:copy(value);
 }
 return Object.freeze({refresh,invalidate,snapshot,managed,get,select,ready:usable});
}
if(typeof module==="object"&&module.exports)module.exports={create};
else {
 root.ACEILManagedCatalogs=Object.freeze({create});
 const store=create({
  // Auth is declared with top-level let in the auth module, not reliably a window property.
  user:()=>typeof _sbUser!=='undefined'?_sbUser:(root._sbUser||null),
  client:()=>typeof _sb!=='undefined'?_sb:(root._sb||null),
  online:()=>navigator.onLine===true,
  schedule:(fn,ms)=>root.setTimeout(fn,ms),cancel:id=>root.clearTimeout(id),
  onChange:()=>root.dispatchEvent(new CustomEvent("aceil:managed-catalogs-changed"))
 });
 root.ACEILSharedListStore=store;
 root.addEventListener("aceil:user-storage-changed",store.invalidate);
 root.addEventListener("offline",store.invalidate);
 document.addEventListener("visibilitychange",store.invalidate);
}
})(typeof window==="undefined"?globalThis:window);
