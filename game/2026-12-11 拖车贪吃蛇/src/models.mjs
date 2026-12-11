// 拖车贪吃蛇 models: one merged geometry per thing, vertex colours, ink outlines.
// All face +z and stand on y = 0. Car bodies are TINT parts so each instance gets its own paint.
import * as T from 'three';
import { merge, TINT, eyes, rod } from './kit.mjs';
export { merge, TINT, toyMaterial, outlineMaterial, surfaceMaterial, heroMaterial } from './kit.mjs';
const TAU = Math.PI * 2;
const stripes = (a, b, k = 4, axis = 1) => (x, y, z) => (Math.floor(([x, y, z][axis] + 100) * k) % 2 ? a : b);
const DK = '#2c3038',
  GL = '#bfe9ff',
  CH = '#d8dde4';
const wheels = (W, z0, z1, r = 0.42, w = 0.34) =>
  [z0, z1].flatMap((z) =>
    [-1, 1].flatMap((sx) => [
      ['wheel', [sx * (W / 2 - 0.12), r, z], [w, r, r], DK],
      ['wheel', [sx * (W / 2 - 0.1), r, z], [w + 0.04, r * 0.5, r * 0.5], CH],
    ]),
  );
const MOUTH = new T.TorusGeometry(1, 0.16, 6, 14, Math.PI);
const YBOX = new T.BoxGeometry(1, 1, 1, 1, 24, 1);
// the face on the front: happy (fixed) or droopy (broken)
function face(fixed, x, y, z, r, lidCol) {
  const out = [];
  for (const sx of [-1, 1]) {
    out.push(['ball', [sx * x, y, z], [r, r, r * 0.6], '#ffffff']);
    if (fixed) {
      out.push(['ball', [sx * x * 0.96, y + r * 0.05, z + r * 0.42], [r * 0.55, r * 0.62, r * 0.3], '#1d2430']);
      out.push(['lowball', [sx * x * 0.9 + r * 0.12, y + r * 0.32, z + r * 0.62], [r * 0.18, r * 0.18, r * 0.1], '#ffffff']);
      out.push(['ball', [sx * (x + r * 1.15), y - r * 0.85, z - 0.02], [r * 0.38, r * 0.22, r * 0.12], '#ff8fa8']);
    } else {
      out.push(['ball', [sx * x * 0.96, y - r * 0.25, z + r * 0.42], [r * 0.45, r * 0.42, r * 0.3], '#1d2430']);
      // heavy lids and a worried brow
      out.push(['half', [sx * x, y + r * 0.02, z + 0.01], [r * 1.06, r * 0.75, r * 0.66], lidCol]);
      out.push(['box', [sx * x, y + r * 1.05, z + 0.04], [r * 1.2, r * 0.16, 0.05], '#1d2430', [0, 0, sx * -0.35]]);
    }
  }
  // smile (arc down) or frown (arc up)
  if (fixed) out.push([MOUTH, [0, y - r * 0.9, z + 0.02], [r * 0.7, r * 0.55, r * 0.5], '#1d2430', [0, 0, Math.PI]]);
  else out.push([MOUTH, [0, y - r * 1.75, z + 0.02], [r * 0.55, r * 0.4, r * 0.5], '#1d2430']);
  return out;
}
const BROKE_LID = '#b8b0a4';
export function carParts(kind, fixed) {
  const P = [];
  const lid = fixed ? TINT : BROKE_LID;
  switch (kind) {
    case 'mini':
      P.push(['rbox', [0, 0.72, 0], [1.85, 0.78, 2.95], TINT]);
      P.push(['hball', [0, 1.1, -0.2], [0.86, 0.66, 1.05], TINT]);
      P.push(['ball', [0, 1.26, 0.18], [0.74, 0.44, 0.72], GL]);
      P.push(['box', [0, 0.5, 1.5], [1.7, 0.22, 0.12], CH], ['box', [0, 0.5, -1.5], [1.7, 0.22, 0.12], CH]);
      P.push(...wheels(1.85, 0.95, -0.95, 0.4));
      P.push(...face(fixed, 0.45, 0.9, 1.48, 0.25, lid));
      break;
    case 'taxi':
      P.push(['rbox', [0, 0.72, 0], [1.95, 0.72, 3.9], TINT]);
      P.push(['rbox', [0, 1.36, -0.25], [1.72, 0.66, 2.0], TINT]);
      P.push(['box', [0, 1.36, -0.25], [1.76, 0.42, 1.7], GL]);
      P.push(['rbox', [0, 1.82, -0.25], [0.7, 0.26, 0.42], stripes('#1d2430', '#ffffff', 6, 0)]);
      P.push(['zbox', [0, 0.68, 0], [1.99, 0.14, 3.6], (x, y, z) => (Math.floor((z + 10) * 2.2) % 2 ? '#1d2430' : '#ffffff')]);
      P.push(['box', [0, 0.45, 1.96], [1.8, 0.22, 0.12], CH], ['box', [0, 0.45, -1.96], [1.8, 0.22, 0.12], CH]);
      P.push(...wheels(1.95, 1.25, -1.25, 0.42));
      P.push(...face(fixed, 0.55, 0.88, 1.96, 0.25, lid));
      break;
    case 'van':
      P.push(['rbox', [0, 1.25, -0.2], [2.05, 1.75, 4.1], TINT]);
      P.push(['rbox', [0, 0.85, 1.9], [1.95, 0.9, 0.9], TINT]);
      P.push(['box', [0, 1.55, 1.72], [1.8, 0.62, 0.5], GL, [-0.35, 0, 0]]);
      P.push(...[-1, 1].map((sx) => ['box', [sx * 1.04, 1.6, 0.6], [0.04, 0.55, 1.1], GL]));
      P.push(['box', [0, 1.4, -0.2], [2.08, 0.2, 3.9], '#ffffff']);
      P.push(['box', [0, 0.5, 2.36], [1.9, 0.22, 0.12], CH]);
      P.push(...wheels(2.05, 1.5, -1.5, 0.44));
      P.push(...face(fixed, 0.55, 0.92, 2.36, 0.26, lid));
      break;
    case 'tractor':
      P.push(['rbox', [0, 1.0, 0.7], [1.2, 0.9, 2.2], TINT]);
      P.push(['cyl', [0, 1.75, 1.4], [0.1, 0.8, 0.1], DK]);
      P.push(['rbox', [0, 1.6, -0.7], [1.5, 1.2, 1.3], TINT]);
      P.push(['box', [0, 2.05, -0.7], [1.3, 0.7, 1.32], GL]);
      P.push(['rbox', [0, 2.5, -0.7], [1.9, 0.14, 1.7], '#ffffff']);
      P.push(['wheel', [-0.92, 0.82, -0.9], [0.45, 0.82, 0.82], DK], ['wheel', [0.92, 0.82, -0.9], [0.45, 0.82, 0.82], DK]);
      P.push(['wheel', [-0.95, 0.82, -0.9], [0.48, 0.45, 0.45], '#ffd23f'], ['wheel', [0.95, 0.82, -0.9], [0.48, 0.45, 0.45], '#ffd23f']);
      P.push(...[-1, 1].map((sx) => ['wheel', [sx * 0.75, 0.42, 1.35], [0.3, 0.42, 0.42], DK]));
      P.push(...face(fixed, 0.32, 1.14, 1.82, 0.21, lid));
      break;
    case 'bumper':
      P.push(['hball', [0, 0.45, 0], [1.0, 0.62, 1.3], TINT]);
      P.push(['torus', [0, 0.4, 0], [1.0, 1.28, 0.9], '#1d2430', [Math.PI / 2, 0, 0]]);
      P.push(['rbox', [0, 0.95, -0.55], [1.2, 0.6, 0.35], TINT]);
      P.push(['cyl', [0, 2.0, -0.85], [0.06, 2.2, 0.06], CH]);
      P.push(['ball', [0, 3.1, -0.85], [0.14, 0.14, 0.14], '#ffd23f']);
      P.push(...face(fixed, 0.4, 0.74, 1.1, 0.23, lid));
      break;
    case 'icecream':
      P.push(['rbox', [0, 1.3, -0.3], [2.15, 1.85, 4.1], TINT]);
      P.push(['rbox', [0, 0.85, 1.85], [2.05, 0.9, 1.0], TINT]);
      P.push(['box', [0, 1.6, 1.68], [1.85, 0.62, 0.5], GL, [-0.35, 0, 0]]);
      P.push(['box', [1.09, 1.45, -0.4], [0.05, 0.85, 2.2], '#fff6d8']);
      P.push(['box', [1.12, 1.0, -0.4], [0.2, 0.08, 2.3], '#ffffff']);
      P.push(['zbox', [0, 2.15, -0.3], [2.2, 0.22, 4.15], stripes('#ff8fb8', '#ffffff', 2.2, 2)]);
      P.push(['cone', [0, 2.75, -0.5], [0.38, 1.0, 0.38], '#e8b070', [Math.PI, 0, 0]]);
      P.push(['ball', [0, 3.35, -0.5], [0.5, 0.42, 0.5], '#ffb3d6'], ['ball', [0, 3.72, -0.5], [0.36, 0.3, 0.36], '#fff3a0']);
      P.push(['ball', [0.05, 3.95, -0.5], [0.1, 0.1, 0.1], '#ff4d4d']);
      P.push(['box', [0, 0.5, 2.4], [1.95, 0.22, 0.12], CH]);
      P.push(...wheels(2.15, 1.5, -1.6, 0.45));
      P.push(...face(fixed, 0.58, 0.97, 2.37, 0.26, lid));
      break;
    case 'bus':
      P.push(['rbox', [0, 1.65, 0], [2.45, 2.4, 7.1], TINT]);
      P.push(['box', [0, 2.15, -0.2], [2.5, 0.75, 6.2], GL]);
      P.push(...Array.from({ length: 6 }, (_, i) => ['box', [0, 2.15, -2.9 + i * 1.08], [2.53, 0.78, 0.12], TINT]));
      P.push(['box', [0, 2.0, 3.5], [2.1, 1.1, 0.12], GL]);
      P.push(['box', [0, 1.1, 0], [2.5, 0.22, 7.0], '#ffffff']);
      P.push(['rbox', [0, 3.0, 0.5], [1.6, 0.3, 2.4], '#e8e8e8']);
      P.push(['box', [0, 0.55, 3.58], [2.3, 0.24, 0.14], CH], ['box', [0, 0.55, -3.58], [2.3, 0.24, 0.14], CH]);
      P.push(...wheels(2.45, 2.3, -2.3, 0.52));
      P.push(...face(fixed, 0.72, 1.08, 3.58, 0.31, lid));
      break;
    case 'fire':
      P.push(['rbox', [0, 1.35, 2.0], [2.35, 1.9, 2.2], TINT]);
      P.push(['box', [0, 1.75, 2.95], [2.1, 0.75, 0.4], GL, [-0.25, 0, 0]]);
      P.push(['rbox', [0, 1.25, -1.1], [2.35, 1.7, 4.0], TINT]);
      P.push(['box', [0, 1.2, -1.1], [2.4, 0.18, 3.9], '#ffffff']);
      P.push(...Array.from({ length: 3 }, (_, i) => ['box', [1.19, 1.3, -2.4 + i * 1.3], [0.04, 1.0, 1.0], '#e0e4ea']));
      P.push(['box', [-0.45, 2.35, -0.6], [0.1, 0.12, 5.6], CH], ['box', [0.45, 2.35, -0.6], [0.1, 0.12, 5.6], CH]);
      P.push(...Array.from({ length: 9 }, (_, i) => ['box', [0, 2.35, -3.2 + i * 0.65], [0.9, 0.08, 0.08], CH]));
      P.push(['rbox', [0, 2.45, 2.0], [1.2, 0.2, 0.4], '#4ab0ff']);
      P.push(['box', [0, 0.5, 3.12], [2.2, 0.24, 0.14], CH]);
      P.push(...wheels(2.35, 2.0, -2.0, 0.5));
      P.push(...face(fixed, 0.66, 0.97, 3.12, 0.29, lid));
      break;
  }
  return P;
}
export const carGeo = (k, fixed) => merge(carParts(k, fixed));

// ── the tow truck ─────────────────────────────────────
export function truckGeos(paint) {
  const B = paint.body,
    Tr = paint.trim;
  const body = merge([
    ['rbox', [0, 0.82, 0], [2.4, 0.5, 5.2], DK],
    ['rbox', [0, 1.65, 1.05], [2.35, 1.55, 2.1], B],
    ['rbox', [0, 2.48, 0.95], [2.2, 0.18, 1.8], Tr],
    ['box', [0, 2.0, 2.05], [2.0, 0.66, 0.1], GL, [-0.15, 0, 0]],
    ['box', [-0.45, 2.12, 2.1], [0.5, 0.08, 0.02], '#ffffff', [0, 0, 0.5]],
    ...[-1, 1].map((sx) => ['box', [sx * 1.18, 2.0, 1.05], [0.06, 0.6, 1.4], GL]),
    ['rbox', [0, 1.2, 2.45], [2.3, 0.85, 1.0], B],
    ...eyes(0.55, 1.3, 2.95, 0.25),
    ['ball', [-0.98, 1.02, 2.92], [0.15, 0.08, 0.04], '#ff8fa8'],
    ['ball', [0.98, 1.02, 2.92], [0.15, 0.08, 0.04], '#ff8fa8'],
    [MOUTH, [0, 1.02, 2.96], [0.22, 0.18, 0.2], '#3a2418', [0, 0, Math.PI]],
    ['rbox', [0, 0.72, 3.0], [2.5, 0.34, 0.3], CH],
    ...[-1, 1].map((sx) => ['cyl', [sx * 0.95, 1.1, 3.05], [0.07, 0.7, 0.07], CH]),
    ['rbox', [0, 2.7, 0.9], [1.5, 0.2, 0.4], '#ffffff'],
    ...[-1, 1].map((sx) => ['rbox', [sx * 1.42, 2.0, 1.75], [0.22, 0.32, 0.1], Tr]),
    ['rbox', [0, 1.2, -1.45], [2.4, 0.3, 2.9], Tr],
    ...[-1, 1].map((sx) => ['zbox', [sx * 1.18, 1.45, -1.45], [0.08, 0.3, 2.8], stripes('#ffd23f', '#1d2430', 2.5, 2)]),
    ['cyl', [0, 1.55, -0.7], [0.55, 0.5, 0.55], DK],
    ['torus', [0, 1.62, -0.7], [0.45, 0.45, 0.6], '#ffd23f', [Math.PI / 2, 0, 0]],
    rod([0, 1.7, -0.7], [0, 3.2, -2.5], 0.2, Tr),
    rod([0, 3.2, -2.5], [0, 2.5, -3.0], 0.14, Tr),
    ['ball', [0, 3.2, -2.5], [0.24, 0.24, 0.24], DK],
    ...[[-1, 1.45], [1, 1.45], [-1, -1.75], [1, -1.75]].map(([sx, z]) => ['half', [sx * 1.2, 0.98, z], [0.34, 0.52, 0.78], Tr, [0, 0, (sx * Math.PI) / 2]]),
    ['rbox', [0, 0.78, -2.65], [2.3, 0.3, 0.2], CH],
    ...[-1, 1].map((sx) => ['ball', [sx * 0.9, 0.95, -2.75], [0.14, 0.14, 0.06], '#ff4d4d']),
  ]);
  const wheel = merge([
    ['wheel', [0, 0, 0], [0.5, 0.6, 0.6], DK],
    ['wheel', [0, 0, 0], [0.52, 0.34, 0.34], CH],
    ['wheel', [0, 0, 0], [0.54, 0.12, 0.12], Tr],
    ...[0, 1, 2, 3, 4, 5].map((i) => ['box', [0, Math.cos(i * 1.047) * 0.55, Math.sin(i * 1.047) * 0.55], [0.54, 0.14, 0.16], '#1d2024', [i * 1.047, 0, 0]]),
  ]);
  return { body, wheel };
}
export function hookGeo() {
  return merge([
    ['cyl', [0, -0.35, 0], [0.04, 0.7, 0.04], '#3a3f48'],
    ['torus', [0, -0.85, 0.12], [0.2, 0.2, 0.5], '#ffb02e', [0, Math.PI / 2, 0]],
  ]);
}
// the driver poking out of the sunroof
export function driverGeo(id) {
  const C = { dog: ['#e8a05a', '#fff3e0', '#5a3a2a'], cat: ['#ff9a3d', '#fff3e0', '#c8641e'], panda: ['#ffffff', '#ffffff', '#1d2430'], frog: ['#6cd46a', '#e8ffd0', '#3a8a3a'] }[id] || ['#e8a05a', '#fff3e0', '#5a3a2a'];
  const P = [
    ['hball', [0, 0.45, 0], [0.55, 0.62, 0.5], C[0]],
    ['ball', [0, 0.45, 0.33], [0.3, 0.22, 0.2], C[1]],
    ['ball', [0, 0.52, 0.5], [0.1, 0.08, 0.06], '#1d2430'],
    ...eyes(0.2, 0.72, 0.4, 0.1),
    ['rbox', [0, 0.0, 0], [0.7, 0.5, 0.5], '#4a8ae0'],
    ['cyl', [0, 1.02, 0], [0.5, 0.08, 0.5], '#ff5a4a'],
    ['hball', [0, 1.04, 0], [0.4, 0.25, 0.4], '#ff5a4a'],
    ['box', [0, 1.02, 0.42], [0.6, 0.05, 0.35], '#ff5a4a'],
  ];
  if (id === 'dog') P.push(...[-1, 1].map((sx) => ['ball', [sx * 0.5, 0.62, 0], [0.14, 0.3, 0.12], C[2], [0, 0, sx * 0.3]]));
  if (id === 'cat') P.push(...[-1, 1].map((sx) => ['cone', [sx * 0.32, 1.12, 0.05], [0.14, 0.3, 0.12], C[0], [0, 0, sx * -0.2]]));
  if (id === 'panda') P.push(...[-1, 1].map((sx) => ['ball', [sx * 0.4, 0.95, 0], [0.16, 0.16, 0.1], '#1d2430']), ...[-1, 1].map((sx) => ['ball', [sx * 0.2, 0.7, 0.38], [0.13, 0.15, 0.08], '#1d2430']));
  if (id === 'frog') P.push(...[-1, 1].map((sx) => ['ball', [sx * 0.26, 0.95, 0.2], [0.18, 0.18, 0.18], C[0]]));
  return merge(P);
}
export function towBarGeo() {
  // unit length along +z (scaled per link)
  return merge([['box', [0, 0, 0.5], [0.18, 0.18, 1], '#ffd23f'], ['box', [0, 0.1, 0.5], [0.08, 0.04, 1.0], '#2a2a32']]);
}
// "!" bubble over a broken car
export function alertGeo() {
  return merge([
    ['ball', [0, 0, 0], [0.62, 0.62, 0.22], '#ffffff'],
    ['cone', [0, -0.66, 0], [0.22, 0.4, 0.12], '#ffffff', [Math.PI, 0, 0]],
    ['rbox', [0, 0.1, 0.18], [0.17, 0.52, 0.08], '#ff4d4d'],
    ['ball', [0, -0.3, 0.18], [0.11, 0.11, 0.05], '#ff4d4d'],
  ]);
}
export function arrowGeo() {
  return merge([
    ['box', [0, 0, -0.3], [0.7, 0.18, 1.6], '#ffffff'],
    ['tri', [0, 0, 0.6], [1.15, 0.2, 1.0], '#ffffff'],
  ]);
}

// ── props ──────────────────────────────────────────────
export function propGeo(k) {
  switch (k) {
    case 'lamp':
      return merge([
        ['cyl', [0, 0.15, 0], [0.32, 0.3, 0.32], '#3a4452'],
        ['cyl', [0, 2.3, 0], [0.11, 4.4, 0.11], '#3a4452'],
        rod([0, 4.4, 0], [0, 4.7, 0.8], 0.07, '#3a4452'),
        ['hball', [0, 4.75, 0.95], [0.42, 0.26, 0.42], '#3a4452'],
        ['ball', [0, 4.68, 0.95], [0.3, 0.14, 0.3], '#fff2b0'],
        ['box', [0, 3.2, 0.12], [0.5, 0.8, 0.06], stripes('#ff6a8a', '#ffd23f', 2, 1)],
      ]);
    case 'hydrant':
      return merge([
        ['cyl', [0, 0.45, 0], [0.32, 0.9, 0.32], '#ff4d4d'],
        ['hball', [0, 0.9, 0], [0.34, 0.3, 0.34], '#ff4d4d'],
        ['cyl', [0, 0.65, 0], [0.12, 0.8, 0.12], '#ffd23f', [0, 0, Math.PI / 2]],
        ['cyl', [0, 0.06, 0], [0.42, 0.12, 0.42], '#c83030'],
      ]);
    case 'rail':
      return merge([
        ['rbox', [0, 0.5, 0], [0.32, 1.0, 0.32], '#ffffff'],
        ['box', [0, 0.82, 0], [0.35, 0.18, 0.35], '#ff4d4d'],
        ['rbox', [0, 0.62, 0], [0.12, 0.3, 4.4], '#c8d0d8'],
      ]);
    case 'fencepost':
      return merge([
        ['rbox', [0, 0.6, 0], [0.26, 1.2, 0.26], '#c98f55'],
        ['box', [0, 0.85, 0], [0.12, 0.16, 4.6], '#e0b070'],
        ['box', [0, 0.45, 0], [0.12, 0.16, 4.6], '#e0b070'],
      ]);
    case 'cone':
      return merge([
        ['box', [0, 0.05, 0], [0.9, 0.1, 0.9], '#ff6a2a'],
        ['cone', [0, 0.65, 0], [0.42, 1.2, 0.42], (x, y) => ((y > 0.5 && y < 0.72) || (y > 0.92 && y < 1.08) ? '#ffffff' : '#ff6a2a')],
      ]);
    case 'bin':
      return merge([
        ['rbox', [0, 0.6, 0], [0.9, 1.2, 0.9], '#3fbf5a'],
        ['rbox', [0, 1.25, 0], [1.0, 0.16, 1.0], '#2f9a48'],
        ...eyes(0.18, 0.8, 0.45, 0.1),
      ]);
    case 'bale':
      return merge([
        ['cyl', [0, 0.95, 0], [0.95, 1.4, 0.95], (x, y, z) => (Math.floor(Math.atan2(y - 0.95, z) * 3 + 10) % 2 ? '#f2d070' : '#e8c060'), [0, 0, Math.PI / 2]],
        ['cyl', [0, 0.95, 0], [0.97, 0.12, 0.97], '#d89a40', [0, 0, Math.PI / 2]],
      ]);
    case 'crate':
      return merge([
        ['rbox', [0, 0.75, 0], [1.5, 1.5, 1.5], '#d99a5a'],
        ['box', [0, 0.75, 0], [1.54, 0.2, 1.54], '#b87a3a'],
        ['box', [0, 0.75, 0], [0.2, 1.54, 1.54], '#b87a3a'],
      ]);
    case 'pin':
      return merge([
        ['ball', [0, 0.75, 0], [0.62, 0.8, 0.62], '#ffffff'],
        ['cyl', [0, 1.6, 0], [0.32, 0.6, 0.32], '#ffffff'],
        ['cyl', [0, 1.5, 0], [0.34, 0.16, 0.34], '#ff4d4d'],
        ['cyl', [0, 1.75, 0], [0.33, 0.1, 0.33], '#ff4d4d'],
        ['ball', [0, 2.15, 0], [0.42, 0.45, 0.42], '#ffffff'],
        ...eyes(0.15, 2.2, 0.36, 0.09),
      ]);
  }
}
export function treeGeo(k) {
  switch (k) {
    case 'tree':
      return merge([
        ['cyl', [0, 1.1, 0], [0.28, 2.2, 0.28], '#a8693a'],
        ['ball', [0, 2.9, 0], [1.7, 1.5, 1.7], '#5cc94a'],
        ['ball', [0.8, 3.5, 0.3], [1.1, 1.0, 1.1], '#6fd85a'],
        ['ball', [-0.7, 3.4, -0.4], [1.0, 0.95, 1.0], '#4fb840'],
        ['ball', [0.2, 4.1, -0.1], [0.8, 0.7, 0.8], '#7fe060'],
      ]);
    case 'palm':
      return merge([
        ...Array.from({ length: 6 }, (_, i) => ['cyl', [Math.sin(i * 0.25) * 0.3, 0.4 + i * 0.75, 0], [0.22 - i * 0.015, 0.78, 0.22 - i * 0.015], i % 2 ? '#c98f55' : '#b87a45']),
        ...Array.from({ length: 6 }, (_, i) => ['ball', [Math.sin((i * TAU) / 6) * 1.2, 4.6, Math.cos((i * TAU) / 6) * 1.2], [1.4, 0.16, 0.45], '#4fc95a', [0, (i * TAU) / 6 + Math.PI / 2, -0.35]]),
        ['ball', [0, 4.6, 0], [0.4, 0.35, 0.4], '#8a5a2a'],
      ]);
    case 'pine':
      return merge([
        ['cyl', [0, 0.6, 0], [0.25, 1.2, 0.25], '#8a5a2a'],
        ['cone', [0, 2.0, 0], [1.6, 2.0, 1.6], '#3f9a5a'],
        ['cone', [0, 3.1, 0], [1.25, 1.8, 1.25], '#4fb06a'],
        ['cone', [0, 4.1, 0], [0.85, 1.5, 0.85], '#5fc47a'],
      ]);
    case 'rock':
      return merge([
        ['lowball', [0, 0.7, 0], [1.6, 1.1, 1.3], '#a8a4b0'],
        ['lowball', [0.9, 0.45, 0.4], [0.8, 0.6, 0.7], '#9894a0'],
        ['lowball', [-0.2, 1.3, -0.1], [0.8, 0.5, 0.7], '#bcb8c4'],
      ]);
    case 'bush':
      return merge([
        ['ball', [0, 0.5, 0], [0.9, 0.7, 0.9], '#56b84a'],
        ['ball', [0.6, 0.45, 0.2], [0.6, 0.5, 0.6], '#68c85a'],
        ['ball', [-0.5, 0.4, -0.3], [0.55, 0.45, 0.55], '#4aa844'],
        ['ball', [0.2, 0.9, 0.1], [0.15, 0.15, 0.15], '#ff8fb0'],
      ]);
    case 'flowers':
      return merge([
        ['ball', [0, 0.25, 0], [0.7, 0.3, 0.7], '#5cc94a'],
        ...Array.from({ length: 5 }, (_, i) => ['ball', [Math.sin(i * 1.3) * 0.45, 0.5, Math.cos(i * 1.3) * 0.45], [0.16, 0.12, 0.16], ['#ff6a8a', '#ffd23f', '#ffffff', '#b98aff', '#ff9a3d'][i]]),
      ]);
    case 'hedge':
      return merge([
        ['rbox', [0, 1.0, 0], [6.4, 2.0, 6.4], '#4fae52'],
        ['ball', [-1.6, 2.0, 0.5], [1.2, 0.6, 1.2], '#5cc05a'],
        ['ball', [1.4, 2.0, -0.6], [1.3, 0.6, 1.3], '#58b856'],
        ['ball', [2.4, 1.1, 3.2], [0.18, 0.18, 0.18], '#ffffff'],
        ['ball', [-2.2, 1.5, 3.2], [0.18, 0.18, 0.18], '#ff8fb0'],
      ]);
    case 'ridge':
      return merge([
        ['lowball', [0, 1.6, 0], [3.6, 3.4, 3.6], '#a8a4b0'],
        ['lowball', [1.8, 1.0, 1.2], [2.0, 2.0, 2.2], '#9894a0'],
        ['lowball', [-1.2, 3.6, -0.4], [2.0, 1.6, 2.0], '#bcb8c4'],
        ['lowball', [0.3, 4.6, 0.6], [1.6, 0.8, 1.6], '#6cc45a'],
      ]);
  }
}

// ── buildings (local: facade toward +z, footprint fw × fd) ──
const WALLS = {
  shop: ['#ffe0b0', '#ffd0d8', '#d8f0ff', '#e8ffd8', '#fff3a0'],
  house: ['#fff6e8', '#ffe8d0', '#e8f4ff', '#ffeef6'],
  tower: ['#d8e8f8', '#f0e0ff', '#e0f4ea', '#fff0dc'],
  cafe: ['#fff3a0', '#ffd8e8', '#d8fff0'],
  shed: ['#c98f55', '#d8a070'],
  warehouse: ['#a8c8e0', '#d0d8e0', '#e8d0a8'],
  containers: ['#ff6a4a', '#3f8ae0', '#3fbf8a', '#ffb02e'],
  booth: ['#ff8fb8', '#8fd8ff', '#ffd23f', '#b98aff'],
  tent: ['#ff5a6a', '#4ab0ff', '#ffd23f'],
  cabin: ['#b87a45', '#a86a3a'],
  depot: ['#d8e0e8'],
};
const ROOFS = ['#ff6a4a', '#4a8ae0', '#3fbf8a', '#ff9a3d', '#b07ae0', '#e05a7a'];
function windowRow(P, y, fw, z, n, h = 1.0, frame = '#ffffff', glass = '#9fd8ff', curtain = null) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (fw / n);
    P.push(['box', [x, y, z], [0.95, h + 0.2, 0.08], frame]);
    P.push(['box', [x, y, z + 0.04], [0.75, h, 0.06], glass]);
    P.push(['box', [x - 0.12, y + h * 0.2, z + 0.08], [0.1, h * 0.5, 0.02], '#ffffff']);
    if (curtain) P.push(['box', [x + 0.2, y + 0.05, z + 0.07], [0.25, h * 0.8, 0.02], curtain]);
    P.push(['box', [x, y - h / 2 - 0.12, z + 0.1], [1.1, 0.1, 0.25], frame]);
  }
}
export function buildingParts(k, fw, fd, h, R) {
  const P = [];
  const pick = (a) => a[Math.floor(R() * a.length)];
  const wall = pick(WALLS[k] || WALLS.house);
  const roof = pick(ROOFS);
  const fz = fd / 2;
  switch (k) {
    case 'shop':
    case 'cafe':
    case 'house':
    case 'cabin': {
      const hh = k === 'cafe' ? h * 0.9 : h;
      P.push(['rbox', [0, hh / 2, 0], [fw, hh, fd], wall]);
      P.push(['box', [0, 0.2, 0], [fw + 0.3, 0.4, fd + 0.3], '#c8c0b4']);
      if (k === 'house' || k === 'cabin') {
        P.push(['tri', [0, hh + 0.75, 0], [(fd / 2 + 0.5) / 0.87, fw + 0.8, 1.5], (x, y, z) => (Math.floor((y + 10) * 2.4) % 2 ? roof : '#ffffff'), [-Math.PI / 2, 0, Math.PI / 2]]);
        P.push(['rbox', [fw * 0.25, hh + 1.6, -fd * 0.2], [0.7, 1.4, 0.7], '#c86a4a']);
        windowRow(P, hh * 0.62, fw * 0.9, fz, Math.max(2, Math.round(fw / 3.2)), 1.0, '#ffffff', '#9fd8ff', '#ffb3c8');
        P.push(['box', [0, 1.05, fz + 0.02], [1.3, 2.1, 0.1], '#a8693a'], ['ball', [0.4, 1.05, fz + 0.1], [0.08, 0.08, 0.06], '#ffd23f']);
        P.push(['box', [0, 2.25, fz + 0.4], [1.8, 0.12, 0.9], roof]);
      } else {
        P.push(['box', [0, hh + 0.2, 0], [fw + 0.2, 0.4, fd + 0.2], '#ffffff']);
        P.push(['box', [0, 1.3, fz + 0.03], [fw * 0.8, 1.9, 0.08], '#ffffff']);
        P.push(['box', [-fw * 0.12, 1.3, fz + 0.07], [fw * 0.5, 1.6, 0.06], '#9fd8ff']);
        P.push(['box', [fw * 0.27, 1.1, fz + 0.07], [1.1, 2.1, 0.06], '#a8693a']);
        P.push(['xbox', [0, 2.75, fz + 0.75], [fw * 0.86, 0.12, 1.5], stripes(roof, '#ffffff', 1.4, 0), [0.25, 0, 0]]);
        P.push(['rbox', [0, 3.35, fz + 0.12], [fw * 0.5, 0.7, 0.2], '#ffffff']);
        P.push(['rbox', [0, 3.35, fz + 0.2], [fw * 0.4, 0.4, 0.06], roof]);
        if (hh > 5.5) windowRow(P, hh - 1.4, fw * 0.9, fz, Math.max(2, Math.round(fw / 3)), 0.9);
        if (k === 'cafe') {
          P.push(['cyl', [fw * 0.3, 0.55, fz + 2.2], [0.5, 0.06, 0.5], '#ffffff'], ['cyl', [fw * 0.3, 0.3, fz + 2.2], [0.06, 0.5, 0.06], '#3a4452']);
          P.push(['cone', [fw * 0.3, 1.9, fz + 2.2], [1.1, 0.6, 1.1], stripes(roof, '#ffffff', 3, 0)], ['cyl', [fw * 0.3, 1.2, fz + 2.2], [0.04, 1.4, 0.04], '#3a4452']);
        }
      }
      break;
    }
    case 'tower':
      P.push(['rbox', [0, h / 2, 0], [fw, h, fd], wall]);
      P.push(['box', [0, h + 0.25, 0], [fw + 0.3, 0.5, fd + 0.3], '#ffffff']);
      for (let f = 0; f < Math.floor((h - 1.5) / 2.6); f++) windowRow(P, 2.2 + f * 2.6 + (f ? 0 : 0.6), fw * 0.92, fd / 2, Math.max(2, Math.round(fw / 2.6)), 1.1, '#ffffff', '#8fd0ff');
      P.push(['rbox', [fw * 0.2, h + 1.0, 0], [1.6, 1.0, 1.6], '#c8d0d8'], ['cyl', [-fw * 0.25, h + 1.6, -0.5], [0.06, 2.2, 0.06], '#c8d0d8'], ['ball', [-fw * 0.25, h + 2.7, -0.5], [0.15, 0.15, 0.15], '#ff4d4d']);
      P.push(['box', [0, 2.8, fd / 2 + 0.6], [3.2, 0.15, 1.3], roof]);
      break;
    case 'barn':
      P.push(['rbox', [0, h * 0.4, 0], [fw, h * 0.8, fd], (x) => (Math.floor((x + 50) * 1.2) % 2 ? '#e0503a' : '#d0402e')]);
      P.push(['tri', [0, h * 0.8 + 1.0, 0], [(fd / 2 + 0.4) / 0.87, fw + 0.6, 2.0], '#5a4a44', [-Math.PI / 2, 0, Math.PI / 2]]);
      P.push(['box', [0, h * 0.32, fd / 2 + 0.05], [fw * 0.4, h * 0.64, 0.1], '#ffffff']);
      P.push(['box', [0, h * 0.32, fd / 2 + 0.1], [fw * 0.34, h * 0.56, 0.08], '#c0382a']);
      P.push(['box', [0, h * 0.32, fd / 2 + 0.16], [fw * 0.36, 0.25, 0.05], '#ffffff', [0, 0, 0.9]], ['box', [0, h * 0.32, fd / 2 + 0.16], [fw * 0.36, 0.25, 0.05], '#ffffff', [0, 0, -0.9]]);
      P.push(['box', [0, h * 0.82, fd / 2 + 0.05], [1.4, 1.2, 0.1], '#ffffff'], ['box', [0, h * 0.82, fd / 2 + 0.1], [1.1, 0.9, 0.06], '#3a2a20']);
      break;
    case 'silo':
      P.push(['cyl', [0, h / 2, 0], [fw / 2, h, fw / 2], (x, y) => (Math.floor(y / 1.5) % 2 ? '#e8ecf0' : '#d0d8e0')]);
      P.push(['hball', [0, h, 0], [fw / 2, fw * 0.35, fw / 2], '#ff6a4a']);
      break;
    case 'shed':
      P.push(['rbox', [0, h / 2, 0], [fw, h, fd], wall]);
      P.push(['box', [0, h + 0.15, 0], [fw + 0.6, 0.3, fd + 0.6], '#8a9aa8', [0.08, 0, 0]]);
      P.push([YBOX, [0, 1.1, fd / 2 + 0.05], [fw * 0.5, 2.0, 0.1], (x, y) => (Math.floor(y * 4) % 2 ? '#c8d0d8' : '#b0b8c0')]);
      break;
    case 'warehouse':
    case 'depot': {
      P.push(['rbox', [0, h / 2, 0], [fw, h, fd], wall]);
      P.push(['halfdisc', [0, h, 0], [fd / 2, fw, 1.6], (x, y, z) => (Math.floor((x + 50) * 0.8) % 2 ? '#8a9aa8' : '#9aaab8'), [-Math.PI / 2, 0, Math.PI / 2]]);
      const nd = Math.max(1, Math.floor(fw / 5));
      for (let i = 0; i < nd; i++) {
        const x = (i - (nd - 1) / 2) * 5;
        P.push([YBOX, [x, 1.8, fd / 2 + 0.05], [3.4, 3.4, 0.1], (xx, y) => (Math.floor(y * 3) % 2 ? '#e0e4ea' : '#c8d0d8')]);
        P.push(['box', [x, 3.8, fd / 2 + 0.05], [3.6, 0.3, 0.15], '#ffd23f']);
      }
      if (k === 'depot') P.push(['rbox', [0, h - 1, fd / 2 + 0.2], [fw * 0.5, 1.0, 0.3], '#ff9a3d']);
      break;
    }
    case 'containers':
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const c = pick(WALLS.containers);
          P.push(['rbox', [(i - 0.5) * fw * 0.5, 1.3 + j * 2.6, 0], [fw * 0.48, 2.5, fd * 0.95], (x) => (Math.floor((x + 50) * 2.5) % 2 ? c : '#ffffff')]);
        }
      break;
    case 'crane':
      P.push(...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['box', [sx * fw * 0.35, h * 0.4, sz * fd * 0.35], [0.4, h * 0.8, 0.4], '#ffb02e'])));
      P.push(['box', [0, h * 0.8, 0], [fw * 0.9, 0.8, fd * 0.9], '#ffb02e']);
      P.push(['box', [0, h * 0.8 + 0.8, fd * 0.6], [1.0, 0.7, fd * 2.6], '#ffb02e']);
      P.push(['rbox', [0, h * 0.8 + 1.4, -fd * 0.2], [2.4, 1.6, 2.2], '#ffffff'], ['box', [0, h * 0.8 + 1.5, -fd * 0.2 + 1.12], [1.8, 0.8, 0.05], '#9fd8ff']);
      break;
    case 'booth':
      P.push(['rbox', [0, h * 0.4, 0], [fw, h * 0.8, fd], wall]);
      P.push(['cone', [0, h + 0.4, 0], [Math.max(fw, fd) * 0.75, 1.8, Math.max(fw, fd) * 0.75], (x, y, z) => (Math.floor((Math.atan2(x, z) + 4) * 2.5) % 2 ? roof : '#ffffff')]);
      P.push(['box', [0, h * 0.45, fd / 2 + 0.05], [fw * 0.7, h * 0.4, 0.1], '#fff6d8']);
      P.push(['ball', [0, h + 1.5, 0], [0.3, 0.3, 0.3], '#ffd23f']);
      break;
    case 'tent': {
      const st = (x, y, z) => (Math.floor((Math.atan2(x, z) + 4) * 2.5) % 2 ? wall : '#ffffff');
      P.push(['cyl', [0, h * 0.3, 0], [fw / 2, h * 0.6, fw / 2], st]);
      P.push(['cone', [0, h * 0.85, 0], [fw * 0.55, h * 0.5, fw * 0.55], st]);
      P.push(['cyl', [0, h * 1.2, 0], [0.05, 1.2, 0.05], '#3a4452'], ['box', [0.4, h * 1.35, 0], [0.8, 0.45, 0.04], '#ffd23f']);
      break;
    }
  }
  return P;
}
// fixed landmarks
export function landmarkParts(k) {
  switch (k) {
    case 'wheel':
      return [
        ...[-1, 1].map((sx) => rod([sx * 3, 0, 0], [sx * 0.5, 11, 0], 0.35, '#ffffff')),
        ...[-1, 1].map((sx) => rod([sx * 3, 0, -1.5], [sx * 0.5, 11, -1.5], 0.35, '#ffffff')),
        ['rbox', [0, 0.3, -0.75], [8, 0.6, 4], '#ff8fb8'],
        ['rbox', [-3, 1.2, 2.2], [2.4, 2.4, 1.8], '#ffd23f'],
      ];
    case 'carousel':
      return [
        ['cyl', [0, 0.3, 0], [7, 0.6, 7], '#ffffff'],
        ['cyl', [0, 3.0, 0], [0.5, 6, 0.5], '#ffd23f'],
        ['cone', [0, 7.2, 0], [7.4, 2.6, 7.4], (x, y, z) => (Math.floor((Math.atan2(x, z) + 4) * 2.6) % 2 ? '#ff6a8a' : '#ffffff')],
        ['ball', [0, 8.8, 0], [0.6, 0.6, 0.6], '#4ab0ff'],
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * TAU;
          return ['cyl', [Math.sin(a) * 5, 3.2, Math.cos(a) * 5], [0.08, 5.6, 0.08], '#ffd23f'];
        }),
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * TAU;
          return ['rbox', [Math.sin(a) * 5, 1.6 + (i % 2) * 0.5, Math.cos(a) * 5], [0.6, 0.9, 1.5], ['#ffffff', '#ffb3d6', '#8fd8ff', '#fff3a0'][i % 4], [0, a + Math.PI / 2, 0]];
        }),
      ];
    case 'windmill':
      return [
        ['taper', [0, 5, 0], [3.2, 10, 3.2], '#fff6e8'],
        ['cone', [0, 11.2, 0], [3.0, 2.6, 3.0], '#e0503a'],
        ['box', [0, 1.2, 2.9], [1.4, 2.4, 0.3], '#a8693a'],
        ['ball', [0, 9.6, 2.6], [0.5, 0.5, 0.5], '#5a4a44'],
      ];
    case 'lighthouse':
      return [
        ['taper', [0, 6, 0], [3.4, 12, 3.4], (x, y) => (Math.floor(y / 2.4) % 2 ? '#ff4d4d' : '#ffffff')],
        ['cyl', [0, 12.6, 0], [2.0, 1.4, 2.0], '#ffe27a'],
        ['cone', [0, 14.0, 0], [2.4, 1.6, 2.4], '#ff4d4d'],
      ];
    case 'waterTower':
      return [
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['cyl', [sx * 1.6, 4, sz * 1.6], [0.2, 8, 0.2], '#c98f55'])),
        ['cyl', [0, 9.5, 0], [3.2, 3.2, 3.2], '#4ab0ff'],
        ['cone', [0, 11.8, 0], [3.4, 1.4, 3.4], '#ffffff'],
      ];
    case 'clock':
      return [
        ['cyl', [0, 2.6, 0], [0.24, 5.2, 0.24], '#3a4452'],
        ['cyl', [0, 5.6, 0], [1.1, 0.5, 1.1], '#ffffff', [Math.PI / 2, 0, 0]],
        ['box', [0, 5.8, 0.3], [0.1, 0.6, 0.06], '#1d2430'],
        ['box', [0.2, 5.6, 0.3], [0.45, 0.1, 0.06], '#1d2430'],
      ];
    case 'fountain':
      return [
        ['cyl', [0, 0.4, 0], [7.8, 0.8, 7.8], '#e8e4dc'],
        ['cyl', [0, 0.55, 0], [6.9, 0.6, 6.9], '#5ac8f0'],
        ['cyl', [0, 1.6, 0], [1.2, 2.4, 1.2], '#e8e4dc'],
        ['cyl', [0, 2.8, 0], [3.0, 0.3, 3.0], '#e8e4dc'],
        ['cyl', [0, 2.95, 0], [2.6, 0.2, 2.6], '#7fd8ff'],
        ['ball', [0, 3.7, 0], [0.7, 1.1, 0.7], '#bfefff'],
      ];
    case 'arena':
      return [['cyl', [0, 0.05, 0], [16.5, 0.1, 16.5], '#ffd8ea']];
    case 'overpass':
      return [];
  }
  return [];
}

// ── garages (level 1..6) and the drive-through arch ────
export function garageParts(lv, w, d) {
  // local: road side toward +z, w across, d deep
  const P = [];
  const C = ['#4ab0ff', '#3fbf8a', '#ff9a3d', '#ff6a8a', '#a77aff', '#ffd23f'][lv - 1];
  const h = 4.5 + lv * 0.9;
  const ww = Math.min(w, 9 + lv * 2.2);
  P.push(['box', [0, 0.1, 0], [w + 1, 0.2, d + 1], '#c8c0b4']);
  P.push(['rbox', [0, h / 2, -d * 0.1], [ww, h, d * 0.8], (x, y) => (y > h - 1.2 ? C : y < 0.6 ? '#3a4452' : '#ffe9c8')]);
  P.push(['xbox', [0, h + 0.2, -d * 0.1], [ww + 0.4, 0.4, d * 0.8 + 0.4], stripes(C, '#fff6e0', 0.6, 0)]);
  // a giant wrench lying on the roof (reads from the sky camera)
  P.push(rod([-ww * 0.28, h + 0.55, -d * 0.1 + 2.2], [ww * 0.2, h + 0.55, -d * 0.1 - 1.6], 0.55, '#ffffff'));
  P.push(['torus', [ww * 0.26, h + 0.55, -d * 0.1 - 2.1], [1.3, 1.3, 1.6], '#ffffff', [Math.PI / 2, 0, 0]]);
  P.push(['ball', [-ww * 0.3, h + 0.55, -d * 0.1 + 2.4], [0.9, 0.4, 0.9], '#ffffff']);
  const bays = Math.min(4, 1 + Math.floor(lv / 2));
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * (ww / bays);
    P.push([YBOX, [x, 1.8, d * 0.3 + 0.02], [ww / bays - 0.8, 3.4, 0.1], (xx, y) => (Math.floor(y * 3.2) % 2 ? '#e0e4ea' : '#c8d0d8')]);
    P.push(['xbox', [x, 3.7, d * 0.3 + 0.05], [ww / bays - 0.4, 0.35, 0.12], stripes('#ffd23f', '#1d2430', 3, 0)]);
  }
  P.push(['rbox', [0, h + 1.5, d * 0.25], [Math.min(ww, 8), 1.8, 0.3], C]);
  P.push(rod([-1.6, h + 1.0, d * 0.25 + 0.2], [1.6, h + 2.0, d * 0.25 + 0.2], 0.22, '#ffffff'));
  P.push(['torus', [1.75, h + 2.05, d * 0.25 + 0.2], [0.42, 0.42, 0.5], '#ffffff']);
  if (lv >= 3) {
    P.push(['cyl', [ww / 2 + 1.5, 0.5, d * 0.3], [0.6, 1, 0.6], DK], ['cyl', [ww / 2 + 1.5, 1.5, d * 0.3], [0.6, 1, 0.6], DK]);
    P.push(['box', [-ww / 2 - 1.2, 2.0, d * 0.35], [0.4, 4, 0.4], C], ['ball', [-ww / 2 - 1.2, 4.3, d * 0.35], [0.7, 0.7, 0.7], '#ffd23f']);
  }
  if (lv >= 5) {
    P.push(['rbox', [0, h + 3.8, -d * 0.1], [3.4, 3.2, 3.4], '#f4f6f8'], ['cone', [0, h + 6.2, -d * 0.1], [2.6, 1.8, 2.6], C]);
    P.push(...[-1, 1].map((sx) => ['box', [sx * 1.72, h + 3.9, -d * 0.1], [0.05, 1.2, 1.6], '#9fd8ff']));
  }
  if (lv >= 6) P.push(['ball', [0, h + 7.4, -d * 0.1], [0.7, 0.7, 0.7], '#ffd23f']);
  return { parts: P, h, ww };
}
// neon tubes (drawn with a glowing basic material)
export function neonParts(lv, w, d, h) {
  if (lv < 4) return [];
  const sw = Math.min(Math.min(w, 9 + lv * 2.2), 8);
  return [
    ['box', [0, h + 2.55, d * 0.25 + 0.25], [sw + 0.4, 0.14, 0.14], '#ff4fd8'],
    ['box', [0, h + 0.45, d * 0.25 + 0.25], [sw + 0.4, 0.14, 0.14], '#ff4fd8'],
    ...[-1, 1].map((sx) => ['box', [sx * (sw / 2 + 0.2), h + 1.5, d * 0.25 + 0.25], [0.14, 2.2, 0.14], '#4ff0ff']),
  ];
}
export function archParts(hw) {
  const C = '#ff8a3d';
  return [
    ...[-1, 1].flatMap((sx) => [
      ['rbox', [sx * hw, 3.0, 0], [1.2, 6.0, 1.6], stripes(C, '#ffffff', 1.3, 1)],
      ['rbox', [sx * hw, 0.3, 0], [1.8, 0.6, 2.2], '#3a4452'],
    ]),
    ['rbox', [0, 6.3, 0], [hw * 2 + 1.6, 1.4, 1.8], C],
    ...[-1, 1].map((sz) => ['rbox', [0, 6.3, sz * 0.95], [hw * 1.5, 0.9, 0.12], '#ffffff']),
    ...[-1, 1].flatMap((sz) => [rod([-1.4, 5.95, sz * 1.05], [1.4, 6.65, sz * 1.05], 0.16, C), ['torus', [1.55, 6.68, sz * 1.05], [0.3, 0.3, 0.4], C]]),
    ...Array.from({ length: 7 }, (_, i) => ['ball', [(i - 3) * (hw / 3.2), 7.15, 0], [0.24, 0.24, 0.24], ['#ff4d4d', '#ffd23f', '#4ab0ff', '#5cc94a'][i % 4]]),
    ...Array.from({ length: 12 }, (_, i) => ['box', [(i - 5.5) * ((hw * 2 - 1) / 12), 4.9, 0], [0.5, 1.2, 0.06], ['#4ab0ff', '#ffffff'][i % 2]]),
    ['xbox', [0, 0.03, 0], [hw * 2, 0.04, 2.6], (x) => (Math.floor(x + 50) % 2 ? '#ffffff' : '#2a2a32')],
  ];
}

// ── gates between districts ────────────────────────────
// local: the road runs along z, the gap is across x (±hw)
export function gateParts(kind, hw) {
  switch (kind) {
    case 'fence':
      return {
        fixed: [...[-1, 1].map((sx) => ['rbox', [sx * (hw + 0.6), 1.4, 0], [0.9, 2.8, 0.9], '#a8693a']), ...[-1, 1].map((sx) => ['cone', [sx * (hw + 0.6), 3.1, 0], [0.7, 0.7, 0.7], '#ff6a4a'])],
        moving: [-1, 1].map((sx) => ({
          pivot: [sx * hw, 0, 0],
          open: [0, sx * 1.75, 0],
          parts: [
            ['box', [-sx * hw * 0.5, 1.0, 0], [hw, 0.22, 0.16], '#ffffff'],
            ['box', [-sx * hw * 0.5, 1.8, 0], [hw, 0.22, 0.16], '#ffffff'],
            ['box', [-sx * hw * 0.5, 1.4, 0], [hw * 1.08, 0.2, 0.15], '#ffffff', [0, 0, sx * 0.17]],
            ...Array.from({ length: 4 }, (_, i) => ['box', [-sx * (0.4 + i * hw * 0.3), 1.4, 0], [0.2, 1.7, 0.2], '#ffffff']),
          ],
        })),
      };
    case 'toll':
      return {
        fixed: [['rbox', [hw + 1.8, 1.5, 0], [2.4, 3.0, 2.4], '#ffffff'], ['box', [hw + 1.8, 1.8, 1.22], [1.8, 1.0, 0.05], '#9fd8ff'], ['rbox', [hw + 1.8, 3.2, 0], [3.0, 0.4, 3.0], '#4ab0ff'], ['rbox', [-hw - 0.6, 0.6, 0], [0.8, 1.2, 0.8], '#ffd23f']],
        moving: [{ pivot: [hw + 0.2, 1.1, 0], open: [0, 0, -1.4], parts: [['xbox', [-hw, 0, 0], [hw * 2 + 0.4, 0.34, 0.34], stripes('#ff4d4d', '#ffffff', 0.8, 0)]] }],
      };
    case 'arch':
      return {
        fixed: [
          ...[-1, 1].map((sx) => ['rbox', [sx * (hw + 0.8), 3.5, 0], [1.4, 7, 1.4], stripes('#ff6a8a', '#ffffff', 1.2, 1)]),
          ...Array.from({ length: 11 }, (_, i) => {
            const a = Math.PI * (i / 10);
            return ['ball', [-Math.cos(a) * (hw + 0.8), 7 + Math.sin(a) * 2.6, 0], [0.75, 0.85, 0.75], ['#ff4d4d', '#4ab0ff', '#ffd23f', '#5cc94a', '#b98aff'][i % 5]];
          }),
        ],
        moving: [{ pivot: [0, 1.6, 0], open: [0, 0, 0], drop: true, parts: [['box', [0, 0, 0], [hw * 2, 0.5, 0.1], '#ff4d4d'], ['ball', [0, 0, 0.1], [0.9, 0.7, 0.3], '#ffd23f']] }],
      };
    case 'tunnel':
      return {
        fixed: [
          ...[-1, 1].map((sx) => ['rbox', [sx * (hw + 2.2), 3.5, 0], [4.4, 7, 6.4], '#9894a0']),
          ['rbox', [0, 8.2, 0], [hw * 2 + 8.8, 3, 6.4], '#a8a4b0'],
          ['box', [0, 3.6, -1.5], [hw * 2, 7.2, 0.2], '#2a2a32'],
          ['lowball', [-hw - 3, 9.4, 0.6], [3.4, 2.2, 3], '#5cc94a'],
          ['lowball', [hw + 2, 9.6, -0.2], [3.6, 2.4, 3], '#4fb840'],
        ],
        moving: [{ pivot: [0, 0, 3.4], open: [0, 0, 0], drop: true, parts: [['xbox', [0, 1.3, 0], [hw * 2, 0.5, 0.25], stripes('#ffd23f', '#1d2430', 0.9, 0)], ['xbox', [0, 0.65, 0], [hw * 2, 0.4, 0.25], stripes('#1d2430', '#ffd23f', 0.9, 0)]] }],
      };
    case 'bridge':
      return {
        fixed: [...[-1, 1].flatMap((sx) => [['rbox', [sx * (hw + 0.5), 2.5, -7], [1.2, 5, 1.2], '#c8d0d8'], ['ball', [sx * (hw + 0.5), 5.3, -7], [0.5, 0.5, 0.5], '#ff4d4d']])],
        moving: [{ pivot: [0, 0.2, -7], open: [0, 0, 0], tilt: true, parts: [['zbox', [0, 0, 7], [hw * 2, 0.5, 14], (x, y, z) => (Math.floor((z + 50) * 0.8) % 2 ? '#c98f55' : '#b87a45')], ...[-1, 1].map((sx) => ['box', [sx * (hw - 0.2), 0.6, 7], [0.25, 0.7, 14], '#ffffff'])] }],
      };
  }
}
