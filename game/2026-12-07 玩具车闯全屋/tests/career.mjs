// Long run: a robot starts from nothing, races, banks, and buys the cheapest thing it can.
// node tests/career.mjs [races]
import { freshMeta, settle, UPGRADES, ITEMS, buyUpgrade, buyItem, starTotal, unlocked, cupOpen, roomStars } from '../src/rules.mjs';
import { ROOMS } from '../src/rooms.mjs';
import { runRace, skills } from './bot.mjs';

const N = +process.argv[2] || 60;
for (const name of ['ok', 'sloppy', 'ace']) {
  const meta = freshMeta(), rows = [];
  let openLiving = 0, openBed = 0, allUp = 0, allBuy = 0; const opened = {};
  for (let i = 1; i <= N; i++) {
    // Play the newest room until it has 3 stars, otherwise rotate through what is open.
    // Highest open cup that still lacks stars, newest room first; else rotate.
    const opts = [];
    for (const r of ROOMS) for (let c = 0; c < 3; c++) if (cupOpen(meta, r, c)) opts.push({ r, c, s: roomStars(meta, r.id)[c] });
    const todo = opts.filter(o => o.s < 3);
    const pick = todo.length ? todo.sort((a, b) => (a.c - b.c) || (ROOMS.indexOf(b.r) - ROOMS.indexOf(a.r)))[0] : opts[i % opts.length];
    const room = pick.r;
    const x = runRace(room.id, meta, { ...skills[name] }, i * 13 + name.length, pick.c);
    const res = settle(meta, x.r);
    if (!openLiving && unlocked(meta, ROOMS[1])) openLiving = i; for (const k of [3, 4]) if (!opened[k] && unlocked(meta, ROOMS[k])) opened[k] = i;
    if (!openBed && unlocked(meta, ROOMS[2])) openBed = i;
    for (;;) {
      const opts = [...UPGRADES.map(u => ({ k: 'u', id: u.id, c: u.cost[meta.gear[u.id]] })), ...ITEMS.filter(it => it.price != null && !meta.owned.includes(it.id)).map(it => ({ k: 'i', id: it.id, c: it.price }))]
        .filter(o => o.c !== undefined && o.c <= meta.coins).sort((a, b) => a.c - b.c);
      if (!opts.length) break;
      const o = opts[0]; o.k === 'u' ? buyUpgrade(meta, o.id) : buyItem(meta, o.id);
    }
    const lv = Object.values(meta.gear).reduce((a, b) => a + b, 0);
    if (!allUp && lv === 20) allUp = i;
    if (!allBuy && lv === 20 && ITEMS.every(it => it.price == null || meta.owned.includes(it.id))) allBuy = i;
    rows.push({ i, room: room.id, place: res.place, earned: res.earned, time: x.time, lv, stars: starTotal(meta) });
  }
  console.log(`== ${name}: living ${openLiving}, bedroom ${openBed}, bathroom ${opened[3]}, garage ${opened[4]}, upgrades maxed race ${allUp || '>' + N}, everything bought race ${allBuy || '>' + N}`);
  for (const [a, b] of [[1, 5], [6, 12], [13, 20], [21, 30], [31, 40], [41, 50], [51, 70]]) {
    const w = rows.filter(r => r.i >= a && r.i <= b); if (!w.length) continue;
    const avg = k => (w.reduce((s, r) => s + r[k], 0) / w.length).toFixed(1);
    const pl = [1, 2, 3, 4].map(p => w.filter(r => r.place === p).length).join('/');
    console.log(`  races ${a}-${b}: places ${pl}  earn ${avg('earned')}  time ${avg('time')}s  | upgrades ${w.at(-1).lv}/20 stars ${w.at(-1).stars}`);
  }
}
