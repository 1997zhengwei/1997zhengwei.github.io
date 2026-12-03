// 通用小工具：圆角方块、材质缓存、画布贴图、缓动
import * as T from 'three';
export { T };

const geoCache = new Map();
export const geo = (key, make) => { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); };

// 真·圆角方块（按尺寸生成，圆角不会被拉伸）
export function roundedBoxGeo(w, h, d, r = .1, seg = 5) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  return geo(`rb${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r.toFixed(3)},${seg}`, () => {
    const sx = Math.max(2, seg * 2), g = new T.BoxGeometry(w, h, d, sx, sx, sx);
    const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3(), dir = new T.Vector3();
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      dir.subVectors(v, c); if (dir.lengthSq() < 1e-10) dir.fromBufferAttribute(n, i); dir.normalize();
      v.copy(c).addScaledVector(dir, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, dir.x, dir.y, dir.z);
    }
    return g;
  });
}

const matCache = new Map();
export function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) {
    const { physical, ...rest } = o;
    const M = physical ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
    matCache.set(key, new M({ color, roughness: .82, metalness: 0, ...rest }));
  }
  return matCache.get(key);
}

export function add(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new T.Mesh(geometry, typeof material === 'number' || typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
export const rbox = (p, x, y, z, w, h, d, c, r = .08, seg = 4) => add(p, roundedBoxGeo(w, h, d, r, seg), c, x, y, z);
export const sphere = (p, x, y, z, sx, sy, sz, c, seg = 20) => { const m = add(p, geo('sph' + seg, () => new T.SphereGeometry(1, seg, Math.round(seg * .75))), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
export const cyl = (p, x, y, z, rt, rb, h, c, seg = 24) => add(p, geo(`cyl${rt},${rb},${h},${seg}`, () => new T.CylinderGeometry(rt, rb, h, seg)), c, x, y, z);
export const torus = (p, x, y, z, R, r, c, seg = 32) => add(p, geo(`tor${R},${r},${seg}`, () => new T.TorusGeometry(R, r, 10, seg)), c, x, y, z);

export function canvasTex(w, h, paint, { repeat, srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint(g, w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...repeat); }
  t.userData.canvas = c; t.userData.ctx = g;
  return t;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * Math.max(0, dt)));   // dt 不能为负，否则会炸开
export const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// 柔和圆点贴图（灰尘、光斑、粒子）
export function dotTexture(size = 64, soft = .5) {
  return geo('dot' + size + soft, () => canvasTex(size, size, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(soft, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }));
}

// 纸纹 / 噪点
export function speckle(g, w, h, n, colors, rmin = .5, rmax = 1.6, alpha = .25) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * Math.random(); g.fillStyle = colors[i % colors.length];
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, rand(rmin, rmax), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

// 让相机刚好框住一组点：二分距离
export function fitDistance(cam, target, dir, pts, { mx = .06, top = .1, bottom = .1 } = {}) {
  let lo = 1, hi = 80; const v = new T.Vector3();
  for (let k = 0; k < 28; k++) {
    const d = (lo + hi) / 2; cam.position.copy(target).addScaledVector(dir, d); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let ok = true;
    for (const p of pts) { v.copy(p).project(cam); if (v.x < -1 + mx * 2 || v.x > 1 - mx * 2 || v.y > 1 - top * 2 || v.y < -1 + bottom * 2) { ok = false; break; } }
    if (ok) hi = d; else lo = d;
  }
  return hi;
}

// 暖色小房间当反射环境：地板清漆、玻璃、软泥、彩球才有像样的高光
export function makeEnv(renderer) {
  const s = new T.Scene();
  s.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff6e6'); gr.addColorStop(.5, '#f3dcc0'); gr.addColorStop(1, '#a88466'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }) })));
  const win = new T.Mesh(new T.PlaneGeometry(9, 7), new T.MeshBasicMaterial({ color: new T.Color(3.2, 2.9, 2.4) })); win.position.set(-6, 7, -12); win.lookAt(0, 0, 0); s.add(win);
  const win2 = new T.Mesh(new T.PlaneGeometry(5, 3), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.6, 1.8) })); win2.position.set(10, 6, 6); win2.lookAt(0, 0, 0); s.add(win2);
  const pm = new T.PMREMGenerator(renderer); const rt = pm.fromScene(s, .04); pm.dispose();
  return rt.texture;
}
