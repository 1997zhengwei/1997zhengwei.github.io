// node tools/check.mjs [nights] — static checks + a bot that plays a run of nights (v0.2).
// The bot sneaks behind people and BOOs; it banks fear at the haunted house when the belly
// is ≥ 70% (or ≥ 30% while hunted), sometimes spends a full belly on a 超级BOO near a crowd,
// lies in wait as a disguise near walking routes, and buys upgrades between nights.
import { create, step, nextNight, NIGHT, STAMPS, booRadius, isBehind, grannySees, LV, UP_COST, nearHaunt, inBeam, PHASE_LV, HAUNTS, SPOTS, toSave, bellyFrac, nearestBank, megaReady, megaRadius, MEGA_HOLD, hauntedCount, UP_KEYS, buy, upCost, HOUSE_HAUNT } from '../src/rules.mjs';
import { NAV, SOLIDS, HOUSES, TREES, GRAVES, pathTo, clearance, SPAWN, HOME_DOOR, GHOST_TAGS } from '../src/world.mjs';

const NIGHTS = +(process.argv[2] || 16);
const ok = NAV.nodes.filter((n) => n.ok).length;
console.log(`world: ${HOUSES.length} houses, ${SOLIDS.length} solids, ${TREES.length} trees, ${GRAVES.length} graves, nav ${ok}/${NAV.nodes.length} nodes, ${SPOTS.length} spots, ${HAUNTS.length} haunt spots; a house turns at ${HOUSE_HAUNT} fear`);
let bad = 0;
for (const sp of SPOTS) if (clearance(sp.x, sp.z, ['house', 'fence', 'fountain', 'tree', 'grave', 'cart', 'bus', 'home']) < 0.2) (console.log('spot blocked', sp), bad++);
if (clearance(SPAWN.x, SPAWN.z, GHOST_TAGS) < 0.5) (console.log('spawn blocked'), bad++);
console.log('path spawn → fountain:', pathTo(SPAWN.x, SPAWN.z, 0, 14).length, 'steps; fountain → bank door:', pathTo(0, 14, HOME_DOOR.x, HOME_DOOR.z).length);

const s = create({});
if (process.argv[3]) s.seed += +process.argv[3] * 977; // another town shuffle for nights 2+
const canScare = (p) => p.state !== 'panic' && p.state !== 'faint' && p.imm <= 0;
const dt = 1 / 30;
let path = null,
  pathT = 0,
  target = null,
  holdT = 0,
  mode = 'hunt',
  megaHold = 0,
  fleePath = null,
  fleeT = 0;
const steer = (g, pth) => {
  while (pth.length > 1 && Math.hypot(pth[0].x - g.x, pth[0].z - g.z) < 0.6) pth.shift();
  const t = pth[0];
  const dx = t.x - g.x,
    dz = t.z - g.z,
    d = Math.hypot(dx, dz) || 1;
  return d > 0.2 ? { x: dx / d, z: dz / d } : { x: 0, z: 0 };
};
const route = (g, x, z) => (s.lv >= PHASE_LV ? [{ x, z }] : pathTo(g.x, g.z, x, z));
let fullNight = 0;
const rows = [];
const curve = [];
for (let night = 1; night <= NIGHTS; night++) {
  const lv0 = s.lv;
  let beamT = 0;
  mode = 'hunt';
  while (s.phase === 'night') {
    const g = s.g;
    const inp = { x: 0, z: 0, hold: false, haunt: false, disguise: false };
    const seer = s.hunters.find((h) => inBeam(s, h));
    const hunted = s.hunters.some((h) => h.state === 'chase' || h.state === 'alert');
    const bf = bellyFrac(s);
    if (megaHold > 0) {
      // finishing a 超级BOO
      megaHold -= dt;
      inp.hold = megaHold > 0;
    } else if (g.disguise) {
      // lying in wait: pop out when someone is right there
      if (s.people.some((p) => canScare(p) && Math.hypot(p.x - g.x, p.z - g.z) < 1.9)) inp.hold = true;
    } else if (seer) {
      if (!fleePath || (fleeT -= dt) <= 0) {
        fleeT = 1;
        let best = null,
          bw = -Infinity;
        for (const n of NAV.nodes) {
          if (!n.ok) continue;
          const d = Math.hypot(n.x - g.x, n.z - g.z);
          if (d < 4 || d > 12) continue;
          const w = Math.hypot(n.x - seer.x, n.z - seer.z) - d * 0.5;
          if (w > bw) ((bw = w), (best = n));
        }
        fleePath = best ? route(g, best.x, best.z) : null;
      }
      if (fleePath && fleePath.length) Object.assign(inp, steer(g, fleePath));
    } else if (megaReady(s) && night % 2 === 0 && s.people.filter((p) => canScare(p) && Math.hypot(p.x - g.x, p.z - g.z) < megaRadius(s) * 0.7).length >= 4) {
      megaHold = MEGA_HOLD + 0.15;
      inp.hold = true;
    } else if (bf >= 0.7 || (hunted && bf >= 0.3) || (s.nightT > NIGHT - 14 && bf > 0.25)) {
      // cash in
      if (mode !== 'bank' || !path || (pathT -= dt) <= 0) {
        mode = 'bank';
        pathT = 1.5;
        const b = nearestBank(s);
        path = route(g, b.x, b.z);
      }
      Object.assign(inp, steer(g, path));
    } else {
      if (mode === 'bank') ((mode = 'hunt'), (target = null));
      if ((pathT -= dt) <= 0 || !target || !canScare(target)) {
        pathT = 0.8;
        target = null;
        let bd = Infinity;
        for (const p of s.people) {
          if (!canScare(p) || (p.type === 'granny' && grannySees(p, g.x, g.z))) continue;
          const d = Math.hypot(p.x - g.x, p.z - g.z);
          if (d < bd) ((bd = d), (target = p));
        }
        // nobody close: hide as something and wait for passers-by
        if (target && bd > 7 && g.disguiseCool <= 0 && s.r() < 0.35) inp.disguise = true;
        if (target) path = route(g, target.x - Math.sin(target.face) * 1.2, target.z - Math.cos(target.face) * 1.2);
      }
      if (path && path.length) Object.assign(inp, steer(g, path));
      if (target) {
        const d = Math.hypot(target.x - g.x, target.z - g.z);
        if (d < booRadius(s, 0.6) * 0.8 || holdT > 0) {
          holdT += dt;
          inp.hold = holdT < 0.55;
          if (!inp.hold) ((holdT = 0), (target = null));
        }
      }
      const hs = nearHaunt(s);
      if (hs && !s.haunt && s.g.hauntCool <= 0 && s.people.some((p) => Math.hypot(p.x - hs.x, p.z - hs.z) < 6)) inp.haunt = true;
    }
    step(s, dt, inp);
    if (s.g.inBeam) beamT += dt;
  }
  const st = s.stats;
  if (!fullNight && hauntedCount(s) >= HOUSES.length) fullNight = night;
  rows.push(st);
  console.log(
    `night ${String(night).padStart(2)}${st.finale ? ' 百鬼夜行' : ''}: ${s.people.length} folk ${s.hunters.length} hunters | scared ${st.scared} chain×${st.chain} score ${Math.round(st.score)} | 灵力 +${st.banked} (${st.banks} banks${st.dawnBank ? ', dawn +' + st.dawnBank : ''}) spilt ${Math.round(st.lost)} | mega ${st.mega} ambush ${st.ambush} | houses +${st.houses} = ${hauntedCount(s)}/9${s.streets.n ? ' 北鬼街' : ''}${s.streets.s ? ' 南鬼街' : ''} | lv ${lv0}→${s.lv} beam ${beamT.toFixed(0)}s`,
  );
  // shopping: cheapest upgrade first
  for (;;) {
    const k = UP_KEYS.filter((k) => upCost(s, k) != null && upCost(s, k) <= s.soul).sort((a, b) => upCost(s, a) - upCost(s, b))[0];
    if (!k || !buy(s, k)) break;
  }
  const spent = UP_KEYS.reduce((a, k) => a + UP_COST.slice(0, s.up[k]).reduce((x, y) => x + y, 0), 0);
  curve.push({ night, lv: s.lv, xp: Math.round(s.fear), houses: hauntedCount(s), soul: st.banked, ups: UP_KEYS.reduce((a, k) => a + s.up[k], 0), spent });
  nextNight(s);
}
console.log('\nprogress curve (end of each night):');
console.log('night | lv (xp)        | houses | 灵力 tonight | upgrades bought (of 25)');
for (const c of curve) console.log(`${String(c.night).padStart(5)} | Lv${c.lv} (${String(c.xp).padStart(5)}) ${c.lv < 6 ? '→' + LV[c.lv] : '     '} | ${String(c.houses).padStart(4)}/9 | ${String(c.soul).padStart(6)}      | ${c.ups}`);
const lv6 = curve.find((c) => c.lv >= 6),
  allUp = curve.find((c) => c.ups >= 25),
  firstHouse = curve.find((c) => c.houses > 0);
console.log(`Lv2 on night ${curve.find((c) => c.lv >= 2)?.night}, Lv6 on night ${lv6?.night || '—'}; first haunted house night ${firstHouse?.night}; all 9 on night ${fullNight || '—'}; all upgrades on night ${allUp?.night || '— (' + curve.at(-1).ups + '/25 by night ' + curve.at(-1).night + ')'}`);
console.log(`stamps ${s.stamps.size}/${STAMPS.length}`);
const save = JSON.parse(JSON.stringify(toSave(s)));
if (save.haunted.length !== 9 || typeof save.soul !== 'number') (console.log('FAIL: save'), bad++);
if (rows[0].scared < 8) (console.log('FAIL: too few scares on night 1'), bad++);
if (!rows.some((r) => r.mega)) (console.log('FAIL: no mega BOO'), bad++);
if (!rows.some((r) => r.ambush)) (console.log('FAIL: no ambush'), bad++);
if (!rows.some((r) => r.banks)) (console.log('FAIL: never banked'), bad++);
console.log(bad ? `PROBLEMS: ${bad}` : 'OK: core loop works');
process.exit(bad ? 1 : 0);
