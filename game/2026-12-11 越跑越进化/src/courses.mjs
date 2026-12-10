// The eight courses of 越跑越进化. Pure data + geometry (no DOM, no three.js).
// Each loop is drawn from a polar sketch r(θ) (a few harmonics) and scaled to a target lap length,
// so it never crosses itself. Features are anchored at a fraction of the lap ("at") and a sideways
// spot: a number (fraction of the half width, + = right), 'out' (outside of the bend there, the
// greedy spot), 'in' (inside, on the racing line) or 'c' (centre).
import { buildLoop, buildPath, frameAt, wrap, DS } from './track.mjs';

export const TIER_NAMES = ['三轮车', '卡丁车', '越野车', '跑车', '火箭车'];

export const COURSES = [
  {
    id: 'town', name: '小镇街道', theme: 'town', ai: 0.86, pay: 1, laps: 3, width: 15, target: 520,
    shape: { sx: 1.35, sz: 0.85, h: [[2, 0.1, 0.4], [3, 0.08, 1.2]] },
    goal: { kind: 'tier', n: 3, label: '变成跑车' },
    shortcut: { bay: [1.2, 0.34, 0.5], from: 0.37, to: 0.63, tier: 1, kind: 'alley' },
    pads: [{ at: 0.12, d: 0 }, { at: 0.62, d: 0.35 }, { at: 0.86, d: -0.35 }],
    ramps: [{ at: 0.52 }],
    obstacles: [{ at: 0.2, d: 0.7, kind: 'cone' }, { at: 0.205, d: 0.55, kind: 'cone' }, { at: 0.7, d: -0.6, kind: 'cone' }, { at: 0.705, d: -0.75, kind: 'cone' }, { at: 0.47, d: 0.75, kind: 'crate' }],
    hazards: [],
    parts: [[0.08, 'c'], [0.17, 'out'], [0.24, 'out'], [0.33, 0.95, 3, 'sc'], [0.45, 'c'], [0.52, 0, 3, 'air'], [0.58, 'out'], [0.66, 'in'], [0.74, 'out'], [0.8, -0.2], [0.9, 'out'], [0.96, 'in']]
  },
  {
    id: 'beach', name: '海边公路', theme: 'beach', ai: 0.84, pay: 1.15, laps: 3, width: 15, target: 540,
    shape: { sx: 1.25, sz: 0.9, h: [[2, 0.14, 2.2], [3, 0.1, 0.3]] },
    goal: { kind: 'shortcut', n: 2, label: '抄近道×2' },
    shortcut: { bay: [3.7, 0.34, 0.5], from: 0.3, to: 0.56, tier: 2, kind: 'sand' },
    ledges: [{ from: 0.1, to: 0.32, side: 'out' }],
    gaps: [{ at: 0.4, len: 7 }],
    pads: [{ at: 0.05, d: 0 }, { at: 0.85, d: 0.4 }],
    zones: [{ at: 0.18, len: 30, d: -0.75, w: 6, kind: 'sand' }],
    obstacles: [{ at: 0.5, d: -0.5, kind: 'ball' }, { at: 0.9, d: 0.6, kind: 'ball' }, { at: 0.27, d: 0.5, kind: 'crate' }],
    hazards: [{ kind: 'roller', at: 0.78, every: 4.5, obj: 'ball', soft: true }],
    parts: [[0.08, 'c'], [0.15, 'out'], [0.22, 'out'], [0.29, 'out'], [0.4, 0, 3, 'air'], [0.47, 'in'], [0.53, 'out'], [0.66, 0.95, 3, 'sc'], [0.79, 0.4], [0.88, 'out'], [0.95, 'c']]
  },
  {
    id: 'forest', name: '森林泥路', theme: 'forest', ai: 0.93, pay: 1.3, laps: 3, width: 14, target: 560,
    shape: { sx: 1.15, sz: 1.0, h: [[3, 0.16, 0.9], [4, 0.07, 0.2]] },
    goal: { kind: 'clean', label: '零退化进前三' },
    shortcut: { bay: [0.9, 0.34, 0.5], from: 0.16, to: 0.42, tier: 2, kind: 'mud' },
    zones: [{ at: 0.35, len: 26, d: 0.45, w: 7, kind: 'mud' }, { at: 0.62, len: 22, d: -0.4, w: 7, kind: 'mud' }, { at: 0.86, len: 18, d: 0, w: 6, kind: 'mud' }],
    pads: [{ at: 0.03, d: 0 }, { at: 0.5, d: -0.4 }],
    ramps: [{ at: 0.75 }],
    obstacles: [{ at: 0.45, d: 0.65, kind: 'stump', hard: true }, { at: 0.56, d: -0.7, kind: 'stump', hard: true }, { at: 0.94, d: 0.7, kind: 'stump', hard: true }],
    hazards: [{ kind: 'roller', at: 0.31, every: 5, obj: 'log' }, { kind: 'roller', at: 0.68, every: 5.5, obj: 'log' }],
    parts: [[0.07, 'c'], [0.19, 0.95, 3, 'sc'], [0.33, 'out'], [0.37, 0.45], [0.43, 'out'], [0.53, 'in'], [0.6, 'out'], [0.64, -0.4], [0.75, 0, 3, 'air'], [0.83, 'out'], [0.92, 'out']]
  },
  {
    id: 'desert', name: '沙漠峡谷', theme: 'desert', ai: 0.96, pay: 1.45, laps: 3, width: 15, target: 580,
    shape: { sx: 1.3, sz: 0.9, h: [[2, 0.12, 1.4], [3, 0.12, 2.6]] },
    goal: { kind: 'jumps', n: 6, label: '飞跃×6' },
    shortcut: { bay: [4.2, 0.34, 0.5], from: 0.35, to: 0.61, tier: 3, kind: 'canyon' },
    gaps: [{ at: 0.18, len: 7 }, { at: 0.45, len: 8 }],
    ramps: [{ at: 0.92 }],
    pads: [{ at: 0.08, d: 0 }, { at: 0.38, d: 0.35 }],
    zones: [{ at: 0.55, len: 24, d: 0.75, w: 6, kind: 'sand' }, { at: 0.25, len: 20, d: -0.75, w: 6, kind: 'sand' }],
    obstacles: [{ at: 0.3, d: 0.6, kind: 'cactus', hard: true }, { at: 0.6, d: -0.65, kind: 'cactus', hard: true }],
    hazards: [{ kind: 'roller', at: 0.34, every: 4, obj: 'tumble', soft: true }, { kind: 'drop', at: 0.58, every: 4.2, obj: 'rock' }],
    parts: [[0.06, 'c'], [0.13, 'out'], [0.18, 0, 3, 'air'], [0.27, 'out'], [0.35, 'in'], [0.45, 0, 3, 'air'], [0.53, 'out'], [0.6, 'out'], [0.74, 0.95, 3, 'sc'], [0.86, 'out'], [0.92, 0, 3, 'air']]
  },
  {
    id: 'snow', name: '雪山盘山路', theme: 'snow', ai: 0.9, pay: 1.6, laps: 3, width: 14, target: 600,
    shape: { sx: 1.1, sz: 1.05, h: [[3, 0.2, 0.5], [5, 0.05, 1.0]] },
    goal: { kind: 'boosts', n: 5, label: '漂移喷射×5' },
    shortcut: { bay: [2.6, 0.34, 0.5], from: 0.18, to: 0.44, tier: 2, kind: 'tunnel' },
    zones: [{ at: 0.15, len: 26, d: 0, w: 8, kind: 'ice' }, { at: 0.66, len: 24, d: 0.4, w: 6, kind: 'ice' }],
    pads: [{ at: 0.04, d: 0 }, { at: 0.3, d: -0.3 }],
    ramps: [{ at: 0.88 }],
    obstacles: [{ at: 0.24, d: 0.7, kind: 'snowman', hard: true }, { at: 0.95, d: -0.7, kind: 'snowman', hard: true }],
    hazards: [{ kind: 'roller', at: 0.35, every: 4.5, obj: 'snowball' }, { kind: 'roller', at: 0.84, every: 5, obj: 'snowball' }],
    parts: [[0.07, 'c'], [0.13, 'out'], [0.2, 'out'], [0.27, 'in'], [0.37, 'out'], [0.49, 0.95, 3, 'sc'], [0.6, 'c'], [0.68, 'out'], [0.76, 'out'], [0.88, 0, 3, 'air'], [0.93, 'out']]
  },
  {
    id: 'city', name: '夜城霓虹', theme: 'city', ai: 0.96, pay: 1.8, laps: 3, width: 15, target: 600,
    shape: { sx: 1.35, sz: 0.85, h: [[2, 0.1, 2.8], [4, 0.08, 0.7]] },
    goal: { kind: 'finishTier', n: 4, label: '火箭车冲线' },
    shortcut: { bay: [4.4, 0.34, 0.5], from: 0.37, to: 0.63, tier: 3, kind: 'skyway' },
    pads: [{ at: 0.04, d: 0 }, { at: 0.17, d: -0.4 }, { at: 0.33, d: 0.4 }, { at: 0.5, d: 0 }, { at: 0.62, d: -0.4 }, { at: 0.93, d: 0.3 }],
    ramps: [{ at: 0.42 }],
    obstacles: [{ at: 0.25, d: 0.55, kind: 'cone' }, { at: 0.252, d: 0.75, kind: 'cone' }, { at: 0.58, d: -0.7, kind: 'barrier', hard: true }],
    hazards: [{ kind: 'roller', at: 0.28, every: 4.2, obj: 'taxi' }, { kind: 'roller', at: 0.66, every: 4.6, obj: 'taxi' }],
    parts: [[0.07, 'c'], [0.13, 'out'], [0.21, 'out'], [0.3, 'in'], [0.37, 'out'], [0.42, 0, 3, 'air'], [0.53, 'out'], [0.6, 'in'], [0.78, 0.95, 3, 'sc'], [0.9, 'out'], [0.97, 'c']]
  },
  {
    id: 'volcano', name: '火山', theme: 'volcano', ai: 1.02, pay: 2, laps: 3, width: 15, target: 620,
    shape: { sx: 1.2, sz: 0.95, h: [[2, 0.12, 0.2], [3, 0.14, 1.9]] },
    goal: { kind: 'clean', label: '零退化进前三' },
    shortcut: { bay: [1.9, 0.34, 0.5], from: 0.36, to: 0.62, tier: 4, kind: 'lavafly' },
    ledges: [{ from: 0.55, to: 0.72, side: 'out' }],
    zones: [{ at: 0.12, len: 18, d: 0.7, w: 5, kind: 'lava' }, { at: 0.8, len: 18, d: -0.7, w: 5, kind: 'lava' }],
    gaps: [{ at: 0.22, len: 8 }],
    pads: [{ at: 0.05, d: 0 }, { at: 0.5, d: 0 }],
    obstacles: [{ at: 0.65, d: 0.6, kind: 'rock', hard: true }],
    hazards: [{ kind: 'drop', at: 0.6, every: 3.6, obj: 'lava' }, { kind: 'drop', at: 0.9, every: 4, obj: 'lava' }, { kind: 'roller', at: 0.75, every: 5, obj: 'boulder' }],
    parts: [[0.07, 'c'], [0.13, 0.7], [0.22, 0, 3, 'air'], [0.27, 'out'], [0.38, 0.95, 3, 'sc'], [0.52, 'in'], [0.6, 'out'], [0.68, 'out'], [0.8, -0.7], [0.86, 'out'], [0.95, 'in']]
  },
  {
    id: 'space', name: '太空轨道', theme: 'space', ai: 1.0, pay: 2.3, laps: 3, width: 15, target: 640, gravity: 0.6,
    shape: { sx: 1.25, sz: 1.0, h: [[2, 0.12, 1.1], [3, 0.12, 0.1], [4, 0.05, 2.0]] },
    goal: { kind: 'finishTier', n: 4, label: '火箭车冲线' },
    shortcut: { bay: [3.5, 0.34, 0.5], from: 0.28, to: 0.54, tier: 4, kind: 'starfly' },
    ledges: [{ from: 0.12, to: 0.24, side: 'out' }, { from: 0.78, to: 0.9, side: 'out' }],
    gaps: [{ at: 0.4, len: 9 }, { at: 0.68, len: 9 }],
    pads: [{ at: 0.04, d: 0 }, { at: 0.38, d: 0.4 }, { at: 0.93, d: -0.3 }],
    obstacles: [{ at: 0.2, d: 0.5, kind: 'crystal', hard: true }],
    hazards: [{ kind: 'roller', at: 0.42, every: 4.5, obj: 'asteroid' }, { kind: 'drop', at: 0.84, every: 3.8, obj: 'meteor' }],
    parts: [[0.07, 'c'], [0.15, 'out'], [0.2, -0.5], [0.4, 0, 3, 'air'], [0.36, 'out'], [0.68, 0, 3, 'air'], [0.6, 'in'], [0.44, 0.95, 3, 'sc'], [0.76, 'out'], [0.84, 'out'], [0.95, 'c']]
  }
];
export const courseById = id => COURSES.find(c => c.id === id) || COURSES[0];

// Each course is drawn like a turtle: straights ['S', length] and arcs ['T', degrees(+left), radius],
// scaled to the target lap length, closed by spreading the tiny closure error, then lifted by a
// height profile [[lap fraction, height]...]. Self-crossings (figure-8, the snow spiral) pass over
// each other on bridges.
export const LAYOUTS = {
  town: { segs: [['S', 110], ['T', 90, 30], ['S', 50], ['T', 45, 35], ['T', -45, 35], ['S', 30], ['T', 90, 30], ['S', 140], ['T', 90, 30], ['S', 70], ['T', 90, 30], ['S', 30]], h: [[0, 0], [0.08, 0], [0.13, 3.5], [0.18, 0], [0.45, 0], [0.55, 5], [0.62, 2], [0.68, 4.5], [0.75, 0]] },
  beach: { segs: [['S', 140], ['T', 60, 60], ['T', -40, 50], ['T', 40, 50], ['S', 40], ['T', 160, 26], ['S', 80], ['T', -30, 60], ['T', 30, 60], ['S', 60], ['T', 140, 45]], h: [[0, 0], [0.1, 0], [0.3, 7], [0.48, 9], [0.6, 4], [0.7, 0], [0.82, 2.5], [0.9, 0]] },
  forest: { segs: [['S', 60], ['T', 70, 30], ['T', -70, 30], ['T', 90, 28], ['S', 40], ['T', -60, 30], ['T', 150, 24], ['S', 50], ['T', -50, 35], ['T', 50, 35], ['T', 90, 30], ['S', 30], ['T', -30, 40], ['T', 30, 40], ['T', 90, 35], ['S', 20]], h: [[0, 0], [0.1, 0], [0.16, 3], [0.22, 0.5], [0.3, 4], [0.38, 1], [0.5, 5], [0.6, 2], [0.68, 4], [0.78, 0.5], [0.86, 3], [0.94, 0]] },
  desert: { segs: [['S', 160], ['T', 120, 40], ['S', 80], ['T', -60, 45], ['S', 30], ['T', 120, 35], ['S', 120], ['T', 90, 40], ['S', 30], ['T', 90, 40]], h: [[0, 0], [0.06, 0], [0.12, 4], [0.18, 0.5], [0.24, 4.5], [0.3, 0], [0.5, 2], [0.62, 6], [0.7, 1], [0.76, 5], [0.84, 0]] },
  snow: { segs: [['S', 100], ['T', 420, 32], ['S', 90], ['T', 150, 45], ['S', 40], ['T', -90, 30], ['T', 180, 24], ['T', -90, 30], ['S', 40], ['T', 150, 45]], h: [[0, 0], [0.06, 0], [0.3, 6], [0.4, 8], [0.62, 18], [0.72, 17], [0.92, 2], [1, 0]] },
  city: { segs: [['S', 60], ['T', 270, 38], ['S', 120], ['T', -270, 38], ['S', 60]], head: 45, h: [[0, 0], [0.08, 0], [0.34, 9], [0.66, 9], [0.92, 0], [1, 0]] },
  volcano: { segs: [['S', 100], ['T', 90, 30], ['T', -90, 30], ['S', 40], ['T', 200, 34], ['S', 60], ['T', -60, 40], ['T', 130, 35], ['S', 50], ['T', 90, 40]], h: [[0, 0], [0.1, 0], [0.3, 6], [0.45, 11], [0.55, 9], [0.65, 4], [0.8, 0]] },
  space: { segs: [['S', 90], ['T', 90, 35], ['S', 40], ['T', 90, 35], ['T', -90, 30], ['S', 30], ['T', 90, 30], ['S', 60], ['T', 180, 40], ['S', 40]], h: [[0, 0], [0.12, 0], [0.25, 12], [0.4, 3], [0.55, 14], [0.7, 6], [0.85, 9], [0.95, 0]] }
};
export function turtle(lay, target) {
  const raw = [];
  let x = 0, z = 0, hd = (lay.head || 0) * Math.PI / 180;
  // Start halfway down the first straight so the closing seam sits on a straight too.
  let segs0 = (lay.segs[0][0] === 'S' ? [['S', lay.segs[0][1] / 2], ...lay.segs.slice(1), ['S', lay.segs[0][1] / 2]] : lay.segs).map(a => [...a]);
  // Close the loop by stretching the two most different straights (solve a 2x2), keeping the shape.
  {
    let cx = 0, cz = 0, h = hd; const dirs = [];
    for (const [i, sg] of segs0.entries()) {
      if (sg[0] === 'S') { dirs.push([i, Math.cos(h), Math.sin(h)]); cx += Math.cos(h) * sg[1]; cz += Math.sin(h) * sg[1]; }
      else { const a = sg[1] * Math.PI / 180, n = 90; for (let j = 0; j < n; j++) { const da = a / n; cx += Math.cos(h - da / 2) * sg[2] * Math.abs(da); cz += Math.sin(h - da / 2) * sg[2] * Math.abs(da); h -= da; } }
    }
    let best = null;
    for (const A of dirs) for (const B of dirs) { if (A[0] >= B[0]) continue; const det = A[1] * B[2] - A[2] * B[1]; if (Math.abs(det) < 0.3) continue; const la = (-cx * B[2] + cz * B[1]) / det, lb = (A[1] * -cz - A[2] * -cx) / det; const na = segs0[A[0]][1] + la, nb = segs0[B[0]][1] + lb; if (na < 12 || nb < 12) continue; const cost = Math.abs(la) + Math.abs(lb); if (!best || cost < best.cost) best = { cost, A: A[0], B: B[0], na, nb }; }
    if (best) { segs0[best.A][1] = best.na; segs0[best.B][1] = best.nb; }
  }
  raw.push([x, z]);
  for (const sg of segs0) {
    if (sg[0] === 'S') { const n = Math.max(1, Math.round(sg[1] / 6)); for (let i = 0; i < n; i++) { x += Math.cos(hd) * sg[1] / n; z += Math.sin(hd) * sg[1] / n; raw.push([x, z]); } }
    else { const ang = sg[1] * Math.PI / 180, R = sg[2], n = Math.max(2, Math.round(Math.abs(ang) * R / 6)); for (let i = 0; i < n; i++) { const da = ang / n; x += Math.cos(hd - da / 2) * R * Math.abs(da); z += Math.sin(hd - da / 2) * R * Math.abs(da); hd -= da; raw.push([x, z]); } }
  }
  // Close: spread the end error back along the path.
  const ex = x - raw[0][0], ez = z - raw[0][1];
  raw.pop();
  let len = 0; const acc = [0]; for (let i = 1; i < raw.length; i++) { len += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]); acc.push(len); }
  const total = len + Math.hypot(raw[0][0] - x, raw[0][1] - z);
  const k = target / total;
  const H = lay.h, hAt = u => { for (let i = 0; i < H.length - 1; i++) if (u >= H[i][0] && u <= H[i + 1][0]) { const t = (u - H[i][0]) / (H[i + 1][0] - H[i][0] || 1), e = t * t * (3 - 2 * t); return H[i][1] + (H[i + 1][1] - H[i][1]) * e; } const l = H[H.length - 1]; return u > l[0] ? l[1] + (H[0][1] - l[1]) * ((u - l[0]) / (1 - l[0])) : H[0][1]; };
  const out = raw.map((p, i) => { const u = acc[i] / total; return [(p[0] - ex * u) * k, (p[1] - ez * u) * k, hAt(u)]; });
  const h0 = (lay.head || 0) * Math.PI / 180, dx = Math.cos(h0), dz = Math.sin(h0);
  while (out.length > 4) { const q = out[out.length - 1]; if (Math.hypot(q[0] - out[0][0], q[1] - out[0][1]) < 8 * k && (q[0] - out[0][0]) * dx + (q[1] - out[0][1]) * dz > -3 * k) out.pop(); else break; }
  return out;
}
export const NODES = 48;

const fr = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] };
// The best straight-ish chord that cuts a big chunk of lap and stays clear of every other road.
function findShortcut(F, w) {
  const o = () => ({ p: [], T: [], U: [], R: [] });
  let best = null;
  for (let f0 = 0.1; f0 < 0.8; f0 += 0.01) for (let span = 0.1; span <= 0.24; span += 0.02) {
    const a = f0 * F.L, b = (f0 + span) * F.L; if (b > F.L * 0.92) continue;
    const fa = frameAt(F, a + 20, o()), fb = frameAt(F, b - 20, o());
    const mid = [(fa.p[0] + fb.p[0]) / 2, (fa.p[2] + fb.p[2]) / 2];
    const sa = Math.sign((mid[0] - fa.p[0]) * fa.R[0] + (mid[1] - fa.p[2]) * fa.R[2]) || 1, sb = Math.sign((mid[0] - fb.p[0]) * fb.R[0] + (mid[1] - fb.p[2]) * fb.R[2]) || 1;
    const A = [fa.p[0] + fa.R[0] * sa * 11.5, fa.p[2] + fa.R[2] * sa * 11.5], B = [fb.p[0] + fb.R[0] * sb * 11.5, fb.p[2] + fb.R[2] * sb * 11.5];
    const save = (b - a) - (Math.hypot(A[0] - B[0], A[1] - B[1]) + 44);
    if (best && save <= best.save) continue;
    if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 30) continue;
    let clear = 1e9; for (let t = 0; t <= 1.001; t += 0.1) { const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t; for (let i = 0; i < F.n; i += 3) clear = Math.min(clear, Math.hypot(x - F.px[i], z - F.pz[i])); }
    if (clear < 11) continue;
    best = { from: f0, to: f0 + span, save };
  }
  return best || { from: 0.4, to: 0.5 };
}
function shortcutPath(F, sc, w) {
  const L = F.L, a = sc.a, b = sc.a + sc.len, bw = sc.bw || 8;
  const mid = (() => { const A = frameAt(F, a, { p: [], T: [], U: [], R: [] }).p, B = frameAt(F, b, { p: [], T: [], U: [], R: [] }).p; return [(A[0] + B[0]) / 2, 0, (A[2] + B[2]) / 2]; })();
  const sideAt = s => { const f = frameAt(F, s, fr); return Math.sign((mid[0] - f.p[0]) * f.R[0] + (mid[2] - f.p[2]) * f.R[2]) || 1; };
  const sa = sideAt(a + 20), sb = sideAt(b - 20);
  const dmA = sa * (w / 2 - bw / 2 + 1), dmB = sb * (w / 2 - bw / 2 + 1);
  const at = (s, d) => { const f = frameAt(F, s, fr); return [f.p[0] + f.R[0] * d, f.p[1], f.p[2] + f.R[2] * d]; };
  const p2 = at(a + 20, dmA + sa * 7), q2 = at(b - 20, dmB + sb * 7);
  const pts = [at(a, dmA), at(a + 6, dmA), at(a + 12, dmA + sa * 1.5), p2];
  for (let k = 1; k < 4; k++) { const t = k / 4; pts.push([p2[0] + (q2[0] - p2[0]) * t, p2[1] + (q2[1] - p2[1]) * t, p2[2] + (q2[2] - p2[2]) * t]); }
  pts.push(q2, at(b - 12, dmB + sb * 1.5), at(b - 6, dmB), at(b, dmB));
  const P = buildPath(pts, bw);
  return { F: P, a, b, bw, dmA, dmB, sideA: sa, sideB: sb, tier: sc.tier, kind: sc.kind, gate: 9, saving: (b - a) - P.L };
}

const BUILT = {};
export function courseTrack(id) {
  if (BUILT[id]) return BUILT[id];
  const def = courseById(id), w = def.width;
  let F = buildLoop(turtle(LAYOUTS[def.id], def.target), w, 2.6);
  F = buildLoop(turtle(LAYOUTS[def.id], def.target * def.target / F.L), w, 2.6);
  const L = F.L, half = w / 2;
  const S = at => wrap(at * L, L);
  if (def.shortcut) Object.assign(def.shortcut, findShortcut(F, w));
  F.def = def;
  const kAt = s => { let k = 0; for (let o = -10; o <= 10; o += 2) k += frameAt(F, s + o, fr).k; return k; };
  const side = (spec, s) => {
    if (typeof spec === 'number') return spec * (half - 1.2);
    if (spec === 'c') return 0;
    const k = kAt(s), sg = Math.abs(k) < 0.02 ? 1 : Math.sign(k);
    return (spec === 'out' ? -sg : sg) * (half - 1.6);
  };
  F.shortcut = def.shortcut ? shortcutPath(F, { ...def.shortcut, a: S(def.shortcut.from), len: (def.shortcut.to - def.shortcut.from) * L }, w) : null;
  F.gaps = (def.gaps || []).map(g => ({ s: S(g.at), len: g.len }));
  F.ramps = (def.ramps || []).map(r => ({ s: S(r.at) }));
  F.pads = (def.pads || []).map(p => ({ s: S(p.at), d: p.d * (half - 2), w: 3 }));
  F.zones = (def.zones || []).map(z => ({ s: S(z.at), len: z.len, d: z.d * (half - z.w / 2), w: z.w, kind: z.kind }));
  F.obstacles = (def.obstacles || []).map(o => ({ s: S(o.at), d: o.d * (half - 1), r: o.kind === 'cone' ? 0.45 : o.kind === 'ball' ? 0.8 : 0.85, kind: o.kind, hard: !!o.hard }));
  F.hazards = (def.hazards || []).map(h => ({ ...h, s: S(h.at) }));
  F.ledges = (def.ledges || []).map(l => { const a = S(l.from), len = (l.to - l.from) * L; let k = 0; for (let s = a; s < a + len; s += 4) k += frameAt(F, s, fr).k; return { a, b: wrap(a + len, L), side: l.side === 'out' ? -(Math.sign(k) || 1) : l.side }; });
  F.gravity = def.gravity || 1;
  // Crests: sharp tops of hills throw you into the air at speed.
  F.crests = [];
  for (let s = 40; s < L - 20; s += 2) {
    const y0 = frameAt(F, s - 10, fr).p[1], y1 = frameAt(F, s, fr).p[1], y2 = frameAt(F, s + 10, fr).p[1];
    if (y1 > y0 + 0.8 && y1 > y2 + 0.8 && y1 >= frameAt(F, s - 2, fr).p[1] && y1 >= frameAt(F, s + 2, fr).p[1] && !F.crests.some(c => Math.abs(c.s - s) < 30)) F.crests.push({ s });
  }
  // Part trails. 'sc' trails sit on the shortcut, 'air' ones float over a jump.
  F.parts = [];
  let kind = 0;
  // Every race opens with three parts straight down the middle: the first transform comes in ~4 s.
  for (let i = 0; i < 3; i++) F.parts.push({ br: -1, s: 26 + i * 6, d: 0, h: 0, kind: kind++ % 4 });
  for (const [at, spec, n = 2, tag] of def.parts) {
    const s0 = S(at);
    for (let i = 0; i < n; i++) {
      if (tag === 'sc' && F.shortcut) { const P = F.shortcut.F; F.parts.push({ br: 0, s: P.L * 0.35 + i * 5, d: 0, h: 0, kind: kind++ % 4 }); continue; }
      const s = wrap(s0 + i * 4, L);
      if (tag === 'air') { const g = F.gaps.find(g => Math.abs(g.s - s0) < 12) || F.ramps.find(r => Math.abs(r.s - s0) < 12); const base = g ? g.s : s0; F.parts.push({ br: -1, s: wrap(base + 3 + i * 3.2, L), d: 0, h: 2.6 + Math.sin((i + 0.5) / n * Math.PI) * 0.8, kind: kind++ % 4 }); continue; }
      F.parts.push({ br: -1, s, d: side(spec, s0), h: 0, kind: kind++ % 4 });
    }
  }
  return (BUILT[id] = F);
}
// Where the start grid sits (s just behind the line).
export const GRID = [[-6, -3.2], [-6, 3.2], [-12, -4.8], [-12, 0], [-12, 4.8], [-18, 0]];
export { DS };
