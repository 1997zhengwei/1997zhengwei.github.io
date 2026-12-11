// 拖车贪吃蛇 — rules check: two bots play the real rules (src/world.mjs) from a fresh save.
//   careful: short chains (≤ 5), slows down for corners
//   greedy : fills the winch every trip, flat out
// Prints the milestones (first delivery / first upgrade / every district / garage levels /
// all upgrades) and how often the chain snapped or tangled.
// node tools/check.mjs            (MIN=45 for minutes simulated)
import * as W from '../src/world.mjs';

const MIN = +(process.env.MIN || 45);
const fmt = (t) => (t == null ? '—' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

function bot(style, seed = 5) {
  const s = W.create(W.newSave(), seed);
  const dt = 1 / 30;
  const M = { firstDel: null, firstUp: null, unlock: [], lv: [], allUp: null, full: null };
  let path = null,
    pathT = 0,
    tgt = null,
    stuckT = 0,
    lastX = s.truck.x,
    lastZ = s.truck.z,
    wiggle = 0,
    coins10 = null;
  const ban = new Map(),
    chase = { id: -1, t: 0 };
  const nearest = () => {
    let best = null,
      bd = 1e9;
    for (const c of s.cars) {
      if (c.cool > 0 || !s.unl[W.districtAt(c.x, c.z)] || (ban.get(c.id) || 0) > s.t) continue;
      const T = s.truck;
      // prefer cars ahead (no U-turns with a chain)
      const dx = c.x - T.x,
        dz = c.z - T.z;
      const ahead = dx * Math.sin(T.yaw) + dz * Math.cos(T.yaw);
      const d = Math.hypot(dx, dz) + (ahead < 0 && s.chain.length > 1 ? 25 + s.chain.length * 6 : 0) - (c.lost ? 15 : 0);
      if (d < bd) (bd = d), (best = c);
    }
    return best;
  };
  const wantLen = () => (style === 'careful' ? Math.min(W.capOf(s), 4) : W.capOf(s));
  const spend = () => {
    const order = style === 'careful' ? ['winch', 'stab', 'engine', 'magnet'] : ['winch', 'engine', 'magnet', 'stab'];
    for (;;) {
      let best = null;
      for (const id of order) {
        const c = W.upCost(s, id);
        if (c == null) continue;
        if (!best || c < best[1] * (id === order[0] ? 1.6 : 1)) best = [id, c];
      }
      if (!best || s.coins < best[1]) return;
      W.buy(s, best[0]);
      if (M.firstUp == null) M.firstUp = s.t;
    }
  };
  while (s.t < MIN * 60) {
    const T = s.truck;
    // choose a target
    if ((pathT -= dt) <= 0) {
      pathT = 1.0;
      const full = s.chain.length >= wantLen();
      const car = nearest();
      let to;
      const far = car ? Math.hypot(car.x - T.x, car.z - T.z) : 1e9;
      if (full || (s.chain.length && far > 110) || (style === 'greedy' && s.chain.length >= 8 && far > 70)) {
        const g = W.nearestGarage(s, T.x, T.z);
        // approach the arch along its road so we pass straight through
        const along = g.ax === 'x' ? [Math.sign(T.x - g.x) || 1, 0] : [0, Math.sign(T.z - g.z) || 1];
        const near = Math.hypot(T.x - g.x, T.z - g.z) < 16;
        to = near ? { x: g.x - along[0] * 12, z: g.z - along[1] * 12, g: true } : { x: g.x + along[0] * 10, z: g.z + along[1] * 10, g: true };
      } else if (car) to = { x: car.x, z: car.z, id: car.id };
      if (to && to.id != null) {
        if (to.id !== chase.id) (chase.id = to.id), (chase.t = 0);
        if (chase.t > 30) {
          ban.set(to.id, s.t + 90);
          chase.id = -1;
        }
      }
      if (to) {
        tgt = to;
        path = W.navPath(s, T.x, T.z, to.x, to.z);
      }
    }
    let inp = { x: 0, z: 0 };
    if (path && path.length) {
      while (path.length > 1 && Math.hypot(path[0][0] - T.x, path[0][1] - T.z) < 4.5) path.shift();
      const [px, pz] = path[0];
      const dx = px - T.x,
        dz = pz - T.z,
        d = Math.hypot(dx, dz) || 1;
      let th = 1;
      const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - T.yaw), Math.cos(Math.atan2(dx, dz) - T.yaw)));
      const n = s.chain.length;
      const nearRing = Math.hypot(T.x - W.RB.x, T.z - W.RB.z) < 30 || Math.hypot(T.x - W.RING.x, T.z - W.RING.z) < 52 || Math.hypot(T.x - W.PEAK.x, T.z - W.PEAK.z) < 62;
      if (style === 'careful') th = turn > 0.6 ? 0.5 : n > 3 ? 0.8 : 1;
      else th = n >= 8 && (turn > 0.35 || nearRing) ? 0.5 : turn > 0.45 && n > 3 ? 0.5 : 1;
      // never U-turn into your own tail: swing wide instead
      let a = Math.atan2(dx, dz);
      const rel = Math.atan2(Math.sin(a - T.yaw), Math.cos(a - T.yaw));
      if (n >= 3 && Math.abs(rel) > 1.2) a = T.yaw + Math.sign(rel) * 1.2;
      inp = { x: Math.sin(a) * th, z: Math.cos(a) * th };
    }
    if (wiggle > 0) {
      wiggle -= dt;
      // stick straight back = reverse out
      inp = { x: -Math.sin(T.yaw + (wiggle > 0.6 ? 0.3 : -0.3)), z: -Math.cos(T.yaw + (wiggle > 0.6 ? 0.3 : -0.3)) };
    }
    chase.t += dt;
    W.step(s, dt, inp);
    for (const e of s.ev) {
      if (process.env.DEBUG && (e.k === 'snap' || e.k === 'tangle') && s.t < +process.env.DEBUG) console.log(style, s.t.toFixed(1), e.k, e.what, e.v && e.v.toFixed(1), 'i', e.i, 'n', e.n, 'at', T.x.toFixed(0), T.z.toFixed(0), 'v', T.v.toFixed(1), 'chain', s.chain.length);
      if (e.k === 'delivEnd') {
        if (M.firstDel == null) M.firstDel = s.t;
        spend();
      }
      if (e.k === 'unlock') M.unlock[e.i] = s.t;
      if (e.k === 'garageUp') M.lv[e.lv] = s.t;
    }
    s.ev.length = 0;
    if (M.allUp == null && W.allUp(s)) M.allUp = s.t;
    if (M.full == null && M.allUp != null && s.unl.every(Boolean) && s.lvl >= W.GLV.length) M.full = s.t;
    if (coins10 == null && s.t >= 600) coins10 = s.earned;
    if (process.env.TRACE && style === process.env.TRACE && Math.floor(s.t / 20) !== Math.floor((s.t - dt) / 20)) console.log(style, fmt(s.t), 'at', T.x.toFixed(0), T.z.toFixed(0), 'v', T.v.toFixed(1), 'chain', s.chain.length, '/', W.capOf(s), 'tgt', tgt && [tgt.x.toFixed(0), tgt.z.toFixed(0), tgt.g ? 'G' : 'car'], 'path', path && path.length, 'cars', s.cars.length, 'del', s.delivered);
    // stuck?
    if ((stuckT += dt) > 2.5) {
      if (Math.hypot(T.x - lastX, T.z - lastZ) < 2 && wiggle <= 0) {
        wiggle = 1.6;
        pathT = 0;
      }
      stuckT = 0;
      lastX = T.x;
      lastZ = T.z;
    }
  }
  return { s, M, coins10 };
}

const SEEDS = (process.env.SEEDS || '5').split(',').map(Number);
const avg = {};
for (const style of ['careful', 'greedy']) {
  for (const seed of SEEDS) {
    const t0 = Date.now();
    const { s, M, coins10 } = bot(style, seed);
    console.log(`\n== ${style} seed ${seed} (${MIN} min simulated, ${((Date.now() - t0) / 1000).toFixed(1)}s real)`);
    console.log(`  first delivery ${fmt(M.firstDel)}   first upgrade ${fmt(M.firstUp)}`);
    console.log('  districts: ' + W.DISTRICTS.map((D, i) => `${D.name} ${i ? fmt(M.unlock[i]) : '0:00'}`).join(' · '));
    console.log('  garage Lv: ' + W.GLV.map((_, i) => `Lv${i + 1} ${i ? fmt(M.lv[i + 1]) : '0:00'}`).join(' · '));
    console.log(`  all upgrades ${fmt(M.allUp)}   full town ${fmt(M.full)}`);
    console.log(`  delivered ${s.delivered} in ${s.trips} trips (avg ${(s.delivered / Math.max(1, s.trips)).toFixed(1)}/trip, best chain ${s.best})  coins earned ${s.earned}  first-10-min ${coins10}/10min`);
    console.log(`  snaps ${s.snaps}  tangles ${s.tangles}  up ${JSON.stringify(s.up)}`);
    const A = (avg[style] = avg[style] || { c10: 0, coins: 0, snaps: 0, tangles: 0, all: 0, n: 0 });
    A.c10 += coins10 || 0;
    A.coins += s.earned;
    A.snaps += s.snaps;
    A.tangles += s.tangles;
    A.all += M.unlock[5] || MIN * 60;
    A.n++;
  }
}
if (SEEDS.length > 1) {
  console.log('\n== averages over seeds ' + SEEDS.join(','));
  for (const k in avg) {
    const A = avg[k];
    console.log(`  ${k}: first-10-min ${Math.round(A.c10 / A.n)}  coins/min ${Math.round(A.coins / A.n / MIN)}  all districts ${fmt(A.all / A.n)}  snaps/10min ${((A.snaps / A.n / MIN) * 10).toFixed(1)}  tangles/10min ${((A.tangles / A.n / MIN) * 10).toFixed(1)}`);
  }
  console.log(`  greedy/careful: first-10-min ×${(avg.greedy.c10 / avg.careful.c10).toFixed(2)}  overall ×${(avg.greedy.coins / avg.careful.coins).toFixed(2)}`);
}
