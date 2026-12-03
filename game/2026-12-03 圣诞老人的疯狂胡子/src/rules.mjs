// 纯规则：关卡生成、胡子预算、机关、移动/回拖。没有画面，node 里也能跑（tools/bot.mjs）。
// 关卡生成和预算公式沿用 V1.4，保证每关都有一条“拿全礼物再到门口”的路线。

export const W = 9, H = 10, START = { x: 4.5, y: 9.5 };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const key = (x, y) => y * W + x;
const center = i => ({ x: i % W + .5, y: Math.floor(i / W) + .5 });

export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// 4 个章节轮换：工坊 / 饼干厨房 / 包装间 / 驯鹿棚
export const THEMES = ['workshop', 'kitchen', 'wrapping', 'stable'];
export const chapterOf = n => Math.floor((n - 1) / 4) % THEMES.length;

function bfs(block, s) {
  const q = [s], d = Array(W * H).fill(-1), prev = Array(W * H).fill(-1); d[s] = 0;
  for (let j = 0; j < q.length; j++) {
    const i = q[j], x = i % W, y = i / W | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const u = x + dx, v = y + dy, n = key(u, v);
      if (u < 0 || u >= W || v < 0 || v >= H || block[n] || d[n] >= 0) continue;
      d[n] = d[i] + 1; prev[n] = i; q.push(n);
    }
  }
  return { d, prev };
}

export const GIFT_COLORS = ['#d8343f', '#1f8f6e', '#2f63c4', '#9b4fc2', '#e39a1f', '#e2603a'];

export function generate(n, seed) {
  const r = rng(seed + n * 97423);
  for (let attempt = 0; attempt < 300; attempt++) {
    const b = Array(W * H).fill(false), obs = [], start = key(4, 9), end = key(1 + Math.floor(r() * 7), 0);
    const count = Math.min(14, 5 + Math.floor(n * .65));
    for (let k = 0; k < count * 4 && obs.length < count; k++) {
      const x = Math.floor(r() * W), y = 1 + Math.floor(r() * 8), w = r() < .32 ? 2 : 1, h = r() < .22 ? 2 : 1;
      if (x + w > W || y + h > 9) continue;
      const cells = []; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cells.push(key(i, j));
      if (cells.some(i => b[i]) || cells.some(i => i === start)) continue;
      cells.forEach(i => b[i] = true); obs.push({ x, y, w, h, type: Math.floor(r() * 6) });
    }
    const base = bfs(b, start); if (base.d[end] < 0) continue;
    const candidates = base.d.map((d, i) => ({ d, i })).filter(o => o.d >= 2 && o.i !== end && Math.floor(o.i / W) > 0 && Math.floor(o.i / W) < 9);
    if (candidates.length < 12) continue;
    const g = [], ng = Math.min(6, 3 + Math.floor((n - 1) / 3));
    for (let k = 0; k < ng; k++) {
      const pool = candidates.filter(o => !g.includes(o.i) && g.every(i => dist(center(i), center(o.i)) >= 1.8));
      if (!pool.length) break; g.push(pool[Math.floor(r() * pool.length)].i);
    }
    if (g.length !== ng) continue;
    const nodes = [start, ...g, end], blockedExit = b.slice(); blockedExit[end] = true;
    const maps = nodes.map(i => bfs(blockedExit, i)), exitMaps = nodes.map(i => bfs(b, i));
    let bestLen = Infinity, order = [];
    (function perm(cur, remaining, len, ord) {
      if (!remaining.length) { const ed = exitMaps[cur].d[end]; if (ed < 0) return; const t = len + ed; if (t < bestLen) { bestLen = t; order = ord.slice(); } return; }
      for (const j of remaining) { const d = maps[cur].d[nodes[j]]; if (d >= 0 && len + d < bestLen) perm(j, remaining.filter(i => i !== j), len + d, [...ord, j]); }
    })(0, g.map((_, i) => i + 1), 0, []);
    if (!isFinite(bestLen) || bestLen > 52) continue;
    const route = [start]; let cur = 0;
    for (const target of [...order, nodes.length - 1]) {
      let at = nodes[target]; const seg = [];
      while (at !== nodes[cur]) { seg.push(at); at = (target === nodes.length - 1 ? exitMaps : maps)[cur].prev[at]; }
      route.push(...seg.reverse()); cur = target;
    }
    const budget = bestLen * (1 + Math.max(.065, .22 - .009 * n)) + .55;
    return {
      b, obs, seed, bestLen, baseBudget: budget, budget, theme: chapterOf(n),
      gifts: g.map((i, k) => ({ ...center(i), id: k, got: false, gold: k === ng - 1 && n > 1, shape: (k + n) % 6, color: GIFT_COLORS[k] })),
      exit: center(end), route: route.map(center),
    };
  }
  throw Error('Could not generate room ' + n);
}

// ---------- 机关 ----------
export const PENALTY = { train: 1.2, blade: 1.1, mouse: .7, crate: .55, fan: .85, laser: .8 };
export const RADIUS = { train: .46, crate: .44, laser: .43, blade: .39, fan: .38, mouse: .32 };
export const penalty = h => PENALTY[h.kind] || .65;
// 每种机关第一次出现的房间（用来做“新机关”提示）
export const INTRO = { train: 2, blade: 3, mouse: 4, crate: 5, fan: 7, laser: 9 };

export function makeHazards(l, n) {
  const r = rng(l.seed + n * 89471), items = [], occupied = new Set();
  const safe = (x, y) => x >= 0 && x < W && y >= 1 && y < 9 && !l.b[key(x, y)] && l.gifts.every(g => dist(g, { x: x + .5, y: y + .5 }) > .8) && !occupied.has(key(x, y));
  function lane(kind, len) {
    const candidates = [];
    for (let y = 1; y < 9; y++) for (let x = 0; x < W; x++) for (const vertical of [false, true]) {
      const cells = Array.from({ length: len }, (_, i) => ({ x: x + (vertical ? 0 : i), y: y + (vertical ? i : 0) }));
      if (cells.every(p => safe(p.x, p.y))) candidates.push(cells);
    }
    if (!candidates.length) return;
    const cells = candidates[Math.floor(r() * candidates.length)]; cells.forEach(p => occupied.add(key(p.x, p.y)));
    const a = cells[0], b = cells.at(-1);
    items.push({ kind, a: { x: a.x + .5, y: a.y + .5 }, b: { x: b.x + .5, y: b.y + .5 }, phase: r() * 6.28, speed: Math.min(2.4, .78 + n * .048), spent: false, id: items.length });
  }
  if (n >= 2) lane('train', 3); if (n >= 3) lane('blade', 3); if (n >= 4) lane('mouse', 2); if (n >= 5) lane('crate', 3);
  if (n >= 7) lane('fan', 2); if (n >= 9) lane('laser', 2); if (n >= 11) lane('train', 3); if (n >= 14) lane('blade', 3);
  if (n >= 17) lane('mouse', 2); if (n >= 21) lane('fan', 2); if (n >= 25) lane('laser', 2);
  return items;
}
export function hazardPos(h, time) {
  const t = time * h.speed + h.phase, f = h.kind === 'laser' ? .5 : .5 + .5 * Math.sin(t * (h.kind === 'mouse' ? 1.65 : 1));
  return { x: h.a.x + (h.b.x - h.a.x) * f, y: h.a.y + (h.b.y - h.a.y) * f, f };
}
// 速度方向（+1 朝 b，-1 朝 a），给模型转身用
export function hazardDir(h, time) {
  if (h.kind === 'laser') return 1;
  const k = h.kind === 'mouse' ? 1.65 : 1, t = time * h.speed + h.phase;
  return Math.cos(t * k) >= 0 ? 1 : -1;
}
export const laserOn = (h, time) => Math.sin(time * h.speed * 1.7 + h.phase) > .15;

// ---------- 一局 ----------
export function createState(n, seed) {
  const level = generate(n, seed), hazards = makeHazards(level, n);
  level.budget = level.baseBudget + hazards.reduce((v, h) => v + penalty(h), 0);
  return { room: n, level, hazards, path: [{ ...START }], used: 0, damage: 0, time: 0, status: 'play', hits: 0 };
}
export const remaining = s => s.level.budget - s.used - s.damage;
export const tip = s => s.path[s.path.length - 1];

export function solid(level, p) {
  if (p.x < .14 || p.x > 8.86 || p.y < .14 || p.y > 9.86) return true;
  for (const o of level.obs) if (p.x > o.x - .10 && p.x < o.x + o.w + .10 && p.y > o.y - .10 && p.y < o.y + o.h + .10) return true;
  return false;
}

function hazardContact(s, p, ev) {
  for (const h of s.hazards) {
    if (h.spent) continue;
    if (h.kind === 'laser' && !laserOn(h, s.time)) continue;
    const q = hazardPos(h, s.time);
    if (dist(p, q) > (RADIUS[h.kind] || .35)) continue;
    h.spent = true; s.damage += penalty(h); s.hits++;
    ev.push({ type: 'hit', h, at: { x: p.x, y: p.y }, amount: penalty(h) });
  }
}

function checkPickups(s, ev) {
  const t = tip(s);
  for (const g of s.level.gifts) if (!g.got && dist(t, g) < .34) { g.got = true; ev.push({ type: 'gift', g }); }
  if (dist(t, s.level.exit) < .35) { s.status = 'won'; ev.push({ type: 'win' }); }
}

// 朝目标拉胡子。碰到家具会沿边滑，长度用完会“绷住”（不会直接判输，可以往回拖）。
export function move(s, target, ev = []) {
  if (s.status !== 'play') return ev;
  const p0 = tip(s), d = dist(p0, target);
  if (d < .009) return ev;
  const left = remaining(s);
  if (left <= .0005) { ev.push({ type: 'taut' }); return ev; }
  const steps = Math.ceil(d / .055);
  let prev = p0;
  for (let i = 1; i <= steps; i++) {
    const want = { x: p0.x + (target.x - p0.x) * i / steps, y: p0.y + (target.y - p0.y) * i / steps };
    let q = want;
    if (solid(s.level, q)) {
      // 沿家具边滑：只走 x 或只走 y
      const qx = { x: want.x, y: prev.y }, qy = { x: prev.x, y: want.y };
      const okx = !solid(s.level, qx) && dist(qx, prev) > .004, oky = !solid(s.level, qy) && dist(qy, prev) > .004;
      if (okx && oky) q = dist(qx, target) < dist(qy, target) ? qx : qy;
      else if (okx) q = qx; else if (oky) q = qy;
      else { ev.push({ type: 'blocked', at: prev }); break; }
    }
    let step = dist(prev, q);
    if (step < .0005) continue;
    const room = remaining(s);
    if (step > room) {
      if (room < .002) { ev.push({ type: 'taut' }); break; }
      q = { x: prev.x + (q.x - prev.x) * room / step, y: prev.y + (q.y - prev.y) * room / step }; step = room;
    }
    hazardContact(s, q, ev);
    s.used += step; s.path.push(q); prev = q;
    checkPickups(s, ev);
    if (s.status !== 'play') break;
    if (remaining(s) <= .002) { ev.push({ type: 'taut' }); break; }
  }
  return ev;
}

// 每帧：机关时间前进，机关自己撞上停着的胡子尖也算
export function tick(s, dt, ev = []) {
  if (s.status !== 'play') return ev;
  s.time += dt;
  if (s.path.length > 1) hazardContact(s, tip(s), ev);
  return ev;
}

function regift(s, ev) {
  for (const g of s.level.gifts) if (g.got && !s.path.some(p => dist(p, g) < .34)) { g.got = false; ev.push({ type: 'ungift', g }); }
}
// 把胡子收回到第 i 个点（回拖）
export function retractTo(s, i, ev = []) {
  if (s.status !== 'play') return ev;
  i = clamp(i | 0, 0, s.path.length - 1);
  if (i >= s.path.length - 1) return ev;
  let back = 0;
  for (let k = s.path.length - 1; k > i; k--) back += dist(s.path[k], s.path[k - 1]);
  s.path.length = i + 1; s.used = Math.max(0, s.used - back);
  ev.push({ type: 'rewind', amount: back });
  regift(s, ev);
  return ev;
}
// 按长度收回（结算后“唰”地收回去用）
export function retractBy(s, amount) {
  while (s.path.length > 1 && amount > 0) {
    const p = s.path.at(-1), q = s.path.at(-2), d = dist(p, q);
    if (d <= amount) { s.path.pop(); s.used -= d; amount -= d; }
    else { s.path[s.path.length - 1] = { x: p.x + (q.x - p.x) * amount / d, y: p.y + (q.y - p.y) * amount / d }; s.used -= amount; amount = 0; }
  }
  s.used = Math.max(0, s.used);
}

// 离 p 最近的胡子上的点；fromTipMax 限制只在胡子尖往回一段里找
export function nearestOnPath(s, p, fromTipMax = Infinity) {
  let best = -1, bd = Infinity, arc = 0;
  for (let i = s.path.length - 1; i >= 0; i--) {
    if (i < s.path.length - 1) arc += dist(s.path[i], s.path[i + 1]);
    if (arc > fromTipMax) break;
    const d = dist(s.path[i], p); if (d < bd) { bd = d; best = i; }
  }
  let arcTo = 0; for (let k = s.path.length - 1; k > best && best >= 0; k--) arcTo += dist(s.path[k], s.path[k - 1]);
  return { i: best, d: bd, arc: arcTo };
}

export function result(s) {
  const got = s.level.gifts.filter(g => g.got), all = got.length === s.level.gifts.length;
  const giftPts = got.reduce((v, g) => v + (g.gold ? 250 : 100), 0);
  const spare = Math.round(Math.max(0, remaining(s) / s.level.budget) * 100);
  return { got: got.length, total: s.level.gifts.length, all, giftPts, spare, award: giftPts + 100 + spare, stars: all ? 3 : got.length ? 2 : 1 };
}
