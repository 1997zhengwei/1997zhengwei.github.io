// 机器人：沿每关算好的路线拖胡子（带机关时间），检查每关都能拿全礼物到门口。
// 用法：node tools/bot.mjs [房间数=60] [种子数=6]
import * as R from '../src/rules.mjs';

const rooms = +(process.argv[2] || 60), seeds = +(process.argv[3] || 6);
let fail = 0, total = 0, hits = 0, minSpare = Infinity, genFail = 0;
const t0 = Date.now();
for (let sd = 0; sd < seeds; sd++) {
  const seed = 1234567 + sd * 7919;
  for (let n = 1; n <= rooms; n++) {
    let s; try { s = R.createState(n, seed); } catch (e) { genFail++; console.log('GEN FAIL', n, seed); continue; }
    total++;
    const pts = s.level.route; const speed = 3.2, dt = 1 / 60;
    for (let i = 1; i < pts.length && s.status === 'play'; i++) {
      const a = R.tip(s), b = pts[i], d = R.dist(a, b), n2 = Math.max(1, Math.ceil(d / (speed * dt)));
      for (let k = 1; k <= n2 && s.status === 'play'; k++) {
        R.tick(s, dt);
        R.move(s, { x: a.x + (b.x - a.x) * k / n2, y: a.y + (b.y - a.y) * k / n2 });
      }
    }
    const r = R.result(s); hits += s.hits;
    if (s.status !== 'won' || !r.all) { fail++; console.log('FAIL room', n, 'seed', seed, s.status, r, 'left', R.remaining(s).toFixed(2)); }
    else minSpare = Math.min(minSpare, R.remaining(s));
  }
}
console.log(`rooms ${total}  fail ${fail}  genFail ${genFail}  avg hits ${(hits / total).toFixed(2)}  min spare ${minSpare.toFixed(2)}  ${Date.now() - t0}ms`);
