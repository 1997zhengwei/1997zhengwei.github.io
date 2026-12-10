// 垃圾岛大扫除 — pure rules (no DOM, no three): node can run them (tools/check.mjs).
// An atoll of 8 zones round a lagoon, buried in junk. A vacuum truck sucks it up (the
// hopper piles high: heavier, wobblier, a combo that grows), dumps it at a recycling
// station for bricks, and the island turns green, then into a holiday resort.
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

// ── the island ─────────────────────────────────────────
// access = nozzle tier you need to get in (via a junk wall), or a bridge you build
export const ZONES = [
  { id: 'beach', name: '阳光沙滩', x: 0, z: 128, r: 54, access: 0 },
  { id: 'palm', name: '椰子林', x: -102, z: 70, r: 50, access: 1 },
  { id: 'village', name: '小渔村', x: 102, z: 70, r: 50, access: 1 },
  { id: 'mangrove', name: '红树林', x: -120, z: -34, r: 48, access: 2 },
  { id: 'cliff', name: '灯塔崖', x: 120, z: -34, r: 48, access: 2 },
  { id: 'dump', name: '垃圾山', x: 0, z: -104, r: 60, access: 3 },
  { id: 'lagoon', name: '泻湖岛', x: 0, z: 22, r: 32, access: 0 },
  { id: 'turtle', name: '海龟岛', x: 178, z: -108, r: 30, access: 2 },
];
export const NW = 7.5; // neck half-width
// junk walls (need a nozzle tier) and bridges (cost bricks)
export const GATES = [
  { id: 'g01', a: 0, b: 1, kind: 'junk', tier: 1 },
  { id: 'g02', a: 0, b: 2, kind: 'junk', tier: 1 },
  { id: 'g13', a: 1, b: 3, kind: 'junk', tier: 2 },
  { id: 'g24', a: 2, b: 4, kind: 'junk', tier: 2 },
  { id: 'g35', a: 3, b: 5, kind: 'junk', tier: 3 },
  { id: 'g45', a: 4, b: 5, kind: 'junk', tier: 3 },
  { id: 'b06', a: 0, b: 6, kind: 'bridge', cost: 600, name: '泻湖木桥' },
  { id: 'b47', a: 4, b: 7, kind: 'bridge', cost: 1500, name: '海龟岛吊桥' },
];
for (const g of GATES) {
  const A = ZONES[g.a],
    B = ZONES[g.b];
  const dx = B.x - A.x,
    dz = B.z - A.z,
    d = Math.hypot(dx, dz);
  const ux = dx / d,
    uz = dz / d;
  const gap = d - A.r - B.r;
  g.ux = ux;
  g.uz = uz;
  g.x0 = A.x + ux * (A.r - 9);
  g.z0 = A.z + uz * (A.r - 9);
  g.x1 = B.x - ux * (B.r - 9);
  g.z1 = B.z - uz * (B.r - 9);
  g.mx = A.x + ux * (A.r + gap / 2);
  g.mz = A.z + uz * (A.r + gap / 2);
  g.yaw = Math.atan2(ux, uz);
}

function segD(x, z, ax, az, bx, bz) {
  const vx = bx - ax,
    vz = bz - az;
  const u = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(x - ax - vx * u, z - az - vz * u);
}
function blob(x, z, Z, i) {
  const dx = x - Z.x,
    dz = z - Z.z;
  const d = Math.hypot(dx, dz);
  const a = Math.atan2(dz, dx);
  const rr = Z.r * (1 + 0.07 * Math.sin(3 * a + i * 1.7) + 0.04 * Math.sin(5 * a + i * 0.9) + 0.02 * Math.sin(9 * a + i));
  return rr - d;
}
// signed "how far inside the land" (metres); < 0 is sea
export function landH(x, z) {
  let h = -99;
  for (let i = 0; i < ZONES.length; i++) {
    const Z = ZONES[i];
    if (Math.abs(x - Z.x) > Z.r * 1.5 + 20 || Math.abs(z - Z.z) > Z.r * 1.5 + 20) continue;
    const b = blob(x, z, Z, i);
    if (b > h) h = b;
  }
  for (const g of GATES) {
    if (g.kind !== 'junk') continue;
    const n = NW + 1.2 * Math.sin(x * 0.3 + z * 0.2) - segD(x, z, g.x0, g.z0, g.x1, g.z1);
    if (n > h) h = n;
  }
  return h;
}
const sm = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function hill(x, z, h) {
  // the dump hill, the cliff plateau, soft bumps elsewhere
  const D = ZONES[5],
    C = ZONES[4];
  const dd = Math.hypot(x - D.x, z - D.z);
  let y = 6.5 * Math.exp(-(dd * dd) / (24 * 24));
  const dc = Math.hypot(x - C.x - 8, z - C.z + 6);
  y += 2.4 * sm(36, 18, dc);
  y += 0.35 * Math.sin(x * 0.11) * Math.sin(z * 0.09) + 0.2 * Math.sin(x * 0.23 + z * 0.17);
  return y * sm(3, 12, h);
}
export function groundY(x, z) {
  const h = landH(x, z);
  if (h < 0) return Math.max(-4.5, h * 0.32) - 0.05;
  return 0.75 * sm(0, 5, h) + hill(x, z, h);
}
export function zoneAt(x, z) {
  let best = 0,
    bd = 1e9;
  for (let i = 0; i < ZONES.length; i++) {
    const Z = ZONES[i];
    const d = Math.hypot(x - Z.x, z - Z.z) - Z.r;
    if (d < bd) (bd = d), (best = i);
  }
  return best;
}
export const BRIDGE_Y = 1.0;
export function onBridge(s, x, z) {
  for (const g of GATES) if (g.kind === 'bridge' && s.open[g.id] && segD(x, z, g.x0, g.z0, g.x1, g.z1) < 4.2) return g;
  return null;
}
export function surfaceY(s, x, z) {
  const y = groundY(x, z);
  return onBridge(s, x, z) ? Math.max(y, BRIDGE_Y) : y;
}

// ── stations, plots ───────────────────────────────────
const entryOf = (zi) => {
  const g = GATES.find((o) => o.b === zi);
  return g ? ZONES[g.a] : null;
};
export const STATIONS = ZONES.map((Z, i) => {
  if (i === 0) return { zone: 0, x: 0, z: 132, face: 0 };
  const E = entryOf(i);
  let ux = E.x - Z.x,
    uz = E.z - Z.z;
  const l = Math.hypot(ux, uz);
  ux /= l;
  uz /= l;
  const k = i === 5 ? 0.62 : i >= 6 ? 0.05 : 0.3;
  // a quarter turn so the pad sits beside the way in, not on it
  const sx = Z.x + (ux * 0.8 - uz * 0.6) * Z.r * k,
    sz = Z.z + (uz * 0.8 + ux * 0.6) * Z.r * k;
  return { zone: i, x: sx, z: sz, face: Math.atan2(ux, uz) };
});
for (const st of STATIONS) {
  st.px = st.x + Math.sin(st.face) * 7.5;
  st.pz = st.z + Math.cos(st.face) * 7.5;
}
export const PAD_R = 4.6;
export const BUILDS = {
  bungalow: { name: '小木屋', r: 3.2 },
  umbrella: { name: '遮阳伞', r: 1.6 },
  bar: { name: '椰子吧', r: 3.0 },
  slide: { name: '水滑梯', r: 3.2 },
  swing: { name: '秋千', r: 2.2 },
  balloon: { name: '热气球', r: 3.0 },
  pier: { name: '栈桥', r: 2.0 },
  kayak: { name: '皮划艇', r: 2.0 },
  lighthouse: { name: '灯塔', r: 3.0 },
  wheel: { name: '摩天轮', r: 4.5 },
};
const PLOT_SPEC = [
  [['bungalow', 0, 0.5, 2.6], ['umbrella', 70, 0.62, 3.6], ['bar', 160, 0.55, 4.3], ['slide', 280, 0.9, 5.1]],
  [['bungalow', 0, 0.45, 2.3], ['swing', 140, 0.55, 3.3], ['bar', 220, 0.5, 4.3], ['balloon', 420, 0.5, 5.2]],
  [['bungalow', 0, 0.45, 2.4], ['pier', 160, 0.96, 3.4], ['kayak', 220, 0.93, 4.1], ['bar', 260, 0.55, 5.0]],
  [['bungalow', 0, 0.45, 2.2], ['pier', 240, 0.96, 3.3], ['kayak', 300, 0.92, 4.3], ['swing', 260, 0.52, 5.2]],
  [['bungalow', 0, 0.4, 2.0], ['lighthouse', 500, 0.84, 3.2], ['umbrella', 160, 0.55, 4.4], ['balloon', 460, 0.55, 5.2]],
  [['bungalow', 0, 0.78, 2.2], ['wheel', 900, 0.75, 3.4], ['slide', 520, 0.82, 4.4], ['bar', 420, 0.8, 5.2]],
  [['bungalow', 0, 0.5, 1.2], ['pier', 260, 0.95, 2.6], ['slide', 420, 0.9, 4.2]],
  [['bungalow', 0, 0.45, 2.0], ['umbrella', 200, 0.6, 3.4], ['bar', 320, 0.55, 4.6]],
];
export const PLOTS = [];
PLOT_SPEC.forEach((list, zi) => {
  const Z = ZONES[zi];
  const st = STATIONS[zi];
  const base = Math.atan2(st.x - Z.x, st.z - Z.z) || 0;
  list.forEach(([kind, cost, rk, ang], j) => {
    const a = base + ang;
    PLOTS.push({ id: `${zi}-${j}`, zone: zi, kind, cost, x: Z.x + Math.sin(a) * Z.r * rk, z: Z.z + Math.cos(a) * Z.r * rk, yaw: a + Math.PI, free: cost === 0 });
  });
});

// ── junk ──────────────────────────────────────────────
// w = hopper load, v = value, tier = nozzle you need, r = size (big ones block you)
export const KIND = {
  bottle: { w: 1, v: 1, tier: 0, r: 0.35, sort: 0 },
  can: { w: 1, v: 1, tier: 0, r: 0.3, sort: 2 },
  bag: { w: 1, v: 1, tier: 0, r: 0.4, sort: 1 },
  crate: { w: 3, v: 3, tier: 0, r: 0.6, sort: 2 },
  tyre: { w: 3, v: 3, tier: 0, r: 0.6, sort: 1 },
  net: { w: 2, v: 2, tier: 0, r: 0.6, sort: 0 },
  barrel: { w: 4, v: 5, tier: 1, r: 0.6, sort: 0 },
  sofa: { w: 8, v: 12, tier: 1, r: 1.4, sort: 1 },
  fridge: { w: 10, v: 15, tier: 2, r: 1.0, sort: 2 },
  car: { w: 18, v: 30, tier: 3, r: 2.3, sort: 2 },
  boat: { w: 20, v: 32, tier: 3, r: 2.6, sort: 0 },
  // a beakful of the litter carpet (8 tiny bits) — only ever in the hopper or spilled
  bit: { w: 8 * 0.018, v: 8 * 0.024, tier: 0, r: 0.25, sort: 1 },
};
export const KINDS = Object.keys(KIND);
export const BW = 0.018,
  BV = 0.024,
  BITS_PER = 8;
const cw = (k) => Math.min(3, KIND[k].w); // how much an item counts for zone cleanliness
const MIX = [
  { n: 150, mix: { bottle: 4, can: 3, bag: 3, crate: 0.6, tyre: 0.5, net: 0.4 }, extra: ['sofa', 'sofa', 'fridge'] },
  { n: 238, mix: { bottle: 2, can: 2, bag: 3, crate: 1.5, tyre: 1.2, barrel: 0.6, sofa: 0.25 }, extra: ['fridge'] },
  { n: 255, mix: { bottle: 2, can: 2, net: 2.5, crate: 1.5, barrel: 1, tyre: 0.8, sofa: 0.25 }, extra: ['fridge', 'fridge', 'boat'] },
  { n: 272, mix: { bag: 3, tyre: 2, net: 1.5, barrel: 1, bottle: 2, fridge: 0.2 }, extra: ['car'] },
  { n: 255, mix: { can: 3, bottle: 2, crate: 1.2, sofa: 0.4, fridge: 0.3, tyre: 1 }, extra: ['car'] },
  { n: 391, mix: { bottle: 2, can: 2, bag: 2, crate: 2, tyre: 2, barrel: 1.2, sofa: 0.5, fridge: 0.5, car: 0.12, boat: 0.08 }, extra: [] },
  { n: 153, mix: { bottle: 3, net: 2, bag: 2, can: 2, crate: 0.5 }, extra: ['boat'] },
  { n: 136, mix: { net: 3, bottle: 3, bag: 2, can: 1, tyre: 1 }, extra: [] },
];
export const START = { x: 0, z: 168, yaw: Math.PI };
function pick(R, mix) {
  let t = 0;
  for (const k in mix) t += mix[k];
  let u = R() * t;
  for (const k in mix) if ((u -= mix[k]) <= 0) return k;
  return 'bottle';
}
const clear = (x, z, pad = 5) => {
  if (landH(x, z) < 2.2) return false;
  for (const st of STATIONS) if (Math.hypot(x - st.x, z - st.z) < 6 || Math.hypot(x - st.px, z - st.pz) < PAD_R + 1) return false;
  for (const p of PLOTS) if (Math.hypot(x - p.x, z - p.z) < BUILDS[p.kind].r + pad - 3) return false;
  for (const g of GATES) if (Math.hypot(x - g.mx, z - g.mz) < 12) return false;
  return true;
};
export const GEN = (() => {
  const R = rng(20261210);
  const out = [];
  const add = (k, x, z, zn) => out.push({ id: out.length, k, x, z, zn, yaw: R() * TAU });
  // the onboarding trail: start → beach station
  for (let i = 0; i < 18; i++) {
    const z = 162 - i * 1.15,
      x = Math.sin(i * 0.7) * 1.6 + (R() - 0.5) * 0.6;
    add(i % 3 === 2 ? 'can' : i % 3 === 1 ? 'bag' : 'bottle', x, z, 0);
  }
  MIX.forEach((M, zi) => {
    const Z = ZONES[zi];
    let made = 0,
      guard = 0;
    const nc = Math.round(M.n / 11);
    const centres = [];
    while (centres.length < nc && guard++ < 4000) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * (Z.r - 8);
      const x = Z.x + Math.cos(a) * d,
        z = Z.z + Math.sin(a) * d;
      if (!clear(x, z, 7) || zoneAt(x, z) !== zi) continue;
      if (zi === 0 && Math.abs(x) < 6 && z > 136) continue;
      centres.push([x, z, 3.5 + R() * 4.5]);
    }
    guard = 0;
    while (made < M.n && guard++ < 20000) {
      let x, z;
      if (R() < 0.82) {
        const c = centres[Math.floor(R() * centres.length)];
        const a = R() * TAU,
          d = Math.pow(R(), 0.7) * c[2];
        x = c[0] + Math.cos(a) * d;
        z = c[1] + Math.sin(a) * d;
      } else {
        const a = R() * TAU,
          d = Math.sqrt(R()) * (Z.r - 4);
        x = Z.x + Math.cos(a) * d;
        z = Z.z + Math.sin(a) * d;
      }
      if (!clear(x, z) || zoneAt(x, z) !== zi) continue;
      if (zi === 0 && Math.abs(x) < 5 && z > 140) continue;
      add(pick(R, M.mix), x, z, zi);
      made++;
    }
    // big ones you see before you can take them
    for (const k of M.extra) {
      for (let t = 0; t < 400; t++) {
        const a = R() * TAU,
          d = (0.35 + R() * 0.45) * Z.r;
        const x = Z.x + Math.cos(a) * d,
          z = Z.z + Math.sin(a) * d;
        if (!clear(x, z, 8) || zoneAt(x, z) !== zi) continue;
        if (out.some((o) => o.zn === zi && KIND[o.k].r > 1 && Math.hypot(o.x - x, o.z - z) < 8)) continue;
        add(k, x, z, zi);
        break;
      }
    }
  });
  // the boss pile on top of the dump hill
  const D = ZONES[5];
  const boss = ['car', 'boat', 'car', 'fridge', 'fridge', 'sofa', 'fridge', 'sofa', 'boat', 'car'];
  boss.forEach((k, i) => {
    const a = i * 2.4,
      d = 3 + i * 1.3;
    add(k, D.x + Math.cos(a) * d, D.z + Math.sin(a) * d, 5);
  });
  for (let i = 0; i < 40; i++) {
    const a = R() * TAU,
      d = 4 + R() * 14;
    add(['tyre', 'crate', 'barrel', 'tyre', 'can'][i % 5], D.x + Math.cos(a) * d, D.z + Math.sin(a) * d, 5);
  }
  return out;
})();
// ── the litter carpet: a 2 m grid of tiny bits (caps, wrappers, shards) on every dirty
// patch, plus heaps you chew through layer by layer ──
export const CELL = 2;
export const CELLS = (() => {
  const R = rng(9137);
  const out = [];
  const heaps = [];
  ZONES.forEach((Z, zi) => {
    const nh = zi === 5 ? 16 : zi >= 6 ? 4 : zi === 0 ? 5 : 8;
    for (let t = 0; t < 200 && heaps.filter((h) => h[3] === zi).length < nh; t++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * (Z.r - 10);
      const x = Z.x + Math.cos(a) * d,
        z = Z.z + Math.sin(a) * d;
      if (!clear(x, z, 6) || zoneAt(x, z) !== zi || (zi === 0 && Math.abs(x) < 8 && z > 132)) continue;
      heaps.push([x, z, 3 + R() * 2.5, zi]);
    }
  });
  for (let j = -128; j < 128; j++)
    for (let i = -128; i < 128; i++) {
      const x = i * CELL + 1,
        z = j * CELL + 1;
      const h = landH(x, z);
      if (h < 1.2) continue;
      const zi = zoneAt(x, z);
      let pad = false;
      for (const st of STATIONS) if (Math.hypot(x - st.px, z - st.pz) < PAD_R + 0.5 || Math.hypot(x - st.x, z - st.z) < 4) pad = true;
      for (const g of GATES) if (Math.hypot(x - g.mx, z - g.mz) < 13) pad = true;
      if (pad) continue;
      const n1 = Math.sin(x * 0.09 + zi * 1.7) * Math.sin(z * 0.08 - zi) + Math.sin(x * 0.23 + z * 0.19) * 0.45 + Math.sin(x * 0.04 - z * 0.05 + zi) * 0.5;
      let n = Math.round(Math.max(0, n1 + 0.55 + (R() - 0.5) * 0.5) * 7);
      if (h < 3) n = Math.round(n * (0.4 + h * 0.2));
      if (zi === 0) n = Math.round(n * 0.28);
      // the onboarding stripe: a thick carpet from the start to the first station
      if (zi === 0 && Math.abs(x - Math.sin(z * 0.2) * 1.5) < 3.5 && z > 141 && z < 170) n = 10 + Math.floor(R() * 4);
      let heap = 0;
      for (const [hx, hz, hr, hz2] of heaps) {
        if (hz2 !== zi) continue;
        const d = Math.hypot(x - hx, z - hz);
        if (d < hr) heap = Math.max(heap, Math.round(16 + 19 * (1 - d / hr)));
      }
      if (heap) n = heap;
      n = Math.min(35, n);
      if (n <= 0) continue;
      out.push({ i: out.length, x, z, zn: zi, n0: n, heap: heap > 0 });
    }
  return out;
})();
export const CELL_AT = new Map(CELLS.map((c) => [Math.floor(c.x / CELL) * 1000 + Math.floor(c.z / CELL), c]));
export const ZONE_W = ZONES.map((_, zi) => GEN.filter((o) => o.zn === zi).reduce((a, o) => a + cw(o.k), 0) + CELLS.filter((c) => c.zn === zi).reduce((a, c) => a + c.n0 * BW, 0));

// ── upgrades ──────────────────────────────────────────
export const UPGRADES = [
  { id: 'nozzle', name: '吸嘴', costs: [80, 450, 1400] },
  { id: 'hopper', name: '料斗', costs: [50, 150, 350, 700, 1200] },
  { id: 'tyre', name: '轮胎', costs: [60, 200, 450, 900] },
  { id: 'engine', name: '引擎', costs: [60, 180, 420, 850] },
];
export const NOZZLE_R = [2.1, 2.7, 3.3, 4.0];
export const CAP = [34, 50, 72, 100, 135, 180];
export const STAB = [0, 0.22, 0.4, 0.55, 0.68];
export const SPEED = [7.6, 8.7, 9.8, 10.9, 12];
export const PAINTS = [
  { id: 'sun', name: '阳光黄', body: '#ffc83a', trim: '#ff7a3a', cost: 0 },
  { id: 'mint', name: '薄荷绿', body: '#4fd1a8', trim: '#ffffff', cost: 120 },
  { id: 'coral', name: '珊瑚红', body: '#ff6f61', trim: '#ffe08a', cost: 240 },
  { id: 'sky', name: '天空蓝', body: '#56a8ff', trim: '#ffd23f', cost: 400 },
  { id: 'grape', name: '葡萄紫', body: '#a77aff', trim: '#7fffd4', cost: 650 },
  { id: 'melon', name: '西瓜皮', body: '#3fbf5a', trim: '#ff5a6a', cost: 900 },
];
export const capOf = (s) => CAP[s.up.hopper];
export const multOf = (combo) => 1 + Math.min(2, combo * 0.025);
export const loadFrac = (s) => s.loadW / capOf(s);
export const MAX_FILL = 1.5;
export function riskOf(s) {
  return clamp((loadFrac(s) - 0.6) / 0.9, 0, 1);
}

// ── state ─────────────────────────────────────────────
export function newSave() {
  return { v: 1, cells: '', bricks: 0, earned: 0, up: { nozzle: 0, hopper: 0, tyre: 0, engine: 0 }, paint: 'sun', paints: ['sun'], open: {}, built: {}, zclear: [], gone: '', extra: [], load: [], combo: 0, truck: null, played: 0, dumps: 0, tips: 0 };
}
const enc = (arr) => {
  // gone flags → hex string, 4 per char
  let s = '';
  for (let i = 0; i < arr.length; i += 4) s += ((arr[i] ? 1 : 0) | (arr[i + 1] ? 2 : 0) | (arr[i + 2] ? 4 : 0) | (arr[i + 3] ? 8 : 0)).toString(16);
  return s;
};
const dec = (str, n) => {
  const out = new Array(n).fill(false);
  for (let i = 0; i < (str || '').length; i++) {
    const v = parseInt(str[i], 16) || 0;
    for (let b = 0; b < 4; b++) if (i * 4 + b < n) out[i * 4 + b] = !!(v & (1 << b));
  }
  return out;
};
export function create(save = newSave(), seed = 7) {
  const sv = { ...newSave(), ...save };
  const gone = dec(sv.gone, GEN.length);
  const items = GEN.map((g, i) => ({ ...g, a: !gone[i], gen: true }));
  let nid = GEN.length;
  for (const e of sv.extra || []) items.push({ id: nid++, k: e[0], x: e[1], z: e[2], zn: zoneAt(e[1], e[2]), yaw: e[3] || 0, a: true, src: e[4] || 'tide' });
  const tr = sv.truck || START;
  const s = {
    t: 0,
    rs: seed >>> 0,
    truck: { x: tr.x, z: tr.z, yaw: tr.yaw, v: 0, yr: 0, tip: 0, down: 0, y: 0, pitch: 0, roll: 0, sway: 0 },
    items,
    nid,
    bricks: sv.bricks,
    earned: sv.earned,
    up: { ...newSave().up, ...sv.up },
    paint: sv.paint,
    paints: [...sv.paints],
    open: { ...sv.open },
    built: { ...sv.built },
    zclear: ZONES.map((_, i) => !!sv.zclear[i]),
    load: [...(sv.load || [])],
    loadW: 0,
    loadV: 0,
    combo: sv.combo || 0,
    idle: 0,
    suckCd: 0,
    dump: null,
    gull: { state: 'idle', t: 10, x: 0, z: 0 },
    rain: { on: false, t: 170, k: 0 },
    tideT: 40,
    zone: 0,
    zw: ZONES.map(() => 0),
    ev: [],
    played: sv.played || 0,
    dumps: sv.dumps || 0,
    tips: sv.tips || 0,
    fullT: 0,
    bigT: 0,
    gateT: 0,
    nearGate: null,
    nearBig: null,
    atPad: -1,
    honk: 0,
    bitAcc: 0,
  };
  for (const k of s.load) (s.loadW += KIND[k].w), (s.loadV += KIND[k].v);
  for (const it of items) if (it.a) s.zw[it.zn] += cw(it.k);
  s.cells = new Uint8Array(CELLS.length);
  const cs = sv.cells || '';
  CELLS.forEach((c, i) => {
    const v = cs.length === CELLS.length ? parseInt(cs[i], 36) : c.n0;
    s.cells[i] = isNaN(v) ? c.n0 : Math.min(c.n0, v);
    s.zw[c.zn] += s.cells[i] * BW;
  });
  if (!walkable(s, s.truck.x, s.truck.z)) recoverTruck(s);
  s.truck.y = surfaceY(s, s.truck.x, s.truck.z);
  s.zone = zoneAt(s.truck.x, s.truck.z);
  return s;
}
export function toSave(s, prev = {}) {
  const gone = GEN.map((g, i) => !s.items[i].a);
  const extra = [];
  for (let i = GEN.length; i < s.items.length; i++) {
    const it = s.items[i];
    if (it.a && extra.length < 400) extra.push([it.k, +it.x.toFixed(2), +it.z.toFixed(2), +it.yaw.toFixed(2), it.src]);
  }
  const T = s.truck;
  return {
    ...prev,
    v: 1,
    bricks: s.bricks,
    earned: s.earned,
    up: { ...s.up },
    paint: s.paint,
    paints: [...s.paints],
    open: { ...s.open },
    built: { ...s.built },
    zclear: s.zclear.map((b) => (b ? 1 : 0)),
    gone: enc(gone),
    cells: Array.from(s.cells, (v) => v.toString(36)).join(''),
    extra,
    load: s.dump ? [] : [...s.load],
    combo: Math.round(s.combo),
    truck: T.down > 0 || s.dump ? { x: T.x, z: T.z, yaw: T.yaw } : { x: +T.x.toFixed(2), z: +T.z.toFixed(2), yaw: +T.yaw.toFixed(3) },
    played: Math.round(s.played),
    dumps: s.dumps,
    tips: s.tips,
  };
}
const rnd = (s) => {
  s.rs = (s.rs + 0x6d2b79f5) >>> 0;
  let t = s.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const cleanOf = (s, zi) => clamp(1 - s.zw[zi] / ZONE_W[zi], 0, 1);
export function reachable(s) {
  const r = new Set([0]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of GATES)
      if (s.open[g.id] && r.has(g.a) && !r.has(g.b)) {
        r.add(g.b);
        grew = true;
      }
  }
  return r;
}

// ── walking ───────────────────────────────────────────
export function walkable(s, x, z) {
  if (onBridge(s, x, z)) return true;
  return landH(x, z) > 0.6;
}
// Older saves may contain a truck that slid just beyond the shore while tipped.
function recoverTruck(s) {
  const T = s.truck;
  const reach = reachable(s);
  for (let radius = 0.5; radius <= 12; radius += 0.5) {
    for (let i = 0; i < 32; i++) {
      const angle = i * TAU / 32;
      const x = T.x + radius * Math.cos(angle), z = T.z + radius * Math.sin(angle);
      if (!reach.has(zoneAt(x, z)) || !walkable(s, x, z)) continue;
      if (solids(s, x, z).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 1.4)) continue;
      T.x = x;
      T.z = z;
      return;
    }
  }
  const pads = STATIONS.filter(st => reach.has(st.zone));
  const distance = st => Math.hypot(T.x - st.px, T.z - st.pz);
  const pad = pads.reduce((best, st) => distance(st) < distance(best) ? st : best);
  T.x = pad.px;
  T.z = pad.pz;
}
// somewhere litter can land and still be reached
export function litterOk(s, x, z) {
  if (!walkable(s, x, z) || onBridge(s, x, z)) return false;
  for (const [cx, cz, cr] of solids(s, x, z, 10)) if (Math.hypot(x - cx, z - cz) < cr + 1) return false;
  return true;
}
// solid things the truck bumps into: [x, z, r]
export function solids(s, x, z, R = 14) {
  const out = [];
  for (const st of STATIONS) if (Math.abs(st.x - x) < R && Math.abs(st.z - z) < R) out.push([st.x, st.z, 3.6]);
  for (const g of GATES)
    if (g.kind === 'junk' && !s.open[g.id] && Math.abs(g.mx - x) < R + 6 && Math.abs(g.mz - z) < R + 6)
      for (const k of [-1, -0.5, 0, 0.5, 1]) out.push([g.mx - g.uz * k * (NW + 1.5), g.mz + g.ux * k * (NW + 1.5), 3.2]);
  for (const p of PLOTS) if (s.built[p.id] && Math.abs(p.x - x) < R && Math.abs(p.z - z) < R && p.kind !== 'pier' && p.kind !== 'kayak') out.push([p.x, p.z, BUILDS[p.kind].r]);
  const tier = s.up.nozzle;
  for (const it of s.items) if (it.a && KIND[it.k].r > 0.9 && KIND[it.k].tier > tier && Math.abs(it.x - x) < R && Math.abs(it.z - z) < R) out.push([it.x, it.z, KIND[it.k].r]);
  return out;
}
export function nozzleAt(T) {
  return [T.x + Math.sin(T.yaw) * 2.7, T.z + Math.cos(T.yaw) * 2.7];
}

// ── step ──────────────────────────────────────────────
// inp: { x, z } world-space wish (length = throttle ≤ 1), dump, honk
export function step(s, dt, inp = {}) {
  s.t += dt;
  s.played += dt;
  const T = s.truck;
  const lf = loadFrac(s);
  const fill = Math.min(MAX_FILL, lf) / MAX_FILL;
  const rain = s.rain.k;
  // ── the dump sequence (truck parked) ──
  if (s.dump) {
    const D = s.dump;
    D.t += dt;
    if (!D.paid && D.t >= D.dur * 0.55) {
      D.paid = true;
      s.ev.push({ k: 'pay', got: D.got, mult: D.mult, n: D.n, st: D.st, big: D.big });
    }
    if (D.t >= D.dur) {
      s.dump = null;
      s.ev.push({ k: 'dumpEnd' });
    }
    T.v = 0;
    T.yr = 0;
    weather(s, dt);
    return s;
  }
  // ── tipped over: lie there, then bounce back up ──
  if (T.down > 0) {
    T.down -= dt;
    T.v *= Math.exp(-dt * 4);
    const x = T.x + Math.sin(T.yaw) * T.v * dt;
    const z = T.z + Math.cos(T.yaw) * T.v * dt;
    if (walkable(s, x, z)) {
      T.x = x;
      T.z = z;
    } else T.v = 0;
    if (T.down <= 0) {
      T.down = 0;
      T.tip = 0;
      s.ev.push({ k: 'upright', x: T.x, z: T.z });
    }
    weather(s, dt);
    return s;
  }
  // ── driving ──
  const ix = inp.x || 0,
    iz = inp.z || 0;
  const m = Math.min(1, Math.hypot(ix, iz));
  const vmax = SPEED[s.up.engine] * (1 - 0.28 * fill) * (1 - rain * 0.06);
  const acc = 13 * (1 - 0.45 * fill);
  const turn = 2.7 * (1 - 0.38 * fill) * (1 - rain * 0.15);
  let want = 0;
  const y0 = T.yaw;
  if (m > 0.12) {
    const ty = Math.atan2(ix, iz);
    let d = ty - T.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const tr = turn * (0.45 + 0.55 * Math.min(1, Math.abs(T.v) / 4 + 0.3));
    T.yaw += clamp(d, -tr * dt, tr * dt);
    want = vmax * m * clamp(Math.cos(d) * 0.8 + 0.35, 0.3, 1);
  }
  if (want > T.v) T.v = Math.min(want, T.v + acc * dt);
  else T.v = Math.max(want, T.v - (m > 0.12 ? acc * 1.2 : 16) * dt);
  T.yr = T.yr + ((T.yaw - y0) / Math.max(dt, 1e-4) - T.yr) * Math.min(1, dt * 12);
  // move with simple collision: water, walls, big junk
  const nx = T.x + Math.sin(T.yaw) * T.v * dt,
    nz = T.z + Math.cos(T.yaw) * T.v * dt;
  let px = T.x,
    pz = T.z;
  if (walkable(s, nx, nz)) (px = nx), (pz = nz);
  else {
    // slide along the shore instead of sticking to it
    const e = 0.8;
    let gx = landH(T.x + e, T.z) - landH(T.x - e, T.z),
      gz = landH(T.x, T.z + e) - landH(T.x, T.z - e);
    const gl = Math.hypot(gx, gz) || 1;
    gx /= gl;
    gz /= gl;
    let mx = nx - T.x,
      mz = nz - T.z;
    const into = mx * gx + mz * gz;
    if (into < 0) (mx -= into * gx), (mz -= into * gz);
    if (walkable(s, T.x + mx, T.z + mz)) (px = T.x + mx), (pz = T.z + mz);
    else if (walkable(s, nx, T.z)) px = nx;
    else if (walkable(s, T.x, nz)) pz = nz;
    T.v *= Math.exp(-dt * 3);
  }
  let bumped = false;
  for (const [cx, cz, cr] of solids(s, px, pz)) {
    const dx = px - cx,
      dz = pz - cz,
      d = Math.hypot(dx, dz),
      rr = cr + 1.4;
    if (d < rr) {
      const k = (rr - d) / (d || 1);
      const qx = px + dx * k,
        qz = pz + dz * k;
      if (walkable(s, qx, qz)) (px = qx), (pz = qz);
      bumped = true;
    }
  }
  if (bumped) T.v *= Math.exp(-dt * 6);
  T.x = px;
  T.z = pz;
  // ground: height, pitch and roll from the slope
  const gy = surfaceY(s, T.x, T.z);
  const fx = Math.sin(T.yaw),
    fz = Math.cos(T.yaw);
  const hf = surfaceY(s, T.x + fx * 1.8, T.z + fz * 1.8) - surfaceY(s, T.x - fx * 1.8, T.z - fz * 1.8);
  const hs = surfaceY(s, T.x + fz * 1.2, T.z - fx * 1.2) - surfaceY(s, T.x - fz * 1.2, T.z + fx * 1.2);
  const bumpV = Math.abs(gy - T.y) / Math.max(dt, 1e-3);
  T.y = gy;
  T.pitch = Math.atan2(hf, 3.6);
  T.roll = Math.atan2(hs, 2.4);
  // ── tipping: overloaded + sharp turns / slopes / rain ──
  const risk = riskOf(s);
  const lat = Math.abs(T.v * T.yr);
  const drive = (lat / 13 + Math.abs(T.roll) * 2.2 + Math.min(0.4, bumpV * 0.04)) * risk * (1 + rain * 0.6) * (1 - STAB[s.up.tyre]);
  if (drive > 0.42) T.tip = Math.min(1, T.tip + (drive - 0.42) * dt * 2.6);
  else T.tip = Math.max(0, T.tip - dt * (0.5 + (0.42 - drive)));
  T.sway += (clamp(T.yr * T.v * 0.015 * (0.4 + fill), -0.35, 0.35) - T.sway) * Math.min(1, dt * 5);
  if (T.tip > 0.45 && !s._warned) {
    s._warned = true;
    s.ev.push({ k: 'wobble' });
  }
  if (T.tip < 0.2) s._warned = false;
  if (T.tip >= 1) tipOver(s);
  // ── suction ──
  s.suckCd -= dt;
  s.idle += dt;
  const [nxz, nzz] = nozzleAt(T);
  const R = NOZZLE_R[s.up.nozzle];
  const tier = s.up.nozzle;
  const cap = capOf(s);
  s.nearBig = null;
  s.bigT -= dt;
  s.fullT -= dt;
  for (const it of s.items) {
    if (!it.a) continue;
    const dx = it.x - nxz,
      dz = it.z - nzz;
    if (Math.abs(dx) > R + 3 || Math.abs(dz) > R + 3) continue;
    const K = KIND[it.k];
    const d = Math.hypot(dx, dz) - K.r * 0.6;
    const under = Math.hypot(it.x - T.x, it.z - T.z) < 1.7;
    if (d > R && !under) continue;
    if (K.tier > tier) {
      s.nearBig = it;
      if (s.bigT <= 0) {
        s.bigT = 4;
        s.ev.push({ k: 'tooBig', id: it.id, tier: K.tier, x: it.x, z: it.z });
      }
      continue;
    }
    if (s.loadW + K.w > cap * MAX_FILL) {
      if (s.fullT <= 0) {
        s.fullT = 2.5;
        s.ev.push({ k: 'full', x: T.x, z: T.z });
      }
      continue;
    }
    if (s.suckCd > 0) break;
    suck(s, it);
    s.suckCd = K.w >= 8 ? 0.35 : 0.055;
  }
  // the carpet: every cell under the nozzle loses bits fast (heaps take a moment)
  if (s.suckCd <= 0.05) {
    const take = Math.max(1, Math.round(dt * 60));
    const hit = [];
    let got = 0;
    const R2 = R + 0.6;
    for (let gx = Math.floor((nxz - R2) / CELL); gx <= Math.floor((nxz + R2) / CELL); gx++)
      for (let gz = Math.floor((nzz - R2) / CELL); gz <= Math.floor((nzz + R2) / CELL); gz++) {
        const c = CELL_AT.get(gx * 1000 + gz);
        if (!c || !s.cells[c.i]) continue;
        if (Math.hypot(c.x - nxz, c.z - nzz) > R2 && Math.hypot(c.x - T.x, c.z - T.z) > 1.8) continue;
        if (s.loadW + BW * take > cap * MAX_FILL) {
          if (s.fullT <= 0) {
            s.fullT = 2.5;
            s.ev.push({ k: 'full', x: T.x, z: T.z });
          }
          break;
        }
        const n = Math.min(s.cells[c.i], take);
        s.cells[c.i] -= n;
        s.zw[c.zn] -= n * BW;
        s.loadW += n * BW;
        s.loadV += n * BV;
        s.bitAcc += n;
        got += n;
        hit.push([c.i, n]);
      }
    if (got) {
      while (s.bitAcc >= BITS_PER) {
        s.bitAcc -= BITS_PER;
        // keep the hopper list in step with the weight (the pile shows a clump per 8 bits)
        s.load.push('bit');
      }
      s.combo += got * 0.04;
      s.idle = 0;
      s.ev.push({ k: 'bits', n: got, hit, combo: Math.round(s.combo) });
      const zc = CELLS[hit[0][0]].zn;
      checkClear(s, zc);
    }
  }
  // combo cools down when you stop collecting
  if (s.idle > 4.5) s.combo = Math.max(0, s.combo - dt * 0.8);
  // ── junk walls: a strong enough nozzle sucks the whole wall apart ──
  s.nearGate = null;
  for (const g of GATES) {
    if (g.kind !== 'junk' || s.open[g.id]) continue;
    const d = Math.hypot(T.x - g.mx, T.z - g.mz);
    if (d < 17) {
      s.nearGate = g;
      if (tier >= g.tier && d < 13) {
        s.open[g.id] = true;
        const bonus = 30 * g.tier;
        s.bricks += bonus;
        s.earned += bonus;
        s.ev.push({ k: 'gate', id: g.id, bonus, x: g.mx, z: g.mz });
      } else if (s.gateT <= 0 && tier < g.tier) {
        s.gateT = 5;
        s.ev.push({ k: 'gateLocked', id: g.id, tier: g.tier });
      }
    }
  }
  s.gateT -= dt;
  // ── station pad ──
  s.atPad = -1;
  const reach = reachable(s);
  for (let i = 0; i < STATIONS.length; i++) {
    const st = STATIONS[i];
    if (!reach.has(st.zone)) continue;
    if (Math.hypot(T.x - st.px, T.z - st.pz) < PAD_R) s.atPad = i;
  }
  if (inp.dump && s.atPad >= 0 && s.load.length) startDump(s, s.atPad);
  // ── zone ──
  const zi = zoneAt(T.x, T.z);
  if (zi !== s.zone) {
    s.zone = zi;
    s.ev.push({ k: 'zone', i: zi });
  }
  if (inp.honk) honk(s);
  gulls(s, dt);
  weather(s, dt);
  tide(s, dt);
  return s;
}
function suck(s, it) {
  const K = KIND[it.k];
  it.a = false;
  s.zw[it.zn] -= cw(it.k);
  s.load.push(it.k);
  s.loadW += K.w;
  s.loadV += K.v;
  s.combo += K.w >= 8 ? 4 : K.w >= 3 ? 2 : 1;
  s.idle = 0;
  s.ev.push({ k: 'suck', id: it.id, kind: it.k, x: it.x, z: it.z, combo: Math.round(s.combo), gen: !!it.gen });
  if (!it.gen) {
    const i = s.items.indexOf(it);
    if (i >= 0) s.items.splice(i, 1);
  }
  checkClear(s, it.zn);
}
function checkClear(s, zi) {
  if (!s.zclear[zi] && cleanOf(s, zi) >= 0.85) {
    s.zclear[zi] = true;
    // the clean wave sweeps the last of the carpet away
    for (const c of CELLS) if (c.zn === zi && s.cells[c.i]) (s.zw[zi] -= s.cells[c.i] * BW), (s.cells[c.i] = 0);
    const bonus = 60 + zi * 25;
    s.bricks += bonus;
    s.earned += bonus;
    const p = PLOTS.find((q) => q.zone === zi && q.free);
    if (p) s.built[p.id] = true;
    s.ev.push({ k: 'zoneClear', i: zi, bonus, plot: p && p.id, x: s.truck.x, z: s.truck.z });
  }
}
export function startDump(s, si) {
  if (s.dump || !s.load.length) return;
  const n = s.load.length;
  const mult = multOf(s.combo);
  const got = Math.round(s.loadV * mult);
  const st = STATIONS[si];
  const T = s.truck;
  T.v = 0;
  // park on the pad, tail to the machine
  T.x = st.px;
  T.z = st.pz;
  T.yaw = st.face;
  const lf = loadFrac(s);
  s.dump = { t: 0, dur: 1.6 + Math.min(1.2, n * 0.015), got, mult, n, st: si, paid: false, load: s.load.slice(), big: lf >= 1.0 || mult >= 2 };
  s.ev.push({ k: 'dump', st: si, n, mult, got, load: s.dump.load, big: s.dump.big });
  // Bank the payout together with clearing the hopper. The pay event cues the animation.
  s.bricks += got;
  s.earned += got;
  s.dumps++;
  s.load = [];
  s.loadW = 0;
  s.loadV = 0;
  s.bitAcc = 0;
  s.combo = 0;
  s.idle = 0;
  s.truck.tip = 0;
}
export function tipOver(s) {
  const T = s.truck;
  const spilled = [];
  let lost = 0;
  for (const k of s.load) {
    const a = rnd(s) * TAU,
      d = 2.5 + rnd(s) * 6.5;
    const x = T.x + Math.cos(a) * d,
      z = T.z + Math.sin(a) * d;
    if (!litterOk(s, x, z)) {
      lost++;
      spilled.push(null);
      continue;
    }
    const it = { id: s.nid++, k, x, z, zn: zoneAt(x, z), yaw: rnd(s) * TAU, a: true, src: 'spill' };
    s.items.push(it);
    s.zw[it.zn] += cw(k);
    spilled.push(it.id);
  }
  s.ev.push({ k: 'tip', x: T.x, z: T.z, yaw: T.yaw, side: T.yr >= 0 ? 1 : -1, n: s.load.length, lost, load: s.load.slice(), ids: spilled });
  s.tips++;
  s.load = [];
  s.loadW = 0;
  s.loadV = 0;
  s.bitAcc = 0;
  s.combo = 0;
  T.down = 2.1;
  T.tip = 1;
}
export function honk(s) {
  if (s.honk > s.t) return;
  s.honk = s.t + 0.6;
  s.ev.push({ k: 'honk', x: s.truck.x, z: s.truck.z });
  if (s.gull.state === 'warn') {
    s.gull.state = 'leave';
    s.gull.t = 1.2;
    s.ev.push({ k: 'gullScared', x: s.gull.x, z: s.gull.z });
  }
}
// gulls dive at an overloaded open hopper and snatch a beakful
function gulls(s, dt) {
  const G = s.gull,
    T = s.truck;
  G.t -= dt;
  if (G.state === 'idle') {
    if (loadFrac(s) < 1.0 || T.down > 0) {
      G.t = Math.max(G.t, 6);
      return;
    }
    if (G.t <= 0) {
      G.state = 'warn';
      G.t = 2.2;
      s.ev.push({ k: 'gullWarn' });
    }
  } else if (G.state === 'warn') {
    G.x = T.x;
    G.z = T.z;
    if (G.t <= 0) {
      const n = Math.min(s.load.length, 2 + Math.floor(rnd(s) * 3));
      const took = s.load.splice(s.load.length - n, n);
      for (const k of took) (s.loadW -= KIND[k].w), (s.loadV -= KIND[k].v);
      // dropped somewhere nearby as fresh litter
      const a = rnd(s) * TAU;
      const ids = [];
      for (const k of took) {
        const x = T.x + Math.cos(a) * (14 + rnd(s) * 6) + (rnd(s) - 0.5) * 4,
          z = T.z + Math.sin(a) * (14 + rnd(s) * 6) + (rnd(s) - 0.5) * 4;
        if (!litterOk(s, x, z)) {
          ids.push(null);
          continue;
        }
        const it = { id: s.nid++, k, x, z, zn: zoneAt(x, z), yaw: rnd(s) * TAU, a: true, src: 'spill' };
        s.items.push(it);
        s.zw[it.zn] += cw(k);
        ids.push(it.id);
      }
      s.ev.push({ k: 'gullSteal', n: took.length, x: T.x, z: T.z, kinds: took, ids, ang: a });
      G.state = 'leave';
      G.t = 1.4;
    }
  } else if (G.state === 'leave' && G.t <= 0) {
    G.state = 'idle';
    G.t = 15 + rnd(s) * 10;
  }
}
function weather(s, dt) {
  const W = s.rain;
  W.t -= dt;
  if (W.t <= 0) {
    W.on = !W.on;
    W.t = W.on ? 35 + rnd(s) * 15 : 150 + rnd(s) * 80;
    s.ev.push({ k: W.on ? 'rain' : 'sun' });
  }
  W.k += ((W.on ? 1 : 0) - W.k) * Math.min(1, dt * 0.5);
}
// the sea washes a little litter back onto clean shores
function tide(s, dt) {
  if ((s.tideT -= dt) > 0) return;
  s.tideT = 38 + rnd(s) * 14;
  const reach = reachable(s);
  for (let zi = 0; zi < ZONES.length; zi++) {
    if (!s.zclear[zi] || !reach.has(zi)) continue;
    let n = 0;
    for (const it of s.items) if (it.a && it.src === 'tide' && it.zn === zi) n++;
    if (n >= 10) continue;
    const Z = ZONES[zi];
    const k = 2 + Math.floor(rnd(s) * 2);
    let made = 0;
    const a0 = rnd(s) * TAU;
    for (let t = 0; t < 40 && made < k; t++) {
      const a = a0 + (rnd(s) - 0.5) * 0.5;
      let d = Z.r * 1.05;
      let x = Z.x + Math.cos(a) * d,
        z = Z.z + Math.sin(a) * d;
      for (let q = 0; q < 30 && landH(x, z) < 1.4; q++) {
        d -= 0.8;
        x = Z.x + Math.cos(a) * d;
        z = Z.z + Math.sin(a) * d;
      }
      if (zoneAt(x, z) !== zi || !litterOk(s, x, z)) continue;
      const kk = ['bottle', 'can', 'bag', 'net'][Math.floor(rnd(s) * 4)];
      const it = { id: s.nid++, k: kk, x: x + (rnd(s) - 0.5) * 3, z: z + (rnd(s) - 0.5) * 3, zn: zi, yaw: rnd(s) * TAU, a: true, src: 'tide' };
      s.items.push(it);
      s.zw[zi] += cw(kk);
      made++;
    }
    if (made) s.ev.push({ k: 'tide', zone: zi, n: made });
  }
}

// ── spending ──────────────────────────────────────────
export function upCost(s, id) {
  const u = UPGRADES.find((o) => o.id === id);
  return u.costs[s.up[id]];
}
export function buy(s, id) {
  const c = upCost(s, id);
  if (c == null || s.bricks < c) return false;
  s.bricks -= c;
  s.up[id]++;
  s.ev.push({ k: 'upgrade', id, lv: s.up[id] });
  return true;
}
export function buyPaint(s, id) {
  const p = PAINTS.find((o) => o.id === id);
  if (!p) return false;
  if (!s.paints.includes(id)) {
    if (s.bricks < p.cost) return false;
    s.bricks -= p.cost;
    s.paints.push(id);
  }
  s.paint = id;
  s.ev.push({ k: 'paint', id });
  return true;
}
// plots open once their zone is clean; bridges once the near side is reachable
export function plotOpen(s, p) {
  return s.zclear[p.zone] && !s.built[p.id];
}
export function build(s, id) {
  const g = GATES.find((o) => o.id === id);
  if (g) {
    if (s.open[id] || !reachable(s).has(g.a) || s.bricks < g.cost) return false;
    s.bricks -= g.cost;
    s.open[id] = true;
    s.ev.push({ k: 'bridge', id });
    return true;
  }
  const p = PLOTS.find((o) => o.id === id);
  if (!p || !plotOpen(s, p) || s.bricks < p.cost) return false;
  s.bricks -= p.cost;
  s.built[id] = true;
  s.ev.push({ k: 'build', id });
  return true;
}
export function builtCount(s) {
  return Object.keys(s.built).length;
}

// ── route finding for bots and the guide arrow ─────────
export function route(s, from, to) {
  // BFS over open gates; returns waypoints (neck ends)
  if (from === to) return [];
  const prev = new Map([[from, null]]);
  const q = [from];
  while (q.length) {
    const z = q.shift();
    for (const g of GATES) {
      if (!s.open[g.id]) continue;
      const nb = g.a === z ? g.b : g.b === z ? g.a : -1;
      if (nb < 0 || prev.has(nb)) continue;
      prev.set(nb, [z, g]);
      q.push(nb);
    }
  }
  if (!prev.has(to)) return null;
  const pts = [];
  let z = to;
  while (prev.get(z)) {
    const [pz, g] = prev.get(z);
    const fwd = g.a === pz;
    const A = fwd ? [g.x0, g.z0] : [g.x1, g.z1],
      B = fwd ? [g.x1, g.z1] : [g.x0, g.z0];
    pts.unshift(A, B);
    z = pz;
  }
  return pts;
}

// nearest patch of carpet worth driving to (bots and the guide arrow)
export function nearestDirt(s, x, z, reach, minN = 4, zonePen = null) {
  let best = null,
    bd = 1e9;
  for (const c of CELLS) {
    const n = s.cells[c.i];
    if (n < minN || !reach.has(c.zn)) continue;
    let d = Math.abs(c.x - x) + Math.abs(c.z - z) - n * 0.3;
    if (zonePen) d += zonePen(c.zn);
    if (d < bd) (bd = d), (best = c);
  }
  return best;
}
