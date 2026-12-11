// Scene-level check for custom fixtures: every brief type through makeRoom,
// both light modes, shadow and floating profiles. Geometry must stay finite.
import assert from 'node:assert/strict';
import {roomModel,demo} from './model.mjs';
import {makeRoom} from './room-scene.mjs';

const types=['chandelier','pendant','surface','recessed','double_spot','track_std','track_magnetic','wall','magnetic_linear','magnetic_grille','magnetic_spot'];
const d=demo();
const base=structuredClone(d);
// inside the demo room (x,y in drawing px); the room spans roughly 0..520 x 0..440 in model units
const spots=[[120,120],[260,120],[400,120],[120,300],[260,300],[400,300],[200,220],[330,220],[70,380],[450,380],[260,380]];
types.forEach((t,i)=>{
  base.lightMarks.push({id:'c'+i,type:'spot',x:spots[i][0],y:spots[i][1],baseIndex:0,custom:{kind:t,name:t,widthMm:t==='chandelier'?600:300,heightMm:t==='chandelier'?350:120,pendantHeightMm:t==='pendant'||t==='chandelier'?900:0,kelvin:[3000,4000,6500][i%3],photoUrl:null}});
});
const model=roomModel(base);
const custom=model.lights.filter(l=>l.kind==='custom');
assert.ok(custom.length>=8,'most custom fixtures land inside the room: '+custom.length);
const opts={height:2.7,film:'#f5f3ed',wall:'#ddd7cd',floor:'wood',finish:'matte',kelvin:'neutral',quality:'mobile',insert:'white'};
for(const profile of ['shadow','floating'])for(const lightMode of ['ambient','both','lamps']){
  const x=makeRoom(model,{...opts,profile,lightMode});
  let sprites=0,cords=0;
  x.group.traverse(o=>{
    if(o.name==='custom-fixture')sprites++;
    if(o.name==='custom-cord')cords++;
    if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),'finite geometry');
  });
  assert.equal(sprites,custom.length,profile+'/'+lightMode+': one sprite per custom fixture');
  assert.equal(cords,custom.filter(l=>l.custom.kind==='pendant'||l.custom.kind==='chandelier').length,'cords only for hanging fixtures');
  assert.ok(!x.warnings?.some(w=>/Невідомі точкові/.test(w)),'custom fixtures are not reported as unknown');
}
console.log('custom scene PASS: all brief types, both light modes, sprites and cords');
