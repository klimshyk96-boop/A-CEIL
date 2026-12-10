// Isolated read-only cloud reader; no persistent session and no privileged API.
export function readOnlyFetch(base,send){
 const origin=new URL(base).origin;
 return (input,init)=>{const u=new URL(typeof input==='string'||input instanceof URL?input:input.url),method=String(init?.method||input?.method||'GET').toUpperCase();
 if(u.origin!==origin||!((method==='GET'&&['/rest/v1/projects','/rest/v1/profiles','/auth/v1/user'].includes(u.pathname))||(method==='POST'&&['/auth/v1/token','/auth/v1/logout'].includes(u.pathname))))throw Error('3D LAB: заборонена операція');return send(input,init);};
}
export function profileAllowed(p,now=Date.now()){return !!(p&&p.is_active===true&&p.approval_status==='approved'&&(p.demo_enabled===false||(p.demo_enabled===true&&Date.parse(p.demo_expires_at)>now)));}
const result=r=>{if(r.error)throw Error(r.error.message||'Помилка читання');return r.data};
export function createProjectReader(client){
 let uid=null,epoch=0;
 function check(id,v){if(!id||uid!==id||epoch!==v)throw Error('Сесію змінено');}
 async function verify(){
 const id=uid,v=epoch;check(id,v);
 const user=result(await client.auth.getUser())?.user;check(id,v);if(user?.id!==id)throw Error('Сесію змінено');
 const p=result(await client.from('profiles').select('id,is_active,approval_status,demo_enabled,demo_expires_at').eq('id',id).maybeSingle());check(id,v);
 if(!profileAllowed(p))throw Error('Доступ неактивний. Спочатку увійдіть до редактора.');
 return{id,v};
 }
 return {
 async login(email,password){const v=++epoch;uid=null;const data=result(await client.auth.signInWithPassword({email,password}));if(v!==epoch)throw Error('Сесію змінено');uid=data?.user?.id||null;try{await verify();return uid;}catch(e){uid=null;++epoch;await client.auth.signOut({scope:'local'});throw e;}},
 async list(offset=0){const{id,v}=await verify();const rows=result(await client.from('projects').select('id,name,created_at').order('created_at',{ascending:false}).order('id',{ascending:true}).range(offset,offset+49));check(id,v);return Array.isArray(rows)?rows:[];},
 async project(projectId){const{id,v}=await verify();const row=result(await client.from('projects').select('id,name,state').eq('id',projectId).maybeSingle());check(id,v);if(!row||String(row.id)!==String(projectId)||!row.state)throw Error('Проєкт недоступний або порожній');return row;},
 async verify(){await verify();return true;},async logout(){uid=null;++epoch;await client.auth.signOut({scope:'local'});},get authenticated(){return !!uid;}
 };
}
export function projectRooms(row,roomsFromBackup){const s=typeof row.state==='string'?JSON.parse(row.state):row.state;if(!s||typeof s!=='object')throw Error('Некоректні дані проєкту');if(s.archivedAt)throw Error('Цей проєкт в архіві. Оберіть активний.');return roomsFromBackup(Array.isArray(s.rooms)&&s.rooms.length?{name:row.name,rooms:s.rooms}:{name:row.name,state:s});}
