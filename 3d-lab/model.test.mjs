import assert from 'node:assert/strict';import {roomModel,roomsFromBackup,demo} from './model.mjs';
const d=demo(),before=JSON.stringify(d),m=roomModel(d),copy=x=>JSON.parse(JSON.stringify(x));
assert.equal(m.area,21.2);assert.equal(m.perimeter,19.2);assert.equal(m.lights.length,5);assert.equal(m.lines.length,2);assert.equal(m.warnings.length,0);assert.equal(JSON.stringify(d),before);
assert.equal(m.lights[0].x,-1.95);assert.equal(m.lights[0].z,-1.5);
assert.ok(Math.abs(Math.hypot(m.lines[0].points[1].x-m.lines[0].points[0].x,m.lines[0].points[1].z-m.lines[0].points[0].z)-2.8)<1e-8);
assert.equal(roomsFromBackup({format:'A·CEIL.projects',projects:[{name:'A',rooms:[{name:'B',state:JSON.stringify(d)}]}]})[0].name,'A / B');
assert.throws(()=>roomModel({...d,closed:false}));assert.throws(()=>roomModel({...d,circleMode:true}));assert.throws(()=>roomModel({...d,lengths:[1,2,3,4,5,6]}));assert.throws(()=>roomModel({...d,arcPoints:[{x:10,y:20}]}));
const distorted=copy(d);distorted.pts[2].x+=100;const uncertain=roomModel(distorted);assert.equal(uncertain.lines.length,0);assert.ok(uncertain.warnings.length>0);assert.equal(uncertain.lights.length,5);
const outside=copy(d);outside.lightMarks[0].coordX=900;assert.equal(roomModel(outside).lights.length,4);
console.log('3D adapter PASS: measured geometry, concavity, coordinates, linear lengths, import, invalid geometry, no mutation');

// The editor persists [] as a placeholder on straight walls, not a curve.
const straightLegacy=structuredClone(d);straightLegacy.arcPoints=d.realPts.slice(1).map(()=>[]);straightLegacy.wallTypes=d.realPts.slice(1).map(()=> 'straight');
assert.deepEqual(roomModel(straightLegacy),m);
assert.deepEqual(roomModel({...straightLegacy,arcPoints:[null,false,[]]}),m);
assert.throws(()=>roomModel({...straightLegacy,arcPoints:[[],[{x:20,y:30}]]}),/криволінійн/i);
assert.throws(()=>roomModel({...straightLegacy,wallTypes:['arc']}),/криволінійн/i);
console.log('STRAIGHT WALL PLACEHOLDERS PASS');
