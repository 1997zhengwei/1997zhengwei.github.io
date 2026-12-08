// Hermit Crab — the beach. Pure data + maths (runs in node for the checks).
// x runs along the beach (east), z runs toward the sea (+z = sea), y is up, metres.
// The crab starts 6 cm wide in a tide pool and ends 1.2 m wide, so every prop is at
// real size and the crab's step height decides where it can go.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// ── size ladder ───────────────────────────────────────────
export const MAXL = 12;
export const sc = (L) => 0.06 * Math.pow(1.4, L - 1); // body width, m
export const stepH = (L) => 0.55 * sc(L); // what the crab can step / climb up
export const bodyH = (L) => 0.55 * sc(L);

// ── tide ──────────────────────────────────────────────────
export const TIDE = { period: 150, mid: -0.08, amp: 0.24 };
export const tideAt = (t) => TIDE.mid + TIDE.amp * Math.sin((t * TAU) / TIDE.period);

// ── terrain ───────────────────────────────────────────────
export const MAP = { x0: -44, x1: 52, z0: -24, z1: 84 };
export const POOL = { x: -28, z: 4, r: 2.4, y: 0 };
export const BAR = { x: 2, z: 16, rx: 5, rz: 2.2 }; // sandbar, dry only at low tide
function base(z) {
  if (z < -18) return 0.92;
  if (z < 10) return (0.92 * (10 - z)) / 28;
  if (z < 14) return -(z - 10) * 0.06;
  return Math.max(-3.4, -0.24 - (z - 14) * 0.14); // the shelf drops into deep water
}
// the coral island across the deep water, and its lighthouse rock
export const ISLE = { x: 4, z: 60, r: 10 };
function isleH(x, z) {
  const d = Math.hypot(x - ISLE.x, (z - ISLE.z) * 1.2);
  if (d < ISLE.r) return 0.8 - 0.35 * (d / ISLE.r) ** 2 + 0.04 * Math.sin(x * 0.9) * Math.sin(z * 0.8);
  return 0.45 - 3.85 * smooth(ISLE.r, ISLE.r + 8, d);
}
export const onIsle = (x, z) => Math.hypot(x - ISLE.x, (z - ISLE.z) * 1.2) < ISLE.r + 1.5;
export function height(x, z) {
  let h = base(z);
  h += smooth(-17, -21, z) * (0.35 + 0.25 * Math.sin(x * 0.31 + 1.3) * Math.sin(z * 0.7));
  h += 0.012 * Math.sin(x * 1.7 + z * 0.6) * Math.cos(z * 1.3 - x * 0.2);
  const pd = Math.hypot(x - POOL.x, z - POOL.z);
  h -= 0.13 * (1 - smooth(POOL.r * 0.45, POOL.r, pd));
  const bd = Math.hypot((x - BAR.x) / BAR.rx, (z - BAR.z) / BAR.rz);
  h += 0.36 * (1 - smooth(0.2, 1, bd));
  if (z > 30) h = Math.max(h, isleH(x, z));
  return h;
}
POOL.y = base(POOL.z) - 0.035;
export const inPool = (x, z) => Math.hypot(x - POOL.x, z - POOL.z) < POOL.r;
// water surface at a point (sea tide or the tide pool), -Infinity if dry land
export function waterAt(x, z, tide) {
  let w = tide;
  if (inPool(x, z)) w = Math.max(w, POOL.y);
  return w;
}

// ── colliders ─────────────────────────────────────────────
// BOX {x,z,w,d,r,y0,y1}: w along local x, d along local z, rotated r about y.
// CYL {x,z,r,y0,y1}. A top you can step onto is ground, anything taller is a wall,
// anything whose underside is above your head you walk beneath.
export const BOXES = [];
export const CYLS = [];
const box = (x, z, w, d, y0, y1, r = 0, tag) => {
  const b = { x, z, w, d, r, y0, y1, tag };
  BOXES.push(b);
  return b;
};
const cyl = (x, z, r, y0, y1, tag) => {
  const c = { x, z, r, y0, y1, tag };
  CYLS.push(c);
  return c;
};

// A painted tide pole marks the actual landing area, even when it is submerged.
export const BAR_POLE = cyl(BAR.x, BAR.z, 0.055, height(BAR.x, BAR.z), height(BAR.x, BAR.z) + 0.54, 'tidePole');
export const sandbarExposed = tide => tide < BAR_POLE.y0 - 0.035;

// scenery lists the view draws (each also registers its colliders here)
export const SCENE = { rocks: [], pebbles: [], weeds: [], towels: [], umbrellas: [], tables: [], huts: [], palms: [], logs: [], balls: [], stars: [], grass: [], lamps: [], posts: [] };
export const COVERS = []; // places a gull cannot dive into: {x,z,r,y} (crab must be below y)

const R = rng(20261208);
const rand = (a, b) => a + R() * (b - a);

// tide pool: a ring of boulders with a gap facing the start spot (north)
{
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2;
    if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.42) continue; // gap at -z
    const rr = POOL.r + 0.55 + rand(-0.15, 0.35);
    const s = rand(0.38, 0.75);
    SCENE.rocks.push({ x: POOL.x + Math.cos(a) * rr, z: POOL.z + Math.sin(a) * rr, s, h: s * rand(0.75, 1.15), r: R() * TAU });
  }
  // a climbable stack to the lookout rock in the west
  // each rock overlaps the last, so a crab that can climb its inner top can go on
  const sizes = [
    [0.22, 0.12],
    [0.3, 0.2],
    [0.42, 0.34],
    [0.55, 0.52],
    [0.75, 0.78],
    [1.0, 1.12],
  ];
  let x = -33.1,
    z = 2.3,
    prev = 0;
  const dx = -0.9,
    dz = 0.44;
  for (const [s, h] of sizes) {
    const step = prev ? prev * 0.95 + s * 0.95 - 0.22 : 0;
    x += dx * step;
    z += dz * step;
    prev = s;
    SCENE.rocks.push({ x, z, s, h, r: R() * TAU, stack: true });
  }
  // scattered rocks along the west end
  for (let i = 0; i < 26; i++) {
    const x = rand(-43, -20),
      z = rand(-8, 14);
    if (Math.hypot(x - POOL.x, z - POOL.z) < POOL.r + 1.6 || Math.hypot(x + 28, z - 0.4) < 2) continue;
    if (SCENE.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.s + 0.5)) continue;
    const s = rand(0.12, 0.6);
    SCENE.rocks.push({ x, z, s, h: s * rand(0.6, 1.1), r: R() * TAU });
  }
  for (const k of SCENE.rocks) {
    const g = height(k.x, k.z) - 0.04;
    k.y = g;
    cyl(k.x, k.z, k.s * 0.95, g - 0.2, g + k.h * 0.55, 'rock');
    cyl(k.x, k.z, k.s * 0.62, g - 0.2, g + k.h * 0.92, 'rock');
  }
}
export const LOOKOUT = SCENE.rocks.filter((k) => k.stack).pop();

// pebbles: the maze a 6 cm crab lives in
{
  const zones = [
    [-28, 1.5, 6.5, 360],
    [-12, 10.5, 14, 160],
    [12, 10.5, 14, 120],
  ];
  for (const [cx, cz, rad, n] of zones) {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * rad;
      const x = cx + Math.cos(a) * d,
        z = cz + Math.sin(a) * d * (cz > 5 ? 0.3 : 1);
      if (Math.hypot(x + 28, z - 0.4) < 0.35) continue; // keep the start spot clear
      const r = 0.008 + Math.pow(R(), 2.2) * 0.07;
      const g = height(x, z);
      const p = { x, z, s: r, h: r * rand(0.5, 0.9), y: g - r * 0.15, r: R() * TAU, c: R() };
      SCENE.pebbles.push(p);
      cyl(x, z, r * 0.92, g - 0.05, g + p.h * 0.85, 'pebble');
    }
  }
}
// seaweed tufts and starfish (decor)
for (let i = 0; i < 90; i++) {
  const x = i < 40 ? POOL.x + rand(-5, 5) : rand(-40, 46),
    z = i < 40 ? POOL.z + rand(-4, 6) : rand(8.5, 12);
  SCENE.weeds.push({ x, z, s: rand(0.05, 0.16), r: R() * TAU });
}
for (let i = 0; i < 14; i++) SCENE.stars.push({ x: POOL.x + rand(-2, 2), z: POOL.z + rand(-1.8, 2), s: rand(0.04, 0.07), r: R() * TAU });

// driftwood
for (const [x, z, len, r] of [
  [-17, 9.5, 1.6, 0.3],
  [5, 9, 2.1, -0.4],
  [22, 10, 1.4, 0.9],
  [-6, -2, 1.2, 1.4],
]) {
  const g = height(x, z),
    rad = 0.09 + len * 0.02;
  SCENE.logs.push({ x, z, len, rad, r, y: g });
  box(x, z, len, rad * 1.8, g - 0.1, g + rad * 1.6, r, 'log');
}

// towels with little camps on them
const TOWEL_COL = [
  ['#ff6f91', '#ffffff'],
  ['#4fb6ff', '#ffe066'],
  ['#ffb43b', '#ffffff'],
  ['#7ee08a', '#ff8fb0'],
  ['#b18cff', '#ffffff'],
  ['#ff8a5c', '#4fb6ff'],
];
for (const [i, [x, z, r]] of [
  [-17, 1, 0.2],
  [-12, -2.5, -0.15],
  [-7, 2.5, 0.05],
  [6, -3, 0.3],
  [10, 1, -0.2],
  [16, -2, 0.1],
].entries()) {
  const y = height(x, z);
  SCENE.towels.push({ x, z, r, y, c: TOWEL_COL[i] });
  box(x, z, 0.9, 1.8, y - 0.1, y + 0.012, r, 'towel');
}
// umbrellas (a gull cannot dive under one)
for (const [x, z, c] of [
  [-15, -0.6, '#ff5a6e'],
  [-9.5, -4.6, '#3db7ff'],
  [8, -1.4, '#ffbf2e'],
  [14, -4, '#56d38a'],
  [-3, 4.4, '#ff7ab8'],
]) {
  const y = height(x, z);
  SCENE.umbrellas.push({ x, z, y, c });
  cyl(x, z, 0.03, y - 0.3, y + 2.0, 'pole');
  COVERS.push({ x, z, r: 1.05, y: y + 1.6, kind: 'umbrella' });
}
// beach balls
for (const [x, z, s] of [
  [-11, 4.6, 0.2],
  [12.5, 5.8, 0.25],
]) {
  const y = height(x, z);
  SCENE.balls.push({ x, z, s, y });
  cyl(x, z, s * 0.8, y, y + s * 2, 'ball');
}

// sandcastle: stepped tiers a growing crab can climb one by one
export const CASTLE = { x: 2, z: 3 };
{
  const g = height(CASTLE.x, CASTLE.z);
  CASTLE.y = g;
  CASTLE.tiers = [
    [1.3, 0.06],
    [1.0, 0.14],
    [0.7, 0.25],
    [0.42, 0.41],
  ];
  for (const [r, h] of CASTLE.tiers) cyl(CASTLE.x, CASTLE.z, r, g - 0.2, g + h, 'castle');
  CASTLE.top = g + 0.41;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    cyl(CASTLE.x + Math.cos(a) * 0.85, CASTLE.z + Math.sin(a) * 0.85, 0.12, g, g + 0.36, 'castle');
  }
}

// lifeguard tower (ladder rungs ~0.32 apart → a big crab can climb it)
export const TOWER = { x: -6, z: -4 };
{
  const g = height(TOWER.x, TOWER.z);
  TOWER.y = g;
  TOWER.top = g + 1.6;
  for (const [dx, dz] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ])
    cyl(TOWER.x + dx, TOWER.z + dz, 0.06, g - 0.3, TOWER.top, 'post');
  box(TOWER.x, TOWER.z, 1.5, 1.5, TOWER.top - 0.1, TOWER.top, 0, 'deck');
  box(TOWER.x, TOWER.z - 0.7, 1.5, 0.08, TOWER.top, TOWER.top + 0.55, 0, 'rail');
  box(TOWER.x - 0.72, TOWER.z, 0.08, 1.5, TOWER.top, TOWER.top + 0.55, 0, 'rail');
  box(TOWER.x + 0.72, TOWER.z, 0.08, 1.5, TOWER.top, TOWER.top + 0.55, 0, 'rail');
  TOWER.rungs = [];
  for (let k = 1; k <= 5; k++) {
    const top = g + (1.6 * k) / 5 - (k === 5 ? 0.1 : 0);
    const z = TOWER.z + 0.75 + 0.15 + 0.26 * (5 - k);
    TOWER.rungs.push({ z, top });
    box(TOWER.x, z, 0.7, 0.26, top - 0.05, top, 0, 'rung');
  }
  COVERS.push({ x: TOWER.x, z: TOWER.z, r: 0.8, y: TOWER.top - 0.1, kind: 'tower' });
}

// boardwalk with steps, a chip stand, lamps; the pier runs out to sea from it
export const WALK = { x0: 20, x1: 48, z0: -14, z1: -6, top: 1.0 };
{
  box((WALK.x0 + WALK.x1) / 2, (WALK.z0 + WALK.z1) / 2, WALK.x1 - WALK.x0, WALK.z1 - WALK.z0, -1, WALK.top, 0, 'walk');
  WALK.steps = [];
  for (let k = 1; k <= 5; k++) {
    const top = WALK.top - 0.1 * k;
    const z = WALK.z1 + 0.2 + 0.4 * (k - 1);
    WALK.steps.push({ z, top });
    box(23.5, z, 3, 0.4, -1, top, 0, 'step');
  }
  for (let x = 22; x <= 46; x += 6) SCENE.lamps.push({ x, z: WALK.z1 + 0.3, y: WALK.top });
  for (const l of SCENE.lamps) cyl(l.x, l.z, 0.05, WALK.top, WALK.top + 2.6, 'lamp');
}
export const STALL = { x: 34, z: -12, y: WALK.top };
box(STALL.x, STALL.z - 0.8, 3, 1.0, WALK.top, WALK.top + 1.05, 0, 'stall');
export const CAFE = [
  [30, -9.5],
  [37.5, -9.2],
  [42, -10.5],
];
for (const [x, z] of CAFE) {
  box(x, z, 0.8, 0.8, WALK.top + 0.7, WALK.top + 0.74, 0, 'cafe');
  cyl(x, z, 0.05, WALK.top, WALK.top + 0.7, 'cafeleg');
  COVERS.push({ x, z, r: 0.45, y: WALK.top + 0.7, kind: 'cafe' });
}

export const PIER = { x0: 36, x1: 40, z0: WALK.z1, z1: 30, y0: 0.86, top: 1.0 };
{
  box((PIER.x0 + PIER.x1) / 2, (PIER.z0 + PIER.z1) / 2, PIER.x1 - PIER.x0, PIER.z1 - PIER.z0, PIER.y0, PIER.top, 0, 'pier');
  for (let z = PIER.z0 + 1.5; z < PIER.z1; z += 3.5)
    for (const x of [PIER.x0 + 0.25, PIER.x1 - 0.25]) {
      SCENE.posts.push({ x, z });
      cyl(x, z, 0.13, -3, PIER.y0, 'post');
    }
  for (const x of [PIER.x0 + 0.06, PIER.x1 - 0.06]) box(x, (PIER.z0 + PIER.z1) / 2 + 1, 0.08, PIER.z1 - PIER.z0 - 2, PIER.top, PIER.top + 0.6, 0, 'rail');
  box((PIER.x0 + PIER.x1) / 2, PIER.z1 - 0.04, PIER.x1 - PIER.x0, 0.08, PIER.top, PIER.top + 0.6, 0, 'rail');
  COVERS.push({ box: [PIER.x0, PIER.x1, PIER.z0, PIER.z1], y: PIER.y0, kind: 'pier' });
}

// picnic tables on the sand behind the beach
export const TABLES = [
  [12, -9, 0.1],
  [16.5, -12, -0.2],
];
for (const [x, z, r] of TABLES) {
  const g = height(x, z);
  SCENE.tables.push({ x, z, r, y: g });
  const c = Math.cos(r),
    s = Math.sin(r);
  const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  box(...at(0, 0), 1.7, 0.8, g + 0.71, g + 0.76, r, 'table');
  box(...at(0, 0.62), 1.7, 0.28, g + 0.38, g + 0.42, r, 'bench');
  box(...at(0, -0.62), 1.7, 0.28, g + 0.38, g + 0.42, r, 'bench');
  for (const lx of [-0.7, 0.7]) for (const lz of [-0.62, 0, 0.62]) cyl(...at(lx, lz), 0.04, g - 0.2, g + (lz ? 0.38 : 0.71), 'leg');
  COVERS.push({ x, z, r: 0.75, y: g + 0.71, kind: 'table' });
}

// beach huts along the dunes
const HUT_COL = ['#ff8fb0', '#7fd1ff', '#ffe066', '#9ce39a', '#ffb07a', '#c3a6ff'];
for (let i = 0; i < 6; i++) {
  const x = -24 + i * 5.2,
    z = -18.5;
  const g = height(x, z);
  SCENE.huts.push({ x, z, y: g, c: HUT_COL[i] });
  box(x, z, 1.9, 1.9, g - 0.3, g + 2.4, 0, 'hut');
}
// palms and dune grass
for (const [x, z, h] of [
  [-20, -12, 5.5],
  [-1, -9, 6.2],
  [18, -16, 5.8],
  [27, 2, 5.2],
  [-36, -6, 6],
]) {
  const g = height(x, z);
  SCENE.palms.push({ x, z, y: g, h, r: R() * TAU });
  cyl(x, z, 0.2, g - 0.3, g + h, 'palm');
}
for (let i = 0; i < 70; i++) {
  const x = rand(-40, 48),
    z = rand(-23, -15);
  if (SCENE.huts.some((h) => Math.abs(h.x - x) < 1.4 && Math.abs(h.z - z) < 1.4)) continue;
  SCENE.grass.push({ x, z, s: rand(0.25, 0.5), r: R() * TAU });
}


// ── out at sea: island props, lighthouse rock, the wreck ──
export const LIGHT = { x: -3.2, z: 62.5, tiers: [] };
SCENE.isle = { palms: [], rocks: [], coral: [], dock: null };
{
  // four flat-topped boulders, each 0.9 m higher: only an 11 can climb them
  const g = height(LIGHT.x, LIGHT.z) - 0.05;
  const T = [
    [2.4, 0.9, 1.4, -0.6],
    [1.85, 1.8, 0.6, -0.1],
    [1.4, 2.7, -0.1, 0.35],
    [1.05, 3.6, -0.7, 0.75],
  ];
  for (const [r, h, dx, dz] of T) {
    const t = { x: LIGHT.x + dx, z: LIGHT.z + dz, r, top: g + h, y: g };
    LIGHT.tiers.push(t);
    cyl(t.x, t.z, r, g - 0.6, g + h, 'rock');
  }
  const top = LIGHT.tiers[3];
  LIGHT.top = top.top;
  LIGHT.tower = { x: top.x - 0.45, z: top.z + 0.3 };
  cyl(LIGHT.tower.x, LIGHT.tower.z, 0.34, top.top - 0.1, top.top + 3.2, 'tower');
  // palms, rocks, coral
  for (const [x, z, h] of [
    [9, 56, 5.4],
    [12, 63, 6],
    [2, 52.5, 5],
    [6.5, 66, 5.6],
  ]) {
    const y = height(x, z);
    SCENE.isle.palms.push({ x, z, y, h, r: R() * TAU });
    cyl(x, z, 0.2, y - 0.3, y + h, 'palm');
  }
  for (let i = 0; i < 14; i++) {
    const a = R() * TAU,
      d = ISLE.r * (0.55 + R() * 0.5);
    const x = ISLE.x + Math.cos(a) * d,
      z = ISLE.z + (Math.sin(a) * d) / 1.2;
    if (Math.hypot(x - LIGHT.x, z - LIGHT.z) < 3.6) continue;
    const sz = 0.25 + R() * 0.9;
    const y = height(x, z) - 0.05;
    const k = { x, z, s: sz, h: sz * (0.6 + R() * 0.5), y, r: R() * TAU };
    SCENE.rocks.push(k);
    cyl(k.x, k.z, k.s * 0.95, y - 0.2, y + k.h * 0.55, 'rock');
    cyl(k.x, k.z, k.s * 0.62, y - 0.2, y + k.h * 0.92, 'rock');
  }
  for (let i = 0; i < 120; i++) {
    const a = R() * TAU,
      d = ISLE.r + 1.5 + R() * 10;
    const x = ISLE.x + Math.cos(a) * d,
      z = ISLE.z + (Math.sin(a) * d) / 1.2;
    SCENE.isle.coral.push({ x, z, y: height(x, z), s: 0.25 + R() * 0.7, r: R() * TAU, k: Math.floor(R() * 3), c: Math.floor(R() * 5) });
  }
  // a little dock on the beach side of the island
  const dz0 = ISLE.z - ISLE.r / 1.2 - 3.2;
  SCENE.isle.dock = { x: 10, z0: dz0, z1: dz0 + 5, w: 1.6, top: 0.75 };
  box(10, dz0 + 2.5, 1.6, 5, 0.6, 0.75, 0, 'pier');
}
export const WRECK = { x: -26, z: 38, r: 0.55, len: 7, wide: 3 };
{
  const W = WRECK;
  const g = height(W.x, W.z);
  W.y = g;
  const c = Math.cos(W.r),
    s2 = Math.sin(W.r);
  const at = (lx, lz) => [W.x + lx * c + lz * s2, W.z - lx * s2 + lz * c];
  for (const sx of [-1, 1]) box(...at((sx * W.wide) / 2, 0), 0.3, W.len, g - 0.5, g + 1.7, W.r, 'hull');
  box(...at(0, W.len / 2), W.wide, 0.3, g - 0.5, g + 1.9, W.r, 'hull');
  W.inside = at(0, 0.6);
  W.door = at(0, -W.len / 2 - 1);
}

// ── collision grid ────────────────────────────────────────
const CELL = 2;
const grid = new Map();
const keyOf = (i, j) => i * 4096 + j;
function insert(o, x0, x1, z0, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = keyOf(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(o);
    }
}
const PAD = 0.8;
for (const c of CYLS) insert(c, c.x - c.r - PAD, c.x + c.r + PAD, c.z - c.r - PAD, c.z + c.r + PAD);
for (const b of BOXES) {
  const e = (Math.abs(Math.cos(b.r)) * b.w + Math.abs(Math.sin(b.r)) * b.d) / 2,
    f = (Math.abs(Math.sin(b.r)) * b.w + Math.abs(Math.cos(b.r)) * b.d) / 2;
  b.kind = 'box';
  insert(b, b.x - e - PAD, b.x + e + PAD, b.z - f - PAD, b.z + f + PAD);
}
const EMPTY = [];
export const near = (x, z) => grid.get(keyOf(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
// local coords of a point in a box
export function boxLocal(b, x, z) {
  const dx = x - b.x,
    dz = z - b.z,
    c = Math.cos(b.r),
    s = Math.sin(b.r);
  return [dx * c - dz * s, dx * s + dz * c];
}
export function inside(o, x, z, pad = 0) {
  if (o.kind === 'box') {
    const [lx, lz] = boxLocal(o, x, z);
    return Math.abs(lx) <= o.w / 2 + pad && Math.abs(lz) <= o.d / 2 + pad;
  }
  return Math.hypot(x - o.x, z - o.z) <= o.r + pad;
}
// highest walkable top under (x,z) that the crab can reach from height y
export function floorAt(x, z, y, step, rad = 0) {
  let g = height(x, z);
  for (const o of near(x, z)) {
    if (o.y1 > y + step + 1e-4 || o.y1 <= g) continue;
    if (inside(o, x, z, rad * 0.35)) g = o.y1;
  }
  return g;
}
// push the crab (radius rad, feet y, height hgt) out of anything it cannot climb
export function pushOut(p, rad, step, hgt) {
  let hit = false;
  for (const o of near(p.x, p.z)) {
    if (o.y1 <= p.y + step + 1e-4 || o.y0 >= p.y + hgt) continue;
    if (o.kind === 'box') {
      const [lx, lz] = boxLocal(o, p.x, p.z);
      const hw = o.w / 2 + rad,
        hd = o.d / 2 + rad;
      if (Math.abs(lx) >= hw || Math.abs(lz) >= hd) continue;
      const px = hw - Math.abs(lx),
        pz = hd - Math.abs(lz);
      let nx = 0,
        nz = 0;
      if (px < pz) nx = Math.sign(lx) * px;
      else nz = Math.sign(lz) * pz;
      const c = Math.cos(o.r),
        s = Math.sin(o.r);
      p.x += nx * c + nz * s;
      p.z += -nx * s + nz * c;
      hit = true;
    } else {
      const dx = p.x - o.x,
        dz = p.z - o.z,
        d = Math.hypot(dx, dz),
        m = o.r + rad;
      if (d >= m) continue;
      const k = d > 1e-6 ? (m - d) / d : 1;
      p.x += (d > 1e-6 ? dx : 1) * k;
      p.z += (d > 1e-6 ? dz : 0) * k;
      hit = true;
    }
  }
  p.x = clamp(p.x, MAP.x0 + 1, MAP.x1 - 1);
  p.z = clamp(p.z, MAP.z0 + 1, MAP.z1 - 1);
  return hit;
}
export function covered(x, z, y, skip = null) {
  for (const c of COVERS) {
    if (y >= c.y || c.kind === skip) continue;
    if (c.box ? x > c.box[0] && x < c.box[1] && z > c.box[2] && z < c.box[3] : Math.hypot(x - c.x, z - c.z) < c.r) return true;
  }
  return false;
}

// ── places worth a stamp ──────────────────────────────────
export const SPOTS = [
  { id: 'pool', name: '潮池', desc: '一切开始的小水洼', need: 1, at: [POOL.x, POOL.y + 0.25, POOL.z], test: (p) => Math.hypot(p.x - POOL.x, p.z - POOL.z) < POOL.r + 1.2 },
  { id: 'bar', name: '退潮沙洲', desc: '退潮时走上红白潮标旁的沙地', need: 1, at: [BAR.x, BAR_POLE.y1 + 0.06, BAR.z],
    test(p, tide) {
      if (!sandbarExposed(tide) || Math.hypot((p.x - BAR.x) / BAR.rx, (p.z - BAR.z) / BAR.rz) >= 0.6) return false;
      const sand = height(p.x, p.z);
      return sand > tide && Math.abs(p.y - sand) < 0.07;
    } },
  { id: 'walk', name: '海边栈道', desc: '爬上台阶到栈道', need: 5, at: [23.5, WALK.top + 0.5, -9], test: (p) => p.x > WALK.x0 && p.x < WALK.x1 && p.z > WALK.z0 && p.z < WALK.z1 && p.y > WALK.top - 0.02 },
  { id: 'pierend', name: '码头尽头', desc: '走到码头最远的地方', need: 5, at: [38, PIER.top + 0.9, PIER.z1 - 1.5], test: (p) => p.x > PIER.x0 && p.x < PIER.x1 && p.z > PIER.z1 - 3 && p.y > PIER.top - 0.02 },
  { id: 'castle', name: '沙堡顶', desc: '爬上沙堡最高一层', need: 6, at: [CASTLE.x, CASTLE.top + 0.5, CASTLE.z], test: (p) => Math.hypot(p.x - CASTLE.x, p.z - CASTLE.z) < 0.45 && p.y > CASTLE.top - 0.02 },
  { id: 'tower', name: '救生塔', desc: '顺着梯子爬到顶', need: 8, at: [TOWER.x, TOWER.top + 1.2, TOWER.z], test: (p) => Math.abs(p.x - TOWER.x) < 0.75 && Math.abs(p.z - TOWER.z) < 0.75 && p.y > TOWER.top - 0.12 },
  { id: 'table', name: '野餐桌上', desc: '先上长凳，再上桌', need: 9, at: [TABLES[0][0], height(TABLES[0][0], TABLES[0][1]) + 1.4, TABLES[0][1]], test: (p) => TABLES.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 0.9) && p.y > height(p.x, p.z) + 0.7 },
  { id: 'isle', name: '珊瑚岛', desc: '背着浮壳漂过深海', need: 8, at: [ISLE.x, 3, ISLE.z], test: (p, tide) => onIsle(p.x, p.z) && p.y > tide - 0.02 },
  { id: 'wreck', name: '沉船', desc: '戴潜水头盔走到海底', need: 10, at: [WRECK.x, WRECK.y + 2.6, WRECK.z], test: (p) => Math.hypot(p.x - WRECK.x, p.z - WRECK.z) < 3.2 && p.y < WRECK.y + 1.5 },
  { id: 'lighthouse', name: '灯塔岩', desc: '岛上最高的礁石', need: 11, at: [LIGHT.tiers[3].x, LIGHT.top + 1.5, LIGHT.tiers[3].z], test: (p) => Math.hypot(p.x - LIGHT.tiers[3].x, p.z - LIGHT.tiers[3].z) < LIGHT.tiers[3].r && p.y > LIGHT.top - 0.06 },
  { id: 'lookout', name: '瞭望石', desc: '礁石堆最高处', need: 9, at: [LOOKOUT.x, LOOKOUT.y + LOOKOUT.h + 0.7, LOOKOUT.z], test: (p) => Math.hypot(p.x - LOOKOUT.x, p.z - LOOKOUT.z) < LOOKOUT.s * 0.7 && p.y > LOOKOUT.y + LOOKOUT.h * 0.85 },
];

export const START = { x: -28, z: 0.4 };
