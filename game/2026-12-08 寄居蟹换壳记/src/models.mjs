// Hermit Crab models: one merged geometry per thing, vertex colours, +z forward.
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

// ── bugs: a handful of body plans, coloured per species (TINT) ──

// ── crab (body width 1, front +z, feet on y = 0) ─────────
const SHELLC = '#ff6a3d',
  SHELLL = '#ff8a55',
  CREAM = '#ffe0c8';
export const CRAB = {
  body: () => [
    ['rbox', [0, 0.27, 0.12], [0.6, 0.24, 0.46], SHELLC],
    ['rbox', [0, 0.36, 0.18], [0.48, 0.1, 0.32], SHELLL],
    ['ball', [0, 0.19, 0.24], [0.24, 0.07, 0.18], CREAM],
    ['cyl', [-0.1, 0.46, 0.3], [0.035, 0.24, 0.035], SHELLL, [0.2, 0, 0.12]],
    ['cyl', [0.1, 0.46, 0.3], [0.035, 0.24, 0.035], SHELLL, [0.2, 0, -0.12]],
    ...eyes(0.13, 0.6, 0.33, 0.085),
    ['cyl', [-0.06, 0.44, 0.56], [0.012, 0.48, 0.012], '#ffb08a', [1.05, 0, 0.4]],
    ['cyl', [0.06, 0.44, 0.56], [0.012, 0.48, 0.012], '#ffb08a', [1.05, 0, -0.4]],
    ['ball', [-0.2, 0.36, 0.28], [0.03, 0.03, 0.03], CREAM],
    ['ball', [0.2, 0.36, 0.28], [0.03, 0.03, 0.03], CREAM],
  ],
  claw: (k = 1) => [
    ['cyl', [0, 0, 0.09 * k], [0.06 * k, 0.2 * k, 0.06 * k], SHELLC, [Math.PI / 2, 0, 0]],
    ['ball', [0, 0.02 * k, 0.24 * k], [0.14 * k, 0.12 * k, 0.17 * k], '#ff5a2d'],
    ['ball', [0.035 * k, 0.04 * k, 0.39 * k], [0.07 * k, 0.065 * k, 0.12 * k], CREAM],
    ['ball', [-0.045 * k, -0.01 * k, 0.37 * k], [0.05 * k, 0.05 * k, 0.1 * k], CREAM],
    ['ball', [0.05 * k, 0.1 * k, 0.22 * k], [0.03 * k, 0.03 * k, 0.03 * k], CREAM],
    ['ball', [-0.04 * k, 0.11 * k, 0.26 * k], [0.025 * k, 0.025 * k, 0.025 * k], CREAM],
  ],
  // pivot at the body's side; reaches out (+x) and down to the ground (y = -0.2)
  leg: () => [
    ['cyl', [0.12, 0.045, 0], [0.038, 0.27, 0.038], SHELLC, [0, 0, -1.21]],
    ['ball', [0.24, 0.09, 0], [0.045, 0.045, 0.045], SHELLL],
    ['cyl', [0.285, -0.055, 0], [0.032, 0.31, 0.032], SHELLL, [0, 0, 0.3]],
    ['ball', [0.33, -0.2, 0], [0.03, 0.025, 0.03], CREAM],
  ],
  belly: () => [
    ['hball', [0, 0.25, -0.16], [0.25, 0.2, 0.26], '#ffb4a2'],
    ['hball', [0.04, 0.29, -0.37], [0.21, 0.19, 0.22], '#ffc6b6'],
    ['hball', [0.1, 0.34, -0.53], [0.16, 0.15, 0.16], '#ffb4a2'],
    ['hball', [0.15, 0.4, -0.63], [0.1, 0.1, 0.1], '#ffc6b6'],
  ],
};

// ── shells (opening at z ≈ 0 facing +z, body toward -z; fits a crab of width 1) ──
// A real coiled shell: a tapering tube wound round a cone, oriented so the opening
// faces forward (+z) and the spire points up and back. Vertex colours carry the bands.
function spiralGeo({ c1, c2, lip = '#ffe2d2', inner = '#ffd0c0', turns = 4, len = 1.0, R0 = 0.26, rho0 = 0.34, k = 2.6, bands = 3, knobs = 0, gloss = 0, dots = 0 }) {
  const NT = 150,
    NR = 24;
  const C1 = new T.Color(c1),
    C2 = new T.Color(c2),
    CL = new T.Color(lip),
    CI = new T.Color(inner),
    tmp = new T.Color();
  const ek = (t) => Math.exp(-k * t);
  const center = (t) => {
    const R = R0 * ek(t),
      ph = turns * TAU * t;
    return new T.Vector3(R * Math.cos(ph), R * Math.sin(ph), (len * (1 - ek(t))) / (1 - ek(1)));
  };
  const pos = [],
    col = [],
    idx = [];
  const tan0 = center(0.002).sub(center(0)).normalize();
  for (let i = 0; i <= NT; i++) {
    const t = (i / NT) * 0.985;
    const c = center(t),
      tg = center(t + 0.002).sub(c).normalize();
    const rad = new T.Vector3(c.x, c.y, 0);
    if (rad.lengthSq() < 1e-8) rad.set(1, 0, 0);
    rad.normalize();
    const n = rad.clone().addScaledVector(tg, -rad.dot(tg)).normalize(),
      b = new T.Vector3().crossVectors(tg, n);
    const rho0t = rho0 * ek(t) * (i < 3 ? 1.1 : 1);
    for (let j = 0; j <= NR; j++) {
      const th = (j / NR) * TAU;
      const ct = Math.cos(th),
        st = Math.sin(th);
      const knob = knobs ? 1 + knobs * Math.pow(Math.max(0, ct), 12) * Math.pow(Math.max(0, Math.sin(t * turns * TAU * 3.5)), 3) : 1;
      const r = rho0t * knob;
      pos.push(c.x + (n.x * ct + b.x * st) * r, c.y + (n.y * ct + b.y * st) * r, c.z + (n.z * ct + b.z * st) * r);
      // spiral bands (optionally broken into dots), fine growth lines, a darker suture
      const sb = Math.sin(th * bands + 0.6);
      let f = sb > 0.45 ? 1 : sb > 0.3 ? (sb - 0.3) / 0.15 : 0;
      if (dots) f *= Math.sin(t * turns * TAU * dots) > 0.1 ? 1 : 0;
      tmp.copy(C1).lerp(C2, f);
      const growth = Math.sin(t * turns * TAU * 9);
      const suture = Math.pow(Math.max(0, -ct), 10);
      tmp.multiplyScalar((1 + growth * 0.04 + gloss * Math.pow(Math.max(0, ct), 8) * 0.25) * (1 - suture * 0.35));
      if (i < 3) tmp.copy(CL);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < NT; i++)
    for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j,
        b2 = a + NR + 1;
      idx.push(a, a + 1, b2, a + 1, b2 + 1, b2);
    }
  // the opening: a pearly cap just inside the lip
  const c0 = center(0.012),
    capC = pos.length / 3;
  pos.push(c0.x, c0.y, c0.z);
  col.push(CI.r * 0.75, CI.g * 0.75, CI.b * 0.75);
  {
    const tg = tan0,
      rad = new T.Vector3(c0.x, c0.y, 0).normalize();
    const n = rad.clone().addScaledVector(tg, -rad.dot(tg)).normalize(),
      b = new T.Vector3().crossVectors(tg, n);
    for (let j = 0; j <= NR; j++) {
      const th = (j / NR) * TAU,
        r = rho0 * 0.98;
      pos.push(c0.x + (n.x * Math.cos(th) + b.x * Math.sin(th)) * r, c0.y + (n.y * Math.cos(th) + b.y * Math.sin(th)) * r, c0.z + (n.z * Math.cos(th) + b.z * Math.sin(th)) * r);
      col.push(CI.r, CI.g, CI.b);
      if (j < NR) idx.push(capC, capC + 1 + j + 1, capC + 1 + j);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // orient: opening (-tangent at the start) → forward and a bit down; spire axis (+z) → up and back
  const nAp = tan0.clone().negate();
  const ax = new T.Vector3(0, 0, 1).addScaledVector(nAp, -nAp.z).normalize();
  const nT = new T.Vector3(0, -0.2, 1).normalize();
  const axT = new T.Vector3(0, 0.8, -0.6).addScaledVector(nT, -new T.Vector3(0, 0.8, -0.6).dot(nT)).normalize();
  const src = new T.Matrix4().makeBasis(nAp, ax, new T.Vector3().crossVectors(nAp, ax));
  const dst = new T.Matrix4().makeBasis(nT, axT, new T.Vector3().crossVectors(nT, axT));
  const m = dst.multiply(src.transpose());
  g.applyMatrix4(m);
  const ap = center(0).applyMatrix4(m);
  g.translate(-ap.x, rho0 * 0.95 - ap.y, -ap.z - 0.05);
  g.computeBoundingBox();
  g.translate(-(g.boundingBox.min.x + g.boundingBox.max.x) / 2 * 0.7, 0, 0);
  g.computeVertexNormals();
  return g;
}
function spiral(o) {
  return [[spiralGeo(o), [0, 0, 0], [1, 1, 1], 'vc'], ['torus', [0, o.rho0 ? o.rho0 * 0.95 : 0.38, -0.02], [(o.rho0 || 0.4) * 0.92, (o.rho0 || 0.4) * 0.92, (o.rho0 || 0.4) * 1.1], o.lip || '#ffe2d2', [-0.2, 0, 0]]];
}
const tube = (r0, len, c, y = 0.5) => ['taper', [0, y, -len / 2], [r0, len, r0], c, [-Math.PI / 2, 0, 0]];
const ring = (r, z, y, c, t = 1) => ['torus', [0, y, z], [r, r, r * t], c];
export const SHELL_PARTS = {
  periwinkle: () => spiral({ c1: '#eadcc2', c2: '#9a6a48', lip: '#fff4e2', inner: '#f4e2cc', turns: 3.6, len: 0.85, R0: 0.24, rho0: 0.37, k: 2.7, bands: 5 }),
  bottlecap: () => [
    ['cyl', [0, 0.52, -0.3], [0.56, 0.62, 0.56], '#e2453a', [Math.PI / 2, 0, 0]],
    ['disc', [0, 0.52, -0.62], [0.5, 0.03, 0.5], '#f6f6f6', [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * TAU;
      return ['box', [Math.cos(a) * 0.57, 0.52 + Math.sin(a) * 0.57, -0.3], [0.06, 0.06, 0.6], '#c7362c', [0, 0, a]];
    }),
  ],
  pearl: () => [
    ['half', [0, 0.18, -0.4], [0.62, 0.42, 0.55], '#ffd9ea', [0, 0, 0]],
    ['half', [0, 0.2, -0.45], [0.6, 0.52, 0.55], '#ffeaf3', [-1.0, 0, 0]],
    ['hball', [0, 0.36, -0.2], [0.2, 0.2, 0.2], '#fffaf0'],
    ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => ['box', [x, 0.62, -0.62], [0.05, 0.03, 0.4], '#f7b7d0', [-1.0, 0, x * 0.6]]),
  ],
  walnut: () => [
    ['hball', [0, 0.48, -0.45], [0.58, 0.48, 0.62], '#b07c44'],
    ['torus', [0, 0.48, -0.45], [0.6, 0.5, 0.55], '#8e5f2f', [0, Math.PI / 2, 0]],
    ...Array.from({ length: 8 }, (_, i) => ['ball', [Math.sin(i * 2.1) * 0.35, 0.65 + Math.cos(i * 1.7) * 0.2, -0.3 - i * 0.07], [0.12, 0.05, 0.1], '#966334']),
    ['disc', [0, 0.45, 0.12], [0.38, 0.02, 0.32], '#5a3a1e', [Math.PI / 2, 0, 0]],
  ],
  thimble: () => [
    tube(0.55, 1.0, '#c8ccd6'),
    ring(0.56, -0.02, 0.5, '#e0e4ec'),
    ...Array.from({ length: 24 }, (_, i) => {
      const a = (i / 8) * TAU,
        z = -0.25 - Math.floor(i / 8) * 0.25,
        r = 0.52 - Math.floor(i / 8) * 0.05;
      return ['ball', [Math.cos(a) * r, 0.5 + Math.sin(a) * r, z], [0.05, 0.05, 0.05], '#9aa0ae'];
    }),
    ['disc', [0, 0.5, -1.0], [0.38, 0.04, 0.38], '#b0b5c2', [Math.PI / 2, 0, 0]],
  ],
  snail: () => spiral({ c1: '#d9b48a', c2: '#8a5a34', lip: '#f6e2c4', inner: '#f2d8b8', turns: 7, len: 1.35, R0: 0.16, rho0: 0.27, k: 2.2, bands: 1 }),
  can: () => [
    ['cyl', [0, 0.42, -0.55], [0.42, 1.1, 0.42], (x, y, z) => (Math.sin(z * 9 + Math.atan2(y - 0.42, x) * 2) > 0.55 ? '#ffffff' : '#e23a3a'), [Math.PI / 2, 0, 0]],
    ring(0.4, 0.0, 0.42, '#c9ccd2', 0.7),
    ring(0.4, -1.1, 0.42, '#c9ccd2', 0.7),
    ['disc', [0, 0.42, -1.1], [0.38, 0.03, 0.38], '#c9ccd2', [Math.PI / 2, 0, 0]],
  ],
  lego: () => [
    ['rbox', [0, 0.42, -0.48], [1.05, 0.72, 1.0], '#ffd23f'],
    ...[
      [-0.25, -0.24],
      [0.25, -0.24],
      [-0.25, -0.72],
      [0.25, -0.72],
    ].map(([x, z]) => ['cyl', [x, 0.86, z], [0.17, 0.16, 0.17], '#ffd23f']),
    ['box', [0, 0.38, 0.03], [0.8, 0.5, 0.02], '#6b5410'],
  ],
  duck: () => [
    ['hball', [0, 0.45, -0.45], [0.56, 0.42, 0.66], '#ffd23f'],
    ['hball', [0, 0.92, -0.18], [0.3, 0.3, 0.3], '#ffd23f'],
    ['ball', [0, 0.86, 0.14], [0.17, 0.07, 0.17], '#ff8a2a'],
    ...eyes(0.13, 1.0, 0.02, 0.07),
    ['ball', [0, 0.7, -1.0], [0.22, 0.2, 0.2], '#ffc61f'],
    ['ball', [0.5, 0.55, -0.45], [0.1, 0.24, 0.42], '#ffc61f'],
    ['ball', [-0.5, 0.55, -0.45], [0.1, 0.24, 0.42], '#ffc61f'],
  ],
  yogurt: () => [tube(0.55, 1.0, (x, y, z) => (z > -0.45 && z < -0.25 ? '#ff8fb0' : '#fafafa')), ring(0.56, -0.02, 0.5, '#ffffff'), ['disc', [0, 0.5, -1.0], [0.4, 0.03, 0.4], '#c9d3de', [Math.PI / 2, 0, 0]]],
  teacup: () => [
    ['half', [0, 0.5, -0.1], [0.55, 0.8, 0.55], (x, y, z) => (z > -0.12 ? '#3d7bff' : '#ffffff'), [-Math.PI / 2, 0, 0]],
    ring(0.55, -0.05, 0.5, '#3d7bff', 0.6),
    ['torus', [0, 1.02, -0.4], [0.2, 0.2, 0.2], '#ffffff', [Math.PI / 2, 0, 0]],
    ['disc', [0, 0.5, -0.88], [0.3, 0.05, 0.3], '#ffffff', [Math.PI / 2, 0, 0]],
  ],
  tennis: () => [
    ['hball', [0, 0.55, -0.48], [0.56, 0.56, 0.56], '#d7f04a'],
    ['torus', [0.18, 0.55, -0.48], [0.5, 0.5, 0.5], '#ffffff', [0, Math.PI / 2 + 0.4, 0]],
    ['torus', [-0.18, 0.55, -0.48], [0.5, 0.5, 0.5], '#ffffff', [0, Math.PI / 2 - 0.4, 0]],
  ],
  coconut: () => [
    ['hball', [0, 0.52, -0.5], [0.58, 0.52, 0.62], '#7a4e2c'],
    ring(0.5, 0.06, 0.52, '#fff8ea', 0.8),
    ...Array.from({ length: 10 }, (_, i) => ['box', [Math.sin(i * 1.3) * 0.4, 0.55 + Math.cos(i * 2.1) * 0.35, -0.3 - (i % 4) * 0.2], [0.02, 0.14, 0.02], '#9b6a40', [i, i * 0.5, 0]]),
    ...[-0.12, 0.12, 0].map((x, i) => ['ball', [x, 0.6 + (i === 2 ? -0.18 : 0), -1.1], [0.06, 0.06, 0.04], '#3f2614']),
  ],
  toycar: () => [
    ['rbox', [0, 0.38, -0.45], [0.95, 0.42, 1.25], '#ff4f5e'],
    ['rbox', [0, 0.75, -0.55], [0.8, 0.38, 0.7], '#ff4f5e'],
    ['box', [0, 0.76, -0.19], [0.7, 0.28, 0.02], '#9fe2ff', [-0.2, 0, 0]],
    ['box', [0.41, 0.76, -0.55], [0.02, 0.26, 0.55], '#9fe2ff'],
    ['box', [-0.41, 0.76, -0.55], [0.02, 0.26, 0.55], '#9fe2ff'],
    ...[
      [0.48, -0.05],
      [-0.48, -0.05],
      [0.48, -0.85],
      [-0.48, -0.85],
    ].map(([x, z]) => ['wheel', [x, 0.2, z], [0.12, 0.2, 0.2], '#2b2b33']),
    ['ball', [0.3, 0.42, 0.17], [0.09, 0.09, 0.04], '#fff6b0'],
    ['ball', [-0.3, 0.42, 0.17], [0.09, 0.09, 0.04], '#fff6b0'],
  ],
  conch: () => spiral({ c1: '#fbeede', c2: '#e8a982', lip: '#ff9fb0', inner: '#ffc2cc', turns: 4.5, len: 1.05, R0: 0.27, rho0: 0.38, k: 2.8, bands: 2, knobs: 0.45, gloss: 1 }),
  bucket: () => [tube(0.6, 0.95, '#3d9bff'), ring(0.6, -0.02, 0.5, '#2f7fe0', 0.8), ['torus', [0, 0.5, -0.3], [0.62, 0.62, 0.62], '#ffd23f', [0, Math.PI / 2, 0]], ['disc', [0, 0.5, -0.95], [0.44, 0.04, 0.44], '#2f7fe0', [Math.PI / 2, 0, 0]]],
  teapot: () => [
    ['hball', [0, 0.52, -0.45], [0.62, 0.5, 0.6], (x, y, z) => (Math.abs(y - 0.55) < 0.07 ? '#ffffff' : '#ff8fb0')],
    ['half', [0, 0.98, -0.45], [0.3, 0.16, 0.3], '#ff8fb0'],
    ['ball', [0, 1.16, -0.45], [0.09, 0.09, 0.09], '#ffffff'],
    ['cone', [0.68, 0.72, -0.45], [0.12, 0.5, 0.12], '#ff8fb0', [0, 0, -0.9]],
    ['torus', [-0.66, 0.58, -0.45], [0.24, 0.24, 0.24], '#ff8fb0', [0, 0, 0]],
  ],
  helmet: () => [
    ['half', [0, 0.18, -0.45], [0.66, 0.78, 0.7], (x, y, z) => (Math.abs(x) < 0.08 || Math.abs(Math.abs(x) - 0.32) < 0.05 ? '#2b2b33' : '#57d36a')],
    ['box', [0, 0.28, 0.24], [0.9, 0.06, 0.24], '#2b2b33', [-0.2, 0, 0]],
    ['rbox', [0, 0.16, -0.45], [1.36, 0.08, 1.42], '#2b2b33'],
  ],
  cone: () => [
    ['cone', [0, 0.55, -0.75], [0.62, 1.5, 0.62], (x, y, z) => (Math.abs(z + 0.75) < 0.16 || Math.abs(z + 0.3) < 0.1 ? '#ffffff' : '#ff7a1a'), [-Math.PI / 2, 0, 0]],
    ['box', [0, 0.55, 0.02], [1.3, 1.3, 0.1], '#ff7a1a'],
  ],
  pumpkin: () => [
    ...Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * TAU;
      return ['hball', [Math.cos(a) * 0.32, 0.58, -0.5 + Math.sin(a) * 0.32], [0.36, 0.55, 0.36], i % 2 ? '#ff8a2a' : '#ff7a1a'];
    }),
    ['cyl', [0, 1.18, -0.5], [0.07, 0.24, 0.07], '#4f8a2c', [0.3, 0, 0]],
    ['cone', [-0.2, 0.75, 0.15], [0.1, 0.12, 0.04], '#3a2008', [Math.PI / 2, 0, 0]],
    ['cone', [0.2, 0.75, 0.15], [0.1, 0.12, 0.04], '#3a2008', [Math.PI / 2, 0, 0]],
  ],
  boot: () => [
    ['cyl', [0, 0.5, -0.5], [0.46, 1.0, 0.46], '#ffd23f', [Math.PI / 2, 0, 0]],
    ring(0.46, 0, 0.5, '#ffc61f', 0.6),
    ['rbox', [0, 0.32, -1.05], [0.8, 0.62, 0.7], '#ffd23f'],
    ['rbox', [0, 0.04, -0.7], [0.86, 0.1, 1.5], '#3a3a44'],
  ],
  ring: () => [
    ...Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * TAU;
      return ['hball', [Math.cos(a) * 0.62, 0.42, -0.25 + Math.sin(a) * 0.62], [0.26, 0.26, 0.36], i % 2 ? '#ffffff' : '#ff4f5e', [0, -a, 0]];
    }),
  ],
  fishbowl: () => [
    ['hball', [0, 0.6, -0.5], [0.66, 0.6, 0.66], (x, y) => (y > 0.82 ? '#e6f7ff' : '#9fdcff')],
    ring(0.4, -0.5, 1.15, '#e6f7ff', 1),
    ['ball', [0.2, 0.55, -0.3], [0.09, 0.07, 0.14], '#ff8a2a'],
    ['cone', [0.2, 0.55, -0.48], [0.07, 0.1, 0.04], '#ff8a2a', [Math.PI / 2, 0, 0]],
    ['ball', [-0.25, 0.4, -0.7], [0.07, 0.05, 0.1], '#ffd23f'],
  ],
  bin: () => [
    ['cyl', [0, 0.5, -0.55], [0.5, 1.1, 0.5], (x, y, z) => (Math.abs(z + 0.55) < 0.05 ? '#2d8a48' : '#3fae5a'), [Math.PI / 2, 0, 0]],
    ring(0.5, 0, 0.5, '#2d8a48', 0.6),
    ['disc', [0, 0.5, -1.1], [0.5, 0.06, 0.5], '#2d8a48', [Math.PI / 2, 0, 0]],
    ['box', [0, 0.5, -1.16], [0.4, 0.08, 0.08], '#2d8a48'],
  ],
  mailbox: () => [
    ['cyl', [0, 0.78, -0.4], [0.55, 1.2, 0.55], '#2f9e5b'],
    ['half', [0, 1.38, -0.4], [0.58, 0.34, 0.58], '#2f9e5b'],
    ['box', [0, 1.1, 0.13], [0.42, 0.06, 0.06], '#1d5a33'],
    ['rbox', [0, 0.85, 0.12], [0.3, 0.22, 0.04], '#ffe066'],
    ['cyl', [0, 0.22, -0.4], [0.6, 0.08, 0.6], '#1d5a33'],
  ],
  tub: () => [
    ['rbox', [0, 0.45, -0.55], [1.1, 0.55, 1.5], '#fbfbfb'],
    ['rbox', [0, 0.7, -0.55], [1.16, 0.08, 1.56], '#e8eef3'],
    ...[
      [0.4, 0.05],
      [-0.4, 0.05],
      [0.4, -1.15],
      [-0.4, -1.15],
    ].map(([x, z]) => ['ball', [x, 0.9, z], [0.1, 0.18, 0.1], '#ffd34d']),
    ['cyl', [0, 0.85, -1.25], [0.05, 0.3, 0.05], '#d0d6dc', [1.2, 0, 0]],
  ],
  tv: () => [
    ['rbox', [0, 0.58, -0.5], [1.15, 0.95, 1.0], '#8c7a68'],
    ['rbox', [0, 0.6, -1.0], [0.86, 0.7, 0.06], '#3a4a6a'],
    ['box', [0, 0.6, -1.04], [0.6, 0.4, 0.02], '#6ad0ff'],
    ['cyl', [0.18, 1.3, -0.5], [0.02, 0.6, 0.02], '#2b2b33', [0, 0, -0.5]],
    ['cyl', [-0.18, 1.3, -0.5], [0.02, 0.6, 0.02], '#2b2b33', [0, 0, 0.5]],
    ['ball', [0.42, 0.85, -1.02], [0.06, 0.06, 0.03], '#ffd23f'],
  ],
  boat: () => [
    ['half', [0, 0.16, -0.45], [0.62, 0.55, 1.05], (x, y, z) => (Math.abs(y - 0.5) < 0.05 ? '#ffffff' : Math.floor((y - 0.16) * 9) % 2 ? '#b0723f' : '#9a6033')],
    ['rbox', [0, 0.16, -0.45], [1.28, 0.08, 2.14], '#ffffff'],
    ['box', [0, 0.72, -0.45], [0.08, 0.05, 1.8], '#7a4a26'],
  ],
  hut: () => [
    ['xbox', [0, 0.62, -0.55], [1.15, 1.1, 1.15], (x) => (Math.floor((x + 0.6) * 5) % 2 ? '#ff8fb0' : '#ffffff')],
    ['cone4', [0, 1.45, -0.55], [0.95, 0.6, 0.95], '#e2453a', [0, Math.PI / 4, 0]],
    ['box', [0, 0.45, 0.03], [0.45, 0.75, 0.03], '#6b4226'],
    ['box', [0.35, 0.85, 0.03], [0.22, 0.22, 0.03], '#9fe2ff'],
  ],
  fishboat: () => [
    ['rbox', [0, 0.3, -0.5], [1.0, 0.46, 1.55], (x, y) => (y > 0.42 ? '#ffffff' : y > 0.3 ? '#e2453a' : '#2f6fd6')],
    ['box', [0, 0.78, -0.72], [0.62, 0.5, 0.56], '#ffffff'],
    ['box', [0, 0.82, -0.43], [0.46, 0.18, 0.02], '#7fd1ff'],
    ['box', [0, 1.06, -0.72], [0.7, 0.06, 0.64], '#e2453a'],
    ['cyl', [0, 1.4, -1.0], [0.03, 0.8, 0.03], '#8a6a48'],
    ['box', [0.12, 1.7, -1.0], [0.24, 0.14, 0.01], '#ffd23f'],
    ['torus', [0.52, 0.5, -0.5], [0.12, 0.12, 0.12], '#ff8a3d', [0, Math.PI / 2, 0]],
  ],
  divehelm: () => [
    ['hball', [0, 0.62, -0.42], [0.58, 0.56, 0.58], '#c9963a'],
    ['rbox', [0, 0.14, -0.42], [1.15, 0.18, 1.15], '#a8782a'],
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ['ball', [Math.cos(i * 0.785) * 0.52, 0.24, -0.42 + Math.sin(i * 0.785) * 0.52], [0.05, 0.05, 0.05], '#e6c27a']),
    ['torus', [0, 0.66, 0.15], [0.22, 0.22, 0.3], '#e6c27a'],
    ['disc', [0, 0.66, 0.14], [0.2, 0.02, 0.2], '#7fd1ff', [Math.PI / 2, 0, 0]],
    ['torus', [0.57, 0.66, -0.42], [0.15, 0.15, 0.3], '#e6c27a', [0, Math.PI / 2, 0]],
    ['torus', [-0.57, 0.66, -0.42], [0.15, 0.15, 0.3], '#e6c27a', [0, Math.PI / 2, 0]],
    ['torus', [0, 1.16, -0.42], [0.12, 0.12, 0.12], '#a8782a', [Math.PI / 2, 0, 0]],
  ],
  buoy: () => [
    ['cyl', [0, 0.55, -0.45], [0.5, 0.95, 0.5], (x, y) => (Math.floor(y * 4.2) % 2 ? '#ffffff' : '#e2453a')],
    ['cone', [0, 1.2, -0.45], [0.42, 0.4, 0.42], '#e2453a'],
    ['cyl', [0, 1.48, -0.45], [0.06, 0.22, 0.06], '#3a3a44'],
    ['ball', [0, 1.64, -0.45], [0.12, 0.12, 0.12], '#ffe066'],
    ['torus', [0, 0.12, -0.45], [0.55, 0.55, 0.4], '#3a3a44', [Math.PI / 2, 0, 0]],
  ],
  chest: () => [
    ['rbox', [0, 0.36, -0.45], [1.12, 0.64, 0.86], (x) => (Math.abs(x) > 0.42 || Math.abs(x) < 0.06 ? '#e8b730' : '#8a5a2c')],
    ['half', [0, 0.66, -0.45], [0.56, 0.32, 0.43], (x) => (Math.abs(x) > 0.42 || Math.abs(x) < 0.06 ? '#e8b730' : '#7a4a22'), [0, 0, 0]],
    ['rbox', [0, 0.55, -0.02], [0.18, 0.2, 0.06], '#ffd23f'],
    ...[
      [-0.32, 0.72, -0.05, '#ff4f5e'],
      [0.3, 0.74, -0.1, '#3d9bff'],
      [0.05, 0.86, -0.25, '#56d38a'],
    ].map(([x, y, z, c]) => ['ball', [x, y, z], [0.07, 0.07, 0.07], c]),
    ...Array.from({ length: 8 }, (_, i) => ['cyl', [Math.sin(i * 2.3) * 0.4, 0.04 + (i % 3) * 0.02, 0.08 + Math.cos(i * 1.7) * 0.12], [0.08, 0.02, 0.08], '#ffd23f', [0.2 * i, 0, 0.3]]),
  ],
  sailboat: () => [
    ['rbox', [0, 0.24, -0.5], [0.8, 0.36, 1.65], (x, y) => (y > 0.3 ? '#ffffff' : '#2f6fd6')],
    ['cyl', [0, 1.1, -0.55], [0.035, 1.6, 0.035], '#8a6a48'],
    ['tri', [0, 1.05, -0.85], [0.62, 0.03, 0.62], '#ffffff', [0, 0, Math.PI / 2]],
    ['tri', [0, 0.95, -0.2], [0.45, 0.03, 0.45], '#ff4f5e', [0, 0, Math.PI / 2]],
    ['box', [0.12, 1.88, -0.55], [0.22, 0.12, 0.01], '#ffd23f'],
  ],
  giantclam: () => [
    ['half', [0, 0.1, -0.45], [0.72, 0.4, 0.62], (x, y, z) => (Math.floor((Math.atan2(z + 0.45, x) + Math.PI) * 4) % 2 ? '#c9b8e6' : '#e6dcf5'), [Math.PI, 0, 0]],
    ['half', [0, 0.32, -0.6], [0.72, 0.62, 0.62], (x, y, z) => (Math.floor((Math.atan2(z + 0.6, x) + Math.PI) * 4) % 2 ? '#b8a2dc' : '#ded2f2'), [-0.9, 0, 0]],
    ['hball', [0, 0.25, -0.3], [0.2, 0.2, 0.2], '#fffaf0'],
    ['rbox', [0, 0.2, -0.45], [1.3, 0.06, 1.1], '#ffd6e6'],
  ],
  goldconch: () => spiral({ c1: '#ffe680', c2: '#ffae2e', lip: '#fff6cc', inner: '#fff1b0', turns: 5, len: 1.15, R0: 0.28, rho0: 0.4, k: 2.9, bands: 3, knobs: 0.5, gloss: 1.5, dots: 4 }),
};

// ── food (fits a unit radius, sits on y = 0) ─────────────
export const FOOD_PARTS = {
  weed: () => [
    ['cone', [0, 0.5, 0], [0.32, 1, 0.32], '#4fae4a'],
    ['cone', [0.38, 0.35, 0.1], [0.28, 0.7, 0.28], '#6fcf5a', [0, 0, -0.5]],
    ['cone', [-0.34, 0.35, -0.2], [0.28, 0.7, 0.28], '#3f9a3c', [0.3, 0, 0.5]],
  ],
  flea: () => [
    ['ball', [0, 0.4, 0], [0.55, 0.42, 0.8], '#e8d2a4'],
    ['ball', [0, 0.5, 0.65], [0.3, 0.28, 0.3], '#d9bf8c'],
    ...eyes(0.14, 0.62, 0.8, 0.12),
    ['cyl', [0.5, 0.25, -0.2], [0.05, 0.7, 0.05], '#c9ad78', [0.5, 0, -0.9]],
    ['cyl', [-0.5, 0.25, -0.2], [0.05, 0.7, 0.05], '#c9ad78', [0.5, 0, 0.9]],
  ],
  crumb: () => [
    ['rbox', [0, 0.35, 0], [1.2, 0.7, 1.0], '#e9b86a', [0.1, 0.5, 0.15]],
    ['rbox', [0.1, 0.5, 0.05], [0.9, 0.5, 0.7], '#fff0cc', [0.1, 0.5, 0.15]],
  ],
  shrimp: () => [
    ...Array.from({ length: 6 }, (_, i) => ['ball', [0, 0.35 + Math.sin(i * 0.5) * 0.35, 0.8 - i * 0.32 - Math.cos(i * 0.5) * 0.1], [0.34 - i * 0.04, 0.3 - i * 0.03, 0.22], i % 2 ? '#ffb39a' : '#ff8f70']),
    ['cone', [0, 0.85, -0.9], [0.25, 0.4, 0.1], '#ff8f70', [-1.2, 0, 0]],
    ...eyes(0.12, 0.5, 0.95, 0.08),
  ],
  corn: () => [['ball', [0, 0.4, 0], [0.85, 0.65, 0.75], '#ffd23f'], ['ball', [0.2, 0.62, 0.2], [0.35, 0.15, 0.3], '#fff0a0']],
  chip: () => [['ball', [0, 0.25, 0], [1, 0.16, 0.85], '#ffcf5a', [0.25, 0.4, 0.1]], ['ball', [0.2, 0.33, 0.1], [0.12, 0.04, 0.1], '#e8a83a']],
  popcorn: () => [
    ['ball', [0, 0.45, 0], [0.55, 0.45, 0.5], '#fff6dc'],
    ['ball', [0.35, 0.55, 0.2], [0.4, 0.38, 0.4], '#ffffff'],
    ['ball', [-0.3, 0.6, 0.15], [0.38, 0.35, 0.36], '#fffaf0'],
    ['ball', [0, 0.75, -0.25], [0.35, 0.32, 0.35], '#ffe9a8'],
  ],
  grape: () => [['hball', [0, 0.8, 0], [0.8, 0.8, 0.8], '#8a5cd6'], ['ball', [-0.28, 1.12, 0.35], [0.16, 0.12, 0.1], '#c7adff'], ['cyl', [0, 1.65, 0], [0.06, 0.2, 0.06], '#5a7a2c']],
  dryfish: () => [
    ['ball', [0, 0.25, 0], [0.38, 0.25, 0.95], '#c9a070'],
    ['cone', [0, 0.25, -1.05], [0.32, 0.4, 0.1], '#b08a5a', [-Math.PI / 2, 0, 0]],
    ['ball', [0, 0.32, 0.65], [0.1, 0.1, 0.1], '#2b2b33'],
  ],
  fry: () => [
    ['rbox', [0, 0.18, 0], [0.32, 0.32, 1.9], '#ffd04a', [0, 0.4, 0]],
    ['rbox', [0.35, 0.18, 0.2], [0.3, 0.3, 1.5], '#ffc93a', [0, -0.3, 0]],
  ],
  cookie: () => [
    ['cyl', [0, 0.16, 0], [1, 0.3, 1], '#d79a55'],
    ...[
      [0.4, 0.2],
      [-0.3, 0.4],
      [0, -0.45],
      [-0.5, -0.2],
      [0.5, -0.4],
    ].map(([x, z]) => ['ball', [x, 0.33, z], [0.13, 0.08, 0.13], '#5a3418']),
  ],
  berry: () => [
    ['hball', [0, 0.75, 0], [0.75, 0.8, 0.75], '#ff4f5e'],
    ...Array.from({ length: 5 }, (_, i) => ['cone', [Math.cos(i * 1.26) * 0.25, 1.5, Math.sin(i * 1.26) * 0.25], [0.18, 0.4, 0.08], '#3fae5a', [Math.sin(i * 1.26) * 1.2, 0, -Math.cos(i * 1.26) * 1.2]]),
    ...Array.from({ length: 8 }, (_, i) => ['ball', [Math.cos(i * 0.8) * 0.7, 0.55 + (i % 3) * 0.2, Math.sin(i * 0.8) * 0.7], [0.05, 0.07, 0.05], '#ffe066']),
  ],
  nugget: () => [['rbox', [0, 0.3, 0], [1.2, 0.55, 0.85], '#e9a74a', [0, 0.3, 0]], ['rbox', [0.1, 0.42, 0.05], [0.9, 0.35, 0.6], '#f2c06a', [0, 0.3, 0]]],
  hotdog: () => [
    ['ball', [0, 0.35, 0], [0.55, 0.38, 1.3], '#f0c27a'],
    ['cyl', [0, 0.55, 0], [0.25, 2.6, 0.25], '#e0674a', [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 6 }, (_, i) => ['box', [i % 2 ? 0.08 : -0.08, 0.78, -0.9 + i * 0.36], [0.06, 0.05, 0.4], '#ffd23f', [0, i % 2 ? 0.6 : -0.6, 0]]),
  ],
  icecream: () => [
    ['cone', [0, 0.4, -0.3], [0.38, 1.4, 0.38], '#e7b36a', [-Math.PI / 2 - 0.2, 0, 0]],
    ['hball', [0, 0.48, 0.5], [0.55, 0.5, 0.55], '#ffd1e3'],
    ['ball', [0.1, 0.1, 0.9], [0.5, 0.08, 0.5], '#ffd1e3'],
    ['ball', [0, 0.95, 0.55], [0.12, 0.12, 0.12], '#e2453a'],
  ],
  sandwich: () => [
    ['tri', [0, 0.12, 0], [1, 0.22, 1], '#f6d58c'],
    ['tri', [0, 0.3, 0], [1.08, 0.08, 1.08], '#6fcf5a'],
    ['tri', [0, 0.4, 0], [1.02, 0.12, 1.02], '#ff9fb0'],
    ['tri', [0, 0.56, 0], [1, 0.2, 1], '#f6d58c'],
  ],
  melon: () => [
    ['halfdisc', [0, 0.5, 0], [1, 0.35, 1], '#ff5d6c', [-Math.PI / 2, 0, 0]],
    ['halfdisc', [0, 0.5, -0.02], [1.08, 0.3, 1.08], '#3fae5a', [-Math.PI / 2, 0, 0]],
    ...[-0.4, 0, 0.4].map((x) => ['ball', [x, 0.75 - Math.abs(x) * 0.4, 0.18], [0.05, 0.08, 0.04], '#2b2b33']),
  ],
  cob: () => [
    ['ball', [0, 0.42, 0], [0.42, 0.42, 1.25], (x, y, z) => (Math.floor(z * 8 + Math.atan2(y - 0.42, x) * 2) % 2 ? '#ffd23f' : '#ffe066')],
    ['cone', [0.15, 0.4, -1.1], [0.3, 0.9, 0.12], '#6fcf5a', [-1.4, 0, 0.3]],
    ['cone', [-0.15, 0.4, -1.1], [0.3, 0.9, 0.12], '#4fae4a', [-1.4, 0, -0.3]],
  ],
  pizza: () => [
    ['tri', [0, 0.1, 0], [1.2, 0.16, 1.2], '#ffcc5c', [0, 0, 0]],
    ['tri', [0, 0.2, 0], [1.1, 0.06, 1.1], '#ffe28a'],
    ...[
      [0.2, 0.1],
      [-0.3, -0.2],
      [0.1, -0.45],
    ].map(([x, z]) => ['cyl', [x, 0.25, z], [0.16, 0.04, 0.16], '#d9433a']),
  ],
  fish: () => [
    ['ball', [0, 0.45, 0], [0.42, 0.5, 1.1], (x, y) => (y > 0.5 ? '#6e93c0' : '#d9e6f2')],
    ['cone', [0, 0.45, -1.2], [0.45, 0.5, 0.12], '#6e93c0', [-Math.PI / 2, 0, 0]],
    ...eyes(0.25, 0.6, 0.7, 0.1),
    ['cone', [0, 0.95, -0.1], [0.08, 0.35, 0.3], '#6e93c0'],
  ],
  lobster: () => [
    ...Array.from({ length: 5 }, (_, i) => ['ball', [0, 0.3, 0.5 - i * 0.28], [0.32 - i * 0.03, 0.26 - i * 0.02, 0.2], i % 2 ? '#e2453a' : '#c9362c']),
    ['cone', [0, 0.28, -0.95], [0.3, 0.25, 0.1], '#e2453a', [-Math.PI / 2, 0, 0]],
    ['ball', [0.45, 0.3, 0.85], [0.18, 0.14, 0.28], '#e2453a'],
    ['ball', [-0.45, 0.3, 0.85], [0.18, 0.14, 0.28], '#e2453a'],
    ['cyl', [0.3, 0.3, 0.6], [0.05, 0.4, 0.05], '#c9362c', [Math.PI / 2, 0, -0.6]],
    ['cyl', [-0.3, 0.3, 0.6], [0.05, 0.4, 0.05], '#c9362c', [Math.PI / 2, 0, 0.6]],
    ['cyl', [0.1, 0.45, 1.1], [0.015, 0.8, 0.015], '#e2453a', [1.2, 0, -0.3]],
    ['cyl', [-0.1, 0.45, 1.1], [0.015, 0.8, 0.015], '#e2453a', [1.2, 0, 0.3]],
    ...eyes(0.1, 0.45, 0.68, 0.06),
  ],
  cocofruit: () => [
    ['hball', [0, 0.7, 0], [0.7, 0.72, 0.7], '#7a4e2c'],
    ...[-0.15, 0.15, 0].map((x, i) => ['ball', [x, 1.0 + (i === 2 ? 0.2 : 0), 0.5], [0.07, 0.07, 0.05], '#3f2614']),
    ['cyl', [0.1, 1.42, 0], [0.04, 0.15, 0.04], '#4f8a2c'],
  ],
  wholemelon: () => [['hball', [0, 0.78, 0], [0.95, 0.78, 0.8], (x, y, z) => (Math.floor((Math.atan2(z, x) + Math.PI) * 2.5) % 2 ? '#2f8a3b' : '#56c94a')], ['cyl', [0, 1.58, 0], [0.05, 0.12, 0.05], '#6b4a2c']],
  tuna: () => [
    ['ball', [0, 0.45, 0], [0.42, 0.45, 1.25], (x, y) => (y > 0.55 ? '#2f4f7a' : '#cfdbe6')],
    ['cone', [0, 0.45, -1.35], [0.5, 0.5, 0.08], '#2f4f7a', [-Math.PI / 2, 0, 0]],
    ['cone', [0, 0.95, -0.2], [0.06, 0.4, 0.3], '#ffd23f'],
    ...eyes(0.25, 0.58, 0.85, 0.09),
  ],
  cake: () => [
    ['cyl', [0, 0.35, 0], [0.9, 0.7, 0.9], (x, y) => (Math.abs(y - 0.35) < 0.1 ? '#ff8fb0' : '#ffe6f0')],
    ['torus', [0, 0.7, 0], [0.85, 0.85, 0.6], '#ffffff', [Math.PI / 2, 0, 0]],
    ['ball', [0, 0.85, 0], [0.18, 0.18, 0.18], '#e2453a'],
    ...[-0.4, 0.4].map((x) => ['cyl', [x, 0.9, 0.2], [0.04, 0.4, 0.04], '#7fd1ff']),
  ],
};

const cache = new Map();
export function geo(kind, fn) {
  if (!cache.has(kind)) cache.set(kind, merge(fn()));
  return cache.get(kind);
}
export const shellGeo = (id) => geo('shell:' + id, SHELL_PARTS[id]);
export const foodGeo = (id) => geo('food:' + id, FOOD_PARTS[id]);
export const gullParts = () => [...bird('#ffffff', '#cfd8e0', '#ffb02e', 1), ['ball', [0.95, 0.05, -0.05], [0.18, 0.05, 0.2], '#3a3f48', [0, 0, -0.1], 1], ['ball', [-0.95, 0.05, -0.05], [0.18, 0.05, 0.2], '#3a3f48', [0, 0, 0.1], 1], ['ball', [0, 0.12, 0.62], [0.035, 0.035, 0.05], '#e2453a']];

// ── the kid who collects shells (≈1.15 m tall, feet at y = 0, faces +z) ──
const SKIN = '#f5c9a6';
export const KID_PARTS = {
  body: () => [
    ['rbox', [0, 0.5, 0], [0.34, 0.18, 0.2], '#3d7bff'],
    ['rbox', [0, 0.71, 0], [0.36, 0.3, 0.22], (x, y) => (Math.floor(y * 18) % 2 ? '#ffd23f' : '#ffffff')],
    ['hball', [0, 1.0, 0.02], [0.17, 0.18, 0.17], SKIN],
    ['hball', [0, 1.07, -0.02], [0.18, 0.13, 0.18], '#5a3a22'],
    ['half', [0, 1.1, 0.0], [0.19, 0.1, 0.19], '#ff4f5e'],
    ['box', [0, 1.1, 0.17], [0.2, 0.025, 0.14], '#ff4f5e'],
    ...eyes(0.06, 1.0, 0.15, 0.035),
    ['ball', [0, 0.95, 0.17], [0.04, 0.025, 0.02], '#e0896a'],
    ['cyl', [0.22, 0.7, 0], [0.05, 0.32, 0.05], SKIN, [0, 0, 0.15]],
    ['taper', [0.27, 0.42, 0.04], [0.13, 0.2, 0.13], '#33b6e8', [Math.PI, 0, 0]],
    ['torus', [0.27, 0.55, 0.04], [0.12, 0.12, 0.12], '#ffd23f', [0, Math.PI / 2, 0]],
  ],
  leg: () => [
    ['cyl', [0, -0.18, 0], [0.065, 0.38, 0.065], SKIN],
    ['rbox', [0, -0.38, 0.04], [0.11, 0.07, 0.2], '#ff8a3d'],
  ],
  arm: () => [
    ['cyl', [0, -0.17, 0], [0.05, 0.34, 0.05], SKIN],
    ['hball', [0, -0.36, 0], [0.065, 0.065, 0.065], SKIN],
  ],
};

// a wild hermit crab: a light one-mesh crab (the shell is separate)
export function npcCrabGeo() {
  if (cache.has('crab:npc')) return cache.get('crab:npc');
  const P = [
    ['rbox', [0, 0.27, 0.12], [0.6, 0.24, 0.46], SHELLC],
    ['cyl6', [-0.1, 0.46, 0.3], [0.035, 0.24, 0.035], SHELLL, [0.2, 0, 0.12]],
    ['cyl6', [0.1, 0.46, 0.3], [0.035, 0.24, 0.035], SHELLL, [0.2, 0, -0.12]],
    ['lowball', [-0.13, 0.6, 0.33], [0.085, 0.085, 0.07], '#ffffff'],
    ['lowball', [0.13, 0.6, 0.33], [0.085, 0.085, 0.07], '#ffffff'],
    ['lowball', [-0.13, 0.6, 0.38], [0.047, 0.05, 0.03], '#1d2430'],
    ['lowball', [0.13, 0.6, 0.38], [0.047, 0.05, 0.03], '#1d2430'],
    ['lowball', [-0.22, 0.22, 0.58], [0.14, 0.12, 0.18], '#ff5a2d'],
    ['lowball', [0.2, 0.22, 0.54], [0.1, 0.09, 0.13], '#ff5a2d'],
  ];
  for (const side of [-1, 1])
    for (const z of [0.2, 0.05, -0.1]) {
      P.push(['cyl6', [side * 0.38, 0.25, z], [0.035, 0.3, 0.035], SHELLC, [0, 0, side * 1.2]]);
      P.push(['cyl6', [side * 0.52, 0.1, z], [0.03, 0.3, 0.03], SHELLL, [0, 0, -side * 0.35]]);
    }
  const g = merge(P);
  cache.set('crab:npc', g);
  return g;
}

export const crownParts = () => [
  ['torus', [0, 0.08, 0], [0.42, 0.42, 0.7], '#ffd23f', [Math.PI / 2, 0, 0]],
  ['cyl', [0, 0.14, 0], [0.42, 0.22, 0.42], '#ffc61f'],
  ...[0, 1, 2, 3, 4].map((i) => ['cone', [Math.cos((i / 5) * Math.PI * 2) * 0.36, 0.38, Math.sin((i / 5) * Math.PI * 2) * 0.36], [0.11, 0.3, 0.11], '#ffd23f']),
  ...[0, 1, 2, 3, 4].map((i) => ['ball', [Math.cos((i / 5) * Math.PI * 2) * 0.36, 0.56, Math.sin((i / 5) * Math.PI * 2) * 0.36], [0.06, 0.06, 0.06], '#fff6cc']),
  ...[0, 1, 2].map((i) => ['ball', [Math.cos(i * 2.1 + 0.4) * 0.43, 0.15, Math.sin(i * 2.1 + 0.4) * 0.43], [0.07, 0.07, 0.05], ['#ff4f5e', '#3d9bff', '#56d38a'][i]]),
];
