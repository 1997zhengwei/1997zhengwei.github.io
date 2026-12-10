// 鸽子邮差 — the town (pure data, no DOM, no three): districts, streets, houses, target windows,
// obstacle lines, cats, mail kiosks, updrafts and wind lanes. Deterministic from one seed.
// Axes: x east, z south, y up. Yaw 0 faces +z; the game starts facing north (yaw = π).
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const sm = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

export const FH = 3.3; // floor height
export const BOUNDS = { x0: -250, x1: 235, z0: -260, z1: 345 };
export const ISLAND = { x: -60, z: 262, r: 64 };
export const CANAL = { x0: 123, x1: 137, z0: -108, z1: 104 };
export const DISTRICTS = [
  { id: 0, name: '老城', box: [-80, -100, 60, 22], pal: ['#ffdfad', '#ffc0cb', '#fff09c', '#bff0d4', '#ffd0a6', '#d8d4ff'], roof: ['#ea5c36', '#d6442c', '#f08a2c'], cloud: 0 },
  { id: 1, name: '运河集市', box: [64, -106, 208, 24], pal: ['#ffd094', '#ffb69c', '#fff2be', '#adeaf4', '#ffdc80', '#f6bee6'], roof: ['#7a4da6', '#2e78c8', '#dc4c36'], cloud: 1 },
  { id: 2, name: '钟楼山', box: [-68, -240, 86, -104], pal: ['#fff3d6', '#d6f0b0', '#ffdcb8', '#ead4ff', '#ffe69e', '#c2e4ff'], roof: ['#3ca054', '#c44a32', '#3568b8'], cloud: 1 },
  { id: 3, name: '港口', box: [-214, -86, -84, 99], pal: ['#d6f2ff', '#ffefc4', '#ffd0c4', '#bcf4dc', '#fff2a4', '#d0dcff'], roof: ['#2276d2', '#f04e32', '#1ea69e'], cloud: 1 },
  { id: 4, name: '远岛', box: [-130, 196, 8, 332], pal: ['#fff4c8', '#ffd2e4', '#ccffe2', '#ffe89c', '#d0ecff', '#ffd2b4'], roof: ['#1eb4aa', '#ff6e3a', '#f5b21a'], cloud: 1 },
];
// streets: axis aligned; kind road (houses both sides), canal (water in the middle), quay (one side)
export const STREETS = [
  { name: '面包街', d: 0, a: [-54, -14], b: [54, -14], w: 6, n: 5, lines: ['laundry', 'wire', 'laundry'] },
  { name: '风车巷', d: 0, a: [-62, -26], b: [-62, -98], w: 5, n: 5, lines: ['laundry', 'laundry', 'wire'] },
  { name: '花窗街', d: 0, a: [-52, -62], b: [56, -62], w: 6, n: 5, lines: ['wire', 'laundry', 'laundry'] },
  { name: '运河岸', d: 1, a: [130, -104], b: [130, 20], w: 9, n: 6, kind: 'canal', lines: ['laundry', 'laundry'] },
  { name: '集市街', d: 1, a: [68, -48], b: [204, -48], w: 6, n: 6, lines: ['tram', 'wire', 'laundry'] },
  { name: '灯笼巷', d: 1, a: [70, -6], b: [204, -6], w: 5, n: 6, lines: ['wire', 'laundry', 'wire'] },
  { name: '坡道街', d: 2, a: [-58, -116], b: [80, -116], w: 5, n: 6, lines: ['wire', 'laundry', 'wire'] },
  { name: '台阶巷', d: 2, a: [-34, -126], b: [-34, -236], w: 5, n: 6, lines: ['laundry', 'wire', 'laundry'] },
  { name: '钟楼街', d: 2, a: [-24, -206], b: [82, -206], w: 5, n: 6, lines: ['wire', 'wire', 'laundry'] },
  { name: '码头街', d: 3, a: [-208, 82], b: [-90, 82], w: 7, n: 6, kind: 'quay', lines: [] },
  { name: '渔网巷', d: 3, a: [-150, 68], b: [-150, -82], w: 5, n: 6, lines: ['net', 'laundry', 'wire', 'net'] },
  { name: '灯塔路', d: 3, a: [-208, -26], b: [-90, -26], w: 5, n: 6, lines: ['laundry', 'wire', 'laundry'] },
  { name: '椰林街', d: 4, a: [-108, 250], b: [-12, 250], w: 5, n: 6, lines: ['laundry', 'laundry'] },
  { name: '海风巷', d: 4, a: [-60, 206], b: [-60, 318], w: 5, n: 6, lines: ['laundry', 'wire'] },
];
STREETS.forEach((st, i) => {
  st.id = i;
  st.kind = st.kind || 'road';
  st.hz = st.a[1] === st.b[1]; // runs along x
});
// mail kiosks (one per district). The post office is the first; letters load while you perch or fly through.
export const PILES = [
  { d: 0, x: 0, z: -1, kind: 'office' },
  { d: 1, x: 106, z: -28, kind: 'kiosk' },
  { d: 2, x: 44, z: -150, kind: 'kiosk' },
  { d: 3, x: -112, z: 58, kind: 'kiosk' },
  { d: 4, x: -36, z: 272, kind: 'kiosk' },
];
export const CLOCK = { x: 14, z: -168, r: 7, h: 46 };
export const LIGHTHOUSE = { x: -168, z: 146, r: 6, h: 30 };
export const PIER = { x0: -174, x1: -162, z0: 96, z1: 142 };
export const WINDMILLS = [
  { id: 0, d: 0, x: -78, z: -42, h: 16, r: 7.2, yaw: Math.PI / 2, phase: 0.2 },
  { id: 1, d: 0, x: -78, z: -84, h: 17.5, r: 7.6, yaw: Math.PI / 2, phase: 2.1 },
];
export const HOT_SPRING = { x: -60, z: 268, r: 9.5 };
export const SHIP = { x: -124, z: 138, yaw: 0.45 };
export const RAINBOW = { ax: -152, az: 98, bx: -66, bz: 196, topY: 38 };
export const CANAL_BOATS = [
  { id: 0, x: 128.4, z0: -88, z1: 86, speed: 5.5, phase: 0, col: '#ff6454', sail: '#fff6e2' },
  { id: 1, x: 131.8, z0: 84, z1: -86, speed: 4.8, phase: 3.1, col: '#2f98e6', sail: '#ffe88a' },
];
export const BALLOONS = [
  { id: 0, d: 0, cx: -12, cz: -38, rx: 18, rz: 14, y: 24, speed: 0.11, phase: 0.4, c1: '#ff5252', c2: '#ffd43b' },
  { id: 1, d: 1, cx: 130, cz: -36, rx: 14, rz: 26, y: 27, speed: 0.09, phase: 1.8, c1: '#3298ff', c2: '#ffffff' },
  { id: 2, d: 2, cx: 14, cz: -168, rx: 26, rz: 22, y: 46, speed: 0.10, phase: 3.2, c1: '#a259ff', c2: '#ffcb3d' },
  { id: 3, d: 3, cx: -146, cz: 34, rx: 22, rz: 24, y: 28, speed: 0.095, phase: 4.6, c1: '#26c485', c2: '#fff2a8' },
  { id: 4, d: 4, cx: -60, cz: 264, rx: 24, rz: 20, y: 26, speed: 0.11, phase: 5.7, c1: '#ff7847', c2: '#5ce1e6' },
];
export function balloonPos(b, t) {
  const a = t * b.speed + b.phase;
  return {
    x: b.cx + Math.cos(a) * b.rx,
    y: b.y + Math.sin(t * 0.7 + b.phase) * 1.6,
    z: b.cz + Math.sin(a) * b.rz,
    yaw: Math.atan2(-Math.sin(a) * b.rx, Math.cos(a) * b.rz),
  };
}
export function canalBoatPos(b, t) {
  const u = (Math.sin(t * 0.08 + b.phase) + 1) * 0.5;
  const z = b.z0 + (b.z1 - b.z0) * u;
  const dir = Math.cos(t * 0.08 + b.phase) * (b.z1 - b.z0) >= 0 ? 0 : Math.PI;
  return { x: b.x, y: WATER_Y + 0.15, z, yaw: dir };
}

export function isSea(x, z) {
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r) return false;
  if (Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 10) return false;
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return false;
  return z > 100 || x < -218;
}
export const inCanal = (x, z) => x > CANAL.x0 && x < CANAL.x1 && z > CANAL.z0 && z < CANAL.z1;
export const isWater = (x, z) => isSea(x, z) || inCanal(x, z);
export const WATER_Y = -0.5;
// ground height: a round hill under the clock district, gentle downs at the edges, the island dome
export function groundH(x, z) {
  if (isWater(x, z)) return -3;
  let h = 0;
  const dh = Math.hypot(x - 10, z + 172);
  h += 15 * sm(1 - dh / 92);
  // rolling fields to the north and east
  h += 7 * sm((-z - 236) / 30) + 5 * sm((x - 212) / 30) * (z < 100 ? 1 : 0);
  if (z > 150) {
    const di = Math.hypot(x - ISLAND.x, z - ISLAND.z);
    h = 0.6 + 3 * sm(1 - di / ISLAND.r);
  }
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) h = 0.6;
  if (Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < 10) h = 1.2;
  return h;
}
export function groundKind(x, z) {
  if (isWater(x, z)) return 'water';
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return 'wood';
  if (z > 150 && Math.hypot(x - ISLAND.x, z - ISLAND.z) > ISLAND.r - 9) return 'sand';
  if (z > 86 && z < 100 && x < -84) return 'quay';
  for (const st of STREETS) {
    const [x0, x1] = [Math.min(st.a[0], st.b[0]), Math.max(st.a[0], st.b[0])];
    const [z0, z1] = [Math.min(st.a[1], st.b[1]), Math.max(st.a[1], st.b[1])];
    if (x > x0 - st.w && x < x1 + st.w && z > z0 - st.w && z < z1 + st.w) return 'street';
  }
  for (const p of PLAZAS) if (Math.hypot(x - p.x, z - p.z) < p.r) return 'plaza';
  if (Math.hypot(x - CLOCK.x, z - CLOCK.z) < 16) return 'plaza';
  if (inBox(x, z, DISTRICTS[0].box, 2) || inBox(x, z, DISTRICTS[1].box, 2) || inBox(x, z, DISTRICTS[3].box, 2)) return 'yard';
  return 'grass';
}
export const PLAZAS = [
  { x: 0, z: 8, r: 15 },
  { x: 106, z: -28, r: 9 },
  { x: 44, z: -150, r: 9 },
  { x: -112, z: 58, r: 9 },
  { x: -36, z: 272, r: 8 },
];
export const inBox = (x, z, b, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
export function districtAt(x, z) {
  for (const D of DISTRICTS) if (inBox(x, z, D.box, 4)) return D.id;
  return -1;
}

// ── houses ─────────────────────────────────────────────
// a house: footprint (cx, cz, sx along x, sz along z), base, wall height h, gable roof with its
// ridge along the street, a facade facing the street (normal nx, nz). Target houses carry one
// window that wants a letter (win = delivery point just outside the glass, sill = perch point).
export const HOUSES = [];
export const TARGETS = []; // window-slot ids that take letters, in street order
export const SLOTS = []; // { id, house, st, d, f, c, win, glass, sill }
const R = rng(20261210);
const reserved = [
  ...PILES.map((p) => (p.kind === 'office' ? [-10, -9, 10, 7] : [p.x - 4, p.z - 4, p.x + 4, p.z + 4])),
  [CLOCK.x - 9, CLOCK.z - 9, CLOCK.x + 9, CLOCK.z + 9],
];
function overlaps(b) {
  for (const r of reserved) if (b[0] < r[2] && b[2] > r[0] && b[1] < r[3] && b[3] > r[1]) return true;
  for (const h of HOUSES) if (b[0] < h.b[2] + 0.4 && b[2] > h.b[0] - 0.4 && b[1] < h.b[3] + 0.4 && b[3] > h.b[1] - 0.4) return true;
  for (const st of STREETS) {
    const x0 = Math.min(st.a[0], st.b[0]) - st.w,
      x1 = Math.max(st.a[0], st.b[0]) + st.w,
      z0 = Math.min(st.a[1], st.b[1]) - st.w,
      z1 = Math.max(st.a[1], st.b[1]) + st.w;
    if (b[0] < x1 && b[2] > x0 && b[1] < z1 && b[3] > z0) return true;
  }
  // every corner on dry land (and the island houses on the island)
  for (const [x, z] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) {
    if (isWater(x, z) || (z > 150 && Math.hypot(x - ISLAND.x, z - ISLAND.z) > ISLAND.r - 10)) return true;
    if (x > CANAL.x0 - 2 && x < CANAL.x1 + 2 && z > CANAL.z0 && z < CANAL.z1) return true;
  }
  return false;
}
for (const st of STREETS) {
  const D = DISTRICTS[st.d];
  const L = st.hz ? Math.abs(st.b[0] - st.a[0]) : Math.abs(st.b[1] - st.a[1]);
  const sides = st.kind === 'quay' ? [-1] : [-1, 1];
  st.houses = [];
  for (const side of sides) {
    let t = 1.5 + R() * 2;
    while (t < L - 5) {
      const w = 7 + Math.round(R() * 3.5),
        dp = 7.5 + R() * 3;
      if (t + w > L - 1) break;
      const u = t + w / 2;
      // along-axis coordinate and the perpendicular offset
      const ax = st.hz ? Math.min(st.a[0], st.b[0]) + u : st.a[0],
        az = st.hz ? st.a[1] : Math.min(st.a[1], st.b[1]) + u;
      const off = side * (st.w + dp / 2 + (st.kind === 'canal' ? 0.2 : 0.4));
      const cx = st.hz ? ax : ax + off,
        cz = st.hz ? az + off : az;
      const sx = st.hz ? w : dp,
        sz = st.hz ? dp : w;
      const b = [cx - sx / 2, cz - sz / 2, cx + sx / 2, cz + sz / 2];
      if (!overlaps(b)) {
        const floors = st.d === 0 && st.id === 0 && Math.abs(cx) < 8 && side < 0 ? 3 : 2 + Math.floor(R() * (st.d === 1 || st.d === 3 ? 3 : 2.6));
        const base = Math.min(groundH(b[0], b[1]), groundH(b[2], b[1]), groundH(b[0], b[3]), groundH(b[2], b[3]), groundH(cx, cz)) - 0.6;
        const h = floors * FH + 1.1;
        const H = {
          id: HOUSES.length,
          st: st.id,
          d: st.d,
          side,
          cx,
          cz,
          sx,
          sz,
          b,
          base,
          h,
          floors,
          roof: 2.4 + R() * 1.6,
          ridgeX: !st.hz, // ridge runs along the street axis → along z when the street runs along z
          nx: st.hz ? 0 : -side,
          nz: st.hz ? -side : 0,
          w,
          dp,
          col: D.pal[Math.floor(R() * D.pal.length)],
          roofCol: D.roof[Math.floor(R() * D.roof.length)],
          trim: R() < 0.5 ? '#ffffff' : '#fff4e0',
          shutter: ['#5aa0d8', '#5cbf7a', '#e8706a', '#f0b040', '#9a7ad8'][Math.floor(R() * 5)],
          cols: w >= 9 ? 3 : 1,
          target: false,
          chimney: R() < 0.6,
          balcony: R() < 0.35,
          seed: R(),
        };
        HOUSES.push(H);
        st.houses.push(H.id);
      }
      t += w + 0.3 + R() * 1.6;
    }
  }
}
// the roof surface height above (x, z) for a house (gable over its footprint)
export function roofAt(H, x, z) {
  const half = (H.ridgeX ? H.sx : H.sz) / 2;
  const off = H.ridgeX ? Math.abs(x - H.cx) : Math.abs(z - H.cz);
  return H.base + H.h + H.roof * clamp(1 - off / (half + 0.6), 0, 1);
}
// pick target houses per street: spread along the street, both sides
for (const st of STREETS) {
  const hs = st.houses.map((i) => HOUSES[i]);
  let pick;
  if (st.id === 0) {
    // tutorial: the house straight across from the post office comes first
    const first = hs.filter((h) => h.side < 0).sort((a, b) => Math.abs(a.cx) - Math.abs(b.cx))[0];
    const rest = hs.filter((h) => h !== first);
    pick = [first, ...spread(rest, st.n - 1)];
  } else pick = spread(hs, st.n);
  st.targets = [];
  pick.forEach((H, hi) => {
    H.target = true;
    H.slots = [];
    // which windows want letters: floors above the shop, 1–3 per house (old town 1–2)
    const wins = windowsOf(H).filter((w) => w.f >= 1);
    let need = st.d === 0 ? 1 + (R() < 0.75 ? 1 : 0) : 2 + (R() < 0.75 ? 1 : 0);
    if (st.id === 0 && hi === 0) need = 1;
    const order = wins.slice().sort(() => R() - 0.5);
    if (st.id === 0 && hi === 0) order.sort((a, b) => b.f - a.f || Math.abs(a.u) - Math.abs(b.u));
    for (const w of order.slice(0, need)) {
      const fx = H.cx + H.nx * (H.sx / 2) + (STREETS[H.st].hz ? w.u : 0),
        fz = H.cz + H.nz * (H.sz / 2) + (STREETS[H.st].hz ? 0 : w.u);
      const wy = H.base + w.f * FH + 1.9;
      const S = {
        id: SLOTS.length,
        house: H.id,
        st: st.id,
        d: st.d,
        f: w.f,
        c: w.c,
        win: { x: fx + H.nx * 1.5, y: wy, z: fz + H.nz * 1.5 },
        glass: { x: fx, y: wy, z: fz },
        sill: { x: fx + H.nx * 0.55, y: wy - 1.05, z: fz + H.nz * 0.55 },
      };
      SLOTS.push(S);
      TARGETS.push(S.id);
      H.slots.push(S.id);
      st.targets.push(S.id);
    }
  });
}
// the window grid of a house front: floor f (0 = ground, with the door), column c at offset u
export function windowsOf(H) {
  const cols = H.w >= 9.5 ? [-0.3, 0, 0.3] : [-0.22, 0.22];
  const out = [];
  for (let f = 0; f < H.floors; f++)
    cols.forEach((k, c) => {
      if (f === 0 && (cols.length === 3 ? c === 1 : c === 0)) return; // the door
      out.push({ f, c, u: k * H.w });
    });
  return out;
}
export const doorOf = (H) => (H.w >= 9.5 ? 0 : -0.22 * H.w);
function spread(hs, n) {
  if (hs.length <= n) return hs.slice();
  const sorted = hs.slice().sort((a, b) => a.cx + a.cz - (b.cx + b.cz));
  const out = [];
  for (let i = 0; i < n; i++) out.push(sorted[Math.floor(((i + 0.5) / n) * sorted.length)]);
  return out;
}
// spatial grid of houses for collision tests
const CELL = 16;
const grid = new Map();
const gk = (i, j) => i * 10007 + j;
for (const H of HOUSES) {
  for (let i = Math.floor((H.b[0] - 1) / CELL); i <= Math.floor((H.b[2] + 1) / CELL); i++)
    for (let j = Math.floor((H.b[1] - 1) / CELL); j <= Math.floor((H.b[3] + 1) / CELL); j++) {
      const k = gk(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(H);
    }
}
export const housesNear = (x, z) => grid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
// solid landmarks as simple boxes/columns: the post office, kiosks, the clock tower, the lighthouse
export const SOLIDS = [];
{
  const P0 = PILES[0];
  SOLIDS.push({ kind: 'office', b: [-9, -8, 9, 6], base: 0, top: 10.2 });
  P0.y = 10.2 + 0.6;
  for (const p of PILES.slice(1)) {
    const g = groundH(p.x, p.z);
    SOLIDS.push({ kind: 'kiosk', b: [p.x - 2.6, p.z - 2.6, p.x + 2.6, p.z + 2.6], base: g, top: g + 7.2 });
    p.y = g + 7.2 + 1.6;
  }
  const cg = groundH(CLOCK.x, CLOCK.z);
  CLOCK.base = cg;
  SOLIDS.push({ kind: 'clock', b: [CLOCK.x - 5, CLOCK.z - 5, CLOCK.x + 5, CLOCK.z + 5], base: cg, top: cg + CLOCK.h });
  SOLIDS.push({ kind: 'light', b: [LIGHTHOUSE.x - 3.6, LIGHTHOUSE.z - 3.6, LIGHTHOUSE.x + 3.6, LIGHTHOUSE.z + 3.6], base: 1.2, top: 1.2 + LIGHTHOUSE.h });
  for (const w of WINDMILLS) {
    const wg = groundH(w.x, w.z);
    w.base = wg;
    SOLIDS.push({ kind: 'windmill', b: [w.x - 3.4, w.z - 3.4, w.x + 3.4, w.z + 3.4], base: wg, top: wg + w.h });
  }
}
export const BELL_ZONE = { x: CLOCK.x, y: CLOCK.base + CLOCK.h - 13, z: CLOCK.z, r: 10.5 };

// ── obstacle lines: laundry, wires, tram cables, fishing nets — strung across streets ──
// each line = list of points (a sagging curve). Hitting one shakes letters loose.
export const LINES = [];
function facade(H, along, y) {
  // a point on the street-facing facade, `along` = offset along the street axis
  const st = STREETS[H.st];
  return { x: (st.hz ? H.cx + along : H.cx + H.nx * (H.sx / 2)), y, z: st.hz ? H.cz + H.nz * (H.sz / 2) : H.cz + along };
}
for (const st of STREETS) {
  if (!st.lines.length) continue;
  const hs = st.houses.map((i) => HOUSES[i]);
  const A = hs.filter((h) => h.side < 0),
    B = hs.filter((h) => h.side > 0);
  const along = (h) => (st.hz ? h.cx : h.cz);
  const used = [];
  let li = 0;
  const cand = A.map((a) => {
    const b = B.slice().sort((p, q) => Math.abs(along(p) - along(a)) - Math.abs(along(q) - along(a)))[0];
    return b && Math.abs(along(b) - along(a)) < 5 ? [a, b] : null;
  }).filter(Boolean);
  // spread lines along the street
  const step = Math.max(1, Math.floor(cand.length / st.lines.length));
  for (let k = 0; k < cand.length && li < st.lines.length; k += step) {
    const [a, b] = cand[k];
    const u = (along(a) + along(b)) / 2;
    if (st.id === 0 && Math.abs(u) < 14) continue; // keep the tutorial crossing clear
    if (used.some((v) => Math.abs(v - u) < 9)) continue;
    const kind = st.lines[li++];
    if (kind === 'tram') continue;
    const lo = a.h < b.h ? a : b;
    const top = Math.min(a.base + a.h, b.base + b.h) - 0.9;
    const y = Math.min(top, Math.max(a.base, b.base) + Math.max(5, lo.h * (0.62 + R() * 0.3)));
    // keep clear of target windows on these two houses
    const pa = facade(a, u - along(a), y),
      pb = facade(b, u - along(b), y + (R() - 0.5) * 1.2);
    used.push(u);
    addLine(kind, pa, pb, st.id);
  }
  if (st.lines.includes('tram')) {
    // a tram cable down the middle of the market street, held by poles
    const z = st.a[1];
    for (let x = st.a[0] + 4; x < st.b[0] - 20; x += 34) {
      if (x + 34 > CANAL.x0 - 3 && x < CANAL.x1 + 3) continue;
      addLine('tram', { x, y: 7.6, z }, { x: Math.min(x + 34, st.b[0] - 4), y: 7.6, z }, st.id, 0.25);
    }
  }
}
function addLine(kind, a, b, st, sagK = 1) {
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  const sag = (kind === 'wire' ? 0.5 : kind === 'net' ? 1.3 : 1.0) * sagK * (L / 12);
  const pts = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    pts.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag, z: a.z + (b.z - a.z) * u });
  }
  LINES.push({ id: LINES.length, kind, pts, st, d: STREETS[st].d, cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2, len: L });
}
// distance from a point to a polyline line
export function lineDist(Ln, x, y, z) {
  let best = 1e9;
  const P = Ln.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i],
      b = P[i + 1];
    const dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z;
    const L2 = dx * dx + dy * dy + dz * dz || 1;
    const u = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / L2, 0, 1);
    const ex = a.x + dx * u - x,
      ey = a.y + dy * u - y,
      ez = a.z + dz * u - z;
    const d = ex * ex + ey * ey + ez * ez;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// ── cats: sitting on ridges and sills; they pounce when you pass low or perch close ──
export const CATS = [];
{
  const per = [2, 4, 4, 5, 3];
  const RC = rng(77);
  for (const D of DISTRICTS) {
    const pool = HOUSES.filter((h) => h.d === D.id && !h.target && !(D.id === 0 && Math.abs(h.cx) < 16 && h.cz > -40 && h.cz < 10));
    for (let i = 0; i < per[D.id] && pool.length; i++) {
      const H = pool.splice(Math.floor(RC() * pool.length), 1)[0];
      const onRidge = RC() < 0.6;
      const y = onRidge ? H.base + H.h + H.roof : H.base + FH + 1.1;
      const x = onRidge ? H.cx : H.cx + H.nx * (H.sx / 2 + 0.6),
        z = onRidge ? H.cz : H.cz + H.nz * (H.sz / 2 + 0.6);
      CATS.push({ id: CATS.length, d: D.id, x, y, z, yaw: Math.atan2(H.nx, H.nz), house: H.id, coat: ['#ff9a4a', '#3a3a44', '#f4f0ea', '#9a8a7a', '#ffcf8a'][CATS.length % 5] });
    }
  }
}

// ── updrafts (warm air over plazas and chimney stacks) and wind lanes ──
export const UPDRAFTS = [];
{
  const cands = [
    [0, 26, 0], [-30, -40, 0], [26, -40, 0], [-66, -110, 2], [96, -70, 1], [170, -26, 1], [160, -76, 1],
    [14, -140, 2], [-10, -186, 2], [56, -186, 2], [-120, 20, 3], [-180, -56, 3], [-100, -60, 3], [-36, 232, 4], [-86, 290, 4],
    [-68, -42, 0], [-68, -84, 0], [HOT_SPRING.x, HOT_SPRING.z, 4],
  ];
  for (const [x, z, d] of cands) {
    if (HOUSES.some((h) => x > h.b[0] - 4 && x < h.b[2] + 4 && z > h.b[1] - 4 && z < h.b[3] + 4)) continue;
    const isSpring = x === HOT_SPRING.x && z === HOT_SPRING.z;
    UPDRAFTS.push({ id: UPDRAFTS.length, x, z, d, r: isSpring ? 8.5 : 4.5, y0: groundH(x, z), top: groundH(x, z) + (isSpring ? 44 : 34), spring: isSpring });
  }
}
export const LANES = [
  { id: 'canal', d: 1, a: { x: 130, y: 9, z: 96 }, b: { x: 130, y: 9, z: -96 }, r: 5.5 },
  { id: 'island', d: 4, a: { x: -150, y: 14, z: 92 }, b: { x: -64, y: 11, z: 204 }, r: 7 },
  { id: 'clock', d: 2, a: { x: -50, y: 30, z: -172 }, b: { x: 74, y: 30, z: -172 }, r: 6 },
];
// Sky Rings (golden spinning aerial boost rings across all 5 districts)
export const RINGS = [
  // Old Town
  { d: 0, x: 0, y: 16, z: -38, yaw: 0, r: 3.8 },
  { d: 0, x: -38, y: 16, z: -62, yaw: Math.PI / 2, r: 3.8 },
  { d: 0, x: -62, y: 18, z: -42, yaw: 0, r: 4.0 },
  { d: 0, x: 32, y: 17, z: -36, yaw: 0.4, r: 3.8 },
  // Canal Market
  { d: 1, x: 130, y: 11, z: 22, yaw: 0, r: 4.2 },
  { d: 1, x: 130, y: 10.5, z: -26, yaw: 0, r: 4.2 },
  { d: 1, x: 130, y: 11, z: -74, yaw: 0, r: 4.2 },
  { d: 1, x: 168, y: 18, z: -48, yaw: Math.PI / 2, r: 3.8 },
  // Clock Hill
  { d: 2, x: 14, y: 34, z: -138, yaw: 0, r: 4.0 },
  { d: 2, x: 42, y: 36, z: -172, yaw: Math.PI / 2, r: 4.0 },
  { d: 2, x: -18, y: 34, z: -172, yaw: Math.PI / 2, r: 4.0 },
  // Harbour & Lighthouse
  { d: 3, x: -150, y: 17, z: 18, yaw: 0, r: 4.0 },
  { d: 3, x: -168, y: 24, z: 114, yaw: 0, r: 4.2 },
  { d: 3, x: -124, y: 20, z: 138, yaw: 0.5, r: 4.2 },
  // Rainbow sea lane & Far Island
  { d: 4, x: -130, y: 19, z: 120, yaw: -0.65, r: 4.6 },
  { d: 4, x: -108, y: 27, z: 148, yaw: -0.65, r: 4.6 },
  { d: 4, x: -86, y: 21, z: 176, yaw: -0.65, r: 4.6 },
  { d: 4, x: -60, y: 24, z: 268, yaw: 0, r: 4.6 },
].map((o, id) => ({ id, ...o }));

// Hidden Golden Feathers (15 scenic exploration collectibles: 3 per district)
export const FEATHERS = [
  // District 0: Old Town
  { d: 0, x: 8, y: 17.5, z: 4, tip: '邮局旗杆顶' },
  { d: 0, x: -72, y: 22, z: -42, tip: '风车巷大风车' },
  { d: 0, x: -62, y: 21, z: -84, tip: '北风车高空' },
  // District 1: Canal Market
  { d: 1, x: 130, y: 4.2, z: -48, tip: '运河拱桥洞' },
  { d: 1, x: 130, y: 4.2, z: -6, tip: '南运河桥影' },
  { d: 1, x: 192, y: 22, z: -48, tip: '集市尽头高空' },
  // District 2: Clock Hill
  { d: 2, x: CLOCK.x, y: CLOCK.base + CLOCK.h + 13.5, z: CLOCK.z, tip: '钟楼金顶' },
  { d: 2, x: -34, y: 27, z: -222, tip: '台阶巷云端' },
  { d: 2, x: 74, y: 31, z: -172, tip: '钟楼顺风口' },
  // District 3: Harbour
  { d: 3, x: LIGHTHOUSE.x, y: 1.2 + LIGHTHOUSE.h + 8.5, z: LIGHTHOUSE.z, tip: '灯塔光顶' },
  { d: 3, x: SHIP.x, y: 21, z: SHIP.z, tip: '大帆船主桅' },
  { d: 3, x: -196, y: 19, z: 76, tip: '港口海风口' },
  // District 4: Far Island
  { d: 4, x: -108, y: 36, z: 148, tip: '跨海彩虹拱顶' },
  { d: 4, x: HOT_SPRING.x, y: 34, z: HOT_SPRING.z, tip: '远岛热泉云端' },
  { d: 4, x: -60, y: 16, z: 318, tip: '海风巷南端' },
].map((o, id) => ({ id, ...o }));
// perch spots: every ridge, every target sill, every kiosk roof
export const PERCHES = [];
for (const H of HOUSES) PERCHES.push({ x: H.cx, y: H.base + H.h + H.roof + 0.15, z: H.cz, kind: 'ridge', house: H.id, d: H.d });
for (const S of SLOTS) {
  const H = HOUSES[S.house];
  PERCHES.push({ x: S.sill.x, y: S.sill.y + 0.2, z: S.sill.z, kind: 'sill', slot: S.id, house: H.id, d: H.d, yaw: Math.atan2(-H.nx, -H.nz) });
}
PILES.forEach((p, i) => PERCHES.push({ x: p.x, y: p.y, z: p.z + (p.kind === 'office' ? -2.5 : 0), kind: 'pile', pile: i, d: p.d, yaw: Math.PI }));
export const START = { x: PILES[0].x, y: PILES[0].y, z: PILES[0].z - 2.5, yaw: Math.PI };
export const TUTOR = TARGETS[0];
