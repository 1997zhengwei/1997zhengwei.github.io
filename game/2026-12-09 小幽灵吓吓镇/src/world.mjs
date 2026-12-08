// 小幽灵吓吓镇 — the town. Pure data + maths (runs in node for the checks).
// x runs east, z runs south (+z), y is up, metres. Flat ground at y = 0.
// One street along x at z = 0, houses on both sides, a fountain square in the
// south middle, parks behind the houses and a little graveyard in the north-east.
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
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const MAP = { x0: -35, x1: 35, z0: -35, z1: 35 };
export const ROAD = { z0: -3, z1: 3, walk: 5 }; // road, then sidewalks out to ±5
export const SQUARE = { x0: -8, x1: 8, z0: 6, z1: 22 };
export const FOUNTAIN = { x: 0, z: 14, r: 2.6 };
export const POND = { x: 21, z: 27, r: 4.2 };
export const GRAVE = { x0: 5, x1: 34, z0: -34, z1: -20 };
export const SPAWN = { x: 22.5, z: -27.5 };
// the crooked haunted house in the graveyard: float into its door to bank your fear
export const HOME = { x: 29.6, z: -28.4, w: 5.2, d: 4.6, h: 3.4 };
export const HOME_DOOR = { x: HOME.x - HOME.w / 2 - 1.1, z: HOME.z };

// ── houses (axis-aligned boxes) ──────────────────────────
const WALLS = ['#ffd9b0', '#cfe6ff', '#ffe7a3', '#ffc9d6', '#d6f0c8', '#e8d6ff', '#fff1dc', '#bfe8e4', '#ffd0a8'];
const ROOFS = ['#d8584a', '#4a74c8', '#3f9a6a', '#8a5ac0', '#e07a3a', '#c8485e', '#3a8ab0', '#b0603a', '#5a6ac8'];
export const HOUSES = [];
{
  const north = [-26, -13, 0, 13, 26];
  const south = [-26, -13, 13, 26];
  let i = 0;
  for (const x of north) {
    const w = i % 2 ? 7.4 : 8,
      d = 7;
    HOUSES.push({ x, z: -12.5, w, d, h: i % 3 === 1 ? 4.6 : 3.3, face: 1, wall: WALLS[i], roof: ROOFS[i], i });
    i++;
  }
  for (const x of south) {
    const w = i % 2 ? 7.4 : 8,
      d = 7;
    HOUSES.push({ x, z: 12.5, w, d, h: i % 3 === 0 ? 4.6 : 3.3, face: -1, wall: WALLS[i], roof: ROOFS[i], i });
    i++;
  }
}

// ── colliders ────────────────────────────────────────────
// box: {kind:'box', x0,x1,z0,z1,h,tag} · circle: {kind:'cyl', x,z,r,h,tag}
export const SOLIDS = [];
const box = (x0, x1, z0, z1, h, tag) => SOLIDS.push({ kind: 'box', x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), h, tag });
const cyl = (x, z, r, h, tag) => SOLIDS.push({ kind: 'cyl', x, z, r, h, tag });
for (const H of HOUSES) box(H.x - H.w / 2, H.x + H.w / 2, H.z - H.d / 2, H.z + H.d / 2, H.h + 2, 'house');
// picket fences in front of every house (a gate gap at the door)
export const FENCES = [];
for (const H of HOUSES) {
  const fz = H.face > 0 ? H.z + H.d / 2 + 2 : H.z - H.d / 2 - 2;
  FENCES.push({ x0: H.x - H.w / 2 - 0.2, x1: H.x - 1.1, z0: fz - 0.1, z1: fz + 0.1, axis: 'x' });
  FENCES.push({ x0: H.x + 1.1, x1: H.x + H.w / 2 + 0.2, z0: fz - 0.1, z1: fz + 0.1, axis: 'x' });
  // side fences closing the front yard
  for (const sx of [-1, 1]) {
    const x = H.x + sx * (H.w / 2 + 0.2);
    const zA = H.face > 0 ? H.z + H.d / 2 : fz,
      zB = H.face > 0 ? fz : H.z - H.d / 2;
    FENCES.push({ x0: x - 0.1, x1: x + 0.1, z0: zA, z1: zB, axis: 'z' });
  }
}
// the graveyard's low fence, gates on the street side and the park side
FENCES.push({ x0: GRAVE.x0, x1: 18, z0: GRAVE.z1 - 0.1, z1: GRAVE.z1 + 0.1, axis: 'x' });
FENCES.push({ x0: 21, x1: GRAVE.x1, z0: GRAVE.z1 - 0.1, z1: GRAVE.z1 + 0.1, axis: 'x' });
FENCES.push({ x0: GRAVE.x0 - 0.1, x1: GRAVE.x0 + 0.1, z0: GRAVE.z0, z1: -29, axis: 'z' });
FENCES.push({ x0: GRAVE.x0 - 0.1, x1: GRAVE.x0 + 0.1, z0: -25.5, z1: GRAVE.z1, axis: 'z' });
for (const f of FENCES) box(f.x0, f.x1, f.z0, f.z1, 0.9, 'fence');
cyl(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r, 1.2, 'fountain');
cyl(POND.x, POND.z, POND.r, 0.2, 'pond');

// ── props ────────────────────────────────────────────────
const lampsN = [-30, -19.5, -6.5, 6.5, 19.5, 31.5].map((x) => ({ x, z: -4.4 }));
const lampsS = [-30, -19.5, 19.5, 31.5].map((x) => ({ x, z: 4.4 }));
export const LAMPS = [...lampsN, ...lampsS, { x: -7.2, z: 6.8 }, { x: 7.2, z: 6.8 }, { x: -7.2, z: 21.2 }, { x: 7.2, z: 21.2 }, { x: -20, z: -26 }, { x: -8, z: -31 }, { x: -22, z: 26 }, { x: 28, z: 20 }, { x: 19.5, z: -23 }];
export const BINS = [
  { x: -9.6, z: -4.6 },
  { x: 9.8, z: 4.6 },
  { x: -6.8, z: 18 },
  { x: 19.2, z: -18 },
  { x: -15, z: 24 },
];
export const CART = { x: 5.6, z: 19.4 }; // a roast sweet potato cart, facing -x
export const BUS = { x: -19.5, z: -5.4 }; // bus stop shelter, facing +z
export const TVS = [
  { x: CART.x - 0.2, z: CART.z - 1.3, face: -Math.PI / 2 },
  { x: BUS.x + 1.6, z: BUS.z - 0.2, face: 0 },
];
box(CART.x - 0.8, CART.x + 0.8, CART.z - 1.2, CART.z + 1.2, 1.6, 'cart');
box(BUS.x - 2, BUS.x + 2, BUS.z - 0.9, BUS.z - 0.5, 2.4, 'bus');
// benches: {x, z, r (facing yaw)} — sitters sit on them
export const BENCHES = [
  { x: -5.2, z: 14, r: Math.PI / 2 },
  { x: 5.2, z: 14, r: -Math.PI / 2 },
  { x: 0, z: 8.6, r: 0 },
  { x: -24, z: -24.5, r: 0 },
  { x: -12, z: -29, r: 0 },
  { x: -28, z: 21.5, r: Math.PI },
  { x: 14, z: 29.5, r: Math.PI / 2 },
  { x: BUS.x, z: BUS.z, r: 0 },
];
for (const b of BENCHES) {
  if (b === BENCHES[BENCHES.length - 1]) continue;
  const c = Math.abs(Math.sin(b.r)) > 0.5;
  box(b.x - (c ? 0.3 : 0.8), b.x + (c ? 0.3 : 0.8), b.z - (c ? 0.8 : 0.3), b.z + (c ? 0.8 : 0.3), 0.5, 'bench');
}
box(HOME.x - HOME.w / 2, HOME.x + HOME.w / 2, HOME.z - HOME.d / 2, HOME.z + HOME.d / 2, HOME.h + 2, 'home');
// gravestones
export const GRAVES = [];
{
  const r = rng(77);
  for (let z = -31.5; z <= -23; z += 3.6)
    for (let x = 8.5; x <= 32; x += 3.4) {
      if (Math.abs(x - 19.5) < 2.4) continue; // the middle path
      if (Math.abs(x - HOME.x) < HOME.w / 2 + 2.6 && Math.abs(z - HOME.z) < HOME.d / 2 + 2.2) continue; // the house
      if (Math.abs(x - SPAWN.x) < 1.6 && Math.abs(z - SPAWN.z) < 1.6) continue;
      GRAVES.push({ x: x + (r() - 0.5) * 0.8, z: z + (r() - 0.5) * 0.6, r: (r() - 0.5) * 0.3, k: Math.floor(r() * 3), s: 0.85 + r() * 0.3 });
    }
  for (const g of GRAVES) box(g.x - 0.45, g.x + 0.45, g.z - 0.18, g.z + 0.18, 0.9, 'grave');
}
// trees: parks behind the houses, round leafy ones and a few pines by the graves
export const TREES = [];
{
  const r = rng(11);
  const areas = [
    [-34, -2, -34, -19.5, 14],
    [-34, -9, 17.5, 34, 10],
    [9, 34, 17.5, 34, 8],
    [5.5, 34, -34, -21, 6],
    [-34, 34, -18.5, -17, 0],
  ];
  for (const [x0, x1, z0, z1, n] of areas) {
    let tries = 0,
      made = 0;
    while (made < n && tries++ < 400) {
      const x = x0 + r() * (x1 - x0),
        z = z0 + r() * (z1 - z0);
      if (clearance(x, z) < 1.6) continue;
      if (TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 3.6)) continue;
      if (LAMPS.some((l) => Math.hypot(l.x - x, l.z - z) < 2)) continue;
      if (BENCHES.some((l) => Math.hypot(l.x - x, l.z - z) < 2.4)) continue;
      if (BINS.some((l) => Math.hypot(l.x - x, l.z - z) < 1.6)) continue;
      if (Math.abs(x - SPAWN.x) < 3 && Math.abs(z - SPAWN.z) < 3) continue;
      const pine = x > 5 && z < -20;
      TREES.push({ x, z, s: 0.85 + r() * 0.45, pine, c: Math.floor(r() * 3) });
      made++;
    }
  }
  for (const t of TREES) cyl(t.x, t.z, 0.32 * t.s, 3, 'tree');
}

// ── collision helpers ────────────────────────────────────
export function clearance(x, z, tags = null) {
  let best = Infinity;
  for (const o of SOLIDS) {
    if (tags && !tags.includes(o.tag)) continue;
    let d;
    if (o.kind === 'box') {
      const dx = Math.max(o.x0 - x, 0, x - o.x1),
        dz = Math.max(o.z0 - z, 0, z - o.z1);
      d = dx || dz ? Math.hypot(dx, dz) : -Math.min(x - o.x0, o.x1 - x, z - o.z0, o.z1 - z);
    } else d = Math.hypot(x - o.x, z - o.z) - o.r;
    if (d < best) best = d;
  }
  return best;
}
export const GHOST_TAGS = ['house', 'fence', 'bus', 'cart'];
// push a circle (x, z, r) out of solids. tags: which solids count (null = all).
// returns {x, z, hit}
export function collide(x, z, r, tags = null) {
  let hit = false;
  for (let it = 0; it < 2; it++)
    for (const o of SOLIDS) {
      if (tags && !tags.includes(o.tag)) continue;
      if (o.kind === 'box') {
        if (x < o.x0 - r || x > o.x1 + r || z < o.z0 - r || z > o.z1 + r) continue;
        const cx = clamp(x, o.x0, o.x1),
          cz = clamp(z, o.z0, o.z1);
        let dx = x - cx,
          dz = z - cz;
        const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        hit = true;
        if (d > 1e-6) {
          x = cx + (dx / d) * r;
          z = cz + (dz / d) * r;
        } else {
          // centre inside the box: leave by the nearest side
          const m = [x - o.x0, o.x1 - x, z - o.z0, o.z1 - z];
          const k = m.indexOf(Math.min(...m));
          if (k === 0) x = o.x0 - r;
          else if (k === 1) x = o.x1 + r;
          else if (k === 2) z = o.z0 - r;
          else z = o.z1 + r;
        }
      } else {
        const dx = x - o.x,
          dz = z - o.z,
          d = Math.hypot(dx, dz);
        if (d >= o.r + r) continue;
        hit = true;
        const k = d > 1e-6 ? (o.r + r) / d : 0;
        if (k) {
          x = o.x + dx * k;
          z = o.z + dz * k;
        } else x = o.x + o.r + r;
      }
    }
  x = clamp(x, MAP.x0 + r, MAP.x1 - r);
  z = clamp(z, MAP.z0 + r, MAP.z1 - r);
  return { x, z, hit };
}
export function inHouse(x, z, pad = 0) {
  for (const H of HOUSES) if (Math.abs(x - H.x) < H.w / 2 + pad && Math.abs(z - H.z) < H.d / 2 + pad) return H;
  return null;
}
// does the segment a→b cross a house? (line of sight for flashlights)
export function blockedLOS(ax, az, bx, bz) {
  for (const H of HOUSES) {
    const x0 = H.x - H.w / 2,
      x1 = H.x + H.w / 2,
      z0 = H.z - H.d / 2,
      z1 = H.z + H.d / 2;
    // slab test
    let t0 = 0,
      t1 = 1;
    const dx = bx - ax,
      dz = bz - az;
    let ok = true;
    for (const [p, d, lo, hi] of [
      [ax, dx, x0, x1],
      [az, dz, z0, z1],
    ]) {
      if (Math.abs(d) < 1e-9) {
        if (p < lo || p > hi) ok = false;
      } else {
        let ta = (lo - p) / d,
          tb = (hi - p) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) ok = false;
      }
    }
    if (ok) return true;
  }
  return false;
}

// ── walking graph: a grid of clear points, 8-way links ───
export const NAV = { step: 2.5, nodes: [], nx: 0 };
{
  const st = NAV.step;
  const xs = [];
  for (let x = MAP.x0 + 1.25; x < MAP.x1; x += st) xs.push(x);
  NAV.nx = xs.length;
  for (let j = 0; j < xs.length; j++)
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i],
        z = xs[j];
      const ok = clearance(x, z) > 0.75;
      NAV.nodes.push({ i, j, x, z, ok, n: [], id: j * xs.length + i });
    }
  const segClear = (a, b) => {
    for (let k = 1; k < 4; k++) {
      const t = k / 4;
      if (clearance(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) < 0.6) return false;
    }
    return true;
  };
  for (const a of NAV.nodes) {
    if (!a.ok) continue;
    for (const [di, dj] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 1],
    ]) {
      const i = a.i + di,
        j = a.j + dj;
      if (i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nx) continue;
      const b = NAV.nodes[j * NAV.nx + i];
      if (!b.ok || !segClear(a, b)) continue;
      a.n.push(b.id);
      b.n.push(a.id);
    }
  }
  // keep the biggest connected piece only
  const seen = new Int32Array(NAV.nodes.length).fill(-1);
  let bestC = -1,
    bestN = 0,
    c = 0;
  for (const a of NAV.nodes) {
    if (!a.ok || seen[a.id] >= 0) continue;
    const q = [a.id];
    seen[a.id] = c;
    let n = 0;
    while (q.length) {
      const id = q.pop();
      n++;
      for (const m of NAV.nodes[id].n)
        if (seen[m] < 0) {
          seen[m] = c;
          q.push(m);
        }
    }
    if (n > bestN) {
      bestN = n;
      bestC = c;
    }
    c++;
  }
  for (const a of NAV.nodes) if (a.ok && seen[a.id] !== bestC) a.ok = false;
  for (const a of NAV.nodes) a.n = a.n.filter((m) => NAV.nodes[m].ok);
}
export function nearestNode(x, z) {
  const st = NAV.step;
  const i0 = Math.round((x - MAP.x0 - 1.25) / st),
    j0 = Math.round((z - MAP.z0 - 1.25) / st);
  let best = null,
    bd = Infinity;
  for (let r = 0; r < 6 && !best; r++)
    for (let j = j0 - r; j <= j0 + r; j++)
      for (let i = i0 - r; i <= i0 + r; i++) {
        if (i < 0 || j < 0 || i >= NAV.nx || j >= NAV.nx) continue;
        const n = NAV.nodes[j * NAV.nx + i];
        if (!n.ok) continue;
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
  return best;
}
// breadth-first path over the grid; returns [{x,z}...] ending at (tx, tz)
export function pathTo(sx, sz, tx, tz) {
  const a = nearestNode(sx, sz),
    b = nearestNode(tx, tz);
  if (!a || !b) return [{ x: tx, z: tz }];
  const prev = new Int32Array(NAV.nodes.length).fill(-1);
  prev[a.id] = a.id;
  const q = [a.id];
  let h = 0;
  while (h < q.length) {
    const id = q[h++];
    if (id === b.id) break;
    for (const m of NAV.nodes[id].n)
      if (prev[m] < 0) {
        prev[m] = id;
        q.push(m);
      }
  }
  if (prev[b.id] < 0) return [{ x: tx, z: tz }];
  const out = [];
  for (let id = b.id; id !== a.id; id = prev[id]) out.push({ x: NAV.nodes[id].x, z: NAV.nodes[id].z });
  out.reverse();
  out.push({ x: tx, z: tz });
  return out;
}
export const randomNode = (r) => {
  for (;;) {
    const n = NAV.nodes[Math.floor(r() * NAV.nodes.length)];
    if (n.ok) return n;
  }
};
