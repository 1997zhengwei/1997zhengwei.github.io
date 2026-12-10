// 气球越多飞越高 — every model in the toy town, built from rounded primitives (merged, vertex
// coloured, ink outlined in the view). Feet / bases at y = 0, +z faces the camera.
import * as T from 'three';
import { merge, eyes, rod, TINT } from './models.mjs';
const PI = Math.PI;
const stripes = (a, b, k = 3, axis = 'y') => (x, y, z) => (Math.floor((axis === 'y' ? y : axis === 'x' ? x : z) * k + 100) % 2 ? a : b);
const SKIN = '#ffd9b8',
  INK = '#2a2630';

// ── balloon: glossy egg + knot (tinted per instance) ──
export function balloonGeo() {
  return merge([
    ['hball', [0, 0, 0], [0.6, 0.72, 0.6], TINT],
    ['cone', [0, -0.74, 0], [0.11, 0.14, 0.11], TINT, [PI, 0, 0]],
  ]);
}
export const stringGeo = () => new T.CylinderGeometry(0.022, 0.022, 1, 5).translate(0, 0.5, 0);

// ── people ──
function face(y, z, r = 0.075, sx = 0.14) {
  return [
    ...eyes(sx, y, z, r),
    ['ball', [-sx - 0.07, y - 0.1, z - 0.03], [0.07, 0.045, 0.03], '#ff9fb0'],
    ['ball', [sx + 0.07, y - 0.1, z - 0.03], [0.07, 0.045, 0.03], '#ff9fb0'],
    ['ball', [0, y - 0.13, z + 0.02], [0.05, 0.03, 0.03], '#b8484a'],
  ];
}
export function sellerParts() {
  const shirt = (x, y) => (Math.floor(y * 13) % 2 ? '#ff5a62' : '#fff6ec');
  return [
    // legs + shoes
    ['cyl', [-0.13, 0.22, 0], [0.1, 0.42, 0.1], '#3d5a9a'],
    ['cyl', [0.13, 0.22, 0], [0.1, 0.42, 0.1], '#3d5a9a'],
    ['ball', [-0.13, 0.06, 0.05], [0.13, 0.08, 0.18], '#6a3a2a'],
    ['ball', [0.13, 0.06, 0.05], [0.13, 0.08, 0.18], '#6a3a2a'],
    // body: striped shirt, yellow overall bib with a pocket
    ['rbox', [0, 0.64, 0], [0.56, 0.52, 0.4], shirt],
    ['rbox', [0, 0.56, 0.16], [0.44, 0.4, 0.1], '#ffc83a'],
    ['rbox', [0, 0.52, 0.215], [0.18, 0.12, 0.03], '#ffe08a'],
    ['box', [-0.17, 0.82, 0.15], [0.06, 0.2, 0.06], '#ffc83a'],
    ['box', [0.17, 0.82, 0.15], [0.06, 0.2, 0.06], '#ffc83a'],
    ['ball', [-0.17, 0.72, 0.21], [0.035, 0.035, 0.02], '#fff'],
    ['ball', [0.17, 0.72, 0.21], [0.035, 0.035, 0.02], '#fff'],
    // arms: left up holding the strings, right down
    rod([-0.3, 0.82, 0], [-0.36, 1.22, 0.04], 0.075, shirt),
    ['ball', [-0.36, 1.27, 0.04], [0.09, 0.09, 0.09], SKIN],
    rod([0.3, 0.82, 0], [0.4, 0.52, 0.08], 0.075, shirt),
    ['ball', [0.41, 0.48, 0.09], [0.09, 0.09, 0.09], SKIN],
    // head
    ['ball', [0, 1.18, 0], [0.42, 0.39, 0.39], SKIN],
    ['ball', [0, 1.26, -0.07], [0.44, 0.36, 0.38], '#6a3a24'],
    ['ball', [-0.36, 1.13, 0.05], [0.08, 0.1, 0.08], SKIN],
    ['ball', [0.36, 1.13, 0.05], [0.08, 0.1, 0.08], SKIN],
    ...face(1.17, 0.33),
  ];
}
export const HAND = [-0.36, 1.3, 0.04];
export function hatParts(id) {
  switch (id) {
    case 'flower':
      return [
        ...[0, 1, 2, 3, 4].map((i) => ['ball', [0.2 + Math.cos((i / 5) * PI * 2) * 0.09, 1.52 + Math.sin((i / 5) * PI * 2) * 0.09, 0.14], [0.07, 0.07, 0.04], '#ff6fa0']),
        ['ball', [0.2, 1.52, 0.17], [0.05, 0.05, 0.04], '#ffe14a'],
      ];
    case 'chef':
      return [
        ['cyl', [0, 1.56, -0.02], [0.33, 0.2, 0.33], '#ffffff'],
        ['ball', [0, 1.76, -0.02], [0.4, 0.22, 0.38], '#ffffff'],
        ['ball', [-0.18, 1.8, 0], [0.18, 0.16, 0.18], '#ffffff'],
        ['ball', [0.18, 1.8, 0], [0.18, 0.16, 0.18], '#ffffff'],
      ];
    case 'propeller':
      return [
        ['half', [0, 1.4, -0.02], [0.44, 0.3, 0.42], (x) => (x < -0.15 ? '#ff5a62' : x > 0.15 ? '#3fa4ff' : '#ffd23f')],
        ['cyl', [0, 1.76, -0.02], [0.03, 0.12, 0.03], '#555'],
        ['box', [0, 1.83, -0.02], [0.8, 0.03, 0.1], '#ff8a3a', [0, 0.5, 0]],
        ['ball', [0, 1.84, -0.02], [0.06, 0.05, 0.06], '#ffd23f'],
      ];
    case 'crown':
      return [
        ['cyl', [0, 1.52, -0.02], [0.27, 0.14, 0.27], '#ffc21a'],
        ...[0, 1, 2, 3, 4].map((i) => ['cone', [Math.sin((i / 5) * PI * 2) * 0.22, 1.66, Math.cos((i / 5) * PI * 2) * 0.22 - 0.02], [0.07, 0.16, 0.07], '#ffc21a']),
        ['ball', [0, 1.53, 0.26], [0.06, 0.06, 0.03], '#ff4d6a'],
      ];
    case 'helmet':
      return [
        ['torus', [0, 0.92, 0], [0.42, 0.42, 0.6], '#e8eef8', [PI / 2, 0, 0]],
        ['half', [0, 1.36, -0.05], [0.48, 0.34, 0.44], '#f4f8ff'],
        ['cyl', [0.3, 1.66, -0.05], [0.02, 0.24, 0.02], '#c8d0dc'],
        ['ball', [0.3, 1.8, -0.05], [0.06, 0.06, 0.06], '#ff4d5e'],
      ];
    default:
      return [
        ['half', [0, 1.4, -0.02], [0.45, 0.3, 0.43], '#ff5a62'],
        ['box', [0, 1.41, 0.32], [0.42, 0.04, 0.26], '#e03a48'],
        ['ball', [0, 1.71, -0.02], [0.06, 0.05, 0.06], '#fff'],
      ];
  }
}
export function kidParts(shirt = '#4fb8ff', hair = '#3a2418') {
  return [
    ['cyl', [-0.09, 0.16, 0], [0.07, 0.3, 0.07], '#4a5a7a'],
    ['cyl', [0.09, 0.16, 0], [0.07, 0.3, 0.07], '#4a5a7a'],
    ['ball', [-0.09, 0.04, 0.04], [0.09, 0.06, 0.12], '#ff6a5a'],
    ['ball', [0.09, 0.04, 0.04], [0.09, 0.06, 0.12], '#ff6a5a'],
    ['rbox', [0, 0.46, 0], [0.38, 0.36, 0.28], shirt],
    rod([-0.2, 0.56, 0], [-0.26, 0.86, 0.04], 0.055, shirt),
    ['ball', [-0.26, 0.9, 0.04], [0.065, 0.065, 0.065], SKIN],
    rod([0.2, 0.56, 0], [0.28, 0.36, 0.04], 0.055, shirt),
    ['ball', [0, 0.86, 0], [0.31, 0.29, 0.29], SKIN],
    ['ball', [0, 0.93, -0.06], [0.33, 0.27, 0.28], hair],
    ...face(0.85, 0.25, 0.058, 0.1),
  ];
}
// animals (feet at 0, facing +z, about kid-sized)
export function animalParts(kind) {
  const quad = (body, head, ear, extra = [], s = 1) => [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['cyl', [sx * 0.16 * s, 0.13 * s, sz * 0.2 * s], [0.06 * s, 0.26 * s, 0.06 * s], body])),
    ['ball', [0, 0.36 * s, 0], [0.28 * s, 0.24 * s, 0.36 * s], body],
    ['ball', [0, 0.62 * s, 0.3 * s], [0.26 * s, 0.24 * s, 0.24 * s], head],
    ...eyes(0.1 * s, 0.66 * s, 0.5 * s, 0.06 * s),
    ['ball', [0, 0.56 * s, 0.52 * s], [0.05 * s, 0.04 * s, 0.03 * s], INK],
    ['ball', [-0.17 * s, 0.82 * s, 0.26 * s], [0.07 * s, 0.11 * s, 0.05 * s], ear, [0, 0, 0.4]],
    ['ball', [0.17 * s, 0.82 * s, 0.26 * s], [0.07 * s, 0.11 * s, 0.05 * s], ear, [0, 0, -0.4]],
    ...extra,
  ];
  switch (kind) {
    case 'dog':
      return quad('#c88a52', '#d89a62', '#8a5430', [['ball', [0, 0.4, -0.38], [0.05, 0.05, 0.14], '#c88a52', [0.6, 0, 0]], ['ball', [0, 0.57, 0.5], [0.12, 0.08, 0.06], '#f4d8b8']]);
    case 'cat':
      return quad('#ff9a3a', '#ffaa4a', '#ff9a3a', [rod([0, 0.4, -0.34], [0, 0.78, -0.48], 0.04, '#ff9a3a'), ['ball', [0, 0.56, 0.5], [0.1, 0.06, 0.05], '#fff3e0']]);
    case 'cow':
      return quad(
        (x, y, z) => (Math.sin(x * 9) * Math.sin(z * 7 + y * 3) > 0.35 ? '#2a2630' : '#ffffff'),
        '#ffffff',
        '#ffb0b8',
        [['ball', [0, 0.56, 0.52], [0.17, 0.11, 0.08], '#ffb0b8'], ['cone', [-0.12, 0.86, 0.3], [0.04, 0.1, 0.04], '#f4e8c8'], ['cone', [0.12, 0.86, 0.3], [0.04, 0.1, 0.04], '#f4e8c8'], ['ball', [0, 0.18, -0.05], [0.1, 0.08, 0.1], '#ffb0b8']],
        2.6,
      );
    case 'lamb':
      return quad('#2a2630', '#3a3440', '#3a3440', [
        ...[...Array(9)].map((_, i) => ['ball', [Math.cos(i * 0.7) * 0.18, 0.42 + Math.sin(i * 1.3) * 0.08, Math.sin(i * 0.7) * 0.22], [0.16, 0.15, 0.16], '#fffaf0']),
        ['ball', [0, 0.78, 0.26], [0.2, 0.1, 0.18], '#fffaf0'],
      ]);
    case 'pig':
      return quad('#ffaec0', '#ffb8c8', '#ff8aa8', [['cyl', [0, 0.58, 0.54], [0.09, 0.05, 0.09], '#ff8aa8', [PI / 2, 0, 0]]]);
    case 'bear':
      return quad('#a8703e', '#b8804a', '#8a5430', [['ball', [0, 0.57, 0.5], [0.11, 0.08, 0.06], '#f4d8b8'], ['torus', [0, 0.5, 0.18], [0.24, 0.24, 0.5], '#e8eef8', [PI / 2, 0, 0]], ['half', [0, 0.72, 0.28], [0.36, 0.34, 0.34], '#dff2ff']]);
    case 'sheep':
      return [...animalParts('lamb'), ['box', [0, 1.0, 0.24], [0.3, 0.08, 0.2], '#ff86cf']];
    case 'duck':
    case 'chick': {
      const c = kind === 'duck' ? '#ffd23f' : '#ffe680';
      return [
        ['ball', [0, 0.3, 0], [0.3, 0.27, 0.34], c],
        ['ball', [0, 0.6, 0.16], [0.22, 0.21, 0.21], c],
        ['ball', [0, 0.56, 0.38], [0.11, 0.05, 0.1], '#ff8a2a'],
        ...eyes(0.09, 0.66, 0.33, 0.055),
        ['ball', [-0.28, 0.32, 0], [0.06, 0.15, 0.2], c, [0, 0, 0.3], 1],
        ['ball', [0.28, 0.32, 0], [0.06, 0.15, 0.2], c, [0, 0, -0.3], 1],
        ['ball', [0, 0.05, 0.06], [0.16, 0.04, 0.14], '#ff8a2a'],
      ];
    }
    case 'owl':
      return [
        ['ball', [0, 0.45, 0], [0.34, 0.42, 0.3], '#a8784a'],
        ['ball', [0, 0.38, 0.14], [0.22, 0.28, 0.18], '#f4dcb0'],
        ['ball', [-0.13, 0.66, 0.2], [0.12, 0.12, 0.08], '#fff'],
        ['ball', [0.13, 0.66, 0.2], [0.12, 0.12, 0.08], '#fff'],
        ['ball', [-0.13, 0.66, 0.27], [0.06, 0.06, 0.04], INK],
        ['ball', [0.13, 0.66, 0.27], [0.06, 0.06, 0.04], INK],
        ['cone', [0, 0.58, 0.3], [0.04, 0.08, 0.04], '#ff9a2a', [PI, 0, 0]],
        ['cone', [-0.2, 0.86, 0], [0.06, 0.14, 0.06], '#a8784a'],
        ['cone', [0.2, 0.86, 0], [0.06, 0.14, 0.06], '#a8784a'],
        ['ball', [0, 0.92, 0], [0.28, 0.04, 0.28], '#2a2630'],
        ['cyl', [0, 1.02, 0], [0.18, 0.18, 0.18], '#2a2630'],
      ];
    case 'baker':
      return [...kidParts('#ffffff', '#6a3a24').map(([g, p, s, c, r]) => [g, [p[0] * 1.3, p[1] * 1.3, p[2] * 1.3], [s[0] * 1.3, s[1] * 1.3, s[2] * 1.3], c, r]), ['cyl', [0, 1.52, -0.02], [0.28, 0.2, 0.28], '#ffffff'], ['ball', [0, 1.68, -0.02], [0.34, 0.18, 0.32], '#ffffff']];
    case 'teacher':
      return kidParts('#9b6bff', '#2a2020').map(([g, p, s, c, r]) => [g, [p[0] * 1.35, p[1] * 1.35, p[2] * 1.35], [s[0] * 1.35, s[1] * 1.35, s[2] * 1.35], c, r]);
    case 'seller':
      return sellerParts();
    default:
      return quad('#c88a52', '#d89a62', '#8a5430');
  }
}

// ── buildings ──
function windowParts(x, y, z, w = 1.2, h = 1.3, face = 1, curtain = '#ff9fb8', axis = 'z') {
  const P = (dx, dy, dz) => (axis === 'z' ? [x + dx, y + dy, z + dz * face] : [x + dz * face, y + dy, z + dx]);
  const S = (sx, sy, sz) => (axis === 'z' ? [sx, sy, sz] : [sz, sy, sx]);
  return [
    ['box', P(0, 0, 0.04), S(w + 0.22, h + 0.22, 0.12), '#fffaf0'],
    ['box', P(0, 0, 0.08), S(w, h, 0.08), (xx, yy) => (yy - y > h * 0.15 && Math.abs((axis === 'z' ? xx - x : 0) + (yy - y)) < 0.2 ? '#e6f6ff' : '#86c8f0')],
    ['box', P(0, 0, 0.13), S(0.07, h, 0.05), '#fffaf0'],
    ['box', P(0, 0.05, 0.13), S(w, 0.07, 0.05), '#fffaf0'],
    ['box', P(-w * 0.36, 0.05, 0.1), S(w * 0.22, h * 0.9, 0.04), curtain],
    ['box', P(w * 0.36, 0.05, 0.1), S(w * 0.22, h * 0.9, 0.04), curtain],
    ['box', P(0, -h / 2 - 0.12, 0.18), S(w + 0.4, 0.14, 0.32), '#fffaf0'],
    ['box', P(0, -h / 2 - 0.02, 0.24), S(w + 0.2, 0.18, 0.2), '#5cb84a'],
    ...[-0.35, 0, 0.35].map((k, i) => ['ball', P(k * w, -h / 2 + 0.1, 0.27), [0.09, 0.09, 0.09], ['#ff5a7a', '#ffd23f', '#ff8ad0'][i]]),
  ];
}
function doorParts(x, z, col = '#9a5a36', face = 1) {
  return [
    ['box', [x, 1.2, z + 0.03 * face], [1.5, 2.4, 0.14], '#fffaf0'],
    ['rbox', [x, 1.12, z + 0.08 * face], [1.16, 2.15, 0.14], col],
    ['box', [x, 1.55, z + 0.16 * face], [0.8, 0.06, 0.05], (xx, yy) => '#7a4428'],
    ['ball', [x + 0.38, 1.1, z + 0.19 * face], [0.08, 0.08, 0.06], '#ffd23f'],
    ['box', [x, 0.08, z + 0.45 * face], [1.8, 0.16, 0.7], '#d8ccbc'],
  ];
}
function gableRoof(w, d, y0, rise, roof, wall) {
  const dark = new T.Color(roof).multiplyScalar(0.78).getStyle();
  const half = d / 2 + 0.45;
  const slope = Math.hypot(half, rise + 0.45 * (rise / (d / 2)));
  const ang = Math.atan2(rise, d / 2);
  const tiles = (x, y) => (Math.floor(y * 2.6 + 100) % 2 ? roof : dark);
  return [
    ['prism', [0, y0, 0], [w, rise, d], wall],
    ['box', [0, y0 + rise / 2 + 0.05, d / 4 + 0.12], [w + 0.7, 0.3, slope], tiles, [ang, 0, 0]],
    ['box', [0, y0 + rise / 2 + 0.05, -d / 4 - 0.12], [w + 0.7, 0.3, slope], tiles, [-ang, 0, 0]],
    ['wheel', [0, y0 + rise + 0.18, 0], [w + 0.8, 0.22, 0.22], dark],
  ];
}
export function houseParts(wall, roof, door = '#9a5a36') {
  const w = 7.2,
    d = 6.4,
    h = 5;
  return [
    ['box', [0, 0.25, 0], [w + 0.4, 0.5, d + 0.4], '#cfc4b4'],
    ['rbox', [0, 2.75, 0], [w, h, d], (x, y) => (Math.floor(y * 2.2) % 2 ? wall : new T.Color(wall).multiplyScalar(0.94).getStyle())],
    ['box', [0, 5.05, 0], [w + 0.2, 0.2, d + 0.2], '#fffaf0'],
    ...gableRoof(w, d, 5.1, 3.0, roof, wall),
    ...windowParts(-2, 3.1, d / 2, 1.3, 1.3, 1),
    ...windowParts(2, 3.1, d / 2, 1.3, 1.3, 1),
    ...windowParts(0, 6.2, d / 2 - 0.05, 0.9, 0.8, 1, '#ffe08a'),
    ...windowParts(w / 2, 3.1, 0, 1.2, 1.2, 1, '#bff0c8', 'x'),
    ...windowParts(-w / 2, 3.1, 0, 1.2, 1.2, -1, '#bff0c8', 'x'),
    ...doorParts(0, d / 2, door),
    ['box', [2.2, 7.6, -1.1], [0.9, 2.2, 0.9], stripes('#c8644a', '#b4553e', 3)],
    ['box', [2.2, 8.75, -1.1], [1.1, 0.2, 1.1], '#6a4a3a'],
  ];
}
export function bakeryParts() {
  const w = 9.2,
    d = 8,
    h = 6.2;
  const awn = (x) => (Math.floor(x * 1.4 + 100) % 2 ? '#ff7a9a' : '#fff6ec');
  return [
    ['box', [0, 0.25, 0], [w + 0.4, 0.5, d + 0.4], '#cfc4b4'],
    ['rbox', [0, h / 2 + 0.3, 0], [w, h, d], (x, y) => (y < 1.2 ? '#c88a5a' : '#ffe6c4')],
    ['box', [0, h + 0.5, 0], [w + 0.5, 0.5, d + 0.5], '#b8704a'],
    ['box', [0, h + 1.1, d / 2 - 0.1], [w * 0.7, 1.2, 0.4], '#fffaf0'],
    ['ball', [0, h + 1.2, d / 2 + 0.2], [1.6, 0.6, 0.4], '#e0a050'],
    ['ball', [0, h + 1.35, d / 2 + 0.3], [1.2, 0.3, 0.3], '#f0c070'],
    // shop window and awning
    ['box', [-2, 2.4, d / 2 + 0.04], [3.6, 2.4, 0.12], '#fffaf0'],
    ['box', [-2, 2.4, d / 2 + 0.08], [3.2, 2.0, 0.1], '#9fd6f4'],
    ...[-3, -2, -1].map((x, i) => ['ball', [x, 1.65, d / 2 + 0.16], [0.4, 0.2, 0.18], ['#e0a050', '#c87a3a', '#f0c070'][i]]),
    ['box', [0, 4.1, d / 2 + 0.9], [w - 0.4, 0.14, 1.9], awn, [0.35, 0, 0]],
    ...[...Array(8)].map((_, i) => ['ball', [-w / 2 + 0.75 + i * 1.12, 3.7, d / 2 + 1.78], [0.56, 0.2, 0.12], awn(-w / 2 + 0.75 + i * 1.12)]),
    ...doorParts(2.6, d / 2, '#7a4428'),
    ...windowParts(-2.2, 5.2, d / 2 - 0.4, 1.2, 0.9, 1, '#ffd0a0'),
    ...windowParts(2.4, 5.2, d / 2 - 0.4, 1.2, 0.9, 1, '#ffd0a0'),
    ['cyl', [-3, h + 1.7, -2], [0.45, 2.4, 0.45], stripes('#c8644a', '#b4553e', 3)],
  ];
}
export function schoolParts() {
  const w = 16,
    d = 9.2,
    h = 8;
  return [
    ['box', [0, 0.25, 0], [w + 0.4, 0.5, d + 0.4], '#cfc4b4'],
    ['rbox', [0, h / 2 + 0.3, 0], [w, h, d], (x, y) => (Math.abs(y - 4.4) < 0.25 ? '#fffaf0' : '#ffd08a')],
    ...gableRoof(w, d, h + 0.3, 2.6, '#5a8ad8', '#ffd08a'),
    ...[-6, -3.4, 3.4, 6].flatMap((x) => [...windowParts(x, 2.6, d / 2, 1.5, 1.5, 1, '#fff3a0'), ...windowParts(x, 6.2, d / 2, 1.5, 1.4, 1, '#fff3a0')]),
    ...doorParts(0, d / 2, '#4a7ac8'),
    ['box', [0, 5.4, d / 2 + 0.1], [3.4, 1.1, 0.2], '#4a7ac8'],
    // bell tower
    ['rbox', [0, h + 5, 0], [2.8, 4.4, 2.8], '#ffd08a'],
    ['box', [0, h + 5.4, 1.42], [1.4, 1.8, 0.08], '#5a4030'],
    ['ball', [0, h + 5.2, 1.0], [0.5, 0.6, 0.5], '#ffc21a'],
    ['cone4', [0, h + 8.6, 0], [2.4, 2.8, 2.4], '#5a8ad8', [0, PI / 4, 0]],
    ['disc', [0, h + 3.4, 1.45], [0.9, 0.1, 0.9], '#fffaf0', [PI / 2, 0, 0]],
    rod([0, h + 3.4, 1.55], [0, h + 4.0, 1.55], 0.05, INK),
    rod([0, h + 3.4, 1.55], [0.4, h + 3.4, 1.55], 0.05, INK),
    // flag pole
    ['cyl', [-7, 5, d / 2 + 2], [0.08, 10, 0.08], '#e8e8e8'],
    ['box', [-6.2, 9.2, d / 2 + 2], [1.5, 1, 0.06], '#ff5a62'],
  ];
}
export function clockParts() {
  const stone = (x, y) => (Math.floor(y * 1.2) % 2 ? '#e8d8b8' : '#dcc8a4');
  const P = [
    ['box', [0, 0.4, 0], [7.2, 0.8, 7.2], '#b8a888'],
    ['rbox', [0, 16.5, 0], [6.4, 32, 6.4], stone],
    ['box', [0, 32.6, 0], [7, 0.8, 7], '#b8805a'],
    ['cone4', [0, 36.4, 0], [5.2, 6.8, 5.2], stripes('#d0503a', '#b8402e', 1.6), [0, PI / 4, 0]],
    ['cyl', [0, 40.4, 0], [0.12, 2, 0.12], '#ffc21a'],
    ['ball', [0, 41.4, 0], [0.35, 0.35, 0.35], '#ffc21a'],
    ...doorParts(0, 3.2, '#7a4428'),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const fx = Math.sin(a),
      fz = Math.cos(a);
    P.push(['disc', [fx * 3.25, 27, fz * 3.25], [2.3, 0.2, 2.3], '#fffaf0', [PI / 2, 0, -a]]);
    P.push(['torus', [fx * 3.3, 27, fz * 3.3], [2.3, 2.3, 1], '#ffc21a', [0, a, 0]]);
    P.push(rod([fx * 3.45, 27, fz * 3.45], [fx * 3.45, 28.6, fz * 3.45], 0.1, INK));
    P.push(rod([fx * 3.45, 27, fz * 3.45], [fx * 3.45 + Math.cos(a) * 1.1, 27.3, fz * 3.45 - Math.sin(a) * 1.1], 0.1, INK));
    for (const y of [8, 14, 20]) P.push(...(i % 2 ? windowParts(fx * 3.2, y, 0, 1.2, 1.8, fx, '#ffe08a', 'x') : windowParts(0, y, fz * 3.2, 1.2, 1.8, fz, '#ffe08a', 'z')));
  }
  return P;
}
export function ferrisBase() {
  const P = [['box', [0, 0.3, 0], [8, 0.6, 5], '#cfc4b4']];
  for (const sz of [-1, 1]) {
    P.push(rod([-5, 0.4, sz * 1.8], [0, 14.5, sz * 1.2], 0.3, '#ff6a5a'));
    P.push(rod([5, 0.4, sz * 1.8], [0, 14.5, sz * 1.2], 0.3, '#ff6a5a'));
  }
  P.push(['wheel', [0, 14.5, 0], [3, 0.6, 0.6], '#ffd23f']);
  P.push(['rbox', [3.6, 1.3, 2.2], [2.4, 1.8, 1.6], '#fffaf0'], ['box', [3.6, 2.4, 2.2], [2.8, 0.3, 2], '#ff6a5a']);
  return P;
}
export function ferrisWheel() {
  const P = [['torus', [0, 0, 0.9], [11, 11, 1.6], '#ff86cf'], ['torus', [0, 0, -0.9], [11, 11, 1.6], '#ff86cf'], ['torus', [0, 0, 0.9], [4, 4, 1.4], '#ffd23f'], ['torus', [0, 0, -0.9], [4, 4, 1.4], '#ffd23f']];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    for (const z of [-0.9, 0.9]) P.push(rod([0, 0, z], [Math.cos(a) * 11, Math.sin(a) * 11, z], 0.1, '#fffaf0'));
    P.push(['ball', [Math.cos(a) * 11, Math.sin(a) * 11, 0.9], [0.25, 0.25, 0.25], '#fff3a0']);
  }
  return P;
}
export function gondola(c) {
  return [
    ['rbox', [0, -1.0, 0], [1.6, 1.3, 1.3], c],
    ['box', [0, -0.85, 0.66], [1.2, 0.6, 0.05], '#bfe6ff'],
    ['half', [0, -0.35, 0], [0.9, 0.5, 0.75], '#fffaf0'],
    ['cyl', [0, 0, 0], [0.06, 0.5, 0.06], '#888'],
  ];
}
export function windmillBody() {
  return [
    ['box', [0, 0.3, 0], [6, 0.6, 6], '#cfc4b4'],
    ['taper', [0, 6.6, 0], [2.7, 12.6, 2.7], stripes('#fff6ec', '#f0e4d4', 0.8)],
    ['cone', [0, 14.4, 0], [3.2, 3, 3.2], '#c8644a'],
    ['wheel', [0, 13.5, 2.4], [0.8, 0.5, 0.5], '#6a4a3a', [0, PI / 2, 0]],
    ...doorParts(0, 2.2, '#7a4428'),
    ...windowParts(0, 8, 2.25, 0.9, 1.1, 1, '#ffe08a'),
  ];
}
export function windmillBlades() {
  const P = [['ball', [0, 0, 0], [0.7, 0.7, 0.5], '#6a4a3a']];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const c = Math.cos(a),
      s = Math.sin(a);
    P.push(rod([0, 0, 0], [c * 9, s * 9, 0], 0.14, '#8a5a3a'));
    P.push(['box', [c * 5.4, s * 5.4, 0.1], [i % 2 ? 1.5 : 7.2, i % 2 ? 7.2 : 1.5, 0.1], (x, y) => (Math.floor((Math.abs(x) + Math.abs(y)) * 1.3) % 2 ? '#fffaf0' : '#f0e0c8'), [0, 0, 0]]);
  }
  return P;
}
export function doghouseParts() {
  return [
    ['box', [0, 0.06, 0], [2.4, 0.12, 2.4], '#cfc4b4'],
    ['rbox', [0, 0.75, 0], [1.9, 1.4, 1.9], '#ffcf7a'],
    ...gableRoof(1.9, 1.9, 1.45, 0.75, '#ff5a62', '#ffcf7a'),
    ['half', [0, 0.1, 0.96], [0.5, 0.8, 0.1], '#5a3424'],
    ['box', [0, 1.9, 1.0], [0.8, 0.26, 0.06], '#fffaf0'],
    ['disc', [0.75, 0.1, 1.3], [0.3, 0.12, 0.3], '#3fa4ff'],
  ];
}
export function mailboxParts() {
  return [
    ['cyl', [0, 0.4, 0], [0.12, 0.8, 0.12], '#2a7a4a'],
    ['rbox', [0, 1.2, 0], [0.8, 0.8, 0.9], '#2fa85a'],
    ['half', [0, 1.6, 0], [0.4, 0.3, 0.45], '#2fa85a', [0, 0, 0]],
    ['box', [0, 1.35, 0.46], [0.5, 0.08, 0.04], INK],
    ['box', [0.45, 1.5, 0], [0.06, 0.5, 0.12], '#ff5a62'],
  ];
}
export function benchParts() {
  return [
    ...[-1, 1].map((sx) => ['box', [sx * 1.3, 0.35, 0], [0.12, 0.7, 0.9], '#3a4048']),
    ...[0, 1, 2].map((i) => ['rbox', [0, 0.7, -0.3 + i * 0.3], [3, 0.1, 0.24], '#c87a3a']),
    ...[0, 1].map((i) => ['rbox', [0, 1.0 + i * 0.3, -0.48], [3, 0.2, 0.08], '#c87a3a']),
  ];
}
export function carParts(c = '#ff4d5e', truck = false) {
  if (truck)
    return [
      ['rbox', [0, 1.3, 0], [4.8, 1.8, 2.2], c],
      ['rbox', [1.6, 2.4, 0], [1.4, 1, 2], c],
      ['box', [2.0, 2.4, 0], [0.7, 0.7, 2.06], '#bfe6ff'],
      ['box', [-0.6, 2.5, 0], [3.4, 0.2, 0.9], '#e8e8e8'],
      ...[0, 1, 2, 3, 4].map((i) => ['box', [-2 + i * 0.7, 2.6, 0], [0.08, 0.08, 1], '#e8e8e8']),
      ['ball', [1.6, 3.05, 0], [0.25, 0.2, 0.25], '#3fa4ff'],
      ['box', [0, 1.2, 1.12], [4.6, 0.25, 0.04], '#fffaf0'],
      ...[-1.6, 1.6].flatMap((x) => [-1.1, 1.1].map((z) => ['wheel', [x, 0.45, z], [0.4, 0.45, 0.45], INK])),
    ];
  return [
    ['rbox', [0, 0.85, 0], [3.6, 1.0, 1.9], c],
    ['rbox', [-0.2, 1.6, 0], [2.0, 0.9, 1.7], c],
    ['box', [-0.2, 1.6, 0], [1.6, 0.6, 1.74], '#bfe6ff'],
    ['box', [-0.2, 1.6, 0], [2.06, 0.6, 0.3], c],
    ['ball', [1.8, 0.95, 0.6], [0.08, 0.14, 0.14], '#fff3a0'],
    ['ball', [1.8, 0.95, -0.6], [0.08, 0.14, 0.14], '#fff3a0'],
    ['box', [1.82, 0.6, 0], [0.1, 0.2, 1.7], '#e8e8e8'],
    ...[-1.2, 1.2].flatMap((x) => [-0.95, 0.95].map((z) => ['wheel', [x, 0.42, z], [0.32, 0.42, 0.42], INK])),
  ];
}
export function appleTreeParts() {
  const P = [['taper', [0, 2, 0], [0.45, 4, 0.45], '#8a5a3a']];
  const R = [
    [0, 5.6, 0, 2.6],
    [-1.4, 4.9, 0.6, 1.8],
    [1.5, 5.0, -0.4, 1.9],
    [0.3, 6.8, -0.3, 1.7],
  ];
  for (const [x, y, z, r] of R) P.push(['ball', [x, y, z], [r, r * 0.92, r], (xx, yy) => (yy > y + r * 0.3 ? '#8ad85a' : '#5cb84a')]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    P.push(['ball', [Math.cos(a) * 2.2, 5 + Math.sin(i * 1.7) * 1.3, Math.sin(a) * 2.2 + 0.3], [0.28, 0.28, 0.28], '#ff3a4a']);
  }
  return P;
}
export function fountainParts() {
  return [
    ['cyl', [0, 0.4, 0], [2.8, 0.8, 2.8], stripes('#e8e0d4', '#d8cfc0', 2.5)],
    ['cyl', [0, 0.7, 0], [2.45, 0.3, 2.45], '#5cc6f0'],
    ['cyl', [0, 1.4, 0], [0.4, 1.6, 0.4], '#e8e0d4'],
    ['cyl', [0, 2.2, 0], [1.2, 0.3, 1.2], '#e8e0d4'],
    ['cyl', [0, 2.3, 0], [1.0, 0.15, 1.0], '#5cc6f0'],
    ['ball', [0, 2.7, 0], [0.4, 0.5, 0.4], '#9fe6ff'],
    ...[0, 1, 2, 3, 4, 5].map((i) => ['ball', [Math.cos(i) * 1.7, 1.2, Math.sin(i) * 1.7], [0.2, 0.3, 0.2], '#c8f4ff']),
  ];
}
// generic little shop with an awning
export function shopParts(w, d, h, wall, awn, roof) {
  const a = (x) => (Math.floor(x * 1.2 + 100) % 2 ? awn : '#fff6ec');
  return [
    ['box', [0, 0.25, 0], [w + 0.4, 0.5, d + 0.4], '#cfc4b4'],
    ['rbox', [0, h / 2 + 0.3, 0], [w, h, d], wall],
    roof ? ['box', [0, h + 0.4, 0], [w + 0.5, 0.5, d + 0.5], roof] : ['box', [0, h + 0.4, 0], [w + 0.4, 0.4, d + 0.4], '#fffaf0'],
    ['box', [0, 3.0, d / 2 + 0.7], [w - 0.4, 0.14, 1.5], a, [0.32, 0, 0]],
    ...windowParts(-w / 4, 1.7, d / 2, w / 3, 1.6, 1, awn),
    ...doorParts(w / 4, d / 2, '#6a8a9a'),
    ...(h > 6 ? [...windowParts(-w / 4, h - 1.5, d / 2, 1.2, 1.1, 1), ...windowParts(w / 4, h - 1.5, d / 2, 1.2, 1.1, 1)] : []),
  ];
}
export function flatsParts() {
  const w = 9,
    d = 9,
    h = 15;
  const P = [['rbox', [0, h / 2, 0], [w, h, d], (x, y) => (Math.floor(y / 3.6) % 2 ? '#b8d8f0' : '#a8c8e8')], ['box', [0, h + 0.3, 0], [w + 0.4, 0.6, d + 0.4], '#fffaf0']];
  for (let f = 0; f < 4; f++) for (const x of [-2.4, 0, 2.4]) P.push(...windowParts(x, 2 + f * 3.5, d / 2, 1.2, 1.4, 1, f % 2 ? '#ffe08a' : '#ff9fb8'));
  return P;
}
export function waterTower() {
  return [
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => rod([sx * 2.6, 0, sz * 2.6], [sx * 2, 8, sz * 2], 0.25, '#8a6a4a'))),
    ['cyl', [0, 10, 0], [3.5, 4, 3.5], stripes('#c8946a', '#b8845a', 1.2)],
    ['cone', [0, 13, 0], [3.8, 2, 3.8], '#5a8ad8'],
  ];
}
export function barnParts() {
  return [
    ['rbox', [0, 3, 0], [10, 6, 8], stripes('#e0504a', '#cc4440', 1.4, 'x')],
    ...gableRoof(10, 8, 6, 3, '#6a5a5a', '#e0504a'),
    ['box', [0, 2.2, 4.04], [3.6, 4.2, 0.1], '#fffaf0'],
    ['box', [0, 2.2, 4.08], [3.2, 3.8, 0.1], '#b8403a'],
    rod([-1.6, 0.4, 4.15], [1.6, 4, 4.15], 0.12, '#fffaf0'),
    rod([1.6, 0.4, 4.15], [-1.6, 4, 4.15], 0.12, '#fffaf0'),
  ];
}
export function stationParts() {
  return [
    ['rbox', [0, 3.3, 0], [9, 6.2, 6.8], stripes('#e86a52', '#d85a44', 2.2)],
    ['box', [0, 6.6, 0], [9.4, 0.5, 7.2], '#fffaf0'],
    ...[-2.2, 2.2].map((x) => ['box', [x, 2, 3.42], [3.4, 3.6, 0.1], (xx, y) => (Math.floor(y * 2.4) % 2 ? '#e8e8e8' : '#d0d0d0')]),
    ['box', [0, 5, 3.45], [3, 0.8, 0.1], '#fffaf0'],
    ['ball', [0, 5, 3.55], [0.3, 0.3, 0.1], '#ff4d5e'],
  ];
}
export function oakParts(t, tips) {
  const P = [['taper', [0, (t.y - t.r * 0.4) / 2, 0], [0.8, t.y - t.r * 0.4, 0.8], '#7a4e30']];
  const R = [
    [0, 0, 0, 1],
    [-0.5, -0.25, 0.25, 0.7],
    [0.55, -0.2, -0.25, 0.72],
    [0.1, 0.45, 0.1, 0.62],
  ];
  for (const [x, y, z, k] of R) P.push(['ball', [x * t.r, t.y + y * t.r, z * t.r], [t.r * k, t.r * k * 0.86, t.r * k], (xx, yy) => (yy > t.y + t.r * 0.25 ? '#6cc850' : '#4aa83e')]);
  // dead branches poking out (they pop balloons)
  for (const b of tips) {
    const bx = b.x - t.x,
      bz = b.z - t.z;
    P.push(rod([bx * 0.55, b.y - 0.8, bz * 0.55], [bx, b.y, bz], 0.16, '#6a4028'));
    P.push(rod([bx * 0.85, b.y - 0.2, bz * 0.85], [bx * 0.92 + 0.5, b.y + 0.7, bz * 0.92], 0.09, '#6a4028'));
  }
  return P;
}
export function roundTreeParts(t) {
  return [
    ['taper', [0, t.y / 2, 0], [0.4, t.y, 0.4], '#8a5a3a'],
    ['ball', [0, t.y, 0], [t.r, t.r * 1.05, t.r], (x, y) => (y > t.y + t.r * 0.3 ? '#8ad85a' : '#5cb84a')],
    ['ball', [t.r * 0.5, t.y - t.r * 0.4, t.r * 0.3], [t.r * 0.6, t.r * 0.6, t.r * 0.6], '#5cb84a'],
  ];
}
export function stallParts(awn = '#ff5a62') {
  const a = (x) => (Math.floor(x * 2.2 + 100) % 2 ? awn : '#fff6ec');
  return [
    ['rbox', [0, 0.75, 0], [2.6, 1.1, 1.3], '#ffcf7a'],
    ['box', [0, 1.35, 0], [2.8, 0.12, 1.5], '#c87a3a'],
    ...[-1.2, 1.2].map((x) => ['cyl', [x, 1.9, 0.55], [0.06, 1.2, 0.06], '#fffaf0']),
    ['box', [0, 2.55, 0.25], [3.2, 0.12, 1.9], a, [0.2, 0, 0]],
    ...[...Array(6)].map((_, i) => ['ball', [-1.35 + i * 0.54, 2.38, 1.17], [0.28, 0.14, 0.1], a(-1.35 + i * 0.54)]),
    ...[-0.8, 0.8].map((x) => ['wheel', [x, 0.3, 0.66], [0.12, 0.3, 0.3], '#6a4a3a']),
  ];
}
export function trampolineParts() {
  return [
    ...[0, 1, 2, 3, 4, 5].map((i) => ['cyl', [Math.cos(i) * 0.85, 0.35, Math.sin(i) * 0.85], [0.06, 0.7, 0.06], '#555']),
    ['torus', [0, 0.78, 0], [1, 1, 1.3], '#3fa4ff', [PI / 2, 0, 0]],
    ['cyl', [0, 0.78, 0], [0.92, 0.06, 0.92], '#2a2630'],
  ];
}
export function hayParts() {
  return [['ball', [0, 0.5, 0], [1, 0.75, 1], stripes('#f4d06a', '#e8c05a', 3)]];
}
export function lampParts() {
  return [
    ['cyl', [0, 1.7, 0], [0.08, 3.4, 0.08], '#3a4a5a'],
    ['ball', [0, 3.5, 0], [0.3, 0.32, 0.3], '#fff3c0'],
    ['cone', [0, 3.85, 0], [0.36, 0.3, 0.36], '#3a4a5a'],
  ];
}
export function fenceParts() {
  return [
    ...[-0.9, -0.3, 0.3, 0.9].map((x) => ['box', [x, 0.5, 0], [0.18, 1, 0.08], '#fffaf0']),
    ...[-0.9, -0.3, 0.3, 0.9].map((x) => ['cone4', [x, 1.06, 0], [0.13, 0.15, 0.06], '#fffaf0', [0, PI / 4, 0]]),
    ['box', [0, 0.35, 0], [2.0, 0.1, 0.06], '#fffaf0'],
    ['box', [0, 0.75, 0], [2.0, 0.1, 0.06], '#fffaf0'],
  ];
}
export function postParts() {
  return [['cyl', [0, 0.45, 0], [0.09, 0.9, 0.09], '#fffaf0'], ['ball', [0, 0.92, 0], [0.12, 0.08, 0.12], '#ff8a3a']];
}
export function flowerBed() {
  return [
    ['rbox', [0, 0.2, 0], [2.4, 0.4, 1], '#c8946a'],
    ...[...Array(8)].map((_, i) => ['ball', [-0.9 + (i % 4) * 0.6, 0.5, -0.2 + Math.floor(i / 4) * 0.4], [0.18, 0.18, 0.18], ['#ff5a7a', '#ffd23f', '#ff8ad0', '#ffffff'][i % 4]]),
  ];
}

// ── sky things ──
export function puffParts(r = 1, base = '#ffffff', under = '#dde8fa', seed = 1) {
  const P = [];
  let a = seed * 9.1;
  const rnd = () => ((a = (a * 16807 + 11) % 2147483647), (a % 1000) / 1000);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * PI * 2 + rnd() * 0.5,
      rr = r * (0.45 + rnd() * 0.4);
    const k = r * (0.42 + rnd() * 0.25);
    P.push(['ball', [Math.cos(ang) * rr, (rnd() - 0.3) * r * 0.25, Math.sin(ang) * rr], [k, k * 0.75, k], (x, y) => (y < -r * 0.1 ? under : base)]);
  }
  P.push(['ball', [0, r * 0.12, 0], [r * 0.7, r * 0.36, r * 0.7], base]);
  // bumpy top so it reads as fluff, not a plate
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * PI * 2 + 0.4;
    const k = r * (0.3 + rnd() * 0.12);
    P.push(['ball', [Math.cos(ang) * r * 0.42, r * 0.2, Math.sin(ang) * r * 0.42], [k, k * 0.62, k], base]);
  }
  return P;
}
export function islandParts(r, seed = 1) {
  const P = [
    ['cone', [0, -r * 0.75, 0], [r, r * 1.5, r], (x, y) => (Math.floor(y * 0.9 + 100) % 2 ? '#b88a5a' : '#a87a4c'), [PI, 0, 0]],
    ['cyl', [0, -0.35, 0], [r * 1.03, 0.7, r * 1.03], '#6cc850'],
    ['cyl', [0, -0.05, 0], [r * 0.98, 0.12, r * 0.98], '#86d860'],
  ];
  for (let i = 0; i < 4; i++) {
    const a = seed * 1.7 + i * 1.6;
    const x = Math.cos(a) * r * 0.62,
      z = Math.sin(a) * r * 0.62;
    if (i % 2) P.push(['taper', [x, 1, z], [0.22, 2, 0.22], '#8a5a3a'], ['ball', [x, 2.4, z], [1.1, 1.2, 1.1], i === 1 ? '#5cb84a' : '#ff9ad0']);
    else P.push(['ball', [x, 0.25, z], [0.5, 0.35, 0.5], '#8ad85a'], ['ball', [x + 0.3, 0.45, z], [0.16, 0.16, 0.16], '#ffd23f']);
  }
  for (let i = 0; i < 3; i++) P.push(['cone', [Math.cos(i * 2.1 + seed) * r * 0.4, -r * 1.6, Math.sin(i * 2.1 + seed) * r * 0.4], [0.3, r * 0.6, 0.3], '#8a6a4a', [PI, 0, 0]]);
  return P;
}
export function nestParts() {
  return [
    ['cone', [0, -1.4, 0], [2.2, 2.6, 2.2], '#a08a6a', [PI, 0, 0]],
    ['torus', [0, 0.35, 0], [2.6, 2.6, 2.4], (x, z) => (Math.floor((x + z) * 4) % 2 ? '#a8784a' : '#8a6038'), [PI / 2, 0, 0]],
    ['cyl', [0, 0.1, 0], [2.6, 0.3, 2.6], '#8a6038'],
    ['ball', [0.6, 0.45, -0.5], [0.35, 0.45, 0.35], '#bfe6ff'],
    ['ball', [-0.3, 0.45, -0.8], [0.3, 0.4, 0.3], '#fff3e0'],
  ];
}
export function satParts() {
  return [
    ['rbox', [0, 0, 0], [2, 2, 2], '#ffc21a'],
    ['box', [-3, 0, 0], [3.4, 0.1, 1.6], stripes('#3a6ad8', '#2a5ac8', 3, 'x')],
    ['box', [3, 0, 0], [3.4, 0.1, 1.6], stripes('#3a6ad8', '#2a5ac8', 3, 'x')],
    ['half', [0, 1, 0.4], [0.8, 0.4, 0.8], '#e8e8e8', [-0.6, 0, 0]],
    ['cyl', [0, 1.6, 0], [0.05, 1, 0.05], '#888'],
  ];
}
export function moonParts(r) {
  const P = [['hball', [0, 0, 0], [r, r, r], '#fff3c8']];
  const R = [
    [0.4, 0.3, 0.86, 0.22],
    [-0.5, -0.1, 0.86, 0.16],
    [0.1, -0.5, 0.86, 0.12],
    [-0.2, 0.6, 0.77, 0.1],
    [0.7, -0.3, 0.64, 0.14],
  ];
  for (const [x, y, z, k] of R) P.push(['ball', [x * r, y * r, z * r], [k * r, k * r, k * r * 0.3], '#e8d8a8']);
  // a sleepy face
  P.push(['ball', [-0.25 * r, 0.05 * r, 0.97 * r], [0.12 * r, 0.03 * r, 0.04 * r], '#6a5a3a'], ['ball', [0.2 * r, 0.05 * r, 0.97 * r], [0.12 * r, 0.03 * r, 0.04 * r], '#6a5a3a']);
  P.push(['ball', [-0.42 * r, -0.12 * r, 0.9 * r], [0.12 * r, 0.06 * r, 0.04 * r], '#ffb0a8'], ['ball', [0.4 * r, -0.12 * r, 0.9 * r], [0.12 * r, 0.06 * r, 0.04 * r], '#ffb0a8']);
  return P;
}
export function kiteParts(c1, c2) {
  return [
    ['box', [0, 0, 0], [2.4, 2.4, 0.12], (x, y) => (x * y > 0 ? c1 : c2), [0, 0, PI / 4]],
    rod([0, -1.7, 0.08], [0, 1.7, 0.08], 0.05, '#6a4a3a'),
    rod([-1.7, 0, 0.08], [1.7, 0, 0.08], 0.05, '#6a4a3a'),
    ...eyes(0.45, 0.3, 0.12, 0.22),
    ['ball', [0, -0.4, 0.12], [0.3, 0.12, 0.05], '#2a2630'],
  ];
}
export function vaneParts() {
  return [
    ['cyl', [0, -0.9, 0], [0.06, 1.8, 0.06], '#3a4048'],
    ['box', [0, 0, 0], [2.2, 0.08, 0.08], '#3a4048'],
    ['cone', [1.15, 0, 0], [0.18, 0.4, 0.18], '#ffc21a', [0, 0, -PI / 2]],
    ['box', [-1.0, 0, 0], [0.5, 0.45, 0.06], '#ffc21a'],
    // the rooster
    ['ball', [0, 0.45, 0], [0.42, 0.3, 0.12], '#ffc21a'],
    ['ball', [0.38, 0.75, 0], [0.18, 0.2, 0.1], '#ffc21a'],
    ['ball', [0.42, 0.98, 0], [0.12, 0.1, 0.06], '#ff4d5e'],
    ['cone', [-0.45, 0.75, 0], [0.22, 0.55, 0.1], '#ffc21a', [0, 0, 0.5]],
  ];
}
export function birdParts(kind) {
  const C = { pigeon: ['#a8b4c8', '#8894a8', '#ffb02e', 1.1], sparrow: ['#c8945a', '#a87a4a', '#ffb02e', 1], gull: ['#ffffff', '#c8d0dc', '#ffb02e', 1.5], goose: ['#e8e4dc', '#a8a49c', '#ff8a2a', 1.8], eagle: ['#7a5030', '#5a3a20', '#ffd23f', 2.4] }[kind];
  const [body, wing, beak, k] = C;
  const P = [
    ['ball', [0, 0, 0], [0.32 * k, 0.28 * k, 0.55 * k], body],
    ['ball', [0, 0.18 * k, 0.45 * k], [0.24 * k, 0.24 * k, 0.24 * k], kind === 'eagle' ? '#ffffff' : body],
    ['cone', [0, 0.15 * k, 0.74 * k], [0.07 * k, 0.2 * k, 0.07 * k], beak, [PI / 2, 0, 0]],
    ...eyes(0.12 * k, 0.25 * k, 0.57 * k, 0.065 * k),
    ['ball', [0.62 * k, 0.05 * k, 0], [0.58 * k, 0.05 * k, 0.28 * k], wing, [0, 0, -0.1], 1],
    ['ball', [-0.62 * k, 0.05 * k, 0], [0.58 * k, 0.05 * k, 0.28 * k], wing, [0, 0, 0.1], 1],
    ['ball', [0, 0, -0.62 * k], [0.22 * k, 0.05 * k, 0.28 * k], wing],
  ];
  if (kind === 'eagle') P.push(['ball', [0, 0.3 * k, 0.4 * k], [0.06 * k, 0.04 * k, 0.12 * k], '#2a2630', [0.4, 0, 0]]);
  return P;
}
export function boltParts() {
  return [
    ['box', [0, -4, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, 0.3]],
    ['box', [1.2, -11, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, -0.3]],
    ['box', [0, -18, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, 0.3]],
    ['box', [1.2, -25, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, -0.3]],
    ['box', [0, -32, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, 0.3]],
    ['box', [1.2, -39, 0], [0.5, 8, 0.2], '#fff6a0', [0, 0, -0.3]],
  ];
}
export function bridgePlank() {
  return [['box', [0, 0, 0], [1.6, 0.14, 0.5], stripes('#c88a52', '#b87a44', 2, 'x')]];
}
export function starParts() {
  return [['star', [0, 0, 0], [0.8, 0.8, 0.8], '#ffd23f']];
}
