// 气球越多飞越高 — the rules (pure JS, node-runnable). One continuous vertical world:
// balloons give lift, lift sets how high you float; tie balloons to things on the ground and
// they float up into the sky town for good. Birds, vanes, branches, kites, lightning and wind
// pop or push a big bunch; pop too many and you drop (always a soft landing, never game over).
import { TAU, BOUND, START, COLS, LAYERS, MOON, TOP, layerAt, ceilingOf, CLOUDS, STORMS, LIFTS, LIFT, RISE_TIME, SOLIDS, TREES, SOFTS, STALLS, SPOTS, STARS, FRIENDS, BIRDS, VANES, KITES, BRANCHES, WINDS, UPGRADES, HATS, rng } from './world.mjs';
export * from './world.mjs';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const KIDS = [
  { x: -3, z: 9.6 },
  { x: 6, z: -7 },
  { x: -20, z: -21 },
  { x: 19, z: 7.5 },
  { x: -36, z: 18 },
];
export const upVal = (s, id) => {
  const u = UPGRADES.find((o) => o.id === id);
  return u.vals[Math.min(u.vals.length - 1, s.up[id] || 0)];
};
export const capOf = (s) => upVal(s, 'cap');
export function liftOf(s, bunch = s.bunch) {
  let L = 0;
  for (const c of bunch) L += COLS[c].lift;
  return L * upVal(s, 'helium') + s.rescued.length;
}
export const ceilOf = (s) => ceilingOf(liftOf(s));
export const bunchR = (n) => (n ? 0.75 + 0.3 * Math.sqrt(n) : 0);
export const bunchC = (s) => ({ x: s.p.x, y: s.p.y + 2.5 + 0.28 * Math.sqrt(s.bunch.length), z: s.p.z });

// where a liftable is right now (ground → rising → sky slot)
export function liftPos(s, id) {
  const o = LIFT[id],
    L = s.lift[id];
  if (!L || L.st === 'ground') return { x: o.x, y: 0, z: o.z, k: 0 };
  if (L.st === 'sky') return { x: o.slot[0], y: o.slot[1], z: o.slot[2], k: 1 };
  const t = L.t;
  const h = smooth(0, 1, t);
  const side = smooth(0.25, 1, t);
  return { x: lerp(o.x, o.slot[0], side), y: lerp(0, o.slot[1], h) + Math.sin(t * Math.PI) * 4, z: lerp(o.z, o.slot[2], side), k: t };
}
export function placeOf(s, o) {
  if (!o.anchor) return { x: o.x, y: o.y ?? 0, z: o.z };
  const a = liftPos(s, o.anchor);
  return { x: a.x + (o.ox || 0), y: a.y + (o.oy || 0), z: a.z + (o.oz || 0) };
}
const stallOn = (s, st) => !st.needLift || s.lift[st.needLift].st === 'sky';
const anchorBusy = (s, o) => o.anchor && s.lift[o.anchor].st === 'rising';

export function newSave() {
  return { coins: 0, stars: 0, up: {}, lift: {}, rescued: [], best: 0, moon: false, bunch: [], hat: 'cap', hats: ['cap'], played: 0, lifts: 0 };
}
export function create(save = newSave()) {
  const lift = {};
  for (const o of LIFTS) {
    const sv = save.lift?.[o.id];
    lift[o.id] = { st: sv && sv.st !== 'ground' ? 'sky' : 'ground', t: 0, tied: { ...(sv?.tied || {}) } };
  }
  const R = rng(1234);
  const s = {
    t: 0,
    R,
    p: { x: START.x, y: 0, z: START.z, vx: 0, vy: 0, vz: 0, ground: true, fall: false, face: 0, hold: false, kickT: 0, air: 0 },
    bunch: (save.bunch || []).filter((c) => COLS[c]),
    up: { ...(save.up || {}) },
    coins: save.coins || 0,
    stars: save.stars || 0,
    lift,
    rescued: [...(save.rescued || [])],
    best: save.best || 0,
    moon: !!save.moon,
    hat: save.hat || 'cap',
    hats: [...(save.hats || ['cap'])],
    played: save.played || 0,
    lifts: save.lifts || 0,
    spots: SPOTS.map((o) => ({ ...o, t: 0 })),
    stars_: STARS.map((o) => ({ ...o, t: 0 })),
    stalls: STALLS.map((o) => ({ ...o, have: o.stock, rt: o.every, gt: 0 })),
    drift: [],
    kidT: 4,
    birds: BIRDS.map((b, i) => ({ ...b, hx: b.x, hy: b.y, hz: b.z, a: i * 1.7, st: 'patrol', t: 0, cd: 2 + i, vx: 0, vy: 0, vz: 0, tx: 0, ty: 0, tz: 0 })),
    storms: STORMS.map((o, i) => ({ ...o, st: 'idle', t: 2 + i * 1.5, sx: o.x, sz: o.z })),
    gust: { st: 'idle', t: 8, dx: 1, dz: 0, k: 0 },
    inv: 0,
    guardT: 0,
    pumpT: upVal({ up: save.up || {} }, 'pump') || 0,
    tieT: 0,
    near: null,
    layer: 0,
    ev: [],
    stat: { pops: 0, falls: 0, picks: 0 },
    fullT: 0,
    solidKey: '',
    solids: [],
  };
  s.layer = layerAt(0);
  return s;
}
export function toSave(s, prev = {}) {
  const lift = {};
  for (const o of LIFTS) {
    const L = s.lift[o.id];
    if (L.st !== 'ground' || Object.keys(L.tied).length) lift[o.id] = { st: L.st === 'ground' ? 'ground' : 'sky', tied: L.tied };
  }
  return { ...prev, coins: s.coins, stars: s.stars, up: s.up, lift, rescued: s.rescued, best: s.best, moon: s.moon, bunch: s.bunch, hat: s.hat, hats: s.hats, played: s.played, lifts: s.lifts };
}
export const liftedCount = (s) => LIFTS.filter((o) => s.lift[o.id].st !== 'ground').length;

// ── the next thing to lift (the goal bar) ──
export function goal(s) {
  for (const o of LIFTS) {
    const L = s.lift[o.id];
    if (L.st !== 'ground') continue;
    const rem = {};
    for (const c in o.need) rem[c] = o.need[c] - (L.tied[c] || 0);
    return { kind: 'lift', id: o.id, o, rem };
  }
  if (!s.moon) return { kind: 'moon' };
  return null;
}
export function remOf(s, id) {
  const o = LIFT[id],
    L = s.lift[id],
    rem = {};
  for (const c in o.need) rem[c] = o.need[c] - (L.tied[c] || 0);
  return rem;
}

// ── solids: walls you bump into and tops you land on ──
// {x,z,hw,hd | r, y0, top, wall, soft}
function buildSolids(s) {
  const out = [];
  for (const o of SOLIDS) out.push({ x: o.x, z: o.z, hw: o.hw, hd: o.hd, y0: 0, top: o.h, wall: true });
  for (const t of TREES) {
    out.push({ x: t.x, z: t.z, r: 0.7, y0: 0, top: t.y - t.r * 0.4, wall: true });
    out.push({ x: t.x, z: t.z, r: t.r * 0.75, y0: t.y - 1, top: t.y + t.r * 0.72, wall: false, soft: true });
  }
  for (const o of SOFTS) out.push({ x: o.x, z: o.z, hw: o.hw, hd: o.hd, r: o.r, y0: 0, top: o.h, wall: false, soft: true });
  for (const c of CLOUDS) out.push({ x: c.x, z: c.z, r: c.r, y0: c.y - 3, top: c.y, wall: false, soft: c.kind !== 'sat' });
  for (const o of LIFTS) {
    const L = s.lift[o.id];
    if (L.st === 'rising') continue;
    const p = liftPos(s, o.id);
    if (L.st === 'sky') out.push({ x: p.x, z: p.z, r: Math.max(o.hw, o.hd) + 2.8, y0: p.y - 3, top: p.y, wall: false, soft: true });
    if (o.id === 'ferris') {
      out.push({ x: p.x, z: p.z, hw: o.hw, hd: o.hd, y0: p.y, top: p.y + 2, wall: true });
      continue;
    }
    if (o.id === 'clock') {
      out.push({ x: p.x, z: p.z, hw: o.hw, hd: o.hd, y0: p.y, top: p.y + 33, wall: true });
      out.push({ x: p.x, z: p.z, hw: 1.2, hd: 1.2, y0: p.y + 33, top: p.y + o.h, wall: true });
      continue;
    }
    if (o.id === 'tree') {
      out.push({ x: p.x, z: p.z, r: 3.2, y0: p.y + 3.5, top: p.y + o.h, wall: false, soft: true });
      continue;
    }
    if (o.id === 'windmill') {
      out.push({ x: p.x, z: p.z, r: 2.6, y0: p.y, top: p.y + o.h, wall: true });
      continue;
    }
    out.push({ x: p.x, z: p.z, hw: o.hw, hd: o.hd, y0: p.y, top: p.y + o.h, wall: true });
  }
  return out;
}
function solids(s) {
  let key = '';
  for (const o of LIFTS) key += s.lift[o.id].st[0];
  if (key !== s.solidKey || key.includes('r')) {
    s.solidKey = key;
    s.solids = buildSolids(s);
  }
  return s.solids;
}
const PR = 0.45;
function inside(o, x, z, pad = PR) {
  if (o.r != null && o.hw == null) return Math.hypot(x - o.x, z - o.z) < o.r + pad;
  return Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad;
}
export function surfaceBelow(s, x, z, y) {
  let best = 0;
  for (const o of solids(s)) if (o.top <= y + 0.05 && o.top > best && inside(o, x, z, 0)) best = o.top;
  return best;
}

// ── losing balloons ──
function hit(s, n, cause, x, y, z) {
  if (s.inv > 0 || !s.bunch.length) return false;
  s.inv = 0.9;
  const g = upVal(s, 'guard');
  if (g && s.guardT <= 0) {
    s.guardT = g;
    s.ev.push({ k: 'guard', x, y, z, cause });
    return false;
  }
  const tough = upVal(s, 'tough');
  const before = ceilOf(s);
  let popped = 0;
  for (let i = 0; i < n && s.bunch.length; i++) {
    if (s.R() < tough) {
      s.ev.push({ k: 'bounce', x, y, z });
      continue;
    }
    const idx = Math.floor(s.R() * s.bunch.length);
    const col = s.bunch.splice(idx, 1)[0];
    popped++;
    s.stat.pops++;
    s.ev.push({ k: 'pop', col, idx, x, y, z, cause });
  }
  if (popped) {
    s.ev.push({ k: 'hurt', cause, n: popped, x, y, z });
    const c = ceilOf(s);
    if (c < s.p.y - 4 && before - c > 3.5) {
      s.p.fall = true;
      s.stat.falls++;
      s.ev.push({ k: 'fall', from: s.p.y, to: c });
    }
  }
  return popped > 0;
}
// a bunch that is full swaps its least useful balloon for a better one
function take(s, col) {
  const cap = capOf(s);
  if (s.bunch.length < cap) {
    s.bunch.push(col);
    return true;
  }
  const lift = COLS[col].lift;
  let wi = -1,
    wl = 99,
    cnt = {};
  for (const c of s.bunch) cnt[c] = (cnt[c] || 0) + 1;
  for (let i = 0; i < s.bunch.length; i++) {
    const c = s.bunch[i],
      l = COLS[c].lift;
    if (l < wl || (l === wl && cnt[c] > cnt[s.bunch[wi]])) (wl = l), (wi = i);
  }
  const wc = s.bunch[wi];
  if (lift > wl || (lift === wl && wc !== col && (cnt[col] || 0) < cnt[wc] - 1)) {
    s.bunch.splice(wi, 1);
    s.bunch.push(col);
    s.ev.push({ k: 'swap', out: wc, col, x: s.p.x, y: s.p.y + 3, z: s.p.z });
    return true;
  }
  return false;
}

// ── one step ──
// inp: {x, z} (world-space stick), hold (vent/descend), jump (tap)
export function step(s, dt, inp = {}) {
  s.t += dt;
  s.played += dt;
  const P = s.p;
  const ix = inp.x || 0,
    iz = inp.z || 0;
  const im = Math.min(1, Math.hypot(ix, iz));
  P.hold = !!inp.hold;
  s.inv = Math.max(0, s.inv - dt);
  s.guardT = Math.max(0, s.guardT - dt);
  P.kickT = Math.max(0, P.kickT - dt);
  const n = s.bunch.length;
  const L = liftOf(s);
  const C = ceilingOf(L);
  // horizontal: a little faster up high where the world is bigger
  const sp = 7.2 + Math.min(5, P.y * 0.03);
  let wx = 0,
    wz = 0;
  if (s.gust.st === 'blow') {
    wx = s.gust.dx * s.gust.k;
    wz = s.gust.dz * s.gust.k;
  }
  const kH = 1 - Math.exp(-dt * (P.ground ? 9 : 4.5));
  P.vx += (ix * sp - P.vx) * kH;
  P.vz += (iz * sp - P.vz) * kH;
  if (im > 0.1) P.face = Math.atan2(ix, iz);
  // vertical
  if (inp.jump) {
    if (P.ground) {
      P.vy = C > 0 ? 7 : 6.5 + L * 1.6;
      P.ground = false;
      s.ev.push({ k: 'jump', x: P.x, y: P.y, z: P.z });
    } else if (C > 0 && P.kickT <= 0) {
      P.vy = Math.max(P.vy, 0) + 5.5;
      P.kickT = 0.45;
      s.ev.push({ k: 'kick', x: P.x, y: P.y, z: P.z });
    }
  }
  if (C <= 0 && !P.fall) {
    // walking: balloons make you floaty
    P.vy -= 26 * (1 - L * 0.24) * dt;
    if (P.hold) P.vy -= 20 * dt;
  } else {
    let vyT;
    if (P.fall) vyT = -19;
    else if (P.hold) vyT = -(8.5 + P.y * 0.06);
    else {
      const d = C - P.y;
      vyT = d > 0 ? Math.min(d * 0.9, 4 + Math.min(10, d * 0.12)) : Math.max(d * 0.9, -12);
    }
    const k = 1 - Math.exp(-dt * (P.fall ? 2.2 : 2.8));
    if (P.vy > vyT + 0.5 && P.vy > 0 && !P.fall && !P.hold) P.vy += (vyT - P.vy) * (1 - Math.exp(-dt * 1.2));
    else P.vy += (vyT - P.vy) * k;
    if (P.fall && P.y <= C + 1.5) P.fall = false;
  }
  const py0 = P.y;
  P.x += (P.vx + wx) * dt;
  P.z += (P.vz + wz) * dt;
  P.y += P.vy * dt;
  // world edge: a soft invisible fence
  for (const k of ['x', 'z']) {
    if (P[k] > BOUND) (P[k] = BOUND), (P['v' + k] = Math.min(0, P['v' + k]));
    if (P[k] < -BOUND) (P[k] = -BOUND), (P['v' + k] = Math.max(0, P['v' + k]));
  }
  if (P.y > TOP) (P.y = TOP), (P.vy = Math.min(0, P.vy));
  // collide
  const wasGround = P.ground;
  P.ground = false;
  let land = null;
  // keep holding 放气 on a cloud / treetop / awning and you slip through it
  if (P.hold && wasGround) {
    if ((P.holdT = (P.holdT || 0) + dt) > 0.5 && P.dropY == null && P.y > 0.1) {
      const below = solids(s).find((o) => !o.wall && Math.abs(o.top - P.y) < 0.2 && inside(o, P.x, P.z));
      if (below) {
        P.dropY = P.y;
        s.ev.push({ k: 'slip', x: P.x, y: P.y, z: P.z });
      }
    }
  } else if (!P.hold) P.holdT = 0;
  if (P.dropY != null && P.y < P.dropY - 4) P.dropY = null;
  for (const o of solids(s)) {
    if (!inside(o, P.x, P.z)) continue;
    if (P.dropY != null && !o.wall && o.top >= P.dropY - 0.1) continue;
    if (P.y < o.top && py0 >= o.top - 0.05 - Math.max(0, -P.vy * dt) && P.vy <= 0.5) {
      P.y = o.top;
      land = o;
      continue;
    }
    if (o.wall && P.y < o.top - 0.2 && P.y + 1.4 > o.y0) {
      // push out of the wall along the shallow side
      if (o.hw != null) {
        const ox = o.hw + PR - Math.abs(P.x - o.x),
          oz = o.hd + PR - Math.abs(P.z - o.z);
        if (ox < oz) (P.x += Math.sign(P.x - o.x || 1) * ox), (P.vx = 0);
        else (P.z += Math.sign(P.z - o.z || 1) * oz), (P.vz = 0);
      } else {
        const dx = P.x - o.x,
          dz = P.z - o.z,
          d = Math.hypot(dx, dz) || 1;
        P.x = o.x + (dx / d) * (o.r + PR);
        P.z = o.z + (dz / d) * (o.r + PR);
      }
    }
  }
  if (P.y <= 0) {
    P.y = 0;
    land = land || { soft: false, top: 0 };
  }
  // standing on something still keeps you there
  if (!land && P.vy <= 0.01 && P.dropY == null) {
    const sb = surfaceBelow(s, P.x, P.z, P.y);
    if (P.y - sb < 0.04) land = { top: sb };
  }
  if (land) {
    const hard = P.vy < -9 || P.fall;
    if (hard && land.soft) {
      P.vy = Math.min(11, -P.vy * 0.55 + 2);
      P.fall = false;
      s.ev.push({ k: 'boing', x: P.x, y: P.y, z: P.z });
    } else {
      if (!wasGround && P.vy < -4) s.ev.push({ k: hard ? 'thud' : 'land', x: P.x, y: P.y, z: P.z, v: -P.vy });
      P.vy = Math.max(0, P.vy);
      P.ground = true;
      P.fall = false;
    }
  }
  if (P.ground) P.air = 0;
  else P.air += dt;

  // ── layer ──
  const li = layerAt(P.y);
  if (li !== s.layer) s.layer = li;
  if (li > s.best) {
    s.best = li;
    const bonus = li * 15;
    s.coins += bonus;
    s.ev.push({ k: 'layer', i: li, bonus });
  }

  // ── balloons: loose ones, stalls, drifting ones from kids ──
  const cap = capOf(s);
  let wantFull = false;
  for (const o of s.spots) {
    if (o.t > 0) {
      o.t -= dt;
      continue;
    }
    if (o.anchor && anchorBusy(s, o)) continue;
    const q = placeOf(s, o);
    const dy = q.y - P.y;
    if (dy < -1.5 || dy > 4.6) continue;
    if (Math.abs(q.x - P.x) > 2 || Math.abs(q.z - P.z) > 2 || Math.hypot(q.x - P.x, q.z - P.z) > 1.9) continue;
    if (take(s, o.col)) {
      o.t = o.free ? 50 : o.post ? 22 : 30;
      s.stat.picks++;
      s.ev.push({ k: 'pick', col: o.col, x: q.x, y: q.y, z: q.z, spot: o.id });
    } else wantFull = true;
  }
  for (const st of s.stalls) {
    if (!stallOn(s, st)) continue;
    if (st.have < st.stock && (st.rt -= dt) <= 0) {
      st.have++;
      st.rt = st.every;
    }
    st.gt -= dt;
    const q = placeOf(s, st);
    if (st.have > 0 && st.gt <= 0 && Math.hypot(q.x - P.x, q.z - P.z) < 2.9 && P.y > q.y - 1.5 && P.y < q.y + 3.5) {
      const col = st.cols[(st.k = (st.k ?? -1) + 1) % st.cols.length];
      if (take(s, col)) {
        st.have--;
        st.gt = 0.28;
        s.stat.picks++;
        s.ev.push({ k: 'pick', col, x: q.x, y: q.y + 2.6, z: q.z, stall: st.id });
      } else wantFull = true;
    }
  }
  // kids let go of balloons now and then: catch them as they float away
  if ((s.kidT -= dt) <= 0) {
    s.kidT = 7 + s.R() * 6;
    const k = KIDS[Math.floor(s.R() * KIDS.length)];
    if (s.drift.length < 4) s.drift.push({ x: k.x, y: 1.6, z: k.z, col: s.R() < 0.3 ? 'b' : s.R() < 0.5 ? 'y' : 'r', t: 0, ph: s.R() * 6, kid: KIDS.indexOf(k) });
  }
  for (let i = s.drift.length - 1; i >= 0; i--) {
    const d = s.drift[i];
    d.t += dt;
    d.y += (1.5 + Math.min(1.5, d.t * 0.1)) * dt;
    d.x += Math.sin(d.t * 0.9 + d.ph) * 0.8 * dt;
    d.z += Math.cos(d.t * 0.7 + d.ph) * 0.6 * dt;
    const dy = d.y - P.y;
    if (dy > -1.5 && dy < 4.6 && Math.hypot(d.x - P.x, d.z - P.z) < 2.2) {
      if (take(s, d.col)) {
        s.coins += 3;
        s.stat.picks++;
        s.ev.push({ k: 'catch', col: d.col, x: d.x, y: d.y, z: d.z });
        s.drift.splice(i, 1);
        continue;
      } else wantFull = true;
    }
    if (d.y > 70) {
      s.ev.push({ k: 'driftpop', x: d.x, y: d.y, z: d.z, col: d.col });
      s.drift.splice(i, 1);
    }
  }
  s.fullT = Math.max(0, s.fullT - dt);
  if (wantFull && s.fullT <= 0 && s.bunch.length >= cap) {
    s.fullT = 3;
    s.ev.push({ k: 'full', x: P.x, y: P.y, z: P.z });
  }
  // the pump blows a red one now and then
  const pump = upVal(s, 'pump');
  if (pump) {
    s.pumpT -= dt;
    if (s.pumpT <= 0) {
      s.pumpT = pump;
      if (s.bunch.length < cap) {
        s.bunch.push('r');
        s.ev.push({ k: 'pump', col: 'r', x: P.x, y: P.y + 1, z: P.z });
      }
    }
  }
  // stars
  for (const o of s.stars_) {
    if (o.t > 0) {
      o.t -= dt;
      continue;
    }
    if (Math.abs(o.y - (P.y + 1.5)) < 3 && Math.hypot(o.x - P.x, o.z - P.z) < 2.4) {
      o.t = 120;
      s.stars++;
      s.ev.push({ k: 'star', x: o.x, y: o.y, z: o.z });
    }
  }
  // friends
  for (const f of FRIENDS) {
    if (s.rescued.includes(f.id)) continue;
    const q = placeOf(s, f);
    if (f.anchor && anchorBusy(s, f)) continue;
    if (Math.abs(q.y - P.y) < 2.6 && Math.hypot(q.x - P.x, q.z - P.z) < 2.6) {
      s.rescued.push(f.id);
      s.coins += 20;
      s.ev.push({ k: 'rescue', id: f.id, x: q.x, y: q.y, z: q.z });
    }
  }
  // the moon is solid (you can sit on it)
  {
    const dx = P.x - MOON.x,
      dy = P.y + 0.8 - MOON.y,
      dz = P.z - MOON.z,
      d = Math.hypot(dx, dy, dz);
    if (d < MOON.r + 0.9) {
      const k = (MOON.r + 0.9) / (d || 1);
      P.x = MOON.x + dx * k;
      P.y = MOON.y + dy * k - 0.8;
      P.z = MOON.z + dz * k;
      if (dy > MOON.r * 0.6) (P.vy = Math.max(0, P.vy)), (P.ground = true);
    }
  }
  // the moon
  if (!s.moon && Math.hypot(P.x - MOON.x, P.y + 1.5 - MOON.y, P.z - MOON.z) < MOON.r + 3.5) {
    s.moon = true;
    s.coins += 500;
    s.stars += 10;
    s.ev.push({ k: 'moon', x: MOON.x, y: MOON.y, z: MOON.z });
  }

  // ── tying: stand by a thing on the ground and the right colours hop over ──
  s.near = null;
  s.tieT -= dt;
  for (const o of LIFTS) {
    const Ls = s.lift[o.id];
    if (Ls.st === 'rising') {
      Ls.t += dt / RISE_TIME;
      if (Ls.t >= 1) {
        Ls.st = 'sky';
        Ls.t = 1;
        s.ev.push({ k: 'arrive', id: o.id });
      }
      continue;
    }
    if (Ls.st !== 'ground') continue;
    const dx = Math.max(0, Math.abs(P.x - o.x) - o.hw),
      dz = Math.max(0, Math.abs(P.z - o.z) - o.hd);
    if (Math.hypot(dx, dz) > 2.4 || P.y > (o.big ? 4 : Math.max(4, o.h + 2.5))) continue;
    const rem = remOf(s, o.id);
    s.near = { id: o.id, rem };
    // tying is on purpose: stand still on something, or hold 放气
    if (s.tieT > 0 || !(P.ground || P.hold)) continue;
    let ci = -1;
    for (let i = s.bunch.length - 1; i >= 0; i--)
      if (rem[s.bunch[i]] > 0) {
        ci = i;
        break;
      }
    if (ci < 0) continue;
    const col = s.bunch.splice(ci, 1)[0];
    Ls.tied[col] = (Ls.tied[col] || 0) + 1;
    s.tieT = 0.17;
    const left = Object.values(remOf(s, o.id)).reduce((a, b) => a + Math.max(0, b), 0);
    s.ev.push({ k: 'tie', id: o.id, col, left, x: o.x, y: o.h, z: o.z });
    if (left === 0) {
      Ls.st = 'rising';
      Ls.t = 0;
      s.coins += o.coins;
      s.stars += o.stars;
      s.lifts++;
      s.ev.push({ k: 'lift', id: o.id, coins: o.coins, stars: o.stars, x: o.x, y: o.h, z: o.z, n: liftedCount(s) });
    }
  }

  // ── hazards ──
  const B = bunchC(s),
    br = bunchR(s.bunch.length);
  const nb = s.bunch.length;
  for (const b of s.birds) {
    b.t += dt;
    b.cd -= dt;
    // patrol point
    b.a += b.sp * dt;
    const px = b.hx + Math.cos(b.a) * b.R,
      py = b.hy + Math.sin(b.a * 2) * 1.5,
      pz = b.hz + Math.sin(b.a) * b.R;
    const d = Math.hypot(b.x - B.x, b.y - B.y, b.z - B.z);
    if (b.st === 'patrol') {
      const k = 1 - Math.exp(-dt * 2);
      b.vx = (px - b.x) / Math.max(dt, 1e-3);
      b.vz = (pz - b.z) / Math.max(dt, 1e-3);
      b.x += (px - b.x) * k;
      b.y += (py - b.y) * k;
      b.z += (pz - b.z) * k;
      if (nb && b.cd <= 0 && d < 14 + br * 1.5 && !P.ground && s.lifts > 1) {
        b.st = 'warn';
        b.t = 0;
        s.ev.push({ k: 'warn', what: b.kind, id: b.id, x: b.x, y: b.y, z: b.z });
      }
    } else if (b.st === 'warn') {
      if (b.t > 0.95) {
        b.st = 'dive';
        b.t = 0;
        const dd = d || 1;
        b.tx = (B.x - b.x) / dd;
        b.ty = (B.y - b.y) / dd;
        b.tz = (B.z - b.z) / dd;
      }
    } else if (b.st === 'dive') {
      const v = b.kind === 'eagle' ? 19 : 15;
      // steer a little toward the bunch while diving
      const dd = d || 1;
      b.tx += ((B.x - b.x) / dd - b.tx) * dt * 1.2;
      b.ty += ((B.y - b.y) / dd - b.ty) * dt * 1.2;
      b.tz += ((B.z - b.z) / dd - b.tz) * dt * 1.2;
      b.x += b.tx * v * dt;
      b.y += b.ty * v * dt;
      b.z += b.tz * v * dt;
      if (d < br + 0.95) {
        hit(s, b.pops + Math.floor(nb / 12), b.kind, b.x, b.y, b.z);
        b.st = 'flee';
        b.t = 0;
        b.cd = 7;
      } else if (b.t > 1.7) {
        b.st = 'flee';
        b.t = 0;
        b.cd = 5;
        s.ev.push({ k: 'miss', what: b.kind, x: b.x, y: b.y, z: b.z });
      }
    } else if (b.st === 'flee') {
      b.y += 6 * dt;
      b.x += b.tx * 10 * dt;
      b.z += b.tz * 10 * dt;
      if (b.t > 1.6) b.st = 'patrol';
    }
  }
  // weathervanes
  for (const v of VANES) {
    if (v.anchor && s.lift[v.anchor].st === 'rising') continue;
    const q = placeOf(s, v);
    if (nb && Math.hypot(q.x - B.x, q.y - B.y, q.z - B.z) < br + 1.1) hit(s, 1, 'vane', q.x, q.y, q.z);
  }
  // oak branches
  for (const b of BRANCHES) if (nb && Math.abs(b.y - B.y) < br + 1 && Math.hypot(b.x - B.x, b.y - B.y, b.z - B.z) < br + 0.9) hit(s, 1, 'branch', b.x, b.y, b.z);
  // windmill blades (only while it stands on the ground)
  if (nb && s.lift.windmill.st === 'ground') {
    const o = LIFT.windmill;
    const hx = o.x,
      hy = 13.5,
      hz = o.z + 2.9;
    if (Math.abs(B.z - hz) < br + 0.7) {
      const dx = B.x - hx,
        dy = B.y - hy,
        r = Math.hypot(dx, dy);
      if (r < 9.6 && r > 1) {
        const ang = Math.atan2(dy, dx) - s.t * 0.9;
        const m = (((ang % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) - Math.PI / 4;
        const gap = (Math.PI / 4 - Math.abs(m)) * r; // distance to nearest blade along the arc
        if (gap < br + 0.8) hit(s, 2, 'mill', B.x, B.y, B.z);
      }
    }
  }
  // kites
  for (const k of KITES) {
    const q = kitePos(k, s.t);
    if (nb && Math.hypot(q.x - B.x, q.y - B.y, q.z - B.z) < br + 1.7) hit(s, 2, 'kite', q.x, q.y, q.z);
  }
  // storm clouds: a warning flicker, then lightning where you were
  for (const st of s.storms) {
    const near = Math.hypot(P.x - st.x, P.z - st.z) < st.r + 16 && P.y > st.y - 48 && P.y < st.y + 6;
    st.t -= dt;
    if (st.st === 'idle') {
      if (st.t <= 0 && near) {
        st.st = 'warn';
        st.t = 1.3;
        let sx = P.x + (s.R() - 0.5) * 4,
          sz = P.z + (s.R() - 0.5) * 4;
        const dx = sx - st.x,
          dz = sz - st.z,
          dd = Math.hypot(dx, dz);
        if (dd > st.r + 6) (sx = st.x + (dx / dd) * (st.r + 6)), (sz = st.z + (dz / dd) * (st.r + 6));
        st.sx = sx;
        st.sz = sz;
        s.ev.push({ k: 'zapwarn', x: sx, y: st.y - 3, z: sz });
      }
    } else if (st.st === 'warn') {
      if (st.t <= 0) {
        st.st = 'strike';
        st.t = 0.35;
        s.ev.push({ k: 'zap', x: st.sx, y: st.y - 3, z: st.sz });
      }
    } else if (st.st === 'strike') {
      if (nb && B.y < st.y && B.y > st.y - 44 && Math.hypot(B.x - st.sx, B.z - st.sz) < 2.4 + br) hit(s, 3, 'zap', B.x, B.y, B.z);
      if (st.t <= 0) {
        st.st = 'idle';
        st.t = 2.2 + s.R() * 2;
      }
    }
  }
  // gusts in the windy bands
  const G = s.gust;
  const inWind = WINDS.some((w) => P.y > w.y0 && P.y < w.y1);
  G.t -= dt;
  if (G.st === 'idle') {
    if (G.t <= 0 && inWind && !P.ground) {
      G.st = 'warn';
      G.t = 1.1;
      const a = s.R() * TAU;
      G.dx = Math.cos(a);
      G.dz = Math.sin(a);
      s.ev.push({ k: 'gustwarn', dx: G.dx, dz: G.dz });
    } else if (G.t <= 0) G.t = 2;
  } else if (G.st === 'warn') {
    if (G.t <= 0) {
      G.st = 'blow';
      G.t = 2.6;
      G.k = 1.6 + 0.32 * nb;
      s.ev.push({ k: 'gust', dx: G.dx, dz: G.dz, f: G.k });
    }
  } else if (G.st === 'blow') {
    if (G.t <= 0 || !inWind) {
      G.st = 'idle';
      G.t = 7 + s.R() * 6;
      G.k = 0;
    }
  }
}
export function kitePos(k, t) {
  return { x: k.x + Math.sin(t * k.w) * 7, y: k.y + Math.sin(t * k.w * 2) * 3, z: k.z + Math.cos(t * k.w) * 2.5 };
}

// ── shop ──
export function upCost(s, id) {
  const u = UPGRADES.find((o) => o.id === id);
  return u.costs[s.up[id] || 0];
}
export function buy(s, id) {
  const c = upCost(s, id);
  if (c == null || s.coins < c) return false;
  s.coins -= c;
  s.up[id] = (s.up[id] || 0) + 1;
  if (id === 'pump') s.pumpT = upVal(s, 'pump');
  return true;
}
export function buyHat(s, id) {
  const h = HATS.find((o) => o.id === id);
  if (!h) return false;
  if (s.hats.includes(id)) {
    s.hat = id;
    return true;
  }
  if (s.stars < h.cost) return false;
  s.stars -= h.cost;
  s.hats.push(id);
  s.hat = id;
  return true;
}
