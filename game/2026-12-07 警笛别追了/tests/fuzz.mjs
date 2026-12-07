// Mash the controls with every car. Fails on NaN, getting stuck, or escaping the town.
import { createRun, step, freshMeta, CARS, UPGRADES } from '../src/rules.mjs';
import { BOUND, solidAt } from '../src/city.mjs';
const N = +process.argv[2] || 8; let bad = 0, runs = 0, longest = 0, inside = 0;
for (const car of CARS) for (let i = 0; i < N; i++) {
  const meta = freshMeta(); meta.car = car.id; if (i % 2) for (const u of UPGRADES) meta.gear[u.id] = 5;
  const s = createRun(meta, 500 + i * 13); let u = 0, still = 0, why = '';
  for (let f = 0; f < 60 * 240 && !s.over; f++) {
    if (f % 25 === 0) { const r = Math.random(); u = r < 0.3 ? 0 : r < 0.6 ? Math.random() * 2 - 1 : Math.sign(Math.random() - 0.5); }
    step(s, 1 / 60, { steer: u, skill: Math.random() < 0.01 }); s.events.length = 0;
    const p = s.player;
    for (const c of [p, ...s.cops]) if (![c.x, c.z, c.vx, c.vz, c.a, c.h].every(Number.isFinite)) why = 'NaN ' + c.kind;
    if (Math.abs(p.x) > BOUND + 1 || Math.abs(p.z) > BOUND + 1) why = 'left the town';
    if (solidAt(p.x, p.z, 0.5) && p.h < 1) inside++;
    if (s.t > 1 && Math.hypot(p.vx, p.vz) < 0.5) still++; else still = 0;
    if (still > 60 * 4) why = `stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)}`;
    if (why) break;
  }
  runs++; longest = Math.max(longest, s.t);
  if (why) { bad++; console.log(car.id, i, '->', why); }
}
console.log(`fuzz: ${runs} runs, ${bad} problems, longest ${longest.toFixed(0)}s, frames inside a building ${inside}`);
