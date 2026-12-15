// node tools/check.mjs [runs=40] [stages=all] [bots=idle,casual,good] [upgradeLevel=0]
// Runs the pure round rules with bots on every bridge (hero = seed % 8) and prints cars through,
// stars, round length, catches / cars in the sea / buckles / powers and soft-lock checks.
import { createRound, step, BRAINS, TIME_LIMIT } from '../src/rules.mjs';
import { STAGES, HEROES } from '../src/data.mjs';

const N = Number(process.argv[2] || 40);
const ONLY = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',').map(Number) : null;
const KINDS = (process.argv[4] || 'idle,casual,good').split(',');
const UP = Number(process.argv[5] || 0);

function run(si, kind, seed, hero) {
  const r = createRound({ si, hero, seed, brain: BRAINS[kind], up: { str: UP, rec: UP, fly: UP, cd: UP } });
  const dt = 1 / 30;
  let frozen = 0,
    worst = 0,
    lastSig = '';
  while (!r.over && r.time < TIME_LIMIT + 20) {
    step(r, dt, {});
    // soft-lock: nothing changes (cars, hero, sag) for a long time while the round is still on
    const sig = r.cars.map((c) => c.st[0] + Math.round(c.x * 2)).join('') + r.hero.mode + Math.round(r.sag * 50) + r.hero.carry.length;
    if (sig === lastSig && kind !== 'idle') frozen += dt;
    else frozen = 0;
    lastSig = sig;
    worst = Math.max(worst, frozen);
  }
  const res = r.result || { passed: r.passed, total: r.total, n: 0, stars: [0, 0, 0], time: r.time, wet: r.wet, sunk: r.sunk, why: 'none' };
  return { ...res, pct: res.passed / res.total, ...r.stats, frozen: worst, over: r.over };
}
const pct = (a) => Math.round(a * 100) + '%';
const avg = (a, k) => a.reduce((s, o) => s + (typeof o[k] === 'boolean' ? +o[k] : o[k]), 0) / a.length;
console.log(`撑住大桥 check — ${N} rounds per cell (hero = seed % 8, upgrades lv ${UP})`);
console.log('bridge        bot     通过  ≥1★   3★  avg★  time(s) 落水  沉桥  接住 力竭 超能  frozen>4s  ★通过 ★无落水 ★用时');
const T = {};
STAGES.forEach((S, si) => {
  if (ONLY && !ONLY.includes(si)) return;
  for (const kind of KINDS) {
    const res = [];
    for (let i = 0; i < N; i++) res.push(run(si, kind, 1000 * si + i * 13 + 1, i % HEROES.length));
    const one = res.filter((o) => o.n >= 1).length / N,
      three = res.filter((o) => o.n >= 3).length / N;
    T[si + kind] = { one, three, pct: avg(res, 'pct'), stars: avg(res, 'n') };
    console.log(
      `${si + 1}.${S.name}`.padEnd(12) +
        kind.padEnd(8) +
        pct(avg(res, 'pct')).padStart(6) +
        pct(one).padStart(6) +
        pct(three).padStart(5) +
        avg(res, 'n').toFixed(2).padStart(6) +
        avg(res, 'time').toFixed(1).padStart(8) +
        avg(res, 'wet').toFixed(1).padStart(6) +
        pct(avg(res, 'sunk')).padStart(6) +
        avg(res, 'catches').toFixed(1).padStart(6) +
        avg(res, 'buckles').toFixed(1).padStart(5) +
        avg(res, 'powers').toFixed(1).padStart(5) +
        String(res.filter((o) => o.frozen > 4).length).padStart(10) +
        [0, 1, 2].map((j) => pct(res.filter((o) => o.stars[j]).length / N).padStart(7)).join(''),
    );
  }
});
const g = (k) => T[k] || {};
console.log(`\ntargets: 晨雾·随便玩 ≥1★ ${pct(g('0casual').one || 0)} (≥85%) | 晨雾·会玩 3★ ${pct(g('0good').three || 0)} (常见) | 斜拉桥·会玩 平均 ${(g('4good').stars || 0).toFixed(2)}★ (1–2) | 什么都不做 平均 ${(g('0idle').stars || 0).toFixed(2)}★ (≈0)`);
