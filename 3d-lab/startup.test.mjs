import assert from 'node:assert/strict';import fs from 'node:fs';import {roomIndex,roomSignature,referenceBook} from './room-reference.mjs';
const src=fs.readFileSync(new URL('./lab.mjs',import.meta.url),'utf8'),html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
assert.match(html,/<select id="room"><option value="0">/);
const list=[{name:'Демонстраційна кімната',state:{}},{name:'Кімната 2',state:{}}];
for(const value of ['Демонстраційна','',NaN,-1,2,'1.5','999',undefined])assert.equal(roomIndex(value,list),0);assert.equal(roomIndex('1',list),1);assert.equal(roomIndex('0',[]),-1);
const section=src.slice(src.indexOf('const currentRoomIndex='),src.indexOf('function saveReference()'));
function run(value,storageFails=false){const nodes=new Map(),el=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',options:[],replaceChildren(...opts){this.options=opts;this.value=opts[0]?.value||''}});return nodes.get(id)};
el('room').value=value;el('room').options=[{value}];const log=[];
const execute=new Function('$','rooms','roomIndex','roomSignature','referenceBook','document','log','storageFails', 'let library=false,model=null,wallOverrides={},scope="demo",references=referenceBook(),deviceRefs={get(){if(storageFails)throw Error("storage blocked");return null}};const walkUI={refresh(){}};let walls=[];const renderer={clear(){log.push("clear")}},dispose=()=>log.push("dispose"),show=x=>log.push(x),roomModel=()=>({polygon:[{x:0,z:0},{x:2,z:0},{x:0,z:2}],color:"#ffffff"}),build=()=>log.push("build"),view=()=>log.push("view"),exitClient=()=>{};'+section+';load(currentRoomIndex());return model;');
const m=execute(el,list,roomIndex,roomSignature,referenceBook,{createElement:()=>({})},log,storageFails);assert.ok(m);assert.ok(log.includes('build'));assert.ok(!log.includes('dispose'));assert.ok(!log.includes('clear'));assert.equal(el('room').value,value==='1'?'1':'0');assert.ok(el('label').textContent.startsWith(value==='1'?'Кімната 2':'Демонстраційна'));return log;}
run('Демонстраційна');run('0');run('1');assert.ok(run('0',true).some(x=>x.includes('Кімнату відкрито')));
console.log('LAB STARTUP REGRESSION PASS — initial HTML selection, invalid index, second room, reference failure keeps scene');
