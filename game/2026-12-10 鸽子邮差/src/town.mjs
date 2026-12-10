// 鸽子邮差 — builds the town's merged geometry from world.mjs: houses (walls, string courses,
// tiled gable roofs, framed windows with sills and shutters, doors, chimneys, balconies),
// the decorations each street gets when it comes alive, and the landmarks.
// Parts carry a tag in the `flap` attribute: street index + 1 (for the alive tint), +100 = glows.
import * as T from 'three';
import { merge, rod, eyes, personParts, G } from './models.mjs';
import { HOUSES, STREETS, SLOTS, PILES, CLOCK, LIGHTHOUSE, PIER, CANAL, FH, windowsOf, doorOf, groundH, isWater, ISLAND, BOUNDS, LINES, WINDMILLS, HOT_SPRING, SHIP, rng } from './world.mjs';

const GLOW = 100;
// a triangular prism: cross-section (-0.5,0) (0.5,0) (0,1) in x-y, extruded along z
G.prism = (() => {
  const s = new T.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
})();
const shade = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
const mixc = (a, b, k) => '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString();

// put a box-ish part on a house front: u along the street, y up, `out` in front of the wall
function facadeFn(H, back = false) {
  const st = STREETS[H.st];
  const nx = back ? -H.nx : H.nx,
    nz = back ? -H.nz : H.nz;
  const half = st.hz ? H.sz / 2 : H.sx / 2;
  return (geo, u, y, out, wA, h, d, col, tag = 0, rot = 0) => {
    const x = H.cx + nx * (half + out) + (st.hz ? u : 0),
      z = H.cz + nz * (half + out) + (st.hz ? 0 : u);
    const sc = st.hz ? [wA, h, d] : [d, h, wA];
    const r = st.hz ? [rot * (nz || 1), 0, 0] : [0, 0, -rot * (nx || 1)];
    return [geo, [x, y, z], sc, col, r, tag];
  };
}
export function houseParts(H) {
  const P = [];
  const tag = H.st + 1;
  const F = facadeFn(H),
    B = facadeFn(H, true);
  const top = H.base + H.h;
  const stone = shade(H.col, 0.78);
  // walls: a darker plinth, then the plaster
  P.push(['rbox2', [H.cx, H.base + H.h / 2, H.cz], [H.sx, H.h, H.sz], (x, y) => (y < H.base + 1.3 ? stone : H.col), [0, 0, 0], tag]);
  for (let f = 1; f < H.floors; f++) P.push(['box', [H.cx, H.base + f * FH + 0.35, H.cz], [H.sx + 0.16, 0.2, H.sz + 0.16], H.trim, [0, 0, 0], tag]);
  P.push(['box', [H.cx, top - 0.1, H.cz], [H.sx + 0.3, 0.3, H.sz + 0.3], H.trim, [0, 0, 0], tag]);
  // gable roof: infill, two tiled planks, ridge cap
  const across = H.ridgeX ? H.sx : H.sz,
    along = H.ridgeX ? H.sz : H.sx;
  const half = across / 2 + 0.55;
  const a = Math.atan2(H.roof, half),
    pw = Math.hypot(half, H.roof) + 0.15;
  const rc = H.roofCol,
    rd = shade(H.roofCol, 0.82);
  const tiles = (x, y) => (Math.floor((y - top) * 3.4) % 2 ? rc : rd);
  P.push([G.prism, [H.cx, top, H.cz], [across, H.roof, along], H.col, [0, H.ridgeX ? 0 : Math.PI / 2, 0], tag]);
  if (H.ridgeX) {
    P.push([G.plank, [H.cx - half / 2, top + H.roof / 2 + 0.1, H.cz], [pw, 0.26, along + 0.9], tiles, [0, 0, a], tag]);
    P.push([G.plank, [H.cx + half / 2, top + H.roof / 2 + 0.1, H.cz], [pw, 0.26, along + 0.9], tiles, [0, 0, -a], tag]);
    P.push(['cyl', [H.cx, top + H.roof + 0.15, H.cz], [0.2, along + 1, 0.2], shade(rc, 0.7), [Math.PI / 2, 0, 0], tag]);
  } else {
    P.push([G.plankZ, [H.cx, top + H.roof / 2 + 0.1, H.cz - half / 2], [along + 0.9, 0.26, pw], tiles, [-a, 0, 0], tag]);
    P.push([G.plankZ, [H.cx, top + H.roof / 2 + 0.1, H.cz + half / 2], [along + 0.9, 0.26, pw], tiles, [a, 0, 0], tag]);
    P.push(['cyl', [H.cx, top + H.roof + 0.15, H.cz], [0.2, along + 1, 0.2], shade(rc, 0.7), [0, 0, Math.PI / 2], tag]);
  }
  if (H.chimney) {
    const off = (H.seed - 0.5) * along * 0.6;
    const cx = H.cx + (H.ridgeX ? -half * 0.35 : off),
      cz = H.cz + (H.ridgeX ? off : -half * 0.35);
    P.push(['box', [cx, top + H.roof * 0.75, cz], [0.95, H.roof + 1.2, 0.95], (x, y) => (Math.floor(y * 2.5) % 2 ? '#c8705a' : '#b8604a'), [0, 0, 0], tag]);
    P.push(['box', [cx, top + H.roof * 1.25 + 0.65, cz], [1.25, 0.25, 1.25], '#8a8a96', [0, 0, 0], tag]);
  }
  // front: windows on every floor, the door, a balcony on some (details: no ink outline needed)
  P.detailFrom = P.length;
  const slotWins = new Set((H.slots || []).map((id) => SLOTS[id].f * 10 + SLOTS[id].c));
  const du = doorOf(H);
  const door = ['#8a5a3a', '#3a68b8', '#4f9a5a', '#c84a3a', '#5a4a8a'][Math.floor(H.seed * 5)];
  P.push(F('box', du, H.base + 1.4, 0.06, 1.75, 2.75, 0.16, H.trim, tag));
  P.push(F('box', du, H.base + 1.3, 0.12, 1.3, 2.45, 0.12, door, tag));
  P.push(F('ball', du + 0.4, H.base + 1.3, 0.22, 0.08, 0.08, 0.08, '#ffd23f', tag));
  P.push(F('box', du, H.base + 0.2, 0.45, 2.1, 0.3, 0.9, '#c8beb2', tag));
  P.push(F('ball', du + 1.2, H.base + 2.6, 0.3, 0.16, 0.22, 0.16, '#fff3b0', GLOW + tag));
  for (const w of windowsOf(H)) {
    const wy = H.base + w.f * FH + 1.9;
    const isSlot = slotWins.has(w.f * 10 + w.c);
    P.push(F('box', w.u, wy, 0.05, 1.45, 1.85, 0.14, H.trim, tag));
    P.push(F('box', w.u, wy + 0.02, 0.1, 1.12, 1.48, 0.06, isSlot ? '#2e4668' : '#4a6e9a', GLOW + tag));
    P.push(F('box', w.u, wy + 0.02, 0.15, 0.08, 1.48, 0.04, H.trim, tag));
    P.push(F('box', w.u, wy + 0.2, 0.15, 1.12, 0.08, 0.04, H.trim, tag));
    P.push(F('box', w.u, wy - 0.98, 0.22, 1.75, 0.16, 0.5, H.trim, tag));
    if (!isSlot && (w.f > 0 || w.c !== 0) && Math.sin(H.seed * 50 + w.f * 3 + w.c) > -0.3) {
      P.push(F('box', w.u - 0.95, wy, 0.1, 0.42, 1.7, 0.08, (x, y) => (Math.floor(y * 5) % 2 ? H.shutter : shade(H.shutter, 0.86)), tag));
      P.push(F('box', w.u + 0.95, wy, 0.1, 0.42, 1.7, 0.08, (x, y) => (Math.floor(y * 5) % 2 ? H.shutter : shade(H.shutter, 0.86)), tag));
    }
    if (!isSlot && w.f > 0 && Math.sin(H.seed * 31 + w.f * 7 + w.c * 2) > 0.35) {
      P.push(F('box', w.u, wy - 0.78, 0.42, 1.3, 0.34, 0.36, '#9a6a44', tag));
      for (let i = 0; i < 3; i++) P.push(F('box', w.u - 0.4 + i * 0.4, wy - 0.5, 0.42, 0.24, 0.24, 0.24, ['#ff6a8a', '#ffd23f', '#ffffff', '#b88ae8'][(i + w.f) % 4], tag, 0.6));
    }
    // backs get plain windows
    if (w.f > 0 || w.c !== 0) {
      P.push(B('box', w.u, wy, 0.05, 1.3, 1.7, 0.12, H.trim, tag));
      P.push(B('box', w.u, wy + 0.02, 0.09, 1.0, 1.35, 0.05, '#4a6e9a', GLOW + tag));
    }
  }
  if (H.balcony && !slotWins.has(10 + (H.w >= 9.5 ? 1 : 0)) && H.floors > 2) {
    const u = windowsOf(H).find((w) => w.f === 1)?.u ?? 0;
    const y = H.base + FH + 0.25;
    P.push(F('box', u, y, 0.6, 2.4, 0.18, 1.2, H.trim, tag));
    P.push(F('box', u, y + 0.85, 1.15, 2.4, 0.1, 0.08, '#3a4050', tag));
    for (let i = 0; i < 6; i++) P.push(F('box', u - 1.1 + i * 0.44, y + 0.45, 1.15, 0.06, 0.8, 0.06, '#3a4050', tag));
    P.push(F('lowball', u - 0.8, y + 0.45, 0.9, 0.3, 0.35, 0.3, '#5cbf5a', tag));
  }
  return P;
}

// ── what a street grows when it comes alive ──
export function decorParts(st) {
  const P = [];
  const R = rng(900 + st.id);
  const hs = st.houses.map((i) => HOUSES[i]);
  const awn = [['#ff6a5a', '#ffffff'], ['#3a9ad8', '#ffffff'], ['#4fb86a', '#fff4d8'], ['#ffb02e', '#ffffff'], ['#b06ad8', '#ffffff']];
  for (const H of hs) {
    const F = facadeFn(H);
    const [c1, c2] = awn[Math.floor(R() * awn.length)];
    // an awning over the shop front
    P.push(F(st.hz ? G.plank : G.plankZ, 0, H.base + 3.05, 0.75, Math.min(H.w - 1, 7), 0.12, 1.5, (x, y, z) => (Math.floor((st.hz ? x : z) * 1.4) % 2 ? c1 : c2), 0, 0.35));
    P.push(F('box', 0, H.base + 2.78, 1.45, Math.min(H.w - 1, 7), 0.32, 0.06, c1, 0));
    // flower boxes under every upper window
    for (const w of windowsOf(H)) {
      if (w.f === 0) continue;
      const wy = H.base + w.f * FH + 1.9;
      P.push(F('box', w.u, wy - 0.8, 0.42, 1.2, 0.3, 0.34, '#9a6a44', 0));
      for (let i = 0; i < 3; i++) P.push(F('box', w.u - 0.38 + i * 0.38, wy - 0.55, 0.42, 0.26, 0.26, 0.26, ['#ff6a8a', '#ffd23f', '#ff9a3d', '#b88ae8', '#ffffff'][Math.floor(R() * 5)], 0, 0.6));
      P.push(F('box', w.u, wy - 0.64, 0.45, 1.1, 0.12, 0.22, '#5cbf5a', 0));
    }
    // a flag on some roofs
    if (R() < 0.35) {
      const y = H.base + H.h + H.roof;
      P.push(['cyl', [H.cx, y + 1.2, H.cz], [0.06, 2.6, 0.06], '#e8e0d0', [0, 0, 0], 0]);
      P.push(['box', [H.cx + 0.55, y + 2.1, H.cz], [1.1, 0.7, 0.04], ['#ff5a5a', '#ffd23f', '#3a9ad8', '#4fb86a'][Math.floor(R() * 4)], [0, R() * 3, 0], 0]);
    }
  }
  // bunting across the street, lamps along it
  const L = st.hz ? Math.abs(st.b[0] - st.a[0]) : Math.abs(st.b[1] - st.a[1]);
  const at = (u, off, y) => (st.hz ? [Math.min(st.a[0], st.b[0]) + u, y, st.a[1] + off] : [st.a[0] + off, y, Math.min(st.a[1], st.b[1]) + u]);
  const cols = ['#ff5a5a', '#ffd23f', '#3a9ad8', '#4fb86a', '#ff9ac8', '#ffffff'];
  for (let u = 8; u < L - 4; u += 13) {
    const g = groundH(...at(u, 0, 0).filter((_, i) => i !== 1));
    const y = g + 7 + R() * 2;
    const w = st.w + 0.6;
    const N = 9;
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const off = -w + 2 * w * k;
      const yy = y - Math.sin(k * Math.PI) * 1.2;
      if (i < N) {
        const p = at(u, off + w / N, yy - 0.42);
        P.push(['cone4', p, [0.36, 0.7, 0.05], cols[i % cols.length], st.hz ? [Math.PI, Math.PI / 4, 0] : [Math.PI, Math.PI / 4 + Math.PI / 2, 0], 0]);
      }
      if (i < N) P.push(rod(at(u, off, yy), at(u, off + (2 * w) / N, y - Math.sin(((i + 1) / N) * Math.PI) * 1.2), 0.025, '#f4f0e8').concat([0]));
    }
  }
  if (st.kind !== 'canal')
    for (let u = 4; u < L - 2; u += 15)
      for (const sd of [-1, 1]) {
        if (st.kind === 'quay' && sd > 0) continue;
        const p = at(u + (sd > 0 ? 7 : 0), sd * (st.w - 0.8), 0);
        const g = groundH(p[0], p[2]);
        P.push(['cyl', [p[0], g + 1.7, p[2]], [0.1, 3.4, 0.1], '#2f3a48', [0, 0, 0], 0]);
        P.push(['cyl', [p[0], g + 0.15, p[2]], [0.25, 0.3, 0.25], '#2f3a48', [0, 0, 0], 0]);
        P.push(['ball', [p[0], g + 3.6, p[2]], [0.32, 0.4, 0.32], '#fff3b0', [0, 0, 0], GLOW]);
        P.push(['cone4', [p[0], g + 4.1, p[2]], [0.36, 0.3, 0.36], '#2f3a48', [0, Math.PI / 4, 0], 0]);
      }
  // a street musician near the middle, two neighbours on the rooftops feeding pigeons, a café table
  const mid = at(L / 2, (st.kind === 'quay' ? -1 : 1) * (st.w - 1.6), 0);
  const gm = groundH(mid[0], mid[2]);
  const low = (ps) => ps.map((p) => (p[0] === 'hball' ? ['ball', ...p.slice(1)] : p));
  const mus = low(personParts(st.id + 2, 'music'));
  const face = st.hz ? (st.kind === 'quay' ? 0 : Math.PI) : -Math.PI / 2;
  for (const p of mus) P.push(place(p, mid[0], gm + 0.5, mid[2], face));
  P.push(['cyl', [mid[0] + 1, gm + 0.1, mid[2]], [0.3, 0.2, 0.3], '#3a3a44', [0, 0, 0], 0]);
  const tops = hs.slice().sort((a, b) => b.h - a.h).slice(0, 2);
  tops.forEach((H, i) => {
    const y = H.base + H.h + H.roof - 0.3;
    for (const p of low(personParts(st.id * 3 + i, 'sit'))) P.push(place(p, H.cx, y, H.cz, Math.atan2(H.nx, H.nz)));
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i;
      const px = H.cx + Math.cos(a) * 1.3,
        pz = H.cz + Math.sin(a) * 1.3;
      P.push(['lowball', [px, y + 0.2, pz], [0.22, 0.2, 0.3], '#9aa8c4', [0, a, 0], 0], ['lowball', [px + Math.sin(a) * 0.2, y + 0.38, pz + Math.cos(a) * 0.2], [0.12, 0.12, 0.12], '#a8b4cc', [0, a, 0], 0]);
    }
  });
  if (st.kind !== 'canal') {
    const c = at(L * 0.25, (st.kind === 'quay' ? -1 : 1) * (st.w - 1.8), 0);
    const g = groundH(c[0], c[2]);
    P.push(['cyl', [c[0], g + 0.5, c[2]], [0.55, 0.08, 0.55], '#ffffff', [0, 0, 0], 0]);
    P.push(['cyl', [c[0], g + 0.25, c[2]], [0.07, 0.5, 0.07], '#3a3a44', [0, 0, 0], 0]);
    P.push(['cyl', [c[0], g + 1.4, c[2]], [0.05, 2.6, 0.05], '#e8e0d0', [0, 0, 0], 0]);
    P.push(['cone24', [c[0], g + 2.6, c[2]], [1.7, 0.7, 1.7], (x, y, z) => (Math.floor(Math.atan2(z - c[2], x - c[0]) * 2.5 + 8) % 2 ? '#ff6a5a' : '#fff4e0'), [0, 0, 0], 0]);
    for (const k of [-1, 1]) P.push(['rbox', [c[0] + k * 0.95, g + 0.3, c[2]], [0.45, 0.6, 0.45], '#3a9ad8', [0, 0, 0], 0]);
  }
  return P;
}
// move a part (built around the origin, +z forward) to (x, y, z) turned by yaw
function place(p, x, y, z, yaw) {
  const [g, pos, sc, col, r = [0, 0, 0], tag = 0] = p;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [g, [x + pos[0] * c + pos[2] * s, y + pos[1], z - pos[0] * s + pos[2] * c], sc, col, [r[0], r[1] + yaw, r[2]], tag];
}

// ── landmarks ──
export function officeParts() {
  const P = [];
  const brick = (x, y) => (Math.floor(y * 2.6) % 2 ? '#d8644a' : '#c85a42');
  P.push(['rbox', [0, 5, -1], [18, 10.4, 14], brick]);
  P.push(['box', [0, 10.3, -1], [18.6, 0.6, 14.6], '#fff4e0']);
  P.push(['box', [0, 10.9, -8.1], [18.6, 1.2, 0.4], '#fff4e0'], ['box', [0, 10.9, 6.1], [18.6, 1.2, 0.4], '#fff4e0'], ['box', [-9.1, 10.9, -1], [0.4, 1.2, 14.6], '#fff4e0'], ['box', [9.1, 10.9, -1], [0.4, 1.2, 14.6], '#fff4e0']);
  // the big round sign with an envelope
  P.push(['disc', [0, 7.6, -8.25], [2.3, 0.25, 2.3], '#ffd23f', [Math.PI / 2, 0, 0]], ['torus', [0, 7.6, -8.35], [2.3, 2.3, 0.6], '#ffffff', [0, 0, 0]]);
  P.push(['box', [0, 7.6, -8.45], [2.4, 1.6, 0.1], '#ffffff'], ['box', [-0.55, 7.9, -8.52], [1.4, 0.12, 0.05], '#e8483f', [0, 0, -0.55]], ['box', [0.55, 7.9, -8.52], [1.4, 0.12, 0.05], '#e8483f', [0, 0, 0.55]]);
  // arched doors and windows
  for (const x of [-6, 6]) {
    P.push(['box', [x, 2.0, -8.1], [3, 4, 0.3], '#fff4e0'], ['box', [x, 2.0, -8.2], [2.3, 3.4, 0.2], '#3a68b8', [0, 0, 0], GLOW]);
    P.push(['box', [x, 6.6, -8.1], [2.6, 2.4, 0.3], '#fff4e0'], ['box', [x, 6.6, -8.2], [2, 1.9, 0.2], '#4a6e9a', [0, 0, 0], GLOW]);
  }
  P.push(['box', [0, 1.7, -8.1], [3.2, 3.4, 0.3], '#fff4e0'], ['box', [0, 1.6, -8.25], [2.5, 3.1, 0.2], '#4a6a3a']);
  P.push(['box', [0, 0.15, -9.2], [6, 0.3, 2.4], '#c8beb2']);
  // a red post box by the door
  P.push(['rbox', [3.2, 0.9, -9.2], [0.9, 1.8, 0.9], '#e8483f'], ['half', [3.2, 1.8, -9.2], [0.45, 0.3, 0.45], '#e8483f'], ['box', [3.2, 1.3, -9.66], [0.5, 0.08, 0.04], '#2a2a36']);
  // the letter pile and mail sacks on the roof, a flag
  for (let i = 0; i < 22; i++) {
    const a = i * 2.39,
      r = 0.4 + (i % 5) * 0.35;
    P.push(['box', [Math.cos(a) * r, 10.75 + Math.floor(i / 6) * 0.12, -3.5 + Math.sin(a) * r * 0.7], [0.56, 0.07, 0.38], i % 4 ? '#fff6e2' : '#ffe0a8', [0, a, 0]]);
  }
  P.push(['ball', [-2.8, 10.95, -2.4], [0.55, 0.5, 0.5], '#c8a070'], ['ball', [2.8, 10.95, -2.6], [0.5, 0.45, 0.45], '#c8a070'], ['torus', [-2.8, 11.4, -2.4], [0.2, 0.2, 0.4], '#8a6a40', [Math.PI / 2, 0, 0]]);
  P.push(['cyl', [7.5, 13.5, 4], [0.1, 5, 0.1], '#e8e0d0'], ['box', [8.3, 15.3, 4], [1.6, 1, 0.05], '#ffd23f']);
  return P;
}
export function kioskParts(p) {
  const g = p.y - 1.6 - 7.2;
  return [
    ['cyl16', [p.x, g + 3.6, p.z], [2.5, 7.2, 2.5], (x, y) => (y > g + 5.9 ? '#fff4e0' : Math.floor(Math.atan2(0, 1) + y * 1.5) % 2 ? '#3a9a6a' : '#2f8a5c')],
    ['cyl16', [p.x, g + 7.3, p.z], [3.1, 0.4, 3.1], '#fff4e0'],
    ['cone24', [p.x, g + 8.6, p.z], [3.3, 2.4, 3.3], (x, y, z) => (Math.floor(Math.atan2(z - p.z, x - p.x) * 3 + 10) % 2 ? '#e8483f' : '#ffffff')],
    ['ball', [p.x, g + 10, p.z], [0.3, 0.3, 0.3], '#ffd23f'],
    ...[0, 1, 2, 3].flatMap((i) => {
      const a = i * (Math.PI / 2);
      return [
        ['disc', [p.x + Math.sin(a) * 2.55, g + 4.8, p.z + Math.cos(a) * 2.55], [0.9, 0.12, 0.9], '#ffd23f', [Math.PI / 2, a, 0]],
        ['box', [p.x + Math.sin(a) * 2.68, g + 4.8, p.z + Math.cos(a) * 2.68], [0.95, 0.65, 0.06], '#ffffff', [0, a, 0]],
        ['box', [p.x + Math.sin(a) * 2.6, g + 1.4, p.z + Math.cos(a) * 2.6], [1.1, 2.4, 0.08], '#4a6a3a', [0, a, 0]],
      ];
    }),
    ...Array.from({ length: 12 }, (_, i) => ['box', [p.x + Math.cos(i * 2.4) * (0.3 + (i % 3) * 0.5), g + 7.6 + Math.floor(i / 5) * 0.1, p.z + Math.sin(i * 2.4) * (0.3 + (i % 3) * 0.5)], [0.56, 0.07, 0.38], '#fff6e2', [0, i * 2.4, 0]]),
  ];
}
export function clockParts() {
  const g = CLOCK.base,
    h = CLOCK.h;
  const P = [['rbox', [CLOCK.x, g + h / 2, CLOCK.z], [10, h, 10], (x, y) => (Math.floor(y / 4) % 2 ? '#f4e8d4' : '#e8d8c0')]];
  for (let k = 1; k < 5; k++) P.push(['box', [CLOCK.x, g + k * 9, CLOCK.z], [10.5, 0.6, 10.5], '#c8a878']);
  P.push(['box', [CLOCK.x, g + h + 0.5, CLOCK.z], [11.4, 1, 11.4], '#c8a878']);
  P.push(['cone4', [CLOCK.x, g + h + 5.5, CLOCK.z], [8.2, 9, 8.2], (x, y) => (Math.floor(y * 1.5) % 2 ? '#4a7a9a' : '#3a6a8a'), [0, Math.PI / 4, 0]]);
  P.push(['ball', [CLOCK.x, g + h + 10.3, CLOCK.z], [0.6, 0.6, 0.6], '#ffd23f']);
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    const fx = CLOCK.x + Math.sin(a) * 5.15,
      fz = CLOCK.z + Math.cos(a) * 5.15;
    P.push(['disc', [fx, g + h - 6, fz], [3.2, 0.3, 3.2], '#fffaf0', [Math.PI / 2, a, 0], GLOW]);
    P.push(['torus', [fx + Math.sin(a) * 0.1, g + h - 6, fz + Math.cos(a) * 0.1], [3.2, 3.2, 0.8], '#c8a050', [0, a, 0]]);
    for (let k = 0; k < 12; k++) {
      const q = (k / 12) * Math.PI * 2;
      P.push(['box', [fx + Math.sin(a) * 0.2 + Math.cos(a) * Math.sin(q) * 2.6, g + h - 6 + Math.cos(q) * 2.6, fz + Math.cos(a) * 0.2 - Math.sin(a) * Math.sin(q) * 2.6], [0.2, 0.45, 0.1], '#3a3a44', [0, a, -q]]);
    }
    // arched belfry openings
    P.push(['box', [CLOCK.x + Math.sin(a) * 5.05, g + h - 15, CLOCK.z + Math.cos(a) * 5.05], [2.6, 4.2, 0.3], '#5a4a40', [0, a, 0]]);
  }
  return P;
}
export function lighthouseParts() {
  const { x, z, h } = LIGHTHOUSE;
  return [
    ['lowball', [x, 0, z], [10, 3, 9], '#8a8a96'],
    ['taper', [x, 1.2 + h / 2, z], [3.6, h, 3.6], (xx, y) => (Math.floor(y / 4.5) % 2 ? '#e8483f' : '#ffffff')],
    ['cyl16', [x, 1.2 + h + 0.4, z], [3.4, 0.8, 3.4], '#2f3a48'],
    ['cyl16', [x, 1.2 + h + 2, z], [2.2, 2.6, 2.2], '#fff3b0', [0, 0, 0], GLOW],
    ['cone24', [x, 1.2 + h + 4.4, z], [2.8, 2.4, 2.8], '#e8483f'],
    ['ball', [x, 1.2 + h + 5.8, z], [0.4, 0.4, 0.4], '#ffd23f'],
    ['torus', [x, 1.2 + h + 0.9, z], [3.2, 3.2, 0.5], '#2f3a48', [Math.PI / 2, 0, 0]],
  ];
}
// bridges, quay walls, boats, stalls, fountain, pier
export function propParts() {
  const P = [];
  // canal walls and two arched bridges
  for (const sx of [CANAL.x0, CANAL.x1]) P.push(['box', [sx, -1, (CANAL.z0 + CANAL.z1) / 2], [0.8, 2.6, CANAL.z1 - CANAL.z0], (x, y, z) => (Math.floor(z * 0.5) % 2 ? '#c8b8a0' : '#b8a890')]);
  for (const z of [-48, -6]) {
    P.push(['box', [130, 0.9, z], [17, 0.5, 8], '#d8c8b0'], ['box', [130, 0.1, z], [9, 1.8, 7.6], '#c8b8a0']);
    for (const sz of [-1, 1]) {
      P.push(['box', [130, 1.6, z + sz * 3.8], [17, 0.9, 0.4], '#fff4e0']);
      for (let i = 0; i < 7; i++) P.push(['cyl', [122.5 + i * 2.5, 1.9, z + sz * 3.8], [0.12, 1.3, 0.12], '#fff4e0']);
    }
  }
  // boats on the canal and in the harbour
  const boat = (x, z, ry, c, s = 1) => {
    const p = [
      ['hball', [0, 0, 0], [1.4, 0.8, 3.4], c, [Math.PI, 0, 0]],
      ['box', [0, 0.05, 0], [2.4, 0.15, 5.6], '#c89a68'],
      ['cyl', [0, 1.6, 0.4], [0.08, 3.2, 0.08], '#8a5a3a'],
      ['cone4', [0, 1.8, 0.95], [0.08, 2.4, 1.2], '#fff8ec', [0, Math.PI / 2, 0]],
    ];
    for (const q of p) P.push(place([q[0], q[1].map((v) => v * s), q[2].map((v) => v * s), q[3], q[4] || [0, 0, 0], 0], x, WATER, z, ry));
  };
  const WATER = -0.4;
  boat(130, 40, 0.1, '#3a9ad8');
  boat(131, -80, -0.1, '#e8483f', 0.9);
  boat(129, -26, 0.05, '#ffd23f', 0.8);
  boat(-140, 114, 0.8, '#ffffff', 1.4);
  boat(-190, 108, -0.4, '#4fb86a', 1.2);
  boat(-110, 118, 1.6, '#e8483f', 1.3);
  // quay edge in the harbour, the pier
  P.push(['box', [-150, -1.2, 100.5], [136, 3, 1.6], (x) => (Math.floor(x * 0.4) % 2 ? '#c8b8a0' : '#b8a890')]);
  P.push(['box', [(PIER.x0 + PIER.x1) / 2, 0.3, (PIER.z0 + PIER.z1) / 2], [PIER.x1 - PIER.x0, 0.6, PIER.z1 - PIER.z0], (x, y, z) => (Math.floor(z * 1.3) % 2 ? '#b8865a' : '#a8784e')]);
  for (let z = PIER.z0 + 2; z < PIER.z1; z += 5) for (const x of [PIER.x0 + 0.4, PIER.x1 - 0.4]) P.push(['cyl', [x, -0.8, z], [0.35, 3.2, 0.35], '#7a5a3a']);
  // fountain in the post office square
  P.push(['cyl16', [0, 0.45, 18], [4.2, 0.9, 4.2], '#e8dcc8'], ['cyl16', [0, 0.85, 18], [3.6, 0.2, 3.6], '#5cc6f0'], ['cyl', [0, 1.8, 18], [0.5, 2.4, 0.5], '#e8dcc8'], ['cyl16', [0, 3, 18], [1.6, 0.3, 1.6], '#e8dcc8'], ['ball', [0, 3.5, 18], [0.5, 0.7, 0.5], '#9fe6ff']);
  // market stalls on 集市街
  for (let i = 0; i < 6; i++) {
    const x = 80 + i * 20 + (i > 2 ? 16 : 0),
      z = -48 + (i % 2 ? 3.2 : -3.2);
    const c = ['#ff6a5a', '#3a9ad8', '#4fb86a', '#ffb02e', '#b06ad8', '#ff9ac8'][i];
    P.push(['box', [x, 0.9, z], [3.2, 1.8, 1.6], '#c89a68']);
    P.push([G.plank, [x, 2.9, z], [3.8, 0.12, 2.2], (xx) => (Math.floor(xx * 1.6) % 2 ? c : '#ffffff'), [0.25 * (i % 2 ? 1 : -1), 0, 0]]);
    for (const k of [-1, 1]) P.push(['cyl', [x + k * 1.6, 1.4, z], [0.08, 2.8, 0.08], '#8a5a3a']);
    for (let j = 0; j < 5; j++) P.push(['lowball', [x - 1.2 + j * 0.6, 1.95, z], [0.28, 0.24, 0.28], ['#ff5a5a', '#ffd23f', '#9ad04a', '#ff9a3d', '#b88ae8'][(j + i) % 5]]);
  }
  return P;
}
// thin line obstacles: laundry with clothes, wires, tram cables with poles, fishing nets with floats
export function lineParts() {
  const P = [];
  const clothes = ['#ff7a6a', '#5aa0e8', '#ffd23f', '#ffffff', '#7ad08a', '#ff9ac8', '#b88ae8'];
  for (const L of LINES) {
    const col = L.kind === 'wire' || L.kind === 'tram' ? '#2a2e38' : L.kind === 'net' ? '#8a6a44' : '#f4f0e8';
    const r = L.kind === 'tram' ? 0.07 : L.kind === 'net' ? 0.08 : 0.05;
    for (let i = 0; i < L.pts.length - 1; i++) {
      const a = L.pts[i],
        b = L.pts[i + 1];
      P.push(rod([a.x, a.y, a.z], [b.x, b.y, b.z], r, col));
    }
    const dir = Math.atan2(L.pts.at(-1).x - L.pts[0].x, L.pts.at(-1).z - L.pts[0].z);
    if (L.kind === 'laundry') {
      for (let i = 1; i < L.pts.length - 1; i++) {
        const p = L.pts[i];
        const c = clothes[(L.id * 3 + i) % clothes.length];
        const kind = (L.id + i) % 3;
        if (kind === 0) P.push(['box', [p.x, p.y - 0.65, p.z], [1.1, 1.2, 0.08], c, [0, dir + Math.PI / 2, 0]], ['box', [p.x, p.y - 0.25, p.z], [1.6, 0.35, 0.08], c, [0, dir + Math.PI / 2, 0]]);
        else if (kind === 1) P.push(['box', [p.x, p.y - 0.45, p.z], [0.3, 0.8, 0.08], c, [0, dir + Math.PI / 2, 0]], ['box', [p.x + Math.sin(dir) * 0.45, p.y - 0.45, p.z + Math.cos(dir) * 0.45], [0.3, 0.8, 0.08], c, [0, dir + Math.PI / 2, 0]]);
        else P.push(['box', [p.x, p.y - 0.8, p.z], [1.0, 1.5, 0.08], (x, y) => (Math.floor(y * 5) % 2 ? c : '#ffffff'), [0, dir + Math.PI / 2, 0]]);
        P.push(['box', [p.x, p.y + 0.02, p.z], [0.08, 0.2, 0.08], '#ffd23f']);
      }
    } else if (L.kind === 'net') {
      for (let i = 1; i < L.pts.length - 1; i++) {
        const p = L.pts[i];
        P.push(['ball', [p.x, p.y - 0.1, p.z], [0.28, 0.28, 0.28], i % 2 ? '#ff7a3a' : '#ffffff']);
        P.push(['box', [p.x, p.y - 0.8, p.z], [0.05, 1.4, 1.6], '#a88a5a', [0, dir + Math.PI / 2, 0]]);
      }
    } else if (L.kind === 'tram') {
      for (const p of [L.pts[0], L.pts.at(-1)]) P.push(['cyl', [p.x, p.y / 2, p.z + 4.6], [0.16, p.y + 0.4, 0.16], '#3a4050'], ['box', [p.x, p.y + 0.1, p.z + 2.3], [0.12, 0.12, 4.8], '#3a4050']);
    } else {
      // little birds-eye insulators on wires
      P.push(['ball', [L.pts[4].x, L.pts[4].y, L.pts[4].z], [0.12, 0.12, 0.12], '#ffd23f']);
    }
  }
  return P;
}

// ── V0.2 Dynamic & Scenic Landmarks ────────────────────
export function windmillTowerParts(w) {
  const g = w.base, h = w.h;
  const P = [
    ['taper', [w.x, g + h * 0.5, w.z], [3.6, h, 3.6], (x, y) => (y < g + 2.6 ? '#b8a892' : '#fff4e0')],
    ['cyl16', [w.x, g + h + 0.3, w.z], [2.9, 0.7, 2.9], '#8a5230'],
    ['cone24', [w.x, g + h + 2.6, w.z], [3.1, 4.0, 3.1], (x, y) => (Math.floor(y * 1.4) % 2 ? '#e64c34' : '#cc3e28')],
    ['ball', [w.x, g + h + 4.7, w.z], [0.42, 0.42, 0.42], '#ffd23f'],
    // Balcony ring + cozy glowing windows + wooden door
    ['torus', [w.x, g + h * 0.45, w.z], [3.4, 3.4, 0.5], '#8a5230', [Math.PI / 2, 0, 0]],
    ['box', [w.x + 2.55, g + 1.6, w.z], [0.4, 2.8, 1.5], '#7a4626'],
    ['box', [w.x + 2.2, g + h * 0.65, w.z], [0.4, 1.8, 1.4], '#ffe694', [0, 0, 0], GLOW],
    ['box', [w.x, g + h * 0.65, w.z + 2.2], [1.4, 1.8, 0.4], '#ffe694', [0, 0, 0], GLOW],
  ];
  return P;
}

export function windmillSailParts(r = 7.4) {
  const P = [
    ['cyl', [0, 0, 0], [0.55, 1.4, 0.55], '#7a4626', [Math.PI / 2, 0, 0]],
    ['ball', [0, 0, 0.75], [0.58, 0.58, 0.45], '#ffd23f'],
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const cx = Math.cos(a), sx = Math.sin(a);
    // Main wooden spar
    P.push(['box', [cx * (r * 0.5), sx * (r * 0.5), 0.35], [r, 0.28, 0.22], '#7a4626', [0, 0, a]]);
    // Wooden lattice sail cloth offset slightly to one side of the spar
    const ox = cx * (r * 0.56) - sx * 0.68;
    const oy = sx * (r * 0.56) + cx * 0.68;
    P.push(['box', [ox, oy, 0.32], [r * 0.74, 1.38, 0.08], (x, y) => ((Math.floor((x + y) * 1.4) % 2) ? '#fff7e6' : '#ffe4b0'), [0, 0, a]]);
    P.push(['box', [ox, oy, 0.38], [r * 0.76, 0.14, 0.12], '#8a5230', [0, 0, a]]);
  }
  return P;
}

export function balloonParts(c1 = '#ff5252', c2 = '#ffd43b') {
  const stripe = (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 10) % 2 ? c1 : c2);
  const P = [
    // Striped envelope
    ['hball', [0, 0.5, 0], [4.3, 4.6, 4.3], stripe],
    ['taper', [0, -3.1, 0], [2.2, 2.3, 2.2], stripe, [Math.PI, 0, 0]],
    // Top cap (nice flat landing crown for our pigeon!)
    ['cyl16', [0, 4.85, 0], [1.45, 0.35, 1.45], '#ffd23f'],
    ['torus', [0, 0.5, 0], [4.32, 4.32, 0.22], '#ffffff', [Math.PI / 2, 0, 0]],
    // Burner glow
    ['ball', [0, -4.4, 0], [0.55, 0.65, 0.55], '#ffdf6b', [0, 0, 0], GLOW],
    // Wicker basket + 4 ropes
    ['rbox', [0, -6.4, 0], [2.0, 1.45, 2.0], (x, y) => (Math.floor(y * 4) % 2 ? '#b87c42' : '#9c6430')],
    ['box', [0, -5.65, 0], [2.2, 0.22, 2.2], '#7a4820'],
  ];
  for (const sx of [-0.85, 0.85])
    for (const sz of [-0.85, 0.85])
      P.push(rod([sx, -5.6, sz], [sx * 1.1, -3.9, sz * 1.1], 0.045, '#e8dcc4'));
  return P;
}

export function canalBoatParts(col = '#ff6454', sail = '#fff6e2') {
  return [
    ['hball', [0, 0, 0], [1.45, 0.85, 3.6], col, [Math.PI, 0, 0]],
    ['box', [0, 0.08, 0], [2.4, 0.16, 5.8], '#d29e62'],
    ['rbox', [0, 0.85, -0.4], [1.75, 1.1, 2.6], sail],
    ['box', [0, 1.48, -0.4], [1.95, 0.18, 2.85], col],
    ['ball', [0, 0.65, 2.9], [0.24, 0.3, 0.24], '#ffe680', [0, 0, 0], GLOW],
  ];
}

export function shipParts() {
  const { x, z, yaw } = SHIP;
  const local = [
    // Hull
    ['hball', [0, 0.5, 0], [4.4, 3.0, 11.5], '#7a4626', [Math.PI, 0, 0]],
    ['box', [0, 0.7, 0], [7.6, 0.5, 19.5], '#c9935a'],
    ['rbox', [0, 2.3, -6.4], [6.6, 2.8, 5.2], '#8c522c'],
    ['box', [0, 2.5, -9.1], [4.6, 1.2, 0.25], '#ffe680', [0, 0, 0], GLOW],
    // Trim stripes
    ['box', [0, 0.1, 0], [8.1, 0.4, 18.0], '#ffd23f'],
    // Bowsprit
    rod([0, 1.2, 8.8], [0, 4.2, 14.5], 0.25, '#6a3a1e'),
    // Three masts + billowing sails + flags
    ['cyl', [0, 9.5, 0], [0.32, 18.5, 0.32], '#6a3a1e'],
    ['cyl', [0, 7.6, 5.5], [0.25, 14.2, 0.25], '#6a3a1e'],
    ['cyl', [0, 7.2, -5.2], [0.24, 12.6, 0.24], '#6a3a1e'],
    ['box', [0, 11.2, 0.55], [7.4, 5.4, 0.3], '#fff8ea'],
    ['box', [0, 6.2, 0.55], [8.2, 4.2, 0.3], '#fff3d6'],
    ['box', [0, 9.2, 6.0], [5.4, 4.4, 0.28], '#fff8ea'],
    ['box', [0, 8.6, -4.7], [4.8, 3.8, 0.28], '#ffe6c0'],
    // Red & gold pennants on mast tops
    ['box', [1.4, 18.6, 0], [2.8, 0.9, 0.08], '#ef3a2c'],
    ['box', [1.1, 14.4, 5.5], [2.2, 0.75, 0.08], '#ffd23f'],
    ['box', [1.1, 13.3, -5.2], [2.2, 0.75, 0.08], '#3298ff'],
  ];
  return local.map((p) => place(p, x, -0.35, z, yaw));
}

export function hotSpringParts() {
  const { x, z, r } = HOT_SPRING;
  const gy = groundH(x, z);
  const P = [
    ['cyl16', [x, gy + 0.25, z], [r, 0.65, r], '#9fa49e'],
    ['cyl16', [x, gy + 0.55, z], [r * 0.84, 0.2, r * 0.84], '#4ce8e0', [0, 0, 0], GLOW],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rx = x + Math.cos(a) * (r - 0.5), rz = z + Math.sin(a) * (r - 0.5);
    const sz = 1.4 + (i % 3) * 0.55;
    P.push(['lowball', [rx, gy + 0.55, rz], [sz, sz * 0.72, sz], i % 2 ? '#8c9492' : '#a8aeaa']);
  }
  return P;
}

export function clockBellParts() {
  return [
    ['taper', [0, -1.6, 0], [1.4, 2.2, 1.4], '#ffca38'],
    ['cyl16', [0, -2.75, 0], [1.65, 0.35, 1.65], '#e0a018'],
    ['ball', [0, -2.95, 0], [0.42, 0.42, 0.42], '#8a5220'],
  ];
}

export function featherParts() {
  return [
    // Shaft
    ['cyl', [0, 0, 0], [0.09, 2.6, 0.09], '#fff8dc'],
    // Layered golden vane blades
    ['box', [0, 0.2, 0], [0.95, 1.9, 0.14], (x, y) => (y > 0.6 ? '#fff2a0' : '#ffc828')],
    ['box', [0, 1.25, 0], [0.58, 0.65, 0.12], '#fff7c8'],
    ['box', [0, -0.75, 0], [0.52, 0.45, 0.12], '#f59f18'],
  ];
}
