// The town of 警笛别追了: a 7×7 road grid, thirty-six blocks of downtown mixed with open
// ground (port, fields and a farm, lakes, a stadium, a skate park, the beach), a seawall all round.
// Pure data so the rules and the test robots can use it without three.js.
// Units: a car is about 4.5 long; a road is 14 wide.
export const BOUND = 166;                                  // drivable half size (seawall beyond)
export const LINES = [-150, -100, -50, 0, 50, 100, 150];   // road centre lines, both directions
export const RW = 7;                                       // road half width
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
const R = rng(20261207);

export const buildings = [];   // solid boxes {x,z,w,d,h,color,roof,kind}
export const circles = [];     // solid round things {x,z,r,kind}: trees, palms, fountain, silo, lake, posts
export const props = [];       // knock-over things {id,kind,x,z,r}
export const ramps = [];       // {x,z,a,len,w}: drive up along heading a to jump
export const blocks = [];      // {i,j,x0,x1,z0,z1,type}
export const deco = [];        // look-only things {kind,x,z,...}
export const lamps = [];
const COLORS = ['#ffb4a2', '#ffd6a5', '#bde0fe', '#cdb4db', '#a8dadc', '#ffc8dd', '#f1faee', '#caffbf', '#fdffb6'];
const ROOFS = ['#e76f51', '#6d6875', '#457b9d', '#2a9d8f', '#e9c46a'];
const BOX = ['#e76f51', '#2a9d8f', '#e9c46a', '#457b9d', '#f4a261', '#9b6bff', '#e63946'];
// North (−z) at the top. Downtown in the middle, open ground around it, beach on the south coast.
const TYPES = [
  ['port', 'port', 'town', 'town', 'field', 'field'],
  ['port', 'town', 'town', 'plaza', 'town', 'farm'],
  ['lake', 'town', 'town', 'town', 'park', 'field'],
  ['park', 'town', 'plaza', 'town', 'town', 'lake'],
  ['skate', 'town', 'town', 'stadium', 'town', 'park'],
  ['beach', 'beach', 'park', 'beach', 'beach', 'beach']
];
let pid = 0;
const prop = (kind, x, z, r) => props.push({ id: pid++, kind, x, z, r });
const box = (x, z, w, d, h, color, roof, kind = 'house') => buildings.push({ x, z, w, d, h, color, roof, kind });
for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
  const x0 = LINES[i] + RW, x1 = LINES[i + 1] - RW, z0 = LINES[j] + RW, z1 = LINES[j + 1] - RW;
  const type = TYPES[j][i], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, S = x1 - x0;
  blocks.push({ i, j, x0, x1, z0, z1, type });
  if (type === 'town') {
    // Four buildings with a + shaped alley you can cut through.
    const alley = 8, bw = (S - 6 - alley) / 2;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const w = bw - R() * 3, d = bw - R() * 3;
      box(cx + sx * (alley / 2 + w / 2), cz + sz * (alley / 2 + d / 2), w, d, 12 + Math.floor(R() * 6) * 5, COLORS[Math.floor(R() * COLORS.length)], ROOFS[Math.floor(R() * ROOFS.length)]);
    }
  } else if (type === 'park') {
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + R(), r = 7 + R() * 9; circles.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, r: 1.4, kind: 'tree' }); }
    ramps.push({ x: cx, z: cz, a: (i + j) % 2 ? 0 : Math.PI / 2, len: 9, w: 7 });
    prop('bench', cx + 12, cz - 12, 1.6); prop('bench', cx - 12, cz + 12, 1.6);
  } else if (type === 'plaza') {
    circles.push({ x: cx, z: cz, r: 5.5, kind: 'fountain' });
    for (const [dx, dz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) prop('bench', cx + dx, cz + dz, 1.6);
    prop('stand', cx, cz - 12, 1.9); prop('stand', cx, cz + 12, 1.9);
  } else if (type === 'skate') {
    // Skate park: ramps in four directions and a pyramid of cones.
    ramps.push({ x: cx - 9, z: cz, a: Math.PI / 2, len: 9, w: 8 }, { x: cx + 9, z: cz, a: -Math.PI / 2, len: 9, w: 8 });
    ramps.push({ x: cx, z: cz - 10, a: 0, len: 8, w: 7 }, { x: cx, z: cz + 10, a: Math.PI, len: 8, w: 7 });
    for (let n = -2; n <= 2; n++) prop('cone', cx + n * 3.5, cz + 16, 0.7);
    deco.push({ kind: 'graffiti', x: cx, z: cz });
  } else if (type === 'port') {
    // Stacks of shipping containers in rows, lanes between them, a crane over the yard.
    for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
      if ((i + j + row + col) % 4 === 0) continue;
      const w = 13, d = 5, x = cx - 8 + col * 16, z = cz - 11 + row * 11, h = 5 + Math.floor(R() * 2) * 5;
      box(x, z, w, d, h, BOX[Math.floor(R() * BOX.length)], '#ffffff', 'container');
    }
    deco.push({ kind: 'crane', x: cx, z: z0 + 2, a: 0 }); // along the north edge, so the south-facing camera is never behind it
    for (const [dx, dz] of [[-17, -17], [17, -17], [-17, 17], [17, 17]]) circles.push({ x: cx + dx * 0.4, z: cz + dz * 0.4 + (dz > 0 ? 0 : 0), r: 0, kind: 'none' });
    for (let k = 0; k < 4; k++) prop('crate', cx - 15 + k * 10, cz + 16.5, 1.3);
  } else if (type === 'field') {
    // Open crops: drive straight through. Hay bales to smash, a windmill to dodge.
    for (let k = 0; k < 6; k++) prop('bale', cx - 13 + (k % 3) * 13, cz - 8 + Math.floor(k / 3) * 16 + R() * 3, 1.6);
    circles.push({ x: cx + 12, z: cz - 12, r: 2.6, kind: 'windmill' });
    deco.push({ kind: 'crops', x: cx, z: cz, w: S, d: S }, { kind: 'scarecrow', x: cx - 12, z: cz + 10 });
  } else if (type === 'farm') {
    box(cx - 6, cz - 6, 16, 12, 11, '#c0392b', '#7f2a1f', 'barn');
    circles.push({ x: cx + 11, z: cz - 9, r: 3.4, kind: 'silo' });
    for (let k = 0; k < 4; k++) prop('bale', cx - 12 + k * 6, cz + 12, 1.6);
    for (let k = 0; k < 3; k++) prop('fence', cx + 8, cz + 3 + k * 4, 1.3);
    ramps.push({ x: cx + 10, z: cz + 12, a: Math.PI / 2, len: 8, w: 7 });
  } else if (type === 'lake') {
    circles.push({ x: cx, z: cz, r: 12, kind: 'lake' });
    deco.push({ kind: 'pier', x: cx, z: cz + 10 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.4; circles.push({ x: cx + Math.cos(a) * 16, z: cz + Math.sin(a) * 16, r: 1.3, kind: 'tree' }); }
  } else if (type === 'stadium') {
    // An open oval with low stands along two sides and a jump in the middle.
    box(cx, z0 + 3.2, S - 12, 3.6, 4, '#e9e4da', '#3a7bff', 'stand');
    box(cx, z1 - 3.2, S - 12, 3.6, 4, '#e9e4da', '#e63946', 'stand');
    ramps.push({ x: cx, z: cz, a: Math.PI / 2, len: 10, w: 9 });
    deco.push({ kind: 'track', x: cx, z: cz, w: S, d: S });
    for (const s of [-1, 1]) lamps.push({ x: cx + s * (S / 2 - 3), z: cz });
  } else if (type === 'beach') {
    for (let k = 0; k < 5; k++) circles.push({ x: cx - 15 + k * 7.5 + R() * 2, z: cz + 10 + R() * 6, r: 1.1, kind: 'palm' });
    for (let k = 0; k < 4; k++) prop('umbrella', cx - 12 + k * 8, cz - 4 + R() * 4, 1.4);
    prop('ball', cx + 6, cz - 12, 1.1);
    if ((i + j) % 2) box(cx + 10, cz - 10, 6, 6, 9, '#ffffff', '#e63946', 'lifeguard');
    else box(cx - 10, cz - 10, 10, 7, 6, '#ffd166', '#2a9d8f', 'shack');
  }
}
// Sidewalk things around the intersections: hydrants, mailboxes, fruit stands; lamps along the roads.
for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
  const x = LINES[i], z = LINES[j];
  if (R() < 0.6) prop('hydrant', x + RW + 2, z + RW + 2, 0.8);
  if (R() < 0.5) prop('mailbox', x - RW - 2, z - RW - 2, 0.9);
  if (R() < 0.35) prop('stand', x + RW + 3, z - RW - 3.5, 1.9);
  lamps.push({ x: x - RW - 1.5, z: z + RW + 1.5 });
}
for (const L of LINES) for (let k = -150; k <= 150; k += 25) { if (LINES.some(m => Math.abs(m - k) < 12)) continue; lamps.push({ x: L + RW + 1.2, z: k }); }
for (const l of lamps) circles.push({ x: l.x, z: l.z, r: 0.45, kind: 'lamp' });
for (let i = circles.length - 1; i >= 0; i--) if (circles[i].kind === 'none') circles.splice(i, 1);

// ---- collision queries -------------------------------------------------
export function wallHit(x, z, r) { // push-out vector from buildings, posts, the seawall; null if clear
  let px = 0, pz = 0, hit = false;
  for (const b of buildings) {
    const hx = b.w / 2 + r, hz = b.d / 2 + r, dx = x - b.x, dz = z - b.z;
    if (Math.abs(dx) < hx && Math.abs(dz) < hz) {
      const ox = hx - Math.abs(dx), oz = hz - Math.abs(dz);
      if (ox < oz) px += Math.sign(dx) * ox; else pz += Math.sign(dz) * oz;
      hit = true;
    }
  }
  for (const c of circles) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
    if (d < m && d > 1e-4) { px += dx / d * (m - d); pz += dz / d * (m - d); hit = true; }
  }
  const B = BOUND - r;
  if (x > B) { px += B - x; hit = true; } if (x < -B) { px += -B - x; hit = true; }
  if (z > B) { pz += B - z; hit = true; } if (z < -B) { pz += -B - z; hit = true; }
  return hit ? [px, pz] : null;
}
export function solidAt(x, z, r = 0) { return !!wallHit(x, z, r); }
// Does the segment a→b pass through a building? (line of sight for the police)
export function blocked(ax, az, bx, bz) {
  for (const b of buildings) {
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
    if (clip(-dx, ax - x0) && clip(dx, x1 - ax) && clip(-dz, az - z0) && clip(dz, z1 - az) && t0 <= t1) return true;
  }
  return false;
}

// Tallest building the segment a→b passes over (0 if none) — for the camera.
export function tallestBetween(ax, az, bx, bz) {
  let top = 0;
  for (const b of buildings) {
    const x0 = b.x - b.w / 2 - 1, x1 = b.x + b.w / 2 + 1, z0 = b.z - b.d / 2 - 1, z1 = b.z + b.d / 2 + 1;
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    const clip = (p, q) => { if (p === 0) return q >= 0; const r = q / p; if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; } return true; };
    if (clip(-dx, ax - x0) && clip(dx, x1 - ax) && clip(-dz, az - z0) && clip(dz, z1 - az) && t0 <= t1) top = Math.max(top, b.h + 4);
  }
  return top;
}

// ---- navigation: a coarse grid flow field toward a target ---------------
export const CELL = 5;
const N = Math.ceil(BOUND * 2 / CELL);
const free = new Uint8Array(N * N), cost = new Float32Array(N * N);
for (let gz = 0; gz < N; gz++) for (let gx = 0; gx < N; gx++) {
  const x = -BOUND + (gx + 0.5) * CELL, z = -BOUND + (gz + 0.5) * CELL, k = gz * N + gx;
  free[k] = solidAt(x, z, 2.2) ? 0 : 1;
  cost[k] = solidAt(x, z, 5) ? 2.2 : 1;
}
export const NAV = { N, free };
export const cellOf = (x, z) => [Math.max(0, Math.min(N - 1, Math.floor((x + BOUND) / CELL))), Math.max(0, Math.min(N - 1, Math.floor((z + BOUND) / CELL)))];
export const cellCenter = (gx, gz) => [-BOUND + (gx + 0.5) * CELL, -BOUND + (gz + 0.5) * CELL];
// Dijkstra from the target outward; returns distance per cell.
export function flowField(tx, tz, out = new Float32Array(N * N)) {
  out.fill(1e9);
  let [gx, gz] = cellOf(tx, tz);
  if (!free[gz * N + gx]) { let best = null; for (let r = 1; r < 4 && !best; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const x = gx + dx, z = gz + dz; if (x >= 0 && z >= 0 && x < N && z < N && free[z * N + x]) best = [x, z]; } if (best) [gx, gz] = best; }
  const heap = [[0, gz * N + gx]]; out[gz * N + gx] = 0;
  const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, k] = pop(); if (d > out[k]) continue;
    const x = k % N, z = (k / N) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
      const nk = nz * N + nx; if (!free[nk]) continue;
      if (dx && dz && (!free[z * N + nx] || !free[nz * N + x])) continue;
      const nd = Math.fround(d + (dx && dz ? 1.414 : 1) * cost[nk]); // same precision as the Float32Array, or nodes get re-queued forever
      if (nd < out[nk]) { out[nk] = nd; push(nd, nk); }
    }
  }
  return out;
}
// Points along the roads for coins and police spawns.
export const roadSpots = [];
for (const L of LINES) for (let k = -158; k <= 158; k += 8) { roadSpots.push({ x: L + (k % 16 ? 2.5 : -2.5), z: k }); roadSpots.push({ x: k, z: L + (k % 16 ? -2.5 : 2.5) }); }
for (let i = roadSpots.length - 1; i >= 0; i--) if (solidAt(roadSpots[i].x, roadSpots[i].z, 2)) roadSpots.splice(i, 1);
export const onRoad = (x, z) => LINES.some(L => Math.abs(x - L) < RW) || LINES.some(L => Math.abs(z - L) < RW);
