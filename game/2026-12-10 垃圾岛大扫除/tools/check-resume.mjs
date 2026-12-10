import assert from 'node:assert/strict';
import { create, newSave, step, toSave, startDump, walkable, surfaceY, STATIONS } from '../src/world.mjs';

const reload = state => create(JSON.parse(JSON.stringify(toSave(state))));
function drive(state, angle, seconds) {
  const input = { x: Math.sin(angle), z: Math.cos(angle) };
  for (let i = 0; i < Math.round(seconds * 30); i++) step(state, 1 / 30, input);
}

// Legacy shoreline save from a real overload-and-turn run on Sunshine Beach.
const old = { ...newSave(), truck: { x: -23.31, z: 173.73, yaw: 0 }, bricks: 72, load: ['crate'] };
const recovered = create(old);
assert.ok(!walkable(recovered, old.truck.x, old.truck.z));
const { x, z } = recovered.truck;
assert.ok(walkable(recovered, x, z) && Math.hypot(x - old.truck.x, z - old.truck.z) < 2);
assert.equal(recovered.bricks, 72);
assert.deepEqual(recovered.load, ['crate']);
drive(recovered, Math.atan2(-x, 128 - z), 2);
assert.ok(Math.hypot(recovered.truck.x - x, recovered.truck.z - z) > 2);

// Replay the same tip near the water with the original driving parameters.
const run = create({ ...newSave(), load: Array(15).fill('crate'), up: { nozzle: 0, hopper: 0, tyre: 0, engine: 2 } });
const t = run.truck;
t.x = -25.280533036607036;
t.z = 167.7404661445361;
t.yaw = (5 * 2.39996) % (2 * Math.PI) - .86;
t.y = surfaceY(run, t.x, t.z);
for (let i = 0; i < 200 && !t.down; i++) {
  const angle = t.yaw + .6 + .65 * Math.sin(i * .05 * 2.4);
  step(run, .05, { x: Math.sin(angle), z: Math.cos(angle) });
}
assert.ok(t.down > 0);
while (t.down > 0) {
  step(run, .05);
  assert.ok(walkable(run, t.x, t.z));
}
const restarted = reload(run);
drive(restarted, Math.atan2(-t.x, 128 - t.z), 2);
assert.ok(Math.hypot(t.x - restarted.truck.x, t.z - restarted.truck.z) > 2);

const pad = STATIONS[0];
const sale = create({ ...newSave(), truck: { x: pad.px, z: pad.pz, yaw: 0 }, load: ['sofa','can'], combo: 40, bricks: 7, earned: 18 });
startDump(sale, 0);
const pay = sale.dump.got;
assert.equal(pay, 26);
for (let frame = 0; frame < 65; frame++) {
  const next = reload(sale);
  assert.equal(next.bricks, 7 + pay);
  assert.equal(next.earned, 18 + pay);
  assert.equal(next.dumps, 1);
  assert.deepEqual(next.load, []);
  if (!sale.dump) break;
  startDump(sale, 0);
  step(sale, 1 / 30);
}
assert.equal(sale.ev.filter(e => e.k === 'pay').length, 1);
assert.equal(sale.dump, null);
console.log('Shoreline recovery, tip collision, movement after reload and single payout passed.');
