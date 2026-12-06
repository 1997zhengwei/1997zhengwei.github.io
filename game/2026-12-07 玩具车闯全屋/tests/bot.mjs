// Robot races. node tests/bot.mjs [races]
// Three player skills (ace / ok / sloppy) x stock and maxed cars, in every room.
import { createRace, stepRace, freshMeta, UPGRADES } from '../src/rules.mjs';
import { ROOMS } from '../src/rooms.mjs';
import { makePilot } from '../src/pilot.mjs';

export const skills = {
  ace: { err: 0.05, look: 1.05, start: true },
  ok: { err: 0.22, look: 0.95, start: false },
  sloppy: { err: 0.6, look: 0.75, late: true, start: false }
};
export const causes = {};
export function runRace(roomId, meta, skill, seed, cup = 0) {
  const r = createRace(roomId, meta, seed, cup);
  const me = makePilot({ ...skill, seed: seed * 7 });
  const pilots = r.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
  const ai = (c, rr) => pilots[c.id](c, rr);
  const stat = { falls: 0, crashes: 0, scrapes: 0 };
  for (let f = 0; f < 60 * 240 && !r.over; f++) {
    const inp = me(r.player, r);
    stepRace(r, 1 / 60, inp, ai);
    for (const e of r.events) { if (e.car === 0) { if (e.type === 'fall') stat.falls++; if (e.type === 'crash') { stat.crashes++; causes[e.cause] = (causes[e.cause] || 0) + 1; } if (e.type === 'scrape') stat.scrapes++; } }
    r.events.length = 0;
    for (const c of r.cars) if (!Number.isFinite(c.s) || !Number.isFinite(c.d) || !Number.isFinite(c.v)) throw new Error('NaN car ' + c.id);
  }
  if (!r.over) { r.place = r.player.place; r.time = 240; }
  return { r, place: r.place, time: r.time, coins: r.player.coins, boosts: r.player.boosts, nears: r.player.nears, ...stat };
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const N = +process.argv[2] || 12;
  for (const room of ROOMS) for (const name of Object.keys(skills)) for (const kit of ['stock', 'maxed']) {
    const meta = freshMeta(); if (kit === 'maxed') for (const u of UPGRADES) meta.gear[u.id] = 5;
    const places = [0, 0, 0, 0]; let t = 0, coins = 0, falls = 0, crashes = 0, boosts = 0, scrapes = 0;
    for (let i = 0; i < N; i++) { const x = runRace(room.id, meta, skills[name], i + 1); places[x.place - 1]++; t += x.time; coins += x.coins; falls += x.falls; crashes += x.crashes; boosts += x.boosts; scrapes += x.scrapes; }
    if (kit === 'maxed' && name === 'sloppy') { console.log('  crash causes', JSON.stringify(causes)); for (const k in causes) delete causes[k]; }
    console.log(`${room.id.padEnd(8)} ${name.padEnd(7)} ${kit.padEnd(6)} places ${places.join('/')} | time ${(t / N).toFixed(1)}s coins ${(coins / N).toFixed(1)} boosts ${(boosts / N).toFixed(1)} falls ${(falls / N).toFixed(2)} crashes ${(crashes / N).toFixed(2)} scrapes ${(scrapes / N).toFixed(1)}`);
  }
}
