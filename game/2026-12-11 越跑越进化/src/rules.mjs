// Rules of 越跑越进化: six racers in path space, parts that make you evolve mid-race
// (三轮车 → 卡丁车 → 越野车 → 跑车 → 火箭车), hard crashes that knock you back a tier,
// tier-gated shortcuts, drift-and-boost, jumps, hazards, payouts and the save.
// No DOM, no three.js: node runs it for the robot checks.
import { coursePosts, postExit } from './posts.mjs';
import { frameAt, sdiff, wrap, worldAt, DS } from './track.mjs';
import { COURSES, courseById, courseTrack, GRID, TIER_NAMES } from './courses.mjs';

export const TIERS = [
  { id: 'trike', name: TIER_NAMES[0], top: 12.5, acc: 1.5, turn: 2.6, half: 0.55, len: 0.8, need: 3, mass: 0.7 },
  { id: 'kart', name: TIER_NAMES[1], top: 16, acc: 1.75, turn: 3.0, half: 0.65, len: 0.9, need: 6, mass: 0.9 },
  { id: 'offroad', name: TIER_NAMES[2], top: 19, acc: 1.65, turn: 2.65, half: 0.8, len: 1.1, need: 9, mass: 1.3, offroad: true },
  { id: 'sports', name: TIER_NAMES[3], top: 22.5, acc: 1.85, turn: 2.8, half: 0.75, len: 1.25, need: 12, mass: 1.1 },
  { id: 'rocket', name: TIER_NAMES[4], top: 28.2, acc: 2.05, turn: 2.6, half: 0.8, len: 1.45, need: 99, mass: 1.4, fly: true }
];
export const MAX_TIER = 4;
const ASSIST = 1.1, G0 = 30, STEP = 1 / 120, SHOULDER = 3.2;
export const DRIFT_T = [0.5, 1.1, 1.8];
const BOOST_T = [0.55, 0.9, 1.3], BOOST_MUL = 1.35;
const PART_RESPAWN = 7, LOOSE_TTL = 9;

export const RIVALS = [
  { driver: 'dog', paint: 'sun', sticker: 'bolt', pace: 1.035, err: 0.07, greed: 0.86 },
  { driver: 'panda', paint: 'mint', sticker: 'star', pace: 1.015, err: 0.10, greed: 0.75 },
  { driver: 'bunny', paint: 'candy', sticker: 'heart', pace: 0.97, err: 0.18, greed: 0.65 },
  { driver: 'frog', paint: 'sky', sticker: 'none', pace: 0.955, err: 0.2, greed: 0.5 },
  { driver: 'penguin', paint: 'grape', sticker: 'flame', pace: 0.94, err: 0.22, greed: 0.45 }
];

// ---------- garage ----------
export const UPGRADES = [
  { id: 'start', name: '起步车型', icon: 'start', cost: [450, 1400] },
  { id: 'magnet', name: '零件磁铁', icon: 'magnet', cost: [120, 300, 600] },
  { id: 'shield', name: '防撞护盾', icon: 'shield', cost: [150, 350, 700] }
];
export const SLOTS = [{ id: 'paint', name: '涂装' }, { id: 'sticker', name: '贴纸' }, { id: 'driver', name: '车手' }];
export const ITEMS = [
  { id: 'red', slot: 'paint', name: '番茄红', price: 0 },
  { id: 'sky', slot: 'paint', name: '天空蓝', price: 80 },
  { id: 'mint', slot: 'paint', name: '薄荷绿', price: 120 },
  { id: 'sun', slot: 'paint', name: '柠檬黄', price: 150 },
  { id: 'grape', slot: 'paint', name: '葡萄紫', price: 220 },
  { id: 'candy', slot: 'paint', name: '糖果粉', price: 260 },
  { id: 'night', slot: 'paint', name: '黑金', price: 420 },
  { id: 'zebra', slot: 'paint', name: '斑马纹', price: 500 },
  { id: 'none', slot: 'sticker', name: '不贴', price: 0 },
  { id: 'star', slot: 'sticker', name: '星星', price: 60 },
  { id: 'heart', slot: 'sticker', name: '爱心', price: 80 },
  { id: 'bolt', slot: 'sticker', name: '闪电', price: 120 },
  { id: 'flame', slot: 'sticker', name: '火焰', price: 150 },
  { id: 'num', slot: 'sticker', name: '幸运7', price: 200 },
  { id: 'cat', slot: 'driver', name: '赤焰猫', price: 0 },
  { id: 'dog', slot: 'driver', name: '疾风犬', price: 160 },
  { id: 'panda', slot: 'driver', name: '墨熊', price: 260 },
  { id: 'bunny', slot: 'driver', name: '桃兔', price: 260 },
  { id: 'frog', slot: 'driver', name: '电光蛙', price: 320 },
  { id: 'penguin', slot: 'driver', name: '冰企鹅', price: 380 }
];
export function freshMeta() {
  return { coins: 0, total: 0, races: 0, stars: {}, best: {}, up: { start: 0, magnet: 0, shield: 0 }, owned: ['red', 'none', 'cat'], wear: { paint: 'red', sticker: 'none', driver: 'cat' }, seen: {}, last: 'town' };
}
export const SUITS = ['街头新秀','极速头盔','拉力风镜','飞翼王牌','金冠车王'];
export const TARGETS = [0,1,3,6,10];
export const rankOf = m => TARGETS.filter(n=>m.races>=n).length-1;
export const courseStars = (meta, id) => meta.stars[id] || [0, 0, 0];
export const starTotal = meta => COURSES.reduce((a, c) => a + courseStars(meta, c.id).reduce((x, y) => x + y, 0), 0);
export const unlocked = (meta, id) => { const i = COURSES.findIndex(c => c.id === id); return i <= 0 || courseStars(meta, COURSES[i - 1].id)[0] > 0; };
export function buyUpgrade(meta, id) {
  const u = UPGRADES.find(x => x.id === id), lv = meta.up[id], price = u?.cost[lv];
  if (price === undefined || meta.coins < price) return false;
  meta.coins -= price; meta.up[id]++; return true;
}
export function buyItem(meta, id) {
  const it = ITEMS.find(x => x.id === id);
  if (!it || meta.owned.includes(id) || meta.coins < it.price) return false;
  meta.coins -= it.price; meta.owned.push(id); meta.wear[it.slot] = id; return true;
}

// ---------- race ----------
function rng(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
export const pathOf = (r, c) => c.br >= 0 ? r.F.shortcut.F : r.F;
export const posOf = c => c.br >= 0 ? c.u : c.s;

function makeCar(id, look, tier, slot, F) {
  return {
    id, look, tier, parts: 0, s: wrap(GRID[slot][0], F.L), d: GRID[slot][1], br: -1, u: 0, psi: 0, v: 0, h: 0, vh: 0, air: false, ground: 0,
    lap: 0, drift: 0, hold: 0, dtime: 0, dtier: 0, boost: 0, boostMul: 1, spin: 0, fall: 0, scrape: 0, prog: 0, place: slot + 1, immune: 0,
    lastS: 0, wheel: 0, roll: 0, evo: 0, devo: 0, shield: 0, finished: false, finishT: 0,
    got: 0, evolves: 0, devolves: 0, crashes: 0, boosts: 0, jumps: 0, shortcuts: 0, nears: 0, style: 0, maxTier: tier, passes: 0
  };
}

export function createRace(courseId, meta = freshMeta(), seed = 1, opts = {}) {
  const def = courseById(courseId), F = courseTrack(def.id), rand = rng(seed);
  const startTier = Math.min(2, meta.up.start || 0);
  const player = makeCar(0, { ...meta.wear, rank:rankOf(meta) }, startTier, 3, F);
  player.isPlayer = true; player.shield = meta.up.shield || 0; player.magnet = meta.up.magnet || 0;
  const cars = [player];
  const taken = new Set([meta.wear.driver]);
  RIVALS.forEach((rv, i) => {
    const look = { driver: rv.driver, paint: rv.paint, sticker: rv.sticker };
    if (taken.has(look.driver)) look.driver = 'cat';
    taken.add(look.driver);
    // The two front runners keep up with the player’s permanent garage upgrades.
    const gridTier = opts.tutorial ? 0 : i === 0 ? startTier : i === 1 ? Math.min(1, startTier) : 0;
    const c = makeCar(i + 1, look, gridTier, [0, 1, 2, 4, 5][i], F);
    c.pace = def.ai * rv.pace * (opts.aiK || 1); c.magnet = 0;
    c.skill = { err: rv.err, greed: rv.greed, seed: rand() * 100, lane: [-0.7, 0.7, -0.3, 0.3, 0][i] };
    cars.push(c);
  });
  player.pace = 1;
  for (const c of cars) { c.lap = c.s > F.L / 2 ? -1 : 0; c.lastS = c.s; c.prog = c.lap * F.L + c.s; }
  const r = {
    contactTimes: new Float64Array(cars.length * cars.length).fill(-Infinity),
    def, F, posts: coursePosts(F, shortcutGaps(F)), cars, player, t: -3.2, laps: def.laps, rand, events: [], over: false, grav: F.gravity,
    parts: F.parts.map(p => ({ ...p, off: new Float32Array(6) })), loose: [],
    obst: F.obstacles.map(o => ({ ...o, down: 0 })),
    hz: F.hazards.map(h => ({ ...h, phase: 'idle', t: rand() * h.every, d0: 0, s0: h.s })),
    lastPlace: 4, finalLap: false, tutorial: !!opts.tutorial, holdAtGo: false
  };
  if (r.tutorial) for (let i = 0; i < 3; i++) r.loose.push({ br: -1, s: 16 + i * 6.5, d: 0, h: 0, kind: i, ttl: 1e9, on: true, tut: true });
  return r;
}
const emit = (r, type, data = {}) => r.events.push({ type, ...data });

function startBoost(c, secs, mul, r, kind = 'drift', tier = 0) {
  c.boost = Math.max(c.boost, secs); c.boostMul = Math.max(c.boost > secs ? c.boostMul : 1, mul);
  if (kind === 'drift') { c.boosts++; c.style += 8 * tier; }
  emit(r, 'boost', { car: c.id, tier, kind });
}

// Ground height under a car: wedges in front of jumps.
function rampH(list, s, L) {
  for (const g of list) { const x = L ? sdiff(s, g.s, L) : g.s - s; if (x > 0 && x < 5) return 1.1 * (1 - x / 5); }
  return 0;
}
function inGap(list, s, L) { for (const g of list) { const x = L ? sdiff(g.s, s, L) : s - g.s; if (x >= 0 && x < g.len) return g; } return null; }

export function shortcutGaps(F) {
  const sc = F.shortcut; if (!sc) return [];
  if (sc.gaps) return sc.gaps;
  const Lb = sc.F.L;
  sc.gaps = sc.kind === 'canyon' ? [{ s: Lb * 0.45, len: 11 }] : (sc.kind === 'lavafly' || sc.kind === 'starfly') ? [{ s: Lb * 0.28, len: 36 }] : [];
  return sc.gaps;
}

function hardCrash(r, c, cause) {
  if (c.immune > 0 || c.fall > 0 && cause !== 'fall') return false;
  c.immune = 1.8; c.drift = 0; c.dtier = 0; c.dtime = 0; c.boost = 0; c.crashes++;
  if (c.shield > 0 && cause !== 'fall') { c.shield--; c.spin = 0.35; c.v *= 0.7; emit(r, 'shield', { car: c.id, cause }); return true; }
  c.spin = 0.85; c.v *= 0.35;
  const lose = Math.min(3, c.parts + (c.tier > 0 ? 3 : 0));
  // Scatter a few parts just ahead so a quick driver can grab some back.
  if (cause !== 'fall') for (let i = 0; i < lose; i++) {
    const P = pathOf(r, c), half = P.w[0] / 2 - 1.5;
    r.loose.push({ br: c.br, s: posOf(c) + 7 + i * 4 + r.rand() * 3, d: Math.max(-half, Math.min(half, c.d + (r.rand() - 0.5) * 7)), h: 0, kind: Math.floor(r.rand() * 4), ttl: LOOSE_TTL, on: true });
  }
  if (c.tier > 0) { c.tier--; c.parts = 0; c.devolves++; c.devo = 1; emit(r, 'devolve', { car: c.id, tier: c.tier, cause }); }
  else { c.parts = 0; emit(r, 'crash', { car: c.id, cause }); }
  return true;
}
function lightBump(r, c, cause, k = 0.82) {
  if (c.bumpCool > 0) return;
  c.bumpCool = 0.4; c.v *= k; c.psi *= 0.6; emit(r, 'bump', { car: c.id, cause });
}

function physics(r, c, input, dt) {
  const T = TIERS[c.tier], main = c.br < 0, P = pathOf(r, c), L = main ? P.L : 0;
  const G = G0 * r.grav;
  const prev = posOf(c), oldD = c.d, oldYaw = c.psi;
  let pos = prev;
  const f = frameAt(P, pos), halfRoad = f.w / 2;
  const gaps = main ? r.F.gaps : shortcutGaps(r.F);
  c.immune = Math.max(0, c.immune - dt); c.bumpCool = Math.max(0, (c.bumpCool || 0) - dt);
  c.evo = Math.max(0, c.evo - dt); c.devo = Math.max(0, c.devo - dt);
  if (c.fall > 0) {
    c.fall -= dt; c.vh -= G * dt; c.h += c.vh * dt; c.v *= 1 - dt;
    if (c.fall <= 0) { // back on the road, centre lane, a bit further on
      if (c.br >= 0) { const sc = r.F.shortcut; c.br = -1; c.s = wrap(sc.b + 4, r.F.L); c.d = sc.dmB * 0.4; }
      else c.s = wrap(c.fallAt + 10, r.F.L);
      if (c.s < c.lastS - r.F.L / 2) c.lap++;
      c.lastS = c.s; c.d = c.br < 0 && Math.abs(c.d) > 3 ? 0 : c.d; c.psi = 0; c.h = 0; c.vh = 0; c.air = false; c.v = T.top * 0.45; c.spin = 0; c.immune = 1.2;
      emit(r, 'respawn', { car: c.id });
    }
    return;
  }
  const racing = r.t >= 0 && !c.finished;
  let u = racing && c.spin <= 0 ? Math.max(-1, Math.min(1, input.steer || 0)) : 0;
  const gas = c.finished ? true : input.gas !== false;
  // Surface under the wheels.
  let surf = null;
  const off = Math.abs(c.d) > halfRoad - 0.2;
  if (!c.air) {
    if (main) for (const z of r.F.zones) { const x = wrap(c.s - z.s, L); if (x < z.len && Math.abs(c.d - z.d) < z.w / 2) { surf = z.kind; break; } }
    if (!surf && off) surf = 'grass';
    if (!main && r.F.shortcut.kind === 'mud') surf = 'mudlane';
  }
  if (surf !== c.surf) { c.surf = surf; if (surf && racing) emit(r, 'surface', { car: c.id, kind: surf }); }
  if (surf === 'lava') { hardCrash(r, c, 'lava'); }
  // Speed.
  let top = T.top * (c.pace || 1) * (c.topK || 1);
  if (c.boost > 0) { top *= c.boostMul; c.boost -= dt; }
  if (c.spin > 0) { top *= 0.25; c.spin -= dt; }
  if (c.drift) top *= 0.97;
  const rough = T.offroad || c.tier >= 2;
  if (surf === 'grass') top *= rough ? 0.96 : 0.74;
  if (surf === 'mud') top *= rough ? 0.97 : 0.5;
  if (surf === 'sand') top *= rough ? 0.97 : 0.7;
  if (!gas) top *= 0.4;
  if (!racing) top = c.finished ? T.top * 0.55 : 0;
  const rate = c.v < top ? T.acc * (c.boost > 0 ? 2.4 : 1) : (gas ? 1.6 : 1.1);
  c.v += (top - c.v) * (1 - Math.exp(-rate * dt));
  if (!c.air && racing) c.v -= 6 * (P.ty[f.i] || 0) * dt; // uphill slows, downhill pulls
  c.v = Math.max(0, c.v);
  // Drift: steer hard at speed; the longer the slide, the hotter the sparks; let go = boost.
  if (!c.air && racing) {
    if (!c.drift) {
      if (Math.abs(u) > 0.55 && c.v > 0.55 * T.top && c.spin <= 0 && gas) { c.hold += dt; if (c.hold > 0.12) { c.drift = Math.sign(u); c.dtime = 0; c.dtier = 0; emit(r, 'drift', { car: c.id }); } }
      else c.hold = 0;
    } else {
      c.dtime += dt;
      const tier = c.dtime > DRIFT_T[2] ? 3 : c.dtime > DRIFT_T[1] ? 2 : c.dtime > DRIFT_T[0] ? 1 : 0;
      if (tier > c.dtier) { c.dtier = tier; emit(r, 'dtier', { car: c.id, tier }); }
      if (Math.abs(u) < 0.25 || u * c.drift < -0.3 || c.spin > 0 || !gas) {
        if (c.dtier && c.spin <= 0) startBoost(c, BOOST_T[c.dtier - 1], BOOST_MUL + (c.dtier - 1) * 0.04, r, 'drift', c.dtier);
        c.drift = 0; c.dtier = 0; c.hold = 0; c.dtime = 0;
      }
    }
  }
  // Heading relative to the path.
  const slick = surf === 'ice' ? (c.tier >= 2 ? 0.75 : 0.45) : 1;
  const grip = gas ? 1 : 1.18;
  const turn = (c.air ? u * T.turn * 0.3 : (c.drift ? T.turn * 1.22 * u + c.drift * 0.6 : T.turn * grip * u)) * slick;
  const speedFactor = Math.min(1, c.v / 6);
  const sdot = c.v * Math.cos(c.psi) / Math.max(0.4, 1 - f.k * c.d);
  const yawRate = turn * speedFactor - f.k * sdot - (c.air ? 0 : ASSIST * slick * c.psi * (Math.abs(u) < 0.1 ? 1 : 0.35));
  if (c.isPlayer && input.manual && racing && !c.air && c.spin <= 0) {
    // Steer relative to the lane throughout the stroke, including in a bend.
    const intent = Math.abs(u);
    const deep = Math.max(0, (intent - 0.55) / 0.45);
    const lateral = u * Math.min(9 + 7 * deep, c.v * (0.55 + 0.18 * deep));
    const targetYaw = Math.asin(lateral / Math.max(1, c.v));
    const align = 1 - Math.exp(-dt * (intent < 0.10 ? 12 : 8) * (surf === 'ice' ? 0.78 : 1));
    c.psi += (targetYaw - c.psi) * align;
    c.hardTurn = intent > 0.55 ? Math.min(0.35, (c.hardTurn || 0) + dt) : Math.max(0, (c.hardTurn || 0) - 2 * dt);
  } else {
    c.psi += yawRate * dt;
    c.hardTurn = 0;
  }
  if (surf === 'ice') { c.wob = (c.wob || 0) + dt; c.psi += Math.sin(c.wob * 6 + c.id * 2) * 0.5 * dt; }
  if (c.spin > 0) c.roll += dt * 13;
  c.psi = Math.max(-1, Math.min(1, c.psi));
  c.d += c.v * Math.sin(c.psi) * dt;
  pos += sdot * dt;
  if (racing) pos = traffic(r, c, P, f, prev, pos, dt);
  // Edges: main road has a shoulder, then a wall (or, in places, a drop); shortcuts have soft walls.
  const lim = main ? halfRoad + SHOULDER - T.half : halfRoad - T.half;
  if (Math.abs(c.d) > lim) {
    const side = Math.sign(c.d);
    const ledge = main && r.F.ledges.find(l => wrap(c.s - l.a, L) < wrap(l.b - l.a, L) && l.side === side);
    if (ledge && !c.air) {
      c.fall = 1.15; c.fallAt = c.s; c.vh = 2; c.drift = 0; c.boost = 0;
      emit(r, 'fall', { car: c.id }); hardCrash(r, c, 'fall');
      c.s = main ? wrap(pos, L) : c.s; if (!main) c.u = pos; return;
    }
    const normal = c.v * Math.abs(Math.sin(c.psi)) * (Math.sign(c.psi) === side ? 1 : 0);
    c.d = side * lim;
    const committed = !(c.isPlayer && input.manual) || c.hardTurn >= 0.14;
    if (main && committed && normal > 12 && !c.drift && c.v > 0.75 * T.top && !c.air) { hardCrash(r, c, 'wall'); c.psi = -side * 0.3; }
    else {
      if (Math.sign(c.psi) === side) c.psi *= -0.25;
      if (c.scrape <= 0 && c.v > 4) { c.v *= 0.93; c.scrape = 0.2; if (c.drift) c.dtime = Math.max(0, c.dtime - 0.25); emit(r, 'scrape', { car: c.id, side }); }
    }
  }
  c.scrape = Math.max(0, c.scrape - dt);
  // A closed barrier arrests forward motion. Slide along it at a bounded speed.
  const sc = main ? r.F.shortcut : null;
  if (sc && c.tier < sc.tier && c.h < 1.23) {
    const distance = sdiff(prev, sc.a + sc.gate, L);
    const span = sc.bw / 2 + 0.5 + T.half;
    if (!c.gateAssist && distance > 0 && distance < 6 && Math.abs(c.d - sc.dmA) < span) {
      c.gateAssist = true;
      emit(r, 'blocked', { car: c.id, need: sc.tier });
    }
    if (c.gateAssist && distance >= -3.5 && distance <= 8) {
      // Guide to the main-road side before reaching the upright, then keep that lane past it.
      const side = sc.sideA;
      const clear = sc.bw / 2 + 1.65 + Math.hypot(T.half, T.len);
      const exitD = sc.dmA - side * clear;
      const remaining = (oldD - exitD) * side;
      if (remaining > 0) {
        c.d = side * Math.min(side * c.d, side * oldD - Math.min(remaining, 5 * dt));
        c.v = Math.min(c.v, 7);
        if (distance < 4.2) pos = prev - Math.min(4.2 - distance, 5 * dt);
      } else {
        c.d = side * Math.min(side * c.d, side * exitD);
      }
      if (c.psi * side > 0) c.psi *= Math.exp(-6 * dt);
    } else c.gateAssist = false;
  } else c.gateAssist = false;
  // Retain a safe forward position on contact instead of jumping to the far side of a post.
  const exit = postExit(r.posts, P, pos, c, T, lim);
  if (exit !== null && c.gateAssist && pos < prev) {
    // Clear the nose from the gatepost before sliding across its face.
    c.d = oldD;
    c.psi = oldYaw;
  } else if (exit !== null && r.t >= 0) {
    pos = prev;
    c.psi = oldYaw;
    const slip = Math.min(Math.abs(exit - oldD), 4 * dt);
    c.d = oldD + Math.sign(exit - oldD) * slip;
    if (postExit(r.posts, P, prev, c, T, lim) !== null) {
      c.d = oldD;
      // A respawn or a change of vehicle dimensions can begin inside a solid.
      const recovery = postExit(r.posts, P, prev, c, T, lim);
      if (recovery !== null) c.d = recovery;
    }
    lightBump(r, c, 'post');
  }
  // Jumps: a wedge before each gap or ramp, a kick at its lip.
  const crossed = (a, b, x) => main ? (wrap(x - a, L) <= wrap(b - a, L) && wrap(x - a, L) > 0 && wrap(b - a, L) < L / 2) : (a < x && b >= x);
  if (main) for (const g of r.F.crests) if (crossed(prev, pos, g.s) && !c.air && c.v > 0.7 * T.top) { c.air = true; c.vh = Math.min(7, 2 + c.v * 0.18); c.jumps++; c.style += 6; emit(r, 'jump', { car: c.id, crest: true }); }
  const kicks = main ? [...gaps, ...r.F.ramps] : gaps;
  for (const g of kicks) if (crossed(prev, pos, g.s) && !c.air) {
    const big = g.len > 20;
    c.v = Math.max(c.v, g.len ? (big ? T.top : 15) : 0);
    c.air = true; c.h = Math.max(c.h, 1.1);
    { const Gg = G * (T.fly ? 0.45 : 1), need = g.len ? (g.len + (big ? 10 : 5)) / Math.max(8, c.v) * Gg / 2 : 0; c.vh = Math.max(need, big ? 6 : g.len ? Math.max(9, 0.3 * c.v + 4) : 7 + c.v * 0.12); }
    c.jumps++; c.style += 10; emit(r, 'jump', { car: c.id, big });
  }
  if (main) for (const p of r.F.pads) if (crossed(prev, pos, p.s) && Math.abs(c.d - p.d) < p.w && c.h < 0.6) { startBoost(c, 0.9, BOOST_MUL, r, 'pad'); }
  c.ground = c.air ? 0 : rampH(main ? [...gaps, ...r.F.ramps] : gaps, pos, L);
  if (c.air) {
    const glide = T.fly ? 0.45 : 1;
    c.vh -= G * glide * dt; c.h += c.vh * dt;
    if (c.h <= 0) {
      const g = inGap(gaps, pos, L);
      if (g) { c.air = false; c.fall = 1.1; c.fallAt = g.s + g.len; c.vh = 0; c.drift = 0; c.boost = 0; emit(r, 'fall', { car: c.id }); hardCrash(r, c, 'fall'); }
      else { c.h = 0; c.vh = 0; c.air = false; emit(r, 'land', { car: c.id }); }
    }
  } else c.h = c.ground;
  // Write back, switch paths at the shortcut ends.
  if (main) {
    c.s = wrap(pos, L);
    if (sc && c.tier >= sc.tier && crossed(prev, c.s, wrap(sc.a + sc.gate, L)) &&
        Math.abs(c.d - sc.dmA) < sc.bw / 2 - 0.2) {
      c.br = 0; c.u = wrap(c.s - sc.a, L); c.d -= sc.dmA;
      c.shortcuts++; c.style += 20; emit(r, 'shortcut', { car: c.id });
    }
  } else {
    c.u = pos;
    const sc = r.F.shortcut;
    c.s = wrap(sc.a + c.u * (sc.b - sc.a) / sc.F.L, r.F.L);
    if (c.u >= sc.F.L - 0.05 && !c.air) { c.br = -1; c.s = wrap(sc.b + (c.u - sc.F.L), r.F.L); c.d += sc.dmB; emit(r, 'merge', { car: c.id }); }
  }
  if (c.s < c.lastS - r.F.L / 2) c.lap++;
  else if (c.s > c.lastS + r.F.L / 2) c.lap--;
  c.lastS = c.s; c.prog = c.lap * r.F.L + c.s;
  c.wheel += c.v * dt / 0.35;
}

function evolveCheck(r, c) {
  const T = TIERS[c.tier];
  if (c.tier < MAX_TIER && c.parts >= T.need) {
    c.tier++; c.parts = 0; c.evolves++; c.evo = 1; c.maxTier = Math.max(c.maxTier, c.tier); c.style += 20;
    startBoost(c, 1.2, 1.3, r, 'evolve');
    emit(r, 'evolve', { car: c.id, tier: c.tier });
  }
}
function collect(r, c) {
  if (c.fall > 0) return;
  const P = pathOf(r, c), pos = posOf(c), rad = 1.3 + 0.6 * (c.magnet || 0) + TIERS[c.tier].half * 0.6;
  // Track parts are per racer (each sees its own; taken ones come back after a while), so a leader
  // cannot starve the pack. Parts knocked loose in a crash are shared: anyone can grab them.
  const grab = (p, i, loose) => {
    if ((loose ? !p.on : p.off[c.id] > 0) || p.br !== c.br) return;
    const ds = c.br < 0 ? sdiff(p.s, pos, P.L) : pos - p.s;
    if (Math.abs(ds) < rad + 0.3 && Math.abs(c.d - p.d) < rad && Math.abs(c.h - p.h) < 2.2) {
      if (loose) p.on = false; else p.off[c.id] = PART_RESPAWN; c.got++;
      if (c.tier < MAX_TIER) c.parts++; else { c.style += 5; startBoost(c, 0.35, 1.2, r, 'part'); }
      emit(r, 'part', { car: c.id, i, loose, kind: p.kind });
      evolveCheck(r, c);
    }
  };
  r.parts.forEach((p, i) => grab(p, i, false));
  r.loose.forEach((p, i) => grab(p, i, true));
}

function obstacles(r, c, prevS) {
  if (c.fall > 0 || c.br >= 0) return;
  const F = r.F, T = TIERS[c.tier];
  r.obst.forEach((o, i) => {
    if (o.down > 0) return;
    const ds = sdiff(o.s, c.s, F.L), dd = c.d - o.d;
    if (Math.abs(ds) < o.r + T.len * 0.7 && Math.abs(dd) < o.r + T.half && c.h < 1.2) {
      if (o.hard) { if (hardCrash(r, c, o.kind)) { const side = Math.sign(dd) || 1; c.d = o.d + side * (o.r + T.half + 0.2); } }
      else { o.down = 6; lightBump(r, c, o.kind, 0.88); emit(r, 'knock', { car: c.id, i }); }
      return;
    }
    const before = sdiff(o.s, prevS, F.L);
    if (o.hard && before < 0 && ds >= 0 && Math.abs(dd) < o.r + T.half + 1.0 && c.h < 1.5) { c.nears++; c.style += 5; emit(r, 'near', { car: c.id }); }
  });
}

function hazards(r, dt) {
  const F = r.F;
  for (const h of r.hz) {
    h.t += dt;
    const half = frameAt(F, h.s).w / 2;
    if (h.kind === 'roller') {
      h.d0 = Math.sin(h.t / h.every * Math.PI * 2) * (half + 2);
      h.dv = Math.cos(h.t / h.every * Math.PI * 2);
      for (const c of r.cars) {
        if (c.fall > 0 || c.h > 1.6 || c.br >= 0) continue;
        if (Math.abs(sdiff(h.s, c.s, F.L)) < 1.3 + TIERS[c.tier].len * 0.4 && Math.abs(c.d - h.d0) < 1.05 + TIERS[c.tier].half) {
          if (h.soft) lightBump(r, c, h.obj, 0.75); else hardCrash(r, c, h.obj);
        }
      }
    } else if (h.kind === 'drop') {
      const cyc = h.t % h.every, phase = cyc < h.every - 1.6 ? 'idle' : cyc < h.every - 0.25 ? 'warn' : 'hit';
      if (phase !== h.phase) {
        h.phase = phase;
        if (phase === 'warn') { h.d0 = (r.rand() * 2 - 1) * (half - 2.5); h.s0 = wrap(h.s + (r.rand() - 0.5) * 10, F.L); emit(r, 'dropwarn', { s: h.s0, d: h.d0 }); }
        if (phase === 'hit') {
          emit(r, 'drop', { s: h.s0, d: h.d0, obj: h.obj });
          for (const c of r.cars) { if (c.fall > 0 || c.h > 2 || c.br >= 0) continue; if (Math.abs(sdiff(h.s0, c.s, F.L)) < 2.6 && Math.abs(c.d - h.d0) < 2.4) hardCrash(r, c, h.obj); }
        }
      }
    }
  }
  for (const o of r.obst) o.down = Math.max(0, o.down - dt);
  for (const p of r.parts) for (let k = 0; k < 6; k++) if (p.off[k] > 0) p.off[k] -= dt;
  for (const p of r.loose) if (p.on && !p.tut) { p.ttl -= dt; if (p.ttl <= 0) p.on = false; }
  if (r.loose.length > 40) r.loose = r.loose.filter(p => p.on);
}

function rubSideways(r, c, delta, tier) {
  if (c.gateAssist && delta * r.F.shortcut.sideA > 0) return;
  const path = pathOf(r, c), before = c.d;
  const limit = path.w[0] / 2 + (c.br < 0 ? SHOULDER : 0) - tier.half;
  c.d = Math.max(-limit, Math.min(limit, before + delta));
  if (postExit(r.posts, path, posOf(c), c, tier, limit) !== null) c.d = before;
}

// Car-to-car bounds include exposed wheels and the rocket nose without widening the track walls.
const BODY_WIDTH = [0.57, 0.82, 1.15, 0.95, 1.16];
const BODY_LENGTH = [1.04, 1.12, 1.40, 1.52, 1.82];

function contact(r, c, other, kind, side, closing) {
  const key = Math.min(c.id, other.id) * 6 + Math.max(c.id, other.id);
  const last = r.contactTimes[key];
  r.contactTimes[key] = r.t;
  if (r.t - last < 0.30) return;
  emit(r, 'contact', { car: c.id, other: other.id, player: !!(c.isPlayer || other.isPlayer),
    kind, side, strength: Math.min(1, 0.3 + Math.abs(closing) / 13) });
}

function traffic(r, c, path, f, prev, next, dt) {
  const tier = TIERS[c.tier], sin = Math.abs(Math.sin(c.psi)), cos = Math.cos(c.psi);
  const half = BODY_WIDTH[c.tier] * cos + BODY_LENGTH[c.tier] * sin;
  const length = BODY_LENGTH[c.tier] * cos + BODY_WIDTH[c.tier] * sin;
  const metric = Math.max(0.4, 1 - f.k * c.d);
  for (const other of r.cars) {
    if (other === c || other.fall > 0 || other.finished) continue;
    let ahead, lateral, otherYaw = other.psi, aligned = 1;
    if (other.br === c.br) {
      const gap = path.closed ? sdiff(prev, other.s, path.L) : other.u - prev;
      ahead = gap * metric;
      if (Math.abs(ahead) > 6 || Math.abs(c.h - other.h) > 1.25) continue;
      lateral = other.d - c.d;
    } else {
      // At a fork both path coordinates may describe the same piece of road.
      const op = pathOf(r, other), os = posOf(other);
      const i = Math.min(op.n - 1, Math.max(0, Math.floor(os / DS)));
      if (Math.abs(f.p[0] - op.px[i]) > 28 || Math.abs(f.p[2] - op.pz[i]) > 28) continue;
      const of = frameAt(op, os), o = worldAt(op, os, other.d, other.h);
      const dx = o[0] - f.p[0] - f.R[0] * c.d - f.U[0] * c.h;
      const dy = o[1] - f.p[1] - f.R[1] * c.d - f.U[1] * c.h;
      const dz = o[2] - f.p[2] - f.R[2] * c.d - f.U[2] * c.h;
      if (Math.abs(dy) > 1.25 || dx * dx + dz * dz > 36) continue;
      ahead = dx * f.T[0] + dy * f.T[1] + dz * f.T[2];
      lateral = dx * f.R[0] + dy * f.R[1] + dz * f.R[2];
      aligned = of.R[0] * f.R[0] + of.R[2] * f.R[2];
      otherYaw += Math.atan2(of.T[0] * f.R[0] + of.T[2] * f.R[2], of.T[0] * f.T[0] + of.T[2] * f.T[2]);
    }
    const oc = Math.abs(Math.cos(otherYaw)), os = Math.abs(Math.sin(otherYaw));
    const wide = half + BODY_WIDTH[other.tier] * oc + BODY_LENGTH[other.tier] * os;
    const sideOverlap = wide - Math.abs(lateral);
    if (sideOverlap <= 0) continue;
    const reach = length + BODY_LENGTH[other.tier] * oc + BODY_WIDTH[other.tier] * os;
    const forwardOverlap = reach - Math.abs(ahead - (next - prev) * metric);
    if (forwardOverlap <= 0) continue;
    const massShare = TIERS[other.tier].mass / (tier.mass + TIERS[other.tier].mass);
    if (forwardOverlap <= sideOverlap && Math.abs(aligned) > 0.7) {
      if (ahead <= 0) continue; // The following car owns the bumper response.
      next = Math.min(next, prev + Math.max(0, ahead - reach) / metric);
      const closing = Math.max(0, c.v * cos - other.v * Math.cos(otherYaw));
      if (closing > 0.2) {
        const impulse = Math.min(12, closing * 1.08);
        c.v = Math.max(0, c.v - impulse * massShare);
        other.v += impulse * (1 - massShare);
      }
      contact(r, c, other, 'rear', 0, closing);
    } else {
      const side = Math.sign(lateral) || (c.id < other.id ? 1 : -1);
      const push = Math.min(sideOverlap + 0.004, 7 * dt);
      rubSideways(r, c, -side * push * massShare, tier);
      rubSideways(r, other, side * aligned * push * (1 - massShare), TIERS[other.tier]);
      const inward = (c.v * Math.sin(c.psi) - other.v * Math.sin(otherYaw)) * side;
      if (inward > 0.2) {
        const kick = Math.min(0.14, inward / Math.max(8, c.v + other.v));
        c.psi -= side * kick * massShare;
        other.psi += side * aligned * kick * (1 - massShare);
      }
      contact(r, c, other, 'side', side, inward);
    }
  }
  return next;
}

// One frame. input = {steer: -1..1, gas: bool}; pilot(car, race) drives the rivals.
export function stepRace(r, dt, input = {}, pilot) {
  if (r.outcome === 'timeout' || !Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 0.1);
  const n = Math.ceil(dt / STEP), h = dt / n;
  for (let k = 0; k < n; k++) {
    const before = r.t;
    r.t += h;
    for (const m of [3, 2, 1]) if (before < -m && r.t >= -m) emit(r, 'count', { n: m });
    if (before < 0 && r.t >= 0) {
      emit(r, 'go');
      if (input.gas && r.heldAtGo) { startBoost(r.player, 1.0, 1.4, r, 'start'); emit(r, 'startboost'); }
    }
    if (r.t > -1 && r.t < 0) { if (input.gas) r.heldAtGo = (r.heldAtGo || 0) + h; else r.heldAtGo = 0; if (r.heldAtGo > 0.9) r.heldAtGo = 0.9; }
    if (r.t >= 0) hazards(r, h);
    for (const c of r.cars) {
      const prevS = c.s;
      const inp = c.isPlayer ? input : (pilot ? pilot(c, r) : { steer: 0 });
      physics(r, c, inp, h);
      if (r.t >= 0) { obstacles(r, c, prevS); collect(r, c); }
      // Rivals stay in the race: a little faster when you are ahead, a little slower far ahead of you.
      if (!c.isPlayer && r.t >= 0) { const gap = r.player.prog - c.prog, close = r.player.lap >= r.laps - 1 && gap > -30 && r.def.ai >= 0.9 ? 0.5 : 1; c.topK = 1 + Math.max(-(c.id <= 2 && !r.tutorial ? 0.075 : 0.16) * close, Math.min(0.16, (gap - 6) / 55)); }
      if (c.isPlayer && r.t >= 0) { let top = -1e9; for (const x of r.cars) if (x !== c && x.prog > top) top = x.prog; c.topK = 1 + Math.max(0, Math.min(0.06, (top - c.prog - 12) / 140)); }
    }
    const order = [...r.cars].sort((a, b) => (b.finished ? 1e9 - b.finishT * 1000 : b.prog) - (a.finished ? 1e9 - a.finishT * 1000 : a.prog));
    order.forEach((c, i) => c.place = i + 1);
    const p = r.player;
    for (const c of r.cars) if (!c.finished && c.lap >= r.laps) { c.finished = true; c.finishT = r.t; if (c !== p) emit(r, 'aifinish', { car: c.id }); }
    if (!r.over && r.t > 0) {
      if (p.place < r.lastPlace) { p.passes++; p.style += 10; emit(r, 'overtake', { place: p.place }); }
      else if (p.place > r.lastPlace) emit(r, 'passed', { place: p.place });
      r.lastPlace = p.place;
      if (p.lap >= r.laps - 1 && !r.finalLap) { r.finalLap = true; emit(r, 'finallap'); }
      else if (p.lap > (r.lapSeen ?? 0) && p.lap < r.laps) emit(r, 'lap', { lap: p.lap + 1 });
      r.lapSeen = Math.max(r.lapSeen ?? 0, p.lap);
      if (p.finished || r.t > 200) {
        r.over = true;
        r.outcome = p.finished ? 'finished' : 'timeout';
        r.place = p.finished ? p.place : null;
        r.time = r.t;
        emit(r, p.finished ? 'finish' : 'timeout', { place: r.place, tier: p.tier });
        return;
      }
    }
  }
}

// ---------- payout ----------
export const PLACE_PAY = [80, 56, 42, 32, 24, 16];
export function goalMet(r) {
  const g = r.def.goal, p = r.player;
  if (g.kind === 'tier') return p.maxTier >= g.n;
  if (g.kind === 'shortcut') return p.shortcuts >= g.n;
  if (g.kind === 'clean') return p.devolves === 0 && (r.place ?? p.place) <= 3;
  if (g.kind === 'jumps') return p.jumps >= g.n;
  if (g.kind === 'boosts') return p.boosts >= g.n;
  if (g.kind === 'finishTier') return p.tier >= g.n;
  return false;
}
export function settle(meta, r) {
  if (r.result) return r.result;
  if (r.outcome !== 'finished') return { earned: 0, got: [0, 0, 0], place: null };
  const def = r.def, p = r.player, place = r.place;
  const got = [place <= 3 ? 1 : 0, place === 1 ? 1 : 0, goalMet(r) ? 1 : 0];
  const prev = [...courseStars(meta, def.id)], now = prev.map((v, i) => Math.max(v, got[i]));
  const newStars = now.reduce((a, b) => a + b, 0) - prev.reduce((a, b) => a + b, 0);
  const prevUnlocked = COURSES.filter(c => unlocked(meta, c.id)).map(c => c.id);
  const base = Math.round(PLACE_PAY[place - 1] * def.pay), partPay = p.got * 2, style = Math.min(60, Math.round(p.style / 6)), starBonus = newStars * 30;
  const earned = base + partPay + style + starBonus;
  meta.coins += earned; meta.total += earned; meta.races++;
  meta.stars[def.id] = now;
  const record = place === 1 && (!meta.best[def.id] || r.time < meta.best[def.id]);
  if (record) meta.best[def.id] = r.time;
  const opened = COURSES.filter(c => unlocked(meta, c.id) && !prevUnlocked.includes(c.id)).map(c => c.id);
  return r.result = { place, got, prev, base, partPay, style, starBonus, earned, record, opened, time: r.time, tier: p.tier, evolves: p.evolves, devolves: p.devolves };
}
export { COURSES, courseById, courseTrack };
// Dev helpers (the ?dev API and screenshots use these).
export function devEvolve(r, c = r.player) { if (c.tier < MAX_TIER) { c.parts = TIERS[c.tier].need; evolveCheck(r, c); } }
export function devCrash(r, c = r.player, cause = 'wall') { c.immune = 0; c.shield = 0; return hardCrash(r, c, cause); }


