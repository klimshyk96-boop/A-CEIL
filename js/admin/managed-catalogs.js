/* Volatile, read-only shared lists. Intentionally NOT connected to persistent
 * personal catalog writers. Wire to the final picker boundaries before release. */
(function(root){
"use strict";
function create({user,client,online,onChange}){
 const keys=["walls","ceiling","items","films"];
 let rows=[],uid=null,generation=0,ready=false,activeClient=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const current=()=>user()?.id||null;
 function invalidate(){generation++;rows=[];uid=null;ready=false;activeClient=null;if(onChange)onChange();}
 function usable(){return !!(ready&&uid&&uid===current()&&activeClient===client()&&online());}
 function snapshot(){return usable()?copy(rows):[];}
 function managed(){return usable()&&rows.some(r=>r.managed===true);}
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
   const checked=r.data.map(x=>{
    if(!x||typeof x.owner_id!=="string"||x.managed!==true)throw Error("invalid managed catalog");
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
   rows=checked;uid=id;activeClient=c;ready=true;if(onChange)onChange();return true;
  }catch(_){return false;}
 }
 return Object.freeze({refresh,invalidate,snapshot,managed,get,ready:usable});
}
if(typeof module==="object"&&module.exports)module.exports={create};
else {
 root.ACEILManagedCatalogs=Object.freeze({create});
 const store=create({
  user:()=>root._sbUser||null,
  client:()=>root._sb||null,
  online:()=>navigator.onLine===true,
  onChange:()=>root.dispatchEvent(new CustomEvent("aceil:managed-catalogs-changed"))
 });
 root.ACEILSharedListStore=store;
 root.addEventListener("aceil:user-storage-changed",store.invalidate);
 root.addEventListener("offline",store.invalidate);
 document.addEventListener("visibilitychange",store.invalidate);
}
})(typeof window==="undefined"?globalThis:window);
