// 小火车铺到天边 — rules. Pure JS (no DOM, no three); node runs it in tools/check.mjs.
// A line is a chain of drawn pieces (open = the train shuttles end to end, closed = it loops).
// Passengers wear a hat in the colour of the station type they want; delivering pays
// fare × combo, where combo = stations visited this trip (a loop keeps it at the top).
// Tight curves at speed derail the train (combo lost), cows and rockfalls block the line,
// the boiler needs water from a tower. Towns grow round every served station, for good.
import { STATIONS, TYPES, SPECIAL, height, biome, WATER_Y, BOUNDS, PASTURES, rng } from './world.mjs';
export * from './world.mjs';

export const CFG = {
  TRACK0: 110, // metres of rail to start with
  FARE: 2.6,
  SPEED: 7, // m/s
  BOOST: 1.55,
  BOOST_T: 3.2,
  ACC: 3.2,
  DEC: 4.5,
  DRY: 2.2,
  ALAT: 10, // m/s² the train can take sideways before it tips
  LOCO: 5.8,
  CAR: 5.4,
  CAP: 6, // seats per carriage
  WATER: 420,
  SPAWN: 7.5,
  STAGES: [1, 25, 90, 190],
  LAP: 2,
  HAZARD_AT: 150,
};
export const LINE_COLS = ['#ff5a4a', '#2f8cff', '#ffb020'];
export const UPG = [
  { id: 'track', name: '铁轨', max: 999, price: (n) => Math.round(22 + n * 5 + n * n * 0.16), amount: 60 },
  { id: 'car', name: '车厢', max: 3, price: (n) => [60, 190, 450][n] },
  { id: 'boiler', name: '锅炉', max: 4, price: (n) => [80, 220, 480, 900][n] },
  { id: 'spring', name: '弹簧', max: 3, price: (n) => [70, 220, 520][n] },
  { id: 'tank', name: '水箱', max: 3, price: (n) => [50, 160, 380][n] },
  { id: 'line', name: '新线路', max: 2, price: (n) => [300, 1100][n] },
];
export const price = (s, id) => {
  const u = UPG.find((x) => x.id === id);
  const n = s.upg[id] || 0;
  return n >= u.max ? Infinity : u.price(n);
};

// ── small geometry helpers ──
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function resample(pts, step) {
  if (pts.length < 2) return pts.map((p) => p.slice());
  const out = [pts[0].slice()];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i],
      l = dist(a, b);
    if (l < 1e-6) continue;
    let t = step - carry;
    while (t <= l) {
      out.push([a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l]);
      t += step;
    }
    carry = l - (t - step);
  }
  const last = pts[pts.length - 1];
  if (dist(last, out[out.length - 1]) > step * 0.35) out.push(last.slice());
  else out[out.length - 1] = last.slice();
  return out;
}
function smooth(pts, fixed, passes) {
  for (let p = 0; p < passes; p++)
    for (let i = 1; i + 1 < pts.length; i++) {
      if (fixed[i]) continue;
      pts[i] = [(pts[i - 1][0] + 2 * pts[i][0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * pts[i][1] + pts[i + 1][1]) / 4];
    }
  return pts;
}
const polyLen = (p) => {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]);
  return l;
};
function curvature(pts, closed = false) {
  const n = pts.length,
    k = new Float32Array(n);
  const P = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < n; i++) {
    const a = P(i - 2),
      b = P(i),
      c = P(i + 2);
    const ux = b[0] - a[0],
      uz = b[1] - a[1],
      vx = c[0] - b[0],
      vz = c[1] - b[1];
    const lu = Math.hypot(ux, uz),
      lv = Math.hypot(vx, vz);
    if (lu < 0.2 || lv < 0.2) continue;
    const ang = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
    k[i] = ang / ((lu + lv) / 2);
  }
  // a little box blur so one wobbly metre does not spike
  const o = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0;
    for (let j = -2; j <= 2; j++) a += closed ? k[(((i + j) % n) + n) % n] : k[Math.max(0, Math.min(n - 1, i + j))];
    o[i] = a / 5;
  }
  return o;
}

// ── state ──
export function newSave() {
  return { v: 1, coins: 0, track: CFG.TRACK0, upg: {}, lines: [{ pieces: [], closed: false }], st: STATIONS.map(() => ({ g: 0 })), stats: { delivered: 0, derails: 0, laps: 0, earned: 0, built: 0 }, t: 0, tut: 0, nextId: 1, best: 1 };
}
export function create(save = newSave(), seed = 12345) {
  const sv = { ...newSave(), ...save };
  const s = {
    t: sv.t || 0,
    coins: sv.coins,
    track: sv.track,
    upg: { ...sv.upg },
    tut: sv.tut || 0,
    nextId: sv.nextId || 1,
    best: sv.best || 1,
    stats: { ...newSave().stats, ...(sv.stats || {}) },
    lines: [],
    stations: STATIONS.map((st, i) => {
      const o = (sv.st && sv.st[i]) || { g: 0 };
      return { id: i, g: o.g || 0, stage: 0, queue: (o.q || []).slice(0, 14), spawnT: o.spawnT ?? (2 + i * 0.37), served: false, tower: false, lines: [] };
    }),
    herds: sv.herds?.map(h => ({ ...h })) ?? PASTURES.map(([x, z], id) => ({ id, hx: x, hz: z, x, z, tx: x, tz: z, state: 'graze', t: 0, n: 3 + (id % 3), li: -1, u: 0 })),
    rocks: sv.rocks?.map(r => ({ ...r })) ?? [],
    herdT: sv.herdT ?? 60,
    rockT: sv.rockT ?? 80,
    ev: [],
    R: rng(sv.rngState ?? seed),
    nextRock: sv.nextRock ?? 1,
  };
  for (const st of s.stations) st.stage = stageOf(st.g);
  const legacyPieces = [];
  const nLines = 1 + (s.upg.line || 0);
  for (let li = 0; li < nLines; li++) {
    const o = (sv.lines && sv.lines[li]) || { pieces: [], closed: false };
    const L = { id: li, col: LINE_COLS[li], pieces: o.pieces.map((pc) => ({ id: pc.id, pts: unpack(pc.p), cost: pc.cost, len: 0 })), closed: !!o.closed, train: null };
    for (const pc of L.pieces) {
      pc.len = polyLen(pc.pts);
      if (pc.cost == null) {
        pc.cost = Math.ceil(pc.len);
        legacyPieces.push(pc);
      }
    }
    s.lines.push(L);
    rebuildLine(s, L, true);
    if (o.train && L.train) {
      Object.assign(L.train, copyTrain(o.train));
      L.train.u = Math.max(0, Math.min(L.path.len, L.train.u));
    }
  }
  // Old geometry was rounded. Reconcile its estimated prices against the rail inventory.
  if (legacyPieces.length) {
    const spent = CFG.TRACK0 + (s.upg.track || 0) * UPG[0].amount - s.track;
    const estimate = s.lines.flatMap(L => L.pieces).reduce((sum, pc) => sum + pc.cost, 0);
    const delta = spent - estimate;
    if (Number.isInteger(delta) && Math.abs(delta) <= legacyPieces.length) {
      const sign = Math.sign(delta);
      legacyPieces.sort((a, b) => sign * ((a.cost - a.len) - (b.cost - b.len)));
      for (let i = 0; i < Math.abs(delta); i++) legacyPieces[i].cost += sign;
    }
  }
  refreshStations(s);
  restoreStarterPassengers(s);
  return s;
}
function restoreStarterPassengers(s) {
  if (s.tut || s.stats.delivered) return;
  const aboard = s.lines.reduce((n, L) => n + (L.train?.pax.filter(p => p === 'farm').length || 0), 0);
  const home = s.stations[0].queue;
  for (let n = aboard + home.filter(p => p === 'farm').length; n < 3; n++) home.push('farm');
}
function copyTrain(tr) {
  return tr && { ...tr, pax: [...tr.pax], visited: [...tr.visited] };
}
function unpack(a) {
  const out = [];
  for (let i = 0; i + 3 < a.length; i += 4) out.push([a[i], a[i + 1], a[i + 2], a[i + 3]]);
  return out;
}
export function toSave(s) {
  return {
    v: 1,
    rngState: s.R.state(),
    herds: s.herds.map(h => ({ ...h })),
    rocks: s.rocks.map(r => ({ ...r })),
    herdT: s.herdT,
    rockT: s.rockT,
    nextRock: s.nextRock,
    coins: Math.floor(s.coins),
    track: Math.floor(s.track),
    upg: { ...s.upg },
    lines: s.lines.map((L) => ({ closed: L.closed, train: copyTrain(L.train), pieces: L.pieces.map((pc) => ({ id: pc.id, cost: pc.cost, p: pc.pts.flat() })) })),
    st: s.stations.map((st) => ({ g: st.g, spawnT: st.spawnT, q: st.queue.slice(0, 14) })),
    stats: { ...s.stats },
    t: s.t,
    tut: s.tut,
    nextId: s.nextId,
    best: s.best,
  };
}
// a slow day: 4 min of day, then dusk, a short night and dawn. 0 = day, 1 = night.
export const DAY = 300;
export function nightK(t) {
  const p = (t + 40) % DAY;
  if (p < 200) return 0;
  if (p < 240) return (p - 200) / 40;
  if (p < 272) return 1;
  return 1 - (p - 272) / 28;
}
export const stageOf = (g) => CFG.STAGES.filter((x) => g >= x).length;
export const cars = (s) => 1 + (s.upg.car || 0);
export const trainLen = (s) => CFG.LOCO + cars(s) * CFG.CAR;
export const capacity = (s) => CFG.CAP * cars(s);
export const baseSpeed = (s) => CFG.SPEED * (1 + 0.13 * (s.upg.boiler || 0));
export const tankOf = (s) => CFG.WATER * (1 + 0.6 * (s.upg.tank || 0));
export const aLat = (s) => (CFG.ALAT * (1 + 0.32 * (s.upg.spring || 0))) / (1 + 0.28 * (cars(s) - 1));
export const vSafe = (s, k) => Math.sqrt(aLat(s) / Math.max(k, 1e-5));
// curve danger for drawing: 2 = the train must brake here (and tips if boosted),
// 1 = fine at cruise but tips if you boost through it
export function dangerOf(s, k) {
  if (k <= 0) return 0;
  const v = vSafe(s, k);
  if (v < baseSpeed(s) * 0.98) return 2;
  if (v < baseSpeed(s) * CFG.BOOST * 0.98) return 1;
  return 0;
}

// ── lines and paths ──
function stationStops(pts, cum) {
  const stops = [];
  for (const st of STATIONS) {
    let bd = 1e9,
      bi = -1;
    for (let i = 0; i < pts.length; i++) {
      const d = (pts[i][0] - st.x) ** 2 + (pts[i][1] - st.z) ** 2;
      if (d < bd) (bd = d), (bi = i);
    }
    if (bd < 3.6 * 3.6) stops.push({ st: st.id, u: cum ? cum[bi] : bi });
  }
  stops.sort((a, b) => a.u - b.u);
  return stops;
}
function rebuildLine(s, L, fresh = false) {
  const old = L.train && L.path ? samplePath(L.path, L.train.u) : null;
  const pts = [];
  for (const pc of L.pieces)
    for (let i = 0; i < pc.pts.length; i++) {
      if (pts.length && i === 0) continue;
      pts.push(pc.pts[i]);
    }
  if (L.closed && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) < 0.6) pts.pop();
  if (pts.length < 2) {
    L.path = null;
    L.train = null;
    L.stops = [];
    return;
  }
  const n = pts.length,
    cum = new Float32Array(n + 1);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + dist(pts[i - 1], pts[i]);
  const len = L.closed ? cum[n - 1] + dist(pts[n - 1], pts[0]) : cum[n - 1];
  cum[n] = len;
  const kap = curvature(pts, L.closed);
  L.path = { pts, cum, len, kap, closed: L.closed };
  L.stops = stationStops(pts, cum);
  const Lt = trainLen(s);
  if (!L.train) L.train = newTrain(s, L);
  else if (old) {
    const tr = L.train;
    tr.u = projectU(L.path, old.x, old.z);
    if (!L.closed) tr.u = tr.dir > 0 ? Math.max(Math.min(Lt, len), Math.min(len, tr.u)) : Math.min(Math.max(0, len - Lt), Math.max(0, tr.u));
    if (tr.state === 'turn') tr.state = 'run';
  }
  if (fresh) L.train.u = Math.min(Lt, len);
}
function newTrain(s, L) {
  return { u: Math.min(trainLen(s), L.path.len), dir: 1, v: 0, state: 'run', t: 0, pax: [], combo: 1, visited: [], boost: 0, water: tankOf(s), justLeft: -1, since: 99, dry: false, roll: 0 };
}
export function projectU(path, x, z) {
  let bd = 1e18,
    bu = 0;
  const { pts, cum } = path;
  for (let i = 0; i < pts.length; i++) {
    const d = (pts[i][0] - x) ** 2 + (pts[i][1] - z) ** 2;
    if (d < bd) (bd = d), (bu = cum[i]);
  }
  return bu;
}
// point on a path at arc length u → {x,y,z, tx,tz (unit tangent), f, k}
export function samplePath(path, u) {
  const { pts, cum, len, closed } = path;
  const n = pts.length;
  if (closed) u = ((u % len) + len) % len;
  else u = Math.max(0, Math.min(len, u));
  // binary search
  let lo = 0,
    hi = closed ? n : n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= u) lo = m;
    else hi = m;
  }
  const a = pts[lo],
    b = pts[hi % n];
  const seg = cum[hi] - cum[lo] || 1;
  const t = Math.max(0, Math.min(1, (u - cum[lo]) / seg));
  let tx = b[0] - a[0],
    tz = b[1] - a[1];
  const tl = Math.hypot(tx, tz) || 1;
  return { x: a[0] + (b[0] - a[0]) * t, y: a[2] + (b[2] - a[2]) * t, z: a[1] + (b[1] - a[1]) * t, tx: tx / tl, tz: tz / tl, ty: (b[2] - a[2]) / tl, f: t < 0.5 ? a[3] : b[3], k: path.kap[lo] * (1 - t) + path.kap[hi % n] * t };
}
// the two ends of an open line, with outward tangents
export function endInfo(L, end) {
  const p = L.path;
  if (!p) return null;
  const n = p.pts.length;
  const i = end ? n - 1 : 0,
    j = end ? Math.max(0, n - 5) : Math.min(n - 1, 4);
  const a = p.pts[i],
    b = p.pts[j];
  const tx = a[0] - b[0],
    tz = a[1] - b[1],
    l = Math.hypot(tx, tz) || 1;
  return { x: a[0], z: a[1], y: a[2], tx: tx / l, tz: tz / l };
}
const RG = 8;
function buildRailGrid(s) {
  const g = new Map();
  for (const L of s.lines) {
    if (!L.path) continue;
    for (const p of L.path.pts) {
      const k = Math.floor(p[0] / RG) * 4096 + Math.floor(p[1] / RG);
      let c = g.get(k);
      if (!c) g.set(k, (c = []));
      c.push(p);
    }
  }
  s.railGrid = g;
}
function refreshStations(s) {
  buildRailGrid(s);
  for (const st of s.stations) {
    st.served = false;
    st.lines = [];
  }
  for (const L of s.lines)
    for (const sp of L.stops || []) {
      const st = s.stations[sp.st];
      st.served = true;
      if (!st.lines.includes(L.id)) st.lines.push(L.id);
    }
  for (const st of s.stations) {
    st.stage = stageOf(st.g);
    st.tower = st.id === 0 || st.stage >= 2 || SPECIAL.has(STATIONS[st.id].type);
  }
}
const lineTypes = (s, L, except = -1) => new Set(L.stops.filter((sp) => sp.st !== except).map((sp) => STATIONS[sp.st].type));
function reachTypes(s, st) {
  const out = new Set();
  for (const li of st.lines) for (const t of lineTypes(s, s.lines[li], st.id)) out.add(t);
  out.delete(STATIONS[st.id].type);
  return [...out];
}
export const connectedCount = (s) => s.stations.filter((st) => st.served).length;

// ── drawing ──
// Where can a stroke start? A line end, or (with a free line) any station.
export function pickStart(s, x, z, r = 7) {
  let best = null,
    bd = r;
  s.lines.forEach((L, li) => {
    if (!L.path || L.closed) return;
    for (const end of [0, 1]) {
      const e = endInfo(L, end);
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bd) (bd = d), (best = { kind: 'end', li, end });
    }
  });
  if (best) return best;
  const free = s.lines.findIndex((L) => !L.pieces.length);
  if (free < 0) return null;
  bd = Math.max(r, 9);
  for (const st of STATIONS) {
    const d = Math.hypot(st.x - x, st.z - z);
    if (d < bd) (bd = d), (best = { kind: 'station', li: free, st: st.id });
  }
  return best;
}
const clampB = (p) => [Math.max(BOUNDS.x0 + 14, Math.min(BOUNDS.x1 - 14, p[0])), Math.max(BOUNDS.z0 + 14, Math.min(BOUNDS.z1 - 14, p[1]))];
// raw finger points (world x,z) → a smooth railway plan: pts [x,z,y,flag], danger per point,
// stations it threads, whether it closes the loop, and whether the rail budget cut it short.
export function planStroke(s, ref, raw) {
  const L = s.lines[ref.li];
  if (!L) return null;
  let a,
    tan = null,
    y0;
  if (ref.kind === 'end') {
    const e = endInfo(L, ref.end);
    if (!e) return null;
    a = [e.x, e.z];
    tan = [e.tx, e.tz];
    y0 = e.y;
  } else {
    const st = STATIONS[ref.st];
    a = [st.x, st.z];
    y0 = st.y;
  }
  const LEAD = 5;
  let mid = [];
  let lastP = a;
  for (const p0 of raw) {
    const p = clampB(p0);
    if (dist(p, a) < (tan ? LEAD + 1.5 : 2.5)) continue;
    if (dist(p, lastP) < 0.6) continue;
    mid.push(p);
    lastP = p;
  }
  if (!mid.length) return null;
  // closing the loop: finishing near the line's other end
  let closes = false,
    tail = [];
  if (ref.kind === 'end' && L.path && L.path.len > 26) {
    const o = endInfo(L, 1 - ref.end);
    const lastRaw = clampB(raw[raw.length - 1]);
    if (Math.hypot(lastRaw[0] - o.x, lastRaw[1] - o.z) < 11) {
      closes = true;
      const cut = mid.findIndex((p) => Math.hypot(p[0] - o.x, p[1] - o.z) < LEAD + 6);
      if (cut >= 0) mid = mid.slice(0, cut);
      tail = [
        [o.x + o.tx * LEAD, o.z + o.tz * LEAD],
        [o.x, o.z],
      ];
    }
  }
  if (!closes) {
    const last = mid[mid.length - 1];
    let radius = 10;
    for (const st of STATIONS) {
      if (Math.hypot(a[0] - st.x, a[1] - st.z) < 3.6) continue;
      const d = Math.hypot(last[0] - st.x, last[1] - st.z);
      if (d <= radius) {
        mid[mid.length - 1] = [st.x, st.z];
        radius = d;
      }
    }
  }
  const head = tan ? [a, [a[0] + tan[0] * LEAD, a[1] + tan[1] * LEAD]] : [a];
  let pts = [...head, ...mid, ...tail];
  if (polyLen(pts) < 4) return null;
  pts = resample(pts, 2);
  const fixMask = (pp) => {
    const n = pp.length,
      cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + dist(pp[i - 1], pp[i]));
    const tot = cum[n - 1];
    return pp.map((_, i) => i === 0 || i === n - 1 || (tan && cum[i] <= LEAD + 0.01) || (closes && tot - cum[i] <= LEAD + 0.01));
  };
  smooth(pts, fixMask(pts), 5);
  pts = resample(pts, 1);
  let fx = fixMask(pts);
  smooth(pts, fx, 18);
  // thread nearby stations: pull the line through their platforms
  const startSt = ref.kind === 'station' ? ref.st : -1;
  const hits = [];
  for (const st of STATIONS) {
    if (st.id === startSt) continue;
    let bd = 1e9,
      bi = -1;
    for (let i = 0; i < pts.length; i++) {
      const d = Math.hypot(pts[i][0] - st.x, pts[i][1] - st.z);
      if (d < bd) (bd = d), (bi = i);
    }
    const isEnd = bi >= pts.length - 3 && !closes;
    if (bd > (isEnd ? 10 : 6.5) || fx[bi]) continue;
    const dx = st.x - pts[bi][0],
      dz = st.z - pts[bi][1];
    const W = isEnd ? 12 : 16;
    for (let j = Math.max(1, bi - W); j < Math.min(pts.length, bi + W + 1); j++) {
      if (fx[j]) continue;
      const w = (1 + Math.cos((Math.PI * (j - bi)) / (W + 1))) / 2;
      pts[j] = [pts[j][0] + dx * w, pts[j][1] + dz * w];
    }
    pts[bi] = [st.x, st.z];
    fx[bi] = true;
    hits.push(st.id);
  }
  if (hits.length) {
    smooth(pts, fx, 3);
    pts = resample(pts, 1);
    fx = fixMask(pts);
    for (const id of hits) {
      const st = STATIONS[id];
      let bd = 1e9,
        bi = -1;
      pts.forEach((p, i) => {
        const d = Math.hypot(p[0] - st.x, p[1] - st.z);
        if (d < bd) (bd = d), (bi = i);
      });
      if (bd < 2) {
        pts[bi] = [st.x, st.z];
        fx[bi] = true;
      }
    }
    smooth(pts, fx, 2);
  }
  // rail budget
  let len = 0,
    cut = false,
    keep = pts.length;
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i]);
    if (len + l > s.track) {
      keep = i;
      cut = true;
      break;
    }
    len += l;
  }
  if (cut) {
    pts = pts.slice(0, keep);
    closes = false;
  }
  if (pts.length < 3) return { pts: [], len: 0, cut: true, closes: false, hits: [], danger: [], ok: false };
  const { ys, fl } = heights(pts, y0, closes ? endInfo(L, 1 - ref.end).y : null);
  const out = pts.map((p, i) => [p[0], p[1], ys[i], fl[i]]);
  const kap = curvature(pts);
  // the joint with the existing line counts too: fold in the end of the old path
  const danger = Array.from(kap, (k) => dangerOf(s, k));
  const stHits = stationStops(out).map(stop => stop.st).filter(id =>
    Math.hypot(a[0] - STATIONS[id].x, a[1] - STATIONS[id].z) >= 3.6);
  return { pts: out, len, cut, closes, hits: stHits, danger, ok: len >= 4, ref };
}
function heights(pts, y0, y1) {
  const n = pts.length;
  const g = pts.map(([x, z]) => height(x, z));
  const tgt = g.map((h) => (h < WATER_Y + 0.4 ? WATER_Y + 1.8 : h));
  let y = tgt.slice();
  const R = 13;
  for (let pass = 0; pass < 2; pass++) {
    const pre = [0];
    for (let i = 0; i < n; i++) pre.push(pre[i] + y[i]);
    const ny = y.slice();
    for (let i = 0; i < n; i++) {
      const lo = Math.max(0, i - R),
        hi = Math.min(n - 1, i + R);
      ny[i] = (pre[hi + 1] - pre[lo]) / (hi - lo + 1);
    }
    y = ny;
  }
  // pin stations to platform height
  for (const st of STATIONS) {
    if (Math.abs(st.x - pts[0][0]) > n + 20 && Math.abs(st.x - pts[n - 1][0]) > n + 20) continue;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(pts[i][0] - st.x, pts[i][1] - st.z);
      if (d < 14) {
        const w = 1 - sstep(5, 14, d);
        y[i] = y[i] + (st.y - y[i]) * w;
      }
    }
  }
  // blend into the joints
  for (let i = 0; i < Math.min(n, 10); i++) y[i] = y0 + (y[i] - y0) * (i / 10);
  if (y1 != null) for (let i = 0; i < Math.min(n, 10); i++) y[n - 1 - i] = y1 + (y[n - 1 - i] - y1) * (i / 10);
  for (let i = 0; i < n; i++) if (g[i] < WATER_Y + 0.3) y[i] = Math.max(y[i], WATER_Y + 1.3);
  // never sink below the ground except through real hills (those become tunnels)
  const lift = () => {
    for (let i = 0; i < n; i++) if (g[i] > y[i] && g[i] - y[i] < 2.6) y[i] = g[i] + 0.04;
  };
  lift();
  for (let pass = 0; pass < 3; pass++) {
    const ny = y.slice();
    for (let i = 2; i < n - 2; i++) ny[i] = (y[i - 2] + y[i - 1] * 2 + y[i] * 2 + y[i + 1] * 2 + y[i + 2]) / 8;
    y = ny;
    lift();
  }
  y[0] = y0;
  if (y1 != null) y[n - 1] = y1;
  const fl = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (g[i] > y[i] + 0.45) fl[i] = 2;
    else if (g[i] < y[i] - 0.75 || g[i] < WATER_Y + 0.15) fl[i] = 1;
  }
  // tunnels shorter than 5 m are just cuttings
  for (let i = 0; i < n; ) {
    if (fl[i] !== 2) {
      i++;
      continue;
    }
    let j = i;
    while (j < n && fl[j] === 2) j++;
    if (j - i < 5) for (let k = i; k < j; k++) fl[k] = 0;
    i = j;
  }
  return { ys: y, fl };
}
export function commitStroke(s, plan) {
  if (!plan || !plan.ok) return null;
  const ref = plan.ref,
    L = s.lines[ref.li];
  const cost = Math.ceil(plan.len);
  if (cost > s.track + 0.5) return null;
  s.track = Math.max(0, s.track - cost);
  const pc = { id: s.nextId++, cost, pts: plan.pts.map((p) => p.slice()), len: plan.len };
  if (ref.kind === 'station') {
    L.pieces = [pc];
    L.closed = false;
    L.train = null;
    rebuildLine(s, L, true);
  } else if (ref.end === 1) {
    L.pieces.push(pc);
    if (plan.closes) L.closed = true;
    rebuildLine(s, L);
  } else {
    pc.pts.reverse();
    L.pieces.unshift(pc);
    if (plan.closes) L.closed = true;
    // the path grew at its start: keep the train where it was
    rebuildLine(s, L);
  }
  s.stats.built += cost;
  refreshStations(s);
  if (s.tut === 0 && !s.stations[0].served) s.tut = 1;
  remapBlocks(s, L);
  s.ev.push({ type: 'build', li: ref.li, id: pc.id, len: cost, closes: plan.closes, hits: plan.hits.length, flip: ref.kind === 'end' && ref.end === 0 });
  return pc;
}
// erase a piece: an open line loses that piece and everything on the shorter side;
// a loop just opens up there. Rails come back in full.
export function erasePlan(s, id) {
  for (const L of s.lines) {
    const i = L.pieces.findIndex(p => p.id === id);
    if (i < 0) continue;
    const from = L.closed || i >= (L.pieces.length - 1) / 2 ? i : 0;
    const end = L.closed || from === 0 ? i + 1 : L.pieces.length;
    const gone = L.pieces.slice(from, end);
    return { L, from, end, gone, back: gone.reduce((sum, pc) => sum + pc.cost, 0) };
  }
  return null;
}
export function erasePiece(s, id) {
  const plan = erasePlan(s, id);
  if (!plan) return 0;
  const { L, from, end, gone, back } = plan;
  if (L.closed) {
    L.pieces = [...L.pieces.slice(end), ...L.pieces.slice(0, from)];
    L.closed = false;
  } else L.pieces.splice(from, end - from);
  s.track += back;
  rebuildLine(s, L);
  refreshStations(s);
  if (!s.tut && !s.stats.delivered && L.train && !L.stops.some(stop => STATIONS[stop.st].type === 'farm')) {
    L.train.pax = L.train.pax.filter(p => p !== 'farm');
  }
  restoreStarterPassengers(s);
  remapBlocks(s, L);
  s.ev.push({ type: 'erase', li: L.id, ids: gone.map(p => p.id), back });
  return back;
}
export function pieceAt(s, x, z, r = 2.6) {
  let best = null,
    bd = r * r;
  for (const L of s.lines)
    for (const pc of L.pieces)
      for (const p of pc.pts) {
        const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
        if (d < bd) (bd = d), (best = { li: L.id, id: pc.id });
      }
  return best;
}
function remapBlocks(s, L) {
  for (const h of s.herds)
    if (h.li === L.id && h.state === 'block') {
      if (!L.path) {
        leaveHerd(h);
        continue;
      }
      h.u = projectU(L.path, h.x, h.z);
      const p = samplePath(L.path, h.u);
      if (Math.hypot(p.x - h.x, p.z - h.z) > 3) leaveHerd(h);
    }
  s.rocks = s.rocks.filter((r) => {
    if (r.li !== L.id) return true;
    if (!L.path) return false;
    r.u = projectU(L.path, r.x, r.z);
    const p = samplePath(L.path, r.u);
    return Math.hypot(p.x - r.x, p.z - r.z) < 3;
  });
}

// ── player taps ──
export function tapTrain(s, li) {
  const L = s.lines[li];
  if (!L || !L.train) return false;
  const tr = L.train;
  if (tr.state === 'derail') return false;
  tr.boost = CFG.BOOST_T;
  s.ev.push({ type: 'toot', li });
  return true;
}
function leaveHerd(h) {
  h.state = 'leave';
  h.li = -1;
  // back the way they came (never across the line)
  if (h.ox != null) {
    h.tx = h.ox;
    h.tz = h.oz;
    h.hx = h.ox;
    h.hz = h.oz;
  } else {
    const a = Math.atan2(h.z - h.hz, h.x - h.hx);
    h.tx = h.hx + Math.cos(a) * 6;
    h.tz = h.hz + Math.sin(a) * 6;
  }
  h.t = 0;
}
export function tapHerd(s, id) {
  const h = s.herds[id];
  if (!h || (h.state !== 'block' && h.state !== 'walk')) return false;
  s.ev.push({ type: 'shoo', id, x: h.x, z: h.z });
  leaveHerd(h);
  return true;
}
export function tapRock(s, id) {
  const r = s.rocks.find((r) => r.id === id);
  if (!r) return false;
  r.hp--;
  s.ev.push({ type: 'rockHit', id, x: r.x, y: r.y, z: r.z, hp: r.hp });
  if (r.hp <= 0) {
    s.rocks = s.rocks.filter((o) => o !== r);
    s.coins += 3;
    s.stats.earned += 3;
    s.ev.push({ type: 'rockGone', id, x: r.x, y: r.y, z: r.z, coins: 3 });
  }
  return true;
}
export function buy(s, id) {
  const p = price(s, id);
  if (!(s.coins >= p)) return false;
  s.coins -= p;
  s.upg[id] = (s.upg[id] || 0) + 1;
  if (id === 'track') s.track += UPG[0].amount;
  if (id === 'line') {
    const li = s.lines.length;
    s.lines.push({ id: li, col: LINE_COLS[li], pieces: [], closed: false, train: null, path: null, stops: [] });
  }
  if (id === 'tank') for (const L of s.lines) if (L.train) L.train.water = tankOf(s);
  if (id === 'car') for (const L of s.lines) if (L.path) rebuildLine(s, L);
  s.ev.push({ type: 'buy', id, lvl: s.upg[id] });
  return true;
}

// ── the simulation ──
export function step(s, dt) {
  s.t += dt;
  for (const L of s.lines) if (L.train && L.path) runTrain(s, L, dt);
  spawn(s, dt);
  hazards(s, dt);
}
function spawn(s, dt) {
  const nServed = connectedCount(s);
  for (const st of s.stations) {
    if (!st.served) continue;
    if (s.tut === 0 && nServed <= 2) continue;
    if ((st.spawnT -= dt) > 0) continue;
    st.spawnT = (CFG.SPAWN / (1 + 0.3 * st.stage)) * (0.7 + 0.6 * s.R());
    const cap = 6 + 2 * st.stage;
    if (st.queue.length >= cap) continue;
    const types = reachTypes(s, st);
    if (!types.length) continue;
    const t = types[Math.floor(s.R() * types.length)];
    st.queue.push(t);
    s.ev.push({ type: 'spawn', st: st.id, dest: t });
  }
}
function aheadD(L, tr, ut) {
  let d = (ut - tr.u) * tr.dir;
  if (L.closed) d = ((d % L.path.len) + L.path.len) % L.path.len;
  return d;
}
function nextTarget(s, L, tr) {
  const P = L.path,
    Lt = Math.min(trainLen(s), P.len);
  let best = { d: 1e9, kind: 'none' };
  const lo = tr.dir > 0 ? Lt : 0,
    hi = tr.dir > 0 ? P.len : P.len - Lt;
  for (const sp of L.stops) {
    if (sp.st === tr.justLeft && tr.since < 10) continue;
    let ut = sp.u + (tr.dir * Lt) / 2;
    if (!L.closed) ut = Math.max(lo, Math.min(hi, ut));
    const d = aheadD(L, tr, ut);
    if (!L.closed && d < -0.01) continue;
    if (d >= -0.01 && d < best.d) best = { d: Math.max(0, d), kind: 'stop', st: sp.st };
  }
  if (!L.closed) {
    const d = (tr.dir > 0 ? P.len : 0) - tr.u;
    const dd = d * tr.dir;
    if (dd < best.d - 0.05) best = { d: Math.max(0, dd), kind: 'end' };
  }
  const block = (u) => {
    const ut = u - tr.dir * 11;
    let d = aheadD(L, tr, ut);
    if (!L.closed && d < 0) {
      // the block is behind the stopping point but still in front of the train's nose
      const raw = (u - tr.u) * tr.dir;
      if (raw > 0) d = 0;
      else return;
    }
    if (L.closed && d > P.len - 12) d = 0;
    if (d < best.d) best = { d, kind: 'block' };
  };
  for (const h of s.herds) if (h.li === L.id && h.state === 'block') block(h.u);
  for (const r of s.rocks) if (r.li === L.id) block(r.u);
  return best;
}
function runTrain(s, L, dt) {
  const tr = L.train,
    P = L.path;
  tr.boost = Math.max(0, tr.boost - dt);
  if (tr.state === 'derail') {
    if ((tr.t -= dt) <= 0) {
      tr.state = 'run';
      tr.v = 0;
      s.ev.push({ type: 'rerail', li: L.id });
    }
    return;
  }
  if (tr.state === 'dwell') {
    if ((tr.t -= dt) <= 0) {
      const atEnd = !L.closed && (tr.dir > 0 ? P.len - tr.u < 0.3 : tr.u < 0.3);
      tr.state = atEnd ? 'turn' : 'run';
      tr.t = 0.75;
      tr.since = 0;
      if (tr.state === 'turn') s.ev.push({ type: 'turn', li: L.id });
      else s.ev.push({ type: 'depart', li: L.id });
    }
    return;
  }
  if (tr.state === 'turn') {
    if ((tr.t -= dt) <= 0) {
      const Lt = Math.min(trainLen(s), P.len);
      tr.dir = -tr.dir;
      tr.u = Math.max(0, Math.min(P.len, tr.u + tr.dir * Lt));
      tr.state = 'run';
      tr.since = 0;
      // a new trip starts at the terminus
      tr.visited = tr.justLeft >= 0 ? [tr.justLeft] : [];
      tr.combo = Math.max(1, tr.visited.length);
    }
    return;
  }
  let vT = baseSpeed(s) * (tr.boost > 0 ? CFG.BOOST : 1);
  if (tr.water <= 0) vT = Math.min(vT, CFG.DRY);
  const tg = nextTarget(s, L, tr);
  const vLim = Math.sqrt(2 * CFG.DEC * Math.max(0, tg.d - 0.02));
  let want = Math.min(vT, vLim);
  // the driver eases off for curves ahead — unless you are boosting (full steam!)
  if (tr.boost <= 0) {
    for (let a = 0; a <= 32; a += a < 10 ? 1 : 2) {
      if (!L.closed && (tr.u + tr.dir * a < 0 || tr.u + tr.dir * a > P.len)) break;
      const k = samplePath(P, tr.u + tr.dir * a).k;
      if (k < 0.01) continue;
      const vs = vSafe(s, k) * 0.9;
      want = Math.min(want, Math.sqrt(vs * vs + 2 * CFG.DEC * a));
    }
  }
  tr.v = want > tr.v ? Math.min(want, tr.v + CFG.ACC * dt) : Math.max(want, tr.v - CFG.DEC * 2 * dt);
  let mv = tr.v * dt;
  if (mv > tg.d) mv = tg.d;
  tr.u += tr.dir * mv;
  if (L.closed) tr.u = ((tr.u % P.len) + P.len) % P.len;
  else tr.u = Math.max(0, Math.min(P.len, tr.u));
  tr.since += mv;
  tr.roll += mv;
  tr.water -= mv;
  if (tr.water <= 0 && !tr.dry) {
    tr.dry = true;
    s.ev.push({ type: 'dry', li: L.id });
  }
  // curves: too fast and the little train tips over
  const here = samplePath(P, tr.u);
  if (tr.v > 3 && tr.v > vSafe(s, here.k) * 1.06) {
    derail(s, L, here);
    return;
  }
  if (tg.d - mv < 0.03 && tr.v < 1.2) {
    if (tg.kind === 'stop') serve(s, L, tr, tg.st);
    else if (tg.kind === 'end') {
      tr.state = 'turn';
      tr.t = 0.75;
      tr.v = 0;
      tr.justLeft = -1;
      s.ev.push({ type: 'turn', li: L.id });
    } else if (tg.kind === 'block') tr.v = 0;
  }
}
function derail(s, L, here) {
  const tr = L.train;
  s.ev.push({ type: 'derail', li: L.id, x: here.x, y: here.y, z: here.z, lost: tr.pax.length, lostTypes: tr.pax.slice(), combo: tr.combo });
  tr.combo = 1;
  tr.streak = 0;
  tr.visited = [];
  tr.state = 'derail';
  tr.t = 3.4;
  tr.v = 0;
  tr.boost = 0;
  s.stats.derails++;
}
function serve(s, L, tr, sid) {
  const st = s.stations[sid],
    def = STATIONS[sid];
  tr.state = 'dwell';
  tr.v = 0;
  tr.justLeft = sid;
  // combo: stations visited this trip
  const nStops = L.stops.length;
  let lap = false;
  if (L.closed) {
    if (tr.visited.length >= nStops && nStops >= 2 && tr.visited[0] === sid) {
      lap = true;
      tr.visited = [sid];
    } else if (!tr.visited.includes(sid)) tr.visited.push(sid);
    // a loop keeps counting every station until it derails (up to two laps' worth)
    tr.streak = (tr.streak || 0) + 1;
    tr.combo = Math.max(1, Math.min(nStops + 3, 8, tr.streak));
  } else {
    if (!tr.visited.includes(sid)) tr.visited.push(sid);
    tr.combo = Math.max(1, tr.visited.length);
  }
  // drop off
  const off = tr.pax.filter((p) => p === def.type);
  tr.pax = tr.pax.filter((p) => p !== def.type);
  let coins = 0;
  if (off.length) {
    coins = Math.round(off.length * CFG.FARE * tr.combo);
    s.coins += coins;
    s.stats.earned += coins;
    s.stats.delivered += off.length;
    s.best = Math.max(s.best, tr.combo);
    grow(s, st, off.length);
    if (s.tut === 0) s.tut = 1;
  }
  // board
  const types = lineTypes(s, L, sid);
  const room = capacity(s) - tr.pax.length;
  let on = 0;
  if (room > 0) {
    const keep = [];
    for (const q of st.queue) {
      if (on < room && types.has(q)) {
        tr.pax.push(q);
        on++;
      } else keep.push(q);
    }
    st.queue = keep;
    if (on) grow(s, st, on * 0.5);
  }
  let refill = false;
  if (st.tower && tr.water < tankOf(s) - 1) {
    refill = tr.water < tankOf(s) * 0.5;
    tr.water = tankOf(s);
    tr.dry = false;
  }
  let lapCoins = 0;
  if (lap) {
    lapCoins = tr.combo * CFG.LAP;
    s.coins += lapCoins;
    s.stats.earned += lapCoins;
    s.stats.laps++;
  }
  tr.t = 0.9 + 0.16 * (off.length + on);
  s.ev.push({ type: 'arrive', li: L.id, st: sid, off: off.length, on, coins, combo: tr.combo, lap, lapCoins, refill, offTypes: off });
}
function grow(s, st, k) {
  const before = st.stage;
  st.g += k;
  st.stage = stageOf(st.g);
  if (st.stage > before) {
    st.tower = st.id === 0 || st.stage >= 2 || SPECIAL.has(STATIONS[st.id].type);
    s.ev.push({ type: 'stage', st: st.id, stage: st.stage });
  }
}

// ── hazards: cows wander onto the rails, rocks fall in the hills ──
function hazardPoint(s, pred) {
  const cands = [];
  for (const L of s.lines) {
    if (!L.path) continue;
    const { pts, cum } = L.path;
    for (let i = 0; i < pts.length; i += 3) {
      const p = pts[i];
      if (p[3] !== 0) continue;
      if (STATIONS.some((st) => Math.hypot(st.x - p[0], st.z - p[1]) < 16)) continue;
      if (!pred(p, L)) continue;
      cands.push({ li: L.id, u: cum[i], x: p[0], y: p[2], z: p[1] });
    }
  }
  if (!cands.length) return null;
  return cands[Math.floor(s.R() * cands.length)];
}
function closestRail(s, x, z, r = 24) {
  const g = s.railGrid;
  if (!g) return null;
  let best = null,
    bd = r * r;
  const cx = Math.floor(x / RG),
    cz = Math.floor(z / RG),
    n = Math.ceil(r / RG);
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const c = g.get((cx + i) * 4096 + cz + j);
      if (!c) continue;
      for (const p of c) {
        const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
        if (d < bd) (bd = d), (best = p);
      }
    }
  return best;
}
export const nearRails = (s, x, z, r) => !!closestRail(s, x, z, r);
function crosses(s, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  for (let k = 4; k < d; k += 4) if (nearRails(s, ax + ((bx - ax) * k) / d, az + ((bz - az) * k) / d, 4)) return true;
  return false;
}
function hazards(s, dt) {
  const on = s.t > CFG.HAZARD_AT && s.stats.delivered >= 8;
  for (const h of s.herds) {
    h.t += dt;
    const dx = h.tx - h.x,
      dz = h.tz - h.z,
      d = Math.hypot(dx, dz);
    const sp = h.state === 'leave' ? 3.2 : h.state === 'walk' ? 2.2 : 0.6;
    if (d > 0.3) {
      const m = Math.min(d, sp * dt);
      const nx = h.x + (dx / d) * m,
        nz = h.z + (dz / d) * m;
      if (h.state !== 'walk' && h.state !== 'block' && nearRails(s, nx, nz, 11) && !nearRails(s, h.x, h.z, 10.5)) {
        // the rails are in the way: stop at the edge and settle on this side
        h.tx = h.x;
        h.tz = h.z;
        if (h.state === 'leave') {
          h.state = 'graze';
          h.hx = h.x;
          h.hz = h.z;
        }
        h.t = 8;
      } else {
        h.x = nx;
        h.z = nz;
      }
    }
    if (h.state === 'graze' && nearRails(s, h.x, h.z, 12) && h.t < 8) h.t = 9; // pick a new spot off the line now
    if (h.state === 'graze' && (d < 0.5 || h.t > 9)) {
      h.t = 0;
      // wander round the pasture, but keep off the rails unless the herd is sent there
      for (let k = 0; k < 6; k++) {
        const tx = h.hx + (s.R() - 0.5) * 40,
          tz = h.hz + (s.R() - 0.5) * 40;
        if (!nearRails(s, tx, tz, 20) && !crosses(s, h.x, h.z, tx, tz)) {
          h.tx = tx;
          h.tz = tz;
          break;
        }
      }
      if (nearRails(s, h.hx, h.hz, 18)) {
        // the pasture got a railway through it: move the herd's home off the line
        const p = closestRail(s, h.hx, h.hz, 18);
        const dx = h.hx - p[0],
          dz = h.hz - p[1],
          l = Math.hypot(dx, dz) || 1;
        h.hx = p[0] + (dx / l) * 26;
        h.hz = p[1] + (dz / l) * 26;
      }
      if (nearRails(s, h.x, h.z, 14)) {
        // standing by the line: amble away from it
        const p = closestRail(s, h.x, h.z, 14);
        if (p) {
          const dx = h.x - p[0],
            dz = h.z - p[1],
            l = Math.hypot(dx, dz) || 1;
          h.tx = h.x + (dx / l) * 20;
          h.tz = h.z + (dz / l) * 20;
        }
      }
    } else if (h.state === 'walk' && d < 0.4) {
      h.state = 'block';
      h.t = 0;
      s.ev.push({ type: 'cows', id: h.id, li: h.li, x: h.x, z: h.z });
    } else if (h.state === 'block' && h.t > 22) leaveHerd(h);
    else if (h.state === 'leave' && d < 0.6) {
      h.state = 'graze';
      h.t = 0;
    }
  }
  if (!on) return;
  if ((s.herdT -= dt) <= 0) {
    s.herdT = 45 + s.R() * 35;
    if (!s.herds.some((h) => h.state === 'block' || h.state === 'walk')) {
      const free = s.herds.filter((h) => h.state === 'graze');
      const p = hazardPoint(s, (q) => {
        const b = biome(q[0], q[1]);
        return (b === 'meadow' || b === 'forest' || b === 'shore') && free.some((h) => Math.hypot(h.hx - q[0], h.hz - q[1]) < 90);
      });
      if (p) {
        let h = null,
          bd = 1e9;
        for (const c of free) {
          const d = Math.hypot(c.hx - p.x, c.hz - p.z);
          if (d < bd) (bd = d), (h = c);
        }
        // the herd strolls in from the side, close to the rails already
        const L = s.lines[p.li];
        const sp = samplePath(L.path, p.u);
        // stroll in from the side the herd lives on
        const side = (h.hx - p.x) * -sp.tz + (h.hz - p.z) * sp.tx > 0 ? 1 : -1;
        h.x = p.x - sp.tz * 13 * side;
        h.z = p.z + sp.tx * 13 * side;
        h.ox = h.x;
        h.oz = h.z;
        h.tx = p.x;
        h.tz = p.z;
        h.state = 'walk';
        h.li = p.li;
        h.u = p.u;
        h.t = 0;
        s.ev.push({ type: 'cowsComing', id: h.id, x: p.x, z: p.z });
      }
    }
  }
  if ((s.rockT -= dt) <= 0) {
    s.rockT = 55 + s.R() * 40;
    if (s.rocks.length < 2) {
      const p = hazardPoint(s, (q) => {
        const b = biome(q[0], q[1]);
        return b === 'hills' || b === 'snow';
      });
      if (p) {
        const r = { id: s.nextRock++, li: p.li, u: p.u, x: p.x, y: p.y, z: p.z, hp: 3 };
        s.rocks.push(r);
        s.ev.push({ type: 'rockfall', id: r.id, x: r.x, y: r.y, z: r.z });
      }
    }
  }
}
