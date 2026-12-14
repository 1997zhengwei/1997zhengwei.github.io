// 摩天楼救援 — the pure round rules (no DOM, no three): node tools/check.mjs runs these with bots.
// The building is a dollhouse cut-away: floors f = 0..N-1 stacked FH apart, the roof is floor N.
// Everything happens on the 2D line (x across the floor, floor index, height above the floor).
import { BUILDINGS, HEROES, KINDS } from './data.mjs';

export const FH = 5.2; // floor-to-floor height
export const HW = 8; // half width inside the walls
export const XMAX = 7.4; // how far the hero centre can go
export const CXMAX = 7.15; // civilians
export const STAIR_HW = 1.2;
export const HELI_X = 0;
export const DEPTH = 7; // building depth (view only)
export const T0 = 3.2; // first ignition (seconds of fire clock)
export const LAND = 1.9;
export const stairX = (f) => (f % 2 === 0 ? 4.6 : -4.6); // the flight from floor f up to f+1
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sgn = (v) => (v < 0 ? -1 : 1);

function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function bagFloors(N, lvl = 0) {
  const out = [];
  for (let f = 1; f < N - 1; f++) if (f % 3 === 1 || (lvl >= 1 && f % 3 === 2 && f <= 2 + lvl * 3)) out.push(f);
  return out;
}

export function createRound({ bi = 0, hero = 0, up = {}, seed = 1, brain = null } = {}) {
  const B = BUILDINGS[bi];
  const N = B.floors,
    I = B.I;
  const rnd = mulberry(seed * 7919 + bi * 131 + 7);
  const H = HEROES[hero];
  const r = {
    B,
    bi,
    N,
    I,
    rnd,
    seed,
    time: 0,
    clock: 0,
    phase: 'land',
    over: false,
    result: null,
    slowT: 0,
    spread: 12.6 / (I * 0.85),
    ign: [],
    ox: [],
    gone: [],
    warned: [],
    wet: [],
    holes: [],
    civs: [],
    debris: [],
    drops: [], // ceiling debris / glass: { f, x, warn, kind }
    pipes: [],
    bags: bagFloors(N, up.bag || 0),
    ladderF: 2,
    saved: 0,
    spSaved: 0,
    lost: 0,
    dropped: 0,
    dropT: B.dropEvery ?? 4,
    waveT: B.waveLimit === 0 ? Infinity : T0 + I * 1.3,
    nid: 0,
    stats: { hits: 0, caught: 0, powers: 0, catches: 0, smashes: 0, throws: 0 },
    hero: {
      i: hero,
      def: H,
      f: N,
      x: B.tutorial ? stairX(N-1) : -2.6,
      y: 0,
      vx: 0,
      vy: 0,
      face: 1,
      climb: null,
      stack: [],
      stun: 0,
      out: 0,
      inv: 0,
      cd: 5,
      cdMax: H.cd * (1 - 0.12 * (up.cd || 0)),
      flight: 0, rage: 0,
      strong: 0,
      capBase: 4 + (up.cap || 0),
      speed: 6.6 * (1 + 0.08 * (up.speed || 0)),
      jumpHeld: false,
      throwing: false,
      delT: 0,
      moving: 0,
      ai: brain ? { ...brain, t: 0, goal: null, hold: 0, jumpT: 0 } : null,
    },
  };
  // fire schedule: each floor catches from the stairwell below, one floor every I seconds
  for (let f = 0; f <= N; f++) {
    r.wet[f] = B.hazard === 'wet' && (f===3 || (B.id==='campus' && f===5));
    r.ign[f] = T0 + (B.grace || 0) + f * I + (B.hazard === 'wet' ? Math.floor((f + 1) / 2) * 1.2 : 0);
    r.ox[f] = f === 0 ? 0 : stairX(f - 1);
    r.gone[f] = false;
  }
  r.ign0 = r.ign.slice();
  r.waves = 0;
  // holes: a broken patch you can drop through (stick down)
  for (let f = 2; f < N; f++) if (rnd() < (B.holeChance ?? .4)) r.holes[f] = clamp((rnd() - 0.5) * 4.4, -2.2, 2.2);
  if (B.hazard === 'gas') for (let f = 2; f < N-1; f += 3) r.pipes.push({ f, x: (rnd() - 0.5) * 3, ph: rnd() * 4 });
  placeCivs(r);
  return r;
}

function placeCivs(r) {
  const { N, B, rnd } = r;
  // The first descent follows the stairs. No jumps, ledges or blocked residents.
  if(B.tutorial) {
    const floors = [
      ['worker','dog'], [B.specials[0],'chef'], ['worker',B.specials[1]]
    ];
    floors.forEach((pair,i)=>{
      for(const [j,kind] of pair.entries()) {
        const x=(i===1?1:-1)*(j===0?3.1:.4);
        r.civs.push(newCiv(r,kind,i+1,x));
      }
    });
    r.total=r.civs.length;
    r.spTotal=r.civs.filter(c=>c.sp).length;
    return;
  }
  const elev = B.hazard === 'elevator';
  const centre = elev ? [-2.4, 2.4] : [-2.4, 0, 2.4];
  const spFloors = [];
  const lowTop = Math.max(3, Math.ceil((N - 1) * 0.6));
  const lowBot = Math.max(2, Math.floor(N * 0.28));
  // specials sit in the lower floors (greed!), spread out
  const pool = [];
  for (let f = lowBot; f <= lowTop; f++) pool.push(f);
  for (const k of B.specials) {
    const j = Math.floor(rnd() * pool.length);
    spFloors.push([pool[j], k]);
    pool.splice(j, 1);
    if (!pool.length) for (let f = lowBot; f <= lowTop; f++) pool.push(f);
  }
  for (let f = 1; f < N; f++) {
    const frac = (f - 1) / Math.max(1, N - 2);
    const want = B.id==='hosp' ? (f<3?3:2) : frac < 0.45 ? 3 : frac < 0.75 ? 2 : 1;
    const kinds = spFloors.filter(([g]) => g === f).map(([, k]) => k);
    while (kinds.length < want) kinds.push(B.extras[Math.floor(rnd() * B.extras.length)]);
    // positions: centre spots + the two wall pockets (beside the stairs)
    const spots = centre.map((x) => ({ x: x + (rnd() - 0.5) * 0.6, pocket: 0 }));
    if (B.hazard==='wet') {
      if(f===4 && B.id==='campus') spots.push({x:-6.75,pocket:-1});
    } else if (elev || B.hazard==='wind' || B.hazard==='glass') spots.push({ x: -6.75, pocket: -1 }, { x: 6.75, pocket: 1 });
    for (let j = spots.length - 1; j > 0; j--) {
      const k = Math.floor(rnd() * (j + 1));
      [spots[j], spots[k]] = [spots[k], spots[j]];
    }
    kinds.forEach((kind, j) => {
      let s = spots[j];
      const sp = !!KINDS[kind].special;
      // the cat goes on a shelf (jump!), so it needs a centre spot
      if (kind === 'cat' && s.pocket) {
        const alt = spots.findIndex((o, q) => q >= kinds.length && !o.pocket);
        if (alt >= 0) [spots[j], spots[alt]] = [spots[alt], spots[j]];
        s = spots[j];
      }
      if (r.holes[f] != null && !s.pocket && Math.abs(s.x - r.holes[f]) < 1.2) s.x = r.holes[f] + (s.x < r.holes[f] ? -1.3 : 1.3);
      const c = newCiv(r, kind, f, s.x);
      if (kind === 'cat' && !s.pocket) {
        c.shelf = true;
        c.y = 1.55;
      } else if (s.pocket) {
        const roll = rnd();
        if (kind === 'cleaner' || (roll < 0.4 && kind !== 'baby' && kind !== 'grandma' && kind !== 'dog')) {
          c.ledge = true; // hanging outside the side window
          c.x = s.pocket * 7.45;
        } else if (roll < 0.85) {
          c.deb = r.debris.length; // behind fallen debris: smash it first
          r.debris.push({ id: c.deb, f, x: s.pocket * 5.95, hp: 1 });
          c.x = s.pocket * 6.95;
        }
      }
      r.civs.push(c);
    });
  }
  r.total = r.civs.length;
  r.spTotal = r.civs.filter((c) => c.sp).length;
}
function newCiv(r, kind, f, x) {
  const c = { id: r.civs.length, kind, sp: !!KINDS[kind].special, f, x, y: 0, st: 'wait', ledge: false, deb: -1, shelf: false, bonus: true, t: r.rnd() * 3, vx: 0, via: '', fall: null };
  return c;
}
// as the fire climbs, people who hid in their rooms burst out a couple of floors above it
function wave(r, emit) {
  const ft = fireTop(r);
  const g = ft + 2 + (r.rnd() < 0.35 ? 1 : 0);
  if (g > r.N - 2 || r.gone[g]) return false;
  const n = 1 + (r.rnd() < 0.55 ? 1 : 0);
  const B = r.B;
  for (let j = 0; j < n; j++) {
    let x = 0;
    for (let k = 0; k < 12; k++) {
      x = (r.rnd() - 0.5) * 5.6;
      const busy = r.civs.some((c) => c.f === g && c.st !== 'saved' && c.st !== 'lost' && Math.abs(c.x - x) < 1.1);
      const hole = r.holes[g] != null && Math.abs(r.holes[g] - x) < 1.2;
      const elev = B.hazard === 'elevator' && Math.abs(x) < 1.3;
      if (!busy && !hole && !elev) break;
    }
    const c = newCiv(r, B.extras[Math.floor(r.rnd() * B.extras.length)], g, x);
    c.st = 'panic';
    c.pt = 1.2;
    r.civs.push(c);
    r.total++;
    emit('spawn', { c });
  }
  return true;
}

// ── queries ──
export function fireTop(r) {
  let t = -1;
  for (let f = 0; f < r.N; f++) if (r.ign[f] <= r.clock) t = f;
  return t;
}
export function fireSpan(r, f) {
  if (f < 0 || f >= r.N) return null;
  const t = r.clock - r.ign[f];
  if (t < 0) return null;
  const s = 0.7 + t * r.spread * (r.wet[f] ? 0.65 : 1);
  return [Math.max(-HW, r.ox[f] - s), Math.min(HW, r.ox[f] + s)];
}
export const collapseAt = (r, f) => r.ign[f] + r.I * 1.9;
export const capOf = (h) => h.rage > 0 ? h.capBase * 2 : h.capBase + (h.strong > 0 ? 4 : 0);
export const covered = (sp, x, pad = 0) => sp && x > sp[0] - pad && x < sp[1] + pad;
// One source of truth for game triggers, world markings and turn-by-turn hints.
export const WINDOW_X = 6.55, PAD_HALF = 1.7;
export const exitInfo = {
  heli: {name:'直升机',color:'#0879df',x:HELI_X},
  ladder: {name:'云梯窗',color:'#d83849',x:XMAX},
  bag: {name:'气垫窗',color:'#ec820b',x:-XMAX}
};
export function exitsOn(r,f) {
  if (f<0 || f>r.N || r.gone[f]) return [];
  if (f===r.N) return ['heli'];
  const out=[];
  if (f===r.ladderF) out.push('ladder');
  if (r.bags.includes(f)) out.push('bag');
  return out;
}
export function atExit(r,h=r.hero) {
  if(h.climb || h.out>0 || h.y>0 || r.gone[h.f]) return null;
  if(h.f===r.N && Math.abs(h.x-HELI_X)<PAD_HALF) return 'heli';
  if(h.f===r.ladderF && h.x>WINDOW_X) return 'ladder';
  if(h.x < -WINDOW_X && r.bags.includes(h.f)) return 'bag';
  return null;
}
export function nearBag(r,h) { return atExit(r,h)==='bag'; }

export function introGuide(r) {
  const h=r.hero;
  if(!r.B.tutorial || r.phase!=='play' || h.out || h.stack.length || h.climb) return null;
  let goal=null, best=Infinity;
  for(const c of r.civs) {
    if(c.st!=='wait' && c.st!=='panic') continue;
    const cost=20*Math.abs(c.f-h.f)+Math.abs(c.x-h.x);
    if(cost<best){goal=c;best=cost;}
  }
  if(!goal) return null;
  const down=goal.f<h.f, same=goal.f===h.f;
  const x=same ? goal.x : stairX(down?h.f-1:h.f);
  const near=!same && Math.abs(h.x-x)<STAIR_HW;
  return {via:'learn',f:h.f,mark:near?(down?'↓':'↑'):(x<h.x?'←':'→'),
    action:same?'靠近自动背起':near?(down?'往下拖下楼':'往上拖上楼'):'走到楼梯口'};
}

export function rescueGuide(r) {
  const h=r.hero;
  if(r.phase!=='play'||r.over||h.out>0||!h.stack.length||h.climb) return null;
  const here=atExit(r);
  if(here) return {via:here,f:h.f,mark:here==='bag'&&!h.throwing?'!':'…',action:here!=='bag'?'站稳自动送':h.throwing?'投送中':'点按投送'};
  if(h.def.power==='wind' && h.cd<=0) return {via:'wind',f:h.f,mark:'★',action:'点技能全送走'};
  const speed=h.speed*(h.flight||h.strong||h.rage?1:Math.max(.55,1-.065*h.stack.length));
  const dir=x=>x<h.x?'←':'→';
  const steps=stairX(h.f);
  let best=null;
  // Prefer a safe same-floor window, then the first suitable floor above.
  // Never send someone down towards the advancing fire.
  for(let f=h.f;f<=r.N;f++){
    let cost=Infinity;
    for(const via of exitsOn(r,f)){
      const x=exitInfo[via].x;
      const t=travel(r,h.f,h.x,f,x,speed);
      if(f<r.N && safeLeft(r,f,x)<t+.3+.2*h.stack.length) continue;
      if(f===h.f && f<r.N){
        const fire=fireSpan(r,f);
        if(fire && fire[0]<=Math.max(h.x,x) && fire[1]>=Math.min(h.x,x)) continue;
      }
      if(t<cost){best={via,f};cost=t;}
    }
    if(best) break;
  }
  if(!best) return null;
  if(best.f===h.f){
    const x=exitInfo[best.via].x;
    const inZone=best.via==='heli'?Math.abs(x-h.x)<PAD_HALF:Math.abs(x-h.x)<XMAX-WINDOW_X;
    return {...best,mark:inZone?'↓':dir(x),action:inZone?'落地送人':
      best.via==='heli'?'停机坪自动送':best.via==='bag'?'左窗点投送':'右窗自动送'};
  }
  const up=Math.abs(h.x-steps)<STAIR_HW;
  return {...best,mark:h.flight||h.rage||up?'↑':dir(steps),
    action:h.flight?'上滑飞升':h.rage?'上滑跳层':up?'上滑上楼':steps<h.x?'去左边楼梯':'去右边楼梯'};
}
export function canThrow(r) {
  const h = r.hero;
  return r.phase === 'play' && h.out <= 0 && h.stack.length > 0 && nearBag(r, h);
}
export function windAt(r, f) {
  if (r.B.hazard !== 'wind' || f < r.N - 4) return 0;
  const s = Math.sin(r.clock * 0.5);
  return Math.sign(s) * Math.min(1, Math.abs(s) * 3) * (f >= r.N ? 3.4 : 2.6);
}
export const hookX = (r) => 6.2 * Math.sin(r.clock * 0.85);
export function elevator(r) {
  // the car drops every 9 s: 1.4 s warning, then it falls past every floor in 1.1 s
  if (r.B.hazard !== 'elevator' || r.clock < T0) return null;
  const c = (r.clock - T0 + 3) % 9;
  if (c < 1.4) return { warn: 1, y: (r.N - 0.2) * FH };
  if (c < 2.5) return { warn: 0, y: (r.N - 0.2) * FH * (1 - (c - 1.4) / 1.1) };
  return null;
}
export const ELEV_X = 0;
export function pipeState(r, p) {
  if (p.f > fireTop(r) + 4 || r.gone[p.f]) return 0;
  const c = (r.clock + p.ph) % 4.6;
  return c < 1.1 ? 1 : c < 2.0 ? 2 : 0; // 1 = hissing, 2 = blasting
}

// ── the round step ──
export function step(r, dt, inp = {}, emit = () => {}) {
  const h = r.hero;
  if (r.over) return;
  if (h.ai) inp = botInput(r, dt);
  r.time += dt;
  const slow = r.slowT > 0 ? 0.3 : 1;
  if (r.slowT > 0) r.slowT -= dt;
  const fdt = dt * slow; // fire / hazard / civilian clock
  // Keep the tutorial fire on the empty ground floor.
  r.clock = r.B.tutorial ? Math.min(12,r.clock+fdt) : r.clock+fdt;
  if (r.phase === 'land') {
    if (r.time >= LAND) {
      r.phase = 'play';
      emit('landed', {});
    }
    return;
  }
  // fire: ignition, warnings, collapses
  for (let f = 0; f < r.N; f++) {
    if (r.gone[f]) continue;
    if (!r['ig' + f] && r.clock >= r.ign[f]) {
      r['ig' + f] = 1;
      emit('ignite', { f });
    } else if (r['ig' + f] && r.clock < r.ign[f]) r['ig' + f] = 0; // frozen back
    const ca = collapseAt(r, f);
    if (!r.warned[f] && r.clock >= ca - 1.5) {
      r.warned[f] = true;
      emit('warn', { f });
    }
    if (r.clock >= ca) {
      r.gone[f] = true;
      emit('collapse', { f });
    }
  }
  const ft = fireTop(r);
  const nl = clamp(ft + 2, 1, r.N - 1);
  if (nl !== r.ladderF) {
    r.ladderF = nl;
    emit('ladder', { f: nl });
  }
  if (r.clock >= r.waveT) {
    r.waveT += r.I * 0.75;
    const limit=r.B.waveLimit ?? (r.N-2);
    if (++r.waves > limit || !wave(r, emit) || r.waves===r.B.waveLimit) r.waveT = Infinity;
  }
  hazards(r, fdt, emit);
  heroStep(r, dt, inp, emit);
  civStep(r, fdt, dt, emit);
  // end of round
  const open = r.civs.some((c) => c.st === 'wait' || c.st === 'panic' || c.st === 'fall');
  if (!open && h.stack.length === 0 && h.out <= 0 && r.waveT === Infinity) return finish(r, 'clear', emit);
  if (r.clock >= r.ign[r.N]) return finish(r, 'collapse', emit);
  if (r.time > 200) return finish(r, 'time', emit);
}

function finish(r, why, emit) {
  const h = r.hero;
  // fly out with whoever is still on your back
  for (const id of h.stack) deliver(r, r.civs[id], 'fly', emit);
  h.stack = [];
  for (const c of r.civs)
    if (c.st === 'wait' || c.st === 'panic' || c.st === 'fall') {
      c.st = 'lost';
      r.lost++;
    }
  r.over = true;
  r.phase = 'end';
  const s1 = r.saved >= Math.ceil(r.total * 0.6);
  const s2 = r.spSaved >= r.spTotal;
  const s3 = r.dropped === 0 && r.saved >= Math.ceil(r.total * 0.75);
  const stars = [s1, s2, s3];
  const n = stars.filter(Boolean).length;
  r.result = { why, saved: r.saved, total: r.total, sp: r.spSaved, spTotal: r.spTotal, dropped: r.dropped, stars, n, coins: r.saved * 10 + r.spSaved * 20 + n * 25, time: r.time };
  emit('end', r.result);
}

function deliver(r, c, via, emit) {
  if (c.st === 'saved') return;
  c.st = 'saved';
  c.via = via;
  r.saved++;
  if (via === 'blown') c.bonus = false;
  if (c.sp && c.bonus) r.spSaved++;
  emit('save', { c, via });
}

function hazards(r, fdt, emit) {
  const h = r.hero;
  const ft = fireTop(r);
  // ceiling debris near the fire (every building) and exploding windows (TV tower)
  r.dropT -= fdt;
  if (r.dropT <= 0) {
    r.dropT = (r.B.dropEvery ?? 3) + r.rnd() * 1.6;
    if (h.out <= 0 && !h.climb && h.f < r.N && h.f >= 1 && h.f <= ft + 2 && !r.gone[h.f]) {
      const glass = r.B.hazard === 'glass' && r.rnd() < 0.6;
      const x = clamp(h.x + (h.face || 1) * (0.6 + r.rnd() * 2.6) + (r.rnd() - 0.5), -7, 7);
      r.drops.push({ f: h.f, x, warn: glass ? 1.0 : 1.1, kind: glass ? 'glass' : 'debris', w: glass ? 1.4 : 0.95 });
      emit('dropWarn', { f: h.f, x, kind: glass ? 'glass' : 'debris' });
    }
  }
  for (let j = r.drops.length - 1; j >= 0; j--) {
    const d = r.drops[j];
    d.warn -= fdt;
    if (d.warn <= 0) {
      r.drops.splice(j, 1);
      emit('crash', d);
      if (h.f === d.f && !h.climb && h.out <= 0 && Math.abs(h.x - d.x) < d.w && h.y < 1.8) hit(r, d.kind, emit);
    }
  }
  if (h.out > 0 || h.climb) return;
  for (const p of r.pipes) {
    const s = pipeState(r, p);
    if (s !== p.s) {
      p.s = s;
      if (s === 2) emit('gas', p);
    }
    if (s === 2 && h.f === p.f && Math.abs(h.x - p.x) < 1.6) hit(r, 'gas', emit);
  }
  const el = elevator(r);
  if (el && !el.warn && h.f < r.N && Math.abs(h.x - ELEV_X) < 1.0 && Math.abs(el.y - (h.f * FH + 1)) < 1.6) hit(r, 'elevator', emit);
  if (el?.warn && !r.elWarn) emit('elevWarn', {});
  r.elWarn = !!el?.warn;
  if (r.B.hazard === 'wind' && h.f === r.N && Math.abs(h.x - hookX(r)) < 0.85) hit(r, 'hook', emit);
}

function hit(r, kind, emit) {
  const h = r.hero;
  if (h.inv > 0) return;
  h.inv = 1.0;
  h.stun = 0.45;
  h.vx = 0;
  r.stats.hits++;
  const k = h.strong > 0 ? 0 : Math.min(2, h.stack.length);
  const off = [];
  for (let j = 0; j < k; j++) {
    const c = r.civs[h.stack.pop()];
    const dir = (j % 2 ? 1 : -1) * (h.x > 4 ? -1 : h.x < -4 ? 1 : sgn(r.rnd() - 0.5));
    let x1 = clamp(h.x + dir * (1.8 + r.rnd() * 1.6), -6.4, 6.4);
    c.st = 'fall';
    c.shelf = false;
    c.ledge = false;
    c.deb = -1;
    c.f = h.f;
    const x0 = clamp(h.x, -CXMAX, CXMAX);
    c.fall = { x0, x1, y0: 2.2 + (h.stack.length + j) * 0.5, t: 0 };
    c.x = x0;
    off.push(c);
  }
  r.dropped += k;
  emit('hit', { kind, off });
}

function caught(r, why, emit) {
  const h = r.hero;
  h.flight = h.rage = 0;
  r.stats.caught++;
  const n = h.stack.length;
  for (const id of h.stack) deliver(r, r.civs[id], 'blown', emit);
  r.dropped += n;
  h.stack = [];
  h.out = 2.0;
  h.outFrom = { f: h.f, x: h.x, why };
  h.climb = null;
  h.vx = h.vy = h.y = 0;
  h.throwing = false;
  emit('caught', { why, n });
}

function respawn(r, emit) {
  const h = r.hero;
  const sp = respawnSpot(r);
  const g = sp.f;
  h.f = g;
  h.x = sp.x;
  h.y = 0;
  h.inv = 1.5;
  h.face = -sgn(h.x);
  emit('back', { f: g });
}

function heroStep(r, dt, inp, emit) {
  const h = r.hero;
  h.inv = Math.max(0, h.inv - dt);
  h.flight = Math.max(0, h.flight - dt);
  h.rage = Math.max(0, h.rage - dt);
  h.strong = Math.max(0, h.strong - dt);
  h.cd = Math.max(0, h.cd - dt);
  h.stun = Math.max(0, h.stun - dt);
  if (h.out > 0) {
    h.out -= dt;
    if (h.out <= 0) respawn(r, emit);
    return;
  }
  // stairs / holes / power flights
  if (h.climb) {
    const c = h.climb;
    c.t += dt / c.dur;
    const k = Math.min(1, c.t);
    if(c.steer) {
      h.x=clamp(h.x+(inp.x||0)*h.speed*dt,-XMAX,XMAX);
      if(inp.x) h.face=sgn(inp.x);
    } else h.x = c.x0 + (c.x1 - c.x0) * k;
    h.y = (c.f1 - c.f0) * FH * (c.kind === 'drop' || c.kind === 'pound' ? k * k : c.kind === 'jet' ? 1 - (1 - k) * (1 - k) : k);
    if (c.t >= 1) {
      h.climb = null;
      h.f = c.f1;
      h.y = 0;
      h.vy = 0;
      if (h.f < r.N && r.gone[h.f]) return caught(r, 'collapse', emit); // the floor fell while you were on the stairs
      if(c.kind==='jet'||c.kind==='leap') {
        for(const d of r.debris) if(d.f===h.f && d.hp>0 && Math.abs(h.x-d.x)<.92) {
          if(c.kind==='leap') shatter(r,d,emit);
          else h.x=clamp(d.x+(h.x<d.x?-1:1)*.92,-XMAX,XMAX);
        }
      }
      emit('arrive', { f: h.f, kind: c.kind });
    }
    return;
  }
  if (inp.power && h.cd <= 0) usePower(r, emit);
  if (h.climb) return;
  const n = h.stack.length;
  const load = h.flight > 0 || h.rage > 0 || h.strong > 0 ? 1 : Math.max(0.55, 1 - 0.065 * n);
  const want = h.stun > 0 ? 0 : clamp(inp.x || 0, -1, 1) * h.speed * load;
  const accel = r.wet[h.f] ? 7 : 46;
  const dv = want - h.vx;
  h.vx += clamp(dv, -accel * dt, accel * dt);
  const w = windAt(r, h.f);
  let x = h.x + (h.vx + w) * dt;
  // walls and debris
  x = clamp(x, -XMAX, XMAX);
  for (const d of r.debris) {
    if (d.hp <= 0 || d.f !== h.f) continue;
    const lim = 0.5 + 0.42;
    if (Math.abs(x - d.x) < lim) {
      if (h.rage > 0) { shatter(r,d,emit); continue; }
      x = d.x + (h.x < d.x ? -lim : lim);
      if (h.vx * (d.x - h.x) > 0) h.vx = 0; // only stop motion into the debris (wind can pin you otherwise)
      const pushing = (inp.x || 0) * (d.x - h.x) > 0.2;
      if (pushing && h.stun <= 0) {
        d.hp -= dt * (h.strong > 0 ? 9 : 2.0);
        d.pt = (d.pt || 0) - dt;
        if (d.pt <= 0) {
          d.pt = 0.16;
          emit('punch', { d });
        }
        if (d.hp <= 0) {
          r.stats.smashes++;
          emit('smash', { d });
        }
      }
    }
  }
  h.moving = Math.abs(x - h.x) / Math.max(dt, 1e-4);
  h.x = x;
  if (Math.abs(inp.x || 0) > 0.15 && h.stun <= 0) h.face = sgn(inp.x);
  // jump (stick up away from the stairs)
  const up = (inp.y || 0) > 0.55,
    down = (inp.y || 0) < -0.55;
  const atUp = h.f < r.N && Math.abs(h.x - stairX(h.f)) < STAIR_HW && (h.f + 1 >= r.N || !r.gone[h.f + 1]);
  const atDown = h.f > (r.B.tutorial ? 1 : 0) && Math.abs(h.x - stairX(h.f - 1)) < STAIR_HW && !r.gone[h.f - 1];
  const atHole = h.f > 0 && r.holes[h.f] != null && Math.abs(h.x - r.holes[h.f]) < 1.0 && !r.gone[h.f - 1];
  if (h.y <= 0 && h.stun <= 0) {
    const dir = up ? 1 : down ? -1 : 0;
    const target = h.f + dir;
    if (dir && (h.flight > 0 || (h.rage > 0 && up && !h.jumpHeld)) &&
        target >= (r.B.tutorial ? 1 : 0) && target <= r.N && !r.gone[target] && !r.gone[h.f]) {
      const jet = h.flight > 0;
      h.climb = {f0:h.f,f1:target,x0:h.x,x1:h.x,t:0,dur:jet ? .25 : .38,steer:jet,kind:jet?'jet':'leap'};
      h.jumpHeld=true;
      h.vx=0;
      emit('climb',{up:dir>0});
      return;
    }
    if (up && atUp && h.rage <= 0) {
      const sx = stairX(h.f);
      h.climb = { f0: h.f, f1: h.f + 1, x0: sx - 1, x1: sx + 1, t: 0, dur: 0.5 + 0.03 * n, kind: 'up' };
      h.vx = 0;
      h.jumpHeld = true;
      emit('climb', { up: 1 });
      return;
    }
    if (down && (atDown || atHole)) {
      if (atDown) {
        const sx = stairX(h.f - 1);
        h.climb = { f0: h.f, f1: h.f - 1, x0: sx + 1, x1: sx - 1, t: 0, dur: 0.42 + 0.02 * n, kind: 'down' };
      } else h.climb = { f0: h.f, f1: h.f - 1, x0: h.x, x1: h.x, t: 0, dur: 0.38, kind: 'drop' };
      h.climb.t = 0;
      h.vx = 0;
      emit('climb', { up: 0 });
      return;
    }
    if (up && !h.jumpHeld) {
      h.vy = 9.6;
      h.y = 0.001;
      emit('jump', {});
    }
  }
  if (up) h.jumpHeld = true;
  else if ((inp.y || 0) < 0.3) h.jumpHeld = false;
  if (h.y > 0) {
    h.vy -= 28 * dt;
    h.y += h.vy * dt;
    if (h.y <= 0) {
      h.y = 0;
      h.vy = 0;
    }
  }
  // fire and collapse
  if (h.f < r.N) {
    if (r.gone[h.f]) return caught(r, 'collapse', emit);
    if (h.inv <= 0 && covered(fireSpan(r, h.f), h.x, -0.15)) return caught(r, 'fire', emit);
  }
  // pick up (walk into people; ledges need the window, the cat needs a jump)
  const cap = capOf(h);
  for (const c of r.civs) {
    if (c.f !== h.f || h.stack.length >= cap) continue;
    if (c.st === 'fall') {
      if (c.fall.t > 0.15 && Math.abs(c.x - h.x) < 1.1) {
        c.st = 'carried';
        h.stack.push(c.id);
        r.stats.catches++;
        r.dropped = Math.max(0, r.dropped - 1); // a mid-air catch doesn't count as a drop
        emit('catch', { c });
      }
      continue;
    }
    if (c.st !== 'wait' && c.st !== 'panic') continue;
    if (c.deb >= 0 && r.debris[c.deb].hp > 0) continue;
    if (c.ledge) {
      if (Math.abs(h.x) < 6.7 || sgn(h.x) !== sgn(c.x)) continue;
    } else if (Math.abs(c.x - h.x) > 0.85) continue;
    if (c.shelf && h.y < 0.75 && !h.rage && !h.flight) continue;
    c.st = 'carried';
    h.stack.push(c.id);
    emit('pick', { c });
  }
  // cat on top
  const ci = h.stack.findIndex((id) => r.civs[id].kind === 'cat');
  if (ci >= 0 && ci !== h.stack.length - 1) h.stack.push(h.stack.splice(ci, 1)[0]);
  // deliveries
  h.delT -= dt;
  if (h.stack.length && h.y <= 0) {
    const exit = atExit(r,h);
    const heli = exit==='heli', ladder = exit==='ladder';
    if ((heli || ladder) && h.delT <= 0) {
      deliver(r, r.civs[h.stack.pop()], heli ? 'heli' : 'ladder', emit);
      h.delT = 0.2;
    }
    if (nearBag(r, h) && (inp.act || h.throwing)) {
      h.throwing = true;
      if (h.delT <= 0) {
        const c = r.civs[h.stack.pop()];
        r.stats.throws++;
        deliver(r, c, 'bag', emit);
        h.delT = 0.2;
      }
    }
  }
  if (!h.stack.length || !nearBag(r, h)) h.throwing = false;
}

function shatter(r,d,emit) {
  if (d.hp<=0) return;
  d.hp=0;
  r.stats.smashes++;
  emit('smash',{d});
}

export function usePower(r, emit) {
  const h = r.hero;
  if (r.over || r.phase !== 'play' || h.out > 0 || h.climb || h.cd > 0 || r.gone[h.f]) return false;
  const kind = h.def.power;
  if (kind === 'freeze' || (kind === 'wind' && !h.stack.length)) {
    const thunder = kind === 'freeze';
    const push = thunder ? 7 : 3.5;
    const f0 = Math.max(0, h.f - 2);
    for (let g=f0;g<=r.N;g++) {
      if (r.gone[g]) continue;
      const base=r.clock+push+(g-f0)*r.I*.6;
      const delayed = Math.min(r.ign0[g]+12, Math.max(r.ign[g]+push,base));
      // Even late casts extinguish live floors, without extending the roof clock indefinitely.
      r.ign[g]=Math.max(r.ign[g],delayed,thunder && g<=h.f && g<r.N ? r.clock+push : 0);
      if (collapseAt(r,g)>r.clock+1.5) r.warned[g]=false;
    }
    if (thunder) for (const d of r.debris)
      if (d.f>=f0 && d.f<=h.f && !r.gone[d.f]) shatter(r,d,emit);
  } else if (kind === 'flight') h.flight=5;
  else if (kind === 'rage') h.rage=7;
  else if (kind === 'vine' || kind === 'disc') {
    const disc=kind==='disc', got=[];
    const debris = r.debris.filter(d=>d.f===h.f && d.hp>0);
    const list=r.civs.filter(c=>c.f===h.f && ['wait','panic','fall'].includes(c.st))
      .sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x));
    if (disc) for(const d of debris) shatter(r,d,emit);
    for(const c of list) {
      if(h.stack.length>=capOf(h) || (disc && got.length===2)) break;
      if(c.deb>=0) shatter(r,r.debris[c.deb],emit);
      if(c.st==='fall') {r.stats.catches++; r.dropped=Math.max(0,r.dropped-1);}
      c.st='carried';
      h.stack.push(c.id);
      got.push(c);
    }
    if(!got.length && !(disc && debris.length)) {
      emit('miss',{msg:h.stack.length>=capOf(h)?'背满了':'本层无人'});
      return false;
    }
    emit(kind,{got,targets:disc?[...debris,...got].map(t=>t.x):[]});
  }
  else if (kind === 'jet') {
    if(h.f===r.N) {emit('miss',{msg:'已到楼顶'});return false;}
    const g = Math.min(r.N, h.f + 4);
    h.climb = { f0: h.f, f1: g, x0: h.x, x1: h.x, t: 0, dur: 0.5 + 0.16 * (g - h.f), kind: 'jet' };
  } else if (kind === 'wind') {
    for (const id of [...h.stack].reverse()) deliver(r, r.civs[id], 'wind', emit);
    h.stack = [];
  } else if (kind === 'strong') h.strong = 7;
  h.cd = h.cdMax;
  r.stats.powers++;
  emit('power', { kind });
  return true;
}

function civStep(r, fdt, dt, emit) {
  for (const c of r.civs) {
    if (c.st === 'saved' || c.st === 'lost' || c.st === 'carried') continue;
    c.t += fdt;
    if (r.gone[c.f]) {
      c.st = 'lost';
      r.lost++;
      emit('lost', { c });
      continue;
    }
    const sp = fireSpan(r, c.f);
    if (c.st === 'fall') {
      c.fall.t += dt / 0.75;
      const k = Math.min(1, c.fall.t);
      c.x = c.fall.x0 + (c.fall.x1 - c.fall.x0) * k;
      c.y = c.fall.y0 * (1 - k) + Math.sin(k * Math.PI) * 1.6;
      if (k >= 1) {
        c.st = 'panic';
        c.y = 0;
        c.pt = 1.5;
        emit('land', { c });
      }
      continue;
    }
    const near = sp && (c.x > sp[0] - 1.6 && c.x < sp[1] + 1.6);
    if (c.st === 'wait' && near && !c.ledge && !c.shelf && !(c.deb >= 0 && r.debris[c.deb].hp > 0)) {
      c.st = 'panic';
      c.pt = 3;
    }
    if (c.st === 'panic') {
      c.pt -= fdt;
      let dir;
      if (sp) dir = r.ox[c.f] < c.x ? 1 : -1;
      else {
        if (!c.wd || r.rnd() < fdt * 0.8) c.wd = r.rnd() < 0.5 ? -1 : 1;
        dir = c.wd;
      }
      let x = c.x + dir * (sp ? 2.0 : 1.1) * fdt;
      x = clamp(x, -CXMAX, CXMAX);
      for (const d of r.debris) if (d.hp > 0 && d.f === c.f && Math.abs(x - d.x) < 0.8) x = d.x + (c.x < d.x ? -0.8 : 0.8);
      if (Math.abs(x) >= CXMAX - 0.01 && !sp) c.wd = -c.wd;
      c.x = x;
      if (!sp && c.pt <= 0) c.st = 'wait';
    }
    if (covered(sp, c.x, 0.1)) {
      c.st = 'lost';
      r.lost++;
      emit('lost', { c });
    }
  }
}

// ── bots (tools/check.mjs and ?dev auto) ──
export const BRAINS = {
  idle: null,
  casual: { think: 0.6, noise: 0.45, greed: 3, dodge: 0.35, margin: 3.5, power: 0.25, slack: 0.5 },
  good: { think: 0.2, noise: 0.05, greed: 9, dodge: 0.95, margin: 1.6, power: 1, slack: 0.1 },
};
function travel(r, f0, x0, f1, x1, sp) {
  let t = 0,
    x = x0,
    f = f0;
  let guard = 0;
  while (f !== f1 && guard++ < 40) {
    const up = f1 > f;
    const sx = up ? stairX(f) : stairX(f - 1);
    t += Math.abs(sx - x) / sp + 0.55;
    x = up ? sx + 1 : sx - 1;
    f += up ? 1 : -1;
  }
  return t + Math.abs(x1 - x) / sp;
}
// seconds before (f, x) is swallowed by fire
function safeLeft(r, f, x) {
  if (f >= r.N) return 999;
  if (r.gone[f]) return -1;
  const t = r.clock - r.ign[f];
  const d = Math.abs(x - r.ox[f]) - 0.7;
  const spd = r.spread * (r.wet[f] ? 0.65 : 1);
  const tCover = d / spd - Math.max(0, t) + Math.max(0, -t);
  return Math.min(tCover, collapseAt(r, f) - r.clock - 1.5) / (r.slowT > 0 ? 0.3 : 1);
}
function botGoal(r) {
  const h = r.hero,
    A = h.ai;
  const sp = h.speed * Math.max(0.6, 1 - 0.065 * h.stack.length);
  const cap = capOf(h);
  const cands = [];
  for (const c of r.civs) {
    if (c.st !== 'wait' && c.st !== 'panic' && c.st !== 'fall') continue;
    const gx = c.ledge ? sgn(c.x) * XMAX : c.x;
    const est = travel(r, h.f, h.x, c.f, gx, sp) + (c.deb >= 0 && r.debris[c.deb].hp > 0 ? 0.6 : 0) + (c.shelf ? 0.4 : 0);
    // after the pick-up you still have to get out above the fire
    const back = travel(r, c.f, gx, Math.min(r.N, c.f + 1), stairX(c.f), sp) * 0.6;
    if (safeLeft(r, c.f, gx) < est + back + A.margin) continue;
    cands.push({ c, est, score: est - (c.sp ? 2.5 : 0) + (c.f < h.f ? 0 : 0) });
  }
  cands.sort((a, b) => a.score - b.score);
  const full = h.stack.length >= Math.min(cap, A.greed);
  // delivery targets
  const dels = [];
  if (h.stack.length) {
    dels.push({ f: r.N, x: HELI_X, via: 'heli' });
    if (!r.gone[r.ladderF]) dels.push({ f: r.ladderF, x: XMAX, via: 'ladder' });
    for (const b of r.bags) if (!r.gone[b]) dels.push({ f: b, x: -XMAX, via: 'bag' });
    for (const d of dels) {
      d.est = travel(r, h.f, h.x, d.f, d.x, sp);
      if (safeLeft(r, d.f, d.x) < d.est + A.margin) d.est = 999;
    }
    dels.sort((a, b) => a.est - b.est);
  }
  const danger = h.f < r.N && safeLeft(r, h.f, h.x) < 4;
  if (h.stack.length && (full || !cands.length || (danger && !cands.some((o) => o.c.f === h.f)) || (cands[0] && dels[0] && cands[0].est > dels[0].est * 2.5 && h.stack.length >= 2))) {
    const d = dels[0];
    if (d && d.est < 999) return { f: d.f, x: d.x, via: d.via };
    return { f: r.N, x: HELI_X, via: 'heli' };
  }
  if (cands.length) {
    const o = cands[0].c;
    return { f: o.f, x: o.ledge ? sgn(o.x) * XMAX : o.x, civ: o.id, shelf: o.shelf };
  }
  // nothing to do: wait above the fire, near the roof
  return { f: Math.min(r.N, Math.max(fireTop(r) + 2, h.f)), x: 0, idle: true };
}
function botInput(r, dt) {
  const h = r.hero,
    A = h.ai,
    rnd = r.rnd;
  const out = { x: 0, y: 0, act: false, power: false };
  if (r.phase !== 'play' || h.out > 0 || h.climb) return out;
  A.t -= dt;
  if (A.t <= 0 || !A.goal || (A.goal.civ != null && r.civs[A.goal.civ].st === 'carried')) {
    A.t = A.think * (0.7 + rnd() * 0.6);
    A.goal = botGoal(r);
    A.wob = (rnd() - 0.5) * A.noise * 2;
  }
  const g = A.goal;
  let tx;
  if (g.f === h.f) tx = g.x;
  else if (g.f > h.f) tx = stairX(h.f);
  else tx = stairX(h.f - 1);
  const dx = tx - h.x;
  const atStair = Math.abs(dx) < 0.7 && g.f !== h.f;
  if (!atStair && Math.abs(dx) > 0.3) out.x = clamp(dx / 0.9, -1, 1);
  if (r.wet[h.f]) out.x = clamp(dx / 2.2 - h.vx * 0.28, -1, 1);
  out.x = clamp(out.x * (1 - A.noise * 0.3) + A.wob * 0.3 * Math.sign(out.x || 0), -1, 1);
  if (atStair) out.y = g.f > h.f ? 1 : -1;
  // the cat on the shelf: jump under it
  A.jumpT -= dt;
  if (g.f === h.f && g.shelf && Math.abs(dx) < 0.55 && h.y <= 0 && A.jumpT <= 0) {
    out.y = 1;
    A.jumpT = 0.5;
  }
  if (g.f === h.f && g.via === 'bag' && nearBag(r, h)) out.act = true;
  if (g.f!==h.f && (h.flight>0 || (h.rage>0 && g.f>h.f))) {
    out.y = h.rage>0 && h.jumpHeld ? 0 : Math.sign(g.f-h.f);
    out.x = 0;
  }
  // dodge warnings
  if (rnd() < A.dodge * (dt * 8) || A.dodging > 0) {
    A.dodging = Math.max(0, (A.dodging || 0) - dt);
    for (const d of r.drops)
      if (d.f === h.f && Math.abs(d.x - h.x) < d.w + 0.5 && d.warn < 1.0) {
        out.x = h.x > d.x ? 1 : -1;
        if (Math.abs(h.x) > 6.8) out.x = -Math.sign(h.x);
        A.dodging = 0.25;
      }
    for (const p of r.pipes) {
      const s = pipeState(r, p);
      if (s && p.f === h.f && Math.abs(p.x - h.x) < 2.3) out.x = Math.abs(p.x - h.x) < 1.75 ? (h.x > p.x ? 1 : -1) : 0;
    }
    const el = elevator(r);
    if (el && h.f < r.N && Math.abs(h.x - ELEV_X) < 1.9 && (el.warn || el.y > h.f * FH - 1)) out.x = Math.abs(h.x - ELEV_X) < 1.1 ? (h.x > ELEV_X ? 1 : -1) : Math.sign(h.x - ELEV_X) * 0.01;
    if (r.B.hazard === 'wind' && h.f === r.N) {
      const hx = hookX(r),
        nx = 6.2 * Math.sin((r.clock + 0.4) * 0.85);
      if (Math.abs(nx - h.x) < 1.4 || Math.abs(hx - h.x) < 1.2) out.x = h.x > nx ? 1 : -1;
    }
  }
  // superpower
  if (h.cd <= 0 && rnd() < A.power * dt * 3) {
    const ft = fireTop(r);
    const k = h.def.power;
    const here = r.civs.filter((c) => c.f === h.f && (c.st === 'wait' || c.st === 'panic' || c.st === 'fall')).length;
    let use = false;
    if (k === 'freeze') use = h.f < r.N && ((h.f - ft <= 2 && ft >= 0) || r.debris.some(d=>d.hp>0 && d.f===h.f));
    else if (k === 'flight') use = Math.abs(g.f-h.f)>=1;
    else if (k === 'rage') use = here>=2 || h.stack.length>=2 || g.f>h.f;
    else if (k === 'vine' || k === 'disc') use = here >= 2 || (here >= 1 && r.civs.some((c) => c.f === h.f && (c.ledge || c.shelf || c.deb >= 0) && c.st === 'wait'));
    else if (k === 'jet') use = g.f - h.f >= 3 && h.stack.length>0;
    else if (k === 'wind') use = h.stack.length >= 3;
    else if (k === 'strong') use = here >= 2 && h.stack.length >= capOf(h) - 2;
    if (A.slack > 0.3 && rnd() < 0.3 && (k!=='jet' || h.stack.length)) use = true; // casual players just press it
    out.power = use;
  }
  return out;
}

// where the hero flies back in after being blown out (shared with the view)
export function respawnSpot(r) {
  const h = r.hero;
  const ft = fireTop(r);
  let g = Math.max(h.outFrom ? h.outFrom.f : r.N, ft + 1);
  while (g < r.N && (r.gone[g] || r.ign[g] - r.clock < 3)) g++;
  g = Math.min(g, r.N);
  return { f: g, x: g < r.N ? stairX(g) : -2 };
}
