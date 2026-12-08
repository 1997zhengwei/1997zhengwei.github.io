// Frog Hitchhike — the world, pure data + maths (runs in node).
// Metres, y up. Sea level y = 0. The mainland holds the park, the street and the
// harbour; the island sits out at sea to the south; the snowy mountain rises in the
// north-west; and a ring of cloud islands floats above it all.
// Everything that moves runs on a closed loop. The frog can only travel by jumping
// from one moving thing to another.

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ── ground ──────────────────────────────────────────────────
export const LAND_Y = 0.6;
export const POND = { x: -24, z: 20, r: 12 };
export const ISLAND = { x: 70, z: 240, r: 44 };
export const MOUNT = { x: -175, z: -160, r: 125, h: 82 };
export const coastZ = (x) => 94 + 5 * Math.sin(x * 0.05) + 3 * Math.sin(x * 0.13);
// Piers stick out into the sea at the harbour: [x0, x1, z0, z1, y]
export const PIERS = [
  [96, 104, 80, 118, 1.5],
  [124, 130, 80, 108, 1.5],
];
// Height of the ground (negative = under water) at x, z.
export function height(x, z) {
  let h;
  const cz = coastZ(x);
  if (z < cz) h = LAND_Y;
  else h = LAND_Y - (z - cz) * 0.35;
  // mountain: a broad snowy cone with a little rock texture
  const dm = Math.hypot(x - MOUNT.x, z - MOUNT.z);
  if (dm < MOUNT.r) {
    const k = 1 - dm / MOUNT.r;
    h = Math.max(h, LAND_Y + MOUNT.h * Math.pow(k, 1.35) + 2.2 * Math.sin(x * 0.11) * Math.sin(z * 0.09) * k);
  }
  // pond in the park
  const dp = Math.hypot(x - POND.x, z - POND.z);
  if (dp < POND.r) h = Math.min(h, -1.2 * smooth(POND.r, POND.r - 3, dp) + LAND_Y * smooth(POND.r - 1.5, POND.r, dp));
  // island: beach ring, grassy middle, a small hill
  const di = Math.hypot(x - ISLAND.x, z - ISLAND.z);
  if (di < ISLAND.r + 10) {
    const ih = -2 + 3.2 * smooth(ISLAND.r + 10, ISLAND.r - 6, di) + 7 * smooth(ISLAND.r * 0.6, 0, di);
    h = Math.max(h, ih);
  }
  for (const [x0, x1, z0, z1, y] of PIERS) if (x > x0 && x < x1 && z > z0 && z < z1) h = Math.max(h, y);
  return h;
}
// What the frog lands on if it falls here: solid ground, or the water surface.
export function surfaceAt(x, z) {
  const h = height(x, z);
  return h < 0 ? { y: 0, water: true } : { y: h, water: false };
}

// ── regions ─────────────────────────────────────────────────
export const REGIONS = [
  { id: 'park', name: '公园', x: 0, z: 0 },
  { id: 'street', name: '街区', x: 110, z: -20 },
  { id: 'harbor', name: '港口', x: 112, z: 86 },
  { id: 'island', name: '海岛', x: 70, z: 236 },
  { id: 'mountain', name: '雪山', x: -165, z: -150 },
  { id: 'clouds', name: '云上', x: -95, z: -95, high: 90 },
];
export function regionAt(x, y, z) {
  if (y > 88) return 5;
  let best = 0,
    bd = Infinity;
  REGIONS.forEach((r, i) => {
    if (r.high) return;
    const d = Math.hypot(r.x - x, r.z - z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

// ── loop paths (Catmull-Rom through control points, arc-length sampled) ──
const g = (x, z, off = 0) => [x, height(x, z) + off, z];
function ring(cx, cz, rx, rz, y, n = 14, a0 = 0, dir = 1) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + dir * (i / n) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx,
      z = cz + Math.sin(a) * rz;
    p.push([x, typeof y === 'function' ? y(x, z, a) : y, z]);
  }
  return p;
}
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t,
    t3 = t2 * t;
  return [0, 1, 2].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
}
export function makePath(ctrl) {
  const n = ctrl.length,
    pts = [];
  const SUB = 24;
  for (let i = 0; i < n; i++) {
    const p0 = ctrl[(i - 1 + n) % n],
      p1 = ctrl[i],
      p2 = ctrl[(i + 1) % n],
      p3 = ctrl[(i + 2) % n];
    for (let k = 0; k < SUB; k++) pts.push(catmull(p0, p1, p2, p3, k / SUB));
  }
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { pts, cum, len: cum[cum.length - 1] };
}
// Position and heading at arc length s.
export function pathAt(path, s, out = {}) {
  const L = path.len;
  s = ((s % L) + L) % L;
  let lo = 0,
    hi = path.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path.cum[mid] <= s) lo = mid;
    else hi = mid;
  }
  const a = path.pts[lo],
    b = path.pts[(lo + 1) % path.pts.length];
  const seg = path.cum[lo + 1] - path.cum[lo] || 1;
  const t = (s - path.cum[lo]) / seg;
  out.x = lerp(a[0], b[0], t);
  out.y = lerp(a[1], b[1], t);
  out.z = lerp(a[2], b[2], t);
  out.dx = b[0] - a[0];
  out.dz = b[2] - a[2];
  out.dy = b[1] - a[1];
  out.yaw = Math.atan2(out.dx, out.dz);
  return out;
}

// ── things that move ────────────────────────────────────────
// kind: model in models.mjs. seat: how high above the path point the frog sits.
// speed m/s, count: how many run on the same loop. to: hint shown on its ring.
const Y = LAND_Y;
export const RIDES = [
  // park
  { id: 'skater', kind: 'skater', name: '滑板少年', region: 0, speed: 5.2, count: 2, seat: 1.85, ctrl: ring(4, 2, 13, 8, Y) },
  { id: 'pigeon', kind: 'pigeon', name: '鸽子', region: 0, speed: 5.5, count: 2, seat: 0.45, ctrl: ring(-16, 4, 12, 14, (x, z, a) => 4.2 + Math.sin(a * 2) * 1.2, 14, 0.5, -1) },
  { id: 'boat', kind: 'boat', name: '遥控小船', region: 0, speed: 3.2, count: 2, seat: 0.55, ctrl: ring(POND.x, POND.z, 7.5, 6.5, 0.05) },
  {
    id: 'cyclist',
    kind: 'cyclist',
    name: '骑车大叔',
    region: 0,
    to: '去街区',
    speed: 6.5,
    count: 3,
    seat: 2.0,
    ctrl: [[14, Y, -11], [46, Y, -14], [80, Y, -12], [124, Y, -12], [132, Y, -2], [124, Y, 10], [80, Y, 10], [46, Y, 10], [16, Y, 9], [10, Y, -1]],
  },
  {
    id: 'cart',
    kind: 'cart',
    name: '冰淇淋推车',
    region: 0,
    to: '去缆车站',
    speed: 3.6,
    count: 3,
    seat: 2.35,
    ctrl: [[-8, Y, -18], [-30, Y, -36], [-52, Y, -54], [-66, Y, -60], [-70, Y, -50], [-56, Y, -40], [-34, Y, -26], [-14, Y, -10]],
  },
  // street
  {
    id: 'bus',
    kind: 'bus',
    name: '公交车',
    region: 1,
    to: '去港口',
    speed: 7.5,
    count: 3,
    seat: 3.35,
    ctrl: [[30, Y, 15], [90, Y, 15], [150, Y, 16], [162, Y, 40], [150, Y, 66], [90, Y, 66], [56, Y, 58], [32, Y, 34]],
  },
  { id: 'taxi', kind: 'taxi', name: '出租车', region: 1, speed: 8, count: 3, seat: 1.65, ctrl: [[70, Y, -40], [120, Y, -40], [150, Y, -40], [152, Y, -22], [150, Y, -4], [120, Y, -4], [70, Y, -4], [66, Y, -22]] },
  {
    id: 'balloon',
    kind: 'balloons',
    name: '一束气球',
    region: 1,
    to: '去钟楼顶',
    speed: 2.6,
    count: 1,
    seat: 0.2,
    ctrl: [[96, 3.2, -10], [100, 10, -14], [104, 20, -24], [100, 30, -36], [94, 34, -44], [88, 26, -34], [86, 14, -22], [90, 5, -12]],
  },
  // harbour
  { id: 'forklift', kind: 'forklift', name: '叉车', region: 2, to: '去码头', speed: 4.2, count: 2, seat: 2.5, ctrl: [[78, Y, 70], [110, Y, 70], [140, Y, 72], [140, Y, 86], [118, Y, 88], [103, 1.5, 96], [102.5, 1.5, 113], [98, 1.5, 113], [97.5, 1.5, 96], [88, Y, 86], [76, Y, 80]] },
  { id: 'gull', kind: 'gull', name: '海鸥', region: 2, to: '去灯塔', speed: 7, count: 2, seat: 0.45, ctrl: ring(132, 96, 24, 14, (x, z, a) => 10 + Math.sin(a) * 6, 14, 0.3) },
  {
    id: 'ferry',
    kind: 'ferry',
    name: '渡轮',
    region: 2,
    to: '去海岛',
    speed: 7,
    count: 2,
    seat: 4.1,
    ctrl: [[109, 0, 98], [112, 0, 124], [108, 0, 156], [94, 0, 182], [76, 0, 194], [62, 0, 186], [70, 0, 168], [88, 0, 142], [104, 0, 120], [107, 0, 104]],
  },
  // island
  { id: 'turtle', kind: 'turtle', name: '海龟', region: 3, speed: 3, count: 4, seat: 0.75, ctrl: ring(ISLAND.x, ISLAND.z, 52, 48, 0.05, 18, -Math.PI / 2) },
  { id: 'surfer', kind: 'surfer', name: '冲浪少女', region: 3, speed: 6, count: 2, seat: 2, ctrl: [[110, 0.05, 250], [118, 0.05, 274], [100, 0.05, 296], [76, 0.05, 300], [70, 0.05, 290], [96, 0.05, 278], [104, 0.05, 260]] },
  {
    id: 'hotair',
    kind: 'hotair',
    name: '热气球',
    region: 3,
    to: '去雪山',
    speed: 11,
    count: 4,
    seat: 1.7,
    ctrl: [[74, 8, 202], [60, 30, 180], [20, 52, 110], [-60, 64, -10], [-120, 76, -96], [-150, 88, -136], [-176, 92, -150], [-168, 84, -176], [-130, 70, -150], [-60, 56, -40], [20, 44, 80], [70, 22, 170], [80, 10, 196]],
  },
  // mountain
  { id: 'gondola', kind: 'gondola', name: '缆车', region: 4, to: '去山顶', speed: 4.6, count: 5, seat: 2.7, ctrl: [[-74, 3, -62], [-118, 38, -104], [-168, 86, -152], [-164, 86, -156], [-114, 38, -108], [-70, 3, -66]] },
  {
    id: 'skier',
    kind: 'skier',
    name: '滑雪的人',
    region: 4,
    speed: 7,
    count: 3,
    seat: 1.85,
    to: '滑下山',
    ctrl: [[-150, -112], [-128, -96], [-104, -78], [-82, -60], [-74, -64], [-90, -86], [-120, -110], [-142, -126], [-158, -126]].map(([x, z]) => g(x, z, 0.1)),
  },
  {
    id: 'eagle',
    kind: 'eagle',
    name: '老鹰',
    region: 4,
    to: '去云上',
    speed: 9,
    count: 2,
    seat: 0.6,
    ctrl: [[-160, 90, -162], [-140, 96, -136], [-118, 104, -112], [-96, 108, -96], [-110, 106, -78], [-140, 100, -104], [-170, 94, -140], [-180, 90, -170]],
  },
  // clouds
  { id: 'airship', kind: 'airship', name: '飞艇', region: 5, to: '飞回公园', speed: 8, count: 2, seat: 5.2, ctrl: [[-100, 104, -70], [-60, 92, -30], [-24, 52, -4], [0, 24, 4], [10, 26, -10], [-14, 52, -34], [-60, 92, -80], [-110, 106, -104]] },
  { id: 'plane', kind: 'plane', name: '纸飞机', region: 5, speed: 7, count: 3, seat: 0.3, ctrl: ring(-96, -88, 18, 16, (x, z, a) => 109 + Math.sin(a * 2) * 3, 14) },
  { id: 'geese', kind: 'geese', name: '大雁', region: 5, speed: 6.5, count: 2, seat: 0.5, ctrl: ring(-80, -110, 22, 14, (x, z, a) => 112 + Math.sin(a) * 2, 14, 1) },
];
for (const r of RIDES) r.path = makePath(r.ctrl);

// Spots that stand still: where you start, where you respawn after a fall, and
// where the postcards are. y is where the frog sits.
export const STOPS = [
  { id: 'fountain', name: '喷泉', region: 0, x: -3, y: Y + 1.9, z: 0, card: true },
  { id: 'lily', name: '荷叶', region: 0, x: -24, y: 0.15, z: 26, card: true },
  { id: 'busstop', name: '公交站', region: 1, x: 90, y: Y + 2.9, z: 18, card: true },
  { id: 'clock', name: '钟楼顶', region: 1, x: 96, y: 31.5, z: -50, card: true },
  { id: 'pier', name: '码头', region: 2, x: 103.5, y: 2.3, z: 112, card: true },
  { id: 'lighthouse', name: '灯塔', region: 2, x: 150, y: 17.5, z: 100, card: true },
  { id: 'palm', name: '椰子树顶', region: 3, x: 72, y: 4.8, z: 198, card: true },
  { id: 'beach', name: '沙滩躺椅', region: 3, x: 102, y: 2.2, z: 254, card: true },
  { id: 'peak', name: '山顶缆车站', region: 4, x: -170, y: 89, z: -148, card: true },
  { id: 'icelake', name: '冰湖', region: 4, x: -150, y: 0, z: -118, card: true },
  // transfer benches (checkpoints, no postcard)
  { id: 'cablebase', name: '缆车站', region: 4, x: -70, y: Y + 0.9, z: -58 },
  { id: 'balloonstand', name: '气球摊', region: 1, x: 93, y: Y + 0.9, z: -6 },
  { id: 'castle', name: '云上城堡', region: 5, x: -92, y: 112.5, z: -86, card: true },
  { id: 'rainbow', name: '彩虹桥', region: 5, x: -70, y: 113, z: -116, card: true },
];
for (const st of STOPS) if (st.id === 'icelake') st.y = height(st.x, st.z) + 0.3;
export const START_STOP = 0;

// ── scenery layout (shared by the renderer and by collisions) ─────────────
// Everything the frog can bump into, climb or stand on is generated here once,
// deterministically, so the picture and the physics always agree.
const TAU = Math.PI * 2;
const groundRoutes = RIDES.filter((r) => ['skater', 'cyclist', 'cart', 'bus', 'taxi', 'forklift', 'skier'].includes(r.id)).map((r) => r.path.pts);
function clearOf(x, z, r) {
  for (const pts of groundRoutes) for (let i = 0; i < pts.length; i += 2) if (Math.abs(pts[i][0] - x) < r && Math.abs(pts[i][2] - z) < r && Math.hypot(pts[i][0] - x, pts[i][2] - z) < r) return false;
  for (const st of STOPS) if (Math.hypot(st.x - x, st.z - z) < r + 2) return false;
  return true;
}
let seed = 7;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function spots(n, area, r, test = () => true) {
  const out = [];
  for (let k = 0; k < n * 40 && out.length < n; k++) {
    const x = area[0] + rnd() * (area[1] - area[0]),
      z = area[2] + rnd() * (area[3] - area[2]);
    if (!test(x, z) || !clearOf(x, z, r)) continue;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < r * 1.6)) continue;
    out.push({ x, z, r: rnd() * TAU, s: 0.8 + rnd() * 0.5 });
  }
  return out;
}
export const SCENERY = (() => {
  const S = {};
  S.trees = [
    ...spots(46, [-50, 50, -50, 50], 3.2, (x, z) => Math.hypot(x, z) > 16 && Math.hypot(x - POND.x, z - POND.z) > POND.r + 2),
    ...spots(60, [-120, 60, -110, 90], 4, (x, z) => Math.hypot(x, z) > 48 && height(x, z) > 0.4 && height(x, z) < 6 && !(x > 56 && z < 32)),
  ];
  S.benches = spots(10, [-40, 40, -40, 40], 2, (x, z) => Math.hypot(x, z) > 14);
  S.beds = spots(12, [-36, 36, -36, 36], 2.2, (x, z) => Math.hypot(x, z) > 12);
  S.houses = spots(70, [56, 175, -62, 34], 5.4, (x, z) => !(Math.abs(x - 96) < 8 && Math.abs(z + 50) < 8)).map((h) => ({ ...h, r: Math.round(h.r / (Math.PI / 2)) * (Math.PI / 2), s: 1, sy: 1 + ((Math.round(h.x * 7 + h.z) % 3 + 3) % 3) * 0.6 }));
  S.containers = spots(22, [70, 150, 56, 84], 3.4, (x, z) => z < coastZ(x) - 4).map((o, i) => ({ ...o, r: (i % 2) * (Math.PI / 2), s: 1, y: LAND_Y + (i % 4 === 0 ? 2.6 : 0) }));
  S.palms = spots(26, [ISLAND.x - 40, ISLAND.x + 40, ISLAND.z - 40, ISLAND.z + 40], 4, (x, z) => Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r - 4);
  S.pines = spots(110, [MOUNT.x - 120, MOUNT.x + 120, MOUNT.z - 120, MOUNT.z + 120], 3.2, (x, z) => {
    const h = height(x, z);
    return h > 2 && h < 34;
  });
  // street lamps along the roads and park paths: grapple points, moths at night
  S.lamps = [];
  const lampAlong = (id, every, off) => {
    const r = RIDES.find((x) => x.id === id);
    const n = Math.floor(r.path.len / every);
    for (let k = 0; k < n; k++) {
      const p = pathAt(r.path, (k / n) * r.path.len, {});
      const x = p.x + Math.cos(p.yaw) * off,
        z = p.z - Math.sin(p.yaw) * off;
      if (height(x, z) < 0.3) continue;
      if (S.lamps.some((l) => Math.hypot(l.x - x, l.z - z) < 8)) continue;
      S.lamps.push({ x, z, y: height(x, z) });
    }
  };
  lampAlong('bus', 22, 4.6);
  lampAlong('taxi', 24, -4.2);
  lampAlong('skater', 14, 3.2);
  lampAlong('cyclist', 26, 3.4);
  return S;
})();

// Solid things: boxes {x, z, hw, hd, y0, y1} and cylinders {x, z, r, y0, y1}.
// Their sides can be climbed, their tops stood on.
export const BOXES = [];
export const CYLS = [];
const box = (x, z, hw, hd, y0, y1, tag) => BOXES.push({ x, z, hw, hd, y0, y1, tag });
const cyl = (x, z, r, y0, y1, tag) => CYLS.push({ x, z, r, y0, y1, tag });
for (const h of SCENERY.houses) {
  const turned = Math.abs(Math.sin(h.r)) > 0.5;
  const y0 = height(h.x, h.z);
  box(h.x, h.z, 3, 3, y0, y0 + 5 * h.sy + 0.25, 'house');
}
for (const c of SCENERY.containers) {
  const turned = Math.abs(Math.sin(c.r)) > 0.5;
  box(c.x, c.z, turned ? 3 : 1.3, turned ? 1.3 : 3, c.y, c.y + 2.6, 'container');
}
for (const t of SCENERY.trees) {
  const g = height(t.x, t.z);
  cyl(t.x, t.z, 0.3 * t.s, g, g + 2.2 * t.s, 'trunk');
  cyl(t.x, t.z, 1.45 * t.s, g + 1.8 * t.s, g + 4.2 * t.s, 'tree');
}
// palms lean: the crown sits off to one side (the renderer rotates each by t.r)
export const palmTop = (t) => ({ x: t.x + Math.sin(0.25) * 7 * Math.cos(t.r), y: height(t.x, t.z) + 7.05, z: t.z - Math.sin(0.25) * 7 * Math.sin(t.r) });
for (const t of SCENERY.palms) {
  const g = height(t.x, t.z),
    top = palmTop(t);
  cyl((t.x + top.x) / 2, (t.z + top.z) / 2, 0.45, g, g + 6.2, 'palm');
  cyl(top.x, top.z, 1.3, g + 6.2, top.y, 'crown');
}
{
  const p = STOPS.find((x) => x.id === 'palm');
  const g = height(p.x, p.z);
  cyl(p.x, p.z, 0.35, g, p.y - 0.7, 'palm');
  cyl(p.x, p.z, 1.3, p.y - 0.7, p.y - 0.02, 'crown');
}
for (const t of SCENERY.pines) cyl(t.x, t.z, 1.1 * t.s, height(t.x, t.z), height(t.x, t.z) + 5.8 * t.s, 'pine');
for (const b of SCENERY.benches) box(b.x, b.z, 0.95, 0.35, LAND_Y, LAND_Y + 0.5, 'bench');
for (const b of SCENERY.beds) cyl(b.x, b.z, 1.6 * b.s, LAND_Y, LAND_Y + 0.45 * b.s, 'bed');
for (const l of SCENERY.lamps) cyl(l.x, l.z, 0.18, l.y, l.y + 4.2, 'lamp');
// landmarks
const st = (id) => STOPS.find((s) => s.id === id);
cyl(0, 0, 3.5, LAND_Y, LAND_Y + 1.2, 'fountain');
cyl(0, 0, 1.4, LAND_Y, LAND_Y + 2.95, 'fountain');
{
  const c = st('clock');
  box(c.x, c.z, 3, 3, LAND_Y, LAND_Y + 27.2, 'clock');
  box(c.x, c.z, 1.6, 1.6, LAND_Y + 27.2, c.y - 0.02, 'clock');
}
{
  const b = st('busstop');
  box(b.x, b.z + 0.6, 2, 1, LAND_Y, b.y - 0.02, 'shelter');
}
{
  const b = st('balloonstand');
  box(b.x, b.z, 0.85, 0.55, LAND_Y, b.y - 0.02, 'stand');
}
{
  const l = st('lighthouse');
  const g = height(l.x, l.z);
  cyl(l.x, l.z, 4.2, g, g + 1.6, 'rock');
  cyl(l.x, l.z, 1.7, g, l.y - 0.02, 'lighthouse');
}
// crane: four legs and the top beam
for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) box(84 + dx, 84 + dz, 0.3, 0.3, LAND_Y, LAND_Y + 14, 'crane');
box(84, 88, 0.6, 11, LAND_Y + 13.9, LAND_Y + 15.1, 'crane');
{
  const b = st('cablebase');
  box(b.x, b.z - 4, 4, 2.5, LAND_Y, LAND_Y + 5, 'station');
  const p = st('peak');
  const g = height(p.x, p.z);
  box(p.x, p.z, 4.5, 4.5, g - 2, p.y - 0.02, 'station');
}
{
  const c = st('castle');
  box(c.x, c.z - 5.5, 4.5, 3, c.y - 1.5, c.y + 2.9, 'castle');
  for (const [dx, dz, h, r] of [[-4.5, -7.5, 8, 1.4], [4.5, -7.5, 8, 1.4], [0, -8, 11, 1.8], [-4.5, -2.5, 6, 1.1], [4.5, -2.5, 6, 1.1]]) cyl(c.x + dx, c.z + dz, r, c.y - 1.5, c.y - 1.5 + h, 'tower');
}
// cloud platforms: soft round tops you can walk on
export const CLOUDS = [
  [-92, 108.5, -86, 1.2],
  [-70, 108, -116, 0.9],
  [-120, 104, -70, 0.8],
  [-40, 90, -60, 0.7],
  [30, 80, -80, 0.9],
  [120, 85, 40, 1.1],
  [-200, 95, 0, 1.2],
  [60, 92, 160, 1],
  [-60, 70, 120, 0.8],
  [180, 90, -120, 1.2],
];
for (const [x, y, z, s] of CLOUDS) cyl(x, z, 11 * s, y - 2.5 * s, y + 2.6 * s, 'cloud');
{
  const r = st('rainbow');
  cyl(r.x, r.z, 1.6, r.y - 6, r.y - 0.02, 'rainbow');
}

// Fixed grapple points: lamp tops, tree tops, rooftops of landmarks.
export const ANCHORS = [
  ...SCENERY.lamps.map((l) => ({ x: l.x, y: l.y + 4.4, z: l.z, kind: 'lamp' })),
  ...SCENERY.trees.filter((_, i) => i % 2 === 0).map((t) => ({ x: t.x, y: height(t.x, t.z) + 4.4 * t.s, z: t.z, kind: 'tree' })),
  ...SCENERY.palms.map((t) => ({ ...palmTop(t), y: palmTop(t).y + 0.3, kind: 'palm' })),
  { x: st('clock').x, y: st('clock').y + 1.2, z: st('clock').z, kind: 'tower' },
  { x: st('lighthouse').x, y: st('lighthouse').y + 1.5, z: st('lighthouse').z, kind: 'tower' },
  { x: 84, y: LAND_Y + 15.5, z: 96, kind: 'crane' },
  { x: st('rainbow').x, y: st('rainbow').y + 1, z: st('rainbow').z, kind: 'rainbow' },
  { x: st('castle').x, y: st('castle').y + 10, z: st('castle').z - 9.5, kind: 'tower' },
];

// Hidden stamps tucked away in hard-to-reach places.
export const HIDDEN = (() => {
  const tallHouse = [...SCENERY.houses].sort((a, b) => b.sy - a.sy)[0];
  const farPalm = [...SCENERY.palms].sort((a, b) => b.z - a.z)[0];
  const tallPine = SCENERY.pines.reduce((a, b) => (height(b.x, b.z) > height(a.x, a.z) ? b : a));
  return [
    { id: 'roof', name: '屋顶上的邮票', x: tallHouse.x, y: height(tallHouse.x, tallHouse.z) + 5 * tallHouse.sy + 0.8, z: tallHouse.z, region: 1 },
    { id: 'crane', name: '吊车横梁上的邮票', x: 84, y: LAND_Y + 15.9, z: 96, region: 2 },
    { id: 'underpier', name: '码头尽头水里的邮票', x: 100, y: 0.5, z: 123, region: 2 },
    { id: 'palmtop', name: '最远那棵椰子树上的邮票', ...palmTop(farPalm), y: palmTop(farPalm).y + 0.6, region: 3 },
    { id: 'summit', name: '雪山最高处的邮票', x: MOUNT.x, y: height(MOUNT.x, MOUNT.z) + 0.9, z: MOUNT.z, region: 4 },
    { id: 'pine', name: '雪松树梢的邮票', x: tallPine.x, y: height(tallPine.x, tallPine.z) + 5.8 * tallPine.s + 0.8, z: tallPine.z, region: 4 },
    { id: 'tower', name: '城堡尖塔上的邮票', x: st('castle').x, y: st('castle').y - 1.5 + 11 + 0.9, z: st('castle').z - 8, region: 5 },
    { id: 'fountaintop', name: '喷泉顶上的邮票', x: 0, y: LAND_Y + 3.9, z: 0, region: 0 },
  ];
})();
