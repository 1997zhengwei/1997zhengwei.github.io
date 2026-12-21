// 机器人标定：node tools/sim.mjs [局数]
// 贪心机器人：挑"这一爪的价值 ÷ 路程时间"最高的点飞过去放爪；货舱快满或快天亮就回仓库
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../rules.js');
const N = +process.argv[2] || 20;

function grabValue(g, x, z) {
  const s = g.s, cr = g.clawR(), room = g.cap() - s.load;
  const near = s.objs.filter(o => !o.gone && (!o.hole || ((o.ph % o.cycle) / o.cycle) < .5) && Math.hypot(o.x - x, o.z - z) < cr + o.r * .6);
  const ok = near.filter(o => o.w <= s.lv);
  const big = ok.filter(o => o.w >= 4).sort((a, b) => b.v - a.v);
  const fit = big.filter(o => o.w <= room); if (fit.length) return fit[0].v;
  let v = 0, r = room; for (const o of ok.filter(o => o.w < 4).sort((a, b) => b.v - a.v)) if (o.w <= r) { v += o.v; r -= o.w }
  return v;
}
function play(upg, bot) {
  const g = R.create({ upg, seed2: Math.floor(Math.random() * 1e9) }); const s = g.s, dt = 1 / 60;
  let target = null, retarget = 0; const lvT = {};
  while (s.phase === 'play') {
    retarget -= dt;
    if (s.claw === 'fly') {
      const home = Math.hypot(s.x, s.z), needHome = s.time < home / g.cfg.speed + 1.5 || s.load >= g.cap() * bot.full;
      if (needHome && s.cargo.length) { target = { x: 0, z: 0, home: 1 } }
      else if (!target || retarget <= 0 || target.home) {
        retarget = bot.think; let best = null, bs = 0;
        for (const o of s.objs) { if (o.gone || o.w > s.lv) continue; const d = Math.hypot(o.x - s.x, o.z - s.z); if (d > 40) continue;
          const v = grabValue(g, o.x, o.z); if (v <= 0) continue; const sc = v / (d / g.cfg.speed + 1.1); if (sc > bs) { bs = sc; best = o } }
        target = best ? { x: best.x, z: best.z, o: best } : { x: 0, z: 0, home: 1 };
      }
      if (target.o && !target.o.gone) { target.x = target.o.x; target.z = target.o.z }
      const dx = target.x - s.x, dz = target.z - s.z, d = Math.hypot(dx, dz);
      if (target.home) g.setMove(dx / Math.max(d, .01) * bot.k, dz / Math.max(d, .01) * bot.k);
      else if (d < .35 + bot.err) { g.setMove(0, 0); g.drop(); target = null }
      else g.setMove(dx / d * Math.min(bot.k, d), dz / d * Math.min(bot.k, d));
    }
    g.step(dt); g.ev.length = 0;
    if (!lvT[s.lv]) lvT[s.lv] = Math.round(s.t);
  }
  return { gold: s.gold, lv: s.lv, lvT, caught: s.caught };
}
const zero = { speed: 0, claw: 0, cargo: 0, time: 0, start: 0 }, half = { speed: 2, claw: 2, cargo: 2, time: 2, start: 2 }, max = { speed: 4, claw: 4, cargo: 4, time: 4, start: 4 };
const BOTS = { 普通: { think: .8, full: .85, err: .3, k: .85 }, 慢: { think: 2.2, full: .95, err: .6, k: .65 } };
for (const [bn, bot] of Object.entries(BOTS)) for (const [un, upg] of [['0', zero], ['半', half], ['满', max]]) {
  const rs = []; for (let i = 0; i < N; i++) rs.push(play(upg, bot));
  const gs = rs.map(r => r.gold).sort((a, b) => a - b), lv = rs.map(r => r.lv).sort((a, b) => a - b);
  const t = {}; for (const r of rs) for (const k in r.lvT) (t[k] = t[k] || []).push(r.lvT[k]);
  const st = R.STARS.map(q => Math.round(rs.filter(r => r.gold >= q).length / N * 100) + '%').join('/');
  console.log(`${bn}${un} 金 中位${gs[N >> 1]} (p10 ${gs[Math.floor(N * .1)]} p90 ${gs[Math.floor(N * .9)]}) 最终吨位 ${lv[N >> 1]} 星 ${st} | 升到各吨位的秒数 ` + Object.keys(t).sort().map(k => k + ':' + t[k].sort((a, b) => a - b)[t[k].length >> 1]).join(' '));
}
// 买满升级要几晚（普通）
const runs = [];
for (let k = 0; k < 6; k++) { const u = { ...zero }; let w = 0, n = 0; while (n < 80) { n++; const r = play(u, BOTS.普通); const st = R.STARS.filter(q => r.gold >= q).length; w += R.coinsFor(r.gold, st);
  for (;;) { let b = null, c = 1e9; for (const id of R.UPG_IDS) if (u[id] < R.MAXLV && R.UPG[id].cost[u[id]] < c) { c = R.UPG[id].cost[u[id]]; b = id } if (!b || w < c) break; w -= c; u[b]++ }
  if (R.UPG_IDS.every(id => u[id] >= R.MAXLV)) break } runs.push(n) }
console.log('普通买满需要的夜数', runs.sort((a, b) => a - b).join(','));
