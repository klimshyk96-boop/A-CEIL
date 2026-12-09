const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../supabase/functions/aceil-ai-scan/handler.mjs'),'utf8').replace('export function createHandler','function createHandler');
function fixture(role='owner',key='fake-test-key',response=null,runtime='supabase'){
 let handler,calls=[],tasks=[],jobs=new Map();const env={SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'anon',AI_SCAN_API_KEY:key};
 const fetch=async(url,opts)=>{calls.push({url,opts});if(url.endsWith('/auth/v1/user'))return Response.json({id:'user'});if(url.endsWith('/rest/v1/rpc/get_my_access'))return Response.json([{app_role:role,is_active:true}]);if(url.includes('/rest/v1/aceil_ai_scan_jobs')){const q=new URL(url).searchParams,id=q.get('id')?.slice(3),uid=q.get('owner_id')?.slice(3);if(opts.method==='POST'){const job=JSON.parse(opts.body);if(jobs.has(job.id))return Response.json([]);jobs.set(job.id,{...job,created_at:new Date().toISOString()});return Response.json([job])}if(opts.method==='GET'){const job=jobs.get(id);return Response.json(job&&job.owner_id===uid?[job]:[])}if(opts.method==='PATCH'){const job=jobs.get(id);if(job&&job.owner_id===uid)Object.assign(job,JSON.parse(opts.body));return new Response(null,{status:204})}return new Response(null,{status:204})}return Response.json(response||{model:'test',choices:[{message:{content:JSON.stringify({walls:['east','south','west','north'].map(direction=>({direction,length_cm:100,doubtful:false}))})}}],usage:{prompt_tokens:120,completion_tokens:100,total_tokens:220}})};
 const ctx={env,fetch,Response,URL,AbortSignal,TextDecoder,Date,console,runtime,tasks};handler=vm.runInNewContext(source+'\ncreateHandler({env:k=>env[k],waitUntil:p=>tasks.push(p),runtime,fetchImpl:fetch})',ctx);
 return{calls,tasks,jobs,run:body=>handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer fake-user-jwt',Origin:'https://a-ceil.pp.ua'},body:JSON.stringify(body)}))};
}
test('owner status does not spend tokens or expose key',async()=>{let f=fixture();let r=await f.run({action:'status'});assert.equal(r.status,200);assert(!(await r.text()).includes('fake-test-key'));assert.equal(f.calls.length,2);f=fixture('member');assert.equal((await f.run({action:'status'})).status,403)});
test('unset key and invalid image never contact provider',async()=>{let f=fixture('owner','');assert.equal((await f.run({action:'ping',model:'claude-opus-5-5'})).status,503);assert.equal(f.calls.length,2);f=fixture();assert.equal((await f.run({action:'scan',model:'wrong',image:'x'})).status,400);assert.equal((await f.run({action:'scan',model:'claude-opus-5-5',image:'x'})).status,400);assert.equal(f.calls.length,4)});
test('vision uses bounded output and independent geometry',async()=>{const f=fixture();const r=await f.run({action:'scan',model:'claude-opus-5-5',image:'data:image/jpeg;base64,/9j/AAAA'});const d=await r.json();assert.equal(d.ok,true);assert.equal(d.metrics.perimeter_cm,400);assert.equal(d.metrics.closure.error_cm,0);assert.equal(d.metrics.area_cm2,null);assert.equal(d.usage.total_tokens,220);assert.equal(f.calls.length,3);const sent=JSON.parse(f.calls[2].opts.body);assert.equal(sent.max_tokens,3000);assert.equal(sent.messages[0].content[1].type,'image_url');assert.equal(f.calls[2].opts.redirect,'error')});

const request={action:'scan',model:'claude-opus-5-5',image:'data:image/jpeg;base64,/9j/AAAA'};
test('reports exhausted output limit instead of generic invalid response and never retries',async()=>{
 const f=fixture('owner','key',{model:'test',choices:[{finish_reason:'length',message:{content:null,reasoning_content:'must not be returned'}}],usage:{completion_tokens:3000,total_tokens:3762}});
 const d=await(await f.run(request)).json();assert.equal(d.error,'output_token_limit');assert.equal(d.finish_reason,'length');assert.equal(d.output_limit,3000);assert.equal(d.answer_chars,0);assert.equal(f.calls.length,3);assert(!JSON.stringify(d).includes('must not be returned'));
});
test('accepts compact JSON from text blocks and retains uncertainty',async()=>{
 const answer={w:[['E',100,null,0],['S',200,null,0],['W',99,'99',1,[100]],['N',200,null,0]],d:[[1,3,null]],n:[]};
 const f=fixture('owner','key',{choices:[{finish_reason:'stop',message:{content:[{type:'thinking',text:'private'},{type:'text',text:JSON.stringify(answer)}]}}]});
 const d=await(await f.run(request)).json();assert.equal(d.ok,true);assert.equal(d.metrics.closure.error_cm,1);assert.equal(d.result.walls[2].doubtful,true);assert.equal(d.result.walls[2].alternatives_cm[0],100);assert(!JSON.stringify(d).includes('private'));
});
test('empty reply and incomplete JSON have distinct diagnostics',async()=>{
 for(const [content,error] of [[null,'empty_provider_answer'],['{"w":[','invalid_scan_json']]){
 const f=fixture('owner','key',{choices:[{finish_reason:'stop',message:{content}}]});const d=await(await f.run(request)).json();assert.equal(d.error,error);assert.equal(d.finish_reason,'stop');
 }
});

test('async jobs claim once, save result, recover by ID and reject duplicate paid calls',async()=>{
 const f=fixture(),id='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',body={...request,action:'scan_start',job_id:id};
 const r=await f.run(body);assert.equal(r.status,202);assert.equal((await r.json()).state,'running');
 await Promise.all(f.tasks);const d=await(await f.run({action:'job_status',job_id:id})).json();assert.equal(d.state,'done');assert.equal(d.result.metrics.perimeter_cm,400);
 const again=await(await f.run(body)).json();assert.equal(again.state,'done');assert.equal(f.calls.filter(x=>x.url.includes('chat/completions')).length,1);
 assert.equal((await(await f.run({action:'job_status',job_id:'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeef'})).json()).state,'not_found');
 assert(!JSON.stringify(d).includes('fake-test-key'));
});

test('cheap photo probe sends one paid request with 512 tokens and optional low effort',async()=>{
 const f=fixture('owner','key',{choices:[{finish_reason:'stop',message:{content:'75.8'}}],usage:{completion_tokens:4,total_tokens:100}});
 const d=await(await f.run({...request,mode:'probe',low_effort:true})).json();assert.equal(d.ok,true);assert.equal(d.answer,'75.8');assert.equal(d.mode,'probe');assert.equal(d.output_limit,512);
 const sent=JSON.parse(f.calls[2].opts.body);assert.equal(sent.max_tokens,512);assert.equal(sent.reasoning_effort,'low');assert.match(sent.messages[0].content[0].text,/top-left/);assert.equal(f.calls.length,3);
});
test('diagnostics disclose only field presence, not reasoning or hidden payload',async()=>{
 const f=fixture('owner','key',{choices:[{finish_reason:'stop',message:{content:null,reasoning_content:'private text',thinking:'private thinking'}}],usage:{completion_tokens:200,total_tokens:300}});
 const d=await(await f.run(request)).json();assert.equal(d.error,'empty_provider_answer');assert.equal(d.diagnostics.reasoning_content_present,true);assert.equal(d.diagnostics.thinking_present,true);assert(!JSON.stringify(d).includes('private'));
 const sent=JSON.parse(f.calls[2].opts.body);assert(!('reasoning_effort' in sent));
});

test('Supabase rejects extended scans before any provider request; long status does not spend',async()=>{
 const f=fixture();const rejected=await f.run({...request,extended:true,low_effort:true});assert.equal(rejected.status,409);assert.equal(f.calls.length,2);
 const long=fixture('owner','fake-test-key',null,'vercel');const status=await(await long.run({action:'status'})).json();assert.equal(status.runtime,'vercel');assert.equal(status.limits.extended,16000);assert.equal(long.calls.length,2);
 const missing=fixture('owner','',null,'vercel');assert.equal((await(await missing.run({action:'status'})).json()).configured,false);
 const member=fixture('member','fake-test-key',null,'vercel');assert.equal((await member.run({action:'status'})).status,403);
});
test('extended async scan preserves budget and low effort',async()=>{
 const f=fixture('owner','fake-test-key',null,'vercel'),id='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeaa';
 const r=await f.run({...request,action:'scan_start',job_id:id,mode:'scan',extended:true,low_effort:true});assert.equal(r.status,202);await Promise.all(f.tasks);
 const d=await(await f.run({action:'job_status',job_id:id})).json();assert.equal(d.result.output_limit,16000);assert.equal(d.result.runtime,'vercel');assert.equal(d.result.job_id,id);const sent=JSON.parse(f.calls.find(x=>x.url.includes('chat/completions')).opts.body);assert.equal(sent.max_tokens,16000);assert.equal(sent.reasoning_effort,'low');
});

test('long worker does not expire a 160-second running job prematurely and never retries',async()=>{
 const f=fixture('owner','fake-test-key',null,'vercel'),id='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeab';
 f.jobs.set(id,{id,owner_id:'user',state:'running',model:'claude-opus-5-5',created_at:new Date(Date.now()-160000).toISOString()});
 assert.equal((await(await f.run({action:'job_status',job_id:id})).json()).state,'running');
 f.jobs.get(id).created_at=new Date(Date.now()-340000).toISOString();
 const expired=await(await f.run({action:'job_status',job_id:id})).json();assert.equal(expired.result.error,'job_expired_no_automatic_retry');assert.equal(expired.result.runtime,'vercel');
 assert.equal(f.calls.filter(x=>x.url.includes('chat/completions')).length,0);
});

test('Retired AI endpoint cannot package or invoke the shared provider handler',async()=>{
 const root=path.join(__dirname,'..'),ignore=fs.readFileSync(path.join(root,'.vercelignore'),'utf8');
 const config=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
 assert(ignore.split(/\r?\n/).includes('/supabase/'));
 assert(!ignore.split(/\r?\n/).some(rule=>rule.startsWith('!/supabase/')));
 assert(!config.functions?.['api/ai-scan-long.mjs']?.includeFiles);
 assert(config.rewrites.some(r=>r.source==='/supabase/:path*'&&r.destination==='/api/ai-scan-long'));
 const endpoint=fs.readFileSync(path.join(root,'api/ai-scan-long.mjs'),'utf8');
 assert.doesNotMatch(endpoint,/createHandler|import\s|fetchImpl|chat\/completions/);
 const handler=vm.runInNewContext(endpoint.replace('export default','globalThis.endpoint=' )+'\nendpoint',{Response});
 const result=await handler.fetch(new Request('https://example.test/api/ai-scan-long',{method:'POST',body:'{}'}));
 assert.equal(result.status,410);
 assert.equal(result.headers.get('Cache-Control'),'no-store');
});

test('floorplan via existing long worker retains independent polygons, unknown dimensions and one paid call',async()=>{
 const answer={rooms:[{name:'Кухня',p:[[0,0],[200,0],[200,100],[0,100]],l:[null,120,null,120],area_m2:12},{name:'Коридор',p:[[210,0],[310,0],[310,50],[260,50],[260,100],[210,100]],l:[],area_m2:null}],notes:['check scale']};
 const f=fixture('owner','key',{choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]},'vercel'),id='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeac';
 const body={...request,action:'scan_start',job_id:id,mode:'floorplan',extended:true,low_effort:true};
 assert.equal((await(await f.run({action:'status'})).json()).floorplan,true);
 assert.equal((await f.run(body)).status,202);await Promise.all(f.tasks);
 const d=(await(await f.run({action:'job_status',job_id:id})).json()).result;
 assert.equal(d.ok,true);assert.equal(d.mode,'floorplan');assert.equal(d.result.rooms.length,2);assert.equal(d.result.rooms[0].lengths_cm[0],null);assert.equal(d.result.rooms[1].lengths_cm.length,6);assert.equal(d.metrics.known_edges,2);assert.equal(d.result.requires_review,true);
 await f.run(body);const calls=f.calls.filter(x=>x.url.includes('chat/completions'));assert.equal(calls.length,1);assert.match(JSON.parse(calls[0].opts.body).messages[0].content[0].text,/interior floor boundaries/);
 const short=fixture();assert.equal((await short.run({...body,extended:false})).status,400);assert.equal(short.calls.length,2);
 const invalid=fixture('owner','key',{choices:[{message:{content:JSON.stringify({rooms:[{p:[[0,0],[100,100],[0,100],[100,0]]}]})}}]},'vercel');
 await invalid.run(body);await Promise.all(invalid.tasks);assert.equal((await(await invalid.run({action:'job_status',job_id:id})).json()).result.error,'invalid_floorplan_json');
});
