// node tools/check.mjs — two bots play the real rules (src/world.mjs) and report pacing.
//   careful: dumps at ~70% load, eases off when the pile wobbles
//   greedy:  keeps sucking until the pile is about to tip (or full), drives flat out
// Both buy upgrades in a sensible order, build bridges, suck junk walls open.
// Prints: first dump, first upgrade, first zone clear, each zone, full island, bricks/min, tips.
import { nearestDirt, CELLS, create, step, buy, build, reachable, route, loadFrac, riskOf, capOf, walkable, solids, zoneAt, cleanOf, ZONES, GATES, STATIONS, KIND, UPGRADES, NW, landH } from '../src/world.mjs';

const DT = 1 / 20;
const MIN = Number(process.env.MIN || 60);
const fmt = (t) => (t == null ? '—' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);

function clearLine(s, x0, z0, x1, z1) {
  const d = Math.hypot(x1 - x0, z1 - z0);
  for (let u = 2; u < d; u += 2) if (!walkable(s, x0 + ((x1 - x0) * u) / d, z0 + ((z1 - z0) * u) / d)) return false;
  return true;
}
function steer(s, tx, tz, careful) {
  const T = s.truck;
  if (!clearLine(s, T.x, T.z, tx, tz)) {
    // round the coast: head for the middle of this zone first
    const Z = ZONES[zoneAt(T.x, T.z)];
    if (Math.hypot(Z.x - T.x, Z.z - T.z) > 8) (tx = Z.x), (tz = Z.z);
  }
  let dx = tx - T.x,
    dz = tz - T.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.5) return { x: 0, z: 0 };
  dx /= d;
  dz /= d;
  const sol = solids(s, T.x, T.z, 12);
  const ok = (x, z) => walkable(s, x, z) && !sol.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + 1.6);
  for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3]) {
    const c = Math.cos(a),
      sn = Math.sin(a);
    const rx = dx * c - dz * sn,
      rz = dx * sn + dz * c;
    if (ok(T.x + rx * 4, T.z + rz * 4) && ok(T.x + rx * 2, T.z + rz * 2)) {
      let m = 1;
      if (careful) {
        // ease off on sharp turns when loaded, and when the pile wobbles
        const dy = Math.abs(Math.atan2(Math.sin(Math.atan2(rx, rz) - T.yaw), Math.cos(Math.atan2(rx, rz) - T.yaw)));
        if (riskOf(s) > 0 && dy > 0.6) m = 0.45;
        if (T.tip > 0.15) m = 0.3;
      }
      if (d < 6) m = Math.min(m, 0.6);
      return { x: rx * m, z: rz * m };
    }
  }
  return { x: dx, z: dz };
}
function via(s, tx, tz, careful, toZone = null) {
  const T = s.truck;
  const from = zoneAt(T.x, T.z),
    to = toZone ?? zoneAt(tx, tz);
  if (from !== to) {
    const r = route(s, from, to);
    if (r && r.length) {
      const [A, B] = r;
      const vx = B[0] - A[0],
        vz = B[1] - A[1];
      const u = ((T.x - A[0]) * vx + (T.z - A[1]) * vz) / (vx * vx + vz * vz);
      return u > -0.05 || Math.hypot(T.x - A[0], T.z - A[1]) < 6 ? steer(s, B[0] + vx * 0.08, B[1] + vz * 0.08, careful) : steer(s, A[0], A[1], careful);
    }
  }
  return steer(s, tx, tz, careful);
}
function nearestPad(s) {
  const reach = reachable(s);
  const T = s.truck;
  let best = null,
    bd = 1e9;
  for (let i = 0; i < STATIONS.length; i++) {
    const st = STATIONS[i];
    if (!reach.has(st.zone)) continue;
    const d = Math.hypot(st.px - T.x, st.pz - T.z) + (st.zone === zoneAt(T.x, T.z) ? 0 : 60);
    if (d < bd) (bd = d), (best = st);
  }
  return best;
}
function shop(s, log) {
  // nozzle when a wall needs it, then hopper/engine/tyre alternately; bridges when the near side is clean
  const order = [];
  const need = GATES.filter((g) => g.kind === 'junk' && !s.open[g.id]).map((g) => g.tier);
  const cleanReach = [...reachable(s)].every((z) => s.zclear[z]);
  if (need.length && Math.min(...need) > s.up.nozzle && (cleanReach || s.up.nozzle === 0)) order.push('nozzle');
  for (const g of GATES) if (g.kind === 'bridge' && !s.open[g.id] && reachable(s).has(g.a) && (cleanReach || s.bricks > g.cost * 1.6)) order.push(g.id);
  order.push('hopper', 'engine', 'tyre', 'hopper', 'nozzle');
  for (const id of order) {
    if (id.length === 3 && GATES.some((g) => g.id === id)) {
      if (build(s, id)) log(`bridge ${id}`);
      continue;
    }
    const u = UPGRADES.find((o) => o.id === id);
    const c = u.costs[s.up[id]];
    if (c != null && s.bricks >= c) {
      // keep savings for the next wall's nozzle
      if (id !== 'nozzle' && need.length && Math.min(...need) > s.up.nozzle && cleanReach) continue;
      buy(s, id);
      log(`buy ${id} → Lv${s.up[id]}`);
      return;
    }
  }
}
function run(name, greedy) {
  const s = create();
  const L = { firstDump: null, firstUp: null, zones: [], tips: 0, steals: 0, dumps: 0, earned: [], full: null };
  const log = (m) => {
    if (process.env.V) console.log(`  [${fmt(s.t)}] ${m}`);
    if (m.startsWith('buy') && L.firstUp == null) L.firstUp = s.t;
  };
  const black = new Map();
  let target = null,
    tT = 0,
    lastD = 1e9,
    stuckT = 0,
    escape = 0;
  const end = MIN * 60;
  while (s.t < end) {
    const T = s.truck;
    let inp = { x: 0, z: 0 };
    if (escape > 0) {
      escape -= DT;
      const Z = ZONES[zoneAt(T.x, T.z)];
      inp = steer(s, Z.x, Z.z, false);
    } else if (!s.dump && T.down <= 0) {
      const lf = loadFrac(s);
      const goHome = greedy ? lf >= 1.38 || (riskOf(s) > 0.55 && T.tip > 0.05) || (s.fullT > 0 && lf > 0.9) : lf >= 0.7 || (s.fullT > 0 && lf > 0.5);
      if ((goHome || (s.load.length && !target && tT > 0)) && s.load.length) {
        const st = nearestPad(s);
        if (s.atPad >= 0) inp = { x: 0, z: 0, dump: true };
        else inp = via(s, st.px, st.pz, !greedy);
      } else {
        // pick (or keep) a target piece
        if (((tT -= DT) <= 0 && !(target && target.wall)) || !target || !target.a) {
          tT = 1;
          const reach = reachable(s);
          let best = null,
            bd = 1e9;
          for (const it of s.items) {
            if (!it.a || KIND[it.k].tier > s.up.nozzle || !reach.has(it.zn) || (black.get(it.id) || 0) > s.t) continue;
            let d = Math.hypot(it.x - T.x, it.z - T.z);
            if (it.zn !== zoneAt(T.x, T.z)) d += 80;
            if (s.zclear[it.zn]) d += 120;
            if (d < bd) (bd = d), (best = it);
          }
          const cz = zoneAt(T.x, T.z);
          const c = nearestDirt(s, T.x, T.z, reach, 3, (zn) => (zn !== cz ? 80 : 0) + (s.zclear[zn] ? 120 : 0));
          if (c && (!best || Math.abs(c.x - T.x) + Math.abs(c.z - T.z) < bd * 1.2) && !((black.get('c' + c.i) || 0) > s.t)) {
            best = { a: true, x: c.x, z: c.z, zn: c.zn, id: 'c' + c.i, cell: c };
            bd = Math.abs(c.x - T.x) + Math.abs(c.z - T.z);
          }
          // an openable wall?
          const wall = GATES.find((g) => g.kind === 'junk' && !s.open[g.id] && s.up.nozzle >= g.tier && reach.has(g.a) && !((black.get('w' + g.id) || 0) > s.t));
          if (wall && (!best || s.zclear[best.zn] || bd > 140)) target = { a: true, x: wall.mx, z: wall.mz, wall: true, id: 'w' + wall.id, zn: wall.a };
          else target = best;
          lastD = 1e9;
          stuckT = 0;
        }
        if (target) {
          inp = via(s, target.x, target.z, !greedy, target.wall ? target.zn : null);
          const d = Math.hypot(target.x - T.x, target.z - T.z);
          if (d < lastD - 0.5) (lastD = d), (stuckT = 0);
          else if ((stuckT += DT) > 4) {
            black.set(target.id, s.t + 30);
            target = null;
            escape = 1.2;
          }
          if (target && target.wall && s.open[target.id.slice(1)]) target = null;
          if (target && target.cell && s.cells[target.cell.i] < 1) (target = null), (tT = 0);
        }
      }
    }
    step(s, DT, inp);
    for (const e of s.ev) {
      if (e.k === 'pay') {
        L.dumps++;
        if (L.firstDump == null) L.firstDump = s.t;
        L.earned.push([s.t, e.got]);
      }
      if (e.k === 'tip') L.tips++;
      if (e.k === 'gullSteal') L.steals++;
      if (e.k === 'zoneClear') {
        L.zones.push([e.i, s.t]);
        log(`CLEAR ${ZONES[e.i].name}`);
      }
      if (e.k === 'gate') log(`wall ${e.id} open`);
      if (e.k === 'pay' && e.big) log(`big dump ${e.got}`);
    }
    s.ev.length = 0;
    if (!s.dump && Math.floor(s.t / DT) % 20 === 0) shop(s, log);
    if (s.zclear.every(Boolean) && L.full == null) {
      L.full = s.t;
      break;
    }
  }
  const t10 = L.earned.filter(([t]) => t <= 600).reduce((a, [, g]) => a + g, 0);
  const tot = L.earned.reduce((a, [, g]) => a + g, 0);
  console.log(`\n== ${name} ==`);
  console.log(`first dump ${fmt(L.firstDump)}  first upgrade ${fmt(L.firstUp)}  first zone clear ${fmt(L.zones[0] && L.zones[0][1])}  full island ${fmt(L.full)}`);
  console.log(`zones: ${L.zones.map(([i, t]) => `${ZONES[i].name} ${fmt(t)}`).join(' · ')}`);
  console.log(`dumps ${L.dumps}  tips ${L.tips}  gull steals ${L.steals}  bricks earned ${tot} (dumps) / ${s.earned} (all)  bricks/min first 10 min: ${Math.round(t10 / 10)}  overall: ${Math.round(tot / (s.t / 60))}`);
  console.log(`upgrades ${JSON.stringify(s.up)}  open ${Object.keys(s.open).join(',')}  clean ${ZONES.map((_, i) => Math.round(cleanOf(s, i) * 100) + '%').join(' ')}`);
  return L;
}
run('careful (dumps at 70%)', false);
run('greedy (dumps when about to tip)', true);
