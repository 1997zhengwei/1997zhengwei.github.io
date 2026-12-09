// 蚂蚁搬家大队 v0.2.2 — the world. Pure data + helpers (no DOM, no three): node runs it.
// One ant ≈ 1 unit. A long open world running north (−z) from the home nest through
// seven zones, split by crossings the colony builds with its own bodies. Red ant nests
// sit along the way; beat their garrison and the nest becomes your outpost.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BOUNDS = { x0: -100, x1: 100, z0: -660, z1: 40 };
export const DAYLEN = 240; // one full day + night, seconds (atmosphere only)
export const dayPhase = (t) => ((t / DAYLEN) % 1 + 1) % 1; // 0 dawn … 0.5 dusk … 1
export const isNight = (t) => {
  const p = dayPhase(t);
  return p > 0.58 && p < 0.96;
};
// 0 = full day, 1 = deep night (soft edges for lighting)
export const nightK = (t) => {
  const p = dayPhase(t);
  const a = clamp((p - 0.52) / 0.1, 0, 1),
    b = clamp((1.0 - p) / 0.06, 0, 1);
  return Math.min(a, b);
};

export const ZONES = [
  { id: 'yard', name: '后院野餐', z0: -60, z1: 40, ground: ['#8fd06a', '#84c65e'] },
  { id: 'veg', name: '菜园', z0: -160, z1: -68, ground: ['#9ccf62', '#8fc458'] },
  { id: 'park', name: '池塘公园', z0: -240, z1: -168, ground: ['#86c860', '#7cbd58'] },
  { id: 'flower', name: '花坛', z0: -370, z1: -272, ground: ['#a0d46a', '#94ca5e'] },
  { id: 'compost', name: '堆肥山', z0: -460, z1: -376, ground: ['#8a6a4a', '#7e6044'] },
  { id: 'kitchen', name: '厨房里面', z0: -560, z1: -466, ground: ['#f2e8d8', '#e6dac6'] },
  { id: 'tree', name: '大树', z0: -660, z1: -566, ground: ['#7cbd58', '#70b04e'] },
];
export const zoneAt = (z) => {
  for (let i = ZONES.length - 1; i >= 0; i--) if (z <= ZONES[i].z1 + 4) return i;
  return 0;
};

// crossings between zones (index i joins zone i and i+1)
export const GATES = [
  { id: 'bridge', name: '活体桥', need: 30, z0: -68, z1: -60, x: 0, hw: 3.4, kind: 'bridge' },
  { id: 'twig', name: '树枝桥', need: 50, z0: -168, z1: -160, x: -20, hw: 3.4, kind: 'twig' },
  { id: 'boat', name: '叶子船', need: 80, z0: -272, z1: -240, x: 18, hw: 3.8, kind: 'boat' },
  { id: 'chain', name: '蚂蚁链桥', need: 110, z0: -376, z1: -370, x: -16, hw: 3.4, kind: 'bridge' },
  { id: 'ladder', name: '蚂蚁梯', need: 140, z0: -466, z1: -460, x: 12, hw: 3.4, kind: 'ladder' },
  { id: 'slide', name: '蚂蚁滑梯', need: 170, z0: -566, z1: -560, x: -12, hw: 3.4, kind: 'slide' },
];
export const PLATEAU = 10; // the kitchen floor is up a step
// ground height: kitchen plateau, ramps once ladder / slide are built, nest mounds
export function height(x, z, open = {}) {
  for (const n of NESTS) {
    const d = Math.hypot(x - n.x, z - n.z);
    if (d < n.mound) return groundY(z) + Math.min(n.mound * 0.55, n.mound * 0.62 * (1 - d / n.mound));
  }
  // decks of the built crossings: ants walk ON them
  for (const g of GATES)
    if (open[g.id] && g.kind !== 'ladder' && g.kind !== 'slide' && z > g.z0 - 1.5 && z < g.z1 + 1.5 && Math.abs(x - g.x) < g.hw + 0.4) return g.kind === 'twig' ? 1.3 : g.kind === 'boat' ? 0.7 : 0.62;
  const L = GATES[4],
    S = GATES[5];
  if (open.ladder && Math.abs(x - L.x) < L.hw + 0.5 && z <= -452 && z > -463) return ((-452 - z) / 11) * PLATEAU;
  if (open.slide && Math.abs(x - S.x) < S.hw + 0.5 && z <= -563 && z > -574) return ((z + 574) / 11) * PLATEAU;
  return groundY(z);
}
export const groundY = (z) => (z < -463 && z > -563 ? PLATEAU : 0);

// nests: the home nest (black from the start) and the red kingdom
export const NESTS = [
  { id: 'home', name: '老家蚁丘', x: 0, z: 26, r: 30, mound: 7, garrison: 0, red: false, zone: 0 },
  { id: 'r1', name: '菜园红蚁窝', x: -52, z: -120, r: 30, mound: 6, garrison: 20, red: true, zone: 1 },
  { id: 'r2', name: '池边红蚁窝', x: 56, z: -205, r: 32, mound: 6.5, garrison: 40, red: true, zone: 2 },
  { id: 'r3', name: '花坛红蚁寨', x: -58, z: -325, r: 34, mound: 7, garrison: 70, red: true, zone: 3 },
  { id: 'r4', name: '堆肥红蚁营', x: 52, z: -420, r: 36, mound: 7.5, garrison: 110, red: true, zone: 4 },
  { id: 'castle', name: '红蚁城堡', x: 0, z: -626, r: 44, mound: 10, garrison: 200, red: true, zone: 6, castle: true },
];

// solid props you walk round (circles), by zone
export const OBST = [
  // yard
  { x: -36, z: -10, r: 6, prop: 'sneaker' },
  { x: -28, z: -6, r: 6.5 },
  { x: -20, z: -3, r: 4.5 },
  { x: 30, z: 8, r: 4.2, prop: 'cup' },
  { x: 50, z: -38, r: 6.5, prop: 'basket' },
  { x: -62, z: 16, r: 4.5, prop: 'stone' },
  // vegetable garden
  { x: 30, z: -96, r: 6.5, prop: 'tomato' },
  { x: 62, z: -138, r: 6.5, prop: 'tomato' },
  { x: -18, z: -140, r: 6, prop: 'can' },
  { x: 8, z: -110, r: 1.8, prop: 'sprinkler' },
  { x: -80, z: -88, r: 7.5, prop: 'pot' },
  // pond park
  { x: -45, z: -190, r: 9, prop: 'trunk' },
  { x: 20, z: -225, r: 2.6, prop: 'bench' },
  { x: 82, z: -180, r: 4, prop: 'stone' },
  // flower bed
  { x: 20, z: -300, r: 8.5, prop: 'pot2' },
  { x: 60, z: -350, r: 7.5, prop: 'pot' },
  { x: -20, z: -352, r: 4, prop: 'stone' },
  // compost hill
  { x: -40, z: -405, r: 10, prop: 'compost' },
  { x: 0, z: -440, r: 6, prop: 'eggshell' },
  { x: 80, z: -395, r: 5, prop: 'stone' },
  // kitchen
  // kitchen at ant scale: a table and a chair (legs only — the tops are far above), the fridge base,
  // a pet bowl, a spilled cereal box, a torn sugar bag, a fallen broom, a spoon, mouse holes
  { x: 66, z: -506, r: 8, prop: 'slipper', ry: -0.4 },
  ...[[40, -478], [80, -478], [40, -534], [80, -534]].map(([x, z]) => ({ x, z, r: 6, prop: 'tableLeg', ry: 0 })),
  ...[[-34, -506], [4, -506], [-34, -542], [4, -542]].map(([x, z]) => ({ x, z, r: 4.6, prop: 'chairleg', ry: 0 })),
  { x: -84, z: -500, r: 15, prop: 'fridge', ry: 0 },
  { x: -84, z: -485, r: 14 },
  { x: -84, z: -515, r: 14 },
  { x: 24, z: -500, r: 8.6, prop: 'bowl', ry: 0 },
  { x: -44, z: -476, r: 8.5, prop: 'cereal', ry: 0.25 },
  { x: -56, z: -479, r: 6 },
  { x: 62, z: -468, r: 8, prop: 'sugarBag', ry: -0.5 },
  { x: 60, z: -552, r: 9, prop: 'broom', ry: Math.PI },
  { x: 48, z: -552, r: 7 },
  { x: 60, z: -543, r: 5 },
  { x: 60, z: -561, r: 5 },
  { x: 78, z: -552, r: 3 },
  { x: 92, z: -552, r: 3 },
  { x: 104.6, z: -545, r: 2, prop: 'mouseHole', ry: Math.PI },
  { x: -104.6, z: -538, r: 2, prop: 'mouseHole', ry: 0 },
  { x: -60, z: -528, r: 0, prop: 'spoon', ry: 0.4 },
  // tree zone
  { x: 60, z: -600, r: 5, prop: 'stone' },
  { x: -70, z: -640, r: 6, prop: 'mushroomBig' },
  // the castle walls behind the red mound, and the big trunk across the far end
  { x: 0, z: -647, r: 12 },
  ...[-80, -55, -30, 30, 55, 80].map((x) => ({ x, z: -655, r: 12 })),
];
// sticky spills: walk through them and the line slows down
export const PUDDLES = [
  { x: -15, z: -524, r: 10, c: '#ff9a2a' },
  { x: 24, z: -549, r: 7, c: '#ff7a3d' },
];
export const WEBS = [
  { x: 40, z: -210, r: 4.2 },
  { x: -70, z: -228, r: 4 },
  { x: 40, z: -320, r: 4.4 },
  { x: -30, z: -290, r: 4 },
];
export const SPRINKLER = { x: 8, z: -110, r: 20, width: 0.7, on: 7, off: 7, spin: 0.9 };

// keep a marching ant on the walkway of a crossing / ramp it is on (so nobody walks on water)
export function walkwayClamp(x, z, open = {}) {
  for (const g of GATES) {
    if (!open[g.id]) continue;
    let za = g.z0 - 1.5,
      zb = g.z1 + 1.5;
    if (g.kind === 'ladder') (za = -466), (zb = -451);
    if (g.kind === 'slide') (za = -575), (zb = -560);
    if (z > za && z < zb && Math.abs(x - g.x) < g.hw + 6) return clamp(x, g.x - g.hw + 0.7, g.x + g.hw - 0.7);
  }
  return x;
}
// is (x,z) walkable?
export function blocked(x, z, open = {}) {
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || z < BOUNDS.z0 || z > BOUNDS.z1) return true;
  for (const g of GATES) if (z > g.z0 && z < g.z1 && !(open[g.id] && Math.abs(x - g.x) < g.hw)) return true;
  for (const o of OBST) if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r) return true;
  return false;
}

// foods: need = ants to lift, v = 粮 when stored, s = size; night = only out after dark
export const FOODS = [
  { id: 'crumb', name: '面包屑', need: 1, v: 2, s: 0.9 },
  { id: 'popcorn', name: '爆米花', need: 2, v: 5, s: 1.3 },
  { id: 'sugar', name: '方糖', need: 3, v: 9, s: 1.5 },
  { id: 'blueberry', name: '蓝莓', need: 4, v: 12, s: 1.7 },
  { id: 'gummy', name: '小熊软糖', need: 6, v: 18, s: 2.1 },
  { id: 'nectar', name: '花蜜滴', need: 5, v: 22, s: 1.8 },
  { id: 'cookie', name: '饼干', need: 8, v: 26, s: 3.0 },
  { id: 'dew', name: '夜光露珠', need: 6, v: 34, s: 1.9, night: true },
  { id: 'grape', name: '葡萄', need: 10, v: 32, s: 2.5 },
  { id: 'strawberry', name: '草莓', need: 12, v: 40, s: 3.2 },
  { id: 'tomato', name: '小番茄', need: 14, v: 46, s: 3.0 },
  { id: 'pretzel', name: '椒盐卷', need: 16, v: 55, s: 4.0 },
  { id: 'cheese', name: '奶酪', need: 20, v: 70, s: 4.4 },
  { id: 'moonberry', name: '月光莓', need: 18, v: 90, s: 3.0, night: true },
  { id: 'donut', name: '甜甜圈', need: 28, v: 100, s: 5.2 },
  { id: 'sandwich', name: '三明治', need: 35, v: 130, s: 6.2 },
  { id: 'cupcake', name: '纸杯蛋糕', need: 42, v: 160, s: 5.6 },
  { id: 'cake', name: '蛋糕块', need: 50, v: 200, s: 6.8 },
  { id: 'pizza', name: '披萨角', need: 65, v: 270, s: 7.6 },
  { id: 'watermelon', name: '西瓜块', need: 90, v: 380, s: 9.5 },
];
export const FOOD = Object.fromEntries(FOODS.map((f) => [f.id, f]));
// how much lies around in each zone and what kind (night foods added after dark)
export const SPAWN = [
  { n: 22, kinds: { crumb: 7, popcorn: 4, sugar: 3, blueberry: 2, gummy: 2, cookie: 3, strawberry: 1 }, night: { dew: 3 } },
  { n: 20, kinds: { crumb: 3, blueberry: 2, grape: 2, strawberry: 4, tomato: 4, cookie: 2, pretzel: 1 }, night: { dew: 3 } },
  { n: 18, kinds: { crumb: 3, cookie: 2, pretzel: 2, cheese: 2, donut: 2, sandwich: 2, strawberry: 2 }, night: { moonberry: 2, dew: 2 } },
  { n: 18, kinds: { nectar: 6, grape: 2, strawberry: 2, cupcake: 2, donut: 2, cheese: 2 }, night: { moonberry: 3 } },
  { n: 16, kinds: { tomato: 3, pretzel: 2, cheese: 2, sandwich: 2, cake: 2, donut: 2, watermelon: 1 }, night: { moonberry: 3 } },
  { n: 16, kinds: { sugar: 4, cupcake: 2, cake: 2, pizza: 2, watermelon: 2, donut: 2, cheese: 2 }, night: { dew: 2 } },
  { n: 14, kinds: { cake: 2, pizza: 2, watermelon: 2, sandwich: 2, cupcake: 2, moonberry: 2 }, night: { moonberry: 3 } },
];
// a little seeded random so the bot and the view agree
export function rng(seed) {
  let a = seed >>> 0 || 1;
  const next = () => {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    return ((a >>> 0) % 100000) / 100000;
  };
  next.seed = () => a >>> 0;
  return next;
}
export const ALL_OPEN = Object.fromEntries(GATES.map((g) => [g.id, true]));
// a spot for a new food in zone zi (not in water, props, webs, nests)
export function foodSpot(r, zi, kind, ground) {
  const Z = ZONES[zi];
  for (let t = 0; t < 30; t++) {
    const x = BOUNDS.x0 + 8 + r() * (BOUNDS.x1 - BOUNDS.x0 - 16),
      z = Z.z0 + 6 + r() * (Z.z1 - Z.z0 - 12);
    const s = FOOD[kind].s / 2 + 1.5;
    if (NESTS.some((n) => Math.hypot(x - n.x, z - n.z) < n.mound + 6)) continue;
    if (blocked(x, z, ALL_OPEN) || OBST.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + s)) continue;
    if (WEBS.some((w) => Math.hypot(x - w.x, z - w.z) < w.r + s)) continue;
    if (ground.some((f) => Math.hypot(x - f.x, z - f.z) < s + FOOD[f.kind].s / 2 + 1.5)) continue;
    return { x, z };
  }
  return null;
}
export function pickKind(r, zi, night) {
  const sp = SPAWN[zi];
  const tbl = night ? { ...sp.kinds, ...sp.night } : sp.kinds;
  const bag = Object.entries(tbl).flatMap(([k, n]) => Array(n).fill(k));
  return bag[Math.floor(r() * bag.length)];
}

// the underground nest grows chamber by chamber with what you have ever stored
export const CHAMBERS = [
  { id: 'nursery', name: '育婴室', at: 0 },
  { id: 'granary', name: '粮仓', at: 300 },
  { id: 'mushroom', name: '蘑菇园', at: 1200 },
  { id: 'well', name: '小水井', at: 3000 },
  { id: 'gym', name: '练力房', at: 6000 },
  { id: 'queen', name: '女王殿', at: 10000 },
  { id: 'music', name: '音乐厅', at: 16000 },
  { id: 'treasure', name: '宝藏室', at: 24000 },
];
export const chambersAt = (total) => CHAMBERS.filter((c) => total >= c.at).length;

// shop
export const UPGRADES = [
  { id: 'cap', name: '扩建育婴室', costs: [60, 320, 720, 1350, 2250, 3600, 5400, 7700, 10800, 14400], info: (L) => `队伍上限 ${capOf(L)}` },
  { id: 'soldier', name: '兵蚁训练', costs: [240, 640, 1440, 2700, 4500], info: (L) => `打仗 +${L * 15}%` },
  { id: 'speed', name: '行军鞋', costs: [80, 200, 450, 900, 1500], info: (L) => `速度 +${L * 8}%` },
  { id: 'strength', name: '大力训练', costs: [120, 300, 700, 1300, 2200], info: (L) => `抬东西少用 ${Math.round((1 - strengthK(L)) * 100)}%` },
  { id: 'dodge', name: '机灵', costs: [80, 220, 500, 900], info: (L) => `躲开危险 ${L * 15}%` },
  { id: 'scout', name: '侦察兵', costs: [50, 150, 400], info: (L) => `看清 ${['近处', '远一点', '很远', '整片区域'][L]}的食物` },
];
export const capOf = (L) => 25 + L * 25;
export const strengthK = (L) => 1 - L * 0.07;
export const speedOf = (L) => 11 * (1 + L * 0.08);
export const powerOf = (L) => 1 + L * 0.15;
export const VK = 0.6; // food value scale
export const needOf = (kind, L) => Math.max(1, Math.round(FOOD[kind].need * strengthK(L)));

export const CRITTERS = [
  { id: 'bird', name: '麻雀' },
  { id: 'foot', name: '人类的大脚' },
  { id: 'spider', name: '织网蜘蛛' },
  { id: 'sprinkler', name: '旋转洒水器' },
  { id: 'rival', name: '红蚂蚁王国' },
  { id: 'bee', name: '嗡嗡蜜蜂' },
  { id: 'beetle', name: '屎壳郎' },
  { id: 'firefly', name: '萤火虫' },
  { id: 'cricket', name: '夜鸣蟋蟀' },
  { id: 'ladybug', name: '瓢虫朋友' },
  { id: 'snail', name: '慢吞吞蜗牛' },
  { id: 'frog', name: '池塘青蛙' },
];
// friendly critters that hang around (met when you pass by)
export const FRIENDS = [
  { id: 'ladybug', x: 16, z: -20 },
  { id: 'snail', x: -60, z: -150 },
  { id: 'frog', x: -40, z: -256 },
];
