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
 var r=await c.functions.invoke("aceil-ai-scan",{body:body,timeout:body.action==="ping"?125000:15000});
 if(r.error){var detail;try{detail=await r.error.context.json()}catch(_){}throw Error(detail?.error||r.error.name||"AI Scan недоступний")}
 return r.data;
}
async function callLong(body){
 var c=client();if(!c||!user())throw Error("Потрібен вхід в акаунт");
 var session=await c.auth.getSession(),token=session.data?.session?.access_token;if(!token)throw Error("Потрібен активний сеанс");
 var r=await fetch("/api/ai-scan-long",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000),cache:"no-store"});
 var data=await r.json();if(!r.ok)throw Error(data.error||"long_worker_unavailable");return data;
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
 box.innerHTML='<section role="dialog" aria-modal="true" aria-label="AI Scan" style="width:min(640px,100%);max-height:90dvh;overflow:auto;background:#fff;color:#172033;border-radius:16px;padding:16px;box-sizing:border-box"><div style="display:flex;align-items:center;justify-content:space-between"><b style="font-size:20px">AI Scan · тестова лабораторія</b><button type="button" data-close>×</button></div><p style="font-size:13px">Тільки для власника. Фото без імен, адрес та телефонів буде передано зовнішньому AI. Проєкт не змінюється.</p><p data-status role="status">Перевіряємо налаштування…</p><label>Модель <select data-model style="display:block;width:100%;font-size:16px" disabled></select></label><p style="font-size:13px" data-budget></p><label style="display:block;font-size:14px"><input type="checkbox" data-effort checked> Низький reasoning (рекомендація підтримки Scopto)</label><p><button type="button" data-ping disabled>Тест тексту (платний)</button></p><label>Фото креслення<input data-file type="file" accept="image/jpeg,image/png,image/webp" style="display:block;width:100%;font-size:16px"></label><img data-preview alt="Фото для відправлення" style="display:none;max-width:100%;max-height:250px;object-fit:contain;margin:10px auto"><p><button type="button" data-probe disabled>Тест фото: одна цифра (платний)</button></p><label style="display:block;font-size:14px"><input type="checkbox" data-extended> Розширений бюджет: 16 000 вихідних токенів · Vercel (до 5 хв)</label><p data-long-status style="font-size:13px">Перевірка довгого режиму…</p><p><button type="button" data-scan disabled>Розпізнати фото</button></p><hr><b>Імпорт плану квартири · експеримент</b><p style="font-size:13px">Оберіть план у JPG/PNG/WebP вище (для PDF — знімок сторінки). Одна платна спроба через той самий API, до 16 000 вихідних токенів. Контури орієнтовні, розміри не вигадуються. Проєкт не змінюється.</p><p><button type="button" data-floorplan disabled>Розпізнати план квартири</button></p><div data-plan-preview></div><div data-result aria-live="polite" style="white-space:pre-wrap;font-size:13px;overflow-wrap:anywhere"></div></section>';
 document.body.appendChild(box);
 var q=s=>box.querySelector(s),status=q("[data-status]"),model=q("[data-model]"),ping=q("[data-ping]"),scan=q("[data-scan]"),file=q("[data-file]"),preview=q("[data-preview]"),out=q("[data-result]"),image=null,ready=false,busy=false,seq=0,provider="",limits={scan:3000,ping:256,probe:512,extended:16000},probe=q("[data-probe]"),effort=q("[data-effort]"),budget=q("[data-budget]"),extended=q("[data-extended]"),longStatus=q("[data-long-status]"),longReady=false,longModels=[],floorReady=false,floor=q("[data-floorplan]"),planPreview=q("[data-plan-preview]");
 var jobKey="A_CEIL_AI_SCAN_JOB_"+owner;
 function current(){return box.isConnected&&user()?.id===owner}
 function buttons(){floor.disabled=busy||!image||!floorReady||!longModels.includes(model.value);ping.disabled=!ready||busy;scan.disabled=!ready||busy||!image;model.disabled=!ready||busy;file.disabled=busy;probe.disabled=!ready||busy||!image;effort.disabled=busy;extended.disabled=busy||!ready||!longReady||!longModels.includes(model.value);if(extended.disabled&&!busy)extended.checked=false;if(extended.checked)effort.checked=true;budget.textContent="Ліміт виходу: текст "+limits.ping+", тест фото "+limits.probe+", креслення "+(extended.checked?limits.extended:limits.scan)+" токенів. "+(provider==="api.scopto.xyz"&&multipliers[model.value]?"Множник ×"+multipliers[model.value]+". ":"")+"Вхідні токени додатково."+(extended.checked&&multipliers[model.value]&&provider==="api.scopto.xyz"?" Максимум за вихід: "+(limits.extended*multipliers[model.value]).toLocaleString("uk-UA")+" токенів балансу.":"");}
 model.onchange=buttons;extended.onchange=buttons;effort.onchange=function(){if(!effort.checked)extended.checked=false;buttons()};
 q("[data-close]").onclick=close;
 function format(r){
  var lines=["Модель: "+(r.model_requested||model.value),"Модель за відповіддю шлюзу: "+(r.model_reported||"не вказано"),"Час: "+((r.elapsed_ms||0)/1000).toFixed(1)+" с"];
  var u=r.usage||{};lines.push("Токени API: "+(u.total_tokens??"не повідомлено")+" (вхід "+(u.input_tokens??"—")+", вихід "+(u.output_tokens??"—")+")");
  if(provider==="api.scopto.xyz"&&multipliers[r.model_requested]&&u.total_tokens!=null)lines.push("Оцінка списання Scopto: "+Math.ceil(u.total_tokens*multipliers[r.model_requested])+" (звірити з кабінетом)");
  if(r.finish_reason)lines.push("Завершення: "+r.finish_reason+" · ліміт виходу: "+(r.output_limit??"—")+" · символів відповіді: "+(r.answer_chars??"—"));if(u.reasoning_tokens!=null)lines.push("Токени мислення: "+u.reasoning_tokens);if(r.runtime)lines.push("Сервер: "+r.runtime);if(r.job_id)lines.push("ID запиту: "+r.job_id);if(r.low_effort_requested)lines.push("Запитано низький reasoning (фактичні витрати залежать від шлюзу)");if(r.diagnostics){var found=Object.keys(r.diagnostics).filter(k=>r.diagnostics[k]);lines.push("Поля шлюзу: "+(found.join(", ")||"додаткових полів не виявлено")+"; content: "+(r.content_format||"—"))}if(!r.ok){var explanations={output_token_limit:"Вичерпано ліміт генерації. Спробуйте іншу модель; автоматичного повтору немає.",empty_provider_answer:"Шлюз повернув порожню відповідь.",invalid_scan_json:"Модель повернула некоректний JSON.",job_expired_no_automatic_retry:"Сервер завершив обробку без збереженого результату. Списання невідоме; автоматичного повтору немає."};lines.push("Помилка: "+(explanations[r.error]||r.error||"невідома"));return lines.join("\n")}
  if(r.answer!=null){lines.push("Відповідь: "+r.answer);return lines.join("\n")}
  var result=r.result,m=r.metrics||{};
  if(result?.kind==="floorplan"){lines.push("Кімнат: "+result.rooms.length+" · прочитаних розмірів: "+m.known_edges+"/"+m.total_edges,"Контури орієнтовні. Не для виробництва.");result.rooms.forEach(function(room,i){lines.push((i+1)+". "+room.name+" · "+room.points.length+" стін · "+(room.printed_area_m2==null?"площа не вказана":room.printed_area_m2+" м² (з плану)"));lines.push("   "+room.lengths_cm.map(x=>x==null?"?":x+" см").join(" / "))});if(result.notes.length)lines.push("Примітки: "+result.notes.join("; "));lines.push("\nJSON:\n"+JSON.stringify(result,null,2));return lines.join("\n")}
  lines.push("Стіни: "+result.walls.length+"; сумнівні: "+result.walls.filter(w=>w.doubtful).length);
  lines.push("Периметр: "+(m.perimeter_cm==null?"невідомий":(m.perimeter_cm/100).toFixed(3)+" м (за прочитаними розмірами)"));
  lines.push("Нев’язка: "+(m.closure?m.closure.error_cm.toFixed(2)+" см (лише прямокутна модель)":"не визначена"));
  lines.push("Площа: не розраховується до перевірки геометрії.","");
  result.walls.forEach(function(w,i){lines.push((i+1)+". "+w.direction+" · "+(w.length_cm??"невідомо")+" см"+(w.doubtful?" ⚠️":"")+(w.raw?" · "+w.raw:"")+(w.alternatives_cm.length?" · варіанти: "+w.alternatives_cm.join(", "):""))});
  if(result.diagonals.length)lines.push("Діагоналі: "+JSON.stringify(result.diagonals));
  if(result.notes.length)lines.push("Примітки: "+result.notes.join("; "));
  lines.push("\nJSON:\n"+JSON.stringify(result,null,2));return lines.join("\n");
 }
 function jobId(){
  if(typeof crypto.randomUUID==="function")return crypto.randomUUID();
  var b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
  var h=Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");
  return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20);
 }
 function sleep(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
 function savedJob(){try{return JSON.parse(localStorage.getItem(jobKey)||"null")}catch(_){return null}}
 function storeJob(job){localStorage.setItem(jobKey,JSON.stringify(job))}
 function renderPlan(result){
  planPreview.replaceChildren();if(!result||result.kind!=="floorplan"||!Array.isArray(result.rooms))return;
  var ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),all=result.rooms.flatMap(r=>r.points);
  if(!all.length)return;
  var minX=Math.min(...all.map(p=>p[0])),maxX=Math.max(...all.map(p=>p[0])),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1]));
  svg.setAttribute("viewBox",[minX-20,minY-20,maxX-minX+40,maxY-minY+40].join(" "));svg.style.cssText="width:100%;max-height:360px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px";
  result.rooms.forEach(function(room,i){var poly=document.createElementNS(ns,"polygon"),color=["#2563eb","#059669","#b45309","#9333ea","#db2777"][i%5];poly.setAttribute("points",room.points.map(p=>p.join(",")).join(" "));poly.setAttribute("fill",color);poly.setAttribute("fill-opacity",".13");poly.setAttribute("stroke",color);poly.setAttribute("stroke-width","2");var title=document.createElementNS(ns,"title");title.textContent=(i+1)+". "+room.name;poly.appendChild(title);svg.appendChild(poly);var label=document.createElementNS(ns,"text");label.setAttribute("x",room.points.reduce((s,p)=>s+p[0],0)/room.points.length);label.setAttribute("y",room.points.reduce((s,p)=>s+p[1],0)/room.points.length);label.setAttribute("font-size","23");label.setAttribute("text-anchor","middle");label.setAttribute("fill","#172033");label.textContent=String(i+1);svg.appendChild(label)});
  planPreview.appendChild(svg);
 }
 function showResult(r){out.textContent=format(r);renderPlan(r.ok?r.result:null);status.textContent=r.ok?"Готово · перевірте розміри":"Запит не завершено успішно"}
 async function follow(job){
  var started=job.at;
  while(current()&&Date.now()-started<(job.runtime==="vercel"?360000:180000)){
   status.textContent="AI обробляє фото · "+Math.floor((Date.now()-started)/1000)+" с. Повторно не надсилаємо.";
   try{var r=await (job.runtime==="vercel"?callLong:call)({action:"job_status",job_id:job.id});if(!current())return;
    if(r.state==="done"){showResult(r.result||{ok:false,error:"result_missing",model_requested:job.model});return}
    if(r.state==="not_found"&&Date.now()-started>25000){status.textContent="Сервер не підтвердив запуск. Перевірте баланс перед новою спробою.";return}
   }catch(_){if(current())status.textContent="З’єднання нестабільне · перевіряємо результат без повторного розпізнавання."}
   await sleep(job.runtime==="vercel"?4000:2500);
  }
  if(current())status.textContent="Результат поки не отримано. Закрийте й відкрийте AI Scan для перевірки збереженого запиту.";
 }
 async function run(action){
  if(busy||!current()||(action==="floorplan"?floor.disabled:!ready)||(action!=="ping"&&!image))return;
  busy=true;buttons();out.textContent="";planPreview.replaceChildren();status.textContent="Запит до AI…";
  try{
   if(action==="scan"||action==="probe"||action==="floorplan"){
    var useLong=action==="floorplan"||(action==="scan"&&extended.checked);if(useLong&&(!longReady||!longModels.includes(model.value)))throw Error("Довгий режим не налаштовано");
    var job={id:jobId(),at:Date.now(),model:model.value,runtime:useLong?"vercel":"supabase"};storeJob(job);
    try{var accepted=await (useLong?callLong:call)({action:"scan_start",job_id:job.id,model:job.model,image:image,mode:action,low_effort:action==="floorplan"||effort.checked,extended:useLong});if(accepted.state==="done"&&current()){showResult(accepted.result);return}}catch(_){/* Lost acknowledgement: only read status, never resubmit. */}
    if(current())await follow(job);
   }else if(action==="ping"){var r=await call({action:"ping",model:model.value,low_effort:effort.checked});if(current())showResult(r)}
  }catch(e){if(current())status.textContent="Помилка: "+e.message}
  finally{busy=false;if(current())buttons()}
 }
 ping.onclick=()=>run("ping");scan.onclick=()=>run("scan");probe.onclick=()=>run("probe");floor.onclick=()=>run("floorplan");
 file.onchange=async function(){var n=++seq;image=null;preview.style.display="none";buttons();try{var data=await imageOf(file.files[0]);if(current()&&n===seq){image=data;preview.src=data;preview.style.display="block";buttons()}}catch(e){if(current()&&n===seq)status.textContent=e.message}};
 call({action:"status"}).then(function(r){if(!current())return;provider=r.provider||"";limits={...limits,...(r.limits||{}),extended:16000};(r.models||[]).forEach(function(id){var opt=document.createElement("option");opt.value=id;opt.textContent=id;model.appendChild(opt)});if(Array.from(model.options).some(o=>o.value==="claude-sonnet-4-6"))model.value="claude-sonnet-4-6";ready=!!r.configured&&model.options.length>0;status.textContent=ready?provider+" · запити витрачають токени.":"Додайте AI_SCAN_API_KEY у секрети Supabase Edge Functions.";buttons();var job=savedJob();if(job&&Date.now()-job.at<86400000){busy=true;buttons();(async()=>{try{var r=await call({action:"job_status",job_id:job.id});if(!current())return;if(r.state==="done")showResult(r.result||{ok:false,error:"result_missing"});else if(r.state==="running"||Date.now()-job.at<25000)await follow(job)}catch(_){if(current()&&Date.now()-job.at<(job.runtime==="vercel"?360000:180000))await follow(job)}finally{busy=false;if(current())buttons()}})()}}).catch(e=>{if(current())status.textContent="Помилка: "+e.message});
 callLong({action:"status"}).then(function(r){if(!current())return;longReady=r.runtime==="vercel"&&r.configured===true;longModels=Array.isArray(r.models)?r.models:[];floorReady=longReady&&r.floorplan===true;longStatus.textContent=longReady?"Довгий режим готовий · до 300 с.":"Довгий режим вимкнено: додайте AI_SCAN_API_KEY в Vercel.";buttons()}).catch(function(){if(current()){longStatus.textContent="Довгий режим недоступний. Не надсилаємо платний запит.";buttons()}});
}
window.addEventListener("aceil:user-storage-changed",close);
window.A_CEIL_AI_Scan=Object.freeze({open:open,close:close});
})();
