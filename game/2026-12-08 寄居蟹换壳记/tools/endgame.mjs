// node tools/endgame.mjs — the road to the crown, scripted
import { create, step, trySwap, nearShell, SHELL, need, goal, KING_STEPS } from '../src/rules.mjs';
import { ISLE, WRECK, LIGHT, height } from '../src/world.mjs';
const s = create({});
s.stamps.add('x');
s.gull.next = s.kid.next = 1e9;
const wear = (id) => {
  if (s.shell) s.shells.find((o) => o.id === s.shell.id).gone = 0;
  s.shell = { id, hp: SHELL[id].hp };
  s.shells.find((o) => o.id === id).gone = -1;
};
s.L = 10;
wear('boat');
s.p.x = 6; s.p.z = 6; s.p.y = height(6, 6);
let t = 0;
const log = [];
function go(x, z, max = 40, inp = {}) {
  for (let i = 0; i < max * 30; i++) {
    const dx = x - s.p.x, dz = z - s.p.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    step(s, 1 / 30, { x: dx / d, z: dz / d, ...inp });
    t += 1 / 30;
    for (const e of s.events) if (!['bite', 'stamp', 'newFood'].includes(e.type)) log.push(`${t.toFixed(1)}:${e.type}`);
  }
  return false;
}
function swapTo(id) {
  const w = s.shells.find((o) => o.id === id);
  go(w.x, w.z, 30);
  const ok = nearShell(s)?.w === w && trySwap(s);
  for (let i = 0; i < 40; i++) step(s, 1 / 30, {});
  return ok;
}
// 1) with a non-floating shell, the deep water sends you back
wear('tv');
go(4, 40, 25);
console.log('tv into the deep →', log.filter((x) => x.includes('gasp')).length ? 'gasped, washed ashore at z=' + s.p.z.toFixed(1) : 'no gasp', '| goal:', goal(s)?.step?.text || goal(s)?.kind);
// 2) float across in the boat
wear('boat');
s.p.x = 6; s.p.z = 8; s.p.y = height(6, 8);
go(ISLE.x, ISLE.z - 6, 40);
console.log('boat to the island:', s.stamps.has('spot:isle') ? 'OK' : 'FAIL', 't', t.toFixed(0), '| goal:', goal(s)?.step?.text);
// 3) diving helmet, walk to the wreck, take the chest
console.log('swap to helmet:', swapTo('divehelm'));
go(WRECK.door[0], WRECK.door[1], 40);
go(WRECK.inside[0], WRECK.inside[1], 20);
console.log('at the wreck:', s.stamps.has('spot:wreck') ? 'OK' : 'FAIL', 'breath', s.breath.toFixed(1), '| goal:', goal(s)?.step?.text);
console.log('swap to chest:', swapTo('chest'));
for (let i = 0; i < 30 * 12; i++) { step(s, 1 / 30, {}); t += 1 / 30; for (const e of s.events) if (e.type === 'gasp') log.push(`${t.toFixed(1)}:gasp`); }
console.log('after taking the chest → washed to', s.p.x.toFixed(1), s.p.z.toFixed(1), 'on island?', Math.hypot(s.p.x - ISLE.x, (s.p.z - ISLE.z) * 1.2) < ISLE.r + 2);
// 4) eat on the island to 12 (cheat a little: walk to nearest island food repeatedly)
let n = 0;
while (s.L < 12 && n++ < 400) {
  let best = null, bd = 1e9;
  for (const f of s.foods) if (f.left > 0 && f.t >= 10 && f.z > 45) { const d = Math.hypot(f.x - s.p.x, f.z - s.p.z); if (d < bd) { bd = d; best = f; } }
  if (!best) { for (let i = 0; i < 30; i++) step(s, 1 / 30, {}); t += 1; continue; }
  go(best.x, best.z, 8);
  for (let i = 0; i < 20; i++) { step(s, 1 / 30, {}); t += 1 / 30; }
}
console.log('size', s.L, 't', t.toFixed(0), '| goal:', goal(s)?.step?.text);
// 5) climb the lighthouse rock tier by tier
for (const tr of LIGHT.tiers) go(tr.x, tr.z, 15);
for (let i = 0; i < 30; i++) step(s, 1 / 30, {});
console.log('top y', s.p.y.toFixed(2), 'of', LIGHT.top.toFixed(2), '| crowned:', s.crowned, s.stamps.has('king:crown'));
console.log(log.slice(-12).join(' '));
