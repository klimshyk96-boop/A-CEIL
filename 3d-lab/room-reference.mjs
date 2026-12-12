export const visualFields=['height','ceiling','walls','floor','finish','roomKelvin','lightMode','wallFinish','profile','insertColor','quality','lightIntensity','floatingKelvin','floatingEnabled','premiumFilm','magneticStyle','pointEnabled','trackEnabled','lineEnabled'];
export function referenceBook(){
 const book=new Map();return {clear(){book.clear();},save(key,settings,overrides,view){const snapshot=JSON.parse(JSON.stringify({settings,overrides,view}));book.set(key,snapshot);return JSON.parse(JSON.stringify(snapshot));},get(key){const v=book.get(key);return v?JSON.parse(JSON.stringify(v)):null;},has(key){return book.has(key);}};
}

export function roomSignature(scope,index,model){
 const text=JSON.stringify([scope,index,model.polygon,model.profiles?.segments,model.lights,model.lines,model.cornices,model.openings,model.color]);let a=2166136261,b=5381;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}return (a>>>0).toString(16)+'-'+(b>>>0).toString(16);
}
export function localReferences(storage){
 const prefix='aceil-3d-reference-v1:';
 return {save(key,value){try{if(!key)return false;storage.setItem(prefix+key,JSON.stringify(value));return true;}catch{return false;}},get(key){try{if(!key)return null;const v=JSON.parse(storage.getItem(prefix+key));return v&&v.settings&&v.view&&v.overrides&&['inside','orbit','plan'].includes(v.view.mode)?v:null;}catch{return null;}},remove(key){try{if(key)storage.removeItem(prefix+key);}catch{}},clear(){try{for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(k?.startsWith(prefix))storage.removeItem(k);}}catch{}}};
}

// HTML option text must never become a room array index.
export function roomIndex(value,list){if(!Array.isArray(list)||!list.length)return -1;const i=typeof value==='number'?value:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN;return Number.isSafeInteger(i)&&i>=0&&i<list.length?i:0;}

// Session-only variants; keyed by the room signature, not by an array index.
export function variantBook(){const items=new Map(),key=(room,slot)=>room+'|'+slot;return{clear(){items.clear()},save(room,slot,settings,overrides){if(!room||!['A','B'].includes(slot))return false;items.set(key(room,slot),JSON.stringify({settings,overrides}));return true;},get(room,slot){const v=items.get(key(room,slot));return v?JSON.parse(v):null;}};}
