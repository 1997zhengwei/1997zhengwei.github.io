// 小幽灵吓吓镇 — rules. Pure JS (no DOM, no three), node can run a whole night.
import { TAU, clamp, rng, angDiff, MAP, SPAWN, HOME, HOME_DOOR, HOUSES, SQUARE, GRAVE, BENCHES, FOUNTAIN, CART, BUS, LAMPS, BINS, TVS, collide, GHOST_TAGS, inHouse, blockedLOS, NAV, nearestNode, pathTo, randomNode } from './world.mjs';

export const NIGHT = 90; // seconds from dusk to dawn
export const BOO_COOL = 0.3;
export const HAUNT_COOL = 16;
export const HAUNT_TIME = 10;
export const MAXLV = 6;
export const LV = [0, 45, 180, 400, 680, 960]; // levelling XP needed to reach level i+1
export const PHASE_LV = 3; // through walls
export const HAUNT_LV = 5; // possess lamps, bins, TVs
export const gScale = (lv) => 0.78 * Math.pow(1.17, lv - 1);
export const booR = (lv) => 2.7 + 0.5 * (lv - 1);
export const lvFloor = (lv) => LV[lv - 1];

// ── v0.2: belly (unbanked fear), soul power (banked), upgrades ──
export const UP_KEYS = ['range', 'belly', 'sneak', 'speed', 'disguise'];
export const UPS = {
  range: { name: '吓得远', desc: 'BOO 范围 +8%' },
  belly: { name: '大肚子', desc: '肚子能装更多恐惧' },
  sneak: { name: '躲猫猫', desc: '手电看得更近，洒得更少' },
  speed: { name: '飘得快', desc: '飘行速度 +6%' },
  disguise: { name: '伪装大师', desc: '伪装更久，冷却更短' },
};
export const UP_COST = [30, 60, 100, 150, 220];
export const upCost = (s, k) => (s.up[k] >= 5 ? null : UP_COST[s.up[k]]);
export function buy(s, k) {
  const c = upCost(s, k);
  if (c == null || s.soul < c) return false;
  s.soul -= c;
  s.up[k]++;
  return true;
}
export const bellyMax = (s) => 100 + 35 * s.up.belly;
export const bellyFrac = (s) => clamp(s.belly / bellyMax(s), 0, 1);
export const MEGA_AT = 0.8; // belly needed for a 超级BOO
export const MEGA_HOLD = 1.3; // seconds of holding
export const megaReady = (s) => bellyFrac(s) >= MEGA_AT;
export const bankMult = (f) => (f >= 0.95 ? 2 : f >= 0.7 ? 1.5 : f >= 0.4 ? 1.2 : 1);
export const ghostSize = (s) => gScale(s.lv) * (1 + 0.6 * bellyFrac(s));
// ── houses turn haunted ──
export const HOUSE_HAUNT = 110; // the first house; each next one needs a bit more
export const hauntAt = (s) => HOUSE_HAUNT + 125 * s.haunted.filter(Boolean).length;
export const hauntedCount = (s) => s.haunted.filter(Boolean).length;
export const ROWS = { n: [0, 1, 2, 3, 4], s: [5, 6, 7, 8] };
// ── disguises ──
export const DISGUISES = {
  pumpkin: { name: '南瓜', where: '公园和墓地' },
  lamp: { name: '路灯', where: '街边' },
  bin: { name: '垃圾桶', where: '小巷和院子' },
  sheet: { name: '晾着的床单', where: '房子后院' },
  mannequin: { name: '橱窗假人', where: '小摊和车站' },
};
export const DISGUISE_IDS = Object.keys(DISGUISES);
export const START_DISGUISES = ['pumpkin', 'lamp', 'bin'];
export function disguiseKind(x, z) {
  if (Math.hypot(x - CART.x, z - CART.z) < 5 || Math.hypot(x - BUS.x, z - BUS.z) < 4.5) return 'mannequin';
  if (Math.abs(z) < 5.6) return 'lamp';
  if (x > SQUARE.x0 && x < SQUARE.x1 && z > SQUARE.z0 - 1 && z < SQUARE.z1) return 'lamp';
  for (const H of HOUSES) {
    const back = H.z - H.face * (H.d / 2);
    if (Math.abs(x - H.x) < H.w / 2 + 1 && H.face * (back - z) > 0 && H.face * (back - z) < 4) return 'sheet';
  }
  if (z < -19.5 || z > 19.5 || (x > GRAVE.x0 && z < GRAVE.z1)) return 'pumpkin';
  return 'bin';
}
export const disguiseTime = (s) => 9 + 2 * s.up.disguise;
export const disguiseCoolT = (s) => 6 - 0.7 * s.up.disguise;

// the eight kinds of townsfolk
export const TYPES = {
  kid: { name: '小朋友', pts: 8, walk: 1.5, run: 4.6, r: 0.3, panic: 3.4, say: '哇—！', desc: '哭着跑回家' },
  granny: { name: '老奶奶', pts: 14, walk: 0.8, run: 2.6, r: 0.32, panic: 3, say: '哎哟！', desc: '正面吓她会被反吓' },
  jogger: { name: '夜跑小哥', pts: 10, walk: 3.0, run: 6.4, r: 0.34, panic: 4.4, say: '啊啊啊！', desc: '跑得飞快，撞倒一片' },
  guard: { name: '保安大叔', pts: 16, walk: 1.2, run: 4.2, r: 0.38, panic: 2.6, say: '咕…', desc: '当场吓晕' },
  couple: { name: '小情侣', pts: 10, walk: 1.1, run: 4.4, r: 0.32, panic: 3.4, say: '呀！', desc: '吓一个，跑一双' },
  walker: { name: '遛狗阿姨', pts: 10, walk: 1.2, run: 4.4, r: 0.34, panic: 3.4, say: '救命！', desc: '狗一叫，捉鬼人就来' },
  rider: { name: '外卖小哥', pts: 12, walk: 5.2, run: 8.5, r: 0.55, panic: 2.6, say: '我的外卖！', desc: '外卖撒一地' },
  cat: { name: '小黑猫', pts: 6, walk: 0.9, run: 7, r: 0.22, panic: 1.4, say: '嘶—！', desc: '炸毛跳开' },
  tourist: { name: '灵异游客', pts: 9, walk: 1.1, run: 3, r: 0.32, panic: 1.3, say: '耶！好吓人！', desc: '专门来鬼屋找吓，吓完还鼓掌' },
  tvcrew: { name: '电视台', pts: 40, walk: 1.0, run: 4.6, r: 0.42, panic: 3, say: '拍到了！！', desc: '吓到他就上新闻' },
};
export const TYPE_IDS = Object.keys(TYPES);
export const ACHIEVE = [
  { id: 'chain5', name: '五连锁', desc: '一声吓，吓到 5 个人' },
  { id: 'faint', name: '吓晕保安', desc: '把保安大叔吓晕过去' },
  { id: 'granny', name: '被奶奶吓到', desc: '正面吓奶奶，反被她吓' },
  { id: 'hunter', name: '反吓捉鬼人', desc: '从背后吓跑捉鬼人' },
  { id: 'haunt', name: '附身吓人', desc: '附身的东西吓到路人' },
  { id: 'night20', name: '热闹一夜', desc: '一夜吓到 20 人' },
  { id: 'lv6', name: '大幽灵', desc: '长到 6 级' },
  { id: 'bankfull', name: '满肚子', desc: '装满肚子再存回鬼屋' },
  { id: 'mega', name: '超级BOO', desc: '放一次超级BOO' },
  { id: 'ambush', name: '埋伏！', desc: '伪装成东西，跳出来吓人' },
  { id: 'house', name: '第一间鬼屋', desc: '把一栋房子吓成鬼屋' },
  { id: 'street', name: '鬼街', desc: '一整条街都变成鬼街' },
  { id: 'town', name: '百鬼夜行', desc: '整个小镇都变成鬼镇' },
];
export const STAMPS = [...TYPE_IDS.map((id) => 'p:' + id), ...ACHIEVE.map((a) => 'a:' + a.id)];

// spots where people sit or stand around
export const SPOTS = (() => {
  const out = [];
  for (const b of BENCHES) {
    const fx = Math.sin(b.r),
      fz = Math.cos(b.r);
    // two seats per bench along its length
    const sx = Math.cos(b.r),
      sz = -Math.sin(b.r);
    for (const k of [-0.42, 0.42]) out.push({ x: b.x + sx * k + fx * 0.05, z: b.z + sz * k + fz * 0.05, face: b.r, sit: true });
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3;
    out.push({ x: FOUNTAIN.x + Math.cos(a) * 3.4, z: FOUNTAIN.z + Math.sin(a) * 3.4, face: Math.atan2(-Math.cos(a), -Math.sin(a)), sit: false });
  }
  for (let i = 0; i < 3; i++) out.push({ x: CART.x - 1.6 - i * 0.95, z: CART.z + 0.1 + i * 0.25, face: Math.PI / 2, sit: false });
  return out;
})();
export const HAUNTS = [...LAMPS.map((o) => ({ ...o, kind: 'lamp' })), ...BINS.map((o) => ({ ...o, kind: 'bin' })), ...TVS.map((o) => ({ ...o, kind: 'tv' }))];
export const HAUNT_NAME = { lamp: '路灯', bin: '垃圾桶', tv: '电视' };

// ── state ────────────────────────────────────────────────
export function create(save = {}) {
  const s = {
    lv: clamp(save.lv || 1, 1, MAXLV),
    fear: save.fear || 0,
    night: save.night || 1,
    stamps: new Set(save.stamps || []),
    best: { chain: 0, night: 0, ...(save.best || {}) },
    soul: save.soul || 0,
    up: { range: 0, belly: 0, sneak: 0, speed: 0, disguise: 0, ...(save.up || {}) },
    houseFear: save.houseFear ? [...save.houseFear] : HOUSES.map(() => 0),
    haunted: save.haunted ? [...save.haunted] : HOUSES.map(() => false),
    streets: { n: false, s: false, ...(save.streets || {}) },
    disguises: new Set(save.disguises || START_DISGUISES),
    // Older saves record the unlock but cannot distinguish the unlocking night from the parade.
    finaleNight: save.finaleNight ?? (save.finaleNext && !save.finaleDone ? (save.night || 1) + 1 : 0),
    finaleDone: !!save.finaleDone,
    seed: (save.night || 1) * 7919 + 13,
    events: [],
    time: 0,
  };
  startNight(s);
  return s;
}
export function startNight(s) {
  const r = rng(s.seed + s.night * 101);
  s.r = r;
  s.nightT = 0;
  s.phase = 'night';
  s.g = { x: SPAWN.x, z: SPAWN.z, vx: 0, vz: 0, face: 0, charge: 0, holding: false, cool: 0, shrink: 1, shrinkPop: 0, booT: 9, inBeam: false, beamT: 0, inWall: false, hauntCool: 0, recoil: 0, pending: null, holdT: 0, disguise: null, disguiseCool: 0, spillT: 0 };
  s.stats = { scared: 0, chain: 0, gained: 0, byType: {}, faint: 0, score: 0, banked: 0, banks: 0, mega: 0, ambush: 0, houses: 0, lost: 0, dawnBank: 0 };
  s.belly = 0;
  s.wisps = [];
  s.mega = null;
  s.finale = s.finaleNight > 0 && s.night >= s.finaleNight && !s.finaleDone;
  s.chains = new Map();
  s.chainId = 0;
  s.haunt = null;
  s.parcels = [];
  s.flash = 0;
  s.events = [];
  spawnPeople(s, r);
  spawnHunters(s, r);
}
export function hunterCount(lv) {
  return lv <= 2 ? 1 : lv <= 4 ? 2 : 3;
}
function mkPerson(s, type, x, z, extra = {}) {
  const T = TYPES[type];
  const p = { id: s.people.length, type, x, z, face: s.r() * TAU, r: T.r, state: 'walk', t: 0, imm: 0, path: null, dir: s.r() * TAU, home: null, chain: -1, say: '', sayT: 0, run: { x: 0, z: 1 }, ph: s.r() * 10, spd: 0, lead: -1, partner: -1, ...extra };
  s.people.push(p);
  return p;
}
function spawnPeople(s, r) {
  s.people = [];
  const spots = SPOTS.map((sp, i) => ({ ...sp, i }));
  // shuffle spots
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const far = (n) => Math.hypot(n.x - SPAWN.x, n.z - SPAWN.z) > 12;
  const node = () => {
    for (let k = 0; k < 50; k++) {
      const n = randomNode(r);
      if (far(n)) return n;
    }
    return randomNode(r);
  };
  const extra = Math.min(8, (s.night - 1) * 2);
  const list = ['kid', 'kid', 'kid', 'granny', 'granny', 'jogger', 'jogger', 'guard', 'couple', 'couple', 'walker', 'rider', 'cat', 'cat'];
  const pool = ['kid', 'granny', 'jogger', 'guard', 'couple', 'walker', 'cat', 'kid'];
  for (let i = 0; i < extra; i++) list.push(pool[Math.floor(r() * pool.length)]);
  // residents of haunted houses have moved out...
  const hc = hauntedCount(s);
  for (let i = 0; i < Math.min(6, hc); i++) list.splice(Math.floor(r() * list.length), 1);
  // ...and visitors come to be scared
  if (hc >= 2) for (let i = 0; i < 2 + Math.floor(hc / 2); i++) list.push('tourist');
  if (hc >= 4) list.push('tvcrew');
  let sitN = 0;
  for (const type of list) {
    if (type === 'rider') {
      const dir = r() < 0.5 ? 1 : -1;
      mkPerson(s, 'rider', -20 * dir, dir > 0 ? 1.4 : -1.4, { face: dir > 0 ? Math.PI / 2 : -Math.PI / 2, lane: dir });
      continue;
    }
    if (type === 'couple') {
      // a couple: on a bench together, or strolling side by side
      const bench = spots.find((sp) => sp.sit && !sp.used && spots.some((o) => o !== sp && o.sit && !o.used && Math.hypot(o.x - sp.x, o.z - sp.z) < 0.9));
      if (bench && r() < 0.6) {
        const mate = spots.find((o) => o !== bench && o.sit && !o.used && Math.hypot(o.x - bench.x, o.z - bench.z) < 0.9);
        bench.used = mate.used = true;
        const a = mkPerson(s, 'couple', bench.x, bench.z, { state: 'idle', home: bench, face: bench.face, look: 0 });
        const b = mkPerson(s, 'couple', mate.x, mate.z, { state: 'idle', home: mate, face: mate.face, look: 1 });
        a.partner = b.id;
        b.partner = a.id;
      } else {
        const n = node();
        const a = mkPerson(s, 'couple', n.x, n.z, { look: 0 });
        const b = mkPerson(s, 'couple', n.x + 0.7, n.z, { look: 1, lead: a.id });
        a.partner = b.id;
        b.partner = a.id;
      }
      continue;
    }
    // crowds make chains: fill the fountain ring and the cart queue first
    const wantSit = (type === 'granny' || type === 'kid' || type === 'guard' || (type === 'jogger' && r() < 0.4)) && sitN < 11 && r() < 0.8;
    const sp = wantSit && (spots.find((o) => !o.used && !o.sit && type !== 'granny') || spots.find((o) => !o.used && (type !== 'guard' || !o.sit)));
    if (sp) {
      sp.used = true;
      sitN++;
      mkPerson(s, type, sp.x, sp.z, { state: 'idle', home: sp, face: sp.face });
      continue;
    }
    let n = node();
    if (type === 'tourist' || type === 'tvcrew') {
      // they gather outside the haunted houses
      const hs = HOUSES.filter((H, i) => s.haunted[i]);
      const H = hs[Math.floor(r() * hs.length)];
      if (H) n = nearestNode(H.x + (r() - 0.5) * 5, H.z + H.face * (H.d / 2 + 4)) || n;
    }
    const p = mkPerson(s, type, n.x, n.z);
    if (type === 'walker') p.dog = { x: n.x + 0.8, z: n.z, face: 0, bark: 0, ph: 0 };
  }
}
function spawnHunters(s, r) {
  s.hunters = [];
  const n = s.finale ? 0 : hunterCount(s.lv);
  const starts = [
    [-30, 0],
    [30, 1],
    [0, -1.5],
    [-12, 28],
    [-20, -28],
  ];
  // start far from the graveyard so the first seconds are free
  starts.sort((a, b) => Math.hypot(b[0] - SPAWN.x, b[1] - SPAWN.z) - Math.hypot(a[0] - SPAWN.x, a[1] - SPAWN.z));
  for (let i = 0; i < n; i++) {
    const [x, z] = starts[(i + s.night) % 3];
    s.hunters.push({ id: i, x, z, face: r() * TAU, aim: 0, state: 'patrol', t: 0, path: null, seenT: 0, last: null, ph: r() * 10, imm: 0, beamOn: 1, say: '', sayT: 0, spot: 0 });
  }
  // when the town gets spooky, the hunters bring a van with a searchlight
  if (!s.finale && hauntedCount(s) >= 5) s.hunters.push({ id: s.hunters.length, van: true, lane: 1, x: -30, z: 1.4, face: Math.PI / 2, aim: 0, state: 'patrol', t: 0, path: null, seenT: 0, last: null, ph: 0, imm: 0, beamOn: 1, say: '', sayT: 0 });
}
export const fearInLevel = (s) => (s.lv >= MAXLV ? 1 : clamp((s.fear - LV[s.lv - 1]) / (LV[s.lv] - LV[s.lv - 1]), 0, 1));
export const beamLen = (s, h = null) => (h && h.van ? 10 : 7 + s.lv * 0.35) * (1 + 0.35 * bellyFrac(s)) * (1 - 0.07 * s.up.sneak);
export const BEAM_HALF = 0.36;

// ── stepping ─────────────────────────────────────────────
// inp: {x, z} move direction in world space (length ≤ 1), hold: boo button down, haunt: pressed this tick
export function step(s, dt, inp = {}) {
  s.events = [];
  s.time += dt;
  if (s.phase !== 'night') {
    s.g.vx = s.g.vz = 0;
    for (const p of s.people) p.sayT = Math.max(0, p.sayT - dt);
    return s;
  }
  s.nightT += dt;
  ghostStep(s, dt, inp);
  for (const p of s.people) personStep(s, p, dt);
  for (const h of s.hunters) hunterStep(s, h, dt);
  beamCheck(s, dt);
  hauntStep(s, dt);
  megaStep(s, dt);
  wispStep(s, dt);
  chainStep(s, dt);
  for (const pc of s.parcels) {
    if (pc.y > 0 || pc.vy > 0) {
      pc.vy -= 14 * dt;
      pc.x += pc.vx * dt;
      pc.z += pc.vz * dt;
      pc.y = Math.max(0, pc.y + pc.vy * dt);
      if (pc.y === 0) pc.vy = 0;
    }
  }
  if (s.nightT >= NIGHT) dawn(s);
  return s;
}
export const HAUNT_SHOW = 2.6; // the button appears within this...
export const HAUNT_KEEP = 3.6; // ...and keeps its target until this far
export const nearHaunt = (s) => {
  if (s.lv < HAUNT_LV) return null;
  let best = null,
    bd = HAUNT_SHOW;
  for (const h of HAUNTS) {
    const d = Math.hypot(h.x - s.g.x, h.z - s.g.z);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
};
function ghostStep(s, dt, inp) {
  const g = s.g;
  const k = ghostSize(s) * g.shrink;
  let mx = inp.x || 0,
    mz = inp.z || 0;
  const m = Math.hypot(mx, mz);
  if (m > 1) {
    mx /= m;
    mz /= m;
  }
  let vmax = (3.7 + 0.28 * s.lv) * (1 + 0.06 * s.up.speed);
  if (g.holding) vmax *= 0.6;
  if (g.disguise) vmax *= 0.15; // disguised: only creep
  const a = 1 - Math.exp(-dt * 7);
  g.vx += (mx * vmax - g.vx) * a;
  g.vz += (mz * vmax - g.vz) * a;
  if (g.recoil > 0) g.recoil -= dt;
  let x = g.x + g.vx * dt,
    z = g.z + g.vz * dt;
  const res = collide(x, z, 0.3 * k, s.lv >= PHASE_LV ? [] : GHOST_TAGS);
  g.x = res.x;
  g.z = res.z;
  if (Math.hypot(g.vx, g.vz) > 0.4) g.face += angDiff(Math.atan2(g.vx, g.vz), g.face) * (1 - Math.exp(-dt * 10));
  const was = !!g.inWall;
  g.inWall = !!inHouse(g.x, g.z, -0.1);
  if (g.inWall && !was) s.events.push({ type: 'phase' });
  // puff up while held, BOO on release
  g.cool = Math.max(0, g.cool - dt);
  g.booT += dt;
  // every press counts: you can puff up during the short cooldown, and a release
  // that lands inside it is queued, never dropped. A one-frame tap = a small BOO.
  if (inp.hold) {
    if (!g.holding) {
      g.holding = true;
      g.charge = 0;
      g.holdT = 0;
      s.events.push({ type: 'puff' });
    }
    g.charge = Math.min(1, g.charge + dt / 0.9);
    const was2 = g.holdT >= MEGA_HOLD;
    g.holdT += dt;
    if (!was2 && g.holdT >= MEGA_HOLD && megaReady(s)) s.events.push({ type: 'megaArmed' });
  } else if (g.holding) {
    g.holding = false;
    if (g.holdT >= MEGA_HOLD && megaReady(s)) {
      mega(s);
      g.cool = 0.8;
      g.pending = null;
    } else if (g.cool > 0) g.pending = Math.max(g.pending ?? 0, g.charge);
    else {
      boo(s, g.charge);
      g.cool = BOO_COOL;
    }
    g.charge = 0;
    g.holdT = 0;
  }
  if (g.pending != null && g.cool <= 0 && !g.holding) {
    boo(s, g.pending);
    g.pending = null;
    g.cool = BOO_COOL;
  }
  g.hauntCool = Math.max(0, g.hauntCool - dt);
  if (inp.haunt) tryHaunt(s, inp.hauntSpot);
  // disguise
  g.disguiseCool = Math.max(0, g.disguiseCool - dt);
  if (inp.disguise) toggleDisguise(s);
  if (g.disguise && (g.disguise.t -= dt) <= 0) endDisguise(s, 'time');
  // bank at the haunted house door
  if (!g.disguise && s.belly >= 5) {
    // the graveyard house takes anything; a haunted house's door only a belly at least a quarter full
    const b = bankSpots(s).find((b) => Math.hypot(g.x - b.x, g.z - b.z) < 2.2 + 0.3 * k && (b.i < 0 || bellyFrac(s) >= 0.25));
    if (b || (Math.abs(g.x - HOME.x) < HOME.w / 2 + 0.3 && Math.abs(g.z - HOME.z) < HOME.d / 2 + 0.3)) bank(s, b || bankSpots(s)[0]);
  }
  // grab spilled wisps
  for (let i = s.wisps.length - 1; i >= 0; i--) {
    const w = s.wisps[i];
    if (w.y > 0.05) continue;
    if (Math.hypot(w.x - g.x, w.z - g.z) < 1.0 + 0.5 * k) {
      s.belly = Math.min(bellyMax(s), s.belly + w.v);
      s.wisps.splice(i, 1);
      s.events.push({ type: 'wisp', x: w.x, z: w.z, v: w.v });
    }
  }
  // the beam shrinks you; you grow back in the dark
  const want = g.inBeam ? 0.7 : 1;
  g.shrink += (want - g.shrink) * (1 - Math.exp(-dt * (g.inBeam ? 2.5 : 1.2)));
  g.shrinkPop = Math.max(0, g.shrinkPop - dt * 2);
}
export const booRadius = (s, charge = s.g.charge) => booR(s.lv) * (0.55 + 0.45 * charge) * (0.6 + 0.4 * s.g.shrink) * (1 + 0.35 * bellyFrac(s)) * (1 + 0.08 * s.up.range);
export const megaRadius = (s) => 12 + s.lv * 0.8 + s.up.range * 0.8;
// grannies are the only ones who look back: her gaze is a cone in front of her
export const GRANNY_HALF = 0.95; // ~55° each side (standing)
export const GRANNY_HALF_SIT = 0.7; // ~40° when sitting on a bench: come at her from the side
export const grannyHalf = (p) => (p.state === 'idle' && p.home && p.home.sit ? GRANNY_HALF_SIT : GRANNY_HALF);
export function grannySees(p, gx, gz) {
  const a = Math.atan2(gx - p.x, gz - p.z);
  return Math.abs(angDiff(a, p.face)) < grannyHalf(p);
}
// is the ghost behind the person (they can't see it)?
export function isBehind(p, gx, gz) {
  const dx = gx - p.x,
    dz = gz - p.z,
    d = Math.hypot(dx, dz) || 1;
  return Math.sin(p.face) * (dx / d) + Math.cos(p.face) * (dz / d) < 0.2;
}
const canScare = (p) => p.state !== 'panic' && p.state !== 'faint' && p.imm <= 0;
function newChain(s, src) {
  const id = ++s.chainId;
  s.chains.set(id, { id, n: 0, t: 0, src, pts: 0 });
  return id;
}
export function boo(s, charge) {
  const g = s.g;
  const R = booRadius(s, charge);
  g.booT = 0;
  s.events.push({ type: 'boo', x: g.x, z: g.z, R, charge });
  const id = newChain(s, 'boo');
  const ambush = !!g.disguise;
  if (ambush) {
    s.chains.get(id).ambush = true;
    s.events.push({ type: 'ambushPop', kind: g.disguise.kind, x: g.x, z: g.z });
    endDisguise(s, 'ambush');
  }
  let any = false;
  const hits = s.people.filter((p) => canScare(p) && Math.hypot(p.x - g.x, p.z - g.z) < R + p.r).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z));
  for (const p of hits) {
    if (!canScare(p)) continue; // a partner may already have bolted
    const behind = ambush || isBehind(p, g.x, g.z);
    if (p.type === 'granny' && !ambush && grannySees(p, g.x, g.z)) {
      // she is not impressed
      p.imm = 4;
      p.say = '哼！';
      p.sayT = 1.6;
      p.face = Math.atan2(g.x - p.x, g.z - p.z);
      g.recoil = 0.6;
      const dx = g.x - p.x,
        dz = g.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      g.vx = (dx / d) * 9;
      g.vz = (dz / d) * 9;
      g.shrinkPop = 1;
      // she startles some fear out of your belly instead
      const lost = Math.min(12, s.belly);
      s.belly -= lost;
      p.wag = 1.6;
      s.events.push({ type: 'granny', id: p.id, x: p.x, z: p.z, lost });
      stamp(s, 'a:granny');
      any = true;
      continue;
    }
    scare(s, p, g.x, g.z, id, behind);
    any = true;
  }
  if (ambush && any) {
    s.stats.ambush++;
    stamp(s, 'a:ambush');
  }
  for (const h of s.hunters) {
    if (h.van || h.state === 'flee' || h.imm > 0) continue;
    if (Math.hypot(h.x - g.x, h.z - g.z) > R + 0.4) continue;
    const behind = ambush || isBehind(h, g.x, g.z);
    if (!behind) {
      h.say = '哈！';
      h.sayT = 1.2;
      s.events.push({ type: 'hunterNo', id: h.id, x: h.x, z: h.z });
      continue;
    }
    h.state = 'flee';
    h.t = 4.5;
    h.imm = 14;
    h.say = '鬼啊！';
    h.sayT = 1.8;
    const dx = h.x - g.x,
      dz = h.z - g.z,
      d = Math.hypot(dx, dz) || 1;
    h.run = { x: dx / d, z: dz / d };
    gain(s, 20, s.chains.get(id));
    s.chains.get(id).n++;
    s.events.push({ type: 'hunterScared', id: h.id, x: h.x, z: h.z, pts: 20 });
    stamp(s, 'a:hunter');
    any = true;
  }
  if (!any) s.events.push({ type: 'booMiss' });
}
function gain(s, pts, ch) {
  // XP for levelling: a third of the points, mega chains and ambush bonuses count for less
  s.fear += (pts / 3) * (ch && ch.mega ? 0.35 : 1) * (ch && ch.ambush ? 0.6 : 1);
  s.stats.gained += pts;
  s.stats.score += pts;
  if (ch) ch.pts += pts;
  // fear goes into the belly (a mega BOO's chain is spent, not stored)
  if (!ch || !ch.mega) {
    const f0 = bellyFrac(s);
    s.belly = Math.min(bellyMax(s), s.belly + pts);
    const f1 = bellyFrac(s);
    if (f0 < MEGA_AT && f1 >= MEGA_AT) s.events.push({ type: 'megaReady' });
    if (f0 < 1 && f1 >= 1) s.events.push({ type: 'bellyFull' });
  }
  while (s.lv < MAXLV && s.fear >= LV[s.lv]) {
    s.lv++;
    s.events.push({ type: 'level', lv: s.lv });
    if (s.lv >= MAXLV) stamp(s, 'a:lv6');
  }
}
function stamp(s, id) {
  if (s.stamps.has(id)) return;
  s.stamps.add(id);
  s.events.push({ type: 'stamp', id });
}
const SAY_CHAIN = ['啊！', '哇！', '呀！', '妈呀！'];
export function scare(s, p, sx, sz, chainId, behind = false) {
  const T = TYPES[p.type];
  const ch = s.chains.get(chainId);
  ch.n++;
  ch.t = 0;
  const n = ch.n;
  const mul = (behind ? 2 : 1) * Math.min(4, 1 + 0.5 * (n - 1)) * (ch.ambush ? 2 : 1) * (ch.mega ? 1.5 : 1);
  const pts = Math.round(T.pts * mul);
  p.chain = chainId;
  p.imm = 11;
  p.path = null;
  let dx = p.x - sx,
    dz = p.z - sz,
    d = Math.hypot(dx, dz);
  if (d < 0.05) {
    const a = s.r() * TAU;
    dx = Math.sin(a);
    dz = Math.cos(a);
    d = 1;
  }
  const a = Math.atan2(dx / d, dz / d) + (s.r() - 0.5) * 0.7;
  p.run = { x: Math.sin(a), z: Math.cos(a) };
  if (p.type === 'rider') p.run = { x: p.lane, z: 0 };
  p.state = 'panic';
  p.t = T.panic * (0.85 + s.r() * 0.3);
  p.jump = ch.ambush ? 1.7 : ch.mega ? 1.4 : 1;
  p.say = ch.ambush && s.r() < 0.6 ? '哇啊啊！！' : ch.src === 'chain' && n > 1 && s.r() < 0.6 ? SAY_CHAIN[Math.floor(s.r() * SAY_CHAIN.length)] : T.say;
  p.sayT = 1.5;
  p.curious = 0;
  if (p.type === 'tourist') {
    // they came for this: a happy jump, a clap, and they stay around
    p.t = 1.3;
    p.imm = 5;
    p.say = s.r() < 0.5 ? '耶！好吓人！' : '再来一个！';
  }
  if (p.type === 'guard') {
    p.state = 'faint';
    p.t = 4.5;
    p.say = '咕…';
    s.stats.faint++;
    stamp(s, 'a:faint');
  }
  if (p.type === 'rider') {
    for (let i = 0; i < 4; i++) {
      const aa = s.r() * TAU;
      s.parcels.push({ x: p.x, z: p.z, y: 0.9, vx: Math.sin(aa) * 2.2 + p.lane * 2, vz: Math.cos(aa) * 2.2, vy: 3 + s.r() * 2, r: s.r() * TAU, c: Math.floor(s.r() * 3) });
    }
    if (s.parcels.length > 40) s.parcels.splice(0, s.parcels.length - 40);
  }
  if (p.dog) {
    p.dog.bark = 3.2;
    s.events.push({ type: 'bark', x: p.dog.x, z: p.dog.z });
    for (const h of s.hunters) {
      if (h.state === 'flee' || h.state === 'chase') continue;
      h.state = 'alert';
      h.path = pathTo(h.x, h.z, p.dog.x, p.dog.z);
      h.t = 12;
      h.say = '！';
      h.sayT = 1.2;
    }
  }
  s.stats.scared++;
  s.stats.byType[p.type] = (s.stats.byType[p.type] || 0) + 1;
  if (s.stats.scared >= 20) stamp(s, 'a:night20');
  gain(s, pts, ch);
  houseScare(s, p.x, p.z, pts);
  s.events.push({ type: 'scare', id: p.id, ptype: p.type, x: p.x, z: p.z, pts, behind, n, chain: chainId, ambush: !!ch.ambush, mega: !!ch.mega });
  stamp(s, 'p:' + p.type);
  // the partner bolts too
  if (p.partner >= 0) {
    const q = s.people[p.partner];
    if (canScare(q)) scare(s, q, sx, sz, chainId, false);
  }
}
function personStep(s, p, dt) {
  const T = TYPES[p.type];
  p.sayT = Math.max(0, p.sayT - dt);
  p.imm = Math.max(0, p.imm - dt);
  p.jump = Math.max(0, (p.jump || 0) - dt * 2.5);
  p.wag = Math.max(0, (p.wag || 0) - dt);
  p.ph += dt;
  if (p.dog) dogStep(s, p, dt);
  let vx = 0,
    vz = 0,
    spd = 0;
  switch (p.state) {
    case 'faint':
      p.t -= dt;
      if (p.t <= 0) {
        p.state = 'panic';
        p.t = 2.2;
        p.say = '鬼啊！';
        p.sayT = 1.2;
      }
      break;
    case 'panic': {
      p.t -= dt;
      spd = T.run;
      // wobble a little while running
      const w = Math.sin(p.ph * 7) * 0.25;
      vx = (p.run.x * Math.cos(w) + p.run.z * Math.sin(w)) * spd;
      vz = (p.run.z * Math.cos(w) - p.run.x * Math.sin(w)) * spd;
      if (p.type === 'rider') vz = (p.lane > 0 ? 1.4 : -1.4) - p.z;
      // bump into others: they catch the panic
      const ch = s.chains.get(p.chain);
      for (const q of s.people) {
        if (q === p || !canScare(q)) continue;
        const rr = p.r + q.r + (p.type === 'rider' ? 1.3 : 1.1);
        if (Math.abs(q.x - p.x) > rr || Math.abs(q.z - p.z) > rr) continue;
        if (Math.hypot(q.x - p.x, q.z - p.z) < rr) {
          if (ch) ch.src = 'chain';
          scare(s, q, p.x, p.z, ch ? p.chain : newChain(s, 'chain'), false);
          s.events.push({ type: 'bump', x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 });
        }
      }
      if (p.t <= 0) {
        p.state = 'shaken';
        p.t = 0;
        p.path = null;
      }
      break;
    }
    case 'idle':
      p.curCool = Math.max(0, (p.curCool || 0) - dt);
      if (s.g.disguise && s.g.disguise.kind !== 'lamp' && s.g.disguise.kind !== 'bin' && p.curCool <= 0 && Math.hypot(s.g.x - p.x, s.g.z - p.z) < 6 && s.r() < dt * 0.3) {
        p.state = 'curious';
        p.t = 6;
        p.say = '咦？';
        p.sayT = 1.4;
        p.arrived = false;
        break;
      }
      p.face += angDiff(p.home.face + Math.sin(p.ph * 0.4 + p.id) * 0.5, p.face) * (1 - Math.exp(-dt * 2));
      break;
    case 'curious': {
      // "咦？" — walk up to the odd pumpkin / mannequin / sheet and stare at it
      const D = s.g.disguise;
      p.t -= dt;
      if (!D || p.t <= 0) {
        p.state = p.home ? 'return' : 'walk';
        p.curCool = 14;
        p.path = null;
        break;
      }
      const dx = s.g.x - p.x,
        dz = s.g.z - p.z,
        d = Math.hypot(dx, dz) || 1;
      if (d > 1.3) {
        spd = T.walk * 1.1;
        vx = (dx / d) * spd;
        vz = (dz / d) * spd;
      } else {
        p.face += angDiff(Math.atan2(dx, dz), p.face) * (1 - Math.exp(-dt * 6));
        if (!p.arrived) {
          p.arrived = true;
          p.say = s.g.disguise.kind === 'pumpkin' ? '好大的南瓜…' : s.g.disguise.kind === 'mannequin' ? '这假人…？' : '咦？';
          p.sayT = 2.2;
        }
      }
      break;
    }
    case 'shaken':
    case 'walk':
    default: {
      spd = T.walk * (p.state === 'shaken' ? 0.7 : 1);
      if (p.type === 'rider') {
        // up and down the street
        vx = p.lane * spd;
        vz = (p.lane > 0 ? 1.4 : -1.4) - p.z;
        if ((p.lane > 0 && p.x > 32) || (p.lane < 0 && p.x < -32)) p.lane *= -1;
        if (p.state === 'shaken' && p.imm <= 0) p.state = 'walk';
        break;
      }
      if (p.home && p.state === 'shaken' && p.imm < 7) p.state = 'return';
      if (p.state === 'shaken' && !p.home && p.imm <= 0) p.state = 'walk';
      if (p.lead >= 0 && p.state === 'walk') {
        // follow your partner, side by side
        const L = s.people[p.lead];
        if (L.state === 'walk') {
          const tx = L.x + Math.cos(L.face) * 0.7,
            tz = L.z - Math.sin(L.face) * 0.7;
          const dx = tx - p.x,
            dz = tz - p.z,
            d = Math.hypot(dx, dz);
          const sp2 = d > 0.15 ? Math.min(T.walk * 2.2, d * 3) : 0;
          if (d > 0.01) {
            vx = (dx / d) * sp2;
            vz = (dz / d) * sp2;
          }
          if (d < 0.3) p.face += angDiff(L.face, p.face) * (1 - Math.exp(-dt * 5));
          break;
        }
      }
      if (p.type === 'cat' && p.rest > 0) {
        p.rest -= dt;
        break;
      }
      p.curCool = Math.max(0, (p.curCool || 0) - dt);
      const D = s.g.disguise;
      if (D && p.state === 'walk' && p.type !== 'rider' && p.lead < 0 && p.curCool <= 0 && D.kind !== 'lamp' && D.kind !== 'bin' && Math.hypot(s.g.x - p.x, s.g.z - p.z) < 8 && s.r() < dt * 0.45) {
        p.state = 'curious';
        p.t = 7;
        p.say = '咦？';
        p.sayT = 1.4;
        p.arrived = false;
        p.path = null;
        break;
      }
      const v = wander(s, p, dt, spd);
      vx = v.x;
      vz = v.z;
      break;
    }
    case 'return': {
      spd = T.walk * 1.2;
      if (!p.path) p.path = pathTo(p.x, p.z, p.home.x, p.home.z);
      const v = follow(p, spd);
      vx = v.x;
      vz = v.z;
      if (!p.path.length || Math.hypot(p.x - p.home.x, p.z - p.home.z) < 0.25) {
        p.state = 'idle';
        p.x = p.home.x;
        p.z = p.home.z;
        p.path = null;
      }
      break;
    }
  }
  if (vx || vz) {
    const nx = p.x + vx * dt,
      nz = p.z + vz * dt;
    const res = p.state === 'return' && Math.hypot(p.x - p.home.x, p.z - p.home.z) < 1.2 ? { x: nx, z: nz, hit: false } : collide(nx, nz, p.r);
    if (res.hit && p.state === 'panic') {
      // ran into something: veer along it
      const side = Math.sin(p.ph * 3 + p.id) > 0 ? 1 : -1;
      const a = Math.atan2(p.run.x, p.run.z) + side * 1.2;
      p.run = { x: Math.sin(a), z: Math.cos(a) };
    }
    if (res.hit && p.state !== 'panic' && p.path) p.stuck = (p.stuck || 0) + dt;
    p.x = res.x;
    p.z = res.z;
    if (Math.hypot(vx, vz) > 0.1) p.face += angDiff(Math.atan2(vx, vz), p.face) * (1 - Math.exp(-dt * 9));
    p.spd = Math.hypot(vx, vz);
  } else p.spd = 0;
}
function follow(p, spd) {
  while (p.path && p.path.length && Math.hypot(p.path[0].x - p.x, p.path[0].z - p.z) < 0.35) p.path.shift();
  if (!p.path || !p.path.length) return { x: 0, z: 0 };
  const t = p.path[0];
  const dx = t.x - p.x,
    dz = t.z - p.z,
    d = Math.hypot(dx, dz) || 1;
  return { x: (dx / d) * spd, z: (dz / d) * spd };
}
// stroll the grid: keep going roughly the same way, turn at random
function wander(s, p, dt, spd) {
  if (p.stuck > 1) {
    p.path = null;
    p.stuck = 0;
  }
  if (!p.path || !p.path.length) {
    const here = nearestNode(p.x, p.z);
    if (!here) return { x: 0, z: 0 };
    if (Math.hypot(here.x - p.x, here.z - p.z) > 0.5) {
      p.path = [{ x: here.x, z: here.z }];
    } else {
      let best = null,
        bw = -Infinity;
      for (const id of here.n) {
        const n = NAV.nodes[id];
        const a = Math.atan2(n.x - here.x, n.z - here.z);
        const w = Math.cos(angDiff(a, p.dir)) * 2.2 + s.r() * 1.6;
        if (w > bw) {
          bw = w;
          best = n;
        }
      }
      if (!best) return { x: 0, z: 0 };
      p.dir = Math.atan2(best.x - here.x, best.z - here.z);
      p.path = [{ x: best.x, z: best.z }];
      if (p.type === 'cat' && s.r() < 0.25) p.rest = 1 + s.r() * 2.5;
    }
  }
  return follow(p, spd);
}
function dogStep(s, p, dt) {
  const d = p.dog;
  d.ph += dt;
  d.bark = Math.max(0, d.bark - dt);
  if (d.bark > 0) {
    // stands its ground and barks
    d.face += angDiff(Math.atan2(s.g.x - d.x, s.g.z - d.z), d.face) * (1 - Math.exp(-dt * 6));
    return;
  }
  const tx = p.x + Math.sin(p.face + 0.7) * 1.1,
    tz = p.z + Math.cos(p.face + 0.7) * 1.1;
  const dx = tx - d.x,
    dz = tz - d.z,
    dd = Math.hypot(dx, dz);
  if (dd > 0.08) {
    const sp = Math.min(9, dd * 4);
    d.x += (dx / dd) * sp * dt;
    d.z += (dz / dd) * sp * dt;
    d.face += angDiff(Math.atan2(dx, dz), d.face) * (1 - Math.exp(-dt * 8));
  }
  d.spd = dd * 4;
}

// ── ghost hunters ────────────────────────────────────────
function hunterStep(s, h, dt) {
  h.sayT = Math.max(0, h.sayT - dt);
  h.imm = Math.max(0, h.imm - dt);
  h.ph += dt;
  const g = s.g;
  let spd = 0,
    v = { x: 0, z: 0 };
  h.t -= dt;
  if (h.van) {
    // drives up and down the street, sweeping the sidewalks with a searchlight
    const sp = 3.2;
    h.x += h.lane * sp * dt;
    h.z += ((h.lane > 0 ? 1.4 : -1.4) - h.z) * Math.min(1, dt * 2);
    if ((h.lane > 0 && h.x > 31) || (h.lane < 0 && h.x < -31)) h.lane *= -1;
    h.face += angDiff(h.lane > 0 ? Math.PI / 2 : -Math.PI / 2, h.face) * Math.min(1, dt * 1.5);
    h.aim = h.face + Math.sin(h.ph * 0.7) * 1.9;
    h.spd = sp;
    h.beamOn = 1;
    return;
  }
  switch (h.state) {
    case 'flee': {
      spd = 4.6;
      v = { x: h.run.x * spd, z: h.run.z * spd };
      h.beamOn = Math.max(0, h.beamOn - dt * 4);
      if (h.t <= 0) {
        h.state = 'patrol';
        h.path = null;
      }
      break;
    }
    case 'chase': {
      spd = 2.55 + s.lv * 0.12;
      const dx = g.x - h.x,
        dz = g.z - h.z,
        d = Math.hypot(dx, dz) || 1;
      if (h.seen) {
        h.last = { x: g.x, z: g.z };
        h.seenT = 0;
      } else h.seenT += dt;
      h.chaseT = (h.chaseT || 0) + dt;
      if (h.chaseT > 5.5) {
        // out of breath: a window to slip away
        h.state = 'tired';
        h.t = 2.6;
        h.chaseT = 0;
        h.say = '呼…呼…';
        h.sayT = 2;
        s.events.push({ type: 'tired', id: h.id });
        break;
      }
      if (d > 2.2) v = { x: (dx / d) * spd, z: (dz / d) * spd };
      h.aimTo = Math.atan2(dx, dz);
      if (h.seenT > 1.4) {
        h.state = 'search';
        h.t = 3.5;
        h.path = h.last ? pathTo(h.x, h.z, h.last.x, h.last.z) : null;
        h.say = '？';
        h.sayT = 1.2;
      }
      break;
    }
    case 'tired':
      h.beamOn = Math.max(0.2, h.beamOn - dt * 3);
      h.aim = h.face;
      if (h.t <= 0) {
        h.state = 'patrol';
        h.path = null;
      }
      break;
    case 'alert':
    case 'search': {
      spd = h.state === 'alert' ? 3.3 : 1.8;
      if (h.path && h.path.length) v = follow(h, spd);
      else h.aimTo = h.face + Math.sin(h.ph * 2.2) * 1.2;
      if (h.t <= 0 || (h.state === 'alert' && (!h.path || !h.path.length))) {
        if (h.state === 'alert') {
          h.state = 'search';
          h.t = 4;
        } else {
          h.state = 'patrol';
          h.path = null;
        }
      }
      break;
    }
    case 'patrol':
    default: {
      spd = 1.5;
      if (!h.path || !h.path.length) {
        // walk to somewhere a bit away
        const r = s.r;
        for (let k = 0; k < 10; k++) {
          const n = randomNode(r);
          const d = Math.hypot(n.x - h.x, n.z - h.z);
          if (d > 8 && d < 30) {
            h.path = pathTo(h.x, h.z, n.x, n.z);
            break;
          }
        }
      }
      v = follow(h, spd);
      break;
    }
  }
  if (v.x || v.z) {
    const res = collide(h.x + v.x * dt, h.z + v.z * dt, 0.38);
    if (res.hit) h.stuck = (h.stuck || 0) + dt;
    if (h.stuck > 1.5) {
      h.path = null;
      h.stuck = 0;
    }
    h.x = res.x;
    h.z = res.z;
    if (h.state !== 'chase') h.face += angDiff(Math.atan2(v.x, v.z), h.face) * (1 - Math.exp(-dt * 6));
  }
  if (h.state === 'chase') h.face += angDiff(h.aimTo, h.face) * (1 - Math.exp(-dt * 6));
  h.spd = Math.hypot(v.x, v.z);
  // the torch sweeps left and right while walking
  if (h.state === 'tired') return;
  const sweep = h.state === 'patrol' ? Math.sin(h.ph * 1.25) * 0.55 : h.state === 'search' ? Math.sin(h.ph * 2.6) * 0.9 : 0;
  h.aim = h.face + sweep;
  if (h.state !== 'flee' && h.state !== 'tired') h.beamOn = Math.min(1, h.beamOn + dt * 2);
  if (h.state !== 'chase') h.chaseT = Math.max(0, (h.chaseT || 0) - dt * 0.5);
}
// is the ghost inside a hunter's torch beam?
export function inBeam(s, h) {
  if (h.beamOn < 0.5 || h.state === 'flee' || h.state === 'tired') return false;
  const g = s.g;
  const dx = g.x - h.x,
    dz = g.z - h.z,
    d = Math.hypot(dx, dz);
  if (g.disguise && Math.hypot(g.vx, g.vz) < 0.6) return false; // a lamp is a lamp
  if (d > beamLen(s, h) || d < 0.01) return d < 0.9;
  const a = Math.atan2(dx, dz);
  const half = BEAM_HALF + (0.3 * ghostSize(s)) / Math.max(1, d);
  if (Math.abs(angDiff(a, h.aim)) > half) return false;
  if (g.inWall) return false;
  return !blockedLOS(h.x, h.z, g.x, g.z);
}
function beamCheck(s, dt) {
  const g = s.g;
  let any = false;
  for (const h of s.hunters) {
    h.seen = h.state !== 'tired' && inBeam(s, h);
    if (h.seen && h.van) {
      any = true;
      // the van radios the others
      if (h.say === '' || h.sayT <= 0) {
        h.say = '发现目标！';
        h.sayT = 1.5;
        for (const o of s.hunters) if (!o.van && o.state === 'patrol') ((o.state = 'alert'), (o.path = pathTo(o.x, o.z, g.x, g.z)), (o.t = 10));
      }
      continue;
    }
    if (h.seen) {
      any = true;
      if (h.state !== 'chase') {
        h.state = 'chase';
        h.seenT = 0;
        h.say = '在那！';
        h.sayT = 1.4;
        s.events.push({ type: 'spotted', id: h.id });
      }
    }
  }
  if (any && !g.inBeam) s.events.push({ type: 'beamIn' });
  g.inBeam = any;
  if (any) {
    g.beamT += dt;
    // caught in the light: unbanked fear spills out as wisps
    if ((g.spillT -= dt) <= 0) {
      g.spillT = 1.0;
      spill(s);
    }
  } else {
    g.beamT = 0;
    g.spillT = 0;
  }
}
// ── possession ───────────────────────────────────────────
// spot: the target the button showed. It is honoured a little beyond the show range so
// a tap while drifting away still works; otherwise the nearest spot is used.
export function tryHaunt(s, spot = null) {
  const g = s.g;
  const fail = (why) => (s.events.push({ type: 'hauntFail', why }), false);
  if (s.lv < HAUNT_LV) return fail('lv');
  if (s.haunt) return fail('busy');
  if (g.hauntCool > 0) return fail('cool');
  const h = spot && Math.hypot(spot.x - g.x, spot.z - g.z) < HAUNT_KEEP ? spot : nearHaunt(s);
  if (!h) return fail('far');
  s.haunt = { spot: h, t: HAUNT_TIME, chain: newChain(s, 'haunt') };
  g.hauntCool = HAUNT_COOL;
  s.events.push({ type: 'haunt', spot: h });
  return true;
}
function hauntStep(s, dt) {
  const H = s.haunt;
  if (!H) return;
  H.t -= dt;
  for (const p of s.people) {
    if (!canScare(p)) continue;
    if (Math.hypot(p.x - H.spot.x, p.z - H.spot.z) < 3.2) {
      scare(s, p, H.spot.x, H.spot.z, H.chain, false);
      s.events.push({ type: 'hauntScare', x: H.spot.x, z: H.spot.z });
      stamp(s, 'a:haunt');
    }
  }
  if (H.t <= 0) {
    s.haunt = null;
    s.events.push({ type: 'hauntEnd' });
  }
}
// ── chains: one BOO and everyone who caught the panic from it ──
function chainStep(s, dt) {
  for (const [id, ch] of s.chains) {
    ch.t += dt;
    const live = s.people.some((p) => p.chain === id && (p.state === 'panic' || p.state === 'faint'));
    if (live || ch.t < 0.8 || (s.haunt && s.haunt.chain === id)) continue;
    s.chains.delete(id);
    if (ch.n <= 0) continue;
    if (ch.n > s.stats.chain) s.stats.chain = ch.n;
    if (ch.n > s.best.chain) s.best.chain = ch.n;
    if (ch.n >= 5) stamp(s, 'a:chain5');
    s.events.push({ type: 'chainEnd', n: ch.n, pts: ch.pts });
  }
}
// the live chain counter (biggest chain still running)
export function liveChain(s) {
  let best = 0;
  for (const ch of s.chains.values()) best = Math.max(best, ch.n);
  return best;
}
function dawn(s) {
  s.phase = 'dawn';
  s.haunt = null;
  s.g.holding = false;
  s.g.charge = 0;
  // flush chains
  for (const ch of s.chains.values()) if (ch.n > s.stats.chain) s.stats.chain = ch.n;
  if (s.stats.chain > s.best.chain) s.best.chain = s.stats.chain;
  if (s.stats.chain >= 5) stamp(s, 'a:chain5');
  s.chains.clear();
  if (s.g.disguise) s.g.disguise = null;
  if (s.belly > 0) {
    // the sun is up: the ghost hurries home and only half of it makes it
    const amt = Math.round(s.belly * 0.16);
    s.soul += amt;
    s.stats.banked += amt;
    s.stats.dawnBank = amt;
    s.belly = 0;
  }
  s.wisps = [];
  s.mega = null;
  if (s.finale) {
    s.finaleDone = true;
    s.stats.finale = true;
  }
  const record = s.night > 1 && s.stats.scared > s.best.night;
  s.best.night = Math.max(s.best.night, s.stats.scared);
  s.events.push({ type: 'dawn', stats: { ...s.stats }, lv: s.lv, record, haunted: hauntedCount(s), soul: s.soul });
}
export function nextNight(s) {
  s.night++;
  startNight(s);
}
export function toSave(s) {
  return {
    lv: s.lv,
    fear: Math.round(s.fear),
    night: s.phase === 'dawn' ? s.night + 1 : s.night,
    stamps: [...s.stamps],
    best: s.best,
    soul: Math.round(s.soul),
    up: { ...s.up },
    houseFear: s.houseFear.map((v) => Math.round(v)),
    haunted: [...s.haunted],
    streets: { ...s.streets },
    disguises: [...s.disguises],
    finaleNight: s.finaleNight,
    finaleDone: s.finaleDone,
  };
}

// ── v0.2 systems ─────────────────────────────────────────
// bank: float into the haunted house's door
// where you can bank: the graveyard house, and the door of every house you have haunted
export function bankSpots(s) {
  const out = [{ x: HOME_DOOR.x, z: HOME_DOOR.z, i: -1 }];
  HOUSES.forEach((H, i) => s.haunted[i] && out.push({ x: H.x, z: H.z + H.face * (H.d / 2 + 1.3), i }));
  return out;
}
export const nearestBank = (s) => bankSpots(s).sort((a, b) => Math.hypot(a.x - s.g.x, a.z - s.g.z) - Math.hypot(b.x - s.g.x, b.z - s.g.z))[0];
function bank(s, spot) {
  const f = bellyFrac(s);
  const mult = bankMult(f);
  const amt = Math.round(s.belly * mult * 0.26);
  s.soul += amt;
  s.stats.banked += amt;
  s.stats.banks++;
  s.events.push({ type: 'bank', amt, mult, frac: f, belly: Math.round(s.belly), x: spot.x, z: spot.z, house: spot.i });
  if (f >= 0.95) stamp(s, 'a:bankfull');
  s.belly = 0;
}
// spill: a torch hit knocks a chunk of unbanked fear out as wisps you can grab back
function spill(s) {
  const amt = s.belly * 0.18 * (1 - 0.08 * s.up.sneak);
  if (amt < 2) return;
  s.belly -= amt;
  s.stats.lost += amt;
  const g = s.g;
  const n = Math.min(5, 2 + Math.floor(amt / 8));
  for (let i = 0; i < n; i++) {
    const a = s.r() * TAU,
      sp = 1.6 + s.r() * 1.8;
    s.wisps.push({ x: g.x, z: g.z, y: 1, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, vy: 2.5 + s.r() * 1.5, v: amt / n, t: 7, ph: s.r() * 6 });
  }
  if (s.wisps.length > 30) s.wisps.splice(0, s.wisps.length - 30);
  s.events.push({ type: 'spill', amt, x: g.x, z: g.z });
}
function wispStep(s, dt) {
  for (let i = s.wisps.length - 1; i >= 0; i--) {
    const w = s.wisps[i];
    w.t -= dt;
    if (w.y > 0 || w.vy > 0) {
      w.vy -= 9 * dt;
      w.x += w.vx * dt;
      w.z += w.vz * dt;
      w.y = Math.max(0, w.y + w.vy * dt);
      if (w.y === 0) w.vy = w.vx = w.vz = 0;
    }
    if (w.t <= 0) s.wisps.splice(i, 1);
  }
}
// 超级BOO: a shockwave that rolls outward and scares everyone it passes
export function mega(s) {
  const g = s.g;
  const R = megaRadius(s);
  const id = newChain(s, 'mega');
  s.chains.get(id).mega = true;
  s.mega = { x: g.x, z: g.z, r: 0, R, id, hit: new Set(), t: 0 };
  s.stats.mega++;
  stamp(s, 'a:mega');
  g.booT = 0;
  s.events.push({ type: 'mega', x: g.x, z: g.z, R, belly: Math.round(s.belly) });
  s.belly = 0;
  if (g.disguise) endDisguise(s, 'ambush');
}
function megaStep(s, dt) {
  const M = s.mega;
  if (!M) return;
  M.t += dt;
  M.r = Math.min(M.R, M.r + dt * 16);
  for (const p of s.people) {
    if (M.hit.has(p.id) || !canScare(p)) continue;
    if (Math.hypot(p.x - M.x, p.z - M.z) < M.r + p.r) {
      M.hit.add(p.id);
      scare(s, p, M.x, M.z, M.id, isBehind(p, M.x, M.z));
    }
  }
  for (const h of s.hunters) {
    if (h.van || h.state === 'flee' || M.hit.has('h' + h.id)) continue;
    if (Math.hypot(h.x - M.x, h.z - M.z) < M.r) {
      M.hit.add('h' + h.id);
      h.state = 'flee';
      h.t = 4.5;
      h.imm = 10;
      h.say = '鬼啊！';
      h.sayT = 1.8;
      const dx = h.x - M.x,
        dz = h.z - M.z,
        d = Math.hypot(dx, dz) || 1;
      h.run = { x: dx / d, z: dz / d };
    }
  }
  const ch = s.chains.get(M.id);
  if (ch) ch.t = 0;
  if (M.r >= M.R && M.t > M.R / 16 + 0.2) s.mega = null;
}
// disguise: turn into whatever fits the spot you are on
export function toggleDisguise(s) {
  const g = s.g;
  if (s.phase !== 'night') return false;
  if (g.disguise) {
    endDisguise(s, 'cancel');
    return true;
  }
  if (g.disguiseCool > 0) {
    s.events.push({ type: 'disguiseFail', why: 'cool' });
    return false;
  }
  const kind = disguiseKind(g.x, g.z);
  if (!s.disguises.has(kind)) {
    s.disguises.add(kind);
    s.events.push({ type: 'disguiseNew', kind });
  }
  g.disguise = { kind, t: disguiseTime(s), max: disguiseTime(s) };
  g.holding = false;
  g.charge = 0;
  g.vx = g.vz = 0;
  s.events.push({ type: 'disguise', kind, x: g.x, z: g.z });
  return true;
}
function endDisguise(s, why) {
  const g = s.g;
  if (!g.disguise) return;
  const kind = g.disguise.kind;
  g.disguise = null;
  g.disguiseCool = why === 'cancel' ? 1.5 : disguiseCoolT(s);
  s.events.push({ type: 'undisguise', kind, why, x: g.x, z: g.z });
}
// every scare frightens the nearest house a little; enough and it turns haunted
function houseScare(s, x, z, pts) {
  let bi = -1,
    bd = 16;
  HOUSES.forEach((H, i) => {
    if (s.haunted[i]) return;
    const dx = Math.max(Math.abs(x - H.x) - H.w / 2, 0),
      dz = Math.max(Math.abs(z - H.z) - H.d / 2, 0);
    const d = Math.hypot(dx, dz);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  // word gets around: every house hears a little of every scare
  HOUSES.forEach((H, i) => !s.haunted[i] && i !== bi && (s.houseFear[i] += pts * 0.15));
  if (bi >= 0) s.houseFear[bi] += pts;
  else bi = s.houseFear.reduce((m, v, i) => (!s.haunted[i] && (m < 0 || v > s.houseFear[m]) ? i : m), -1);
  if (bi < 0 || s.houseFear[bi] < hauntAt(s)) return;
  s.haunted[bi] = true;
  s.stats.houses++;
  stamp(s, 'a:house');
  s.events.push({ type: 'houseHaunted', i: bi, n: hauntedCount(s) });
  for (const k of ['n', 's']) {
    if (s.streets[k]) continue;
    const row = ROWS[k];
    if (row.filter((i) => s.haunted[i]).length >= Math.ceil(row.length * 0.6)) {
      s.streets[k] = true;
      stamp(s, 'a:street');
      s.events.push({ type: 'ghostStreet', side: k });
    }
  }
  if (hauntedCount(s) >= HOUSES.length && !s.finaleNight && !s.finaleDone) {
    s.finaleNight = s.night + 1;
    stamp(s, 'a:town');
    s.events.push({ type: 'townHaunted' });
  }
}
export const houseFrac = (s, i) => (s.haunted[i] ? 1 : clamp(s.houseFear[i] / hauntAt(s), 0, 1));
