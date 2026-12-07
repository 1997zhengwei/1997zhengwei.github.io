// From nothing: run, bank, buy the cheapest thing (cars count). node tests/career.mjs [runs]
import { freshMeta, settle, UPGRADES, CARS, PAINTS, buyUpgrade, buyCar, buyPaint } from '../src/rules.mjs';
import { runOnce, skills } from './bot.mjs';
const N = +process.argv[2] || 60;
for (const name of ['ok', 'sloppy', 'good']) {
  const meta = freshMeta(), rows = []; let allUp = 0, allCars = 0, all = 0;
  for (let i = 1; i <= N; i++) {
    // Drive the newest car owned.
    meta.car = meta.cars[meta.cars.length - 1];
    const x = runOnce(meta, skills[name], i * 17 + name.length, 300), res = settle(meta, x.s);
    for (;;) {
      const opts = [...UPGRADES.map(u => ({ k: 'u', id: u.id, c: u.cost[meta.gear[u.id]] })), ...CARS.filter(c => !meta.cars.includes(c.id)).map(c => ({ k: 'c', id: c.id, c: c.price })), ...PAINTS.filter(p => p.price != null && !meta.paints.includes(p.id)).map(p => ({ k: 'p', id: p.id, c: p.price }))]
        .filter(o => o.c !== undefined && o.c <= meta.coins).sort((a, b) => a.c - b.c);
      if (!opts.length) break; const o = opts[0]; o.k === 'u' ? buyUpgrade(meta, o.id) : o.k === 'c' ? buyCar(meta, o.id) : buyPaint(meta, o.id);
    }
    const lv = Object.values(meta.gear).reduce((a, b) => a + b, 0);
    if (!allUp && lv === 20) allUp = i; if (!allCars && meta.cars.length === CARS.length) allCars = i;
    if (!all && lv === 20 && meta.cars.length === CARS.length && PAINTS.every(p => p.price == null || meta.paints.includes(p.id))) all = i;
    rows.push({ i, t: res.time, earn: res.earned, wrecks: res.wrecks, stars: res.stars, lv });
  }
  console.log(`== ${name}: all cars run ${allCars || '>' + N}, upgrades maxed ${allUp || '>' + N}, everything ${all || '>' + N}`);
  for (const [a, b] of [[1, 5], [6, 15], [16, 30], [31, 45], [46, 60], [61, 90]]) { const w = rows.filter(r => r.i >= a && r.i <= b); if (!w.length) continue; const avg = k => (w.reduce((s, r) => s + r[k], 0) / w.length).toFixed(0); console.log(`  runs ${a}-${b}: time ${avg('t')}s earn ${avg('earn')} wrecks ${avg('wrecks')} stars ${avg('stars')} | upgrades ${w.at(-1).lv}/20`); }
}
