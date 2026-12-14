// A getaway robot for the tests: head for open road away from the police, use the skill
// when they get close. skill.err = wobble, skill.think = how often it re-plans (seconds).
import { flowField, cellOf, cellCenter, NAV, roadSpots, wallHit } from './city.mjs';

export function makeDriver(skill = { err: 0.15, think: 1.2 }, seed = 1) {
  let goal = null, field = null, plan = 0, fieldT = 0, t = 0, r = seed;
  const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  return function drive(s) {
    const p = s.player; t += 1 / 60; plan -= 1 / 60; fieldT -= 1 / 60;
    const cops = s.cops.filter(c => !c.wrecked);
    if (!goal || plan <= 0 || Math.hypot(goal.x - p.x, goal.z - p.z) < 10) {
      // Pick a road spot 40–90 away that is far from every cop.
      let best = -1e9;
      for (let k = 0; k < 150; k++) {
        const q = roadSpots[Math.floor(rnd() * roadSpots.length)], d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < 35 || d > 95) continue;
        let score = Math.min(...cops.map(c => Math.hypot(c.x - q.x, c.z - q.z)), 120);
        for (const c of cops) { const toc = Math.atan2(c.x - p.x, c.z - p.z), toq = Math.atan2(q.x - p.x, q.z - p.z); let a = Math.abs(toc - toq); if (a > Math.PI) a = 2 * Math.PI - a; if (a < 0.6 && Math.hypot(c.x - p.x, c.z - p.z) < d) score -= 60; }
        if (score > best) { best = score; goal = q; }
      }
      plan = skill.think; fieldT = 0;
    }
    if (fieldT <= 0 && goal) { field = flowField(goal.x, goal.z, field || undefined); fieldT = 0.4; }
    let tx = goal ? goal.x : 0, tz = goal ? goal.z : 0;
    if (field) {
      const [gx, gz] = cellOf(p.x + Math.sin(p.a) * 5, p.z + Math.cos(p.a) * 5), N = NAV.N;
      let best = 1e9, bx = gx, bz = gz;
      for (let oz = -2; oz <= 2; oz++) for (let ox = -2; ox <= 2; ox++) { const x = gx + ox, z = gz + oz; if (x < 0 || z < 0 || x >= N || z >= N) continue; const v = field[z * N + x]; if (v < best) { best = v; bx = x; bz = z; } }
      [tx, tz] = cellCenter(bx, bz);
    }
    const want = Math.atan2(tx - p.x, tz - p.z);
    let diff = want - p.a; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
    let u = -diff * 2;
    // Wall feelers.
    for (const side of [-1, 1]) { const a = p.a + side * 0.45; if (wallHit(p.x + Math.sin(a) * 7, p.z + Math.cos(a) * 7, 2)) u += side * 0.6; }
    u += Math.sin(t * 2.3 + seed) * (skill.err || 0);
    const near = cops.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 11);
    const sk = near && rnd() < 0.2 && skill.useSkill !== false;
    if (skill.aim) { // joystick player: push toward where you want to go (with the same wobble)
      let aim = want + Math.sin(t * 2.3 + seed) * (skill.err || 0) * 0.5;
      for (const side of [-1, 1]) { const a = p.a + side * 0.45; if (wallHit(p.x + Math.sin(a) * 7, p.z + Math.cos(a) * 7, 2)) aim -= side * 0.35; }
      return { aim, throttle: 1, skill: sk };
    }
    return { steer: Math.max(-1, Math.min(1, u)), skill: sk };
  };
}
