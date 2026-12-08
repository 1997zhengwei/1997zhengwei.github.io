// Hermit Crab — rules. Pure JS, no DOM, no three.js: node runs it for the checks.
// Eat to grow; a shell only lets you grow one size past it, so you keep finding
// bigger shells. Each shell has a trait. A gull hunts small crabs by day.
import { sc, stepH, bodyH, MAXL, sandbarExposed, tideAt, waterAt, floorAt, pushOut, covered, height, inside, near, clamp, rng, TAU, SPOTS, START, POOL, CASTLE, WALK, PIER, TABLES, TOWER, LOOKOUT, MAP, inPool, ISLE, onIsle, WRECK, LIGHT } from './world.mjs';

export const G = 2.1; // food value / need grows by this per size
export const V = (t) => Math.pow(G, t - 1);
export const need = (L) => (L <= 1 ? 3.5 : L <= 3 ? 5 : L <= 5 ? 6 : 7) * V(L);
export const bite = (L) => 0.6 * V(L);

// ── shells ────────────────────────────────────────────────
// f = the size it fits. trait: heavy (gull can't lift it), float (floats, swims fast),
// fast, sturdy (more knocks), rare (shiny). hp = knocks it can take.
export const TRAITS = {
  heavy: { name: '沉', desc: '海鸥叼不动' },
  float: { name: '浮', desc: '能漂在水上' },
  fast: { name: '快', desc: '跑得快' },
  sturdy: { name: '硬', desc: '能多挡几下' },
  rare: { name: '闪', desc: '稀有闪亮' },
  dive: { name: '潜', desc: '水下不用憋气' },
};
export const SHELLS = [
  { id: 'periwinkle', name: '小海螺', f: 1, hp: 2, trait: 'sturdy', at: [-27.75, 1.05] },
  { id: 'bottlecap', name: '瓶盖', f: 1, hp: 1, trait: 'float', at: [-30.2, 0.2] },
  { id: 'pearl', name: '珍珠贝', f: 1, hp: 3, trait: 'rare', at: [-28.4, 4.4] },
  { id: 'walnut', name: '胡桃壳', f: 2, hp: 3, trait: 'sturdy', at: [-25.3, 1.4] },
  { id: 'thimble', name: '顶针', f: 2, hp: 3, trait: 'heavy', at: [-23.6, -1.6] },
  { id: 'snail', name: '锥螺', f: 2, hp: 2, trait: 'fast', at: [-30.6, -2.1] },
  { id: 'can', name: '易拉罐', f: 3, hp: 3, trait: 'heavy', at: [-21, 3.4] },
  { id: 'lego', name: '积木', f: 3, hp: 4, trait: 'sturdy', at: [-24, -4] },
  { id: 'duck', name: '小黄鸭', f: 3, hp: 2, trait: 'float', at: [-22, 9.2] },
  { id: 'yogurt', name: '酸奶杯', f: 4, hp: 2, trait: 'fast', at: [-16, 2.4] },
  { id: 'teacup', name: '茶杯', f: 4, hp: 3, trait: 'sturdy', at: [-11.4, -1.9] },
  { id: 'tennis', name: '网球', f: 4, hp: 2, trait: 'float', at: [-14, 7] },
  { id: 'coconut', name: '椰子壳', f: 5, hp: 5, trait: 'sturdy', at: [-1.7, -7.6] },
  { id: 'toycar', name: '玩具车', f: 5, hp: 3, trait: 'fast', at: [-6.5, 4.6] },
  { id: 'conch', name: '大海螺', f: 5, hp: 4, trait: 'rare', at: [CASTLE.x + 0.56, CASTLE.z] },
  { id: 'bucket', name: '沙桶', f: 6, hp: 4, trait: 'heavy', at: [4.1, 4.3] },
  { id: 'teapot', name: '茶壶', f: 6, hp: 3, trait: 'float', at: [9, 9.4] },
  { id: 'helmet', name: '头盔', f: 6, hp: 5, trait: 'sturdy', at: [26, -9] },
  { id: 'cone', name: '路锥', f: 7, hp: 4, trait: 'heavy', at: [41, -12.4] },
  { id: 'pumpkin', name: '南瓜', f: 7, hp: 4, trait: 'sturdy', at: [-12, -12] },
  { id: 'boot', name: '雨靴', f: 7, hp: 3, trait: 'fast', at: [15, 3] },
  { id: 'ring', name: '游泳圈', f: 8, hp: 2, trait: 'float', at: [18, 11.2] },
  { id: 'fishbowl', name: '金鱼缸', f: 8, hp: 3, trait: 'rare', at: [31.5, -8.2] },
  { id: 'bin', name: '垃圾桶', f: 8, hp: 5, trait: 'heavy', at: [45, -8.6] },
  { id: 'mailbox', name: '邮筒', f: 9, hp: 6, trait: 'heavy', at: [-15, -14.6] },
  { id: 'tub', name: '浴缸', f: 9, hp: 4, trait: 'float', at: [26, 7.4] },
  { id: 'tv', name: '旧电视', f: 9, hp: 5, trait: 'sturdy', at: [6, -12.6] },
  { id: 'boat', name: '小木船', f: 10, hp: 6, trait: 'float', at: [31.5, 9] },
  { id: 'hut', name: '沙滩小屋', f: 10, hp: 8, trait: 'sturdy', at: [-30.5, -17.2] },
  { id: 'goldconch', name: '金色巨螺', f: 10, hp: 7, trait: 'rare', at: [38, 27.4] },
  { id: 'fishboat', name: '渔船', f: 11, hp: 6, trait: 'float', at: [20.5, 9.6] },
  { id: 'divehelm', name: '潜水头盔', f: 11, hp: 7, trait: 'dive', at: [10, 54.4] },
  { id: 'buoy', name: '大浮标', f: 11, hp: 8, trait: 'sturdy', at: [-1.5, 54.5] },
  { id: 'chest', name: '海盗宝箱', f: 12, hp: 9, trait: 'rare', at: [WRECK.inside[0], WRECK.inside[1]] },
  { id: 'sailboat', name: '帆船', f: 12, hp: 7, trait: 'float', at: [8, 67] },
  { id: 'giantclam', name: '巨蚌', f: 12, hp: 10, trait: 'sturdy', at: [12.6, 62.5] },
];
export const SHELL = Object.fromEntries(SHELLS.map((x) => [x.id, x]));
export const shellSize = (f) => sc(f) * 1.25;
// where the top of a spot is (castle tier, boardwalk, pier…)
export function topY(x, z) {
  let y = height(x, z);
  for (const o of near(x, z)) if (inside(o, x, z) && o.y1 > y && o.y1 < y + 2.2 && !['pole', 'lamp', 'post', 'palm', 'rail', 'cafeleg', 'leg', 'hut', 'stall'].includes(o.tag)) y = Math.max(y, o.y1);
  return y;
}
for (const sh of SHELLS) sh.home = { x: sh.at[0], z: sh.at[1], y: topY(sh.at[0], sh.at[1]) };

// ── food ──────────────────────────────────────────────────
export const FOODS = [
  { id: 'weed', name: '海藻碎', t: 1, color: '#5fbf5a' },
  { id: 'flea', name: '沙蚤', t: 1, color: '#e8d2a4' },
  { id: 'crumb', name: '面包屑', t: 1, color: '#f0c27a' },
  { id: 'shrimp', name: '小虾', t: 2, color: '#ff9a7a' },
  { id: 'corn', name: '玉米粒', t: 2, color: '#ffd23f' },
  { id: 'chip', name: '薯片', t: 3, color: '#ffcf5a' },
  { id: 'popcorn', name: '爆米花', t: 3, color: '#fff6dc' },
  { id: 'grape', name: '葡萄', t: 4, color: '#8a5cd6' },
  { id: 'dryfish', name: '小鱼干', t: 4, color: '#c9a070' },
  { id: 'fry', name: '薯条', t: 5, color: '#ffd04a' },
  { id: 'cookie', name: '饼干', t: 5, color: '#d79a55' },
  { id: 'berry', name: '草莓', t: 6, color: '#ff4f5e' },
  { id: 'nugget', name: '鸡块', t: 6, color: '#e9a74a' },
  { id: 'hotdog', name: '热狗', t: 7, color: '#e0674a' },
  { id: 'icecream', name: '甜筒', t: 7, color: '#ffd1e3' },
  { id: 'sandwich', name: '三明治', t: 8, color: '#f6d58c' },
  { id: 'melon', name: '西瓜', t: 8, color: '#ff5d6c' },
  { id: 'cob', name: '玉米棒', t: 9, color: '#ffd23f' },
  { id: 'pizza', name: '披萨', t: 9, color: '#ffb347' },
  { id: 'fish', name: '大鱼', t: 10, color: '#8fb3d9' },
  { id: 'cake', name: '蛋糕', t: 10, color: '#ffe6f0' },
  { id: 'lobster', name: '大龙虾', t: 11, color: '#e2453a' },
  { id: 'cocofruit', name: '椰子', t: 11, color: '#7a4e2c' },
  { id: 'wholemelon', name: '整个西瓜', t: 12, color: '#3fae5a' },
  { id: 'tuna', name: '金枪鱼', t: 12, color: '#5a7ea8' },
];
export const FOOD = Object.fromEntries(FOODS.map((x) => [x.id, x]));
export const foodR = (t) => sc(t) * 0.42;
const byTier = (t) => FOODS.filter((f) => f.t === t);
function solidAt(x, z, y, r) {
  for (const o of near(x, z)) if (o.y1 > y + 0.004 && o.y0 < y + r && inside(o, x, z, r)) return true;
  return false;
}
// fixed food spots, each with a tier; they respawn after being eaten
export const FOOD_SPOTS = (() => {
  const R = rng(777),
    out = [];
  const put = (t, x, z, y = null) => {
    const kinds = byTier(t);
    const kind = kinds[out.length % kinds.length].id;
    const yy = y ?? topY(x, z);
    if (y == null && solidAt(x, z, yy, foodR(t))) return false;
    out.push({ i: out.length, kind, t, x, z, y: yy });
    return true;
  };
  const area = (t, n, x0, x1, z0, z1, test = () => true) => {
    for (let k = 0, got = 0; k < n * 30 && got < n; k++) {
      const x = x0 + R() * (x1 - x0),
        z = z0 + R() * (z1 - z0);
      if (!test(x, z)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < Math.min(sc(t) * 2.2, 1.7))) continue;
      if (put(t, x, z)) got++;
    }
  };
  const ring = (cx, cz, r0, r1) => (x, z) => {
    const d = Math.hypot(x - cx, z - cz);
    return d > r0 && d < r1;
  };
  const dry = (x, z) => height(x, z) > -0.05;
  area(1, 44, -31, -25, -2, 4, ring(START.x, START.z + 0.8, 0.25, 3.0));
  area(1, 26, -33, -22, -3, 7, ring(START.x, START.z + 1.5, 3.0, 5.4));
  area(2, 10, POOL.x - 2.2, POOL.x + 2.2, POOL.z - 2.2, POOL.z + 2.2, (x, z) => inPool(x, z));
  area(2, 30, -38, -18, -5, 11, (x, z) => !inPool(x, z));
  area(3, 24, -21, -3, -6, 8, dry);
  area(4, 22, -22, 12, -8, 12);
  area(5, 20, -8, 20, -9, 9, dry);
  area(5, 4, 30, 38, -13.5, -11, () => true);
  area(6, 10, -2, 6, 0, 6, ring(CASTLE.x, CASTLE.z, 0, 3.2));
  area(6, 10, WALK.x0 + 1, WALK.x1 - 1, WALK.z0 + 0.5, WALK.z1 - 0.5);
  area(7, 12, WALK.x0 + 1, WALK.x1 - 1, WALK.z0 + 0.5, WALK.z1 - 0.5);
  area(7, 6, PIER.x0 + 0.5, PIER.x1 - 0.5, PIER.z0, PIER.z1 - 2);
  area(8, 12, -14, 24, -17, -5, dry);
  // tops
  for (const [x, z] of TABLES) {
    put(9, x - 0.4, z, height(x, z) + 0.76);
    put(9, x + 0.45, z + 0.1, height(x, z) + 0.76);
    put(8, x + 0.5, z + 0.62, height(x, z) + 0.42);
  }
  put(9, (PIER.x0 + PIER.x1) / 2, 12, PIER.top);
  put(10, PIER.x0 + 1.2, PIER.z1 - 1.4, PIER.top);
  put(10, TOWER.x, TOWER.z - 0.1, TOWER.top);
  put(10, LOOKOUT.x, LOOKOUT.z, LOOKOUT.y + LOOKOUT.h * 0.92);
  put(8, CASTLE.x, CASTLE.z, CASTLE.top);
  // the island: the only place with size 11–12 food
  const isle = (x, z) => onIsle(x, z) && height(x, z) > 0.25;
  area(9, 6, ISLE.x - 10, ISLE.x + 10, ISLE.z - 9, ISLE.z + 9, isle);
  area(10, 8, ISLE.x - 10, ISLE.x + 10, ISLE.z - 9, ISLE.z + 9, isle);
  area(11, 12, ISLE.x - 10, ISLE.x + 10, ISLE.z - 9, ISLE.z + 9, isle);
  area(12, 10, ISLE.x - 10, ISLE.x + 10, ISLE.z - 9, ISLE.z + 9, isle);
  put(11, WRECK.inside[0] + 0.6, WRECK.inside[1] - 1.2, WRECK.y);
  put(12, LIGHT.tiers[2].x + 0.6, LIGHT.tiers[2].z - 0.5, LIGHT.tiers[2].top);
  return out;
})();

// ── album ─────────────────────────────────────────────────
export const BRAVE = [
  { id: 'block', name: '缩壳挡住', desc: '缩进壳里挡住海鸥' },
  { id: 'dodge', name: '甩掉海鸥', desc: '撑到海鸥飞走' },
  { id: 'king', name: '海鸥怕我', desc: '长到海鸥不敢惹' },
  { id: 'kid', name: '甩掉小孩', desc: '躲开捡贝壳的小孩' },
  { id: 'heavy', name: '拎不动', desc: '背着沉壳，小孩拎不起来' },
];
export const CREWS = [
  { id: 'chain3', name: '三连换壳', desc: '一次换壳带动 3 只小蟹' },
  { id: 'chain6', name: '六连换壳', desc: '一次换壳带动 6 只小蟹' },
  { id: 'parade3', name: '三只小弟', desc: '身后跟着 3 只小蟹' },
  { id: 'parade6', name: '六只小弟', desc: '身后跟着 6 只小蟹' },
  { id: 'parade10', name: '蟹王游行', desc: '身后跟着 10 只小蟹' },
  { id: 'shield', name: '小弟挡刀', desc: '小弟替你挡了一次' },
  { id: 'photo', name: '全家福', desc: '和小弟们拍一张合影' },
];
export const STAMPS = [
  ...SHELLS.map((x) => ({ id: 'shell:' + x.id, kind: 'shell', ref: x.id, name: x.name })),
  ...FOODS.map((x) => ({ id: 'food:' + x.id, kind: 'food', ref: x.id, name: x.name })),
  ...SPOTS.map((x) => ({ id: 'spot:' + x.id, kind: 'spot', ref: x.id, name: x.name, desc: x.desc })),
  ...BRAVE.map((x) => ({ id: 'brave:' + x.id, kind: 'brave', ref: x.id, name: x.name, desc: x.desc })),
  ...CREWS.map((x) => ({ id: 'crew:' + x.id, kind: 'crew', ref: x.id, name: x.name, desc: x.desc })),
  { id: 'king:crown', kind: 'king', ref: 'crown', name: '海滩之王', desc: '12 号背着海盗宝箱登上灯塔岩' },
];

// ── gull ──────────────────────────────────────────────────
export const GULL = { first: 40, every: [26, 42], hunt: 18, strikes: 3, windup: 0.8, strike: 0.24, ringK: 1.3, stun: 1.2, maxL: 6, loseXp: 0.2, carry: 2.4 };
export const ringR = (L) => GULL.ringK * sc(L) + 0.02;

// ── state ─────────────────────────────────────────────────
export function create(save = {}) {
  const shells = SHELLS.map((sh) => {
    const o = save.shells?.find((x) => x.id === sh.id);
    const gone = Number.isFinite(o?.gone) && o.gone > 0 ? o.gone : 0;
    return { id: sh.id, x: o?.x ?? sh.home.x, y: o?.y ?? sh.home.y, z: o?.z ?? sh.home.z, r: o?.r ?? (sh.home.x * 7.3) % TAU, hp: o?.hp ?? sh.hp, gone };
  });
  const L = clamp(save.L || 1, 1, MAXL);
  const pos = save.pos || { x: START.x, z: START.z };
  const s = {
    t: 0,
    time: save.time ?? 20,
    L,
    xp: save.xp || 0,
    shell: save.shell && SHELL[save.shell.id] ? { id: save.shell.id, hp: save.shell.hp } : null,
    shells,
    foods: FOOD_SPOTS.map((f) => ({ ...f, left: V(f.t), back: 0 })),
    p: { x: pos.x, y: 0, z: pos.z },
    vel: { x: 0, y: 0, z: 0 },
    face: 0,
    mode: 'walk', // walk | swap | carried | fall
    tucked: false,
    wet: false,
    swim: false,
    biteT: 0,
    swap: null,
    stamps: new Set(save.stamps || []),
    eaten: save.eaten || 0,
    gull: { state: 'away', next: save.gullNext ?? GULL.first, t: 0, x: 0, y: 30, z: 0, rx: 0, rz: 0, hunt: 0, blocks: 0, misses: 0, cd: 0, ang: 0 },
    events: [],
    spotT: 0,
    tightSaid: 0,
    kid: { state: 'away', next: save.kidNext ?? KID.first, t: 0, x: 0, y: 0, z: 0, face: 0, rx: 0, rz: 0, hunt: 0, tries: 0, cd: 0 },
    crew: (save.crew || []).map((c, i) => ({ id: i + 1, L: c.L, sh: c.sh, x: pos.x, y: 0, z: pos.z, face: 0, mode: 'follow', t: 0 })),
    loose: [],
    chain: null,
    crewId: 100,
    spawnT: 0,
    breath: BREATH.base,
    breathMax: BREATH.base,
    crowned: !!save.crowned,
  };
  // wearing a shell means it is not lying around
  if (s.shell) s.shells.find((x) => x.id === s.shell.id).gone = -1;
  s.p.y = pos.y ?? topY(s.p.x, s.p.z);
  return s;
}
const emit = (s, type, o = {}) => s.events.push({ type, ...o });
export const stamp = (s, id) => {
  if (s.stamps.has(id)) return false;
  s.stamps.add(id);
  emit(s, 'stamp', { id });
  return true;
};
export const tideNow = (s) => tideAt(s.time);
export const cap = (s) => (s.shell ? Math.min(MAXL, SHELL[s.shell.id].f + 1) : s.L); // biggest size this shell allows
export const blocked = (s) => s.L >= cap(s) && s.xp >= need(s.L) - 1e-9 && s.L < MAXL;

// the crab's footprint grows with the shell on its back, so big shells don't poke through walls
export const crabRad = (s) => Math.max(0.42 * sc(s.L), s.shell ? sc(SHELL[s.shell.id].f) * 0.42 : 0);
export const crabH = (s) => Math.max(bodyH(s.L), s.shell ? sc(SHELL[s.shell.id].f) * 0.95 : 0);
// shells lying around are solid too
function pushShells(s, rad) {
  const p = s.p;
  for (const o of s.shells) {
    if (o.gone) continue;
    const r = shellSize(SHELL[o.id].f) * 0.42 + rad;
    const dx = p.x - o.x,
      dz = p.z - o.z,
      d = Math.hypot(dx, dz);
    if (d >= r || Math.abs(o.y - p.y) > shellSize(SHELL[o.id].f)) continue;
    const k = d > 1e-6 ? (r - d) / d : 1;
    p.x += (d > 1e-6 ? dx : 1) * k;
    p.z += (d > 1e-6 ? dz : 0) * k;
  }
}
export function fitOf(s, id) {
  const f = SHELL[id].f;
  if (f < s.L - 1) return 'small';
  if (f > s.L + 2) return 'big';
  return 'ok';
}
export function speedOf(s) {
  let v = 4.2 * sc(s.L);
  if (!s.shell) return v * 1.15;
  const sh = SHELL[s.shell.id],
    d = sh.f - s.L;
  v *= d >= 2 ? 0.72 : d === 1 ? 0.9 : d < 0 ? 0.85 : 1;
  if (sh.trait === 'fast') v *= 1.3;
  if (sh.trait === 'heavy') v *= 0.92;
  return v;
}
// the nearest shell lying around, and whether it fits
export function nearShell(s) {
  let best = null,
    bd = Infinity;
  for (const w of s.shells) {
    if (w.gone) continue;
    const f = SHELL[w.id].f;
    const reach = crabRad(s) + shellSize(f) * 0.42 + sc(s.L) * 0.35;
    const d = Math.hypot(w.x - s.p.x, w.z - s.p.z);
    if (d > reach || Math.abs(w.y - s.p.y) > Math.max(0.05, sc(s.L) * 0.8, shellSize(f) * 0.5)) continue;
    if (d - reach < bd) {
      bd = d - reach;
      best = w;
    }
  }
  return best ? { w: best, fit: fitOf(s, best.id) } : null;
}
// the best shell to point at when the crab is outgrowing its shell (or has none)
export function wantShell(s) {
  let best = null,
    bd = Infinity;
  for (const w of s.shells) {
    if (w.gone || fitOf(s, w.id) !== 'ok') continue;
    if (s.shell && SHELL[w.id].f <= SHELL[s.shell.id].f) continue;
    const d = Math.hypot(w.x - s.p.x, w.z - s.p.z) + Math.abs(w.y - s.p.y) * 6;
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}
// the one shell worth pointing at right now
const traitOf = (s) => (s.shell ? SHELL[s.shell.id].trait : null);
export const needFloat = (s) => s.L >= 10 && !s.crowned && !s.stamps.has('spot:isle') && traitOf(s) !== 'float' && !onIsle(s.p.x, s.p.z);
function nearestWith(s, test) {
  let best = null,
    bd = Infinity;
  for (const w of s.shells) {
    if (w.gone || fitOf(s, w.id) !== 'ok' || !test(SHELL[w.id])) continue;
    const d = Math.hypot(w.x - s.p.x, w.z - s.p.z) + Math.abs(w.y - s.p.y) * 3;
    if (d < bd) {
      bd = d;
      best = w;
    }
  }
  return best;
}
export function pointShell(s) {
  if (needFloat(s)) {
    const f = nearestWith(s, (sh) => sh.trait === 'float' && !onIsle(sh.home.x, sh.home.z));
    if (f && !onIsle(f.x, f.z)) return f;
    return null;
  }
  if (!s.shell || blocked(s)) {
    const w = wantShell(s);
    if (w) return w;
  }
  if (s.L >= 10 && !s.crowned && s.stamps.has('spot:isle')) {
    if (!s.stamps.has('shell:chest') && traitOf(s) !== 'dive' && s.shell?.id !== 'chest') return nearestWith(s, (sh) => sh.id === 'divehelm');
    if (s.stamps.has('spot:wreck') && s.shell?.id !== 'chest') return nearestWith(s, (sh) => sh.id === 'chest');
    if (s.L >= MAXL && s.shell?.id !== 'chest') return nearestWith(s, (sh) => sh.id === 'chest');
  }
  return null;
}
export function trySwap(s) {
  if (s.mode !== 'walk') return false;
  const n = nearShell(s);
  if (!n) return false;
  if (n.fit !== 'ok') {
    emit(s, n.fit === 'small' ? 'tooSmall' : 'tooBig', { id: n.w.id });
    return false;
  }
  s.mode = 'swap';
  s.tucked = false;
  s.swap = { t: 0, to: n.w, dropped: false, worn: false, from: s.shell?.id || null };
  emit(s, 'swapStart', { id: n.w.id });
  return true;
}
function dropShell(s, x, z, hpLoss = 0) {
  if (!s.shell) return null;
  const w = s.shells.find((o) => o.id === s.shell.id);
  w.hp = s.shell.hp - hpLoss;
  w.x = x;
  w.z = z;
  w.y = topY(x, z);
  w.r = s.face + Math.PI;
  w.gone = 0;
  s.shell = null;
  if (w.hp <= 0) breakShell(s, w);
  return w;
}
function breakShell(s, w) {
  w.gone = 60; // comes back home in a minute
  emit(s, 'shellBreak', { id: w.id, x: w.x, y: w.y, z: w.z });
}
function growCheck(s) {
  while (s.L < cap(s) && s.L < MAXL && s.xp >= need(s.L)) {
    s.xp -= need(s.L);
    s.L++;
    emit(s, 'grow', { L: s.L });
    for (const c of s.crew)
      if (c.mode === 'follow' && c.L < s.L - 3) {
        c.L = s.L - 3;
        c.sh = randShell(c.L);
      }
    if (s.L === GULL.maxL + 1) stamp(s, 'brave:king');
  }
  if (s.L >= MAXL) s.xp = Math.min(s.xp, need(s.L));
  if (blocked(s)) {
    s.xp = need(s.L);
    if (s.tightSaid !== s.L) {
      s.tightSaid = s.L;
      emit(s, s.shell ? 'tight' : 'naked');
    }
  }
}

// ── step ──────────────────────────────────────────────────
// inp: {x, z} world-space move (|v| ≤ 1), tuck: bool
export function step(s, dt, inp = {}) {
  s.events.length = 0;
  dt = Math.min(dt, 0.05);
  s.t += dt;
  s.time += dt;
  const tide = tideNow(s);
  const L = s.L,
    w = sc(L),
    stp = stepH(L),
    hgt = crabH(s),
    rad = crabRad(s);
  // shells come back home
  for (const o of s.shells)
    if (o.gone > 0 && (o.gone -= dt) <= 0) {
      const h = SHELL[o.id];
      Object.assign(o, { x: h.home.x, y: h.home.y, z: h.home.z, hp: h.hp, gone: 0 });
    }
  for (const f of s.foods) if (f.back > 0 && (f.back -= dt) <= 0) f.left = V(f.t);

  if (s.photo) {
    stepCrew(s, dt, tide);
    return s;
  }
  if (s.mode === 'carried') {
    stepOthers(s, dt, tide);
    return s;
  }
  if (s.mode === 'swap') {
    const sw = s.swap;
    sw.t += dt;
    if (!sw.dropped && sw.t > 0.3) {
      sw.dropped = true;
      const old = dropShell(s, s.p.x - Math.sin(s.face) * w * 0.5, s.p.z - Math.cos(s.face) * w * 0.5);
      if (old && !old.gone) startChain(s, old);
    }
    if (!sw.worn && sw.t > 0.62) {
      sw.worn = true;
      const to = sw.to;
      s.shell = { id: to.id, hp: to.hp };
      to.gone = -1;
      s.p.x = to.x;
      s.p.z = to.z;
      const first = stamp(s, 'shell:' + to.id);
      emit(s, 'wear', { id: to.id, first });
      s.tightSaid = 0;
    }
    if (sw.t > 0.95) {
      s.mode = 'walk';
      s.swap = null;
      growCheck(s);
    }
    stepOthers(s, dt, tide);
    return s;
  }

  // movement
  s.tucked = !!inp.tuck && !!s.shell;
  const water = waterAt(s.p.x, s.p.z, tide);
  const sh = s.shell && SHELL[s.shell.id];
  const floats = sh?.trait === 'float';
  s.wet = water > s.p.y + hgt * 0.35;
  s.swim = s.wet && floats;
  let mx = inp.x || 0,
    mz = inp.z || 0;
  const m = Math.hypot(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  if (s.tucked) mx = mz = 0;
  let v = speedOf(s);
  if (s.wet) v *= floats ? 1.25 : 0.55;
  const k = 1 - Math.exp(-dt * 14);
  s.vel.x += (mx * v - s.vel.x) * k;
  s.vel.z += (mz * v - s.vel.z) * k;
  if (m > 0.15) {
    // hermit crabs walk forward (unlike true crabs): face the way you go
    const target = Math.atan2(mx, mz);
    const d = Math.atan2(Math.sin(target - s.face), Math.cos(target - s.face));
    s.face += d * (1 - Math.exp(-dt * 10));
  }
  const prevY = s.p.y;
  s.p.x += s.vel.x * dt;
  s.p.z += s.vel.z * dt;
  pushOut(s.p, rad, stp, hgt);
  // the shell sits behind the body: keep that part out of walls too
  if (s.shell) {
    const f = SHELL[s.shell.id].f,
      off = sc(f) * 0.45;
    const q = { x: s.p.x - Math.sin(s.face) * off, y: s.p.y, z: s.p.z - Math.cos(s.face) * off };
    const qx = q.x,
      qz = q.z;
    pushOut(q, sc(f) * 0.42, stp, hgt);
    s.p.x += q.x - qx;
    s.p.z += q.z - qz;
  }
  pushShells(s, rad);
  let floor = floorAt(s.p.x, s.p.z, prevY, stp, rad);
  if (s.swim) floor = Math.max(floor, water - hgt * 0.45);
  if (floor >= s.p.y) {
    s.p.y += (floor - s.p.y) * (1 - Math.exp(-dt * 30));
    if (floor - s.p.y < 1e-4) s.p.y = floor;
    s.vel.y = 0;
  } else {
    s.vel.y -= (s.wet ? 3 : 9.8) * dt;
    s.p.y += s.vel.y * dt;
    if (s.p.y <= floor) {
      if (s.vel.y < -2.2) emit(s, 'land', { v: -s.vel.y });
      s.p.y = floor;
      s.vel.y = 0;
    }
  }

  // eat whatever the claws touch
  s.biteT -= dt;
  if (!s.tucked) {
    for (const f of s.foods) {
      if (f.left <= 0) continue;
      const r = foodR(f.t);
      const d = Math.hypot(f.x - s.p.x, f.z - s.p.z);
      if (d > w * 0.62 + r || Math.abs(f.y - s.p.y) > Math.max(0.035, w * 0.6, r * 0.8)) continue;
      if (s.biteT > 0) break;
      s.biteT = 0.26;
      const amt = Math.min(f.left, bite(L));
      f.left -= amt;
      const full = blocked(s);
      if (!full) s.xp += amt;
      emit(s, 'bite', { kind: f.kind, x: f.x, y: f.y, z: f.z, full, done: f.left <= 1e-9 });
      if (f.left <= 1e-9) {
        f.left = 0;
        f.back = 45;
        s.eaten++;
        if (stamp(s, 'food:' + f.kind)) emit(s, 'newFood', { kind: f.kind });
      }
      growCheck(s);
      break;
    }
  }

  // holding your breath in deep water (floaters stay on top, divers don't mind)
  {
    const deep = water - height(s.p.x, s.p.z) > 0.5 && water > s.p.y + crabH(s) * 0.9 && !s.swim;
    const sh2 = s.shell && SHELL[s.shell.id];
    s.breathMax = sh2?.trait === 'heavy' ? BREATH.heavy : BREATH.base;
    s.diving = deep;
    if (!s.wet && s.mode === 'walk' && (s.dryT = (s.dryT || 0) - dt) <= 0) {
      s.dryT = 0.4;
      s.lastDry = { x: s.p.x, z: s.p.z };
    }
    if (deep && sh2?.trait !== 'dive') {
      if (s.breath === s.breathMax) emit(s, 'dive');
      s.breath -= dt;
      if (s.breath <= 0) gasp(s, tide);
    } else s.breath = Math.min(s.breathMax, s.breath + dt * 3);
  }
  // places
  if ((s.spotT -= dt) <= 0) {
    s.spotT = 0.3;
    for (const sp of SPOTS) if (!s.stamps.has('spot:' + sp.id) && sp.test(s.p, tide)) stamp(s, 'spot:' + sp.id) && emit(s, 'spot', { id: sp.id });
    // the crown: size 12, the pirate chest on your back, on top of the lighthouse rock
    if (!s.crowned && s.L >= MAXL && s.shell?.id === 'chest' && SPOTS.find((x) => x.id === 'lighthouse').test(s.p, tide)) {
      s.crowned = true;
      stamp(s, 'king:crown');
      emit(s, 'crowned');
    }
  }
  stepOthers(s, dt, tide);
  return s;
}

// ── the gull ──────────────────────────────────────────────
export function safeFromGull(s, tide = tideNow(s)) {
  if (s.mode === 'swap') return false;
  if (covered(s.p.x, s.p.z, s.p.y + bodyH(s.L))) return 'cover';
  if (waterAt(s.p.x, s.p.z, tide) > s.p.y + bodyH(s.L) + 0.06) return 'water';
  return false;
}
function gullLeave(s, why) {
  const g = s.gull;
  g.state = 'leave';
  g.t = 0;
  if (why === 'escaped') {
    stamp(s, 'brave:dodge');
    emit(s, 'escaped');
  }
  g.next = GULL.every[0] + Math.random() * (GULL.every[1] - GULL.every[0]);
  if (!s.shell) g.next *= 0.8;
}
function dropSpot(s) {
  const R = Math.random;
  for (let k = 0; k < 60; k++) {
    const a = R() * TAU,
      d = 4 + R() * 6;
    const x = clamp(s.p.x + Math.cos(a) * d, MAP.x0 + 3, MAP.x1 - 3),
      z = clamp(s.p.z + Math.sin(a) * d, -15, 12);
    const y = topY(x, z);
    if (y < tideNow(s) + 0.03 || y > height(x, z) + 0.05) continue;
    let bad = false;
    for (const o of near(x, z)) if (o.y1 > y + 0.01 && o.y0 < y + 0.3 && inside(o, x, z, sc(s.L))) bad = true;
    if (!bad) return { x, y, z };
  }
  return { x: START.x, y: topY(START.x, START.z), z: START.z };
}
export function stepGull(s, dt, tide) {
  const g = s.gull,
    p = s.p,
    w = sc(s.L);
  g.t += dt;
  const hc = 0.75 + 4.5 * w,
    ro = 1.0 + 4 * w;
  const toward = (tx, ty, tz, rate) => {
    const k = 1 - Math.exp(-dt * rate);
    g.x += (tx - g.x) * k;
    g.y += (ty - g.y) * k;
    g.z += (tz - g.z) * k;
  };
  switch (g.state) {
    case 'away': {
      const ok = s.L <= GULL.maxL && s.mode === 'walk' && s.stamps.size > 0 && p.y < 3 && s.kid.state === 'away';
      if (ok) g.next -= dt;
      if (g.next <= 0 && ok) {
        g.state = 'come';
        g.t = 0;
        g.hunt = 0;
        g.blocks = 0;
        g.misses = 0;
        g.ang = Math.random() * TAU;
        g.x = p.x + 18;
        g.y = p.y + 10;
        g.z = p.z + 14;
        g.cd = 2.2;
        emit(s, 'gullCome');
      }
      break;
    }
    case 'come':
    case 'circle': {
      g.ang += dt * (0.9 / Math.max(0.6, ro * 0.35));
      toward(p.x + Math.cos(g.ang) * ro, p.y + hc, p.z + Math.sin(g.ang) * ro, g.state === 'come' ? 1.6 : 3);
      if (g.state === 'come' && g.t > 2.2) {
        g.state = 'circle';
        g.t = 0;
        emit(s, 'spotted');
      }
      if (g.state !== 'circle') break;
      const safe = safeFromGull(s, tide);
      g.hunt += dt * (safe ? 1.6 : 1);
      if (g.hunt > GULL.hunt || s.L > GULL.maxL || g.misses + g.blocks >= GULL.strikes) {
        gullLeave(s, g.misses + g.blocks > 0 || safe ? 'escaped' : 'bored');
        break;
      }
      if (!safe && s.mode === 'walk' && (g.cd -= dt) <= 0) {
        // aim a touch ahead of where the crab is going
        g.rx = p.x + s.vel.x * 0.25;
        g.rz = p.z + s.vel.z * 0.25;
        g.ry = p.y;
        g.state = 'windup';
        g.t = 0;
        emit(s, 'windup');
      }
      break;
    }
    case 'windup': {
      // hang above the ring, rearing back
      toward(g.rx - Math.cos(g.ang) * ro * 0.35, g.ry + hc * 0.42, g.rz - Math.sin(g.ang) * ro * 0.35, 4);
      if (g.t > GULL.windup) {
        g.state = 'strike';
        g.t = 0;
        g.sx = g.x;
        g.sy = g.y;
        g.sz = g.z;
        emit(s, 'dive');
      }
      break;
    }
    case 'strike': {
      const k = Math.min(1, g.t / GULL.strike);
      g.x = g.sx + (g.rx - g.sx) * k;
      g.y = g.sy + (g.ry + w * 0.6 - g.sy) * k * k;
      g.z = g.sz + (g.rz - g.sz) * k;
      if (k < 1) break;
      const inRing = Math.hypot(p.x - g.rx, p.z - g.rz) < ringR(s.L) && !safeFromGull(s, tide) && s.mode !== 'carried';
      const sh = s.shell && SHELL[s.shell.id];
      if (!inRing) {
        g.misses++;
        emit(s, 'miss');
        g.state = 'recover';
        g.t = 0;
      } else if (s.tucked && sh) {
        s.shell.hp--;
        g.blocks++;
        stamp(s, 'brave:block');
        emit(s, 'block', { hp: s.shell.hp });
        if (s.shell.hp <= 0) {
          const w0 = s.shells.find((o) => o.id === s.shell.id);
          s.shell = null;
          s.tucked = false;
          w0.x = p.x;
          w0.z = p.z;
          w0.y = p.y;
          breakShell(s, w0);
          growCheck(s);
        }
        g.state = 'stunned';
        g.t = 0;
      } else if (sh && sh.trait === 'heavy') {
        s.shell.hp--;
        emit(s, 'tooHeavy', { hp: s.shell.hp });
        if (s.shell.hp <= 0) {
          const w0 = s.shells.find((o) => o.id === s.shell.id);
          s.shell = null;
          w0.x = p.x;
          w0.z = p.z;
          w0.y = p.y;
          breakShell(s, w0);
        }
        gullLeave(s, 'escaped');
      } else if (shieldWith(s, g.rx, g.rz)) {
        gullLeave(s, 'shield');
      } else {
        s.mode = 'carried';
        s.tucked = false;
        g.state = 'carry';
        g.t = 0;
        g.drop = dropSpot(s);
        g.from = { x: p.x, y: p.y, z: p.z };
        emit(s, 'caught');
      }
      break;
    }
    case 'recover':
      toward(g.rx, g.ry + hc, g.rz, 2.5);
      if (g.t > 0.7) {
        g.state = 'circle';
        g.t = 0;
        g.cd = 1.6 + Math.random() * 1.0;
      }
      break;
    case 'stunned':
      toward(g.rx, g.ry + w * 2 + hc * 0.3, g.rz, 3);
      if (g.t > GULL.stun) {
        if (g.blocks >= 2 || !s.shell) gullLeave(s, 'escaped');
        else {
          g.state = 'circle';
          g.t = 0;
          g.cd = 1.4;
        }
      }
      break;
    case 'carry': {
      const k = Math.min(1, g.t / GULL.carry),
        d = g.drop,
        f = g.from;
      const arc = Math.sin(k * Math.PI) * (2 + 4 * w);
      g.x = f.x + (d.x - f.x) * k;
      g.z = f.z + (d.z - f.z) * k;
      g.y = f.y + (d.y - f.y) * k + arc + w * 1.2;
      p.x = g.x;
      p.z = g.z;
      p.y = g.y - w * 1.1;
      if (k >= 1) {
        // the gull shakes the crab loose; the shell lands a little apart
        const sh = s.shell;
        if (sh) {
          dropShell(s, d.x + w * 1.6, d.z + w * 0.8, 1);
        }
        const loss = need(s.L) * GULL.loseXp;
        s.xp = Math.max(0, Math.min(s.xp, need(s.L)) - loss);
        s.mode = 'walk';
        p.x = d.x;
        p.z = d.z;
        p.y = d.y + w * 0.8;
        s.vel.x = s.vel.z = 0;
        s.vel.y = 0;
        emit(s, 'dropped', { lost: !!sh });
        gullLeave(s, 'caught');
      }
      break;
    }
    case 'leave':
      g.x += dt * 9;
      g.y += dt * 5;
      g.z += dt * 6;
      if (g.t > 4) g.state = 'away';
      break;
  }
}
export const count = (s, kind) => STAMPS.filter((x) => x.kind === kind && s.stamps.has(x.id)).length;
export const total = (kind) => STAMPS.filter((x) => x.kind === kind).length;

// ── shared helpers for the crew and the kid ───────────────
function stepOthers(s, dt, tide) {
  stepGull(s, dt, tide);
  stepKid(s, dt, tide);
  stepCrew(s, dt, tide);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export function randShell(L) {
  return pick(SHELLS.filter((x) => x.f === clamp(L, 1, MAXL))).id;
}
export const followers = (s) => s.crew.filter((c) => c.mode === 'follow');
// a follower takes the hit and runs off
function shieldWith(s, x, z) {
  const f = followers(s);
  if (!f.length) return false;
  f.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
  const c = f[0];
  c.mode = 'flee';
  c.t = 0;
  c.tx = c.x + (c.x - s.p.x) * 30 + 0.1;
  c.tz = c.z + (c.z - s.p.z) * 30 + 0.1;
  stamp(s, 'crew:shield');
  emit(s, 'shield', { x: c.x, y: c.y, z: c.z, left: f.length - 1 });
  return true;
}

// ── the kid who collects shells (size 7 and up) ───────────
export const KID = { first: 25, every: [30, 48], hunt: 20, tries: 3, windup: 0.75, strike: 0.22, speed: 1.7, carry: 2.6, minL: 7, loseXp: 0.2, reach: 1.3 };
function kidFloor(x, z, y = 0) {
  if (x > WALK.x0 && x < WALK.x1 && z > WALK.z0 && z < WALK.z1) return WALK.top;
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1 && y > PIER.y0 - 0.1) return PIER.top;
  return Math.max(height(x, z), -0.3);
}
export function safeFromKid(s, tide = tideNow(s)) {
  if (s.mode === 'swap') return false;
  const top = s.p.y + bodyH(s.L) * 1.6;
  if (covered(s.p.x, s.p.z, top, 'umbrella')) return 'cover';
  if (waterAt(s.p.x, s.p.z, tide) > s.p.y + 0.35) return 'water';
  if (s.p.y - Math.max(height(s.p.x, s.p.z), s.kid.y) > KID.reach) return 'high';
  return false;
}
function kidLeave(s, why) {
  const k = s.kid;
  k.state = 'leave';
  k.t = 0;
  if (why === 'escaped') {
    stamp(s, 'brave:kid');
    emit(s, 'kidGone');
  }
  k.next = KID.every[0] + Math.random() * (KID.every[1] - KID.every[0]);
  if (s.shell && SHELL[s.shell.id].trait === 'rare') k.next *= 0.6;
}
export function stepKid(s, dt, tide) {
  const k = s.kid,
    p = s.p,
    w = sc(s.L);
  k.t += dt;
  const walkTo = (tx, tz, v) => {
    const dx = tx - k.x,
      dz = tz - k.z,
      d = Math.hypot(dx, dz);
    if (d > 1e-3) {
      const st = Math.min(d, v * dt);
      k.x += (dx / d) * st;
      k.z += (dz / d) * st;
      k.face = Math.atan2(dx, dz);
      k.moving = st > 1e-4;
    } else k.moving = false;
    k.y += (kidFloor(k.x, k.z, k.y) - k.y) * (1 - Math.exp(-dt * 10));
    return d;
  };
  const standOff = 0.55 + w * 0.9;
  switch (k.state) {
    case 'away': {
      const ok = s.L >= KID.minL && s.mode === 'walk' && s.gull.state === 'away' && p.z < 14;
      if (ok) k.next -= dt;
      if (k.next <= 0 && ok) {
        // walk in from the dunes side
        const a = Math.PI + (Math.random() - 0.5) * 1.6;
        k.x = p.x + Math.sin(a) * 9;
        k.z = p.z + Math.cos(a) * 9;
        k.y = kidFloor(k.x, k.z);
        k.state = 'come';
        k.t = 0;
        k.hunt = 0;
        k.tries = 0;
        k.cd = 1.4;
        emit(s, 'kidCome');
      }
      break;
    }
    case 'come':
    case 'stalk': {
      const dx = k.x - p.x,
        dz = k.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      walkTo(p.x + (dx / d) * standOff, p.z + (dz / d) * standOff, KID.speed);
      k.face = Math.atan2(p.x - k.x, p.z - k.z);
      if (k.state === 'come' && d < standOff + 0.6) {
        k.state = 'stalk';
        k.t = 0;
        emit(s, 'kidSpotted');
      }
      if (k.state === 'come' && k.t > 9) {
        kidLeave(s, 'bored');
        break;
      }
      if (k.state !== 'stalk') break;
      const safe = safeFromKid(s, tide);
      k.hunt += dt * (safe ? 1.8 : 1);
      if (k.hunt > KID.hunt || k.tries >= KID.tries || s.L < KID.minL) {
        kidLeave(s, k.tries > 0 || safe ? 'escaped' : 'bored');
        break;
      }
      if (!safe && s.mode === 'walk' && d < standOff + 0.5 && (k.cd -= dt) <= 0) {
        k.rx = p.x + s.vel.x * 0.25;
        k.rz = p.z + s.vel.z * 0.25;
        k.ry = p.y;
        k.state = 'windup';
        k.t = 0;
        emit(s, 'kidWindup');
      }
      break;
    }
    case 'windup':
      k.face = Math.atan2(k.rx - k.x, k.rz - k.z);
      if (k.t > KID.windup) {
        k.state = 'strike';
        k.t = 0;
        emit(s, 'grab');
      }
      break;
    case 'strike': {
      if (k.t < KID.strike) break;
      k.tries++;
      const inRing = Math.hypot(p.x - k.rx, p.z - k.rz) < ringR(s.L) && !safeFromKid(s, tide) && s.mode === 'walk';
      const sh = s.shell && SHELL[s.shell.id];
      if (!inRing) {
        emit(s, 'kidMiss');
        k.state = 'recover';
        k.t = 0;
      } else if (sh && sh.trait === 'heavy') {
        s.shell.hp--;
        stamp(s, 'brave:heavy');
        emit(s, 'kidHeavy', { hp: s.shell.hp });
        if (s.shell.hp <= 0) {
          const w0 = s.shells.find((o) => o.id === s.shell.id);
          s.shell = null;
          w0.x = p.x;
          w0.z = p.z;
          w0.y = p.y;
          breakShell(s, w0);
        }
        kidLeave(s, 'escaped');
      } else if (shieldWith(s, k.rx, k.rz)) {
        kidLeave(s, 'shield');
      } else {
        s.mode = 'carried';
        s.tucked = false;
        k.state = 'carry';
        k.t = 0;
        const a = Math.random() * TAU;
        k.drop = { x: clamp(p.x + Math.cos(a) * 6, MAP.x0 + 3, MAP.x1 - 3), z: clamp(p.z + Math.sin(a) * 4 - 2, -16, 10) };
        emit(s, 'kidCaught');
      }
      break;
    }
    case 'recover':
      if (k.t > 0.9) {
        k.state = 'stalk';
        k.t = 0;
        k.cd = 1.3 + Math.random() * 0.9;
      }
      break;
    case 'carry': {
      walkTo(k.drop.x, k.drop.z, KID.speed * 1.2);
      // the crab rides in the bucket by the kid's side
      p.x = k.x + Math.cos(k.face) * 0.28;
      p.z = k.z - Math.sin(k.face) * 0.28;
      p.y = k.y + 0.35;
      if (k.t > KID.carry) {
        // tips you out of the bucket, keeps your shell
        if (s.shell) {
          const w0 = s.shells.find((o) => o.id === s.shell.id);
          w0.gone = 60;
          emit(s, 'shellTaken', { id: s.shell.id });
          s.shell = null;
        }
        s.xp = Math.max(0, Math.min(s.xp, need(s.L)) - need(s.L) * KID.loseXp);
        s.mode = 'walk';
        p.y = topY(p.x, p.z) + w * 0.5;
        s.vel.x = s.vel.z = s.vel.y = 0;
        emit(s, 'dropped', { lost: true, by: 'kid' });
        kidLeave(s, 'caught');
      }
      break;
    }
    case 'leave':
      walkTo(k.x + Math.sin(k.face) * 5, k.z + Math.cos(k.face) * 5, KID.speed);
      if (k.t < 0.1) k.face = Math.atan2(k.x - p.x, k.z - p.z);
      if (k.t > 5) k.state = 'away';
      break;
  }
}

// ── the crew: wild hermit crabs, shell chains, followers ──
export const CREW = { wild: 9, maxFollow: 12, chainMax: 8 };
function spawnSpot(s, L) {
  const w = sc(s.L);
  for (let k = 0; k < 20; k++) {
    const a = Math.random() * TAU,
      d = Math.max(1.2, 10 * w) + Math.random() * Math.max(2, 22 * w);
    const x = clamp(s.p.x + Math.cos(a) * d, MAP.x0 + 2, MAP.x1 - 2),
      z = clamp(s.p.z + Math.sin(a) * d, -16, 75);
    const y = height(x, z);
    if (y < tideNow(s) - 0.02) continue;
    let bad = false;
    for (const o of near(x, z)) if (o.y1 > y + 0.003 && o.y0 < y + 0.05 && inside(o, x, z, sc(L) * 0.5)) bad = true;
    if (!bad) return { x, y, z };
  }
  return null;
}
function startChain(s, w0) {
  if (s.chain) return;
  const f = SHELL[w0.id].f,
    R = Math.max(1.6, 16 * sc(s.L));
  const list = s.crew
    .filter((c) => c.mode === 'wild' && c.L <= f && Math.hypot(c.x - w0.x, c.z - w0.z) < R)
    .sort((a, b) => b.L - a.L || Math.hypot(a.x - w0.x, a.z - w0.z) - Math.hypot(b.x - w0.x, b.z - w0.z))
    .slice(0, CREW.chainMax);
  if (!list.length) return;
  for (const c of list) {
    c.mode = 'queue';
    c.t = 0;
  }
  list[0].mode = 'chain';
  s.chain = { list, i: 0, target: { cat: w0 }, n: 0, t: 0 };
  emit(s, 'chainStart', { n: list.length });
}
function stepCrew(s, dt, tide) {
  const w = sc(s.L);
  // keep a few wild crabs around, smaller than you
  if ((s.spawnT -= dt) <= 0) {
    s.spawnT = 1.2;
    const wild = s.crew.filter((c) => c.mode === 'wild');
    for (const c of wild) if (Math.hypot(c.x - s.p.x, c.z - s.p.z) > Math.max(6, 45 * w)) c.mode = 'gone';
    if (wild.length < CREW.wild && s.stamps.size > 0) {
      const L = Math.max(1, s.L - 1 - Math.floor(Math.random() * Math.min(5, s.L)));
      const at = spawnSpot(s, L);
      if (at) s.crew.push({ id: s.crewId++, L, sh: randShell(L), ...at, face: Math.random() * TAU, mode: 'wild', t: 0, tx: at.x, tz: at.z });
    }
  }
  s.crew = s.crew.filter((c) => c.mode !== 'gone');
  s.loose = s.loose.filter((l) => (l.t -= dt) > 0);
  // wanderers
  for (const c of s.crew) {
    c.t += dt;
    const cw = sc(c.L);
    if (c.mode === 'wild' || c.mode === 'flee') {
      if (c.mode === 'wild' && (Math.hypot(c.tx - c.x, c.tz - c.z) < cw * 0.3 || c.t > 6)) {
        c.t = 0;
        c.tx = c.x + (Math.random() - 0.5) * cw * 14;
        c.tz = c.z + (Math.random() - 0.5) * cw * 14;
        c.pause = Math.random() * 2;
      }
      if ((c.pause = (c.pause || 0) - dt) > 0) continue;
      moveCrab(c, c.tx, c.tz, cw * (c.mode === 'flee' ? 9 : 2.2), dt, tide);
      if (c.mode === 'flee' && c.t > 2.5) c.mode = 'gone';
    }
  }
  // the shell chain: each crab in turn walks to the shell just freed
  const ch = s.chain;
  if (ch) {
    ch.t += dt;
    const c = ch.list[ch.i];
    const tg = ch.target.cat || ch.target.loose;
    if (!c || c.mode !== 'chain' || (ch.target.cat && ch.target.cat.gone) || ch.t > 6) {
      endChain(s);
    } else {
      const d = moveCrab(c, tg.x, tg.z, Math.max(sc(c.L) * 6, Math.hypot(tg.x - c.x, tg.z - c.z) * 2.6), dt, tide);
      if (d < sc(c.L) * 0.35) {
        const left = { sh: c.sh, x: c.x - Math.sin(c.face) * sc(c.L) * 0.6, y: c.y, z: c.z - Math.cos(c.face) * sc(c.L) * 0.6, r: c.face + Math.PI, t: 25 };
        s.loose.push(left);
        if (ch.target.cat) {
          c.sh = ch.target.cat.id;
          ch.target.cat.gone = 90;
        } else {
          c.sh = ch.target.loose.sh;
          s.loose = s.loose.filter((l) => l !== ch.target.loose);
        }
        ch.n++;
        c.mode = followers(s).length < CREW.maxFollow ? 'follow' : 'wild';
        c.t = 0;
        emit(s, 'chainStep', { n: ch.n, x: c.x, y: c.y, z: c.z, L: c.L, follow: c.mode === 'follow' });
        ch.i++;
        ch.t = 0;
        ch.target = { loose: left };
        const next = ch.list[ch.i];
        if (next) next.mode = 'chain';
        else endChain(s);
      }
    }
  }
  // followers: a conga line behind you (gaps sized by the shells they carry)
  if (!s.photo) {
    let lead = { x: s.p.x, z: s.p.z, r: crabRad(s) };
    for (const c of s.crew) {
      if (c.mode !== 'follow') continue;
      const rc = crewRad(c);
      const gap = lead.r + rc + sc(c.L) * 0.15;
      const dx = lead.x - c.x,
        dz = lead.z - c.z,
        d = Math.hypot(dx, dz);
      if (d > 30 * w + 6) {
        c.x = lead.x - dx * 0.05;
        c.z = lead.z - dz * 0.05;
      } else if (d > gap) {
        const v = Math.max(speedOf(s) * 1.3, (d - gap) * 4);
        moveCrab(c, lead.x, lead.z, v, dt, tide, d - gap);
      } else c.moving = false;
      lead = { x: c.x, z: c.z, r: rc };
    }
  } else stepPhoto(s, dt, tide);
  separate(s);
  const nf = followers(s).length;
  if (nf >= 3) stamp(s, 'crew:parade3');
  if (nf >= 6) stamp(s, 'crew:parade6');
  if (nf >= 10) stamp(s, 'crew:parade10');
}
function endChain(s) {
  const ch = s.chain;
  s.chain = null;
  for (const c of ch.list) if (c.mode === 'queue' || c.mode === 'chain') c.mode = 'wild';
  if (!ch.n) return;
  if (ch.n >= 3) stamp(s, 'crew:chain3');
  if (ch.n >= 6) stamp(s, 'crew:chain6');
  const bonus = ch.n * 0.12 * need(s.L);
  if (!blocked(s)) s.xp += bonus;
  emit(s, 'chainEnd', { n: ch.n });
  growCheck(s);
}
function moveCrab(c, tx, tz, v, dt, tide, maxStep = Infinity) {
  const dx = tx - c.x,
    dz = tz - c.z,
    d = Math.hypot(dx, dz);
  if (d < 1e-4) {
    c.moving = false;
    return d;
  }
  const st = Math.min(d, v * dt, maxStep);
  c.x += (dx / d) * st;
  c.z += (dz / d) * st;
  const a = Math.atan2(dx, dz);
  c.face += Math.atan2(Math.sin(a - c.face), Math.cos(a - c.face)) * (1 - Math.exp(-dt * 10));
  c.moving = st > 1e-5;
  c.y += (topY(c.x, c.z) - c.y) * (1 - Math.exp(-dt * 12));
  return d - st;
}

// what to do next (one short goal for the HUD)
export const KING_STEPS = [
  { id: 'isle', text: '背着浮壳漂去珊瑚岛', done: (s) => s.stamps.has('spot:isle') },
  { id: 'wreck', text: '戴上岛上的潜水头盔，下沉船', done: (s) => s.stamps.has('spot:wreck') },
  { id: 'chest', text: '拿到沉船里的海盗宝箱', done: (s) => s.stamps.has('shell:chest') },
  { id: 'grow', text: '在岛上长到 12 号', done: (s) => s.L >= MAXL },
  { id: 'crown', text: '背着宝箱登上灯塔岩', done: (s) => s.crowned },
];
const SEA_SPOTS = ['isle', 'wreck', 'lighthouse'];
export function goal(s) {
  if (s.crowned) return { kind: 'free' };
  if (!s.shell) return { kind: 'shell' };
  if (needFloat(s)) {
    const f = pointShell(s);
    return { kind: 'king', step: { id: 'float', text: f ? `先去拿${SHELL[f.id].name}（浮壳）` : '浮壳被拿走了，稍等就回来' }, spot: null, shell: f };
  }
  if (blocked(s)) return { kind: 'bigger' };
  if (s.L >= 10 && !s.crowned) {
    const k = KING_STEPS.find((x) => !x.done(s));
    if (k) {
      const sp = { isle: 'isle', wreck: 'wreck', crown: 'lighthouse' }[k.id];
      return { kind: 'king', step: k, spot: sp ? SPOTS.find((x) => x.id === sp) : k.id === 'chest' ? { at: [WRECK.x, WRECK.y, WRECK.z], name: '沉船' } : null };
    }
  }
  let best = null,
    bd = Infinity;
  let flooded = false;
  for (const sp of SPOTS) {
    if (s.stamps.has('spot:' + sp.id) || sp.need > s.L || SEA_SPOTS.includes(sp.id)) continue;
    if (sp.id === 'bar' && !sandbarExposed(tideNow(s))) {
      flooded = true;
      continue;
    }
    const d = Math.hypot(sp.at[0] - s.p.x, sp.at[2] - s.p.z);
    if (d < bd) {
      bd = d;
      best = sp;
    }
  }
  if (best) return { kind: 'spot', spot: best, d: bd };
  if (flooded) return { kind: 'tide' };
  const nf = followers(s).length;
  if (nf < 3) return { kind: 'crew', n: nf };
  const nextSpot = SPOTS.filter((sp) => !s.stamps.has('spot:' + sp.id)).sort((a, b) => a.need - b.need)[0];
  if (nextSpot) return { kind: 'grow', spot: nextSpot };
  if (nf < 10) return { kind: 'crew', n: nf };
  return null;
}

// Only the active destination owns a gold star. Shell errands have their own pointer.
export function markedSpot(s, g = goal(s)) {
  if (g?.kind === 'spot') return g.spot;
  if (g?.kind === 'king' && g.spot?.id && !pointShell(s)) return g.spot;
  return null;
}

// ── breath ────────────────────────────────────────────────
export const BREATH = { base: 5, heavy: 8 };
// out of breath: bob up and wash ashore at the nearest dry spot
function gasp(s, tide) {
  const p = s.p;
  let best = null;
  // you wash back to the last dry ground you stood on
  let ox = s.lastDry?.x ?? p.x,
    oz = s.lastDry?.z ?? p.z;
  for (let r = 0.5; r < 70 && !best; r += 1.5)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU;
      const x = clamp(ox + Math.cos(a) * r, MAP.x0 + 2, MAP.x1 - 2),
        z = clamp(oz + Math.sin(a) * r, MAP.z0 + 2, MAP.z1 - 2);
      const y = topY(x, z);
      if (y < tide + 0.05) continue;
      let bad = false;
      for (const o of near(x, z)) if (o.y1 > y + 0.01 && o.y0 < y + 0.3 && inside(o, x, z, sc(s.L) * 0.5)) bad = true;
      if (!bad) {
        best = { x, y, z };
        break;
      }
    }
  if (!best) best = { x: START.x, y: topY(START.x, START.z), z: START.z };
  emit(s, 'gasp', { from: { x: p.x, y: p.y, z: p.z } });
  p.x = best.x;
  p.z = best.z;
  p.y = best.y + sc(s.L) * 0.3;
  s.vel.x = s.vel.z = s.vel.y = 0;
  s.breath = s.breathMax;
}

// ── keep crabs out of each other, out of you, and out of walls ──
export const crewRad = (c) => Math.max(0.42 * sc(c.L), sc(SHELL[c.sh].f) * 0.42);
function separate(s) {
  const pr = crabRad(s);
  const list = s.crew.filter((c) => c.mode === 'follow' || c.mode === 'wild');
  for (let i = 0; i < list.length; i++) {
    const a = list[i],
      ra = crewRad(a);
    // step aside for the big crab (you never get shoved)
    {
      const dx = a.x - s.p.x,
        dz = a.z - s.p.z,
        d = Math.hypot(dx, dz),
        m = ra + pr;
      if (d < m && Math.abs(a.y - s.p.y) < m) {
        const k = d > 1e-6 ? (m - d) / d : 1;
        a.x += (d > 1e-6 ? dx : 1) * k;
        a.z += (d > 1e-6 ? dz : 0) * k;
      }
    }
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j],
        m = ra + crewRad(b);
      const dx = b.x - a.x,
        dz = b.z - a.z,
        d = Math.hypot(dx, dz);
      if (d >= m || Math.abs(a.y - b.y) > m) continue;
      const k = d > 1e-6 ? (m - d) / d / 2 : 0.5;
      const ux = d > 1e-6 ? dx : 1,
        uz = d > 1e-6 ? dz : 0;
      a.x -= ux * k;
      a.z -= uz * k;
      b.x += ux * k;
      b.z += uz * k;
    }
    if (!s.photo) pushOut(a, ra, stepH(a.L) * 1.5, crewRad(a) * 2);
  }
}

// ── group photo: line up behind the big crab, everyone facing the camera ──
// yaw = camera direction from the crab (the camera sits at crab + (sin yaw, cos yaw) * d)
export function startPhoto(s, yaw) {
  if (s.mode !== 'walk') return false;
  s.photo = { t: 0, yaw };
  s.face = yaw;
  s.vel.x = s.vel.z = 0;
  // a V: you in the middle, little crabs fanning out left and right, smaller ones nearer you
  const f = followers(s).sort((a, b) => crewRad(a) - crewRad(b));
  const bx = -Math.sin(yaw),
    bz = -Math.cos(yaw),
    lx = Math.cos(yaw),
    lz = -Math.sin(yaw);
  const pr = crabRad(s);
  const edge = [pr * 0.95, pr * 0.95];
  f.forEach((c, k) => {
    const side = k % 2 ? -1 : 1,
      e = k % 2;
    const r = crewRad(c);
    const off = edge[e] + r * 1.05;
    edge[e] = off + r * 1.05;
    const back = off * 0.32;
    c.px = s.p.x + bx * back + lx * off * side;
    c.pz = s.p.z + bz * back + lz * off * side;
  });
  s.photo.width = Math.max(edge[0], edge[1]) * 2;
  s.photo.depth = Math.max(edge[0], edge[1]) * 0.32;
  stamp(s, 'crew:photo');
  return true;
}
function stepPhoto(s, dt, tide) {
  s.photo.t += dt;
  for (const c of followers(s)) {
    if (c.px == null) continue;
    const d = moveCrab(c, c.px, c.pz, Math.max(sc(c.L) * 6, Math.hypot(c.px - c.x, c.pz - c.z) * 3), dt, tide);
    if (d < sc(c.L) * 0.1) {
      c.moving = false;
      const a = s.photo.yaw;
      c.face += Math.atan2(Math.sin(a - c.face), Math.cos(a - c.face)) * (1 - Math.exp(-dt * 8));
    }
  }
}
export function endPhoto(s) {
  s.photo = null;
  for (const c of s.crew) c.px = c.pz = null;
}
