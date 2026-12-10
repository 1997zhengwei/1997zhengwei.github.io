// node tools/check.mjs — two bot pigeons fly the real rules for up to an hour of game time:
//   careful: loads 3–4 letters per trip, buys speed/wings first
//   greedy : fills the bag every time, buys bigger bags first
// Prints time to the first living street, each district unlock, the whole city, plus
// deliveries, chains, drops (lines / cats / crows) and coins.
import { create, step, buy, goal, capOf, HOUSES, SLOTS, STREETS, PILES, PERCHES, DISTRICTS, UPGRADES, TARGETS, groundH, housesNear, roofAt, clamp } from '../src/rules.mjs';

const DT = 1 / 30;
const MIN = Number(process.env.MIN || 60);
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function safeAlt(s, x, z) {
  let top = groundH(x, z);
  for (const H of housesNear(x, z)) top = Math.max(top, H.base + H.h + H.roof);
  return top;
}
// a "normal player": reacts every 0.25 s, steers gently, misjudges heights a little
let altErr = 0;
function pilot(s, tx, ty, tz, near = 22) {
  const P = s.p;
  const want = Math.atan2(tx - P.x, tz - P.z);
  let dy = want - P.yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const sx = clamp(-dy * 1.3, -0.7, 0.7) + (Math.random() - 0.5) * 0.25;
  ty += altErr;
  const dist = Math.hypot(tx - P.x, tz - P.z);
  // look ahead for roofs on the way
  let ahead = 0;
  for (const k of [4, 9, 14]) ahead = Math.max(ahead, safeAlt(s, P.x + Math.sin(P.yaw) * k, P.z + Math.cos(P.yaw) * k));
  let alt = dist > near ? Math.max(ty, ahead + 2.5) : Math.max(ty, dist > 6 ? ahead + 1 - (near - dist) * 0.2 : ty);
  if (dist < 8) alt = ty;
  const err = alt - P.y;
  const sy = clamp(-err * 0.16, -1, 1);
  return { sx, sy, hold: true };
}
function runBot(kind) {
  const s = create();
  let t = 0;
  const marks = { firstDel: null, firstAlive: null, unlock: [], city: null, buddies: [] };
  const hits = {};
  let want = kind === 'greedy' ? 99 : 3;
  let mode = 'go',
    lastPos = { x: 0, z: 0 },
    stuckT = 0,
    unstick = 0,
    perchWait = 0,
    chains = [],
    earned = 0;
  const order = kind === 'greedy' ? ['bag', 'bag', 'wing', 'bag', 'stam', 'wing', 'bag', 'speed', 'wing', 'bag', 'stam', 'speed', 'wing', 'speed', 'stam', 'speed', 'wing', 'stam'] : ['speed', 'wing', 'bag', 'stam', 'speed', 'wing', 'bag', 'stam', 'speed', 'wing', 'bag', 'speed', 'stam', 'wing', 'bag', 'stam', 'wing'];
  let oi = 0,
    react = 0,
    held = { sx: 0, sy: 0, hold: false },
    hesitate = 0;
  while (t < MIN * 60) {
    // shopping between trips
    if (oi < order.length && buy(s, order[oi])) oi++;
    if (kind === 'careful') want = Math.min(capOf(s), 3 + Math.floor(s.up.bag / 2));
    const P = s.p;
    let inp = { sx: 0, sy: 0, hold: false };
    const g = goal(s);
    if (!g && !s.letters.length) break;
    const D = g ? STREETS[g.st].d : 0;
    const pileI = PILES.findIndex((p) => p.d === D);
    const pile = PILES[pileI];
    const pq = PERCHES.find((q) => q.kind === 'pile' && q.pile === pileI);
    if (s.perch) {
      perchWait += DT;
      const ready = s.letters.length >= Math.min(want, capOf(s)) || (s.perch.kind === 'pile' && perchWait > 3.5) || s.perch.kind !== 'pile';
      if (ready && s.letters.length) inp = { sx: 0.4, sy: 0, hold: true };
      else if (ready && !s.letters.length && s.perch.kind !== 'pile') inp = { sx: 0.4, sy: 0, hold: true };
      else if (!s.letters.length && perchWait > 5) inp = { sx: 0.4, sy: 0, hold: true };
    } else {
      perchWait = 0;
      // catch falling letters
      const dr = s.drops.filter((q) => Math.hypot(q.x - P.x, q.z - P.z) < 18)[0];
      // run from the crow
      if (s.crow.st === 'chase' && Math.hypot(s.crow.x - P.x, s.crow.z - P.z) < 14) inp = { sx: 0, sy: 1, hold: true };
      else if (dr) inp = pilot(s, dr.x, dr.y, dr.z, 6);
      else if (s.letters.length === 0) {
        inp = pilot(s, pq.x, pq.y + 1, pq.z, 14);
        if (Math.hypot(pq.x - P.x, pq.y - P.y, pq.z - P.z) < 9) inp.tap = true;
      } else {
        // nearest carried letter
        let best = null,
          bd = 1e9;
        for (const l of s.letters) {
          const H = SLOTS[l.h];
          const d = Math.hypot(H.win.x - P.x, H.win.z - P.z);
          if (d < bd) (bd = d), (best = H);
        }
        inp = pilot(s, best.win.x, best.win.y, best.win.z);
      }
      if (unstick > 0) {
        unstick -= DT;
        inp = { sx: 0.8, sy: -1, hold: true };
      }
      if ((stuckT += DT) > 3) {
        if (Math.hypot(P.x - lastPos.x, P.z - lastPos.z) < 6) unstick = 1.2;
        lastPos = { x: P.x, z: P.z };
        stuckT = 0;
      }
    }
    // reaction time: inputs only change every 0.25 s; a short look-around after each delivery
    if ((react -= DT) <= 0) {
      react = 0.25;
      held = inp;
    } else if (inp.tap) held = { ...held, tap: true };
    if (hesitate > 0) {
      hesitate -= DT;
      held = { ...held, sx: 0.15 };
    }
    step(s, DT, held);
    held = { ...held, tap: false };
    t += DT;
    for (const e of s.ev) {
      if (e.k === 'deliver') {
        if (marks.firstDel == null) marks.firstDel = t;
        chains.push(e.chain);
        earned += e.got;
        if (!e.buddy) {
          hesitate = 0.9;
          altErr = (Math.random() - 0.5) * 3;
        }
      }
      if (e.k === 'alive' && marks.firstAlive == null) marks.firstAlive = t;
      if (e.k === 'alive' && e.buddy) marks.buddies.push(fmt(t));
      if (e.k === 'unlock') marks.unlock.push(`${DISTRICTS[e.d].name}@${fmt(t)}`);
      if (e.k === 'hit' || e.k === 'snatch' || e.k === 'bonk') {
        const key = e.k === 'hit' ? e.kind : e.k;
        hits[key] = (hits[key] || 0) + 1;
      }
    }
    s.ev.length = 0;
    if (s.alive.size === STREETS.length && marks.city == null) {
      marks.city = t;
      break;
    }
  }
  const avgChain = chains.length ? (chains.reduce((a, b) => a + b, 0) / chains.length).toFixed(2) : 0;
  console.log(`\n== ${kind} bot ==`);
  console.log(`first delivery ${marks.firstDel != null ? marks.firstDel.toFixed(1) + 's' : '-'}, first street alive ${marks.firstAlive != null ? fmt(marks.firstAlive) : '-'}`);
  console.log(`unlocks: ${marks.unlock.join('  ') || '-'}`);
  console.log(`whole city: ${marks.city != null ? fmt(marks.city) : 'not yet (' + s.alive.size + '/' + STREETS.length + ' streets, ' + s.del.size + '/' + TARGETS.length + ' houses)'} `);
  console.log(`buddies joined at: ${marks.buddies.join(', ')}`);
  console.log(`deliveries ${s.stats.del}, avg chain ×${avgChain}, best ×${s.stats.best}, delivery coins ${earned}, coins left ${s.coins}, upgrades ${JSON.stringify(s.up)}`);
  console.log(`letters dropped ${s.stats.drops}, re-caught ${s.stats.catches}; hits ${JSON.stringify(hits)}`);
  return { s, marks };
}
runBot('careful');
runBot('greedy');
