// node tools/check.mjs [runs=40] [buildings=all] [bots=idle,casual,good] [upgradeLevel=0]
// Runs the pure round rules with bots on every building (random hero, no upgrades) and prints
// saved %, stars, round length, hits / catches / powers and how long a bot was ever stuck.
import { createRound, step, BRAINS } from '../src/rules.mjs';
import { BUILDINGS, HEROES } from '../src/data.mjs';

const N = Number(process.argv[2] || 40);
const ONLY = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',').map(Number) : null;
const KINDS = (process.argv[4] || 'idle,casual,good').split(',');
const UP = Number(process.argv[5] || 0);

function run(bi, kind, seed, hero) {
  const r = createRound({ bi, hero, seed, brain: BRAINS[kind], up: { cap: UP, speed: UP, cd: UP, bag: UP } });
  const dt = 1 / 30;
  let still = 0,
    stuck = 0,
    lx = r.hero.x,
    lf = r.hero.f;
  while (!r.over && r.time < 220) {
    step(r, dt, { x: 0, y: 0 });
    const h = r.hero;
    // "stuck" = has a goal, isn't standing in place on purpose, and has not moved for a while
    const busy = h.ai && h.ai.goal && !h.ai.goal.idle && h.out <= 0 && r.phase === 'play';
    if (busy && Math.abs(h.x - lx) < 0.05 && h.f === lf && !h.climb && h.stun <= 0) still += dt;
    else still = 0;
    stuck = Math.max(stuck, still);
    lx = h.x;
    lf = h.f;
  }
  const res = r.result || { saved: r.saved, total: r.total, n: 0, stars: [0, 0, 0], time: r.time };
  return { ...res, pct: res.saved / res.total, ...r.stats, stuck, over: r.over };
}
const pct = (a) => Math.round(a * 100) + '%';
const avg = (a, k) => a.reduce((s, o) => s + o[k], 0) / a.length;
console.log(`摩天楼救援 check — ${N} rounds per cell (hero = seed % 8, upgrades lv ${UP})`);
console.log('building    bot     saved  ≥1★   3★  avg★  time(s) people hits catch power  stuck>5s timeouts  ★人数 ★特殊 ★零失误');
const T = {};
BUILDINGS.forEach((B, bi) => {
  if (ONLY && !ONLY.includes(bi)) return;
  for (const kind of KINDS) {
    const res = [];
    for (let i = 0; i < N; i++) res.push(run(bi, kind, 1000 * bi + i * 13 + 1, i % HEROES.length));
    const one = res.filter((o) => o.n >= 1).length / N,
      three = res.filter((o) => o.n >= 3).length / N;
    T[bi + kind] = { one, three, saved: avg(res, 'pct'), stars: avg(res, 'n') };
    console.log(
      `${bi + 1}.${B.name}`.padEnd(10) +
        kind.padEnd(8) +
        pct(avg(res, 'pct')).padStart(6) +
        pct(one).padStart(6) +
        pct(three).padStart(5) +
        avg(res, 'n').toFixed(2).padStart(6) +
        avg(res, 'time').toFixed(1).padStart(8) +
        avg(res, 'total').toFixed(0).padStart(6) +
        avg(res, 'hits').toFixed(1).padStart(6) +
        avg(res, 'catches').toFixed(1).padStart(6) +
        avg(res, 'powers').toFixed(1).padStart(6) +
        String(res.filter((o) => o.stuck > 5).length).padStart(9) +
        String(res.filter((o) => !o.over).length).padStart(9) +
        [0, 1, 2].map((j) => pct(res.filter((o) => o.stars[j]).length / N).padStart(6)).join(''),
    );
  }
});
const g = (k) => T[k] || {};
console.log(`\ntargets: 公寓楼·随便玩 救出 ${pct(g('0casual').saved || 0)} (≥60%) ≥1★ ${pct(g('0casual').one || 0)} (≥90%) | 公寓楼·会玩 3★ ${pct(g('0good').three || 0)} (常见) | 摩天大楼·会玩 平均 ${(g('9good').stars || 0).toFixed(2)}★ (1–2) | 什么都不做 救出 ${pct(g('0idle').saved || 0)} (0%)`);
