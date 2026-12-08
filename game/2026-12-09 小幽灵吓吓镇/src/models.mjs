// 小幽灵吓吓镇 models: one merged geometry per thing, vertex colours, +z forward, feet on y = 0.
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

const cache = new Map();
export function geo(kind, fn) {
  if (!cache.has(kind)) cache.set(kind, merge(fn()));
  return cache.get(kind);
}

// ── the little ghost (≈1.3 tall at scale 1, floats; hem at y ≈ 0.06) ──
// The hem's four scallops ripple in the vertex shader (ghostMaterial / ghostOutline).
export function ghostBodyGeo() {
  if (cache.has('ghost:body')) return cache.get('ghost:body');
  const prof = [];
  // a round dome...
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * (Math.PI / 2);
    prof.push([0.57 * Math.sin(t), 0.76 + 0.56 * Math.cos(t)]);
  }
  // ...then a skirt that flares out to the hem
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    // a soft waist, then a flared hem
    prof.push([0.57 + 0.2 * t * t * t, 0.76 - 0.7 * t]);
  }
  const lathe = new T.LatheGeometry(prof.reverse().map(([r, y]) => new T.Vector2(r, y)), 48);
  const g = merge([
    [lathe, [0, 0, 0], [1, 1, 1], '#fbfaff'],
    ['half', [0, 0.4, 0], [0.56, 0.1, 0.56], '#cfc6ff', [Math.PI, 0, 0]],
  ]);
  cache.set('ghost:body', g);
  return g;
}
const HEM = `
  {
    float gA = atan(transformed.x, transformed.z);
    float gK = clamp((0.36 - transformed.y) / 0.3, 0.0, 1.0);
    float gW = sin(gA * 4.0 + uTime * 4.2);
    transformed.y += gW * 0.12 * gK;
    transformed.xz *= 1.0 + gK * (0.05 + 0.035 * sin(gA * 4.0 - uTime * 3.1));
  }`;
export function ghostMaterial(shared) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, emissive: '#8aa0ff', emissiveIntensity: 0.18 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + HEM);
  };
  return m;
}
export function ghostOutline(shared, width, color, opts = {}) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.uniforms.uW = { value: width };
    sh.vertexShader = 'attribute vec3 outlineNormal; uniform float uTime; uniform float uW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + HEM + '\ntransformed += outlineNormal * uW;');
  };
  return m;
}
// eyes are their own mesh (centred on y = 0) so they can blink
export const GHOST_EYES = () => [
  ['ball', [0.18, 0, 0.5], [0.09, 0.13, 0.06], '#1d2033', [-0.12, 0.36, 0]],
  ['ball', [-0.18, 0, 0.5], [0.09, 0.13, 0.06], '#1d2033', [-0.12, -0.36, 0]],
  ['lowball', [0.21, 0.05, 0.555], [0.033, 0.04, 0.02], '#ffffff'],
  ['lowball', [-0.15, 0.05, 0.565], [0.033, 0.04, 0.02], '#ffffff'],
];
export const GHOST_FACE = () => [
  ['ball', [0.33, 0.68, 0.45], [0.08, 0.045, 0.03], '#ffa3c4', [0, 0.65, 0]],
  ['ball', [-0.33, 0.68, 0.45], [0.08, 0.045, 0.03], '#ffa3c4', [0, -0.65, 0]],
];
export const GHOST_MOUTH = () => [['ball', [0, 0, 0], [0.065, 0.055, 0.03], '#3a1d2a'], ['ball', [0, -0.022, 0.012], [0.038, 0.022, 0.02], '#ff6f8a']];
export const GHOST_ARM = () => [['ball', [0.1, 0, 0], [0.16, 0.1, 0.12], '#f4f2ff']];

// ── townsfolk: chibi people, feet at y = 0, facing +z ────
const SKIN = ['#f5c9a6', '#e8b48a', '#c98d64'];
// a person = { body, leg, arm, hip: [x,y,z] per leg, sh: [x,y,z] per arm, h }
function human(o) {
  const H = o.h;
  const legL = 0.3 * H,
    torsoH = 0.3 * H,
    hr = 0.17 * H * (o.headK || 1);
  const wide = o.wide || 1;
  const tw = 0.34 * H * wide,
    td = 0.22 * H * Math.max(1, wide * 0.9);
  const ty = legL + torsoH / 2;
  const hy = legL + torsoH + hr * 0.82;
  const skin = o.skin || SKIN[0];
  const body = [
    ['rbox', [0, ty, 0], [tw, torsoH, td], o.top],
    ['rbox', [0, legL + 0.02 * H, 0], [tw * 0.96, 0.1 * H, td * 0.95], o.bottom],
    ['cyl', [0, legL + torsoH + 0.01 * H, 0], [0.05 * H, 0.06 * H, 0.05 * H], skin],
    ['hball', [0, hy, 0], [hr, hr * 0.98, hr * 0.94], skin],
    ...eyes(hr * 0.36, hy + hr * 0.02, hr * 0.8, hr * 0.17),
    ['ball', [hr * 0.6, hy - hr * 0.28, hr * 0.7], [hr * 0.14, hr * 0.08, hr * 0.05], '#ff9e9e', [0, 0.7, 0]],
    ['ball', [-hr * 0.6, hy - hr * 0.28, hr * 0.7], [hr * 0.14, hr * 0.08, hr * 0.05], '#ff9e9e', [0, -0.7, 0]],
    ['ball', [0, hy - hr * 0.42, hr * 0.86], [hr * 0.12, hr * 0.06, hr * 0.05], '#b8565a'],
    ...(o.extra ? o.extra({ H, legL, torsoH, hr, hy, ty, tw, td, skin }) : []),
  ];
  const lw = 0.065 * H;
  const leg = [
    ['cyl', [0, -legL / 2 + 0.02, 0], [lw, legL, lw], o.legC || o.bottom],
    ['rbox', [0, -legL + 0.035 * H, 0.03 * H], [lw * 1.9, 0.07 * H, lw * 3.2], o.shoes || '#3a3a44'],
  ];
  const armL = torsoH * 0.95;
  const arm = [
    ['cyl', [0, -armL / 2, 0], [lw * 0.85, armL, lw * 0.85], o.sleeve || o.top],
    ['hball', [0, -armL, 0], [lw * 1.1, lw * 1.1, lw * 1.1], skin],
    ...(o.hand ? o.hand({ H, armL, lw }) : []),
  ];
  return {
    h: H,
    body,
    leg,
    arm,
    hips: [
      [tw * 0.24, legL, 0],
      [-tw * 0.24, legL, 0],
    ],
    shs: [
      [tw / 2 + lw * 0.6, legL + torsoH * 0.92, 0],
      [-tw / 2 - lw * 0.6, legL + torsoH * 0.92, 0],
    ],
    legL,
  };
}
export const PEOPLE = {
  kid: () =>
    human({
      h: 1.0,
      headK: 1.15,
      top: '#ffd23f',
      bottom: '#3d7bff',
      legC: '#f5c9a6',
      shoes: '#ff5a5a',
      extra: ({ hr, hy, ty, td, H }) => [
        ['half', [0, hy + hr * 0.1, 0], [hr * 1.05, hr * 0.9, hr * 1.05], '#ff4f5e'],
        ['box', [0, hy + hr * 0.14, hr * 0.92], [hr * 1.2, 0.025, hr * 0.7], '#ff4f5e', [-0.12, 0, 0]],
        ['rbox', [0, ty + 0.02, -td * 0.75], [0.26 * H, 0.3 * H, 0.14 * H], '#56c94a'],
        ['ball', [0, hy + hr * 0.98, 0], [0.05, 0.05, 0.05], '#ffffff'],
      ],
    }),
  granny: () =>
    human({
      h: 1.22,
      wide: 1.12,
      top: '#a27ad8',
      bottom: '#6a4c8a',
      legC: '#6a4c8a',
      shoes: '#5a3a2a',
      skin: '#f2c8a8',
      extra: ({ hr, hy, ty, H, tw, td }) => [
        ['hball', [0, hy + hr * 0.08, -hr * 0.08], [hr * 1.04, hr * 0.92, hr * 1.02], '#dfe3ea'],
        ['ball', [0, hy + hr * 0.75, -hr * 0.55], [hr * 0.45, hr * 0.42, hr * 0.42], '#e9ecf2'],
        ['torus', [hr * 0.36, hy + hr * 0.04, hr * 0.92], [hr * 0.22, hr * 0.22, hr * 0.22], '#8a6a3a'],
        ['torus', [-hr * 0.36, hy + hr * 0.04, hr * 0.92], [hr * 0.22, hr * 0.22, hr * 0.22], '#8a6a3a'],
        ['rbox', [0, ty - 0.18 * H, 0], [tw * 1.1, 0.3 * H, td * 1.1], '#6a4c8a'],
        ...[-1, 0, 1].map((i) => ['ball', [i * tw * 0.12, ty + 0.05 * H, td * 0.5], [0.022, 0.022, 0.015], '#ffe066']),
      ],
      hand: ({ armL, H }) => [['cyl', [0, -armL - 0.22 * H, 0.06], [0.022, 0.5 * H, 0.022], '#8a5a3a'], ['torus', [0, -armL + 0.03 * H, 0.1], [0.06, 0.06, 0.06], '#8a5a3a', [0, Math.PI / 2, 0]]],
    }),
  jogger: () =>
    human({
      h: 1.55,
      top: '#3fd08a',
      bottom: '#2b2f3a',
      legC: '#e8b48a',
      skin: '#e8b48a',
      shoes: '#ff7a2a',
      sleeve: '#e8b48a',
      extra: ({ hr, hy, H }) => [
        ['hball', [0, hy + hr * 0.18, -hr * 0.05], [hr * 1.02, hr * 0.8, hr * 1.0], '#3a2a20'],
        ['torus', [0, hy + hr * 0.32, 0], [hr * 0.98, hr * 0.98, hr * 0.9], '#ff4f5e', [Math.PI / 2, 0, 0]],
        ['ball', [hr * 0.96, hy, 0], [0.03, 0.05, 0.05], '#ffffff'],
        ['ball', [-hr * 0.96, hy, 0], [0.03, 0.05, 0.05], '#ffffff'],
      ],
    }),
  guard: () =>
    human({
      h: 1.62,
      wide: 1.18,
      top: '#33507e',
      bottom: '#26385a',
      shoes: '#1d2430',
      extra: ({ hr, hy, ty, H, tw, td }) => [
        ['cyl', [0, hy + hr * 0.62, 0], [hr * 0.98, hr * 0.42, hr * 0.98], '#26385a'],
        ['box', [0, hy + hr * 0.42, hr * 0.82], [hr * 1.3, 0.03, hr * 0.55], '#1d2430'],
        ['ball', [0, hy + hr * 0.72, hr * 0.95], [0.05, 0.05, 0.02], '#ffd23f'],
        ['ball', [0, ty - 0.02 * H, td * 0.45], [tw * 0.42, 0.13 * H, td * 0.25], '#33507e'],
        ['box', [tw * 0.25, ty + 0.06 * H, td * 0.52], [0.07, 0.08, 0.02], '#ffd23f'],
        ['box', [0, ty - 0.12 * H, 0], [tw * 1.02, 0.035 * H, td * 1.04], '#1d2430'],
        ['ball', [0, hy - hr * 0.3, hr * 0.92], [hr * 0.32, hr * 0.08, hr * 0.06], '#4a3020'],
      ],
    }),
  couple: (look = 0) =>
    look
      ? human({
          h: 1.42,
          top: '#ff8fb0',
          bottom: '#ff8fb0',
          legC: '#f5c9a6',
          shoes: '#ffffff',
          extra: ({ hr, hy, ty, H, tw, td }) => [
            ['hball', [0, hy + hr * 0.1, -hr * 0.06], [hr * 1.06, hr * 0.94, hr * 1.04], '#5a3020'],
            ['rbox', [0, hy - hr * 0.45, -hr * 0.55], [hr * 1.7, hr * 1.4, hr * 0.5], '#5a3020'],
            ['cone24', [0, ty - 0.17 * H, 0], [tw * 0.78, 0.26 * H, td * 0.9], '#ff8fb0'],
            ['ball', [hr * 0.55, hy + hr * 0.72, hr * 0.2], [0.05, 0.05, 0.05], '#ffd23f'],
          ],
        })
      : human({
          h: 1.58,
          top: '#2fb5b0',
          bottom: '#3a4a6a',
          shoes: '#ffffff',
          extra: ({ hr, hy, ty, H, tw, td }) => [
            ['hball', [0, hy + hr * 0.22, -hr * 0.02], [hr * 1.03, hr * 0.78, hr * 1.02], '#2a2020'],
            ['ball', [hr * 0.3, hy + hr * 0.85, hr * 0.5], [hr * 0.4, hr * 0.18, hr * 0.3], '#2a2020', [0.4, 0, -0.3]],
            ['rbox', [0, ty + 0.13 * H, -td * 0.55], [tw * 0.7, 0.1 * H, td * 0.4], '#2fb5b0'],
          ],
        }),
  walker: () =>
    human({
      h: 1.4,
      wide: 1.1,
      top: '#e2453a',
      bottom: '#4a4a5a',
      shoes: '#2b2b33',
      extra: ({ hr, hy }) => [
        ...Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * TAU;
          return ['ball', [Math.sin(a) * hr * 0.78, hy + hr * 0.38 + Math.cos(i * 1.7) * hr * 0.15, Math.cos(a) * hr * 0.62 - hr * 0.12], [hr * 0.38, hr * 0.34, hr * 0.34], '#4a2a1a'];
        }),
        ['ball', [0, hy + hr * 0.75, -hr * 0.1], [hr * 0.6, hr * 0.35, hr * 0.6], '#4a2a1a'],
      ],
      hand: ({ armL }) => [['torus', [0, -armL - 0.03, 0.04], [0.05, 0.05, 0.05], '#3d9bff', [Math.PI / 2, 0, 0]]],
    }),
  // the delivery rider comes as one piece with the scooter
  rider: () => {
    const P = [
      ['rbox', [0, 0.36, 0], [0.36, 0.26, 1.3], '#f2f2f2'],
      ['rbox', [0, 0.52, -0.25], [0.42, 0.22, 0.6], '#ffb020'],
      ['rbox', [0, 0.56, 0.5], [0.32, 0.5, 0.16], '#ffb020', [0.2, 0, 0]],
      ['cyl', [0, 0.95, 0.56], [0.025, 0.4, 0.025], '#3a3a44', [0.25, 0, 0]],
      ['cyl', [0, 1.13, 0.6], [0.025, 0.6, 0.025], '#3a3a44', [0, 0, Math.PI / 2]],
      ['ball', [0, 0.82, 0.66], [0.09, 0.09, 0.05], '#fff6b0'],
      ['wheel', [0, 0.2, 0.55], [0.12, 0.2, 0.2], '#2b2b33'],
      ['wheel', [0, 0.2, -0.52], [0.12, 0.2, 0.2], '#2b2b33'],
      // the rider
      ['rbox', [0, 0.98, -0.18], [0.44, 0.46, 0.3], '#ff9a1a'],
      ['rbox', [0, 0.68, 0.0], [0.42, 0.14, 0.5], '#3a4a6a'],
      ['cyl', [0.15, 0.5, 0.25], [0.06, 0.3, 0.06], '#3a4a6a', [0.3, 0, 0]],
      ['cyl', [-0.15, 0.5, 0.25], [0.06, 0.3, 0.06], '#3a4a6a', [0.3, 0, 0]],
      ['cyl', [0.25, 1.05, 0.15], [0.05, 0.4, 0.05], '#ff9a1a', [1.1, 0, 0.1]],
      ['cyl', [-0.25, 1.05, 0.15], [0.05, 0.4, 0.05], '#ff9a1a', [1.1, 0, -0.1]],
      ['hball', [0, 1.42, -0.15], [0.24, 0.24, 0.23], SKIN[1]],
      ['half', [0, 1.46, -0.16], [0.27, 0.27, 0.27], '#ffb020'],
      ['box', [0, 1.47, 0.08], [0.36, 0.1, 0.06], '#9fe2ff', [-0.3, 0, 0]],
      ...eyes(0.085, 1.4, 0.05, 0.04),
      // the delivery box
      ['rbox', [0, 1.15, -0.62], [0.55, 0.5, 0.5], '#ff9a1a'],
      ['box', [0, 1.15, -0.36], [0.3, 0.22, 0.02], '#ffffff'],
      ['ball', [0, 1.15, -0.35], [0.06, 0.06, 0.02], '#ff9a1a'],
    ];
    return { h: 1.6, body: P, leg: null, arm: null, hips: [], shs: [] };
  },
  cat: () => ({
    h: 0.4,
    body: [
      ['ball', [0, 0.2, 0], [0.13, 0.12, 0.22], '#2b2d3a'],
      ['ball', [0, 0.32, 0.2], [0.12, 0.11, 0.11], '#2b2d3a'],
      ['cone', [0.07, 0.44, 0.2], [0.045, 0.08, 0.035], '#2b2d3a', [0, 0, -0.2]],
      ['cone', [-0.07, 0.44, 0.2], [0.045, 0.08, 0.035], '#2b2d3a', [0, 0, 0.2]],
      ['ball', [0.045, 0.34, 0.3], [0.03, 0.035, 0.015], '#ffd23f'],
      ['ball', [-0.045, 0.34, 0.3], [0.03, 0.035, 0.015], '#ffd23f'],
      ['ball', [0.045, 0.34, 0.31], [0.01, 0.025, 0.01], '#1d2430'],
      ['ball', [-0.045, 0.34, 0.31], [0.01, 0.025, 0.01], '#1d2430'],
      ['ball', [0, 0.31, 0.31], [0.015, 0.01, 0.01], '#ff9ec0'],
      ['cyl', [0, 0.38, -0.27], [0.025, 0.3, 0.025], '#2b2d3a', [-0.4, 0, 0]],
      ['ball', [0, 0.52, -0.33], [0.032, 0.032, 0.032], '#2b2d3a'],
      ...[
        [0.07, 0.12],
        [-0.07, 0.12],
        [0.07, -0.12],
        [-0.07, -0.12],
      ].map(([x, z]) => ['cyl', [x, 0.06, z], [0.03, 0.14, 0.03], '#2b2d3a']),
      ['torus', [0, 0.27, 0.16], [0.07, 0.07, 0.07], '#ff4f5e', [Math.PI / 2 - 0.4, 0, 0]],
    ],
    leg: null,
    arm: null,
    hips: [],
    shs: [],
  }),
  hunter: () =>
    human({
      h: 1.66,
      wide: 1.1,
      top: '#c9a66b',
      bottom: '#a5874f',
      legC: '#3a3a44',
      shoes: '#2b2b33',
      extra: ({ hr, hy, ty, H, tw, td }) => [
        ['cyl', [0, hy + hr * 0.55, 0], [hr * 1.7, 0.03, hr * 1.7], '#5a4a3a'],
        ['cyl', [0, hy + hr * 0.78, 0], [hr * 0.92, hr * 0.5, hr * 0.92], '#5a4a3a'],
        ['cyl', [0, hy + hr * 0.62, 0], [hr * 0.94, hr * 0.1, hr * 0.94], '#e2453a'],
        ['rbox', [0, ty - 0.17 * H, 0], [tw * 1.12, 0.26 * H, td * 1.12], '#c9a66b'],
        ['box', [0, ty + 0.1 * H, td * 0.52], [0.04, 0.22 * H, 0.02], '#8a6a3a'],
        ['rbox', [0, ty + 0.02, -td * 0.7], [0.3 * H * 0.8, 0.3 * H, 0.12 * H], '#5a6a7a'],
        ['cyl', [0.1, ty + 0.3 * H, -td * 0.7], [0.012, 0.3 * H, 0.012], '#2b2b33'],
        ['ball', [0.1, ty + 0.46 * H, -td * 0.7], [0.04, 0.04, 0.04], '#ff4f5e'],
        ['ball', [0, hy - hr * 0.35, hr * 0.85], [hr * 0.35, hr * 0.12, hr * 0.08], '#5a3a2a'],
      ],
      hand: ({ armL }) => [['cyl', [0, -armL - 0.02, 0.12], [0.05, 0.24, 0.05], '#3a3a44', [Math.PI / 2, 0, 0]], ['cyl', [0, -armL - 0.02, 0.25], [0.07, 0.04, 0.07], '#fff6c8', [Math.PI / 2, 0, 0]]],
    }),
};
export const DOG = () => [
  ['ball', [0, 0.26, 0], [0.15, 0.14, 0.27], '#e08a3a'],
  ['ball', [0, 0.22, 0.02], [0.12, 0.1, 0.22], '#fff3e0'],
  ['ball', [0, 0.38, 0.27], [0.13, 0.12, 0.13], '#e08a3a'],
  ['ball', [0, 0.34, 0.38], [0.07, 0.06, 0.07], '#fff3e0'],
  ['ball', [0, 0.36, 0.45], [0.03, 0.025, 0.02], '#1d2430'],
  ['cone', [0.08, 0.51, 0.25], [0.05, 0.1, 0.04], '#e08a3a', [0, 0, -0.3]],
  ['cone', [-0.08, 0.51, 0.25], [0.05, 0.1, 0.04], '#e08a3a', [0, 0, 0.3]],
  ...eyes(0.05, 0.41, 0.36, 0.025),
  ...[
    [0.08, 0.14],
    [-0.08, 0.14],
    [0.08, -0.14],
    [-0.08, -0.14],
  ].map(([x, z]) => ['cyl', [x, 0.07, z], [0.035, 0.14, 0.035], '#e08a3a']),
  ['ball', [0, 0.32, -0.27], [0.05, 0.05, 0.08], '#fff3e0'],
  ['torus', [0, 0.32, 0.17], [0.08, 0.08, 0.08], '#3d9bff', [Math.PI / 2 - 0.3, 0, 0]],
];
// a person as one mesh (album portraits)
export function personStatic(type, look = 0) {
  const P = PEOPLE[type](look);
  const parts = [...P.body];
  const mv = (list, [x, y, z]) => list.map(([g, p, ...rest]) => [g, [p[0] + x, p[1] + y, p[2] + z], ...rest]);
  if (P.leg) for (const h of P.hips) parts.push(...mv(P.leg, h));
  if (P.arm) for (const s of P.shs) parts.push(...mv(P.arm, s));
  if (type === 'walker') parts.push(...mv(DOG(), [0.55, 0, 0.35]));
  return merge(parts);
}

// ── town props (metres) ──────────────────────────────────
export function prism(w, d, h) {
  const sh = new T.Shape();
  sh.moveTo(-d / 2, 0);
  sh.lineTo(d / 2, 0);
  sh.lineTo(0, h);
  sh.closePath();
  const g = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
  g.rotateY(Math.PI / 2);
  g.translate(-w / 2, 0, 0);
  return g;
}

// ── v0.2 ─────────────────────────────────────────────────
// two new visitors
PEOPLE.tourist = () =>
  human({
    h: 1.5,
    top: '#3fbfa8',
    bottom: '#e8c070',
    legC: '#f5c9a6',
    shoes: '#ff7a5a',
    extra: ({ hr, hy, ty, H, tw, td }) => [
      ['cyl', [0, hy + hr * 0.62, 0], [hr * 1.5, 0.03, hr * 1.5], '#f2e2b0'],
      ['half', [0, hy + hr * 0.6, 0], [hr * 0.95, hr * 0.6, hr * 0.95], '#f2e2b0'],
      ['cyl', [0, hy + hr * 0.66, 0], [hr * 0.97, hr * 0.12, hr * 0.97], '#ff6f91'],
      ['rbox', [0, ty + 0.02 * H, td * 0.62], [0.2, 0.13, 0.1], '#2b2b33'],
      ['cyl', [0, ty + 0.02 * H, td * 0.7], [0.045, 0.06, 0.045], '#8ad0ff', [Math.PI / 2, 0, 0]],
      ['box', [tw * 0.3, ty + 0.12 * H, td * 0.3], [0.03, 0.32 * H, 0.02], '#2b2b33', [0, 0, 0.5]],
      ...[0, 1, 2].map((i) => ['ball', [(i - 1) * tw * 0.25, ty - 0.06 * H, td * 0.52], [0.04, 0.04, 0.015], ['#ff6f91', '#ffd23f', '#7ad0ff'][i]]),
    ],
  });
PEOPLE.tvcrew = () =>
  human({
    h: 1.62,
    wide: 1.15,
    top: '#4a4a5a',
    bottom: '#2b2f3a',
    shoes: '#1d2430',
    extra: ({ hr, hy, ty, H, tw, td }) => [
      ['hball', [0, hy + hr * 0.12, -hr * 0.05], [hr * 1.02, hr * 0.86, hr * 1.0], '#2a2020'],
      ['torus', [0, hy + hr * 0.1, 0], [hr * 1.04, hr * 1.04, hr * 0.6], '#2b2b33', [Math.PI / 2, 0, Math.PI / 2]],
      ['ball', [hr * 1.02, hy, 0], [0.06, 0.09, 0.09], '#2b2b33'],
      // the big camera on the shoulder
      ['rbox', [tw * 0.55, ty + 0.2 * H, 0.06], [0.26, 0.26, 0.58], '#3a3a44'],
      ['cyl', [tw * 0.55, ty + 0.2 * H, 0.42], [0.1, 0.18, 0.1], '#2b2b33', [Math.PI / 2, 0, 0]],
      ['cyl', [tw * 0.55, ty + 0.2 * H, 0.515], [0.08, 0.01, 0.08], '#8ad0ff', [Math.PI / 2, 0, 0]],
      ['ball', [tw * 0.55, ty + 0.36 * H, -0.1], [0.04, 0.04, 0.04], '#ff3b3b'],
      ['rbox', [tw * 0.55, ty + 0.35 * H, 0.15], [0.12, 0.06, 0.2], '#2b2b33'],
      ['box', [0, ty + 0.05 * H, td * 0.52], [0.24, 0.08, 0.02], '#ffd23f'],
    ],
  });
// the hunters' van with a searchlight on the roof (front +z)
export const VAN = () => [
  ['rbox', [0, 0.85, 0], [1.9, 1.3, 3.8], (x, y) => (y > 1.22 && y < 1.32 ? '#ff7a3a' : '#e8e2d6')],
  ['rbox', [0, 1.62, -0.35], [1.8, 0.4, 2.9], '#e8e2d6'],
  ['box', [0, 1.35, 1.72], [1.6, 0.6, 0.05], '#5a7ab0', [-0.15, 0, 0]],
  ['box', [0.96, 1.4, 0.3], [0.04, 0.45, 1.0], '#5a7ab0'],
  ['box', [-0.96, 1.4, 0.3], [0.04, 0.45, 1.0], '#5a7ab0'],
  ['box', [0.96, 0.95, -0.6], [0.03, 0.5, 1.2], '#ff7a3a'],
  ['box', [-0.96, 0.95, -0.6], [0.03, 0.5, 1.2], '#ff7a3a'],
  ...[
    [0.85, 1.15],
    [-0.85, 1.15],
    [0.85, -1.2],
    [-0.85, -1.2],
  ].map(([x, z]) => ['wheel', [x, 0.36, z], [0.24, 0.36, 0.36], '#2b2b33']),
  ['ball', [0.62, 0.8, 1.92], [0.14, 0.12, 0.06], '#fff6c8'],
  ['ball', [-0.62, 0.8, 1.92], [0.14, 0.12, 0.06], '#fff6c8'],
  ['rbox', [0, 0.45, 1.93], [1.7, 0.2, 0.1], '#9aa0ae'],
  // a ghost-with-a-cross-through-it sign on the side
  ['cyl', [0.98, 1.02, -0.6], [0.32, 0.02, 0.32], '#ffffff', [0, 0, Math.PI / 2]],
  ['box', [1.0, 1.02, -0.6], [0.02, 0.08, 0.6], '#e2453a', [0.785, 0, 0]],
  ['cyl', [0, 1.92, -0.2], [0.18, 0.2, 0.18], '#3a3a44'],
];
export const VAN_LIGHT = () => [
  ['cyl', [0, 0, 0.12], [0.2, 0.34, 0.2], '#3a3a44', [Math.PI / 2, 0, 0]],
  ['cyl', [0, 0, 0.3], [0.17, 0.02, 0.17], '#fff6c8', [Math.PI / 2, 0, 0]],
];
// disguises: each sits on y = 0 at the ghost's spot; eyes are a separate mesh so they can wink
export const DISGUISE_PARTS = {
  pumpkin: () => [
    ...Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      return ['hball', [Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [0.38, 0.62, 0.38], i % 2 ? '#ff8a2a' : '#f2761a'];
    }),
    ['hball', [0, 0, 0], [0.5, 0.66, 0.5], '#ff8a2a'],
    ['cyl', [0, 0.72, 0], [0.07, 0.22, 0.07], '#4f8a2c', [0.25, 0, 0.1]],
    ['ball', [0.16, 0.74, 0.02], [0.16, 0.03, 0.08], '#5fae3a', [0, 0.4, -0.4]],
    ['cone', [0, 0.24, 0.66], [0.09, 0.08, 0.03], '#3a1a08', [Math.PI / 2, 0, Math.PI]],
    ['box', [0, 0.12, 0.64], [0.34, 0.05, 0.04], '#3a1a08'],
  ],
  lamp: () => [
    ['cyl', [0, 0.12, 0], [0.18, 0.24, 0.18], '#2e3a52'],
    ['cyl', [0, 1.6, 0], [0.06, 3.2, 0.06], '#2e3a52'],
    ['cone4', [0, 3.62, 0], [0.34, 0.28, 0.34], '#2e3a52', [0, Math.PI / 4, 0]],
    ['box', [0, 3.2, 0], [0.42, 0.06, 0.42], '#2e3a52'],
    ['box', [0, 3.38, 0], [0.3, 0.36, 0.3], '#fff0b8'],
  ],
  bin: () => [
    ['cyl', [0, 0.45, 0], [0.3, 0.9, 0.3], (x, y) => (Math.abs(y - 0.6) < 0.05 ? '#2f7a4a' : '#3fae6a')],
    ['cyl', [0, 0.94, 0], [0.34, 0.1, 0.34], '#2f7a4a'],
    ['box', [0, 1.02, 0], [0.24, 0.06, 0.06], '#2f7a4a'],
    ['ball', [0.1, 1.06, 0.18], [0.1, 0.03, 0.06], '#ffd27a', [0, 0, 0.3]],
  ],
  sheet: () => [
    ['cyl', [-0.9, 0.85, 0], [0.04, 1.7, 0.04], '#8a6a48'],
    ['cyl', [0.9, 0.85, 0], [0.04, 1.7, 0.04], '#8a6a48'],
    ['cyl', [0, 1.66, 0], [0.012, 1.8, 0.012], '#f2f2f2', [0, 0, Math.PI / 2]],
    ['xbox', [0, 1.08, 0], [1.2, 1.15, 0.04], (x, y) => (Math.floor((x + 0.6) / 0.2) % 2 ? '#ffffff' : '#ffd6e6')],
    ['box', [-0.45, 1.68, 0], [0.05, 0.1, 0.06], '#ff8a3d'],
    ['box', [0.45, 1.68, 0], [0.05, 0.1, 0.06], '#ff8a3d'],
    ['rbox', [-0.65, 1.45, 0.05], [0.3, 0.4, 0.03], '#7ad0ff'],
  ],
  mannequin: () => [
    ['cyl', [0, 0.04, 0], [0.32, 0.08, 0.32], '#3a3a44'],
    ['cyl', [0, 0.45, 0], [0.04, 0.8, 0.04], '#3a3a44'],
    ['rbox', [0, 1.1, 0], [0.48, 0.62, 0.28], '#ff6f91'],
    ['cone24', [0, 0.72, 0], [0.34, 0.4, 0.26], '#ff6f91', [Math.PI, 0, 0]],
    ['cyl', [0, 1.46, 0], [0.06, 0.12, 0.06], '#f2dcc8'],
    ['ball', [0, 1.66, 0], [0.17, 0.21, 0.17], '#f2dcc8'],
    ['cyl', [0, 1.84, 0], [0.24, 0.03, 0.24], '#ffd23f'],
    ['cyl', [0, 1.9, 0], [0.14, 0.1, 0.14], '#ffd23f'],
    ['cyl', [0.3, 1.12, 0], [0.05, 0.5, 0.05], '#f2dcc8', [0, 0, 0.3]],
    ['cyl', [-0.3, 1.12, 0], [0.05, 0.5, 0.05], '#f2dcc8', [0, 0, -0.3]],
    ['box', [0.12, 1.3, 0.15], [0.12, 0.08, 0.02], '#ffffff'],
  ],
};
// where each disguise's eyes go (they wink now and then)
export const DISGUISE_EYES = { pumpkin: [0, 0.42, 0.64, 0.09], lamp: [0, 3.38, 0.16, 0.05], bin: [0, 0.62, 0.31, 0.06], sheet: [0, 1.1, 0.03, 0.08], mannequin: [0, 1.68, 0.16, 0.04] };
export const winkEyes = (r) => [
  ['ball', [-r * 1.3, 0, 0], [r, r * 1.3, r * 0.5], '#1d2033'],
  ['ball', [r * 1.3, 0, 0], [r, r * 1.3, r * 0.5], '#1d2033'],
  ['lowball', [-r * 1.1, r * 0.4, r * 0.35], [r * 0.35, r * 0.4, r * 0.2], '#ffffff'],
  ['lowball', [r * 1.5, r * 0.4, r * 0.35], [r * 0.35, r * 0.4, r * 0.2], '#ffffff'],
];
// the crooked haunted house in the graveyard (front faces -x, its door)
export const HOME_PARTS = (w, d, h) => [
  ['rbox', [0, h / 2, 0], [w, h, d], (x, y) => (Math.floor(y / 0.45) % 2 ? '#7a6a9a' : '#6e5e8e')],
  ['box', [0, 0.18, 0], [w + 0.12, 0.36, d + 0.12], '#4a3e62'],
  [prism(w + 0.8, d + 0.9, 2.1), [0, h - 0.05, 0], [1, 1, 1], (x, y) => (Math.floor((y - h) / 0.32) % 2 ? '#3a2e52' : '#2e2444')],
  // a crooked little tower
  ['rbox', [w * 0.22, h + 1.3, d * 0.1], [1.2, 2.2, 1.2], '#6e5e8e', [0, 0, 0.08]],
  ['cone4', [w * 0.22 + 0.12, h + 3.0, d * 0.1], [1.0, 1.4, 1.0], '#2e2444', [0, Math.PI / 4, 0.1]],
  ['ball', [w * 0.22 + 0.25, h + 3.78, d * 0.1], [0.1, 0.1, 0.1], '#ffd23f'],
  // door (on -x) with a round top
  ['rbox', [-w / 2 - 0.04, 1.05, 0], [0.12, 2.1, 1.2], '#3a2418'],
  ['cyl', [-w / 2 - 0.04, 2.1, 0], [0.6, 0.12, 0.6], '#3a2418', [0, 0, Math.PI / 2]],
  ['rbox', [-w / 2 - 0.02, 1.15, 0], [0.08, 2.4, 1.5], '#a898c8'],
  ['ball', [-w / 2 - 0.14, 1.0, 0.35], [0.06, 0.06, 0.06], '#ffd23f'],
  ['box', [-w / 2 - 0.5, 0.08, 0], [0.9, 0.16, 1.8], '#5a5068'],
  // a crooked sign
  ['cyl', [-w / 2 - 1.4, 0.7, 1.4], [0.05, 1.4, 0.05], '#5a3a22'],
  ['rbox', [-w / 2 - 1.4, 1.35, 1.4], [0.08, 0.5, 1.0], '#c8a070', [0.2, 0, 0]],
  // cobweb in a corner and a pumpkin by the door
  ...[0, 1, 2, 3].map((i) => ['cyl', [-w / 2 - 0.08, h - 0.35, d / 2 - 0.35], [0.008, 0.7, 0.008], '#e8e8f8', [i * 0.4 + 0.2, 0, 0]]),
  ...Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * TAU;
    return ['hball', [-w / 2 - 0.7 + Math.cos(a) * 0.16, 0, -0.9 + Math.sin(a) * 0.16], [0.2, 0.32, 0.2], i % 2 ? '#ff8a2a' : '#f2761a'];
  }),
];
export const BAT = () => [
  ['ball', [0, 0, 0], [0.12, 0.1, 0.16], '#2b2140'],
  ['cone', [0.05, 0.1, 0.05], [0.04, 0.08, 0.03], '#2b2140'],
  ['cone', [-0.05, 0.1, 0.05], [0.04, 0.08, 0.03], '#2b2140'],
  ['ball', [0.28, 0.02, 0], [0.28, 0.02, 0.14], '#3a2e58', [0, 0, 0], 1],
  ['ball', [-0.28, 0.02, 0], [0.28, 0.02, 0.14], '#3a2e58', [0, 0, 0], 1],
  ['ball', [0.04, 0.03, 0.13], [0.025, 0.025, 0.02], '#ffd23f'],
  ['ball', [-0.04, 0.03, 0.13], [0.025, 0.025, 0.02], '#ffd23f'],
];
// what a haunted house gets: cobwebs, a crooked sign, a few boards
export const HAUNT_DECOR = (w, d, h) => [
  ...[-1, 1].flatMap((sx) => [0, 1, 2, 3].map((i) => ['cyl', [sx * (w / 2 - 0.3), h - 0.3, d / 2 + 0.06], [0.008, 0.6, 0.008], '#eeeefa', [0, 0, sx * (i * 0.4 + 0.2)]])),
  ...[-1, 1].map((sx) => ['torus', [sx * (w / 2 - 0.3), h - 0.3, d / 2 + 0.06], [0.22, 0.22, 0.22], '#eeeefa', [0, 0, 0]]),
  ['cyl', [w * 0.38, 0.6, d / 2 + 1.5], [0.05, 1.2, 0.05], '#5a3a22', [0, 0, 0.15]],
  ['rbox', [w * 0.38 + 0.1, 1.2, d / 2 + 1.5], [0.9, 0.45, 0.06], '#c8a070', [0, 0, -0.25]],
  ['box', [w * 0.38 + 0.1, 1.2, d / 2 + 1.54], [0.5, 0.06, 0.01], '#5a2a8a', [0, 0, -0.25]],
  ['box', [-w * 0.32, 1.55, d / 2 + 0.1], [1.2, 0.14, 0.04], '#8a6a48', [0, 0, 0.5]],
];
