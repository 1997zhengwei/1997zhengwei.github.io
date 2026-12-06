// Autopilot: drives the rival cars, and the test robots drive the player car with it.
// skill.err = steering wobble, skill.look = how far ahead it plans, skill.late = slow reactions.
import { frameAt, sdiff } from './track.mjs';

const TURN = 2.7, ASSIST = 1.1;
const fr = { p: [0, 0, 0], T: [0, 0, 0], U: [0, 0, 0], R: [0, 0, 0] };

export function makePilot(skill = { err: 0.1, look: 1 }) {
  let wob = 0, t = 0;
  return function pilot(c, r) {
    const F = r.F;
    t += 1 / 120;
    const v = c.v, look = (2.5 + v * 0.38) * (skill.look || 1);
    // Curvature ahead (feed-forward) and the racing line: hug the inside of the next bend.
    let kNear = 0, kFar = 0;
    for (let i = 0; i < 4; i++) kNear += frameAt(F, c.s + v * 0.12 + i * 0.6, fr).k / 4;
    for (let i = 0; i < 6; i++) kFar += frameAt(F, c.s + look + i * 1.5, fr).k / 6;
    const w = frameAt(F, c.s + look, fr).w, halfW = w / 2 - 0.6;
    let target = Math.max(-1, Math.min(1, kFar * 9)) * halfW * 0.7;
    let calm = false;
    // Each rival keeps its own lane, so they do not all queue up nose to tail.
    target += (skill.lane || 0) * halfW * 0.45;
    // A slower car in the way: go round it on the roomier side.
    for (const o of r.cars) {
      if (o === c || o.fall > 0) continue;
      const ds = sdiff(c.s, o.s, F.L);
      if (ds > 0.5 && ds < 6 && Math.abs(o.d - target) < 1.2 && o.v < c.v + 1) { target = o.d + (o.d > 0 ? -1.6 : 1.6); break; }
    }

    // Jumps: line up straight and do not start a drift.
    for (const g of F.gaps) { const ds = sdiff(c.s, g[0], F.L); if (ds > -1 && ds < 9) { target = 0; calm = true; } }
    // Things on the track: pass on the side away from them.
    // Things on the track: deal with the nearest one in the way, pass on its far side.
    let near = null, nearDs = 1e9;
    for (const o of F.obstacles) {
      const ds = sdiff(c.s, o.s, F.L);
      if (ds > -0.5 && ds < look + 7 && ds < nearDs && Math.abs(o.d - (near ? target : target)) < o.r + 1.2) { near = o; nearDs = ds; }
    }
    if (near) { const a = near.d + (near.r + 1.3), b = near.d - (near.r + 1.3); target = Math.abs(a) <= halfW && (Math.abs(a - c.d) < Math.abs(b - c.d) || Math.abs(b) > halfW) ? a : b; }
    // Slippery patches: steer round them when there is room.
    for (const z of F.zones) {
      if (z.kind === 'water') continue;
      const ds = sdiff(c.s, z.s, F.L);
      if (ds > -z.len && ds < look + 5 && Math.abs(target - z.d) < z.w / 2 + 0.8) {
        const a = z.d + z.w / 2 + 1, b = z.d - z.w / 2 - 1;
        if (Math.abs(a) <= halfW || Math.abs(b) <= halfW) target = Math.abs(a) <= halfW && (Math.abs(a - c.d) < Math.abs(b - c.d) || Math.abs(b) > halfW) ? a : b;
      }
    }
    for (const h of r.hz) {
      const ds = sdiff(c.s, h.s, F.L);
      if (h.kind === 'gate' && ds > 0 && ds < 18) { const arrive = ds / Math.max(4, v), side = Math.floor((h.t + arrive) / h.every) % 2 ? 1 : -1; target = -side * halfW * 0.65; }
      if (h.kind === 'cat' && (h.phase === 'warn' || h.phase === 'swipe') && ds > -1 && ds < 12 && Math.abs(h.d0 - target) < 1.6) target = h.d0 + (h.d0 >= 0 ? -1.7 : 1.7);
      if (h.kind === 'vacuum' && ds > 0 && ds < 10 && Math.abs(h.d0 - target) < 2) target = h.d0 > 0 ? -halfW : halfW;
    }
    target = Math.max(-halfW, Math.min(halfW, target)); c.aim = target;
    const lat = near ? Math.max(2, Math.min(5, nearDs * 0.5)) : Math.max(3, Math.min(7, v * 0.4));
    const psiT = Math.max(-0.55, Math.min(0.55, Math.atan2(target - c.d, lat)));
    const grip = 1 + 0.07 * (c.gear.tyres || 0);
    let u = (kNear * v + ASSIST * c.psi * 0.35 + 4.6 * (psiT - c.psi)) / (TURN * grip * (c.drift ? 1.22 : 1));
    if (c.drift) u -= c.drift * 0.6 / (TURN * grip * 1.22) * 0.5;
    // Human-ish wobble.
    wob += ((Math.sin(t * 1.7 + (skill.seed || 0)) + Math.sin(t * 4.3 + 2 * (skill.seed || 0))) * 0.5 - wob) * 0.05;
    u += wob * (skill.err || 0);
    // Hold a slide through long bends so the sparks reach blue or orange.
    if (!calm && Math.abs(kFar) * v > 1.25 && Math.sign(kFar) === Math.sign(u) && Math.abs(u) > 0.35) u = Math.sign(u) * Math.max(Math.abs(u), 0.62);
    // Mid-slide: keep the slide alive while the bend lasts, let go when it straightens.
    if (c.drift && !calm) { if ((kFar * c.drift > 0.03 || kNear * c.drift > 0.05) && (target - c.d) * c.drift > -0.6) u = c.drift * Math.max(0.32, u * c.drift); else u = Math.abs(u) < 0.3 ? 0 : u; }
    if (calm) u = Math.max(-0.45, Math.min(0.45, u));
    if (skill.late) u *= 0.75;
    return { steer: Math.max(-1, Math.min(1, u)), touch: true, tap: r.t > 0.05 && r.t < 0.2 && skill.start };
  };
}
