// 一滴雨回大海 models: one merged geometry per thing, vertex colours, +z forward.
// A colour can be a function (x,y,z) => hex for stripes and bands.
import * as T from 'three';
const TAU = Math.PI * 2;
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
  tri: new T.CylinderGeometry(1, 1, 1, 3),
  xbox: new T.BoxGeometry(1, 1, 1, 40, 1, 1),
  zbox: new T.BoxGeometry(1, 1, 1, 1, 1, 64),
  cone24: new T.ConeGeometry(1, 1, 24),
  halfdisc: new T.CylinderGeometry(1, 1, 1, 18, 1, false, -Math.PI / 2, Math.PI),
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
const HI_BALL = new T.SphereGeometry(1, 20, 14);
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
    const g0 = typeof gk === 'string' ? (gk === 'hball' ? HI_BALL : G[gk]) : gk;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    e.set(r[0], r[1], r[2]);
    m4.compose(v3.set(p[0], p[1], p[2]), q.setFromEuler(e), s3.set(s[0], s[1], s[2]));
    g.applyMatrix4(m4);
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    const tinted = c === TINT;
    const fn = typeof c === 'function' ? c : null;
    const vc = c === 'vc' ? g.attributes.color : null;
    if (!fn && !vc) col.set(tinted ? '#ffffff' : c);
    const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      // colour functions are sampled at each triangle's centre so stripes stay crisp
      if (fn && i % 3 === 0) col.set(fn((gp.getX(i) + gp.getX(i + 1) + gp.getX(i + 2)) / 3, (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3, (gp.getZ(i) + gp.getZ(i + 1) + gp.getZ(i + 2)) / 3));
      if (vc) col.setRGB(vc.getX(i), vc.getY(i), vc.getZ(i));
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
export const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((sx) => [
    ['ball', [sx * x, y, z], [r, r, r * 0.8], '#ffffff'],
    ['ball', [sx * x, y + r * 0.05, z + r * 0.55], [r * 0.55, r * 0.6, r * 0.35], '#1d2430'],
    ['lowball', [sx * (x + r * 0.15), y + r * 0.3, z + r * 0.75], [r * 0.18, r * 0.18, r * 0.1], '#ffffff'],
  ]);

const raise = (parts, dy) => parts.map(([g, p, ...rest]) => [g, [p[0], p[1] + dy, p[2]], ...rest]);
export const bird = (body, wing, beak, size = 1) => {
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

const cache = new Map();
export function geo(kind, fn) {
  if (!cache.has(kind)) cache.set(kind, merge(fn()));
  return cache.get(kind);
}

// ── the raindrop (unit radius, bottom at y = 0, face toward +z) ──
const JELLY = (x, y) => (y < 0.45 ? '#1f7ff2' : y < 0.95 ? '#3aa2ff' : y < 1.45 ? '#62bfff' : '#9ae0ff');
export const DROP = {
  body: () => [['hball', [0, 1, 0], [1, 1, 1], JELLY]],
  tip: () => [['cone24', [0, 2.15, 0], [0.62, 0.95, 0.62], '#8fdcff']],
  shine: () => [
    ['ball', [-0.42, 1.55, 0.55], [0.2, 0.13, 0.1], '#ffffff', [0.5, 0.3, 0.6]],
    ['ball', [-0.2, 1.75, 0.5], [0.07, 0.06, 0.05], '#ffffff'],
  ],
  // big shiny eyes and pink cheeks; sits on the front of the body
  face: () => [
    ['ball', [-0.3, 0.12, 0], [0.17, 0.22, 0.1], '#16233a'],
    ['ball', [0.3, 0.12, 0], [0.17, 0.22, 0.1], '#16233a'],
    ['ball', [-0.25, 0.2, 0.07], [0.065, 0.075, 0.04], '#ffffff'],
    ['ball', [0.35, 0.2, 0.07], [0.065, 0.075, 0.04], '#ffffff'],
    ['ball', [-0.5, -0.1, -0.03], [0.12, 0.07, 0.05], '#ff8fb8'],
    ['ball', [0.5, -0.1, -0.03], [0.12, 0.07, 0.05], '#ff8fb8'],
    ['torus', [0, -0.08, 0.02], [0.08, 0.06, 0.08], '#16233a', [0, 0, Math.PI]],
  ],
  crown: () =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * TAU;
      return [['cone', [Math.sin(a) * 0.5, 2.05, Math.cos(a) * 0.5], [0.13, 0.42, 0.13], '#ffffff', [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]], ['ball', [Math.sin(a) * 0.62, 2.35, Math.cos(a) * 0.62], [0.09, 0.09, 0.09], '#e8f8ff']];
    }).flat(),
  foam: () => [
    ['torus', [0, 0.1, 0], [1.02, 1.02, 0.7], '#f2fbff', [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * TAU;
      return ['ball', [Math.sin(a) * 1.08, 0.2, Math.cos(a) * 1.08], [0.13, 0.11, 0.13], '#ffffff'];
    }),
  ],
};

// ── the 12 floaties (about 1 unit across, bottom at y = 0) ──
export const ITEM_PARTS = {
  petal: () => [
    ['ball', [0, 0.1, 0], [0.55, 0.1, 0.38], '#ffb6cc', [0, 0.3, 0]],
    ['ball', [0.25, 0.14, 0.06], [0.2, 0.06, 0.12], '#ffd6e2', [0, 0.3, 0]],
    ['cone', [-0.55, 0.1, -0.18], [0.12, 0.2, 0.08], '#ff9fbc', [0, 0, Math.PI / 2 + 0.2]],
  ],
  cap: () => [
    ['cyl', [0, 0.18, 0], [0.48, 0.36, 0.48], (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) * 3.5) % 2 ? '#e8423c' : '#ff6a5f')],
    ['disc', [0, 0.37, 0], [0.4, 0.03, 0.4], '#ffffff'],
    ['disc', [0, 0.39, 0], [0.18, 0.02, 0.18], '#ffd43b'],
  ],
  maple: () => [
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = ((i - 2) / 5) * 2.4;
      return ['cone4', [Math.sin(a) * 0.32, 0.06, Math.cos(a) * 0.32], [0.24, 0.6, 0.06], i % 2 ? '#ff7a2f' : '#ff9a3d', [Math.PI / 2, 0, -a]];
    }),
    ['ball', [0, 0.07, 0], [0.32, 0.06, 0.3], '#ff8a35'],
    ['cyl', [0, 0.07, -0.42], [0.035, 0.4, 0.035], '#9a5a2a', [Math.PI / 2, 0, 0]],
  ],
  paper: () => [
    ['tri', [0, 0.32, 0], [0.5, 1.2, 0.32], '#fffaf0', [Math.PI / 2, 0, 0]],
    ['box', [0, 0.47, 0], [0.5, 0.02, 0.9], '#efe8d6'],
    ['cone4', [0, 0.78, 0], [0.5, 0.62, 0.05], '#fffdf6', [0, 0, 0]],
    ['box', [0, 0.5, 0], [0.06, 0.04, 0.5], '#e2dccb'],
  ],
  button: () => [
    ['disc', [0, 0.08, 0], [0.45, 0.16, 0.45], '#ff6b9a'],
    ['torus', [0, 0.16, 0], [0.38, 0.38, 0.4], '#ff8fb3', [Math.PI / 2, 0, 0]],
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ['disc', [a * 0.1, 0.17, b * 0.1], [0.05, 0.02, 0.05], '#7a2440']),
  ],
  key: () => [
    ['torus', [-0.32, 0.06, 0], [0.24, 0.24, 0.5], '#ffcf3f', [Math.PI / 2, 0, 0]],
    ['box', [0.18, 0.06, 0], [0.6, 0.1, 0.1], '#ffcf3f'],
    ['box', [0.38, 0.06, 0.09], [0.07, 0.1, 0.12], '#f0b92a'],
    ['box', [0.26, 0.06, 0.08], [0.06, 0.1, 0.1], '#f0b92a'],
    ['box', [-0.05, 0.06, 0], [0.06, 0.14, 0.16], '#f0b92a'],
  ],
  marble: () => [['hball', [0, 0.4, 0], [0.4, 0.4, 0.4], (x, y, z) => (Math.sin(x * 9 + y * 6) + Math.cos(z * 8) > 0.6 ? '#ff6b6b' : Math.sin(y * 10 - x * 4) > 0.7 ? '#ffd43b' : '#7fd3ff')]],
  bow: () => [
    ['cone', [-0.3, 0.22, 0], [0.24, 0.5, 0.18], '#ff4d6d', [0, 0, -Math.PI / 2]],
    ['cone', [0.3, 0.22, 0], [0.24, 0.5, 0.18], '#ff4d6d', [0, 0, Math.PI / 2]],
    ['ball', [0, 0.22, 0], [0.13, 0.13, 0.12], '#ff7a90'],
    ['box', [-0.12, 0.08, 0.05], [0.08, 0.3, 0.05], '#ff4d6d', [0, 0, 0.5]],
    ['box', [0.12, 0.08, 0.05], [0.08, 0.3, 0.05], '#ff4d6d', [0, 0, -0.5]],
  ],
  duck: () => [
    ['ball', [0, 0.3, 0], [0.48, 0.32, 0.55], '#ffd43b'],
    ['ball', [0, 0.42, -0.42], [0.18, 0.2, 0.18], '#ffcc1f', [0.6, 0, 0]],
    ['ball', [0, 0.72, 0.3], [0.28, 0.28, 0.28], '#ffd43b'],
    ['ball', [0, 0.66, 0.6], [0.12, 0.06, 0.12], '#ff8c1a'],
    ...eyes(0.13, 0.8, 0.5, 0.07),
    ['ball', [0.38, 0.34, -0.02], [0.1, 0.18, 0.3], '#ffc61a'],
    ['ball', [-0.38, 0.34, -0.02], [0.1, 0.18, 0.3], '#ffc61a'],
  ],
  brick: () => [
    ['rbox', [0, 0.25, 0], [0.9, 0.5, 0.45], '#4dabf7'],
    ...[-0.3, -0.1, 0.1, 0.3].map((x) => ['cyl', [x, 0.56, 0], [0.08, 0.14, 0.08], '#74c0fc']),
  ],
  shell: () => [
    ['halfdisc', [0, 0.08, -0.1], [0.5, 0.14, 0.55], (x, y, z) => (Math.floor((Math.atan2(x, z + 0.1) + 2) * 4) % 2 ? '#ffc9a8' : '#fff0e2'), [0, Math.PI, 0]],
    ['box', [0, 0.06, -0.1], [0.3, 0.1, 0.12], '#ffb48a'],
  ],
  bottle: () => [
    ['cyl', [0, 0.25, 0], [0.22, 0.75, 0.22], '#9be8c8', [Math.PI / 2, 0, 0]],
    ['cyl', [0, 0.25, 0.5], [0.1, 0.3, 0.1], '#9be8c8', [Math.PI / 2, 0, 0]],
    ['cyl', [0, 0.25, 0.68], [0.08, 0.1, 0.08], '#b07a48', [Math.PI / 2, 0, 0]],
    ['cyl', [0, 0.25, 0], [0.12, 0.5, 0.12], '#fff6dc', [Math.PI / 2, 0, 0]],
    ['torus', [0, 0.25, 0], [0.13, 0.13, 0.13], '#ff6b6b'],
  ],
};
export const itemGeo = (id) => geo('item:' + id, ITEM_PARTS[id]);

// ── town props (metres) ──
export const P = {
  car: (c) => [
    ['rbox', [0, 0.55, 0], [1.75, 0.7, 3.7], c],
    ['rbox', [0, 1.1, -0.2], [1.5, 0.62, 2.0], c],
    ['box', [0, 1.12, 0.82], [1.36, 0.44, 0.04], '#bfe8ff', [-0.35, 0, 0]],
    ['box', [0, 1.12, -1.22], [1.36, 0.44, 0.04], '#bfe8ff', [0.35, 0, 0]],
    ['box', [0.76, 1.12, -0.2], [0.04, 0.42, 1.6], '#bfe8ff'],
    ['box', [-0.76, 1.12, -0.2], [0.04, 0.42, 1.6], '#bfe8ff'],
    ...[[-0.8, 1.2], [0.8, 1.2], [-0.8, -1.2], [0.8, -1.2]].map(([x, z]) => ['wheel', [x, 0.32, z], [0.24, 0.32, 0.32], '#2b2f38']),
    ['ball', [0.55, 0.62, 1.84], [0.16, 0.12, 0.05], '#fff6c2'],
    ['ball', [-0.55, 0.62, 1.84], [0.16, 0.12, 0.05], '#fff6c2'],
    ['ball', [0.6, 0.62, -1.84], [0.14, 0.1, 0.05], '#ff4d4d'],
    ['ball', [-0.6, 0.62, -1.84], [0.14, 0.1, 0.05], '#ff4d4d'],
  ],
  tree: (big) => [
    ['taper', [0, 1.2, 0], [0.28, 2.4, 0.28], '#9a6a44'],
    ['ball', [0, 3, 0], [1.6, 1.4, 1.6], '#58b84e'],
    ['ball', [0.8, 3.6, 0.4], [1.1, 1, 1.1], '#6fcf5a'],
    ['ball', [-0.7, 3.5, -0.3], [1.1, 1, 1.1], '#4aa648'],
    ['ball', [0.1, 4.2, -0.2], [0.9, 0.8, 0.9], '#82d96a'],
    ...(big ? [['ball', [0.9, 3.4, 1.2], [0.18, 0.18, 0.18], '#ff6b6b'], ['ball', [-1.1, 3.1, 0.9], [0.18, 0.18, 0.18], '#ff6b6b'], ['ball', [0.2, 4.4, 0.7], [0.18, 0.18, 0.18], '#ff6b6b']] : []),
  ],
  lamp: () => [
    ['cyl', [0, 1.8, 0], [0.07, 3.6, 0.07], '#4a5866'],
    ['rbox', [0, 3.7, 0], [0.42, 0.34, 0.42], '#4a5866'],
    ['ball', [0, 3.55, 0], [0.18, 0.14, 0.18], '#fff3b0'],
    ['disc', [0, 0.05, 0], [0.2, 0.1, 0.2], '#4a5866'],
  ],
  cone: () => [
    ['box', [0, 0.03, 0], [0.55, 0.06, 0.55], '#ff7a1a'],
    ['cone', [0, 0.38, 0], [0.24, 0.7, 0.24], (x, y) => (y > 0.3 && y < 0.45 ? '#ffffff' : '#ff8a2a')],
  ],
  can: () => [['cyl', [0, 0.17, 0], [0.12, 0.34, 0.12], (x, y) => (y > 0.3 || y < 0.04 ? '#d9dde2' : y > 0.15 ? '#ff4d6d' : '#ffffff')], ['disc', [0, 0.345, 0], [0.1, 0.01, 0.1], '#c4c9cf']],
  ball: () => [['hball', [0, 0.35, 0], [0.35, 0.35, 0.35], (x, y, z) => ['#ff6b6b', '#ffffff', '#ffd43b', '#ffffff', '#4dabf7', '#ffffff'][Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 6) % 6]]],
  leaf: () => [
    ['ball', [0, 0.03, 0], [0.22, 0.03, 0.36], '#7ccf4f'],
    ['box', [0, 0.06, 0], [0.025, 0.02, 0.62], '#4f9a2f'],
  ],
  boat: () => [
    ['rbox', [0, 0.14, 0], [0.5, 0.26, 1.0], '#ff6b6b'],
    ['box', [0, 0.28, 0], [0.4, 0.04, 0.86], '#ffe6b0'],
    ['cyl', [0, 0.65, 0], [0.025, 0.8, 0.025], '#8a5a34'],
    ['tri', [0, 0.7, 0.13], [0.3, 0.02, 0.3], (x, y) => (y > 0.75 ? '#ffffff' : '#4dabf7'), [0, Math.PI / 2, Math.PI / 2]],
  ],
  towel: (c) => [['box', [0, -0.7, 0], [1.1, 1.4, 0.06], (x, y) => (Math.floor((y + 2) * 5) % 3 === 0 ? '#ffffff' : c)], ['box', [0, -0.02, 0], [1.14, 0.08, 0.1], c]],
  beachTowel: (c) => [['box', [0, 0.02, 0], [1.4, 0.04, 2.4], (x, y, z) => (Math.floor((z + 2) * 3) % 2 ? '#ffffff' : c)]],
  sponge: () => [['rbox', [0, 0.14, 0], [0.8, 0.28, 0.5], '#ffd43b'], ['rbox', [0, 0.3, 0], [0.8, 0.1, 0.5], '#51cf66']],
  post: () => [['cyl', [0, 1.1, 0], [0.07, 2.2, 0.07], '#c49a6c']],
  bench: () => [
    ...[0.12, -0.12].map((z) => ['rbox', [0, 0.48, z], [2.4, 0.08, 0.2], '#c98b52']),
    ...[0.2, 0.42].map((y) => ['rbox', [0, 0.68 + y * 0.6, -0.3], [2.4, 0.12, 0.06], '#c98b52']),
    ...[-1, 1].flatMap((sx) => [['box', [sx * 1, 0.24, 0], [0.08, 0.48, 0.5], '#3f4a55'], ['box', [sx * 1, 0.8, -0.32], [0.08, 0.6, 0.06], '#3f4a55']]),
  ],
  sprinkler: () => [['cyl', [0, 0.2, 0], [0.05, 0.4, 0.05], '#7a8691'], ['rbox', [0, 0.44, 0], [0.24, 0.12, 0.12], '#ffd43b'], ['ball', [0.14, 0.46, 0], [0.05, 0.05, 0.05], '#4a5866']],
  tap: () => [
    ['cyl', [0, 0, 0.12], [0.06, 0.26, 0.06], '#b8c2cc', [Math.PI / 2, 0, 0]],
    ['cyl', [0, -0.08, 0.25], [0.05, 0.2, 0.05], '#b8c2cc'],
    ['cyl', [0, 0.12, 0.1], [0.025, 0.14, 0.025], '#b8c2cc'],
    ['box', [0, 0.2, 0.1], [0.24, 0.05, 0.05], '#e8423c'],
  ],
  grate: () => [
    ['box', [0, 0.01, 0], [1.7, 0.03, 1.7], '#3a4048'],
    ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => ['box', [x, 0.03, 0], [0.1, 0.04, 1.6], '#6b7480']),
  ],
  umbrella: (c) => [
    ['cyl', [0, 1.1, 0], [0.04, 2.2, 0.04], '#f2f2f2'],
    ['cone24', [0, 2.1, 0], [1.6, 0.55, 1.6], (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 12) % 2 ? c : '#ffffff')],
    ['ball', [0, 2.4, 0], [0.07, 0.07, 0.07], c],
  ],
  castle: () => [
    ['rbox', [0, 0.35, 0], [1.6, 0.7, 1.6], '#f0cf8a'],
    ...[[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].flatMap(([x, z]) => [['cyl', [x, 0.7, z], [0.32, 1.4, 0.32], '#f3d696'], ['cone', [x, 1.6, z], [0.36, 0.4, 0.36], '#e9c27a']]),
    ['cyl', [0, 1.6, 0], [0.02, 0.8, 0.02], '#8a5a34'],
    ['tri', [0.2, 1.85, 0], [0.2, 0.02, 0.2], '#ff6b6b', [Math.PI / 2, 0, 0]],
  ],
  chimney: () => [['box', [0, 1.2, 0], [1.4, 2.4, 1.4], (x, y) => (Math.floor(y * 4) % 2 ? '#c0583a' : '#d46a48')], ['box', [0, 2.45, 0], [1.6, 0.2, 1.6], '#8a3e2a']],
  antenna: () => [['cyl', [0, 1.4, 0], [0.05, 2.8, 0.05], '#9aa6b2'], ['box', [0, 2.4, 0], [1.4, 0.05, 0.05], '#9aa6b2'], ['box', [0, 2.0, 0], [1.0, 0.05, 0.05], '#9aa6b2'], ['box', [0, 2.7, 0], [0.8, 0.05, 0.05], '#9aa6b2']],
  flower: () => [
    ['cyl', [0, 0.18, 0], [0.025, 0.36, 0.025], '#4f9a2f'],
    ['lowball', [0.07, 0.12, 0], [0.09, 0.02, 0.05], '#6fcf5a', [0, 0, 0.5]],
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = (i / 5) * TAU;
      return ['lowball', [Math.cos(a) * 0.08, 0.38, Math.sin(a) * 0.08], [0.07, 0.03, 0.07], TINT];
    }),
    ['ball', [0, 0.39, 0], [0.045, 0.035, 0.045], '#ffd43b'],
  ],
  tuft: () => [
    ['cone', [0, 0.22, 0], [0.06, 0.44, 0.06], '#5fb84a', [0.1, 0, 0.15]],
    ['cone', [0.07, 0.18, 0.02], [0.05, 0.36, 0.05], '#7ccf4f', [0, 0, -0.35]],
    ['cone', [-0.06, 0.16, -0.03], [0.05, 0.32, 0.05], '#4aa648', [0.3, 0, 0.4]],
  ],
  reed: () => [
    ['cyl', [0, 0.5, 0], [0.025, 1, 0.025], '#6aa84f'],
    ['cyl', [0, 0.95, 0], [0.06, 0.3, 0.06], '#8a5a34'],
    ['cone', [0.1, 0.4, 0], [0.04, 0.8, 0.02], '#7ccf4f', [0, 0, -0.3]],
  ],
  stone: () => [['ball', [0, 0.05, 0], [0.55, 0.22, 0.45], '#c9c4bb']],
  cloud: () => [
    ['ball', [0, 0, 0], [2.4, 1.4, 1.8], '#ffffff'],
    ['ball', [1.9, -0.3, 0.2], [1.6, 1.1, 1.4], '#ffffff'],
    ['ball', [-2, -0.3, -0.1], [1.7, 1.1, 1.4], '#ffffff'],
    ['ball', [0.6, 0.9, 0], [1.4, 1.1, 1.2], '#ffffff'],
  ],
  pad: () => [['halfdisc', [0, 0.01, 0], [0.7, 0.02, 0.7], '#58b84e', [0, 0.5, 0]], ['halfdisc', [0, 0.01, 0], [0.7, 0.02, 0.7], '#58b84e', [0, 0.5 + Math.PI * 0.85, 0]]],
  buoy: () => [['cyl', [0, 0.4, 0], [0.4, 0.8, 0.4], (x, y) => (Math.floor(y * 4) % 2 ? '#ffffff' : '#ff4d4d')], ['cone', [0, 1.0, 0], [0.3, 0.5, 0.3], '#ff4d4d']],
  bridge: () => [
    ['xbox', [0, 0.5, 0], [12, 0.25, 2], (x) => (Math.floor(x * 1.6) % 2 ? '#c98b52' : '#b97a44')],
    ...[-1, 1].flatMap((sz) => [['box', [0, 1.05, sz * 0.95], [12, 0.1, 0.1], '#e8423c'], ...[-5, -2.5, 0, 2.5, 5].map((x) => ['box', [x, 0.8, sz * 0.95], [0.12, 0.6, 0.12], '#e8423c'])]),
  ],
  cat: () => [
    ['ball', [0, 0.32, -0.05], [0.3, 0.32, 0.38], '#ffa94d'],
    ['ball', [0, 0.3, 0.12], [0.2, 0.24, 0.18], '#fff4e6'],
    ['ball', [0, 0.66, 0.22], [0.26, 0.23, 0.23], '#ffa94d'],
    ['ball', [0, 0.6, 0.4], [0.13, 0.09, 0.08], '#fff4e6'],
    ['cone', [-0.14, 0.88, 0.2], [0.09, 0.16, 0.07], '#ff922b', [0, 0, 0.25]],
    ['cone', [0.14, 0.88, 0.2], [0.09, 0.16, 0.07], '#ff922b', [0, 0, -0.25]],
    ['ball', [-0.09, 0.7, 0.42], [0.045, 0.06, 0.03], '#1d2430'],
    ['ball', [0.09, 0.7, 0.42], [0.045, 0.06, 0.03], '#1d2430'],
    ['ball', [0, 0.63, 0.47], [0.03, 0.022, 0.02], '#ff6b8a'],
    ...[-0.12, 0.12].map((x) => ['ball', [x, 0.07, 0.22], [0.08, 0.07, 0.12], '#fff4e6']),
    ['cyl', [0.3, 0.08, -0.32], [0.055, 0.42, 0.055], '#ff922b', [0, 0.5, Math.PI / 2 - 0.1]],
    ['cyl', [0.5, 0.22, -0.45], [0.055, 0.3, 0.055], '#ff922b', [0.2, 0, -0.25]],
    ['ball', [0.54, 0.37, -0.47], [0.07, 0.07, 0.07], '#f08c2a'],
    ['ball', [0, 0.84, 0.16], [0.14, 0.06, 0.1], '#f08c2a'],
  ],
  tongue: () => [['ball', [0, 0.56, 0.5], [0.06, 0.02, 0.1], '#ff6b8a']],
};
P.hedge = () => [
  ['rbox', [0, 0.45, 0], [1, 0.9, 1], (x, y, z) => (Math.sin(x * 9 + z * 7) + Math.sin(y * 11 + z * 5) > 0.9 ? '#6fcf5a' : '#4aa648')],
  ...[-0.3, 0, 0.3].map((z, i) => ['lowball', [0.0, 0.9, z], [0.42, 0.18, 0.2], i % 2 ? '#5fbf4f' : '#58b84e']),
];
P.fence = () => [
  ['box', [0, 0.55, 0], [0.06, 0.08, 2], '#ffffff'],
  ['box', [0, 0.25, 0], [0.06, 0.08, 2], '#ffffff'],
  ...[-0.8, -0.4, 0, 0.4, 0.8].flatMap((z) => [['box', [0, 0.4, z], [0.08, 0.8, 0.16], '#fffaf0'], ['cone4', [0, 0.86, z], [0.11, 0.14, 0.08], '#fffaf0', [0, Math.PI / 4, 0]]]),
];
P.manhole = () => [
  ['disc', [0, 0.012, 0], [0.62, 0.025, 0.62], '#5b636e'],
  ['torus', [0, 0.02, 0], [0.55, 0.55, 0.3], '#6f7884', [Math.PI / 2, 0, 0]],
  ...[-0.3, -0.1, 0.1, 0.3].map((x) => ['box', [x, 0.03, 0], [0.06, 0.01, 0.8], '#4a515b']),
];
P.kerbDrain = () => [['box', [0, 0.01, 0], [0.55, 0.03, 1.1], '#3a4048'], ...[-0.3, -0.1, 0.1, 0.3].map((z) => ['box', [0, 0.03, z], [0.5, 0.02, 0.07], '#7b8593'])];
const ICO = new T.IcosahedronGeometry(1, 0);
P.pebble = () => [[ICO, [0, 0.05, 0], [0.12, 0.07, 0.09], TINT]];
P.clover = () => [0, 1, 2].map((i) => [ICO, [Math.cos(i * 2.1) * 0.07, 0.05, Math.sin(i * 2.1) * 0.07], [0.07, 0.02, 0.07], TINT]).concat([['cyl', [0, 0.025, 0], [0.012, 0.05, 0.012], '#4f9a2f']]);
P.grass = () => {
  const c = new T.ConeGeometry(1, 1, 4);
  return [
    [c, [0, 0.2, 0], [0.05, 0.4, 0.05], TINT, [0.1, 0, 0.15]],
    [c, [0.06, 0.16, 0.02], [0.045, 0.32, 0.045], TINT, [0, 0, -0.35]],
    [c, [-0.05, 0.14, -0.03], [0.045, 0.28, 0.045], TINT, [0.3, 0, 0.4]],
  ];
};
P.fallen = () => [[ICO, [0, 0.015, 0], [0.12, 0.015, 0.2], TINT], ['box', [0, 0.03, 0], [0.015, 0.01, 0.34], '#8a6a3a']];
P.parkLamp = () => [
  ['cyl', [0, 1.5, 0], [0.06, 3, 0.06], '#2f3a40'],
  ['cyl', [0, 0.1, 0], [0.14, 0.2, 0.14], '#2f3a40'],
  ['cone', [0, 3.25, 0], [0.32, 0.3, 0.32], '#2f3a40'],
  ['ball', [0, 3.02, 0], [0.18, 0.2, 0.18], '#fff3b0'],
  ['ball', [0, 3.45, 0], [0.06, 0.06, 0.06], '#2f3a40'],
];
export const pgeo = (k, ...a) => geo('p:' + k + a.join(','), () => P[k](...a));

// a little house (footprint w × d, walls h) with a pitched, tiled roof. The street-facing
// wall (−sign(door)·x) gets framed windows with sills, curtains and flower boxes, a door
// with a frame, knob, step and awning, and a drainpipe on the corner.
const GLASS = (x, y, z) => ((y * 2.2 + z * 1.6 + x) % 1 + 1) % 1 < 0.16 ? '#eaf8ff' : '#86c8f2';
const CURT = ['#ff9eb5', '#ffd166', '#9be7c4', '#b8a6ff', '#ffb38a'];
export function houseParts(w, d, h, c, roof, door = 1, v = 0) {
  const sx = -Math.sign(door);
  const fx = sx * (w / 2);
  const curt = CURT[v % CURT.length];
  const roofDark = '#' + [1, 3, 5].map((i) => Math.max(0, parseInt(roof.slice(i, i + 2), 16) - 40).toString(16).padStart(2, '0')).join('');
  const parts = [
    ['box', [0, h / 2, 0], [w, h, d], c],
    ['box', [0, 0.25, 0], [w + 0.12, 0.5, d + 0.12], '#cfc6b8'],
    // roof: tiles in rows, eaves overhang, ridge cap
    ['tri', [0, h + w * 0.15, 0], [w * 0.66, d + 0.9, w * 0.3], (x, y) => (Math.floor((y - h) * 3.2) % 2 ? roof : roofDark), [-Math.PI / 2, 0, 0]],
    ['cyl', [0, h + w * 0.45 + 0.02, 0], [0.16, d + 0.95, 0.16], roofDark, [Math.PI / 2, 0, 0]],
    ['box', [0, h + 0.05, 0], [w + 0.3, 0.14, d + 0.5], '#f4efe6'],
  ];
  // corner trims
  for (const a of [-1, 1]) for (const b of [-1, 1]) parts.push(['box', [a * (w / 2), h / 2, b * (d / 2)], [0.22, h, 0.22], '#f7f3ea']);
  // street-facing windows
  const cols = Math.max(2, Math.floor(d / 3.1));
  const zs = Array.from({ length: cols }, (_, i) => -d / 2 + (d / cols) * (i + 0.5));
  const doorZ = zs[zs.length - 1];
  for (const side of [1, -1])
  for (let row = 0, y = 1.7; y < h - 0.7; y += 2.3, row++)
    for (const z of zs) {
      if (row === 0 && z === doorZ && side === 1) continue;
      const fx = side * sx * (w / 2), sx2 = side * sx;
      parts.push(
        ['rbox', [fx, y, z], [0.22, 1.35, 1.15], '#ffffff'],
        ['box', [fx + sx2 * 0.06, y, z], [0.12, 1.08, 0.88], GLASS],
        ['box', [fx + sx2 * 0.09, y, z], [0.03, 1.08, 0.06], '#ffffff'],
        ['box', [fx + sx2 * 0.07, y + 0.32, z - 0.3], [0.04, 0.5, 0.26], curt],
        ['box', [fx + sx2 * 0.07, y + 0.32, z + 0.3], [0.04, 0.5, 0.26], curt],
        ['box', [fx + sx2 * 0.16, y - 0.72, z], [0.3, 0.12, 1.35], '#f4efe6'],
      );
      if (row === 0 && (v + Math.round(z)) % 2 === 0)
        parts.push(
          ['box', [fx + sx2 * 0.26, y - 0.95, z], [0.3, 0.26, 1.1], '#b0703f'],
          ...[-0.35, 0, 0.35].map((dz, k) => ['lowball', [fx + sx2 * 0.28, y - 0.72, z + dz], [0.16, 0.13, 0.16], ['#ff6b8a', '#ffd43b', '#ff8fb8', '#b197fc'][(k + v) % 4]]),
          ...[-0.2, 0.2].map((dz) => ['lowball', [fx + sx2 * 0.3, y - 0.78, z + dz], [0.13, 0.1, 0.13], '#5fb84a']),
        );
    }
  // door
  parts.push(
    ['rbox', [fx, 1.15, doorZ], [0.22, 2.45, 1.45], '#ffffff'],
    ['box', [fx + sx * 0.06, 1.08, doorZ], [0.12, 2.15, 1.1], ['#a0522d', '#3f7fbf', '#2f9a6a', '#c0392b'][v % 4]],
    ['ball', [fx + sx * 0.16, 1.05, doorZ + 0.38], [0.07, 0.07, 0.07], '#ffd43b'],
    ['rbox', [fx + sx * 0.4, 0.12, doorZ], [0.8, 0.24, 1.7], '#d9d2c5'],
    ['box', [fx + sx * 0.35, 2.55, doorZ], [0.7, 0.08, 1.7], roof, [0, 0, sx * 0.35]],
    // drainpipe on the front corner
    ['cyl', [fx + sx * 0.18, h / 2, d / 2 - 0.25], [0.1, h, 0.1], '#e9eef3'],
    ['cyl', [fx + sx * 0.18, 0.15, d / 2 - 0.25], [0.14, 0.18, 0.14], '#cfd8e0'],
  );
  // simple windows on the other walls
  const win = (x, y, z, ry) => [
    ['box', [x, y, z], [0.95, 0.95, 0.08], '#ffffff', [0, ry, 0]],
    ['box', [x, y, z], [0.74, 0.74, 0.12], '#86c8f2', [0, ry, 0]],
  ];
  for (let y = 1.7; y < h - 0.7; y += 2.3) parts.push(...win(0, y, d / 2 + 0.02, 0), ...win(0, y, -d / 2 - 0.02, 0));
  return parts;
}
// the first house: walls under the roof, the roof itself is drawn as its own mesh
export function rooftopParts(R) {
  const w = R.x1 - R.x0 + 0.8;
  const tiles = (x, y, z) => (Math.floor(z * 1.4) % 2 ? '#e8634a' : '#f07a5c');
  return {
    roof: [['box', [0, -0.12, 0], [w, 0.24, R.z1 - R.z0 + 0.6], tiles]],
    ridge: [['cyl', [0, 0, 0], [0.35, w + 0.2, 0.35], '#c94a36', [0, 0, Math.PI / 2]]],
  };
}

// ── v0.2: sea creatures (about 1 unit long, facing +z, centred) ──
const fishBody = (c, c2 = '#ffffff', stripes = false) => [
  ['ball', [0, 0, 0], [0.32, 0.4, 0.55], stripes ? (x, y, z) => (Math.abs(z - 0.12) < 0.07 || Math.abs(z + 0.18) < 0.07 ? '#ffffff' : c) : c],
  ['cone', [0, 0, -0.62], [0.3, 0.3, 0.06], c2 === '#ffffff' ? c : c2, [Math.PI / 2, 0, 0]],
  ['cone', [0, 0.36, -0.05], [0.16, 0.2, 0.05], c, [0, 0, 0]],
  ...eyes(0.17, 0.1, 0.36, 0.09),
];
export const CRITTER_PARTS = {
  fish: () => fishBody('#ff922b'),
  nemo: () => fishBody('#ff7b25', '#ff7b25', true),
  tadpole: () => [['ball', [0, 0, 0.1], [0.32, 0.3, 0.36], '#495057'], ['cone', [0, 0, -0.45], [0.16, 0.6, 0.05], '#6c757d', [-Math.PI / 2, 0, 0]], ...eyes(0.13, 0.12, 0.36, 0.08)],
  shrimp: () => [
    ...[0, 1, 2, 3].map((i) => ['ball', [0, 0.1 - i * 0.06, 0.3 - i * 0.2], [0.18 - i * 0.025, 0.16 - i * 0.02, 0.14], i % 2 ? '#ffa8a8' : '#ff8787']),
    ['cone', [0, -0.1, -0.55], [0.18, 0.2, 0.04], '#ff8787', [Math.PI / 2, 0, 0]],
    ['cyl', [0.08, 0.25, 0.55], [0.015, 0.5, 0.015], '#ff8787', [0.9, 0, 0]],
    ['cyl', [-0.08, 0.25, 0.55], [0.015, 0.5, 0.015], '#ff8787', [0.9, 0, 0]],
    ...eyes(0.08, 0.2, 0.38, 0.06),
  ],
  crab: () => [
    ['ball', [0, 0, 0], [0.45, 0.24, 0.34], '#fa5252'],
    ...[-1, 1].flatMap((sx) => [
      ['ball', [sx * 0.5, 0.05, 0.3], [0.16, 0.12, 0.13], '#ff6b6b'],
      ...[0, 1, 2].map((i) => ['cyl', [sx * 0.42, -0.12, -0.15 + i * 0.14], [0.03, 0.3, 0.03], '#e03131', [0, 0, sx * 1.1]]),
    ]),
    ...eyes(0.12, 0.25, 0.22, 0.08),
  ],
  star: () => [...[0, 1, 2, 3, 4].map((i) => {
    const a = (i / 5) * Math.PI * 2;
    return ['cone', [Math.sin(a) * 0.28, 0, Math.cos(a) * 0.28], [0.16, 0.5, 0.08], '#ffa94d', [Math.PI / 2, 0, -a]];
  }), ['ball', [0, 0, 0], [0.2, 0.1, 0.2], '#ff922b'], ...eyes(0.07, 0.1, 0.12, 0.05)],
  clam: () => [
    ['half', [0, 0, 0], [0.42, 0.25, 0.36], (x, y, z) => (Math.floor((Math.atan2(x, z) + 3) * 3) % 2 ? '#e9c46a' : '#f4d58d')],
    ['half', [0, 0, 0], [0.42, 0.22, 0.36], '#d4a94e', [Math.PI, 0, 0]],
    ...eyes(0.1, 0.05, 0.33, 0.06),
  ],
  snail: () => [['ball', [0, 0.12, -0.05], [0.3, 0.32, 0.3], (x, y, z) => (Math.sin(Math.atan2(y - 0.12, z + 0.05) * 3 + x * 8) > 0.3 ? '#f4a3c0' : '#ffd6e4')], ['ball', [0, -0.15, 0.25], [0.16, 0.12, 0.3], '#ffe3a3'], ...eyes(0.06, 0, 0.48, 0.05)],
  puffer: () => [
    ['ball', [0, 0, 0], [0.42, 0.4, 0.42], '#ffe066'],
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return ['cone', [Math.cos(a) * 0.42, Math.sin(a) * 0.42 * 0.6, Math.sin(a * 2) * 0.1], [0.05, 0.14, 0.05], '#f08c00', [0, 0, a - Math.PI / 2]];
    }),
    ['cone', [0, 0, -0.5], [0.2, 0.2, 0.05], '#fab005', [Math.PI / 2, 0, 0]],
    ...eyes(0.16, 0.12, 0.34, 0.1),
  ],
  jelly: () => [
    ['half', [0, 0, 0], [0.42, 0.38, 0.42], '#d0bfff'],
    ...[0, 1, 2, 3, 4].map((i) => ['cyl', [Math.cos(i * 1.26) * 0.22, -0.25, Math.sin(i * 1.26) * 0.22], [0.025, 0.5, 0.025], '#e5dbff']),
    ...eyes(0.12, 0.15, 0.34, 0.06),
  ],
  octo: () => [
    ['ball', [0, 0.12, 0], [0.34, 0.36, 0.34], '#ff6b9a'],
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * Math.PI * 2;
      return ['cyl', [Math.cos(a) * 0.22, -0.22, Math.sin(a) * 0.22], [0.06, 0.36, 0.06], '#ff8fb3', [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]];
    }),
    ...eyes(0.12, 0.15, 0.28, 0.08),
  ],
  horse: () => [
    ['ball', [0, 0, 0], [0.18, 0.32, 0.2], '#ffd43b'],
    ['ball', [0, 0.36, 0.1], [0.16, 0.14, 0.2], '#ffd43b'],
    ['cyl', [0, 0.34, 0.32], [0.05, 0.2, 0.05], '#fab005', [Math.PI / 2, 0, 0]],
    ['torus', [0, -0.36, -0.08], [0.14, 0.14, 0.2], '#fab005', [0, Math.PI / 2, 0]],
    ['cone', [0, 0.1, -0.2], [0.12, 0.3, 0.04], '#ffe066', [-0.4, 0, 0]],
    ...eyes(0.09, 0.42, 0.18, 0.05),
  ],
  turtle: () => [
    ['half', [0, -0.05, 0], [0.42, 0.3, 0.48], (x, y, z) => ((Math.floor(x * 6) + Math.floor(z * 6)) % 2 ? '#2f9e44' : '#51cf66')],
    ['ball', [0, 0, 0.5], [0.15, 0.13, 0.16], '#8ce99a'],
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => ['ball', [a * 0.38, -0.05, b * 0.3], [0.17, 0.05, 0.1], '#8ce99a', [0, a * b * 0.5, 0]]),
    ...eyes(0.07, 0.04, 0.6, 0.05),
  ],
  ray: () => [
    ['ball', [0, 0, 0], [0.6, 0.1, 0.42], '#74c0fc', [0, Math.PI / 4, 0]],
    ['cyl', [0, 0, -0.6], [0.025, 0.6, 0.025], '#4dabf7', [Math.PI / 2, 0, 0]],
    ['ball', [0, -0.05, 0], [0.4, 0.05, 0.3], '#e7f5ff'],
    ...eyes(0.14, 0.08, 0.28, 0.06),
  ],
};
export const critterGeo = (id) => geo('crit:' + id, CRITTER_PARTS[id]);

// ── v0.2: bay landmarks ──
P.windmill = () => [
  ['taper', [0, 3, 0], [1.8, 6, 1.8], '#fff4e6'],
  ['cone', [0, 6.9, 0], [2.0, 1.8, 2.0], '#e8634a'],
  ['box', [0, 1, 1.75], [1, 2, 0.2], '#a0522d'],
  ...[2.5, 4.5].map((y) => ['box', [0, y, 1.62], [0.7, 0.7, 0.12], '#86c8f2']),
];
P.blades = () => [0, 1, 2, 3].flatMap((i) => {
  const a = (i / 4) * Math.PI * 2;
  return [
    ['box', [Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0], [0.25, 4.4, 0.08], '#8a5a34', [0, 0, -a]],
    ['box', [Math.sin(a) * 2.5 + Math.cos(a) * 0.4, Math.cos(a) * 2.5 - Math.sin(a) * 0.4, 0.05], [0.7, 3.2, 0.04], '#fffaf0', [0, 0, -a]],
  ];
}).concat([['ball', [0, 0, 0.1], [0.35, 0.35, 0.3], '#8a5a34']]);
P.lighthouse = () => [
  ['taper', [0, 4, 0], [1.4, 8, 1.4], (x, y) => (Math.floor(y / 1.6) % 2 ? '#e8423c' : '#ffffff')],
  ['cyl', [0, 8.2, 0], [1.6, 0.3, 1.6], '#3a4450'],
  ['cyl', [0, 8.9, 0], [0.9, 1.1, 0.9], '#bfe8ff'],
  ['cone', [0, 10, 0], [1.2, 1, 1.2], '#e8423c'],
  ['box', [0, 0.9, 1.35], [0.8, 1.7, 0.2], '#3a4450'],
];
P.lamp2 = () => [['ball', [0, 0, 0], [0.7, 0.7, 0.7], '#fff3b0']];
P.pierDeck = (len) => [
  ['zbox', [0, 0, 0], [3, 0.25, len], (x, y, z) => (Math.floor(z * 2) % 2 ? '#c98b52' : '#b97a44')],
];
P.post = () => [['cyl', [0, 0, 0], [0.18, 1, 0.18], '#8a5a34']];
P.fishboat = (c) => [
  ['rbox', [0, 0.6, 0], [2.4, 1.2, 6], c],
  ['rbox', [0, 1.25, 0], [2.1, 0.15, 5.6], '#fff4e6'],
  ['box', [0, 0.25, 0], [2.3, 0.3, 5.9], '#ffffff'],
  ['cone', [0, 0.6, 3.4], [1.2, 1.4, 0.6], c, [Math.PI / 2, 0, 0]],
  ['rbox', [0, 2.1, -1], [1.6, 1.5, 1.8], '#ffffff'],
  ['box', [0, 2.3, -0.08], [1.3, 0.6, 0.05], '#86c8f2'],
  ['box', [0, 3, -1], [1.8, 0.15, 2.1], c],
  ['cyl', [0, 3.6, 1.2], [0.08, 3.2, 0.08], '#8a5a34'],
  ['torus', [1.25, 1.5, 0.5], [0.35, 0.35, 0.35], '#ff6b6b', [0, Math.PI / 2, 0]],
];
P.wreck = () => [
  ['rbox', [0, 1, 0], [3.4, 2, 8], (x, y, z) => (Math.floor(z * 1.5) % 2 ? '#7a5534' : '#6b4a2c'), [0, 0, 0.35]],
  ['cyl', [0.4, 3.2, 1], [0.15, 4.5, 0.15], '#5a3e26', [0.4, 0, 0.6]],
  ['box', [1.6, 2.6, -2], [0.2, 1.2, 2.6], '#5a3e26', [0, 0, 0.6]],
  ['ball', [-1.6, 0.4, 2], [0.8, 0.5, 0.8], '#5c7a4a'],
];
P.chest = () => [
  ['rbox', [0, 0.35, 0], [1.1, 0.7, 0.75], '#a0522d'],
  ['half', [0, 0.7, 0], [0.56, 0.35, 0.38], '#b5651d', [0, 0, 0]],
  ['box', [0, 0.45, 0.39], [0.2, 0.28, 0.04], '#ffd43b'],
  ['box', [0, 0.7, 0], [1.14, 0.08, 0.8], '#ffd43b'],
];
P.stall = (c) => [
  ...[[-1, -0.7], [1, -0.7], [-1, 0.7], [1, 0.7]].map(([x, z]) => ['cyl', [x * 1.2, 1.1, z], [0.06, 2.2, 0.06], '#8a5a34']),
  ['rbox', [0, 0.5, 0.4], [2.4, 0.9, 0.7], '#c98b52'],
  ['xbox', [0, 2.3, 0], [2.8, 0.12, 2], (x) => (Math.floor((x + 2) * 3) % 2 ? c : '#ffffff'), [0.15, 0, 0]],
  ...[-0.7, -0.2, 0.3, 0.8].map((x, i) => ['ball', [x, 1.05, 0.4], [0.18, 0.18, 0.18], ['#ff6b6b', '#ffd43b', '#69db7c', '#ff922b'][i]]),
];
P.fountain = () => [
  ['cyl', [0, 0.3, 0], [1.6, 0.6, 1.6], '#d9d2c5'],
  ['cyl', [0, 0.62, 0], [1.35, 0.1, 1.35], '#9bd4f5'],
  ['cyl', [0, 1.2, 0], [0.25, 1.2, 0.25], '#d9d2c5'],
  ['cyl', [0, 1.85, 0], [0.7, 0.15, 0.7], '#d9d2c5'],
];
P.whale = () => [
  ['ball', [0, 0, 0], [2.2, 1.8, 4.6], (x, y) => (y < -0.4 ? '#e7f5ff' : '#4c6ef5')],
  ['cone', [0, 0.3, -5.2], [1.6, 1.2, 0.3], '#4c6ef5', [Math.PI / 2, 0, Math.PI / 2]],
  ['ball', [2, -0.6, 1], [0.9, 0.2, 0.5], '#4c6ef5', [0, 0.4, -0.5]],
  ['ball', [-2, -0.6, 1], [0.9, 0.2, 0.5], '#4c6ef5', [0, -0.4, 0.5]],
  ...eyes(1.3, 0.2, 3.3, 0.3),
  ['torus', [0, -0.5, 4.2], [0.7, 0.7, 0.5], '#16233a', [0, 0, Math.PI]],
];
P.cloud2 = () => [
  ['ball', [0, 0, 0], [3.4, 1.8, 2.8], '#ffffff'],
  ['ball', [2.8, -0.3, 0.4], [2.3, 1.5, 2.1], '#ffffff'],
  ['ball', [-2.9, -0.4, -0.2], [2.4, 1.4, 2.0], '#ffffff'],
  ['ball', [0.8, 1.2, 0.2], [2.0, 1.5, 1.8], '#ffffff'],
  ['ball', [-1, 0.9, 1], [1.6, 1.2, 1.5], '#ffffff'],
];
