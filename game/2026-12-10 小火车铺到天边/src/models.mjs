// 小火车铺到天边 models: one merged geometry per thing, vertex colours, ink outlines.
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
  wheel24: new T.CylinderGeometry(1, 1, 1, 24).rotateZ(Math.PI / 2),
  cyl24: new T.CylinderGeometry(1, 1, 1, 24),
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
// part: [geometry, [x,y,z], [sx,sy,sz], colour, [rx,ry,rz], flap, glow, spin]
// glow = 1 lights up at dusk (windows, lamps); spin = 1 wheel turning about its own x axle,
// spin = 2 a coupling rod that circles with the wheels.
export function merge(parts) {
  const pos = [],
    nor = [],
    cl = [],
    msk = [],
    fl = [],
    gw = [],
    ax = [];
  for (const [gk, p, s, c, r = [0, 0, 0], flap = 0, glow = 0, spin = 0] of parts) {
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
    let triTint = tinted;
    for (let i = 0; i < gp.count; i++) {
      // colour functions are sampled at each triangle's centre so stripes stay crisp
      if (fn && i % 3 === 0) {
        const cv = fn((gp.getX(i) + gp.getX(i + 1) + gp.getX(i + 2)) / 3, (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3, (gp.getZ(i) + gp.getZ(i + 1) + gp.getZ(i + 2)) / 3);
        triTint = cv === TINT;
        col.set(triTint ? '#ffffff' : cv);
      }
      if (vc) col.setRGB(vc.getX(i), vc.getY(i), vc.getZ(i));
      cl.push(col.r, col.g, col.b);
      msk.push(triTint ? 1 : 0);
      fl.push(flap);
      gw.push(glow);
      ax.push(p[1], p[2], spin);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
  out.setAttribute('tintMask', new T.Float32BufferAttribute(msk, 1));
  out.setAttribute('flap', new T.Float32BufferAttribute(fl, 1));
  out.setAttribute('glow', new T.Float32BufferAttribute(gw, 1));
  out.setAttribute('axle', new T.Float32BufferAttribute(ax, 3));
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
const SPIN = `if (axle.z > 0.5) {
  float sa = uWheel;
  if (axle.z < 1.5) { vec2 q = transformed.yz - axle.xy; transformed.yz = axle.xy + vec2(q.x * cos(sa) - q.y * sin(sa), q.x * sin(sa) + q.y * cos(sa)); }
  else { transformed.y += sin(sa) * 0.17; transformed.z += cos(sa) * 0.17; }
}`;
export function outlineMaterial(shared, width = 0.05, color = '#26303a', wheel = null) {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uW = { value: width };
    sh.uniforms.uWheel = wheel || { value: 0 };
    sh.vertexShader =
      'attribute vec3 outlineNormal; attribute vec3 axle; uniform float uW; uniform float uWheel;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
${SPIN}
transformed += outlineNormal * uW;`);
  };
  if (wheel) m.customProgramCacheKey = () => 'inkspin';
  return m;
}
// Micro-gloss toy material (Loopit look): instance tint on TINT parts, windows/lamps that
// glow at dusk (shared.uNight), and train wheels that turn (uWheel, per train).
export function toyMaterial(shared, wheel = null) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.04 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = shared.uNight || { value: 0 };
    sh.uniforms.uWheel = wheel || { value: 0 };
    sh.vertexShader =
      'attribute float tintMask; attribute float glow; attribute vec3 axle; uniform float uWheel; varying float vGlow;\n' +
      sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vGlow = glow;
${SPIN}`)
        .replace(
          '#include <color_vertex>',
          T.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;', 'vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, tintMask);'),
        );
    sh.fragmentShader =
      'uniform float uNight; varying float vGlow;\n' +
      sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.8, 0.45) * vGlow * (0.05 + uNight * 3.2);`,
      );
  };
  if (wheel) m.customProgramCacheKey = () => 'toyspin';
  return m;
}


const eyes = (x, y, z, r) =>
  [-1, 1].flatMap((sx) => [
    ['ball', [sx * x, y, z], [r, r, r * 0.8], '#ffffff'],
    ['ball', [sx * x, y + r * 0.05, z + r * 0.55], [r * 0.55, r * 0.6, r * 0.35], '#1d2430'],
    ['lowball', [sx * (x + r * 0.15), y + r * 0.3, z + r * 0.75], [r * 0.18, r * 0.18, r * 0.1], '#ffffff'],
  ]);
export { eyes };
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

// ══ 小火车铺到天边 things (metres; +z forward; feet at y = 0) ══════════
const shade = (hex, k) => {
  const c = new T.Color(hex);
  c.multiplyScalar(k);
  return '#' + c.getHexString();
};
export { shade };
// the little steam engine: chunky boiler in the line colour, gold bands, red wheels
export function locoGeo(col) {
  const dark = shade(col, 0.62);
  // wheels: spokes painted on, turning about their axles (spin = 1); rods circle (spin = 2)
  const wheel = (x, y, z, r, w) => ['wheel24', [x, y, z], [w, r, r], (px, py, pz) => {
    const a = Math.atan2(py - y, pz - z), d = Math.hypot(py - y, pz - z);
    return d > r * 0.82 ? '#3a2a2a' : d < r * 0.22 ? '#ffc93a' : Math.cos(a * 5) > 0.55 ? '#b8302c' : '#e8433a';
  }, [0, 0, 0], 0, 0, 1];
  const P = [
    ['rbox', [0, 0.55, -0.1], [1.5, 0.34, 3.7], '#2e3440'],
    // a round, glossy boiler with gold bands and a smokebox door
    ['cyl24', [0, 1.22, 0.6], [0.7, 2.15, 0.7], (x, y, z) => (Math.abs(z - 0.05) < 0.07 || Math.abs(z - 1.0) < 0.07 || Math.abs(z + 0.45) < 0.07 ? '#ffc93a' : col), [Math.PI / 2, 0, 0]],
    ['cyl24', [0, 1.22, 1.7], [0.72, 0.12, 0.72], '#2e3440', [Math.PI / 2, 0, 0]],
    ['cyl24', [0, 1.22, 1.78], [0.5, 0.06, 0.5], '#3a4250', [Math.PI / 2, 0, 0]],
    ['ball', [0, 1.22, 1.8], [0.1, 0.1, 0.06], '#ffc93a'],
    // chimney with a flared crown
    ['taper', [0, 2.12, 1.25], [0.24, 0.62, 0.24], '#2e3440'],
    ['cone24', [0, 2.55, 1.25], [0.4, 0.32, 0.4], '#2e3440', [Math.PI, 0, 0]],
    ['torus', [0, 2.7, 1.25], [0.37, 0.37, 0.5], '#ffc93a', [Math.PI / 2, 0, 0]],
    // steam dome + whistle + sand box
    ['hball', [0, 1.95, 0.45], [0.3, 0.3, 0.32], '#ffc93a'],
    ['cyl', [0, 2.0, -0.2], [0.1, 0.36, 0.1], '#ffc93a'],
    ['rbox', [0, 1.9, 0.0], [0.4, 0.22, 0.3], dark],
    // a big friendly cab with windows and a cream roof
    ['rbox', [0, 1.55, -1.15], [1.62, 1.6, 1.4], (x, y, z) => (y > 1.75 && y < 2.15 && (Math.abs(x) > 0.78 ? Math.abs(z + 1.15) < 0.42 : z > -0.46 && Math.abs(x) < 0.55) ? '#bfeaff' : dark)],
    ['rbox', [0, 2.45, -1.12], [1.95, 0.18, 1.8], '#fff3dc'],
    ['rbox', [0, 2.57, -1.12], [1.5, 0.1, 1.4], col],
    ['rbox', [0, 1.0, -1.95], [1.6, 0.5, 0.2], dark],
    // cowcatcher, headlight, buffers
    ['cone4', [0, 0.42, 1.98], [0.8, 0.55, 0.5], (x, y, z) => (Math.abs(((x + 5) * 4) % 1 - 0.5) < 0.18 ? '#ffc93a' : '#e8433a'), [Math.PI / 2, Math.PI / 4, 0]],
    ['cyl24', [0, 1.98, 1.62], [0.2, 0.26, 0.2], '#2e3440', [Math.PI / 2, 0, 0]],
    ['ball', [0, 1.98, 1.76], [0.16, 0.16, 0.08], '#fff6b0', [0, 0, 0], 0, 1],
    ['cyl', [0.55, 0.64, 1.85], [0.1, 0.14, 0.1], '#ffc93a', [Math.PI / 2, 0, 0]],
    ['cyl', [-0.55, 0.64, 1.85], [0.1, 0.14, 0.1], '#ffc93a', [Math.PI / 2, 0, 0]],
    // the bell
    ['cone24', [0, 2.12, 0.95], [0.17, 0.24, 0.17], '#ffc93a'],
    ['ball', [0, 2.26, 0.95], [0.05, 0.05, 0.05], '#ffc93a'],
    ...[-1, 1].flatMap((sx) => [
      wheel(sx * 0.74, 0.52, -0.15, 0.5, 0.16),
      wheel(sx * 0.74, 0.52, -1.25, 0.5, 0.16),
      wheel(sx * 0.74, 0.34, 1.1, 0.32, 0.14),
      ['box', [sx * 0.86, 0.52, -0.7], [0.06, 0.1, 1.2], '#c8ccd4', [0, 0, 0], 0, 0, 2],
      ['box', [sx * 0.86, 0.6, 0.3], [0.05, 0.08, 0.9], '#9aa0aa', [0.15, 0, 0]],
    ]),
  ];
  return merge(P);
}
// a little coach: low sides, window posts and a canopy roof, so riders stay visible
export const SEATS = [-0.47, 0.47].flatMap((x) => [-0.95, 0, 0.95].map((z) => [x, 0.92, z]));
export function wagonGeo(col) {
  const light = col;
  const wheel = (x, y, z, r, w) => ['wheel24', [x, y, z], [w, r, r], (px, py, pz) => {
    const a = Math.atan2(py - y, pz - z), d = Math.hypot(py - y, pz - z);
    return d > r * 0.8 ? '#3a2a2a' : Math.cos(a * 4) > 0.6 ? '#b8302c' : '#e8433a';
  }, [0, 0, 0], 0, 0, 1];
  const P = [
    ['rbox', [0, 0.52, 0], [1.5, 0.3, 3.1], '#2e3440'],
    ['rbox', [0, 0.8, 0], [1.5, 0.28, 3.05], '#d9a066'],
    ...[-1, 1].map((sx) => ['rbox', [sx * 0.7, 1.08, 0], [0.12, 0.44, 3.0], (x, y, z) => (Math.abs(((z + 3) % 0.75) - 0.375) < 0.05 ? '#fff3dc' : light)]),
    ...[-1, 1].map((sz) => ['rbox', [0, 1.2, sz * 1.47], [1.5, 0.7, 0.12], light]),
    ...[-1.42, 1.42].map((z) => ['box', [0, 1.75, z], [0.1, 0.9, 0.1], '#fff3dc']),
    // a slim clerestory roof down the middle so the riders' hats stay in view
    ['rbox', [0, 2.2, 0], [0.62, 0.14, 3.3], (x, y, z) => (Math.abs(((z + 9) % 0.8) - 0.4) < 0.2 ? '#fff3dc' : light)],
    ['rbox', [0, 2.3, 0], [0.4, 0.1, 3.0], shade(light, 0.75)],
    ['box', [0, 1.6, 0], [0.12, 1.1, 0.12], '#fff3dc'],
    ['ball', [0, 1.2, 1.55], [0.12, 0.12, 0.06], '#fff6b0', [0, 0, 0], 0, 1],
    ...[-1, 1].flatMap((sx) => [wheel(sx * 0.72, 0.36, 0.95, 0.36, 0.14), wheel(sx * 0.72, 0.36, -0.95, 0.36, 0.14)]),
    ['cyl', [0, 0.55, 1.62], [0.08, 0.3, 0.08], '#ffc93a', [Math.PI / 2, 0, 0]],
  ];
  return merge(P);
}
// toy peg people: body (tinted = shirt) and a hat (tinted = destination colour)
export function personGeo() {
  return merge([
    ['taper', [0, 0.38, 0], [0.26, 0.5, 0.22], 'tint'],
    ['ball', [0, 0.8, 0], [0.26, 0.26, 0.26], '#ffd9b8'],
    ['ball', [0.09, 0.82, 0.22], [0.04, 0.05, 0.03], '#26303a'],
    ['ball', [-0.09, 0.82, 0.22], [0.04, 0.05, 0.03], '#26303a'],
    ['cyl', [0.1, 0.07, 0], [0.07, 0.14, 0.07], '#3a4250'],
    ['cyl', [-0.1, 0.07, 0], [0.07, 0.14, 0.07], '#3a4250'],
  ]);
}
export function hatGeo() {
  return merge([
    ['half', [0, 0.92, 0], [0.31, 0.3, 0.31], 'tint'],
    ['disc', [0, 0.93, 0.06], [0.36, 0.05, 0.38], 'tint'],
    ['ball', [0, 1.22, 0], [0.09, 0.09, 0.09], '#ffffff'],
  ]);
}
// stations: a sign you can see from far away; the platform appears once rails arrive
export function signGeo(col, dark) {
  return merge([
    ['cyl', [0, 1.6, 0], [0.12, 3.2, 0.12], '#f4f0e6'],
    ['disc', [0, 3.5, 0], [0.95, 0.2, 0.95], col, [Math.PI / 2, 0, 0]],
    ['torus', [0, 3.5, 0], [0.95, 0.95, 0.8], dark],
    ['disc', [0, 3.5, 0.11], [0.45, 0.04, 0.45], '#ffffff', [Math.PI / 2, 0, 0]],
    ['rbox', [1.4, 0.45, 0.6], [1.8, 0.12, 0.6], '#c98a4a'],
    ...[-1, 1].map((sx) => ['rbox', [1.4 + sx * 0.75, 0.22, 0.6], [0.12, 0.44, 0.5], '#7a5236']),
    ['rbox', [1.4, 0.75, 0.86], [1.8, 0.5, 0.1], '#c98a4a'],
  ]);
}
export function platformGeo(col, dark) {
  // along local z; the track runs at x = 0, the platform sits at x = +2.2
  return merge([
    ['rbox', [2.35, 0.32, 0], [2.4, 0.64, 9], (x, y, z) => (x < 1.35 ? '#ffd23f' : Math.abs(((z + 20) % 1.5) - 0.75) < 0.05 ? '#b8b0a4' : '#d8d0c4')],
    ...[-3, 0, 3].map((z) => ['cyl', [3.0, 1.75, z], [0.1, 2.3, 0.1], '#f4f0e6']),
    ['rbox', [2.7, 2.95, 0], [2.3, 0.2, 7.6], (x, y, z) => (Math.abs(((z + 20) % 1.2) - 0.6) < 0.3 ? col : '#ffffff')],
    ['rbox', [2.7, 3.12, 0], [1.6, 0.14, 7.0], dark],
    ['rbox', [3.3, 0.95, 1.2], [0.5, 0.1, 2.0], '#c98a4a'],
    ['rbox', [3.3, 0.8, -2.4], [0.7, 0.7, 0.7], '#a5683a'],
    ['ball', [2.0, 2.6, -3.6], [0.22, 0.22, 0.22], '#fff6b0'],
    ['cyl', [2.0, 1.4, -3.6], [0.06, 2.4, 0.06], '#3a4250'],
  ]);
}
// ── buildings (metres, front faces +z, sitting on y = 0). Walls marked 'tint' take a
// per-house pastel colour. Window glass glows at dusk.
const R2 = Math.SQRT2;
const tiles = (c) => (x, y) => (Math.floor(y * 3.4 + 40) % 2 ? c : shade(c, 0.84));
function gable(W, D, H, ov, rc, wall = 'tint') {
  const half = D / 2,
    L = (half + ov) * R2;
  return [
    ...[-1, 1].map((sz) => ['rbox', [0, H + (half - ov) / 2 + 0.08, (sz * (half + ov)) / 2], [W + ov * 2, 0.22, L], tiles(rc), [(sz * Math.PI) / 4, 0, 0]]),
    ['box', [0, H, 0], [W - 0.06, half * R2, half * R2], wall, [Math.PI / 4, 0, 0]],
    ['cyl', [0, H + half + 0.12, 0], [0.16, W + ov * 2 + 0.1, 0.16], shade(rc, 0.7), [0, 0, Math.PI / 2]],
  ];
}
function win(x, y, z, sh = '#4a90c8', box = '#ff7ab0', side = 0) {
  // side = 0 front (+z) face, ±1 on the ±x faces (z is then the position along the wall)
  const P = [
    ['box', [0, 0, 0.04], [0.95, 1.05, 0.1], '#fff8ec'],
    ['box', [0, 0, 0.09], [0.7, 0.8, 0.06], '#8fd0f0', [0, 0, 0], 0, 1],
    ['box', [0, 0, 0.13], [0.06, 0.8, 0.03], '#fff8ec'],
    ...(sh ? [-1, 1].map((s) => ['box', [s * 0.66, 0, 0.07], [0.3, 1.0, 0.06], sh]) : []),
    ...(box
      ? [
          ['box', [0, -0.66, 0.2], [1.0, 0.24, 0.34], '#a5683a'],
          ...[-0.3, 0, 0.3].map((bx, i) => ['ball', [bx, -0.5, 0.22], [0.15, 0.13, 0.15], i % 2 ? '#ffffff' : box]),
        ]
      : []),
  ];
  return P.map(([g, p, s, c, r = [0, 0, 0], f = 0, gl = 0]) => {
    if (!side) return [g, [x + p[0], y + p[1], z + p[2]], s, c, r, f, gl];
    // rotate onto a side wall: local x → world z, local z → world ±x
    return [g, [x + side * p[2], y + p[1], z - side * p[0]], s, c, [r[0], (side * Math.PI) / 2, r[2]], f, gl];
  });
}
function door(x, z, col = '#7a4a28', h = 1.9) {
  return [
    ['box', [x, h / 2 + 0.05, z + 0.03], [1.2, h + 0.1, 0.1], '#fff8ec'],
    ['box', [x, h / 2, z + 0.08], [0.95, h, 0.08], col],
    ['ball', [x + 0.3, h / 2, z + 0.14], [0.07, 0.07, 0.05], '#ffd23f'],
    ['box', [x, 0.08, z + 0.45], [1.4, 0.16, 0.7], '#c8c0b4'],
  ];
}
const chimney = (x, y, z, c = '#b85a44') => [
  ['rbox', [x, y, z], [0.62, 1.7, 0.62], (px, py) => (Math.floor(py * 4) % 2 ? c : shade(c, 0.85))],
  ['rbox', [x, y + 0.9, z], [0.8, 0.16, 0.8], '#5a5a62'],
];
function fence(W, z, gap = 1.6) {
  const P = [];
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.55) if (Math.abs(x) > gap / 2) P.push(['box', [x, 0.45, z], [0.12, 0.9, 0.08], '#fff8ec']);
  for (const s of [-1, 1]) P.push(['box', [s * (W / 4 + gap / 4), 0.6, z], [W / 2 - gap / 2, 0.1, 0.06], '#fff8ec']);
  return P;
}
const lawn = (W, D, c = '#7cbf52') => [['rbox', [0, 0.04, 0], [W, 0.08, D], c]];
export const CHIMNEY = { cottage: [1.6, 6.2, -0.9], cottage2: [-1.7, 6.2, -0.7], townhouse: [1.8, 8.6, -0.9], chalet: [1.5, 6.6, -1], lodge: [2.6, 6.8, -1.2] };
export const BUILD = {
  tent: () =>
    merge([
      ['cone4', [0, 1.5, 0], [2.6, 3.0, 2.6], (x, y, z) => (Math.abs(Math.atan2(z, x)) % 0.8 < 0.4 ? '#ff8a6a' : '#fff3dc'), [0, Math.PI / 4, 0]],
      ['box', [0, 0.75, 1.55], [0.8, 1.4, 0.1], '#5a3420'],
      ['cyl', [0, 3.2, 0], [0.05, 0.9, 0.05], '#7a5236'],
      ['box', [0.25, 3.5, 0], [0.5, 0.28, 0.03], '#ffd23f'],
      ['cyl', [1.6, 0.15, 1.8], [0.45, 0.3, 0.45], '#7a7a86'],
      ['cone', [1.6, 0.45, 1.8], [0.28, 0.5, 0.28], '#ffb020', [0, 0, 0], 0, 1],
    ]),
  hut: () =>
    merge([
      ['rbox', [0, 1.2, 0], [4, 2.4, 3.6], (x, y) => (Math.abs(((y + 10) % 0.45) - 0.225) < 0.04 ? '#9a6238' : '#c88a52')],
      ...gable(4, 3.6, 2.4, 0.4, '#8a5a3a', '#c88a52'),
      ...door(-0.8, 1.8, '#6a3a20', 1.7),
      ...win(0.9, 1.4, 1.8, null, '#ffd23f'),
    ]),
  cottage: () =>
    merge([
      ...lawn(7.4, 7.2),
      ['rbox', [0, 1.5, -0.6], [6, 3, 5], 'tint'],
      ['rbox', [0, 0.18, -0.6], [6.15, 0.36, 5.15], '#d8d0c4'],
      ...gable(6, 5, 3, 0.45, '#e0574a').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.6]), p)),
      ...chimney(1.6, 5.6, -0.9),
      ...door(-1.4, 1.9),
      ...win(1.3, 1.65, 1.9, '#4a90c8', '#ff7ab0'),
      ...win(3.0, 1.65, -0.6, null, null, 1),
      ...win(-3.0, 1.65, -0.6, null, null, -1),
    ]),
  cottage2: () =>
    merge([
      ...lawn(8, 7.6, '#86c45a'),
      ['rbox', [0, 1.5, -0.6], [6.4, 3, 5], 'tint'],
      ['rbox', [0, 0.18, -0.6], [6.55, 0.36, 5.15], '#c8c0b4'],
      ...gable(6.4, 5, 3, 0.45, '#3f8f8a').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.6]), p)),
      ...chimney(-1.7, 5.6, -0.7, '#a85040'),
      ...door(0, 1.9, '#3a6a9a'),
      ...win(-1.9, 1.65, 1.9, '#e8533e', '#ffd23f'),
      ...win(1.9, 1.65, 1.9, '#e8533e', '#ffd23f'),
      ...fence(7.6, 3.6),
    ]),
  townhouse: () =>
    merge([
      ['rbox', [0, 2.8, -0.4], [6, 5.6, 5.2], 'tint'],
      ['rbox', [0, 2.85, -0.4], [6.1, 0.2, 5.3], '#fff8ec'],
      ['rbox', [0, 0.2, -0.4], [6.15, 0.4, 5.35], '#c8c0b4'],
      ...gable(6, 5.2, 5.6, 0.4, '#4a5a7a').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.4]), p)),
      ...chimney(1.8, 8.2, -0.9, '#a85040'),
      ...door(0, 2.2, '#7a3a5a', 2.0),
      ...win(-1.9, 1.75, 2.2, '#3a7a5a', null),
      ...win(1.9, 1.75, 2.2, '#3a7a5a', null),
      ...win(-1.6, 4.25, 2.2, '#3a7a5a', '#ff5a7a'),
      ...win(1.6, 4.25, 2.2, '#3a7a5a', '#ff5a7a'),
      ['box', [0, 2.95, 2.5], [2.4, 0.12, 0.8], '#fff8ec'],
      ...[-1.1, -0.55, 0, 0.55, 1.1].map((x) => ['box', [x, 3.25, 2.85], [0.06, 0.5, 0.06], '#fff8ec']),
    ]),
  chalet: () =>
    merge([
      ['rbox', [0, 1.5, -0.6], [6, 3, 5], (x, y) => (Math.abs(((y + 10) % 0.5) - 0.25) < 0.05 ? '#6a4024' : '#8a5a36')],
      ...gable(6, 5, 3, 0.6, '#f4f8ff', '#8a5a36').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.6]), p)),
      ...[-1, 1].map((sz) => ['rbox', [0, 3.05, -0.6 + sz * 3.1], [7.3, 0.18, 0.4], '#6a4024']),
      ...chimney(1.5, 5.8, -1, '#8a8a96'),
      ...door(-1.4, 1.9, '#5a3018'),
      ...win(1.3, 1.65, 1.9, '#c8433a', null),
      ['box', [0, 3.1, 2.3], [4.4, 0.14, 1.0], '#6a4024'],
      ...[-2, -1, 0, 1, 2].map((x) => ['box', [x, 3.45, 2.75], [0.1, 0.6, 0.1], '#6a4024']),
      ['rbox', [0, 0.25, 2.8], [6.6, 0.5, 1.4], '#ffffff'],
    ]),
  adobe: () =>
    merge([
      ['rbox', [0, 1.6, -0.4], [5.6, 3.2, 5], '#ecc890'],
      ['rbox', [0, 3.3, -0.4], [5.9, 0.3, 5.3], '#dcb478'],
      ...[-2, -0.7, 0.7, 2].map((x) => ['cyl', [x, 2.9, 2.2], [0.12, 0.8, 0.12], '#8a5a36', [Math.PI / 2, 0, 0]]),
      ['box', [-1.2, 1.0, 2.12], [1.1, 2.0, 0.1], '#7a4a28'],
      ['halfdisc', [-1.2, 2.0, 2.12], [0.55, 0.1, 0.4], '#7a4a28', [Math.PI / 2, 0, 0]],
      ['cyl', [1.3, 1.9, 2.12], [0.45, 0.1, 0.45], '#8fd0f0', [Math.PI / 2, 0, 0], 0, 1],
      ['torus', [1.3, 1.9, 2.14], [0.45, 0.45, 0.6], '#fff4e0'],
      ['cyl', [2.4, 0.4, 2.8], [0.35, 0.8, 0.35], '#c8643a'],
      ['ball', [2.4, 0.95, 2.8], [0.4, 0.4, 0.4], '#5aa84a'],
    ]),
  lodge: () =>
    merge([
      ['rbox', [0, 1.7, -0.6], [8, 3.4, 6], (x, y) => (Math.abs(((y + 10) % 0.42) - 0.21) < 0.06 ? '#7a4a28' : '#b07a48')],
      ...gable(8, 6, 3.4, 0.55, '#3a6a4a', '#b07a48').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.6]), p)),
      ...chimney(2.6, 6.4, -1.2, '#8a8a96'),
      ...door(0, 2.4, '#5a3018', 2.1),
      ...win(-2.4, 1.8, 2.4, '#c8433a', '#ffd23f'),
      ...win(2.4, 1.8, 2.4, '#c8433a', '#ffd23f'),
      ['cyl', [3.2, 0.2, 4.2], [1.6, 0.4, 1.6], '#9a9aa6'],
      ['cyl', [3.2, 0.36, 4.2], [1.35, 0.06, 1.35], '#7ad8ff', [0, 0, 0], 0, 0.6],
    ]),
  stall: () =>
    merge([
      ['rbox', [0, 0.6, 0], [3.6, 1.2, 1.8], '#c98a4a'],
      ...[-1, 1].flatMap((sx) => [['cyl', [sx * 1.7, 1.4, 0.85], [0.08, 2.8, 0.08], '#fff8ec'], ['cyl', [sx * 1.7, 1.4, -0.85], [0.08, 2.8, 0.08], '#fff8ec']]),
      ['rbox', [0, 2.85, 0.2], [4.0, 0.25, 2.5], (x) => (Math.abs(((x + 10) % 0.8) - 0.4) < 0.2 ? 'tint' : '#ffffff'), [0.2, 0, 0]],
      ...[-1.1, -0.4, 0.3, 1.0].map((x, i) => ['ball', [x, 1.35, 0.25], [0.32, 0.24, 0.32], ['#ff5a4a', '#ffb020', '#62cf45', '#ffe27a'][i]]),
      ['ball', [1.4, 2.4, 1.0], [0.16, 0.16, 0.16], '#fff6b0', [0, 0, 0], 0, 1],
    ]),
  lamp: () =>
    merge([
      ['cyl', [0, 2.1, 0], [0.09, 4.2, 0.09], '#3a4250'],
      ['cyl', [0, 0.15, 0], [0.22, 0.3, 0.22], '#3a4250'],
      ['box', [0.35, 4.15, 0], [0.75, 0.08, 0.08], '#3a4250'],
      ['cone4', [0.7, 4.15, 0], [0.32, 0.3, 0.32], '#3a4250', [Math.PI, Math.PI / 4, 0]],
      ['ball', [0.7, 3.88, 0], [0.2, 0.22, 0.2], '#fff3b0', [0, 0, 0], 0, 1.4],
    ]),
  streettree: () =>
    merge([
      ['cyl', [0, 1.0, 0], [0.18, 2.0, 0.18], '#8a5a3a'],
      ['ball', [0, 2.8, 0], [1.3, 1.25, 1.3], 'tint'],
      ['ball', [0.5, 3.3, 0.3], [0.7, 0.7, 0.7], 'tint'],
      ['cyl', [0, 0.06, 0], [0.7, 0.12, 0.7], '#8a6a4a'],
    ]),
  clock: () =>
    merge([
      ['rbox', [0, 0.4, 0], [4.4, 0.8, 4.4], '#c8c0b4'],
      ['rbox', [0, 5.2, 0], [3.2, 9.6, 3.2], (x, y) => (Math.abs(((y + 10) % 1.6) - 0.8) < 0.07 ? '#c8b8a0' : '#f0e4cc')],
      ['rbox', [0, 10.2, 0], [3.7, 0.4, 3.7], '#a5683a'],
      ['cone4', [0, 12.0, 0], [2.7, 3.4, 2.7], tiles('#4a6ea8'), [0, Math.PI / 4, 0]],
      ...[0, 1, 2, 3].flatMap((k) => {
        const a = (k * Math.PI) / 2,
          sx = Math.sin(a),
          sz = Math.cos(a);
        return [
          ['cyl', [sx * 1.62, 8.0, sz * 1.62], [1.05, 0.08, 1.05], '#fff8e0', [Math.PI / 2, a, 0], 0, 0.8],
          ['torus', [sx * 1.65, 8.0, sz * 1.65], [1.05, 1.05, 0.5], '#ffc93a', [0, a, 0]],
          ['box', [sx * 1.7, 8.25, sz * 1.7], [0.1, 0.6, 0.05], '#26303a', [0, a, 0]],
          ['box', [sx * 1.7 + sz * 0.2, 8.0, sz * 1.7 - sx * 0.2], [0.45, 0.1, 0.05], '#26303a', [0, a, 0]],
        ];
      }),
      ['ball', [0, 13.9, 0], [0.22, 0.22, 0.22], '#ffc93a'],
      ...door(0, 1.6, '#5a3420', 2.2),
    ]),
  church: () =>
    merge([
      ['rbox', [0, 2.2, -0.6], [7.6, 4.4, 4.6], '#fff8ec'],
      ['rbox', [0, 0.2, -0.6], [7.8, 0.4, 4.8], '#c8c0b4'],
      ...gable(7.6, 4.6, 4.4, 0.35, '#b8483c', '#fff8ec').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.6]), p)),
      ['rbox', [-2.6, 4.6, 1.2], [2.2, 9.2, 2.2], '#fff8ec'],
      ['cone4', [-2.6, 10.8, 1.2], [1.8, 3.4, 1.8], tiles('#b8483c'), [0, Math.PI / 4, 0]],
      ['box', [-2.6, 12.9, 1.2], [0.14, 1.0, 0.14], '#ffc93a'],
      ['box', [-2.6, 13.0, 1.2], [0.6, 0.14, 0.14], '#ffc93a'],
      ['cyl', [-2.6, 7.0, 2.32], [0.5, 0.06, 0.5], '#ff9ad0', [Math.PI / 2, 0, 0], 0, 1],
      ...door(-2.6, 2.3, '#7a4a28', 2.2),
      ...[-0.4, 1.4, 3.0].map((x) => ['box', [x, 2.4, 1.72], [0.6, 1.7, 0.08], '#9ad8ff', [0, 0, 0], 0, 1]),
      ...[-0.4, 1.4, 3.0].map((x) => ['halfdisc', [x, 3.25, 1.72], [0.3, 0.08, 0.3], '#9ad8ff', [Math.PI / 2, 0, 0], 0, 1]),
    ]),
  school: () =>
    merge([
      ['rbox', [0, 1.8, -0.5], [9, 3.6, 4.4], '#ffd66a'],
      ['rbox', [0, 0.2, -0.5], [9.2, 0.4, 4.6], '#c8c0b4'],
      ...gable(9, 4.4, 3.6, 0.4, '#3a9a6a').map((p) => ((p[1] = [p[1][0], p[1][1], p[1][2] - 0.5]), p)),
      ...[-3.2, -1.6, 1.6, 3.2].flatMap((x) => win(x, 2.0, 1.72, null, null)),
      ...door(0, 1.72, '#3a6a9a', 2.1),
      ['rbox', [0, 6.6, -0.5], [1.3, 1.6, 1.3], '#fff8ec'],
      ['cone24', [0, 7.9, -0.5], [0.45, 0.6, 0.45], '#ffc93a'],
      ['cyl', [5.2, 3.2, 2.6], [0.07, 6.4, 0.07], '#f4f0e6'],
      ['box', [5.7, 5.9, 2.6], [1.0, 0.65, 0.05], '#ff5a4a'],
      ...[-1, 1].map((s) => ['box', [s * 4, 0.5, 3.2], [0.12, 1.0, 0.12], '#e8433a']),
    ]),
  fountain: () =>
    merge([
      ['cyl24', [0, 0.35, 0], [3.2, 0.7, 3.2], '#d8d0c4'],
      ['cyl24', [0, 0.72, 0], [2.75, 0.06, 2.75], '#7ad0ff'],
      ['cyl', [0, 1.4, 0], [0.4, 1.8, 0.4], '#d8d0c4'],
      ['cyl24', [0, 2.3, 0], [1.2, 0.24, 1.2], '#d8d0c4'],
      ['ball', [0, 2.7, 0], [0.4, 0.55, 0.4], '#bfeaff', [0, 0, 0], 0, 0.5],
    ]),
  wtower: () =>
    merge([
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['cyl', [sx * 1.2, 2.4, sz * 1.2], [0.16, 4.8, 0.16], '#7a5236', [sz * 0.12, 0, -sx * 0.12]])),
      ['cyl24', [0, 6.0, 0], [1.9, 2.9, 1.9], (x, y) => (Math.abs(((y + 10) % 0.9) - 0.45) < 0.07 ? '#5a6a7a' : '#7fa8c8')],
      ['cone24', [0, 8.1, 0], [2.1, 1.2, 2.1], '#5a6a7a'],
      ['cyl', [2.1, 5.3, 0], [0.16, 1.8, 0.16], '#3a4250', [0, 0, 1.2]],
    ]),
  windmill: () =>
    merge([
      ['taper', [0, 4.8, 0], [2.4, 9.6, 2.4], (x, y) => (Math.abs(((y + 10) % 1.6) - 0.8) < 0.07 ? '#d8c8b0' : '#fff4e0')],
      ['cone24', [0, 10.6, 0], [2.1, 2.4, 2.1], tiles('#c8433a')],
      ['box', [0, 1.3, 1.85], [1.2, 2.4, 0.14], '#7a4a28'],
      ['cyl', [0, 9.4, 1.9], [0.27, 0.9, 0.27], '#3a4250', [Math.PI / 2, 0, 0]],
      ['box', [0, 5.5, 1.8], [0.7, 0.8, 0.1], '#8fd0f0', [0, 0, 0], 0, 1],
    ]),
  blades: () =>
    merge([
      ...[0, 1, 2, 3].map((i) => ['box', [Math.cos((i * Math.PI) / 2) * 3.1, Math.sin((i * Math.PI) / 2) * 3.1, 0], [i % 2 ? 1.2 : 6.0, i % 2 ? 6.0 : 1.2, 0.1], (x, y) => (Math.abs(((x + y + 20) % 0.75) - 0.37) < 0.07 ? '#a5683a' : '#fff8ec')]),
      ['ball', [0, 0, 0.15], [0.45, 0.45, 0.3], '#c8433a'],
    ]),
  field: () =>
    merge([
      [new T.PlaneGeometry(13, 10, 26, 1).rotateX(-Math.PI / 2), [0, 0.07, 0], [1, 1, 1], (x) => (Math.floor((x + 20) * 2) % 2 ? '#a8d04a' : '#9a7a4a')],
      ...Array.from({ length: 14 }, (_, i) => ['lowball', [-6 + i * 0.95, 0.25, ((i * 37) % 7) - 3.4], [0.42, 0.3, 0.42], i % 3 ? '#5cb83a' : '#ffb020']),
      ...fence(13, 5.2, 2.2),
    ]),
  boat: () =>
    merge([
      ['rbox', [0, 0.3, 0], [1.6, 0.6, 4.2], (x, y) => (y > 0.45 ? '#fff8ec' : 'tint')],
      ['cone4', [0, 0.3, 2.3], [0.8, 0.9, 0.3], 'tint', [Math.PI / 2, Math.PI / 4, 0]],
      ['cyl', [0, 2.2, 0.2], [0.07, 3.8, 0.07], '#7a5236'],
      ['tri', [0.06, 2.3, -0.4], [1.4, 0.04, 1.2], '#fff8ec', [0, 0, Math.PI / 2]],
    ]),
  pier: () =>
    merge([
      ['rbox', [0, 0.9, 0], [3.2, 0.25, 16], (x, y, z) => (Math.abs(((z + 20) % 1.0) - 0.5) < 0.06 ? '#8a5a36' : '#c0844e')],
      ...[-7, -3.5, 0, 3.5, 7].flatMap((z) => [-1.4, 1.4].map((x) => ['cyl', [x, 0.0, z], [0.18, 2.4, 0.18], '#6a4024'])),
      ...[-7, 0, 7].map((z) => ['cyl', [1.5, 1.6, z], [0.1, 1.2, 0.1], '#6a4024']),
      ['ball', [1.5, 2.3, 7], [0.18, 0.18, 0.18], '#fff3b0', [0, 0, 0], 0, 1.2],
    ]),
};
// ── nature ──
export const NATURE = {
  pine: () => merge([['cyl', [0, 0.7, 0], [0.22, 1.4, 0.22], '#8a5a3a'], ['cone', [0, 2.2, 0], [1.5, 2.4, 1.5], 'tint'], ['cone', [0, 3.5, 0], [1.1, 1.9, 1.1], 'tint']]),
  round: () => merge([['cyl', [0, 0.8, 0], [0.24, 1.6, 0.24], '#8a5a3a'], ['ball', [0, 2.6, 0], [1.5, 1.4, 1.5], 'tint'], ['ball', [0.6, 3.1, 0.3], [0.8, 0.8, 0.8], 'tint']]),
  bush: () => merge([['lowball', [0, 0.5, 0], [1.0, 0.7, 0.9], 'tint'], ['lowball', [0.6, 0.4, 0.3], [0.6, 0.5, 0.6], 'tint']]),
  flowers: () => merge([...Array.from({ length: 6 }, (_, i) => ['ball', [Math.cos(i) * 0.8, 0.2, Math.sin(i * 1.7) * 0.8], [0.2, 0.2, 0.2], i % 2 ? 'tint' : '#ffffff']), ['lowball', [0, 0.1, 0], [0.9, 0.15, 0.9], '#5cb83a']]),
  snowpine: () => merge([['cyl', [0, 0.6, 0], [0.22, 1.2, 0.22], '#7a5236'], ['cone', [0, 2.0, 0], [1.5, 2.2, 1.5], (x, y) => (y > 2.4 ? '#ffffff' : '#3a7a5a')], ['cone', [0, 3.3, 0], [1.1, 1.8, 1.1], (x, y) => (y > 3.5 ? '#ffffff' : '#3a7a5a')]]),
  palm: () => merge([['taper', [0.3, 2.0, 0], [0.25, 4.0, 0.25], (x, y) => (Math.abs(((y + 10) % 0.5) - 0.25) < 0.08 ? '#a5784a' : '#c8945a'), [0, 0, -0.15]], ...[0, 1, 2, 3, 4].map((i) => ['ball', [0.6 + Math.cos(i * 1.26) * 1.1, 4.0, Math.sin(i * 1.26) * 1.1], [1.3, 0.12, 0.45], '#4cb83a', [0, -i * 1.26, -0.3]]), ['ball', [0.6, 3.9, 0], [0.25, 0.25, 0.25], '#7a4a28']]),
  cactus: () => merge([['cyl', [0, 1.1, 0], [0.4, 2.2, 0.4], '#5aa84a'], ['ball', [0, 2.2, 0], [0.4, 0.4, 0.4], '#5aa84a'], ['cyl', [0.6, 1.2, 0], [0.22, 0.9, 0.22], '#5aa84a'], ['ball', [0.6, 1.65, 0], [0.22, 0.22, 0.22], '#ff7ab0']]),
  rock: () => merge([['lowball', [0, 0.4, 0], [1.2, 0.8, 1.0], 'tint'], ['lowball', [0.8, 0.3, 0.4], [0.6, 0.5, 0.6], 'tint']]),
  tuft: () => merge([...[0, 1, 2, 3, 4].map((i) => ['cone', [Math.cos(i * 1.3) * 0.25, 0.35, Math.sin(i * 1.3) * 0.25], [0.12, 0.7 + (i % 2) * 0.3, 0.12], 'tint', [Math.cos(i * 1.3) * 0.35, 0, -Math.sin(i * 1.3) * 0.35]])]),
  pebble: () => merge([['lowball', [0, 0.1, 0], [0.5, 0.3, 0.4], 'tint'], ['lowball', [0.5, 0.08, 0.2], [0.3, 0.2, 0.3], 'tint']]),
  crops: () => BUILD.field(),
  reed: () => merge([...[0, 1, 2, 3].map((i) => ['cyl', [Math.cos(i * 1.6) * 0.3, 0.8, Math.sin(i * 1.6) * 0.3], [0.05, 1.6, 0.05], '#6a9a3a', [0.1 * Math.cos(i), 0, 0.1 * Math.sin(i)]]), ['cyl', [0, 1.6, 0], [0.1, 0.4, 0.1], '#7a4a28']]),
};
export function cowGeo() {
  return merge([
    ['rbox', [0, 0.95, 0], [0.9, 0.75, 1.6], (x, y, z) => (Math.sin(x * 5 + z * 3) * Math.sin(z * 4 - x * 2) > 0.3 ? '#2e3440' : '#ffffff')],
    ['rbox', [0, 1.15, 0.95], [0.6, 0.6, 0.6], '#ffffff'],
    ['rbox', [0, 1.0, 1.28], [0.5, 0.3, 0.2], '#ffb0b8'],
    ['cone', [0.24, 1.55, 0.95], [0.07, 0.25, 0.07], '#fff3c0'],
    ['cone', [-0.24, 1.55, 0.95], [0.07, 0.25, 0.07], '#fff3c0'],
    ['ball', [0.36, 1.38, 0.85], [0.16, 0.08, 0.1], '#2e3440'],
    ['ball', [-0.36, 1.38, 0.85], [0.16, 0.08, 0.1], '#2e3440'],
    ['ball', [0.15, 1.3, 1.22], [0.07, 0.08, 0.05], '#1d2430'],
    ['ball', [-0.15, 1.3, 1.22], [0.07, 0.08, 0.05], '#1d2430'],
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => ['cyl', [sx * 0.3, 0.3, sz * 0.55], [0.11, 0.6, 0.11], '#f4f0e6'])),
    ['ball', [0, 0.62, 0.3], [0.22, 0.14, 0.2], '#ffb0b8'],
    ['cyl', [0, 1.0, -0.85], [0.04, 0.5, 0.04], '#2e3440', [0.6, 0, 0]],
  ]);
}
export function boulderGeo() {
  return merge([
    ['lowball', [0, 0.7, 0], [1.4, 1.1, 1.2], '#8a8a96'],
    ['lowball', [1.1, 0.5, 0.6], [0.8, 0.7, 0.8], '#a0a0aa'],
    ['lowball', [-0.9, 0.45, -0.5], [0.7, 0.6, 0.7], '#7a7a86'],
    ['lowball', [0.2, 1.5, 0.1], [0.6, 0.5, 0.6], '#b0b0ba'],
  ]);
}
export function carGeo() {
  return merge([
    ['rbox', [0, 0.45, 0], [1.1, 0.5, 2.0], 'tint'],
    ['rbox', [0, 0.9, -0.15], [0.95, 0.45, 1.1], '#bfeaff'],
    ['rbox', [0, 1.14, -0.15], [0.98, 0.08, 1.12], 'tint'],
    ...[-1, 1].flatMap((sx) => [-0.6, 0.6].map((z) => ['wheel', [sx * 0.5, 0.22, z], [0.14, 0.22, 0.22], '#2e3440'])),
    ['ball', [0.32, 0.5, 1.0], [0.12, 0.1, 0.05], '#fff6b0'],
    ['ball', [-0.32, 0.5, 1.0], [0.12, 0.1, 0.05], '#fff6b0'],
  ]);
}
export function portalGeo() {
  // a stone arch, open along z, track runs through x = 0
  const P = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    P.push(['rbox', [Math.cos(a) * 1.9, 1.6 + Math.sin(a) * 1.9, 0], [0.9, 0.9, 1.2], i % 2 ? '#a8a0a0' : '#c0b8b0', [0, 0, a]]);
  }
  P.push(['rbox', [-1.9, 0.8, 0], [0.9, 1.6, 1.2], '#b0a8a0'], ['rbox', [1.9, 0.8, 0], [0.9, 1.6, 1.2], '#b0a8a0'], ['halfdisc', [0, 0.02, 0], [1.6, 3.2, 0.2], '#1d2026', [Math.PI / 2, 0, Math.PI / 2]]);
  return merge(P);
}
export function coinGeo() {
  return merge([
    ['disc', [0, 0, 0], [0.5, 0.12, 0.5], '#ffcf3a', [Math.PI / 2, 0, 0]],
    ['disc', [0, 0, 0.06], [0.32, 0.04, 0.32], '#ffe27a', [Math.PI / 2, 0, 0]],
  ]);
}
