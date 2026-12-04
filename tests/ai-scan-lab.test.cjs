const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../supabase/functions/aceil-ai-scan/index.ts'),'utf8');
function fixture(role='owner',key='fake-test-key',response=null){
 let handler,calls=[];const env={SUPABASE_URL:'https://example.test',SUPABASE_ANON_KEY:'anon',AI_SCAN_API_KEY:key};
 const fetch=async(url,opts)=>{calls.push({url,opts});if(url.endsWith('/auth/v1/user'))return Response.json({id:'user'});if(url.endsWith('/rest/v1/rpc/get_my_access'))return Response.json([{app_role:role,is_active:true}]);return Response.json(response||{model:'test',choices:[{message:{content:JSON.stringify({walls:['east','south','west','north'].map(direction=>({direction,length_cm:100,doubtful:false}))})}}],usage:{prompt_tokens:120,completion_tokens:100,total_tokens:220}})};
 vm.runInNewContext(source,{Deno:{env:{get:k=>env[k]},serve:fn=>handler=fn},fetch,Response,URL,AbortSignal,TextDecoder,Date});
 return{calls,run:body=>handler(new Request('https://example.test',{method:'POST',headers:{Authorization:'Bearer fake-user-jwt',Origin:'https://a-ceil.pp.ua'},body:JSON.stringify(body)}))};
}
test('owner status does not spend tokens or expose key',async()=>{let f=fixture();let r=await f.run({action:'status'});assert.equal(r.status,200);assert(!(await r.text()).includes('fake-test-key'));assert.equal(f.calls.length,2);f=fixture('member');assert.equal((await f.run({action:'status'})).status,403)});
test('unset key and invalid image never contact provider',async()=>{let f=fixture('owner','');assert.equal((await f.run({action:'ping',model:'claude-opus-5-5'})).status,503);assert.equal(f.calls.length,2);f=fixture();assert.equal((await f.run({action:'scan',model:'wrong',image:'x'})).status,400);assert.equal((await f.run({action:'scan',model:'claude-opus-5-5',image:'x'})).status,400);assert.equal(f.calls.length,4)});
test('vision uses bounded output and independent geometry',async()=>{const f=fixture();const r=await f.run({action:'scan',model:'claude-opus-5-5',image:'data:image/jpeg;base64,/9j/AAAA'});const d=await r.json();assert.equal(d.ok,true);assert.equal(d.metrics.perimeter_cm,400);assert.equal(d.metrics.closure.error_cm,0);assert.equal(d.metrics.area_cm2,null);assert.equal(d.usage.total_tokens,220);assert.equal(f.calls.length,3);const sent=JSON.parse(f.calls[2].opts.body);assert.equal(sent.max_tokens,10000);assert.equal(sent.messages[0].content[1].type,'image_url');assert.equal(f.calls[2].opts.redirect,'error')});

const request={action:'scan',model:'claude-opus-5-5',image:'data:image/jpeg;base64,/9j/AAAA'};
test('reports exhausted output limit instead of generic invalid response and never retries',async()=>{
 const f=fixture('owner','key',{model:'test',choices:[{finish_reason:'length',message:{content:null,reasoning_content:'must not be returned'}}],usage:{completion_tokens:10000,total_tokens:10762}});
 const d=await(await f.run(request)).json();assert.equal(d.error,'output_token_limit');assert.equal(d.finish_reason,'length');assert.equal(d.output_limit,10000);assert.equal(d.answer_chars,0);assert.equal(f.calls.length,3);assert(!JSON.stringify(d).includes('must not be returned'));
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
