// Mash the controls at random in every room and cup. Fails on NaN, a car stuck in place,
// a car off the deck, or a race that never ends. node tests/fuzz.mjs [races per cup]
import { createRace, stepRace, freshMeta, UPGRADES } from '../src/rules.mjs';
import { ROOMS } from '../src/rooms.mjs';
import { makePilot } from '../src/pilot.mjs';

const N = +process.argv[2] || 6;
let bad = 0, races = 0, longest = 0;
for (const room of ROOMS) for (let cup = 0; cup < 3; cup++) for (let i = 0; i < N; i++) {
  const meta = freshMeta(); if (i % 2) for (const u of UPGRADES) meta.gear[u.id] = 5;
  const r = createRace(room.id, meta, 1000 + i * 7 + cup, cup);
  const pilots = r.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
  let steer = 0, still = 0, lastProg = -1e9, f = 0;
  const why = [];
  for (; f < 60 * 300 && !r.over; f++) {
    if (f % 20 === 0) { const x = Math.random(); steer = x < 0.3 ? 0 : x < 0.6 ? Math.random() * 2 - 1 : Math.sign(Math.random() - 0.5); }
    // Half the time a mashing player, half the time someone who at least tries to follow the road.
    const inp = i % 3 === 2 ? { steer, touch: true } : (f % 240 < 120 ? { steer, touch: true } : null);
    stepRace(r, 1 / 60, {manual:true,hop:f%167===0,...(inp || { steer: Math.max(-1, Math.min(1, (r.F.k[Math.floor(r.player.s / 0.25) % r.F.n] * r.player.v) / 2.7 - r.player.d * 0.3 + steer * 0.3)), touch: true })}, (c, rr) => pilots[c.id](c, rr));
    r.events.length = 0;
    for (const c of r.cars) {
      if (![c.s, c.d, c.v, c.h, c.psi].every(Number.isFinite)) { why.push('NaN car ' + c.id); break; }
      if (Math.abs(c.d) > r.F.w[Math.floor(c.s / 0.25) % r.F.n] / 2 + 0.01) why.push('off deck car ' + c.id);
    }
    const p = r.player;
    if (r.t > 1 && p.fall <= 0 && p.spin <= 0) { if (p.prog - lastProg < 0.02) still++; else still = 0; }
    lastProg = p.prog;
    if (still > 180) { why.push(`player stuck at s=${p.s.toFixed(1)} d=${p.d.toFixed(2)} v=${p.v.toFixed(2)} psi=${p.psi.toFixed(2)}`); break; }
    if (why.length) break;
  }
  if (!r.over && !why.length) why.push('race did not finish in 300 s');
  races++; longest = Math.max(longest, r.t);
  if (why.length) { bad++; console.log(room.id, 'cup', cup, 'race', i, '->', why[0]); }
}
console.log(`fuzz: ${races} races, ${bad} problems, longest race ${longest.toFixed(0)} s`);
