// 机器人标定：node tools/sim.mjs [局数]
// 玩家模型：瞄准袜口过中线的时刻点下去，时机误差 σ 秒；收手策略按阈值 / 看下一个玩具
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../rules.js');
const N = +process.argv[2] || 300;

function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

function play(bot, upg, seed) {
  const g = R.create({ upg, seed });
  const s = g.s, dt = 1 / 60;
  let plan = null;
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 60 * 200) {
    if (s.phase === 'play' && !s.fall && s.cur) {
      // 收手判断
      const st = s.stitches, f = st >= R.STITCH_N ? Math.min(.45, s.contents.length * .1) : .5 + (R.STITCH_N - st + .5) / R.STITCH_N * .5;
      const nx = s.cur ? R.TOYS[s.cur] : null;
      const inflating = s.contents.reduce((a, c) => a + (c.inflate || 0), 0);
      const risk = f * g.cfg.maxS + inflating + (nx && nx.s > 0 ? nx.s * bot.fear : 0) >= g.cfg.maxS;
      if (s.contents.length && (f >= bot.thr || (bot.smart && risk && s.gold <= 0) || (s.time < 1.2))) { g.cash(); plan = null; }
      else if (g.canDrop()) {
        if (bot.random) { if (Math.random() < dt * 2.2) g.drop(); }
        else if (!plan) {
          // 找下一次落点过中线的时刻
          let best = null;
          for (let tau = 0; tau < 1.6; tau += 1 / 240) {
            const a = s.A * Math.sin(s.th + g.omega() * (tau + R.TF)), b = s.A * Math.sin(s.th + g.omega() * (tau + 1 / 240 + R.TF));
            if (a === 0 || a * b < 0) { best = tau; break; }
          }
          if (best !== null) plan = { at: s.t + Math.max(0, best + bot.react + gauss() * bot.sig) };
        }
        if (plan && s.t >= plan.at) { g.drop(); plan = null; }
      }
    }
    g.step(dt);
    g.ev.length = 0;
  }
  return s;
}

const BOTS = {
  pro: { sig: .035, react: 0, thr: .9, smart: true, fear: 1.15 },
  avg: { sig: .07, react: 0, thr: .82, smart: true, fear: 1.0 },
  greedy: { sig: .07, react: 0, thr: .97, smart: false },
  timid: { sig: .07, react: 0, thr: .6, smart: true, fear: 1.3 },
  bad: { sig: .12, react: 0, thr: .8, smart: false },
  random: { random: true, thr: .75, smart: false }
};
const zero = { yarn: 0, cuff: 0, time: 0, value: 0, gold: 0, calm: 0 };
const max = { yarn: 4, cuff: 4, time: 4, value: 4, gold: 4, calm: 4 };
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * p)];
for (const [name, bot] of Object.entries(BOTS)) {
  for (const [ul, upg] of [['0', zero], ['满', max]]) {
    const sc = [], so = [], bu = [], pf = [], dr = [];
    for (let i = 0; i < N; i++) { const s = play(bot, upg, i * 7919 + 13); sc.push(s.score); so.push(s.cashed); bu.push(s.bursts); pf.push(s.perfects / Math.max(1, s.drops)); dr.push(s.drops); }
    const m = a => (a.reduce((x, y) => x + y, 0) / a.length);
    const st = R.STARS.map(t => (sc.filter(x => x >= t).length / N * 100).toFixed(0) + '%').join('/');
    console.log(`${name.padEnd(7)} 升级${ul} 分 中位${pct(sc, .5)} p10 ${pct(sc, .1)} p90 ${pct(sc, .9)} | 袜${m(so).toFixed(1)} 炸${m(bu).toFixed(2)} 正中${(m(pf) * 100).toFixed(0)}% 投${m(dr).toFixed(0)} | 星≥ ${st}`);
  }
}
// 升级进度：普通玩家多少局买满
for (const name of ['avg', 'bad', 'pro']) {
  const runs = [];
  for (let k = 0; k < 20; k++) {
    const upg = { ...zero }; let wallet = 0, n = 0;
    while (n < 200) {
      n++; const s = play(BOTS[name], upg, k * 1000 + n); wallet += R.coinsFor(s.score);
      for (;;) { // 买最便宜的
        let bestId = null, c = 1e9;
        for (const id of R.UPG_IDS) if (upg[id] < R.MAXLV && R.UPG[id].cost[upg[id]] < c) { c = R.UPG[id].cost[upg[id]]; bestId = id; }
        if (!bestId || wallet < c) break; wallet -= c; upg[bestId]++;
      }
      if (R.UPG_IDS.every(id => upg[id] >= R.MAXLV)) break;
    }
    runs.push(n);
  }
  console.log(`${name} 买满局数 中位 ${pct(runs, .5)}（${Math.min(...runs)}–${Math.max(...runs)}）`);
}
