// node tools/audit.mjs [runs=20] — clipping / overlap audit on the pure rules + camera targets.
// Every number printed should be 0.
import { createRound, step, BRAINS, deckY, DECK_Y, THICK, HALF, HERO_SCALE, STOP_X } from '../src/rules.mjs';
import { STAGES } from '../src/data.mjs';
import { gameCam, endCam, plazaCam, PLAZA } from '../src/camera.mjs';
import { holdPose } from '../src/pose.mjs';

const N = Number(process.argv[2] || 20);
const DW = 2.4,
  HZ = DW + 0.15;
const bad = { carOverlap: 0, carUnderDeck: 0, queueSpawnOverlap: 0, fallBelowSea: 0, handDeckGap: 0, heroHeadInDeck: 0, heroFeetBelowSeaBed: 0, camInBridge: 0, camUnderSea: 0 };
// bridge solids (spans + sidewalk) as AABBs; piers as columns
const spanBox = (x) => Math.abs(x) >= HALF;
const inBridge = (p) => spanBox(p[0]) && p[1] > DECK_Y - THICK - 0.9 && p[1] < DECK_Y + 1.3 && p[2] > -DW - 1.3 && p[2] < DW + 0.1;
const inPier = (p) => [-HALF - 2.2, HALF + 2.2, -22, 22, -38, 38, -54, 54].some((x) => Math.abs(p[0] - x) < 1.2 && Math.abs(p[2]) < 1.5 && p[1] < DECK_Y);
for (let si = 0; si < STAGES.length; si++) {
  for (let i = 0; i < N; i++) {
    const r = createRound({ si, hero: i % 8, seed: 77 + i * 31 + si, brain: BRAINS[i % 2 ? 'good' : 'casual'] });
    // queue spawn: no two waiting cars overlap
    for (let k = 1; k < r.cars.length; k++) if (r.cars[k].x > r.cars[k - 1].x - r.cars[k - 1].len - 0.3) bad.queueSpawnOverlap++;
    if (r.cars[0].x > STOP_X + 1e-6) bad.queueSpawnOverlap++;
    while (!r.over && r.time < 170) {
      step(r, 1 / 30, {});
      const live = r.cars.filter((c) => (c.st === 'drive' || c.st === 'queue') && !c.passed);
      for (let k = 1; k < live.length; k++) if (live[k].x > live[k - 1].x - live[k - 1].len + 0.05) bad.carOverlap++;
      for (const c of r.cars) {
        if ((c.st === 'drive' || c.st === 'queue') && !c.passed) {
          // the view sits each car at max(mean of wheel heights, deck at centre): never below the road
          const yf = deckY(c.x, r.sag),
            yr = deckY(c.x - c.len, r.sag),
            ym = deckY(c.x - c.len / 2, r.sag);
          if (Math.max((yf + yr) / 2, ym) < ym - 1e-6) bad.carUnderDeck++;
        }
        if (c.st === 'fall' && c.y < -0.01) bad.fallBelowSea++;
      }
      // hero holding: gloves touch the slab underside (|gap| ≤ 0.1); the head is either below the
      // underside or in front of the slab's front face
      if (r.hero.mode !== 'fly') {
        for (const sg of [r.sag, Math.min(1, r.sag + 0.08)]) {
          const P = holdPose(sg, r.hero.i === 2);
          if (Math.abs(P.gap) > 0.1) bad.handDeckGap++;
          const S = HERO_SCALE;
          const headTop = P.rootY + S * 2.72 * Math.cos(P.j.lean);
          const headBack = P.rootZ + S * (2.19 * Math.sin(P.j.lean) - 0.3 * Math.cos(P.j.lean));
          if (headTop > P.under && headBack < DW - 0.02) bad.heroHeadInDeck++;
          if (P.rootY < -4) bad.heroFeetBelowSeaBed++;
        }
      }
      // camera for this frame
      const cam = r.hero.mode === 'fly' ? gameCam(r.hero.x, r.hero.y, true) : gameCam(0, 2, false);
      if (inBridge(cam[0]) || inPier(cam[0])) bad.camInBridge++;
      if (cam[0][1] < 1) bad.camUnderSea++;
    }
  }
}
for (const c of [endCam(), plazaCam()]) {
  if (inBridge(c[0]) || inPier(c[0])) bad.camInBridge++;
  if (c[0][1] < 1) bad.camUnderSea++;
}
void PLAZA;
console.log(`撑住大桥 audit — ${N} rounds × ${STAGES.length} bridges (casual/good bots)`);
for (const [k, v] of Object.entries(bad)) console.log(k.padEnd(22), v);
console.log(Object.values(bad).every((v) => v === 0) ? 'OK: all zero' : 'PROBLEMS FOUND');
