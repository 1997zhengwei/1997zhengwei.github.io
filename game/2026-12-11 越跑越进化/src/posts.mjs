import { frameAt, worldAt, wrap } from './track.mjs';

const layouts = new WeakMap();
const BIN = 4;

// Both the renderer and the physics use these anchors, including their elevation.
export function coursePosts(F, gaps) {
  if (layouts.has(F)) return layouts.get(F);
  const all = [], flags = [], guide = [], sc = F.shortcut;
  const add = (path, s, d, radius, height, kind, vertical = false) => {
    const base = worldAt(path, s, d, 0);
    const axis = vertical ? [0, 1, 0] : frameAt(path, s).U;
    const post = { base, axis, radius, height, kind };
    all.push(post);
    return post;
  };
  for (const side of [-1, 1]) add(F, 0, side * (F.w[0] / 2 + 1.2), 0.42, 7.5, 'finish');
  // On a hairpin or a merging branch a marker on one shoulder can land in another lane.
  function blocksRoad(base, path, shoulder) {
    for (let i = 0; i < path.n; i++) {
      const dx = base[0] - path.px[i], dz = base[2] - path.pz[i];
      const reach = path.w[i] / 2 + shoulder;
      if (dx * dx + dz * dz > reach * reach) continue;
      const lateral = dx * path.rx[i] + dz * path.rz[i];
      const roadY = path.py[i] + lateral * path.ry[i];
      if (Math.abs(base[1] - roadY) < 2) return true;
    }
    return false;
  }
  if (sc) {
    for (const side of [-1, 1]) add(F, sc.a + sc.gate, sc.dmA + side * (sc.bw / 2 + 0.8), 0.30, 5.35, 'gate');
    for (let s = 14; s < sc.F.L - 14; s += 3) {
      if (gaps.some(g => s > g.s - 3 && s < g.s + g.len + 3)) continue;
      for (const side of [-1, 1]) {
        const d = side * (sc.bw / 2 + 1);
        const base = worldAt(sc.F, s, d, 0);
        if (blocksRoad(base, sc.F, 0.45) || blocksRoad(base, F, 3.2)) continue;
        guide.push(add(sc.F, s, d, 0.2, 1.25, 'guide', true));
      }
    }
  }
  if (F.def.theme === 'town') {
    for (let s = 30; s < F.L - 20; s += 64) {
      if (sc && (wrap(s - sc.a + 6, F.L) < 34 || wrap(s - sc.b + 28, F.L) < 34)) continue;
      const halfSpan = F.w[0] / 2 + 4.6;
      flags.push({ s, halfSpan });
      for (const side of [-1, 1]) add(F, s, side * halfSpan, 0.14, 6.4, 'flag');
    }
  }
  const bins = new Map();
  for (const path of sc ? [F, sc.F] : [F]) {
    const list = [];
    for (let s = 0; s < path.L; s += BIN) {
      const f = frameAt(path, s + BIN / 2);
      list.push(all.filter(({ base }) => Math.hypot(base[0] - f.p[0], base[2] - f.p[2]) < f.w / 2 + 12));
    }
    bins.set(path, list);
  }
  const layout = { all, flags, guide, bins };
  layouts.set(F, layout);
  return layout;
}

export function postExit(layout, path, s, car, tier, limit) {
  if (path.closed) s = wrap(s, path.L);
  const nearby = layout.bins.get(path)[Math.floor(Math.max(0, Math.min(s, path.L - 0.001)) / BIN)];
  if (!nearby?.length || car.fall > 0) return null;
  const f = frameAt(path, s);
  const yaw = Math.abs(car.psi);
  const wide = tier.half * Math.cos(yaw) + tier.len * Math.sin(yaw);
  const reach = tier.len * Math.cos(yaw) + tier.half * Math.sin(yaw);
  for (const { base, axis, radius, height } of nearby) {
    const feet = f.p[1] + f.R[1] * car.d + f.U[1] * car.h;
    if (feet > base[1] + axis[1] * height || feet + 1.2 < base[1]) continue;
    const level = Math.max(0, Math.min(height, (feet + 0.5 - base[1]) / axis[1]));
    const dx = base[0] + axis[0] * level - f.p[0] - f.U[0] * car.h;
    const dz = base[2] + axis[2] * level - f.p[2] - f.U[2] * car.h;
    const dy = base[1] + axis[1] * level - f.p[1] - f.U[1] * car.h;
    const along = dx * f.T[0] + dy * f.T[1] + dz * f.T[2];
    if (Math.abs(along) >= reach + radius) continue;
    const center = dx * f.R[0] + dy * f.R[1] + dz * f.R[2];
    const clearance = wide + radius;
    if (Math.abs(car.d - center) >= clearance) continue;
    const lateral = center - car.d;
    const cos = Math.cos(car.psi), sin = Math.sin(car.psi);
    const sideGap = Math.max(0, Math.abs(lateral * cos - along * sin) - tier.half);
    const endGap = Math.max(0, Math.abs(lateral * sin + along * cos) - tier.len);
    if (sideGap * sideGap + endGap * endGap >= radius * radius) continue;
    let side = Math.sign(car.d - center) || -Math.sign(center) || 1;
    if (Math.abs(center + side * clearance) > limit) side = -side;
    return Math.max(-limit, Math.min(limit, center + side * (clearance + 0.015)));
  }
  return null;
}

