import assert from 'node:assert/strict';
import {create, newSave, toSave, step, startDeliver, START} from '../src/world.mjs';

const restore = s => create(JSON.parse(JSON.stringify(toSave(s))));
const roadCars = s => s.cars.map(({k, x, z, yaw, lost, cool}) => ({k, x, z, yaw, lost, cool}));
const initial = create();
assert.deepEqual(roadCars(restore(initial)), roadCars(initial));
for (let i = 0; i < 180; i++) step(initial, 1/60, {x: 0.8, z: 0});
const partial = restore(initial);
assert.equal(initial.chain.length, 1);
assert.deepEqual(partial.chain.map(c => c.k), ['mini']);
assert.deepEqual(roadCars(partial), roadCars(initial));
// v0.1 had only the truck position and hooked kinds.
const legacy = create({...newSave(), truck: START, chain: ['mini']});
assert.ok(legacy.cars.some(c => c.k === 'taxi' && c.x === -30));
assert.ok(legacy.cars.some(c => c.k === 'van' && c.x === -10));
assert.ok(!legacy.cars.some(c => c.k === 'mini' && c.x === -50));

function balance(s) {
  return {coins:s.coins, earned:s.earned, delivered:s.delivered, trips:s.trips,
    town:s.town, level:s.lvl, unlocks:s.unl.map(Boolean), chain:s.chain.map(c => c.k)};
}
for (const count of [1, 3, 6, 18]) {
  const kinds = Array.from({length:count}, (_,i) => ['mini','taxi','van'][i%3]);
  const s = create({...newSave(), coins:23, earned:50, delivered:9, town:Array(9).fill('bus'), chain:kinds});
  startDeliver(s, 0);
  const interrupted = [];
  while (s.deliv) {
    interrupted.push(balance(restore(restore(s))));
    step(s, 1/60, {});
  }
  for (const snapshot of interrupted) assert.deepEqual(snapshot,balance(s));
  assert.equal(s.delivered, 9 + count);
}
console.log('Starter cars, partial hooks, legacy saves and repeated reloads at every delivery frame passed.');

