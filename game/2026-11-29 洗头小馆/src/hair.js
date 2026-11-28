// hair.js —— 头发：几百根"引导发"在 CPU 上做 Verlet 物理（重力、贴头皮、被拨动、湿了变沉、短发会弹回原样），
// Q 版画法：每根引导发在 GPU 上展开成一缕卡通发束（见 locks.js）。
// 8 种发型 = 不同的长度 / 硬度 / 波浪 / 蓬松度 / 长发区域；光头没有发丝，但头皮照样能起泡、变湿。
// 坐标：头的中心在原点，单位 cm。+z 朝镜头（头顶），+y 朝额头，-y 是后脑勺（洗头盆那边）。
import * as THREE from 'three';
import { buildLocks, updatePuffs } from './locks.js';
import { toon, outlineMaterial } from './toon.js';
import { sdHead } from './head.js';

export const HEAD = { a: 7.4, b: 9.4, c: 8.2 };   // 头的椭球半径 x / y / z
export const SEGS = 12;                           // 每根发的点数
// 洗头盆：浅碗（椭球下半），头搁在盆沿，头发顺着内壁往下滑
export const BOWL = { cx: 0, cy: -14, cz: -3.0, R: 13, sx: 1.25, sz: 0.45 };
export function bowlZ(x, y) {
  const B = BOWL, u = (x - B.cx) / (B.R * B.sx), v = (y - B.cy) / B.R, r2 = u * u + v * v;
  return r2 < 1 ? B.cz - B.sz * B.R * Math.sqrt(1 - r2) : B.cz;
}

// 发型：len 长度 cm、lv 长短差、stiff 回弹（短发立得住）、grav 重力、waveA/waveF 波浪幅度/圈数、helix 螺旋卷、vol 蓬松、spread 发丝散开
// Q 版发型：locks 发束根数、lockW 发束宽 cm、flat 扁平度；puff = 卷发小球半径
export const STYLES = {
  long: { name: '长直发', len: 14, lv: [0.75, 1.2], locks: 340, lockW: 1.35, stiff: 0.4, grav: 1, waveA: 0.12, waveF: 5, vol: 1, mask: 'full' },
  waves: { name: '大波浪', len: 13.5, lv: [0.85, 1.15], locks: 330, lockW: 1.4, stiff: 0.6, grav: 1, waveA: 0.95, waveF: 9, vol: 1.7, mask: 'full' },
  bob: { name: '齐肩短发', len: 7.5, lv: [0.9, 1.04], locks: 350, lockW: 1.25, stiff: 2.5, grav: 0.9, waveA: 0.1, waveF: 5, vol: 1.3, mask: 'full' },
  short: { name: '男士短发', len: 4.2, lv: [0.8, 1.12], locks: 430, lockW: 1.0, stiff: 26, grav: 0.45, waveA: 0.1, waveF: 4, vol: 1.5, mask: 'full', stand: 0.45 },
  buzz: { name: '寸头', len: 1.2, lv: [0.85, 1.1], locks: 600, lockW: 0.75, flat: 0.6, stiff: 90, grav: 0.15, waveA: 0, waveF: 1, vol: 1, mask: 'full', stand: 0.8 },
  curly: { name: '小卷毛', len: 6, lv: [0.8, 1.15], locks: 300, puff: 1.05, stiff: 9, grav: 0.55, vol: 2.4, mask: 'full', stand: 0.3 },
  afro: { name: '爆炸头', len: 6.2, lv: [0.85, 1.1], locks: 340, puff: 1.5, stiff: 14, grav: 0.35, vol: 4, mask: 'full', stand: 0.75 },
  mohawk: { name: '莫西干', len: 5.5, lv: [0.85, 1.1], locks: 100, lockW: 1.1, stiff: 70, grav: 0.1, waveA: 0, waveF: 1, vol: 1, mask: 'mohawk', stand: 0.95 },
  m: { name: 'M字头', len: 3.8, lv: [0.8, 1.1], locks: 430, lockW: 1.0, stiff: 26, grav: 0.45, waveA: 0.08, waveF: 4, vol: 1.4, mask: 'm', stand: 0.45 },
  combover: { name: '地方支援中央', len: 3.4, overLen: 15, lv: [0.85, 1.1], locks: 450, lockW: 0.85, stiff: 9, grav: 0.4, waveA: 0.06, waveF: 4, vol: 1.1, mask: 'ring', over: true },
  three: { name: '三根毛', len: 0, locks: 0, mask: 'none', few: 3 },
  ring: { name: '地中海', len: 3.6, lv: [0.8, 1.1], locks: 450, lockW: 0.85, stiff: 24, grav: 0.5, waveA: 0.06, waveF: 4, vol: 1.3, mask: 'ring', stand: 0.4 },
  bald: { name: '光头', len: 0, locks: 0, mask: 'none' },
};
export const COLORS = {
  black: { name: '黑', base: 0x231e2a, tip: 0x433a4c, spec: 0.75 },
  brown: { name: '深棕', base: 0x2a1810, tip: 0x5a3a24, spec: 0.9 },
  chestnut: { name: '栗棕', base: 0x3f1d10, tip: 0x8a4a2a, spec: 1 },
  blond: { name: '黄毛', base: 0x9a6a2a, tip: 0xf0cf84, spec: 1.2 },
  flax: { name: '亚麻', base: 0x6c5a48, tip: 0xc4ad8e, spec: 1.1 },
  silver: { name: '银白', base: 0x8d8d90, tip: 0xeeeeee, spec: 1.2 },
  pink: { name: '粉', base: 0x8f3c5a, tip: 0xf0a4bf, spec: 1.1 },
  ash: { name: '蓝灰', base: 0x2c3646, tip: 0x7c8ca5, spec: 1 },
};

let seed = 20261128;
const rng = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };

export function ellipsoidNormal(p) { return new THREE.Vector3(p.x / (HEAD.a * HEAD.a), p.y / (HEAD.b * HEAD.b), p.z / (HEAD.c * HEAD.c)).normalize(); }
// 长头发的区域：额头发际线以后、耳朵以上；recede 让发际线往后退（长辈）；ring 只剩一圈（地中海）
export function makeMask(kind = 'full', recede = 0) {
  return p => {
    if (kind === 'none') return 0;
    // 发际线：正面大约在额头上三分之一处（z≈4.8）
    const front = p.y - (9.0 - recede * 1.3 - 0.3 * p.z);
    if (front > 0) return 0;
    if (p.z < -2.6 && p.y > -4) return 0;
    // Q 版脸：眉毛以下的太阳穴不长头发；被脸颊、下巴盖住的头皮也不长（不然头发会从脸上钻出来）
    if (p.y > 4 && p.z < 0.8) return 0;
    if (sdHead(p.x, p.y, p.z) < -0.25) return 0;
    if (kind === 'ring' && p.z > 2.6 && p.y > -7.6) return 0;
    if (kind === 'mohawk' && Math.abs(p.x) > 1.7) return 0;
    // M 字头：两边鬓角往后退，中间留个尖
    if (kind === 'm') { const ax = Math.abs(p.x), t = Math.min(1, Math.max(0, (ax - 0.8) / 2.2)); if (p.y > 9.0 - recede * 1.3 - 0.3 * p.z - 3.2 * t * t * (3 - 2 * t)) return 0; }
    return 1;
  };
}
export const hairMask = makeMask('full');

function fibPoints(n, fn) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const zc = 1 - (i + 0.5) / n * 1.75, r = Math.sqrt(Math.max(0, 1 - zc * zc)), th = golden * i;
    fn(new THREE.Vector3(Math.cos(th) * r * HEAD.a, Math.sin(th) * r * HEAD.b, zc * HEAD.c));
  }
}

export class Hair {
  constructor({ style = 'long', color = 'brown', gray = 0, recede = 0 } = {}) {
    const S = this.S = STYLES[style] || STYLES.long;
    const guides = S.locks || 240;
    this.style = style;
    seed = 20261128;
    const mask = this.mask = makeMask(S.mask, recede);
    // 光头：没有发丝，但在头皮上放一些"虚拟引导点"，用来记湿度和洗发水
    this.virtual = S.mask === 'none';
    // 地中海：头顶秃的地方也放引导点（长度几乎为 0），这样头顶也能起泡、变湿
    const rootMask = this.virtual || S.mask === 'ring' ? makeMask('full', recede) : mask;
    const roots = [];
    // 先在整个区域取点，再均匀抽：不然名额会被头顶先用光，两侧和后脑勺分不到
    const all = [];
    fibPoints(guides * 4, p => { if (rootMask(p)) all.push(p); });
    const want = this.virtual ? 500 : guides, stride = Math.max(1, all.length / want);
    for (let i = 0; i < want && Math.floor(i * stride) < all.length; i++) { const p = all[Math.floor(i * stride)]; roots.push({ p, n: ellipsoidNormal(p), layer: rng() }); }
    this.roots = roots;
    const G = this.G = roots.length;
    this.pos = new Float32Array(G * SEGS * 3);
    this.prev = new Float32Array(G * SEGS * 3);
    this.rest = null;
    this.wet = new Float32Array(G);
    this.soap = new Float32Array(G);
    this.grease = new Float32Array(G).fill(1);
    this.seg = new Float32Array(G);
    this.margin = new Float32Array(G);
    this.forces = [];
    this.wind = null;
    // 造型：坐起来后的重力方向、每根头发被热风/梳子"定住"的程度
    this.gdir = new THREE.Vector3(0, -0.62, -0.78);
    this.sit = 0;                       // 0 躺着 → 1 坐起来（不再碰盆，脸前不挡，肩膀接住长发）
    this.hold = new Float32Array(G);
    this.heat = new Float32Array(G);
    this.styling = false;
    const flow = new THREE.Vector3();
    for (let g = 0; g < G; g++) {
      const R = roots[g];
      const lv = S.lv || [1, 1];
      const bare = this.virtual || !mask(R.p);
      const len = bare ? 0.01 : S.len * (lv[0] + rng() * (lv[1] - lv[0])) * (S.len > 6 ? 0.6 + 0.4 * Math.min(1, (8.4 - R.p.y) / 5) : 1);
      this.seg[g] = len / (SEGS - 1);
      this.margin[g] = 0.015 + R.layer * 0.06 * (S.vol || 1);
      flow.set(0, -1, -0.15).addScaledVector(R.n, -flow.dot(R.n)).normalize();
      flow.lerp(R.n, S.stand || 0).normalize();
      if (S.over && !bare && R.p.x < -3.0 && R.p.z > -1.8) {
        flow.set(1, 0.1, 0.35).addScaledVector(R.n, -flow.dot(R.n)).normalize();
        this.seg[g] = S.overLen * (0.85 + rng() * 0.2) / (SEGS - 1);
      }
      const overStrand = S.over && !bare && R.p.x < -3.0 && R.p.z > -1.8;
      const walk = R.p.clone().addScaledVector(R.n, 0.08 + R.layer * 0.12);
      for (let k = 0; k < SEGS; k++) {
        let q;
        if (overStrand) {
          if (k > 0) {
            const n = ellipsoidNormal(walk), d = new THREE.Vector3(1, 0.08, 0).addScaledVector(n, -n.x).normalize();
            walk.addScaledVector(d, this.seg[g]);
            const e = Math.hypot(walk.x / HEAD.a, walk.y / HEAD.b, walk.z / HEAD.c);
            walk.multiplyScalar((1 + 0.02 + R.layer * 0.02) / e);
          }
          q = walk.clone();
        } else q = R.p.clone().addScaledVector(R.n, 0.08 + R.layer * 0.25 * (S.vol || 1)).addScaledVector(flow, this.seg[g] * k);
        if (!this.virtual) this.projectOut(q, this.margin[g]);
        const i = (g * SEGS + k) * 3;
        this.pos[i] = this.prev[i] = q.x; this.pos[i + 1] = this.prev[i + 1] = q.y; this.pos[i + 2] = this.prev[i + 2] = q.z;
      }
    }
    if (!this.virtual) {
      this.rest = this.pos.slice();
      for (let i = 0; i < 150; i++) this.step(1 / 60);
      this.prev.set(this.pos);
      buildLocks(this, color, gray);
    } else {
      this.mesh = new THREE.Group();
      this.strandCount = 0;
      if (S.few) { this.few = new FewHairs(S.few, color, gray); this.mesh.add(this.few.group); }
    }
  }

  projectOut(q, m) {
    const ex = q.x / HEAD.a, ey = q.y / HEAD.b, ez = q.z / HEAD.c;
    const l = Math.hypot(ex, ey, ez), want = 1 + m;
    if (l < want) { const s = want / Math.max(l, 1e-4); q.x *= s; q.y *= s; q.z *= s; return true; }
    return false;
  }

  step(dt) {
    if (this.virtual) {
      if (this.few) {
        // 头顶附近的湿度：湿了就塌
        let w = 0, n = 0;
        for (let g = 0; g < this.G; g++) { const r = this.roots[g].p; if (r.z > 6.5) { w += this.wet[g]; n++; } }
        this.few.step(dt, this.forces, this.wind, n ? w / n : 0);
      }
      this.forces.length = 0; return;
    }
    const G = this.G, P = this.pos, Q = this.prev, S = this.S, R = this.rest;
    const grav = 980 * 0.012 * (S.grav ?? 1);
    const gx = this.gdir.x * grav, gy = this.gdir.y * grav, gz = this.gdir.z * grav;
    const sit = this.sit, hold = this.hold, heat = this.heat;
    const dt2 = dt * dt, stiff = S.stiff || 0;
    const tmp = new THREE.Vector3();
    for (let g = 0; g < G; g++) {
      const wet = this.wet[g], damp = 0.955 - wet * 0.03;
      const heavy = 1 + wet * 0.9;
      const out = this.roots[g].p.x / HEAD.a * (S.len > 6 ? 3.2 : 0.5);
      for (let k = 1; k < SEGS; k++) {
        const i = (g * SEGS + k) * 3;
        const x = P[i], y = P[i + 1], z = P[i + 2];
        const vx = (x - Q[i]) * damp, vy = (y - Q[i + 1]) * damp, vz = (z - Q[i + 2]) * damp;
        let ax = (gx + out) * heavy, ay = gy * heavy, az = gz * heavy;
        // 回弹到原来的发型（湿了会塌一点）
        if (R && (stiff || hold[g])) { const s = (stiff + hold[g] * 38) * (1 - wet * 0.55); ax += (R[i] - x) * s; ay += (R[i + 1] - y) * s; az += (R[i + 2] - z) * s; }
        // 坐起来后：脸前面不让头发挡（往两边拨开），露出整张脸
        if (sit > 0 && y > 2.5 && z < 4.2 && z > -10) {
          const ax0 = Math.abs(x);
          if (ax0 < 7.4) { const sg = x !== 0 ? Math.sign(x) : (this.roots[g].p.x >= 0 ? 1 : -1); ax += sg * (7.4 - ax0) * 320 * sit; ay -= 40 * sit; }
        }
        for (const f of this.forces) {
          const dx = x - f.p.x, dy = y - f.p.y, dz = z - f.p.z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > f.r * f.r) continue;
          const w = 1 - Math.sqrt(d2) / f.r;
          if (f.v) { ax += f.v.x * w * f.k; ay += f.v.y * w * f.k; az += f.v.z * w * f.k; }
          if (f.push) { const d = Math.sqrt(d2) + 1e-3; ax += dx / d * f.push * w; ay += dy / d * f.push * w; az += dz / d * f.push * w; }
        }
        if (this.wind && wet < 0.98) {
          const wd = this.wind, dx = x - wd.p.x, dy = y - wd.p.y, dz = z - wd.p.z;
          const along = dx * wd.d.x + dy * wd.d.y + dz * wd.d.z;
          if (along > 0 && along < wd.len) {
            const px = dx - wd.d.x * along, py = dy - wd.d.y * along, pz = dz - wd.d.z * along;
            const rad = Math.hypot(px, py, pz), cone = (0.6 + along * 0.32) * (wd.cone || 1);
            if (rad < cone) {
              const w = (1 - rad / cone) * (1 - along / wd.len) * wd.k * (1 - wet * 0.8);
              const fl = Math.sin(performance.now() * 0.03 + g * 1.7 + k) * 0.7;
              // 风里的抖动：洗头时往上飘一点（lift），吹造型时上下左右对称，不偏向往上
              const fu = wd.flutter ?? 1, lift = wd.lift ?? 1;
              ax += (wd.d.x + fl * 0.5 * fu) * w; ay += (wd.d.y + fl * 0.5 * fu) * w; az += (wd.d.z + (Math.abs(fl) * lift + fl * 0.5 * (1 - lift)) * fu) * w;
              if (this.styling) heat[g] += w / wd.k;
            }
          }
        }
        Q[i] = x; Q[i + 1] = y; Q[i + 2] = z;
        P[i] = x + vx + ax * dt2; P[i + 1] = y + vy + ay * dt2; P[i + 2] = z + vz + az * dt2;
      }
    }
    for (let it = 0; it < 4; it++) {
      for (let g = 0; g < G; g++) {
        const L = this.seg[g], m = this.margin[g] * (1 - this.wet[g] * 0.85) * (1 - this.grease[g] * 0.55) * (1 + (this.boost || 0) * 0.5);
        const base = g * SEGS * 3;
        for (let k = 1; k < SEGS; k++) {
          const a = base + (k - 1) * 3, b = base + k * 3;
          const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
          const d = Math.hypot(dx, dy, dz) || 1e-4, diff = (d - L) / d;
          if (k === 1) { P[b] -= dx * diff; P[b + 1] -= dy * diff; P[b + 2] -= dz * diff; }
          else { P[a] += dx * diff * 0.5; P[a + 1] += dy * diff * 0.5; P[a + 2] += dz * diff * 0.5; P[b] -= dx * diff * 0.5; P[b + 1] -= dy * diff * 0.5; P[b + 2] -= dz * diff * 0.5; }
          tmp.set(P[b], P[b + 1], P[b + 2]);
          if (this.projectOut(tmp, m)) { P[b] = tmp.x; P[b + 1] = tmp.y; P[b + 2] = tmp.z; }
          if (sit < 0.5) {
            const bz = bowlZ(P[b], P[b + 1]) + 0.08 + this.margin[g] * 2;
            if (P[b + 2] < bz) P[b + 2] = bz;
          } else {
            // 肩膀（披肩）接住长发
            const rx = P[b] / 1.15, ry = (P[b + 1] - 4.4) / 0.8, r = Math.hypot(rx, ry);
            if (r > 3.6) { const fz = -11.2 - Math.max(0, r - 4.5) * 0.32; if (P[b + 2] < fz) P[b + 2] = fz; }
          }
        }
      }
    }
    this.forces.length = 0;
    // 热风吹过的头发：现在的样子慢慢"定"成新的发型（吹得越久越定）
    if (this.styling && R) {
      for (let g = 0; g < G; g++) {
        const h = heat[g]; if (h <= 0) continue; heat[g] = 0;
        this.setStrand(g, Math.min(0.1, h * 0.014), h * 0.0026);
      }
    }
  }
  // 把第 g 根的"原本发型"往现在的样子挪 rate，并加一点定型
  setStrand(g, rate, holdAdd) {
    const P = this.pos, R = this.rest; if (!R) return;
    for (let k = 1; k < SEGS; k++) { const i = (g * SEGS + k) * 3; R[i] += (P[i] - R[i]) * rate; R[i + 1] += (P[i + 1] - R[i + 1]) * rate; R[i + 2] += (P[i + 2] - R[i + 2]) * rate; }
    this.hold[g] = Math.min(1, this.hold[g] + holdAdd);
  }
  // 梳子 / 定型喷雾：附近的头发定住
  setNear(p, r, rate, holdAdd) {
    if (!this.rest) return;
    const P = this.pos, r2 = r * r;
    for (let g = 0; g < this.G; g++) {
      for (const k of [2, 6, 10]) {
        const i = (g * SEGS + k) * 3, dx = P[i] - p.x, dy = P[i + 1] - p.y, dz = P[i + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r2) { const w = 1 - Math.sqrt(d2) / r; this.setStrand(g, Math.min(1, rate * w), holdAdd * w); break; }
      }
    }
  }
  snapshotRest() { if (this.rest) this.rest.set(this.pos); }

  upload() {
    if (this.virtual) { if (this.few) this.few.render(); return; }
    if (this.puffs) updatePuffs(this);
    const d = this.tex.image.data, P = this.pos, G = this.G;
    const W = SEGS + 1;
    for (let g = 0; g < G; g++) {
      for (let k = 0; k < SEGS; k++) {
        const i = (g * SEGS + k) * 3, o = (g * W + k) * 4;
        d[o] = P[i]; d[o + 1] = P[i + 1]; d[o + 2] = P[i + 2]; d[o + 3] = Math.floor(Math.min(this.soap[g], 1) * 100) + Math.min(this.wet[g], 0.99);
      }
      const o = (g * W + SEGS) * 4;
      d[o] = this.grease[g]; d[o + 1] = this.wet[g]; d[o + 2] = this.soap[g]; d[o + 3] = 0;
    }
    this.tex.needsUpdate = true;
  }
  dispose() {
    if (this.few) this.few.dispose();
    if (this.mesh) { this.mesh.removeFromParent(); if (this.mesh.geometry) this.mesh.geometry.dispose(); if (this.mesh.material) this.mesh.material.dispose(); }
    if (this.tex) this.tex.dispose();
  }

  force(p, r, v, k = 1, push = 0) { this.forces.push({ p, r, v, k, push }); }
  dry(p, r, amt) {
    for (let g = 0; g < this.G; g++) {
      let hit = false;
      for (const k of [2, 5, 8, 11]) {
        const i = (g * SEGS + Math.min(k, SEGS - 1)) * 3;
        const dx = this.pos[i] - p.x, dy = this.pos[i + 1] - p.y, dz = this.pos[i + 2] - p.z;
        if (dx * dx + dy * dy + dz * dz < r * r) { hit = true; break; }
      }
      // 吹到的地方干得快；热风让整头也慢慢干
      this.wet[g] = Math.max(0, this.wet[g] - (hit ? amt : amt * 0.08));
    }
  }
  avgWet() { if (!this.G) return 0; let s = 0; for (const w of this.wet) s += w; return s / this.G; }
  avgGrease() { if (!this.G) return 0; let s = 0; for (const w of this.grease) s += w; return s / this.G; }
}

// —— 三根毛：头顶竖着几根粗粗卷卷的毛，用 Verlet 链 + 回弹，碰一下 boing boing，湿了就塌 ——
class FewHairs {
  constructor(n, color, gray = 0) {
    this.N = 11;
    const C = COLORS[color] || COLORS.brown;
    this.mat = toon(new THREE.Color(C.base).lerp(new THREE.Color(C.tip), 0.35).lerp(new THREE.Color(0xc2c2c8), Math.min(0.9, gray)));
    this.lineMat = outlineMaterial(new THREE.Color(C.base).multiplyScalar(0.4), 0.07);
    this.group = new THREE.Group();
    this.hairs = [];
    const spots = [[-0.9, 0.6], [0.1, 1.2], [1.0, 0.4], [0.2, -0.5]].slice(0, n);
    spots.forEach(([x, y], h) => {
      const zr = HEAD.c * Math.sqrt(Math.max(0, 1 - (x / HEAD.a) ** 2 - (y / HEAD.b) ** 2));
      const root = new THREE.Vector3(x, y, zr);
      const nrm = ellipsoidNormal(root);
      // 原本的形状：先往上竖，再卷一个小圈（每根朝不同方向卷）
      const rest = [];
      const side = new THREE.Vector3(Math.cos(h * 2.1), Math.sin(h * 2.1), 0).normalize();
      for (let k = 0; k < this.N; k++) {
        const t = k / (this.N - 1);
        const up = Math.min(t, 0.55) * 9.5;
        const curl = Math.max(0, t - 0.45) / 0.55;
        const a = curl * Math.PI * 1.6;
        const p = root.clone().addScaledVector(nrm, up + Math.sin(a) * 1.8).addScaledVector(side, (1 - Math.cos(a)) * 1.8 + Math.sin(t * 9 + h) * 0.15);
        rest.push(p);
      }
      const pos = rest.map(p => p.clone()), prev = rest.map(p => p.clone());
      const seg = rest[1].distanceTo(rest[0]);
      const segs = [];
      for (let k = 1; k < this.N; k++) segs.push(rest[k].distanceTo(rest[k - 1]));
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
      mesh.castShadow = true;
      const line = new THREE.Mesh(mesh.geometry, this.lineMat); line.renderOrder = -1; mesh.add(line); mesh.userData.line = line;
      this.group.add(mesh);
      this.hairs.push({ rest, pos, prev, segs, mesh, seg });
    });
  }
  step(dt, forces, wind, wet) {
    const dt2 = dt * dt, stiff = 60 * (1 - wet * 0.85), grav = 9 * (1 + wet * 2);
    for (const H of this.hairs) {
      for (let k = 1; k < this.N; k++) {
        const p = H.pos[k], q = H.prev[k], r = H.rest[k];
        const v = p.clone().sub(q).multiplyScalar(0.93);
        const a = r.clone().sub(p).multiplyScalar(stiff * (1 - k / this.N * 0.4));
        a.z -= grav; a.y -= grav * 0.6;
        for (const f of forces) {
          const d = p.distanceTo(f.p); if (d > f.r + 1.5) continue;
          const w = 1 - Math.min(1, d / (f.r + 1.5));
          if (f.v) a.addScaledVector(f.v, w * f.k * 1.6);
        }
        if (wind) {
          const d = p.clone().sub(wind.p), along = d.dot(wind.d);
          if (along > 0 && along < wind.len) { const rad = d.clone().addScaledVector(wind.d, -along).length(); if (rad < 1 + along * 0.35) { const fl = Math.sin(performance.now() * 0.04 + k) * 0.8; a.addScaledVector(wind.d, wind.k * 0.9 * (1 - wet * 0.7)); a.x += fl * 300; a.z += Math.abs(fl) * 200; } }
        }
        q.copy(p); p.add(v).addScaledVector(a, dt2);
      }
      for (let it = 0; it < 4; it++) for (let k = 1; k < this.N; k++) {
        const a = H.pos[k - 1], b = H.pos[k], d = b.clone().sub(a), l = d.length() || 1e-4, diff = (l - H.segs[k - 1]) / l;
        if (k === 1) b.addScaledVector(d, -diff); else { a.addScaledVector(d, diff * 0.5); b.addScaledVector(d, -diff * 0.5); }
        const ex = b.x / HEAD.a, ey = b.y / HEAD.b, ez = b.z / HEAD.c, el = Math.hypot(ex, ey, ez);
        if (el < 1.02) b.multiplyScalar(1.02 / el);
      }
    }
  }
  render() {
    for (const H of this.hairs) {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(H.pos), 48, 0.18, 10, false);
      H.mesh.geometry.dispose(); H.mesh.geometry = g; H.mesh.userData.line.geometry = g;
    }
  }
  dispose() { for (const H of this.hairs) H.mesh.geometry.dispose(); this.mat.dispose(); }
}
