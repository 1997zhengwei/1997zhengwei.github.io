// 鸽子邮差 — the rules (pure, node-runnable). One continuous flight, no timer.
// Input each step: { sx, sy, hold, tap } — sx steer (-1..1, + = right), sy pitch (+ = finger pulled
// down = dive, - = pulled up = climb), hold = finger on the screen, tap = a quick touch (perch / flap).
// Release the finger and the pigeon flaps gently back up to its cruising height.
import { HOUSES, SLOTS, TARGETS, STREETS, DISTRICTS, PILES, LINES, CATS, UPDRAFTS, LANES, PERCHES, SOLIDS, START, TUTOR, BOUNDS, BALLOONS, RINGS, FEATHERS, BELL_ZONE, balloonPos, groundH, isWater, WATER_Y, roofAt, housesNear, lineDist, districtAt, clamp, TAU } from './world.mjs';
export * from './world.mjs';

export const CAPS = [3, 4, 5, 6, 8, 10, 12];
export const UPGRADES = [
  { id: 'bag', name: '大邮包', costs: [50, 140, 300, 560, 900, 1400], info: (L) => `带信 ${CAPS[L]}${CAPS[L + 1] ? '→' + CAPS[L + 1] : ''}` },
  { id: 'wing', name: '壮翅膀', costs: [90, 220, 460, 820, 1300], info: () => '背得重 照样高' },
  { id: 'stam', name: '好体力', costs: [70, 190, 420, 760], info: () => '爬升更久' },
  { id: 'speed', name: '快翅膀', costs: [110, 280, 560, 980], info: () => '飞得更快' },
];
export const COSMETICS = [
  { id: 'hat:none', slot: 'hat', name: '不戴', cost: 0 },
  { id: 'hat:beret', slot: 'hat', name: '贝雷帽', cost: 120 },
  { id: 'hat:straw', slot: 'hat', name: '小草帽', cost: 160 },
  { id: 'hat:knit', slot: 'hat', name: '毛线帽', cost: 220 },
  { id: 'hat:flower', slot: 'hat', name: '花环', cost: 260 },
  { id: 'hat:cap', slot: 'hat', name: '邮差帽', cost: 320 },
  { id: 'hat:top', slot: 'hat', name: '小礼帽', cost: 420 },
  { id: 'hat:crown', slot: 'hat', name: '小王冠', cost: 0, gift: true },
  { id: 'scarf:none', slot: 'scarf', name: '不戴', cost: 0 },
  { id: 'scarf:red', slot: 'scarf', name: '红围巾', cost: 100 },
  { id: 'scarf:stripe', slot: 'scarf', name: '条纹围巾', cost: 180 },
  { id: 'scarf:bow', slot: 'scarf', name: '黄领结', cost: 240 },
  { id: 'scarf:green', slot: 'scarf', name: '绿围巾', cost: 300 },
  { id: 'bag:satchel', slot: 'bag', name: '牛皮邮包', cost: 0 },
  { id: 'bag:red', slot: 'bag', name: '红邮包', cost: 150 },
  { id: 'bag:blue', slot: 'bag', name: '帆布包', cost: 230 },
  { id: 'bag:basket', slot: 'bag', name: '小竹篮', cost: 340 },
  { id: 'trail:mist', slot: 'trail', name: '晴风白雾', cost: 0 },
  { id: 'trail:sakura', slot: 'trail', name: '樱花尾迹', cost: 280, featherAt: 3 },
  { id: 'trail:star', slot: 'trail', name: '星光尾迹', cost: 420, featherAt: 8 },
  { id: 'trail:rainbow', slot: 'trail', name: '彩虹羽尾', cost: 0, gift: true, featherAt: 15 },
];
// what the residents hand you when a whole street comes alive
export const GIFTS = ['scarf:red', 'hat:beret', 'bag:red', 'hat:straw', 'scarf:stripe', 'hat:flower', 'bag:blue', 'hat:knit', 'scarf:bow', 'hat:top', 'bag:basket', 'scarf:green', 'hat:cap', 'hat:crown'];
export const BUDDY_AT = [2, 4, 6, 9, 12]; // alive streets → pigeon friends
export const CHAIN_T = 9;
const TARGET_SET = new Set(TARGETS);

export function newSave() {
  return { coins: 0, del: [], alive: [], feathers: [], up: { bag: 0, wing: 0, stam: 0, speed: 0 }, own: ['hat:none', 'scarf:none', 'bag:satchel', 'trail:mist'], wear: { hat: 'none', scarf: 'none', bag: 'satchel', trail: 'mist' }, unlocked: 1, mood: 'day', stats: { del: 0, best: 0, drops: 0, catches: 0, rep: 0, rings: 0, bells: 0 }, t: 0, tut: 0 };
}
export const capOf = (s) => CAPS[s.up.bag] || 4;
export const stamMax = (s) => 100 + s.up.stam * 35;
export const buddyCount = (alive) => BUDDY_AT.filter((n) => alive >= n).length;

export function create(sv = newSave()) {
  const s = {
    t: sv.t || 0,
    p: { x: START.x, y: START.y, z: START.z, yaw: START.yaw, pitch: 0, v: 0, turn: 0, vy: 0, vx: 0, vz: 0, flap: 0 },
    perch: PERCHES.find((q) => q.kind === 'pile' && q.pile === 0),
    land: null,
    stam: 0,
    letters: [],
    coins: sv.coins || 0,
    chain: 0,
    chainT: 0,
    del: new Set(sv.del || []),
    alive: new Set(sv.alive || []),
    feathers: new Set(sv.feathers || []),
    ringCD: new Float32Array(RINGS.length),
    ringChain: 0,
    ringChainT: 0,
    bellCD: 0,
    waterSkimCD: 0,
    unlocked: sv.unlocked || 1,
    up: { bag: 0, wing: 0, stam: 0, speed: 0, ...(sv.up || {}) },
    stats: { del: 0, best: 0, drops: 0, catches: 0, rep: 0, rings: 0, bells: 0, ...(sv.stats || {}) },
    drops: [],
    cats: CATS.map((c) => ({ id: c.id, st: 'sit', t: 0, cd: 0, x: c.x, y: c.y, z: c.z, tx: 0, ty: 0, tz: 0 })),
    crow: { st: 'off', t: 0, cd: 25, x: 0, y: 0, z: 0, yaw: 0 },
    buddies: [],
    hitCD: 0,
    bonkCD: 0,
    loadT: 0,
    lineNear: new Map(),
    skimCD: new Map(),
    lane: null,
    draft: 0,
    zone: 0,
    windT: 0,
    emptyT: 0,
    ev: [],
  };
  s.stam = stamMax(s);
  // the tutorial letter is already in your beak
  if (!sv.tut && !s.del.has(TUTOR)) {
    s.letters.push({ h: TUTOR, rep: false });
    s.noLoad = true; // the first letter only, until it's delivered
  }
  syncBuddies(s);
  return s;
}
export function toSave(s, sv) {
  return { ...sv, coins: s.coins, del: [...s.del], alive: [...s.alive], feathers: [...s.feathers], up: { ...s.up }, unlocked: s.unlocked, stats: { ...s.stats }, t: s.t };
}
function syncBuddies(s) {
  const n = buddyCount(s.alive.size);
  while (s.buddies.length < n) {
    const i = s.buddies.length;
    s.buddies.push({ i, st: 'form', x: s.p.x, y: s.p.y + 3, z: s.p.z, yaw: s.p.yaw, h: -1, rep: false, t: 0, cd: 0, coat: i });
  }
}
// formation slot i (a V behind you)
function slot(s, i) {
  const side = i % 2 ? -1 : 1,
    row = Math.floor(i / 2) + 1;
  const f = [Math.sin(s.p.yaw), Math.cos(s.p.yaw)],
    r = [-Math.cos(s.p.yaw), Math.sin(s.p.yaw)];
  // a tight V that stays inside a portrait screen: wingmen beside you, the rest above and behind
  const back = [-0.2, 1.0, 2.0][row - 1],
    lat = side * [1.55, 2.1, 1.0][row - 1],
    up = [0.35, 1.2, 2.0][row - 1];
  return { x: s.p.x - f[0] * back + r[0] * lat, y: s.p.y + up, z: s.p.z - f[1] * back + r[1] * lat };
}

// which letter the kiosk hands out next: the first unfinished street of its district first
export function needsTutorialCopy(s) {
  return !!s.noLoad && !s.letters.length && !s.drops.length;
}
function canLoad(s, pile) {
  return !s.noLoad || (pile === 0 && needsTutorialCopy(s));
}
function nextLetter(s, pileIdx) {
  if (s.noLoad) return { h: TUTOR, rep: false };
  const d = PILES[pileIdx].d;
  const carried = new Set(s.letters.map((l) => l.h));
  for (const b of s.buddies) if (b.h >= 0) carried.add(b.h);
  for (const q of s.drops) carried.add(q.h);
  const sts = STREETS.filter((st) => st.d === d);
  for (const st of sts) {
    if (s.alive.has(st.id)) continue;
    const hs = st.targets.filter((id) => !s.del.has(id) && !carried.has(id));
    if (hs.length) return { h: hs[0], rep: false };
  }
  // district finished: neighbours keep writing (coins only)
  if (sts.every((st) => s.alive.has(st.id))) {
    const pool = sts.flatMap((st) => st.targets).filter((id) => !carried.has(id));
    if (pool.length) {
      // keep a trip in one street: start near the last one handed out
      const last = s.letters.length ? SLOTS[s.letters[s.letters.length - 1].h] : null;
      pool.sort((a, b) => (last ? dist2(SLOTS[a], last) - dist2(SLOTS[b], last) : (Math.sin(a * 12.9 + s.t) > Math.sin(b * 12.9 + s.t) ? 1 : -1)));
      return { h: pool[last ? 0 : Math.floor((Math.sin(s.t * 3.1) * 0.5 + 0.5) * Math.min(4, pool.length))], rep: true };
    }
  }
  return null;
}
const dist2 = (a, b) => (a.win.x - b.win.x) ** 2 + (a.win.z - b.win.z) ** 2;
const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function deliver(s, H, rep, buddy = false) {
  if (!rep) s.del.add(H.id);
  s.chain = s.chainT > 0 ? Math.min(9, s.chain + 1) : 1;
  s.chainT = CHAIN_T;
  const got = (rep ? 6 : 10) * s.chain;
  s.coins += got;
  s.stats.del++;
  if (rep) s.stats.rep++;
  s.stats.best = Math.max(s.stats.best, s.chain);
  s.noLoad = false;
  s.ev.push({ k: 'deliver', h: H.id, house: H.house, chain: s.chain, got, rep, buddy, x: H.win.x, y: H.win.y, z: H.win.z });
  if (rep) return;
  const st = STREETS[H.st];
  if (!s.alive.has(st.id) && st.targets.every((id) => s.del.has(id))) {
    s.alive.add(st.id);
    s.coins += 120;
    const before = s.buddies.length;
    syncBuddies(s);
    s.ev.push({ k: 'alive', st: st.id, n: s.alive.size, bonus: 120, buddy: s.buddies.length > before });
    const D = DISTRICTS[st.d];
    const all = STREETS.filter((q) => q.d === D.id).every((q) => s.alive.has(q.id));
    if (all) {
      if (s.unlocked === D.id + 1 && s.unlocked < DISTRICTS.length) {
        s.unlocked++;
        s.ev.push({ k: 'unlock', d: s.unlocked - 1 });
      } else if (s.alive.size === STREETS.length) s.ev.push({ k: 'city' });
    }
  }
}
function dropLetters(s, n, why) {
  const out = [];
  for (let i = 0; i < n && s.letters.length; i++) {
    const l = s.letters.pop();
    const a = Math.random() * TAU;
    s.drops.push({ ...l, x: s.p.x, y: s.p.y + 0.3, z: s.p.z, vx: Math.cos(a) * 3 + s.p.vx * 0.3, vz: Math.sin(a) * 3 + s.p.vz * 0.3, vy: 2 + Math.random() * 2, t0: s.t, ph: Math.random() * 6 });
    out.push(l.h);
  }
  s.stats.drops += out.length;
  return out.length;
}
function hit(s, kind, frac = 0.3) {
  if (s.hitCD > 0) return;
  s.hitCD = 1.1;
  const n = s.letters.length ? Math.max(1, Math.round(s.letters.length * frac)) : 0;
  dropLetters(s, n, kind);
  s.p.v *= 0.72;
  s.p.pitch = Math.min(s.p.pitch, -0.12);
  s.ev.push({ k: 'hit', kind, n, x: s.p.x, y: s.p.y, z: s.p.z });
}

function findPerch(s, ahead = 15) {
  const P = s.p;
  const f = [Math.sin(P.yaw), Math.cos(P.yaw)];
  let best = null,
    bd = 1e9;
  for (const q of PERCHES) {
    const dx = q.x - P.x,
      dz = q.z - P.z;
    if (Math.abs(dx) > ahead + 2 || Math.abs(dz) > ahead + 2) continue;
    const d = Math.hypot(dx, q.y - P.y, dz);
    const fw = (dx * f[0] + dz * f[1]) / (Math.hypot(dx, dz) || 1);
    const ok = d < 6 || (d < ahead && fw > 0.35);
    // kiosks are the most useful perch: prefer them, then sills you carry a letter for
    let score = d - (q.kind === 'pile' ? 8 : q.kind === 'sill' && s.letters.some((l) => l.h === q.house) ? 6 : 0) - fw * 3;
    if (q.kind === 'pile' && q.d >= s.unlocked) continue;
    if (ok && score < bd) (bd = score), (best = q);
  }
  // Moving hot-air balloon crowns (sky perch!)
  for (const b of BALLOONS) {
    if (b.d >= s.unlocked) continue;
    const bp = balloonPos(b, s.t);
    const q = { kind: 'balloon', balloon: b.id, d: b.d, x: bp.x, y: bp.y + 4.9, z: bp.z, yaw: bp.yaw };
    const dx = q.x - P.x, dz = q.z - P.z;
    const d = Math.hypot(dx, q.y - P.y, dz);
    const fw = (dx * f[0] + dz * f[1]) / (Math.hypot(dx, dz) || 1);
    const ok = d < 8.5 || (d < ahead + 4 && fw > 0.25);
    const score = d - 7 - fw * 3;
    if (ok && score < bd) (bd = score), (best = q);
  }
  return best;
}

export function step(s, dt, inp = {}) {
  dt = Math.min(dt, 0.05);
  s.t += dt;
  const P = s.p;
  const sx = clamp(inp.sx || 0, -1, 1),
    sy = clamp(inp.sy || 0, -1, 1);
  s.hitCD = Math.max(0, s.hitCD - dt);
  s.bonkCD = Math.max(0, s.bonkCD - dt);
  const cap = capOf(s),
    SM = stamMax(s);
  const load = s.letters.length;
  const wingK = 1 - s.up.wing * 0.09;
  const heavy = clamp(load * 0.07 * wingK, 0, 0.85);
  // chain fades if you dawdle (no round timer — just the combo)
  if (s.chainT > 0 && (s.chainT -= dt) <= 0) {
    if (s.chain >= 2) s.ev.push({ k: 'chainEnd', chain: s.chain });
    s.chain = 0;
  }
  // ── perched ──
  if (s.perch) {
    const q = s.perch;
    if (q.kind === 'balloon') {
      const bp = balloonPos(BALLOONS[q.balloon], s.t);
      q.x = bp.x; q.y = bp.y + 4.9; q.z = bp.z;
    }
    P.x = q.x;
    P.y = q.y;
    P.z = q.z;
    P.v = 0;
    P.pitch = 0;
    P.turn = 0;
    P.vx = P.vy = P.vz = 0;
    s.stam = Math.min(SM, s.stam + dt * 60);
    if (q.kind === 'pile' && canLoad(s, q.pile)) {
      if (load < cap) {
        if ((s.loadT -= dt) <= 0) {
          const l = nextLetter(s, q.pile);
          if (l) {
            s.letters.push(l);
            s.loadT = 0.3;
            s.ev.push({ k: 'load', n: s.letters.length, cap, x: P.x, y: P.y, z: P.z });
            if (s.letters.length === cap) s.ev.push({ k: 'full' });
          } else if ((s.emptyT -= dt) <= 0) {
            s.emptyT = 4;
            s.ev.push({ k: 'empty', d: PILES[q.pile].d });
          }
        }
      }
    }
    if (inp.tap || inp.hold) {
      s.perch = null;
      P.v = 10.5;
      P.pitch = inp.hold && sy > 0.3 ? -0.35 : 0.18;
      if (inp.hold) P.yaw -= sx * 0.25;
      P.flap = 1;
      s.ev.push({ k: 'takeoff', x: P.x, y: P.y, z: P.z });
    } else {
      hazards(s, dt);
      updateDrops(s, dt);
      updateBuddies(s, dt);
      return;
    }
  }
  // ── landing glide onto a perch ──
  if (s.land) {
    const L = s.land;
    if (L.q.kind === 'balloon') {
      const bp = balloonPos(BALLOONS[L.q.balloon], s.t);
      L.q.x = bp.x; L.q.y = bp.y + 4.9; L.q.z = bp.z;
    }
    L.t += dt / L.dur;
    const u = Math.min(1, L.t),
      e = u * u * (3 - 2 * u);
    const nx = L.x0 + (L.q.x - L.x0) * e,
      nz = L.z0 + (L.q.z - L.z0) * e,
      ny = L.y0 + (L.q.y - L.y0) * e + Math.sin(u * Math.PI) * 1.2;
    P.vx = (nx - P.x) / dt;
    P.vz = (nz - P.z) / dt;
    P.vy = (ny - P.y) / dt;
    P.x = nx;
    P.y = ny;
    P.z = nz;
    let dy = (L.q.yaw ?? P.yaw) - P.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    P.yaw += dy * Math.min(1, dt * 5);
    P.pitch *= 0.9;
    P.turn *= 0.9;
    P.v = Math.max(3, P.v * (1 - dt * 2));
    if (u >= 1) {
      s.land = null;
      s.perch = L.q;
      s.loadT = 0.15;
      s.ev.push({ k: 'perch', kind: L.q.kind, x: P.x, y: P.y, z: P.z });
    }
    deliveries(s, dt);
    hazards(s, dt);
    updateDrops(s, dt);
    updateBuddies(s, dt);
    return;
  }
  // ── flying ──
  if (inp.tap) {
    const q = findPerch(s);
    if (q) {
      s.land = { q, t: 0, dur: clamp(d3(P, q) / 14, 0.35, 1.1), x0: P.x, y0: P.y, z0: P.z };
      s.ev.push({ k: 'landing', kind: q.kind });
      return;
    }
    if (s.stam > 8) {
      P.pitch = Math.min(0.6, P.pitch + 0.3);
      P.v += 1.5;
      s.stam -= 8;
      P.flap = 1;
      s.ev.push({ k: 'flap' });
    }
  }
  const g0 = isWater(P.x, P.z) ? WATER_Y : groundH(P.x, P.z);
  const ceil = Math.max(g0 + 7, g0 + 28 + s.up.wing * 1.2 - load * 1.8 * wingK);
  const home = Math.min(ceil - 1.5, g0 + 12.5);
  let tp;
  if (inp.hold) tp = sy > 0 ? -sy * 1.05 : -sy * 0.62 * (1 - heavy * 0.55);
  else tp = clamp((home - P.y) * 0.09, -0.22, 0.34 * (1 - heavy * 0.5));
  if (P.y > ceil) tp = Math.min(tp, -0.1 - (P.y - ceil) * 0.06);
  if (s.stam <= 0 && tp > 0) tp = -0.04;
  P.pitch += (tp - P.pitch) * Math.min(1, dt * (tp < P.pitch ? 4.2 : 2.8));
  // flapping costs stamina; gliding and diving give it back
  if (P.pitch > 0.08) s.stam = Math.max(0, s.stam - dt * (7 + P.pitch * 26) * (1 + heavy));
  else s.stam = Math.min(SM, s.stam + dt * (s.draft > 0 ? 30 : 7));
  P.flap = P.pitch > 0.05 || P.v < 11 ? Math.min(1, P.flap + dt * 4) : Math.max(0, P.flap - dt * 2);
  const cruise = 13 + s.up.speed * 1.15 - load * 0.22 * wingK;
  const k = P.v > cruise ? 0.42 : 1.7;
  P.v += (-16 * Math.sin(P.pitch) + (cruise - P.v) * k) * dt;
  P.v = clamp(P.v, 6, 36);
  const tr = (2.15 - heavy * 0.55) * (P.v > 20 ? 0.85 : 1);
  P.turn += (-sx * tr - P.turn) * Math.min(1, dt * 7);
  P.yaw += P.turn * dt;
  const ch = Math.cos(P.pitch);
  let wx = 0,
    wy = 0,
    wz = 0;
  // updrafts lift you (and refill stamina)
  s.draft = Math.max(0, s.draft - dt);
  for (const u of UPDRAFTS) {
    if (u.d >= s.unlocked) continue;
    const d = Math.hypot(P.x - u.x, P.z - u.z);
    if (d < u.r && P.y < u.top) {
      wy += 10 * (1 - d / u.r) + 4;
      if (s.draft <= 0) s.ev.push({ k: 'updraft', x: u.x, z: u.z });
      s.draft = 0.4;
    }
  }
  // wind lanes: a tailwind ribbon carries you along
  let inLane = null;
  for (const L of LANES) {
    if (L.d >= s.unlocked) continue;
    const ax = L.b.x - L.a.x,
      ay = L.b.y - L.a.y,
      az = L.b.z - L.a.z;
    const len = Math.hypot(ax, ay, az);
    const u = ((P.x - L.a.x) * ax + (P.y - L.a.y) * ay + (P.z - L.a.z) * az) / (len * len);
    if (u < -0.02 || u > 1.02) continue;
    const cx = L.a.x + ax * u,
      cy = L.a.y + ay * u,
      cz = L.a.z + az * u;
    const d = Math.hypot(P.x - cx, P.y - cy, P.z - cz);
    if (d < L.r) {
      // ride whichever way you were heading
      const dir = Math.sin(P.yaw) * ax + Math.cos(P.yaw) * az >= 0 ? 1 : -1;
      wx += (ax / len) * 17 * dir;
      wz += (az / len) * 17 * dir;
      wy += (cy - P.y) * 2;
      inLane = L.id;
      const want = Math.atan2(ax * dir, az * dir);
      let dy = want - P.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (Math.abs(sx) < 0.3) P.yaw += dy * Math.min(1, dt * 1.5);
    }
  }
  if (inLane && s.lane !== inLane) s.ev.push({ k: 'lane', id: inLane });
  s.lane = inLane;
  // locked districts blow you back; so does the edge of the world
  const dz0 = districtAt(P.x, P.z);
  if (dz0 >= s.unlocked) {
    const B = DISTRICTS[dz0].box;
    const cx = (B[0] + B[2]) / 2,
      cz = (B[1] + B[3]) / 2;
    const dx = P.x - cx,
      dzz = P.z - cz,
      l = Math.hypot(dx, dzz) || 1;
    wx += (dx / l) * 24;
    wz += (dzz / l) * 24;
    if ((s.windT -= dt) <= 0) {
      s.windT = 3;
      s.ev.push({ k: 'headwind', d: dz0 });
    }
  } else if (dz0 >= 0 && dz0 !== s.zone) {
    s.zone = dz0;
    s.ev.push({ k: 'zone', d: dz0 });
  }
  if (P.x < BOUNDS.x0 + 8) wx += 20;
  if (P.x > BOUNDS.x1 - 8) wx -= 20;
  if (P.z < BOUNDS.z0 + 8) wz += 20;
  if (P.z > BOUNDS.z1 - 8) wz -= 20;
  P.vx = Math.sin(P.yaw) * ch * P.v + wx;
  P.vz = Math.cos(P.yaw) * ch * P.v + wz;
  P.vy = Math.sin(P.pitch) * P.v + wy;
  P.x += P.vx * dt;
  P.y += P.vy * dt;
  P.z += P.vz * dt;
  if (P.y > 70) P.y = 70;
  // ground / water skim
  const g = isWater(P.x, P.z) ? WATER_Y : groundH(P.x, P.z);
  s.waterSkimCD = Math.max(0, s.waterSkimCD - dt);
  if (isWater(P.x, P.z) && P.y < WATER_Y + 2.4 && P.v > 12 && s.waterSkimCD <= 0) {
    s.waterSkimCD = 0.65;
    s.coins += 3;
    if (s.chain) s.chainT = Math.min(CHAIN_T, s.chainT + 1.2);
    s.ev.push({ k: 'waterSkim', x: P.x, z: P.z });
  }
  if (P.y < g + 0.75) {
    P.y = g + 0.75;
    P.pitch = Math.max(P.pitch, 0.14);
    if (isWater(P.x, P.z) && s.bonkCD <= 0) {
      s.bonkCD = 0.6;
      s.ev.push({ k: 'splash', x: P.x, z: P.z });
    }
  }
  // Sky Rings, Hidden Golden Feathers & Clock Tower Bell
  exploreCheck(s, dt);
  collide(s, dt);
  lines(s, dt);
  hazards(s, dt);
  // kiosks load letters as you fly through
  for (let i = 0; i < PILES.length; i++) {
    const p = PILES[i];
    if (p.d >= s.unlocked || !canLoad(s, i)) continue;
    const d = Math.hypot(P.x - p.x, (P.y - p.y) * 1.4, P.z - p.z);
    if (d < 7 && s.letters.length < cap) {
      if ((s.loadT -= dt) <= 0) {
        const l = nextLetter(s, i);
        if (l) {
          s.letters.push(l);
          s.loadT = 0.3;
          s.ev.push({ k: 'load', n: s.letters.length, cap, x: P.x, y: P.y, z: P.z });
          if (s.letters.length === cap) s.ev.push({ k: 'full' });
        } else if ((s.emptyT -= dt) <= 0) {
          s.emptyT = 4;
          s.ev.push({ k: 'empty', d: p.d });
        }
      }
    }
  }
  deliveries(s, dt);
  updateDrops(s, dt);
  updateBuddies(s, dt);
}

function exploreCheck(s, dt) {
  const P = s.p;
  if (s.ringChainT > 0 && (s.ringChainT -= dt) <= 0) s.ringChain = 0;
  s.bellCD = Math.max(0, s.bellCD - dt);
  // Golden Sky Rings
  for (let i = 0; i < RINGS.length; i++) {
    if (s.ringCD[i] > 0) {
      s.ringCD[i] = Math.max(0, s.ringCD[i] - dt);
      continue;
    }
    const R0 = RINGS[i];
    if (R0.d >= s.unlocked) continue;
    if (Math.abs(P.x - R0.x) > R0.r + 2 || Math.abs(P.z - R0.z) > R0.r + 2) continue;
    if (d3(P, R0) < R0.r + 0.85) {
      s.ringCD[i] = 28;
      s.ringChain = Math.min(8, s.ringChain + 1);
      s.ringChainT = 10;
      const got = 15 + (s.ringChain - 1) * 5;
      s.coins += got;
      s.stam = stamMax(s);
      P.v = Math.min(35, Math.max(P.v + 7.5, 22));
      if (s.chain) s.chainT = Math.min(CHAIN_T, s.chainT + 2.5);
      s.stats.rings = (s.stats.rings || 0) + 1;
      s.ev.push({ k: 'ring', id: i, chain: s.ringChain, got, x: R0.x, y: R0.y, z: R0.z });
    }
  }
  // Hidden Golden Feathers
  for (let i = 0; i < FEATHERS.length; i++) {
    if (s.feathers.has(i)) continue;
    const F = FEATHERS[i];
    if (F.d >= s.unlocked) continue;
    if (Math.abs(P.x - F.x) > 4.5 || Math.abs(P.z - F.z) > 4.5) continue;
    if (d3(P, F) < 3.4) {
      s.feathers.add(i);
      s.coins += 50;
      const n = s.feathers.size;
      const unlockTrail = n === 3 ? 'trail:sakura' : n === 8 ? 'trail:star' : n === 15 ? 'trail:rainbow' : null;
      s.ev.push({ k: 'feather', id: i, n, total: FEATHERS.length, tip: F.tip, unlockTrail, x: F.x, y: F.y, z: F.z });
    }
  }
  // Clock Tower Bell Chime!
  if (s.unlocked > 2 && s.bellCD <= 0) {
    const db = d3(P, BELL_ZONE);
    if (db < BELL_ZONE.r) {
      s.bellCD = 16;
      s.coins += 35;
      s.stam = stamMax(s);
      P.vy = Math.max(P.vy, 9);
      P.v = Math.min(32, Math.max(P.v + 5, 20));
      s.stats.bells = (s.stats.bells || 0) + 1;
      s.ev.push({ k: 'bell', x: BELL_ZONE.x, y: BELL_ZONE.y, z: BELL_ZONE.z });
    }
  }
}

function deliveries(s, dt) {
  const P = s.p;
  if ((s.delT = (s.delT || 0) - dt) > 0) return;
  for (let i = s.letters.length - 1; i >= 0; i--) {
    const l = s.letters[i];
    const H = SLOTS[l.h];
    if (Math.abs(P.x - H.win.x) > 6 || Math.abs(P.z - H.win.z) > 6) continue;
    if (d3(P, H.win) < 4.6) {
      s.letters.splice(i, 1);
      deliver(s, H, l.rep);
      s.delT = 0.12;
      break; // one per step: the chimes ripple
    }
  }
}

function collide(s, dt) {
  const P = s.p;
  const boxes = housesNear(P.x, P.z);
  for (const H of boxes) {
    const b = H.b,
      m = 0.45;
    if (P.x < b[0] - m || P.x > b[2] + m || P.z < b[1] - m || P.z > b[3] + m) continue;
    const top = roofAt(H, P.x, P.z) + 0.45;
    if (P.y >= top) {
      // skimming a roof fast is worth a little bonus
      if (P.y - top < 1.6 && P.v > 15.5 && !(s.skimCD.get(H.id) > s.t)) {
        s.skimCD.set(H.id, s.t + 4);
        s.coins += 2;
        s.chainT = Math.max(s.chainT, s.chain ? Math.min(CHAIN_T, s.chainT + 1) : 0);
        s.ev.push({ k: 'skim', x: P.x, y: P.y, z: P.z });
      }
      continue;
    }
    if (P.y < H.base + H.h - 1.4) {
      wall(s, b, m, H.base + H.h);
    } else {
      // on the roof slope: slide up and over
      P.y = top;
      P.pitch = Math.max(P.pitch, 0.06);
    }
  }
  for (const S of SOLIDS) {
    const b = S.b,
      m = 0.45;
    if (P.x < b[0] - m || P.x > b[2] + m || P.z < b[1] - m || P.z > b[3] + m) continue;
    if (P.y >= S.top + 0.5) continue;
    if (P.y > S.top - 1.4) {
      P.y = S.top + 0.5;
      P.pitch = Math.max(P.pitch, 0.04);
    } else wall(s, b, m, S.top);
  }
}
function wall(s, b, m, top) {
  const P = s.p;
  const pen = [P.x - (b[0] - m), b[2] + m - P.x, P.z - (b[1] - m), b[3] + m - P.z];
  const i = pen.indexOf(Math.min(...pen));
  if (i === 0) P.x = b[0] - m;
  else if (i === 1) P.x = b[2] + m;
  else if (i === 2) P.z = b[1] - m;
  else P.z = b[3] + m;
  // slide along the wall
  let fx = Math.sin(P.yaw),
    fz = Math.cos(P.yaw);
  if (i < 2) fx *= 0.15;
  else fz *= 0.15;
  if (Math.hypot(fx, fz) < 0.2) {
    if (i < 2) fz = P.z > (b[1] + b[3]) / 2 ? 1 : -1;
    else fx = P.x > (b[0] + b[2]) / 2 ? 1 : -1;
  }
  P.yaw = Math.atan2(fx, fz);
  // a little hop helps you over low walls
  if (top - P.y < 2.2) P.pitch = Math.max(P.pitch, 0.3);
  if (s.bonkCD <= 0) {
    s.bonkCD = 0.7;
    const fast = P.v > 19;
    P.v *= 0.78;
    let n = 0;
    if (fast && s.letters.length && s.hitCD <= 0) {
      s.hitCD = 0.8;
      n = dropLetters(s, 1, 'bonk');
    }
    s.ev.push({ k: 'bonk', n, x: P.x, y: P.y, z: P.z });
  }
}

function lines(s, dt) {
  const P = s.p;
  for (const L of LINES) {
    if (Math.abs(P.x - L.cx) > L.len / 2 + 4 || Math.abs(P.z - L.cz) > L.len / 2 + 4) {
      if (s.lineNear.has(L.id)) s.lineNear.delete(L.id);
      continue;
    }
    const d = lineDist(L, P.x, P.y, P.z);
    if (d < 0.8) {
      if (s.hitCD <= 0) hit(s, L.kind, L.kind === 'net' ? 0.4 : 0.3);
      s.lineNear.set(L.id, -1);
    } else if (d < 3.2) {
      const m = s.lineNear.get(L.id);
      if (m === undefined) s.lineNear.set(L.id, d);
      else if (m >= 0) s.lineNear.set(L.id, Math.min(m, d));
    } else if (s.lineNear.has(L.id)) {
      const m = s.lineNear.get(L.id);
      s.lineNear.delete(L.id);
      if (m >= 0 && m < 2.1 && P.v > 11) {
        s.coins += 5;
        if (s.chain) s.chainT = Math.min(CHAIN_T, s.chainT + 1.5);
        s.ev.push({ k: 'nearmiss', x: P.x, y: P.y, z: P.z });
      }
    }
  }
}

function hazards(s, dt) {
  const P = s.p;
  // cats
  for (const c of s.cats) {
    const C = CATS[c.id];
    c.cd = Math.max(0, c.cd - dt);
    if (C.d >= s.unlocked) continue;
    const dx = P.x - C.x,
      dz = P.z - C.z,
      dh = Math.hypot(dx, dz);
    if (c.st === 'sit') {
      const close = s.perch ? dh < 9 && Math.abs(P.y - C.y) < 5 : dh < 7.5 && P.y > C.y - 3.5 && P.y < C.y + 3;
      if (close && c.cd <= 0) {
        c.st = 'crouch';
        c.t = 0.75;
        s.ev.push({ k: 'catWarn', id: c.id, x: C.x, y: C.y, z: C.z });
      }
    } else if (c.st === 'crouch') {
      c.t -= dt;
      if (dh > 12) {
        c.st = 'sit';
        c.cd = 2;
      } else if (c.t <= 0) {
        c.st = 'pounce';
        c.t = 0;
        c.sx = C.x;
        c.sy = C.y;
        c.sz = C.z;
        // leap at where you will be
        c.tx = P.x + P.vx * 0.3;
        c.ty = P.y + P.vy * 0.3;
        c.tz = P.z + P.vz * 0.3;
        const l = Math.hypot(c.tx - C.x, c.tz - C.z);
        if (l > 8) {
          c.tx = C.x + ((c.tx - C.x) / l) * 8;
          c.tz = C.z + ((c.tz - C.z) / l) * 8;
        }
        s.ev.push({ k: 'pounce', id: c.id, x: C.x, y: C.y, z: C.z });
      }
    } else if (c.st === 'pounce') {
      c.t += dt / 0.45;
      const u = Math.min(1, c.t);
      c.x = c.sx + (c.tx - c.sx) * u;
      c.z = c.sz + (c.tz - c.sz) * u;
      c.y = c.sy + (c.ty - c.sy) * u + Math.sin(u * Math.PI) * 1.6;
      if (Math.hypot(P.x - c.x, P.y - c.y, P.z - c.z) < 1.9 && s.hitCD <= 0) {
        if (s.perch) {
          s.perch = null;
          P.v = 9;
          P.pitch = 0.4;
          P.flap = 1;
        }
        hit(s, 'cat', 0.35);
        c.caught = true;
      }
      if (u >= 1) {
        c.st = 'back';
        c.t = 0;
      }
    } else if (c.st === 'back') {
      c.t += dt / 0.9;
      const u = Math.min(1, c.t);
      c.x = c.tx + (C.x - c.tx) * u;
      c.z = c.tz + (C.z - c.tz) * u;
      c.y = c.ty + (C.y - c.ty) * u + Math.sin(u * Math.PI) * 2;
      if (u >= 1) {
        c.st = 'sit';
        c.cd = 6;
        c.x = C.x;
        c.y = C.y;
        c.z = C.z;
        c.caught = false;
      }
    }
  }
  // the crow goes after heavy loads outside the old town
  const W = s.crow;
  W.cd = Math.max(0, W.cd - dt);
  const zd = districtAt(P.x, P.z);
  if (W.st === 'off') {
    if (W.cd <= 0 && s.letters.length >= 5 && zd >= 1 && !s.perch) {
      W.st = 'chase';
      W.t = 0;
      const f = [Math.sin(P.yaw), Math.cos(P.yaw)];
      W.x = P.x - f[0] * 32;
      W.z = P.z - f[1] * 32;
      W.y = P.y + 7;
      s.ev.push({ k: 'crow', x: W.x, y: W.y, z: W.z });
    }
  } else if (W.st === 'chase') {
    W.t += dt;
    const dx = P.x - W.x,
      dy = P.y + 0.4 - W.y,
      dz = P.z - W.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const sp = 15.2 + Math.min(3, W.t * 0.15);
    W.x += (dx / d) * sp * dt;
    W.y += (dy / d) * sp * dt;
    W.z += (dz / d) * sp * dt;
    W.yaw = Math.atan2(dx, dz);
    if (d < 1.8 && !s.perch) {
      const n = Math.min(2, s.letters.length);
      for (let i = 0; i < n; i++) s.letters.pop();
      s.stats.drops += n;
      s.ev.push({ k: 'snatch', n, x: P.x, y: P.y, z: P.z });
      W.st = 'leave';
      W.t = 0;
    } else if (W.t > 14 || d > 75 || s.perch || s.letters.length === 0) {
      if (d > 30 && s.letters.length) {
        s.coins += 15;
        s.ev.push({ k: 'shook', x: P.x, y: P.y, z: P.z });
      }
      W.st = 'leave';
      W.t = 0;
    }
  } else if (W.st === 'leave') {
    W.t += dt;
    W.y += 8 * dt;
    W.x += Math.sin(W.yaw) * 14 * dt;
    W.z += Math.cos(W.yaw) * 14 * dt;
    if (W.t > 4) {
      W.st = 'off';
      W.cd = 28;
    }
  }
}

function updateDrops(s, dt) {
  const P = s.p;
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const q = s.drops[i];
    const age = s.t - q.t0;
    q.vy = Math.max(-1.7, q.vy - dt * 6);
    q.vx *= 1 - dt * 1.5;
    q.vz *= 1 - dt * 1.5;
    q.x += (q.vx + Math.sin(age * 3 + q.ph) * 1.4) * dt;
    q.z += (q.vz + Math.cos(age * 2.6 + q.ph) * 1.2) * dt;
    q.y += q.vy * dt;
    if (age > 0.45 && Math.hypot(P.x - q.x, P.y - q.y, P.z - q.z) < 2.9 && s.letters.length < capOf(s)) {
      s.drops.splice(i, 1);
      s.letters.push({ h: q.h, rep: q.rep });
      s.coins += 4;
      s.stats.catches++;
      s.ev.push({ k: 'catch', x: q.x, y: q.y, z: q.z });
      continue;
    }
    const g = isWater(q.x, q.z) ? WATER_Y : groundH(q.x, q.z);
    let floor = g;
    for (const H of housesNear(q.x, q.z)) if (q.x > H.b[0] && q.x < H.b[2] && q.z > H.b[1] && q.z < H.b[3]) floor = Math.max(floor, roofAt(H, q.x, q.z));
    if (q.y < floor + 0.15) {
      s.drops.splice(i, 1);
      s.ev.push({ k: 'lost', x: q.x, y: q.y, z: q.z });
    }
  }
}

function updateBuddies(s, dt) {
  const P = s.p;
  for (const b of s.buddies) {
    b.cd = Math.max(0, b.cd - dt);
    if (b.st === 'form') {
      const o = slot(s, b.i);
      const k = 1 - Math.exp(-dt * (s.perch ? 3 : 6));
      if (s.perch) {
        // perched with you: line up on the roof beside you
        o.x = P.x + Math.cos(P.yaw) * (b.i % 2 ? -1 : 1) * (1 + Math.floor(b.i / 2) * 0.9);
        o.z = P.z - Math.sin(P.yaw) * (b.i % 2 ? -1 : 1) * (1 + Math.floor(b.i / 2) * 0.9);
        o.y = P.y;
      }
      if (!s.perch) {
        // carried along with you, then eased into the slot (no lag at speed)
        b.x += P.vx * dt;
        b.y += P.vy * dt;
        b.z += P.vz * dt;
      }
      b.x += (o.x - b.x) * k;
      b.y += (o.y - b.y) * k;
      b.z += (o.z - b.z) * k;
      b.yaw = P.yaw;
      // peel off to deliver a letter whose window is close by
      if (b.cd <= 0 && !s.perch && !s.land) {
        let pick = -1,
          pd = 1e9;
        s.letters.forEach((l, i) => {
          if (s.buddies.some((o) => o.h === l.h)) return;
          const H = SLOTS[l.h];
          const d = d3(P, H.win);
          if (d < 16 && d > 5 && d < pd) (pd = d), (pick = i);
        });
        if (pick >= 0) {
          const l = s.letters.splice(pick, 1)[0];
          b.h = l.h;
          b.rep = l.rep;
          b.st = 'go';
          b.t = 0;
          s.ev.push({ k: 'buddyGo', i: b.i, h: l.h });
        }
      }
    } else if (b.st === 'go') {
      const H = SLOTS[b.h];
      b.t += dt;
      const dx = H.win.x - b.x,
        dy = H.win.y - b.y,
        dz = H.win.z - b.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const sp = 15;
      b.x += (dx / d) * Math.min(d, sp * dt);
      b.y += (dy / d) * Math.min(d, sp * dt);
      b.z += (dz / d) * Math.min(d, sp * dt);
      b.yaw = Math.atan2(dx, dz);
      if (d < 1.3 || b.t > 4) {
        if (!b.rep && s.del.has(b.h)) {
          /* already done */
        } else deliver(s, H, b.rep, true);
        b.h = -1;
        b.st = 'back';
        b.t = 0;
      }
    } else {
      const o = slot(s, b.i);
      const dx = o.x - b.x,
        dy = o.y - b.y,
        dz = o.z - b.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const sp = 26 + P.v;
      b.x += (dx / d) * Math.min(d, sp * dt);
      b.y += (dy / d) * Math.min(d, sp * dt);
      b.z += (dz / d) * Math.min(d, sp * dt);
      b.yaw = Math.atan2(dx, dz);
      if (d < 1.5) {
        b.st = 'form';
        b.cd = 2.5;
      }
    }
  }
}

// the current goal for the HUD: the first unfinished street you can reach
export function goal(s) {
  for (const st of STREETS) {
    if (st.d >= s.unlocked) break;
    if (s.alive.has(st.id)) continue;
    return { st: st.id, done: st.targets.filter((id) => s.del.has(id)).length, n: st.targets.length };
  }
  return null;
}
export function buy(s, id) {
  const u = UPGRADES.find((o) => o.id === id);
  const L = s.up[id] || 0;
  const c = u.costs[L];
  if (c == null || s.coins < c) return false;
  s.coins -= c;
  s.up[id] = L + 1;
  if (id === 'stam') s.stam = stamMax(s);
  return true;
}
export const nearestPile = (s) => {
  let best = null,
    bd = 1e9;
  PILES.forEach((p, i) => {
    if (p.d >= s.unlocked) return;
    const d = Math.hypot(p.x - s.p.x, p.z - s.p.z);
    if (d < bd) (bd = d), (best = { ...p, i, dist: d });
  });
  return best;
};
export const isTarget = (id) => TARGET_SET.has(id);

// dev helpers (used by ?dev in the browser and by tools)
export function devDeliver(s, id) {
  if (s.del.has(id)) return;
  deliver(s, SLOTS[id], false);
}
export function devGive(s, n = 1) {
  const pile = nearestPile(s);
  for (let i = 0; i < n && pile; i++) {
    const l = nextLetter(s, pile.i);
    if (l) s.letters.push(l);
  }
}
