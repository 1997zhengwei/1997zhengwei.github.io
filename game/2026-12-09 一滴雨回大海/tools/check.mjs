// node tools/check.mjs [showers=12] — a bot plays the v0.2 loop: chase clouds, soak up rain,
// roll back and pour when the ball is ~75 % full (or the sun is eating it, or time runs out),
// buy the cheapest upgrade between showers. Prints tons / sea level / milestones per shower.
import { create, startShower, step, buy, capOf, radiusOf, magnetOf, SHOWER, UPS, COSTS, MAXLV, KINDS, LEVELS } from '../src/rules.mjs';
import { BAY, height, CIRCLES, SPOTS, HOUSES, seaAt } from '../src/world.mjs';

const N = +process.argv[2] || 12;
const DT = 1 / 30;
console.log(`houses ${HOUSES.length}, puddles ${SPOTS.length}, kinds ${KINDS.length}, levels ${LEVELS.map((l) => l.tons).join('/')}`);

let side = 1,
  stuckT = 0,
  lastP = null;
function brain(s) {
  const p = s.p,
    cap = capOf(s),
    fill = s.load / cap;
  const left = SHOWER - s.t;
  const distSea = Math.hypot(p.x - BAY.x, p.z - BAY.z) * 0.8;
  const goHome = fill > 0.78 || (fill > 0.4 && s.evap > capOf(s) * 0.03) || (s.load > 5 && left < distSea / 5 + 3);
  let tx, tz;
  if (goHome) {
    tx = BAY.x;
    tz = BAY.z;
  } else {
    // nearest rain drop, else nearest cloud, prefer creatures close by
    let best = null,
      bd = 1e9;
    for (const d of s.drops) {
      const dd = Math.hypot(d.x - p.x, d.z - p.z);
      if (dd < bd) {
        bd = dd;
        best = d;
      }
    }
    for (const c of s.critters) if (!c.taken && s.carried.length < 6) {
      const dd = Math.hypot(c.x - p.x, c.z - p.z) - 6;
      if (dd < bd) {
        bd = dd;
        best = c;
      }
    }
    if (!best || bd > 14)
      for (const c of s.clouds) {
        const dd = Math.hypot(c.x - p.x, c.z - p.z) - 4;
        if (dd < bd) {
          bd = dd;
          best = c;
        }
      }
    if (!best) best = { x: BAY.x, z: BAY.z - 60 };
    tx = best.x;
    tz = best.z;
  }
  let x = tx - p.x,
    z = tz - p.z;
  const l = Math.hypot(x, z) || 1;
  x /= l;
  z /= l;
  // slide around houses
  for (const c of CIRCLES) {
    const dx = c.x - p.x,
      dz = c.z - p.z,
      d = Math.hypot(dx, dz);
    if (d < c.r + 2.5 && dx * x + dz * z > 0) {
      x += (-dz / d) * side * 1.2;
      z += (dx / d) * side * 1.2;
    }
  }
  // unstick
  if (lastP && Math.hypot(p.x - lastP.x, p.z - lastP.z) < 0.02) stuckT += DT;
  else stuckT = Math.max(0, stuckT - DT);
  if (stuckT > 1) {
    side = -side;
    stuckT = 0;
  }
  lastP = { x: p.x, z: p.z };
  const m = Math.hypot(x, z) || 1;
  return { x: x / m, z: z / m };
}

const s = create({});
const seen = new Set();
let totalT = 0;
for (let k = 1; k <= N; k++) {
  startShower(s);
  const L0 = s.level;
  let maxFill = 0;
  const notes = [];
  while (s.mode === 'play') {
    step(s, DT, brain(s));
    maxFill = Math.max(maxFill, s.load / capOf(s));
    for (const e of s.events) {
      if (e.type === 'milestone') notes.push(`★L${e.L} ${LEVELS[e.L].name}`);
      if (e.type === 'treasure') notes.push('宝箱');
      if (e.type === 'scoop' || e.type === 'freed') seen.add(e.kind);
    }
  }
  totalT += SHOWER;
  const R = s.round;
  const bought = [];
  // spend shells: cheapest affordable upgrade, round-robin
  for (let guard = 0; guard < 8; guard++) {
    const opts = UPS.filter((u) => s.up[u.id] < MAXLV && s.shells >= COSTS[s.up[u.id]]).sort((a, b) => s.up[a.id] - s.up[b.id]);
    if (!opts.length) break;
    buy(s, opts[0].id);
    bought.push(opts[0].name);
  }
  console.log(
    `shower ${String(k).padStart(2)}: +${String(R.tons).padStart(4)} t (${R.pours} pours, best ×${R.bestMult}, caught ${Math.round(R.caught)}, steamed ${Math.round(R.lost)})  total ${s.tons} t  sea ${s.seaY.toFixed(2)} m  L${s.level}  shells ${s.shells}  cap ${capOf(s)}  maxFill ${(maxFill * 100) | 0}%  rescued ${R.rescued.length} ${notes.join(' ')}${bought.length ? '  buy: ' + bought.join(',') : ''}`,
  );
}
console.log(`\nafter ${N} showers: L${s.level} (${LEVELS[s.level].name}), sea ${s.seaY.toFixed(2)} m, upgrades ${JSON.stringify(s.up)}`);
console.log(`album ${Object.keys(s.album).length}/${KINDS.length}: ${KINDS.filter((k) => s.album[k.id]).map((k) => k.name + '×' + s.album[k.id]).join(' ')}`);
console.log(Object.keys(s.album).length >= 6 && s.level >= 3 ? 'loop ok' : 'LOOP NEEDS TUNING');
