// 山路：控制点 → 平滑中线（弧长、朝向、曲率、高度），加一张网格索引快速找最近点。纯数学，可在 Node 里跑。
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let v = seed >>> 0; return () => (v = (Math.imul(1664525, v) + 1013904223) >>> 0) / 4294967296; }
const cat = (a, b, c, d, t) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

// 之字形盘山路：legs 段横向直道，段间发卡弯，一路往 +z 下山
export function serpentine({legs, span = 11, gap = 16, wiggle = 0, seed = 1, runway = 0}) {
  const R = rng(seed), pts = [[-span - 13, -12], [-span - 9, -6], [-span - 1, -1]];
  for (let i = 0; i < legs; i++) {
    const z = i * gap, dir = i % 2 ? -1 : 1;
    const xs = [-span, -span / 3, span / 3, span].map(x => x * dir);
    xs.forEach((x, j) => { if (i === 0 && j === 0) return; pts.push([x, z + (j === 1 || j === 2 ? (R() - .5) * 2 * wiggle : 0)]); });
    if (i < legs - 1) {
      // 半圆发卡弯：圆心在直道末端外侧，半径 = 段距的一半
      const r = gap / 2, cx = dir * span, cz = z + r;
      for (const deg of [-55, -25, 0, 25, 55]) { const a = deg * Math.PI / 180; pts.push([cx + dir * r * Math.cos(a) * 1.05, cz + r * Math.sin(a)]); }
    }
  }
  const lastDir = (legs - 1) % 2 ? -1 : 1, zEnd = (legs - 1) * gap;
  pts.push([lastDir * (span + 8), zEnd + .5], [lastDir * (span + 16), zEnd + 3]);
  if (runway) for (let i = 1; i <= 3; i++) pts.push([lastDir * (span + 16 + i * runway / 3), zEnd + 3 + i * .3]);
  else pts.push([lastDir * (span + 22), zEnd + 8]);
  return pts;
}

// 无尽山路：很多段直道，每段长短不一，越往下 S 弯越多
export function endlessCtrl(legs, seed, gap = 16) {
  const R = rng(seed), k = gap / 16, pts = [[-30 * k, -14 * k], [-26 * k, -8 * k], [-18 * k, -1 * k]];
  let xStart = -16 * k;
  for (let i = 0; i < legs; i++) {
    const z = i * gap, dir = i % 2 ? -1 : 1, span = (13 + R() * 7) * k, xEnd = dir * span;
    const wig = Math.min(3.2, i * .09) * (R() < .7 ? 1 : 0);
    if (i > 0) pts.push([xStart, z]);
    pts.push([mix(xStart, xEnd, .34), z + (R() - .5) * 2 * wig], [mix(xStart, xEnd, .67), z + (R() - .5) * 2 * wig], [xEnd, z]);
    const r = gap / 2, cz = z + r;
    for (const deg of [-55, -25, 0, 25, 55]) { const a = deg * Math.PI / 180; pts.push([xEnd + dir * r * Math.cos(a) * 1.05, cz + r * Math.sin(a)]); }
    xStart = xEnd;
  }
  return pts;
}

// 分区山路：盘山发卡弯（松林）和各种“往下冲”的路段轮流来。
// 下冲路段从发卡弯的末端拐 90° 朝山下，按自己的弯法一路往下，再拐 90° 接回盘山路。
export const DOWNHILL = {
  village: {len: 230, amp: 9, wave: 78, grade: .16},   // 圣诞小镇：大 S 弯，两边是小房子
  lake: {len: 200, amp: 13, wave: 170, grade: 0},      // 冰湖：平的，一整片冰
  mud: {len: 200, amp: 6.5, wave: 46, grade: .2},      // 融雪泥路：连续小 S 弯 + 泥坑
  canyon: {len: 240, amp: 5, wave: 95, grade: .3},     // 冰峡谷：加速冰道
  jump: {len: 230, amp: 1.2, wave: 115, grade: .26},   // 跳台：几乎直冲，路上有跳台
};
export const ZONE_ORDER = ['village', 'jump', 'lake', 'mud', 'canyon'];
export function zonedCtrl(seed, gap = 16, cycles = 3) {
  const R = rng(seed), k = gap / 16, r = gap / 2, pts = [[-30 * k, -14 * k], [-26 * k, -8 * k], [-18 * k, -1 * k]], zones = [];
  let x = -16 * k, z = 0, dir = 1, legNo = 0;
  pts.push([x, z]);
  function zigzag(legs) {
    zones.push({type: 'forest', at: pts.length - 1, z0: z});
    for (let i = 0; i < legs; i++, legNo++) {
      const span = (13 + R() * 7) * k, xEnd = dir * span, wig = Math.min(3.2 * k, legNo * .09 * k, Math.abs(xEnd - x) * .07) * (R() < .7 ? 1 : 0);
      pts.push([mix(x, xEnd, .34), z + (R() - .5) * 2 * wig], [mix(x, xEnd, .67), z + (R() - .5) * 2 * wig], [xEnd, z]);
      x = xEnd;
      if (i < legs - 1) {
        for (const deg of [-55, -25, 0, 25, 55]) { const a = deg * Math.PI / 180; pts.push([xEnd + dir * r * Math.cos(a) * 1.05, z + r + r * Math.sin(a)]); }
        z += gap; dir = -dir; pts.push([x, z]);
      }
    }
  }
  function downhill(type) {
    const D = DOWNHILL[type];
    // 拐 90° 朝山下
    for (const deg of [-55, -25]) { const a = deg * Math.PI / 180; pts.push([x + dir * r * Math.cos(a), z + r + r * Math.sin(a)]); }
    x += dir * r; z += r; pts.push([x, z]);
    const L = D.len * k, xs = x, xe = -Math.sign(xs || 1) * (10 + R() * 4) * k, n = Math.round(L / (4.5 * k)), ph = R() < .5 ? 0 : Math.PI;
    zones.push({type, at: pts.length - 1, z0: z, z1: z + L, grade: D.grade});
    for (let j = 1; j <= n; j++) {
      const u = j / n, sm = u * u * (3 - 2 * u), env = Math.sin(Math.PI * u) ** 2;
      pts.push([mix(xs, xe, sm) + D.amp * k * Math.sin(2 * Math.PI * u * L / (D.wave * k) + ph) * env, z + u * L]);
    }
    x = xe; z += L;
    // 拐 90° 回到横着走的盘山路，朝另一边开
    dir = x > 0 ? -1 : 1;
    for (const deg of [35, 65]) { const a = deg * Math.PI / 180; pts.push([x + dir * r - dir * r * Math.cos(a), z + r * Math.sin(a)]); }
    x += dir * r; z += r; pts.push([x, z]);
  }
  zigzag(4);
  for (let c = 0; c < cycles; c++) {
    const order = [...ZONE_ORDER];
    if (c) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const type of order) { downhill(type); zigzag((c ? 3 : 2) + (R() < .5 ? 1 : 0)); }
  }
  return {pts, zones};
}
// 高度表：按 z 给每一段坡度（盘山路用默认坡度，下冲路段用自己的），平滑后积分成高度
export function makeHeight(spans, slope, zMin, zMax) {
  const z0 = Math.floor(zMin) - 40, n = Math.ceil(zMax - z0) + 80, g = new Float32Array(n).fill(slope);
  for (const s of spans) for (let i = Math.max(0, Math.floor(s.z0 - z0)); i < Math.min(n, Math.ceil(s.z1 - z0)); i++) g[i] = s.grade;
  const sm = new Float32Array(n), W = 14;
  for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - W); j <= Math.min(n - 1, i + W); j++) { a += g[j]; c++; } sm[i] = a / c; }
  const H = new Float32Array(n); for (let i = 1; i < n; i++) H[i] = H[i - 1] + (sm[i - 1] + sm[i]) / 2;
  const at0 = H[clamp(-z0, 0, n - 1) | 0];
  return z => { const f = clamp(z - z0, 0, n - 1.001), i = Math.floor(f); return H[i] + (H[i + 1] - H[i]) * (f - i) - at0; };
}

export function buildPath(ctrl, slope) {
  const P = [ctrl[0], ...ctrl, ctrl.at(-1)], path = [], knots = [];
  const hgt = typeof slope === 'function' ? slope : z => slope * z;
  let s = 0, prev = null;
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 36; k++) {
    const t = k / 36, x = cat(P[i - 1][0], P[i][0], P[i + 1][0], P[i + 2][0], t), z = cat(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1], t);
    if (prev) { const d = Math.hypot(x - prev.x, z - prev.z); if (k === 0) knots[i - 1] = s + d; if (d < .05) continue; s += d; } else knots[i - 1] = 0;
    prev = {x, z, s}; path.push(prev);
  }
  knots[ctrl.length - 1] = s;
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 2)], b = path[Math.min(path.length - 1, i + 2)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    path[i].tx = (b.x - a.x) / L; path[i].tz = (b.z - a.z) / L; path[i].yaw = Math.atan2(path[i].tx, path[i].tz);
  }
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 3)], b = path[Math.min(path.length - 1, i + 3)];
    let d = b.yaw - a.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    path[i].k = d / Math.max(.01, b.s - a.s);
    path[i].y = -hgt(path[i].z);
  }
  // 网格索引：每 3 米一格，存附近的中线点
  const G = 3, grid = new Map(), keyOf = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  path.forEach((p, i) => { for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const key = (Math.floor(p.x / G) + dx) + ',' + (Math.floor(p.z / G) + dz); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); } });
  const length = path.at(-1).s;
  function at(sv) {
    sv = clamp(sv, 0, length);
    let lo = 0, hi = path.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].s <= sv) lo = m; else hi = m; }
    const a = path[lo], b = path[hi], t = (sv - a.s) / Math.max(1e-6, b.s - a.s);
    const tx = mix(a.tx, b.tx, t), tz = mix(a.tz, b.tz, t), L = Math.hypot(tx, tz);
    return {x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), y: mix(a.y, b.y, t), tx: tx / L, tz: tz / L, nx: tz / L, nz: -tx / L, k: mix(a.k, b.k, t), yaw: Math.atan2(tx, tz), s: sv};
  }
  // 最近中线点；远离道路（>6 米）时只给个大概距离
  function nearest(x, z) {
    const list = grid.get(keyOf(x, z));
    if (!list) return {p: null, d: 99, side: 0};
    let best = 1e9, bi = -1;
    for (const i of list) { const p = path[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
    const p = path[bi];
    return {p, d: Math.sqrt(best), side: (x - p.x) * p.tz - (z - p.z) * p.tx};
  }
  const xs = path.map(p => p.x), zs = path.map(p => p.z);
  return {path, length, knots, height: hgt, at, nearest, bounds: {x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs)}};
}
