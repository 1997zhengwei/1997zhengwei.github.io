// node tools/check.mjs — two bots play the real rules and report the pacing.
//  careful: extends to the nearest unserved station, never boosts, buys springs early.
//  greedy : threads stations into loops, closes them, boosts all the time, buys speed.
// Prints: first delivery, first town upgrade (stage 2), second line, all stations connected,
// coins/min, derails.
import { nearRails, create, step, planStroke, commitStroke, pickStart, endInfo, buy, price, STATIONS, CFG, UPG, tapTrain, tapHerd, tapRock, connectedCount, trainLen, samplePath, dangerOf } from '../src/rules.mjs';

const DT = 1 / 15;
const MIN = Number(process.env.MIN || 50);
function strokeTo(a, b, step = 3) {
  const out = [], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.ceil(d / step));
  for (let i = 1; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  return out;
}
// a gentle stroke: first keep going along the end tangent, then curve toward the target
function gentle(e, b, lead = 14) {
  const m = [e.x + e.tx * lead, e.z + e.tz * lead];
  return [...strokeTo([e.x, e.z], m), ...strokeTo(m, b)];
}
function run(kind, seed = 1) {
  const s = create(undefined, seed);
  const log = {};
  const mark = (k) => { if (log[k] == null) log[k] = +(s.t / 60).toFixed(2); };
  let think = 0, tap = 0, reactH = {}, reactR = {};
  const unserved = () => STATIONS.filter((st) => !s.stations[st.id].served);
  const isGreedy = kind === 'greedy';
  for (let t = 0; t < MIN * 60; t += DT) {
    step(s, DT);
    for (const e of s.ev) {
      if (e.type === 'arrive' && e.off) mark('firstDelivery');
      if (e.type === 'stage' && e.stage >= 2) mark('firstUpgrade');
      if (e.type === 'stage' && e.stage >= 4) mark('firstBigTown');
      if (e.type === 'derail' && process.env.DBG) { const L = s.lines[e.li]; console.log('derail', kind, (s.t/60).toFixed(2), e.x.toFixed(0), e.z.toFixed(0), 'k', samplePath(L.path, L.train.u).k.toFixed(3), 'u', L.train.u.toFixed(1), '/', L.path.len.toFixed(0), L.closed); }
    }
    s.ev.length = 0;
    for (const h of s.herds) if (h.state === 'graze' && nearRails(s, h.x, h.z, 4)) log.cowOnRail = (log.cowOnRail || 0) + DT;
    // hazards: react after ~3 s
    for (const h of s.herds) if (h.state === 'block') { reactH[h.id] = (reactH[h.id] || 0) + DT; if (reactH[h.id] > 3) { tapHerd(s, h.id); reactH[h.id] = 0; } }
    for (const r of s.rocks) { reactR[r.id] = (reactR[r.id] || 0) + DT; if (reactR[r.id] > 4) tapRock(s, r.id); }
    // greedy boosts whenever the next ~25 m look straight (the boost lasts longer than that…)
    if (isGreedy && (tap -= DT) <= 0) {
      tap = 1;
      s.lines.forEach((L, i) => {
        const tr = L.train;
        if (!tr || tr.state !== 'run' || tr.boost > 0) return;
        let ok = true;
        for (let a = 0; a <= 40; a += 2) if (dangerOf(s, samplePath(L.path, tr.u + tr.dir * a).k) > 0) ok = false;
        if (ok) tapTrain(s, i);
      });
    }
    if ((think -= DT) > 0) continue;
    think = s.t < 30 ? 2 : 4;
    if (connectedCount(s) === STATIONS.length) mark('allConnected');
    if (s.lines.length >= 2) mark('secondLine');
    if (s.lines.length >= 3) mark('thirdLine');
    // first line: the tutorial pair
    const L0 = s.lines[0];
    if (!L0.pieces.length && s.t > 6) {
      const ref = pickStart(s, STATIONS[0].x, STATIONS[0].z);
      const p = planStroke(s, ref, strokeTo([STATIONS[0].x, STATIONS[0].z], [STATIONS[1].x, STATIONS[1].z]));
      commitStroke(s, p);
      continue;
    }
    // shopping
    const want = isGreedy ? ['boiler', 'car', 'line', 'tank', 'spring'] : ['spring', 'line', 'car', 'tank', 'boiler'];
    const freeLine = s.lines.some((L) => !L.pieces.length);
    const left = unserved();
    if (s.track < 70 && left.length && s.coins >= price(s, 'track')) { buy(s, 'track'); continue; }
    if (s.t > 120) for (const id of want) {
      const p = price(s, id);
      if (id === 'line' && (freeLine || !left.length)) continue;
      if (id === 'boiler' && !isGreedy && (s.upg.spring || 0) < 2) continue;
      if (p < Infinity && s.coins >= p + (id === 'line' ? 0 : 40)) { buy(s, id); break; }
    }
    if (!left.length) continue;
    // build: pick the cheapest (end or free-line station) → unserved station move
    let best = null;
    s.lines.forEach((L, li) => {
      if (L.closed || !L.path) return;
      const nst = L.stops.length;
      const maxStops = s.lines.length < 3 ? (isGreedy ? 7 : 6) : 99;
      for (const end of [0, 1]) {
        const e = endInfo(L, end);
        // greedy: close the loop when the line is long enough and the ends are close
        if (isGreedy && nst >= 5 && end === 1) {
          const o = endInfo(L, 0), d = Math.hypot(o.x - e.x, o.z - e.z);
          if (d < 170) { const c = { d: d * 0.3, ref: { kind: 'end', li, end }, to: [o.x, o.z], close: true }; if (!best || c.d < best.d) best = c; }
        }
        if (nst >= maxStops) continue;
        for (const st of left) {
          const dx = st.x - e.x, dz = st.z - e.z, d = Math.hypot(dx, dz);
          const fwd = (dx * e.tx + dz * e.tz) / d;
          const cost = d * (1.4 - fwd * 0.4);
          if (!best || cost < best.d) best = { d: cost, ref: { kind: 'end', li, end }, to: [st.x, st.z], e };
        }
      }
    });
    if (freeLine) {
      const li = s.lines.findIndex((L) => !L.pieces.length);
      for (const st of STATIONS) {
        if (!s.stations[st.id].served) continue;
        for (const t of left) {
          const d = Math.hypot(t.x - st.x, t.z - st.z);
          if (!best || d * 0.8 < best.d) best = { d: d * 0.8, ref: { kind: 'station', li, st: st.id }, from: [st.x, st.z], to: [t.x, t.z] };
        }
      }
    }
    if (!best) continue;
    let raw;
    if (best.ref.kind === 'end') { const e = endInfo(s.lines[best.ref.li], best.ref.end); raw = best.close ? gentle(e, best.to, 26) : gentle(e, best.to, isGreedy ? 8 : 16); }
    else raw = strokeTo(best.from, best.to);
    const p = planStroke(s, best.ref, raw);
    if (!p || !p.ok) continue;
    if (p.cut) { if (s.coins >= price(s, 'track')) buy(s, 'track'); continue; } // wait for more rail
    if (!isGreedy && p.danger.some((d) => d === 2)) {
      // careful bot redraws with a wider sweep
      const e = endInfo(s.lines[best.ref.li], best.ref.end);
      const p2 = e && planStroke(s, best.ref, gentle(e, best.to, 30));
      if (p2 && p2.ok && !p2.cut) { commitStroke(s, p2); continue; }
    }
    commitStroke(s, p);
  }
  const mins = s.t / 60;
  return { kind, ...log, cowOnRail: +(log.cowOnRail || 0).toFixed(1), connected: connectedCount(s) + '/' + STATIONS.length, coinsPerMin: Math.round(s.stats.earned / mins), delivered: s.stats.delivered, derails: s.stats.derails, laps: s.stats.laps, built: Math.round(s.stats.built), upg: JSON.stringify(s.upg), stages: s.stations.map((x) => x.stage).join(''), best: s.best };
}
for (const k of ['careful', 'greedy']) for (const seed of [1, 2]) console.log(JSON.stringify(run(k, seed)));
