/* Room-only merchandise lines: independently priced from installation. */
(function(){
"use strict";
const KIND="lighting-product",isProduct=it=>!!(it&&it.roomScoped===true&&it.roomScopedKind===KIND);
function eligible(it){
 if(!it||it.roomScoped||it.filmPickerManaged)return false;
 const n=String(it.name||"").trim().toLowerCase().replace(/\s+/g," ");
 return /^(люстра|люстри|світильник точковий|точковий світильник|подвійний точковий світильник|світильник подвійний точковий|накладний шинопровід|вмонтований шинопровід|вбудований шинопровід)$/.test(n);
}
function number(v){const t=String(v??"").trim().replace(",",".");return /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(t)?Number(t):NaN}
function make(parent,values,id){
 if(!eligible(parent))throw Error("Позиція недоступна");
 const name=String(values.name||"").trim().slice(0,160),qty=number(values.qty),price=number(values.price),unit=values.unit==="м"?"м":"шт";
 if(!name||!Number.isFinite(qty)||qty<=0||qty>100000||!Number.isFinite(price)||price<0||price>100000000||(unit==="шт"&&!Number.isInteger(qty)))throw Error("Вкажіть назву, додатну кількість і ціну за одиницю");
 return {id,groupId:parent.groupId,name:"Товар: "+name,productName:name,productParentId:String(parent.id),productParentName:parent.name,roomScoped:true,roomScopedKind:KIND,source:"room_product",icon:typeof values.icon==="string"&&values.icon.trim()?values.icon:"📦",iconUserSelected:values.iconUserSelected===true,unit,qty,price,inputMode:"manual",manualQtyOverride:true,autoFilled:false,autoZero:false};
}
function writable(){return !window.A_CEIL_NOMENCLATURE_DENIED&&!window.__A·CEILReportRendering&&document.getElementById("elementsModal")?.getAttribute("data-aceilv-readonly")!=="1"}
function context(){return JSON.stringify([typeof _sbUser!=="undefined"?_sbUser?.id:null,typeof _activeObjectId!=="undefined"?_activeObjectId:null,window._activeRoomId||null,typeof _currentProjectId!=="undefined"?_currentProjectId:null])}
function refresh(){renderElemList();recalcElemTotal();updateElemBadge();saveState()}
function open(id,edit){
 if(!writable())return;
 const old=edit?elemItems.find(i=>String(i.id)===String(id)&&isProduct(i)):null;
 if(edit&&!old)return;
 let parent=elemItems.find(i=>String(i.id)===String(old?old.productParentId:id)&&eligible(i));
 if(!parent&&old)parent={id:old.productParentId,name:old.productParentName,groupId:old.groupId};
 if(!parent||!eligible(parent))return;
 const snapshot=context(),parentId=String(parent.id);
 document.getElementById("aceilProductModal")?.remove();
 const modal=document.createElement("div");modal.id="aceilProductModal";modal.className="modal-overlay open";modal.style.cssText="z-index:16000;display:flex;align-items:center;justify-content:center";
 const card=document.createElement("div");card.className="modal";card.style.cssText="width:min(92vw,440px);max-height:85dvh;overflow:auto;padding:18px;box-sizing:border-box";
 const add=(tag,txt,host=card)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;host.append(e);return e};
 add("h3",old?"Редагувати товар":"Додати товар");add("p",parent.name+" · окремо від монтажу");
 const field=(label,value,decimal)=>{const l=add("label",label);l.style.cssText="display:block;margin:10px 0 4px;font-weight:600";const f=add("input",null,l);f.type="text";f.value=String(value??"");f.inputMode=decimal?"decimal":"text";f.style.cssText="display:block;width:100%;box-sizing:border-box;font-size:17px;padding:10px;margin:4px 0 0";return f};
 const name=field("Назва товару",old?.productName||"",false);name.maxLength=160;
 const unit=add("select");unit.setAttribute("aria-label","Одиниця товару");unit.style.cssText="width:100%;padding:10px;font-size:17px;margin:6px 0";
 for(const u of ["шт","м"]){const o=add("option",u,unit);o.value=u}
 unit.value=old?.unit==="м"?"м":"шт";
 const qty=field("Кількість",old?old.qty:(Number(parent.qty)>0&&Number.isInteger(Number(parent.qty))?parent.qty:1),true);
 const price=field("Ціна за одиницю, грн",old?.price??"",true);
 const sum=add("p","");sum.style.fontWeight="700";const error=add("p","");error.style.color="#b91c1c";
 function calc(){const q=number(qty.value),p=number(price.value);sum.textContent=Number.isFinite(q*p)&&q>=0&&p>=0?"Сума: "+(q*p).toFixed(2)+" грн":"Сума: —"}
 qty.addEventListener("input",calc);price.addEventListener("input",calc);calc();
 const actions=add("div");actions.style.cssText="display:flex;flex-wrap:wrap;gap:8px";
 const btn=(txt,fn)=>{const b=add("button",txt,actions);b.type="button";b.style.cssText="padding:12px;flex:1";b.onclick=fn;return b};
 const close=()=>modal.remove();
 function stillCurrent(){return writable()&&snapshot===context()&&(!old||elemItems.some(i=>String(i.id)===String(old.id)&&isProduct(i)))}
 btn("Зберегти",()=>{try{
   if(!stillCurrent())throw Error("Кімната змінилася. Відкрийте товар повторно.");
   const p=elemItems.find(i=>String(i.id)===parentId&&eligible(i))||(old?parent:null);
   if(!p)throw Error("Позицію видалено");
   const id=old?old.id:"rp_"+(window.crypto?.randomUUID?.()||Date.now()+"_"+Math.random().toString(36).slice(2)).replace(/-/g,"");
   const current=old?elemItems.find(x=>String(x.id)===String(id)&&isProduct(x)):null;
   const item=make(p,{name:name.value,qty:qty.value,price:price.value,unit:unit.value,icon:current?.icon,iconUserSelected:current?.iconUserSelected},id);
   if(old){const i=elemItems.findIndex(x=>String(x.id)===String(id));elemItems[i]=item;}
   else{const i=elemItems.findIndex(x=>String(x.id)===parentId);let end=i+1;while(end<elemItems.length&&isProduct(elemItems[end])&&elemItems[end].productParentId===parentId)end++;elemItems.splice(end,0,item);}
   close();refresh();
 }catch(e){error.textContent=e.message}});
 if(old)btn("Видалити",()=>{if(!stillCurrent()){error.textContent="Кімната змінилася";return}if(!window.confirm("Видалити товар із цієї кімнати?"))return;const i=elemItems.findIndex(x=>String(x.id)===String(old.id));if(i>=0)elemItems.splice(i,1);close();refresh()});
 btn("Скасувати",close);modal.append(card);document.body.append(modal);name.focus();
}
function order(rows){
 const items=rows.filter(i=>!isProduct(i)),products=rows.filter(isProduct),used=new Set(),out=[];
 for(const it of items){out.push(it);for(const p of products)if(String(it.id)===p.productParentId&&String(it.groupId)===String(p.groupId)){out.push(p);used.add(p)}}
 for(const p of products)if(!used.has(p))out.push(p);
 rows.splice(0,rows.length,...out);return rows;
}
function openIcon(id){
 if(!writable())return;
 const item=elemItems.find(i=>String(i.id)===String(id)&&isProduct(i));
 if(item&&typeof openEmojiPickerForItem==="function")openEmojiPickerForItem(item.id);
}
window.ACEILRoomProduct={isProduct,eligible,make,open,order,openIcon};
})();
