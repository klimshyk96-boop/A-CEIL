export const visualFields=['height','ceiling','walls','floor','finish','roomKelvin','lightMode','wallFinish','profile','insertColor','quality'];
export function referenceBook(){
 const book=new Map();return {clear(){book.clear();},save(key,settings,overrides,view){const snapshot=JSON.parse(JSON.stringify({settings,overrides,view}));book.set(key,snapshot);return JSON.parse(JSON.stringify(snapshot));},get(key){const v=book.get(key);return v?JSON.parse(JSON.stringify(v)):null;},has(key){return book.has(key);}};
}
