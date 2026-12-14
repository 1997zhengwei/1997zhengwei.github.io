// 摩天楼救援 — the building's static parts, pure (no three): the view merges them into meshes and
// tools/audit-clip.mjs checks the very same boxes against the walking lane, civilians and cameras.
// Part: [geometry, [x,y,z], [sx,sy,sz], colour, [rx,ry,rz], patternId]
import { FH, DEPTH, HW, HELI_X, stairX } from './rules.mjs';
export const LANE = 1.2; // the hero walks here (z)
export const CLANE = 0.45; // waiting civilians stand here
const ZF = DEPTH / 2;
// six building themes: walls (per floor), floor colours, outside, trim, sky
export const THEMES = [
  { walls: ['#ffe9c7', '#d9f0d8', '#ffd9cf', '#dcecff', '#fff2b8'], floor: ['#d9a46a', '#c98f5a'], facade: '#e07a5a', trim: '#fff1dc', sky: ['#4aa8ff', '#ffe1bf', '#ffd59a'], night: 0 },
  { walls: ['#e8f6f6', '#ffffff', '#dff0ff', '#e9f9ef'], floor: ['#bfe2e0', '#e4efef'], facade: '#eef3f6', trim: '#36b5a8', sky: ['#3d95f0', '#d4ecff', '#fff2dc'], night: 0 },
  { walls: ['#fff0a8', '#d8f2c4', '#ffe0c0', '#cdeaff'], floor: ['#c9935a', '#e0b070'], facade: '#e48b4e', trim: '#ffe7a8', sky: ['#2f9cff', '#cfefff', '#fff0b0'], night: 0 },
  { walls: ['#f6e2c8', '#e9c6c6', '#fff4e0', '#e2d2f0'], floor: ['#a0343c', '#c45a4a'], facade: '#d8c09a', trim: '#b78a3a', sky: ['#5a6ad8', '#ffb38a', '#ff9a6a'], night: 0.15 },
  { walls: ['#d8def0', '#cfd8e8', '#e6dcf2', '#d2e6ee'], floor: ['#8a96b0', '#6a7894'], facade: '#8aa0bc', trim: '#ff5ab0', sky: ['#3a2f7a', '#e07ab8', '#ff9a8a'], night: 0.45 },
  { walls: ['#e6eef6', '#dfe8f2', '#eef0f4', '#d8ecf6'], floor: ['#7d8ea6', '#a6b4c6'], facade: '#4f8fd0', trim: '#cfe6ff', sky: ['#14204a', '#5a5ab8', '#ff8a5a'], night: 0.8 },
];

export function floorParts(r, f, th, rnd) {
  const P = []; // parts with pattern id in the 6th slot
  const y0 = f * FH;
  const wall = th.walls[f % th.walls.length];
  const sxUp = f < r.N ? stairX(f) : null,
    sxDn = f > 0 ? stairX(f - 1) : null;
  // slab (top at y0): bands so the stairwell / holes are real openings
  const SL = 0.36;
  const band = (z0, z1, holes) => {
    let xs = [[-HW - 0.4, HW + 0.4]];
    for (const [a, b] of holes) {
      const out = [];
      for (const [u, v] of xs) {
        if (b <= u || a >= v) out.push([u, v]);
        else {
          if (a > u) out.push([u, a]);
          if (b < v) out.push([b, v]);
        }
      }
      xs = out;
    }
    for (const [u, v] of xs) P.push(['box', [(u + v) / 2, y0 - SL / 2, (z0 + z1) / 2], [v - u, SL, z1 - z0], th.floor[f % 2], [0, 0, 0], 2]);
  };
  if (f > 0) {
    band(-0.35, ZF, []);
    band(-2.0, -0.35, r.holes[f] != null ? [[r.holes[f] - 0.95, r.holes[f] + 0.95]] : []);
    band(-ZF, -2.0, sxDn != null ? [[sxDn - 1.75, sxDn + 1.75]] : []);
    // front edge trim + ceiling underside colour band
    P.push(['box', [0, y0 - SL / 2, ZF + 0.02], [2 * HW + 0.8, SL + 0.02, 0.1], th.trim]);
    if (r.holes[f] != null) {
      const hx = r.holes[f];
      for (let k = 0; k < 5; k++) P.push(['box', [hx - 0.9 + k * 0.45, y0 - 0.1, -1.2 + (k % 2 ? 0.5 : -0.5)], [0.35, 0.12, 0.9], '#8a5a3a', [0.3 * (k % 2 ? 1 : -1), 0.3, 0.2]]);
    }
  } else {
    P.push(['box', [0, -0.2, 0], [2 * HW + 0.8, 0.4, DEPTH], th.floor[0], [0, 0, 0], 2]);
    P.push(['box', [0, -0.2, ZF + 0.02], [2 * HW + 0.8, 0.42, 0.1], th.trim]);
  }
  if (f >= r.N) return P;
  // back wall + side walls (with a window opening near the front of each side)
  const yb = y0,
    yt = y0 + FH - SL;
  P.push(['box', [0, (yb + yt) / 2, -ZF - 0.15], [2 * HW + 0.8, yt - yb, 0.3], wall, [0, 0, 0], 1]);
  for (const s of [-1, 1]) {
    const x = s * (HW + 0.2);
    const zo0 = 0.6,
      zo1 = 3.0,
      yo0 = yb + 0.9,
      yo1 = yb + 3.6;
    P.push(['box', [x, (yb + yt) / 2, (-ZF + zo0) / 2], [0.4, yt - yb, zo0 + ZF], wall, [0, 0, 0], 1]);
    P.push(['box', [x, (yb + yt) / 2, (zo1 + ZF) / 2], [0.4, yt - yb, ZF - zo1], wall, [0, 0, 0], 1]);
    P.push(['box', [x, (yb + yo0) / 2, (zo0 + zo1) / 2], [0.4, yo0 - yb, zo1 - zo0], wall, [0, 0, 0], 1]);
    P.push(['box', [x, (yo1 + yt) / 2, (zo0 + zo1) / 2], [0.4, yt - yo1, zo1 - zo0], wall, [0, 0, 0], 1]);
    // the outside skin
    P.push(['box', [s * (HW + 0.42), (yb + yt + SL) / 2, (-ZF + zo0) / 2], [0.06, FH, zo0 + ZF], th.facade, [0, 0, 0], 4]);
    P.push(['box', [x, yo0 - 0.04, (zo0 + zo1) / 2], [0.62, 0.1, zo1 - zo0 + 0.2], '#ffffff']); // sill
    P.push(['box', [x, yo1 + 0.05, (zo0 + zo1) / 2], [0.5, 0.1, zo1 - zo0 + 0.1], '#ffffff']);
    // front pillar
    P.push(['box', [s * (HW + 0.2), y0 + FH / 2 - SL / 2, ZF - 0.05], [0.5, FH - SL, 0.2], th.trim]);
  }
  // back windows with frames, sills, glass and curtains (two per floor, centre)
  for (const wx of [-1.55, 1.55]) {
    const wy = y0 + 2.5;
    P.push(['box', [wx, wy, -ZF + 0.02], [1.5, 1.7, 0.06], '#ffffff']);
    P.push(['box', [wx, wy, -ZF + 0.05], [1.3, 1.5, 0.04], '#8fc8f0', [0, 0, 0], 3]);
    P.push(['box', [wx, wy, -ZF + 0.08], [0.06, 1.5, 0.04], '#ffffff']);
    P.push(['box', [wx, wy - 0.88, -ZF + 0.12], [1.7, 0.1, 0.22], '#ffffff']);
    const cu = ['#ff8a7a', '#7ab8ff', '#ffd25a', '#9ad88a', '#c8a0ff'][(f * 3 + (wx > 0 ? 1 : 0)) % 5];
    P.push(['box', [wx - 0.62, wy + 0.05, -ZF + 0.14], [0.32, 1.6, 0.06], cu]);
    P.push(['box', [wx + 0.62, wy + 0.05, -ZF + 0.14], [0.32, 1.6, 0.06], cu]);
  }
  // stairs from this floor up: along the back wall, rising left → right
  if (sxUp != null) {
    const n = 10,
      x0 = sxUp - 1.6,
      dx = 3.2 / n,
      rise = FH / n;
    for (let k = 0; k < n; k++) P.push(['box', [x0 + (k + 0.5) * dx, y0 + (k + 0.5) * rise * 0.5 + rise * k * 0.5, -2.7], [dx + 0.02, rise * (k + 1), 1.3], k % 2 ? '#c8b8a8' : '#d8cab8']);
    P.push(['box', [sxUp, y0 + FH / 2 + 0.9, -2.02], [3.7, 0.1, 0.1], '#6a4a3a', [0, 0, Math.atan2(FH, 3.2)]]);
    for (let k = 0; k <= 3; k++) P.push(['box', [x0 + k * 1.07, y0 + (k * 1.07 * FH) / 3.2 + 0.45, -2.02], [0.07, 0.9, 0.07], '#6a4a3a']);
  }
  // ceiling lamps
  for (const lx of [-2.6, 2.6]) {
    P.push(['box', [lx, yt - 0.25, -0.9], [0.04, 0.5, 0.04], '#3a3a46']);
    P.push(['half', [lx, yt - 0.62, -0.9], [0.42, 0.24, 0.42], '#fff2c8', [Math.PI, 0, 0]]);
  }
  // furniture for the theme, in the middle of the back (stairs take the sides)
  themeProps(P, r.B.theme, f, y0, rnd);
  // corner plants
  for (const s of [-1, 1]) {
    if (rnd() < 0.6) P.push(['cyl', [s * 7.4, y0 + 0.3, -2.9], [0.28, 0.6, 0.28], '#d8734a'], ['ball', [s * 7.4, y0 + 0.95, -2.9], [0.45, 0.6, 0.45], '#4ab05a'], ['ball', [s * 7.3, y0 + 1.35, -2.8], [0.3, 0.4, 0.3], '#6ad06a']);
  }
  return P;
}
function themeProps(P, th, f, y0, rnd) {
  const z = -2.75;
  const k = (f * 7 + th) % 3;
  const wood = '#b8834a',
    dark = '#4a4a5a';
  if (th === 0) {
    if (k === 0) P.push(['rbox', [0, y0 + 0.4, z], [2.6, 0.8, 0.9], '#ff8a6a'], ['rbox', [0, y0 + 0.9, z - 0.35], [2.6, 0.9, 0.25], '#ff8a6a'], ['rbox', [-1.25, y0 + 0.65, z], [0.25, 0.7, 0.9], '#e86a4a'], ['rbox', [1.25, y0 + 0.65, z], [0.25, 0.7, 0.9], '#e86a4a'], ['rbox', [0, y0 + 0.2, -1.4], [1.2, 0.4, 0.6], wood]);
    else if (k === 1) P.push(['rbox', [-0.8, y0 + 0.9, z], [1.0, 1.8, 0.7], '#f4f4f8'], ['rbox', [-0.8, y0 + 1.3, z + 0.36], [0.06, 0.4, 0.04], '#8a8a96'], ['rbox', [0.7, y0 + 0.45, z], [1.6, 0.9, 0.7], wood], ['rbox', [0.7, y0 + 0.93, z], [1.7, 0.08, 0.8], '#f0e0c8'], ['cyl', [0.4, y0 + 1.05, z], [0.18, 0.18, 0.18], '#5a5a66']);
    else P.push(['rbox', [0, y0 + 0.3, z + 0.1], [2.4, 0.5, 1.1], '#ffffff'], ['rbox', [0, y0 + 0.75, z - 0.45], [2.4, 1.0, 0.15], wood], ['rbox', [-0.6, y0 + 0.6, z + 0.2], [0.7, 0.2, 0.5], '#ffd2e0'], ['rbox', [0.4, y0 + 0.58, z + 0.25], [1.2, 0.12, 0.8], '#8ab8ff']);
  } else if (th === 1) {
    P.push(['rbox', [-0.6, y0 + 0.45, z + 0.1], [2.2, 0.3, 1.0], '#ffffff'], ['rbox', [-0.6, y0 + 0.62, z + 0.1], [2.1, 0.1, 0.95], '#9fd8e8'], ['rbox', [-1.6, y0 + 0.75, z + 0.1], [0.1, 0.9, 1.0], '#c8d4dc'], ['rbox', [-0.6, y0 + 0.2, z + 0.1], [2.0, 0.08, 0.9], '#c8d4dc']);
    P.push(['cyl', [1.2, y0 + 0.9, z + 0.4], [0.03, 1.8, 0.03], '#c8d4dc'], ['rbox', [1.2, y0 + 1.7, z + 0.4], [0.25, 0.35, 0.1], '#bfe8ff'], ['rbox', [2.1, y0 + 0.7, z - 0.1], [0.8, 1.4, 0.6], '#ffffff'], ['rbox', [2.1, y0 + 1.1, z + 0.21], [0.3, 0.1, 0.02], '#ff4a5a'], ['rbox', [2.1, y0 + 1.1, z + 0.21], [0.1, 0.3, 0.02], '#ff4a5a']);
  } else if (th === 2) {
    P.push(['rbox', [0, y0 + 2.1, -ZF + 0.08], [3.4, 1.4, 0.08], '#2f6a4a'], ['rbox', [0, y0 + 1.36, -ZF + 0.16], [3.5, 0.08, 0.2], wood]);
    for (const dx of [-1.6, 0, 1.6]) P.push(['rbox', [dx, y0 + 0.62, -1.7], [1.1, 0.08, 0.7], wood], ['rbox', [dx, y0 + 0.3, -1.7], [0.1, 0.6, 0.1], dark], ['rbox', [dx, y0 + 0.25, -1.2], [0.5, 0.06, 0.45], '#4ab0ff']);
  } else if (th === 3) {
    P.push(['rbox', [-0.4, y0 + 0.35, z + 0.15], [2.4, 0.6, 1.2], '#fff4ea'], ['rbox', [-0.4, y0 + 1.0, z - 0.45], [2.6, 1.3, 0.2], '#a0343c'], ['rbox', [-0.4, y0 + 0.68, z + 0.35], [2.3, 0.12, 0.8], '#c45a4a'], ['rbox', [1.5, y0 + 0.35, z], [0.6, 0.7, 0.6], wood], ['cyl', [1.5, y0 + 0.95, z], [0.08, 0.5, 0.08], '#ffcf3a'], ['cone', [1.5, y0 + 1.35, z], [0.3, 0.35, 0.3], '#fff2c8']);
  } else if (th === 4) {
    P.push(['rbox', [-0.4, y0 + 0.5, z + 0.2], [2.6, 1.0, 0.8], '#3a3a5a'], ['rbox', [-0.4, y0 + 1.02, z + 0.2], [2.7, 0.08, 0.9], '#ff5ab0']);
    for (let j = 0; j < 3; j++) P.push(['rbox', [-1.4 + j * 1.0, y0 + 2.4, -ZF + 0.1], [0.9, 0.6, 0.08], '#1a1a2a'], ['rbox', [-1.4 + j * 1.0, y0 + 2.4, -ZF + 0.15], [0.8, 0.5, 0.02], ['#4ab0ff', '#ff7ab8', '#7ad86a'][j]]);
    P.push(['cyl', [1.8, y0 + 0.6, -2.4], [0.04, 1.2, 0.04], dark], ['rbox', [1.8, y0 + 1.35, -2.4], [0.5, 0.4, 0.7], '#2a2a32']);
  } else {
    for (const dx of [-1.4, 1.4]) P.push(['rbox', [dx, y0 + 0.75, z + 0.1], [1.6, 0.08, 0.9], '#f4f4f8'], ['rbox', [dx, y0 + 0.37, z + 0.1], [0.1, 0.75, 0.6], '#9aa4b4'], ['rbox', [dx, y0 + 1.15, z - 0.2], [0.8, 0.55, 0.06], '#2a2a36'], ['rbox', [dx, y0 + 1.15, z - 0.16], [0.7, 0.45, 0.02], '#6ac8ff'], ['rbox', [dx, y0 + 0.45, z + 0.75], [0.5, 0.08, 0.5], '#3a3a4a']);
    P.push(['cyl', [0, y0 + 0.55, z], [0.25, 1.1, 0.25], '#e8f0f8'], ['cyl', [0, y0 + 1.3, z], [0.2, 0.45, 0.2], '#8ad0ff']);
  }
}
export function roofParts(r, th) {
  const y = r.N * FH;
  const R = [];
  R.push(['box', [0, y - 0.18, 0], [2 * HW + 0.8, 0.36, DEPTH], '#b8bcc8', [0, 0, 0], 8]);
  for (const s of [-1, 1]) R.push(['box', [s * (HW + 0.25), y + 0.35, 0], [0.3, 0.7, DEPTH], th.facade]);
  R.push(['box', [0, y + 0.35, -ZF + 0.15], [2 * HW + 0.8, 0.7, 0.3], th.facade]);
  R.push(['box', [0, y + 0.18, ZF - 0.1], [2 * HW + 0.8, 0.36, 0.2], th.trim]);
  R.push(['disc', [HELI_X, y + 0.02, -0.4], [2.3, 0.04, 2.3], '#ffcf3a'], ['disc', [HELI_X, y + 0.04, -0.4], [1.9, 0.04, 1.9], '#3a3a46']);
  R.push(['box', [HELI_X - 0.55, y + 0.07, -0.4], [0.22, 0.02, 1.4], '#ffffff'], ['box', [HELI_X + 0.55, y + 0.07, -0.4], [0.22, 0.02, 1.4], '#ffffff'], ['box', [HELI_X, y + 0.07, -0.4], [1.1, 0.02, 0.22], '#ffffff']);
  R.push(['cyl', [-6.2, y + 1.6, -2.2], [0.9, 1.8, 0.9], '#9aa8b8'], ['cone', [-6.2, y + 2.8, -2.2], [1.0, 0.6, 1.0], '#7a8898']);
  for (const s of [-1, 1]) R.push(['cyl', [-6.2 + s * 0.6, y + 0.4, -2.2], [0.08, 0.8, 0.08], '#5a6070']);
  R.push(['rbox', [5.8, y + 0.5, -2.6], [1.6, 1.0, 1.2], '#c8ccd4'], ['cyl', [5.8, y + 1.02, -2.6], [0.45, 0.05, 0.45], '#5a5a66']);
  if (r.B.id === 'tv') {
    for (let k = 0; k < 5; k++) R.push(['box', [3.5, y + 1 + k * 2, -2.3], [0.9 - k * 0.12, 2, 0.9 - k * 0.12], k % 2 ? '#ff4a5a' : '#ffffff']);
    R.push(['ball', [3.5, y + 11, -2.3], [0.5, 0.5, 0.5], '#ff4a5a']);
  }
  // the exterior: a plinth with doors and a sign
  R.push(['box', [0, 0.1, ZF + 0.5], [2 * HW + 1.6, 0.2, 1.0], '#c8c0b4']);
  R.push(['rbox', [0, FH - 0.7, ZF + 0.5], [5, 0.7, 0.2], th.trim]);
  return R;
}

// ── the people tower on the hero's shoulders (view + audit share this) ──
// room = height from the hero's feet to the underside of the slab above. The first 4 people (and the cat)
// stand in a column; when the column would poke into the ceiling it first packs tighter, then the people
// lie flat and get squashed (and lean forward) — it must never enter the slab.
export const STACK_BASE = 2.3; // shoulder height
export const CIV_H = 1.25;
export function stackLayout(col, room, face = 1) {
  const avail = room - 0.12 - STACK_BASE;
  let step = 0.58,
    sq = 1,
    lie = 0;
  const span = () => (col - 1) * step + CIV_H * sq;
  if (col && span() > avail) {
    step = 0.46;
    sq = 0.9;
  }
  if (col && span() > avail) {
    lie = 1;
    sq = Math.max(0.22, avail / ((col - 1) * 0.5 + CIV_H));
    step = 0.5 * sq;
  }
  const L = [];
  for (let j = 0; j < col; j++) L.push({ x: lie ? j * 0.16 * face : 0, y: STACK_BASE + j * step, sy: sq, lie });
  return { L, top: col ? STACK_BASE + span() : 0 };
}
