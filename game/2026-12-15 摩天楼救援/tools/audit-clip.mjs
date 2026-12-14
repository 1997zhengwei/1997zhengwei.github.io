// node tools/audit-clip.mjs [rounds=6]
// Clipping audit for every building. Every number in the table should be 0.
//  static : furniture boxes (the same parts the view draws, from src/decor.mjs) inside the hero's walking
//           lane, gaps in the floor slab under the lane, civilians spawned inside furniture or debris,
//           cameras (play / end / plaza) inside building parts or outside props
//  dynamic: bots (casual, good) + a random-stick stress bot on every hero — each tick: hero through a wall,
//           through intact debris, on a collapsed floor, changing floor without stairs/hole/power,
//           civilians outside the walls / inside debris / falling forever, the people tower poking into the
//           slab above (src/decor.mjs stackLayout, same as the view), the play camera inside geometry,
//           and bots stuck > 5 s.
import { createRound, step, BRAINS, FH, XMAX, CXMAX, DEPTH, HW, HELI_X } from '../src/rules.mjs';
import { BUILDINGS, HEROES } from '../src/data.mjs';
import { THEMES, LANE, CLANE, floorParts, roofParts, stackLayout } from '../src/decor.mjs';
import { gameCam, endCam, plazaCam, PLAZA_X } from '../src/camera.mjs';

const ROUNDS = Number(process.argv[2] || 6);
const ZF = DEPTH / 2;
const UNIT = {
  box: [-0.5, 0.5, -0.5, 0.5, -0.5, 0.5],
  cyl: [-1, 1, -0.5, 0.5, -1, 1],
  ball: [-1, 1, -1, 1, -1, 1],
  half: [-1, 1, 0, 1, -1, 1],
  torus: [-1.18, 1.18, -1.18, 1.18, -0.18, 0.18],
};
const ALIAS = { rbox: 'box', xbox: 'box', zbox: 'box', cyl6: 'cyl', taper: 'cyl', disc: 'cyl', tri: 'cyl', halfdisc: 'cyl', cone: 'cyl', cone4: 'cyl', cone24: 'cyl', hball: 'ball', lowball: 'ball', wheel: 'cyl' };
function aabb([g, p, sc, , rot = [0, 0, 0]]) {
  const u = UNIT[ALIAS[g] || g];
  const [rx, ry, rz] = rot,
    cx = Math.cos(rx),
    sx = Math.sin(rx),
    cy = Math.cos(ry),
    sy = Math.sin(ry),
    cz = Math.cos(rz),
    sz = Math.sin(rz);
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const X of [u[0], u[1]])
    for (const Y of [u[2], u[3]])
      for (const Z of [u[4], u[5]]) {
        let x = X * sc[0],
          y = Y * sc[1],
          z = Z * sc[2];
        [x, y] = [x * cz - y * sz, x * sz + y * cz];
        [x, z] = [x * cy + z * sy, -x * sy + z * cy];
        [y, z] = [y * cx - z * sx, y * sx + z * cx];
        x += p[0];
        y += p[1];
        z += p[2];
        b[0] = Math.min(b[0], x);
        b[1] = Math.max(b[1], x);
        b[2] = Math.min(b[2], y);
        b[3] = Math.max(b[3], y);
        b[4] = Math.min(b[4], z);
        b[5] = Math.max(b[5], z);
      }
  return b;
}
const hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2] && a[4] < b[5] && a[5] > b[4];
const inside = (p, b) => p[0] > b[0] && p[0] < b[1] && p[1] > b[2] && p[1] < b[3] && p[2] > b[4] && p[2] < b[5];
const rnd0 = () => 0.5;
// outside props (fire truck, airbag, helicopter, street crowd band) as world boxes
function outsideBoxes(r) {
  const roof = r.N * FH;
  return [
    [10.4, 14.0, -0.3, 3.2, -0.4, 6.8], // truck
    [-13.8, -9.0, -0.3, 1.8, -0.7, 4.7], // airbag
    [HELI_X - 2.4, HELI_X + 1.7, roof + 3.6, roof + 6.6, -2.8, 0.4], // helicopter body
    [-22, 22, -0.3, 1.6, 7.5, 13.5], // crowd + barriers
  ];
}

const S = { lane: 0, gap: 0, civProp: 0, civDeb: 0, cam: 0 };
const D = { wall: 0, debris: 0, gone: 0, warp: 0, civOut: 0, civInDeb: 0, civFall: 0, cam: 0, tower: 0, stuck: 0, ticks: 0, rounds: 0 };
const rows = [];
BUILDINGS.forEach((B, bi) => {
  const s0 = { ...S },
    d0 = { ...D };
  for (let seed = 1; seed <= ROUNDS; seed++) {
    const r = createRound({ bi, seed: seed * 31 + bi });
    const th = THEMES[B.theme];
    const parts = [];
    for (let f = 0; f <= r.N; f++) for (const p of floorParts(r, f, th, rnd0)) parts.push({ f, b: aabb(p), pat: p[5] || 0 });
    for (const p of roofParts(r, th)) parts.push({ f: r.N, b: aabb(p), pat: p[5] || 0, roof: 1 });
    // A. furniture in the lane (slabs, walls and the plinth are structure)
    for (let f = 0; f <= r.N; f++) {
      const lane = [-XMAX - 0.45, XMAX + 0.45, f * FH + 0.1, f * FH + 2.5, LANE - 0.4, LANE + 0.4];
      for (const p of parts) if (p.f === f && hit(lane, p.b)) S.lane++;
      // B. the slab under the lane has no gaps
      for (let x = -XMAX; x <= XMAX; x += 0.25) {
        const pt = [x, f * FH - 0.1, LANE];
        if (!parts.some((p) => (p.pat === 2 || p.pat === 8) && inside(pt, p.b))) S.gap++;
      }
    }
    // C. civilians inside furniture / debris
    for (const c of r.civs) {
      const y0 = c.f * FH + (c.shelf ? 1.5 : c.ledge ? -0.6 : 0.05); // ledge people dangle below the sill they grip
      const x = c.ledge ? Math.sign(c.x) * (HW + 0.75) : c.x;
      const z = c.ledge ? 1.8 : c.shelf ? -0.1 : CLANE;
      const vol = [x - 0.28, x + 0.28, y0, y0 + 1.2, z - 0.22, z + 0.22];
      for (const p of parts) if (p.f === c.f && hit(vol, p.b)) S.civProp++;
      for (const d of r.debris) if (d.f === c.f && Math.abs(d.x - c.x) < 0.5 + 0.28) S.civDeb++;
    }
    // D. cameras
    const out = outsideBoxes(r);
    const camBad = (p) => p[1] < 0.3 || p[2] < ZF + 1 || parts.some((q) => inside(p, q.b)) || out.some((b) => inside(p, b));
    for (let f = 0; f <= r.N; f++) for (let x = -XMAX; x <= XMAX; x += 1) for (const n of [0, 4, 8]) if (camBad(gameCam(x, f * FH, n)[0])) S.cam++;
    if (camBad(endCam(r.N)[0])) S.cam++;
    const pc = plazaCam(PLAZA_X)[0];
    if (pc[1] < 0.3) S.cam++;
    // dynamic
    for (const kind of ['casual', 'good', 'stress']) {
      for (let hi = 0; hi < HEROES.length; hi += kind === 'stress' ? 1 : 3) {
        const rr = createRound({ bi, hero: hi, seed: seed * 977 + hi * 13 + bi, brain: kind === 'stress' ? null : BRAINS[kind], up: { cap: seed % 4, speed: seed % 4, cd: seed % 4, bag: seed % 4 } });
        D.rounds++;
        const h = rr.hero;
        let lf = h.f,
          lclimb = null,
          lout = 0,
          still = 0,
          lx = h.x,
          inp = { x: 0, y: 0 },
          it = 0;
        const sides = rr.debris.map((d) => Math.sign(h.x - d.x));
        while (!rr.over && rr.time < 200) {
          if (kind === 'stress' && (it -= 1 / 30) <= 0) {
            it = 0.2 + Math.random() * 0.5;
            inp = { x: Math.random() * 2 - 1, y: Math.random() < 0.3 ? (Math.random() < 0.5 ? 1 : -1) : 0, act: Math.random() < 0.3, power: Math.random() < 0.1 };
          }
          step(rr, 1 / 30, inp);
          D.ticks++;
          if (Math.abs(h.x) > XMAX + 1e-6) D.wall++;
          const moved = h.f !== lf;
          if (moved && !lclimb && !(lout > 0) && !h.climb) D.warp++;
          if (h.out <= 0 && !h.climb && h.f < rr.N && rr.gone[h.f]) D.gone++;
          rr.debris.forEach((d, j) => {
            const sd = Math.sign(h.x - d.x);
            if (d.hp > 0 && d.f === h.f && !moved && !h.climb && h.out <= 0 && sd !== sides[j] && Math.abs(h.x - d.x) < 3) D.debris++;
            sides[j] = sd;
          });
          for (const c of rr.civs) {
            if (c.st === 'carried' || c.st === 'saved' || c.st === 'lost') continue;
            if (!c.ledge && Math.abs(c.x) > CXMAX + 0.01) D.civOut++;
            if (c.f < 0 || c.f > rr.N) D.civOut++;
            for (const d of rr.debris) if (d.hp > 0 && d.f === c.f && Math.abs(d.x - c.x) < 0.5 && c.st !== 'fall') D.civInDeb++;
            if (c.st === 'fall' && c.fall.t > 1.4) D.civFall++;
          }
          // the people tower never enters the slab above
          if (h.out <= 0 && !h.climb && h.f < rr.N && h.stack.length) {
            const room = (h.f + 1) * FH - 0.36 - (h.f * FH + h.y);
            const col = Math.min(h.stack.length, 4) + (h.stack.length > 4 && rr.civs[h.stack[h.stack.length - 1]].kind === 'cat' ? 1 : 0);
            if (stackLayout(col, room).top > room - 0.1) D.tower++;
          }
          if (h.out <= 0 && !rr.over) {
            const cp = gameCam(h.x, h.f * FH + h.y, h.stack.length)[0];
            if (cp[2] < ZF + 1 || cp[1] < 0.3) D.cam++;
          }
          const busy = h.ai && h.ai.goal && !h.ai.goal.idle && h.out <= 0 && rr.phase === 'play' && !h.climb && h.stun <= 0;
          if (busy && Math.abs(h.x - lx) < 0.05 && !moved) still += 1 / 30;
          else still = 0;
          if (still > 5) {
            D.stuck++;
            still = -999;
          }
          lf = h.f;
          lx = h.x;
          lclimb = h.climb;
          lout = h.out;
        }
      }
    }
  }
  const ds = Object.fromEntries(Object.keys(D).map((k) => [k, D[k] - d0[k]]));
  const ss = Object.fromEntries(Object.keys(S).map((k) => [k, S[k] - s0[k]]));
  rows.push({ name: `${bi + 1}.${B.name}`, ...ss, ...ds });
});
console.log(`摩天楼救援 clipping audit — ${ROUNDS} seeds per building; static: furniture-in-lane, slab gaps, civilians in props/debris, cameras; dynamic: bots + stress on all 8 heroes`);
console.log('building      ' + ['lane', 'gap', 'civ·prop', 'civ·deb', 'cam', '|', 'wall', 'thruDeb', 'goneFlr', 'warp', 'civOut', 'civInDeb', 'civFall', 'tower', 'stuck', '|', 'rounds', 'ticks'].map((s) => s.padStart(9)).join(''));
for (const o of rows) {
  const st = [o.lane, o.gap, o.civProp, o.civDeb, o.cam];
  console.log(o.name.padEnd(12) + [...st, '|', o.wall, o.debris, o.gone, o.warp, o.civOut, o.civInDeb, o.civFall, o.tower, o.stuck, '|', o.rounds, o.ticks].map((v) => String(v).padStart(9)).join(''));
}
const bad = rows.reduce((s, o) => s + o.lane + o.gap + o.civProp + o.civDeb + o.cam + o.wall + o.debris + o.gone + o.warp + o.civOut + o.civInDeb + o.civFall + o.tower + o.stuck, 0);
console.log(bad === 0 ? '\nALL CLEAR — every count is 0' : `\n${bad} problems`);
