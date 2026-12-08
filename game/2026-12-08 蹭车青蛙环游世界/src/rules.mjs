// Frog Hitchhike v0.3 — a frog loose in an open world. Pure rules (runs in node).
// Move freely: hop along the ground, hold-and-release to jump high, stick to any
// wall and climb it, swim in water, stand on moving things. The tongue does three
// jobs: snap up a bug, grab a passing ride and reel yourself onto it, or grab a
// lamp / tree top / tower and get flung through the air.
// Twenty kinds of bug live in their own corners of the world, some only by day,
// some only at night. Catching them fills the bug book; postcards, ride stamps,
// hidden stamps and the postman's letters fill the rest of the album.
import { RIDES, STOPS, START_STOP, POND, ISLAND, MOUNT, BOXES, CYLS, CLOUDS, ANCHORS, HIDDEN, SCENERY, LAND_Y, height, pathAt, regionAt, clamp, lerp, palmTop } from './world.mjs';

export const MOVE = { run: 6.6, airCtl: 0.45, accel: 26, jump: 9, jumpMax: 15.5, charge: 0.7, grav: 26, climb: 4.6, swim: 3.8, r: 0.38, step: 0.65 };
export const TONGUE = { eat: 7.5, grab: 17, speed: 70, pull: 24, fling: 11, flingUp: 9.5 };
export const DAY = 210; // seconds for a full day; night is the last stretch of it
export const isNight = (clock) => clock > 0.62 && clock < 0.97;
export const HATS = [
  { id: 'none', need: 0, name: '光头' },
  { id: 'straw', need: 30, name: '草帽' },
  { id: 'cap', need: 80, name: '鸭舌帽' },
  { id: 'beanie', need: 160, name: '毛线帽' },
  { id: 'pilot', need: 260, name: '飞行员帽' },
  { id: 'crown', need: 420, name: '小皇冠' },
];
const RIDE_R = { skater: 0.9, pigeon: 1.1, boat: 1.1, cyclist: 0.8, cart: 1.2, bus: 2.6, taxi: 1.8, balloons: 1.1, forklift: 1.3, gull: 1.1, ferry: 4.5, turtle: 1.3, surfer: 0.9, hotair: 1.2, gondola: 1.2, skier: 0.9, eagle: 1.4, airship: 3, plane: 1.4, geese: 1.2 };

// ── bugs ──────────────────────────────────────────────────────
// act: hover / swarm / dart / flee / crawl / orbit / hop / drift. time: day / night / any.
const pick = (arr, n, step = 1) => arr.filter((_, i) => i % step === 0).slice(0, n);
const st = (id) => STOPS.find((s) => s.id === id);
export const BUGS = [
  { id: 'housefly', shape: 'fly', name: '家蝇', region: 0, act: 'hover', time: 'any', pts: 1, color: '#3a3a3a', desc: '公园里最常见，长椅和花坛边转来转去。', at: () => [...SCENERY.benches, ...SCENERY.beds].slice(0, 10).map((b) => [b.x + 1.5, LAND_Y + 1.4, b.z]) },
  { id: 'mosquito', shape: 'mosquito', name: '蚊子', region: 0, act: 'swarm', time: 'any', pts: 1, color: '#6b6b6b', size: 0.7, desc: '一团一团地守在荷花池边。', at: () => [0, 1, 2, 3, 4, 5].map((i) => [POND.x + Math.cos(i * 1.05) * (POND.r + 1), LAND_Y + 1.2, POND.z + Math.sin(i * 1.05) * (POND.r + 1)]) },
  { id: 'bee', shape: 'bee', name: '小蜜蜂', region: 0, act: 'dart', time: 'day', pts: 2, color: '#ffc21a', desc: '在花坛之间飞来飞去，动作很快。', at: () => SCENERY.beds.slice(0, 8).map((b) => [b.x, LAND_Y + 1.2, b.z]) },
  { id: 'firefly', shape: 'firefly', name: '萤火虫', region: 0, act: 'hover', glow: true, time: 'night', pts: 2, color: '#d8ff6a', desc: '天黑以后，公园的树下会亮起来。', at: () => pick(SCENERY.trees.slice(0, 46), 10, 3).map((t) => [t.x + 2, height(t.x, t.z) + 2, t.z]) },
  { id: 'ladybug', shape: 'ladybug', name: '瓢虫', region: 0, act: 'crawl', time: 'day', pts: 3, color: '#e2453a', desc: '趴在树冠顶上晒太阳，得爬上去才抓得到。', at: () => pick(SCENERY.trees.slice(0, 46), 7, 5).map((t) => [t.x, height(t.x, t.z) + 4.2 * t.s + 0.15, t.z]) },
  { id: 'dragonfly', shape: 'dragonfly', name: '蜻蜓', region: 0, act: 'dart', fast: true, time: 'day', pts: 3, color: '#4fc3ff', desc: '贴着荷花池的水面一闪就飞走。', at: () => [0, 1, 2, 3].map((i) => [POND.x + Math.cos(i * 1.6) * 5, 1.2, POND.z + Math.sin(i * 1.6) * 5]) },
  { id: 'moth', shape: 'moth', name: '飞蛾', region: 1, act: 'orbit', time: 'night', pts: 2, color: '#d9c7a0', desc: '晚上围着路灯打转。', at: () => SCENERY.lamps.slice(0, 16).map((l) => [l.x, l.y + 4.6, l.z]) },
  { id: 'fruitfly', shape: 'fly', name: '果蝇', region: 1, act: 'swarm', time: 'any', pts: 1, color: '#c46a2e', size: 0.7, desc: '气球摊和公交站附近总有一小团。', at: () => [st('balloonstand'), st('busstop'), st('balloonstand')].map((s, i) => [s.x + i, LAND_Y + 1.6, s.z + 1.5]) },
  { id: 'bluebottle', shape: 'fly', name: '绿头苍蝇', region: 1, act: 'flee', time: 'any', pts: 3, color: '#2aa36b', desc: '贴着房子飞，一靠近就溜，要在远处出舌头。', at: () => pick(SCENERY.houses, 8, 7).map((h) => [h.x + 4.2, LAND_Y + 1.5, h.z]) },
  { id: 'cricket', shape: 'cricket', name: '蟋蟀', region: 1, act: 'hop', time: 'night', pts: 2, color: '#6b4a2a', desc: '夜里在街角草地上跳。', at: () => pick(SCENERY.houses, 8, 5).map((h) => [h.x - 4.3, LAND_Y + 0.2, h.z + 1]) },
  { id: 'dockfly', shape: 'fly', name: '码头蝇', region: 2, act: 'hover', time: 'any', pts: 1, color: '#7a7a6a', desc: '码头和集装箱顶上到处都是。', at: () => [...pick(SCENERY.containers, 6, 3).map((c) => [c.x, c.y + 3.6, c.z]), [100, 2.6, 100], [127, 2.6, 96]] },
  { id: 'seamoth', shape: 'moth', name: '灯塔蛾', region: 2, act: 'orbit', time: 'night', pts: 3, color: '#f0e6c8', desc: '夜里围着灯塔的灯打转。', at: () => [[st('lighthouse').x, st('lighthouse').y - 1.5, st('lighthouse').z]] },
  { id: 'sandfly', shape: 'cricket', name: '沙蝇', region: 3, act: 'hop', time: 'any', pts: 1, color: '#c9a36b', desc: '海岛沙滩上一蹦一蹦。', at: () => [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.9; const x = ISLAND.x + Math.cos(a) * (ISLAND.r - 1), z = ISLAND.z + Math.sin(a) * (ISLAND.r - 1); return [x, Math.max(0.2, height(x, z)) + 0.2, z]; }) },
  { id: 'beetle', shape: 'ladybug', name: '椰子甲虫', region: 3, act: 'crawl', time: 'day', pts: 3, color: '#4a3a8a', desc: '藏在椰子树顶，爬上去或者用舌头荡上去。', at: () => pick(SCENERY.palms, 6, 4).map((t) => { const q = palmTop(t); return [q.x, q.y + 0.1, q.z]; }) },
  { id: 'glowworm', shape: 'firefly', name: '海萤', region: 3, act: 'drift', glow: true, time: 'night', pts: 3, color: '#6af2ff', desc: '夜里海岛边的海面会发蓝光。', at: () => [0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.05 + 0.4; return [ISLAND.x + Math.cos(a) * (ISLAND.r + 6), 0.4, ISLAND.z + Math.sin(a) * (ISLAND.r + 6)]; }) },
  { id: 'snowflea', shape: 'cricket', name: '雪蚤', region: 4, act: 'hop', time: 'day', pts: 2, color: '#3a4a6a', desc: '雪山高处的雪地上蹦。', at: () => [0, 1, 2, 3, 4, 5].map((i) => { const a = i * 1.05, r = 26 + (i % 2) * 8; const x = MOUNT.x + Math.cos(a) * r, z = MOUNT.z + Math.sin(a) * r; return [x, height(x, z) + 0.2, z]; }) },
  { id: 'icemosquito', shape: 'mosquito', name: '冰蚊', region: 4, act: 'swarm', time: 'any', pts: 2, color: '#9fdcff', size: 0.7, desc: '冰湖上空的一团小冰蚊。', at: () => [[st('icelake').x, st('icelake').y + 1.4, st('icelake').z], [st('icelake').x + 4, st('icelake').y + 1.6, st('icelake').z - 3]] },
  { id: 'peakmoth', shape: 'moth', name: '高山蛾', region: 4, act: 'orbit', time: 'night', pts: 4, color: '#b8a6ff', desc: '夜里只在山顶缆车站的灯边出现。', at: () => [[st('peak').x + 3, st('peak').y + 2.2, st('peak').z + 3]] },
  { id: 'cloudfly', shape: 'fluff', name: '云絮蝇', region: 5, act: 'drift', time: 'any', pts: 3, color: '#ffffff', desc: '像一小团棉花，在云朵上飘。', at: () => CLOUDS.slice(0, 4).map(([x, y, z, s]) => [x + 3, y + 2.6 * s + 1.2, z]) },
  { id: 'rainbowfly', shape: 'butterfly', name: '彩虹蝇', region: 5, act: 'flee', rainbow: true, time: 'day', pts: 5, color: '#ff7aa8', desc: '只在彩虹桥边，白天出现，非常怕青蛙。', at: () => [[st('rainbow').x + 2, st('rainbow').y + 1.5, st('rainbow').z]] },
];
function makeBugs() {
  const out = [];
  BUGS.forEach((sp, si) => {
    sp.at().forEach((h, k) => {
      const n = sp.act === 'swarm' ? 4 : 1;
      for (let j = 0; j < n; j++) out.push({ sp: si, hx: h[0], hy: h[1], hz: h[2], x: h[0], y: h[1], z: h[2], ph: k * 1.7 + j * 2.1 + si, gone: 0, tx: h[0], tz: h[2], retarget: 0 });
    });
  });
  return out;
}
export const bugActive = (s, b) => b.gone <= 0 && (BUGS[b.sp].time === 'any' || (BUGS[b.sp].time === 'night') === isNight(s.clock));

// ── album ─────────────────────────────────────────────────────
export const STAMPS = [
  ...BUGS.map((b) => ({ id: 'bug:' + b.id, kind: 'bug', ref: b.id, region: b.region, name: b.name })),
  ...STOPS.filter((s) => s.card).map((s) => ({ id: 'card:' + s.id, kind: 'card', ref: s.id, region: s.region, name: s.name })),
  ...RIDES.map((r) => ({ id: 'ride:' + r.id, kind: 'ride', ref: r.id, region: r.region, name: r.name })),
  ...HIDDEN.map((h) => ({ id: 'hid:' + h.id, kind: 'hidden', ref: h.id, region: h.region, name: h.name })),
  { id: 'brave:heron', kind: 'brave', ref: 'heron', region: 0, name: '躲过苍鹭' },
  { id: 'brave:owl', kind: 'brave', ref: 'owl', region: 0, name: '躲过猫头鹰' },
  { id: 'brave:slap', kind: 'brave', ref: 'slap', region: 0, name: '用舌头拍晕天敌' },
];

// ── predators ────────────────────────────────────────────────
// By day a heron stalks on foot; at night an owl swoops from the air. Either one
// notices you, closes in, rears back (a red ring marks where it will strike) and
// lunges. Move off the ring in time and it misses. Somewhere safe and it gives up:
// a heron cannot reach 4.5 m above the ground, an owl will not come near a lamp,
// and neither catches a frog riding something. Slap it with the tongue to stun it.
// Hold out until it leaves and you are rewarded; get caught and you lose a few bugs,
// drop your letter and wake up at the last place you visited.
export const PRED = {
  every: [40, 65], // seconds between visits
  hunt: 24, // how long it keeps trying before it leaves
  sight: 17,
  speed: { heron: 7.2, owl: 9 },
  windup: 0.6,
  strike: 0.22,
  hitR: 1.5,
  safeHigh: 4.5,
  lampR: 6,
  stun: 1.6,
  loseShare: 0.12,
};
const groundY = (x, z) => Math.max(0, height(x, z));
export function predSafe(s, kind) {
  if (s.mode === 'ride' || s.mode === 'pull') return true;
  if (kind === 'heron') return s.pos.y - groundY(s.pos.x, s.pos.z) > PRED.safeHigh;
  return SCENERY.lamps.some((l) => Math.abs(l.x - s.pos.x) < PRED.lampR && Math.abs(l.z - s.pos.z) < PRED.lampR && Math.hypot(l.x - s.pos.x, l.z - s.pos.z) < PRED.lampR);
}

const tmp = {};
const phaseOf = (ri) => (ri * 37.7) % RIDES[ri].path.len;
export function seatPos(ri, v, t, out = {}) {
  const r = RIDES[ri];
  const L = r.path.len;
  pathAt(r.path, phaseOf(ri) + (v * L) / r.count + r.speed * t, tmp);
  out.x = tmp.x;
  out.y = tmp.y + r.seat;
  out.z = tmp.z;
  out.yaw = tmp.yaw;
  return out;
}

function restoreMail(mail) {
  const validStop = i => Number.isInteger(i) && i >= 0 && i < STOPS.length;
  if (mail?.state === 'waiting' && validStop(mail.at)) return { state: 'waiting', at: mail.at };
  if (mail?.state === 'carry' && validStop(mail.from) && validStop(mail.to) && mail.from !== mail.to &&
      Number.isFinite(mail.t) && mail.t >= 0 && Number.isFinite(mail.par) && mail.par > 0) {
    return { state: 'carry', from: mail.from, to: mail.to, t: mail.t, par: mail.par };
  }
  return null;
}
export function create({ stamps = [], flies = 0, peakFlies = 0, pos = null, regions = [], letters = 0, time = 30, mail = null } = {}) {
  const s0 = STOPS[START_STOP];
  const p = pos || { x: s0.x, y: s0.y, z: s0.z };
  const s = {
    time,
    clock: (time / DAY) % 1,
    pos: { x: p.x, y: p.y, z: p.z },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    mode: 'air',
    wall: null,
    ride: null,
    pull: null,
    tongue: null,
    charge: -1,
    stun: 0,
    peakY: p.y,
    bugs: makeBugs(),
    fliesEaten: flies,
    peakFlies: Math.max(flies, Number.isFinite(peakFlies) ? peakFlies : 0),
    stamps: new Set(stamps),
    regionsSeen: new Set([regionAt(p.x, p.y, p.z), ...regions]),
    region: regionAt(p.x, p.y, p.z),
    letters,
    mail: null,
    pred: null,
    predIn: 45, // first visit comes after a calm start
    escapes: 0,
    caught: 0,
    events: [],
  };
  s.mail = restoreMail(mail) ?? { state: 'waiting', at: nextMailStop(s, START_STOP) };
  return s;
}
const ev = (s, type, data = {}) => s.events.push({ type, ...data });
function stamp(s, id, extra = {}) {
  if (s.stamps.has(id)) return false;
  s.stamps.add(id);
  ev(s, 'stamp', { id, n: s.stamps.size, ...extra });
  return true;
}
function addFlies(s, n) {
  const before = s.peakFlies;
  s.fliesEaten += n;
  s.peakFlies = Math.max(before, s.fliesEaten);
  const h = HATS.find((h) => h.need > before && h.need <= s.peakFlies);
  if (h && h.need) ev(s, 'hat', { id: h.id, name: h.name });
}
function nextMailStop(s, from) {
  const opts = STOPS.map((x, i) => i).filter((i) => i !== from && s.regionsSeen.has(STOPS[i].region));
  const f = STOPS[from];
  opts.sort((a, b) => Math.hypot(STOPS[a].x - f.x, STOPS[a].z - f.z) - Math.hypot(STOPS[b].x - f.x, STOPS[b].z - f.z));
  return opts[(s.letters * 7 + 1) % Math.min(3, opts.length)] ?? 0;
}
function mailTarget(s, from) {
  const reach = Math.min(5, Math.max(...s.regionsSeen) + 1);
  const f = STOPS[from];
  const opts = STOPS.map((x, i) => i).filter((i) => i !== from && STOPS[i].region <= reach && Math.hypot(STOPS[i].x - f.x, STOPS[i].z - f.z) > 20);
  return opts[(s.letters * 5 + from * 3) % opts.length];
}

// ── what the tongue could reach right now ──────────────────────
// bugs (eat), rides (hitch) and anchors (fling) in reach, nearest first.
export function targets(s) {
  if (s.stun > 0 || s.mode === 'pull') return [];
  const p = s.pos,
    head = { x: p.x, y: p.y + 0.5, z: p.z };
  const out = [];
  const d3 = (x, y, z) => Math.hypot(x - head.x, y - head.y, z - head.z);
  s.bugs.forEach((b, i) => {
    if (!bugActive(s, b)) return;
    // bugs sitting on top of a tree or palm: you have to climb up to them
    if (BUGS[b.sp].act === 'crawl' && p.y < b.y - 1.2) return;
    const d = d3(b.x, b.y, b.z);
    if (d < TONGUE.eat) out.push({ kind: 'bug', i, d, x: b.x, y: b.y, z: b.z, key: 'b' + i });
  });
  RIDES.forEach((r, ri) => {
    for (let v = 0; v < r.count; v++) {
      if (s.ride && s.ride.i === ri && s.ride.v === v) continue;
      seatPos(ri, v, s.time, tmp);
      const d = d3(tmp.x, tmp.y, tmp.z);
      if (d < TONGUE.grab && d > 1.5) out.push({ kind: 'ride', i: ri, v, d, x: tmp.x, y: tmp.y, z: tmp.z, key: `r${ri}.${v}` });
    }
  });
  const pr = s.pred;
  if (pr && pr.state !== 'leave' && pr.state !== 'stunned') {
    const d = d3(pr.x, pr.y + pr.head, pr.z);
    if (d < 6.5) out.push({ kind: 'pred', d, x: pr.x, y: pr.y + pr.head, z: pr.z, key: 'p' });
  }
  ANCHORS.forEach((a, i) => {
    const d = d3(a.x, a.y, a.z);
    if (d < TONGUE.grab && d > 2 && a.y > p.y - 1) out.push({ kind: 'anchor', i, d, x: a.x, y: a.y, z: a.z, key: 'a' + i });
  });
  out.sort((a, b) => a.d - b.d);
  return out;
}
// The target the tongue would pick: bugs first, then whatever is in front of you.
export function bestTarget(s, facing = s.yaw, ts = targets(s)) {
  const fx = Math.sin(facing),
    fz = Math.cos(facing);
  let best = -Infinity,
    t = null;
  for (const x of ts) {
    const dx = x.x - s.pos.x,
      dz = x.z - s.pos.z,
      l = Math.hypot(dx, dz) || 1;
    const front = (dx * fx + dz * fz) / l;
    const score = (x.kind === 'pred' ? 40 : x.kind === 'bug' ? 20 : 0) - x.d + front * 6 + (x.kind === 'ride' ? 2 : 0);
    if (score > best) {
      best = score;
      t = x;
    }
  }
  return t;
}
// Fire the tongue: at a picked target, or the best one.
export function lick(s, pickKey = null, facing = s.yaw) {
  if (s.tongue || s.stun > 0 || s.mode === 'pull') return 'busy';
  const ts = targets(s);
  const t = pickKey ? ts.find((x) => x.key === pickKey) : bestTarget(s, facing, ts);
  if (!t) {
    s.tongue = { kind: 'miss', x: s.pos.x + Math.sin(facing) * 3.5, y: s.pos.y + 0.8, z: s.pos.z + Math.cos(facing) * 3.5, t: 0, out: 0.12 };
    ev(s, 'lickMiss');
    return 'miss';
  }
  s.tongue = { ...t, t: 0, out: Math.max(0.07, t.d / TONGUE.speed) };
  s.yaw = Math.atan2(t.x - s.pos.x, t.z - s.pos.z);
  ev(s, 'lick', { kind: t.kind });
  return t.kind;
}
function resolveTongue(s) {
  const t = s.tongue;
  if (t.kind === 'pred') {
    const pr = s.pred;
    if (pr && pr.state !== 'leave') {
      pr.state = 'stunned';
      pr.t = 0;
      ev(s, 'slap', { kind: pr.kind, x: pr.x, y: pr.y + pr.head, z: pr.z });
      stamp(s, 'brave:slap');
    }
    return;
  }
  if (t.kind === 'bug') {
    const b = s.bugs[t.i];
    // fast bugs may have moved off: the tip must still be close
    if (bugActive(s, b) && Math.hypot(b.x - t.x, b.y - t.y, b.z - t.z) < 1.6) {
      eatBug(s, b);
      t.hit = { x: b.x, y: b.y, z: b.z };
    } else ev(s, 'escape', { sp: b.sp });
  } else if (t.kind === 'ride') {
    s.pull = { kind: 'ride', i: t.i, v: t.v };
    s.mode = 'pull';
    s.ride = null;
    s.wall = null;
    ev(s, 'grab', { kind: 'ride', i: t.i });
  } else if (t.kind === 'anchor') {
    const a = ANCHORS[t.i];
    s.pull = { kind: 'anchor', i: t.i, x: a.x, y: a.y, z: a.z };
    s.mode = 'pull';
    s.ride = null;
    s.wall = null;
    ev(s, 'grab', { kind: 'anchor', i: t.i });
  }
}
function eatBug(s, b) {
  const sp = BUGS[b.sp];
  b.gone = 45;
  addFlies(s, sp.pts);
  ev(s, 'eat', { sp: b.sp, x: b.x, y: b.y, z: b.z, pts: sp.pts, air: s.mode === 'air' });
  if (stamp(s, 'bug:' + sp.id, { sp: b.sp })) addFlies(s, 5);
}

// ── collisions ────────────────────────────────────────────────
// Highest thing under (x, z) the frog's feet could stand on, at most `reach` above y.
function floorAt(x, z, y, reach = MOVE.step) {
  // reach: how far above the feet a top may be and still count as the floor
  const g = height(x, z);
  let best = g < 0 ? 0 : g,
    water = g < 0,
    col = null;
  const r = MOVE.r * 0.6;
  for (const b of BOXES) {
    if (b.y1 > y + reach || b.y1 <= best) continue;
    if (Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r) {
      best = b.y1;
      water = false;
      col = b;
    }
  }
  for (const c of CYLS) {
    if (c.y1 > y + reach || c.y1 <= best) continue;
    if (Math.hypot(x - c.x, z - c.z) < c.r + r) {
      best = c.y1;
      water = false;
      col = c;
    }
  }
  return { y: best, water, col };
}
// Push the frog out of the sides of solids; returns the wall it is pressed against.
function pushOut(s, prevY = s.pos.y) {
  const p = s.pos,
    R = MOVE.r;
  // something we were standing above a moment ago is a floor, not a wall
  const top = Math.max(p.y, prevY);
  let wall = null;
  for (const b of BOXES) {
    if (top >= b.y1 - 0.05 || p.y + 0.6 < b.y0) continue;
    const dx = p.x - b.x,
      dz = p.z - b.z;
    const ox = b.hw + R - Math.abs(dx),
      oz = b.hd + R - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    let n;
    if (ox < oz) {
      p.x += Math.sign(dx || 1) * ox;
      n = { x: Math.sign(dx || 1), z: 0 };
    } else {
      p.z += Math.sign(dz || 1) * oz;
      n = { x: 0, z: Math.sign(dz || 1) };
    }
    wall = { n, col: b };
  }
  for (const c of CYLS) {
    if (top >= c.y1 - 0.05 || p.y + 0.6 < c.y0) continue;
    const dx = p.x - c.x,
      dz = p.z - c.z,
      d = Math.hypot(dx, dz) || 0.001;
    const o = c.r + R - d;
    if (o <= 0) continue;
    p.x += (dx / d) * o;
    p.z += (dz / d) * o;
    wall = { n: { x: dx / d, z: dz / d }, col: c };
  }
  return wall;
}
function rideUnder(s) {
  const p = s.pos;
  for (let ri = 0; ri < RIDES.length; ri++) {
    const r = RIDES[ri];
    for (let v = 0; v < r.count; v++) {
      seatPos(ri, v, s.time, tmp);
      if (Math.abs(tmp.x - p.x) > 6 || Math.abs(tmp.z - p.z) > 6) continue;
      const rr = RIDE_R[r.kind] || 1;
      if (Math.hypot(tmp.x - p.x, tmp.z - p.z) < rr && p.y > tmp.y - 0.9 && p.y < tmp.y + 0.7) return { i: ri, v };
    }
  }
  return null;
}
function mount(s, ride) {
  s.ride = ride;
  s.mode = 'ride';
  s.vel.x = s.vel.y = s.vel.z = 0;
  ev(s, 'mount', { i: ride.i });
  stamp(s, 'ride:' + RIDES[ride.i].id, { i: ride.i });
}

// ── the step ──────────────────────────────────────────────────
// input: {x, z} world-space move (length ≤ 1), jump: held right now.
export function step(s, dt, input = {}) {
  dt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
  if (!dt) return;
  s.time += dt;
  const was = isNight(s.clock);
  s.clock = (s.time / DAY) % 1;
  if (was !== isNight(s.clock)) ev(s, isNight(s.clock) ? 'dusk' : 'dawn');
  const p = s.pos,
    v = s.vel;
  let mx = input.x || 0,
    mz = input.z || 0;
  const ml = Math.hypot(mx, mz);
  if (ml > 1) {
    mx /= ml;
    mz /= ml;
  }
  s.stun = Math.max(0, s.stun - dt);
  if (s.stun > 0) mx = mz = 0;
  // jump: hold to charge, release to go
  const canJump = s.mode === 'ground' || s.mode === 'wall' || s.mode === 'swim' || s.mode === 'ride';
  if ((input.jump || input.jumpTap) && canJump && s.charge < 0 && s.stun <= 0) s.charge = 0;
  if (s.charge >= 0) {
    if (input.jump && canJump) s.charge += dt;
    else {
      if (canJump) jump(s, Math.min(1, s.charge / MOVE.charge), mx, mz);
      s.charge = -1;
    }
  }
  if (s.tongue) {
    const t = s.tongue;
    t.t += dt;
    if (!t.done && t.t >= t.out) {
      t.done = true;
      if (t.kind !== 'miss') resolveTongue(s);
    }
    if (t.t >= t.out + 0.12) s.tongue = null;
  }
  stepBugs(s, dt);
  stepPred(s, dt);
  if (s.caughtNow) {
    s.caughtNow = false;
    return;
  }

  if (s.mode === 'ride') {
    const r = s.ride;
    seatPos(r.i, r.v, s.time, tmp);
    v.x = (tmp.x - p.x) / dt;
    v.y = (tmp.y - p.y) / dt;
    v.z = (tmp.z - p.z) / dt;
    p.x = tmp.x;
    p.y = tmp.y;
    p.z = tmp.z;
    s.yaw = ml > 0.1 ? Math.atan2(mx, mz) : tmp.yaw;
    s.peakY = p.y;
  } else if (s.mode === 'pull') {
    const pl = s.pull;
    let tx, ty, tz;
    if (pl.kind === 'ride') {
      seatPos(pl.i, pl.v, s.time, tmp);
      tx = tmp.x;
      ty = tmp.y;
      tz = tmp.z;
    } else {
      tx = pl.x;
      ty = pl.y;
      tz = pl.z;
    }
    const dx = tx - p.x,
      dy = ty - p.y,
      dz = tz - p.z,
      d = Math.hypot(dx, dy, dz) || 0.001;
    s.yaw = Math.atan2(dx, dz);
    const stepLen = TONGUE.pull * dt;
    if (d <= Math.max(1.1, stepLen)) {
      if (pl.kind === 'ride') {
        p.x = tx;
        p.y = ty;
        p.z = tz;
        s.pull = null;
        mount(s, { i: pl.i, v: pl.v });
      } else {
        // flung past the anchor, up and onward
        const hl = Math.hypot(dx, dz) || 1;
        v.x = (dx / hl) * TONGUE.fling;
        v.z = (dz / hl) * TONGUE.fling;
        v.y = TONGUE.flingUp;
        s.pull = null;
        s.mode = 'air';
        s.peakY = p.y;
        ev(s, 'fling');
      }
    } else {
      p.x += (dx / d) * stepLen;
      p.y += (dy / d) * stepLen;
      p.z += (dz / d) * stepLen;
    }
  } else if (s.mode === 'wall') {
    const w = s.wall;
    // pushing into the wall climbs up, pulling away lets go, sideways slides along it
    const into = -(mx * w.n.x + mz * w.n.z);
    const side = mx * -w.n.z + mz * w.n.x;
    if (into < -0.55) {
      s.mode = 'air';
      v.x = w.n.x * 3;
      v.z = w.n.z * 3;
      v.y = 0;
      s.wall = null;
    } else {
      const up = ml > 0.1 ? Math.max(-0.6, into) : 0;
      v.y = up * MOVE.climb;
      v.x = -w.n.z * side * MOVE.climb * 0.8 - w.n.x * 0.5;
      v.z = w.n.x * side * MOVE.climb * 0.8 - w.n.z * 0.5;
      p.x += v.x * dt;
      p.y += v.y * dt;
      p.z += v.z * dt;
      s.yaw = Math.atan2(-w.n.x, -w.n.z);
      const still = pushOut(s);
      if (p.y >= w.col.y1 - 0.1) {
        // reached the top: climb over onto it
        p.y = w.col.y1;
        p.x -= w.n.x * 0.7;
        p.z -= w.n.z * 0.7;
        s.mode = 'ground';
        s.wall = null;
        v.x = v.y = v.z = 0;
        ev(s, 'mantle');
      } else if (!still) {
        s.mode = 'air';
        s.wall = null;
      } else {
        s.wall = still;
        const f = floorAt(p.x, p.z, p.y, 0.05);
        if (p.y <= f.y && v.y <= 0) {
          p.y = f.y;
          s.mode = 'ground';
          s.wall = null;
        }
      }
    }
    s.peakY = p.y;
  } else {
    // ground / air / swim
    const swim = s.mode === 'swim';
    const speed = swim ? MOVE.swim : MOVE.run;
    const ctl = s.mode === 'air' ? MOVE.airCtl : 1;
    const k = 1 - Math.exp(-dt * MOVE.accel * 0.25 * ctl);
    if (s.mode !== 'air' || ml > 0.05) {
      v.x += (mx * speed - v.x) * k;
      v.z += (mz * speed - v.z) * k;
    }
    if (ml > 0.1) {
      const want = Math.atan2(mx, mz);
      s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * (1 - Math.exp(-dt * 12));
    }
    if (!swim) v.y -= MOVE.grav * dt;
    const prevY = p.y;
    p.x = clamp(p.x + v.x * dt, -330, 400);
    p.z = clamp(p.z + v.z * dt, -330, 400);
    p.y += v.y * dt;
    s.peakY = Math.max(s.peakY, p.y);
    const wall = pushOut(s, prevY);
    // stick to a wall you run or fall into while pushing toward it
    if (wall && wall.col.y1 - wall.col.y0 > 0.9 && ml > 0.3) {
      const into = -(mx * wall.n.x + mz * wall.n.z);
      if (into > 0.5 && p.y < wall.col.y1 - 0.25) {
        s.mode = 'wall';
        s.wall = wall;
        v.x = v.y = v.z = 0;
        ev(s, 'stick');
      }
    }
    if (s.mode !== 'wall') {
      if (v.y <= 0.5 && s.mode === 'air') {
        const r = rideUnder(s);
        if (r) {
          mount(s, r);
          finish(s, dt);
          return;
        }
      }
      const f = floorAt(p.x, p.z, p.y);
      if (p.y <= f.y + (s.mode === 'ground' ? 0.05 : 0)) {
        if (f.water) {
          if (s.mode !== 'swim') ev(s, 'splash', { x: p.x, z: p.z, h: s.peakY - p.y });
          s.mode = 'swim';
          p.y = 0;
          v.y = 0;
        } else {
          if (s.mode === 'air') {
            const h = s.peakY - f.y;
            ev(s, 'land', { h, col: f.col ? f.col.tag : null });
            if (h > 14) {
              s.stun = 0.5;
              ev(s, 'splat', { x: p.x, y: f.y, z: p.z, h });
            }
          }
          s.mode = 'ground';
          p.y = f.y;
          v.y = 0;
          s.peakY = p.y;
        }
      } else if (s.mode === 'ground' && p.y > f.y + 0.3) {
        s.mode = 'air';
        s.peakY = p.y;
      } else if (s.mode === 'swim' && !f.water) {
        s.mode = 'ground';
      }
      if (s.mode === 'swim') p.y = Math.max(p.y, 0);
    }
  }
  finish(s, dt);
}
function jump(s, k, mx, mz) {
  const v = s.vel;
  const vy = lerp(MOVE.jump, MOVE.jumpMax, k) * (s.mode === 'swim' ? 0.75 : 1);
  if (s.mode === 'wall') {
    const n = s.wall.n;
    v.x = n.x * 6;
    v.z = n.z * 6;
    v.y = vy * 0.85;
    s.wall = null;
  } else if (s.mode === 'ride') {
    v.y = vy * 0.8 + Math.max(0, v.y);
    v.x = v.x * 0.6 + mx * 3;
    v.z = v.z * 0.6 + mz * 3;
    s.ride = null;
  } else {
    v.y = vy;
    // a charged jump also goes further
    v.x += mx * k * 4;
    v.z += mz * k * 4;
  }
  s.mode = 'air';
  s.peakY = s.pos.y;
  ev(s, 'jump', { k });
}
function finish(s, dt) {
  const p = s.pos;
  // postcards and letters by touching the spot
  STOPS.forEach((st, i) => {
    if (Math.abs(st.x - p.x) > 2.2 || Math.abs(st.z - p.z) > 2.2 || Math.abs(st.y - p.y) > 1.6) return;
    if (st.card) stamp(s, 'card:' + st.id, { i });
    const m = s.mail;
    if (m.state === 'waiting' && m.at === i) {
      const to = mailTarget(s, i);
      const d = Math.hypot(STOPS[to].x - st.x, STOPS[to].z - st.z) + Math.abs(STOPS[to].y - st.y);
      s.mail = { state: 'carry', from: i, to, t: 0, par: Math.round(50 + d / 3.2) };
      ev(s, 'pickup', { to, par: s.mail.par });
    } else if (m.state === 'carry' && m.to === i) {
      s.letters++;
      const gold = m.t <= m.par;
      addFlies(s, gold ? 15 : 8);
      ev(s, 'deliver', { at: i, gold, bonus: gold ? 15 : 8 });
      s.mail = { state: 'waiting', at: nextMailStop(s, i) };
    }
  });
  if (s.mail.state === 'carry') s.mail.t += dt;
  for (const h of HIDDEN) if (Math.abs(h.x - p.x) < 1.5 && Math.abs(h.z - p.z) < 1.5 && Math.abs(h.y - p.y) < 1.6) if (stamp(s, 'hid:' + h.id, { hidden: h.id })) addFlies(s, 10);
  const ri = regionAt(p.x, p.y, p.z);
  if (ri !== s.region) {
    s.region = ri;
    if (!s.regionsSeen.has(ri)) {
      s.regionsSeen.add(ri);
      ev(s, 'region', { i: ri });
    }
  }
}
function stepBugs(s, dt) {
  const p = s.pos;
  const t = s.time;
  for (const b of s.bugs) {
    if (b.gone > 0) {
      b.gone -= dt;
      continue;
    }
    const sp = BUGS[b.sp];
    const ph = b.ph + t;
    switch (sp.act) {
      case 'hover':
        b.x = b.hx + Math.sin(ph * 1.3) * 0.9;
        b.y = b.hy + Math.sin(ph * 2.1) * 0.35;
        b.z = b.hz + Math.cos(ph * 1.1) * 0.9;
        break;
      case 'swarm':
        b.x = b.hx + Math.cos(ph * 2.4) * 0.9;
        b.y = b.hy + Math.sin(ph * 3.1) * 0.4;
        b.z = b.hz + Math.sin(ph * 2.4) * 0.9;
        break;
      case 'orbit':
        b.x = b.hx + Math.cos(ph * 2) * 0.8;
        b.y = b.hy + Math.sin(ph * 5) * 0.15;
        b.z = b.hz + Math.sin(ph * 2) * 0.8;
        break;
      case 'drift':
        b.x = b.hx + Math.sin(ph * 0.4) * 3;
        b.y = b.hy + Math.sin(ph * 0.9) * 0.6;
        b.z = b.hz + Math.cos(ph * 0.33) * 3;
        break;
      case 'crawl':
        b.x = b.hx + Math.cos(ph * 0.5) * 0.5;
        b.y = b.hy;
        b.z = b.hz + Math.sin(ph * 0.5) * 0.5;
        break;
      case 'hop': {
        const k = (ph * 0.8) % 1;
        b.x = b.hx + Math.sin(Math.floor(ph * 0.8) * 2.3) * 1.5;
        b.z = b.hz + Math.cos(Math.floor(ph * 0.8) * 1.7) * 1.5;
        b.y = b.hy + Math.max(0, Math.sin(k * Math.PI)) * 0.8;
        break;
      }
      case 'dart': {
        b.retarget -= dt;
        if (b.retarget <= 0) {
          b.retarget = sp.fast ? 0.6 : 0.9;
          const a = Math.sin(ph * 12.9898) * 43758.5453;
          b.tx = b.hx + Math.sin(a) * 3;
          b.tz = b.hz + Math.cos(a * 1.3) * 3;
        }
        const k = 1 - Math.exp(-dt * (sp.fast ? 9 : 6));
        b.x += (b.tx - b.x) * k;
        b.z += (b.tz - b.z) * k;
        b.y = b.hy + Math.sin(ph * 4) * 0.3;
        break;
      }
      case 'flee': {
        const dx = b.x - p.x,
          dz = b.z - p.z,
          d = Math.hypot(dx, dz) || 1;
        let tx = b.hx + Math.sin(ph) * 0.8,
          tz = b.hz + Math.cos(ph * 1.2) * 0.8;
        if (d < 4.8) {
          tx = b.x + (dx / d) * 4;
          tz = b.z + (dz / d) * 4;
        }
        if (Math.hypot(tx - b.hx, tz - b.hz) > 9) {
          tx = b.hx;
          tz = b.hz;
        }
        const k = 1 - Math.exp(-dt * (d < 4.8 ? 5 : 1.5));
        b.x += (tx - b.x) * k;
        b.z += (tz - b.z) * k;
        b.y = b.hy + Math.sin(ph * 3) * 0.3;
        break;
      }
    }
    // bumping into a bug eats it too
    if (bugActive(s, b) && Math.abs(b.x - p.x) < 0.7 && Math.abs(b.z - p.z) < 0.7 && Math.abs(b.y - p.y - 0.4) < 0.7) eatBug(s, b);
  }
}
export const hatFor = (n) => [...HATS].reverse().find((h) => n >= h.need);
export const count = (s, kind) => STAMPS.filter((x) => x.kind === kind && s.stamps.has(x.id)).length;

function stepPred(s, dt) {
  const p = s.pos;
  if (!s.pred) {
    s.predIn -= dt;
    // no hunting in the clouds, and never right after waking up
    if (s.predIn > 0 || p.y > 70 || s.stun > 0) return;
    const kind = isNight(s.clock) ? 'owl' : 'heron';
    const a = Math.sin(s.time * 12.9898) * Math.PI * 2;
    const x = p.x + Math.cos(a) * 30,
      z = p.z + Math.sin(a) * 30;
    s.pred = { kind, state: 'come', t: 0, hunt: 0, safeT: 0, x, z, y: kind === 'owl' ? groundY(x, z) + 14 : groundY(x, z), yaw: 0, head: kind === 'owl' ? 0.6 : 2.3, tx: 0, tz: 0, ty: 0 };
    ev(s, 'predCome', { kind });
    return;
  }
  const pr = s.pred;
  pr.t += dt;
  const dx = p.x - pr.x,
    dz = p.z - pr.z,
    d = Math.hypot(dx, dz) || 0.001;
  const safe = predSafe(s, pr.kind);
  const fly = pr.kind === 'owl';
  const move = (tx, tz, sp, ty) => {
    const mx = tx - pr.x,
      mz = tz - pr.z,
      md = Math.hypot(mx, mz) || 0.001;
    const st = Math.min(md, sp * dt);
    pr.x += (mx / md) * st;
    pr.z += (mz / md) * st;
    pr.yaw = Math.atan2(mx, mz);
    const gy = groundY(pr.x, pr.z);
    const want = fly ? (ty ?? Math.max(gy + 6, p.y + 4)) : gy;
    pr.y += (want - pr.y) * (1 - Math.exp(-dt * (fly ? 3 : 12)));
  };
  if (pr.state !== 'leave') pr.hunt += dt;
  switch (pr.state) {
    case 'come':
      move(p.x, p.z, PRED.speed[pr.kind] * 0.6);
      if (d < PRED.sight && !safe) {
        pr.state = 'notice';
        pr.t = 0;
        ev(s, 'spotted', { kind: pr.kind });
      }
      if (pr.hunt > PRED.hunt) leave(s, true);
      break;
    case 'notice':
      pr.yaw = Math.atan2(dx, dz);
      if (pr.t > 0.9) {
        pr.state = 'stalk';
        pr.t = 0;
      }
      break;
    case 'stalk': {
      if (safe) {
        // circle at a distance, waiting for you to come down
        pr.safeT += dt;
        const a = Math.atan2(-dx, -dz) + dt * 0.6;
        move(p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, PRED.speed[pr.kind] * 0.5);
        if (pr.safeT > 4) leave(s, true);
      } else {
        pr.safeT = 0;
        move(p.x, p.z, PRED.speed[pr.kind]);
        if (d < 3.4) {
          pr.state = 'windup';
          pr.t = 0;
          pr.tx = p.x;
          pr.tz = p.z;
          pr.ty = p.y;
          ev(s, 'windup', { kind: pr.kind, x: p.x, y: p.y, z: p.z });
        }
      }
      if (pr.hunt > PRED.hunt) leave(s, true);
      break;
    }
    case 'windup':
      pr.yaw = Math.atan2(pr.tx - pr.x, pr.tz - pr.z);
      if (fly) pr.y += dt * 2;
      if (pr.t > PRED.windup) {
        pr.state = 'strike';
        pr.t = 0;
        pr.sx = pr.x;
        pr.sz = pr.z;
        pr.sy = pr.y;
      }
      break;
    case 'strike': {
      const k = Math.min(1, pr.t / PRED.strike);
      pr.x = pr.sx + (pr.tx - pr.sx) * k * 0.8;
      pr.z = pr.sz + (pr.tz - pr.sz) * k * 0.8;
      if (fly) pr.y = pr.sy + (pr.ty + 0.5 - pr.sy) * k;
      if (k >= 1) {
        const hit = Math.hypot(p.x - pr.tx, p.z - pr.tz) < PRED.hitR && Math.abs(p.y - pr.ty) < 2 && !predSafe(s, pr.kind);
        if (hit) caught(s);
        else {
          pr.state = 'recover';
          pr.t = 0;
          ev(s, 'miss', { kind: pr.kind, x: pr.tx, y: pr.ty, z: pr.tz });
        }
      }
      break;
    }
    case 'recover':
      if (pr.t > 1.3) {
        if (pr.hunt > PRED.hunt) leave(s, true);
        else {
          pr.state = 'stalk';
          pr.t = 0;
        }
      }
      break;
    case 'stunned':
      if (pr.t > PRED.stun) {
        pr.state = 'stalk';
        pr.t = 0;
        pr.hunt += 4;
      }
      break;
    case 'leave': {
      const a = Math.atan2(-dx, -dz);
      pr.x += Math.sin(a) * 10 * dt;
      pr.z += Math.cos(a) * 10 * dt;
      pr.y += dt * (fly ? 6 : 4);
      pr.yaw = a;
      if (pr.t > 4) {
        s.pred = null;
        s.predIn = PRED.every[0] + ((s.time * 7.3) % (PRED.every[1] - PRED.every[0]));
      }
      break;
    }
  }
}
function leave(s, escaped) {
  const pr = s.pred;
  if (pr.state === 'leave') return;
  pr.state = 'leave';
  pr.t = 0;
  if (escaped) {
    s.escapes++;
    addFlies(s, 6);
    ev(s, 'escaped', { kind: pr.kind, n: s.escapes });
    stamp(s, 'brave:' + pr.kind);
  }
}
function caught(s) {
  const pr = s.pred;
  s.caught++;
  const lose = Math.max(3, Math.round(s.fliesEaten * PRED.loseShare));
  s.fliesEaten = Math.max(0, s.fliesEaten - lose);
  // the letter falls; it waits again where it was picked up
  const dropped = s.mail.state === 'carry';
  if (dropped) s.mail = { state: 'waiting', at: s.mail.from };
  // wake up at the postcard spot you most recently reached (or the fountain)
  let best = STOPS[START_STOP],
    bd = Infinity;
  for (const st of STOPS) {
    if (st.card && !s.stamps.has('card:' + st.id) && st !== STOPS[START_STOP]) continue;
    const d = Math.hypot(st.x - s.pos.x, st.z - s.pos.z) + Math.abs(st.y - s.pos.y);
    if (d < bd) {
      bd = d;
      best = st;
    }
  }
  ev(s, 'caught', { kind: pr.kind, lose, dropped, at: best.name, x: s.pos.x, y: s.pos.y, z: s.pos.z });
  s.pos.x = best.x;
  s.pos.y = best.y + 0.3;
  s.pos.z = best.z;
  s.vel.x = s.vel.y = s.vel.z = 0;
  s.mode = 'air';
  s.ride = s.pull = s.wall = s.tongue = null;
  s.charge = -1;
  s.stun = 1;
  s.peakY = s.pos.y;
  s.pred = null;
  s.predIn = PRED.every[1];
  s.caughtNow = true;
}
