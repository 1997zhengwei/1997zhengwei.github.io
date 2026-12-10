import { postExit } from '../src/posts.mjs';
import assert from 'node:assert/strict';
import { createRace, stepRace, settle, freshMeta, COURSES, TIERS } from '../src/rules.mjs';
import { frameAt, wrap, DS, sdiff } from '../src/track.mjs';

function setup(id, s, d, tier = 0, height = 0) {
  const r = createRace(id);
  r.t = 10; r.cars = [r.player];
  Object.assign(r.player, { s: wrap(s, r.F.L), lastS: wrap(s, r.F.L), d, tier, v: TIERS[tier].top, lap: 1,
    air: height > 0, h: height, vh: height ? 1 : 0 });
  return r;
}
function advance(r, ticks = 30) {
  for (let i = 0; i < ticks; i++) stepRace(r, 1 / 120, { gas: true, steer: 0 });
}
const postHits = r => r.events.filter(e => e.type === 'bump' && e.cause === 'post').length;

for (const course of COURSES) {
  const half = course.width / 2, sc = createRace(course.id).F.shortcut;
  for (const side of [-1, 1]) {
    const r = setup(course.id, -1.25, side * (half + 1.2), 4);
    stepRace(r, 0.1, { gas: true });
    assert.equal(postHits(r), 1, course.id + ' full-speed finish post');
    assert.equal(postExit(r.posts, r.F, r.player.s, { ...r.player }, TIERS[4], half + 2.4), null, course.id + ' separated');
    const clean = setup(course.id, -0.12, side * (half - 0.35), 4);
    stepRace(clean, 1 / 60, { gas: true });
    assert.equal(postHits(clean), 0, course.id + ' near miss');
  }
  const over = setup(course.id, -2.1, half + 1.2, 4, 10);
  stepRace(over, 0.1, { gas: true }); assert.equal(postHits(over), 0);
  const gs = sc.a + sc.gate;
  const locked = setup(course.id, gs - 1.6, sc.dmA);
  advance(locked); assert.equal(locked.player.br, -1);
  assert.equal(locked.events.filter(e => e.type === 'blocked').length, 1);
  // A driver approaching the locked side can hold gas, slide clear and stay on the main route.
  const slide = setup(course.id, gs - 3, sc.dmA + 2 * sc.sideA);
  for (let i = 0; i < 720 && sdiff(gs, slide.player.s, slide.F.L) <= 5; i++) {
    const before = slide.player.d;
    advance(slide, 1);
    assert.ok(Math.abs(slide.player.d - before) < 0.16, course.id + ' continuous gate response');
  }
  assert.equal(slide.player.br, -1);
  assert.ok(sdiff(gs, slide.player.s, slide.F.L) > 5, course.id + ' clear of gate');
  const open = setup(course.id, gs - 1.6, sc.dmA, sc.tier);
  advance(open); assert.equal(open.player.br, 0, course.id + ' open gate');
  assert.equal(postHits(open), 0);
  const gateSide = setup(course.id, gs - 1.9, sc.dmA - sc.sideA * (sc.bw / 2 + 0.8), sc.tier);
  advance(gateSide); assert.ok(postHits(gateSide) >= 1, course.id + ' side of unlocked gate');
}
console.log('All eight tracks: posts at speed, near misses, airborne clearance, locked and open gates.');

// At a grade-separated road crossing the same x/z footprint is driven at two elevations.
let crossings = 0;
for (const { id } of COURSES) {
  const F = createRace(id).F;
  let pair;
  for (let i = 0; i < F.n && !pair; i += 2) for (let j = i + 10; j < F.n; j += 2) {
    if (Math.abs(sdiff(i * DS, j * DS, F.L)) < 45 || Math.abs(F.py[i] - F.py[j]) < 4) continue;
    if (Math.hypot(F.px[i] - F.px[j], F.pz[i] - F.pz[j]) < 1.5) { pair = [i * DS,j * DS]; break; }
  }
  if (pair) {
    for (const s of pair) {
      const r = setup(id, s - 2, 0, 2);
      advance(r, 30);
      assert.ok(sdiff(s, r.player.s, r.F.L) > 0);
      assert.equal(postHits(r), 0);
    }
    crossings++;
  }
}
assert.ok(crossings > 0);
console.log('Clear on both levels of crossings on', crossings, 'courses.');
for (const side of [-1, 1]) {
  const approach = setup('town', -4, side * 8.85, 3);
  for (let tick = 0; tick < 120; tick++) {
    const before = approach.player.d;
    advance(approach, 1);
    assert.ok(Math.abs(approach.player.d - before) < 0.08, 'progressive post contact');
  }
  assert.ok(postHits(approach) > 0 && approach.player.s < 30, 'passed finish support');
}
const flagsRace = createRace('town');
for (const { s, halfSpan } of flagsRace.posts.flags) {
  assert.ok(halfSpan > frameAt(flagsRace.F, s).w / 2 + 3.2);
  const r = setup('town', s - 1.5, 0, 3); advance(r); assert.equal(postHits(r), 0);
}
const m = freshMeta(), fin = setup('forest', -0.05, 0, 2);
fin.player.lap = 2;
advance(fin, 1);
assert.equal(fin.outcome, 'finished');
const receipt = settle(m,fin), coins = m.coins;
assert.equal(settle(m,fin), receipt); assert.equal(m.races, 1); assert.equal(m.coins, coins);
const out = setup('forest', 20, 0); out.t = 200; advance(out);
assert.equal(out.outcome, 'timeout'); assert.equal(out.player.finished, false);
assert.equal(settle(m,out).earned, 0); assert.equal(m.races, 1); assert.equal(m.coins, coins);
console.log('Flag clearance, once-only payout and timeout passed.');






