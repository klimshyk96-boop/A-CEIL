import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {setupSettings} from './settings-ui.mjs';
function node(){const classes=new Set();return {value:'#ffffff',children:[],dataset:{},hidden:false,attributes:{},style:{setProperty(){}},classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},contains:k=>classes.has(k)},append(n){if(n.parentElement)n.parentElement.children=n.parentElement.children.filter(x=>x!==n);this.children.push(n);n.parentElement=this;},querySelectorAll(){return[]},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]},addEventListener(){},scrollTop:0};}
globalThis.document={createElement:node};const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
const viewer=node();viewer.append($('visualDock'));$('visualHome').append($('visualPanel'));$('visualDock').hidden=true;let changes=[],allowed=true;
const ui=setupSettings({$,embedded:true,onColor(){},onBrightness(){},onOpen:()=>allowed,onClose(){},onStateChange:v=>changes.push(v)});
assert.equal($('visualPanel').parentElement,$('visualDock'));assert.equal($('visualDock').hidden,true);
for(let i=0;i<3;i++){ui.toggle();assert.equal(ui.isOpen(),true);assert.equal($('visualDock').hidden,false);assert.equal(viewer.classList.contains('settings-opened'),true);$('settingsClose').onclick();assert.equal($('visualDock').hidden,true);assert.equal($('visualPanel').parentElement,$('visualDock'));assert.equal(viewer.classList.contains('settings-opened'),false);}
allowed=false;ui.toggle();assert.equal(ui.isOpen(),false);assert.deepEqual(changes,[true,false,true,false,true,false]);
const bridge=fs.readFileSync(new URL('../js/rooms/239-aceil-room-3d.js',import.meta.url),'utf8'),app=fs.readFileSync(new URL('./lab.mjs',import.meta.url),'utf8'),css=fs.readFileSync(new URL('./lab.css',import.meta.url),'utf8');
const made=[],messages=[],listeners={},origin='https://aceil.test',contentWindow={postMessage:(v,o)=>messages.push([v,o])};
const doc={activeElement:null,body:node(),createElement(tag){const n=node();n.tagName=tag;n.remove=()=>{};n.showModal=()=>{};if(tag==='iframe')n.contentWindow=contentWindow;made.push(n);return n}};
const win={addEventListener:(k,f)=>listeners[k]=f,removeEventListener(){}};vm.runInNewContext(bridge,{window:win,document:doc,location:{origin},_currentDraftState:()=>({closed:true,pts:[],realPts:[],lengths:[]}),setTimeout:()=>1,clearTimeout(){},alert:e=>{throw Error(e)}});
win.ACEILOpenRoom3D();const gear=made.find(n=>n.attributes['aria-label']==='Налаштування вигляду 3D');assert.ok(gear.disabled);gear.onclick();assert.equal(messages.length,0);
listeners.message({origin:'https://wrong.test',source:contentWindow,data:{type:'aceil-3d-loaded',ok:true}});assert.ok(gear.disabled);
listeners.message({origin,source:contentWindow,data:{type:'aceil-3d-ready'}});assert.equal(messages[0][0].type,'aceil-3d-room');
listeners.message({origin,source:contentWindow,data:{type:'aceil-3d-loaded',ok:true}});assert.equal(gear.disabled,false);gear.onclick();assert.equal(messages.at(-1)[0].type,'aceil-3d-toggle-settings');assert.equal(messages.at(-1)[1],origin);
listeners.message({origin,source:contentWindow,data:{type:'aceil-3d-settings-state',open:true}});assert.equal(gear.attributes['aria-expanded'],'true');
assert.ok(app.includes("e.origin!==origin||e.source!==window.parent"));assert.ok(app.includes("settingsUI.toggle()"));assert.ok(css.includes('.viewer.settings-opened'));assert.ok(!css.includes(':has(#visualDock'));
console.log('EMBEDDED SETTINGS PASS — persistent panel, repeat toggle, close, explicit layout class, parent button and origin checks');
