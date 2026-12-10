// Autopilot: drives the rivals, and the test robots drive the player car with it.
// skill.err = steering wobble, skill.greed = how often it detours for a part, skill.late = sloppy hands,
// skill.lane = preferred lane, skill.noDrift = never holds a slide, skill.sc = takes shortcuts (0..1).
import { frameAt, sdiff, wrap } from './track.mjs';
import { TIERS, pathOf, posOf } from './rules.mjs';

const fr = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] };
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export function makePilot(skill = { err: 0.1 }) {
  let wob = 0, t = 0;
  return function pilot(c, r) {
    const P = pathOf(r, c), pos = posOf(c), main = c.br < 0, T = TIERS[c.tier], L = r.F.L;
    t += 1 / 120;
    const v = c.v, look = 3 + v * 0.4;
    const at = s => frameAt(P, main ? s : Math.min(P.L - 0.1, s), fr);
    let kNear = 0, kFar = 0;
    for (let i = 0; i < 4; i++) kNear += at(pos + v * 0.12 + i * 0.8).k / 4;
    for (let i = 0; i < 6; i++) kFar += at(pos + look + i * 2).k / 6;
    const w = at(pos + look).w, halfW = w / 2 - T.half - 0.4;
    let target = main ? Math.max(-1, Math.min(1, kFar * 14)) * halfW * 0.6 + (skill.lane || 0) * halfW * 0.35 : 0;
    let calm = false, want = null;
    if (main) {
      const sc = r.F.shortcut;
      if (sc && c.tier >= sc.tier && hash(c.lap + 3, skill.seed || 1) < (skill.sc ?? 0.85)) {
        const ds = sdiff(c.s, sc.a + sc.gate, L);
        if (ds > 0 && ds < 60) { want = sc.dmA; calm = ds < 25; }
      }
      // Parts: detour for some of them (the same choice every frame).
      if (want === null && r.t > (r.tutorial ? 6 : 0)) {
        let best = null, bestDs = 1e9;
        const scan = (p, i, loose) => {
          if ((loose ? !p.on : p.off[c.id] > 0) || p.br !== -1 || p.h > 1.5) return;
          const ds = sdiff(c.s, p.s, L);
          if (ds < 2 || ds > look + 16 || ds > bestDs) return;
          if (hash(i * 7 + (loose ? 999 : 0) + c.lap * 31, skill.seed || 1) > (skill.greed ?? 0.5)) return;
          if (Math.abs(p.d - c.d) > ds * 0.9 + 1) return; // too late to reach it
          best = p; bestDs = ds;
        };
        r.parts.forEach((p, i) => scan(p, i, false)); r.loose.forEach((p, i) => scan(p, i, true));
        if (best) want = best.d;
      }
      if (want !== null) target = want;
      // A slower car right in the way: go round it.
      for (const o of r.cars) {
        if (o === c || o.fall > 0 || o.br !== c.br) continue;
        const ds = sdiff(c.s, o.s, L);
        if (ds > 0.5 && ds < 7 && Math.abs(o.d - target) < 1.6 && o.v < c.v + 0.5) { target = o.d + (o.d > 0 ? -2.2 : 2.2); break; }
      }
      // Jumps: line up and don't slide.
      for (const g of [...r.F.gaps, ...r.F.ramps]) { const ds = sdiff(c.s, g.s, L); if (ds > -1 && ds < 14) { calm = true; if (g.len) target = Math.max(-2, Math.min(2, target)); } }
      // Hard things: pass on the far side.
      for (const o of r.obst) {
        if (o.down > 0) continue;
        const ds = sdiff(c.s, o.s, L);
        if (ds > -0.5 && ds < look + 8 && Math.abs(o.d - target) < o.r + T.half + 1.2) { const a = o.d + o.r + T.half + 1.4, b = o.d - o.r - T.half - 1.4; target = Math.abs(a) <= halfW && (Math.abs(a - c.d) < Math.abs(b - c.d) || Math.abs(b) > halfW) ? a : b; }
      }
      for (const z of r.F.zones) {
        if (z.kind === 'ice' || ((z.kind === 'mud' || z.kind === 'sand') && c.tier >= 2)) continue;
        const ds = sdiff(c.s, z.s, L);
        if (ds > -z.len && ds < look + 6 && Math.abs(target - z.d) < z.w / 2 + 1) { const a = z.d + z.w / 2 + 1.5, b = z.d - z.w / 2 - 1.5; target = Math.abs(a) <= halfW && (Math.abs(a - c.d) < Math.abs(b - c.d) || Math.abs(b) > halfW) ? a : b; }
      }
      for (const h of r.hz) {
        const ds = sdiff(c.s, h.kind === 'drop' ? h.s0 : h.s, L);
        if (h.kind === 'roller' && ds > 0 && ds < 22 && !(skill.blind > hash(c.lap, h.s))) {
          const arrive = ds / Math.max(5, v), d1 = Math.sin((h.t + arrive) / h.every * Math.PI * 2) * (w / 2 + 2);
          if (Math.abs(d1 - target) < 3.2) target = d1 > 0 ? Math.min(target, d1 - 3.4) : Math.max(target, d1 + 3.4);
        }
        if (h.kind === 'drop' && h.phase === 'warn' && ds > -2 && ds < 20 && Math.abs(h.d0 - target) < 3) target = h.d0 + (h.d0 > 0 ? -3.4 : 3.4);
      }
      for (const l of r.F.ledges) { const ds = sdiff(c.s, l.a, L), inside = wrap(c.s + look - l.a, L) < wrap(l.b - l.a, L); if (inside || (ds > 0 && ds < 20)) target = l.side > 0 ? Math.min(target, halfW * 0.55) : Math.max(target, -halfW * 0.55); }
    }
    target = Math.max(-halfW, Math.min(halfW, target)); c.aim = target;
    const lat = Math.max(3, Math.min(8, v * 0.42));
    const psiT = Math.max(-0.6, Math.min(0.6, Math.atan2(target - c.d, lat)));
    let u = (kNear * v + 1.1 * c.psi * 0.35 + 4.6 * (psiT - c.psi)) / (T.turn * (c.drift ? 1.22 : 1));
    if (c.drift) u -= c.drift * 0.6 / (T.turn * 1.22) * 0.5;
    wob += ((Math.sin(t * 1.7 + (skill.seed || 0)) + Math.sin(t * 4.3 + 2 * (skill.seed || 0))) * 0.5 - wob) * 0.05;
    u += wob * (skill.err || 0);
    if (!skill.noDrift) {
      if (!calm && Math.abs(kFar) * v > 1.2 && Math.sign(kFar) === Math.sign(u) && Math.abs(u) > 0.35) u = Math.sign(u) * Math.max(Math.abs(u), 0.62);
      if (c.drift && !calm) { if ((kFar * c.drift > 0.02 || kNear * c.drift > 0.04) && (target - c.d) * c.drift > -0.8) u = c.drift * Math.max(0.32, u * c.drift); else u = Math.abs(u) < 0.3 ? 0 : u; }
    } else u = Math.max(-0.5, Math.min(0.5, u));
    if (calm) u = Math.max(-0.5, Math.min(0.5, u));
    if (skill.late) u *= 0.8;
    return { steer: Math.max(-1, Math.min(1, u)), gas: true };
  };
}
