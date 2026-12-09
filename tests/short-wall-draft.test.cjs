'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../js/canvas/175-aceil-side-input-stepper.js'),'utf8');
const start=src.indexOf('function readMeasurement('),end=src.indexOf('/* ---------- UI ---------- */',start);
const fields=[{dataset:{di:'0'},value:'39'},{dataset:{di:'1'},value:'3,5'},{dataset:{di:'2'},value:''}];
const ctx=vm.createContext({draft:[0,0,0],inputs:()=>fields,sideName:i=>String(i),showToast(){}});
vm.runInContext(src.slice(start,end),ctx);
assert.equal(ctx.commit(),true);assert.deepEqual(Array.from(ctx.draft),[39,3.5,0]);
for(const v of ['1','38','39','40','0.1','0,01','39,5','39.5']){
 assert.equal(ctx.readMeasurement(v),Number(v.replace(',','.')));
}
fields[0].value='.';fields[1].value='4';
assert.equal(ctx.commit(),false);assert.deepEqual(Array.from(ctx.draft),[39,3.5,0],'invalid field cannot clear or partially apply draft');
fields[0].value='39';assert.equal(ctx.commit(),true);assert.deepEqual(Array.from(ctx.draft),[39,4,0]);
assert.match(src,/function open\(initialIndex\)\{[\s\S]*?if\(isOpen\)return;/);
console.log('PASS short walls and atomic draft validation');
