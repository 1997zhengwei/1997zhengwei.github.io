// node tools/check.mjs — static checks + a greedy bot that plays to full size.
import { SHELLS, FOOD_SPOTS, FOODS, create, step, trySwap, nearShell, fitOf, SHELL, need, cap, blocked, wantShell, foodR, STAMPS } from '../src/rules.mjs';
import { near, inside, sc, height, CYLS, BOXES } from '../src/world.mjs';

let bad = 0;
for (const sh of SHELLS) {
  const { x, y, z } = sh.home;
  for (const o of near(x, z)) if (o.y1 > y + 0.01 && o.y0 < y + 0.05 && inside(o, x, z)) {
    console.log('shell inside solid', sh.id, o.tag);
    bad++;
    break;
  }
}
const tiers = {};
for (const f of FOOD_SPOTS) tiers[f.t] = (tiers[f.t] || 0) + 1;
console.log('colliders', CYLS.length, BOXES.length, 'food spots by tier', tiers, 'stamps', STAMPS.length);

// greedy bot: walk straight at a target (nudging sideways when stuck)
const s = create({});
let t = 0,
  stuck = 0,
  lastD = 0,
  side = 1,
  target = null;
const log = [];
const banned = new Map();
function pick() {
  const ws = wantShell(s);
  if ((!s.shell || blocked(s)) && ws) return { kind: 'shell', o: ws, x: ws.x, y: ws.y, z: ws.z };
  let best = null,
    bd = Infinity;
  for (const f of s.foods) {
    if (f.left <= 0 || (banned.get(f) || 0) > t) continue;
    if (f.t < s.L - 2 || f.t > s.L + 1) continue;
    const d = Math.hypot(f.x - s.p.x, f.z - s.p.z) + Math.max(0, f.y - s.p.y) * 8 - f.t * 0.6;
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best && { kind: 'food', o: best, x: best.x, y: best.y, z: best.z };
}
let lastL = 1;
const T = Number(process.argv[2] || 2400);
let caught = 0,
  blocks = 0,
  miss = 0;
while (t < T) {
  if (!target || (target.kind === 'food' && target.o.left <= 0) || (target.kind === 'shell' && target.o.gone)) {
    target = pick();
    stuck = 0;
    if (target) target.since = t;
  }
  if (target && t - target.since > 30) {
    banned.set(target.o, t + 90);
    target = null;
    continue;
  }
  let inp = { x: 0, z: 0 };
  if (target) {
    const dx = target.x - s.p.x,
      dz = target.z - s.p.z,
      d = Math.hypot(dx, dz) || 1e-6;
    inp = { x: dx / d, z: dz / d };
    if (stuck > 1.5) inp = { x: inp.x * 0.3 - inp.z * side, z: inp.z * 0.3 + inp.x * side };
    if (target.kind === 'shell' && nearShell(s)?.w === target.o) trySwap(s);
    if (Math.abs(d - lastD) < sc(s.L) * 0.02) stuck += 1 / 30;
    else stuck = Math.max(0, stuck - 1 / 60);
    if (stuck > 4) {
      banned.set(target.o, t + 60);
      if (target.kind === 'shell') log.push(`  t=${t.toFixed(0)} cannot reach shell ${target.o.id} (L${s.L}, at ${s.p.x.toFixed(1)},${s.p.z.toFixed(1)})`);
      target = null;
      side = -side;
      stuck = 0;
    }
    lastD = d;
  }
  // dodge: when the ring shows, run away from it or tuck in
  const g = s.gull;
  if (g.state === 'windup') {
    const dx = s.p.x - g.rx,
      dz = s.p.z - g.rz,
      d = Math.hypot(dx, dz) || 1;
    inp = { x: dx / d, z: dz / d };
  }
  step(s, 1 / 30, inp);
  for (const e of s.events) {
    if (e.type === 'grow') log.push(`t=${t.toFixed(0)}s  L${e.L}`);
    if (e.type === 'wear') log.push(`t=${t.toFixed(0)}s  wear ${e.id} (f${SHELL[e.id].f}) at L${s.L}`);
    if (e.type === 'caught') caught++;
    if (e.type === 'block') blocks++;
    if (e.type === 'miss') miss++;
  }
  t += 1 / 30;
  if (process.env.DBG && Math.floor(t / 100) !== Math.floor((t - 1 / 30) / 100)) log.push(`   [t=${t.toFixed(0)} L${s.L} xp ${(s.xp / need(s.L)).toFixed(2)} target ${target?.kind} ${target?.o.id ?? target?.o.kind} t${target?.o.t ?? ''} at ${target ? target.x.toFixed(1) + ',' + target.y.toFixed(2) + ',' + target.z.toFixed(1) : ''} me ${s.p.x.toFixed(1)},${s.p.y.toFixed(2)},${s.p.z.toFixed(1)} mode ${s.mode}]`);
  if (s.L === 10 && t > 60) break;
}
console.log(log.join('\n'));
console.log(`end t=${t.toFixed(0)}s L${s.L} shell=${s.shell?.id} stamps=${s.stamps.size}/${STAMPS.length} eaten=${s.eaten} gull: caught ${caught}, miss ${miss}, blocks ${blocks}`);
console.log([...s.stamps].filter((x) => x.startsWith('spot')).join(' '));
if (bad) process.exit(1);
