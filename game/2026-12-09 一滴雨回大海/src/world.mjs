// 一滴雨回大海 v0.2 — the dried-up bay. Pure data + maths (node runs it for the checks).
// A bowl-shaped valley: the bay basin opens to the sea at +z, the seaside town climbs the
// slopes around it. One global sea level (seaY) rises over the whole game; everything whose
// ground is below seaY is sea. x across, z inland(−)→sea(+), y up, metres.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export const MAP = { x0: -125, x1: 125, z0: -125, z1: 150 };
export const BAY = { x: 0, z: 60 };
// distance in "bay units": the basin is stretched toward the sea so it opens at +z
export const bayR = (x, z) => Math.hypot(x - BAY.x, (z - BAY.z) * (z > BAY.z ? 0.42 : 1));
// polar helper around the bay centre: angle −90° = straight inland (−z)
export const polar = (r, deg) => ({ x: BAY.x + Math.cos((deg * Math.PI) / 180) * r, z: BAY.z + Math.sin((deg * Math.PI) / 180) * r });

// ── landmarks ────────────────────────────────────────────
export const LIGHTHOUSE = { x: 24, z: 82, r: 6.5, top: 2.4 };
export const PIER = { x: 8, z0: 6, z1: 40, y: 0.9, w: 3 };
export const WRECK = { x: -24, z: 64, r: 4 };
export const WINDMILL = { ...polar(100, -165), r: 16, h: 7 };
export const MARKET = { ...polar(70, -62) };
export const PARK = { ...polar(76, -22) };
export const LOWST = { ax: -27, az: 24, bx: -58, bz: -32, w: 3.2 }; // the sunken low street
export const BOATS = [
  { x: -14, z: 52, r: 0.4, c: '#ff6b6b' },
  { x: 16, z: 46, r: 2.2, c: '#4dabf7' },
  { x: 2, z: 66, r: -0.7, c: '#ffd43b' },
];

function segT(x, z, s) {
  const dx = s.bx - s.ax,
    dz = s.bz - s.az;
  const t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz), 0, 1);
  return { t, d: Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t)) };
}
// little puddles where stranded creatures wait (dents in the ground with water)
export const SPOTS = [];
const RS = rng(4242);
// ── height ───────────────────────────────────────────────
export function baseH(x, z) {
  const r = bayR(x, z);
  let h = -6.5 + 6.8 * smooth(6, 50, r) + 0.12 * Math.max(0, r - 50) + 0.0006 * Math.max(0, r - 50) ** 2;
  h += 0.25 * Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.09) + 0.12 * Math.sin(x * 0.31 + z * 0.23);
  // the bay mouth falls away into the open sea
  h -= 0.14 * Math.max(0, z - 92) * smooth(75, 30, Math.abs(x));
  // windmill hill
  const wd = Math.hypot(x - WINDMILL.x, z - WINDMILL.z);
  h += WINDMILL.h * Math.exp(-(wd * wd) / (WINDMILL.r * WINDMILL.r));
  // lighthouse rock
  const ld = Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z);
  if (ld < LIGHTHOUSE.r + 4) h = Math.max(h, LIGHTHOUSE.top - 0.06 * ld * ld + 0.2 * Math.sin(x * 2 + z));
  return h;
}
export function height(x, z) {
  let h = baseH(x, z);
  // the sunken low street (floods at L3 so you can swim inland)
  const ls = segT(x, z, LOWST);
  if (ls.d < LOWST.w + 2) {
    const floor = lerp(-1.0, -0.75, ls.t);
    h = lerp(Math.min(h, floor), h, smooth(LOWST.w, LOWST.w + 2, ls.d));
  }
  for (const p of SPOTS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 0.6) h -= 0.35 * (1 - smooth(p.r * 0.5, p.r + 0.6, d));
  }
  return h;
}
export function grad(x, z) {
  const e = 0.15;
  return { x: (height(x + e, z) - height(x - e, z)) / (2 * e), z: (height(x, z + e) - height(x, z - e)) / (2 * e) };
}
export const onLowStreet = (x, z) => segT(x, z, LOWST).d < LOWST.w;

// ── town layout ──────────────────────────────────────────
export const STREET_ANG = [-90, -38, -142];
const lowAng = (Math.atan2(LOWST.bz - BAY.z, LOWST.bx - BAY.x) * 180) / Math.PI;
export const HOUSES = [];
export const TREES = [];
export const STALLS = [];
{
  const C = ['#ffd6a5', '#bde0fe', '#ffc8dd', '#caffbf', '#fdffb6', '#e0c3fc', '#ffadad', '#d0f4de'];
  const RF = ['#e85d5d', '#4d8fd6', '#f28a3c', '#6aa84f', '#b35fd1', '#d9534f', '#3fa7a0'];
  let i = 0;
  for (const [R, step] of [
    [76, 10],
    [94, 9],
  ])
    for (let a = -172; a <= -8; a += step) {
      const near = (b, w) => Math.abs(a - b) < w;
      if (STREET_ANG.some((b) => near(b, 5)) || near(lowAng, 6)) continue;
      const p = polar(R + (i % 2) * 2, a);
      if (Math.hypot(p.x - MARKET.x, p.z - MARKET.z) < 14 || Math.hypot(p.x - PARK.x, p.z - PARK.z) < 16 || Math.hypot(p.x - WINDMILL.x, p.z - WINDMILL.z) < 16) continue;
      HOUSES.push({ x: p.x, z: p.z, w: 6, d: 7, h: 4.5 + (i % 3), rot: Math.atan2(BAY.x - p.x, BAY.z - p.z), c: C[i % C.length], roof: RF[i % RF.length], r: 4.1, v: i });
      i++;
    }
  // park trees, street trees, hill trees
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU;
    TREES.push({ x: PARK.x + Math.cos(a) * (5 + (k % 3) * 3), z: PARK.z + Math.sin(a) * (5 + (k % 3) * 3), s: 1 + (k % 3) * 0.15 });
  }
  for (const a of STREET_ANG)
    for (const R of [60, 86])
      for (const sd of [-1, 1]) {
        const p = polar(R, a + sd * 3.2);
        TREES.push({ x: p.x, z: p.z, s: 0.85 });
      }
  for (let k = 0; k < 5; k++) TREES.push({ x: WINDMILL.x + 9 + k * 3, z: WINDMILL.z + 10 - k * 4, s: 1.1 });
  // market stalls (striped awnings = shade)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    STALLS.push({ x: MARKET.x + Math.cos(a) * 7, z: MARKET.z + Math.sin(a) * 7, rot: -a + Math.PI / 2, c: ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#b197fc', '#ff922b'][k] });
  }
}
// shade: under trees and awnings evaporation pauses
export const SHADE = [...TREES.map((t) => ({ x: t.x, z: t.z, r: 2.6 * t.s })), ...STALLS.map((s) => ({ x: s.x, z: s.z, r: 2.4 }))];
export const inShade = (x, z) => SHADE.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r);
// colliders (circles)
export const CIRCLES = [
  ...HOUSES.map((h) => ({ x: h.x, z: h.z, r: h.r })),
  ...TREES.map((t) => ({ x: t.x, z: t.z, r: 0.35 * t.s + 0.1 })),
  ...STALLS.map((s) => ({ x: s.x, z: s.z, r: 1.1 })),
  { x: WINDMILL.x, z: WINDMILL.z, r: 2.2 },
  { x: MARKET.x, z: MARKET.z, r: 1.6 },
  { x: WRECK.x, z: WRECK.z, r: WRECK.r },
];

// ── creatures and their puddles ─────────────────────────
export const KINDS = [
  { id: 'fish', name: '小鱼', rare: 1, c: '#ff922b' },
  { id: 'tadpole', name: '小蝌蚪', rare: 1, c: '#495057' },
  { id: 'shrimp', name: '小虾', rare: 1, c: '#ff8787' },
  { id: 'crab', name: '小螃蟹', rare: 1, c: '#fa5252' },
  { id: 'star', name: '海星', rare: 1, c: '#ffa94d' },
  { id: 'clam', name: '小蛤蜊', rare: 1, c: '#e9c46a' },
  { id: 'snail', name: '小海螺', rare: 2, c: '#f4a3c0' },
  { id: 'puffer', name: '河豚', rare: 2, c: '#ffe066' },
  { id: 'jelly', name: '小水母', rare: 2, c: '#d0bfff' },
  { id: 'octo', name: '小章鱼', rare: 2, c: '#ff6b9a' },
  { id: 'horse', name: '海马', rare: 3, c: '#ffd43b' },
  { id: 'turtle', name: '小海龟', rare: 3, c: '#51cf66' },
  { id: 'ray', name: '小鳐鱼', rare: 3, c: '#74c0fc' },
  { id: 'nemo', name: '小丑鱼', rare: 3, c: '#ff7b25' },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
{
  // common ones around the dry bay, rarer farther up into town and on the hill
  const ring = (n, R0, R1, a0, a1, kinds) => {
    for (let i = 0; i < n; i++) {
      const p = polar(R0 + RS() * (R1 - R0), a0 + RS() * (a1 - a0));
      SPOTS.push({ x: p.x, z: p.z, r: 1.1 + RS() * 0.5, kind: kinds[i % kinds.length] });
    }
  };
  ring(10, 31, 48, -175, 5, ['fish', 'tadpole', 'shrimp', 'crab', 'star', 'clam']);
  ring(4, 38, 50, 15, 165, ['fish', 'crab', 'star', 'clam']);
  ring(6, 58, 88, -170, -10, ['snail', 'puffer', 'jelly', 'octo', 'tadpole', 'shrimp']);
  SPOTS.push({ x: PARK.x + 1, z: PARK.z + 1, r: 2.2, kind: 'turtle' });
  SPOTS.push({ x: MARKET.x + 3, z: MARKET.z - 4, r: 1.3, kind: 'horse' });
  SPOTS.push({ x: WINDMILL.x + 4, z: WINDMILL.z + 3, r: 1.3, kind: 'ray' });
  const far = polar(108, -60);
  SPOTS.push({ x: far.x, z: far.z, r: 1.3, kind: 'nemo' });
}
// keep puddles off houses/trees
for (const p of SPOTS)
  for (const c of CIRCLES) {
    const d = Math.hypot(p.x - c.x, p.z - c.z);
    if (d < c.r + p.r + 0.5) {
      const k = (c.r + p.r + 0.6 - d) / (d || 1);
      p.x += (p.x - c.x) * k;
      p.z += (p.z - c.z) * k;
    }
  }
SPOTS.forEach((p, i) => (p.i = i));
export const spotWater = (p) => baseH(p.x, p.z) - 0.12;

// ── sea level: tons poured → height, with milestones ─────
export const LEVELS = [
  { tons: 0, y: -5.5, name: '干涸的海湾', desc: '' },
  { tons: 150, y: -3.2, name: '渔船浮起来了', desc: '岸边的小水坑连上了大海' },
  { tons: 450, y: -2.0, name: '码头回到水上', desc: '海鸥回来了' },
  { tons: 950, y: -0.55, name: '低街淹成水道', desc: '从低街游进镇子更快了' },
  { tons: 1750, y: 0.35, name: '沉船没入海底', desc: '海湾里出现了宝箱' },
  { tons: 3000, y: 1.5, name: '海湾满了！', desc: '鲸鱼来了，灯塔亮了' },
];
export function seaAt(tons) {
  for (let i = 1; i < LEVELS.length; i++) {
    const a = LEVELS[i - 1],
      b = LEVELS[i];
    if (tons <= b.tons) return lerp(a.y, b.y, (tons - a.tons) / (b.tons - a.tons));
  }
  return LEVELS[LEVELS.length - 1].y;
}
export const levelOf = (tons) => {
  let L = 0;
  for (let i = 1; i < LEVELS.length; i++) if (tons >= LEVELS[i].tons) L = i;
  return L;
};
export const TREASURE = { x: WRECK.x + 6.5, z: WRECK.z + 2 };

// ── ground kind (for colour) ─────────────────────────────
export function surf(x, z) {
  const r = bayR(x, z);
  const b = baseH(x, z);
  if (Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < LIGHTHOUSE.r + 1.5) return 'rock';
  if (onLowStreet(x, z)) return 'lane';
  if (b < 0.25) return 'mud';
  if (b < 1.1 && z > -10) return 'sand';
  if (r > 50 && r < 55.5 && z < BAY.z + 8) return 'walk';
  if (r > 66 && r < 70 && z < BAY.z) return 'road';
  if (z < BAY.z) {
    const a = (Math.atan2(z - BAY.z, x - BAY.x) * 180) / Math.PI;
    for (const s of STREET_ANG) if (Math.abs(a - s) * (Math.PI / 180) * r < 2.6 && r > 54) return 'road';
  }
  if (Math.hypot(x - MARKET.x, z - MARKET.z) < 11) return 'walk';
  return 'grass';
}
// the nearest land point just above the sea, along the main inland street (start of a shower)
export function shorePoint(seaY) {
  for (let r = 0; r < 120; r += 0.5) {
    const p = polar(r, -90);
    if (height(p.x, p.z) > seaY + 0.6) return { x: p.x, z: p.z };
  }
  return polar(60, -90);
}
