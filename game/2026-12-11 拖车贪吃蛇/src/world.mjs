// 拖车贪吃蛇 — pure rules (no DOM, no three): node runs them in tools/check.mjs.
// A toy town of 6 districts full of broken-down cars. Your tow truck hooks every car it
// brushes past onto a swinging chain; the longer the chain the bigger the payout at a
// garage arch — but the tail whips wide, snaps on lamp posts, and tangles if you drive
// into it. Repaired cars come back to life as town traffic; districts open as you deliver.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ── the cars you tow ───────────────────────────────────
// len/wid metres, w = weight (slows the truck), v = coins at the garage
export const KIND = {
  mini: { name: '小圆车', len: 3.0, wid: 1.9, w: 1.0, v: 10, col: '#ff8fa8' },
  taxi: { name: '出租车', len: 3.9, wid: 2.0, w: 1.2, v: 13, col: '#ffd23f' },
  van: { name: '面包车', len: 4.5, wid: 2.1, w: 1.6, v: 17, col: '#6fc3ff' },
  tractor: { name: '拖拉机', len: 3.6, wid: 2.1, w: 1.7, v: 19, col: '#ff5a4a' },
  bumper: { name: '碰碰车', len: 2.5, wid: 1.9, w: 0.7, v: 12, col: '#b98aff' },
  icecream: { name: '冰淇淋车', len: 4.7, wid: 2.2, w: 1.8, v: 23, col: '#ffb3d6' },
  bus: { name: '大巴', len: 7.2, wid: 2.5, w: 3.0, v: 34, col: '#ff9a3d' },
  fire: { name: '消防车', len: 6.4, wid: 2.4, w: 2.7, v: 38, col: '#ff4040' },
};
export const KINDS = Object.keys(KIND);
export const GAP = 1.35; // tow bar between bumpers
export const TRUCK = { len: 5.2, r: 1.45, hitch: 2.9 };

// ── districts ─────────────────────────────────────────
export const BOUND = { x0: -240, x1: 228, z0: -160, z1: 160 };
export const DISTRICTS = [
  { id: 'town', name: '小镇中心', x0: -80, x1: 80, z0: 0, z1: 160, need: 0, mix: { mini: 4, taxi: 3, van: 2, icecream: 0.6 }, n: 6 },
  { id: 'farm', name: '郊外农场', x0: -240, x1: -80, z0: 0, z1: 160, need: 10, mix: { tractor: 4, van: 2, mini: 2 }, n: 7 },
  { id: 'port', name: '港口', x0: 80, x1: 228, z0: 0, z1: 160, need: 24, mix: { bus: 3, van: 2, taxi: 2, mini: 1 }, n: 7 },
  { id: 'hill', name: '山路', x0: -80, x1: 80, z0: -160, z1: 0, need: 45, mix: { van: 2, mini: 2, fire: 2, taxi: 1 }, n: 7 },
  { id: 'park', name: '游乐园', x0: -240, x1: -80, z0: -160, z1: 0, need: 70, mix: { bumper: 5, icecream: 3, mini: 1 }, n: 8 },
  { id: 'hwy', name: '高速立交', x0: 80, x1: 228, z0: -160, z1: 0, need: 105, mix: { bus: 2, fire: 2, taxi: 3, van: 2 }, n: 8 },
];
export function districtAt(x, z) {
  const c = x < -80 ? 1 : x > 80 ? 2 : 0;
  if (z >= 0) return c;
  return [3, 4, 5][c];
}
// gates: where a road crosses a district border (kind decides the look)
export const GATES = [
  { id: 'g-farm', a: 0, b: 1, x: -80, z: 80, ax: 'x', kind: 'fence' },
  { id: 'g-port', a: 0, b: 2, x: 80, z: 80, ax: 'x', kind: 'bridge' },
  { id: 'g-hill', a: 0, b: 3, x: 0, z: 0, ax: 'z', kind: 'tunnel' },
  { id: 'g-park', a: 1, b: 4, x: -160, z: 0, ax: 'z', kind: 'arch' },
  { id: 'g-hwy', a: 2, b: 5, x: 160, z: 0, ax: 'z', kind: 'toll' },
  { id: 'g-hp', a: 3, b: 4, x: -80, z: -80, ax: 'x', kind: 'fence' },
  { id: 'g-hh', a: 3, b: 5, x: 80, z: -80, ax: 'x', kind: 'toll' },
];
export const GATE_HW = 8.5;
export const gateOpen = (s, g) => s.unl[g.a] && s.unl[g.b];

// ── roads (polylines) ─────────────────────────────────
// kind: city (kerbs + lamp posts), lane (country), hwy (wide, barriers), mtn (winding)
export const ROADS = [];
const road = (pts, w, kind, loop = false) => ROADS.push({ pts, w, kind, loop });
road([[-236, 80], [236 - 8, 80]], 14, 'city');
road([[-74, 30], [74, 30]], 13, 'city');
road([[-74, 130], [74, 130]], 13, 'city');
road([[-40, 6], [-40, 154]], 13, 'city');
road([[40, 6], [40, 154]], 13, 'city');
road([[0, 154], [0, -36]], 14, 'city');
road([[-160, 154], [-160, -154]], 13, 'lane');
road([[-234, 130], [-86, 130]], 11, 'lane');
road([[-234, 30], [-86, 30]], 11, 'lane');
road([[-226, 24], [-226, 136]], 11, 'lane');
road([[160, 154], [160, 6]], 14, 'city');
road([[160, -6], [160, -154]], 20, 'hwy');
road([[214, 10], [214, 150]], 12, 'city');
road([[86, 130], [222, 130]], 12, 'city');
road([[86, 30], [222, 30]], 12, 'city');
road([[-234, -80], [-44, -80]], 13, 'lane');
road([[44, -80], [86, -80]], 13, 'mtn');
road([[86, -80], [234 - 8, -80]], 20, 'hwy');
road([[-234, -130], [-86, -130]], 11, 'lane');
road([[-212, -154], [-212, -6]], 11, 'lane');
road([[86, -138], [222, -138]], 18, 'hwy');
// the roundabout in the middle of town
export const RB = { x: 0, z: 80, r: 15, island: 8.5 };
road(Array.from({ length: 24 }, (_, i) => [RB.x + Math.sin((i / 24) * TAU) * RB.r, RB.z + Math.cos((i / 24) * TAU) * RB.r]), 11, 'city', true);
// the mountain loop round the peak (a cliff on its north side)
export const PEAK = { x: 0, z: -84, r: 46 };
road(Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * TAU;
  const r = PEAK.r + 6 * Math.sin(a * 3 + 0.6);
  return [PEAK.x + Math.sin(a) * r, PEAK.z + Math.cos(a) * r];
}), 12, 'mtn', true);
// the highway interchange ring
export const RING = { x: 160, z: -80, r: 40 };
road(Array.from({ length: 32 }, (_, i) => [RING.x + Math.sin((i / 32) * TAU) * RING.r, RING.z + Math.cos((i / 32) * TAU) * RING.r]), 15, 'hwy', true);
for (const R of ROADS) {
  R.segs = [];
  const n = R.pts.length;
  for (let i = 0; i < (R.loop ? n : n - 1); i++) {
    const a = R.pts[i],
      b = R.pts[(i + 1) % n];
    R.segs.push([a[0], a[1], b[0], b[1]]);
  }
}
function segInfo(x, z, ax, az, bx, bz) {
  const vx = bx - ax,
    vz = bz - az;
  const L2 = vx * vx + vz * vz || 1;
  const u = clamp(((x - ax) * vx + (z - az) * vz) / L2, 0, 1);
  const px = ax + vx * u,
    pz = az + vz * u;
  return [Math.hypot(x - px, z - pz), u, px, pz];
}
// distance to the nearest road edge (< 0 = on the road)
export function roadD(x, z, skip = null) {
  let best = 1e9,
    br = null;
  for (const R of ROADS) {
    if (R === skip) continue;
    for (const [ax, az, bx, bz] of R.segs) {
      if (x < Math.min(ax, bx) - 40 || x > Math.max(ax, bx) + 40 || z < Math.min(az, bz) - 40 || z > Math.max(az, bz) + 40) continue;
      const d = segInfo(x, z, ax, az, bx, bz)[0] - R.w / 2;
      if (d < best) (best = d), (br = R);
    }
  }
  return [best, br];
}

// ── terrain height (view + chain bob; physics is flat 2D) ──
const sm = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const RIVER = { x0: 73, x1: 87, z0: -2, z1: 162 };
export function heightAt(x, z) {
  let y = 0;
  if (z < 4 && x > -84 && x < 84) {
    const d = Math.hypot(x - PEAK.x, z - PEAK.z);
    y += 10 * Math.exp(-(d * d) / (54 * 54)) * sm(4, -14, z);
  }
  // river channel between town and harbour
  if (z > RIVER.z0 && z < RIVER.z1) {
    const dx = Math.abs(x - 80);
    if (dx < 9) y -= 1.6 * sm(9, 5, dx);
  }
  // sea all round the island
  const out = Math.max(BOUND.x0 + 2 - x, x - BOUND.x1 - 2, BOUND.z0 + 2 - z, z - BOUND.z1 - 2);
  if (out > 0) y -= Math.min(2.4, out * 0.25);
  return y;
}
export const BRIDGE_Y = 0.25;
export function surfY(s, x, z) {
  const y = heightAt(x, z);
  if (Math.abs(x - 80) < 9 && Math.abs(z - 80) < 8) return Math.max(y, BRIDGE_Y);
  return y;
}

// ── garages (drive through the arch) ───────────────────
// ax = the road's direction through the arch
export const GARAGES = [
  { d: 0, x: 22, z: 130, ax: 'x', side: -1, name: '小镇修车厂' },
  { d: 1, x: -160, z: 108, ax: 'z', side: -1 },
  { d: 2, x: 160, z: 108, ax: 'z', side: 1 },
  { d: 3, x: 0, z: -20, ax: 'z', side: 1 },
  { d: 4, x: -190, z: -80, ax: 'x', side: -1 },
  { d: 5, x: 160, z: -24, ax: 'z', side: 1 },
];
for (const g of GARAGES) {
  // the shop sits beside the road on `side`; its door faces the road
  const across = g.side * 15;
  if (g.ax === 'x') (g.bx = g.x), (g.bz = g.z + across);
  else (g.bx = g.x + across), (g.bz = g.z);
}
export const ARCH_HW = 8.6;
export function inArch(g, x, z) {
  const al = g.ax === 'x' ? x - g.x : z - g.z,
    ac = g.ax === 'x' ? z - g.z : x - g.x;
  return Math.abs(al) < 2.6 && Math.abs(ac) < ARCH_HW;
}
export const GLV = [0, 12, 30, 65, 110, 170]; // garage level by cars delivered
export const garageLv = (n) => GLV.filter((v) => n >= v).length;
export const START = { x: -64, z: 130, yaw: Math.PI / 2 };

// ── static obstacles ──────────────────────────────────
// circles {c:1,x,z,r,k} and boxes {x0,z0,x1,z1,k}. k: what it is (lamp, hydrant, tree, rock,
// house, wall, gate, island…). soft props (cone, bin, pin) get knocked flying instead.
export const OBS = [];
export const PROP_K = {
  lamp: { r: 0.45, snap: true, down: 30 },
  hydrant: { r: 0.5, snap: true, down: 25 },
  rail: { r: 0.5, snap: true, down: 30 },
  fencepost: { r: 0.45, snap: true, down: 30 },
  cone: { r: 0.6, soft: true, coin: 2, down: 35 },
  bin: { r: 0.7, soft: true, coin: 3, down: 35 },
  bale: { r: 1.0, soft: true, coin: 3, down: 35 },
  crate: { r: 0.9, soft: true, coin: 3, down: 35 },
  pin: { r: 0.8, soft: true, coin: 5, down: 40 },
};
export const PROPS = []; // knockable: lamp/hydrant (snap you, then fall), cone/bin/pin (soft)
export const BUILDINGS = []; // for the view: {x,z,w,d,h,k,d:district,yaw}
export const DECOR = []; // non-solid scenery: {k,x,z,r?,s?}
export const SPOTS = []; // where broken cars appear: {x,z,yaw,d,tricky}
export const PARKING = []; // where repaired cars park: {x,z,yaw,d}
export const TRAFFIC_LOOPS = []; // closed polylines for town traffic, by district
const box = (x0, z0, x1, z1, k, extra) => OBS.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), k, ...extra });
const circ = (x, z, r, k, extra) => OBS.push({ c: 1, x, z, r, k, ...extra });
const R0 = rng(20261211);
const BORDER_K = new Set(['hedge', 'rock', 'river', 'garage']);
const nearGate = (x, z, r = 16) => GATES.some((g) => Math.hypot(x - g.x, z - g.z) < r);
const nearArch = (x, z, r = 14) => GARAGES.some((g) => Math.hypot(x - g.x, z - g.z) < r || Math.hypot(x - g.bx, z - g.bz) < 12);
// outer walls
box(BOUND.x0 - 20, BOUND.z0 - 20, BOUND.x0, BOUND.z1 + 20, 'edge');
box(BOUND.x1, BOUND.z0 - 20, BOUND.x1 + 20, BOUND.z1 + 20, 'edge');
box(BOUND.x0 - 20, BOUND.z0 - 20, BOUND.x1 + 20, BOUND.z0, 'edge');
box(BOUND.x0 - 20, BOUND.z1, BOUND.x1 + 20, BOUND.z1 + 20, 'edge');
// borders between districts, with a gap at each gate (closed by a barrier until it opens)
const BORDERS = [
  { ax: 'x', at: -80, a: 0, b: 160, k: 'hedge' },
  { ax: 'x', at: -80, a: -160, b: 0, k: 'hedge' },
  { ax: 'x', at: 80, a: 0, b: 160, k: 'river' },
  { ax: 'x', at: 80, a: -160, b: 0, k: 'rock' },
  { ax: 'z', at: 0, a: -240, b: -80, k: 'hedge' },
  { ax: 'z', at: 0, a: -80, b: 80, k: 'rock' },
  { ax: 'z', at: 0, a: 80, b: 228, k: 'rock' },
];
export const BORDER_LIST = BORDERS;
for (const B of BORDERS) {
  const hw = B.k === 'river' ? 7 : 3.2;
  const gaps = GATES.filter((g) => (B.ax === 'x' ? g.x === B.at && g.z > B.a && g.z < B.b : g.z === B.at && g.x > B.a && g.x < B.b)).map((g) => (B.ax === 'x' ? g.z : g.x));
  gaps.sort((p, q) => p - q);
  let from = B.a;
  for (const gp of [...gaps, null]) {
    const to = gp == null ? B.b : gp - GATE_HW;
    if (to > from) {
      if (B.ax === 'x') box(B.at - hw, from, B.at + hw, to, B.k);
      else box(from, B.at - hw, to, B.at + hw, B.k);
    }
    if (gp != null) from = gp + GATE_HW;
  }
}
GATES.forEach((g, i) => {
  // the barrier filling the gap; skipped by collision once the gate is open
  const hw = GATE_HW,
    t = 2.2;
  if (g.ax === 'x') box(g.x - t, g.z - hw, g.x + t, g.z + hw, 'gate', { gate: i });
  else box(g.x - hw, g.z - t, g.x + hw, g.z + t, 'gate', { gate: i });
});
// roundabout island (a fountain)
circ(RB.x, RB.z, RB.island, 'island');
// the peak inside the mountain loop: big rocks and pines (cars stay on the road)
circ(PEAK.x, PEAK.z, 30, 'peak');
// the ring's middle: a grassy clover with signs
circ(RING.x, RING.z, RING.r - 9.5, 'clover');

// lamp posts along city / highway roads, hydrants at some corners
function alongRoads() {
  for (const R of ROADS) {
    if (R.kind === 'mtn' || R.loop) continue;
    const step = R.kind === 'hwy' ? 24 : R.kind === 'lane' ? 24 : 21;
    for (const [ax, az, bx, bz] of R.segs) {
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L,
        uz = (bz - az) / L;
      for (let t = step * 0.5; t < L; t += step) {
        for (const sd of [-1, 1]) {
          const off = R.w / 2 + 1.6;
          const x = ax + ux * t - uz * off * sd,
            z = az + uz * t + ux * off * sd;
          if (roadD(x, z)[0] < 0.6 || nearGate(x, z) || nearArch(x, z)) continue;
          if (x < BOUND.x0 + 3 || x > BOUND.x1 - 3 || z < BOUND.z0 + 3 || z > BOUND.z1 - 3) continue;
          if (Math.abs(x - 80) < 10 && z > 0) continue;
          const k = R.kind === 'lane' ? 'fencepost' : R0() < 0.16 && R.kind === 'city' ? 'hydrant' : 'lamp';
          PROPS.push({ x, z, k, yaw: k === 'fencepost' ? Math.atan2(ux, uz) : Math.atan2(uz * sd, -ux * sd) });
        }
      }
    }
  }
  // the mountain loop: guard posts on the outer edge every 9 m
  const ML = ROADS.find((r) => r.kind === 'mtn' && r.loop);
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const rr = PEAK.r + 6 * Math.sin(a * 3 + 0.6) + ML.w / 2 + 1.4;
    const x = PEAK.x + Math.sin(a) * rr,
      z = PEAK.z + Math.cos(a) * rr;
    if (roadD(x, z)[0] < 0.6 || nearGate(x, z, 12) || nearArch(x, z)) continue;
    PROPS.push({ x, z, k: 'rail', yaw: a + Math.PI / 2 });
  }
}
alongRoads();
// soft knockables: cone slaloms, bins, giant bowling pins in the park
function cones(x, z, n, ang, k = 'cone') {
  for (let i = 0; i < n; i++) PROPS.push({ x: x + Math.sin(ang) * i * 2.6, z: z + Math.cos(ang) * i * 2.6, k, yaw: R0() * TAU });
}
function pins(x, z, k = 'pin') {
  // a bowling triangle, point toward +z
  let n = 0;
  for (let row = 0; row < 4; row++) for (let j = 0; j <= row; j++) PROPS.push({ x: x + (j - row / 2) * 2.4, z: z - row * 2.1, k, yaw: 0, n: n++ });
}
cones(-25, 55, 5, Math.PI / 2);
cones(25, 105, 5, Math.PI / 2);
cones(-60, 108, 4, 0, 'bin');
cones(58, 55, 4, 0, 'bin');
cones(-130, 55, 6, Math.PI / 2);
cones(-195, 105, 5, 0, 'bale');
cones(-130, 108, 4, Math.PI / 2, 'bale');
cones(120, 55, 6, Math.PI / 2, 'crate');
cones(190, 105, 5, Math.PI / 2, 'crate');
cones(20, -50, 4, 1.2);
pins(-120, -100);
pins(-185, -45);
pins(-130, -150 + 12);
cones(130, -110, 6, Math.PI / 2);
cones(205, -50, 6, 0);
cones(120, -20, 5, Math.PI / 2);
for (const p of PROPS) {
  const K = PROP_K[p.k];
  p.r = K.r;
  p.soft = !!K.soft;
}
// ── blocks & buildings ────────────────────────────────
function free(x, z, r) {
  if (roadD(x, z)[0] < r + 1.2) return false;
  for (const o of OBS) {
    if (o.k === 'edge' || o.k === 'gate') continue;
    if (o.c) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + r) return false;
    } else if (x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r) return false;
  }
  for (const p of PROPS) if (Math.hypot(x - p.x, z - p.z) < r + 1) return false;
  for (const p of PARKING) if (Math.hypot(x - p.x, z - p.z) < r + 2.5) return false;
  return true;
}
function building(x, z, w, d, h, k, dist, yaw = 0) {
  // w along x, d along z (yaw is 0 or ±π/2 only; footprints stay axis-aligned)
  if (!free(x, z, Math.min(w, d) / 2)) return false;
  for (const B of BUILDINGS) if (Math.abs(B.x - x) < (B.w + w) / 2 + 1.5 && Math.abs(B.z - z) < (B.d + d) / 2 + 1.5) return false;
  for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 2) if (roadD(x + (i * w) / 2, z + (j * d) / 2)[0] < 1.5) return false;
  if (nearArch(x, z, 10 + Math.max(w, d) / 2)) return false;
  // keep clear of borders and other boxes (no pockets you can get wedged in)
  if (x - w / 2 < BOUND.x0 + 6 || x + w / 2 > BOUND.x1 - 6 || z - d / 2 < BOUND.z0 + 6 || z + d / 2 > BOUND.z1 - 6) return false;
  for (const o of OBS) {
    if (o.k === 'edge') continue;
    const m = o.gate != null || BORDER_K.has(o.k) ? 7 : 3.5;
    if (o.c) {
      if (Math.hypot(o.x - clamp(o.x, x - w / 2, x + w / 2), o.z - clamp(o.z, z - d / 2, z + d / 2)) < o.r + m) return false;
    } else if (x + w / 2 > o.x0 - m && x - w / 2 < o.x1 + m && z + d / 2 > o.z0 - m && z - d / 2 < o.z1 + m) return false;
  }
  BUILDINGS.push({ x, z, w, d, h, k, d0: dist, yaw });
  box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, k);
  return true;
}
function fillRect(x0, z0, x1, z1, dist, kinds, tries = 60) {
  for (let t = 0; t < tries; t++) {
    const k = kinds[Math.floor(R0() * kinds.length)];
    const S = BKIND[k];
    const w = S.w[0] + R0() * (S.w[1] - S.w[0]),
      d = S.d[0] + R0() * (S.d[1] - S.d[0]);
    const x = x0 + w / 2 + R0() * Math.max(0, x1 - x0 - w),
      z = z0 + d / 2 + R0() * Math.max(0, z1 - z0 - d);
    const yaw = [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(R0() * 4)];
    building(x, z, w, d, S.h[0] + R0() * (S.h[1] - S.h[0]), k, dist, yaw);
  }
}
export const BKIND = {
  shop: { w: [9, 13], d: [8, 11], h: [5, 7] },
  house: { w: [7, 10], d: [7, 9], h: [5, 7] },
  tower: { w: [9, 12], d: [9, 12], h: [10, 15] },
  cafe: { w: [8, 10], d: [7, 9], h: [4.5, 5.5] },
  barn: { w: [11, 15], d: [9, 12], h: [7, 9] },
  silo: { w: [5, 6], d: [5, 6], h: [9, 12] },
  shed: { w: [6, 8], d: [5, 7], h: [3.5, 4.5] },
  warehouse: { w: [14, 20], d: [10, 14], h: [7, 9] },
  containers: { w: [12, 13], d: [5, 6], h: [5, 6] },
  crane: { w: [7, 8], d: [7, 8], h: [16, 18] },
  booth: { w: [6, 8], d: [5, 7], h: [4, 5] },
  tent: { w: [9, 12], d: [9, 12], h: [6, 8] },
  cabin: { w: [7, 9], d: [6, 8], h: [5, 6] },
  depot: { w: [12, 16], d: [10, 13], h: [6, 7] },
};
for (const g of GARAGES) {
  const w = g.ax === 'x' ? 20 : 14,
    d = g.ax === 'x' ? 14 : 20;
  g.w = w;
  g.dd = d;
  box(g.bx - w / 2, g.bz - d / 2, g.bx + w / 2, g.bz + d / 2, 'garage');
}
lots();
// a few landmarks first (fixed), then fill the blocks
const LANDMARK = [];
const mark = (k, x, z, r, extra) => {
  LANDMARK.push({ k, x, z, r, ...extra });
  circ(x, z, r, k);
};
mark('wheel', -120, -40, 9);
mark('carousel', -190, -30, 8);
mark('arena', -120, -112, 0.01); // the bumper-car arena: a low ring with openings (posts below)
mark('windmill', -205, 60, 5);
mark('lighthouse', 222, 150, 4.5);
mark('waterTower', -110, 140, 4);
mark('clock', -20, 108, 2.2);
export { LANDMARK };
// bumper arena wall: posts round a ring with 2 gaps
for (let i = 0; i < 40; i++) {
  const a = (i / 40) * TAU;
  if (Math.abs(angD(a, Math.PI / 2)) < 0.35 || Math.abs(angD(a, -Math.PI / 2)) < 0.35) continue;
  circ(-120 + Math.sin(a) * 17, -112 + Math.cos(a) * 17, 1.1, 'bumperwall');
}
// fields in the farm (decor, drivable dirt) and fences round them
const FIELDS = [
  [-218, 88, -190, 122],
  [-150, 90, -90, 122],
  [-218, 38, -170, 72],
  [-218, 138, -172, 156],
];
export { FIELDS };
fillRect(-76, 4, -46, 24, 0, ['shop', 'house', 'cafe']);
fillRect(-34, 4, -6, 24, 0, ['shop', 'cafe', 'tower']);
fillRect(6, 4, 34, 24, 0, ['tower', 'shop']);
fillRect(46, 4, 74, 24, 0, ['house', 'shop']);
fillRect(-76, 36, -46, 74, 0, ['tower', 'shop', 'house']);
fillRect(-34, 36, -8, 62, 0, ['cafe', 'shop']);
fillRect(10, 36, 34, 62, 0, ['shop', 'tower']);
fillRect(46, 36, 74, 74, 0, ['house', 'tower', 'shop']);
fillRect(-76, 86, -46, 124, 0, ['house', 'shop']);
fillRect(-34, 96, -8, 124, 0, ['cafe', 'house']);
fillRect(46, 86, 74, 124, 0, ['tower', 'shop', 'house']);
fillRect(-76, 136, -46, 156, 0, ['house', 'cafe']);
fillRect(-34, 136, -6, 156, 0, ['house', 'shop']);
fillRect(6, 136, 34, 156, 0, ['cafe', 'house']);
fillRect(46, 136, 74, 156, 0, ['shop', 'house']);
fillRect(-150, 4, -90, 24, 1, ['barn', 'silo', 'shed'], 30);
fillRect(-232, 4, -170, 24, 1, ['barn', 'shed', 'silo'], 30);
fillRect(-150, 38, -90, 72, 1, ['shed', 'silo', 'barn'], 20);
fillRect(92, 4, 152, 24, 2, ['warehouse', 'containers'], 40);
fillRect(168, 4, 206, 24, 2, ['containers', 'warehouse'], 40);
fillRect(92, 38, 152, 74, 2, ['depot', 'warehouse', 'containers'], 40);
fillRect(168, 38, 206, 74, 2, ['containers', 'crane'], 40);
fillRect(92, 86, 152, 124, 2, ['warehouse', 'containers', 'depot'], 40);
fillRect(168, 138, 206, 156, 2, ['containers', 'shed'], 30);
fillRect(92, 138, 152, 156, 2, ['shed', 'containers'], 30);
fillRect(-76, -156, -50, -8, 3, ['cabin'], 20);
fillRect(50, -156, 76, -8, 3, ['cabin'], 20);
fillRect(-232, -156, -220, -88, 4, ['booth'], 10);
fillRect(-205, -72, -168, -8, 4, ['booth', 'tent'], 20);
fillRect(-152, -72, -90, -8, 4, ['booth'], 20);
fillRect(-205, -122, -168, -88, 4, ['tent', 'booth'], 20);
fillRect(-152, -156, -90, -138, 4, ['booth', 'tent'], 20);
fillRect(92, -156, 150, -148, 5, ['shed'], 10);
// trees, rocks, pines (solid) and bushes/flowers (decor)
function sprinkle(dist, k, n, r, x0, z0, x1, z1, solid = true) {
  let made = 0;
  for (let t = 0; t < n * 12 && made < n; t++) {
    const x = x0 + R0() * (x1 - x0),
      z = z0 + R0() * (z1 - z0);
    if (districtAt(x, z) !== dist || !free(x, z, r + 0.6) || nearGate(x, z, 14) || nearArch(x, z)) continue;
    if (FIELDS.some(([a, b, c, d]) => x > a - 2 && x < c + 2 && z > b - 2 && z < d + 2)) continue;
    if (solid) circ(x, z, r, k, { s: 0.8 + R0() * 0.5 });
    else DECOR.push({ k, x, z, s: 0.7 + R0() * 0.6, yaw: R0() * TAU });
    made++;
  }
}
sprinkle(0, 'tree', 34, 1.3, -78, 2, 78, 158);
sprinkle(1, 'tree', 46, 1.4, -238, 2, -82, 158);
sprinkle(2, 'palm', 14, 1.1, 82, 2, 226, 158);
sprinkle(3, 'pine', 90, 1.4, -78, -158, 78, -4);
sprinkle(3, 'rock', 30, 2.2, -78, -158, 78, -4);
sprinkle(4, 'tree', 30, 1.3, -238, -158, -82, -4);
sprinkle(5, 'tree', 26, 1.3, 82, -158, 226, -4);
sprinkle(0, 'bush', 60, 1, -78, 2, 78, 158, false);
sprinkle(1, 'bush', 60, 1, -238, 2, -82, 158, false);
sprinkle(4, 'flowers', 70, 1, -238, -158, -82, -4, false);
sprinkle(3, 'bush', 40, 1, -78, -158, 78, -4, false);
sprinkle(5, 'bush', 40, 1, 82, -158, 226, -4, false);
sprinkle(2, 'bush', 30, 1, 82, 2, 226, 158, false);
// peak rocks/pines for the view (solid via the 'peak' circle)
for (let i = 0; i < 46; i++) {
  const a = R0() * TAU,
    d = Math.sqrt(R0()) * 27;
  DECOR.push({ k: R0() < 0.65 ? 'pine' : 'rock', x: PEAK.x + Math.sin(a) * d, z: PEAK.z + Math.cos(a) * d, s: 0.9 + R0() * 0.8, yaw: R0() * TAU });
}
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * TAU;
  DECOR.push({ k: 'bush', x: RING.x + Math.sin(a) * 22, z: RING.z + Math.cos(a) * 22, s: 1.2, yaw: a });
}
// ── broken-car spots: roadside, plus the tricky places ──
function spots() {
  for (let di = 0; di < 6; di++) {
    const D = DISTRICTS[di];
    let made = 0;
    for (let t = 0; t < 4000 && made < 34; t++) {
      const R = ROADS[Math.floor(R0() * ROADS.length)];
      const sg = R.segs[Math.floor(R0() * R.segs.length)];
      const u = R0();
      const x0 = sg[0] + (sg[2] - sg[0]) * u,
        z0 = sg[1] + (sg[3] - sg[1]) * u;
      if (districtAt(x0, z0) !== di) continue;
      const L = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]) || 1;
      const ux = (sg[2] - sg[0]) / L,
        uz = (sg[3] - sg[1]) / L;
      const sd = R0() < 0.5 ? -1 : 1;
      const off = R.w / 2 + 0.3;
      const x = x0 - uz * off * sd,
        z = z0 + ux * off * sd;
      if (nearGate(x, z, 18) || nearArch(x, z, 20) || Math.hypot(x - START.x, z - START.z) < 22) continue;
      if (x < BOUND.x0 + 9 || x > BOUND.x1 - 9 || z < BOUND.z0 + 9 || z > BOUND.z1 - 9) continue;
      if (SPOTS.some((p) => Math.hypot(p.x - x, p.z - z) < 11)) continue;
      if (!clearOf(x, z, 2.2)) continue;
      SPOTS.push({ x, z, yaw: Math.atan2(ux, uz) + (R0() < 0.3 ? 0.4 : 0), d: di, tricky: R.loop });
      made++;
    }
  }
  // tricky: the bumper arena, farm fields, the cliff side of the loop, the ring
  for (let i = 0; i < 5; i++) SPOTS.push({ x: -120 + (i - 2) * 5, z: -112 + ((i * 7) % 9) - 4, yaw: i * 1.3, d: 4, tricky: true });
  for (const [a, b, c, d] of FIELDS) SPOTS.push({ x: (a + c) / 2 + 8, z: (b + d) / 2, yaw: 0.4, d: 1, tricky: true });
}
function clearOf(x, z, r) {
  for (const o of OBS) {
    if (o.k === 'edge') continue;
    if (o.c) {
      if (Math.hypot(x - o.x, z - o.z) < o.r + r) return false;
    } else if (x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r) return false;
  }
  for (const p of PROPS) if (Math.hypot(x - p.x, z - p.z) < r + 1) return false;
  return true;
}
spots();
// parking lots (repaired cars settle here once traffic is full)
function lots() {
  const L = [
    [0, -60, 50, 0, 1, 8],
    [0, 60, 112, 0, 1, 6],
    [1, -120, 50, 0, 1, 6],
    [2, 120, 140, Math.PI / 2, 1, 8],
    [2, 186, 52, 0, 1, 6],
    [3, -30, -30, 0, 1, 5],
    [4, -150, -28, 0, 1, 7],
    [5, 120, -60, 0, 1, 6],
  ];
  for (const [d, x, z, yaw, , n] of L)
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * 3.6,
        pz = z;
      if (!clearOf(px, pz, 1.6) || roadD(px, pz)[0] < 1) continue;
      PARKING.push({ x: px, z: pz, yaw, d });
    }
}
// traffic loops: drive on the right, 3.2 m off the centre line
function loop(d, pts) {
  // pts clockwise rectangle corners; build a dense lane polyline offset to the right
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i],
      b = pts[(i + 1) % pts.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.ceil(L / 4));
    const ux = (b[0] - a[0]) / L,
      uz = (b[1] - a[1]) / L;
    for (let j = 0; j < n; j++) out.push([a[0] + ux * (L * j) / n - uz * -3.2, a[1] + uz * (L * j) / n + ux * -3.2]);
  }
  let len = 0;
  const cum = [0];
  for (let i = 0; i < out.length; i++) {
    const a = out[i],
      b = out[(i + 1) % out.length];
    len += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(len);
  }
  TRAFFIC_LOOPS.push({ d, pts: out, cum, len });
}
loop(0, [[-40, 30], [40, 30], [40, 130], [-40, 130]]);
loop(1, [[-160, 30], [-160, 130], [-226, 130], [-226, 30]]);
loop(2, [[160, 30], [214, 30], [214, 130], [160, 130]]);
loop(3, Array.from({ length: 18 }, (_, i) => {
  const a = -(i / 18) * TAU;
  const r = PEAK.r + 6 * Math.sin(a * 3 + 0.6);
  return [PEAK.x + Math.sin(a) * r, PEAK.z + Math.cos(a) * r];
}));
loop(4, [[-212, -130], [-212, -80], [-160, -80], [-160, -130]]);
loop(5, Array.from({ length: 16 }, (_, i) => {
  const a = -(i / 16) * TAU;
  return [RING.x + Math.sin(a) * RING.r, RING.z + Math.cos(a) * RING.r];
}));
export function loopAt(L, u) {
  u = ((u % L.len) + L.len) % L.len;
  let lo = 0,
    hi = L.cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (L.cum[m] <= u) lo = m;
    else hi = m;
  }
  const a = L.pts[lo % L.pts.length],
    b = L.pts[(lo + 1) % L.pts.length];
  const t = (u - L.cum[lo]) / Math.max(1e-6, L.cum[lo + 1] - L.cum[lo]);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
}

// ── spatial hash for obstacles and props ───────────────
const HC = 12;
const hkey = (i, j) => (i + 100) * 1000 + (j + 100);
const OGRID = new Map(),
  PGRID = new Map();
function hashIn(grid, idx, x0, z0, x1, z1) {
  for (let i = Math.floor(x0 / HC); i <= Math.floor(x1 / HC); i++)
    for (let j = Math.floor(z0 / HC); j <= Math.floor(z1 / HC); j++) {
      const k = hkey(i, j);
      let a = grid.get(k);
      if (!a) grid.set(k, (a = []));
      a.push(idx);
    }
}
OBS.forEach((o, i) => {
  if (o.k === 'edge') return;
  if (o.c) hashIn(OGRID, i, o.x - o.r, o.z - o.r, o.x + o.r, o.z + o.r);
  else hashIn(OGRID, i, o.x0, o.z0, o.x1, o.z1);
});
PROPS.forEach((p, i) => hashIn(PGRID, i, p.x - p.r, p.z - p.r, p.x + p.r, p.z + p.r));
const seen = new Uint32Array(Math.max(OBS.length, PROPS.length) + 8);
let stamp = 1;
function query(grid, x, z, r, out) {
  out.length = 0;
  stamp++;
  for (let i = Math.floor((x - r) / HC); i <= Math.floor((x + r) / HC); i++)
    for (let j = Math.floor((z - r) / HC); j <= Math.floor((z + r) / HC); j++) {
      const a = grid.get(hkey(i, j));
      if (!a) continue;
      for (const idx of a) if (seen[idx] !== stamp) (seen[idx] = stamp), out.push(idx);
    }
  return out;
}
const qo = [],
  qp = [];
// push a circle (x,z,r) out of solid things → [nx, nz, obstacle] or null
function contact(s, x, z, r, ignoreSoft = true) {
  let hit = null;
  // world edges
  if (x - r < BOUND.x0) hit = [1, 0, BOUND.x0 - (x - r), { k: 'edge' }];
  else if (x + r > BOUND.x1) hit = [-1, 0, x + r - BOUND.x1, { k: 'edge' }];
  if (z - r < BOUND.z0) hit = [0, 1, BOUND.z0 - (z - r), { k: 'edge' }];
  else if (z + r > BOUND.z1) hit = [0, -1, z + r - BOUND.z1, { k: 'edge' }];
  if (hit) return hit;
  query(OGRID, x, z, r + 2, qo);
  let best = null;
  for (const idx of qo) {
    const o = OBS[idx];
    if (o.gate != null && gateOpen(s, GATES[o.gate])) continue;
    let nx, nz, pen;
    if (o.c) {
      const dx = x - o.x,
        dz = z - o.z,
        d = Math.hypot(dx, dz);
      pen = o.r + r - d;
      if (pen <= 0) continue;
      nx = d > 1e-6 ? dx / d : 1;
      nz = d > 1e-6 ? dz / d : 0;
    } else {
      const cx = clamp(x, o.x0, o.x1),
        cz = clamp(z, o.z0, o.z1);
      const dx = x - cx,
        dz = z - cz,
        d = Math.hypot(dx, dz);
      if (d > 1e-6) {
        pen = r - d;
        if (pen <= 0) continue;
        nx = dx / d;
        nz = dz / d;
      } else {
        // centre inside the box: push out the short way
        const l = x - o.x0,
          rr = o.x1 - x,
          t = z - o.z0,
          b = o.z1 - z;
        const m = Math.min(l, rr, t, b);
        if (m === l) (nx = -1), (nz = 0);
        else if (m === rr) (nx = 1), (nz = 0);
        else if (m === t) (nx = 0), (nz = -1);
        else (nx = 0), (nz = 1);
        pen = m + r;
      }
    }
    if (!best || pen > best[2]) best = [nx, nz, pen, o];
  }
  if (!ignoreSoft) return best;
  // hard props (lamps, hydrants, rails, fence posts) that are still standing
  query(PGRID, x, z, r + 1.5, qp);
  for (const idx of qp) {
    const p = PROPS[idx];
    if (s.props[idx] > 0) continue;
    const dx = x - p.x,
      dz = z - p.z,
      d = Math.hypot(dx, dz);
    const pen = p.r + r - d;
    if (pen <= 0) continue;
    if (p.soft) continue;
    if (!best || pen > best[2]) best = [d > 1e-6 ? dx / d : 1, d > 1e-6 ? dz / d : 0, pen, p, idx];
  }
  return best;
}


// ── upgrades & looks ──────────────────────────────────
export const UPGRADES = [
  { id: 'winch', name: '绞盘', costs: [40, 100, 200, 380, 650, 1000, 1500] },
  { id: 'engine', name: '引擎', costs: [80, 220, 480, 900] },
  { id: 'stab', name: '稳定器', costs: [70, 200, 450, 850] },
  { id: 'magnet', name: '磁力钩', costs: [60, 180, 420, 800] },
];
export const CAP = [4, 6, 8, 10, 12, 14, 16, 18];
export const SPEED = [11, 12.6, 14.2, 15.8, 17.4];
export const GRIP = [3.0, 3.8, 4.7, 5.8, 7.0];
export const SNAPV = [13.5, 14.6, 15.8, 17, 18.4];
export const MAGNET = [2.6, 3.4, 4.3, 5.4, 6.6];
export const PAINTS = [
  { id: 'sun', name: '向日葵', body: '#ffc83a', trim: '#ff6a3d', cost: 0 },
  { id: 'mint', name: '薄荷', body: '#4fd1a8', trim: '#ffffff', cost: 150 },
  { id: 'cherry', name: '樱桃', body: '#ff5a6a', trim: '#ffe08a', cost: 300 },
  { id: 'sky', name: '晴空', body: '#56a8ff', trim: '#ffd23f', cost: 500 },
  { id: 'grape', name: '葡萄', body: '#a77aff', trim: '#7fffd4', cost: 800 },
  { id: 'night', name: '夜跑', body: '#2c3446', trim: '#ff4fd8', cost: 1200 },
];
export const DRIVERS = [
  { id: 'dog', name: '小柴', cost: 0 },
  { id: 'cat', name: '橘猫', cost: 200 },
  { id: 'panda', name: '熊猫', cost: 450 },
  { id: 'frog', name: '青蛙', cost: 700 },
];
export const HORNS = [
  { id: 'toot', name: '嘟嘟', cost: 0 },
  { id: 'duck', name: '小黄鸭', cost: 150 },
  { id: 'tuba', name: '大号', cost: 350 },
];
export const capOf = (s) => CAP[s.up.winch];
// payout multiplier for a chain of n cars
export const multOf = (n) => 1 + 0.15 * Math.max(0, Math.min(n, 5) - 1) + 0.2 * Math.max(0, n - 5);
export const CONVOY = 6; // "车队!" bonus from this many cars
export function chainW(s) {
  let w = 0;
  for (const L of s.chain) w += KIND[L.k].w;
  return w;
}

// ── state ─────────────────────────────────────────────
export function newSave() {
  return { v: 1, coins: 0, earned: 0, delivered: 0, up: { winch: 0, engine: 0, stab: 0, magnet: 0 }, paint: 'sun', paints: ['sun'], driver: 'dog', drivers: ['dog'], horn: 'toot', horns: ['toot'], town: [], chain: [], truck: null, played: 0, trips: 0, snaps: 0, tangles: 0, best: 0, unl: [1] };
}
export function create(save = newSave(), seed = 11) {
  const sv = { ...newSave(), ...save };
  const tr = sv.truck || START;
  const s = {
    t: 0,
    rs: seed >>> 0,
    truck: { x: tr.x, z: tr.z, yaw: tr.yaw, vx: 0, vz: 0, v: 0, yr: 0, drift: 0, driftT: 0, boost: 0, stun: 0, spin: 0, inv: 0, bump: 0 },
    chain: [],
    cars: [], // broken cars lying about: {id,k,x,z,yaw,vx,vz,spin,cool,spot}
    nid: 1,
    coins: sv.coins,
    earned: sv.earned,
    delivered: sv.delivered,
    up: { ...newSave().up, ...sv.up },
    paint: sv.paint,
    paints: [...sv.paints],
    driver: sv.driver,
    drivers: [...sv.drivers],
    horn: sv.horn,
    horns: [...sv.horns],
    town: [...sv.town],
    unl: DISTRICTS.map((D, i) => i === 0 || !!(sv.unl || [])[i] || sv.delivered >= D.need),
    props: new Float32Array(PROPS.length), // > 0: knocked down for that many seconds
    deliv: null,
    traffic: [],
    rain: { on: false, t: 140, k: 0 },
    spawnT: DISTRICTS.map(() => 2),
    zone: 0,
    ev: [],
    played: sv.played || 0,
    trips: sv.trips || 0,
    snaps: sv.snaps || 0,
    tangles: sv.tangles || 0,
    best: sv.best || 0,
    fullT: 0,
    knockT: 0,
    knockN: 0,
    lvl: garageLv(sv.delivered),
  };
  const T = s.truck;
  const restoringStarterCars = sv.delivered === 0 && Array.isArray(sv.starterCars);
  if (sv.delivered === 0) {
    if (restoringStarterCars) {
      for (const c of sv.starterCars) {
        if (!KIND[c.k] || !Number.isFinite(c.x) || !Number.isFinite(c.z)) continue;
        const car = addCar(s, c.k, c.x, c.z, c.yaw, c.spot);
        Object.assign(car, { vx: c.vx, vz: c.vz, spin: c.spin, cool: c.cool, lost: c.lost, age: c.age });
      }
    } else {
      // v0.1 only saved the hooked kinds. Restore the uncollected starter cars.
      const hooked = [...(sv.chain || [])];
      for (const [k, x, z, yaw] of [['mini', -50, 131.8, 1.75], ['taxi', -30, 128.4, 1.4], ['van', -10, 131.5, 1.7]]) {
        const i = hooked.indexOf(k);
        if (i < 0) addCar(s, k, x, z, yaw, -1);
        else hooked.splice(i, 1);
      }
    }
  }
  // the saved chain comes back hooked up in a line behind the truck
  let ax = T.x - Math.sin(T.yaw) * TRUCK.hitch,
    az = T.z - Math.cos(T.yaw) * TRUCK.hitch;
  for (const k of sv.chain || []) {
    if (!KIND[k]) continue;
    const L = link(k, ax - Math.sin(T.yaw) * (GAP + KIND[k].len / 2), az - Math.cos(T.yaw) * (GAP + KIND[k].len / 2), T.yaw);
    L.id = s.nid++;
    s.chain.push(L);
    ax = L.x - Math.sin(T.yaw) * (KIND[k].len / 2);
    az = L.z - Math.cos(T.yaw) * (KIND[k].len / 2);
  }
  syncTraffic(s);
  if (!restoringStarterCars) {
    for (let i = 0; i < 6; i++) if (s.unl[i]) fillDistrict(s, i, true);
  }
  s.zone = districtAt(T.x, T.z);
  return s;
}
export function toSave(s, prev = {}) {
  const T = s.truck;
  // Cars handed in belong to this trip even while their reward animation is running.
  // Store only the unpaid remainder on top of the live balance, including the convoy bonus.
  const job = s.deliv;
  const remaining = job ? job.list.slice(job.i).map(car => car.k) : [];
  const unpaid = remaining.reduce((sum, k) => sum + repairValue(k, job.mult), 0);
  const payout = unpaid + (job ? convoyBonus(job.n, job.total + unpaid) : 0);
  const delivered = s.delivered + remaining.length;
  const starterCars = delivered === 0 ? s.cars.map(({ k, x, z, yaw, spot, vx, vz, spin, cool, lost, age }) =>
    ({ k, x, z, yaw, spot, vx, vz, spin, cool, lost, age })) : undefined;
  return {
    ...prev,
    v: 1,
    coins: s.coins + payout,
    earned: s.earned + payout,
    delivered,
    up: { ...s.up },
    paint: s.paint,
    paints: [...s.paints],
    driver: s.driver,
    drivers: [...s.drivers],
    horn: s.horn,
    horns: [...s.horns],
    town: s.town.concat(remaining).slice(-400),
    chain: s.chain.map(car => car.k),
    starterCars,
    truck: { x: +T.x.toFixed(2), z: +T.z.toFixed(2), yaw: +T.yaw.toFixed(3) },
    played: Math.round(s.played),
    trips: s.trips,
    snaps: s.snaps,
    tangles: s.tangles,
    best: s.best,
    unl: DISTRICTS.map((district, i) => Number(s.unl[i] || delivered >= district.need)),
  };
}
const rnd = (s) => {
  s.rs = (s.rs + 0x6d2b79f5) >>> 0;
  let t = s.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function link(k, x, z, yaw) {
  return { k, x, z, yaw, vx: 0, vz: 0, svx: 0, svz: 0, pull: 1, inv: 0, id: 0, ax: 0, az: 0, touch: false };
}
function addCar(s, k, x, z, yaw, spot) {
  const c = { id: s.nid++, k, x, z, yaw, vx: 0, vz: 0, spin: 0, cool: 0, spot, age: 0 };
  s.cars.push(c);
  return c;
}
function pickKind(s, mix) {
  let t = 0;
  for (const k in mix) t += mix[k];
  let u = rnd(s) * t;
  for (const k in mix) if ((u -= mix[k]) <= 0) return k;
  return 'mini';
}
// keep each open district stocked with broken cars (new ones break down out of sight)
function fillDistrict(s, di, instant = false) {
  const D = DISTRICTS[di];
  const T = s.truck;
  let have = 0;
  for (const c of s.cars) if (districtAt(c.x, c.z) === di) have++;
  const free = SPOTS.filter((p, i) => p.d === di && !s.cars.some((c) => c.spot === i || Math.hypot(c.x - p.x, c.z - p.z) < 8) && Math.hypot(p.x - T.x, p.z - T.z) > (instant ? 14 : 30) && !s.chain.some((L) => Math.hypot(L.x - p.x, L.z - p.z) < 10));
  let made = 0;
  while (have < D.n && free.length && (instant || made < 1)) {
    const j = Math.floor(rnd(s) * free.length);
    const p = free.splice(j, 1)[0];
    const c = addCar(s, pickKind(s, D.mix), p.x, p.z, p.yaw, SPOTS.indexOf(p));
    if (!instant) s.ev.push({ k: 'breakdown', id: c.id, x: c.x, z: c.z });
    have++;
    made++;
  }
}
// repaired cars: the first ones drive round the town, the rest park
export const TRAFFIC_MAX = 26;
function syncTraffic(s) {
  const want = Math.min(TRAFFIC_MAX, s.town.length);
  let li = 0;
  while (s.traffic.length < want) {
    const i = s.traffic.length;
    const open = TRAFFIC_LOOPS.filter((L) => s.unl[L.d]);
    const L = open[(i * 7 + li++) % open.length];
    s.traffic.push({ id: i, k: s.town[i], loop: TRAFFIC_LOOPS.indexOf(L), u: (i * 37.7) % L.len, v: 5.5 + (i % 3) * 0.7, x: 0, z: 0, yaw: 0, wait: 0, cur: 0, col: i });
  }
  for (const c of s.traffic) placeTraffic(c);
}
function placeTraffic(c) {
  const [x, z, yaw] = loopAt(TRAFFIC_LOOPS[c.loop], c.u);
  c.x = x;
  c.z = z;
  c.yaw = yaw;
}
export function parkedList(s) {
  // repaired cars beyond the traffic cap, parked in open districts' lots
  const out = [];
  const lots = PARKING.filter((p) => s.unl[p.d]);
  for (let i = TRAFFIC_MAX; i < s.town.length && out.length < lots.length; i++) out.push({ k: s.town[i], ...lots[out.length], col: i });
  return out;
}

// ── step ──────────────────────────────────────────────
// inp: { x, z } world-space wish (length = throttle ≤ 1), honk
export function step(s, dt, inp = {}) {
  const n = Math.ceil(dt / (1 / 60) - 1e-6);
  const h = dt / n;
  for (let i = 0; i < n; i++) sub(s, h, inp, i === 0);
  return s;
}
function sub(s, dt, inp, first) {
  s.t += dt;
  s.played += dt;
  const T = s.truck;
  const rain = s.rain.k;
  const cw = chainW(s);
  const heavy = clamp(cw / 22, 0, 1);
  const fx = Math.sin(T.yaw),
    fz = Math.cos(T.yaw);
  // ── truck ──
  const ix = inp.x || 0,
    iz = inp.z || 0;
  const m = T.stun > 0 ? 0 : Math.min(1, Math.hypot(ix, iz));
  let vf = T.vx * fx + T.vz * fz,
    vl = T.vx * fz - T.vz * fx; // lateral (right +)
  const vmax = SPEED[s.up.engine] * (1 - 0.22 * heavy) * (T.boost > 0 ? 1.22 : 1);
  const acc = (9.5 + s.up.engine * 1.2) * (1 - 0.45 * heavy);
  let want = 0,
    d = 0;
  if (m > 0.12) {
    const ty = Math.atan2(ix, iz);
    d = angD(ty, T.yaw);
    const sp = Math.abs(vf);
    // turning circle grows with the weight behind you
    const Rmin = 4.6 + 0.32 * cw;
    let tr = Math.min(2.9, Math.max(1.0, sp / Rmin)) * (0.55 + 0.45 * Math.min(1, sp / 4 + 0.2));
    // drifting: a hard turn at speed lets the tail out; hold it for a boost
    if (!T.drift && Math.abs(d) > 1.05 && sp > 8.5) {
      T.drift = Math.sign(d);
      T.driftT = 0;
      s.ev.push({ k: 'drift' });
    }
    if (T.drift) tr *= 1.45;
    // stick pulled right back while (nearly) stopped: reverse out, tail first
    if (Math.abs(d) > 2.3 && vf < 2.5) T.rev = Math.min(1, (T.rev || 0) + dt * 3);
    else if (Math.abs(d) < 1.6 || vf > 3) T.rev = 0;
    if (T.rev > 0.5) {
      const dr = angD(ty + Math.PI, T.yaw);
      T.yaw += clamp(dr, -1.6 * dt, 1.6 * dt);
      want = -4.5 * m;
    } else {
      T.yaw += clamp(d, -tr * dt, tr * dt);
      want = vmax * m * clamp(Math.cos(d) * 0.75 + 0.4, 0.32, 1);
    }
  }
  if (T.drift) {
    T.driftT += dt;
    if (Math.abs(d) < 0.3 || Math.abs(vf) < 5 || m < 0.12) {
      if (T.driftT > 0.55) {
        T.boost = 0.7 + Math.min(0.6, T.driftT * 0.3);
        s.ev.push({ k: 'boost', t: T.driftT });
      }
      T.drift = 0;
    }
  }
  if (T.boost > 0) T.boost -= dt;
  if (want > vf) vf = Math.min(want, vf + acc * dt);
  else vf = Math.max(want, vf - (m > 0.12 ? acc * 1.3 : 13) * dt);
  if (m <= 0.12) T.rev = 0;
  const grip = (T.drift ? 2.2 : 9) * (1 - rain * 0.35);
  vl *= Math.exp(-grip * dt);
  const nfx = Math.sin(T.yaw),
    nfz = Math.cos(T.yaw);
  T.vx = nfx * vf + nfz * vl;
  T.vz = nfz * vf - nfx * vl;
  T.yr += ((angD(T.yaw, Math.atan2(fx, fz)) / dt) - T.yr) * Math.min(1, dt * 10);
  if (T.stun > 0) {
    T.stun -= dt;
    T.spin += dt * 14 * Math.max(0, T.stun);
    T.vx *= Math.exp(-dt * 3);
    T.vz *= Math.exp(-dt * 3);
  }
  T.x += T.vx * dt;
  T.z += T.vz * dt;
  // collide (two circles: nose and tail)
  T.bump -= dt;
  for (const off of [1.3, -1.3]) {
    const cx = T.x + nfx * off,
      cz = T.z + nfz * off;
    const c = contact(s, cx, cz, TRUCK.r, true);
    if (!c) continue;
    const [nx, nz, pen, o, pidx] = c;
    const vn = T.vx * nx + T.vz * nz;
    // a lamp post hit by the truck itself just falls over (no harm)
    if (pidx != null && PROPS[pidx]) knock(s, pidx, T.vx, T.vz, 'truck');
    else {
      T.x += nx * pen;
      T.z += nz * pen;
      if (vn < 0) {
        T.vx -= nx * vn * 1.25;
        T.vz -= nz * vn * 1.25;
        if (-vn > 4 && T.bump <= 0) {
          T.bump = 0.4;
          s.ev.push({ k: 'bump', x: cx - nx * TRUCK.r, z: cz - nz * TRUCK.r, v: -vn, what: o.k });
        }
      }
    }
  }
  T.v = Math.hypot(T.vx, T.vz);
  // soft props under the truck
  softProps(s, T.x + nfx * 1.5, T.z + nfz * 1.5, 2.0, T.vx, T.vz, -1);
  // traffic vs truck
  for (const c of s.traffic) {
    const dx = T.x - c.x,
      dz = T.z - c.z,
      dd = Math.hypot(dx, dz);
    const rr = TRUCK.r + 1.4 + KIND[c.k].len * 0.25;
    if (dd < rr && dd > 1e-6) {
      T.x += (dx / dd) * (rr - dd);
      T.z += (dz / dd) * (rr - dd);
      const vn = (T.vx * dx + T.vz * dz) / dd;
      if (vn < 0) (T.vx -= (dx / dd) * vn * 1.3), (T.vz -= (dz / dd) * vn * 1.3);
      if (T.bump <= 0 && -vn > 2.5) {
        T.bump = 0.6;
        s.ev.push({ k: 'honked', id: c.id, x: c.x, z: c.z });
      }
    }
  }
  chainStep(s, dt, rain);
  carsStep(s, dt);
  hook(s);
  tangle(s, dt);
  trafficStep(s, dt);
  // ── garages ──
  if (!s.deliv && s.chain.length && T.stun <= 0)
    for (let gi = 0; gi < GARAGES.length; gi++) {
      const g = GARAGES[gi];
      if (!s.unl[g.d] || !inArch(g, T.x, T.z)) continue;
      startDeliver(s, gi);
      break;
    }
  if (s.deliv) deliverStep(s, dt);
  // ── props come back ──
  for (let i = 0; i < s.props.length; i++)
    if (s.props[i] > 0) {
      s.props[i] -= dt;
      if (s.props[i] <= 0) {
        // wait until nothing sits on it
        const p = PROPS[i];
        if (Math.hypot(T.x - p.x, T.z - p.z) < 4 || s.chain.some((L) => Math.hypot(L.x - p.x, L.z - p.z) < 3)) s.props[i] = 1;
        else s.ev.push({ k: 'propBack', i });
      }
    }
  s.knockT -= dt;
  if (s.knockT <= 0 && s.knockN) {
    if (s.knockN >= 4) s.ev.push({ k: 'strike', n: s.knockN, x: s.knockX, z: s.knockZ });
    s.knockN = 0;
  }
  // ── broken cars keep appearing ──
  for (let di = 0; di < 6; di++) {
    if (!s.unl[di]) continue;
    if ((s.spawnT[di] -= dt) <= 0) {
      s.spawnT[di] = 5 + rnd(s) * 4;
      fillDistrict(s, di);
    }
  }
  const zi = districtAt(T.x, T.z);
  if (zi !== s.zone) {
    s.zone = zi;
    s.ev.push({ k: 'zone', i: zi });
  }
  if (inp.honk && first) honk(s);
  weather(s, dt);
}

// the chain: each car is a point pulled by a tow bar behind the one in front. Tyres grip
// sideways (less in the rain, more with the stabiliser); what is left over is the whip.
function chainStep(s, dt, rain) {
  const T = s.truck;
  const fx = Math.sin(T.yaw),
    fz = Math.cos(T.yaw);
  let ax = T.x - fx * TRUCK.hitch,
    az = T.z - fz * TRUCK.hitch;
  let avx = T.vx,
    avz = T.vz;
  let bkx = -fx,
    bkz = -fz; // "backwards" for the next link
  const grip = GRIP[s.up.stab] * (1 - rain * 0.45);
  const snapV = SNAPV[s.up.stab];
  let snapAt = -1,
    snapInfo = null;
  for (let i = 0; i < s.chain.length; i++) {
    const L = s.chain[i];
    const K = KIND[L.k];
    const ox = L.x,
      oz = L.z;
    // tyre grip: kill sideways motion relative to the car's heading
    const hx = Math.sin(L.yaw),
      hz = Math.cos(L.yaw);
    const al = L.vx * hx + L.vz * hz;
    let lx = L.vx - hx * al,
      lz = L.vz - hz * al;
    // the tail slides more than the head: long chains whip wide
    const kk = Math.exp(-grip * Math.max(0.5, 1 - 0.03 * i) * dt);
    L.vx = hx * al * Math.exp(-0.25 * dt) + lx * kk;
    L.vz = hz * al * Math.exp(-0.25 * dt) + lz * kk;
    // how long this car has been swinging sideways (a fresh whip gets a short grace)
    if (Math.hypot(lx, lz) > 3) L.whip = (L.whip || 0) + dt;
    else L.whip = 0;
    L.x += L.vx * dt;
    L.z += L.vz * dt;
    // the tow bar: exact length from the anchor to this car's centre
    const D = GAP + K.len / 2;
    let dx = L.x - ax,
      dz = L.z - az,
      dd = Math.hypot(dx, dz) || 1e-6;
    // jackknife limit: the bar never folds more than ~110° (no accordion)
    {
      const c = (dx * bkx + dz * bkz) / dd;
      if (c < -0.34) {
        dx -= bkx * (c + 0.34) * dd;
        dz -= bkz * (c + 0.34) * dd;
        dd = Math.hypot(dx, dz) || 1e-6;
      }
    }
    const tx = ax + (dx / dd) * D,
      tz = az + (dz / dd) * D;
    if (L.pull < 1) {
      // a fresh hook: yanked in over a moment (hops in the view), then it rolls along
      L.pull = Math.min(1, L.pull + dt / L.pullT);
      const k = 0.08 + L.pull * L.pull * 0.9;
      // land straight behind the car in front
      const px = ax + bkx * D,
        pz = az + bkz * D;
      L.x += (px - L.x) * k;
      L.z += (pz - L.z) * k;
      L.vx = L.svx = avx;
      L.vz = L.svz = avz;
      L.yaw = L.pull > 0.7 ? Math.atan2(-bkx, -bkz) : Math.atan2(ax - L.x, az - L.z);
      const rx0 = L.x - Math.sin(L.yaw) * (K.len / 2),
        rz0 = L.z - Math.cos(L.yaw) * (K.len / 2);
      L.ax = ax;
      L.az = az;
      ax = rx0;
      az = rz0;
      bkx = -Math.sin(L.yaw);
      bkz = -Math.cos(L.yaw);
      continue;
    } else {
      L.x = tx;
      L.z = tz;
    }
    L.vx = (L.x - ox) / dt;
    L.vz = (L.z - oz) / dt;
    const vcap = 1.5 * SPEED[s.up.engine] + 4,
      vv = Math.hypot(L.vx, L.vz);
    if (vv > vcap) (L.vx *= vcap / vv), (L.vz *= vcap / vv);
    // a smoothed velocity measures impacts (single-frame jolts don't count)
    L.svx += (L.vx - L.svx) * Math.min(1, dt * 14);
    L.svz += (L.vz - L.svz) * Math.min(1, dt * 14);
    L.yaw = Math.atan2(ax - L.x, az - L.z);
    L.inv -= dt;
    // collisions: soft things get knocked, hard things push — or snap the bar
    const nh = [Math.sin(L.yaw), Math.cos(L.yaw)];
    const pts = K.len > 4.2 ? [K.len / 2 - 1.1, 0, -K.len / 2 + 1.1] : [0];
    const rr = K.wid / 2 + 0.05;
    let touch = false;
    for (const off of pts) {
      const cx = L.x + nh[0] * off,
        cz = L.z + nh[1] * off;
      softProps(s, cx, cz, rr + 0.3, L.vx, L.vz, i);
      const c = contact(s, cx, cz, rr, true);
      if (c) {
        const [nx, nz, pen, o, pidx] = c;
        const vn = -(L.svx * nx + L.svz * nz);
        // posts snap the bar on a fresh hit; walls only on a really hard slam
        const lim = pidx != null || o.k === 'tree' || o.k === 'rock' || o.k === 'pine' || o.k === 'palm' || o.k === 'island' || o.k === 'bumperwall' ? snapV : snapV * 1.3;
        if (!L.touch && vn > lim && (L.whip > 0.4 || vn > lim * 1.35) && L.inv <= 0 && L.pull >= 1 && snapAt < 0) {
          snapAt = i;
          snapInfo = { x: cx - nx * rr, z: cz - nz * rr, what: o.k, pidx, v: vn };
        }
        L.x += nx * pen;
        L.z += nz * pen;
        if (vn > 0) (L.vx += nx * vn * 1.1), (L.vz += nz * vn * 1.1);
        if (pidx != null && vn > 3) knock(s, pidx, L.vx, L.vz, i);
        touch = true;
        if (vn > 3 && s.t > (L.scrT || 0)) {
          L.scrT = s.t + 0.35;
          s.ev.push({ k: 'scrape', x: cx - nx * rr, z: cz - nz * rr, v: vn });
        }
      }
      // traffic
      for (const tc of s.traffic) {
        const ddx = cx - tc.x,
          ddz = cz - tc.z,
          d2 = Math.hypot(ddx, ddz);
        const r2 = rr + 1.3;
        if (d2 < r2 && d2 > 1e-6) {
          const nx = ddx / d2,
            nz = ddz / d2;
          const tvx = Math.sin(tc.yaw) * tc.cur,
            tvz = Math.cos(tc.yaw) * tc.cur;
          const vn = -((L.svx - tvx) * nx + (L.svz - tvz) * nz);
          if (!L.touch && vn > snapV * 0.9 && (L.whip > 0.4 || vn > snapV * 1.2) && L.inv <= 0 && L.pull >= 1 && snapAt < 0) {
            snapAt = i;
            snapInfo = { x: tc.x + nx * 1.3, z: tc.z + nz * 1.3, what: 'car', v: vn, tid: tc.id };
          }
          L.x += nx * (r2 - d2);
          L.z += nz * (r2 - d2);
          tc.wait = Math.max(tc.wait, 1.2);
          touch = true;
        }
      }
    }
    L.touch = touch;
    bkx = -Math.sin(L.yaw);
    bkz = -Math.cos(L.yaw);
    avx = L.vx;
    avz = L.vz;
    const rx = L.x - Math.sin(L.yaw) * (K.len / 2),
      rz = L.z - Math.cos(L.yaw) * (K.len / 2);
    L.ax = ax;
    L.az = az;
    ax = rx;
    az = rz;
  }
  if (snapAt >= 0) snap(s, snapAt, snapInfo);
}
function snap(s, i, info) {
  const lost = s.chain.splice(i);
  const ids = [];
  for (const L of lost) {
    const c = addCar(s, L.k, L.x, L.z, L.yaw, -1);
    c.vx = L.vx * 0.45;
    c.vz = L.vz * 0.45;
    c.spin = (rnd(s) - 0.5) * 4;
    c.cool = 0.8;
    c.lost = true;
    ids.push(c.id);
  }
  s.snaps++;
  s.truck.inv = Math.max(s.truck.inv, 0.6);
  s.ev.push({ k: 'snap', i, n: lost.length, ids, ...info });
}
// loose broken cars roll to a stop (and bounce off things)
function carsStep(s, dt) {
  for (const c of s.cars) {
    c.age += dt;
    if (c.cool > 0) c.cool -= dt;
    const sp = Math.hypot(c.vx, c.vz);
    if (sp < 0.05 && Math.abs(c.spin) < 0.05) continue;
    const fr = c.lost ? 3.2 : 1.6;
    c.vx *= Math.exp(-dt * fr);
    c.vz *= Math.exp(-dt * fr);
    c.spin *= Math.exp(-dt * 2);
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.yaw += c.spin * dt;
    const K = KIND[c.k];
    const hit = contact(s, c.x, c.z, K.wid / 2, true);
    if (hit) {
      const [nx, nz, pen] = hit;
      c.x += nx * pen;
      c.z += nz * pen;
      const vn = c.vx * nx + c.vz * nz;
      if (vn < 0) (c.vx -= nx * vn * 1.5), (c.vz -= nz * vn * 1.5);
    }
    softProps(s, c.x, c.z, K.wid / 2 + 0.2, c.vx, c.vz, -2);
  }
}
function hook(s) {
  const T = s.truck;
  if (T.stun > 0) return;
  const cap = capOf(s);
  const mag = MAGNET[s.up.magnet];
  const hx = T.x - Math.sin(T.yaw) * (TRUCK.hitch - 0.6),
    hz = T.z - Math.cos(T.yaw) * (TRUCK.hitch - 0.6);
  for (let j = 0; j < s.cars.length; j++) {
    const c = s.cars[j];
    if (c.cool > 0) continue;
    const K = KIND[c.k];
    const d = Math.min(Math.hypot(c.x - hx, c.z - hz), Math.hypot(c.x - T.x, c.z - T.z)) - K.len * 0.4 - 1;
    if (d > (c.lost ? mag * 1.7 + 1.5 : mag)) continue;
    if (s.chain.length >= cap) {
      if (s.fullT < s.t) {
        s.fullT = s.t + 3;
        s.ev.push({ k: 'full', x: c.x, z: c.z, cap });
      }
      continue;
    }
    s.cars.splice(j, 1);
    j--;
    const L = link(c.k, c.x, c.z, c.yaw);
    L.id = c.id;
    // the further the tail, the longer the yank
    const last = s.chain.length ? s.chain[s.chain.length - 1] : null;
    const tx = last ? last.x : T.x,
      tz = last ? last.z : T.z;
    L.pullT = 0.22 + Math.min(0.6, Math.hypot(tx - c.x, tz - c.z) / 45);
    L.pull = 0;
    L.inv = L.pullT + 0.4;
    s.chain.push(L);
    s.best = Math.max(s.best, s.chain.length);
    s.ev.push({ k: 'hook', id: c.id, kind: c.k, n: s.chain.length, cap, x: c.x, z: c.z });
  }
}
// driving into your own chain ties a knot: the last few cars pop loose
function tangle(s, dt) {
  const T = s.truck;
  T.inv -= dt;
  if (T.inv > 0 || s.chain.length < 3) return;
  const nx = T.x + Math.sin(T.yaw) * 1.8,
    nz = T.z + Math.cos(T.yaw) * 1.8;
  for (let i = 2; i < s.chain.length; i++) {
    const L = s.chain[i];
    if (L.pull < 1) continue;
    const K = KIND[L.k];
    const hx = Math.sin(L.yaw),
      hz = Math.cos(L.yaw);
    // closest point on the car's centre line
    const u = clamp((nx - L.x) * hx + (nz - L.z) * hz, -K.len / 2 + 0.6, K.len / 2 - 0.6);
    const px = L.x + hx * u,
      pz = L.z + hz * u;
    if (Math.hypot(nx - px, nz - pz) < TRUCK.r + K.wid / 2 - 0.35) {
      const n = Math.max(2, Math.ceil(s.chain.length * 0.4));
      const from = Math.max(1, s.chain.length - n);
      const lost = s.chain.splice(from);
      const ids = [];
      lost.forEach((q, j) => {
        const c = addCar(s, q.k, q.x, q.z, q.yaw, -1);
        const a = rnd(s) * TAU;
        c.vx = Math.cos(a) * (5 + rnd(s) * 4);
        c.vz = Math.sin(a) * (5 + rnd(s) * 4);
        c.spin = (rnd(s) - 0.5) * 10;
        c.cool = 1.6;
        ids.push(c.id);
      });
      T.stun = 0.9;
      T.inv = 2.6;
      T.drift = 0;
      s.tangles++;
      s.ev.push({ k: 'tangle', n: lost.length, ids, x: px, z: pz });
      return;
    }
  }
}
function softProps(s, x, z, r, vx, vz, who) {
  const sp = Math.hypot(vx, vz);
  if (sp < 1.5) return;
  query(PGRID, x, z, r + 1.2, qp);
  for (const idx of qp) {
    const p = PROPS[idx];
    if (!p.soft || s.props[idx] > 0) continue;
    if (Math.hypot(x - p.x, z - p.z) < r + p.r) knock(s, idx, vx, vz, who);
  }
}
function knock(s, idx, vx, vz, who) {
  if (s.props[idx] > 0) return;
  const p = PROPS[idx];
  const K = PROP_K[p.k];
  s.props[idx] = K.down;
  const coin = K.coin || 0;
  if (coin) {
    s.coins += coin;
    s.earned += coin;
    s.knockN++;
    s.knockT = 0.9;
    s.knockX = p.x;
    s.knockZ = p.z;
  }
  s.ev.push({ k: 'knock', i: idx, kind: p.k, x: p.x, z: p.z, vx, vz, coin, who });
}
function trafficStep(s, dt) {
  const T = s.truck;
  for (const c of s.traffic) {
    // slow for whatever is right ahead (the truck or your chain)
    const fx = Math.sin(c.yaw),
      fz = Math.cos(c.yaw);
    let block = false;
    const chk = (x, z, r) => {
      const dx = x - c.x,
        dz = z - c.z;
      const a = dx * fx + dz * fz,
        l = Math.abs(dx * fz - dz * fx);
      if (a > 0 && a < 8 && l < r) block = true;
    };
    chk(T.x, T.z, 2.8);
    for (let i = 0; i < s.chain.length && !block; i++) chk(s.chain[i].x, s.chain[i].z, 2.6);
    for (const o of s.traffic) if (o !== c && !block) chk(o.x, o.z, 1.8);
    if (c.wait > 0) c.wait -= dt;
    const want = block || c.wait > 0 ? 0 : c.v;
    c.cur = (c.cur || 0) + (want - (c.cur || 0)) * Math.min(1, dt * (want < (c.cur || 0) ? 6 : 1.5));
    c.u += c.cur * dt;
    placeTraffic(c);
  }
}
const repairValue = (kind, mult) => Math.round(KIND[kind].v * mult);
const convoyBonus = (count, total) => count >= CONVOY ? Math.round(total * 0.3) : 0;

export function startDeliver(s, gi) {
  const n = s.chain.length;
  const mult = multOf(n);
  const gap = Math.max(0.12, 0.22 - n * 0.006);
  s.deliv = { g: gi, t: 0, n, mult, gap, i: 0, total: 0, list: s.chain.map((L, i) => ({ k: L.k, x: L.x, z: L.z, yaw: L.yaw, at: 0.25 + i * gap, id: L.id })) };
  s.chain = [];
  s.trips++;
  s.ev.push({ k: 'deliver', g: gi, n, mult, list: s.deliv.list });
}
function deliverStep(s, dt) {
  const D = s.deliv;
  D.t += dt;
  while (D.i < D.list.length && D.t >= D.list[D.i].at) {
    const it = D.list[D.i];
    const got = repairValue(it.k, D.mult);
    s.coins += got;
    s.earned += got;
    D.total += got;
    s.delivered++;
    s.town.push(it.k);
    s.ev.push({ k: 'repair', i: D.i, n: D.n, kind: it.k, got, g: D.g, total: D.total });
    D.i++;
    // districts open, the garage grows
    for (let di = 0; di < 6; di++)
      if (!s.unl[di] && s.delivered >= DISTRICTS[di].need) {
        s.unl[di] = true;
        s.spawnT[di] = 0;
        fillDistrict(s, di, true);
        s.ev.push({ k: 'unlock', i: di });
      }
    const lv = garageLv(s.delivered);
    if (lv > s.lvl) {
      s.lvl = lv;
      s.ev.push({ k: 'garageUp', lv });
    }
  }
  if (D.i >= D.list.length && D.t >= D.list[D.list.length - 1].at + 0.35) {
    const bonus = convoyBonus(D.n, D.total);
    s.coins += bonus;
    s.earned += bonus;
    s.deliv = null;
    syncTraffic(s);
    s.ev.push({ k: 'delivEnd', n: D.n, total: D.total + bonus, bonus, g: D.g });
  }
}
export function honk(s) {
  if (s.honkT > s.t) return;
  s.honkT = s.t + 0.5;
  s.ev.push({ k: 'honk', x: s.truck.x, z: s.truck.z });
  // traffic right in front gets out of the way a little faster
  for (const c of s.traffic) if (Math.hypot(c.x - s.truck.x, c.z - s.truck.z) < 14) c.wait = 0;
}
function weather(s, dt) {
  const W = s.rain;
  W.t -= dt;
  if (W.t <= 0) {
    W.on = !W.on;
    W.t = W.on ? 32 + rnd(s) * 14 : 130 + rnd(s) * 70;
    s.ev.push({ k: W.on ? 'rain' : 'sun' });
  }
  W.k += ((W.on ? 1 : 0) - W.k) * Math.min(1, dt * 0.5);
}

// ── spending ──────────────────────────────────────────
export function upCost(s, id) {
  const u = UPGRADES.find((o) => o.id === id);
  return u.costs[s.up[id]];
}
export function buy(s, id) {
  const c = upCost(s, id);
  if (c == null || s.coins < c) return false;
  s.coins -= c;
  s.up[id]++;
  s.ev.push({ k: 'upgrade', id, lv: s.up[id] });
  return true;
}
export function buyLook(s, kind, id) {
  const L = kind === 'paint' ? PAINTS : kind === 'driver' ? DRIVERS : HORNS;
  const own = kind === 'paint' ? s.paints : kind === 'driver' ? s.drivers : s.horns;
  const p = L.find((o) => o.id === id);
  if (!p) return false;
  if (!own.includes(id)) {
    if (s.coins < p.cost) return false;
    s.coins -= p.cost;
    own.push(id);
  }
  s[kind] = id;
  s.ev.push({ k: 'look', kind, id });
  return true;
}
export const allUp = (s) => UPGRADES.every((u) => s.up[u.id] >= u.costs.length);

// ── navigation grid (bots + the guide arrow) ──────────
export const NAV = { c: 3, x0: BOUND.x0, z0: BOUND.z0, nx: Math.ceil((BOUND.x1 - BOUND.x0) / 3), nz: Math.ceil((BOUND.z1 - BOUND.z0) / 3) };
const navBase = new Uint8Array(NAV.nx * NAV.nz); // 1 = blocked, 2 = gate cell
const navGate = new Int8Array(NAV.nx * NAV.nz).fill(-1);
const navRoad = new Uint8Array(NAV.nx * NAV.nz);
(() => {
  const inflate = 2.2;
  for (let j = 0; j < NAV.nz; j++)
    for (let i = 0; i < NAV.nx; i++) {
      const x = NAV.x0 + (i + 0.5) * NAV.c,
        z = NAV.z0 + (j + 0.5) * NAV.c;
      const k = j * NAV.nx + i;
      if (x < BOUND.x0 + 3 || x > BOUND.x1 - 3 || z < BOUND.z0 + 3 || z > BOUND.z1 - 3) {
        navBase[k] = 1;
        continue;
      }
      for (const o of OBS) {
        if (o.k === 'edge') continue;
        let d;
        if (o.c) d = Math.hypot(x - o.x, z - o.z) - o.r;
        else d = Math.hypot(x - clamp(x, o.x0, o.x1), z - clamp(z, o.z0, o.z1));
        if (d < inflate) {
          if (o.gate != null) navGate[k] = o.gate;
          else navBase[k] = 1;
        }
      }
      for (const p of PROPS) if (!p.soft && Math.hypot(x - p.x, z - p.z) < p.r + 1.2) navBase[k] = 1;
      navRoad[k] = roadD(x, z)[0] < -1 ? 1 : 0;
    }
})();
export function navBlocked(s, i, j) {
  if (i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nz) return true;
  const k = j * NAV.nx + i;
  if (navBase[k]) return true;
  const g = navGate[k];
  return g >= 0 && !gateOpen(s, GATES[g]);
}
export const navCell = (x, z) => [Math.floor((x - NAV.x0) / NAV.c), Math.floor((z - NAV.z0) / NAV.c)];
export const navPos = (i, j) => [NAV.x0 + (i + 0.5) * NAV.c, NAV.z0 + (j + 0.5) * NAV.c];
// A* on the grid (roads are cheaper), returns smoothed waypoints
export function navPath(s, x0, z0, x1, z1) {
  const N = NAV.nx * NAV.nz;
  let [si, sj] = navCell(x0, z0);
  let [ti, tj] = navCell(x1, z1);
  const nearFree = (i, j) => {
    if (!navBlocked(s, i, j)) return [i, j];
    for (let r = 1; r < 6; r++) for (let a = -r; a <= r; a++) for (const [p, q] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) if (!navBlocked(s, p, q)) return [p, q];
    return [i, j];
  };
  [si, sj] = nearFree(si, sj);
  [ti, tj] = nearFree(ti, tj);
  const g = new Float32Array(N).fill(1e9),
    from = new Int32Array(N).fill(-1),
    closed = new Uint8Array(N);
  const heap = [];
  const push = (k, f) => {
    heap.push([f, k]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1,
          r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const s0 = sj * NAV.nx + si,
    t0 = tj * NAV.nx + ti;
  g[s0] = 0;
  push(s0, 0);
  let found = false;
  while (heap.length) {
    const [, k] = pop();
    if (closed[k]) continue;
    closed[k] = 1;
    if (k === t0) {
      found = true;
      break;
    }
    const i = k % NAV.nx,
      j = (k / NAV.nx) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const p = i + di,
          q = j + dj;
        if (navBlocked(s, p, q)) continue;
        if (di && dj && (navBlocked(s, i + di, j) || navBlocked(s, i, j + dj))) continue;
        const nk = q * NAV.nx + p;
        const cost = (di && dj ? 1.414 : 1) * (navRoad[nk] ? 1 : 2.5);
        const ng = g[k] + cost;
        if (ng < g[nk]) {
          g[nk] = ng;
          from[nk] = k;
          push(nk, ng + Math.hypot(p - ti, q - tj));
        }
      }
  }
  if (!found) return null;
  const cells = [];
  for (let k = t0; k !== -1; k = from[k]) cells.push(k);
  cells.reverse();
  // string-pull: keep only corners that block the line of sight
  const pts = cells.map((k) => navPos(k % NAV.nx, (k / NAV.nx) | 0));
  const out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !sight(s, pts[a], pts[b])) b--;
    out.push(pts[b]);
    a = b;
  }
  return out;
}
function sight(s, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.ceil(L / 1.5);
  for (let i = 1; i < n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n,
      z = a[1] + ((b[1] - a[1]) * i) / n;
    const [ci, cj] = navCell(x, z);
    if (navBlocked(s, ci, cj)) return false;
  }
  return true;
}
// the nearest broken car / open garage (straight-line, for the arrow & bots)
export function nearestCar(s, x, z, maxD = 1e9) {
  let best = null,
    bd = maxD;
  for (const c of s.cars) {
    if (c.cool > 0 || !s.unl[districtAt(c.x, c.z)]) continue;
    const d = Math.hypot(c.x - x, c.z - z);
    if (d < bd) (bd = d), (best = c);
  }
  return best;
}
export function nearestGarage(s, x, z) {
  let best = null,
    bd = 1e9;
  for (const g of GARAGES) {
    if (!s.unl[g.d]) continue;
    const d = Math.hypot(g.x - x, g.z - z);
    if (d < bd) (bd = d), (best = g);
  }
  return best;
}
export const nextDistrict = (s) => DISTRICTS.findIndex((D, i) => !s.unl[i]);
