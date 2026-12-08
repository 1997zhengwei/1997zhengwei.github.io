import assert from 'node:assert/strict';
import { create, goal, markedSpot, step } from '../src/rules.mjs';
import { BAR, height, SPOTS, TIDE } from '../src/world.mjs';

const bar = SPOTS.find(sp => sp.id === 'bar');
const s = create({ L: 3, shell: { id: 'can', hp: 3 }, stamps: ['spot:pool'] });
const x = BAR.x + 0.4, z = BAR.z;
s.p = { x, z, y: height(x, z) };
s.gull.next = s.kid.next = 1e6;
const tick = () => step(s, 1 / 30, {});

s.time = TIDE.period / 4;
assert.equal(goal(s).kind, 'tide');
assert.equal(markedSpot(s), null);
for (let i = 0; i < 40; i++) tick();
assert.equal(s.stamps.has('spot:bar'), false);
assert.equal(bar.test({ x, z, y: 0.5 }, TIDE.mid + TIDE.amp), false);

s.time = TIDE.period * 0.75;
assert.equal(markedSpot(s), bar);
assert.equal(goal(s).spot, bar);
assert.equal(bar.test({ x, z, y: 0.5 }, TIDE.mid - TIDE.amp), false);
let visits = 0;
for (let i = 0; i < 90; i++) {
  tick();
  visits += s.events.filter(e => e.type === 'spot' && e.id === 'bar').length;
}
assert.equal(visits, 1);
assert.equal(markedSpot(s), null);
assert.ok(s.stamps.has('spot:bar'));

const resumed = create({ L: 3, shell: s.shell, stamps: [...s.stamps], time: s.time, pos: s.p });
assert.equal(markedSpot(resumed), null);
console.log('PASS: submerged / exposed, no airborne award, single discovery, reload');
