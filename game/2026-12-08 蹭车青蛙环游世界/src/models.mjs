// Toy models built from simple parts. Each model is one merged geometry with
// vertex colours; +z is forward, y is up, origin on the ground (or on the path
// point for flying things). Wings carry a flap weight so birds flap in the shader.
import * as T from 'three';

const G = {
  box: new T.BoxGeometry(1, 1, 1),
  rbox: roundBox(),
  cyl: new T.CylinderGeometry(1, 1, 1, 10),
  cyl6: new T.CylinderGeometry(1, 1, 1, 6),
  taper: new T.CylinderGeometry(0.7, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 14),
  cone4: new T.ConeGeometry(1, 1, 4),
  ball: new T.SphereGeometry(1, 12, 9),
  lowball: new T.SphereGeometry(1, 7, 5),
  half: new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new T.TorusGeometry(1, 0.18, 8, 22),
  wheel: new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2),
  disc: new T.CylinderGeometry(1, 1, 1, 24),
};
function roundBox() {
  // a box with softened edges: subdivided, corners pulled in
  const g = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const p = g.attributes.position,
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.5 - 0.09;
    const c = new T.Vector3(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z)));
    const d = v.clone().sub(c);
    if (d.length() > 0) v.copy(c.add(d.normalize().multiplyScalar(0.09)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const FROG_BALL = new T.SphereGeometry(1, 24, 18);
const m4 = new T.Matrix4(),
  q = new T.Quaternion(),
  e = new T.Euler(),
  v3 = new T.Vector3(),
  s3 = new T.Vector3(),
  col = new T.Color();
export const TINT = 'tint';
// part: [geometry, [x,y,z], [sx,sy,sz], colour, [rx,ry,rz], flap]
export function merge(parts) {
  const pos = [],
    nor = [],
    cl = [],
    msk = [],
    fl = [];
  for (const [gk, p, s, c, r = [0, 0, 0], flap = 0] of parts) {
    const g0 = typeof gk === 'string' ? G[gk] : gk;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    e.set(r[0], r[1], r[2]);
    m4.compose(v3.set(p[0], p[1], p[2]), q.setFromEuler(e), s3.set(s[0], s[1], s[2]));
    g.applyMatrix4(m4);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    const tinted = c === TINT;
    col.set(tinted ? '#ffffff' : c);
    for (let i = 0; i < g.attributes.position.count; i++) {
      cl.push(col.r, col.g, col.b);
      msk.push(tinted ? 1 : 0);
      fl.push(flap);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
  out.setAttribute('tintMask', new T.Float32BufferAttribute(msk, 1));
  out.setAttribute('flap', new T.Float32BufferAttribute(fl, 1));
  // smoothed normals for the cartoon outline (so box corners do not crack open)
  const acc = new Map(),
    on = new Float32Array(nor.length);
  const key = (i) => `${Math.round(pos[i * 3] * 200)},${Math.round(pos[i * 3 + 1] * 200)},${Math.round(pos[i * 3 + 2] * 200)}`;
  for (let i = 0; i < pos.length / 3; i++) {
    const k = key(i);
    const a = acc.get(k) || [0, 0, 0];
    a[0] += nor[i * 3];
    a[1] += nor[i * 3 + 1];
    a[2] += nor[i * 3 + 2];
    acc.set(k, a);
  }
  for (let i = 0; i < pos.length / 3; i++) {
    const a = acc.get(key(i));
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    on[i * 3] = a[0] / l;
    on[i * 3 + 1] = a[1] / l;
    on[i * 3 + 2] = a[2] / l;
  }
  out.setAttribute('outlineNormal', new T.BufferAttribute(on, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((sx) => [
    ['ball', [sx * x, y, z], [r, r, r * 0.8], '#ffffff'],
    ['ball', [sx * x, y + r * 0.05, z + r * 0.55], [r * 0.55, r * 0.6, r * 0.35], '#1d2430'],
    ['lowball', [sx * (x + r * 0.15), y + r * 0.3, z + r * 0.75], [r * 0.18, r * 0.18, r * 0.1], '#ffffff'],
  ]);
// A cartoon person: height ~1.8, origin at the feet.
function person({ shirt = TINT, pants = '#3b4a6b', skin = '#f5c9a6', hair = '#3a2a22', cap = null, lean = 0, arms = 'down', legs = 'stand' } = {}) {
  const P = [
    ['rbox', [0, 0.95, 0], [0.5, 0.62, 0.32], shirt, [lean, 0, 0]],
    ['ball', [0, 1.5, 0.02 + lean * 0.3], [0.24, 0.26, 0.24], skin],
    ['ball', [0, 1.6, -0.02 + lean * 0.3], [0.25, 0.18, 0.25], hair],
    ...eyes(0.085, 1.52, 0.2 + lean * 0.3, 0.045),
  ];
  if (cap) P.push(['half', [0, 1.62, lean * 0.3], [0.27, 0.16, 0.27], cap], ['box', [0, 1.64, 0.24 + lean * 0.3], [0.3, 0.03, 0.18], cap]);
  if (legs === 'stand' || legs === 'board') {
    P.push(['cyl', [-0.13, 0.33, 0], [0.11, 0.66, 0.11], pants], ['cyl', [0.13, 0.33, 0], [0.11, 0.66, 0.11], pants]);
    P.push(['rbox', [-0.13, 0.04, 0.06], [0.15, 0.09, 0.28], '#ffffff'], ['rbox', [0.13, 0.04, 0.06], [0.15, 0.09, 0.28], '#ffffff']);
  }
  if (legs === 'sit') {
    P.push(['cyl', [-0.13, 0.62, 0.2], [0.11, 0.45, 0.11], pants, [1.3, 0, 0]], ['cyl', [0.13, 0.62, 0.2], [0.11, 0.45, 0.11], pants, [1.3, 0, 0]]);
    P.push(['cyl', [-0.13, 0.4, 0.4], [0.1, 0.42, 0.1], pants], ['cyl', [0.13, 0.4, 0.4], [0.1, 0.42, 0.1], pants]);
  }
  if (arms === 'down') P.push(['cyl', [-0.33, 0.95, 0], [0.08, 0.55, 0.08], shirt, [0, 0, 0.15]], ['cyl', [0.33, 0.95, 0], [0.08, 0.55, 0.08], shirt, [0, 0, -0.15]]);
  if (arms === 'front') P.push(['cyl', [-0.3, 1.05, 0.25], [0.08, 0.55, 0.08], shirt, [1.2, 0, 0.1]], ['cyl', [0.3, 1.05, 0.25], [0.08, 0.55, 0.08], shirt, [1.2, 0, -0.1]]);
  if (arms === 'out') P.push(['cyl', [-0.48, 1.08, 0], [0.08, 0.55, 0.08], shirt, [0, 0, 1.2]], ['cyl', [0.48, 1.08, 0], [0.08, 0.55, 0.08], shirt, [0, 0, -1.2]]);
  return P;
}
const raise = (parts, dy) => parts.map(([g, p, ...rest]) => [g, [p[0], p[1] + dy, p[2]], ...rest]);
const bird = (body, wing, beak, size = 1) => {
  const k = size;
  return [
    ['ball', [0, 0, 0], [0.32 * k, 0.28 * k, 0.55 * k], body],
    ['ball', [0, 0.18 * k, 0.45 * k], [0.22 * k, 0.22 * k, 0.22 * k], body],
    ['cone', [0, 0.15 * k, 0.72 * k], [0.07 * k, 0.18 * k, 0.07 * k], beak, [Math.PI / 2, 0, 0]],
    ...eyes(0.12 * k, 0.24 * k, 0.56 * k, 0.06 * k),
    ['ball', [0.6 * k, 0.05 * k, 0], [0.55 * k, 0.05 * k, 0.28 * k], wing, [0, 0, -0.1], 1],
    ['ball', [-0.6 * k, 0.05 * k, 0], [0.55 * k, 0.05 * k, 0.28 * k], wing, [0, 0, 0.1], 1],
    ['ball', [0, 0, -0.6 * k], [0.2 * k, 0.05 * k, 0.25 * k], wing],
  ];
};

export const RECIPES = {
  frog: () => [
    [FROG_BALL, [0, 0.3, 0], [0.34, 0.27, 0.38], '#5cc94a'],
    ['ball', [0, 0.22, 0.05], [0.29, 0.18, 0.32], '#c9f08a'],
    ['ball', [0.17, 0.53, 0.14], [0.13, 0.13, 0.13], '#5cc94a'],
    ['ball', [-0.17, 0.53, 0.14], [0.13, 0.13, 0.13], '#5cc94a'],
    ['ball', [0.17, 0.56, 0.22], [0.09, 0.09, 0.07], '#ffffff'],
    ['ball', [-0.17, 0.56, 0.22], [0.09, 0.09, 0.07], '#ffffff'],
    ['ball', [0.17, 0.56, 0.28], [0.05, 0.055, 0.03], '#1d2430'],
    ['ball', [-0.17, 0.56, 0.28], [0.05, 0.055, 0.03], '#1d2430'],
    ['torus', [0, 0.33, 0.27], [0.12, 0.06, 0.12], '#2f7a2b', [0, 0, Math.PI]],
    ['ball', [0.22, 0.33, 0.22], [0.05, 0.035, 0.03], '#ff9bb0'],
    ['ball', [-0.22, 0.33, 0.22], [0.05, 0.035, 0.03], '#ff9bb0'],
    ['ball', [0.26, 0.1, -0.12], [0.14, 0.09, 0.22], '#4fb53f'],
    ['ball', [-0.26, 0.1, -0.12], [0.14, 0.09, 0.22], '#4fb53f'],
    ['ball', [0.17, 0.06, 0.2], [0.08, 0.05, 0.1], '#4fb53f'],
    ['ball', [-0.17, 0.06, 0.2], [0.08, 0.05, 0.1], '#4fb53f'],
    ['lowball', [0.1, 0.42, -0.2], [0.05, 0.03, 0.05], '#3f9a35'],
    ['lowball', [-0.08, 0.45, -0.12], [0.04, 0.03, 0.04], '#3f9a35'],
  ],
  hat_straw: () => [['disc', [0, 0.66, 0.06], [0.36, 0.03, 0.36], '#f2cf6b'], ['cyl', [0, 0.73, 0.06], [0.18, 0.12, 0.18], '#f2cf6b'], ['cyl', [0, 0.7, 0.06], [0.185, 0.04, 0.185], '#e2553a']],
  hat_cap: () => [['half', [0, 0.64, 0.08], [0.24, 0.16, 0.24], '#3d7bff'], ['box', [0, 0.66, 0.3], [0.26, 0.03, 0.16], '#3d7bff'], ['lowball', [0, 0.8, 0.08], [0.04, 0.03, 0.04], '#ffffff']],
  hat_beanie: () => [['half', [0, 0.62, 0.06], [0.25, 0.22, 0.25], '#ff6f61'], ['cyl', [0, 0.64, 0.06], [0.255, 0.06, 0.255], '#ffe0d9'], ['ball', [0, 0.86, 0.06], [0.07, 0.07, 0.07], '#ffffff']],
  hat_pilot: () => [['half', [0, 0.6, 0.06], [0.26, 0.2, 0.26], '#8a5a35'], ['torus', [0.1, 0.68, 0.24], [0.07, 0.07, 0.07], '#8fd6ff', [0, 0, 0]], ['torus', [-0.1, 0.68, 0.24], [0.07, 0.07, 0.07], '#8fd6ff', [0, 0, 0]], ['box', [0.26, 0.48, 0.02], [0.04, 0.2, 0.1], '#8a5a35']],
  hat_crown: () => [
    ['cyl', [0, 0.69, 0.06], [0.16, 0.1, 0.16], '#ffd34d'],
    ...[0, 1, 2, 3, 4].map((i) => ['cone', [Math.cos((i / 5) * 6.28) * 0.14, 0.8, 0.06 + Math.sin((i / 5) * 6.28) * 0.14], [0.04, 0.1, 0.04], '#ffd34d']),
    ['lowball', [0, 0.7, 0.22], [0.035, 0.035, 0.035], '#ff4f7a'],
  ],
  skater: () => [
    ['rbox', [0, 0.1, 0], [0.5, 0.06, 1.3], '#ff8a3d'],
    ...[-1, 1].flatMap((sz) => [-1, 1].map((sx) => ['wheel', [sx * 0.2, 0.05, sz * 0.45], [0.06, 0.07, 0.07], '#2b2b2b'])),
    ...raise(person({ shirt: '#4fd0c8', cap: '#ff5a5a', arms: 'out' }), 0.13),
  ],
  pigeon: () => bird('#9aa6b8', '#7d8aa0', '#f0a64a', 1.25).concat([['ball', [0, 0.1, 0.35], [0.24, 0.16, 0.2], '#7fd3a6']]),
  boat: () => [
    ['rbox', [0, 0.15, 0], [0.9, 0.35, 1.8], '#ff5a5a'],
    ['rbox', [0, 0.34, -0.1], [0.75, 0.06, 1.5], '#ffffff'],
    ['rbox', [0, 0.45, -0.2], [0.5, 0.25, 0.6], '#ffd34d'],
    ['cyl', [0, 0.8, -0.2], [0.03, 0.5, 0.03], '#333333'],
    ['cone', [0, 0.15, 1.0], [0.44, 0.3, 0.2], '#ff5a5a', [Math.PI / 2, 0, 0]],
  ],
  cyclist: () => [
    ['wheel', [0, 0.38, 0.55], [0.06, 0.38, 0.38], '#2b2b2b'],
    ['wheel', [0, 0.38, -0.55], [0.06, 0.38, 0.38], '#2b2b2b'],
    ['wheel', [0, 0.38, 0.55], [0.07, 0.2, 0.2], '#d0d0d0'],
    ['wheel', [0, 0.38, -0.55], [0.07, 0.2, 0.2], '#d0d0d0'],
    ['cyl', [0, 0.6, 0], [0.04, 1.1, 0.04], TINT, [Math.PI / 2.4, 0, 0]],
    ['cyl', [0, 0.75, 0.45], [0.04, 0.6, 0.04], TINT, [0.3, 0, 0]],
    ['box', [0, 1.05, 0.55], [0.55, 0.05, 0.05], '#333333'],
    ...raise(person({ shirt: '#ffd34d', cap: '#3d7bff', arms: 'front', legs: 'sit', lean: 0.25 }), 0.25),
  ],
  cart: () => [
    ['rbox', [0, 0.75, 0], [1.1, 0.8, 0.8], '#ffffff'],
    ['rbox', [0, 1.2, 0], [1.15, 0.12, 0.85], '#ff8fb0'],
    ['wheel', [0.45, 0.25, 0], [0.08, 0.25, 0.25], '#555555'],
    ['wheel', [-0.45, 0.25, 0], [0.08, 0.25, 0.25], '#555555'],
    ['cyl', [0, 1.7, 0], [0.04, 1.1, 0.04], '#dddddd'],
    ['cone', [0, 2.2, 0], [1.1, 0.35, 1.1], '#ff8fb0'],
    ['cone', [0, 2.21, 0], [1.12, 0.12, 1.12], '#ffffff'],
    ['ball', [0.25, 1.38, 0.1], [0.12, 0.12, 0.12], '#fff1b0'],
    ['ball', [-0.2, 1.38, 0.15], [0.12, 0.12, 0.12], '#c8f0ff'],
    ...raise(person({ shirt: '#ffffff', cap: '#ff8fb0', arms: 'front' }), 0).map(([g, p, ...r]) => [g, [p[0], p[1], p[2] - 0.8], ...r]),
  ],
  bus: () => [
    ['rbox', [0, 1.65, 0], [2.5, 2.6, 8], '#ffc93d'],
    ['rbox', [0, 2.15, 0.1], [2.55, 0.9, 7.2], '#9fe4ff'],
    ['rbox', [0, 0.65, 0], [2.52, 0.4, 8.02], '#e07a2e'],
    ['rbox', [0, 3.05, 0], [2.3, 0.18, 7.6], '#ffffff'],
    ['rbox', [0, 1.3, 4.0], [2.2, 0.5, 0.1], '#fff6c8'],
    ...[-1, 1].flatMap((sx) => [-2.8, 2.8].map((z) => ['wheel', [sx * 1.15, 0.45, z], [0.25, 0.45, 0.45], '#2b2b2b'])),
  ],
  taxi: () => [
    ['rbox', [0, 0.65, 0], [1.8, 0.75, 4], '#ffd23d'],
    ['rbox', [0, 1.2, -0.2], [1.6, 0.6, 2.2], '#ffd23d'],
    ['rbox', [0, 1.22, -0.2], [1.64, 0.4, 2.0], '#9fe4ff'],
    ['rbox', [0, 1.6, -0.2], [0.8, 0.25, 0.4], '#ffffff'],
    ['box', [0, 0.65, 0], [1.82, 0.12, 4.02], '#2b2b2b'],
    ...[-1, 1].flatMap((sx) => [-1.3, 1.3].map((z) => ['wheel', [sx * 0.85, 0.32, z], [0.2, 0.32, 0.32], '#2b2b2b'])),
  ],
  balloons: () => {
    const cs = ['#ff5a7a', '#ffd34d', '#4fc3ff', '#7ee08a', '#c08bff', '#ff9a4a', '#ff5a7a'];
    const P = [];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9,
        r = i ? 0.55 : 0;
      P.push(['ball', [Math.cos(a) * r, -0.6 - (i % 3) * 0.25, Math.sin(a) * r], [0.42, 0.52, 0.42], cs[i]]);
      P.push(['cyl', [Math.cos(a) * r * 0.5, -2.2, Math.sin(a) * r * 0.5], [0.01, 2.2, 0.01], '#ffffff', [Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2]]);
    }
    return P;
  },
  forklift: () => [
    ['rbox', [0, 0.7, -0.2], [1.4, 0.9, 2], '#ffb02e'],
    ['rbox', [0, 1.4, -0.6], [1.2, 0.5, 0.9], '#3b3b3b'],
    ['box', [0.6, 1.6, 0.1], [0.08, 1.7, 0.08], '#333333'],
    ['box', [-0.6, 1.6, 0.1], [0.08, 1.7, 0.08], '#333333'],
    ['box', [0, 2.42, -0.3], [1.35, 0.08, 1.0], '#333333'],
    ['box', [0, 1.4, 1.0], [0.08, 2.0, 0.1], '#555555'],
    ['box', [0.35, 0.3, 1.5], [0.12, 0.06, 1.0], '#777777'],
    ['box', [-0.35, 0.3, 1.5], [0.12, 0.06, 1.0], '#777777'],
    ['rbox', [0, 0.65, 1.5], [1.2, 0.6, 1.0], TINT],
    ...[-1, 1].flatMap((sx) => [-0.8, 0.4].map((z) => ['wheel', [sx * 0.7, 0.3, z], [0.2, 0.3, 0.3], '#2b2b2b'])),
  ],
  gull: () => bird('#ffffff', '#cfd8e0', '#ffb02e', 1.3),
  ferry: () => [
    ['rbox', [0, 0.6, 0], [5, 2, 14], '#ffffff'],
    ['rbox', [0, -0.2, 0], [5.05, 0.6, 14.05], '#e2553a'],
    ['cone', [0, 0.6, 7.6], [2.5, 2.2, 1.2], '#ffffff', [Math.PI / 2, 0, 0]],
    ['rbox', [0, 2.6, -1], [4, 2, 8], '#ffffff'],
    ['rbox', [0, 2.8, -1], [4.05, 0.7, 7.6], '#5ab8ff'],
    ['rbox', [0, 3.75, -1], [4.2, 0.3, 8.4], '#2f7fd0'],
    ['cyl', [0, 4.6, -3.5], [0.5, 1.6, 0.5], '#ffc93d'],
    ['cyl', [0, 5.45, -3.5], [0.52, 0.2, 0.52], '#2b2b2b'],
  ],
  turtle: () => [
    ['half', [0, 0.05, 0], [0.9, 0.55, 1.1], '#5b8f3e'],
    ['ball', [0, 0.05, 0], [0.92, 0.12, 1.12], '#d8c98a'],
    ...[[0, 0.5, 0], [0.4, 0.35, 0.4], [-0.4, 0.35, 0.4], [0.4, 0.35, -0.4], [-0.4, 0.35, -0.4]].map((p) => ['ball', p, [0.28, 0.1, 0.3], '#7fb060']),
    ['ball', [0, 0.1, 1.25], [0.3, 0.26, 0.34], '#a9c97a'],
    ...eyes(0.15, 0.2, 1.42, 0.07),
    ['ball', [0.85, 0, 0.5], [0.6, 0.07, 0.25], '#a9c97a', [0, -0.5, 0], 0.6],
    ['ball', [-0.85, 0, 0.5], [0.6, 0.07, 0.25], '#a9c97a', [0, 0.5, 0], 0.6],
    ['ball', [0.55, 0, -0.8], [0.3, 0.06, 0.18], '#a9c97a', [0, 0.5, 0]],
    ['ball', [-0.55, 0, -0.8], [0.3, 0.06, 0.18], '#a9c97a', [0, -0.5, 0]],
  ],
  surfer: () => [['rbox', [0, 0.06, 0], [0.6, 0.1, 2.4], '#4fd0ff'], ['rbox', [0, 0.11, 0], [0.12, 0.02, 2.2], '#ffffff'], ...raise(person({ shirt: '#ff6fa3', pants: '#ff6fa3', hair: '#5a3a22', arms: 'out' }), 0.12)],
  hotair: () => {
    const P = [
      ['rbox', [0, 0.6, 0], [1.6, 1.2, 1.6], '#b07a42'],
      ['torus', [0, 1.22, 0], [0.82, 0.82, 0.5], '#8a5a30', [Math.PI / 2, 0, 0]],
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['cyl', [sx * 0.7, 2.6, sz * 0.7], [0.03, 2.8, 0.03], '#5a3a22'])),
      ['cyl', [0, 3.6, 0], [0.4, 0.5, 0.4], '#555555'],
      ['taper', [0, 4.6, 0], [1.6, 1.6, 1.6], '#ff5a5a'],
    ];
    // striped envelope: eight lobes in alternating colours
    const cs = ['#ff5a5a', '#ffd34d', '#4fc3ff', '#7ee08a'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      P.push(['ball', [Math.cos(a) * 1.2, 7.6, Math.sin(a) * 1.2], [2.1, 4.0, 2.1], cs[i % 4]]);
    }
    P.push(['ball', [0, 8.2, 0], [2.9, 3.6, 2.9], '#ffffff']);
    return P;
  },
  gondola: () => [
    ['rbox', [0, 1.2, 0], [1.8, 2.0, 1.8], '#ff5a5a'],
    ['rbox', [0, 1.45, 0], [1.84, 0.9, 1.84], '#9fe4ff'],
    ['rbox', [0, 2.35, 0], [1.9, 0.3, 1.9], '#e2553a'],
    ['cyl', [0, 3.0, 0], [0.06, 1.1, 0.06], '#555555'],
    ['wheel', [0, 3.55, 0], [0.15, 0.22, 0.22], '#333333'],
  ],
  skier: () => [
    ['rbox', [0.2, 0.05, 0], [0.14, 0.05, 2], '#ff5a5a'],
    ['rbox', [-0.2, 0.05, 0], [0.14, 0.05, 2], '#ff5a5a'],
    ...raise(person({ shirt: '#3d7bff', pants: '#2b2b2b', cap: '#ffd34d', arms: 'front', lean: 0.25 }), 0.08),
    ['cyl', [0.45, 0.6, 0.2], [0.02, 1.2, 0.02], '#999999', [0.4, 0, 0]],
    ['cyl', [-0.45, 0.6, 0.2], [0.02, 1.2, 0.02], '#999999', [0.4, 0, 0]],
  ],
  eagle: () => bird('#7a5232', '#5e3e24', '#ffc93d', 1.8).concat([['ball', [0, 0.32, 0.8], [0.36, 0.34, 0.36], '#ffffff']]),
  airship: () => [
    ['ball', [0, 3.2, 0], [2.6, 2.4, 6.5], '#c0d6ff'],
    ['ball', [0, 3.2, 0], [2.62, 0.5, 6.4], '#ff6f61'],
    ['rbox', [0, 0.6, 0.5], [1.4, 0.9, 3], '#ffffff'],
    ['rbox', [0, 0.7, 0.5], [1.45, 0.4, 2.6], '#5ab8ff'],
    ['box', [0, 3.2, -6.2], [0.15, 2.2, 1.4], '#ff6f61'],
    ['box', [0, 3.2, -6.2], [2.2, 0.15, 1.4], '#ff6f61'],
    ['cyl', [0.6, 1.4, 0.5], [0.04, 1.2, 0.04], '#555555'],
    ['cyl', [-0.6, 1.4, 0.5], [0.04, 1.2, 0.04], '#555555'],
  ],
  plane: () => {
    const sh = new T.Shape();
    sh.moveTo(0, 1.4);
    sh.lineTo(1.1, -1);
    sh.lineTo(0, -0.6);
    sh.lineTo(-1.1, -1);
    sh.closePath();
    const wing = new T.ShapeGeometry(sh);
    wing.rotateX(-Math.PI / 2);
    const keel = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, -1.4), new T.Vector3(0, -0.35, -0.6), new T.Vector3(0, 0, 0.9)]);
    keel.computeVertexNormals();
    const wing2 = wing.clone();
    wing2.rotateZ(Math.PI);
    return [
      [wing, [0, 0.05, 0], [1, 1, 1], '#ffffff', [0, 0, 0.08]],
      [wing2, [0, 0.05, 0], [1, 1, 1], '#f1f4ff', [0, 0, -0.08]],
      ['box', [0, -0.12, -0.2], [0.04, 0.25, 2.0], '#e6ebf5'],
    ];
  },
  geese: () => {
    let P = [];
    const pos = [[0, 0, 0], [1.6, 0.1, -1.6], [-1.6, 0.1, -1.6], [3.2, 0.2, -3.2], [-3.2, 0.2, -3.2]];
    for (const [x, y, z] of pos) P = P.concat(bird('#8c8c8c', '#6f6f6f', '#2b2b2b', 1.1).map(([g, p, ...r]) => [g, [p[0] + x, p[1] + y, p[2] + z], ...r]));
    return P;
  },
};
const cache = new Map();
export function geometry(kind) {
  if (!cache.has(kind)) cache.set(kind, merge(RECIPES[kind]()));
  return cache.get(kind);
}
// Cartoon outline: the back faces, pushed out along the smoothed normals.
export function outlineMaterial(shared, width = 0.05, color = '#26303a', flap = 0) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uFlapRate = { value: flap };
    sh.uniforms.uW = { value: width };
    sh.vertexShader =
      `attribute vec3 outlineNormal; attribute float flap; uniform float uTime; uniform float uFlapRate; uniform float uW;
` +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if (flap > 0.0) { transformed.y += sin(uTime * uFlapRate) * abs(transformed.x) * 0.7 * flap; }
transformed += outlineNormal * uW;`,
      );
  };
  return m;
}
// Micro-gloss toy material (Loopit look) with instance tint on TINT parts, and
// a wing flap in the vertex shader.
export function toyMaterial(shared, flap = 0) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uFlapRate = { value: flap };
    sh.vertexShader =
      'attribute float tintMask; attribute float flap; uniform float uTime; uniform float uFlapRate;\n' +
      sh.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (flap > 0.0) { float ph = uTime * uFlapRate; transformed.y += sin(ph) * abs(transformed.x) * 0.7 * flap; }')
        .replace(
          '#include <color_vertex>',
          T.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tintMask);'),
        );
  };
  return m;
}

// ── bugs: a handful of body plans, coloured per species (TINT) ──
const W = '#eaf6ff';
export const BUG_SHAPES = {
  fly: () => [
    ['ball', [0, 0, 0], [0.14, 0.12, 0.18], TINT],
    ['box', [0.14, 0.09, -0.02], [0.24, 0.01, 0.11], W, [0, -0.3, 0], 1],
    ['box', [-0.14, 0.09, -0.02], [0.24, 0.01, 0.11], W, [0, 0.3, 0], 1],
    ['ball', [0.06, 0.05, 0.15], [0.06, 0.07, 0.06], '#c8302a'],
    ['ball', [-0.06, 0.05, 0.15], [0.06, 0.07, 0.06], '#c8302a'],
  ],
  mosquito: () => [
    ['ball', [0, 0, 0], [0.06, 0.06, 0.18], TINT],
    ['box', [0.12, 0.06, 0], [0.2, 0.01, 0.06], W, [0, 0, 0], 1],
    ['box', [-0.12, 0.06, 0], [0.2, 0.01, 0.06], W, [0, 0, 0], 1],
    ['cyl', [0, -0.01, 0.2], [0.01, 0.14, 0.01], '#2b2b2b', [Math.PI / 2.4, 0, 0]],
    ...[-1, 1].flatMap((sx) => [-0.06, 0.06].map((z) => ['cyl', [sx * 0.08, -0.08, z], [0.008, 0.2, 0.008], '#2b2b2b', [0, 0, sx * 0.7]])),
  ],
  bee: () => [
    ['ball', [0, 0, 0], [0.15, 0.14, 0.2], TINT],
    ['ball', [0, 0, -0.02], [0.152, 0.142, 0.04], '#2b2b2b'],
    ['ball', [0, 0, 0.08], [0.152, 0.142, 0.035], '#2b2b2b'],
    ['ball', [0, 0.02, 0.19], [0.09, 0.09, 0.08], '#2b2b2b'],
    ['cone', [0, 0, -0.22], [0.03, 0.08, 0.03], '#2b2b2b', [-Math.PI / 2, 0, 0]],
    ['ball', [0.13, 0.12, 0], [0.13, 0.02, 0.08], W, [0, 0, -0.4], 1],
    ['ball', [-0.13, 0.12, 0], [0.13, 0.02, 0.08], W, [0, 0, 0.4], 1],
  ],
  firefly: () => [
    ['ball', [0, 0, 0.04], [0.08, 0.07, 0.14], '#3a3324'],
    ['ball', [0, -0.01, -0.12], [0.09, 0.08, 0.1], TINT],
    ['ball', [0.09, 0.05, 0.02], [0.13, 0.015, 0.06], W, [0, 0, 0], 1],
    ['ball', [-0.09, 0.05, 0.02], [0.13, 0.015, 0.06], W, [0, 0, 0], 1],
  ],
  ladybug: () => [
    ['half', [0, 0, 0], [0.16, 0.12, 0.18], TINT],
    ['ball', [0, 0.02, 0.17], [0.08, 0.06, 0.06], '#2b2b2b'],
    ['box', [0, 0.06, 0], [0.01, 0.12, 0.34], '#2b2b2b'],
    ...[[0.07, 0.09, 0.05], [-0.07, 0.09, 0.05], [0.08, 0.07, -0.08], [-0.08, 0.07, -0.08], [0, 0.11, -0.02]].map((p) => ['lowball', p, [0.035, 0.02, 0.035], '#2b2b2b']),
  ],
  dragonfly: () => [
    ['ball', [0, 0, 0.12], [0.06, 0.06, 0.1], TINT],
    ['cyl', [0, 0, -0.16], [0.025, 0.36, 0.025], TINT, [Math.PI / 2, 0, 0]],
    ['ball', [0.05, 0.03, 0.2], [0.05, 0.05, 0.05], '#2b4a8a'],
    ['ball', [-0.05, 0.03, 0.2], [0.05, 0.05, 0.05], '#2b4a8a'],
    ...[0.07, -0.03].flatMap((z) => [1, -1].map((sx) => ['ball', [sx * 0.22, 0.04, z], [0.22, 0.01, 0.05], W, [0, 0, 0], 1])),
  ],
  moth: () => [
    ['ball', [0, 0, 0], [0.06, 0.06, 0.16], '#8a7a5a'],
    ...[1, -1].map((sx) => ['cone4', [sx * 0.16, 0.03, 0.02], [0.18, 0.03, 0.16], TINT, [0, Math.PI / 4, sx * Math.PI / 2], 1]),
    ['cyl', [0.04, 0.05, 0.17], [0.01, 0.12, 0.01], '#5a4a3a', [0.9, 0, -0.4]],
    ['cyl', [-0.04, 0.05, 0.17], [0.01, 0.12, 0.01], '#5a4a3a', [0.9, 0, 0.4]],
  ],
  cricket: () => [
    ['ball', [0, 0, 0], [0.08, 0.08, 0.2], TINT],
    ['ball', [0, 0.02, 0.18], [0.07, 0.07, 0.07], TINT],
    ...[1, -1].flatMap((sx) => [
      ['cyl', [sx * 0.1, 0.06, -0.08], [0.015, 0.22, 0.015], TINT, [0.4, 0, -sx * 0.5]],
      ['cyl', [sx * 0.12, -0.05, -0.15], [0.012, 0.2, 0.012], TINT, [-0.9, 0, 0]],
      ['cyl', [sx * 0.05, 0.08, 0.3], [0.006, 0.24, 0.006], '#2b2b2b', [1.2, 0, -sx * 0.3]],
    ]),
  ],
  fluff: () => [...[0, 1, 2, 3, 4, 5].map((i) => ['lowball', [Math.cos(i) * 0.08, Math.sin(i * 2) * 0.05, Math.sin(i) * 0.08], [0.12, 0.11, 0.12], TINT]), ['lowball', [0.05, 0.03, 0.14], [0.03, 0.03, 0.03], '#2b2b2b'], ['lowball', [-0.05, 0.03, 0.14], [0.03, 0.03, 0.03], '#2b2b2b']],
  butterfly: () => [
    ['cyl', [0, 0, 0], [0.025, 0.24, 0.025], '#2b2b2b', [Math.PI / 2, 0, 0]],
    ['ball', [0.15, 0.02, 0.05], [0.15, 0.015, 0.12], '#ff7aa8', [0, 0, 0], 1],
    ['ball', [-0.15, 0.02, 0.05], [0.15, 0.015, 0.12], '#7ad6ff', [0, 0, 0], 1],
    ['ball', [0.12, 0.02, -0.08], [0.11, 0.015, 0.09], '#ffd34d', [0, 0, 0], 1],
    ['ball', [-0.12, 0.02, -0.08], [0.11, 0.015, 0.09], '#9be07a', [0, 0, 0], 1],
  ],
};
const bugCache = new Map();
export function bugGeometry(shape) {
  if (!bugCache.has(shape)) bugCache.set(shape, merge((BUG_SHAPES[shape] || BUG_SHAPES.fly)()));
  return bugCache.get(shape);
}

// ── predators ──
RECIPES.heron = () => [
  // legs
  ['cyl', [0.12, 0.6, 0], [0.035, 1.2, 0.035], '#e0a23a'],
  ['cyl', [-0.12, 0.6, 0], [0.035, 1.2, 0.035], '#e0a23a'],
  ['box', [0.12, 0.02, 0.12], [0.12, 0.03, 0.3], '#e0a23a'],
  ['box', [-0.12, 0.02, 0.12], [0.12, 0.03, 0.3], '#e0a23a'],
  // body and wings
  ['ball', [0, 1.45, -0.1], [0.38, 0.34, 0.62], '#d9dee6'],
  ['ball', [0.3, 1.5, -0.2], [0.12, 0.26, 0.56], '#8f9aaa', [0.2, 0, 0]],
  ['ball', [-0.3, 1.5, -0.2], [0.12, 0.26, 0.56], '#8f9aaa', [0.2, 0, 0]],
  ['cone', [0, 1.4, -0.75], [0.18, 0.4, 0.1], '#6f7a8a', [-Math.PI / 2 - 0.3, 0, 0]],
  // neck, head, beak
  ['cyl', [0, 1.95, 0.32], [0.09, 0.8, 0.09], '#eef1f5', [0.5, 0, 0]],
  ['ball', [0, 2.3, 0.5], [0.15, 0.14, 0.2], '#eef1f5'],
  ['box', [0, 2.37, 0.45], [0.05, 0.05, 0.3], '#2b2f3a', [0.3, 0, 0]],
  ['cone', [0, 2.27, 0.86], [0.055, 0.55, 0.055], '#ffb02e', [Math.PI / 2, 0, 0]],
  ['ball', [0.1, 2.34, 0.56], [0.045, 0.05, 0.05], '#ffe36e'],
  ['ball', [-0.1, 2.34, 0.56], [0.045, 0.05, 0.05], '#ffe36e'],
  ['ball', [0.13, 2.34, 0.58], [0.02, 0.025, 0.025], '#1d2430'],
  ['ball', [-0.13, 2.34, 0.58], [0.02, 0.025, 0.025], '#1d2430'],
];
RECIPES.owl = () => [
  ['ball', [0, 0, 0], [0.5, 0.58, 0.46], '#8a5a35'],
  ['ball', [0, -0.08, 0.14], [0.38, 0.42, 0.34], '#e6c79a'],
  ...[-1, 1].flatMap((sx) => [
    ['ball', [sx * 0.2, 0.22, 0.36], [0.17, 0.17, 0.08], '#fff3d0'],
    ['ball', [sx * 0.2, 0.22, 0.42], [0.1, 0.1, 0.05], '#ffb02e'],
    ['ball', [sx * 0.2, 0.22, 0.46], [0.055, 0.06, 0.03], '#1d2430'],
    ['cone', [sx * 0.28, 0.58, 0.1], [0.08, 0.22, 0.08], '#6a4426', [0, 0, -sx * 0.3]],
    ['ball', [sx * 0.75, 0.05, -0.05], [0.55, 0.07, 0.32], '#6a4426', [0, 0, -sx * 0.15], 1],
    ['cone', [sx * 0.12, -0.6, 0.12], [0.05, 0.14, 0.05], '#4a4a4a', [Math.PI, 0, 0]],
  ]),
  ['cone', [0, 0.08, 0.5], [0.06, 0.14, 0.06], '#ffb02e', [Math.PI / 2 + 0.5, 0, 0]],
  ...[0, 1, 2, 3].map((i) => ['lowball', [(i - 1.5) * 0.12, -0.15 - (i % 2) * 0.12, 0.44], [0.04, 0.03, 0.02], '#b08a5a']),
];
