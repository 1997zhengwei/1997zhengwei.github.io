// node tools/check.mjs — a bot plays ~40 minutes of the continuous world with the real rules
// and prints how the colony grows: army, territory, outposts (and when), zones, the castle.
// The bot forages the best food it can lift, delivers to the nearest nest it owns, attacks
// a red nest once its army is ≥ 1.3× the garrison (after soldier training), fights off
// raids it can beat, builds crossings as soon as it can, dodges warning rings and keeps
// buying upgrades.
import { solidAt, VK, create, step, buyLive, colonyOf, carriedNeed, nearestOwned, territory, FOOD, GATES, ZONES, NESTS, UPGRADES, zoneAt, blocked, needOf, speedOf, powerOf, capOf, chambersAt, CHAMBERS } from '../src/rules.mjs';

const DT = 1 / 20;
const MIN = Number(process.env.MIN || 42);
const reachZone = (s) => GATES.filter((g) => s.open[g.id]).length;
function waypoint(s, tx, tz) {
  const L = s.lead;
  const ca = zoneAt(L.z),
    ta = zoneAt(tz);
  if (ca === ta) return [tx, tz];
  const g = ca < ta ? GATES[ca] : GATES[ca - 1];
  const near = ca < ta ? g.z1 + 2.5 : g.z0 - 2.5,
    far = ca < ta ? g.z0 - 2.5 : g.z1 + 2.5;
  if (Math.abs(L.x - g.x) > 1.2 && Math.abs(L.z - near) > 0.6) return [g.x, near];
  return [g.x, far];
}
function steer(s, tx, tz) {
  const L = s.lead;
  let dx = tx - L.x,
    dz = tz - L.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.3) return { x: 0, z: 0 };
  dx /= d;
  dz /= d;
  for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4]) {
    const c = Math.cos(a),
      sn = Math.sin(a);
    const rx = dx * c - dz * sn,
      rz = dx * sn + dz * c;
    if (!solidAt(s, L.x + rx * 3, L.z + rz * 3)) return { x: rx, z: rz };
  }
  return { x: dx, z: dz };
}
const go = (s, x, z) => {
  const [wx, wz] = waypoint(s, x, z);
  return steer(s, wx, wz);
};
function bot(s) {
  const L = s.lead;
  for (const h of [s.bird, s.foot])
    if (h.state === 'warn' && !s.battle) {
      const d = Math.hypot(L.x - h.x, L.z - h.z);
      if (d < h.r + 6) return steer(s, L.x + ((L.x - h.x) / (d || 1)) * 10, L.z + ((L.z - h.z) / (d || 1)) * 10);
    }
  const P = s.free * powerOf(s.up.soldier);
  const reach = reachZone(s);
  // in a fight: stay in while winning, back off when it goes badly
  if (s.battle) {
    const b = s.battle;
    if (P < b.red * 0.6) {
      const h = nearestOwned(s, L.x, L.z);
      return go(s, h.x, h.z);
    }
    return steer(s, b.x, b.z);
  }
  const home = nearestOwned(s, L.x, L.z);
  // carrying: head to the nearest nest you own when the load is big or nothing else fits
  const cn = carriedNeed(s);
  // raids we can beat
  for (const g of s.raids) if (!cn && P >= g.n * 1.3 && zoneAt(g.z) <= reach) return go(s, g.x, g.z);
  // attack the next red nest when strong enough
  if (!cn)
    for (const n of s.nests)
      if (!n.owned && n.zone <= reach && P >= n.g * 1.3 + 4) return go(s, n.x, n.z);
  // the next crossing
  const g = GATES[reach];
  if (g && colonyOf(s) >= g.need + 4 && s.free + cn >= g.need) return go(s, g.x, g.z1 + 3);
  let target = null,
    bs = 0;
  for (const f of s.ground) {
    if (f.zone > reach) continue;
    if (s.nests.some((n) => !n.owned && Math.hypot(f.x - n.x, f.z - n.z) < n.r + 3)) continue;
    const need = needOf(f.kind, s.up.strength);
    if (need > s.free) continue;
    const hn = nearestOwned(s, f.x, f.z);
    const d = Math.hypot(f.x - L.x, f.z - L.z) + Math.hypot(f.x - hn.x, f.z - hn.z) * 0.5 + Math.abs(f.zone - zoneAt(L.z)) * 40;
    const sc = (FOOD[f.kind].v * VK) / (d + 20);
    if (sc > bs) (bs = sc), (target = f);
  }
  if (cn > 0 && (!target || cn >= colonyOf(s) * 0.6 || Math.hypot(target.x - L.x, target.z - L.z) > 45)) return go(s, home.x, home.z);
  if (target) return go(s, target.x, target.z);
  return go(s, home.x, home.z - 20);
}
function shop(s) {
  for (let k = 0; k < 4; k++) {
    const full = colonyOf(s) >= s.cap - 6;
    const order = full ? ['cap', 'soldier', 'strength', 'speed', 'dodge', 'scout'] : ['soldier', 'strength', 'cap', 'speed', 'dodge', 'scout'];
    let did = false;
    for (const id of order) if (buyLive(s, id)) {
      did = true;
      break;
    }
    if (!did) break;
  }
}

const s = create({});
const marks = [];
let next = 60,
  k = 0;
const t0 = Date.now();
console.log(' 分钟 | 蚂蚁 | 上限 | 存粮 | 领地 | 前哨 | 区域 | 巢室 | 升级');
while (s.played < MIN * 60 && k++ < MIN * 60 * 25) {
  step(s, DT, bot(s));
  for (const e of s.ev) {
    if (e.k === 'capture') marks.push(`${(s.played / 60).toFixed(1)}分 拿下${NESTS.find((n) => n.id === e.nest).name}(损失${e.lost})`);
    if (e.k === 'built') marks.push(`${(s.played / 60).toFixed(1)}分 搭成${GATES.find((g) => g.id === e.id).name}`);
    if (e.k === 'defeat') marks.push(`${(s.played / 60).toFixed(1)}分 打输了(敌剩${e.red})`);
    if (e.k === 'raidWon') marks.push(`${(s.played / 60).toFixed(1)}分 打退偷袭`);
    if (e.k === 'raided') marks.push(`${(s.played / 60).toFixed(1)}分 被偷了${e.took}粮`);
  }
  s.ev.length = 0;
  if (Math.floor(s.played) % 15 === 0) shop(s);
  if (s.played >= next) {
    next += 300;
    const own = s.nests.filter((n) => n.owned).length - 1;
    console.log(`${String(Math.round(s.played / 60)).padStart(5)} | ${String(colonyOf(s)).padStart(4)} | ${String(s.cap).padStart(4)} | ${String(s.stored).padStart(5)} | ${String(Math.round(territory(s) * 100)).padStart(3)}% | ${own}/${NESTS.length - 1} | ${ZONES.slice(0, reachZone(s) + 1).map((z) => z.name.slice(0, 2)).join('')} | ${chambersAt(s.stored)}/8 | ${UPGRADES.map((u) => u.id.slice(0, 2) + s.up[u.id]).join(' ')}`);
  }
}
marks.forEach((m) => console.log('  ' + m));
const castle = s.captures.castle;
console.log(`城堡: ${castle ? (castle / 60).toFixed(1) + ' 分钟拿下' : '没拿下'} · 永久损失 ${s.dead} 只 · 最大一趟 ${s.stats.best} · 用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
console.log(castle && castle / 60 < 50 && castle / 60 > 25 ? '核心循环 OK' : '节奏需要调');
