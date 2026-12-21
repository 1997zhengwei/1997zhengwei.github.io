// node tools/sim.mjs [runs] — 机器人试玩 全部关卡，校准难度
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../rules.js');

const runs = +(process.argv[2] || 200);
const G = R.eqGain;

function bot(kind, miss = 0) {
  let plan = null, wait = 0;
  return (g, dt, rnd) => {
    const s = g.s;
    if (s.phase !== 'play') return;
    if (s.jump) { plan = null; return; }
    if (!plan) {
      if (wait <= 0) wait = 0.18 + rnd() * 0.25; // 反应时间
      wait -= dt; if (wait > 0) return;
      let side, k;
      if (kind === 'alt3') { side = -s.side; k = 3; }
      else if (kind === 'alt1') { side = -s.side; k = 1; }
      else if (kind === 'altmix') { side = -s.side; k = 1 + Math.floor(rnd() * 3); }
      else if (kind === 'random') { side = rnd() < .5 ? -1 : 1; k = 1 + Math.floor(rnd() * 3); }
      else {
        // smart：看水平仪 + 预判挂上去之后的歪斜
        let best = null;
        for (const sd of [-1, 1]) for (let kk = 1; kk <= 3; kk++) {
          let m = g.momentAfter(sd, kk);
          // 看得到的预警：风要来了 / 松鼠要换边
          const c = g.cfg();
          if (s.wind.ph === 'warn') m += s.wind.dir * c.wind * 1.5;
          for (const q of s.sq) if (q.st === 'crouch') m -= 2 * q.side * 1.15 * R.lever(q.tier);
          let eq = Math.abs(m * G);
          // 蓄力期间自己脚下那侧会被压得更狠
          const chg = kk === 1 ? 0.1 : kk === 2 ? 0.5 : 0.9;
          const mNow = g.ornMoment() + s.side * (1 + 0.6 * chg) * R.lever(s.tier) + s.wind.f + (s.wind.ph === 'warn' ? s.wind.dir * c.wind * 1.5 : 0);
          eq = Math.max(eq, Math.abs(mNow * G) * 0.9);
          // 树正在往一边甩：落在反方向更稳
          eq += Math.max(0, sd * Math.sign(s.theta)) * Math.abs(s.theta) * 0.35;
          let cost = eq * eq * 0.02 + (eq > 24 ? 40 : 0) - kk * 1.2;
          const to = s.tier + kk; const it = s.items[to];
          if (it && !it.taken && it.side === sd) cost -= 2.5;
          if (s.sq.some(q => q.tier === to && q.side === sd && q.st !== 'fly')) cost -= 4;
          if (!best || cost < best.cost) best = { sd, kk, cost };
        }
        side = best.sd; k = best.kk;
        if (rnd() < miss) { if (rnd() < .5) side = -side; else k = 1 + Math.floor(rnd() * 3); }
      }
      const need = k === 1 ? 0.08 : k === 2 ? (R.K2 + 0.1) * R.CHARGE_T : (R.K3 + 0.12) * R.CHARGE_T;
      plan = { side, need, t: 0 };
      g.press(side);
    } else {
      plan.t += dt;
      if (plan.t >= plan.need) { g.release(); plan = null; }
    }
  };
}

function rngf(seed) { let a = seed; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

const kinds = [['smart', 0], ['smart', .12], ['smart', .25], ['alt3', 0], ['altmix', 0], ['alt1', 0], ['random', 0]];
const levels = process.argv[3] ? process.argv[3].split(',').map(Number) : R.LEVELS.map((_,i)=>i);
for (const li of levels) {
  const L = R.LEVELS[li];
  console.log(`\n=== 树 ${li + 1}  ${L.n} 层  par ${L.par}s`);
  for (const [kind, miss] of kinds) {
    let win = 0, top = 0, time = 0, stars = [0, 0, 0, 0], maxT = 0, score = 0;
    for (let r = 0; r < runs; r++) {
      const g = R.create(li, { seed: 1000 + r * 7 });
      const b = bot(kind, miss), rnd = rngf(99 + r);
      const dt = 1 / 60;
      let t = 0;
      while (g.s.phase === 'play' && t < 240) { b(g, dt, rnd); g.step(dt); g.drain(); t += dt; maxT = Math.max(maxT, Math.abs(g.s.theta)); }
      if (g.s.phase === 'win') { win++; time += g.s.t; stars[g.s.stars]++; score += g.s.score; }
      top += g.s.topples;
    }
    console.log(`${(kind + (miss ? '@' + miss : '')).padEnd(11)} 通关 ${(win / runs * 100).toFixed(0).padStart(3)}%  平均倒 ${(top / runs).toFixed(2)}  用时 ${win ? (time / win).toFixed(1) : '-'}s  星[1/2/3] ${stars[1]}/${stars[2]}/${stars[3]}  分 ${win ? Math.round(score / win) : '-'}`);
  }
}
