// Tornado Town — pure rules. Metres, y up, north = -z. Runs in node for the bots.
// One map that keeps opening outward: garden → village → town → coast on the home
// island, then open sea, an archipelago, a continent ring of skyscrapers and
// mountains, and ever-bigger seas beyond. Each ring is fenced off until your score
// breaks the fence open, and every ring you open buys more time on the clock.
export const TIME = { start: 32, gates: [12, 12, 13, 12, 13, 12, 11, 10, 10], landmark: 7 };
export const ROUND = TIME.start;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const ISLAND = 92;
export const BEACH = 84;
export const HEDGE_R = 12.5;
export const WALL_R = 38;
export const FENCE_R = 68;
export const CAPE = { x: 0, z: -100, r: 11 };
export const LAND = { r0: 345, r1: 470 };
export const roads = { rings: [25, 53, 80], spokes: [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2] };

// Rings from the centre out. A ring's fence stands at its outer radius R; opening it
// lets you into the next ring. `k` scales the fence model for the far rings.
export const RINGS = [
  { name: '花园', R: HEDGE_R, gate: 'hedge', n: 62 },
  { name: '村子', R: WALL_R, gate: 'wall', n: 60 },
  { name: '小镇', R: FENCE_R, gate: 'fence', n: 108 },
  { name: '海边', R: 120, gate: 'buoy', n: 110 },
  { name: '外海', R: 200, gate: 'turbine', n: 72 },
  { name: '群岛', R: 320, gate: 'cloudwall', n: 64 },
  { name: '大陆', R: 490, gate: 'bigwall', n: 92 },
  { name: '风暴洋', R: 720, gate: 'cloudwall', n: 80, k: 2.2 },
  { name: '巨人群岛', R: 1020, gate: 'turbine', n: 84, k: 3.8 },
  { name: '世界尽头', R: 1450 },
];
export const WORLD_R = RINGS[RINGS.length - 1].R;

// s: the size the twister has to reach to lift it. col: footprint radius.
// zone: [inner, outer] radius it is scattered in, n: how many.
// sea: placed on water; land: placed on the continent ring.
export const TYPES = [
  { id: 'grass', name: '草丛', s: 0.1, col: 0.08, n: 380, zone: [1.5, 83] },
  { id: 'leaf', name: '落叶', s: 0.12, col: 0.1, n: 70, zone: [1.2, 11.8] },
  { id: 'flower', name: '小花', s: 0.2, col: 0.12, n: 60, zone: [1.2, 11.8] },
  { id: 'cup', name: '茶杯', s: 0.26, col: 0.14, n: 14, zone: [2, 11] },
  { id: 'ball', name: '皮球', s: 0.32, col: 0.18, n: 10, zone: [2, 11] },
  { id: 'can', name: '水壶', s: 0.4, col: 0.2, n: 8, zone: [2, 11] },
  { id: 'gnome', name: '小矮人', s: 0.5, col: 0.22, n: 10, zone: [2, 11.5] },
  { id: 'pot', name: '花盆', s: 0.6, col: 0.26, n: 14, zone: [2, 11.5] },
  { id: 'bath', name: '鸟浴盆', s: 0.85, col: 0.4, n: 4, zone: [3, 10.5] },
  { id: 'barrow', name: '手推车', s: 1.05, col: 0.5, n: 4, zone: [3, 10.5] },
  { id: 'mailbox', name: '邮筒', s: 0.8, col: 0.25, n: 14, zone: [14, 37] },
  { id: 'bin', name: '垃圾桶', s: 0.95, col: 0.35, n: 30, zone: [14, 37] },
  { id: 'bench', name: '长椅', s: 1.4, col: 0.7, n: 22, zone: [14, 37] },
  { id: 'bike', name: '自行车', s: 1.55, col: 0.7, n: 22, zone: [14, 37] },
  { id: 'person', name: '路人', s: 1.65, col: 0.35, n: 34, zone: [14, 64], walker: true },
  { id: 'cart', name: '水果车', s: 2.0, col: 0.95, n: 10, zone: [14, 37] },
  { id: 'lamp', name: '路灯', s: 2.3, col: 0.25, n: 34, zone: [14, 64] },
  { id: 'tree', name: '小树', s: 3, col: 0.8, n: 46, zone: [14, 37] },
  { id: 'car', name: '汽车', s: 3.8, col: 1.9, n: 34, zone: [14, 84], road: true },
  { id: 'kiosk', name: '报亭', s: 4.4, col: 1.6, n: 8, zone: [16, 36] },
  { id: 'rock', name: '礁石', s: 0.9, col: 0.5, n: 18, zone: [85, 90] },
  { id: 'deckchair', name: '躺椅', s: 1.3, col: 0.6, n: 14, zone: [85, 90] },
  { id: 'umbrella', name: '沙滩伞', s: 2.2, col: 0.9, n: 12, zone: [85, 90] },
  { id: 'shed', name: '小木屋', s: 5.6, col: 2.6, n: 14, zone: [40, 65] },
  { id: 'bigtree', name: '大树', s: 6.6, col: 2.2, n: 34, zone: [40, 82] },
  { id: 'boat', name: '小船', s: 7.2, col: 3, n: 12, zone: [95, 116], sea: true },
  { id: 'bus', name: '公交车', s: 8.2, col: 4, n: 8, zone: [40, 65], road: true },
  { id: 'house', name: '房子', s: 9.2, col: 4.6, n: 26, zone: [42, 64] },
  { id: 'cottage', name: '海边小屋', s: 9.2, col: 4.6, n: 10, zone: [71, 81] },
  { id: 'bighouse', name: '大房子', s: 12, col: 6, n: 12, zone: [44, 63] },
  { id: 'warehouse', name: '仓库', s: 14.5, col: 7.5, n: 6, zone: [70, 80] },
  { id: 'windmill', name: '风车', s: 16, col: 5, n: 2, zone: [72, 80] },
  { id: 'ship', name: '大船', s: 18.5, col: 8, n: 4, zone: [98, 116], sea: true },
  { id: 'tower', name: '钟楼', s: 21, col: 6, n: 1, at: [44, 18] },
  { id: 'lighthouse', name: '灯塔', s: 25, col: 5, n: 1, at: [CAPE.x, CAPE.z], landmark: true },
  // open sea
  { id: 'ferry', name: '渡轮', s: 20, col: 8, n: 8, zone: [128, 194], sea: true },
  { id: 'islet', name: '小岛', s: 24, col: 11, n: 10, zone: [130, 192], sea: true },
  { id: 'cargo', name: '货轮', s: 28, col: 11, n: 8, zone: [130, 194], sea: true },
  // archipelago
  { id: 'island', name: '海岛', s: 44, col: 20, n: 10, zone: [212, 312], sea: true },
  { id: 'cruise', name: '邮轮', s: 52, col: 20, n: 6, zone: [212, 312], sea: true },
  { id: 'volcano', name: '火山岛', s: 78, col: 30, n: 2, zone: [225, 305], sea: true, landmark: true },
  // continent ring
  { id: 'skyscraper', name: '摩天楼', s: 60, col: 12, n: 28, zone: [LAND.r0, LAND.r1], land: true },
  { id: 'stadium', name: '体育场', s: 88, col: 34, n: 3, zone: [LAND.r0, LAND.r1], land: true, landmark: true },
  { id: 'mountain', name: '雪山', s: 125, col: 40, n: 6, zone: [LAND.r0, LAND.r1], land: true, landmark: true },
  // fences (never liftable; opened by score)
  { id: 'hedge', name: '树篱', s: 1e9, col: 0.72, wall: true },
  { id: 'wall', name: '石墙', s: 1e9, col: 2.2, wall: true },
  { id: 'fence', name: '铁栅栏', s: 1e9, col: 2.1, wall: true },
  { id: 'buoy', name: '浮标线', s: 1e9, col: 3.4, wall: true },
  { id: 'turbine', name: '海上风车', s: 1e9, col: 6, wall: true },
  { id: 'cloudwall', name: '暴风云', s: 1e9, col: 13, wall: true },
  { id: 'bigwall', name: '巨墙', s: 1e9, col: 15, wall: true },
];
export const TYPE = Object.fromEntries(TYPES.map((t, i) => [t.id, { ...t, index: i }]));
// The same models again, scaled up, to fill the far rings.
export const EXTRA = [
  { id: 'boat', k: 1, n: 14, zone: [124, 196], sea: true },
  { id: 'cargo', k: 1.6, n: 6, zone: [212, 312], sea: true },
  { id: 'islet', k: 1.7, n: 8, zone: [212, 312], sea: true },
  { id: 'house', k: 4, n: 18, zone: [LAND.r0, LAND.r1], land: true },
  { id: 'bigtree', k: 4.5, n: 24, zone: [LAND.r0, LAND.r1], land: true },
  { id: 'cruise', k: 2.4, n: 10, zone: [500, 712], sea: true },
  { id: 'island', k: 2.6, n: 10, zone: [500, 712], sea: true },
  { id: 'volcano', k: 2, n: 4, zone: [520, 700], sea: true },
  { id: 'cargo', k: 6, n: 8, zone: [740, 1012], sea: true },
  { id: 'island', k: 4.5, n: 12, zone: [740, 1012], sea: true },
  { id: 'mountain', k: 2.4, n: 6, zone: [760, 1000], sea: true },
  { id: 'volcano', k: 4.6, n: 8, zone: [1050, 1440], sea: true },
  { id: 'island', k: 7, n: 10, zone: [1050, 1440], sea: true },
  { id: 'cruise', k: 6.5, n: 8, zone: [1050, 1440], sea: true },
];
export const nameOf = (id, k = 1) => (k >= 3.5 ? '超巨型' : k >= 1.5 ? '巨型' : '') + TYPE[id].name;
// You can lift anything up to 95 % of your own size.
export const EAT = 0.95;
// The hint and the collision test must refer to the same instance size.
export function sizeLadder(objects) {
  const seen = new Map();
  for (const o of objects) {
    if (o.wall) continue;
    const key = o.type + '@' + o.k;
    if (!seen.has(key))
      seen.set(key, { id: o.type, k: o.k, name: nameOf(o.type, o.k), need: o.s / EAT });
  }
  return [...seen.values()].sort((a, b) => a.need - b.need);
}

// Dress occupied lots after scattering. Coordinates, collision, lift size, score,
// landmarks and the generator's random stream all stay identical to the v0.7 map.
// Anchors pick the same neighbourhood every round, including on alternate seeds.
const buildingLots = [
  { building: 'bighouse', host: 'house', inner: WALL_R, outer: FENCE_R, x: -39, z: -36 },
  { building: 'cottage', host: 'bigtree', inner: FENCE_R, outer: BEACH, x: 58, z: 46 },
  { building: 'windmill', host: 'bigtree', inner: FENCE_R, outer: BEACH, x: -65, z: 38 },
  { building: 'warehouse', host: 'ship', inner: ISLAND, outer: 120, x: -67, z: 73 },
];
function populateBuildingLots(objects) {
  for (const { building, host, inner, outer, x, z } of buildingLots) {
    if (objects.some(o => o.type === building && o.k === 1)) continue;
    let lot = null, nearest = Infinity;
    for (const o of objects) {
      if (o.type !== host || o.k !== 1) continue;
      const radius = Math.hypot(o.x, o.z);
      if (radius <= inner || radius >= outer) continue;
      const distance = Math.hypot(o.x - x, o.z - z);
      if (distance < nearest) { lot = o; nearest = distance; }
    }
    if (!lot) continue;
    lot.type = building;
    lot.modelScale = lot.col / TYPE[building].col;
  }
}
// Area-style growth: r² += K · s². K is larger while the twister is tiny so the
// garden only takes a few seconds.
// Past the island it tapers off, so each new ring takes longer to swallow.
export const growK = (r) => KBASE / (1 + r / KFADE) + KEARLY * Math.exp(-r / 1.4);
export let KBASE = 0.22,
  KEARLY = 0.3,
  KFADE = 60;
export function tune(base, early, fade = KFADE) {
  KBASE = base;
  KEARLY = early;
  KFADE = fade;
}
export const START_R = 0.42;
// Score at which each fence opens. v0.6 calibrated these on the casual bot
// (tools/calibrate.mjs, CADENCE seconds per ring), which turned out too hard for
// real first-time players. v0.7 sets them between the novice and casual bots: a
// novice never loses before the coast and half get to the archipelago or further;
// a casual player usually reaches the world's end. Check with `node tools/bot.mjs`.
export const CADENCE = [10, 24, 35, 48, 64, 82, 102, 124, 148];
export const NEEDS = [65, 500, 2400, 18000, 75000, 220000, 750000, 2600000, 9000000];
export const GATES = RINGS.slice(0, -1).map((g, i) => ({
  type: g.gate,
  r: g.R,
  k: g.k || 1,
  n: g.n,
  name: RINGS[i + 1].name,
}));
// Points for lifting something of size s: bigger things are worth far more.
export const points = (s) => Math.max(1, Math.round(20 * s * s));

function nearRoad(x, z, pad) {
  const d = Math.hypot(x, z);
  for (const R of roads.rings) if (Math.abs(d - R) < pad) return true;
  if (d > 13)
    for (const a of roads.spokes) {
      const along = x * Math.cos(a) + z * Math.sin(a);
      const off = Math.abs(-x * Math.sin(a) + z * Math.cos(a));
      if (along > 0 && off < pad) return true;
    }
  return false;
}
const onIsland = (x, z, pad = 2) => Math.hypot(x, z) < ISLAND - pad || Math.hypot(x - CAPE.x, z - CAPE.z) < CAPE.r - 1.5;
function onLandRing(x, z, pad = 0) {
  const d = Math.hypot(x, z);
  return d > LAND.r0 + pad && d < LAND.r1 - pad;
}

export function makeWorld(seed = 1) {
  const rng = random(seed);
  const objs = [];
  const grid = new Map();
  const CELL = 8;
  const key = (cx, cz) => cx * 4096 + cz;
  function free(x, z, col) {
    const cx = Math.floor(x / CELL),
      cz = Math.floor(z / CELL),
      reach = Math.ceil((col + 50) / CELL);
    for (let i = -reach; i <= reach; i++)
      for (let j = -reach; j <= reach; j++) {
        const list = grid.get(key(cx + i, cz + j));
        if (list)
          for (const o of list) if (Math.hypot(o.x - x, o.z - z) < o.col + col + 0.15) return false;
      }
    return true;
  }
  function add(type, x, z, rot, k = 1) {
    const t = TYPE[type];
    const o = {
      id: objs.length,
      type,
      k,
      s: t.s * k,
      col: t.col * k,
      x,
      z,
      hx: x,
      hz: z,
      rot,
      state: 'idle',
      t: 0,
      ph: rng() * Math.PI * 2,
      wall: !!t.wall,
      walker: !!t.walker,
      landmark: !!t.landmark,
    };
    objs.push(o);
    const kk = key(Math.floor(x / CELL), Math.floor(z / CELL));
    if (!grid.has(kk)) grid.set(kk, []);
    grid.get(kk).push(o);
    return o;
  }
  // Fences first so nothing is placed inside them.
  for (const g of GATES)
    for (let i = 0; i < g.n; i++) {
      const a = (i / g.n) * Math.PI * 2;
      add(g.type, Math.cos(a) * g.r, Math.sin(a) * g.r, a + Math.PI / 2, g.k);
    }
  const nearFence = (d, col) => GATES.some((g) => Math.abs(d - g.r) < col + TYPE[g.type].col * g.k + 0.9);
  // Biggest things first, so the small stuff fills the gaps around them.
  const jobs = [
    ...TYPES.filter((t) => !t.wall).map((t) => ({ ...t, k: 1 })),
    ...EXTRA.map((e) => ({ ...TYPE[e.id], ...e, at: null })),
  ].sort((a, b) => b.col * b.k - a.col * a.k);
  for (const t of jobs) {
    if (t.at) {
      add(t.id, t.at[0], t.at[1], 0);
      continue;
    }
    const col = t.col * t.k;
    let placed = 0,
      tries = 0;
    while (placed < t.n && tries++ < t.n * 400) {
      const [r0, r1] = t.zone;
      const a = rng() * Math.PI * 2,
        d = Math.sqrt(r0 * r0 + rng() * (r1 * r1 - r0 * r0));
      let x = Math.cos(a) * d,
        z = Math.sin(a) * d,
        rot = rng() * Math.PI * 2;
      if (t.road) {
        // Park along a ring road, nose along the road.
        // Only roads inside its own zone (buses must not end up on the village road).
        const rs = roads.rings.filter((R) => R > r0 && R < r1);
        const R = rs[Math.floor(rng() * rs.length)];
        const side = rng() < 0.5 ? -1 : 1;
        x = Math.cos(a) * (R + side * 3.4);
        z = Math.sin(a) * (R + side * 3.4);
        rot = a;
      } else if (t.sea) {
        if (onIsland(x, z, -col - 4) || onLandRing(x, z, -col - 4)) continue;
        if (d > WORLD_R - col - 6) continue;
      } else if (t.land) {
        if (!onLandRing(x, z, col + 2)) continue;
      } else {
        if (!onIsland(x, z)) continue;
        if (col > 0.5 && nearRoad(x, z, col + 2.6)) continue;
      }
      if (!t.road && nearFence(d, col)) continue;
      if (!free(x, z, col)) continue;
      add(t.id, x, z, rot, t.k);
      placed++;
    }
  }
  populateBuildingLots(objs);
  return objs;
}

export function create(seed = 1) {
  const objs = makeWorld(seed);
  const ladder = sizeLadder(objs);
  const need = GATES.map((g, i) => NEEDS[i]);
  return {
    seed,
    elapsed: 0,
    time: TIME.start,
    mode: 'play',
    tw: { x: 0, z: 2, r: START_R, vx: 0, vz: 0, bump: 0 },
    objs,
    need,
    eaten: 0,
    score: 0,
    opened: 0,
    best: null,
    landmarks: {},
    ladder,
    unlocked: ladder.filter((l) => l.need <= START_R).length,
    rng: (seed * 9301 + 49297) >>> 0,
    events: [],
  };
}
function roll(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}
export const speedOf = (r) => 2.9 + 1.35 * r ** 0.85;
export const eatable = (o, r) => !o.wall && o.s <= r * EAT;
// Height of the funnel, used by the view and by thrown people.
export const funnelH = (r) => 1.2 + r * 2.6;
export const gateNeed = (s, i) => s.need[i];
export const regionOf = (s) => RINGS[s.opened].name;

export function step(s, dt, input = {}) {
  dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
  if (!dt || s.mode !== 'play') return;
  s.elapsed += dt;
  s.time = Math.max(0, s.time - dt);
  if (s.time <= 0) {
    s.mode = 'end';
    s.events.push({ type: 'end' });
    return;
  }
  const tw = s.tw;
  // Steering with a little inertia so it feels like a heavy swirl, not a cursor.
  let ix = input.x || 0,
    iz = input.z || 0;
  const len = Math.hypot(ix, iz);
  if (len > 1) {
    ix /= len;
    iz /= len;
  }
  const v = speedOf(tw.r);
  const follow = 1 - Math.exp(-dt * 7);
  tw.vx += (ix * v - tw.vx) * follow;
  tw.vz += (iz * v - tw.vz) * follow;
  let nx = tw.x + tw.vx * dt,
    nz = tw.z + tw.vz * dt;
  const d = Math.hypot(nx, nz),
    lim = WORLD_R - 8;
  if (d > lim) {
    nx *= lim / d;
    nz *= lim / d;
  }
  tw.x = nx;
  tw.z = nz;
  tw.bump = Math.max(0, tw.bump - dt);
  const body = tw.r * 0.45;
  for (const o of s.objs) {
    if (o.state === 'idle') {
      const dx = o.x - tw.x,
        dz = o.z - tw.z;
      if (Math.abs(dx) > tw.r + o.col + 1 || Math.abs(dz) > tw.r + o.col + 1) continue;
      const dist = Math.hypot(dx, dz);
      if (eatable(o, tw.r)) {
        if (dist < tw.r * 0.8 + o.col * 0.4) eat(s, o);
      } else if (dist < body + o.col) {
        // Too big to lift. Things only a little too big get shoved aside (and
        // rock); really big things stop the twister and bounce it back.
        const push = body + o.col - dist,
          ux = dist ? dx / dist : 1,
          uz = dist ? dz / dist : 0,
          shove = !o.wall && o.s <= tw.r * 1.8 ? 0.75 : 0;
        o.x += ux * push * shove;
        o.z += uz * push * shove;
        tw.x -= ux * push * (1 - shove);
        tw.z -= uz * push * (1 - shove);
        const along = tw.vx * ux + tw.vz * uz;
        if (along > 0 && !shove) {
          tw.vx -= ux * along * 1.6;
          tw.vz -= uz * along * 1.6;
        }
        if (tw.bump <= 0 && along > 1) {
          tw.bump = 0.35;
          s.events.push({ type: 'bump', id: o.id, x: o.x, z: o.z, s: o.s });
        }
        o.shake = 0.5;
      }
    } else if (o.state === 'fly') {
      o.t += dt;
      if (o.t >= 2.1) {
        if (o.walker) {
          // People get spat out the top and land somewhere else, dizzy but fine.
          o.state = 'thrown';
          o.t = 0;
          o.fx = tw.x;
          o.fz = tw.z;
          o.fy = funnelH(tw.r) * 0.9;
          const a = roll(s) * Math.PI * 2,
            far = 10 + Math.min(tw.r, 30) * 2 + roll(s) * 10;
          o.x = tw.x + Math.cos(a) * far;
          o.z = tw.z + Math.sin(a) * far;
          const r = Math.hypot(o.x, o.z);
          if (r > ISLAND - 5) {
            o.x *= (ISLAND - 5) / r;
            o.z *= (ISLAND - 5) / r;
          }
        } else o.state = 'gone';
      }
    } else if (o.state === 'blast') {
      o.t += dt;
      if (o.t >= 1.8) o.state = 'gone';
    } else if (o.state === 'thrown') {
      o.t += dt;
      if (o.t >= 1.4) {
        o.state = 'dizzy';
        o.t = 0;
        s.events.push({ type: 'land', x: o.x, z: o.z });
      }
    }
    if (o.shake) o.shake = Math.max(0, o.shake - dt);
  }
  walkers(s, dt);
}
function eat(s, o) {
  const tw = s.tw;
  o.state = 'fly';
  o.t = 0;
  o.r0 = Math.hypot(o.x - tw.x, o.z - tw.z);
  o.a0 = Math.atan2(o.z - tw.z, o.x - tw.x);
  const before = tw.r;
  tw.r = Math.sqrt(tw.r * tw.r + growK(tw.r) * o.s * o.s);
  s.eaten++;
  const pts = points(o.s);
  s.score += pts;
  if (!s.best || o.s > s.best.s) s.best = { id: o.type, k: o.k, s: o.s, name: nameOf(o.type, o.k) };
  s.events.push({ type: 'eat', id: o.id, kind: o.type, k: o.k, s: o.s, x: o.x, z: o.z, rel: o.s / before, pts });
  // Landmarks (lighthouse, volcano, stadium, mountains) are worth a few seconds.
  // Only the first of each kind counts, or the far rings full of volcanoes and
  // mountains would hand out minutes of free time.
  if (o.landmark && !s.landmarks[o.type]) {
    s.landmarks[o.type] = true;
    s.time += TIME.landmark;
    s.events.push({ type: 'landmark', kind: o.type, k: o.k, name: nameOf(o.type, o.k), add: TIME.landmark });
  }
  while (s.opened < GATES.length && s.score >= s.need[s.opened]) openGate(s);
  while (s.unlocked < s.ladder.length && s.ladder[s.unlocked].need <= tw.r) {
    const l = s.ladder[s.unlocked++];
    s.events.push({ type: 'unlock', id: l.id, k: l.k, name: l.name });
  }
}
// The whole ring blows away, starting from the point nearest the twister and
// running round both ways.
function openGate(s) {
  const add = TIME.gates[Math.min(s.opened, TIME.gates.length - 1)];
  s.time += add;
  const g = GATES[s.opened++],
    tw = s.tw,
    at = Math.atan2(tw.z, tw.x);
  for (const o of s.objs) {
    if (o.type !== g.type || o.state !== 'idle' || Math.abs(Math.hypot(o.x, o.z) - g.r) > 1) continue;
    let da = Math.abs(Math.atan2(o.z, o.x) - at);
    if (da > Math.PI) da = Math.PI * 2 - da;
    o.state = 'blast';
    o.t = -(da / Math.PI) * 0.9;
  }
  s.events.push({ type: 'gate', index: s.opened - 1, name: g.name, r: g.r, add });
}
function walkers(s, dt) {
  const tw = s.tw;
  for (const o of s.objs) {
    if (!o.walker || o.state !== 'idle') continue;
    const dx = o.x - tw.x,
      dz = o.z - tw.z,
      d = Math.hypot(dx, dz) || 1;
    let vx, vz, sp;
    if (tw.r > o.s * 0.8 && d < tw.r * 2.4 + 5) {
      // Run away from a twister that could lift you.
      vx = dx / d;
      vz = dz / d;
      sp = 3.1;
      o.scared = 1;
    } else {
      const a = o.ph + s.elapsed * 0.3;
      vx = Math.cos(a);
      vz = Math.sin(a);
      sp = 1.1;
      o.scared = 0;
      const hx = o.hx - o.x,
        hz = o.hz - o.z,
        hd = Math.hypot(hx, hz);
      if (hd > 6) {
        vx = hx / hd;
        vz = hz / hd;
      }
    }
    o.x += vx * sp * dt;
    o.z += vz * sp * dt;
    o.rot = Math.atan2(vx, vz);
    const r = Math.hypot(o.x, o.z);
    if (r > ISLAND - 3) {
      o.x *= (ISLAND - 3) / r;
      o.z *= (ISLAND - 3) / r;
    }
  }
}
// Stars are about how far out you got: 1 the coast, 2 the archipelago, 3 the continent.
export function stars(s) {
  return (s.opened >= 3 ? 1 : 0) + (s.opened >= 5 ? 1 : 0) + (s.opened >= 6 ? 1 : 0);
}
