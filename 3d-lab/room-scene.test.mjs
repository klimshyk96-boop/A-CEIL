import assert from 'node:assert/strict';
import {roomModel,demo} from './model.mjs';
import {ceilingContour,aperture,circle,lineLocations} from './room-geometry.mjs';
import {makeRoom} from './room-scene.mjs';
const model=roomModel(demo()),p=model.polygon,c=ceilingContour(p,'shadow');
assert.equal(c.gap,.006);assert.ok(Math.abs(c.p[0].x-p[0].x-.006)<1e-9);assert.equal(ceilingContour(p,'floating').gap,.025);
const holes=[];assert.equal(aperture(c.p,holes,circle(0,0,.03)),true);assert.equal(aperture(c.p,holes,circle(0,0,.03)),false);assert.equal(aperture(c.p,holes,circle(999,0,.03)),false);assert.equal(holes.length,1);
assert.equal(lineLocations(model.lines[1].points,2).length,2);assert.equal(model.lines[1].fixtureCount,2);
const opts={height:2.7,profile:'shadow',film:'#f5f3ed',wall:'#ddd7cd',floor:'wood',finish:'matte',kelvin:'neutral',lightMode:'both',quality:'mobile',insert:'white'};
for(const profile of ['shadow','floating','classic'])for(const lightMode of ['ambient','both','lamps']){
 const x=makeRoom(model,{...opts,profile,lightMode});assert.equal(x.walls.length,6);assert.equal(x.stats.fixtures,5);assert.ok(x.stats.holes>=4);assert.ok(x.stats.lightCount<=4);if(lightMode==='ambient')assert.equal(x.stats.lightCount,0);
 x.group.traverse(o=>{if(o.isMesh){assert.ok(o.geometry.attributes.position.count>0);assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));}});
}
console.log('ROOM SCENE PASS — geometry, real apertures, nine lighting/profile combinations, bounded lights, finite meshes');
