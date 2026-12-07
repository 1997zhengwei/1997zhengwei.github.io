// Robot getaways. node tests/bot.mjs [runs]
import { createRun, step, freshMeta, CARS, UPGRADES } from '../src/rules.mjs';
import { makeDriver } from '../src/pilot.mjs';

export const skills = { good: { err: 0.05, think: 0.9, aim: true }, ok: { err: 0.25, think: 1.3, aim: true }, sloppy: { err: 0.6, think: 2, useSkill: false, aim: true } };
export function runOnce(meta, skill, seed, maxT = 400) {
  const s = createRun(meta, seed), drv = makeDriver(skill, seed);
  const tally = { wall: 0, hurtCop: 0, hurtWall: 0 };
  for (let f = 0; f < maxT * 60 && !s.over; f++) {
    step(s, 1 / 60, s.t > 0 ? drv(s) : {});
    for (const e of s.events) { if (e.type === 'hurt') { if (e.why === 'cop') tally.hurtCop += e.dmg; else tally.hurtWall += e.dmg; } }
    s.events.length = 0;
    const p = s.player; if (![p.x, p.z, p.vx, p.vz, p.a].every(Number.isFinite)) throw new Error('NaN player');
  }
  return { s, ...tally };
}
if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const N = +process.argv[2] || 10;
  for (const car of CARS) for (const name of Object.keys(skills)) for (const kit of ['stock', 'maxed']) {
    if (car.id !== 'icecream' && kit === 'stock' && name !== 'ok') continue;
    const meta = freshMeta(); meta.car = car.id; if (kit === 'maxed') for (const u of UPGRADES) meta.gear[u.id] = 5;
    let t = 0, w = 0, st = 0, sc = 0, co = 0, busted = 0, hc = 0, hw = 0;
    for (let i = 0; i < N; i++) { const x = runOnce(meta, skills[name], i * 31 + 7); t += x.s.t; w += x.s.wrecks; st += x.s.maxStars; sc += x.s.score; co += x.s.coins; if (x.s.reason === 'busted') busted++; hc += x.hurtCop; hw += x.hurtWall; }
    console.log(`${car.id.padEnd(9)} ${name.padEnd(6)} ${kit.padEnd(6)} time ${(t / N).toFixed(0)}s wrecks ${(w / N).toFixed(1)} stars ${(st / N).toFixed(1)} coins ${(co / N).toFixed(1)} score ${(sc / N).toFixed(0)} busted ${busted}/${N} | dmg cop ${(hc / N).toFixed(0)} wall ${(hw / N).toFixed(0)}`);
  }
}
