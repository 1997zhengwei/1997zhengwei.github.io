import assert from 'node:assert/strict';
import { create, eatable, EAT, FENCE_R, ISLAND, sizeLadder, step } from '../src/rules.mjs';

const buildings = ['cottage', 'bighouse', 'warehouse', 'windmill'];
const seeds = [7, ...Array.from({ length: 40 }, (_, i) => 100 + i)];
for (const seed of seeds) {
  const world = create(seed);
  const sizes = new Map(world.ladder.map(l => [l.id + '@' + l.k, l.need]));
  const actual = new Set();
  for (const o of world.objs.filter(o => !o.wall)) {
    const key = o.type + '@' + o.k;
    actual.add(key);
    assert.equal(sizes.get(key), o.s / EAT);
  }
  assert.deepEqual(new Set(sizes.keys()), actual);
  assert(!sizeLadder(world.objs.filter(o => o.type !== 'windmill')).some(l => l.id === 'windmill'));
  for (const type of buildings) {
    const s = create(seed);
    const o = s.objs.find(item => item.type === type);
    assert(o, 'Missing ' + type + ' on map ' + seed);
    const radius = Math.hypot(o.x, o.z);
    if (type === 'bighouse') assert(radius < FENCE_R);
    else if (type === 'warehouse') assert(radius > ISLAND && radius < 120);
    else assert(radius > FENCE_R && radius < ISLAND);
    const threshold = sizes.get(type + '@1');
    assert(!eatable(o, threshold - .001));
    s.tw.r = threshold + .001;
    s.tw.x = o.x;
    s.tw.z = o.z;
    step(s, 1 / 60);
    assert(s.events.some(e => e.type === 'eat' && e.id === o.id && e.kind === type));
  }
}
console.log('41 maps: all listed variants exist; all four buildings collectible at the displayed threshold.');
