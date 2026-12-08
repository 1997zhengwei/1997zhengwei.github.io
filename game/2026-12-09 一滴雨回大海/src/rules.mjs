// 一滴雨回大海 v0.2.1 — rules. Pure JS (no DOM, no three) so node can run the bot.
// One round = one rain shower (60 s): chase clouds, soak up rain, roll back and pour it
// into the bay. The bay's sea level rises with every ton poured (persistent).
import { clamp, smooth, lerp, rng, TAU, BAY, bayR, polar, height, grad, CIRCLES, SPOTS, KINDS, KIND, LEVELS, seaAt, levelOf, inShade, shorePoint, TREASURE, spotWater, MAP } from './world.mjs';
export { KINDS, LEVELS };

export const SHOWER = 60;
export const UPS = [
  { id: 'cloud', name: '雨云', desc: '更多云、雨更大' },
  { id: 'cap', name: '水球容量', desc: '一次能装更多水' },
  { id: 'sun', name: '抗晒', desc: '蒸发更慢' },
  { id: 'mag', name: '吸力', desc: '吸雨的范围更大' },
];
export const COSTS = [25, 55, 100, 160, 240];
export const MAXLV = 5;
export const capOf = (s) => 100 + 45 * s.up.cap; // tons
export const radiusOf = (load) => 0.55 * (1 + 1.2 * Math.sqrt(clamp(load, 0, 325) / 325));
export const magnetOf = (s, r) => r + 0.9 + 0.45 * s.up.mag;
export const cloudCount = (s) => 3 + Math.floor(s.up.cloud * 0.6);
export const rainRate = (s) => 4.2 * (1 + 0.18 * s.up.cloud); // drops per second per cloud
export const MULTS = [
  { k: 0.95, m: 2, name: '满载！' },
  { k: 0.6, m: 1.5, name: '大桶！' },
  { k: 0.3, m: 1.2, name: '一大口' },
];

export function create(save = {}) {
  const s = {
    tons: save.tons || 0,
    shells: save.shells || 0,
    up: { cloud: 0, cap: 0, sun: 0, mag: 0, ...(save.up || {}) },
    album: { ...(save.album || {}) }, // kind → rescued count
    showers: save.showers || 0,
    level: 0,
    treasure: !!save.treasure,
    events: [],
    rng: rng(777 + (save.showers || 0) * 31),
  };
  s.level = levelOf(s.tons);
  s.seaY = seaAt(s.tons);
  rest(s);
  return s;
}
// between showers: stand on the shore
export function rest(s) {
  s.mode = 'rest';
  const p = shorePoint(s.seaY);
  s.p = { x: p.x, y: height(p.x, p.z), z: p.z };
  s.vel = { x: 0, z: 0 };
  s.face = Math.PI;
  s.load = 0;
  s.carried = [];
  s.clouds = [];
  s.drops = [];
  s.t = 0;
  s.inSea = false;
}
function strandedAt(p, seaY) {
  return height(p.x, p.z) > seaY + 0.1 && spotWater(p) >= seaY + 0.05;
}
export function startShower(s) {
  rest(s);
  s.mode = 'play';
  s.t = 0;
  s.round = { tons: 0, shells: 0, rescued: [], pours: 0, bestMult: 1, lost: 0, caught: 0 };
  s.cloudT = 0;
  s.dropId = 0;
  s.combo = 0;
  s.comboT = 0;
  s.evapT = 0;
  s.warnT = 0;
  s.pour = null;
  // stranded creatures wait in every puddle that is still dry
  s.critters = SPOTS.filter((p) => strandedAt(p, s.seaY)).map((p) => ({ spot: p.i, kind: p.kind, x: p.x, z: p.z, taken: false }));
  for (let i = 0; i < cloudCount(s); i++) spawnCloud(s, i * 7);
  s.events.push({ type: 'shower' });
}

function spawnCloud(s, age = 0) {
  const R = s.rng;
  // clouds come in over the town, away from the sea, so greed has a price
  const shoreR = bayR(shorePoint(s.seaY).x, shorePoint(s.seaY).z);
  const r = clamp(shoreR + 12 + R() * 40, 34, 110);
  const a = -176 + R() * 172;
  const p = polar(r, a);
  const da = (R() < 0.5 ? -1 : 1) * (0.05 + R() * 0.05);
  s.clouds.push({ id: Math.random(), x: p.x, z: p.z, a, r: r, da, rad: 7 + R() * 3, life: 18 + R() * 10, age, rainT: 0, k: 0 });
}

// ── one step ─────────────────────────────────────────────
// inp: { x, z } world-space wish (−1..1)
export function step(s, dt, inp = { x: 0, z: 0 }) {
  s.events.length = 0;
  if (s.mode !== 'play') return;
  s.t += dt;
  const cap = capOf(s);
  const r = radiusOf(s.load);
  const fill = s.load / cap;

  // ── clouds drift around the bay and rain ──
  for (let i = s.clouds.length - 1; i >= 0; i--) {
    const c = s.clouds[i];
    c.age += dt;
    c.a += (c.da * dt * 60) / c.r;
    const p = polar(c.r, c.a);
    c.x = p.x;
    c.z = p.z;
    c.k = smooth(0, 3, c.age) * (1 - smooth(c.life - 3, c.life, c.age));
    if (c.age > c.life) {
      s.clouds.splice(i, 1);
      if (s.t < SHOWER - 6) spawnCloud(s);
      continue;
    }
    if (c.k > 0.4 && s.t < SHOWER) {
      c.rainT -= dt * rainRate(s) * c.k;
      while (c.rainT <= 0) {
        c.rainT += 1;
        const a = s.rng() * TAU,
          d = Math.sqrt(s.rng()) * c.rad * 0.9;
        const x = c.x + Math.cos(a) * d,
          z = c.z + Math.sin(a) * d;
        if (height(x, z) < s.seaY) continue; // rain on the sea just joins it
        s.drops.push({ id: s.dropId++, x, z, life: 5 + s.rng() * 1.5, v: 3, born: s.t });
      }
    }
  }
  while (s.clouds.length < cloudCount(s) && s.t < SHOWER - 6) spawnCloud(s);

  // ── moving ──
  const gy = height(s.p.x, s.p.z);
  const inSea = gy < s.seaY - 0.15;
  if (inSea !== s.inSea) {
    s.inSea = inSea;
    s.events.push({ type: inSea ? 'enterSea' : 'leaveSea' });
  }
  const vm = inSea ? 13 : 8.4 - 2.6 * fill;
  const acc = inSea ? 16 : 11;
  let gx = 0,
    gz = 0;
  if (!inSea) {
    const g = grad(s.p.x, s.p.z);
    gx = -g.x * 9;
    gz = -g.z * 9;
  }
  if (s.pour) {
    inp = { x: 0, z: 0 };
  }
  s.vel.x += (inp.x * acc + gx) * dt;
  s.vel.z += (inp.z * acc + gz) * dt;
  const im = Math.min(1, Math.hypot(inp.x, inp.z));
  const dk = Math.exp(-dt * (acc / vm) * (im > 0.1 ? 1 : 0.6));
  s.vel.x *= dk;
  s.vel.z *= dk;
  const sp = Math.hypot(s.vel.x, s.vel.z);
  if (sp > vm * 1.4) {
    s.vel.x *= (vm * 1.4) / sp;
    s.vel.z *= (vm * 1.4) / sp;
  }
  s.p.x = clamp(s.p.x + s.vel.x * dt, MAP.x0 + 3, MAP.x1 - 3);
  s.p.z = clamp(s.p.z + s.vel.z * dt, MAP.z0 + 3, MAP.z1 - 3);
  if (sp > 0.3) s.face = Math.atan2(s.vel.x, s.vel.z);
  for (const c of CIRCLES) {
    const dx = s.p.x - c.x,
      dz = s.p.z - c.z,
      d = Math.hypot(dx, dz),
      m = r * 0.9 + c.r;
    if (d >= m || d < 1e-4) continue;
    const nx = dx / d,
      nz = dz / d;
    s.p.x = c.x + nx * m;
    s.p.z = c.z + nz * m;
    const vn = s.vel.x * nx + s.vel.z * nz;
    if (vn < 0) {
      s.vel.x -= nx * vn * 1.4;
      s.vel.z -= nz * vn * 1.4;
    }
  }
  const h = height(s.p.x, s.p.z);
  s.p.y = inSea ? Math.max(h, s.seaY - r * 0.35) : h;

  // ── rain drops: sit, bounce, get sucked in ──
  const mag = magnetOf(s, r);
  s.comboT -= dt;
  if (s.comboT <= 0) s.combo = 0;
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i];
    d.life -= dt;
    if (d.life <= 0) {
      s.drops.splice(i, 1);
      continue;
    }
    if (s.pour || inSea) continue;
    const dx = s.p.x - d.x,
      dz = s.p.z - d.z,
      dd = Math.hypot(dx, dz);
    if (dd < mag * 1.7) {
      const pull = Math.min(dd, (6 + 4 * s.up.mag) * dt * (1 - dd / (mag * 1.7)) * 2);
      d.x += (dx / (dd || 1)) * pull;
      d.z += (dz / (dd || 1)) * pull;
    }
    if (dd < mag) {
      s.drops.splice(i, 1);
      if (s.load < cap) {
        s.load = Math.min(cap, s.load + d.v);
        s.combo++;
        s.comboT = 0.7;
        s.round.caught += d.v;
        s.events.push({ type: 'gulp', x: d.x, z: d.z, combo: s.combo, full: s.load >= cap });
      } else s.events.push({ type: 'spill', x: d.x, z: d.z });
    }
  }

  // ── creatures in puddles ──
  if (!inSea && !s.pour)
    for (const c of s.critters) {
      if (c.taken) continue;
      if (Math.hypot(c.x - s.p.x, c.z - s.p.z) < r + 0.9) {
        if (s.carried.length >= 6) {
          if (!c.nag || s.t - c.nag > 3) {
            c.nag = s.t;
            s.events.push({ type: 'tooMany' });
          }
          continue;
        }
        c.taken = true;
        s.carried.push(c.kind);
        s.events.push({ type: 'scoop', kind: c.kind, first: !s.album[c.kind] });
      }
    }

  // ── sun: evaporation away from clouds and shade ──
  let underCloud = false;
  for (const c of s.clouds) if (c.k > 0.3 && Math.hypot(c.x - s.p.x, c.z - s.p.z) < c.rad + 1) underCloud = true;
  s.underCloud = underCloud;
  s.shade = !underCloud && inShade(s.p.x, s.p.z);
  s.evap = 0;
  if (!inSea && !underCloud && !s.shade && s.load > 0 && !s.pour) {
    const inland = Math.max(0, h - s.seaY);
    s.evap = s.load * (0.006 + 0.0016 * inland) * (1 - 0.14 * s.up.sun) + 0.15;
    const lost = Math.min(s.load, s.evap * dt);
    s.load -= lost;
    s.round.lost += lost;
    if ((s.evapT -= dt) <= 0) {
      s.evapT = Math.max(0.12, 0.5 - s.evap * 0.05);
      s.events.push({ type: 'steam', k: s.evap });
    }
    if (s.load > cap * 0.5 && s.evap > cap * 0.025 && (s.warnT -= dt) <= 0) {
      s.warnT = 7;
      s.events.push({ type: 'hot' });
    }
  }

  // ── the treasure (after L4) ──
  if (s.level >= 4 && !s.treasure && Math.hypot(TREASURE.x - s.p.x, TREASURE.z - s.p.z) < r + 1.4) {
    s.treasure = true;
    s.shells += 150;
    s.round.shells += 150;
    s.events.push({ type: 'treasure', shells: 150 });
  }

  // ── pour into the sea ──
  if (inSea && !s.pour && s.load < 1 && s.carried.length) {
    // nothing to pour, but the passengers swim home
    const freed = s.carried.slice();
    for (const kd of freed) s.album[kd] = (s.album[kd] || 0) + 1;
    s.round.rescued.push(...freed);
    s.carried = [];
    s.events.push({ type: 'release', freed });
  }
  if (inSea && !s.pour && s.load >= 1) {
    const amount = s.load;
    const k = amount / cap;
    const tier = MULTS.find((o) => k >= o.k);
    const mult = tier ? tier.m : 1;
    const tons = Math.round(amount * mult);
    s.pour = { t: 0, amount, mult, tons, name: tier?.name || '', start: s.load };
    const before = s.level;
    s.tons += tons;
    const shells = Math.round(tons * 0.2);
    s.shells += shells;
    s.round.tons += tons;
    s.round.shells += shells;
    s.round.pours++;
    s.round.bestMult = Math.max(s.round.bestMult, mult);
    const freed = s.carried.slice();
    for (const kd of freed) s.album[kd] = (s.album[kd] || 0) + 1;
    s.round.rescued.push(...freed);
    s.carried = [];
    s.events.push({ type: 'pour', tons, mult, name: s.pour.name, amount, shells, freed });
    s.seaY = seaAt(s.tons);
    s.level = levelOf(s.tons);
    if (s.level > before) {
      for (let L = before + 1; L <= s.level; L++) s.events.push({ type: 'milestone', L });
      s.drops = s.drops.filter((d) => height(d.x, d.z) >= s.seaY);
    }
    // Water rises between milestones too. Use the same shoreline as the next shower.
    for (const c of s.critters) {
      if (c.taken || strandedAt(SPOTS[c.spot], s.seaY)) continue;
      c.taken = true;
      s.album[c.kind] = (s.album[c.kind] || 0) + 1;
      s.round.rescued.push(c.kind);
      s.events.push({ type: 'freed', kind: c.kind, x: c.x, z: c.z });
    }
  }
  if (s.pour) {
    s.pour.t += dt;
    s.load = s.pour.start * (1 - smooth(0, 0.8, s.pour.t));
    if (s.pour.t > 0.9) {
      s.load = 0;
      s.pour = null;
    }
  }

  // ── end of the shower ──
  if (s.t >= SHOWER && !s.pour) {
    s.mode = 'end';
    s.showers++;
    s.events.push({ type: 'end' });
  }
}

export function buy(s, id) {
  const lv = s.up[id];
  if (lv >= MAXLV || s.shells < COSTS[lv]) return false;
  s.shells -= COSTS[lv];
  s.up[id]++;
  return true;
}
export const nextLevel = (s) => (s.level + 1 < LEVELS.length ? LEVELS[s.level + 1] : null);
export const levelK = (s) => {
  const a = LEVELS[s.level],
    b = LEVELS[s.level + 1];
  return b ? clamp((s.tons - a.tons) / (b.tons - a.tons), 0, 1) : 1;
};
export const saveOf = (s) => ({ tons: s.tons, shells: s.shells, up: s.up, album: s.album, showers: s.showers, treasure: s.treasure });
