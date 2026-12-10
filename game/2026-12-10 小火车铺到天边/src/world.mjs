// 小火车铺到天边 — the map. Pure JS (no DOM, no three): heights, biomes, water, stations,
// props and cow pastures. Everything is deterministic so node can run the rules.
export const TAU = Math.PI * 2;
export const BOUNDS = { x0: -330, x1: 330, z0: -420, z1: 300 };
export const WATER_Y = -0.7;

export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => a;
  return next;
}
const hash = (x, z) => {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function vnoise(x, z) {
  const xi = Math.floor(x),
    zi = Math.floor(z);
  const fx = x - xi,
    fz = z - zi;
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi),
    b = hash(xi + 1, zi),
    c = hash(xi, zi + 1),
    d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export { sstep };

// ── station types: colour = where passengers want to go ──
export const TYPES = {
  home: { name: '村庄', col: '#ff5a5a', dark: '#c23434' },
  farm: { name: '农场', col: '#62cf45', dark: '#3a9a2a' },
  market: { name: '集市', col: '#ffc43a', dark: '#d08a10' },
  wood: { name: '林场', col: '#b8794a', dark: '#7a4a28' },
  harbour: { name: '港口', col: '#3a9cff', dark: '#1d64c0' },
  resort: { name: '温泉', col: '#b26cff', dark: '#7a3cc8' },
  snow: { name: '雪村', col: '#bff0ff', dark: '#4aa8d0' },
  oasis: { name: '绿洲', col: '#ff8a2a', dark: '#c85a10' },
};
export const TYPE_IDS = Object.keys(TYPES);

// ── water: a meandering river into the east lake ──
export const LAKE = { x: 196, z: -12, r: 62 };
export const riverZ = (x) => 52 + 22 * Math.sin(x / 55) + 10 * Math.sin(x / 23 + 1.3);
const lakeR = (x, z) => LAKE.r + 7 * Math.sin(Math.atan2(z - LAKE.z, x - LAKE.x) * 3 + 1) + 4 * Math.sin(Math.atan2(z - LAKE.z, x - LAKE.x) * 5);
function riverDist(x, z) {
  if (x > LAKE.x - 20) return 1e9;
  return Math.abs(z - riverZ(x));
}
export const RIVER_W = 8.5;

export function biome(x, z) {
  if (z < -250 + 14 * Math.sin(x / 40)) return 'snow';
  if (z < -86 + 8 * Math.sin(x / 31)) return 'hills';
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < lakeR(x, z) + 14) return 'shore';
  if (x > 132 + 10 * Math.sin(z / 27) && z > 128 + 8 * Math.sin(x / 19)) return 'desert';
  if (x < -138 + 12 * Math.sin(z / 33)) return 'forest';
  return 'meadow';
}

function rawHeight(x, z) {
  let h = 1.0 + (vnoise(x / 46, z / 46) - 0.5) * 2.2 + (vnoise(x / 15 + 9, z / 15) - 0.5) * 0.7;
  // hills: rolling bumps that rise to the north
  const hk = sstep(-70, -125, z);
  if (hk > 0) {
    const bump = Math.max(0, Math.sin(x / 21 + 0.6) * Math.sin(z / 17 + 0.3)) * 10 + vnoise(x / 30, z / 30) * 8;
    h += hk * (2 + bump);
  }
  // the snowy mountain range in the far north
  const mk = sstep(-235, -300, z);
  if (mk > 0) {
    const ridge = 1 - Math.abs(vnoise(x / 38 + 3, z / 38) * 2 - 1);
    h += mk * (10 + ridge * 22 + vnoise(x / 12, z / 12) * 4);
  }
  // desert dunes
  if (x > 120 && z > 110) {
    const dk = sstep(120, 160, x) * sstep(110, 150, z);
    h += dk * (Math.sin(x / 9 + Math.sin(z / 13) * 2) * 0.6 + 0.4);
  }
  // river and lake beds
  const rd = riverDist(x, z);
  if (rd < RIVER_W + 6) h = h + (-2.6 - h) * (1 - sstep(RIVER_W - 3.5, RIVER_W + 5, rd));
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z) - lakeR(x, z);
  if (ld < 10) h = h + (-3.2 - h) * (1 - sstep(-6, 9, ld));
  // a soft rim at the edge of the world
  const ed = Math.min(x - BOUNDS.x0, BOUNDS.x1 - x, z - BOUNDS.z0, BOUNDS.z1 - z);
  if (ed < 30) h += (1 - sstep(0, 30, ed)) * 6;
  return h;
}

// ── stations (x, z, type, name). The first two are the tutorial pair. ──
const ST = [
  [-14, 196, 'home', '松果村'],
  [20, 176, 'farm', '苹果园'],
  [-66, 156, 'market', '小集口'],
  [64, 124, 'home', '小桥村'],
  [-118, 214, 'farm', '麦浪坡'],
  [86, 236, 'market', '向日葵'],
  [-8, 112, 'wood', '老橡树'],
  [190, 206, 'oasis', '月牙泉'],
  [242, 262, 'market', '驼铃集'],
  [-196, 146, 'wood', '伐木场'],
  [-262, 228, 'home', '南风村'],
  [-252, 20, 'home', '林间村'],
  [-46, 4, 'market', '石桥镇'],
  [62, -8, 'home', '云朵村'],
  [-140, -36, 'farm', '风车坡'],
  [126, -36, 'harbour', '白帆港'],
  [264, 30, 'harbour', '东湖湾'],
  [-66, -128, 'farm', '牧羊坡'],
  [48, -158, 'resort', '山顶温泉'],
  [-184, -150, 'home', '山脚村'],
  [168, -150, 'market', '石头镇'],
  [-50, -312, 'snow', '雪屋村'],
  [96, -330, 'snow', '冰湖站'],
  [-210, -290, 'resort', '雪松小屋'],
];
export const STATIONS = ST.map(([x, z, type, name], id) => ({ id, x, z, type, name, y: 0 }));
for (const s of STATIONS) s.y = Math.max(WATER_Y + 1.2, rawHeight(s.x, s.z));
export const SPECIAL = new Set(['harbour', 'resort', 'snow', 'oasis']);

export function height(x, z) {
  let h = rawHeight(x, z);
  for (const s of STATIONS) {
    const d = Math.abs(x - s.x) + Math.abs(z - s.z);
    if (d > 34) continue;
    const dd = Math.hypot(x - s.x, z - s.z);
    if (dd < 22) h = s.y + (h - s.y) * sstep(9, 22, dd);
  }
  return h;
}
export const isWater = (x, z) => height(x, z) < WATER_Y - 0.05;

// ── cow pastures (herds wander here and sometimes onto the rails) ──
export const PASTURES = [
  [-40, 240],
  [50, 150],
  [-100, 100],
  [10, 40],
  [-90, -60],
  [100, 60],
  [-160, 250],
];

// ── scenery: deterministic prop lists for the view ──
export function sceneryList() {
  const R = rng(777);
  const out = [];
  const nearStation = (x, z, r) => STATIONS.some((s) => Math.hypot(x - s.x, z - s.z) < r);
  for (let i = 0; i < 9000 && out.length < 3400; i++) {
    const x = BOUNDS.x0 + 10 + R() * (BOUNDS.x1 - BOUNDS.x0 - 20),
      z = BOUNDS.z0 + 10 + R() * (BOUNDS.z1 - BOUNDS.z0 - 20);
    const b = biome(x, z);
    const h = height(x, z);
    if (h < WATER_Y + 0.25) continue;
    if (nearStation(x, z, 26)) continue;
    const r = R();
    let kind = null;
    const clump = vnoise(x / 28, z / 28);
    if (b === 'forest') kind = r < 0.92 ? (R() < 0.6 ? 'pine' : 'round') : 'bush';
    else if (b === 'meadow') {
      if (clump > 0.68 && r < 0.75) kind = R() < 0.5 ? 'round' : 'pine';
      else if (r < 0.08) kind = 'bush';
      else if (r < 0.14) kind = 'flowers';
      else if (r < 0.155) kind = 'round';
    } else if (b === 'hills') {
      if (r < 0.16) kind = 'rock';
      else if (clump > 0.6 && r < 0.6) kind = 'pine';
      else if (r < 0.22) kind = 'bush';
    } else if (b === 'snow') {
      if (r < 0.3) kind = 'snowpine';
      else if (r < 0.4) kind = 'rock';
    } else if (b === 'desert') {
      if (r < 0.07) kind = 'cactus';
      else if (r < 0.1) kind = 'rock';
      else if (r < 0.12 && Math.hypot(x - 190, z - 206) < 50) kind = 'palm';
    } else if (b === 'shore') {
      if (r < 0.06) kind = 'reed';
      else if (r < 0.1) kind = 'round';
    }
    if (!kind) continue;
    out.push({ kind, x, z, y: h, s: 0.8 + R() * 0.5, r: R() * TAU });
  }
  // palms ring the oasis pond
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3;
    out.push({ kind: 'palm', x: 190 + Math.cos(a) * 30, z: 206 + Math.sin(a) * 30, y: 0, s: 1 + R() * 0.3, r: R() * TAU });
  }
  for (const o of out) if (!o.y) o.y = height(o.x, o.z);
  return out;
}
