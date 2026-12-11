import assert from 'node:assert/strict';import {catalog,insetPolygon,corners} from './detail-spec.mjs';
assert.equal(Object.keys(catalog).length,16);assert.equal(catalog.shadow.gap,6);assert.equal(catalog.shadow.height,31.55);assert.equal(catalog.floating.width,40);assert.equal(catalog.floating.height,50);assert.equal(catalog.cornice.opening,86);assert.equal(catalog.cornice.width,112.4);assert.equal(catalog.gamma.opening,33);assert.equal(catalog.gamma.height,35.6);
for(const gap of [6,25,8]){const p=insetPolygon(corners.inside,gap);assert.deepEqual(p,[{x:gap,z:gap},{x:1000-gap,z:gap},{x:1000-gap,z:1000-gap},{x:gap,z:1000-gap}]);const q=insetPolygon(corners.outside,gap);assert.deepEqual(q[4],{x:450+gap,z:450-gap});assert.equal(q.length,6);}
const rev=insetPolygon([...corners.inside].reverse(),6);assert.deepEqual(rev,[{x:6,z:994},{x:994,z:994},{x:994,z:6},{x:6,z:6}]);assert.throws(()=>insetPolygon([{x:0,z:0},{x:0,z:0},{x:1,z:1}],6));console.log('DETAIL SPEC PASS');

assert.equal(catalog.barrel.width,80);assert.equal(catalog.barrel.height,84);assert.equal(catalog.barrel.tiltMax,45);
assert.equal(catalog.fingerprint.width,150);assert.equal(catalog.fingerprint.height,2.5);assert.equal(catalog.fingerprint.platform,170);assert.equal(catalog.fingerprint.opening,125);
