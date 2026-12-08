// node tools/spots.mjs — can a big crab walk onto every stamp spot? (straight-line walks)
import { create, step } from '../src/rules.mjs';
import { SPOTS, TOWER, TABLES, LOOKOUT, CASTLE, WALK, PIER, BAR, TIDE } from '../src/world.mjs';
const routes = {
  castle: { L: 6, from: [CASTLE.x, CASTLE.z + 3], via: [[CASTLE.x, CASTLE.z]] },
  lookout: { L: 9, from: [-31.5, 1.5], via: [[-33.1, 2.3], [LOOKOUT.x, LOOKOUT.z]] },
  walk: { L: 5, from: [23.5, -2], via: [[23.5, -8]] },
  pierend: { L: 5, from: [23.5, -2], via: [[23.5, -8], [38, -8], [38, 28.5]] },
  table: { L: 9, from: [TABLES[0][0] + 0.3, TABLES[0][1] + 2.5], via: [[TABLES[0][0] + 0.3, TABLES[0][1]]] },
  tower: { L: 8, from: [TOWER.x, TOWER.z + 3.5], via: [[TOWER.x, TOWER.z]] },
  bar: { L: 4, from: [BAR.x, 8], via: [[BAR.x, BAR.z]], lowTide: true },
};
for (const sp of SPOTS) {
  const r = routes[sp.id];
  if (!r) continue;
  const s = create({});
  s.L = r.L;
  s.p.x = r.from[0];
  s.p.z = r.from[1];
  s.p.y = 3;
  if (r.lowTide) s.time = TIDE.period * 0.75;
  s.gull.next = s.kid.next = 1e9; // no predators in this test
  for (let i = 0; i < 30; i++) step(s, 1 / 30, {});
  let ok = false;
  for (const [x, z] of r.via) {
    for (let i = 0; i < 30 * 40; i++) {
      const dx = x - s.p.x,
        dz = z - s.p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.1) break;
      step(s, 1 / 30, { x: dx / d, z: dz / d });
      if (s.stamps.has('spot:' + sp.id)) ok = true;
    }
  }
  for (let i = 0; i < 30; i++) step(s, 1 / 30, {});
  ok ||= s.stamps.has('spot:' + sp.id);
  console.log(sp.id.padEnd(8), `L${r.L}`, ok ? 'OK' : 'FAIL', `ended at ${s.p.x.toFixed(1)},${s.p.y.toFixed(2)},${s.p.z.toFixed(1)}`);
}
