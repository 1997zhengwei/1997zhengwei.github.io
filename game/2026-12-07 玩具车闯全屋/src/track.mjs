// Track geometry for 玩具车闯全屋. Pure math (no three.js) so tests run in node.
// A track is a closed centripetal Catmull-Rom curve through hand-placed nodes, resampled
// every DS metres into frames: position, tangent T, up U, right R, width, lateral curvature.
// Cars live in track space: s (along), d (sideways, + = right), h (height above the deck).
export const DS = 0.25;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = t => t * t * (3 - 2 * t);

// Centripetal Catmull-Rom point between p1 and p2.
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

// A vertical loop that starts at p heading along dir (horizontal), radius r, drifting sideways
// by `shift` so the exit lane clears the entry lane. Nodes carry their own up vectors.
export function loopNodes(p, dir, r, shift, extra = {}) {
  const f = norm([dir[0], 0, dir[2]]), side = norm(cross(f, [0, 1, 0]));
  const c = add(p, [0, r, 0]), out = [];
  const N = 10;
  for (let i = 1; i < N; i++) {
    const a = (i / N) * Math.PI * 2; // 0 = bottom, going forward then up
    const pos = add(add(c, add(mul(f, Math.sin(a) * r), [0, -Math.cos(a) * r, 0])), mul(side, shift * (i / N)));
    out.push({ p: pos, up: norm(sub(add(c, mul(side, shift * (i / N))), pos)), loop: true, ...extra });
  }
  return out;
}

export function buildTrack(def) {
  const nodes = def.nodes, n = nodes.length;
  // Dense polyline with the node segment index for attribute interpolation.
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = nodes[(i - 1 + n) % n].p, p1 = nodes[i].p, p2 = nodes[(i + 1) % n].p, p3 = nodes[(i + 2) % n].p;
    const steps = Math.max(8, Math.ceil(len(sub(p2, p1)) / 0.1));
    for (let k = 0; k < steps; k++) dense.push({ p: crPoint(p0, p1, p2, p3, k / steps), i, t: k / steps });
  }
  // Arc length along the dense line.
  const acc = [0];
  for (let k = 1; k <= dense.length; k++) acc.push(acc[k - 1] + len(sub(dense[k % dense.length].p, dense[k - 1].p)));
  const L = acc[dense.length];
  const nodeS = new Float64Array(n);
  for (let k = 0; k < dense.length; k++) if (dense[k].t === 0) nodeS[dense[k].i] = acc[k];
  const count = Math.floor(L / DS);
  const F = {
    L: count * DS, n: count, nodeS, def,
    px: new Float32Array(count), py: new Float32Array(count), pz: new Float32Array(count),
    tx: new Float32Array(count), ty: new Float32Array(count), tz: new Float32Array(count),
    ux: new Float32Array(count), uy: new Float32Array(count), uz: new Float32Array(count),
    rx: new Float32Array(count), ry: new Float32Array(count), rz: new Float32Array(count),
    w: new Float32Array(count), k: new Float32Array(count), seg: new Int16Array(count), loop: new Uint8Array(count)
  };
  const scale = L / F.L; // stretch so samples tile the loop exactly
  let j = 0;
  const samples = [];
  for (let q = 0; q < count; q++) {
    const sTarget = q * DS * scale;
    while (j < dense.length - 1 && acc[j + 1] < sTarget) j++;
    const a = dense[j], b = dense[(j + 1) % dense.length], segLen = acc[j + 1] - acc[j] || 1;
    const t = (sTarget - acc[j]) / segLen;
    const pos = lerp(a.p, b.p, t);
    const ni = a.i, nt = a.t + (b.i === a.i ? (b.t - a.t) : (1 - a.t)) * t;
    samples.push({ pos, ni, nt });
  }
  for (let q = 0; q < count; q++) {
    const s = samples[q], nA = nodes[s.ni], nB = nodes[(s.ni + 1) % n];
    const T = norm(sub(samples[(q + 1) % count].pos, samples[(q - 1 + count) % count].pos));
    const e = smooth(s.nt);
    const upA = nA.up || [0, 1, 0], upB = nB.up || [0, 1, 0];
    let up0 = norm(lerp(upA, upB, e));
    if (Math.abs(dot(up0, T)) > 0.98) up0 = [0, 1, 0];
    let R = norm(cross(T, up0)), U = cross(R, T);
    const bank = ((nA.bank || 0) + ((nB.bank || 0) - (nA.bank || 0)) * e) * Math.PI / 180;
    if (bank) { const c = Math.cos(bank), sn = Math.sin(bank); const R2 = add(mul(R, c), mul(U, -sn)), U2 = add(mul(U, c), mul(R, sn)); R = norm(R2); U = norm(U2); }
    const w = (nA.w || def.width) + ((nB.w || def.width) - (nA.w || def.width)) * e;
    F.px[q] = s.pos[0]; F.py[q] = s.pos[1]; F.pz[q] = s.pos[2];
    F.tx[q] = T[0]; F.ty[q] = T[1]; F.tz[q] = T[2];
    F.ux[q] = U[0]; F.uy[q] = U[1]; F.uz[q] = U[2];
    F.rx[q] = R[0]; F.ry[q] = R[1]; F.rz[q] = R[2];
    F.w[q] = w; F.seg[q] = s.ni; F.loop[q] = (nA.loop || nB.loop) ? 1 : 0;
  }
  // Lateral curvature (+ = bends right), lightly smoothed so steering assist is not twitchy.
  const raw = new Float32Array(count);
  for (let q = 0; q < count; q++) {
    const a = (q - 1 + count) % count, b = (q + 1) % count;
    const dT = [(F.tx[b] - F.tx[a]) / (2 * DS), (F.ty[b] - F.ty[a]) / (2 * DS), (F.tz[b] - F.tz[a]) / (2 * DS)];
    raw[q] = F.loop[q] ? 0 : dT[0] * F.rx[q] + dT[1] * F.ry[q] + dT[2] * F.rz[q];
  }
  for (let q = 0; q < count; q++) { let sum = 0; for (let o = -4; o <= 4; o++) sum += raw[(q + o + count) % count]; F.k[q] = sum / 9; }
  // Node-anchored features resolve to s now that lengths are known.
  const at = ([i, f]) => { const a = nodeS[i], b = i + 1 < n ? nodeS[i + 1] : L; return ((a + (b - a) * f) / scale) % F.L; };
  F.at = at;
  F.gaps = [];
  nodes.forEach((nd, i) => { if (nd.gap) F.gaps.push([at([i, 0]), at([i, 1])]); });
  F.pads = (def.pads || []).map(p => ({ s: at(p.at), d: p.d || 0, w: p.w || 99, kind: p.kind || 'boost' }));
  F.obstacles = (def.obstacles || []).map(o => ({ s: at(o.at), d: o.d, r: o.r || 0.55, h: o.h || 1, kind: o.kind }));
  F.coins = [];
  for (const c of def.coins || []) { const s0 = at(c.at); for (let k = 0; k < (c.n || 5); k++) F.coins.push({ s: (s0 + k * (c.gap || 1.6)) % F.L, d: c.d || 0 }); }
  F.hazards = (def.hazards || []).map(h => ({ ...h, s: h.at ? at(h.at) : 0 }));
  F.zones = (def.zones || []).map(z => ({ s: at(z.at), len: z.len, d: z.d || 0, w: z.w || 99, kind: z.kind }));
  return F;
}

export const wrap = (s, L) => ((s % L) + L) % L;
// Signed shortest distance from a to b along the loop.
export const sdiff = (a, b, L) => { let d = wrap(b - a, L); if (d > L / 2) d -= L; return d; };

// Interpolated frame at s. out gets p (pos), T, U, R as arrays and w, k, loop.
export function frameAt(F, s, out = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] }) {
  const x = wrap(s, F.L) / DS, i = Math.floor(x) % F.n, j = (i + 1) % F.n, t = x - Math.floor(x);
  const L3 = (A, B, C, o) => { o[0] = A[i] + (A[j] - A[i]) * t; o[1] = B[i] + (B[j] - B[i]) * t; o[2] = C[i] + (C[j] - C[i]) * t; };
  L3(F.px, F.py, F.pz, out.p); L3(F.tx, F.ty, F.tz, out.T); L3(F.ux, F.uy, F.uz, out.U); L3(F.rx, F.ry, F.rz, out.R);
  out.w = F.w[i] + (F.w[j] - F.w[i]) * t; out.k = F.k[i] + (F.k[j] - F.k[i]) * t; out.loop = F.loop[i] || F.loop[j]; out.i = i;
  return out;
}
// World position of a car-space point.
export function worldAt(F, s, d, h, out = [0, 0, 0], fr) {
  const f = frameAt(F, s, fr);
  out[0] = f.p[0] + f.R[0] * d + f.U[0] * h; out[1] = f.p[1] + f.R[1] * d + f.U[1] * h; out[2] = f.p[2] + f.R[2] * d + f.U[2] * h;
  return out;
}
export function inGap(F, s) { for (const [a, b] of F.gaps) { const x = wrap(s - a, F.L), l = wrap(b - a, F.L); if (x < l) return [a, b]; } return null; }
