// node tools/bot.mjs [rounds] — how far each kind of player gets and when.
// novice: a first-time player. Reacts slowly, goes for whatever is nearest rather
//   than what is worth most, steers loosely and sometimes just drifts and looks around.
// casual: aims at the best nearby thing but wobbles. good: greedy and sharp.
import { create, step, eatable, stars, RINGS, WORLD_R } from '../src/rules.mjs';
export function play(seed, skill = 'good') {
  const s = create(seed);
  const reach = { hedge: null, wall: null, fence: null, car: null, house: null, lighthouse: null };
  let goal = null,
    next = 0,
    wobble = 0,
    lastX = 0,
    lastZ = 0,
    lastT = 0,
    dodge = 0,
    side = 1,
    drift = 0,
    driftA = 0;
  const rnd = (() => {
    let q = (seed * 2654435761) >>> 0 || 7;
    return () => ((q = (Math.imul(q, 1664525) + 1013904223) >>> 0) / 4294967296);
  })();
  while (s.mode === 'play') {
    const tw = s.tw;
    if (s.elapsed >= next) {
      next = s.elapsed + (skill === 'good' ? 0.15 : skill === 'casual' ? 0.4 : 0.75);
      // A novice now and then stops chasing and just wanders for a second.
      if (skill === 'novice' && drift <= 0 && rnd() < 0.12) {
        drift = 0.8 + rnd() * 0.8;
        driftA = rnd() * Math.PI * 2;
      }
      // Only aim at things inside the rings you can already get through.
      const open = s.opened < RINGS.length - 1 ? RINGS[s.opened].R - 1 : WORLD_R;
      let best = -1;
      goal = null;
      for (const o of s.objs) {
        if (o.state !== 'idle' || !eatable(o, tw.r)) continue;
        const R = Math.hypot(o.x, o.z);
        if (R > open && !o.wall) continue;
        const d = Math.hypot(o.x - tw.x, o.z - tw.z);
        if (skill === 'casual' && d > 18 + tw.r * 3) continue;
        if (skill === 'novice' && d > 12 + tw.r * 2.2) continue;
        const v = (skill === 'good' ? o.s * o.s : skill === 'casual' ? o.s : Math.sqrt(o.s)) / (d + 1 + tw.r);
        if (v > best) {
          best = v;
          goal = o;
        }
      }
      wobble = skill === 'casual' ? (rnd() - 0.5) * 1.2 : skill === 'novice' ? (rnd() - 0.5) * 1.8 : 0;
    }
    let ix = 0,
      iz = 0;
    // Stuck against something too big: slide sideways for a moment, like a player would.
    if (s.elapsed - lastT > 0.8) {
      if (goal && Math.hypot(tw.x - lastX, tw.z - lastZ) < tw.r * 0.3 + 0.4) {
        dodge = 0.7;
        side = -side;
      }
      lastX = tw.x;
      lastZ = tw.z;
      lastT = s.elapsed;
    }
    if (dodge > 0) dodge -= 0.05;
    if (drift > 0) {
      drift -= 0.05;
      ix = Math.cos(driftA);
      iz = Math.sin(driftA);
    } else if (goal) {
      const dx = goal.x - tw.x,
        dz = goal.z - tw.z,
        d = Math.hypot(dx, dz) || 1;
      const a = Math.atan2(dz, dx) + wobble + (dodge > 0 ? side * 1.4 : 0);
      ix = Math.cos(a);
      iz = Math.sin(a);
    }
    step(s, 0.05, { x: ix, z: iz });
    for (const e of s.events) {
      if (e.type === 'gate') reach['g' + e.index] = s.elapsed;
      if (e.type === 'eat') {
        if (e.kind === 'car' && reach.car === null) reach.car = s.elapsed;
        if (e.kind === 'house' && reach.house === null) reach.house = s.elapsed;
        if (e.kind === 'lighthouse' && reach.lighthouse === null) reach.lighthouse = s.elapsed;
      }
    }
    s.events.length = 0;
  }
  return { r: s.tw.r, eaten: s.eaten, score: s.score, best: s.best, stars: stars(s), reach, opened: s.opened, length: s.elapsed };
}
const n = process.argv[1]?.endsWith("bot.mjs") ? Number(process.argv[2] || 40) : 0;
if (n > 0)
  for (const skill of ['novice', 'casual', 'good']) {
    const rows = [];
    for (let i = 0; i < n; i++) rows.push(play(100 + i, skill));
    const med = (f) => {
      const v = rows.map(f).filter((x) => x !== null && x !== undefined).sort((a, b) => a - b);
      return v.length ? `${v[Math.floor(v.length / 2)].toFixed(0)}s(${v.length})` : '-';
    };
    const opened = {};
    rows.forEach((r) => (opened[RINGS[r.opened].name] = (opened[RINGS[r.opened].name] || 0) + 1));
    const lens = rows.map((r) => r.length).sort((a, b) => a - b);
    console.log(
      `${skill.padEnd(6)} 最远到达 ${JSON.stringify(opened)}  一局时长中位 ${lens[n >> 1].toFixed(0)}s (p10 ${lens[Math.floor(n * 0.1)].toFixed(0)} / p90 ${lens[Math.floor(n * 0.9)].toFixed(0)})`,
    );
    console.log(
      `        开门时刻 ${RINGS.slice(1).map((g, i) => g.name + ' ' + med((r) => r.reach['g' + i])).join(' | ')}  灯塔 ${med((r) => r.reach.lighthouse)}  终尺寸中位 ${rows.map((r) => r.r).sort((a, b) => a - b)[n >> 1].toFixed(0)}`,
    );
  }
