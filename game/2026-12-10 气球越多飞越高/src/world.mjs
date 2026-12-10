// 气球越多飞越高 — the world as pure data (no DOM, no three): a toy town on the ground and
// a vertical stack of layers above it. Units ≈ metres. +y up, the camera looks toward −z.
export const TAU = Math.PI * 2;
export const BOUND = 64; // soft square wall, |x|,|z| ≤ BOUND
export const START = { x: 0, z: 22 };

// ── balloons: colour tiers (rarer = higher up = more lift) ─────────────
export const COLS = {
  r: { id: 'r', name: '红', lift: 1, hex: '#ff4d5e' },
  y: { id: 'y', name: '黄', lift: 1, hex: '#ffd23f' },
  b: { id: 'b', name: '蓝', lift: 2, hex: '#3fa4ff' },
  p: { id: 'p', name: '粉', lift: 3, hex: '#ff86cf' },
  v: { id: 'v', name: '紫', lift: 5, hex: '#9b6bff' },
  g: { id: 'g', name: '金', lift: 8, hex: '#ffbf1f' },
};
export const COL_IDS = Object.keys(COLS);

// ── layers (the altitude meter) ───────────────────────────────────────
export const LAYERS = [
  { id: 'street', name: '小镇街道', y: 0, icon: 'house', col: '#7cc45a' },
  { id: 'roof', name: '屋顶烟囱', y: 8, icon: 'roof', col: '#ef7a52' },
  { id: 'tower', name: '钟楼树梢', y: 22, icon: 'clock', col: '#e0b04a' },
  { id: 'cloud', name: '云朵集市', y: 46, icon: 'cloud', col: '#9fd8ff' },
  { id: 'isle', name: '浮空岛', y: 86, icon: 'isle', col: '#5cc98a' },
  { id: 'high', name: '高空风筝', y: 132, icon: 'kite', col: '#7a8cff' },
  { id: 'space', name: '星星边上', y: 192, icon: 'star', col: '#3a3a8a' },
];
export const MOON = { x: 0, y: 252, z: -34, r: 11 };
export const TOP = 262;
export const layerAt = (y) => {
  let i = 0;
  while (i < LAYERS.length - 1 && y >= LAYERS[i + 1].y) i++;
  return i;
};

// lift → the height your bunch can carry you to (below 3 you walk and hop)
const CEIL = [
  [3, 12],
  [6, 22],
  [10, 38],
  [16, 58],
  [26, 92],
  [40, 136],
  [60, 192],
  [84, 248],
  [100, 258],
];
export function ceilingOf(L) {
  if (L < 3) return 0;
  for (let i = 0; i < CEIL.length - 1; i++) {
    const [a, ya] = CEIL[i],
      [b, yb] = CEIL[i + 1];
    if (L <= b) return ya + ((L - a) / (b - a)) * (yb - ya);
  }
  return TOP - 4;
}

// ── cloud market, islands, nests: floating platforms (all soft) ───────
// c = round platform {x, y(top), z, r}
export const CLOUDS = [
  { id: 'hub', x: 0, y: 58, z: -6, r: 8.5, kind: 'cloud' },
  { id: 'c1', x: -24, y: 54, z: 8, r: 6, kind: 'cloud' },
  { id: 'c2', x: 22, y: 56, z: 10, r: 6, kind: 'cloud' },
  { id: 'c3', x: -21, y: 61, z: -30, r: 6, kind: 'cloud' },
  { id: 'c4', x: 24, y: 63, z: -27, r: 6, kind: 'cloud' },
  { id: 'c5', x: 2, y: 50, z: 24, r: 5, kind: 'cloud' },
  { id: 'i1', x: -30, y: 96, z: 6, r: 9, kind: 'isle' },
  { id: 'i2', x: 27, y: 101, z: -16, r: 10, kind: 'isle' },
  { id: 'i3', x: 3, y: 108, z: 27, r: 8, kind: 'isle' },
  { id: 'i4', x: -14, y: 117, z: -36, r: 9, kind: 'isle' },
  { id: 'i5', x: 35, y: 114, z: 22, r: 7, kind: 'isle' },
  { id: 'n1', x: -18, y: 150, z: 12, r: 3.6, kind: 'nest' },
  { id: 'n2', x: 21, y: 160, z: -21, r: 3.6, kind: 'nest' },
  { id: 'n3', x: 2, y: 171, z: 30, r: 3.6, kind: 'nest' },
  { id: 'n4', x: -30, y: 181, z: -28, r: 3.6, kind: 'nest' },
  { id: 'n5', x: 31, y: 168, z: 27, r: 3.6, kind: 'nest' },
  { id: 's1', x: -20, y: 214, z: 10, r: 4, kind: 'sat' },
];
export const STORMS = [
  { id: 'st1', x: 6, y: 128, z: 6, r: 9 },
  { id: 'st2', x: -26, y: 138, z: -12, r: 8 },
];

// ── things you tie balloons to; enough balloons and they float up to the sky town ──
// box = solid footprint {hw, hd, h}; tie = where you stand (ground level); need = colours.
// slot = where it settles in the sky town (on its own little cloud / island).
export const LIFTS = [
  { id: 'doghouse', name: '小狗屋', x: -4.6, z: 20.5, hw: 1.1, hd: 1.1, h: 2.2, need: { r: 3 }, coins: 20, stars: 1, slot: [-30, 63, 18] },
  { id: 'mailbox', name: '邮筒', x: 8.5, z: 19.2, hw: 0.5, hd: 0.5, h: 1.8, need: { r: 2, y: 2 }, coins: 25, stars: 1, slot: [-38, 66, -2] },
  { id: 'bench', name: '公园长椅', x: -7, z: 8.4, hw: 1.6, hd: 0.6, h: 1.2, need: { y: 4 }, coins: 30, stars: 1, slot: [-36, 70, -22] },
  { id: 'car', name: '小红车', x: 9, z: 12.6, hw: 1.9, hd: 1.1, h: 1.9, need: { r: 4, b: 2 }, coins: 50, stars: 1, slot: [34, 61, 4] },
  { id: 'cow', name: '花奶牛', x: -40, z: 12, hw: 1.6, hd: 0.8, h: 2.0, need: { y: 4, b: 3 }, coins: 60, stars: 2, slot: [-24, 66, 30] },
  { id: 'tree', name: '苹果树', x: -12, z: -12, hw: 1.2, hd: 1.2, h: 7.5, need: { b: 6 }, coins: 70, stars: 2, slot: [14, 66, 34] },
  { id: 'house_red', name: '红顶小屋', x: -13, z: 25, hw: 3.6, hd: 3.2, h: 8.2, need: { r: 6, b: 4 }, coins: 90, stars: 2, slot: [-40, 74, 32], residents: 2 },
  { id: 'fountain', name: '许愿喷泉', x: 0, z: -2, hw: 2.8, hd: 2.8, h: 2.6, need: { b: 6, p: 2 }, coins: 120, stars: 2, slot: [0, 62, -6], hub: true },
  { id: 'bakery', name: '面包房', x: 25, z: -9, hw: 4.6, hd: 4, h: 8.6, need: { b: 6, p: 4 }, coins: 150, stars: 3, slot: [40, 70, -14], shop: 'p', residents: 2 },
  { id: 'house_blue', name: '蓝顶小屋', x: 14, z: 25, hw: 3.6, hd: 3.2, h: 8.2, need: { p: 6, y: 6 }, coins: 160, stars: 2, slot: [32, 76, 30], residents: 2 },
  { id: 'firetruck', name: '消防车', x: -27, z: -7, hw: 2.4, hd: 1.2, h: 2.6, need: { p: 6, b: 6 }, coins: 180, stars: 2, slot: [-14, 72, -44] },
  { id: 'house_yel', name: '黄顶小屋', x: -14, z: 2, hw: 3.6, hd: 3.2, h: 8.2, need: { p: 8, v: 2 }, coins: 220, stars: 3, slot: [12, 78, -46], residents: 2 },
  { id: 'windmill', name: '大风车', x: -47, z: -12, hw: 2.6, hd: 2.6, h: 14, need: { v: 6, p: 6 }, coins: 260, stars: 3, slot: [-46, 88, 6] },
  { id: 'house_grn', name: '绿顶小屋', x: 15, z: 2, hw: 3.6, hd: 3.2, h: 8.2, need: { v: 9, b: 8 }, coins: 300, stars: 3, slot: [44, 82, 14], residents: 2 },
  { id: 'school', name: '小学校', x: 26, z: -35, hw: 8, hd: 4.6, h: 12, need: { v: 12, p: 12 }, coins: 420, stars: 5, slot: [-40, 104, -18], shop: 'v', big: true, residents: 4 },
  { id: 'clock', name: '大钟楼', x: 0, z: -31, hw: 3.2, hd: 3.2, h: 40, need: { g: 8, v: 12 }, coins: 650, stars: 6, slot: [4, 96, -10], shop: 'g', big: true, residents: 1 },
  { id: 'ferris', name: '摩天轮', x: -27, z: -36, hw: 3.4, hd: 2.4, h: 27, need: { g: 14, v: 14 }, coins: 900, stars: 8, slot: [34, 120, -2], big: true, residents: 3 },
];
export const LIFT = Object.fromEntries(LIFTS.map((o) => [o.id, o]));
export const RISE_TIME = 6.5;

// ── fixed scenery that is solid (you bump into it, land on top) ───────
// box {x, z, hw, hd, h}; cyl {x, z, r, h}
export const SOLIDS = [
  { id: 'barn', x: -50, z: 26, hw: 5, hd: 4, h: 9 },
  { id: 'station', x: -28, z: -14, hw: 4.5, hd: 3.4, h: 6.5 },
  { id: 'shopA', x: 33, z: 22, hw: 3.4, hd: 3.2, h: 7.6 },
  { id: 'shopB', x: -30, z: 24, hw: 3.2, hd: 3, h: 7 },
  { id: 'cafe', x: 36, z: 4, hw: 3.6, hd: 3.4, h: 6.6 },
  { id: 'flats', x: 44, z: -30, hw: 4.5, hd: 4.5, h: 15 },
  { id: 'tower2', x: -46, z: -40, hw: 3.5, hd: 3.5, h: 12 },
];
// trees: crown {x, z, y (crown centre), r}; big oaks have sharp dead branches poking out
export const TREES = [
  { x: -34, z: -24, y: 19, r: 6, oak: true },
  { x: 40, z: -8, y: 21, r: 6.5, oak: true },
  { x: -8, z: 42, y: 17, r: 5.5, oak: true },
  { x: 42, z: 38, y: 20, r: 6, oak: true },
  { x: -20, z: 40, y: 7, r: 3 },
  { x: 22, z: 40, y: 7, r: 3.2 },
  { x: -40, z: 40, y: 6, r: 2.6 },
  { x: 52, z: 12, y: 7, r: 3 },
  { x: -54, z: 4, y: 6.5, r: 2.8 },
  { x: 12, z: -52, y: 7.5, r: 3.4 },
  { x: -10, z: -50, y: 7, r: 3 },
  { x: 50, z: -50, y: 7, r: 3.2 },
  { x: -54, z: -52, y: 6.4, r: 2.8 },
  { x: 30, z: -50, y: 6.5, r: 2.8 },
  { x: -36, z: -52, y: 7, r: 3 },
];
// soft things that bounce you after a fall
export const SOFTS = [
  { id: 'awning', x: 4.2, z: 21.4, hw: 1.9, hd: 1.2, h: 2.6 },
  { id: 'tramp1', x: -14, z: -24, r: 3, h: 0.9 },
  { id: 'tramp2', x: 12, z: -18, r: 2.6, h: 0.9 },
  { id: 'hay1', x: -42, z: 24, r: 2.2, h: 2.2 },
  { id: 'hay2', x: -36, z: 28, r: 2, h: 2 },
  { id: 'tramp3', x: -46, z: 2, r: 2.6, h: 0.9 },
  { id: 'tramp4', x: 46, z: 20, r: 2.6, h: 0.9 },
];

// ── balloon sources ───────────────────────────────────────────────────
// stalls hand out a balloon every few seconds while they have stock
export const STALLS = [
  { id: 'home', x: 4.2, y: 0, z: 21.6, cols: ['r', 'r', 'r', 'y', 'r', 'y'], stock: 5, every: 3.5, vendor: 'seller' },
  { id: 'park', x: -18, y: 0, z: -18, cols: ['y', 'r', 'y'], stock: 4, every: 5, vendor: 'bear' },
  { id: 'mk1', x: -24, y: 54, z: 8, cols: ['p', 'b', 'p'], stock: 4, every: 5, vendor: 'sheep', cloud: 'c1' },
  { id: 'mk2', x: 22, y: 56, z: 10, cols: ['p', 'p', 'b'], stock: 4, every: 5, vendor: 'cat', cloud: 'c2' },
  { id: 'mk3', x: 2, y: 58, z: -3, cols: ['b', 'p'], stock: 3, every: 6, vendor: 'pig', cloud: 'hub' },
  // sky-town shops open when their building arrives
  { id: 'sh_bakery', anchor: 'bakery', ox: 0, oy: 0, oz: 5.5, cols: ['p', 'p', 'v'], stock: 4, every: 4, vendor: 'baker', needLift: 'bakery' },
  { id: 'sh_school', anchor: 'school', ox: 0, oy: 0, oz: 6.4, cols: ['v', 'v', 'p'], stock: 4, every: 4.5, vendor: 'teacher', needLift: 'school' },
  { id: 'sh_clock', anchor: 'clock', ox: 0, oy: 0, oz: 4.4, cols: ['g', 'v'], stock: 3, every: 5, vendor: 'owl', needLift: 'clock' },
];
// little rng so every run builds the same world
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
// loose balloons tied to fences, chimneys, treetops, clouds, islands and nests
export const SPOTS = (() => {
  const out = [];
  const add = (col, x, y, z, extra = {}) => out.push({ id: out.length, col, x, y, z, ...extra });
  // street: fences, lamp posts, the plaza
  const street = [
    [-2, 16.6], [-9, 17], [-17, 17], [-23, 17], [11, 17], [18, 17], [26, 17],
    [-4, 6], [4, 6.4], [-21, 8], [21, 8], [-4, -9], [6, -10], [-34, 14], [-44, 18],
    [-18, -30], [16, -22], [30, 14], [42, 0], [-38, -4],
  ];
  street.forEach(([x, z], i) => add(i % 3 === 1 ? 'y' : 'r', x, 1.3, z, { post: true }));
  // rooftops and chimneys (anchored to houses so they ride up with them)
  add('y', 0, 0.4, 0, { anchor: 'house_red', ox: 2.2, oy: 9.0, oz: -1.2 });
  add('y', 0, 0.4, 0, { anchor: 'house_red', ox: -2.2, oy: 9.0, oz: 1.0 });
  add('b', 0, 0.4, 0, { anchor: 'house_blue', ox: -2.2, oy: 9.0, oz: 0 });
  add('y', 0, 0.4, 0, { anchor: 'house_blue', ox: 2.0, oy: 9.0, oz: 1 });
  add('b', 0, 0.4, 0, { anchor: 'house_yel', ox: 2.2, oy: 9.0, oz: 0 });
  add('b', 0, 0.4, 0, { anchor: 'house_grn', ox: -2.0, oy: 9.0, oz: 0 });
  add('b', 0, 0.4, 0, { anchor: 'bakery', ox: -3, oy: 9.4, oz: 1 });
  add('b', 0, 0.4, 0, { anchor: 'bakery', ox: 3, oy: 9.4, oz: -1 });
  add('b', -28, 8.0, -14, {});
  add('b', 33, 9.0, 22, {});
  add('b', -30, 8.4, 24, {});
  add('b', 36, 7.8, 4, {});
  add('b', -50, 10.4, 26, {});
  add('y', 44, 16.4, -30, {});
  add('b', -46, 13.4, -40, {});
  // clock tower ledges and treetops
  add('b', 0, 0, 0, { anchor: 'clock', ox: 3.9, oy: 24, oz: 3.9 });
  add('b', 0, 0, 0, { anchor: 'clock', ox: -3.9, oy: 30, oz: 3.9 });
  add('b', 0, 0, 0, { anchor: 'clock', ox: 0, oy: 41.5, oz: 0 });
  add('b', 0, 0, 0, { anchor: 'tree', ox: 0, oy: 8.4, oz: 0 });
  for (const t of TREES.filter((t) => t.oak)) add('b', t.x, t.y + t.r + 0.6, t.z, {});
  add('b', 0, 0, 0, { anchor: 'ferris', ox: 0, oy: 28.4, oz: 0 });
  add('b', 0, 0, 0, { anchor: 'school', ox: 0, oy: 17.4, oz: 0 });
  // cloud market: pink and blue on the puffs
  for (const c of CLOUDS.filter((c) => c.kind === 'cloud')) {
    add('p', c.x + c.r * 0.55, c.y + 1.3, c.z + c.r * 0.3);
    add(c.id === 'hub' ? 'b' : 'p', c.x - c.r * 0.5, c.y + 1.3, c.z - c.r * 0.35);
  }
  const R = rng(77);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4,
      r = 30 + R() * 12;
    add(i % 2 ? 'p' : 'b', Math.cos(a) * r, 64 + R() * 14, Math.sin(a) * r - 6, { free: true });
  }
  // floating islands: purple
  for (const c of CLOUDS.filter((c) => c.kind === 'isle')) {
    add('v', c.x + c.r * 0.5, c.y + 1.3, c.z + c.r * 0.25);
    add('v', c.x - c.r * 0.45, c.y + 1.3, c.z - c.r * 0.3);
    add('p', c.x, c.y + 1.3, c.z + c.r * 0.6);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 1.1,
      r = 22 + R() * 18;
    add(i % 3 ? 'v' : 'p', Math.cos(a) * r, 96 + R() * 30, Math.sin(a) * r, { free: true });
  }
  // nests in the high sky: gold
  for (const c of CLOUDS.filter((c) => c.kind === 'nest')) {
    add('g', c.x + 1, c.y + 1.4, c.z);
    add('v', c.x - 1, c.y + 1.4, c.z + 0.5);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2,
      r = 16 + R() * 22;
    add(i % 2 ? 'g' : 'v', Math.cos(a) * r, 142 + R() * 40, Math.sin(a) * r, { free: true });
  }
  return out;
})();
// star pickups (hat money) near space, plus a few hidden lower down
export const STARS = (() => {
  const R = rng(9),
    out = [];
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU,
      r = 8 + R() * 40;
    out.push({ id: i, x: Math.cos(a) * r, y: 196 + R() * 44, z: Math.sin(a) * r - 10 });
  }
  out.push({ id: 26, x: 0, y: 42.5, z: -31 }, { id: 27, x: -8, y: 24, z: 42 }, { id: 28, x: 40, y: 29, z: -8 }, { id: 29, x: 3, y: 111, z: 27 }, { id: 30, x: -50, y: 12, z: 26 });
  return out;
})();

// ── friends to rescue: they float along behind you with their own little balloon ──
export const FRIENDS = [
  { id: 'cat', name: '小猫咪', anchor: 'house_red', ox: 0, oy: 8.4, oz: 0 },
  { id: 'kid', name: '爬树小孩', x: 40, y: 28.2, z: -8 },
  { id: 'lamb', name: '小绵羊', x: -21, y: 61, z: -30 },
  { id: 'duck', name: '小黄鸭', x: -14, y: 117, z: -36 },
  { id: 'chick', name: '雏鸟', x: 2, y: 171.4, z: 30 },
  { id: 'bear', name: '宇航小熊', x: -20, y: 214.4, z: 10 },
];

// ── hazards ───────────────────────────────────────────────────────────
// birds circle their home and swoop at a bunch that comes close
export const BIRDS = [
  { id: 'pg1', kind: 'pigeon', x: -6, y: 13, z: 14, R: 10, sp: 0.5, pops: 1 },
  { id: 'pg2', kind: 'pigeon', x: 18, y: 15, z: 0, R: 9, sp: -0.55, pops: 1 },
  { id: 'sp1', kind: 'sparrow', x: -30, y: 27, z: -18, R: 11, sp: 0.6, pops: 1 },
  { id: 'sp2', kind: 'sparrow', x: 14, y: 33, z: -26, R: 12, sp: -0.5, pops: 1 },
  { id: 'gl1', kind: 'gull', x: -10, y: 64, z: 6, R: 20, sp: 0.32, pops: 2 },
  { id: 'gl2', kind: 'gull', x: 16, y: 70, z: -22, R: 18, sp: -0.35, pops: 2 },
  { id: 'gs1', kind: 'goose', x: -6, y: 104, z: -6, R: 26, sp: 0.28, pops: 2 },
  { id: 'gs2', kind: 'goose', x: 14, y: 120, z: 14, R: 22, sp: -0.3, pops: 2 },
  { id: 'eg1', kind: 'eagle', x: 0, y: 160, z: 0, R: 22, sp: 0.25, pops: 3 },
  { id: 'eg2', kind: 'eagle', x: -10, y: 178, z: -16, R: 18, sp: -0.3, pops: 3 },
];
export const BIRD_NAME = { pigeon: '鸽子', sparrow: '麻雀', gull: '海鸥', goose: '大雁', eagle: '老鹰' };
// weathervanes spin on rooftops (anchored, so they leave with the house)
export const VANES = [
  { id: 'v1', anchor: 'house_blue', ox: 0, oy: 10.6, oz: 0 },
  { id: 'v2', anchor: 'bakery', ox: 0, oy: 11.2, oz: 0 },
  { id: 'v3', x: -28, y: 8.6, z: -14 },
  { id: 'v4', anchor: 'school', ox: 0, oy: 20.6, oz: 0 },
];
// kites on long strings from the islands, flying figure-eights
export const KITES = [
  { id: 'k1', ax: 27, ay: 101, az: -16, x: 16, y: 150, z: -6, w: 0.5 },
  { id: 'k2', ax: -30, ay: 96, az: 6, x: -30, y: 158, z: 0, w: 0.42 },
  { id: 'k3', ax: 3, ay: 108, az: 27, x: 8, y: 146, z: 36, w: 0.55 },
  { id: 'k4', ax: 35, ay: 114, az: 22, x: 32, y: 176, z: 12, w: 0.38 },
];
// oak branch tips (sharp)
export const BRANCHES = TREES.filter((t) => t.oak).flatMap((t, i) =>
  [0, 1, 2].map((k) => {
    const a = i * 1.3 + k * 2.1;
    return { x: t.x + Math.cos(a) * (t.r + 1.2), y: t.y + (k - 1) * 2.2 + 1, z: t.z + Math.sin(a) * (t.r + 1.2), a };
  }),
);
// windy bands: gusts come and go and push big bunches the most
export const WINDS = [
  { y0: 44, y1: 88 },
  { y0: 128, y1: 200 },
];

// ── shop ──────────────────────────────────────────────────────────────
export const UPGRADES = [
  { id: 'cap', name: '大把手', icon: 'cap', vals: [6, 9, 13, 18, 24, 32], costs: [30, 110, 260, 480, 820], fmt: (v) => `最多 ${v} 个` },
  { id: 'helium', name: '好氦气', icon: 'helium', vals: [1, 1.12, 1.25, 1.4, 1.6], costs: [60, 200, 420, 760], fmt: (v) => `浮力 ×${v}` },
  { id: 'tough', name: '厚气球', icon: 'tough', vals: [0, 0.2, 0.35, 0.5], costs: [80, 260, 560], fmt: (v) => `${Math.round(v * 100)}% 不破` },
  { id: 'pump', name: '打气筒', icon: 'pump', vals: [0, 20, 12, 7], costs: [70, 240, 520], fmt: (v) => (v ? `${v}秒 吹一个` : '没有') },
  { id: 'guard', name: '小鸟保镖', icon: 'guard', vals: [0, 24, 14, 8], costs: [120, 340, 640], fmt: (v) => (v ? `${v}秒 挡一次` : '没有') },
];
export const HATS = [
  { id: 'cap', name: '小鸭舌帽', cost: 0 },
  { id: 'flower', name: '小红花', cost: 3 },
  { id: 'chef', name: '厨师帽', cost: 6 },
  { id: 'propeller', name: '螺旋桨帽', cost: 10 },
  { id: 'crown', name: '小皇冠', cost: 16 },
  { id: 'helmet', name: '宇航头盔', cost: 24 },
];
