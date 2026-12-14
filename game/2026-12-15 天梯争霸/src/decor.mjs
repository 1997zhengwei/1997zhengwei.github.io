// SkyLeague decor — pure data (no three). Every static prop of every map as merge() parts:
// [geometry, [x, y, z], [sx, sy, sz], colour, [rx, ry, rz]] in world space (z = -s).
// Rule (checked by tools/audit-clip.mjs): a prop that is taller than a floor marking must sit
// outside the walkable band (|x| ≥ W + R_CHAR), below the floor surface, or inside a collider.
// Obstacle models are generated from the colliders themselves, so they never stick out.
import { W, R_CHAR, RAIL, D, L, H, TOP, TOPD, floorS, floorEnd, collidersFor } from './maps.mjs';

const COLORS_HEX = ['#006aff', '#ff1934', '#ffc000', '#3bca31', '#a543fa', '#ff6310', '#ff56c4', '#00c7b1'];
function rng(seed) {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
}
const stripe = (a, b, k = 0.5) => (x, y, z) => (Math.floor((y + 100) / k) % 2 ? a : b);
const ring = (a, b, k = 4) => (x, y, z) => (Math.floor((Math.atan2(z, x) + 4) * k) % 2 ? a : b);

// obstacle models, sized to the collider footprint
export function obstacleParts(o, f) {
  const y = f * H,
    z = -o.s,
    P = [];
  const add = (g, x, yy, zz, sc, col, rot) => P.push([g, [x, yy, zz], sc, col, rot || [0, 0, 0]]);
  const r = o.r;
  switch (o.kind) {
    case 'lolli':
      add('cyl', o.x, y + 1.1, z, [0.12, 2.2, 0.12], '#ffffff');
      add('disc', o.x, y + 2.35, z, [r, 0.26, r], ring('#ff5a8a', '#ffffff', 3), [Math.PI / 2, 0, 0]);
      add('cyl', o.x, y + 0.08, z, [r * 0.8, 0.16, r * 0.8], '#ffd6e6');
      break;
    case 'cane':
      add('cyl', o.x, y + 1.2, z, [r * 0.55, 2.4, r * 0.55], stripe('#ff3a5a', '#ffffff', 0.32));
      add('torus', o.x, y + 2.4, z, [r * 0.6, r * 0.6, r * 0.6], '#ff3a5a', [0, Math.PI / 2, 0]);
      add('cyl', o.x, y + 0.08, z, [r, 0.16, r], '#ffe6ee');
      break;
    case 'mast':
      // a short stump of a mast: the swinging boom hangs off it (kept low so it never hides the deck)
      add('cyl', o.x, y + 1.7, z, [r * 0.8, 3.4, r * 0.8], stripe('#8a5530', '#7a4a28', 0.8));
      add('cyl', o.x, y + 0.2, z, [r, 0.4, r], '#5a3218');
      add('cyl', o.x, y + 1.35, z, [r * 0.95, 0.3, r * 0.95], '#ffcf5a');
      add('cyl', o.x, y + 3.5, z, [r, 0.3, r], '#6b3d22');
      add('box', o.x + 0.25, y + 4.1, z, [0.45, 0.32, 0.04], '#1e2b33');
      break;
    case 'crate':
    case 'console':
      if (o.kind === 'crate') {
        add('rbox', o.x, y + o.h / 2, z, [o.hx * 2, o.h, o.hs * 2], '#c98f4f', [0, o.rot || 0, 0]);
        add('box', o.x, y + o.h / 2, z, [o.hx * 2 - 0.02, o.h * 0.16, o.hs * 2 - 0.02], '#8a5a2b');
      } else {
        add('rbox', o.x, y + o.h / 2, z, [o.hx * 2, o.h, o.hs * 2], '#c8d2e0');
        add('box', o.x, y + o.h * 0.78, z + o.hs - 0.04, [o.hx * 1.6, o.h * 0.32, 0.06], '#2affd0');
        add('box', o.x, y + o.h - 0.02, z, [o.hx * 2, 0.06, o.hs * 2], '#5a6474');
      }
      break;
    case 'barrel':
      add('cyl', o.x, y + 0.6, z, [Math.min(o.hx, o.hs), 1.2, Math.min(o.hx, o.hs)], stripe('#a86a3a', '#6f4a2c', 0.3));
      break;
    case 'pine':
      add('cyl', o.x, y + 0.5, z, [0.22, 1, 0.22], '#7a4a2a');
      add('cone', o.x, y + 1.3, z, [r, 1.4, r], '#2f9a5a');
      add('cone', o.x, y + 2.1, z, [r * 0.75, 1.2, r * 0.75], '#38aa62');
      add('cone', o.x, y + 2.8, z, [r * 0.5, 1, r * 0.5], '#ffffff');
      break;
    case 'rock':
      add('lowball', o.x, y + 0.45, z, [r, 0.75, r * 0.9], '#9aa8b8');
      add('half', o.x, y + 0.7, z, [r * 0.7, 0.4, r * 0.6], '#ffffff');
      break;
    case 'tank':
      add('cyl', o.x, y + 1.1, z, [r, 2.2, r], stripe('#e8eef8', '#ff7a3a', 0.55));
      add('half', o.x, y + 2.2, z, [r, 0.5, r], '#c8d2e0');
      break;
  }
  return P;
}

// edge rail on every floor + bunting high on the side
function edges(map, f, P) {
  const y = f * H,
    depth = f === TOP ? TOPD : D,
    s0 = floorS(f);
  const post = RAIL + 0.1;
  for (const sx of [-1, 1]) {
    for (let s = 0.4; s <= depth - 0.3; s += 2.4) P('cyl', sx * post, y + 0.42, s0 + s, [0.09, 0.84, 0.09], map.rail);
    P('cyl', sx * post, y + 0.84, s0 + depth / 2, [0.07, depth - 0.6, 0.07], map.rail, [Math.PI / 2, 0, 0]);
    P('cyl', sx * post, y + 0.4, s0 + depth / 2, [0.05, depth - 0.6, 0.05], map.rail, [Math.PI / 2, 0, 0]);
  }
  if (f < TOP) {
    const fc = ['#ff5a7a', '#ffd34d', '#4aa8ff', '#5cd06a', '#b77bff', '#ff9a3c'];
    for (const sx of [-1, 1]) {
      const yy = y + 2.6;
      P('cyl', sx * 14.2, yy - 0.02, s0 + D / 2, [0.025, D, 0.025], '#ffffff', [Math.PI / 2, 0, 0]);
      for (let j = 0; j < 16; j++) P('cone4', sx * 14.2, yy - 0.32, s0 + 0.8 + j * ((D - 1.6) / 15), [0.32, 0.55, 0.06], fc[(j + f) % 6], [Math.PI, Math.PI / 4, 0]);
      for (const s of [0.3, D - 0.3]) P('cyl', sx * 14.2, y + 1.25, s0 + s, [0.07, 2.7, 0.07], '#f4f4f4');
    }
  }
}

// the top floor of every map: podium, finish arch posts, flags
function podium(map, P) {
  const y = TOP * H,
    s0 = floorS(TOP);
  for (const sx of [-1, 1]) {
    P('cyl', sx * 10.5, y + 3.6, s0 + 1.2, [0.35, 7.2, 0.35], stripe('#ffffff', map.rail, 0.6));
    P('ball', sx * 10.5, y + 7.3, s0 + 1.2, [0.5, 0.5, 0.5], '#ffd34d');
  }
  const pod = [
    [-3.1, 1.5, '#d6dbe6'],
    [0, 2.3, '#ffd34d'],
    [3.1, 1.0, '#e9a06a'],
  ];
  for (const [x, h, c] of pod) {
    P('rbox', x, y + h / 2, s0 + 10, [3, h, 2.6], c);
    P('box', x, y + h - 0.1, s0 + 10, [3.06, 0.2, 2.66], '#ffffff');
  }
  for (let j = 0; j < 7; j++) {
    const sx = j % 2 ? 1 : -1,
      s = s0 + 3 + j * 2;
    P('cyl', sx * 12.6, y + 1.5, s, [0.06, 3, 0.06], '#ffffff');
    P('box', sx * 12.6 + 0.55 * sx, y + 2.6, s, [1.1, 0.7, 0.04], COLORS_HEX[j % 8]);
  }
}

// ── per-map side decor (all of it beyond the rail, or under the floor) ──
function skyDecor(P, rnd) {
  const hazard = (x, y, z) => (Math.floor((x - z + 200) / 0.6) % 2 ? '#ffcf3a' : '#2c3140');
  // floor 0 — rooftop: parapet, AC units, vents, water tower, antenna, plants
  for (const sx of [-1, 1]) {
    P('rbox', sx * 13.6, 0.45, D / 2, [0.7, 0.9, D], '#d98e6e');
    P('box', sx * 13.6, 0.95, D / 2, [0.78, 0.14, D + 0.05], hazard);
    P('box', sx * 11.15, 0.03, D / 2, [0.16, 0.06, D], '#ffd23e');
  }
  P('box', 0, 0.05, 0.15, [28, 0.1, 0.3], hazard);
  for (let j = 0; j < 4; j++) {
    const sx = j % 2 ? 1 : -1,
      s = 4 + j * 4.2;
    P('rbox', sx * 12.7, 0.6, s, [1.4, 1.2, 1.4], '#c9d3dc');
    P('disc', sx * 12.7, 1.22, s, [0.5, 0.05, 0.5], '#6c7a88');
    P('cyl', sx * 12.8, 0.5, s + 2, [0.25, 1, 0.25], '#9aa8b4');
    P('half', sx * 12.8, 1.0, s + 2, [0.36, 0.3, 0.36], '#7d8b98');
  }
  for (const [dx, dz] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ])
    P('cyl', -12.7 + dx, 1.4, 17 + dz, [0.09, 2.8, 0.09], '#5b4a42');
  P('cyl', -12.7, 3.6, 17, [0.95, 1.8, 0.95], stripe('#c27a4e', '#a9633d', 0.45));
  P('cone', -12.7, 4.95, 17, [1.05, 0.9, 1.05], '#7f4b33');
  P('cyl', 12.8, 2.5, 18, [0.06, 5, 0.06], '#7d8b98');
  P('ball', 12.8, 5.05, 18, [0.18, 0.18, 0.18], '#ff4b4b');
  P('half', 12.9, 1.2, 14.5, [0.7, 0.35, 0.7], '#e8eef4', [0.9, 0.4, 0]);
  for (let j = 0; j < 5; j++) {
    const sx = j % 2 ? -1 : 1;
    P('taper', sx * 12.5, 0.3, 2 + j * 3.6, [0.38, 0.6, 0.38], '#c46a42');
    P('ball', sx * 12.5, 0.9, 2 + j * 3.6, [0.5, 0.45, 0.5], j % 3 ? '#5fbf4a' : '#77d05a');
  }
  // floor 1 — clouds: puffy rim (outside the rail) and puffs under the floor
  {
    const y = H;
    for (let s = 0.5; s < D; s += 1.3)
      for (const sx of [-1, 1]) {
        const k = 0.6 + rnd() * 0.5;
        P('ball', sx * (12.6 + k + rnd() * 0.4), y + 0.1, floorS(1) + s, [k, k * 0.75, k], rnd() < 0.5 ? '#ffffff' : '#eef5ff');
      }
    for (let j = 0; j < 14; j++) {
      const sx = j % 2 ? 1 : -1,
        k = 1.2 + rnd() * 1.4;
      P('ball', sx * (12 + rnd() * 3), y - 1.3 - k, floorS(1) + rnd() * D, [k * 1.4, k, k * 1.2], '#f4f9ff');
    }
    for (let j = 0; j < 6; j++) {
      const sx = j % 2 ? 1 : -1,
        s = floorS(1) + 3 + j * 3;
      P('cyl', sx * 12.9, y + 1.1, s, [0.07, 2.2, 0.07], '#ffffff');
      P('ball', sx * 12.9, y + 2.3, s, [0.28, 0.28, 0.28], ['#ffd34d', '#ff8fb5', '#8fd3ff'][j % 3]);
    }
  }
  // floor 2 — rainbow: candy posts, lollipops, gumdrops
  {
    const y = 2 * H,
      cols = ['#ff6b8a', '#ffb04a', '#ffe15a', '#6fd86a', '#55b8ff', '#8b7bff', '#d77bff'];
    for (let j = 0; j < 9; j++)
      for (const sx of [-1, 1]) {
        const s = floorS(2) + 0.8 + j * 2.4;
        P('cyl', sx * 12.4, y + 0.6, s, [0.16, 1.2, 0.16], stripe('#ffffff', '#ff5a7a', 0.25));
        P('ball', sx * 12.4, y + 1.28, s, [0.22, 0.22, 0.22], '#ffffff');
      }
    for (const sx of [-1, 1]) P('cyl', sx * 12.4, y + 1.05, floorS(2) + D / 2, [0.08, 0.08, D], '#fff2f6', [Math.PI / 2, 0, 0]);
    for (let j = 0; j < 6; j++) {
      const sx = j % 2 ? 1 : -1,
        s = floorS(2) + 2 + j * 3.2;
      P('cyl', sx * 13.3, y + 1.1, s, [0.07, 2.2, 0.07], '#ffffff');
      P('disc', sx * 13.3, y + 2.5, s, [0.75, 0.16, 0.75], (x, yy, z) => cols[Math.floor((Math.atan2(yy - y - 2.5, x - sx * 13.3) + 4) * 2) % 7], [Math.PI / 2, 0, 0]);
      P('half', -sx * 13.2, y, s + 1.4, [0.55, 0.6, 0.55], cols[j % 7]);
    }
  }
  // floor 3 — airship deck: crates, barrels, mast with flag; hull BELOW the deck
  {
    const y = 3 * H;
    for (let j = 0; j < 5; j++) {
      const sx = j % 2 ? 1 : -1,
        s = floorS(3) + 2 + j * 4;
      P('rbox', sx * 12.8, y + 0.5, s, [0.9, 1, 0.9], '#c98f4f', [0, j, 0]);
      P('box', sx * 12.8, y + 0.5, s, [0.94, 0.12, 0.94], '#8a5a2b', [0, j, 0]);
      P('cyl', -sx * 12.9, y + 0.55, s + 1.5, [0.45, 1.1, 0.45], stripe('#a86a3a', '#6f4a2c', 0.35));
    }
    P('cyl', 12.9, y + 4, floorS(3) + 10, [0.18, 8, 0.18], '#7a4a2a');
    P('box', 12.9 + 0.9, y + 7.2, floorS(3) + 10, [1.8, 1.1, 0.06], stripe('#ff5a5a', '#ffffff', 0.37));
    P('ball', 0, y - 3.5, floorS(3) + D / 2, [14.5, 3.2, D / 2 - 0.2], stripe('#7a4426', '#5e331d', 0.5));
    P('box', 0, y - 0.35, floorS(3) + D / 2, [28.4, 0.5, D - 0.4], '#ffcf5a');
  }
  // floor 4 — the moon under the podium
  P('ball', 0, 4 * H - 8.2, floorS(4) + TOPD / 2, [16, 8, TOPD / 2 - 0.5], (x, yy, z) => (Math.sin(x * 0.7) * Math.sin(z * 0.6) > 0.4 ? '#d8c682' : '#efe0a0'));
}
function candyDecor(P, rnd) {
  const cols = ['#ff5a8a', '#ffd34d', '#5cd0ff', '#7ae07a', '#c08aff'];
  for (let f = 0; f < TOP; f++) {
    const y = f * H,
      s0 = floorS(f);
    for (let j = 0; j < 6; j++) {
      const sx = j % 2 ? 1 : -1,
        s = s0 + 1.6 + j * 3.2;
      // cupcakes and gumdrops beyond the rail
      P('taper', sx * 13.1, y + 0.35, s, [0.6, 0.7, 0.6], stripe('#ffb0c8', '#ff8fb0', 0.14));
      P('half', sx * 13.1, y + 0.7, s, [0.62, 0.5, 0.62], j % 2 ? '#fff4f8' : '#ffd6e6');
      P('ball', sx * 13.1, y + 1.25, s, [0.14, 0.14, 0.14], '#ff2a4a');
      P('half', -sx * 13.3, y, s + 1.4, [0.5, 0.55, 0.5], cols[(j + f) % 5]);
      P('cyl', sx * 13.9, y + 1.3, s + 0.8, [0.08, 2.6, 0.08], '#ffffff');
      P('disc', sx * 13.9, y + 2.7, s + 0.8, [0.6, 0.14, 0.6], ring(cols[(j + f) % 5], '#ffffff', 3), [Math.PI / 2, 0, 0]);
    }
    // icing drip band under each floor slab
    if (f > 0) for (let j = 0; j < 10; j++) P('ball', -12 + j * 2.7, y - 2.3, s0 + rnd() * D, [0.6, 0.9, 0.6], '#fff0f6');
  }
  P('cyl', 0, TOP * H - 3.2, floorS(TOP) + TOPD / 2, [12, 3, TOPD / 2 - 0.5], stripe('#ff9ec4', '#fff1f6', 1));
}
function pirateDecor(P, rnd) {
  for (let f = 0; f < TOP; f++) {
    const y = f * H,
      s0 = floorS(f);
    for (let j = 0; j < 4; j++) {
      const sx = j % 2 ? 1 : -1,
        s = s0 + 3 + j * 4.2;
      P('cyl', sx * 12.7, y + 0.55, s, [0.28, 1.6, 0.28], '#2c3140', [0, 0, Math.PI / 2]);
      P('wheel', sx * 12.7, y + 0.3, s - 0.45, [0.25, 0.32, 0.32], '#6b3d22');
      P('wheel', sx * 12.7, y + 0.3, s + 0.45, [0.25, 0.32, 0.32], '#6b3d22');
      P('cyl', -sx * 13, y + 0.55, s + 1.6, [0.45, 1.1, 0.45], stripe('#a86a3a', '#6f4a2c', 0.35));
      P('torus', sx * 13.2, y + 0.08, s + 2.4, [0.5, 0.5, 0.5], '#e8d3a3', [Math.PI / 2, 0, 0]);
    }
    // hull under every deck, gold trim
    P('ball', 0, y - 3.6, s0 + D / 2, [14.6, 3.2, D / 2 - 0.2], stripe('#7a4426', '#5e331d', 0.5));
    if (f > 0) P('box', 0, y - 0.32, s0 + D / 2, [28.4, 0.4, D - 0.4], '#ffcf5a');
  }
  P('cyl', 0, TOP * H - 1.6, floorS(TOP) + TOPD / 2, [10, 1.4, TOPD / 2 - 0.5], '#6b3d22');
}
function iceDecor(P, rnd) {
  for (let f = 0; f < TOP; f++) {
    const y = f * H,
      s0 = floorS(f);
    for (let j = 0; j < 6; j++) {
      const sx = j % 2 ? 1 : -1,
        s = s0 + 1.5 + j * 3.3;
      P('cone', sx * 13.2, y + 1.1, s, [0.85, 1.6, 0.85], '#2f9a5a');
      P('cone', sx * 13.2, y + 2.0, s, [0.6, 1.2, 0.6], '#ffffff');
      P('half', -sx * 13.1, y, s + 1.4, [0.9, 0.45, 0.9], '#ffffff');
      P('cone4', -sx * 13.6, y + 0.7, s + 0.4, [0.3, 1.4, 0.3], '#a8e0ff', [0, 0, 0.2 * sx]);
    }
    if (f > 0) for (let j = 0; j < 9; j++) P('cone', -11 + j * 2.8, y - 2.6 - rnd() * 1.4, s0 + 1 + rnd() * (D - 2), [0.35, 2.4, 0.35], '#cfeeff', [Math.PI, 0, 0]);
  }
  P('cone', 0, TOP * H - 7.2, floorS(TOP) + TOPD / 2, [13, 7, TOPD / 2 - 0.5], '#e8f2ff');
}
function spaceDecor(P, rnd) {
  for (let f = 0; f < TOP; f++) {
    const y = f * H,
      s0 = floorS(f);
    for (let j = 0; j < 4; j++) {
      const sx = j % 2 ? 1 : -1,
        s = s0 + 3 + j * 4.2;
      P('box', sx * 13.6, y + 1.6, s, [1.8, 0.06, 2.4], (x, yy, z) => (Math.floor((x + 50) / 0.4) % 2 ? '#2a4a9a' : '#3a6ad0'), [0, 0, sx * 0.5]);
      P('cyl', sx * 12.9, y + 0.8, s, [0.08, 1.6, 0.08], '#c8d2e0');
      P('cyl', -sx * 13, y + 1.5, s + 2, [0.06, 3, 0.06], '#c8d2e0');
      P('ball', -sx * 13, y + 3.05, s + 2, [0.16, 0.16, 0.16], j % 2 ? '#ff4a6a' : '#2affd0');
    }
    P('cyl', 0, y - 1.6, s0 + D / 2, [11, 1.2, 8], '#5a6474');
  }
  P('ball', 0, TOP * H - 8.2, floorS(TOP) + TOPD / 2, [15, 8, TOPD / 2 - 0.5], (x, yy, z) => (Math.sin(x * 0.6) * Math.sin(z * 0.5) > 0.3 ? '#c0683a' : '#e88a5a'));
}
const BY = { sky: skyDecor, candy: candyDecor, pirate: pirateDecor, ice: iceDecor, space: spaceDecor };

// all static parts of a map: { side: [...], obstacles: [[...] per floor] }
export function buildDecor(map) {
  const side = [];
  const P = (g, x, y, s, sc, col, r) => side.push([g, [x, y, -s], sc, col, r || [0, 0, 0]]);
  const rnd = rng(12345 + map.id.length * 77);
  BY[map.id](P, rnd);
  for (let f = 0; f <= TOP; f++) edges(map, f, P);
  podium(map, P);
  const obstacles = [0, 1, 2, 3, 4].map((f) => collidersFor(map, f).flatMap((o) => obstacleParts(o, f)));
  return { side, obstacles };
}
