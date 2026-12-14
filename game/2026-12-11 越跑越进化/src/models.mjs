// 越跑越进化 models: every vehicle, driver, part and prop is one merged geometry with vertex
// colours (toy look) plus a back-face ink hull. A colour may be a function (x,y,z) => hex.
import * as T from 'three';

const G = {
  box: new T.BoxGeometry(1, 1, 1),
  rbox: roundBox(0.12),
  rbox2: roundBox(0.24),
  cyl: new T.CylinderGeometry(1, 1, 1, 14),
  cyl6: new T.CylinderGeometry(1, 1, 1, 6),
  cyl8: new T.CylinderGeometry(1, 1, 1, 8),
  taper: new T.CylinderGeometry(0.6, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 16),
  cone5: new T.ConeGeometry(1, 1, 5),
  cone4: new T.ConeGeometry(1, 1, 4),
  ball: new T.SphereGeometry(1, 12, 9),
  lowball: new T.SphereGeometry(1, 7, 5),
  half: new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new T.TorusGeometry(1, 0.28, 8, 20),
  wheel: new T.CylinderGeometry(1, 1, 1, 18).rotateZ(Math.PI / 2),
  disc: new T.CylinderGeometry(1, 1, 1, 24)
};
function roundBox(rad) {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3), p = g.attributes.position, v = new T.Vector3(), c = new T.Vector3();
  const k = 0.5 - rad;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(-k, Math.min(k, v.x)), Math.max(-k, Math.min(k, v.y)), Math.max(-k, Math.min(k, v.z)));
    const d = v.clone().sub(c); if (d.length() > 0) v.copy(c.add(d.normalize().multiplyScalar(rad)));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v3 = new T.Vector3(), s3 = new T.Vector3(), col = new T.Color();
// part: [geometry, [x,y,z], [sx,sy,sz], colour, [rx,ry,rz], glow]
export function merge(parts) {
  const pos = [], nor = [], cl = [], gw = [];
  for (const [gk, p, s, c, r = [0, 0, 0], glow = 0] of parts) {
    const g0 = typeof gk === 'string' ? G[gk] : gk;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    e.set(r[0], r[1], r[2]); m4.compose(v3.set(p[0], p[1], p[2]), q.setFromEuler(e), s3.set(s[0], s[1], s[2]));
    g.applyMatrix4(m4);
    const gp = g.attributes.position, fn = typeof c === 'function' ? c : null;
    if (!fn) col.set(c);
    for (let i = 0; i < gp.count; i++) {
      if (fn && i % 3 === 0) col.set(fn((gp.getX(i) + gp.getX(i + 1) + gp.getX(i + 2)) / 3, (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3, (gp.getZ(i) + gp.getZ(i + 1) + gp.getZ(i + 2)) / 3));
      cl.push(col.r, col.g, col.b); gw.push(glow);
    }
    for (const x of gp.array) pos.push(x);
    for (const x of g.attributes.normal.array) nor.push(x);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
  out.setAttribute('glow', new T.Float32BufferAttribute(gw, 1));
  // Smoothed normals for the ink hull so box corners do not crack open.
  const acc = new Map(), on = new Float32Array(nor.length);
  const key = i => `${Math.round(pos[i * 3] * 300)},${Math.round(pos[i * 3 + 1] * 300)},${Math.round(pos[i * 3 + 2] * 300)}`;
  for (let i = 0; i < pos.length / 3; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2]; acc.set(k, a); }
  for (let i = 0; i < pos.length / 3; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; on[i * 3] = a[0] / l; on[i * 3 + 1] = a[1] / l; on[i * 3 + 2] = a[2] / l; }
  out.setAttribute('outlineNormal', new T.BufferAttribute(on, 3));
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
export function outlineMaterial(width = 0.04, color = '#262033') {
  const m = new T.MeshBasicMaterial({ color, side: T.BackSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uW = { value: width };
    sh.vertexShader = 'attribute vec3 outlineNormal; uniform float uW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += outlineNormal * uW;');
  };
  m.customProgramCacheKey = () => 'ink' + width;
  return m;
}
// Micro-gloss toy material; vertex 'glow' lights things up (lamps, neon windows, flames).
export function toyMaterial(shared = {}, opts = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: opts.rough ?? 0.5, metalness: 0.04 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uGlowK = shared.uGlowK || { value: 1 };
    sh.vertexShader = 'attribute float glow; varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    sh.fragmentShader = 'uniform float uGlowK; varying float vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlowK;');
  };
  m.customProgramCacheKey = () => 'toy';
  return m;
}

// ---------- paints ----------
export const PAINT = {
  red: ['#ff4b3e', '#c92f2a'], sky: ['#3aa0ff', '#2470c9'], mint: ['#3fd0a0', '#26957a'], sun: ['#ffcf33', '#e29a12'],
  grape: ['#9a5cff', '#6a38c4'], candy: ['#ff8fc8', '#e2559c'], night: ['#2b2b36', '#ffc83a'], zebra: ['#ffffff', '#24242c']
};
const paintOf = id => {
  const p = PAINT[id] || PAINT.red;
  if (id === 'zebra') return [(x, y, z) => (Math.floor((z + x * 0.4 + 10) * 2.6) % 2 ? '#ffffff' : '#26262e'), '#26262e'];
  return p;
};
const TRIM = '#2e3140', CHROME = '#dfe6ee', TYRE = '#26262e', GLASS = '#30476a', LAMP = '#fff4b8', TAIL = '#ff4040';

// Wheel geometry (merged, spins about x).
const wheelCache = {};
export function wheelGeo(r, w, rim = '#e8edf3', knobby = false) {
  const k = `${r}|${w}|${rim}|${knobby}`;
  if (wheelCache[k]) return wheelCache[k];
  const parts = [['wheel', [0, 0, 0], [w, r, r], TYRE], ['wheel', [0, 0, 0], [w + 0.02, r * 0.58, r * 0.58], rim], ['wheel', [0, 0, 0], [w + 0.05, r * 0.2, r * 0.2], TRIM]];
  if (knobby) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; parts.push(['box', [0, Math.sin(a) * r, Math.cos(a) * r], [w * 1.04, r * 0.22, r * 0.2], TYRE, [a, 0, 0]]); }
  return (wheelCache[k] = merge(parts));
}

// Each tier: body parts, wheels [x,y,z,r,w,rim,knobby], driver seat, flame mounts, sticker spot.
export function vehicleSpec(tier, paintId) {
  const [P, P2] = paintOf(paintId);
  const body = [];
  const add = (...a) => body.push(a);
  let wheels = [], seat, flames = [], sticker, size; const glass = [];
  if (tier === 0) { // 三轮车: big front wheel, two little ones behind, a basket and a bell
    wheels = [[0, 0.44, 0.62, 0.44, 0.13, '#ffcf33'], [-0.46, 0.3, -0.45, 0.3, 0.15, '#ffffff'], [0.46, 0.3, -0.45, 0.3, 0.15, '#ffffff']];
    add('cyl', [0, 0.3, -0.45], [0.05, 0.92, 0.05], TRIM, [0, 0, Math.PI / 2]);
    add('rbox', [0, 0.48, 0.02], [0.2, 0.18, 1.05], P, [0.12, 0, 0]);
    add('rbox', [0, 0.5, -0.5], [0.78, 0.24, 0.42], P2);
    add('rbox', [0, 0.64, -0.5], [0.82, 0.05, 0.46], P);
    add('rbox', [0, 0.64, -0.16], [0.34, 0.1, 0.36], '#3a2f3f');
    for (const sx of [-1, 1]) add('cyl', [sx * 0.06, 0.7, 0.58], [0.03, 0.62, 0.03], CHROME, [-0.25, 0, 0]);
    add('cyl', [0, 0.98, 0.5], [0.03, 0.60, 0.03], CHROME, [0, 0, Math.PI / 2]);
    for (const sx of [-1, 1]) add('ball', [sx * 0.30, 0.98, 0.5], [0.036, 0.036, 0.036], '#ff5d73');
    add('ball', [0.2, 1.04, 0.52], [0.06, 0.045, 0.06], '#ffd23f');
    add('rbox', [0, 0.84, 0.8], [0.42, 0.24, 0.3], (x, y, z) => (Math.floor((y + 2) * 22) % 2 ? '#d9a35a' : '#b97f3c'));
    add('cyl', [-0.36, 1.0, -0.66], [0.018, 0.9, 0.018], '#ffffff');
    add('cone', [-0.36, 1.36, -0.78], [0.02, 0.26, 0.14], '#ff5d73', [Math.PI / 2, 0, 0]);
    seat = [0, 0.66, -0.2]; sticker = [0, 0.77, -0.5, 0.18]; size = 1;
  } else if (tier === 1) { // 卡丁车
    wheels = [[-0.62, 0.27, 0.62, 0.27, 0.26, CHROME], [0.62, 0.27, 0.62, 0.27, 0.26, CHROME], [-0.66, 0.31, -0.58, 0.31, 0.34, CHROME], [0.66, 0.31, -0.58, 0.31, 0.34, CHROME]];
    add('rbox', [0, 0.2, 0], [1.0, 0.12, 1.9], TRIM);
    add('rbox', [0, 0.34, 0.66], [0.72, 0.24, 0.7], P);
    add('rbox', [0, 0.24, 1.02], [1.26, 0.12, 0.16], P2);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.46, 0.33, -0.02], [0.24, 0.22, 0.95], P);
    add('rbox', [0, 0.44, -0.42], [0.52, 0.18, 0.4], '#3a2f3f');
    add('rbox', [0, 0.66, -0.6], [0.52, 0.42, 0.1], '#3a2f3f', [-0.2, 0, 0]);
    add('torus', [0, 0.66, 0.24], [0.17, 0.17, 0.17], TRIM, [-0.9, 0, 0]);
    add('cyl', [0, 0.52, 0.34], [0.03, 0.3, 0.03], TRIM, [-0.9, 0, 0]);
    add('rbox', [0.26, 0.46, -0.78], [0.42, 0.3, 0.32], '#9aa3ad');
    add('cyl', [0.26, 0.64, -0.78], [0.11, 0.08, 0.11], '#c9d1da');
    add('cyl', [0.48, 0.5, -0.98], [0.06, 0.32, 0.06], TRIM, [Math.PI / 2 - 0.4, 0, 0]);
    add('rbox', [0, 0.3, -0.98], [1.34, 0.12, 0.12], P2);
    add('rbox', [0, 0.5, 0.98], [0.38, 0.26, 0.05], '#ffffff', [-0.35, 0, 0]);
    seat = [0, 0.5, -0.32]; sticker = [0, 0.47, 0.7, 0.22]; size = 1.05;
  } else if (tier === 2) { // 越野车: big knobby wheels, roll cage, light bar, spare tyre
    wheels = [[-0.92, 0.62, 0.82, 0.62, 0.5, '#ffcf33', 1], [0.92, 0.62, 0.82, 0.62, 0.5, '#ffcf33', 1], [-0.92, 0.62, -0.78, 0.62, 0.5, '#ffcf33', 1], [0.92, 0.62, -0.78, 0.62, 0.5, '#ffcf33', 1]];
    add('rbox2', [0, 0.86, 0], [1.42, 0.46, 2.2], P);
    add('rbox', [0, 1.12, 0.62], [1.3, 0.18, 0.8], P);
    add('rbox', [0, 0.62, 0], [1.2, 0.16, 2.3], TRIM);
    for (const sx of [-1, 1]) { add('rbox', [sx * 0.8, 0.98, 0.78], [0.2, 0.12, 0.74], P2); add('rbox', [sx * 0.8, 0.98, -0.75], [0.2, 0.12, 0.74], P2); }
    add('rbox', [0, 0.7, 1.18], [1.56, 0.22, 0.2], TRIM);
    for (const sx of [-1, 1]) add('cyl', [sx * 0.42, 0.98, 1.24], [0.04, 0.5, 0.04], CHROME);
    add('cyl', [0, 1.22, 1.24], [0.04, 0.84, 0.04], CHROME, [0, 0, Math.PI / 2]);
    add('rbox', [0, 1.36, 0.2], [1.18, 0.42, 0.06], GLASS, [-0.35, 0, 0]);
    for (const sx of [-1, 1]) { add('cyl', [sx * 0.62, 1.42, -0.55], [0.05, 0.72, 0.05], TRIM); add('cyl', [sx * 0.62, 1.66, -0.1], [0.05, 0.9, 0.05], TRIM, [Math.PI / 2 - 0.25, 0, 0]); }
    add('cyl', [0, 1.78, -0.55], [0.05, 1.28, 0.05], TRIM, [0, 0, Math.PI / 2]);
    add('rbox', [0, 1.86, -0.55], [0.9, 0.12, 0.14], TRIM);
    for (let i = 0; i < 4; i++) add('ball', [-0.33 + i * 0.22, 1.88, -0.47], [0.07, 0.07, 0.04], LAMP, [0, 0, 0], 1.2);
    for (const sx of [-1, 1]) add('ball', [sx * 0.48, 0.98, 1.12], [0.12, 0.12, 0.05], LAMP, [0, 0, 0], 1.2);
    add('wheel', [0, 1.06, -1.2], [0.38, 0.24, 0.38], TYRE, [0, Math.PI / 2, 0]);
    add('wheel', [0, 1.06, -1.33], [0.2, 0.04, 0.2], '#ffcf33', [0, Math.PI / 2, 0]);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.7, 0.86, -1.1], [0.12, 0.14, 0.04], TAIL, [0, 0, 0], 0.8);
    seat = [0, 1.23, -0.3]; sticker = [0, 1.22, 0.7, 0.3]; size = 1.25;
  } else if (tier === 3) { // 跑车: low wedge, stripes, wing
    wheels = [[-0.78, 0.36, 0.88, 0.36, 0.3, CHROME], [0.78, 0.36, 0.88, 0.36, 0.3, CHROME], [-0.8, 0.39, -0.86, 0.39, 0.36, CHROME], [0.8, 0.39, -0.86, 0.39, 0.36, CHROME]];
    const stripe = (x, y, z) => (Math.abs(x) < 0.2 && Math.abs(x) > 0.06 && y > 0.6 ? '#ffffff' : (typeof P === 'function' ? P(x, y, z) : P));
    add('rbox2', [0, 0.52, 0], [1.5, 0.38, 2.6], stripe);
    add('rbox', [0, 0.45, 1.26], [1.34, 0.24, 0.66], stripe, [0.12, 0, 0]);
    add('rbox2', [0, 0.68, -0.78], [1.6, 0.3, 0.9], stripe);
    add('rbox', [0, 0.3, 0], [1.4, 0.12, 2.7], TRIM);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.56, 0.95, -0.15], [0.08, 0.42, 1.0], P2, [0, 0, sx * -0.25]);
    // Open cockpit for the taller driver.
    glass.push(['rbox', [0, 0.94, -0.12], [1.1, 0.42, 1.2], '#9fd8ff']);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.77, 0.56, -0.2], [0.06, 0.16, 0.5], TRIM);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.5, 0.9, -1.12], [0.08, 0.36, 0.14], TRIM);
    add('rbox', [0, 1.08, -1.18], [1.62, 0.07, 0.34], P2);
    for (const sx of [-1, 1]) add('ball', [sx * 0.5, 0.55, 1.5], [0.17, 0.08, 0.06], LAMP, [0, 0, 0], 1.2);
    for (const sx of [-1, 1]) add('rbox', [sx * 0.52, 0.66, -1.24], [0.34, 0.09, 0.05], TAIL, [0, 0, 0], 0.9);
    for (const sx of [-1, 1]) add('cyl', [sx * 0.25, 0.4, -1.32], [0.07, 0.14, 0.07], CHROME, [Math.PI / 2, 0, 0]);
    seat = [0, 0.73, -0.15]; sticker = [0, 0.74, 0.95, 0.26]; size = 1.3;
    flames = [[-0.25, 0.4, -1.42, 0.5], [0.25, 0.4, -1.42, 0.5]];
  } else { // 火箭车: capsule body, nose cone, fins, thrusters
    wheels = [[-0.72, 0.3, 0.85, 0.3, 0.24, CHROME], [0.72, 0.3, 0.85, 0.3, 0.24, CHROME], [-0.78, 0.32, -0.8, 0.32, 0.3, CHROME], [0.78, 0.32, -0.8, 0.32, 0.3, CHROME]];
    const band = (x, y, z) => (z > 0.75 && z < 0.95 ? '#ffffff' : (typeof P === 'function' ? P(x, y, z) : P));
    add('cyl', [0, 0.86, -0.15], [0.64, 2.3, 0.64], band, [Math.PI / 2, 0, 0]);
    add('cone', [0, 0.86, 1.48], [0.64, 1.05, 0.64], (x, y, z) => (z > 1.75 ? '#ff4b3e' : '#ffffff'), [Math.PI / 2, 0, 0]);
    add('taper', [0, 0.86, -1.42], [0.5, 0.3, 0.5], CHROME, [-Math.PI / 2, 0, 0]);
    add('disc', [0, 0.86, -1.58], [0.36, 0.03, 0.36], '#ffb03a', [Math.PI / 2, 0, 0], 2.2);
    add('rbox', [0, 1.78, -1.0], [0.1, 1.2, 0.9], P2, [0.35, 0, 0]);
    for (const sx of [-1, 1]) add('rbox', [sx * 1.0, 0.7, -1.0], [1.0, 0.1, 0.85], P2, [0, 0, sx * -0.45]);
    for (const sx of [-1, 1]) { add('cyl', [sx * 0.72, 0.58, -0.5], [0.2, 1.1, 0.2], CHROME, [Math.PI / 2, 0, 0]); add('disc', [sx * 0.72, 0.58, -1.06], [0.14, 0.03, 0.14], '#ffb03a', [Math.PI / 2, 0, 0], 2.2); }
    add('torus', [0, 1.46, 0.15], [0.4, 0.4, 0.4], CHROME, [Math.PI / 2, 0, 0]);
    add('rbox', [0, 0.3, 0], [1.3, 0.12, 2.3], TRIM);
    for (const sx of [-1, 1]) add('ball', [sx * 0.3, 0.72, 1.62], [0.1, 0.1, 0.05], LAMP, [0, 0, 0], 1.4);
    seat = [0, 1.25, 0.15]; sticker = [0.0, 1.5, 0.9, 0.24]; size = 1.4;
    flames = [[0, 0.86, -1.62, 1], [-0.72, 0.58, -1.1, 0.5], [0.72, 0.58, -1.1, 0.5]];
  }
  return { body, wheels, seat, flames, sticker, size, glass };
}

export function stickerParts(id, at) {
  if (!id || id === 'none') return [];
  const [x, y, z, s] = at, out = [['disc', [x, y, z], [s, 0.02, s], '#ffffff']];
  const top = y + 0.015;
  if (id === 'star') out.push(['cone5', [x, top, z], [s * 0.8, 0.02, s * 0.8], '#ffcf33']);
  if (id === 'heart') { for (const sx of [-1, 1]) out.push(['disc', [x + sx * s * 0.28, top, z + s * 0.15], [s * 0.36, 0.02, s * 0.36], '#ff4f7a']); out.push(['cone4', [x, top, z - s * 0.1], [s * 0.62, 0.02, s * 0.62], '#ff4f7a']); }
  if (id === 'bolt') { out.push(['box', [x + s * 0.12, top, z + s * 0.3], [s * 0.22, 0.02, s * 0.6], '#ffb21e', [0, 0.5, 0]]); out.push(['box', [x - s * 0.12, top, z - s * 0.3], [s * 0.22, 0.02, s * 0.6], '#ffb21e', [0, 0.5, 0]]); out.push(['box', [x, top, z], [s * 0.5, 0.02, s * 0.16], '#ffb21e']); }
  if (id === 'flame') { out.push(['cone', [x, top, z], [s * 0.7, 0.02, s * 0.7], '#ff6b1a']); out.push(['cone', [x, top + 0.005, z - s * 0.12], [s * 0.4, 0.02, s * 0.4], '#ffd23f']); }
  if (id === 'num') { out[0][3] = '#26262e'; out.push(['box', [x, top, z + s * 0.4], [s * 0.7, 0.02, s * 0.16], '#ffffff'], ['box', [x - s * 0.05, top, z - s * 0.1], [s * 0.16, 0.02, s * 0.9], '#ffffff', [0, -0.45, 0]]); }
  return out;
}

// Six teams retain the original inventory IDs. Equipment is cosmetic only.
export const DRIVERS = {
  cat: ['#f33830','#fcfcf3','#24244c'], dog: ['#ff9621','#263963','#faf6df'],
  panda: ['#202637','#f4fffe','#0dd6bf'], bunny: ['#ef53a1','#fff4ec','#721157'],
  frog: ['#10c47c','#dbff54','#113c53'], penguin: ['#5160fb','#5dfcff','#2c1748']
};
export function driverGeo(id, level, tier) {
  const [team,second,navy]=DRIVERS[id]||DRIVERS.cat, skin='#ffda38',gold='#ffb715',ink='#101326',p=[];
  const accent=level===4?gold:second, white='#fffdf2', suit=level===4?'#22224d':team;
  const box=(x,y,z,w,h,d,c,rz=0,rx=0)=>p.push(['box',[x,y,z],[w,h,d],c,[rx,0,rz]]);
  const cap=(y,r,h,c)=>p.push(['disc',[0,y,0],[r,h,r],c]);
  const bone=(x,a,b,w,c)=>{
    const dy=b[0]-a[0], dz=b[1]-a[1];
    box(x,(a[0]+b[0])/2,(a[1]+b[1])/2,w,w,Math.hypot(dy,dz)+.042,c,0,-Math.atan2(dy,dz));
  };
  // Seated, hands aligned to handlebars or wheel.
  const [reach,grip,width]=[[.69,.32,.3],[.54,.21,.20],[.40,.21,.24],[.4,.24,.21],[.4,.3,.24]][tier];
  box(0,.294,0,.484,.44,.27,suit);cap(.54,.125,.1,skin);
  box(0,.11,0,.494,.08,.282,navy);box(0,.325,.143,.034,.345,.022,white);
  cap(.51,.198,.052,accent);
  for(const s of [-1,1]){
    bone(s*.125,[.058,0],[.105,.335],.211,navy);
    if(tier<2){
      bone(s*.125,[.105,.32],[-.12,.44],.16,navy);
      box(s*.125,-.12,.47,.183,.14,.25,accent);
      box(s*.125,-.19,.47,.19,.036,.26,ink);
    }
    const elbow=[.232,reach*.42];
    bone(s*.322,[.435,.012],elbow,.158,suit);
    const arm=Math.atan2(.322-width,reach-elbow[1]);
    bone(s*(.322+width)/2,elbow,[grip,reach-.045],.146,level>0?navy:skin);
    p.at(-1)[4][1]=-s*arm;
    box(s*width,grip,reach,.16,.16,.154,level>=2?accent:skin);
    box(s*.318,.472,0,.158,.059,.192,accent);
    box(s*.146,.35,-.145,.067,.30,.022,accent,-s*.32);
    box(s*.17,.371,.145,.066,.27,.022,accent,s*.32);
  }
  // Racing number on the back.
  box(0,.31,-.154,.053,.17,.022,white);box(.025,.38,-.154,.081,.04,.022,white);
  p.push(['disc',[0,.761,0],[.237,.42,.237],skin,[0,0,0],.32]);
  for (const s of [-1,1]) p.push(['ball',[s*.086,.764,.222],[.024,.038,.013],ink]);
  const arc=Array.from({length:15},(_,i)=>{
    const x=(i-7)*.015;
    return new T.Vector3(x,.637+.08*(x/.105)**2,Math.sqrt(.237**2-x*x)+.004);
  });
  p.push([new T.TubeGeometry(new T.CatmullRomCurve3(arc),14,.011,5,false),[0,0,0],[1,1,1],ink]);
  // Each team has its own silhouette even when seen from behind.
  const hat=level===4?'#342169':team;
  cap(.928,.26,.097,hat);
  p.push(['half',[0,.966,0],[.262,.143,.262],hat]);
  if(!level) {
    box(0,.891,.226,.42,.032,.209,team,0,.055);
    box(0,.879,.333,.425,.025,.018,second);
    cap(1.108,.04,.034,second);
  } else {
    cap(.886,.266,.052,accent);
    p.push([new T.CylinderGeometry(.267,.266,.285,20,1,false,1.01,Math.PI*2-2.02),[0,.744,0],[1,1,1],hat]);
    for(const s of [-1,1]){
      p.push(['wheel',[s*.263,.765,.025],[.096,.045,.096],navy]);
      p.push(['wheel',[s*.29,.765,.025],[.066,.021,.066],accent]);
    }
    if(level>=2) {
      box(0,.948,.244,.346,.105,.062,ink);
      for(const s of [-1,1]) box(s*.087,.954,.28,.141,.059,.021,'#56eaff');
      for(const s of [-1,1]) box(s*.105,.75,-.26,.144,.056,.028,accent,-s*.37);
    }
    if(level>=3){
      for(const s of [-1,1])for(let j=0;j<3;j++){
        const w=.27-j*.059;
        box(s*(.27+w*.43),.81-j*.056,-.089,w,.052,.106,j===1?team:accent,s*.47);
      }
    }
  }
  if(level===4){
    cap(1.072,.20,.084,gold);
    for(let i=0;i<6;i++){
      const x=.172*Math.sin(i*Math.PI/3),z=.172*Math.cos(i*Math.PI/3);
      p.push(['cone4',[x,1.168,z],[.103,.19,.103],gold]);
      p.push(['lowball',[x,1.265,z],[.033,.033,.033],i%2?white:'#51f3ff']);
    }
  }else if(id==='penguin'){
    for(let i=0;i<3;i++)box(0,1.112,.12-i*.12,.062,.12+i*.035,.125,accent,0,-.3);
  }else for(const s of [-1,1]){
    const x=s*.174;
    if(id==='cat'){p.push(['cone4',[x,1.085,-.022],[.105,.206,.106],team,[0,Math.PI/4,-s*.23]]);box(x,1.078,.043,.063,.068,.022,white,-s*.23)}
    if(id==='dog')box(s*.251,.955,-.092,.109,.275,.122,navy,s*.32);
    if(id==='panda')p.push(['ball',[x,1.093,0],[.105,.105,.068],ink]);
    if(id==='bunny'){box(s*.12,1.176,0,.107,.294,.085,team,-s*.26);box(s*.12,1.18,.046,.05,.212,.016,white,-s*.26)}
    if(id==='frog'){p.push(['ball',[s*.14,1.074,.1],[.095,.097,.076],team],['ball',[s*.14,1.082,.154],[.062,.062,.034],white],['ball',[s*.14,1.08,.18],[.027,.032,.016],ink])}
  }
  return merge(p);
}

// ---------- pickups (parts) ----------
export function partGeo(kind) {
  const p = [];
  if (kind === 0) { // gear
    p.push(['cyl', [0, 0, 0], [0.42, 0.16, 0.42], '#ffcf33', [Math.PI / 2, 0, 0], 0.5]);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; p.push(['box', [Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0], [0.16, 0.16, 0.16], '#ffcf33', [0, 0, a], 0.5]); }
    p.push(['cyl', [0, 0, 0], [0.16, 0.2, 0.16], '#c27c08', [Math.PI / 2, 0, 0], 0.2]);
  } else if (kind === 1) { // wheel
    p.push(['wheel', [0, 0, 0], [0.5, 0.26, 0.5], '#3a3a48', [0, Math.PI / 2, 0], 0.2]);
    p.push(['wheel', [0, 0, 0], [0.3, 0.3, 0.3], '#4fe0ff', [0, Math.PI / 2, 0], 0.7]);
  } else if (kind === 2) { // engine
    p.push(['rbox', [0, 0, 0], [0.62, 0.42, 0.42], '#ff5d4a', [0, 0, 0], 0.45]);
    for (let i = 0; i < 3; i++) p.push(['cyl', [-0.18 + i * 0.18, 0.3, 0], [0.07, 0.2, 0.07], '#dfe6ee', [0, 0, 0], 0.3]);
    p.push(['cyl', [0.38, 0, 0], [0.08, 0.2, 0.08], '#dfe6ee', [0, 0, Math.PI / 2], 0.3]);
  } else { // wing
    p.push(['rbox', [0, 0, 0], [1.0, 0.1, 0.36], '#7cf26a', [0, 0, 0], 0.5]);
    p.push(['rbox', [0, 0.2, -0.1], [0.1, 0.4, 0.3], '#7cf26a', [0.3, 0, 0], 0.5]);
    for (const sx of [-1, 1]) p.push(['rbox', [sx * 0.5, 0.06, 0], [0.06, 0.24, 0.4], '#3aa04a', [0, 0, 0], 0.2]);
  }
  return merge(p);
}

// ---------- props, obstacles, hazards ----------
const rnd = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(7);
export function propGeo(kind, v = 0) {
  const p = [];
  switch (kind) {
    case 'tree': p.push(['cyl', [0, 1, 0], [0.28, 2, 0.28], '#8a5a3a'], ['ball', [0, 2.8, 0], [1.5, 1.35, 1.5], v ? '#4caf50' : '#6cc24a'], ['ball', [0.7, 2.3, 0.4], [0.9, 0.8, 0.9], v ? '#43a047' : '#5db544'], ['ball', [-0.6, 3.4, -0.3], [0.8, 0.75, 0.8], '#7fd35a']); break;
    case 'pine': case 'snowpine': {
      const g = kind === 'snowpine';
      p.push(['cyl', [0, 0.6, 0], [0.25, 1.2, 0.25], '#7a4e32']);
      for (let i = 0; i < 3; i++) { const y = 1.4 + i * 1.1, r = 1.5 - i * 0.38; p.push(['cone', [0, y, 0], [r, 1.6, r], g ? (x, yy) => (yy > y + 0.3 ? '#ffffff' : '#3a8a5a') : (i % 2 ? '#2f8a52' : '#3aa060')]); }
      break;
    }
    case 'palm': for (let i = 0; i < 6; i++) p.push(['cyl', [i * 0.08, i * 0.75 + 0.35, 0], [0.24 - i * 0.015, 0.8, 0.24 - i * 0.015], i % 2 ? '#a77a4a' : '#8f653c']);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push(['cone', [0.45 + Math.cos(a) * 0.9, 4.6, Math.sin(a) * 0.9], [0.45, 2.2, 0.16], '#3fbf5a', [Math.sin(a) * 1.2, -a, Math.cos(a) * -1.2 - Math.PI / 2 * 0]]); }
      p.push(['ball', [0.45, 4.7, 0], [0.5, 0.4, 0.5], '#2f9a4a'], ['ball', [0.6, 4.4, 0.2], [0.18, 0.18, 0.18], '#8a5a2a']); break;
    case 'house': {
      const wall = ['#fff3e0', '#ffe0c8', '#e8f4ff', '#fff0f5'][v % 4], roof = ['#ff6b5a', '#4a90e2', '#ffb03a', '#8f6bd8'][v % 4];
      p.push(['rbox', [0, 1.6, 0], [4, 3.2, 3.6], wall]);
      p.push(['cone4', [0, 4.0, 0], [3.4, 1.8, 3.1], (x, y) => (Math.floor(y * 5) % 2 ? roof : '#ffffff'), [0, Math.PI / 4, 0]]);
      for (const sx of [-1, 1]) { p.push(['rbox', [sx * 1.1, 2.0, 1.82], [0.9, 0.9, 0.1], '#ffe9a0', [0, 0, 0], 0.4]); p.push(['rbox', [sx * 1.1, 1.5, 1.86], [1.1, 0.12, 0.2], '#ffffff']); }
      p.push(['rbox', [0, 0.8, 1.82], [0.9, 1.6, 0.12], '#8a5a3a'], ['ball', [0.28, 0.8, 1.9], [0.06, 0.06, 0.06], '#ffcf33']);
      p.push(['rbox', [1.2, 4.3, -0.6], [0.5, 1.2, 0.5], '#b05a4a']);
      break;
    }
    case 'tower': {
      const h = 9 + v % 4 * 3, wall = ['#3a2f6a', '#2a3a6a', '#4a2a5a', '#2f2f4a'][v % 4], win = ['#ffe36a', '#6af2ff', '#ff7ae0', '#ffffff'][v % 4];
      p.push(['box', [0, h / 2, 0], [4, h, 4], wall]);
      for (let y = 1.5; y < h - 1; y += 1.6) for (const sx of [-1, 0, 1]) { if (((y * 7 + sx * 3 + v) | 0) % 3 === 0) continue; for (const face of [1, -1]) { p.push(['box', [sx * 1.2, y, face * 2.02], [0.7, 0.8, 0.06], win, [0, 0, 0], 1.1]); p.push(['box', [face * 2.02, y, sx * 1.2], [0.06, 0.8, 0.7], win, [0, 0, 0], 1.1]); } }
      p.push(['box', [0, h + 0.2, 0], [4.3, 0.4, 4.3], '#26213a'], ['box', [0, h + 1.2, 0], [0.12, 2, 0.12], '#9aa3ad'], ['ball', [0, h + 2.3, 0], [0.18, 0.18, 0.18], '#ff4040', [0, 0, 0], 2]);
      break;
    }
    case 'sign': p.push(['box', [0, 2.2, 0], [0.2, 4.4, 0.2], '#26213a'], ['rbox', [0, 4.6, 0], [3.2, 1.4, 0.3], '#1a1530'], ['rbox', [0, 4.6, 0.17], [2.8, 0.18, 0.06], ['#ff4fd8', '#2bffd5', '#ffe94a'][v % 3], [0, 0, 0], 2.4], ['rbox', [0, 4.25, 0.17], [2.0, 0.14, 0.06], ['#2bffd5', '#ffe94a', '#ff4fd8'][v % 3], [0, 0, 0], 2.4], ['rbox', [0, 4.95, 0.17], [1.4, 0.14, 0.06], '#ffffff', [0, 0, 0], 1.8]); break;
    case 'lamp': p.push(['cyl', [0, 1.8, 0], [0.09, 3.6, 0.09], '#3a3f4a'], ['cyl', [0.4, 3.6, 0], [0.06, 0.8, 0.06], '#3a3f4a', [0, 0, Math.PI / 2]], ['ball', [0.8, 3.5, 0], [0.26, 0.2, 0.26], '#fff1b0', [0, 0, 0], 1.6]); break;
    case 'rock': p.push(['lowball', [0, 0.5, 0], [1.4, 1.0, 1.2], v ? '#a89a8a' : '#9a8f86'], ['lowball', [0.8, 0.3, 0.4], [0.6, 0.5, 0.6], '#b8ab9a']); break;
    case 'darkrock': p.push(['lowball', [0, 0.6, 0], [1.6, 1.2, 1.3], '#3a3030'], ['lowball', [0.9, 0.3, 0.4], [0.7, 0.5, 0.6], '#2a2222'], ['box', [0.2, 0.9, 0.9], [0.9, 0.08, 0.1], '#ff6a1a', [0.3, 0.5, 0.2], 1.5]); break;
    case 'cactus': p.push(['cyl8', [0, 1.4, 0], [0.38, 2.8, 0.38], '#3aa05a'], ['ball', [0, 2.8, 0], [0.38, 0.3, 0.38], '#3aa05a'], ['cyl8', [0.62, 1.7, 0], [0.22, 1.1, 0.22], '#43b064'], ['cyl8', [0.36, 1.2, 0], [0.22, 0.22, 0.5], '#43b064', [0, 0, Math.PI / 2]], ['ball', [0, 3.0, 0], [0.15, 0.15, 0.15], '#ff6fb5']); break;
    case 'mesa': p.push(['taper', [0, 6, 0], [9, 12, 9], (x, y) => ['#e08a4a', '#c8703a', '#f0a060', '#b45f32'][Math.floor(y / 2.2) % 4]], ['cyl', [0, 12.1, 0], [5.6, 0.3, 5.6], '#d07a40']); break;
    case 'mountain': p.push(['cone', [0, 14, 0], [16, 28, 16], (x, y) => (y > 18 ? '#ffffff' : y > 14 ? '#c8d8f0' : '#7f95b8')], ['cone', [10, 9, 4], [9, 18, 9], (x, y) => (y > 12 ? '#ffffff' : '#8aa0c0')]); break;
    case 'volcanoMt': p.push(['taper', [0, 13, 0], [22, 26, 22], (x, y) => (y > 22 ? '#2a1a1a' : '#4a3530')], ['cyl', [0, 26.2, 0], [12, 0.5, 12], '#ff5a1a', [0, 0, 0], 2.4]); break;
    case 'hill': p.push(['half', [0, 0, 0], [14, 9, 14], v ? '#7cc45a' : '#8fd068'], ['ball', [5, 8, 3], [2.4, 2.2, 2.4], '#5db544'], ['ball', [-4, 7, 5], [1.8, 1.6, 1.8], '#5db544']); break;
    case 'planet': { const c = ['#ff9d5a', '#7ab8ff', '#c48aff'][v % 3]; p.push(['ball', [0, 0, 0], [12, 12, 12], (x, y) => (Math.floor(y / 3) % 2 ? c : '#ffffff'), [0, 0, 0], 0.25]); if (v % 3 === 0) p.push(['torus', [0, 0, 0], [20, 20, 3], '#ffe0a0', [1.2, 0, 0.3], 0.3]); break; }
    case 'asteroid': p.push(['lowball', [0, 0, 0], [1.4, 1.1, 1.2], '#7a6f8a'], ['lowball', [0.6, 0.5, 0.3], [0.5, 0.4, 0.5], '#5f5670'], ['ball', [-0.5, 0.4, 0.8], [0.25, 0.08, 0.25], '#4a4258']); break;
    case 'crystal': p.push(['cone5', [0, 1.4, 0], [0.6, 2.8, 0.6], '#9af2ff', [0, 0, 0], 0.6], ['cone5', [0.6, 0.8, 0.2], [0.35, 1.6, 0.35], '#c48aff', [0, 0, 0.4], 0.6], ['cone5', [-0.5, 0.7, -0.2], [0.3, 1.4, 0.3], '#7cf2ff', [0, 0, -0.4], 0.6]); break;
    case 'umbrella': p.push(['cyl', [0, 1.3, 0], [0.06, 2.6, 0.06], '#ffffff'], ['cone', [0, 2.6, 0], [1.6, 0.7, 1.6], (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * 1.9) % 2 ? '#ff5d73' : '#ffffff')], ['rbox', [1.2, 0.15, 0.3], [1.1, 0.12, 2], ['#3aa0ff', '#ffcf33'][v % 2]]); break;
    case 'mushroom': p.push(['cyl', [0, 0.5, 0], [0.3, 1, 0.3], '#fff3e0'], ['half', [0, 0.95, 0], [0.9, 0.7, 0.9], '#ff4b3e'], ['ball', [0.3, 1.45, 0.3], [0.13, 0.08, 0.13], '#ffffff'], ['ball', [-0.35, 1.35, 0.1], [0.1, 0.07, 0.1], '#ffffff'], ['ball', [0, 1.6, -0.25], [0.1, 0.07, 0.1], '#ffffff']); break;
    case 'snowman': p.push(['ball', [0, 0.6, 0], [0.7, 0.65, 0.7], '#ffffff'], ['ball', [0, 1.45, 0], [0.48, 0.45, 0.48], '#ffffff'], ['ball', [0, 2.05, 0], [0.34, 0.33, 0.34], '#ffffff'], ['cone', [0, 2.05, 0.4], [0.07, 0.3, 0.07], '#ff8c2b', [Math.PI / 2, 0, 0]], ['rbox', [0, 1.8, 0], [0.62, 0.14, 0.62], '#e94c4c'], ['cyl', [0, 2.45, 0], [0.26, 0.3, 0.26], '#26262e'], ['ball', [-0.12, 2.12, 0.29], [0.04, 0.04, 0.03], '#26262e'], ['ball', [0.12, 2.12, 0.29], [0.04, 0.04, 0.03], '#26262e']); break;
    case 'bush': p.push(['ball', [0, 0.5, 0], [1.0, 0.75, 1.0], v ? '#4caf50' : '#5db544'], ['ball', [0.7, 0.4, 0.2], [0.6, 0.5, 0.6], '#6cc24a'], ['ball', [-0.2, 0.75, 0.6], [0.12, 0.12, 0.12], ['#ff6fb5', '#ffcf33', '#ffffff'][v % 3]]); break;
    case 'stand': { // grandstand with a striped awning
      p.push(['rbox', [0, 0.6, 0], [12, 1.2, 4], '#e8eef5']);
      for (let i = 0; i < 3; i++) p.push(['box', [0, 1.2 + i * 0.7, -0.8 + i * 0.9], [12, 0.7, 1.2], i % 2 ? '#c9d3dd' : '#dfe6ee']);
      p.push(['box', [0, 5.2, 0.6], [12.6, 0.3, 4.6], (x) => (Math.floor((x + 20) / 1.2) % 2 ? '#ff5d73' : '#ffffff')]);
      for (const sx of [-6, 0, 6]) p.push(['cyl', [sx, 3.2, 2.6], [0.12, 4, 0.12], '#9aa3ad']);
      break;
    }
    case 'fan': { const c = ['#ff7a3a', '#4a8cff', '#3fd0a0', '#ff8fc8', '#ffcf33', '#9a5cff'][v % 6]; p.push(['rbox2', [0, 0.25, 0], [0.4, 0.5, 0.32], c], ['ball', [0, 0.72, 0], [0.26, 0.24, 0.24], ['#ffd9b0', '#f0b060', '#ffffff', '#6ad04a'][v % 4]]); break; }
    case 'shop': { // two-storey shopfront facing +z: awning stripes, big window, sign, flower box
      const wall = ['#ffe3c4', '#d8f0ff', '#ffd6e4', '#e4ffd8'][v % 4], aw = ['#ff5d5d', '#3aa0ff', '#ff8fc8', '#3fd0a0'][v % 4], h = 5.6 + (v % 2) * 1.6;
      p.push(['box', [0, h / 2, 0], [6, h, 4.4], wall], ['box', [0, h + 0.25, 0], [6.3, 0.5, 4.7], '#8a6a5a']);
      p.push(['box', [0, 1.4, 2.22], [4.6, 2.2, 0.08], '#bfe6ff', [0, 0, 0], 0.25], ['box', [0, 1.4, 2.25], [4.8, 0.14, 0.12], '#ffffff'], ['box', [0, 0.25, 2.3], [5.2, 0.5, 0.3], '#7a5a4a']);
      p.push(['box', [0, 2.85, 2.9], [5.6, 0.12, 1.4], (x) => (Math.floor((x + 10) * 1.1) % 2 ? aw : '#ffffff'), [0.35, 0, 0]]);
      p.push(['rbox', [0, 3.6, 2.3], [3.4, 0.7, 0.2], '#ffffff', [0, 0, 0], 0.3], ['rbox', [0, 3.6, 2.42], [2.6, 0.32, 0.05], aw, [0, 0, 0], 0.5]);
      for (const sx of [-1.6, 0, 1.6]) { p.push(['box', [sx, h - 1.3, 2.22], [1.0, 1.1, 0.08], '#ffe9a0', [0, 0, 0], 0.35]); p.push(['box', [sx, h - 1.85, 2.35], [1.2, 0.12, 0.3], '#ffffff']); p.push(['box', [sx, h - 1.75, 2.42], [1.0, 0.18, 0.2], '#4caf50']); }
      break;
    }
    case 'bunting': { // two poles and a string of flags across the road (width set by scale.x)
      // The upright supports use unscaled geometry at the shared course anchors.
      const cols = ['#ff5d5d', '#ffd23f', '#3aa0ff', '#3fd0a0', '#ff8fc8'];
      for (let i = 0; i < 22; i++) { const x = -0.48 + i * (0.96 / 21), y = 6.0 - Math.sin((i / 21) * Math.PI) * 0.9; p.push(['cone4', [x, y - 0.3, 0], [0.018, 0.55, 0.06], cols[i % 5], [Math.PI, 0, 0]]); }
      break;
    }
    case 'crowd': { // a little bleacher of cheering fans facing +z
      p.push(['box', [0, 0.4, 0], [7, 0.8, 2.6], '#dfe6ee'], ['box', [0, 1.0, -0.7], [7, 0.6, 1.2], '#c9d3dd']);
      const cols = ['#ff7a3a', '#4a8cff', '#3fd0a0', '#ff8fc8', '#ffcf33', '#9a5cff'], heads = ['#ffd9b0', '#f0b060', '#ffffff', '#c98a55'];
      for (let i = 0; i < 9; i++) for (let r = 0; r < 2; r++) { const x = -3 + i * 0.75 + r * 0.35, z = 0.5 - r * 1.1, y = 0.8 + r * 0.6; p.push(['rbox2', [x, y + 0.25, z], [0.4, 0.5, 0.3], cols[(i + r * 3) % 6]], ['ball', [x, y + 0.72, z], [0.24, 0.23, 0.23], heads[(i + r) % 4]]); if ((i + r) % 3 === 0) p.push(['box', [x + 0.15, y + 1.1, z], [0.08, 0.6, 0.08], cols[(i + 2) % 6], [0, 0, -0.4]]); }
      p.push(['box', [0, 0.95, 1.32], [7, 0.5, 0.06], (x) => (Math.floor((x + 10) * 0.8) % 2 ? '#ff5d5d' : '#ffffff')]);
      break;
    }
    case 'lighthouse': p.push(['taper', [0, 7, 0], [2.4, 14, 2.4], (x, y) => (Math.floor(y / 2.3) % 2 ? '#ff4b3e' : '#ffffff')], ['cyl', [0, 14.6, 0], [1.6, 1.2, 1.6], '#fff4b8', [0, 0, 0], 1.4], ['cone', [0, 15.9, 0], [1.9, 1.4, 1.9], '#2e3140'], ['cyl', [0, 0.3, 0], [3.4, 0.6, 3.4], '#9a8f86']); break;
    case 'pier': { for (let i = 0; i < 10; i++) p.push(['box', [0, 0.9, i * 2.2], [3.2, 0.2, 2.0], i % 2 ? '#c89a5a' : '#b8884a']); for (let i = 0; i < 6; i++) for (const sx of [-1.5, 1.5]) p.push(['cyl', [sx, 0.2, i * 4], [0.18, 2.2, 0.18], '#7a5634']); p.push(['box', [0, 1.6, 20], [1.4, 1.2, 1.4], '#ffffff'], ['cone4', [0, 2.6, 20], [1.4, 0.8, 1.4], '#3aa0ff', [0, Math.PI / 4, 0]]); break; }
    case 'cliff': { const a = ['#c8703a', '#b45f32', '#e08a4a'], w = ['#ffffff', '#dfe9f6', '#c8d8f0'], cols = v === 1 ? w : a; p.push(['box', [0, 5, 0], [9, 10, 4], (x, y) => cols[Math.floor(y / 1.6) % 3]], ['lowball', [2, 9.6, 0.5], [3, 1.6, 2.4], cols[0]], ['lowball', [-3, 9.8, -0.3], [2.4, 1.4, 2.2], cols[1]]); break; }
    case 'lavapool': p.push(['cyl', [0, 0.05, 0], [3, 0.1, 2.2], '#ff7a1a', [0, 0, 0], 1.3], ['cyl', [0, 0.08, 0], [1.6, 0.1, 1.1], '#ffd04a', [0, 0, 0], 1.6], ['lowball', [2.6, 0.3, 1.2], [1, 0.6, 0.8], '#2a2222'], ['lowball', [-2.4, 0.3, -1.4], [0.9, 0.5, 0.8], '#2a2222']); break;
    case 'log2': p.push(['cyl', [0, 0.4, 0], [0.4, 3.2, 0.4], '#8a5a3a', [0, 0, Math.PI / 2]], ['cyl', [1.61, 0.4, 0], [0.34, 0.03, 0.34], '#e6c08a', [0, 0, Math.PI / 2]], ['ball', [0.6, 0.85, 0.1], [0.16, 0.1, 0.16], '#ff4b3e']); break;
    // obstacles
    case 'cone': p.push(['cone', [0, 0.5, 0], [0.38, 1.0, 0.38], (x, y) => (y > 0.45 && y < 0.65 ? '#ffffff' : '#ff7a1f')], ['rbox', [0, 0.05, 0], [0.9, 0.1, 0.9], '#ff7a1f']); break;
    case 'crate': p.push(['rbox', [0, 0.55, 0], [1.1, 1.1, 1.1], (x, y, z) => (Math.abs(y - 0.55) > 0.42 || Math.abs(x) > 0.42 && Math.abs(z) > 0.42 ? '#a8743e' : '#d9a35a')]); break;
    case 'ball': p.push(['ball', [0, 0.8, 0], [0.8, 0.8, 0.8], (x, y, z) => ['#ff4b3e', '#ffffff', '#3aa0ff', '#ffffff', '#ffcf33', '#ffffff'][Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 3)) % 6]]); break;
    case 'stump': p.push(['cyl', [0, 0.5, 0], [0.75, 1.0, 0.75], '#8a5a3a'], ['cyl', [0, 1.01, 0], [0.62, 0.04, 0.62], '#e6c08a'], ['cyl', [0, 1.03, 0], [0.3, 0.04, 0.3], '#c89a5a'], ['ball', [0.5, 1.1, 0.2], [0.18, 0.12, 0.18], '#ff4b3e']); break;
    case 'barrier': p.push(['rbox', [0, 0.55, 0], [2.4, 1.1, 0.7], (x) => (Math.floor((x + 5) * 2) % 2 ? '#ff4040' : '#ffffff')]); break;
    // rollers / drops
    case 'log': p.push(['cyl', [0, 0.7, 0], [0.7, 4.6, 0.7], (x, y, z) => '#8a5a3a', [0, 0, Math.PI / 2]], ['cyl', [2.31, 0.7, 0], [0.6, 0.04, 0.6], '#e6c08a', [0, 0, Math.PI / 2]], ['cyl', [-2.31, 0.7, 0], [0.6, 0.04, 0.6], '#e6c08a', [0, 0, Math.PI / 2]]); break;
    case 'tumble': for (let i = 0; i < 7; i++) p.push(['torus', [0, 0.9, 0], [0.85, 0.85, 0.85], i % 2 ? '#c8a060' : '#a88040', [i * 0.9, i * 1.3, i * 0.4]]); break;
    case 'snowball': p.push(['ball', [0, 1.3, 0], [1.3, 1.3, 1.3], '#ffffff'], ['ball', [0.6, 1.9, 0.7], [0.3, 0.25, 0.3], '#e8f0ff']); break;
    case 'taxi': p.push(['rbox2', [0, 0.65, 0], [1.6, 0.7, 2.8], '#ffcf33'], ['rbox', [0, 1.2, -0.1], [1.3, 0.5, 1.5], '#ffcf33'], ['rbox', [0, 1.25, -0.1], [1.34, 0.32, 1.3], '#30476a'], ['rbox', [0, 1.55, -0.1], [0.6, 0.2, 0.3], '#ffffff', [0, 0, 0], 1], ['box', [0, 0.8, 0], [1.62, 0.12, 2.82], (x, y, z) => (Math.floor((z + 5) * 3) % 2 ? '#26262e' : '#ffffff')]);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(['wheel', [sx * 0.75, 0.35, sz * 0.9], [0.35, 0.25, 0.35], '#26262e']);
      for (const sx of [-1, 1]) p.push(['ball', [sx * 0.5, 0.7, 1.4], [0.15, 0.12, 0.05], '#fff4b8', [0, 0, 0], 1.5]); break;
    case 'boulder': p.push(['lowball', [0, 1.3, 0], [1.4, 1.3, 1.4], '#5a4a44'], ['box', [0.3, 1.5, 1.2], [1, 0.1, 0.1], '#ff6a1a', [0.4, 0.3, 0.6], 1.6]); break;
    case 'lava': p.push(['lowball', [0, 0, 0], [0.9, 0.9, 0.9], '#ff7a1a', [0, 0, 0], 1.8], ['lowball', [0.3, 0.3, 0.2], [0.5, 0.4, 0.5], '#3a2020']); break;
    case 'meteor': p.push(['lowball', [0, 0, 0], [0.9, 0.9, 0.9], '#9a8fb0', [0, 0, 0], 0.4], ['ball', [0, 0, 0.6], [0.6, 0.6, 0.6], '#7cf2ff', [0, 0, 0], 1.6]); break;
    case 'gearbit': p.push(['cyl6', [0, 0, 0], [0.22, 0.08, 0.22], '#c9d1da'], ['cyl6', [0, 0, 0], [0.08, 0.1, 0.08], '#5a6070']); break;
    case 'boltbit': p.push(['cyl6', [0, 0.06, 0], [0.1, 0.06, 0.1], '#9aa3ad'], ['cyl', [0, -0.08, 0], [0.04, 0.22, 0.04], '#c9d1da']); break;
    case 'panelbit': p.push(['rbox', [0, 0, 0], [0.4, 0.06, 0.3], '#ffffff']); break;
    default: p.push(['rbox', [0, 0.5, 0], [1, 1, 1], '#ff00ff']);
  }
  return merge(p);
}
export { rnd };
