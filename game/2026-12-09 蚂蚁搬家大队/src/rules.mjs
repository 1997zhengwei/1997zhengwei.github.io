// 蚂蚁搬家大队 v0.2.2 — rules. Pure JS so `node tools/check.mjs` can play 40 minutes.
// No day timer: one continuous open world with a day/night cycle for mood.
// You lead; workers march behind you on your trail. Walk onto food and enough free ants
// lift it. Walk into ANY nest you own to store it (粮, a size bonus, ants hatch there).
// March into red territory and the swarms clash; win and their nest is your outpost.
import { PUDDLES, VK, walkwayClamp, NESTS, GATES, FOOD, FOODS, OBST, WEBS, SPRINKLER, FRIENDS, ZONES, CHAMBERS, UPGRADES, blocked, height, zoneAt, rng, capOf, speedOf, needOf, powerOf, chambersAt, clamp, TAU, isNight, nightK, foodSpot, pickKind, SPAWN, DAYLEN } from './world.mjs';
export * from './world.mjs';

export const SEG = 0.5; // trail sample spacing
export const ROW = 1.15; // spacing between rows in the line
export const HATCH = 0.12;
const BATTLE_K = 0.1; // losses per second per ant of the other side

export function newSave() {
  return {
    v: 2,
    t: 30,
    played: 0,
    grain: 0,
    stored: 0,
    colony: 12,
    up: { cap: 0, soldier: 0, speed: 0, strength: 0, dodge: 0, scout: 0 },
    open: {},
    owned: ['home'],
    garrisons: {},
    foods: [],
    critters: [],
    best: 0,
    captures: {},
  };
}

// The colony summary stays compatible with v0.2 saves. A checkpoint also records
// every party and food item in transit, including the supplies parked at a bridge.
const checkpointKeys = [
  'lead', 'trail', 'free', 'away', 'squads', 'ground', 'nextId', 'build', 'battle',
  'raids', 'raidT', 'spawnT', 'bird', 'foot', 'sprTick', 'sprOn', 'sprA',
  'regroupT', 'dead', 'stats', 'rebuilding',
];
const copyData = (data) => JSON.parse(JSON.stringify(data));

export function create(save) {
  const sv = { ...newSave(), ...save, up: { ...newSave().up, ...(save && save.up) } };
  const r = rng(Math.floor(sv.t * 7 + sv.stored + 13));
  const s = {
    t: sv.t,
    played: sv.played,
    open: { ...sv.open },
    up: { ...sv.up },
    cap: capOf(sv.up.cap),
    free: Math.min(sv.colony, capOf(sv.up.cap)),
    dead: 0,
    rebuilding: false,
    lead: { x: NESTS[0].x, z: NESTS[0].z - 9, y: 0, vx: 0, vz: 0, dir: Math.PI, stun: 0 },
    trail: [],
    squads: [],
    away: [], // knocked-out ants walking home
    ground: [],
    nextId: 1,
    rand: r,
    nests: NESTS.map((n) => ({ ...n, owned: n.id === 'home' || sv.owned.includes(n.id), g: n.id in sv.garrisons ? sv.garrisons[n.id] : n.garrison })),
    bird: { state: 'idle', t: 20 + r() * 6, x: 0, z: 0, what: 'bird' },
    foot: { state: 'idle', t: 24 + r() * 8, x: 0, z: 0, what: 'foot' },
    raids: [],
    raidT: 120 + r() * 40,
    spawnT: 0,
    sprOn: false,
    battle: null,
    build: null,
    gateNear: null,
    near: null,
    regroupT: 0,
    grain: sv.grain,
    stored: sv.stored,
    captures: { ...sv.captures },
    stats: { value: 0, best: sv.best || 0, lost: 0, hatched: 0, trips: 0 },
    met: new Set(sv.critters),
    seenFoods: new Set(sv.foods),
    zone: 0,
    night: isNight(sv.t),
    ev: [],
  };
  const cp = sv.checkpoint;
  if (cp && cp.version === 1) {
    const data = copyData(cp);
    for (const key of checkpointKeys) if (key in data) s[key] = data[key];
    if (s.battle?.kind === 'raid') s.battle.raid = s.raids[data.raidIndex];
    s.rand = rng(data.seed);
    s.zone = zoneAt(s.lead.z);
    recoverColony(s);
    return s;
  }
  ZONES.forEach((Z, zi) => {
    for (let i = 0; i < SPAWN[zi].n; i++) spawnOne(s, zi, false);
  });
  for (let i = 0; i < 400; i++) s.trail.push([s.lead.x, s.lead.z + i * SEG]);
  recoverColony(s);
  return s;
}
function spawnOne(s, zi, night) {
  const kind = pickKind(s.rand, zi, night);
  const p = foodSpot(s.rand, zi, kind, s.ground);
  if (!p) return null;
  const f = { id: s.nextId++, kind, x: p.x, z: p.z, zone: zi, night: !!FOOD[kind].night };
  s.ground.push(f);
  return f;
}
// what to keep between sessions
export function toSave(s, sv) {
  const owned = s.nests.filter((n) => n.owned).map((n) => n.id);
  const garrisons = Object.fromEntries(s.nests.filter((n) => !n.owned).map((n) => [n.id, s.battle?.nest === n.id ? s.battle.red : n.g]));
  return {
    ...sv,
    v: 2,
    checkpoint: copyData({
      ...Object.fromEntries(checkpointKeys.map(key => [key, s[key]])),
      battle: s.battle ? { ...s.battle, raid: undefined } : null,
      raidIndex: s.battle?.kind === 'raid' ? s.raids.indexOf(s.battle.raid) : -1,
      seed: s.rand.seed(),
      version: 1,
    }),
    t: s.t,
    played: s.played,
    grain: s.grain,
    stored: s.stored,
    colony: Math.min(s.cap, colonyOf(s)),
    up: { ...s.up },
    open: { ...s.open },
    owned,
    garrisons,
    foods: [...s.seenFoods],
    critters: [...s.met],
    best: Math.max(sv.best || 0, s.stats.best),
    captures: { ...s.captures },
  };
}
// v1 → v2: keep the colony, the grain and the upgrades
export function migrateV1(o) {
  const sv = newSave();
  if (!o) return sv;
  sv.colony = Math.max(12, Math.min(200, o.colony || 12));
  sv.grain = o.grain || 0;
  sv.stored = o.stored || 0;
  sv.up = { ...sv.up, ...(o.up || {}) };
  sv.foods = o.foods || [];
  sv.critters = (o.critters || []).filter((c) => c !== 'rival');
  sv.best = o.best || 0;
  return sv;
}

export const colonyOf = (s) => s.free + s.squads.reduce((a, q) => a + q.need, 0) + s.away.length + (s.build ? s.build.n : 0);
export const carriedNeed = (s) => s.squads.reduce((a, q) => a + q.need, 0);
export const ownedNests = (s) => s.nests.filter((n) => n.owned);
export function nearestOwned(s, x, z) {
  let best = null,
    bd = 1e9;
  for (const n of s.nests)
    if (n.owned) {
      const d = Math.hypot(n.x - x, n.z - z) + Math.abs(zoneAt(n.z) - zoneAt(z)) * 60;
      if (d < bd) (bd = d), (best = n);
    }
  return best;
}

// where the i-th free ant marches: rows of up to 5 lanes along the trail
export const lanesOf = (n) => clamp(Math.ceil(n / 28), 1, 5);
export function trailAt(s, d) {
  const L = s.lead,
    t0 = s.trail[0];
  const d0 = Math.hypot(L.x - t0[0], L.z - t0[1]);
  if (d <= d0) {
    const f = d0 > 1e-6 ? d / d0 : 0;
    const yaw = d0 > 1e-3 ? Math.atan2(L.x - t0[0], L.z - t0[1]) : Math.atan2(t0[0] - s.trail[1][0], t0[1] - s.trail[1][1]);
    return [L.x + (t0[0] - L.x) * f, L.z + (t0[1] - L.z) * f, yaw];
  }
  const k = (d - d0) / SEG,
    i = Math.min(s.trail.length - 2, Math.floor(k)),
    f = Math.min(1, k - i);
  const a = s.trail[i],
    b = s.trail[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(a[0] - b[0], a[1] - b[1])];
}
export function linePos(s, i, n = s.free) {
  const L = lanesOf(n);
  const row = Math.floor(i / L),
    lane = i % L;
  const [x, z, yaw] = trailAt(s, 2.4 + row * ROW);
  const off = (lane - (L - 1) / 2) * 1.05;
  const zz = z - Math.sin(yaw) * off;
  return [walkwayClamp(x + Math.cos(yaw) * off, zz, s.open), zz, yaw];
}
export const lineLen = (s) => 2.4 + Math.ceil(s.free / lanesOf(s.free)) * ROW;
// gentler while you learn (first ~10 minutes)
export const softK = (s) => (s.played < 300 ? 0.5 : s.played < 600 ? 0.75 : 1);

export function step(s, dt, inp = {}) {
  if (s.ev.length > 300) s.ev.length = 0;
  s.t += dt;
  s.played += dt;
  const L = s.lead;
  const night = isNight(s.t);
  if (night !== s.night) {
    s.night = night;
    s.ev.push({ k: night ? 'dusk' : 'dawn' });
    if (!night) for (let i = s.ground.length - 1; i >= 0; i--) if (s.ground[i].night) s.ground.splice(i, 1);
  }
  // food keeps turning up (faster by day)
  if ((s.spawnT -= dt) <= 0) {
    s.spawnT = night ? 1.6 : 1.0;
    const zi = Math.floor(s.rand() * ZONES.length);
    const want = SPAWN[zi].n + (night ? 4 : 0);
    if (s.ground.filter((f) => f.zone === zi).length < want) spawnOne(s, zi, night && s.rand() < 0.5);
  }
  if (s.build) {
    s.build.t += dt;
    if (s.build.t >= s.build.dur) finishBuild(s);
  } else moveLead(s, dt, inp);
  const zone = zoneAt(L.z);
  if (zone !== s.zone) {
    s.zone = zone;
    s.ev.push({ k: 'zone', i: zone });
  }
  let d = lineLen(s) + 1.2;
  for (const q of s.squads) {
    const R = FOOD[q.kind].s / 2;
    d += R + 0.4;
    const [tx, tz, yaw] = trailAt(s, d);
    const k = 1 - Math.exp(-dt * 5);
    q.x += (tx - q.x) * k;
    q.z += (tz - q.z) * k;
    q.yaw = yaw;
    d += R + 0.8;
  }
  if (!s.build && !s.battle) liftCheck(s);
  if (s.squads.length)
    for (const n of s.nests)
      if (n.owned && Math.hypot(L.x - n.x, L.z - n.z) < n.mound + 3) {
        deliver(s, n);
        break;
      }
  gateCheck(s);
  battles(s, dt);
  raids(s, dt);
  hazards(s, dt);
  // knocked ants: dizzy, then back to you if close, else to the nearest nest you own
  for (let i = s.away.length - 1; i >= 0; i--) {
    const a = s.away[i];
    if ((a.t -= dt) > 0) continue;
    const dl = Math.hypot(L.x - a.x, L.z - a.z);
    if (dl < 30 && !a.home && !s.battle) {
      if (dl < 2) {
        s.away.splice(i, 1);
        s.free++;
        continue;
      }
      a.x += ((L.x - a.x) / dl) * 11 * dt;
      a.z += ((L.z - a.z) / dl) * 11 * dt;
      continue;
    }
    if (!a.home) {
      a.home = true;
      const n = nearestOwned(s, a.x, a.z);
      a.hx = n.x;
      a.hz = n.z;
    }
    const dx = a.hx - a.x,
      dz = a.hz - a.z,
      dd = Math.hypot(dx, dz);
    if (dd < 2.5) {
      s.away.splice(i, 1);
      s.free++;
      continue;
    }
    a.x += (dx / dd) * 8 * dt;
    a.z += (dz / dd) * 8 * dt;
  }
  if (s.regroupT > 0) s.regroupT -= dt;
  if (inp.regroup && s.regroupT <= 0) regroup(s);
  for (const f of FRIENDS) if (!s.met.has(f.id) && Math.hypot(L.x - f.x, L.z - f.z) < 10) meet(s, f.id);
  if (night && s.played > 20) meet(s, 'firefly');
  if (night && zone >= 1) meet(s, 'cricket');
  recoverColony(s);
}

function recoverColony(s) {
  if (colonyOf(s) > 0) return;
  const nest = nearestOwned(s, s.lead.x, s.lead.z);
  const x = nest.x, z = nest.z - nest.mound - 2;
  Object.assign(s.lead, { x, z, y: height(x, z, s.open), vx: 0, vz: 0, stun: 0, dir: Math.PI });
  s.trail = Array.from({ length: 400 }, (_, i) => [x, z + i * SEG]);
  s.zone = zoneAt(z);
  s.free = 1;
  s.rebuilding = true;
  s.near = s.gateNear = null;
  s.ev.push({ k: 'rescue', nest: nest.name });
}

// props, water, and foods too heavy to lift right now are solid for the leader
export function solidAt(s, x, z) {
  if (blocked(x, z, s.open)) return true;
  for (const f of s.ground) {
    if (Math.abs(f.z - z) > 6) continue;
    const r = FOOD[f.kind].s * 0.42 + 0.4;
    if ((f.x - x) ** 2 + (f.z - z) ** 2 < r * r && needOf(f.kind, s.up.strength) > s.free) return true;
  }
  return false;
}
export function moveLead(s, dt, inp) {
  const L = s.lead;
  const carried = carriedNeed(s);
  const col = Math.max(1, colonyOf(s));
  const slow = Math.max(0.42, 1 - 0.003 * carried - 0.3 * (carried / col));
  let sp = speedOf(s.up.speed) * slow;
  if (s.battle) sp *= 0.55;
  for (const w of WEBS) if (Math.hypot(L.x - w.x, L.z - w.z) < w.r) sp *= 0.6;
  for (const p of PUDDLES) if (Math.hypot(L.x - p.x, L.z - p.z) < p.r) sp *= 0.55;
  if (L.stun > 0) {
    L.stun -= dt;
    sp *= 0.3;
  }
  let mx = inp.x || 0,
    mz = inp.z || 0;
  const m = Math.hypot(mx, mz);
  if (m > 1) (mx /= m), (mz /= m);
  const k = 1 - Math.exp(-dt * 10);
  L.vx += (mx * sp - L.vx) * k;
  L.vz += (mz * sp - L.vz) * k;
  let nx = L.x + L.vx * dt,
    nz = L.z + L.vz * dt;
  const solid = (x, z) => solidAt(s, x, z);
  if (solid(nx, nz)) {
    if (!solid(nx, L.z)) nz = L.z;
    else if (!solid(L.x, nz)) nx = L.x;
    else (nx = L.x), (nz = L.z);
  }
  L.x = nx;
  L.z = nz;
  L.y = height(L.x, L.z, s.open);
  if (Math.hypot(L.vx, L.vz) > 0.3) L.dir = Math.atan2(L.vx, L.vz);
  let h = s.trail[0];
  let dd = Math.hypot(L.x - h[0], L.z - h[1]);
  while (dd >= SEG) {
    const f = SEG / dd;
    const p = [h[0] + (L.x - h[0]) * f, h[1] + (L.z - h[1]) * f];
    s.trail.unshift(p);
    s.trail.pop();
    h = p;
    dd = Math.hypot(L.x - h[0], L.z - h[1]);
  }
}

function liftCheck(s) {
  const L = s.lead;
  s.near = null;
  for (let i = s.ground.length - 1; i >= 0; i--) {
    const f = s.ground[i];
    const F = FOOD[f.kind];
    if (Math.abs(L.z - f.z) > 12 || Math.hypot(L.x - f.x, L.z - f.z) > F.s / 2 + 2.2) continue;
    const need = needOf(f.kind, s.up.strength);
    if (s.free >= need) {
      s.free -= need;
      s.ground.splice(i, 1);
      s.squads.push({ id: f.id, kind: f.kind, need, x: f.x, z: f.z, yaw: 0 });
      s.ev.push({ k: 'lift', kind: f.kind, need, x: f.x, z: f.z, id: f.id });
    } else if (!s.near || need < s.near.need) s.near = { id: f.id, kind: f.kind, have: s.free, need, x: f.x, z: f.z };
  }
}

export function haulMult(need) {
  return need >= 80 ? 2 : need >= 45 ? 1.5 : need >= 20 ? 1.2 : 1;
}
function deliver(s, n) {
  let v = 0,
    need = 0;
  const kinds = [];
  for (const q of s.squads) {
    v += Math.round(FOOD[q.kind].v * VK);
    need += FOOD[q.kind].need;
    kinds.push(q.kind);
    s.free += q.need;
    s.seenFoods.add(q.kind);
  }
  s.squads.length = 0;
  const mult = haulMult(need);
  const got = Math.round(v * mult);
  const before = chambersAt(s.stored);
  s.grain += got;
  s.stored += got;
  s.stats.value += got;
  s.stats.trips++;
  s.stats.best = Math.max(s.stats.best, got);
  // One crumb pays one grain. After a wipe, two small deliveries must be
  // enough to reach three workers and carry sugar under the normal hatch rule.
  const minimum = s.rebuilding && colonyOf(s) < 3 ? 1 : 0;
  const hatch = Math.max(0, Math.min(s.cap - colonyOf(s), Math.max(minimum, Math.round(got * HATCH))));
  s.free += hatch;
  s.stats.hatched += hatch;
  if (colonyOf(s) >= 3) s.rebuilding = false;
  s.ev.push({ k: 'deliver', v, mult, got, kinds, hatch, need, nest: n.id, x: n.x, z: n.z });
  const after = chambersAt(s.stored);
  for (let c = before; c < after; c++) s.ev.push({ k: 'chamber', i: c, id: CHAMBERS[c].id });
}

function gateCheck(s) {
  const L = s.lead;
  s.gateNear = null;
  if (s.build || s.battle) return;
  for (const g of GATES) {
    if (s.open[g.id]) continue;
    if (Math.hypot(L.x - g.x, L.z - (g.z1 + 3)) > 7) continue;
    const carried = carriedNeed(s);
    if (s.free + carried >= g.need) {
      const parked = [];
      if (s.free < g.need)
        for (const q of s.squads.splice(0)) {
          const f = { id: q.id, kind: q.kind, x: q.x, z: q.z, zone: zoneAt(q.z), parked: true };
          s.ground.push(f);
          parked.push(f.id);
          s.free += q.need;
        }
      s.free -= g.need;
      s.build = { id: g.id, t: 0, dur: 3.4, n: g.need, parked };
      L.vx = L.vz = 0;
      s.ev.push({ k: 'build', id: g.id, parked: parked.length });
    } else s.gateNear = { id: g.id, have: s.free + carried, need: g.need };
  }
}
function finishBuild(s) {
  s.open[s.build.id] = true;
  s.free += s.build.n;
  s.ev.push({ k: 'built', id: s.build.id });
  for (const id of s.build.parked || []) {
    const i = s.ground.findIndex((f) => f.id === id);
    if (i < 0) continue;
    const f = s.ground[i];
    const need = needOf(f.kind, s.up.strength);
    if (need > s.free) continue;
    s.free -= need;
    s.ground.splice(i, 1);
    s.squads.push({ id: f.id, kind: f.kind, need, x: f.x, z: f.z, yaw: 0 });
  }
  s.build = null;
}

// ── the red kingdom: battles, captures, raids ─────────
function startBattle(s, o) {
  s.battle = { t: 0, accR: 0, accO: 0, ours0: s.free, lostO: 0, lostR: 0, ...o };
  s.ev.push({ k: 'battle', kind: o.kind, nest: o.nest, x: o.x, z: o.z, red: o.red, ours: s.free });
  meet(s, 'rival');
}
function battles(s, dt) {
  const L = s.lead;
  for (const n of s.nests) if (!n.owned && (!s.battle || s.battle.nest !== n.id)) n.g = Math.min(n.garrison, n.g + dt * (n.garrison / 120));
  if (!s.battle && !s.build) {
    for (const n of s.nests)
      if (!n.owned && Math.hypot(L.x - n.x, L.z - n.z) < n.r && s.free > 0) {
        startBattle(s, { kind: 'nest', nest: n.id, x: n.x, z: n.z, red: Math.round(n.g), red0: Math.round(n.g), castle: !!n.castle });
        break;
      }
    for (const g of s.raids)
      if (!s.battle && Math.hypot(L.x - g.x, L.z - g.z) < 7 + Math.sqrt(s.free) && s.free > 0) {
        g.fighting = true;
        startBattle(s, { kind: 'raid', raid: g, x: g.x, z: g.z, red: g.n, red0: g.n });
      }
  }
  const b = s.battle;
  if (!b) return;
  b.t += dt;
  const n = b.kind === 'nest' ? s.nests.find((o) => o.id === b.nest) : null;
  const far = n ? Math.hypot(L.x - n.x, L.z - n.z) > n.r + 12 : Math.hypot(L.x - b.x, L.z - b.z) > 30;
  if (far) {
    if (n) n.g = b.red;
    if (b.raid) b.raid.fighting = false;
    s.battle = null;
    s.ev.push({ k: 'retreat' });
    return;
  }
  const P = s.free * powerOf(s.up.soldier);
  const Rk = b.castle ? 1.15 : 1;
  b.accR += BATTLE_K * P * dt;
  b.accO += BATTLE_K * b.red * Rk * dt * (0.8 + 0.2 * softK(s));
  const kr = Math.min(b.red, Math.floor(b.accR));
  b.accR -= kr;
  b.red -= kr;
  b.lostR += kr;
  const ko = Math.min(s.free, Math.floor(b.accO));
  b.accO -= ko;
  if (ko) {
    // most of our fallen are just knocked out; some do not come back
    for (let i = 0; i < ko; i++) {
      if (s.rand() < 0.3) s.dead++;
      else s.away.push({ x: b.x + (s.rand() - 0.5) * 8, z: b.z + (s.rand() - 0.5) * 8 + (n ? n.r * 0.3 : 0), t: 2.5 });
    }
    s.free -= ko;
    b.lostO += ko;
    s.stats.lost += ko;
  }
  if (kr || ko) s.ev.push({ k: 'clash', kr, ko, x: b.x, z: b.z });
  if (b.raid) {
    b.raid.n = b.red;
    b.x = b.raid.x;
    b.z = b.raid.z;
  }
  if (b.red <= 0) {
    s.battle = null;
    if (n) {
      n.owned = true;
      n.g = 0;
      const bonus = n.garrison * 2;
      s.grain += bonus;
      s.captures[n.id] = Math.round(s.played);
      s.ev.push({ k: 'capture', nest: n.id, x: n.x, z: n.z, bonus, castle: !!n.castle, lost: b.lostO });
    } else {
      const bonus = b.red0 * 4;
      s.grain += bonus;
      s.raids.splice(s.raids.indexOf(b.raid), 1);
      s.ev.push({ k: 'raidWon', x: b.x, z: b.z, bonus });
    }
  } else if (s.free < 1) {
    if (n) n.g = b.red;
    if (b.raid) b.raid.fighting = false;
    s.battle = null;
    L.stun = 1.2;
    s.ev.push({ k: 'defeat', x: b.x, z: b.z, red: b.red });
  }
}
function raids(s, dt) {
  const owned = ownedNests(s);
  const reds = s.nests.filter((n) => !n.owned);
  if ((s.raidT -= dt) <= 0 && reds.length && s.raids.length < 2) {
    s.raidT = 80 + s.rand() * 50;
    if (owned.length > 1 || s.played > 300) {
      let best = null,
        bd = 1e9;
      for (const r of reds)
        for (const o of owned) {
          const d = Math.hypot(r.x - o.x, r.z - o.z);
          if (d < bd) (bd = d), (best = [r, o]);
        }
      const [r, o] = best;
      const n = Math.max(6, Math.round(r.garrison * 0.3));
      s.raids.push({ x: r.x, z: r.z + r.mound + 2, n, n0: n, target: o.id, tx: o.x, tz: o.z, state: 'go', from: r.id, dir: 0 });
      s.ev.push({ k: 'raid', n, target: o.id, x: r.x, z: r.z });
    }
  }
  for (let i = s.raids.length - 1; i >= 0; i--) {
    const g = s.raids[i];
    if (g.fighting) continue;
    const home = s.nests.find((n) => n.id === g.from);
    let tx = g.tx,
      tz = g.tz;
    if (g.state === 'back') (tx = home.x), (tz = home.z);
    const dx = tx - g.x,
      dz = tz - g.z,
      dd = Math.hypot(dx, dz);
    if (dd < 4) {
      if (g.state === 'go') {
        const took = Math.min(s.grain, g.n * 3);
        s.grain -= took;
        g.state = 'back';
        s.ev.push({ k: 'raided', took, x: g.x, z: g.z, target: g.target });
      } else s.raids.splice(i, 1);
      continue;
    }
    g.x += (dx / dd) * 5.5 * dt;
    g.z += (dz / dd) * 5.5 * dt;
    g.dir = Math.atan2(dx, dz);
  }
}

// ── dangers ───────────────────────────────────────────
function meet(s, id) {
  if (s.met.has(id)) return;
  s.met.add(id);
  s.ev.push({ k: 'meet', id });
}
function knock(s, x, z, r, cause, opt = {}) {
  const L = s.lead;
  const keep = (1 - s.up.dodge * 0.15) * softK(s);
  let n = 0;
  const hit = [];
  for (let i = 0; i < s.free; i++) {
    const [ax, az] = linePos(s, i);
    if ((ax - x) ** 2 + (az - z) ** 2 < r * r) hit.push([ax, az]);
  }
  const k = Math.round(hit.length * keep);
  for (let i = 0; i < k; i++) s.away.push({ x: hit[i][0], z: hit[i][1], t: opt.stuck || 2.2 });
  s.free -= k;
  n += k;
  for (let i = s.squads.length - 1; i >= 0; i--) {
    const q = s.squads[i];
    const F = FOOD[q.kind];
    if (Math.hypot(q.x - x, q.z - z) > r + F.s / 2) continue;
    const kk = Math.round(q.need * 0.6 * keep);
    for (let j = 0; j < kk; j++) s.away.push({ x: q.x + (j % 5) - 2, z: q.z + Math.floor(j / 5) - 1, t: opt.stuck || 2.2 });
    n += kk;
    s.free += q.need - kk;
    s.squads.splice(i, 1);
    if ((cause === 'bird' || cause === 'bee') && F.need <= 12) s.ev.push({ k: 'snatch', kind: q.kind, x: q.x, z: q.z });
    else {
      const f = { id: s.nextId++, kind: q.kind, x: q.x, z: q.z, zone: zoneAt(q.z), dropped: true };
      s.ground.push(f);
      s.ev.push({ k: 'drop', kind: q.kind, x: q.x, z: q.z, id: f.id });
    }
  }
  if (Math.hypot(L.x - x, L.z - z) < r) L.stun = 0.8;
  s.stats.lost += n;
  if (n || opt.always) s.ev.push({ k: 'knock', cause, n, x, z, r });
  return n;
}
function targetPoint(s) {
  let best = null;
  for (const q of s.squads) if (!best || q.need > best.need) best = q;
  if (best) return [best.x, best.z];
  const [x, z] = linePos(s, Math.floor(s.free / 2));
  return [x, z];
}
function hazards(s, dt) {
  const L = s.lead,
    r = s.rand,
    zone = s.zone,
    night = nightK(s.t) > 0.5;
  const warnK = (1 + s.up.dodge * 0.12) * (s.played < 600 ? 1.2 : 1);
  // swooping: a sparrow by day (a bee in the flower bed); none at night or in the kitchen
  const b = s.bird;
  b.t -= dt;
  if (b.state === 'idle' && b.t <= 0) {
    if (night || s.battle || colonyOf(s) < 5 || zone === 5) b.t = 4;
    else {
      const bee = zone === 3;
      const [x, z] = targetPoint(s);
      const R = (bee ? 3.4 : 4.6) * (s.played < 600 ? 0.85 : 1);
      Object.assign(b, { state: 'warn', what: bee ? 'bee' : 'bird', t: 2.3 * warnK, dur: 2.3 * warnK, x: x + L.vx * 0.8, z: z + L.vz * 0.8, r: R });
      s.ev.push({ k: 'warn', what: b.what, x: b.x, z: b.z });
      meet(s, b.what);
    }
  } else if (b.state === 'warn' && b.t <= 0) {
    b.state = 'leave';
    b.t = 1.2;
    knock(s, b.x, b.z, b.r, b.what, { always: true });
  } else if (b.state === 'leave' && b.t <= 0) {
    b.state = 'idle';
    b.t = 15 + r() * 8 + (s.played < 600 ? 6 : 0);
  }
  // stomping: a human foot in the yard / kitchen by day; a dung beetle on the compost
  const f = s.foot;
  f.t -= dt;
  const footZone = (zone === 0 || zone === 5) && !night;
  if (f.state === 'idle' && f.t <= 0) {
    if (s.battle || !(footZone || zone === 4)) f.t = 3;
    else {
      const beetle = zone === 4;
      Object.assign(f, { state: 'warn', what: beetle ? 'beetle' : 'foot', t: 1.9 * warnK, dur: 1.9 * warnK, x: L.x + L.vx * 1.4 + (r() - 0.5) * 4, z: L.z + L.vz * 1.4 + (r() - 0.5) * 4, r: beetle ? 4.6 : 6.2 });
      s.ev.push({ k: 'warn', what: f.what, x: f.x, z: f.z });
      meet(s, f.what);
    }
  } else if (f.state === 'warn' && f.t <= 0) {
    f.state = 'lift';
    f.t = 1.0;
    knock(s, f.x, f.z, f.r, f.what, { always: true });
  } else if (f.state === 'lift' && f.t <= 0) {
    f.state = 'idle';
    f.t = 20 + r() * 10;
  }
  // sprinkler in the vegetable garden (by day)
  const S = SPRINKLER;
  const cyc = s.t % (S.on + S.off);
  s.sprOn = cyc < S.on && !night;
  s.sprA = s.t * S.spin;
  if (s.sprOn && Math.abs(L.z - S.z) < 60 && (s.sprTick = (s.sprTick || 0) + dt) > 0.25) {
    s.sprTick = 0;
    const hits = [];
    for (let i = 0; i < s.free; i++) {
      const [ax, az] = linePos(s, i);
      if (inJet(s, ax, az)) hits.push(i);
    }
    if (hits.length) {
      meet(s, 'sprinkler');
      const k = Math.round(hits.length * (1 - s.up.dodge * 0.15) * softK(s));
      for (let j = 0; j < k; j++) {
        const [ax, az] = linePos(s, hits[j]);
        s.away.push({ x: ax, z: az, t: 2 });
      }
      s.free -= k;
      s.stats.lost += k;
      if (k) s.ev.push({ k: 'knock', cause: 'water', n: k, x: L.x, z: L.z, r: 3 });
    }
    for (const q of [...s.squads]) if (inJet(s, q.x, q.z)) knock(s, q.x, q.z, 0.5, 'water');
  }
  // webs catch stragglers
  for (const w of WEBS) {
    if (Math.abs(L.z - w.z) > 50) continue;
    let k = 0;
    for (let i = s.free - 1; i >= 0; i--) {
      const [ax, az] = linePos(s, i);
      if ((ax - w.x) ** 2 + (az - w.z) ** 2 < w.r * w.r && s.rand() < 0.08 * softK(s)) {
        s.away.push({ x: ax, z: az, t: 5 });
        s.free--;
        k++;
      }
    }
    if (k) {
      s.stats.lost += k;
      meet(s, 'spider');
      s.ev.push({ k: 'knock', cause: 'web', n: k, x: w.x, z: w.z, r: w.r });
    }
  }
}
export function inJet(s, x, z) {
  if (!s.sprOn) return false;
  const S = SPRINKLER;
  const dx = x - S.x,
    dz = z - S.z,
    d = Math.hypot(dx, dz);
  if (d > S.r || d < 2) return false;
  const a = Math.atan2(dx, dz);
  for (const off of [0, Math.PI]) {
    const da = Math.atan2(Math.sin(a - s.sprA - off), Math.cos(a - s.sprA - off));
    if (Math.abs(da) < S.width / 2) return true;
  }
  return false;
}
function regroup(s) {
  const L = s.lead;
  let n = 0;
  for (let i = s.away.length - 1; i >= 0; i--) {
    const a = s.away[i];
    if (a.t <= 0.5 && Math.hypot(a.x - L.x, a.z - L.z) < 45) {
      s.away.splice(i, 1);
      s.free++;
      n++;
    }
  }
  s.regroupT = 8;
  s.ev.push({ k: 'regroup', n });
}
// buying while the world runs
export function buyLive(s, id) {
  const U = UPGRADES.find((u) => u.id === id);
  const L = s.up[id] || 0;
  const c = U.costs[L];
  if (c == null || s.grain < c) return false;
  s.grain -= c;
  s.up[id] = L + 1;
  if (id === 'cap') s.cap = capOf(s.up.cap);
  return true;
}
// share of the kingdom (by territory area) that flies your flag
export const territory = (s) => {
  let a = 0,
    t = 0;
  for (const n of s.nests) {
    t += n.r * n.r;
    if (n.owned) a += n.r * n.r;
  }
  return a / t;
};
