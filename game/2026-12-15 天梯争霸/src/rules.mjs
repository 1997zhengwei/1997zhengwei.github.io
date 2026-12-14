// SkyLeague 天梯争霸 — pure race rules (no DOM, no three). node can run this.
// Course: 5 floors in a row, each floor ends in a cliff with stair lanes to the next one.
// s = distance along the course (forward), x = sideways, h = height.
// Every position change (running, dashing, being knocked, belts, sway, landing, portals)
// goes through solve(), which pushes the character out of solid obstacles and keeps it on the floor.
import { MAPS, MAP, W, R_CHAR, D, L, H, SP, TOP, floorS, floorEnd, lanesFor, collidersFor } from './maps.mjs';
export { MAPS, MAP, W, R_CHAR, D, L, H, SP, TOP, floorS, floorEnd };
export const NAMES = ['美国队长', '钢铁侠', '雷神', '绿巨人', '蓝隼', '赤焰', '金岩', '森灵'];
export const COLORS = [0x006aff, 0xff1934, 0xffc000, 0x3bca31, 0xa543fa, 0xff6310, 0xff56c4, 0x00c7b1];
export const GREY = 8;
export const TIERS = ['新秀', '进阶', '大师', '巅峰'];
export const MAX = 40;
export const V = 7.1; // base run speed
export const DASH_CD = 3;
export const DASH_T = 0.3;
export const RESPAWN = 2.8;
export const SEP = 1.3; // two characters never get closer than this
const STAIR_HUNT = 10;
const TIER = [
  { spd: 0.53, aggr: 0.04, margin: 3, think: 0.75, noise: 3.5, me: 1 },
  { spd: 0.62, aggr: 0.08, margin: 3, think: 0.55, noise: 2.8, me: 1.2 },
  { spd: 0.77, aggr: 0.12, margin: 2, think: 0.42, noise: 2, me: 1.3 },
  { spd: 0.765, aggr: 0.16, margin: 1, think: 0.3, noise: 1.2, me: 1.35 },
];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── collision ──
// push a circle (radius rad) out of every collider on floor f
export function solve(r, f, x, s, rad = R_CHAR) {
  for (let it = 0; it < 2; it++)
    for (const o of r.cols[f]) {
      if (o.type === 'cyl') {
        const dx = x - o.x,
          ds = s - o.s,
          d = Math.hypot(dx, ds),
          m = o.r + rad;
        if (d < m) {
          if (d < 1e-4) {
            x = o.x + m;
            continue;
          }
          x = o.x + (dx / d) * m;
          s = o.s + (ds / d) * m;
        }
      } else {
        const cx = clamp(x, o.x - o.hx, o.x + o.hx),
          cs = clamp(s, o.s - o.hs, o.s + o.hs);
        const dx = x - cx,
          ds = s - cs,
          d = Math.hypot(dx, ds);
        if (d < rad) {
          if (d > 1e-4) {
            x = cx + (dx / d) * rad;
            s = cs + (ds / d) * rad;
          } else {
            const px = o.hx - Math.abs(x - o.x),
              pz = o.hs - Math.abs(s - o.s);
            if (px < pz) x = o.x + Math.sign(x - o.x || 1) * (o.hx + rad);
            else s = o.s + Math.sign(s - o.s || 1) * (o.hs + rad);
          }
        }
      }
    }
  return [x, s];
}
export function insideSolid(r, f, x, s, rad = R_CHAR) {
  for (const o of r.cols[f]) {
    if (o.type === 'cyl' && Math.hypot(x - o.x, s - o.s) < o.r + rad - 0.02) return o;
    if (o.type === 'box') {
      const cx = clamp(x, o.x - o.hx, o.x + o.hx),
        cs = clamp(s, o.s - o.hs, o.s + o.hs);
      if (Math.hypot(x - cx, s - cs) < rad - 0.02) return o;
    }
  }
  return null;
}

export function createRace({ seed = 1, tier = 1, hero = 0, brain = null, map = 'sky' } = {}) {
  const rand = mulberry(seed >>> 0 || 1);
  const t = TIER[clamp(tier, 1, 4) - 1];
  const M = MAP[map] || MAPS[0];
  const g = M.gadgets;
  const r = { rand, tier, map: M, me: hero, time: 0, over: false, finished: [], greys: [], spots: [], stairs: [], balls: [], stats: { dash: 0, hits: 0, hitMe: 0, meHit: 0, falls: 0, meFalls: 0, steals: 0, bounces: 0, sweeps: 0, hops: 0, portals: 0 }, gid: 0 };
  r.lanes = M.lanes.map(lanesFor);
  r.stepN = M.steps;
  r.cols = [0, 1, 2, 3, 4].map((f) => collidersFor(M, f));
  r.belts = [0, 1, 2, 3, 4].map((f) => ((g.belts && g.belts[f]) || []).map((o) => ({ ...o, s0: floorS(f) + o.s0, s1: floorS(f) + o.s1 })));
  r.pads = [0, 1, 2, 3, 4].map((f) => ((g.pads && g.pads[f]) || []).map((o) => ({ ...o, s: floorS(f) + o.s })));
  r.portals = [0, 1, 2, 3, 4].map((f) => ((g.portals && g.portals[f]) || []).map((o) => ({ a: { x: o.a.x, s: floorS(f) + o.a.s }, b: { x: o.b.x, s: floorS(f) + o.b.s } })));
  r.booms = [0, 1, 2, 3, 4].map((f) => {
    const o = g.booms && g.booms[f];
    if (!o) return null;
    const mast = r.cols[f].find((c) => c.kind === 'mast');
    return { x: mast.x, s: mast.s, len: o.len, w: o.w, a: rand() * 6.28 };
  });
  r.ballT = [0, 1, 2, 3, 4].map(() => 1.5 + rand() * 2);
  // start lineup: hero in the middle
  const ord = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => i !== hero);
  for (let j = ord.length - 1; j > 0; j--) {
    const k = Math.floor(rand() * (j + 1));
    [ord[j], ord[k]] = [ord[k], ord[j]];
  }
  ord.splice(4, 0, hero);
  r.players = [];
  ord.forEach((i, slot) => {
    const me = i === hero;
    const p = { i, me, x: -8.75 + slot * 2.5, s: 2.2, h: 0, f: 0, st: -1, k: -1, n: 0, face: 0, dash: 0, cd: me ? 0 : 1 + rand() * 2, stun: 0, inv: 0, fall: 0, fallDur: 1, from: null, to: null, kx: 0, ks: 0, vx: 0, vs: 0, hop: 0, hopV: null, tp: 0, done: 0, half: 0, spd: me ? 1 : t.spd * (M.rk || 1) * (0.96 + 0.08 * rand()), moving: 0, lost: 0 };
    if (!me) p.ai = { t: rand() * 0.4, think: t.think, margin: t.margin + Math.floor(rand() * 3), aggr: t.aggr, noise: t.noise, meBias: t.me, goal: 'collect', lane: -1, tx: p.x, ts: p.s };
    if (me && brain) p.ai = { t: 0, goal: 'collect', lane: -1, tx: p.x, ts: p.s, ...brain };
    r.players[i] = p;
  });
  r.list = ord.map((i) => r.players[i]);
  // brick spots: own-colour spots per floor, placed clear of obstacles, belts, pads and portals
  for (let f = 0; f < TOP; f++) {
    const per = M.spots[f];
    const cols = [];
    for (let cc = 0; cc < 8; cc++) for (let j = 0; j < per; j++) cols.push(cc);
    for (let j = cols.length - 1; j > 0; j--) {
      const k = Math.floor(rand() * (j + 1));
      [cols[j], cols[k]] = [cols[k], cols[j]];
    }
    const pts = spotLayout(r, f, per * 8, rand);
    pts.forEach(([x, s], n) => r.spots.push({ id: r.spots.length, f, x, s, c: cols[n], t: 0 }));
    r.stairs.push(r.lanes[f].map(() => new Int8Array(r.stepN[f]).fill(-1)));
    for (let j = 0; j < 4; j++) addGrey(r, f, -8 + rand() * 16, floorS(f) + 4 + rand() * 12, null, 0);
  }
  return r;
}
// is a brick spot allowed here? (not in a solid, not on a belt / pad / portal)
export function spotFree(r, f, x, s, gap = 1.0) {
  if (Math.abs(x) > W - 0.8 || s < floorS(f) + 3 || s > floorEnd(f) - 2) return false;
  if (insideSolid(r, f, x, s, gap)) return false;
  for (const b of r.belts[f]) if (s > b.s0 - 0.8 && s < b.s1 + 0.8) return false;
  for (const p of r.pads[f]) if (Math.hypot(x - p.x, s - p.s) < 1.8) return false;
  for (const q of r.portals[f]) for (const e of [q.a, q.b]) if (Math.hypot(x - e.x, s - e.s) < 1.8) return false;
  return true;
}
function spotLayout(r, f, n, rand) {
  const lay = r.map.layout,
    out = [];
  const ok = (x, s) => spotFree(r, f, x, s) && out.every(([a, b]) => Math.hypot(a - x, b - s) > 1.55);
  if (lay === 'grid') {
    const rows = n / 8;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < 8; col++) {
        let x = -9.1 + col * 2.6 + (rand() - 0.5) * 0.7 + (row % 2) * 0.5,
          s = floorS(f) + 4.6 + (row * 11.5) / Math.max(1, rows - 1) + (rand() - 0.5) * 0.9;
        for (let tries = 0; tries < 60 && !ok(x, s); tries++) {
          x = clamp(x + (rand() - 0.5) * 2.4, -9.8, 9.8);
          s = clamp(s + (rand() - 0.5) * 2.4, floorS(f) + 3.2, floorEnd(f) - 2.2);
        }
        out.push([x, s]);
      }
  } else {
    for (let j = 0; j < n; j++) {
      let x, s;
      for (let tries = 0; tries < 300; tries++) {
        x = lay === 'sides' ? (rand() < 0.5 ? -1 : 1) * (2.6 + rand() * 7) : -9.6 + rand() * 19.2;
        s = floorS(f) + 3.4 + rand() * (D - 5.6);
        if (ok(x, s)) break;
      }
      out.push([x, s]);
    }
  }
  return out;
}

function addGrey(r, f, x, s, from, ready = 0.5) {
  x = clamp(x, -W + 0.6, W - 0.6);
  s = clamp(s, floorS(f) + 1, floorEnd(f) - 0.8);
  [x, s] = solve(r, f, x, s, 0.55);
  x = clamp(x, -W + 0.6, W - 0.6);
  s = clamp(s, floorS(f) + 1, floorEnd(f) - 0.8);
  const g = { id: r.gid++, f, x, s, ready, life: 16, from };
  r.greys.push(g);
  return g;
}

export const stepD = (r, f) => L / r.stepN[f];
export function laneCost(r, p, f, k) {
  const st = r.stairs[f][k];
  let c = 0;
  for (let j = 0; j < st.length; j++) if (st[j] !== p.i) c += st[j] >= 0 ? 0.5 : 1;
  return Math.max(0, Math.ceil(c - (p.half || 0) - 1e-6));
}
// bricks still needed to reach the top of lane k from step `from` (own steps free, rival steps half)
export function costAhead(r, p, f, k, from = 0) {
  const st = r.stairs[f][k];
  let c = 0;
  for (let j = Math.max(0, from); j < st.length; j++) if (st[j] !== p.i) c += st[j] >= 0 ? 0.5 : 1;
  return Math.max(0, Math.ceil(c - (p.half || 0) - 1e-6));
}
export function progress(p) {
  return p.done ? 1000 - p.done : p.s + (p.fall > 0 ? -3 : 0);
}
export function order(r) {
  return r.list.slice().sort((a, b) => progress(b) - progress(a));
}
export function rankOf(r, p) {
  return order(r).indexOf(p) + 1;
}

// ── AI (rivals, and the test bots in tools/check.mjs) ──
function ai(r, p, dt) {
  const b = p.ai,
    rand = r.rand;
  const out = { x: 0, y: 0, dash: false };
  if (p.done) return out;
  b.t -= dt;
  const f = p.f;
  if (b.laneF !== f && p.st < 0) {
    b.laneF = f;
    b.goal = 'collect';
    b.t = 0;
  }
  if (b.t <= 0 && f < TOP) {
    b.t = b.think * (0.7 + 0.6 * rand());
    if (p.st >= 0) {
      const st = r.stairs[f][p.st],
        nx = p.k + 1;
      b.goal = b.goal === 'collect' && p.n === 0 ? 'collect' : p.n > 0 || nx >= st.length || st[nx] === p.i || (p.half > 0 && st[nx] >= 0) ? 'climb' : 'collect';
    } else {
      let best = -1,
        bs = Infinity;
      r.lanes[f].forEach((ln, k) => {
        const cost = laneCost(r, p, f, k);
        let crowd = 0;
        for (const q of r.list) if (q !== p && q.f === f && !q.fall && (q.st === k || (q.ai && q.ai.goal === 'climb' && q.ai.lane === k))) crowd++;
        const sc = cost + crowd * 3.2 + Math.abs(p.x - ln.c) * 0.1 + rand() * b.noise;
        if (sc < bs) {
          bs = sc;
          best = k;
        }
      });
      b.lane = best;
      const need = laneCost(r, p, f, best);
      const margin = b.hoard && f >= 2 ? 1 : b.margin;
      if (p.n >= Math.min(MAX, need + margin) || (b.goal === 'climb' && p.n >= need)) b.goal = 'climb';
      else {
        b.goal = 'collect';
        let tg = null,
          bd = Infinity;
        for (const sp of r.spots)
          if (sp.f === f && sp.c === p.i) {
            const d = Math.hypot(sp.x - p.x, sp.s - p.s) + Math.max(0, sp.t - 0.3) * 6 - (sp === b.tg ? 1.5 : 0) + (b.avoid && b.avoid.t > 0 && Math.hypot(sp.x - b.avoid.x, sp.s - b.avoid.s) < 0.6 ? 8 : 0);
            if (d < bd) {
              bd = d;
              tg = sp;
            }
          }
        for (const g of r.greys)
          if (g.f === f) {
            const d = Math.hypot(g.x - p.x, g.s - p.s) - 1.5 + (b.greedy || 0) * -1 - (g === b.tg ? 1.5 : 0) + (b.avoid && b.avoid.t > 0 && Math.hypot(g.x - b.avoid.x, g.s - b.avoid.s) < 0.6 ? 8 : 0);
            if (d < bd) {
              bd = d;
              tg = g;
            }
          }
        if (tg) {
          b.tx = tg.x;
          b.ts = tg.s;
          b.tg = tg;
        }
      }
    }
  }
  if (f >= TOP) return out;
  let tx = b.tx,
    ts = b.ts;
  if (b.avoid) b.avoid.t -= dt;
  b.slideT = (b.slideT || 0) - dt;
  if (b.goal === 'collect' && p.st >= 0) {
    // out of bricks on the stairs: walk back down
    out.y = -1;
    out.x = clamp((r.lanes[f][p.st].c - p.x) * 1.5, -1, 1);
    return out;
  }
  if (b.goal === 'climb') {
    if (p.st >= 0) {
      const st = r.stairs[f][p.st],
        nx = p.k + 1;
      if (p.n === 0 && nx < st.length && st[nx] !== p.i && !(p.half > 0 && st[nx] >= 0)) {
        b.goal = 'collect';
        b.t = 0;
        out.y = -1;
        return out;
      }
      out.y = 1;
      out.x = clamp((r.lanes[f][p.st].c - p.x) * 1.5, -1, 1);
      return out;
    }
    const ln = r.lanes[f][b.lane];
    tx = ln.c;
    ts = Math.abs(p.x - ln.c) < 0.45 ? floorEnd(f) + 2 : floorEnd(f) - 1.2;
  }
  const dx = tx - p.x,
    ds = ts - p.s,
    d = Math.hypot(dx, ds);
  if (d > 0.25) {
    out.x = dx / Math.max(d, 1);
    out.y = ds / Math.max(d, 1);
    // slide round solid obstacles: drop the part of the stick that pushes into them
    // and lean along the tangent towards the target
    for (const o of r.cols[f]) {
      let cx = o.x,
        cs = o.s,
        rr = 0;
      if (o.type === 'cyl') rr = o.r;
      else {
        cx = clamp(p.x, o.x - o.hx, o.x + o.hx);
        cs = clamp(p.s, o.s - o.hs, o.s + o.hs);
      }
      let nx = p.x - cx,
        ns = p.s - cs;
      const nd = Math.hypot(nx, ns) || 1e-3;
      const gap = nd - rr - R_CHAR;
      if (gap > 1.4) continue;
      nx /= nd;
      ns /= nd;
      const dot = out.x * nx + out.y * ns;
      if (dot >= 0) continue;
      const w = clamp(1 - gap / 1.4, 0, 1);
      const tx = -ns,
        ts = nx;
      let side;
      if (b.slideO === o && b.slideT > 0) side = b.slideS;
      else {
        const sv = dx * tx + ds * ts;
        side = Math.abs(sv) < 0.3 ? (p.i % 2 ? 1 : -1) : sv > 0 ? 1 : -1;
        b.slideO = o;
        b.slideS = side;
      }
      b.slideT = 1.2;
      out.x += -nx * dot * w + tx * side * 0.9 * w;
      out.y += -ns * dot * w + ts * side * 0.9 * w;
      const ol = Math.hypot(out.x, out.y) || 1;
      out.x /= ol;
      out.y /= ol;
    }
  }
  // wriggle free when stuck (jammed in a crowd, against a solid, or dithering)
  b.stuckT = (b.stuckT || 0) + dt;
  if (b.stuckT > 0.8) {
    const moved = Math.hypot(p.x - (b.sx ?? p.x), p.s - (b.ss ?? p.s));
    if (moved < 0.45 && b.pushT > 0.6 && p.st < 0) {
      b.wiggle = 0.5;
      const a = rand() * Math.PI * 2;
      b.wx = Math.cos(a);
      b.ws = Math.sin(a);
      if (b.slideO) b.slideS = -(b.slideS || 1);
      b.avoid = { x: b.tx, s: b.ts, t: 2.5 };
      b.t = 0;
    }
    b.sx = p.x;
    b.ss = p.s;
    b.stuckT = 0;
    b.pushT = 0;
  }
  if (Math.hypot(out.x, out.y) > 0.5 && p.stun <= 0) b.pushT = (b.pushT || 0) + dt;
  if (b.wiggle > 0) {
    b.wiggle -= dt;
    out.x = b.wx;
    out.y = b.ws;
  }
  // dash at a nearby tall stack, especially someone climbing
  if (b.aggr > 0 && p.cd <= 0 && p.stun <= 0) {
    for (const q of r.list) {
      if (q === p || q.f !== f || q.fall || q.inv > 0 || q.done || q.n < (q.st >= 0 ? 1 : 6) || Math.abs(q.h - p.h) > (q.st >= 0 ? 2.6 : 1.9)) continue;
      const qx = q.x - p.x,
        qs = q.s - p.s,
        qd = Math.hypot(qx, qs);
      if (qd > 3.2 || qd < 0.3) continue;
      const want = dt * b.aggr * (q.n / 12 + (q.st >= 0 ? STAIR_HUNT * (q.s > p.s ? 1.5 : 1) : 0)) * (q.me ? b.meBias : 1);
      if (rand() < want) {
        out.x = qx / qd;
        out.y = qs / qd;
        out.dash = true;
        break;
      }
    }
  }
  return out;
}

function startDash(r, p, dx, dy, emit) {
  if (p.cd > 0 || p.stun > 0 || p.fall > 0 || p.done || p.hop > 0) return false;
  if (Math.hypot(dx, dy) > 0.1) p.face = Math.atan2(dx, dy);
  p.dash = DASH_T;
  p.cd = DASH_CD + (p.me ? 0 : 2 + r.rand() * 3);
  r.stats.dash++;
  emit('dash', p);
  return true;
}

function startFall(r, p, emit, why) {
  const lost = Math.round(p.n * 0.3);
  p.n -= lost;
  p.lost = lost;
  // land on the floor below the stairs/edge, on a bouncy cloud
  let f = p.f;
  if (p.st < 0 && f > 0 && why === 'edge') f--;
  let x = clamp(p.x * 0.85, -W + 1.2, W - 1.2),
    s = floorEnd(f) - 3 - r.rand() * 4;
  [x, s] = solve(r, f, x, s);
  const to = { f, x: clamp(x, -W, W), s: clamp(s, floorS(f) + 1, floorEnd(f) - 0.5), h: f * H };
  p.from = { x: p.x, s: p.s, h: p.h };
  p.to = to;
  p.fall = p.fallDur = r.map.gadgets.lowg ? 1.7 : 1.25;
  p.st = -1;
  p.k = -1;
  p.dash = p.hop = 0;
  p.kx = p.ks = p.vx = p.vs = 0;
  r.stats.falls++;
  if (p.me) r.stats.meFalls++;
  emit('fall', p, { lost, why });
}
// scatter part of a stack as grey bricks
function spill(r, q, drop, from) {
  const list = [];
  const f = q.f;
  for (let j = 0; j < drop; j++) {
    const ang = r.rand() * Math.PI * 2,
      rr = 1.6 + r.rand() * 3.2;
    const baseS = q.st >= 0 ? floorEnd(f) - 2.5 : q.s;
    list.push(addGrey(r, f, q.x + Math.cos(ang) * rr, baseS + Math.sin(ang) * rr, from, 0.55));
  }
  return list;
}

function hit(r, a, q, emit) {
  const drop = Math.min(14, Math.ceil(q.n * 0.5));
  q.n -= drop;
  const f = q.f;
  const list = spill(r, q, drop, { x: q.x, s: q.s, h: q.h });
  const fx = Math.sin(a.face),
    fs = Math.cos(a.face);
  const k = r.map.gadgets.lowg ? 16 : 11;
  q.kx = fx * k;
  q.ks = fs * k;
  q.stun = 0.95;
  q.inv = 1.8;
  a.dash = 0;
  a.kx = -fx * 2;
  a.ks = -fs * 2;
  r.stats.hits++;
  if (q.me) r.stats.hitMe++;
  if (a.me) r.stats.meHit++;
  emit('bump', a, { q, drop, list });
  if (q.st >= 0) startFall(r, q, emit, 'stairs');
  else if (floorEnd(f) - q.s < 2.6 && fs > 0.25) startFall(r, q, emit, 'cliff');
}
// gadget hits (sweeping boom, snowball): drop part of the stack and get shoved
function knock(r, q, dirX, dirS, frac, emit, why) {
  const drop = Math.min(10, Math.ceil(q.n * frac));
  q.n -= drop;
  const list = spill(r, q, drop, { x: q.x, s: q.s, h: q.h });
  const k = r.map.gadgets.lowg ? 12 : 8;
  q.kx = dirX * k;
  q.ks = dirS * k;
  q.stun = 0.7;
  q.inv = 1.5;
  q.dash = 0;
  r.stats.sweeps++;
  if (q.me) r.stats.hitMe++;
  emit('knock', q, { drop, list, why });
}

function finish(r, p, emit) {
  r.finished.push(p);
  p.done = r.finished.length;
  p.st = -1;
  // celebration spot on the top floor so finishers never stand inside each other
  p.x = -5.6 + ((p.done - 1) % 8) * 1.6;
  p.s = floorS(TOP) + 3.5;
  p.h = TOP * H;
  emit('finish', p);
  if (r.over) return;
  const me = r.players[r.me];
  if (p.me || r.finished.length >= 3) {
    r.over = true;
    r.result = { place: me.done || rankOf(r, me), podium: order(r).slice(0, 3).map((q) => q.i), time: r.time };
    emit('over', me);
  }
}

// input: { x, y, dash } — x sideways (+right), y forward (+up the course)
export function step(r, dt, input = {}, emit = () => {}) {
  if (r.over && !r.coast) return;
  const n = Math.max(1, Math.ceil(dt / (1 / 60)));
  const h = dt / n;
  for (let j = 0; j < n && (!r.over || r.coast); j++) tick(r, h, input, emit, j === 0);
}

function gadgets(r, dt, emit) {
  const g = r.map.gadgets;
  // sweeping booms (pirate)
  r.booms.forEach((bm, f) => {
    if (!bm) return;
    const a0 = bm.a;
    bm.a += bm.w * dt;
    for (const q of r.list) {
      if (q.f !== f || q.st >= 0 || q.fall || q.done || q.inv > 0 || q.hop > 0) continue;
      const dx = q.x - bm.x,
        ds = q.s - bm.s,
        d = Math.hypot(dx, ds);
      if (d < 0.9 || d > bm.len + 0.6) continue;
      const qa = Math.atan2(ds, dx);
      const diff = Math.atan2(Math.sin(qa - bm.a), Math.cos(qa - bm.a));
      const prev = Math.atan2(Math.sin(qa - a0), Math.cos(qa - a0));
      if (Math.sign(diff) !== Math.sign(prev) && Math.abs(prev) < 1) {
        const t = Math.sign(bm.w);
        knock(r, q, -Math.sin(bm.a) * t, Math.cos(bm.a) * t, 0.2, emit, 'boom');
      }
    }
  });
  // snowballs (ice)
  if (g.snow)
    for (let f = 0; f < TOP; f++) {
      if (!g.snow[f]) continue;
      if ((r.ballT[f] -= dt) <= 0) {
        r.ballT[f] = 3.2 + r.rand() * 2.2;
        let x = 0;
        for (let tries = 0; tries < 20; tries++) {
          x = -9 + r.rand() * 18;
          if (!r.cols[f].some((o) => Math.abs(o.x - x) < (o.type === 'cyl' ? o.r : o.hx) + 1.1)) break;
        }
        r.balls.push({ f, x, s: floorEnd(f) - 0.6, warn: 1.1, id: r.gid++ });
      }
    }
  for (let j = r.balls.length - 1; j >= 0; j--) {
    const bl = r.balls[j];
    if (bl.warn > 0) {
      bl.warn -= dt;
      continue;
    }
    bl.s -= 6 * dt;
    if (bl.s < floorS(bl.f) + 0.8) {
      r.balls.splice(j, 1);
      continue;
    }
    for (const q of r.list) {
      if (q.f !== bl.f || q.st >= 0 || q.fall || q.done || q.inv > 0 || q.hop > 0) continue;
      if (Math.hypot(q.x - bl.x, q.s - bl.s) < 0.8 + R_CHAR) knock(r, q, Math.sign(q.x - bl.x || 1) * 0.7, -0.7, 0.3, emit, 'snow');
    }
  }
}

function tick(r, dt, input, emit, first) {
  r.time += dt;
  const G = r.map.gadgets;
  for (const sp of r.spots) if (sp.t > 0) sp.t -= dt;
  const sway = G.sway ? Math.sin(r.time * 0.8) : 0;
  r.sway = sway;
  for (let j = r.greys.length - 1; j >= 0; j--) {
    const g = r.greys[j];
    g.ready -= dt;
    if ((g.life -= dt) <= 0) {
      r.greys.splice(j, 1);
      continue;
    }
    if (g.ready > 0) continue;
    // bricks ride belts and slide on a rolling deck
    let gx = 0;
    for (const b of r.belts[g.f]) if (g.s > b.s0 && g.s < b.s1) gx += b.dir * 2.4;
    if (G.sway) gx += sway * G.sway[g.f] * 0.8;
    if (gx) {
      let x = clamp(g.x + gx * dt, -W + 0.6, W - 0.6),
        s = g.s;
      [x, s] = solve(r, g.f, x, s, 0.55);
      g.x = clamp(x, -W + 0.6, W - 0.6);
      g.s = clamp(s, floorS(g.f) + 1, floorEnd(g.f) - 0.8);
    }
  }
  gadgets(r, dt, emit);
  for (const p of r.list) {
    p.cd = Math.max(0, p.cd - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.inv = Math.max(0, p.inv - dt);
    p.tp = Math.max(0, p.tp - dt);
    if (p.done) {
      p.moving = 0;
      continue;
    }
    if (p.fall > 0) {
      p.fall -= dt;
      if (p.fall <= 0) {
        p.fall = 0;
        Object.assign(p, { f: p.to.f, x: p.to.x, s: p.to.s, h: p.to.h, st: -1, k: -1 });
        p.inv = 1.2;
        emit('land', p);
      }
      continue;
    }
    const inp = p.ai ? ai(r, p, dt) : input;
    if (inp.dash && (p.ai || first)) startDash(r, p, inp.x || 0, inp.y || 0, emit);
    let ix = inp.x || 0,
      iy = inp.y || 0;
    const il = Math.hypot(ix, iy);
    if (il > 1) {
      ix /= il;
      iy /= il;
    }
    const f = p.f;
    const icy = G.ice && G.ice[f] && p.st < 0;
    let vx = 0,
      vs = 0;
    if (p.hop > 0) {
      p.hop -= dt;
      vx = p.hopV[0];
      vs = p.hopV[1];
    } else if (p.dash > 0) {
      p.dash -= dt;
      const v = V * 2.7;
      vx = Math.sin(p.face) * v;
      vs = Math.cos(p.face) * v;
    } else if (p.stun <= 0) {
      const v = V * p.spd * (1 - 0.3 * Math.pow(Math.min(p.n, MAX) / MAX, 1.5));
      vx = ix * v;
      vs = iy * v;
      if (il > 0.15) p.face = Math.atan2(ix, iy);
    }
    if (icy && p.hop <= 0 && p.dash <= 0) {
      // ice: hard to start, hard to stop
      const k = 1 - Math.exp(-3.6 * dt);
      p.vx += (vx - p.vx) * k;
      p.vs += (vs - p.vs) * k;
      vx = p.vx * 1.12;
      vs = p.vs * 1.12;
    } else {
      p.vx = vx;
      p.vs = vs;
    }
    if (p.st < 0 && p.hop <= 0) {
      for (const b of r.belts[f]) if (p.s > b.s0 && p.s < b.s1) vx += b.dir * 2.6;
      if (G.sway) vx += sway * G.sway[f];
    }
    const kd = Math.exp(-5 * dt);
    vx += p.kx;
    vs += p.ks;
    p.kx *= kd;
    p.ks *= kd;
    p.moving = Math.hypot(vx, vs);
    let x = p.x + vx * dt,
      s = p.s + vs * dt;
    if (f >= TOP) {
      p.x = clamp(x, -W, W);
      p.s = clamp(s, floorS(f) + 0.5, floorS(f) + 16);
      continue;
    }
    if (p.st < 0) {
      if (Math.abs(x) > W) {
        if (Math.hypot(p.kx, p.ks) > 3 && Math.abs(x) > W + 0.3) {
          p.x = clamp(x, -W - 0.6, W + 0.6);
          startFall(r, p, emit, 'edge');
          continue;
        }
        x = clamp(x, -W, W);
      }
      if (s < floorS(f) + 0.6) s = floorS(f) + 0.6;
      if (p.hop > 0 && s > floorEnd(f) - 0.4) s = floorEnd(f) - 0.4;
      if (s > floorEnd(f)) {
        const k = r.lanes[f].findIndex((ln) => Math.abs(x - ln.c) <= ln.hw - 0.2);
        if (k >= 0) {
          p.st = k;
          p.k = -1;
        } else if (Math.hypot(p.kx, p.ks) > 3 && s > floorEnd(f) + 0.3) {
          p.x = x;
          p.s = s;
          startFall(r, p, emit, 'cliff');
          continue;
        } else s = floorEnd(f);
      }
      if (p.st < 0) {
        [x, s] = solve(r, f, x, s);
        x = clamp(x, -W, W);
        s = clamp(s, floorS(f) + 0.6, floorEnd(f));
        if (insideSolid(r, f, x, s)) [x, s] = solve(r, f, x, s);
      }
    }
    if (p.st >= 0) {
      const lanes = r.lanes[f],
        ln = lanes[p.st];
      if (x > ln.c + ln.hw || x < ln.c - ln.hw) {
        const dir = x > ln.c ? 1 : -1,
          nb = lanes[p.st + dir];
        if (nb && Math.abs(nb.c - ln.c) - nb.hw - ln.hw < 0.95) {
          p.st += dir;
          p.k = Math.min(p.k, Math.floor((s - floorEnd(f)) / stepD(r, f)) - 1);
          x = clamp(x, nb.c - nb.hw, nb.c + nb.hw);
          emit('hop', p);
        } else x = clamp(x, ln.c - ln.hw, ln.c + ln.hw);
      }
      if (s < floorEnd(f)) {
        p.st = -1;
        p.k = -1;
        [x, s] = solve(r, f, clamp(x, -W, W), s);
      } else {
        const sd = stepD(r, f),
          st = r.stairs[f][p.st];
        const k = Math.min(st.length - 1, Math.floor((s - floorEnd(f)) / sd));
        let fell = false;
        while (k > p.k) {
          const nx = p.k + 1,
            own = st[nx];
          if (own !== p.i) {
            // a rival's step is a shortcut: half a brick (two stolen steps = 1 brick)
            const steal = own >= 0 && own < 8;
            const paid = steal && p.half > 0 ? ((p.half = 0), true) : p.n > 0 ? (p.n--, (p.half = steal ? 0.5 : p.half), true) : false;
            if (paid) {
              st[nx] = p.i;
              if (steal) r.stats.steals++;
              emit('paint', p, { f, lane: p.st, k: nx, prev: own });
            } else if (nx >= 3) {
              p.x = x;
              p.s = s;
              r.stats.bounces++;
              startFall(r, p, emit, 'empty');
              fell = true;
              break;
            } else {
              s = floorEnd(f) + nx * sd - 0.05;
              p.ks = -7;
              p.stun = 0.35;
              r.stats.bounces++;
              emit('bounce', p);
              if (s < floorEnd(f)) {
                // bounced right off the first step: back on the floor
                p.st = -1;
                p.k = -1;
                [x, s] = solve(r, f, clamp(x, -W, W), s);
              }
              break;
            }
          }
          p.k = nx;
        }
        if (fell) continue;
        if (k < p.k) p.k = k;
        if (s >= floorS(f + 1)) {
          p.f = f + 1;
          p.st = -1;
          p.k = -1;
          p.x = clamp(x, -W, W);
          p.s = Math.max(s, floorS(f + 1) + 0.6);
          p.h = p.f * H;
          p.vx = p.vs = 0;
          emit('floor', p);
          if (p.f === TOP) finish(r, p, emit);
          continue;
        }
      }
    }
    p.x = x;
    p.s = s;
    p.h = p.st >= 0 ? f * H + clamp((s - floorEnd(f)) / L, 0, 1) * H : f * H;
    if (p.st >= 0) continue;
    // pads and portals
    if (p.hop <= 0 && p.dash <= 0 && p.stun <= 0)
      for (const pd of r.pads[f])
        if (Math.hypot(pd.x - p.x, pd.s - p.s) < 0.9) {
          const fx = Math.sin(p.face),
            fs = Math.max(0.35, Math.cos(p.face));
          const l = Math.hypot(fx, fs);
          p.hop = 0.6;
          p.hopV = [(fx / l) * 8.5, (fs / l) * 8.5];
          r.stats.hops++;
          emit('pad', p, pd);
          break;
        }
    if (p.tp <= 0)
      for (const pt of r.portals[f])
        for (const [a, b] of [
          [pt.a, pt.b],
          [pt.b, pt.a],
        ])
          if (p.tp <= 0 && Math.hypot(a.x - p.x, a.s - p.s) < 0.85) {
            emit('portal', p, { from: a, to: b });
            const dirS = b.s > floorS(f) + D / 2 ? -1 : 1;
            let nx = b.x,
              ns = b.s + dirS * 1.3;
            [nx, ns] = solve(r, f, nx, ns);
            p.x = clamp(nx, -W, W);
            p.s = clamp(ns, floorS(f) + 0.6, floorEnd(f) - 0.2);
            p.kx = p.ks = p.vx = p.vs = 0;
            p.tp = 1.6;
            r.stats.portals++;
          }
    // pick up
    if (p.n < MAX) {
      for (const sp of r.spots)
        if (sp.f === f && sp.c === p.i && sp.t <= 0 && Math.abs(sp.x - p.x) < 1.2 && Math.abs(sp.s - p.s) < 1.2 && Math.hypot(sp.x - p.x, sp.s - p.s) < 1.2) {
          sp.t = RESPAWN + f * 0.4;
          p.n++;
          emit('get', p, sp);
          if (p.n >= MAX) break;
        }
      for (let j = r.greys.length - 1; j >= 0 && p.n < MAX; j--) {
        const g = r.greys[j];
        if (g.f === f && g.ready <= 0 && Math.hypot(g.x - p.x, g.s - p.s) < 1.2) {
          r.greys.splice(j, 1);
          p.n++;
          emit('get', p, g);
        }
      }
    }
  }
  // dash hits + separation (characters never overlap)
  const ps = r.list;
  for (let it = 0; it < 4; it++)
  for (let a = 0; a < ps.length; a++) {
    const p = ps[a];
    if (p.fall || p.done) continue;
    for (let b = a + 1; b < ps.length; b++) {
      const q = ps[b];
      if (q.fall || q.done || q.f !== p.f || Math.abs(q.h - p.h) > 2.6) continue;
      const dx = q.x - p.x,
        ds = q.s - p.s,
        d = Math.hypot(dx, ds);
      if (it === 0 && d < SEP + 0.25) {
        if (p.dash > 0 && q.inv <= 0 && q.dash <= 0) {
          hit(r, p, q, emit);
          continue;
        }
        if (q.dash > 0 && p.inv <= 0 && p.dash <= 0) {
          hit(r, q, p, emit);
          continue;
        }
      }
      if (d < SEP && Math.abs(q.h - p.h) < 1.2) {
        let push = (SEP - d) / 2,
          ux = d > 1e-4 ? dx / d : 1,
          us = d > 1e-4 ? ds / d : 0;
        if (p.st >= 0 && p.st === q.st) {
          // two on one stair lane: step aside so they can pass
          ux = dx > 0.05 ? 1 : dx < -0.05 ? -1 : a % 2 ? 1 : -1;
          us = 0;
          push = Math.max(0, (SEP - Math.abs(dx)) / 2) * (d < SEP ? 1 : 0);
        }
        sepMove(r, p, -ux * push, -us * push);
        sepMove(r, q, ux * push, us * push);
      }
    }
  }
}
// separation push that respects stairs lanes, floor bounds and solids
function sepMove(r, p, dx, ds) {
  const f = p.f;
  let x = p.x + dx,
    s = p.s + ds;
  if (p.st >= 0) {
    const ln = r.lanes[f][p.st];
    x = clamp(x, ln.c - ln.hw, ln.c + ln.hw);
    s = clamp(s, floorEnd(f), floorS(f + 1) - 0.01);
  } else if (f < TOP) {
    [x, s] = solve(r, f, clamp(x, -W, W), clamp(s, floorS(f) + 0.6, floorEnd(f)));
    x = clamp(x, -W, W);
    s = clamp(s, floorS(f) + 0.6, floorEnd(f));
  }
  p.x = x;
  p.s = s;
}
// moving gadget parts for the view
export function boomTip(bm) {
  return [bm.x + Math.cos(bm.a) * bm.len, bm.s + Math.sin(bm.a) * bm.len];
}
