// node tools/check.mjs — robots play the real rules on every course and report the pacing.
//  casual : wobbly hands, rarely slides, grabs parts only now and then, takes half the shortcuts
//  skilled: steady, slides through bends, greedy for parts, always takes the shortcut
// Prints per course: places, race time, lap time, transforms, devolves, top tier, shortcut use, stars.
import { createRace, stepRace, freshMeta, settle, COURSES, TIERS } from '../src/rules.mjs';
import { makePilot } from '../src/pilot.mjs';

const RUNS = Number(process.env.RUNS || 8), DT = 1 / 60;
const BOTS = {
  casual: { err: 0.3, greed: 0.35, late: true, noDrift: true, sc: 0.5, lane: 0, blind: 0.35 },
  skilled: { err: 0.06, greed: 0.85, sc: 1, lane: 0 }
};
function race(courseId, bot, seed, meta = freshMeta()) {
  const r = createRace(courseId, meta, seed, { tutorial: false });
  const pilots = r.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
  const me = makePilot({ ...BOTS[bot], seed: seed * 13 });
  const ai = (c, rr) => pilots[c.id](c, rr);
  let packSum = 0, packN = 0, rocketT = null, firstEvo = null, laps = [], lastLap = 0, aiTier = 0;
  while (!r.over) {
    const inp = r.t < 0 ? { steer: 0, gas: r.t > -0.6 } : me(r.player, r);
    stepRace(r, DT, inp, ai);
    for (const e of r.events) { if (e.type === 'evolve' && e.car === 0 && firstEvo === null) firstEvo = r.t; if (e.type === 'evolve' && e.car === 0 && e.tier === 4 && rocketT === null) rocketT = r.t; }
    r.events.length = 0;
    if (r.t > 5) { packSum += r.cars.filter(c => !c.isPlayer && Math.abs(c.prog - r.player.prog) < 30).length; packN++; }
    if (r.player.lap > lastLap) { laps.push(r.t); lastLap = r.player.lap; }
  }
  for (const c of r.cars) if (!c.isPlayer) aiTier += c.maxTier / 5;
  const p = r.player, res = settle(meta, r);
  return { place: r.place, time: r.time, lap1: laps[0], lapLast: laps[2] - laps[1], firstEvo, evolves: p.evolves, devolves: p.devolves, tier: p.tier, maxTier: p.maxTier, sc: p.shortcuts, got: p.got, stars: res.got.reduce((a, b) => a + b, 0), aiTier, crashes: p.crashes, coins: res.earned, rocketT: rocketT ?? r.time, pack: packSum / Math.max(1, packN) };
}
const avg = (a, k) => a.reduce((s, x) => s + (x[k] ?? 0), 0) / a.length;
const f1 = x => x.toFixed(1);
let bad = 0;
for (const bot of Object.keys(BOTS)) {
  console.log(`\n== ${bot} bot, ${RUNS} races per course ==`);
  console.log('course    wins top3  avgPl  time  lap1  lapN  1stEvo evo  devo crash maxT endT  sc  parts stars aiMaxT coins rocketAt pack');
  for (const c of COURSES) {
    const rs = []; for (let i = 0; i < RUNS; i++) rs.push(race(c.id, bot, 11 + i * 7));
    const wins = rs.filter(x => x.place === 1).length, top3 = rs.filter(x => x.place <= 3).length;
    console.log(`${c.id.padEnd(9)} ${String(wins).padStart(4)} ${String(top3).padStart(4)}  ${f1(avg(rs, 'place')).padStart(5)} ${f1(avg(rs, 'time')).padStart(5)} ${f1(avg(rs, 'lap1')).padStart(5)} ${f1(avg(rs, 'lapLast')).padStart(5)} ${f1(avg(rs, 'firstEvo')).padStart(6)} ${f1(avg(rs, 'evolves')).padStart(4)} ${f1(avg(rs, 'devolves')).padStart(4)} ${f1(avg(rs, 'crashes')).padStart(5)} ${f1(avg(rs, 'maxTier')).padStart(4)} ${f1(avg(rs, 'tier')).padStart(4)} ${f1(avg(rs, 'sc')).padStart(4)} ${f1(avg(rs, 'got')).padStart(5)} ${f1(avg(rs, 'stars')).padStart(5)} ${f1(avg(rs, 'aiTier')).padStart(6)} ${f1(avg(rs, 'coins')).padStart(5)} ${f1(avg(rs, 'rocketT')).padStart(6)} ${f1(avg(rs, 'pack')).padStart(4)}`);
    if (rs.some(x => !Number.isFinite(x.time) || x.time > 199)) { bad++; console.log('  !! a race timed out'); }
  }
}
// Onboarding: the tutorial race puts three parts straight ahead; first transform should land in ~5 s.
{
  const r = createRace('town', freshMeta(), 3, { tutorial: true });
  const pilots = r.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
  let evo = null;
  while (r.t < 12 && evo === null) { stepRace(r, DT, { steer: 0, gas: true }, (c, rr) => pilots[c.id](c, rr)); for (const e of r.events) if (e.type === 'evolve' && e.car === 0) evo = r.t; r.events.length = 0; }
  console.log(`\ntutorial: first transform at ${evo === null ? 'never' : evo.toFixed(1) + ' s'} after GO (holding straight)`);
  if (evo === null || evo > 7) bad++;
}
// Start-tier upgrade sanity.
{ const m = freshMeta(); m.up.start = 2; const r = createRace('town', m, 1); console.log('start upgrade lv2 -> tier', r.player.tier, TIERS[r.player.tier].name); }
console.log(bad ? `\n${bad} problem(s)` : '\nOK');
process.exit(bad ? 1 : 0);
