// 撑住大桥 — pure round rules (no DOM, no three): the broken deck, the hero holding it up, the traffic,
// sliding / falling / caught cars, superpowers, bots. Node-runnable (tools/check.mjs).
// World: X along the bridge (queue on the left, safe side on the right), Y up (sea at 0), Z toward camera.
import { HEROES, STAGES, VEHICLES } from './data.mjs';

export const DECK_Y = 6; // road surface height when level
export const THICK = 0.7; // deck slab thickness
export const HALF = 6; // the broken section spans x ∈ [-HALF, HALF]; the hero holds the middle
export const MAXDROP = 5.45; // middle drop at sag = 1 (the deck touches the water)
export const STOP_X = -7.4; // front bumper of the first waiting car
export const SAFE_X = 6.4; // rear bumper past here = safe
export const DROP_X = 7.2; // carried cars are put down right of this
export const TIME_LIMIT = 150;
export const INTRO = 2.4;
export const FINALE = 3.4;
export const TEETER = 0.8; // a sliding car hangs on the edge this long before it falls
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const GAPM = 0.7; // bumper gap in traffic

export const dropOf = (sag) => sag * MAXDROP;
// road height at x for the current sag (the slab is two halves hinged at the stubs, meeting at x = 0)
export function deckY(x, sag) {
  const ax = Math.abs(x);
  return ax >= HALF ? DECK_Y : DECK_Y - dropOf(sag) * (1 - ax / HALF);
}
// where the hero stands (feet) and where the hands meet the slab
export const HERO_SCALE = 1.3;
export const PIER_Y = DECK_Y - THICK - 2.66 * HERO_SCALE; // pier top so raised hands touch the underside
export const SQUAT = 0.95; // how much of the drop the knees absorb before the hero is pushed into the sea
export function heroFeet(sag) {
  const d = dropOf(sag);
  return { y: PIER_Y - Math.max(0, d - SQUAT), squat: Math.min(1, d / SQUAT) };
}
export const postPoint = (sag) => ({ x: 0, y: Math.max(0.6, deckY(0, sag) - THICK - 1.7) });

function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const capOf = (up) => (up && up.fly >= 3 ? 2 : 1);

export function createRound({ si = 0, hero = 2, up = {}, seed = 1, brain = null } = {}) {
  const S = STAGES[si];
  const H = HEROES[hero];
  const rnd = rng(seed * 7919 + si * 31 + 7);
  const cars = [];
  let x = STOP_X;
  S.q.forEach((kind, id) => {
    const V = VEHICLES[kind];
    cars.push({ id, kind, w: V.w, len: V.len, v: V.v, st: 'queue', x, y: DECK_Y, z: 0, spd: 0, slip: 0, passed: false, fallT: 0, vy: 0, vx: 0, via: null, col: Math.floor(rnd() * 8), ride: null, honk: rnd() * 6 });
    x -= V.len + GAPM + 0.4;
  });
  const u = { str: 0, rec: 0, fly: 0, cd: 0, ...up };
  const cdMax = H.cd * (1 - 0.1 * u.cd);
  return {
    si,
    S,
    H,
    up: u,
    rnd,
    cars,
    total: cars.length,
    hero: { i: hero, mode: 'hold', x: 0, y: postPoint(0.4).y, vx: 0, vy: 0, st: 1, carry: [], cd: Math.min(6, cdMax), cdMax, pw: null, buckleT: 0, pushing: false, strain: 0, face: 1 },
    sag: 0,
    load: S.base, steady:0, sendDelay:0, clean:0,
    roll: 0,
    gust: 0,
    gustT: 6 + rnd() * 4,
    time: 0,
    phase: 'intro',
    phaseT: 0,
    passed: 0,
    wet: 0,
    caught: 0,
    wave: 0,
    waveBonus: 0,
    maxWave: 0,
    sunk: false,
    over: false,
    result: null,
    ai: brain ? { ...brain, t: 0, seen: -1, sendT: 0, lapse: 0, lapseT: 3 } : null,
    stats: { pushes: 0, buckles: 0, powers: 0, catches: 0, slips: 0, letgo: 0 },
  };
}

// cars that are still "in traffic" (follow the one ahead)
const inTraffic = (c) => (c.st === 'queue' || c.st === 'drive') && !c.passed;
// how much of a vehicle is over the broken section (0..1)
export function overlap(c) {
  if (c.st !== 'drive' || c.passed) return 0;
  const a = Math.max(c.x - c.len, -HALF),
    b = Math.min(c.x, HALF);
  return Math.max(0, b - a) / c.len;
}
export const onDeck = (r) => r.cars.filter((c) => overlap(c) > 0);
export const falling = (r) => r.cars.filter((c) => c.st === 'fall');
export const pending = (r) => r.cars.filter((c) => c.st === 'drive' && !c.passed);
export const waiting = (r) => r.cars.filter((c) => c.st === 'queue');
export const pw = (r, k) => r.hero.pw && r.hero.pw.kind === k && r.hero.pw.t > 0;

function strength(r) {
  return (1 + 0.22 * r.up.str) * r.H.force / 100;
}

// ── one step ──
// input: { hold, fly: {x,y} | null, go: n taps, power: bool }
export function step(r, dt, input = {}, emit = () => {}) {
  if (r.over) return;
  if (r.ai) input = think(r, dt);
  r.time += dt;
  r.phaseT += dt;
  const h = r.hero,
    S = r.S;
  // powers tick
  if (h.pw) {
    h.pw.t -= dt;
    if (h.pw.t <= 0) {
      emit('powerEnd', { kind: h.pw.kind });
      h.pw = null;
    }
  }
  const slowK = pw(r, 'slow') ? 0.3 : 1;
  const wdt = dt * slowK; // "world" time for the sag, slides and falls

  if (r.phase === 'intro') {
    // the slab drops, the hero swoops in under it and catches it
    const k = r.phaseT / INTRO;
    r.sag = k < 0.55 ? 0.62 * Math.pow(k / 0.55, 2) : 0.62 - (k - 0.55) / 0.45 * 0.44;
    if (r.phaseT >= INTRO * 0.55 && !r._caughtDeck) {
      r._caughtDeck = true;
      emit('grab');
    }
    moveTraffic(r, dt, wdt, emit);
    if (r.phaseT >= INTRO) {
      r.phase = 'play';
      r.phaseT = 0;
      emit('start');
    }
    return;
  }
  if (r.phase === 'finale' || r.phase === 'sinking') {
    if (r.phase === 'finale') {
      r.sag = Math.max(0, r.sag - dt * 0.9);
      if (r.phaseT > 1.5 && !r._snap) {
        r._snap = true;
        emit('snap');
      }
    }
    moveTraffic(r, dt, wdt, emit);
    stepFalling(r, wdt, emit);
    if (r.phaseT >= (r.phase === 'finale' ? FINALE : 2.2)) finish(r, emit);
    return;
  }

  // ── play ──
  h.cd = Math.max(0, h.cd - dt);
  if (input.power && h.cd <= 0 && !h.pw) firePower(r, emit);

  // traffic light: each tap releases the next waiting car (bumper to bumper)
  // Holding a level bridge admits one vehicle at a time. Extra taps create a convoy.
  r.sendDelay=Math.max(0,r.sendDelay-dt);
  const ready=h.mode==='hold' && !falling(r).length;
  const stable=ready && input.hold && r.sag<.055 && (h.st>.27 || pw(r,'strong') || pw(r,'pillar'));
  r.steady=stable?r.steady+dt:0;
  let taps=ready ? input.go|0 : 0;
  if(!taps && !r.ai && r.steady>.32 && !r.sendDelay && !pending(r).length && !r.gustWarn && r.gust<=0) taps=1;
  for (let k = 0; k < taps; k++) {
    const c = r.cars.find((q) => q.st === 'queue');
    if (!c || pending(r).length >= 5) break;
    r.sendDelay=.7;
    c.st = 'drive';
    c.spd = Math.max(c.spd, 1.5);
    emit('go', { c, n: pending(r).length });
  }

  // wind sway + gusts
  if (S.wind > 0) {
    r.gustT -= dt;
    if (r.gustT <= 1.3 && !r.gustWarn && r.gust <= 0) {
      r.gustWarn = true;
      emit('gustWarn');
    }
    if (r.gustT <= 0 && r.gust <= 0) {
      r.gust = 2.2;
      r.gustWarn = false;
      r.gustT = 8 + r.rnd() * 5;
      emit('gust');
    }
    r.gust = Math.max(0, r.gust - dt);
    r.roll = S.wind * (0.05 * Math.sin(r.time * 0.9) + (r.gust > 0 ? 0.09 * Math.sin((r.gust / 2.2) * Math.PI) : 0));
  }

  // load on the deck
  let load = S.base;
  for (const c of r.cars) load += c.w * overlap(c);
  r.load = load;
  const vine = pw(r, 'vine');
  const loadEff = vine ? load * 0.35 : load;

  // hero mode changes
  const anyFall = falling(r).length > 0;
  if ((h.mode === 'hold' || h.mode === 'buckle') && input.fly && (anyFall || h.carry.length)) {
    h.mode = 'fly';
    const p = postPoint(r.sag);
    h.x = p.x;
    h.y = p.y;
    h.vx = h.vy = 0;
    h.buckleT = 0;
    r.stats.letgo++;
    emit('letgo');
  }
  if (h.mode === 'buckle') {
    h.buckleT -= dt;
    if (h.buckleT <= 0) {
      h.mode = 'hold';
      emit('recover');
    }
  }
  const atPost = h.mode === 'hold';
  const pushing = atPost && !!input.hold && h.st > 0;
  if (pushing && !h.pushing) r.stats.pushes++;
  h.pushing = pushing;
  const strong = pw(r, 'strong');

  // sag
  let rate;
  if (pushing) rate = -(0.34 * (strong ? 2 : 1) * strength(r) - 0.03 * loadEff);
  else if (atPost) rate = 0.06 + 0.065 * loadEff;
  else if (h.mode === 'buckle') rate = 0.06 + 0.04 * loadEff;
  else rate = 0.09 + 0.055 * loadEff; // flying away: nobody holds it
  if (r.gust > 0) rate += 0.07 * S.wind;
  if (rate > 0) {
    rate *= slowK;
    if (pw(r, 'ice')) rate = 0;
    if (pw(r, 'shield')) rate *= 0.55;
    if (pw(r, 'jet') && !pushing) rate = -0.06;
  }
  if (pw(r, 'pillar')) rate = Math.min(rate, -1.4);
  if(rate>0 && atPost){
    if(!pending(r).length) rate*=r.si===0 ? .3 : .64;
    else rate*=[.46,1,.88,.95,.91][r.si];
  }
  r.sag = clamp(r.sag + rate * dt, 0, 1);

  // stamina
  const drainK = strong || pw(r, 'pillar') ? 0 : pw(r, 'ice') ? 0.3 : 1;
  if (pushing) {
    const effort=[.085,.69,.73,.81,.89][r.si];
    h.st -= effort*((0.08 + 0.12 * loadEff) / strength(r)) * drainK * slowK * dt;
    if (h.st <= 0) {
      h.st = 0;
      h.mode = 'buckle';
      h.buckleT = 1.0;
      r.sag = Math.min(1, r.sag + 0.08);
      h.pushing = false;
      r.stats.buckles++;
      emit('buckle');
    }
  } else {
    const rec = h.mode === 'fly' ? 0.18 : h.mode === 'buckle' ? 0.36 : 0.24;
    h.st = Math.min(1, h.st + rec * (r.H.recovery / 100) * (r.si<2?1.38:1.1) * (1 + 0.25 * r.up.rec) * dt);
  }
  h.strain = atPost ? clamp(loadEff / 6, 0, 1) * (pushing ? 1 : 0.6) + r.sag * 0.4 : 0;

  // hero flight
  if (h.mode === 'fly') fly(r, dt, input.fly, emit);

  moveTraffic(r, dt, wdt, emit);
  stepFalling(r, wdt, emit);

  // waves: cars that cross together pay a bonus once the deck is clear again
  if (r.wave > 0 && !pending(r).length && !r.cars.some((c) => c.st === 'ride' || c.st === 'carried' || c.st === 'fall')) {
    if (r.wave >= 2) {
      const b = r.wave * (r.wave - 1) * 2;
      r.waveBonus += b;
      emit('wave', { n: r.wave, b });
    }
    r.maxWave = Math.max(r.maxWave, r.wave);
    r.wave = 0;
  }

  // end conditions
  if (r.sag >= 1) {
    r.sunk = true;
    r.phase = 'sinking';
    r.phaseT = 0;
    for (const c of r.cars) if (overlap(c) > 0) toWater(r, c, emit, true);
    for (const c of r.hero.carry.map((id) => r.cars[id])) toWater(r, c, emit, true);
    h.carry = [];
    emit('sunk');
    return;
  }
  const left = r.cars.some((c) => !(c.passed || c.st === 'water'));
  if (!left) {
    r.phase = 'finale';
    r.phaseT = 0;
    if (h.mode !== 'hold') {
      h.mode = 'hold';
    }
    emit('finale');
    return;
  }
  if (r.time >= TIME_LIMIT) finish(r, emit, 'time');
}

function firePower(r, emit) {
  const h = r.hero,
    H = r.H;
  h.cd = h.cdMax;
  h.pw = { kind: H.power, t: H.dur, dur: H.dur };
  r.stats.powers++;
  const got = [];
  if (H.power === 'pillar') h.st = Math.min(1, h.st + 0.35);
  if (H.power === 'strong') h.st = Math.min(1, h.st + 0.5);
  if (H.power === 'wind') {
    h.st = Math.min(1, h.st + 0.5);
    // a whirlwind lifts every car on the deck and in the air over to the safe side
    for (const c of r.cars) if (overlap(c) > 0 || c.st === 'fall') got.push(c);
    for (const c of got) startRide(r, c, 'wind');
    r.sag = Math.max(0, r.sag - 0.15);
  }
  if (H.power === 'shield') for (const c of r.cars) if (c.st === 'fall') (got.push(c), startRide(r, c, 'shield'));
  emit('power', { kind: H.power, got });
}

function startRide(r, c, via) {
  c.ride = { t: 0, dur: via === 'wind' ? 1.1 : 0.9, x0: c.x - c.len / 2, y0: c.y, z0: c.z };
  c.st = 'ride';
  c.via = via;
  c.slip = 0;
}

function fly(r, dt, tgt, emit) {
  const h = r.hero;
  const sp = 12.5 * (1 + 0.15 * r.up.fly) * (pw(r, 'jet') ? 1.7 : 1) * (h.carry.length ? 0.82 : 1);
  let tx, ty;
  if (tgt) {
    tx = tgt.x;
    ty = tgt.y;
  } else if (h.carry.length) {
    tx = 9.5;
    ty = DECK_Y + 2.2;
  } else {
    const p = postPoint(r.sag);
    tx = p.x;
    ty = p.y;
  }
  const auto = !tgt;
  const dx = tx - h.x,
    dy = ty - h.y,
    d = Math.hypot(dx, dy);
  const v = Math.min(d / Math.max(dt, 1e-3), sp * (auto ? 0.8 : 1));
  h.vx = d > 1e-3 ? (dx / d) * v : 0;
  h.vy = d > 1e-3 ? (dy / d) * v : 0;
  h.x = clamp(h.x + h.vx * dt, -11, 13);
  h.y = clamp(h.y + h.vy * dt, 0.4, 13);
  if (Math.abs(h.vx) > 0.5) h.face = Math.sign(h.vx);
  // catch: touch a sliding / falling car
  if (h.carry.length < capOf(r.up)) {
    for (const c of r.cars) {
      if (c.st !== 'fall') continue;
      const cx = c.x - c.len / 2;
      if (Math.hypot(cx - h.x, c.y + 0.6 - h.y) < 1.9 + c.len * 0.18) {
        c.st = 'carried';
        h.carry.push(c.id);
        r.caught++;
        r.stats.catches++;
        emit('catch', { c, first: r.caught === 1 });
        if (h.carry.length >= capOf(r.up)) break;
      }
    }
  }
  for (const id of h.carry) {
    const c = r.cars[id];
    c.x = h.x + c.len / 2;
    c.y = h.y + 1.75;
    c.z = 0.6;
  }
  // put cars down on the safe side
  if (h.carry.length && h.x > DROP_X && h.y > DECK_Y - 0.6) {
    for (const id of h.carry) {
      const c = r.cars[id];
      c.st = 'drive';
      c.x = Math.max(h.x + c.len / 2, SAFE_X + c.len + 0.2);
      c.y = DECK_Y;
      c.z = 0;
      c.spd = c.v * 0.6;
      c.via = 'hero';
      markPassed(r, c, emit);
    }
    emit('drop', { n: h.carry.length });
    h.carry = [];
  }
  // back under the deck
  const p = postPoint(r.sag);
  if (!h.carry.length && Math.hypot(h.x - p.x, h.y - p.y) < 1.1 && (!tgt || !falling(r).length)) {
    h.mode = 'hold';
    h.x = 0;
    emit('back');
  }
}

function markPassed(r, c, emit) {
  if (c.passed) return;
  c.passed = true;
  r.passed++;
  if(c.onGap && !c.tilted && !c.via && c.slip<.1){c.clean=true;r.clean++;}
  r.wave++;
  emit('pass', { c, wave: r.wave });
}

function toWater(r, c, emit, quiet) {
  c.st = 'water';
  c.y = 0.15;
  c.z = Math.max(c.z, 1.5);
  r.wet++;
  emit('splash', { c, quiet });
}

function moveTraffic(r, dt, wdt, emit) {
  const S = r.S;
  let ahead = null;
  const ice = pw(r, 'ice');
  for (const c of r.cars) {
    if (c.st === 'ride') {
      c.ride.t += dt;
      if (c.ride.t >= c.ride.dur) {
        c.st = 'drive';
        c.x = SAFE_X + c.len + 0.4 + r.rnd() * 1.2;
        c.y = DECK_Y;
        c.z = 0;
        c.spd = c.v * 0.7;
        markPassed(r, c, emit);
      }
      continue;
    }
    if (c.passed && c.st === 'drive') {
      // drive off to the right and away
      c.spd = Math.min(c.v * 1.3, c.spd + 6 * dt);
      c.x += c.spd * dt;
      c.y = DECK_Y;
      continue;
    }
    if (!inTraffic(c)) continue;
    let limit = ahead ? ahead.x - ahead.len - GAPM : Infinity;
    if (c.st === 'queue') limit = Math.min(limit, STOP_X - (ahead && ahead.st === 'queue' ? 0 : 0));
    // speed: uphill on the far half is slow when the deck sags; ice = zoom
    const mid = c.x - c.len / 2;
    let vt = c.v * (ice ? 1.7 : 1);
    if (r.phase === 'intro' || r.phase === 'sinking') vt = c.st === 'drive' && overlap(c) > 0 ? vt : 0;
    if (mid > -0.5 && mid < HALF && !ice) vt *= Math.max(0.3, 1 - r.sag * 1.15);
    if (c.st === 'queue') vt = Math.min(vt, 4.5);
    c.spd = Math.min(vt, c.spd + 7 * dt);
    let nx = c.x + c.spd * dt;
    if (nx > limit) {
      nx = Math.max(c.x, limit);
      c.spd = ahead ? Math.min(c.spd, ahead.spd) : 0;
    }
    c.x = nx;
    c.y = deckY(c.x - c.len / 2, r.sag);
    // sliding: the deck tilts too far → wheels slip → the car slides off the edge
    const ov = overlap(c);
    if (ov>0 && r.sag>.09) c.tilted=true;
    if (ov > 0 && !c.onGap) {
      c.onGap = true;
      emit('load', { c });
    }
    if (ov > 0 && c.kind !== 'train' && r.phase === 'play') {
      const tilt = r.sag - S.slip0;
      // a typhoon gust shoves light cars sideways even on a level deck
      const shove = r.gust > 0 && !pw(r, 'wind') ? S.wind * 0.6 * Math.sin((r.gust / 2.2) * Math.PI) * (1.6 / (c.w + 0.6)) : 0;
      if ((tilt > 0 || shove > 0) && !ice) {
        const before = c.slip;
        // cars near the middle (steepest, lowest) slide first; each car grips a bit differently
        const midK = 0.45 + 0.55 * (1 - Math.min(1, Math.abs(mid) / HALF));
        c.slip += (Math.max(0, tilt) * S.slipK * (0.6 + 0.4 * ov) * midK * (0.8 + 0.4 * ((c.id * 0.618) % 1)) + shove * ov) * wdt;
        if (before < 0.35 && c.slip >= 0.35) emit('skid', { c });
      } else c.slip = Math.max(0, c.slip - 0.6 * dt);
      if (c.slip >= 1) {
        r.stats.slips++;
        if (pw(r, 'shield')) startRide(r, c, 'shield');
        else {
          c.st = 'fall';
          c.fallT = 0;
          c.vy = 0;
          c.vx = -Math.sign(c.x - c.len / 2) * 0.6;
          c.fx = c.x;
          for (const o of r.cars) if (o !== c && o.st === 'drive') o.slip *= 0.45; // the deck lightens: the others get a moment
          emit('slide', { c });
        }
        continue;
      }
    } else if (c.slip > 0) c.slip = Math.max(0, c.slip - 0.6 * dt);
    if (c.st === 'drive' && c.x - c.len > SAFE_X) markPassed(r, c, emit);
    ahead = c;
  }
}

function stepFalling(r, wdt, emit) {
  for (const c of r.cars) {
    if (c.st !== 'fall') continue;
    c.fallT += wdt;
    if (c.fallT < TEETER) {
      // slides sideways to the edge and teeters there
      c.z = Math.min(2.4, c.z + wdt * 4);
      c.y = deckY(c.x - c.len / 2, r.sag);
    } else {
      c.vy -= 5.6 * wdt;
      c.y += c.vy * wdt;
      c.z += 0.8 * wdt;
      c.x += c.vx * wdt;
      if (c.y <= 0.25) toWater(r, c, emit);
    }
  }
}

function finish(r, emit, why) {
  if (r.over) return;
  r.over = true;
  const S = r.S;
  const done = !r.sunk && why !== 'time';
  const a = r.passed >= Math.ceil(r.total * 0.9);
  const b = done && r.wet === 0;
  const c = done && a && r.time <= S.par + INTRO;
  const stars = [a, b, c];
  const n = stars.filter(Boolean).length;
  const coins = r.clean*2 + r.passed * 4 + r.caught * 3 + r.waveBonus + n * 15;
  r.result = { clean:r.clean, passed: r.passed, total: r.total, wet: r.wet, caught: r.caught, time: r.time - INTRO, par: S.par, sunk: r.sunk, stars, n, coins, why: why || (r.sunk ? 'sunk' : 'clear'), maxWave: r.maxWave };
  emit('end', r.result);
}

// ── bots (also used by ?dev auto) ──
export const BRAINS = {
  idle: { kind: 'idle' },
  casual: { kind: 'casual', react: 0.9, wave: 2, stSend: 0.42, holdAt: 0.3, power: 0.5, lapse: 0.06 },
  good: { kind: 'good', react: 0.32, wave: 3, stSend: 0.5, holdAt: 0.12, power: 1, lapse: 0 },
};
function think(r, dt) {
  const ai = r.ai,
    h = r.hero;
  const inp = { hold: false, fly: null, go: 0, power: false };
  if (ai.kind === 'idle' || r.phase !== 'play') return inp;
  ai.t += dt;
  const fl = falling(r);
  const deck = pending(r);
  const busy = deck.length > 0 || r.cars.some((c) => c.st === 'ride');
  // lapses: a casual player sometimes lets go for a moment
  ai.lapseT -= dt;
  if (ai.lapseT <= 0) {
    ai.lapseT = 3 + r.rnd() * 5;
    if (r.rnd() < ai.lapse * 6) ai.lapse0 = 0.7;
  }
  ai.lapse0 = Math.max(0, (ai.lapse0 || 0) - dt);
  // catching
  if (fl.length) {
    if (ai.seen < 0) {
      ai.seen = ai.t;
      // a casual player sometimes freezes and keeps holding instead of flying off
      ai.skip = ai.kind === 'casual' && r.rnd() < 0.3;
    }
  } else ai.seen = -1;
  if (h.carry.length) inp.fly = { x: 9.6, y: DECK_Y + 2.2 };
  else if (fl.length && !ai.skip && ai.t - ai.seen >= ai.react && h.mode !== 'buckle') {
    const c = fl.reduce((a, b) => (b.y < a.y ? b : a));
    const err = ai.kind === 'casual' ? 0.9 : 0;
    inp.fly = { x: c.x - c.len / 2 + err, y: c.y + 0.4 + (c.fallT > TEETER ? c.vy * 0.12 : 0) };
  }
  // holding
  if (h.mode === 'hold') {
    if (busy) {
      if (ai.kind === 'good') {
        if (r.sag > 0.06) ai.push = true;
        if (r.sag < 0.01) ai.push = false;
        inp.hold = ai.push && (h.st > 0.04 || r.sag > r.S.slip0);
      } else {
        // the casual mistake: lets go to catch a breath while cars are still on the deck
        if (h.st < 0.3) ai.rest = true;
        if (h.st > 0.55) ai.rest = false;
        // pumps: pushes when it sags, eases off when level
        if (r.sag > ai.holdAt) ai.push = true;
        if (r.sag < 0.02) ai.push = false;
        inp.hold = !ai.rest && ai.push;
      }
    } else inp.hold = r.sag > ai.holdAt || ai.sending;
    if (ai.lapse0 > 0) inp.hold = false;
  }
  // sending cars
  ai.sendT -= dt;
  const front = r.cars.find((c) => c.st === 'queue');
  if (front && h.mode === 'hold' && !fl.length && ai.sendT <= 0) {
    const heavy = front.w >= 2.2;
    let want = ai.kind === 'casual' ? (ai.wantN ||= 2 + Math.floor(r.rnd() * 2)) : ai.wave;
    if (ai.kind === 'good') want = h.st > 0.75 ? 3 : h.st > 0.5 ? 2 : 1;
    if (heavy) want = Math.min(want, ai.kind === 'good' && h.st > 0.9 ? 2 : 1);
    if (front.kind === 'train') want = 1;
    const enough = front.kind === 'train' ? h.st > 0.95 : h.st >= (ai.kind === 'good' ? 0.32 : ai.stSend);
    const clear = deck.length === 0 || (deck.length < want && deck.every((c) => c.x < -2));
    if (enough && clear && r.sag < 0.32) {
      ai.sending = true;
      if (deck.length < want) {
        inp.go = 1;
        ai.sendT = ai.kind === 'good' ? 0.25 : 0.6;
      } else {
        ai.sending = false;
        ai.wantN = 0;
      }
    } else ai.sending = false;
  }
  // superpower
  if (h.cd <= 0 && !h.pw && ai.power > 0) {
    const need = ai.kind === 'good' ? fl.length > 0 || (busy && h.st < 0.35) || r.sag > r.S.slip0 : fl.length > 0 || r.sag > 0.6;
    if (need && (ai.kind === 'good' || r.rnd() < 0.015)) inp.power = true;
  }
  return inp;
}
