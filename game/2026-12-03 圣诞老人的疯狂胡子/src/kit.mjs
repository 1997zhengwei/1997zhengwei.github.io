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
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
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

// ---------- 静态合并：把一个组里不会动的网格按材质合成一个，减少绘制调用 ----------
export const dyn = o => { o.userData.dyn = true; return o; };
const _m = new T.Matrix4(), _inv = new T.Matrix4(), _n = new T.Matrix3(), _v = new T.Vector3();
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const { g } of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const { g, mtx } of list) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; _n.getNormalMatrix(mtx);
    for (let i = 0; i < p.count; i++) {
      _v.fromBufferAttribute(p, i).applyMatrix4(mtx); pos.set([_v.x, _v.y, _v.z], (ov + i) * 3);
      if (n) { _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize(); nor.set([_v.x, _v.y, _v.z], (ov + i) * 3); }
      if (u) { uv[(ov + i) * 2] = u.getX(i); uv[(ov + i) * 2 + 1] = u.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
    else for (let i = 0; i < p.count; i++) idx[oi + i] = i + ov;
    ov += p.count; oi += g.index ? g.index.count : p.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  out.setIndex(new T.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  return out;
}
export function mergeInto(root) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const buckets = new Map();
  (function walk(o) {
    for (const c of o.children) {
      if (c.userData.dyn || !c.visible || c.isLight || c.isPoints || c.isInstancedMesh || c.isSprite) continue;
      if (c.isMesh && !c.userData.noMerge && (!c.material.transparent || c.material.userData.mergeable) && c.children.length === 0) {
        const key = c.material.uuid + (c.castShadow ? 's' : '') + (c.receiveShadow ? 'r' : '');
        if (!buckets.has(key)) buckets.set(key, { m: c.material, cast: c.castShadow, recv: c.receiveShadow, list: [] });
        buckets.get(key).list.push({ g: c.geometry, mtx: new T.Matrix4().multiplyMatrices(_inv, c.matrixWorld), mesh: c });
      }
      if (c.children.length) walk(c);
    }
  })(root);
  let removed = 0;
  for (const b of buckets.values()) {
    if (b.list.length < 2) continue;
    const mesh = new T.Mesh(mergeGeos(b.list), b.m); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.userData.merged = true;
    for (const it of b.list) { it.mesh.parent.remove(it.mesh); if (!it.g.userData.keep && it.g.type === 'ExtrudeGeometry') it.g.dispose(); removed++; }
    root.add(mesh);
  }
  return removed;
}

// 换房间时释放这一间独有的几何体/材质/贴图（缓存里的共用资源不动）
export function disposeTree(root) {
  const keep = new Set([...geoCache.values(), ...matCache.values()]);
  root.traverse(o => {
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (keep.has(m)) continue;
      for (const k of ['map', 'bumpMap', 'alphaMap']) if (m[k] && !keep.has(m[k])) m[k].dispose();
      m.dispose();
    }
  });
}
