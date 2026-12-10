// 鸽子邮差 models: one merged geometry per thing, vertex colours, ink outlines.
// A colour can be a function (x,y,z) => hex for stripes and bands.
import * as T from 'three';
const TAU = Math.PI * 2;
const G = {
  box: new T.BoxGeometry(1, 1, 1),
  rbox: roundBox(),
  rbox2: roundBox(2),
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
function roundBox(n = 4) {
  // a box with softened edges: subdivided, corners pulled in
  const g = new T.BoxGeometry(1, 1, 1, n, n, n);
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

// ══ 鸽子邮差 ══════════════════════════════════════════
// A gable-roof plank: subdivided across its width so the tile rows (coloured by height) read.
G.plank = new T.BoxGeometry(1, 1, 1, 14, 1, 1);
G.plankZ = new T.BoxGeometry(1, 1, 1, 1, 1, 14);
G.cyl16 = new T.CylinderGeometry(1, 1, 1, 16);
G.capsule = new T.CapsuleGeometry(0.5, 1, 6, 12);
export { G };

// ── the pigeon: chubby, blue-grey, a shimmering green-violet neck band, a big round head that
// sits clearly above the body with eyes peeking out at the sides (readable from behind).
// +z forward, origin at the body centre. Head and wings are separate so the view can animate them.
const PG = { back: '#9aa8c4', belly: '#dfe4ee', head: '#aab6ce', bar: '#4a5466', tail: '#7a86a0', wing: '#b8c4da' };
export const HEAD_AT = [0, 0.6, 0.3];
const hb = (low) => (low ? 'ball' : 'hball');
export function pigeonBodyParts(c = PG, low = false) {
  const H = hb(low);
  const fan = [-2, -1, 0, 1, 2].map((i) => {
    const a = i * 0.3;
    return [H, [Math.sin(a) * 0.22, 0.06, -0.5 - Math.cos(a) * 0.2], [0.085, 0.035, 0.22], (x, y, z) => (z < -0.7 ? '#353b4a' : c.tail), [0.15, a, 0]];
  });
  return [
    [H, [0, 0, -0.06], [0.4, 0.37, 0.5], (x, y, z) => (y < -0.1 ? c.belly : c.back)],
    [H, [0, 0.27, 0.2], [0.29, 0.25, 0.27], (x, y, z) => (Math.sin(Math.atan2(x, z - 0.2) * 3 + y * 10) > 0 ? '#4fcfa0' : '#a878e0')],
    ...fan,
    ['ball', [-0.11, -0.34, -0.08], [0.075, 0.05, 0.11], '#ff9a4a'],
    ['ball', [0.11, -0.34, -0.08], [0.075, 0.05, 0.11], '#ff9a4a'],
  ];
}
export function pigeonHeadParts(c = PG, low = false) {
  const H = hb(low);
  const P = [[H, [0, 0.06, 0], [0.31, 0.3, 0.3], c.head]];
  for (const sx of [-1, 1])
    P.push(
      ['ball', [sx * 0.24, 0.11, 0.11], [0.125, 0.135, 0.11], '#ffffff'],
      ['ball', [sx * 0.31, 0.11, 0.14], [0.08, 0.09, 0.065], '#ff9a3a'],
      ['ball', [sx * 0.35, 0.11, 0.16], [0.048, 0.058, 0.042], '#1d2430'],
      ['ball', [sx * 0.36, 0.155, 0.18], [0.02, 0.02, 0.014], '#ffffff'],
      ['ball', [sx * 0.2, -0.03, 0.2], [0.075, 0.045, 0.04], '#ff9ab0'],
    );
  P.push(['ball', [0, 0.04, 0.28], [0.075, 0.05, 0.06], '#f6f2f4'], ['cone', [0, -0.01, 0.37], [0.055, 0.15, 0.055], '#4a4450', [Math.PI / 2, 0, 0]]);
  return P;
}
const moveParts = (ps, d) => ps.map(([g, p, ...r]) => [g, [p[0] + d[0], p[1] + d[1], p[2] + d[2]], ...r]);
export const pigeonBodyGeo = (c, low) => merge(pigeonBodyParts(c, low));
export const pigeonHeadGeo = (c, low) => merge(pigeonHeadParts(c, low));
// the whole bird in one piece (portraits)
export const pigeonBody = (c = PG) => merge([...pigeonBodyParts(c), ...moveParts(pigeonHeadParts(c), HEAD_AT)]);
// wings: the inner covert (light, two dark bars, pale underside) from the shoulder, and a tip group of
// three primaries the view curls up when gliding
export function pigeonWing(side = 1, c = PG, low = false) {
  const H = hb(low);
  return merge([
    [H, [side * 0.27, 0.01, 0], [0.31, 0.1, 0.29], (x, y, z) => (y < -0.01 ? '#e8ecf4' : Math.abs(z + 0.04) < 0.045 || Math.abs(z + 0.16) < 0.04 ? c.bar : c.wing || c.back)],
    [H, [side * 0.4, -0.005, -0.12], [0.24, 0.06, 0.17], c.back],
  ]);
}
export function pigeonWingTip(side = 1, c = PG, low = false) {
  const H = hb(low);
  return merge([0, 1, 2].map((i) => [H, [side * (0.15 + i * 0.015), 0, -0.02 - i * 0.075], [0.22, 0.04, 0.072], i ? '#4a5466' : '#6a7488', [0, side * (0.08 + i * 0.22), 0]]));
}
export const BUDDY_COATS = [
  { back: '#f4f2ee', belly: '#ffffff', head: '#f8f6f2', bar: '#c8c0b8', tail: '#e8e4de' },
  { back: '#b08a6a', belly: '#e8d4c0', head: '#c49a78', bar: '#6a4a3a', tail: '#9a7458' },
  { back: '#6a7088', belly: '#a8aec0', head: '#7a8098', bar: '#2a2e3a', tail: '#4a5064' },
  { back: '#d8c8a8', belly: '#fff4dc', head: '#e4d4b4', bar: '#a08a68', tail: '#c8b890' },
  { back: '#9a9ab8', belly: '#e0e0f0', head: '#b8b4d4', bar: '#5a5a80', tail: '#8a8aa8' },
];
// an envelope (flat, +z forward), a red stamp and a flap line
export function envelopeGeo(c = '#fff6e2') {
  return merge([
    ['box', [0, 0, 0], [0.56, 0.07, 0.38], c],
    ['box', [-0.12, 0.04, 0.06], [0.34, 0.015, 0.04], '#e8d6b4', [0, 0.55, 0]],
    ['box', [0.12, 0.04, 0.06], [0.34, 0.015, 0.04], '#e8d6b4', [0, -0.55, 0]],
    ['box', [0.18, 0.045, -0.1], [0.1, 0.02, 0.1], '#ff5a5a'],
  ]);
}
// cosmetics, built around the pigeon head / neck / side
export function hatGeo(id) {
  const H = [0, 0.7, 0.42];
  switch (id) {
    case 'beret':
      return merge([['ball', [0.04, H[1], H[2] - 0.02], [0.26, 0.08, 0.25], '#e8483f', [0, 0, -0.25]], ['cyl', [0.06, H[1] + 0.09, H[2]], [0.025, 0.06, 0.025], '#b8302c']]);
    case 'straw':
      return merge([['disc', [0, H[1] - 0.02, H[2]], [0.36, 0.03, 0.36], (x, y, z) => (Math.floor(Math.atan2(z - H[2], x) * 6) % 2 ? '#f6d26a' : '#e8c050')], ['cyl', [0, H[1] + 0.07, H[2]], [0.18, 0.16, 0.18], '#f6d26a'], ['cyl', [0, H[1] + 0.03, H[2]], [0.185, 0.05, 0.185], '#e8483f']]);
    case 'knit':
      return merge([['half', [0, H[1] - 0.08, H[2]], [0.25, 0.22, 0.25], (x, y) => (Math.floor(y * 30) % 2 ? '#5aa0e8' : '#ffffff')], ['ball', [0, H[1] + 0.16, H[2]], [0.08, 0.08, 0.08], '#ffffff']]);
    case 'flower':
      return merge(Array.from({ length: 8 }, (_, i) => ['ball', [Math.cos(i * 0.785) * 0.2, H[1] - 0.06, H[2] + Math.sin(i * 0.785) * 0.2], [0.07, 0.06, 0.07], ['#ff8ab0', '#ffe066', '#ffffff', '#b8a0ff'][i % 4]]).concat([['torus', [0, H[1] - 0.08, H[2]], [0.2, 0.2, 0.25], '#5cbf5a', [Math.PI / 2, 0, 0]]]));
    case 'cap':
      return merge([['cyl', [0, H[1] + 0.02, H[2] - 0.01], [0.22, 0.12, 0.22], '#3a68b8'], ['disc', [0, H[1] + 0.09, H[2] - 0.01], [0.24, 0.03, 0.24], '#2a4f90'], ['box', [0, H[1] - 0.04, H[2] + 0.2], [0.26, 0.03, 0.14], '#1e2b44', [-0.2, 0, 0]], ['ball', [0, H[1] + 0.03, H[2] + 0.2], [0.05, 0.05, 0.02], '#ffd23f']]);
    case 'top':
      return merge([['disc', [0, H[1] - 0.03, H[2]], [0.28, 0.025, 0.28], '#2a2a36'], ['cyl', [0, H[1] + 0.13, H[2]], [0.16, 0.3, 0.16], '#2a2a36'], ['cyl', [0, H[1] + 0.03, H[2]], [0.165, 0.06, 0.165], '#e8483f']]);
    case 'crown':
      return merge([['cyl', [0, H[1] + 0.02, H[2]], [0.18, 0.1, 0.18], '#ffd23f'], ...Array.from({ length: 5 }, (_, i) => ['cone4', [Math.cos(i * 1.257) * 0.16, H[1] + 0.12, H[2] + Math.sin(i * 1.257) * 0.16], [0.05, 0.12, 0.05], '#ffd23f']), ['ball', [0, H[1] + 0.03, H[2] + 0.18], [0.04, 0.04, 0.02], '#ff4d6a']]);
  }
  return null;
}
export function scarfGeo(id) {
  const y = 0.3,
    z = 0.34;
  const col = { red: '#e8483f', green: '#4fb86a', stripe: (x, yy, zz) => (Math.floor(Math.atan2(zz - z, x) * 4) % 2 ? '#ffffff' : '#3a78d0') }[id];
  if (id === 'bow') return merge([['cone4', [-0.1, 0.27, 0.6], [0.09, 0.14, 0.05], '#ffc83a', [0, 0, Math.PI / 2]], ['cone4', [0.1, 0.27, 0.6], [0.09, 0.14, 0.05], '#ffc83a', [0, 0, -Math.PI / 2]], ['ball', [0, 0.27, 0.6], [0.05, 0.05, 0.04], '#e8a020']]);
  if (!col) return null;
  return merge([['torus', [0, y, z], [0.3, 0.3, 0.55], col, [Math.PI / 2 - 0.35, 0, 0]], ['box', [0.12, y - 0.12, z + 0.2], [0.1, 0.24, 0.04], typeof col === 'function' ? '#3a78d0' : col, [0.3, 0, 0.3]]]);
}
export function bagGeo(id) {
  const c = { satchel: ['#b0703e', '#8a5430'], red: ['#e8483f', '#b8302c'], blue: ['#5a8ad0', '#3a64a0'] }[id];
  if (id === 'basket')
    return merge([['cyl', [0.42, -0.08, 0.02], [0.16, 0.2, 0.16], (x, y) => (Math.floor(y * 30) % 2 ? '#d8a860' : '#c08a48')], ['torus', [0.42, 0.04, 0.02], [0.14, 0.14, 0.2], '#a8783a', [0, 0, 0]], ['ball', [0.42, 0.04, 0.02], [0.12, 0.04, 0.12], '#fff6e2']]);
  if (!c) return null;
  return merge([['rbox', [0.42, -0.08, 0.04], [0.12, 0.26, 0.32], c[0]], ['box', [0.48, -0.02, 0.04], [0.04, 0.14, 0.33], c[1]], ['ball', [0.49, -0.06, 0.04], [0.03, 0.03, 0.03], '#ffd23f'], ['torus', [0.15, 0.08, 0.1], [0.42, 0.42, 0.3], c[1], [0.2, 0, 0.95]]]);
}

// ── cat: sitting, tail curled, ears up; +z forward, feet at y = 0 ──
export function catGeo(coat = '#ff9a4a') {
  const dark = new T.Color(coat).multiplyScalar(0.75).getStyle();
  const stripes = (x, y, z) => (coat === '#f4f0ea' || coat === '#3a3a44' ? coat : Math.floor((z + 2) * 9) % 2 ? coat : dark);
  return merge([
    ['hball', [0, 0.42, -0.08], [0.36, 0.44, 0.42], stripes],
    ['hball', [0, 0.98, 0.12], [0.36, 0.32, 0.32], coat],
    ['cone4', [-0.2, 1.3, 0.08], [0.12, 0.2, 0.08], coat, [0, 0.8, -0.25]],
    ['cone4', [0.2, 1.3, 0.08], [0.12, 0.2, 0.08], coat, [0, -0.8, 0.25]],
    ['ball', [0, 0.92, 0.42], [0.12, 0.08, 0.06], '#fff4ee'],
    ['ball', [0, 0.95, 0.46], [0.04, 0.03, 0.02], '#ff7a9a'],
    ...[-1, 1].flatMap((sx) => [
      ['ball', [sx * 0.13, 1.04, 0.38], [0.08, 0.1, 0.05], '#d8f060'],
      ['ball', [sx * 0.13, 1.04, 0.41], [0.025, 0.08, 0.03], '#1d2430'],
      ['box', [sx * 0.3, 0.94, 0.36], [0.22, 0.012, 0.012], '#ffffff', [0, sx * 0.25, sx * 0.1]],
    ]),
    ['ball', [-0.14, 0.06, 0.24], [0.1, 0.07, 0.14], coat],
    ['ball', [0.14, 0.06, 0.24], [0.1, 0.07, 0.14], coat],
    rod([0.2, 0.1, -0.4], [0.5, 0.3, -0.1], 0.07, dark),
    rod([0.5, 0.3, -0.1], [0.42, 0.6, 0.12], 0.07, dark),
  ]);
}
// ── crow: glossy black, grumpy brows, yellow beak; wings separate ──
export function crowBody() {
  return merge([
    ['hball', [0, 0, 0], [0.4, 0.38, 0.62], '#2a2c38'],
    ['hball', [0, 0.34, 0.5], [0.26, 0.25, 0.27], '#30323f'],
    ['ball', [-0.12, 0.42, 0.68], [0.07, 0.07, 0.05], '#ffffff'],
    ['ball', [0.12, 0.42, 0.68], [0.07, 0.07, 0.05], '#ffffff'],
    ['ball', [-0.12, 0.41, 0.71], [0.035, 0.04, 0.03], '#1d1f24'],
    ['ball', [0.12, 0.41, 0.71], [0.035, 0.04, 0.03], '#1d1f24'],
    ['box', [-0.12, 0.5, 0.69], [0.14, 0.035, 0.03], '#1d1f24', [0, 0, -0.45]],
    ['box', [0.12, 0.5, 0.69], [0.14, 0.035, 0.03], '#1d1f24', [0, 0, 0.45]],
    ['cone', [0, 0.32, 0.86], [0.08, 0.24, 0.07], '#f0b83a', [Math.PI / 2, 0, 0]],
    ['lowball', [0, 0.02, -0.72], [0.24, 0.05, 0.34], '#1e2028', [0.2, 0, 0]],
  ]);
}
export function crowWing(side = 1) {
  return merge([['hball', [side * 0.42, 0, -0.05], [0.48, 0.05, 0.3], (x) => (Math.abs(x) > 0.7 ? '#4a4e60' : '#262836')]]);
}
// ── people: round heads, simple bodies (they lean out of windows, play music, sit on roofs) ──
const SKIN = ['#ffd8b8', '#f4c09a', '#d89a70', '#ffe4cc'];
const HAIR = ['#4a3020', '#2a2020', '#e8b060', '#c85a30', '#8a8a8a', '#ffffff'];
const SHIRT = ['#ff7a6a', '#5aa0e8', '#5cc07a', '#ffc83a', '#b88ae8', '#ff9ac8', '#4ac0c0'];
export function personParts(seed = 0, pose = 'lean') {
  const sk = SKIN[seed % SKIN.length],
    hr = HAIR[(seed * 7) % HAIR.length],
    sh = SHIRT[(seed * 3) % SHIRT.length];
  const P = [
    ['hball', [0, 0.95, 0], [0.32, 0.3, 0.3], sk],
    ['hball', [0, 1.06, -0.04], [0.34, 0.24, 0.32], hr],
    ...eyes(0.11, 0.97, 0.25, 0.06),
    ['ball', [-0.17, 0.88, 0.24], [0.05, 0.03, 0.02], '#ff9ab0'],
    ['ball', [0.17, 0.88, 0.24], [0.05, 0.03, 0.02], '#ff9ab0'],
    ['half', [0, 0.82, 0.25], [0.05, -0.03, 0.02], '#c0504a'],
    ['hball', [0, 0.4, 0], [0.36, 0.42, 0.3], sh],
  ];
  const look = seed % 4;
  if (look === 1) P.push(['ball', [0, 1.3, -0.1], [0.15, 0.13, 0.15], hr]);
  else if (look === 0) P.push(['disc', [0, 1.2, -0.02], [0.5, 0.03, 0.5], '#f6d26a'], ['cyl', [0, 1.3, -0.04], [0.26, 0.18, 0.26], '#f6d26a'], ['cyl', [0, 1.25, -0.04], [0.265, 0.06, 0.265], '#ff6a8a']);
  else if (look === 2) P.push(['half', [0, 1.14, -0.04], [0.33, 0.2, 0.33], '#3a78d0'], ['box', [0, 1.13, 0.27], [0.4, 0.04, 0.16], '#2a5aa0']);
  else P.push(['cone4', [-0.12, 1.25, 0.1], [0.08, 0.12, 0.05], '#ff4d6a', [0, 0, Math.PI / 2]], ['cone4', [0.0, 1.25, 0.1], [0.08, 0.12, 0.05], '#ff4d6a', [0, 0, -Math.PI / 2]]);
  if (pose === 'sit') P.push(['box', [-0.14, 0.05, 0.25], [0.16, 0.14, 0.5], '#4a5a80'], ['box', [0.14, 0.05, 0.25], [0.16, 0.14, 0.5], '#4a5a80']);
  if (pose === 'music') {
    P.push(['box', [0, 0.38, 0.38], [0.7, 0.4, 0.22], (x) => (Math.floor((x + 1) * 10) % 2 ? '#e8483f' : '#fff4e0')]);
    P.push(['box', [-0.38, 0.38, 0.38], [0.08, 0.44, 0.26], '#2a2a36'], ['box', [0.38, 0.38, 0.38], [0.08, 0.44, 0.26], '#2a2a36']);
    P.push(['cyl', [0, -0.25, 0], [0.18, 0.5, 0.18], '#4a5a80']);
  }
  return P;
}
export const personGeo = (seed, pose) => merge(personParts(seed, pose));
export function armGeo(seed = 0) {
  const sh = SHIRT[(seed * 3) % SHIRT.length],
    sk = SKIN[seed % SKIN.length];
  return merge([['cyl', [0, 0.25, 0], [0.09, 0.5, 0.09], sh], ['ball', [0, 0.52, 0], [0.11, 0.11, 0.11], sk]]);
}
