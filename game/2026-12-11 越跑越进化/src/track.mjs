// Track geometry for 越跑越进化. Pure math (no three.js) so the rules run in node.
// A course is a closed centripetal Catmull-Rom curve, resampled every DS units into frames
// (position, tangent T, up U, right R, width, lateral curvature k). Shortcuts are open curves
// built the same way. Cars live in path space: s (along), d (sideways, + = right), h (height).
export const DS = 0.5;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function crPoint(p0, p1, p2, p3, t) {
  const a = 0.5;
  const t0 = 0, t1 = t0 + Math.pow(len(sub(p1, p0)) || 1e-4, a), t2 = t1 + Math.pow(len(sub(p2, p1)) || 1e-4, a), t3 = t2 + Math.pow(len(sub(p3, p2)) || 1e-4, a);
  const tt = t1 + (t2 - t1) * t;
  const A1 = add(mul(p0, (t1 - tt) / (t1 - t0)), mul(p1, (tt - t0) / (t1 - t0)));
  const A2 = add(mul(p1, (t2 - tt) / (t2 - t1)), mul(p2, (tt - t1) / (t2 - t1)));
  const A3 = add(mul(p2, (t3 - tt) / (t3 - t2)), mul(p3, (tt - t2) / (t3 - t2)));
  const B1 = add(mul(A1, (t2 - tt) / (t2 - t0)), mul(A2, (tt - t0) / (t2 - t0)));
  const B2 = add(mul(A2, (t3 - tt) / (t3 - t1)), mul(A3, (tt - t1) / (t3 - t1)));
  return add(mul(B1, (t2 - tt) / (t2 - t1)), mul(B2, (tt - t1) / (t2 - t1)));
}

// pts: [[x,y,z]...]; closed loops wrap, open paths get phantom end points along their end tangents.
function sampleCurve(pts, closed) {
  const n = pts.length, dense = [];
  const P = i => {
    if (closed) return pts[(i + n) % n];
    if (i < 0) return add(pts[0], sub(pts[0], pts[1]));
    if (i >= n) return add(pts[n - 1], sub(pts[n - 1], pts[n - 2]));
    return pts[i];
  };
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const steps = Math.max(6, Math.ceil(len(sub(p2, p1)) / 0.4));
    for (let k = 0; k < steps; k++) dense.push({ p: crPoint(p0, p1, p2, p3, k / steps), i, t: k / steps });
  }
  if (!closed) dense.push({ p: pts[n - 1], i: n - 1, t: 0 });
  const acc = [0];
  const m = dense.length;
  for (let k = 1; k < (closed ? m + 1 : m); k++) acc.push(acc[k - 1] + len(sub(dense[k % m].p, dense[k - 1].p)));
  return { dense, acc, L: acc[acc.length - 1] };
}

function framesFrom(dense, acc, L, closed, width) {
  const count = closed ? Math.floor(L / DS) : Math.floor(L / DS) + 1;
  const F = {
    L: closed ? count * DS : L, n: count, closed,
    px: new Float32Array(count), py: new Float32Array(count), pz: new Float32Array(count),
    tx: new Float32Array(count), ty: new Float32Array(count), tz: new Float32Array(count),
    ux: new Float32Array(count), uy: new Float32Array(count), uz: new Float32Array(count),
    rx: new Float32Array(count), ry: new Float32Array(count), rz: new Float32Array(count),
    w: new Float32Array(count), k: new Float32Array(count)
  };
  const scale = closed ? L / F.L : 1;
  let j = 0;
  const pos = [];
  for (let q = 0; q < count; q++) {
    const target = Math.min(L, q * DS * scale);
    while (j < dense.length - 2 && acc[j + 1] < target) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length], sl = acc[j + 1] - acc[j] || 1;
    pos.push(lerp(a.p, b.p, Math.max(0, Math.min(1, (target - acc[j]) / sl))));
  }
  for (let q = 0; q < count; q++) {
    const a = closed ? (q - 1 + count) % count : Math.max(0, q - 1), b = closed ? (q + 1) % count : Math.min(count - 1, q + 1);
    const T = norm(sub(pos[b], pos[a]));
    const R = norm(cross(T, [0, 1, 0])), U = cross(R, T);
    F.px[q] = pos[q][0]; F.py[q] = pos[q][1]; F.pz[q] = pos[q][2];
    F.tx[q] = T[0]; F.ty[q] = T[1]; F.tz[q] = T[2];
    F.ux[q] = U[0]; F.uy[q] = U[1]; F.uz[q] = U[2];
    F.rx[q] = R[0]; F.ry[q] = R[1]; F.rz[q] = R[2];
    F.w[q] = typeof width === 'function' ? width(q * DS) : width;
  }
  const raw = new Float32Array(count);
  for (let q = 0; q < count; q++) {
    const a = closed ? (q - 1 + count) % count : Math.max(0, q - 1), b = closed ? (q + 1) % count : Math.min(count - 1, q + 1);
    const span = (closed ? 2 : (b - a)) * DS || 1;
    raw[q] = ((F.tx[b] - F.tx[a]) * F.rx[q] + (F.tz[b] - F.tz[a]) * F.rz[q]) / span;
  }
  for (let q = 0; q < count; q++) { let sum = 0, c = 0; for (let o = -6; o <= 6; o++) { const i = closed ? (q + o + count) % count : q + o; if (i < 0 || i >= count) continue; sum += raw[i]; c++; } F.k[q] = sum / c; }
  return F;
}

// Closed course through [x,z,(y)] points; bends get banked (outside edge higher).
export function buildLoop(points, width, bankK = 0) {
  const pts = points.map(p => [p[0], p[2] || 0, p[1]]);
  const { dense, acc, L } = sampleCurve(pts, true);
  const F = framesFrom(dense, acc, L, true, width);
  if (bankK) for (let q = 0; q < F.n; q++) {
    const b = Math.max(-0.28, Math.min(0.28, F.k[q] * bankK)), c = Math.cos(b), sn = Math.sin(b);
    const R = [F.rx[q], F.ry[q], F.rz[q]], U = [F.ux[q], F.uy[q], F.uz[q]];
    F.rx[q] = R[0] * c - U[0] * sn; F.ry[q] = R[1] * c - U[1] * sn; F.rz[q] = R[2] * c - U[2] * sn;
    F.ux[q] = U[0] * c + R[0] * sn; F.uy[q] = U[1] * c + R[1] * sn; F.uz[q] = U[2] * c + R[2] * sn;
  }
  // s of each control point, for anchoring features
  const nodeS = new Float64Array(points.length);
  for (let k = 0; k < dense.length; k++) if (dense[k].t === 0) nodeS[dense[k].i] = acc[k] * (F.L / L);
  F.nodeS = nodeS;
  return F;
}
// Open path through [x,y,z] points.
export function buildPath(pts, width) {
  const { dense, acc, L } = sampleCurve(pts, false);
  return framesFrom(dense, acc, L, false, width);
}

export const wrap = (s, L) => ((s % L) + L) % L;
export const sdiff = (a, b, L) => { let d = wrap(b - a, L); if (d > L / 2) d -= L; return d; };

export function frameAt(F, s, out = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] }) {
  let x;
  if (F.closed) x = wrap(s, F.L) / DS; else x = Math.max(0, Math.min(F.n - 1.001, s / DS));
  const i = Math.floor(x) % F.n, j = F.closed ? (i + 1) % F.n : Math.min(F.n - 1, i + 1), t = x - Math.floor(x);
  const L3 = (A, B, C, o) => { o[0] = A[i] + (A[j] - A[i]) * t; o[1] = B[i] + (B[j] - B[i]) * t; o[2] = C[i] + (C[j] - C[i]) * t; };
  L3(F.px, F.py, F.pz, out.p); L3(F.tx, F.ty, F.tz, out.T); L3(F.ux, F.uy, F.uz, out.U); L3(F.rx, F.ry, F.rz, out.R);
  out.w = F.w[i] + (F.w[j] - F.w[i]) * t; out.k = F.k[i] + (F.k[j] - F.k[i]) * t; out.i = i;
  return out;
}
export function worldAt(F, s, d, h, out = [0, 0, 0], fr) {
  const f = frameAt(F, s, fr);
  out[0] = f.p[0] + f.R[0] * d + f.U[0] * h; out[1] = f.p[1] + f.R[1] * d + f.U[1] * h; out[2] = f.p[2] + f.R[2] * d + f.U[2] * h;
  return out;
}
