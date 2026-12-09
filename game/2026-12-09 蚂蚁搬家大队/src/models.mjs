// 蚂蚁搬家大队 models: one merged geometry per thing, vertex colours, ink outlines.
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


// ══ 超级弹力球 things ═══════════════════════════════════
// Platforms are built with their landing top at y = 0, centred on x = 0, ±1.2 deep.
// Colour language: teal = super bounce, red+gold = drum boost, puffy pink/white = soft
// stop (combo kept), flat wood/grey = hard stop (combo lost), pale cyan = glass.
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

// ══ 蚂蚁搬家大队 ══════════════════════════════════════
// ── ants: chibi, big head and eyes, a round "backpack" abdomen; +z forward, feet at y=0.
// Leg parts carry flap = ±1 (two tripods) so the ant material can swing them.
// our ants are glossy charcoal black (red = the rival gang)
const BLACK = '#1d1f24',
  BLACK_2 = '#2a2d35',
  BAND = '#4a5162',
  LEG = '#24262c';
export function antParts(kind = 'worker') {
  const red = kind === 'rival';
  const body = red ? '#ef4c44' : BLACK,
    dark = red ? '#b8302c' : BLACK_2,
    band = red ? '#ffd0c0' : BAND;
  const legC = red ? '#7a2a20' : LEG;
  const P = [
    ['ball', [0, 0.36, -0.36], [0.32, 0.3, 0.36], (x, y, z) => (Math.abs(z + 0.42) < 0.07 ? band : dark)],
    ['ball', [0, 0.32, 0.0], [0.17, 0.16, 0.2], body],
    ['ball', [0, 0.5, 0.34], [0.36, 0.34, 0.33], body],
    ['ball', [0, 0.4, 0.62], [0.12, 0.08, 0.06], red ? dark : '#3a3f4c'],
    ...eyes(0.15, 0.56, 0.58, 0.11),
    ['ball', [-0.23, 0.42, 0.58], [0.06, 0.04, 0.03], '#ff8fa8'],
    ['ball', [0.23, 0.42, 0.58], [0.06, 0.04, 0.03], '#ff8fa8'],
  ];
  // antennae
  for (const sx of [-1, 1]) {
    P.push(rod([sx * 0.1, 0.78, 0.38], [sx * 0.26, 1.1, 0.62], 0.025, dark));
    P.push(['ball', [sx * 0.27, 1.12, 0.64], [0.07, 0.07, 0.07], red || kind === 'leader' ? '#ffd23f' : '#5a6274']);
  }
  if (red) {
    P.push(['box', [-0.12, 0.74, 0.6], [0.16, 0.04, 0.03], '#3a1a10', [0, 0, -0.5]]);
    P.push(['box', [0.12, 0.74, 0.6], [0.16, 0.04, 0.03], '#3a1a10', [0, 0, 0.5]]);
  }
  // six legs from the thorax, tripods marked with flap ±1
  const LEGS = [
    [-1, 0.16, 1],
    [1, 0.16, -1],
    [-1, 0, -1],
    [1, 0, 1],
    [-1, -0.16, 1],
    [1, -0.16, -1],
  ];
  for (const [sx, z, ph] of LEGS) {
    const r = rod([sx * 0.1, 0.3, z], [sx * 0.34, 0.24, z * 1.6], 0.035, legC);
    r[5] = ph;
    P.push(r);
    const r2 = rod([sx * 0.34, 0.24, z * 1.6], [sx * 0.42, 0.02, z * 1.9], 0.032, legC);
    r2[5] = ph;
    P.push(r2);
    P.push(['ball', [sx * 0.42, 0.03, z * 1.9], [0.05, 0.04, 0.06], legC, [0, 0, 0], ph]);
  }
  if (kind === 'leader') {
    // a red scarf, a leaf flag on a twig
    P.push(['torus', [0, 0.36, 0.14], [0.2, 0.2, 0.6], '#ff3d5a', [Math.PI / 2 - 0.3, 0, 0]]);
    P.push(['cone', [0.08, 0.3, -0.02], [0.08, 0.2, 0.03], '#ff3d5a', [0.4, 0, 2.6]]);
    P.push(rod([0.16, 0.5, -0.3], [0.3, 1.6, -0.5], 0.03, '#8a5a3a'));
    P.push(['ball', [0.5, 1.45, -0.5], [0.26, 0.16, 0.03], (x, y) => (y > 1.45 ? '#7ad06a' : '#5cc94a'), [0, 0, 0.2]]);
    P.push(['ball', [0, 0.88, 0.26], [0.16, 0.06, 0.16], '#ffd23f']);
  }
  return P;
}
const ANT_BALL = new T.SphereGeometry(1, 10, 7),
  ANT_DOT = new T.SphereGeometry(1, 6, 4),
  ANT_ROD = new T.CylinderGeometry(1, 1, 1, 5);
// the workers come in hundreds: same look, far fewer triangles
export const antGeo = (kind) =>
  merge(
    antParts(kind).map((p) => {
      if (p[0] === 'ball') return [Math.max(...p[2]) < 0.09 ? ANT_DOT : ANT_BALL, ...p.slice(1)];
      if (p[0] === 'cyl') return [ANT_ROD, ...p.slice(1)];
      return p;
    }),
  );

// legs swing per instance: aPhase (gait offset) and aMove (0 standing … 1 marching)
export function antMaterials(shared) {
  const leg = `
    if (abs(flap) > 0.5) {
      float g = sin(uTime * 17.0 + aPhase) * flap;
      transformed.z += g * 0.16 * aMove;
      transformed.y += max(0.0, cos(uTime * 17.0 + aPhase) * flap) * 0.08 * aMove;
    }
    transformed.y += abs(sin(uTime * 17.0 + aPhase)) * 0.035 * aMove;`;
  const fill = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.05, envMapIntensity: 1.4 });
  fill.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = 'attribute float flap; attribute float aPhase; attribute float aMove; uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + leg);
    // a soft blue-grey rim so black ants still read on dark soil and in shadow
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rimK = pow(1.0 - clamp(dot(normalize(normal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 2.4);
      totalEmissiveRadiance += vec3(0.42, 0.52, 0.68) * rimK * 0.38;`,
    );
  };
  const ink = new T.MeshBasicMaterial({ color: '#3c4250', side: T.BackSide });
  ink.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader =
      'attribute vec3 outlineNormal; attribute float flap; attribute float aPhase; attribute float aMove; uniform float uTime;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + leg + '\n transformed += outlineNormal * 0.022;');
  };
  return { fill, ink };
}

// ── foods (built about unit size, scaled to the food's size by the view) ──
const dots = (n, f, r, c, y0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = i * 2.39996,
    k = Math.sqrt((i + 0.5) / n);
  return ['ball', f(Math.cos(a) * k * r, Math.sin(a) * k * r, i, y0), [0.05, 0.05, 0.05], c];
});
export const FOOD_PARTS = {
  crumb: [
    ['lowball', [0, 0.32, 0], [0.5, 0.34, 0.42], '#e7b866'],
    ['lowball', [0.18, 0.5, 0.1], [0.24, 0.18, 0.2], '#f3d28e'],
    ['lowball', [-0.2, 0.2, -0.15], [0.22, 0.16, 0.2], '#c98f45'],
  ],
  popcorn: [[0, 0.3, 0], [0.22, 0.42, 0.12], [-0.2, 0.38, 0.1], [0.05, 0.5, -0.18], [0.02, 0.62, 0.06]].map(([x, y, z], i) => ['ball', [x, y, z], [0.24, 0.22, 0.24], i === 0 ? '#ffd76a' : '#fffaf0']),
  sugar: [
    ['rbox', [0, 0.4, 0], [0.8, 0.8, 0.8], '#ffffff'],
    ['box', [0.18, 0.81, 0.1], [0.14, 0.02, 0.14], '#e8f8ff'],
    ['box', [-0.2, 0.81, -0.18], [0.08, 0.02, 0.08], '#e8f8ff'],
  ],
  blueberry: [
    ['ball', [0, 0.45, 0], [0.46, 0.44, 0.46], '#4a5ad0'],
    ['ball', [-0.14, 0.62, 0.3], [0.12, 0.08, 0.06], '#8a9af0'],
    ['cone', [0, 0.9, 0], [0.14, 0.08, 0.14], '#2a2f7a'],
  ],
  gummy: [
    ['ball', [0, 0.35, 0], [0.32, 0.36, 0.26], '#ff4d6a'],
    ['ball', [0, 0.78, 0], [0.26, 0.24, 0.22], '#ff4d6a'],
    ['ball', [-0.18, 0.98, 0], [0.09, 0.09, 0.07], '#ff4d6a'],
    ['ball', [0.18, 0.98, 0], [0.09, 0.09, 0.07], '#ff4d6a'],
    ['ball', [-0.3, 0.45, 0.05], [0.1, 0.16, 0.1], '#ff4d6a'],
    ['ball', [0.3, 0.45, 0.05], [0.1, 0.16, 0.1], '#ff4d6a'],
    ['ball', [-0.14, 0.08, 0.04], [0.12, 0.1, 0.12], '#ff4d6a'],
    ['ball', [0.14, 0.08, 0.04], [0.12, 0.1, 0.12], '#ff4d6a'],
    ['ball', [-0.08, 0.62, 0.18], [0.07, 0.1, 0.04], '#ffb0c0'],
  ],
  cookie: [
    ['disc', [0, 0.12, 0], [0.5, 0.22, 0.5], '#e0a45a'],
    ['disc', [0, 0.235, 0], [0.46, 0.02, 0.46], '#eab46a'],
    ...dots(9, (x, z) => [x, 0.25, z], 0.38, '#5a3220'),
  ],
  grape: [
    ['ball', [0, 0.48, 0], [0.42, 0.48, 0.42], '#9a4ad0'],
    ['ball', [-0.12, 0.7, 0.28], [0.1, 0.12, 0.05], '#d0a0ff'],
    ['cyl', [0.03, 1.0, 0], [0.04, 0.18, 0.04], '#6a8a3a', [0, 0, 0.3]],
  ],
  strawberry: [
    ['ball', [0, 0.66, 0], [0.48, 0.4, 0.48], (x, y, z) => ((Math.floor(y * 11) + Math.floor((Math.atan2(z, x) + 4) * 2.6)) % 3 === 0 ? '#ffe08a' : '#ff3d4a')],
    ['cone', [0, 0.32, 0], [0.44, 0.64, 0.44], (x, y, z) => ((Math.floor(y * 11) + Math.floor((Math.atan2(z, x) + 4) * 2.6)) % 3 === 0 ? '#ffe08a' : '#ff3d4a'), [Math.PI, 0, 0]],
    ...Array.from({ length: 5 }, (_, i) => ['cone4', [Math.cos(i * 1.26) * 0.2, 1.02, Math.sin(i * 1.26) * 0.2], [0.12, 0.3, 0.05], '#4fc04a', [Math.sin(i * 1.26) * 1.3, 0, -Math.cos(i * 1.26) * 1.3]]),
    ['cyl', [0, 1.14, 0], [0.04, 0.18, 0.04], '#3a8a3a'],
  ],
  pretzel: [
    ['torus', [-0.2, 0.16, 0.08], [0.32, 0.32, 1.4], '#b5652e', [Math.PI / 2, 0, 0]],
    ['torus', [0.2, 0.16, 0.08], [0.32, 0.32, 1.4], '#b5652e', [Math.PI / 2, 0, 0]],
    ['torus', [0, 0.16, -0.22], [0.36, 0.26, 1.4], '#c4733a', [Math.PI / 2, 0, 0]],
    ...dots(8, (x, z) => [x, 0.24, z], 0.5, '#ffffff'),
  ],
  cheese: [
    ['tri', [0, 0.28, 0], [0.58, 0.56, 0.58], (x, y, z) => (((x * 7 + z * 5 + y * 3) % 1 + 1) % 1 < 0.12 ? '#f0b020' : '#ffd24a'), [0, 0.5, 0]],
    ['ball', [0.2, 0.3, 0.2], [0.1, 0.1, 0.05], '#e8a818'],
    ['ball', [-0.1, 0.4, 0.27], [0.07, 0.07, 0.04], '#e8a818'],
  ],
  donut: [
    ['torus', [0, 0.2, 0], [0.42, 0.42, 1.2], '#e0a45a', [Math.PI / 2, 0, 0]],
    ['torus', [0, 0.27, 0], [0.42, 0.42, 0.7], '#ff8fc4', [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 14 }, (_, i) => ['box', [Math.cos(i * 0.45) * 0.42, 0.34, Math.sin(i * 0.45) * 0.42], [0.08, 0.025, 0.025], ['#ffffff', '#4ad0ff', '#ffd23f', '#7ad06a'][i % 4], [0, i, 0]]),
  ],
  sandwich: [
    ['tri', [0, 0.08, 0], [0.62, 0.16, 0.62], '#f3d28e', [0, 0.5, 0]],
    ['tri', [0, 0.2, 0], [0.66, 0.1, 0.66], '#7ad06a', [0, 0.5, 0]],
    ['tri', [0, 0.28, 0], [0.6, 0.08, 0.6], '#ff6a5a', [0, 0.5, 0]],
    ['tri', [0, 0.35, 0], [0.62, 0.06, 0.62], '#ffd24a', [0, 0.5, 0]],
    ['tri', [0, 0.46, 0], [0.62, 0.16, 0.62], '#f3d28e', [0, 0.5, 0]],
    ['tri', [0, 0.545, 0], [0.56, 0.02, 0.56], '#c98f45', [0, 0.5, 0]],
  ],
  cupcake: [
    ['taper', [0, 0.22, 0], [0.4, 0.44, 0.4], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 3) % 2 ? '#6ad0ff' : '#ffffff'), [Math.PI, 0, 0]],
    ['ball', [0, 0.5, 0], [0.46, 0.18, 0.46], '#ffc8e2'],
    ['cone', [0, 0.72, 0], [0.38, 0.4, 0.38], '#ffb3d6'],
    ['ball', [0, 0.95, 0], [0.11, 0.11, 0.11], '#ff3d4a'],
    ...dots(8, (x, z) => [x, 0.62, z], 0.36, '#ffd23f'),
  ],
  cake: [
    ['tri', [0, 0.2, 0], [0.62, 0.4, 0.62], (x, y) => (y > 0.24 && y < 0.3 ? '#ff6a8a' : '#fff3e0'), [0, 0.5, 0]],
    ['tri', [0, 0.42, 0], [0.64, 0.06, 0.64], '#ffffff', [0, 0.5, 0]],
    ['cone', [0.1, 0.56, 0], [0.12, 0.22, 0.12], '#ff3d4a', [Math.PI, 0, 0]],
    ['ball', [0.1, 0.62, 0], [0.12, 0.06, 0.12], '#ff3d4a'],
  ],
  pizza: [
    ['tri', [0, 0.06, 0], [0.62, 0.1, 0.62], '#ffd24a', [0, 0.5, 0]],
    ['cyl', [-0.29, 0.1, 0], [0.07, 0.6, 0.07], '#e0a45a', [Math.PI / 2, 0, 0]],
    ...[[0.05, 0.1], [-0.12, -0.15], [-0.1, 0.22], [0.22, 0]].map(([x, z]) => ['disc', [x, 0.12, z], [0.09, 0.02, 0.09], '#e8483f']),
    ...[[0.1, -0.1], [-0.15, 0.05]].map(([x, z]) => ['box', [x, 0.13, z], [0.08, 0.02, 0.03], '#4fc04a', [0, x * 9, 0]]),
  ],
  watermelon: [
    ['halfdisc', [0, 0.34, 0], [0.5, 0.18, 0.5], (x, y, z) => (Math.hypot(x, z) > 0.44 ? '#3a9a3a' : Math.hypot(x, z) > 0.4 ? '#c8f0a0' : '#ff4d5e'), [Math.PI / 2, 0, 0]],
    ...Array.from({ length: 7 }, (_, i) => ['ball', [Math.cos(0.4 + i * 0.4) * 0.27, 0.34 + Math.sin(0.4 + i * 0.4) * 0.27, 0.1], [0.03, 0.045, 0.03], '#2a1a10']),
  ],
};
export const foodGeo = (kind) => merge(FOOD_PARTS[kind]);

// ── the world's big things (real size: an ant is 1) ──
export function grassBlade() {
  const g = new T.ConeGeometry(1, 1, 6, 3);
  g.translate(0, 0.5, 0);
  // curve the tip over
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) * 0.3 + y * y * 0.25);
  }
  g.computeVertexNormals();
  return merge([[g, [0, 0, 0], [1, 1, 1], (x, y) => (y > 0.7 ? '#9ee06a' : y > 0.35 ? '#6cc44a' : '#4fa83a')]]);
}
export const PROP_PARTS = {
  sneaker: [
    ['rbox', [0, 1.4, 0], [14, 2.8, 26], '#ffffff'],
    ['rbox', [0, 2.9, 1], [13, 0.4, 24], '#ff8a5a'],
    ['rbox', [0, 6.5, -3], [12.4, 7.5, 17], (x, y, z) => (Math.abs(z + 3) < 1.6 && y > 4 ? '#ffd23f' : '#4a8ff0')],
    ['ball', [0, 4.8, 8.5], [6.2, 3.4, 6], '#4a8ff0'],
    ['ball', [0, 4.6, 10.6], [5, 2.4, 3], '#ffffff'],
    ['rbox', [0, 10.2, -2], [8, 1.2, 10], '#ffffff'],
    ...[0, 1, 2, 3].map((i) => ['cyl', [0, 8.9 + i * 0.2, 4 - i * 2.4], [0.3, 9, 0.3], '#ffffff', [0, 0, Math.PI / 2]]),
    ['rbox', [6.25, 6, -4], [0.3, 3, 9], '#ffffff', [0, 0, 0]],
    ['rbox', [-6.25, 6, -4], [0.3, 3, 9], '#ffffff'],
  ],
  cup: [
    ['taper', [0, 4.2, 0], [4, 12, 4], (x, y, z) => (Math.abs(z) < 0.5 ? '#ffffff' : '#ff5a5a'), [Math.PI / 2, 0, 0]],
    ['torus', [0, 4.2, -6], [4, 4, 2], '#ffffff', [0, 0, 0]],
    rod([1, 5, -6], [3, 9, -14], 0.5, '#ffd23f'),
    ['disc', [0, 0.05, -9], [5, 0.1, 3], '#ff9a6a'],
  ],
  basket: [
    ['rbox', [0, 4, 0], [13, 8, 11], (x, y, z) => ((Math.floor(y * 1.2) + Math.floor((x + z) * 0.8)) % 2 ? '#c98f45' : '#b5753a')],
    ['rbox', [0, 8.2, 0], [13.6, 0.8, 11.6], '#a5652e'],
    ['torus', [0, 8.5, 0], [6, 7, 1.5], '#b5753a', [0, Math.PI / 2, 0]],
    ['rbox', [0, 8.8, 2], [10, 1, 5], (x, z) => '#ff5a5a'],
  ],
  stone: [
    ['lowball', [0, 2, 0], [5, 3.2, 4.4], '#b8b0a6'],
    ['lowball', [2, 1.2, 2], [2.4, 1.6, 2], '#a8a096'],
  ],
  pot: [
    ['taper', [0, 5, 0], [7.5, 10, 7.5], (x, y) => (y > 8.6 ? '#e8865a' : '#d8704a'), [Math.PI, 0, 0]],
    ['torus', [0, 9.8, 0], [7.4, 7.4, 2], '#e8865a', [Math.PI / 2, 0, 0]],
    ['disc', [0, 9.7, 0], [6.6, 0.3, 6.6], '#6a4a30'],
    ['cyl', [0, 16, 0], [0.6, 12, 0.6], '#4fa83a'],
    ...Array.from({ length: 5 }, (_, i) => ['ball', [Math.cos(i * 1.3) * 4, 13 + i * 2.4, Math.sin(i * 1.3) * 4], [4, 0.4, 2.2], '#6cc44a', [0, -i * 1.3, 0.3]]),
    ['ball', [0, 22.5, 0], [3.2, 2.4, 3.2], '#ff6a8a'],
    ['ball', [0, 23.4, 0], [1.4, 1.2, 1.4], '#ffd23f'],
  ],
  pot2: [
    ['taper', [0, 6, 0], [8.5, 12, 8.5], '#7ab8e8', [Math.PI, 0, 0]],
    ['torus', [0, 11.8, 0], [8.4, 8.4, 2], '#a8d4f0', [Math.PI / 2, 0, 0]],
    ['disc', [0, 11.6, 0], [7.6, 0.3, 7.6], '#6a4a30'],
    ...Array.from({ length: 6 }, (_, i) => ['cone', [Math.cos(i) * 3, 18, Math.sin(i) * 3], [1.4, 14, 1.4], '#4fa83a', [Math.sin(i) * 0.25, 0, -Math.cos(i) * 0.25]]),
    ...Array.from({ length: 3 }, (_, i) => ['ball', [Math.cos(i * 2.1) * 3.4, 20 + i, Math.sin(i * 2.1) * 3.4], [1.4, 1.4, 1.4], '#ff4d4d']),
  ],
  can: [
    ['cyl', [0, 5, 0], [5.5, 10, 5.5], '#5cc94a'],
    ['torus', [0, 10, 0], [5.4, 5.4, 1.5], '#4fa83a', [Math.PI / 2, 0, 0]],
    rod([4, 3, 0], [12, 10, 0], 1.0, '#5cc94a'),
    ['cone', [12.5, 10.5, 0], [1.8, 1.8, 1.8], '#ffd23f', [0, 0, -2.2]],
    ['torus', [-3, 11, 0], [4, 4, 2], '#4fa83a', [0, 0, 0]],
  ],
  sprinkler: [
    ['disc', [0, 0.4, 0], [2.4, 0.8, 2.4], '#4a5560'],
    ['cyl', [0, 1.6, 0], [0.5, 2.4, 0.5], '#c4ccd4'],
  ],
  trunk: [
    ['cyl', [0, 30, 0], [9, 60, 9], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 4 + y * 0.15) % 2 ? '#8a5a3a' : '#7a4e32')],
    ...Array.from({ length: 5 }, (_, i) => ['cone', [Math.cos(i * 1.25) * 9, 1.5, Math.sin(i * 1.25) * 9], [3, 6, 3], '#7a4e32', [Math.sin(i * 1.25) * 1.2, 0, -Math.cos(i * 1.25) * 1.2]]),
    ['lowball', [6, 3, 7], [2, 1, 2], '#5cc94a'],
  ],
  bench: [
    ['rbox', [0, 14, 0], [2.6, 28, 2.6], '#3f4a57'],
    ['rbox', [0, 28.5, -6], [5, 1.5, 30], '#c98f45'],
  ],
  slipper: [
    ['rbox', [0, 1.5, 0], [13, 3, 24], '#ffb3d6'],
    ['ball', [0, 5, 5], [6.6, 4, 7], '#ff8fc4'],
    ['ball', [0, 9, 6], [3, 3, 3], '#ffffff'],
    ['ball', [-1.4, 9.4, 8.4], [0.8, 0.8, 0.6], '#1d2430'],
    ['ball', [1.4, 9.4, 8.4], [0.8, 0.8, 0.6], '#1d2430'],
    ['ball', [-2.4, 11.2, 5.4], [1.1, 1.6, 0.8], '#ffffff'],
    ['ball', [2.4, 11.2, 5.4], [1.1, 1.6, 0.8], '#ffffff'],
  ],
  broom: [
    ['cone', [0, 5, 0], [6, 10, 3], (x) => (Math.floor((x + 9) * 2) % 2 ? '#e8c36a' : '#d8b05a')],
    ['cyl', [0, 30, 0], [0.8, 40, 0.8], '#c0563a'],
    ['rbox', [0, 10.5, 0], [8, 1.5, 3.4], '#e84a4a'],
  ],
};
export const propGeo = (id) => merge(PROP_PARTS[id]);

// ── critters (cute) ──
export const CRITTER_PARTS = {
  bird: [
    ['ball', [0, 0, 0], [2.2, 2.0, 2.8], '#c98f5a'],
    ['ball', [0, -0.4, 1.0], [1.7, 1.5, 1.8], '#ffe6c4'],
    ['ball', [0, 1.4, 2.2], [1.6, 1.5, 1.5], '#c98f5a'],
    ['cone', [0, 1.2, 3.8], [0.5, 1.0, 0.4], '#ffb02e', [Math.PI / 2, 0, 0]],
    ...eyes(0.7, 1.7, 3.3, 0.42),
    ['ball', [2.6, 0.4, -0.2], [2.4, 0.3, 1.3], '#a5683a', [0, 0, -0.2], 1],
    ['ball', [-2.6, 0.4, -0.2], [2.4, 0.3, 1.3], '#a5683a', [0, 0, 0.2], 1],
    ['ball', [0, 0.4, -3], [1.0, 0.3, 1.4], '#a5683a'],
  ],
  spider: [
    ['ball', [0, 1.0, -0.6], [1.0, 0.9, 1.1], '#8a5ad0'],
    ['ball', [0, 1.0, 0.6], [0.8, 0.75, 0.7], '#a070e0'],
    ...eyes(0.3, 1.25, 1.2, 0.22),
    ...[-1, 1].flatMap((sx) => [-0.6, -0.2, 0.2, 0.6].map((z) => rod([sx * 0.5, 1.0, z], [sx * 1.8, 0.1, z * 2.2], 0.08, '#5a3a90'))),
  ],
  ladybug: [
    ['half', [0, 0, 0], [1.4, 1.1, 1.6], (x, y, z) => (Math.abs(x) < 0.06 ? '#1d2430' : (Math.floor(x * 2.2 + 9) + Math.floor(z * 2.2 + 9)) % 3 === 0 && Math.hypot(x, z) < 1.2 && y > 0.3 ? '#1d2430' : '#ff3d3d')],
    ['ball', [0, 0.3, 1.5], [0.7, 0.6, 0.5], '#1d2430'],
    ...eyes(0.28, 0.5, 1.9, 0.18),
  ],
  snail: [
    ['ball', [0, 0.4, 0.6], [0.9, 0.5, 2.2], '#c8e08a'],
    ['ball', [0, 1.5, -0.2], [1.6, 1.6, 0.9], (x, y, z) => (Math.floor(Math.hypot(x, y - 1.5) * 3) % 2 ? '#e8a05a' : '#f0c07a')],
    rod([-0.2, 0.8, 2.4], [-0.3, 1.8, 2.7], 0.08, '#c8e08a'),
    rod([0.2, 0.8, 2.4], [0.3, 1.8, 2.7], 0.08, '#c8e08a'),
    ['ball', [-0.3, 1.85, 2.7], [0.22, 0.22, 0.22], '#ffffff'],
    ['ball', [0.3, 1.85, 2.7], [0.22, 0.22, 0.22], '#ffffff'],
    ['ball', [-0.3, 1.85, 2.88], [0.1, 0.1, 0.06], '#1d2430'],
    ['ball', [0.3, 1.85, 2.88], [0.1, 0.1, 0.06], '#1d2430'],
  ],
  frog: [
    ['ball', [0, 1.6, 0], [2.4, 1.6, 2.2], '#5cc94a'],
    ['ball', [0, 1.2, 0.8], [1.8, 1.0, 1.6], '#c8f0a0'],
    ...eyes(1.0, 3.0, 0.9, 0.62),
    ['torus', [0, 1.9, 1.9], [0.9, 0.5, 0.5], '#2a6a2a', [0.3, 0, Math.PI]],
    ...[-1, 1].map((sx) => ['ball', [sx * 2.2, 0.5, 0.6], [1.0, 0.5, 1.6], '#4fb84a']),
  ],
  foot: [], // the sneaker prop, scaled up
};
export const critterGeo = (id) => merge(CRITTER_PARTS[id]);

// ── the anthill ──
export function anthillGeo() {
  const P = [
    ['cone24', [0, 2.2, 0], [7, 4.4, 7], (x, y, z) => ((Math.floor(y * 3) + Math.floor((Math.atan2(z, x) + 4) * 5)) % 2 ? '#d9a46a' : '#c99458')],
    ['disc', [0, 3.6, 0], [2.0, 0.6, 2.0], '#c99458'],
    ['disc', [0, 3.95, 0], [1.4, 0.1, 1.4], '#3a2418'],
  ];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996,
      r = 6 + (i % 4) * 1.1;
    P.push(['lowball', [Math.cos(a) * r, 0.3, Math.sin(a) * r], [0.5, 0.35, 0.45], i % 3 ? '#d9a46a' : '#b8865a']);
  }
  // a little sign with a flag
  P.push(rod([5.2, 0, 3], [5.2, 6, 3], 0.18, '#8a5a3a'));
  P.push(['box', [6.6, 5.4, 3], [2.6, 1.6, 0.1], '#ffd23f']);
  P.push(['ball', [6.2, 5.5, 3.06], [0.36, 0.36, 0.05], '#e08a46']);
  return merge(P);
}

// ══ v0.2 additions ══════════════════════════════════════
Object.assign(FOOD_PARTS, {
  nectar: [
    ['ball', [0, 0.42, 0], [0.42, 0.42, 0.42], '#ffc83d'],
    ['cone', [0, 0.95, 0], [0.18, 0.3, 0.18], '#ffc83d'],
    ['ball', [-0.14, 0.6, 0.3], [0.1, 0.13, 0.05], '#fff6c8'],
  ],
  dew: [
    ['ball', [0, 0.45, 0], [0.45, 0.45, 0.45], '#9ff0ff'],
    ['cone', [0, 1.0, 0], [0.2, 0.35, 0.2], '#9ff0ff'],
    ['ball', [-0.15, 0.62, 0.32], [0.12, 0.16, 0.05], '#ffffff'],
  ],
  tomato: [
    ['ball', [0, 0.45, 0], [0.5, 0.44, 0.5], '#ff4433'],
    ...Array.from({ length: 5 }, (_, i) => ['cone4', [Math.cos(i * 1.26) * 0.16, 0.9, Math.sin(i * 1.26) * 0.16], [0.08, 0.28, 0.04], '#4fc04a', [Math.sin(i * 1.26) * 1.4, 0, -Math.cos(i * 1.26) * 1.4]]),
    ['ball', [-0.16, 0.6, 0.36], [0.1, 0.12, 0.05], '#ffb0a0'],
  ],
  moonberry: [
    ['ball', [0, 0.5, 0], [0.5, 0.5, 0.5], '#8a6aff'],
    ...Array.from({ length: 9 }, (_, i) => {
      const a = i * 2.39996,
        y = 0.2 + (i / 9) * 0.6;
      const r = Math.sqrt(Math.max(0, 0.25 - (y - 0.5) ** 2)) + 0.01;
      return ['ball', [Math.cos(a) * r, y, Math.sin(a) * r], [0.05, 0.05, 0.05], '#fffbd0'];
    }),
    ['ball', [-0.16, 0.68, 0.34], [0.1, 0.13, 0.05], '#d8ccff'],
    ['cyl', [0, 1.05, 0], [0.04, 0.2, 0.04], '#6a8a3a'],
    ['ball', [0.12, 1.12, 0], [0.16, 0.05, 0.08], '#7ad06a'],
  ],
});
Object.assign(PROP_PARTS, {
  tomato: [
    ['cyl', [0, 14, 0], [0.7, 28, 0.7], '#4fa83a'],
    rod([0, 0, 2], [0, 30, 2], 0.45, '#c98f45'),
    ...Array.from({ length: 7 }, (_, i) => ['ball', [Math.cos(i * 0.9) * 4, 8 + i * 3, Math.sin(i * 0.9) * 4], [4, 0.5, 2.2], '#5cc94a', [0, -i * 0.9, 0.3]]),
    ...Array.from({ length: 5 }, (_, i) => ['ball', [Math.cos(i * 1.4 + 0.5) * 3, 10 + i * 3.5, Math.sin(i * 1.4 + 0.5) * 3], [1.8, 1.7, 1.8], i % 2 ? '#ff4433' : '#ff7a3d']),
  ],
  compost: [
    ['cone24', [0, 7, 0], [11, 14, 11], (x, y, z) => ((Math.floor(y * 0.8) + Math.floor((Math.atan2(z, x) + 4) * 3)) % 2 ? '#6a4a30' : '#5a3e28')],
    ['box', [3, 12, 4], [4, 0.6, 2], '#ff9a3d', [0.4, 0.5, 0.2]],
    ['ball', [-4, 9, 5], [2.4, 1.4, 1.8], '#a6d46a'],
    ['box', [5, 6, -4], [5, 0.5, 2.5], '#fff0c8', [0.2, 1.2, 0.5]],
    ['disc', [-2, 10, -6], [2, 0.3, 2], '#ffd23f', [0.6, 0, 0.3]],
  ],
  eggshell: [
    ['half', [0, 0, 0], [6, 5, 6], (x, y, z) => (y > 3.6 ? '#fff6e6' : '#f4e4cc')],
    ['half', [0, 0.1, 0], [5.4, 4.6, 5.4], '#fff3e0'],
  ],
  chairleg: [
    ['cyl', [0, 40, 0], [3, 80, 3], (x, y) => (Math.floor(y * 0.2) % 2 ? '#c98f45' : '#b5753a')],
    ['disc', [0, 0.6, 0], [4, 1.2, 4], '#8a5a3a'],
  ],
  mushroomBig: [
    ['cyl', [0, 5, 0], [2.2, 10, 2.2], '#fff6e6'],
    ['half', [0, 9, 0], [8, 6, 8], (x, y, z) => (Math.hypot(x, z) % 3 < 0.8 && y > 11 ? '#ffffff' : '#ff4d5e')],
  ],
});
Object.assign(CRITTER_PARTS, {
  bee: [
    ['ball', [0, 0, 0], [1.4, 1.2, 1.8], (x, y, z) => (Math.floor((z + 9) * 1.6) % 2 ? '#ffd23f' : '#2a2418')],
    ['ball', [0, 0.3, 1.9], [0.9, 0.9, 0.9], '#2a2418'],
    ...eyes(0.4, 0.5, 2.5, 0.3),
    ['ball', [1.4, 1.2, -0.2], [1.4, 0.2, 0.8], '#e8f8ff', [0, 0, -0.5], 1],
    ['ball', [-1.4, 1.2, -0.2], [1.4, 0.2, 0.8], '#e8f8ff', [0, 0, 0.5], 1],
    ['cone', [0, -0.2, -2.0], [0.3, 0.6, 0.3], '#2a2418', [-Math.PI / 2, 0, 0]],
  ],
  beetle: [
    ['half', [0, 0.3, 0], [2.2, 1.8, 2.6], (x) => (Math.abs(x) < 0.08 ? '#1d2430' : '#3a7a4a')],
    ['ball', [0, 0.6, 2.4], [1.1, 0.8, 0.8], '#24323a'],
    ...eyes(0.45, 0.9, 3.0, 0.3),
    ['ball', [0, 2.6, -4.6], [2.6, 2.6, 2.6], '#7a5a3a'],
  ],
  firefly: [
    ['ball', [0, 0, 0], [0.5, 0.4, 0.9], '#3a3020'],
    ['ball', [0, -0.1, -0.7], [0.45, 0.45, 0.55], '#fff27a'],
    ...eyes(0.2, 0.2, 0.75, 0.16),
    ['ball', [0.6, 0.35, 0], [0.7, 0.1, 0.35], '#e8f8ff', [0, 0, -0.4], 1],
    ['ball', [-0.6, 0.35, 0], [0.7, 0.1, 0.35], '#e8f8ff', [0, 0, 0.4], 1],
  ],
  cricket: [
    ['ball', [0, 0.8, 0], [0.8, 0.7, 1.8], '#5a8a3a'],
    ['ball', [0, 1.1, 1.6], [0.7, 0.7, 0.7], '#6a9a4a'],
    ...eyes(0.3, 1.3, 2.1, 0.22),
    rod([0.6, 0.8, -0.6], [1.2, 2.2, -2.0], 0.12, '#4a7a2a'),
    rod([-0.6, 0.8, -0.6], [-1.2, 2.2, -2.0], 0.12, '#4a7a2a'),
    rod([0.2, 1.5, 2.0], [0.8, 2.8, 3.8], 0.04, '#4a7a2a'),
    rod([-0.2, 1.5, 2.0], [-0.8, 2.8, 3.8], 0.04, '#4a7a2a'),
  ],
});
// a red-kingdom mound (or your outpost once captured): flag colour is set by the view
export function redNestGeo(n) {
  const R = n.mound;
  const P = [
    ['cone24', [0, R * 0.31, 0], [R, R * 0.62, R], (x, y, z) => ((Math.floor(y * 2.5) + Math.floor((Math.atan2(z, x) + 4) * 5)) % 2 ? '#c98a5a' : '#b87a4e')],
    ['disc', [0, R * 0.56, 0], [R * 0.28, 0.4, R * 0.28], '#3a2418'],
  ];
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39996,
      r = R * (0.95 + (i % 4) * 0.12);
    P.push(['lowball', [Math.cos(a) * r, 0.3, Math.sin(a) * r], [0.5, 0.35, 0.45], i % 3 ? '#c98a5a' : '#a86a3e']);
  }
  if (n.castle) {
    // the red castle in the tree hollow: bark walls, round towers, a gate
    P.push(['cyl', [0, 14, -6], [16, 28, 12], (x, y, z) => (Math.floor((Math.atan2(z + 6, x) + 4) * 4 + y * 0.12) % 2 ? '#8a5a3a' : '#7a4e32')]);
    P.push(['half', [0, 4, 4.5], [7, 9, 2], '#3a2418']);
    for (const sx of [-1, 1]) {
      P.push(['cyl', [sx * 8, 6, 3], [2.4, 12, 2.4], '#e8483f']);
      P.push(['cone', [sx * 8, 14, 3], [3, 4, 3], '#b8302c']);
      for (let k = 0; k < 4; k++) P.push(['box', [sx * 8 + Math.cos(k * 1.57) * 2.2, 12.3, 3 + Math.sin(k * 1.57) * 2.2], [0.8, 1, 0.8], '#e8483f']);
    }
    P.push(['box', [0, 13, 4], [10, 2, 1.5], '#e8483f']);
    for (let k = 0; k < 5; k++) P.push(['box', [-4 + k * 2, 14.4, 4], [1, 1.2, 1.5], '#e8483f']);
  }
  return merge(P);
}
export function flagGeo(c = '#1d1f24', mark = '#ffd23f') {
  return merge([
    ['cyl', [0, 3.5, 0], [0.18, 7, 0.18], '#8a5a3a'],
    ['ball', [0, 7.1, 0], [0.35, 0.35, 0.35], '#ffd23f'],
    ['box', [1.6, 6, 0], [3, 1.9, 0.08], c],
    ['ball', [1.4, 6, 0.06], [0.45, 0.45, 0.05], mark],
    ['ball', [1.4, 6, -0.06], [0.45, 0.45, 0.05], mark],
  ]);
}

// ── kitchen at ant scale ──
// every prop sits on y=0; things face +x (toward the middle of the room) unless rotated
Object.assign(PROP_PARTS, {
  tableLeg: [
    ['cyl', [0, 60, 0], [4.2, 120, 4.2], (x, y) => (Math.floor(y * 0.06) % 2 ? '#a8693a' : '#9a5e33')],
    ['cyl', [0, 3, 0], [5.4, 6, 5.4], '#7a4a2a'],
    ['disc', [0, 0.4, 0], [6.4, 0.8, 6.4], '#cfd5dc'],
  ],
  fridge: [
    // white body on little feet, a dark gap underneath and a slotted kick plate
    ['box', [0, 35, 0], [28, 58, 44], '#eef2f6'],
    ['box', [0, 3, 0], [24, 6, 40], '#15171c'],
    ['box', [13, 3.2, 0], [0.8, 3.6, 38], (x, y, z) => (Math.floor(z * 0.9) % 2 ? '#3a3f48' : '#2a2e36')],
    ...[-1, 1].flatMap((sz) => [-1, 1].map((sx) => ['cyl', [sx * 11, 3, sz * 19], [1.5, 6, 1.5], '#7a828c'])),
    ['box', [14.3, 40, 12], [1.2, 22, 2.4], '#b8c0ca'],
    ['box', [14.1, 36, 0], [0.3, 0.6, 44], '#c8d0d8'],
    ['rbox', [14.3, 48, -12], [0.8, 4, 6], '#ffd23f'],
    ['rbox', [14.3, 44, -6], [0.8, 3, 3], '#ff6a6a'],
  ],
  bowl: [
    ['taper', [0, 2.6, 0], [8, 5.2, 8], (x, y) => (y > 4.2 ? '#ffffff' : '#4a9be0'), [Math.PI, 0, 0]],
    ['disc', [0, 4.6, 0], [5.8, 0.4, 5.8], '#6a3e22'],
    ...Array.from({ length: 22 }, (_, i) => ['lowball', [Math.cos(i * 2.4) * (0.6 + (i % 4)) * 1.2, 5.1 + (i % 3) * 0.35, Math.sin(i * 2.4) * (0.6 + (i % 4)) * 1.2], [1.1, 0.75, 1.1], i % 3 ? '#9a5e33' : '#c4803e']),
    ['torus', [0, 5.1, 0], [7.4, 7.4, 1.6], '#ffffff', [Math.PI / 2, 0, 0]],
    ['rbox', [7.2, 3, 0], [0.4, 2.2, 4.6], '#ff8fc4'],
  ],
  cereal: [
    // a cereal box tipped on its side, open end at +x where the flakes spill out
    ['box', [0, 4, 0], [24, 8, 16], (x, y, z) => (x > 7 ? '#ffd23f' : z > 4 ? '#ff4d5e' : '#ff7a3d')],
    ['ball', [-3, 8.05, -1], [4.4, 0.1, 4.4], '#fff6e0'],
    ['ball', [-3, 8.1, -1], [2.6, 0.12, 2.6], '#ffa23a'],
    ['box', [12.05, 4, 0], [0.3, 6.6, 14.4], '#3a2418'],
    ['box', [15, 7.6, 3], [6, 0.4, 10], '#ffd23f', [0, 0.3, 0.6]],
  ],
  sugarBag: [
    ['rbox', [0, 6, 0], [12, 12, 9], (x, y) => (y > 8 ? '#ffffff' : y > 7 ? '#ff6a6a' : '#6ad0ff')],
    ['rbox', [0, 12.6, 0], [11, 1.6, 2], '#f2f2f2', [0.25, 0, 0]],
    ['box', [6.05, 3.2, 0], [0.4, 4.4, 5.6], '#24262c', [0, 0, 0.1]],
  ],
  broom: [
    // a fallen broom: the head lies on the tiles with its bristles fanned out, handle along the floor
    ['rbox', [0, 3, 0], [8, 6, 22], '#e84a4a'],
    ...Array.from({ length: 16 }, (_, i) => ['cyl6', [10, 1.8 + (i % 2) * 1.4, -10 + i * 1.33], [0.7, 14 + (i % 3) * 2, 0.7], i % 2 ? '#e8c36a' : '#d8a84a', [0, 0, Math.PI / 2 + (i % 3 - 1) * 0.05]]),
    ['cyl', [-26, 2.2, 0], [2, 44, 2], '#c0563a', [0, 0, Math.PI / 2]],
  ],
  mouseHole: [
    ['half', [0, 0, 0], [0.5, 8, 6.5], '#120e0c'],
    ['torus', [0.2, 0, 0], [7, 8.6, 1.6], '#8a5a3a', [0, Math.PI / 2, 0]],
    ['ball', [0.4, 1.4, 2.6], [0.5, 0.5, 0.5], '#fff6a0'],
    ['ball', [0.4, 1.4, 1.2], [0.5, 0.5, 0.5], '#fff6a0'],
  ],
  spoon: [
    ['box', [-6, 0.6, 0], [26, 0.8, 2.4], '#d8dde4', [0, 0, 0.03]],
    ['ball', [13, 1.4, 0], [6, 1.5, 4.2], '#e8edf2'],
    ['ball', [13, 2.6, 0], [5, 0.3, 3.4], '#aab4be'],
  ],
});
