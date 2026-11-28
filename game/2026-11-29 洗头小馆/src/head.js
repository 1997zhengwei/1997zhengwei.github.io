// head.js —— 用距离场"雕"一颗完整的头：头颅 + 安详闭眼微笑的脸（眉骨、眼皮、鼻子、脸颊、嘴唇、下巴）+ 耳朵 + 脖子，
// 再用 surface nets 出网格。坐标同 hair.js：头顶 +z（朝镜头），额头/脸朝 +y，后脑勺 -y。单位 cm。
import * as THREE from 'three';
import { HEAD } from './hair.js';

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  // 椭球近似距离（k0*(k0-1)/k1 形式，足够平滑）
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz);
}
function cap(x, y, z, ax, ay, az, bx, by, bz, r) {
  const px = x - ax, py = y - ay, pz = z - az, ex = bx - ax, ey = by - ay, ez = bz - az;
  const t = Math.max(0, Math.min(1, (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez)));
  return Math.hypot(px - ex * t, py - ey * t, pz - ez * t) - r;
}
const sph = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;

export function sdHead(x, y, z) {
  // Q 版：大圆头 + 鼓鼓的脸颊 + 小下巴 + 小圆鼻头，没有眼窝眉骨（五官用线条画上去）
  let d = ell(x, y, z, 0, 0, 0, HEAD.a, HEAD.b, HEAD.c);
  d = smin(d, ell(x, y, z, 0, 4.2, -3.6, 5.6, 5.2, 4.6), 2.6);           // 下半张脸，圆润
  for (const s of [-1, 1]) d = smin(d, ell(x, y, z, 3.3 * s, 6.6, -3.2, 2.9, 2.5, 2.6), 2.2);   // 肉嘟嘟的脸颊
  d = smin(d, ell(x, y, z, 0, 6.9, -6.2, 2.3, 2.0, 1.8), 2.0);          // 小下巴
  d = smin(d, sph(x, y, z, 0, 9.42, -1.7, 0.55), 0.7);                   // 小圆鼻头
  // 耳朵：小小圆圆的
  for (const s of [-1, 1]) {
    let e = ell(x, y, z, 7.15 * s, 0.6, -1.6, 0.75, 1.5, 1.9);
    e = smax(e, -ell(x, y, z, 7.7 * s, 0.8, -1.6, 0.45, 0.95, 1.2), 0.35);
    d = smin(d, e, 0.8);
  }
  d = smin(d, cap(x, y, z, 0, 2.6, -5.8, 0, 3.6, -13, 3.1), 1.8);         // 短脖子
  return d;
}
function grad(x, y, z, e = 0.03) {
  const gx = sdHead(x + e, y, z) - sdHead(x - e, y, z), gy = sdHead(x, y + e, z) - sdHead(x, y - e, z), gz = sdHead(x, y, z + e) - sdHead(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
}
// 从 +y 方向往脸上"投"一个点（画眉毛、睫毛用）
export function onFace(x, z, y0 = 14) {
  let y = y0;
  for (let i = 0; i < 80; i++) { const d = sdHead(x, y, z); if (d < 0.002) break; y -= Math.max(d * 0.9, 0.01); }
  return new THREE.Vector3(x, y, z);
}

export function buildHeadMesh(step = 0.15) {
  const X0 = -8.8, X1 = 8.8, Y0 = -10, Y1 = 12.2, Z0 = -17.5, Z1 = 9;
  const nx = Math.ceil((X1 - X0) / step) + 1, ny = Math.ceil((Y1 - Y0) / step) + 1, nz = Math.ceil((Z1 - Z0) / step) + 1;
  const V = new Float32Array(nx * ny * nz);
  const idx = (i, j, k) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) {
    const z = Z0 + k * step;
    for (let j = 0; j < ny; j++) {
      const y = Y0 + j * step;
      for (let i = 0; i < nx; i++) {
        const x = X0 + i * step;
        // 粗略剔除：离椭球和脖子都很远的格子不用细算
        const e = Math.hypot(x / (HEAD.a + 1.5), (y - 1.5) / (HEAD.b + 3), (z + 1) / (HEAD.c + 2.5));
        const neck = Math.hypot(x, y - 3.3) < 5.5 && z < -4;
        V[idx(i, j, k)] = !neck && e > 1.25 ? 1 : sdHead(x, y, z);
      }
    }
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const q = corners[c]; cv[c] = V[idx(i + q[0], j + q[1], k + q[2])]; if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of edges) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]), qa = corners[a], qb = corners[b];
      sx += qa[0] + (qb[0] - qa[0]) * t; sy += qa[1] + (qb[1] - qa[1]) * t; sz += qa[2] + (qb[2] - qa[2]) * t; cnt++;
    }
    vid[idx(i, j, k)] = pos.length / 3;
    pos.push(X0 + (i + sx / cnt) * step, Y0 + (j + sy / cnt) * step, Z0 + (k + sz / cnt) * step);
  }
  const ind = [];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = V[idx(i, j, k)];
    for (let a = 0; a < 3; a++) {
      const v1 = a === 0 ? V[idx(i + 1, j, k)] : a === 1 ? V[idx(i, j + 1, k)] : V[idx(i, j, k + 1)];
      if ((v0 < 0) === (v1 < 0)) continue;
      let q;
      if (a === 0) q = [idx(i, j - 1, k - 1), idx(i, j, k - 1), idx(i, j, k), idx(i, j - 1, k)];
      else if (a === 1) q = [idx(i - 1, j, k - 1), idx(i, j, k - 1), idx(i, j, k), idx(i - 1, j, k)];
      else q = [idx(i - 1, j - 1, k), idx(i, j - 1, k), idx(i, j, k), idx(i - 1, j, k)];
      const vv = q.map(c => vid[c]);
      if (vv.some(v => v < 0)) continue;
      ind.push(vv[0], vv[1], vv[2], vv[0], vv[2], vv[3]);
    }
  }
  const n = pos.length / 3;
  const P = new Float32Array(pos), N = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    for (let it = 0; it < 2; it++) { const d = sdHead(x, y, z), g = grad(x, y, z, 0.02); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z;
    const g = grad(x, y, z, 0.05); N[v * 3] = g[0]; N[v * 3 + 1] = g[1]; N[v * 3 + 2] = g[2];
  }
  // 三角形朝外
  for (let f = 0; f < ind.length; f += 3) {
    const a = ind[f] * 3, b = ind[f + 1] * 3, c = ind[f + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * (N[a] + N[b] + N[c]) + fy * (N[a + 1] + N[b + 1] + N[c + 1]) + fz * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = ind[f + 1]; ind[f + 1] = ind[f + 2]; ind[f + 2] = t; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  geo.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(ind, 1) : new THREE.Uint16BufferAttribute(ind, 1));
  geo.computeBoundingSphere();
  return geo;
}

// Q 版五官：闭着的弯弯眼（像 U 字）、短眉毛、小微笑嘴，都是贴在脸上的粗线
export function faceLines() {
  const eyes = [], brows = [], lashes = [];
  for (const s of [-1, 1]) {
    const e = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14, x = s * (1.25 + t * 2.1); e.push(onFace(x, 0.55 - Math.sin(t * Math.PI) * 0.55).add(new THREE.Vector3(0, 0.1, 0))); }
    eyes.push(e);
    // 眼角两根小睫毛
    const o = onFace(s * 3.38, 0.6).add(new THREE.Vector3(0, 0.1, 0));
    lashes.push([o, o.clone().add(new THREE.Vector3(s * 0.45, 0.05, 0.28))]);
    const b = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, x = s * (1.5 + t * 1.6); b.push(onFace(x, 2.05 + Math.sin(t * Math.PI) * 0.22 - t * 0.12).add(new THREE.Vector3(0, 0.1, 0))); }
    brows.push(b);
  }
  const mouth = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, x = -0.9 + t * 1.8; mouth.push(onFace(x, -3.55 - Math.sin(t * Math.PI) * 0.42).add(new THREE.Vector3(0, 0.1, 0))); }
  // 腮红的位置和朝向
  const blush = [-1, 1].map(s => { const p = onFace(s * 3.6, -1.6); return { p, n: new THREE.Vector3(...grad(p.x, p.y, p.z)) }; });
  return { eyes, brows, lashes, mouth, blush };
}
// 给顶点上色：皮肤 / 头皮（有头发的地方用发色）/ 嘴唇 / 脸颊红晕
export function paintHead(geo, mask, skin, hairBase) {
  const P = geo.attributes.position.array, C = geo.attributes.color.array;
  const hc = new THREE.Color(hairBase).multiplyScalar(0.9), sc = new THREE.Color(skin[0], skin[1], skin[2]);
  const v = new THREE.Vector3();
  for (let i = 0; i < P.length / 3; i++) {
    v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    let r = sc.r, g = sc.g, b = sc.b;
    // 头皮
    let k = 0;
    if (Math.hypot(v.x / HEAD.a, v.y / HEAD.b, v.z / HEAD.c) < 1.06) { for (const dy of [0, 0.35, -0.35]) { v.y += dy; k += mask(v); v.y -= dy; } k /= 3; }
    C[i * 3] = r * (1 - k) + hc.r * k; C[i * 3 + 1] = g * (1 - k) + hc.g * k; C[i * 3 + 2] = b * (1 - k) + hc.b * k;
  }
  geo.attributes.color.needsUpdate = true;
}
