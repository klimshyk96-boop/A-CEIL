/* Lazy owner-only lab. No editor or project mutation. */
(function(){
"use strict";
if(window.A_CEIL_AI_Scan)return;
function client(){try{return typeof _sb!=="undefined"?_sb:window._sb}catch(_){return null}}
function user(){try{return typeof _sbUser!=="undefined"?_sbUser:window._sbUser}catch(_){return null}}
var multipliers={"claude-haiku-5-5":1,"claude-sonnet-4-6":2,"claude-sonnet-5":2.5,"claude-sonnet-5-5":3.5,"claude-opus-4-8":4,"claude-opus-5":5,"claude-opus-5-5":6,"claude-fable-5":10,"claude-fable-5-1":10,"claude-fable-5-2":10};
function close(){var el=document.getElementById("aceilAiScanLab");if(el)el.remove()}
async function call(body){
 var c=client();if(!c||!user())throw Error("Потрібен вхід в акаунт");
 var r=await c.functions.invoke("aceil-ai-scan",{body:body});
 if(r.error){var detail;try{detail=await r.error.context.json()}catch(_){}throw Error(detail?.error||"AI Scan недоступний")}
 return r.data;
}
async function imageOf(file){
 if(!file||!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20000000)throw Error("Оберіть JPG, PNG або WebP до 20 МБ.");
 var url=URL.createObjectURL(file),im=new Image();
 try{await new Promise(function(resolve,reject){im.onload=resolve;im.onerror=function(){reject(Error("Не вдалося відкрити фото"))};im.src=url});
  var k=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement("canvas");
  cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));var ctx=cv.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(im,0,0,cv.width,cv.height);
  var data=cv.toDataURL("image/jpeg",.9);if(data.length>2666700)data=cv.toDataURL("image/jpeg",.72);if(data.length>2666700)throw Error("Фото завелике");return data;
 }finally{URL.revokeObjectURL(url)}
}
function open(){
 close();var owner=user()?.id;if(!owner)return;
 var box=document.createElement("div");box.id="aceilAiScanLab";box.style.cssText="position:fixed;inset:0;z-index:2147483400;background:#0009;display:flex;align-items:center;justify-content:center;padding:12px";
 box.innerHTML='<section role="dialog" aria-modal="true" aria-label="AI Scan" style="width:min(640px,100%);max-height:90dvh;overflow:auto;background:#fff;color:#172033;border-radius:16px;padding:16px;box-sizing:border-box"><div style="display:flex;align-items:center;justify-content:space-between"><b style="font-size:20px">AI Scan · тестова лабораторія</b><button type="button" data-close>×</button></div><p style="font-size:13px">Тільки для власника. Фото без імен, адрес та телефонів буде передано зовнішньому AI. Проєкт не змінюється.</p><p data-status role="status">Перевіряємо налаштування…</p><label>Модель <select data-model style="display:block;width:100%;font-size:16px" disabled></select></label><p><button type="button" data-ping disabled>Перевірити API (платний запит)</button></p><label>Фото креслення<input data-file type="file" accept="image/jpeg,image/png,image/webp" style="display:block;width:100%;font-size:16px"></label><img data-preview alt="Фото для відправлення" style="display:none;max-width:100%;max-height:250px;object-fit:contain;margin:10px auto"><p><button type="button" data-scan disabled>Розпізнати фото</button></p><div data-result aria-live="polite" style="white-space:pre-wrap;font-size:13px;overflow-wrap:anywhere"></div></section>';
 document.body.appendChild(box);
 var q=s=>box.querySelector(s),status=q("[data-status]"),model=q("[data-model]"),ping=q("[data-ping]"),scan=q("[data-scan]"),file=q("[data-file]"),preview=q("[data-preview]"),out=q("[data-result]"),image=null,ready=false,busy=false,seq=0,provider="";
 function current(){return box.isConnected&&user()?.id===owner}
 function buttons(){ping.disabled=!ready||busy;scan.disabled=!ready||busy||!image;model.disabled=!ready||busy;file.disabled=busy}
 q("[data-close]").onclick=close;
 function format(r){
  var lines=["Модель: "+(r.model_requested||model.value),"Модель за відповіддю шлюзу: "+(r.model_reported||"не вказано"),"Час: "+((r.elapsed_ms||0)/1000).toFixed(1)+" с"];
  var u=r.usage||{};lines.push("Токени API: "+(u.total_tokens??"не повідомлено")+" (вхід "+(u.input_tokens??"—")+", вихід "+(u.output_tokens??"—")+")");
  if(provider==="api.scopto.xyz"&&multipliers[r.model_requested]&&u.total_tokens!=null)lines.push("Оцінка списання Scopto: "+Math.ceil(u.total_tokens*multipliers[r.model_requested])+" (звірити з кабінетом)");
  if(r.finish_reason)lines.push("Завершення: "+r.finish_reason+" · ліміт виходу: "+(r.output_limit??"—")+" · символів відповіді: "+(r.answer_chars??"—"));if(u.reasoning_tokens!=null)lines.push("Токени мислення: "+u.reasoning_tokens);if(!r.ok){var explanations={output_token_limit:"Вичерпано ліміт генерації. Спробуйте іншу модель; автоматичного повтору немає.",empty_provider_answer:"Шлюз повернув порожню відповідь.",invalid_scan_json:"Модель повернула некоректний JSON."};lines.push("Помилка: "+(explanations[r.error]||r.error||"невідома"));return lines.join("\n")}
  if(r.answer!=null){lines.push("Відповідь: "+r.answer);return lines.join("\n")}
  var result=r.result,m=r.metrics||{};
  lines.push("Стіни: "+result.walls.length+"; сумнівні: "+result.walls.filter(w=>w.doubtful).length);
  lines.push("Периметр: "+(m.perimeter_cm==null?"невідомий":(m.perimeter_cm/100).toFixed(3)+" м (за прочитаними розмірами)"));
  lines.push("Нев’язка: "+(m.closure?m.closure.error_cm.toFixed(2)+" см (лише прямокутна модель)":"не визначена"));
  lines.push("Площа: не розраховується до перевірки геометрії.","");
  result.walls.forEach(function(w,i){lines.push((i+1)+". "+w.direction+" · "+(w.length_cm??"невідомо")+" см"+(w.doubtful?" ⚠️":"")+(w.raw?" · "+w.raw:"")+(w.alternatives_cm.length?" · варіанти: "+w.alternatives_cm.join(", "):""))});
  if(result.diagonals.length)lines.push("Діагоналі: "+JSON.stringify(result.diagonals));
  if(result.notes.length)lines.push("Примітки: "+result.notes.join("; "));
  lines.push("\nJSON:\n"+JSON.stringify(result,null,2));return lines.join("\n");
 }
 async function run(action){if(!ready||busy||!current()||(action==="scan"&&!image))return;busy=true;buttons();out.textContent="";status.textContent="Запит до AI… Не повторюйте, поки запит триває.";
  try{var r=await call({action:action,model:model.value,...(action==="scan"?{image:image}:{})});if(current()){out.textContent=format(r);status.textContent=r.ok?"Готово · перевірте розміри":"Запит не завершено успішно"}}
  catch(e){if(current())status.textContent="Помилка: "+e.message}
  finally{busy=false;if(current())buttons()}
 }
 ping.onclick=()=>run("ping");scan.onclick=()=>run("scan");
 file.onchange=async function(){var n=++seq;image=null;preview.style.display="none";buttons();try{var data=await imageOf(file.files[0]);if(current()&&n===seq){image=data;preview.src=data;preview.style.display="block";buttons()}}catch(e){if(current()&&n===seq)status.textContent=e.message}};
 call({action:"status"}).then(function(r){if(!current())return;provider=r.provider||"";(r.models||[]).forEach(function(id){var opt=document.createElement("option");opt.value=id;opt.textContent=id;model.appendChild(opt)});if(Array.from(model.options).some(o=>o.value==="claude-opus-5-5"))model.value="claude-opus-5-5";ready=!!r.configured&&model.options.length>0;status.textContent=ready?provider+" · запити витрачають токени.":"Додайте AI_SCAN_API_KEY у секрети Supabase Edge Functions.";buttons()}).catch(e=>{if(current())status.textContent="Помилка: "+e.message});
}
window.addEventListener("aceil:user-storage-changed",close);
window.A_CEIL_AI_Scan=Object.freeze({open:open,close:close});
})();
