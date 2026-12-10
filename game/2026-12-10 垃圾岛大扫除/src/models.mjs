// 垃圾岛大扫除 models: one merged geometry per thing, vertex colours, ink outlines.
// Helpers (merge, toy/outline/surface materials) come from our Loopit toy kit.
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
  ltorus: new T.TorusGeometry(1, 0.2, 5, 12),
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
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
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
const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((sx) => [
    ['ball', [sx * x, y, z], [r, r, r * 0.8], '#ffffff'],
    ['ball', [sx * x, y + r * 0.05, z + r * 0.55], [r * 0.55, r * 0.6, r * 0.35], '#1d2430'],
    ['lowball', [sx * (x + r * 0.15), y + r * 0.3, z + r * 0.75], [r * 0.18, r * 0.18, r * 0.1], '#ffffff'],
  ]);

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


export { eyes, raise };
const qq = new T.Quaternion(),
  ee = new T.Euler(),
  UP = new T.Vector3(0, 1, 0);
function rod(a, b, r, c) {
  const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = d.length();
  qq.setFromUnitVectors(UP, d.normalize());
  ee.setFromQuaternion(qq);
  return ['cyl', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [r, L, r], c, [ee.x, ee.y, ee.z]];
}
export { rod };
// backdrops: a toy material with a little value noise so big surfaces are never flat
export function surfaceMaterial(shared, amount = 0.1, scale = 1.3) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAmt = { value: amount };
    sh.uniforms.uSc = { value: scale };
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader =
      `varying vec3 vWP; uniform float uAmt; uniform float uSc;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      ` +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 q = vWP * uSc;
        float fw = clamp(1.0 - length(fwidth(q)) * 0.6, 0.0, 1.0);
        float n = vn(q) * 0.55 + vn(q * 2.7 + 7.0) * 0.3 + vn(q * 7.1 + 3.0) * 0.15 * fw;
        diffuseColor.rgb *= 1.0 + (n - 0.5) * uAmt * 2.0;`,
      );
  };
  return m;
}
// the hero: toy material plus a warm fresnel rim so the ball always pops
export function heroMaterial() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.02 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rimK = pow(1.0 - clamp(dot(normalize(normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.6);
      totalEmissiveRadiance += vec3(1.0, 0.93, 0.8) * rimK * 0.55;`,
    );
  };
  return m;
}

// ══ 垃圾岛大扫除 models ════════════════════════════════
// All face +z, stand on y = 0. Junk is chunky and bright so it reads from the truck camera.
const stripes = (a, b, k = 4, axis = 1) => (x, y, z) => (Math.floor(([x, y, z][axis] + 100) * k) % 2 ? a : b);
export const JUNK_COL = {
  bottle: ['#4fd67a', '#4ab0ff', '#7fe8e0', '#a8e86a'],
  can: ['#ff5a5a', '#ffd23f', '#5a9bff', '#c8d0d8'],
  bag: ['#ffffff', '#ffb3d6', '#bfe9ff', '#fff3a0'],
  crate: ['#d99a5a', '#c98a4a', '#e0aa6a'],
  tyre: ['#ffffff'],
  net: ['#ff8a3d', '#3fbf8a', '#4ab0ff'],
  barrel: ['#3f7fe0', '#ff6a4a', '#ffd23f'],
  sofa: ['#ffb02e', '#3fbfb0', '#c86ad8'],
  fridge: ['#f4f6f8', '#bfe9ff', '#ffe0e0'],
  car: ['#e07a3a', '#7fa8d0', '#d0c05a'],
  boat: ['#ffffff', '#ff7a6a'],
  bit: ['#ffffff'],
};
export function junkParts(k) {
  switch (k) {
    case 'bottle':
      return [
        ['cyl', [0, 0.2, 0], [0.2, 0.62, 0.2], 'tint', [Math.PI / 2, 0, 0]],
        ['ball', [0, 0.2, 0.31], [0.2, 0.2, 0.12], 'tint'],
        ['cyl', [0, 0.2, 0.44], [0.09, 0.18, 0.09], 'tint', [Math.PI / 2, 0, 0]],
        ['cyl', [0, 0.2, 0.55], [0.11, 0.08, 0.11], '#ffffff', [Math.PI / 2, 0, 0]],
        ['cyl', [0, 0.2, -0.02], [0.212, 0.22, 0.212], '#ffffff', [Math.PI / 2, 0, 0]],
      ];
    case 'can':
      return [
        ['cyl', [0, 0.17, 0], [0.17, 0.4, 0.17], 'tint', [Math.PI / 2, 0.3, 0]],
        ['cyl', [0, 0.17, 0], [0.175, 0.12, 0.175], '#ffffff', [Math.PI / 2, 0.3, 0]],
        ['cyl', [0.06, 0.17, 0.2], [0.15, 0.03, 0.15], '#c8d0d8', [Math.PI / 2, 0.3, 0]],
        ['cyl', [-0.06, 0.17, -0.2], [0.15, 0.03, 0.15], '#c8d0d8', [Math.PI / 2, 0.3, 0]],
      ];
    case 'bag':
      return [
        ['lowball', [0, 0.26, 0], [0.38, 0.28, 0.32], 'tint'],
        ['lowball', [0.12, 0.42, 0.05], [0.2, 0.16, 0.18], 'tint'],
        ['ltorus', [-0.08, 0.5, 0], [0.13, 0.13, 0.5], 'tint', [0, 0.4, 0]],
        ['ltorus', [0.12, 0.5, 0], [0.13, 0.13, 0.5], 'tint', [0, -0.4, 0]],
        ['box', [0, 0.27, 0.3], [0.3, 0.12, 0.04], '#ff6a8a', [0.2, 0, 0]],
      ];
    case 'crate':
      return [
        ['rbox', [0, 0.42, 0], [0.9, 0.84, 0.9], 'tint'],
        ...[0.2, 0.42, 0.64].map((y) => ['box', [0, y, 0], [0.94, 0.05, 0.94], '#a8743e']),
        ['box', [0, 0.42, 0.46], [0.08, 0.86, 0.04], '#8a5a30', [0, 0, 0.78]],
        ['box', [0, 0.42, -0.46], [0.08, 0.86, 0.04], '#8a5a30', [0, 0, -0.78]],
      ];
    case 'tyre':
      return [
        ['torus', [0, 0.22, 0], [0.55, 0.55, 1.4], '#2c3038', [Math.PI / 2, 0, 0]],
        ['cyl', [0, 0.2, 0], [0.36, 0.14, 0.36], '#9aa4b0'],
        ['cyl', [0, 0.28, 0], [0.12, 0.04, 0.12], '#d8dde4'],
      ];
    case 'net':
      return [
        ['lowball', [0, 0.16, 0], [0.62, 0.2, 0.5], stripes('#2a6a5a', 'tint', 6, 0)],
        ['ltorus', [0.15, 0.24, 0.1], [0.35, 0.35, 0.4], 'tint', [Math.PI / 2, 0, 0.3]],
        ['ltorus', [-0.2, 0.22, -0.1], [0.28, 0.28, 0.4], '#ffffff', [Math.PI / 2, 0, -0.2]],
        ['lowball', [0.45, 0.2, -0.25], [0.12, 0.12, 0.12], '#ff5a3a'],
        ['lowball', [-0.4, 0.18, 0.3], [0.12, 0.12, 0.12], '#ffd23f'],
      ].map((p) => (typeof p[3] === 'function' ? [p[0], p[1], p[2], (x, y, z) => (Math.floor((x + 10) * 6) % 2 ? '#2a6a5a' : '#ffffff'), p[4]] : p));
    case 'barrel':
      return [
        ['cyl', [0, 0.5, 0], [0.42, 1.0, 0.42], 'tint'],
        ['cyl', [0, 0.2, 0], [0.44, 0.08, 0.44], '#3a4450'],
        ['cyl', [0, 0.8, 0], [0.44, 0.08, 0.44], '#3a4450'],
        ['cyl', [0, 1.0, 0], [0.38, 0.03, 0.38], '#c8d0d8'],
        ['cyl', [0.18, 1.03, 0.1], [0.07, 0.05, 0.07], '#3a4450'],
      ];
    case 'sofa':
      return [
        ['rbox', [0, 0.35, 0], [2.4, 0.5, 1.0], 'tint'],
        ['rbox', [0, 0.85, -0.38], [2.4, 0.8, 0.3], 'tint', [-0.12, 0, 0]],
        ['rbox', [-1.1, 0.68, 0.02], [0.3, 0.5, 1.0], 'tint'],
        ['rbox', [1.1, 0.68, 0.02], [0.3, 0.5, 1.0], 'tint'],
        ['rbox', [-0.48, 0.66, 0.08], [0.9, 0.2, 0.8], '#fff3e0'],
        ['rbox', [0.48, 0.66, 0.08], [0.9, 0.2, 0.8], '#ffe0c0', [0.1, 0, 0.08]],
        ['cyl', [0.3, 0.75, 0.2], [0.05, 0.3, 0.05], '#c8d0d8', [0.6, 0, 0.3]],
        ...[-1, 1].flatMap((sx) => [['cyl', [sx * 1.05, 0.06, 0.35], [0.07, 0.14, 0.07], '#5a3a20'], ['cyl', [sx * 1.05, 0.06, -0.35], [0.07, 0.14, 0.07], '#5a3a20']]),
      ];
    case 'fridge':
      return [
        ['rbox', [0, 0.92, 0], [1.05, 1.85, 0.9], 'tint', [0, 0, 0.12]],
        ['box', [0.08, 1.2, 0.46], [0.98, 0.03, 0.04], '#8a96a6', [0, 0, 0.12]],
        ['rbox', [0.45, 0.85, 0.48], [0.08, 0.5, 0.08], '#8a96a6', [0, 0, 0.12]],
        ['rbox', [0.55, 1.55, 0.48], [0.08, 0.3, 0.08], '#8a96a6', [0, 0, 0.12]],
        ['ball', [-0.2, 1.6, 0.46], [0.12, 0.12, 0.04], '#ff5a5a'],
        ['ball', [0.05, 1.45, 0.46], [0.1, 0.1, 0.04], '#ffd23f'],
        ['lowball', [-0.1, 0.5, 0.46], [0.3, 0.22, 0.04], '#c88a4a'],
      ];
    case 'car':
      return [
        ['rbox', [0, 0.65, 0], [1.9, 0.75, 4.2], (x, y, z) => (Math.sin(x * 3 + z * 2.2) > 0.7 ? '#9a5a30' : 'tintc')],
        ['rbox', [0, 1.25, -0.3], [1.65, 0.65, 2.0], 'tint', [0, 0, 0.05]],
        ['box', [0, 1.28, 0.72], [1.45, 0.5, 0.06], '#5a6a7a', [-0.5, 0, 0]],
        ['box', [0.84, 1.28, -0.3], [0.04, 0.42, 1.6], '#5a6a7a'],
        ['box', [-0.84, 1.28, -0.3], [0.04, 0.42, 1.6], '#5a6a7a'],
        ...[[-1, 1.35], [1, 1.35], [-1, -1.35], [1, -1.35]].map(([sx, z]) => ['wheel', [sx * 0.9, 0.32, z], [0.32, 0.6, 0.6], '#2c3038']),
        ['box', [0, 0.45, 2.12], [1.7, 0.2, 0.12], '#c8d0d8'],
        ['ball', [0.6, 0.75, 2.08], [0.16, 0.16, 0.06], '#fff3a0'],
        ['lowball', [-0.4, 1.0, 1.3], [0.4, 0.15, 0.4], '#7a9a3a'],
      ].map((p) => (typeof p[3] === 'function' ? [p[0], p[1], p[2], (x, y, z) => (Math.sin(x * 3 + z * 2.2) > 0.7 ? '#9a5a30' : '#ffffff'), p[4]] : p)).map((p, i) => (i === 0 ? [p[0], p[1], p[2], 'tint', p[4]] : p));
    case 'bit':
      return [
        ['box', [0, 0.06, 0], [0.3, 0.1, 0.22], '#ff5a5a', [0, 0.3, 0]],
        ['box', [0.12, 0.12, 0.08], [0.22, 0.08, 0.16], '#4ab0ff', [0.2, 1.1, 0]],
        ['box', [-0.1, 0.14, -0.06], [0.18, 0.1, 0.14], '#ffd23f', [0, 2.0, 0.3]],
        ['box', [0.02, 0.2, -0.1], [0.14, 0.08, 0.12], '#5cd06a', [0.3, 0.7, 0]],
      ];
    case 'boat':
      return [
        ['half', [0, 1.1, 0], [2.0, 1.0, 4.6], (x, y, z) => (y < 0.55 ? '#ff7a6a' : y < 0.75 ? '#ffffff' : 'tintc'), [Math.PI, 0, 0.18]],
        ['box', [0, 1.12, 0], [3.6, 0.12, 0.3], '#8a5a30', [0, 0, 0.18]],
        ['box', [0, 1.12, 1.6], [3.0, 0.12, 0.3], '#8a5a30', [0, 0, 0.18]],
        ['lowball', [0.9, 0.62, -1.4], [0.35, 0.35, 0.1], '#2a2a32', [0, 1.2, 0]],
        ['cyl', [-1.4, 0.4, 2.2], [0.06, 1.2, 0.06], '#8a5a30', [0.9, 0, 0.3]],
      ].map((p) => (typeof p[3] === 'function' ? [p[0], p[1], p[2], (x, y, z) => (y < 0.55 ? '#ff7a6a' : y < 0.8 ? '#ffffff' : '#4ab0ff'), p[4]] : p));
  }
  return [['ball', [0, 0.3, 0], [0.3, 0.3, 0.3], 'tint']];
}
export const junkGeo = (k) => merge(junkParts(k));
const place = (parts, dx, dy, dz, ry = 0, s = 1) => {
  const c = Math.cos(ry),
    sn = Math.sin(ry);
  return parts.map(([g, p, sc, col, r = [0, 0, 0], fl]) => [g, [dx + (p[0] * c + p[2] * sn) * s, dy + p[1] * s, dz + (-p[0] * sn + p[2] * c) * s], [sc[0] * s, sc[1] * s, sc[2] * s], col === 'tint' ? '#e8e8e8' : col, [r[0], r[1] + ry, r[2]], fl]);
};
// a wall of junk that blocks a neck; sucked apart by a strong enough nozzle
export function junkWallGeo(tier) {
  const P = [];
  const big = tier >= 3 ? ['car', 'boat', 'fridge'] : tier >= 2 ? ['fridge', 'sofa', 'fridge'] : ['sofa', 'barrel', 'crate'];
  for (let i = 0; i < 7; i++) {
    const x = -7.5 + i * 2.5;
    const k = i % 2 ? big[(i >> 1) % 3] : ['tyre', 'crate', 'barrel', 'tyre'][i % 4];
    P.push(...place(junkParts(k), x, 0, (i % 3) - 1, i * 1.3, k === 'car' || k === 'boat' ? 0.75 : 1.4));
    P.push(...place(junkParts('tyre'), x + 1, 0.2, 1.5, 0, 1.3));
    P.push(...place(junkParts('tyre'), x + 1, 0.55, 1.5, 0, 1.2));
    P.push(...place(junkParts(['bottle', 'can', 'bag'][i % 3]), x - 0.6, 0, 2.6, i, 1.6));
  }
  // warning sign posts on both ends
  for (const sx of [-1, 1]) {
    P.push(['cyl', [sx * 9.2, 1.1, 2], [0.12, 2.2, 0.12], '#8a5a30']);
    P.push(['box', [sx * 9.2, 2.1, 2.08], [1.3, 0.9, 0.08], stripes('#ffd23f', '#2a2a32', 2.2, 0)]);
  }
  return merge(P);
}

// ── the vacuum truck ──────────────────────────────────
// body = cab + chassis + hopper walls + nozzle + hose; wheels separate (they spin);
// bed separate (it tips up at the station).
export function truckGeos(paint) {
  const B = paint.body,
    Tr = paint.trim;
  const DK = '#3a4452';
  const body = merge([
    ['rbox', [0, 0.78, -0.15], [2.3, 0.42, 4.3], DK],
    ['rbox', [0, 1.5, 1.15], [2.2, 1.3, 1.45], B],
    ['rbox', [0, 2.18, 1.05], [2.0, 0.16, 1.2], Tr],
    // windscreen with a cute face below
    ['rbox', [0, 1.78, 1.86], [1.8, 0.58, 0.1], '#bfe9ff'],
    ['box', [-0.4, 1.9, 1.92], [0.5, 0.08, 0.02], '#ffffff', [0, 0, 0.5]],
    ...eyes(0.5, 1.16, 1.86, 0.2),
    ['ball', [-0.82, 0.98, 1.86], [0.12, 0.07, 0.03], '#ff8fa8'],
    ['ball', [0.82, 0.98, 1.86], [0.12, 0.07, 0.03], '#ff8fa8'],
    ['box', [0, 0.92, 1.9], [0.3, 0.05, 0.02], '#3a2418'],
    ['rbox', [-1.12, 1.72, 1.1], [0.06, 0.5, 0.9], '#bfe9ff'],
    ['rbox', [1.12, 1.72, 1.1], [0.06, 0.5, 0.9], '#bfe9ff'],
    // roof beacon
    ['cyl', [0, 2.34, 1.05], [0.2, 0.18, 0.2], '#ffb02e'],
    ['ball', [0, 2.46, 1.05], [0.18, 0.14, 0.18], '#ffe27a'],
    // mirrors
    ...[-1, 1].map((sx) => ['rbox', [sx * 1.32, 1.75, 1.55], [0.2, 0.28, 0.1], Tr]),
    // the big nozzle: a wide hood, a dark mouth, a striped bristle lip
    ['rbox', [0, 0.62, 2.45], [2.7, 0.55, 0.95], Tr],
    ['rbox', [0, 0.95, 2.2], [1.9, 0.3, 0.7], Tr, [0.25, 0, 0]],
    ['box', [0, 0.45, 2.94], [2.35, 0.32, 0.06], '#1d2430'],
    ['box', [0, 0.22, 2.84], [2.75, 0.16, 0.36], (x) => (Math.floor((x + 10) * 2.4) % 2 ? '#ffd23f' : '#2a2a32')],
    ...[-1, 1].map((sx) => ['cyl', [sx * 1.25, 0.62, 2.45], [0.18, 0.6, 0.18], '#c8d0d8', [Math.PI / 2, 0, 0]]),
    // the hose up over the cab into the hopper (ribbed)
    ...[
      [[0.95, 0.9, 2.3], [1.12, 1.9, 2.0]],
      [[1.12, 1.9, 2.0], [1.05, 2.55, 1.2]],
      [[1.05, 2.55, 1.2], [0.85, 2.6, 0.15]],
      [[0.85, 2.6, 0.15], [0.6, 2.25, -0.35]],
    ].map(([a, b]) => rod(a, b, 0.2, '#e8e8e8')),
    ['torus', [1.12, 1.9, 2.0], [0.22, 0.22, 0.6], DK, [0.4, 0, 0]],
    ['torus', [0.85, 2.6, 0.15], [0.22, 0.22, 0.6], DK, [Math.PI / 2, 0, 0]],
    // mudguards
    ...[[-1, 1.3], [1, 1.3], [-1, -1.35], [1, -1.35]].map(([sx, z]) => ['half', [sx * 1.16, 0.95, z], [0.34, 0.5, 0.72], Tr, [0, 0, sx * Math.PI / 2]]),
    // bumper + lights at the back
    ['rbox', [0, 0.68, -2.32], [2.3, 0.3, 0.2], '#c8d0d8'],
    ...[-1, 1].map((sx) => ['ball', [sx * 0.85, 0.85, -2.42], [0.13, 0.13, 0.06], '#ff4d4d']),
  ]);
  // the bed hinges at its back edge (z = -2.15, y = 1.0); geometry relative to that hinge
  const H = [0, -1.0, 2.15];
  const bed = merge(
    [
      ['rbox', [0, 1.05, -0.95], [2.3, 0.18, 2.5], DK],
      ['rbox', [-1.08, 1.5, -0.95], [0.16, 0.9, 2.5], (x, y) => (y > 1.75 ? Tr : B)],
      ['rbox', [1.08, 1.5, -0.95], [0.16, 0.9, 2.5], (x, y) => (y > 1.75 ? Tr : B)],
      ['rbox', [0, 1.5, 0.25], [2.3, 0.9, 0.16], B],
      ['rbox', [0, 1.5, -2.15], [2.3, 0.9, 0.16], (x, y) => (y > 1.75 ? Tr : B)],
      ...[-1, 1].map((sx) => ['box', [sx * 1.17, 1.4, -0.95], [0.02, 0.16, 2.3], (x, y, z) => (Math.floor((z + 10) * 2) % 2 ? '#ffffff' : Tr)]),
    ].map(([g, p, ...r]) => [g, [p[0] + H[0], p[1] + H[1], p[2] + H[2]], ...r]),
  );
  const wheel = merge([
    ['wheel', [0, 0, 0], [0.46, 0.56, 0.56], '#2c3038'],
    ['wheel', [0, 0, 0], [0.48, 0.32, 0.32], '#d8dde4'],
    ['wheel', [0, 0, 0], [0.5, 0.12, 0.12], Tr],
    ...[0, 1, 2, 3].map((i) => ['box', [0, Math.cos(i * 1.57) * 0.5, Math.sin(i * 1.57) * 0.5], [0.5, 0.14, 0.14], '#1d2024', [i * 1.57, 0, 0]]),
  ]);
  return { body, bed, wheel };
}

// ── recycling station ─────────────────────────────────
export function stationGeo() {
  const TE = '#2fb6a6',
    TD = '#1f8a80';
  return merge([
    ['rbox', [0, 0.3, 0], [6.4, 0.6, 5.2], '#8a96a6'],
    ['rbox', [0, 2.3, -0.4], [5.6, 3.6, 4.2], (x, y) => (y < 1.2 ? TD : TE)],
    ['rbox', [0, 4.25, -0.4], [5.8, 0.35, 4.4], '#ffffff'],
    // intake hopper on the front (the truck backs up to it)
    ['taper', [0, 3.3, 2.1], [2.1, 1.6, 1.4], '#ffd23f', [Math.PI, 0, 0]],
    ['box', [0, 3.0, 1.78], [2.6, 0.2, 0.2], '#2a2a32'],
    ['cyl', [0, 4.1, 2.1], [2.3, 0.18, 1.6], (x) => (Math.floor((x + 10) * 2) % 2 ? '#ffd23f' : '#2a2a32')],
    // recycle ring on the face
    ['torus', [0, 2.2, 1.72], [0.75, 0.75, 1.2], '#7ad06a'],
    ...[0, 1, 2].map((i) => ['cone', [Math.cos(i * 2.09 + 0.5) * 0.75, 2.2 + Math.sin(i * 2.09 + 0.5) * 0.75, 1.75], [0.25, 0.4, 0.12], '#7ad06a', [0, 0, i * 2.09 + 0.5]]),
    // three sorting chutes on the right, colour coded, each over a bin
    ...['#4ab0ff', '#5cc94a', '#ffb02e'].flatMap((c, i) => [
      ['rbox', [3.3, 1.9 - i * 0.05, -1.6 + i * 1.25], [1.2, 0.35, 0.9], c, [0, 0, -0.45]],
      ['rbox', [4.3, 0.55, -1.6 + i * 1.25], [1.1, 1.0, 1.05], c],
      ['rbox', [4.3, 1.08, -1.6 + i * 1.25], [1.16, 0.12, 1.1], '#ffffff'],
    ]),
    // chimney
    ['cyl', [-1.8, 5.1, -1.5], [0.42, 1.8, 0.42], stripes('#ff6a4a', '#ffffff', 1.6)],
    ['cyl', [-1.8, 6.05, -1.5], [0.52, 0.2, 0.52], '#3a4452'],
    // gear on the left side
    ['cyl', [-2.85, 2.4, -0.4], [0.9, 0.12, 0.9], '#ffd23f', [0, 0, Math.PI / 2]],
    ...Array.from({ length: 8 }, (_, i) => ['box', [-2.88, 2.4 + Math.cos(i * 0.785) * 0.95, -0.4 + Math.sin(i * 0.785) * 0.95], [0.12, 0.3, 0.3], '#ffd23f', [i * 0.785, 0, 0]]),
    ['cyl', [-2.95, 2.4, -0.4], [0.25, 0.1, 0.25], '#3a4452', [0, 0, Math.PI / 2]],
    // windows
    ...[-1.6, 1.6].map((x) => ['rbox', [x, 3.0, 1.72], [0.9, 0.7, 0.08], '#bfe9ff']),
  ]);
}
export function stationLightsGeo() {
  return merge([-1.6, -0.55, 0.55, 1.6].map((x) => ['ball', [x, 4.55, 1.2], [0.22, 0.22, 0.22], 'tint']));
}
export function padGeo() {
  return merge([
    ['disc', [0, 0.02, 0], [4.6, 0.08, 4.6], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 4) % 2 ? '#ffd23f' : '#2a2a32')],
    ['disc', [0, 0.05, 0], [4.0, 0.08, 4.0], '#cfd6de'],
    ...[0, 1, 2].map((i) => ['cone4', [0, 0.08, -1.8 + i * 1.3], [0.8, 0.06, 0.6], '#ffffff', [0, Math.PI / 4, 0]]),
  ]);
}
// a LEGO-like brick: the currency
export function brickGeo() {
  return merge([
    ['rbox', [0, 0, 0], [0.8, 0.45, 0.4], 'tint'],
    ['cyl', [-0.2, 0.28, 0], [0.12, 0.12, 0.12], 'tint'],
    ['cyl', [0.2, 0.28, 0], [0.12, 0.12, 0.12], 'tint'],
  ]);
}

// ── nature ────────────────────────────────────────────
export function palmGeo() {
  const P = [];
  for (let i = 0; i < 7; i++) {
    const y0 = i * 0.95,
      y1 = (i + 1) * 0.95;
    P.push(rod([Math.sin(i * 0.25) * 0.5, y0, 0], [Math.sin((i + 1) * 0.25) * 0.5, y1 + 0.05, 0], 0.26 - i * 0.015, i % 2 ? '#a87a4a' : '#8a6038'));
  }
  const top = [Math.sin(7 * 0.25) * 0.5, 6.7, 0];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    P.push(['lowball', [top[0] + Math.cos(a) * 1.4, top[1] - 0.25, Math.sin(a) * 1.4], [1.6, 0.12, 0.45], 'tint', [0, -a, -0.35]]);
    P.push(['lowball', [top[0] + Math.cos(a) * 2.5, top[1] - 0.85, Math.sin(a) * 2.5], [1.0, 0.1, 0.35], 'tint', [0, -a, -0.75]]);
  }
  for (let i = 0; i < 3; i++) P.push(['ball', [top[0] + Math.cos(i * 2.1) * 0.35, top[1] - 0.4, Math.sin(i * 2.1) * 0.35], [0.26, 0.26, 0.26], '#6a4a2a']);
  return merge(P);
}
export function bushGeo() {
  return merge([
    ['lowball', [0, 0.6, 0], [1.2, 0.9, 1.1], 'tint'],
    ['lowball', [0.8, 0.45, 0.3], [0.8, 0.6, 0.7], 'tint'],
    ['lowball', [-0.7, 0.4, -0.2], [0.75, 0.55, 0.7], 'tint'],
    ['ball', [0.3, 1.2, 0.6], [0.15, 0.15, 0.15], '#ff6a8a'],
    ['ball', [-0.5, 0.9, 0.7], [0.13, 0.13, 0.13], '#ffd23f'],
  ]);
}
export function rockGeo() {
  return merge([
    ['lowball', [0, 0.35, 0], [1.2, 0.8, 1.0], 'tint'],
    ['lowball', [0.7, 0.25, 0.4], [0.6, 0.45, 0.55], 'tint'],
  ]);
}
export function tuftGeo() {
  return merge([0, 1, 2, 3].map((i) => ['cone4', [Math.cos(i * 1.6) * 0.18, 0.35, Math.sin(i * 1.6) * 0.18], [0.12, 0.75, 0.06], 'tint', [Math.sin(i * 1.6) * 0.35, i, -Math.cos(i * 1.6) * 0.35]]));
}
export function flowerGeo() {
  return merge([
    ['cyl', [0, 0.3, 0], [0.04, 0.6, 0.04], '#4fa83a'],
    ...Array.from({ length: 5 }, (_, i) => ['lowball', [Math.cos(i * 1.256) * 0.14, 0.62, Math.sin(i * 1.256) * 0.14], [0.12, 0.04, 0.08], 'tint', [0, -i * 1.256, 0]]),
    ['ball', [0, 0.64, 0], [0.07, 0.05, 0.07], '#ffd23f'],
    ['lowball', [0.12, 0.2, 0], [0.16, 0.03, 0.07], '#5cc94a', [0, 0, -0.4]],
  ]);
}
export function shellGeo() {
  return merge([
    ['half', [0, 0, 0], [0.22, 0.12, 0.18], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 3) % 2 ? '#ffd8c0' : '#ffb8a0')],
    ['ball', [0, 0, -0.16], [0.08, 0.05, 0.05], '#ffc8b0'],
  ]);
}
export function mangroveGeo() {
  const P = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    P.push(rod([Math.cos(a) * 1.6, 0, Math.sin(a) * 1.6], [Math.cos(a) * 0.5, 1.6, Math.sin(a) * 0.5], 0.11, '#7a5a3a'));
  }
  P.push(rod([0, 1.4, 0], [0.2, 3.4, 0], 0.22, '#7a5a3a'));
  P.push(['lowball', [0, 4.0, 0], [2.4, 1.3, 2.2], 'tint'], ['lowball', [1.2, 3.6, 0.6], [1.4, 0.9, 1.2], 'tint'], ['lowball', [-1.1, 3.7, -0.5], [1.3, 0.9, 1.2], 'tint']);
  return merge(P);
}
export function houseGeo(wall, roof) {
  return merge([
    ['rbox', [0, 1.3, 0], [4, 2.6, 3.4], wall],
    ['tri', [0, 3.25, 0], [2.6, 4.6, 1.5], (x, y) => (Math.floor(y * 4) % 2 ? roof : '#ffffff'), [Math.PI / 2, 0, Math.PI / 2]],
    ['rbox', [0, 1.0, 1.72], [0.9, 1.6, 0.1], '#8a5a30'],
    ['ball', [0.3, 1.0, 1.8], [0.07, 0.07, 0.05], '#ffd23f'],
    ...[-1.3, 1.3].flatMap((x) => [
      ['rbox', [x, 1.6, 1.71], [0.8, 0.7, 0.08], '#bfe9ff'],
      ['box', [x, 1.6, 1.76], [0.9, 0.08, 0.04], '#ffffff'],
      ['box', [x, 1.22, 1.78], [0.95, 0.1, 0.16], '#ffffff'],
    ]),
    ['cyl', [1.2, 3.9, -0.6], [0.22, 1.0, 0.22], '#c86a4a'],
  ]);
}
export function fishBoatGeo(c) {
  return merge([
    ['half', [0, 0.5, 0], [1.1, 0.55, 2.6], (x, y) => (y < 0.25 ? c : '#ffffff'), [Math.PI, 0, 0]],
    ['box', [0, 0.52, 0], [2.0, 0.08, 4.6], '#b87a42'],
    ['cyl', [0, 1.8, -0.4], [0.06, 2.6, 0.06], '#8a5a30'],
    ['tri', [0.5, 2.0, -0.4], [0.8, 0.05, 1.0], '#ffffff', [0, 0, Math.PI / 2]],
  ]);
}

// ── resort builds (each its own model) ────────────────
export function buildGeo(kind) {
  const W = '#c98f55',
    WD = '#8a5a30',
    TH = '#e8c070';
  switch (kind) {
    case 'bungalow':
      return merge([
        ...[[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]].map(([x, z]) => ['cyl', [x, 0.4, z], [0.18, 0.8, 0.18], WD]),
        ['rbox', [0, 0.85, 0.3], [4.0, 0.2, 3.8], (x, y, z) => (Math.floor((x + 10) * 2) % 2 ? W : '#b87a42')],
        ['rbox', [0, 2.0, -0.2], [3.2, 2.1, 2.6], '#fff3dc'],
        ['cone4', [0, 3.9, -0.2], [3.4, 1.9, 3.0], (x, y) => (Math.floor(y * 5) % 2 ? TH : '#d8a850'), [0, Math.PI / 4, 0]],
        ['rbox', [0, 1.75, 1.12], [0.85, 1.6, 0.1], '#4ab0ff'],
        ...[-1.1, 1.1].flatMap((x) => [['rbox', [x, 2.2, 1.11], [0.7, 0.6, 0.08], '#bfe9ff'], ['box', [x, 1.85, 1.17], [0.85, 0.08, 0.14], '#ffffff']]),
        ['box', [0, 1.3, 2.15], [4.0, 0.1, 0.1], WD],
        ...[-1.9, -1, 1, 1.9].map((x) => ['box', [x, 1.1, 2.15], [0.08, 0.5, 0.08], WD]),
        ['ball', [1.7, 1.2, 1.7], [0.35, 0.35, 0.35], '#ff7a6a'],
      ]);
    case 'umbrella':
      return merge([
        ['cyl', [0, 1.3, 0], [0.07, 2.6, 0.07], '#ffffff'],
        ['cone24', [0, 2.75, 0], [1.9, 0.7, 1.9], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 2.5) % 2 ? '#ff6a8a' : '#ffffff')],
        ...[-1, 1].flatMap((sx) => [
          ['rbox', [sx * 1.0, 0.35, 0.8], [0.8, 0.08, 1.7], stripes('#4ab0ff', '#ffffff', 3, 2), [-0.15, 0, 0]],
          ['rbox', [sx * 1.0, 0.65, 0.05], [0.8, 0.08, 0.6], '#4ab0ff', [0.9, 0, 0]],
        ]),
        ['rbox', [0, 0.04, 2.1], [1.2, 0.04, 1.8], stripes('#ffd23f', '#ff8a3d', 3, 0)],
      ]);
    case 'bar':
      return merge([
        ...[[-2, -1.3], [2, -1.3], [-2, 1.3], [2, 1.3]].map(([x, z]) => ['cyl', [x, 1.4, z], [0.14, 2.8, 0.14], WD]),
        ['cone4', [0, 3.4, 0], [3.6, 1.3, 2.6], (x, y) => (Math.floor(y * 5) % 2 ? TH : '#d8a850'), [0, Math.PI / 4, 0]],
        ['rbox', [0, 0.6, 0.6], [3.6, 1.2, 0.7], stripes('#ff8a3d', '#ffd23f', 2, 0)],
        ['rbox', [0, 1.25, 0.6], [3.8, 0.12, 0.9], W],
        ...[-1.2, 0, 1.2].flatMap((x) => [['cyl', [x, 0.4, 1.6], [0.22, 0.08, 0.22], '#ff6a8a'], ['cyl', [x, 0.2, 1.6], [0.05, 0.4, 0.05], '#ffffff']]),
        ...[-0.8, 0.5].flatMap((x) => [['ball', [x, 1.45, 0.6], [0.18, 0.2, 0.18], '#7a4a2a'], ['cyl', [x + 0.08, 1.7, 0.6], [0.02, 0.3, 0.02], '#ff5a9a', [0, 0, 0.4]]]),
        ['rbox', [0, 2.5, 1.4], [1.6, 0.5, 0.08], '#ffffff'],
        ['ball', [0, 2.5, 1.46], [0.18, 0.18, 0.05], '#7a4a2a'],
      ]);
    case 'slide':
      return merge([
        ...[[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]].map(([x, z]) => ['cyl', [x - 1.8, 1.6, z], [0.12, 3.2, 0.12], '#ffffff']),
        ['rbox', [-1.8, 3.2, 0], [2.0, 0.18, 2.0], '#ffd23f'],
        ['cone4', [-1.8, 4.2, 0], [1.6, 1.0, 1.6], stripes('#ff6a8a', '#ffffff', 3), [0, Math.PI / 4, 0]],
        ...Array.from({ length: 8 }, (_, i) => {
          const u = i / 7;
          return ['rbox', [-0.6 + u * 3.6, 3.0 - u * 2.75 + Math.sin(u * 3) * 0.2, Math.sin(u * 4.5) * 0.9], [0.9, 0.16, 1.0], i % 2 ? '#4ab0ff' : '#5cc0ff', [0, -Math.cos(u * 4.5) * 0.6, -0.5]];
        }),
        ['disc', [3.6, 0.1, 0], [2.0, 0.2, 2.0], '#5ad0f0'],
        ['torus', [3.6, 0.15, 0], [2.0, 2.0, 0.8], '#ffffff', [Math.PI / 2, 0, 0]],
        ...Array.from({ length: 5 }, (_, i) => ['box', [-2.8, 0.4 + i * 0.6, 0], [0.08, 0.08, 1.2], '#ffd23f']),
      ]);
    case 'swing':
      return merge([
        ...[-1, 1].flatMap((sx) => [rod([sx * 1.6, 0, -0.9], [sx * 1.6, 2.8, 0], 0.1, '#ff6a4a'), rod([sx * 1.6, 0, 0.9], [sx * 1.6, 2.8, 0], 0.1, '#ff6a4a')]),
        ['cyl', [0, 2.8, 0], [0.11, 3.4, 0.11], '#ffd23f', [0, 0, Math.PI / 2]],
        ...[-0.7, 0.7].flatMap((x) => [['box', [x - 0.25, 1.85, 0], [0.03, 1.9, 0.03], '#ffffff'], ['box', [x + 0.25, 1.85, 0], [0.03, 1.9, 0.03], '#ffffff'], ['rbox', [x, 0.88, 0], [0.7, 0.1, 0.4], x < 0 ? '#4ab0ff' : '#5cc94a']]),
      ]);
    case 'balloon':
      return merge([
        ['disc', [0, 0.2, 0], [2.6, 0.4, 2.6], W],
        ['torus', [0, 0.4, 0], [2.6, 2.6, 0.4], WD, [Math.PI / 2, 0, 0]],
        ['rbox', [0, 1.0, 0], [1.3, 0.9, 1.3], '#c98f55'],
        ['box', [0, 1.45, 0], [1.4, 0.1, 1.4], WD],
        ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => rod([x * 0.6, 1.4, z * 0.6], [x * 1.4, 3.4, z * 1.4], 0.03, '#ffffff')),
        ['ball', [0, 5.6, 0], [2.8, 3.0, 2.8], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 2.5) % 2 ? '#ff6a4a' : '#ffd23f')],
        ['cone24', [0, 3.0, 0], [1.4, 1.2, 1.4], '#ff6a4a', [Math.PI, 0, 0]],
        ...[-1, 1].map((sx) => ['cyl', [sx * 2.6, 1.0, 0], [0.12, 2, 0.12], WD]),
      ]);
    case 'pier':
      return merge([
        ['box', [0, 1.0, 4], [2.6, 0.18, 10], (x, y, z) => (Math.floor((z + 20) * 2) % 2 ? W : '#b87a42')],
        ...Array.from({ length: 6 }, (_, i) => [-1, 1].map((sx) => ['cyl', [sx * 1.3, 0.2, -0.5 + i * 1.9], [0.15, 2.0, 0.15], WD])).flat(),
        ...[-1, 1].map((sx) => ['box', [sx * 1.3, 1.6, 4], [0.08, 0.08, 10], '#ffffff']),
        ['cyl', [0.9, 1.9, 8.6], [0.05, 1.6, 0.05], '#ffffff'],
        ['box', [0.9, 2.6, 8.9], [0.04, 0.5, 0.6], '#ff6a4a'],
        ['torus', [-1.3, 1.5, 6], [0.35, 0.35, 0.8], stripes('#ff4d4d', '#ffffff', 5, 2), [0, Math.PI / 2, 0]],
      ]);
    case 'kayak':
      return merge([
        ...[[-0.9, '#ff8a3d'], [0.9, '#4ab0ff']].flatMap(([x, c]) => [
          ['ball', [x, 0.25, 0], [0.45, 0.25, 2.0], c],
          ['ball', [x, 0.42, 0], [0.28, 0.08, 0.5], '#2a2a32'],
        ]),
        ['cyl', [0, 0.6, 0.4], [0.04, 2.6, 0.04], '#ffd23f', [0, 0, Math.PI / 2 - 0.2]],
        ['lowball', [-1.25, 0.7, 0.4], [0.3, 0.05, 0.15], '#ffd23f', [0, 0, -0.2]],
        ['lowball', [1.25, 0.5, 0.4], [0.3, 0.05, 0.15], '#ffd23f', [0, 0, -0.2]],
      ]);
    case 'lighthouse':
      return merge([
        ['cyl', [0, 0.4, 0], [2.4, 0.8, 2.4], '#c8ccd2'],
        ['taper', [0, 5.0, 0], [1.6, 8.6, 1.6], (x, y) => (Math.floor(y / 1.6) % 2 ? '#ff4d4d' : '#ffffff')],
        ['cyl', [0, 9.4, 0], [1.6, 0.25, 1.6], '#3a4452'],
        ['cyl', [0, 10.2, 0], [0.9, 1.3, 0.9], '#fff3a0'],
        ['cone', [0, 11.3, 0], [1.2, 1.0, 1.2], '#ff4d4d'],
        ['ball', [0, 11.9, 0], [0.2, 0.2, 0.2], '#ffd23f'],
        ['torus', [0, 9.55, 0], [1.6, 1.6, 0.5], '#ffffff', [Math.PI / 2, 0, 0]],
        ['rbox', [0, 1.6, 1.5], [0.9, 1.6, 0.2], '#4a9be0'],
      ]);
    case 'wheel':
      return merge([
        ...[-1, 1].flatMap((sx) => [rod([sx * 0.9, 0, -2.8], [sx * 0.9, 6.5, 0], 0.18, '#ffffff'), rod([sx * 0.9, 0, 2.8], [sx * 0.9, 6.5, 0], 0.18, '#ffffff')]),
        ['rbox', [0, 0.5, 0], [3.4, 1.0, 2.0], '#ff6a8a'],
        ['rbox', [0, 1.2, 1.1], [1.0, 0.8, 0.1], '#ffd23f'],
      ]);
  }
  return merge([['rbox', [0, 1, 0], [2, 2, 2], '#ffffff']]);
}
export function wheelRingGeo() {
  const P = [['torus', [0, 0, 0], [5.4, 5.4, 1.2], '#ffd23f', [0, Math.PI / 2, 0]], ['cyl', [0, 0, 0], [0.5, 2.2, 0.5], '#ffffff', [0, 0, Math.PI / 2]]];
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    P.push(['box', [0, Math.cos(a) * 2.7, Math.sin(a) * 2.7], [0.12, 5.4, 0.12], '#ffffff', [a, 0, 0]]);
  }
  return merge(P);
}
export function gondolaGeo() {
  return merge([
    ['rbox', [0, -0.7, 0], [1.1, 0.9, 1.0], 'tint'],
    ['cone4', [0, 0.05, 0], [0.8, 0.4, 0.7], '#ffffff', [0, Math.PI / 4, 0]],
    ['box', [0, -0.25, 0], [0.04, 0.5, 0.04], '#ffffff'],
  ]);
}
export function bridgeGeo(len) {
  const P = [['box', [0, 0.9, 0], [8, 0.25, len], (x, y, z) => (Math.floor((z + 100) * 1.4) % 2 ? '#c98f55' : '#b87a42')]];
  for (let z = -len / 2; z <= len / 2; z += 4) {
    for (const sx of [-1, 1]) {
      P.push(['cyl', [sx * 4, -0.6, z], [0.28, 3.4, 0.28], '#8a5a30']);
      P.push(['cyl', [sx * 4, 1.5, z], [0.12, 1.2, 0.12], '#ffffff']);
    }
  }
  for (const sx of [-1, 1]) P.push(['box', [sx * 4, 2.05, 0], [0.14, 0.14, len], '#ff6a4a']);
  return merge(P);
}

// ── critters & people ─────────────────────────────────
export function critterGeo(k) {
  switch (k) {
    case 'crab':
      return merge([
        ['ball', [0, 0.28, 0], [0.45, 0.22, 0.35], '#ff5a3a'],
        ...eyes(0.12, 0.62, 0.15, 0.08),
        ...[-1, 1].flatMap((sx) => [
          ['cyl', [sx * 0.12, 0.48, 0.15], [0.03, 0.25, 0.03], '#ff5a3a'],
          ['ball', [sx * 0.55, 0.32, 0.3], [0.18, 0.14, 0.12], '#ff5a3a', [0, sx * 0.5, 0]],
          ['cone', [sx * 0.62, 0.35, 0.44], [0.08, 0.18, 0.06], '#ff8a6a', [Math.PI / 2, 0, sx * 0.4]],
          ...[0, 1, 2].map((i) => ['box', [sx * 0.42, 0.14, -0.15 + i * 0.15], [0.35, 0.05, 0.05], '#e04a2a', [0, 0, sx * -0.5]]),
        ]),
      ]);
    case 'turtle':
      return merge([
        ['half', [0, 0.12, 0], [0.7, 0.5, 0.85], (x, y, z) => (Math.abs(Math.sin(x * 6) * Math.sin(z * 6)) > 0.5 ? '#3f8a4a' : '#5cb85a')],
        ['ball', [0, 0.15, 0], [0.72, 0.12, 0.88], '#e8d8a0'],
        ['ball', [0, 0.32, 0.95], [0.26, 0.22, 0.28], '#8fd06a'],
        ...eyes(0.12, 0.4, 1.12, 0.07),
        ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => ['ball', [sx * 0.65, 0.12, sz * 0.5], [0.3, 0.07, 0.16], '#8fd06a', [0, sx * sz * 0.5, 0]]),
      ]);
    case 'gull':
      return merge(raise(bird('#ffffff', '#c8d0d8', '#ffb02e', 1.1), 0.5));
    case 'parrot':
      return merge(raise(bird('#ff4d4d', '#4ab0ff', '#ffd23f', 0.9), 0.5));
    case 'dog':
      return merge([
        ['ball', [0, 0.55, 0], [0.38, 0.34, 0.6], '#e8b878'],
        ['ball', [0, 0.85, 0.55], [0.32, 0.3, 0.3], '#e8b878'],
        ['ball', [0, 0.78, 0.82], [0.15, 0.12, 0.12], '#ffffff'],
        ['ball', [0, 0.82, 0.93], [0.07, 0.06, 0.05], '#2a2a32'],
        ...eyes(0.13, 0.95, 0.8, 0.07),
        ...[-1, 1].map((sx) => ['ball', [sx * 0.28, 0.98, 0.45], [0.1, 0.22, 0.12], '#a8784a', [0, 0, sx * 0.4]]),
        ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => ['cyl', [sx * 0.2, 0.2, sz * 0.35], [0.09, 0.4, 0.09], '#e8b878']),
        ['cyl', [0, 0.75, -0.62], [0.06, 0.4, 0.06], '#e8b878', [-0.8, 0, 0]],
        ['torus', [0, 0.68, 0.45], [0.24, 0.24, 0.5], '#ff4d4d', [Math.PI / 2 - 0.3, 0, 0]],
      ]);
  }
  return merge([['ball', [0, 0.3, 0], [0.3, 0.3, 0.3], '#ffffff']]);
}
export function touristGeo() {
  // chibi holiday maker: tinted shirt, shorts, straw hat
  return merge([
    ['cyl', [-0.12, 0.22, 0], [0.08, 0.44, 0.08], '#ffd8b8'],
    ['cyl', [0.12, 0.22, 0], [0.08, 0.44, 0.08], '#ffd8b8'],
    ['rbox', [0, 0.52, 0], [0.48, 0.28, 0.32], '#4a6ad0'],
    ['rbox', [0, 0.86, 0], [0.5, 0.48, 0.34], 'tint'],
    ['ball', [0, 1.35, 0.02], [0.34, 0.32, 0.32], '#ffd8b8'],
    ...eyes(0.11, 1.37, 0.28, 0.06),
    ['cyl', [0, 1.6, 0], [0.5, 0.04, 0.5], '#f0d080'],
    ['cyl', [0, 1.7, 0], [0.28, 0.2, 0.28], '#f0d080'],
    ['cyl', [0, 1.64, 0], [0.29, 0.05, 0.29], '#ff6a4a'],
    ['cyl', [-0.32, 0.8, 0], [0.07, 0.4, 0.07], '#ffd8b8', [0, 0, 0.3]],
    ['cyl', [0.32, 0.8, 0], [0.07, 0.4, 0.07], '#ffd8b8', [0, 0, -0.3]],
  ]);
}
