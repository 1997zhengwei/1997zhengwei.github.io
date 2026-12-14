// Rules of 玩具车闯全屋: car physics in track space, drift-and-boost, jumps, hazards,
// rival cars, payouts and the save. No DOM, no three.js: node runs it for the robot tests.
import { buildTrack, frameAt, sdiff, wrap, inGap } from './track.mjs';
import { ROOMS, roomById } from './rooms.mjs';

export const TOP = 15;            // stock top speed, track units per second
const ACC = 1.5, TURN = 2.7, ASSIST = 1.1, G = 30, SLOPE = 13;
export const DRIFT_T = [0.5, 1.1, 1.8];          // seconds of drifting for blue / orange / purple sparks
const BOOST_T = [0.55, 0.9, 1.3], BOOST_MUL = 1.38;
const HALF_CAR = 0.4, STEP = 1 / 120;

export const RIVALS = [
  { name: '闪电', body: 'coupe', paint: 'blue', wheels: 'basic', top: 'spoiler', pace: 1.0, err: 0.10 },
  { name: '泥巴', body: 'monster', paint: 'mint', wheels: 'big', top: 'none', pace: 0.975, err: 0.16 },
  { name: '甜筒', body: 'icecream', paint: 'pink', wheels: 'basic', top: 'none', pace: 0.95, err: 0.2 }
];

// ---------- garage ----------
export const UPGRADES = [
  { id: 'engine', name: '引擎', icon: 'engine', cost: [45, 110, 200, 325, 485], fx: lv => `极速 +${lv * 5}%` },
  { id: 'tyres', name: '轮胎', icon: 'tyre', cost: [40, 95, 175, 285, 430], fx: lv => `转向 +${lv * 7}%` },
  { id: 'drift', name: '漂移', icon: 'spark', cost: [40, 95, 175, 285, 430], fx: lv => `攒火花 +${lv * 15}%` },
  { id: 'nitro', name: '氮气', icon: 'flame', cost: [45, 110, 200, 325, 485], fx: lv => `喷射 +${lv * 12}%` }
];
export const SLOTS = [
  { id: 'body', name: '车型' }, { id: 'paint', name: '涂装' }, { id: 'wheels', name: '轮子' }, { id: 'top', name: '车顶' }
];
export const ITEMS = [
  { id: 'coupe', slot: 'body', name: '小跑车', price: 0 },
  { id: 'beetle', slot: 'body', name: '圆甲虫', price: 290 },
  { id: 'icecream', slot: 'body', name: '冰淇淋车', price: 390 },
  { id: 'monster', slot: 'body', name: '大脚怪', price: 490 },
  { id: 'racer', slot: 'body', name: '方程式', price: null, goal: 'champ-garage' },
  { id: 'red', slot: 'paint', name: '番茄红', price: 0 },
  { id: 'mint', slot: 'paint', name: '薄荷绿', price: 80 },
  { id: 'stripes', slot: 'paint', name: '糖果条纹', price: 180 },
  { id: 'dots', slot: 'paint', name: '波点', price: 180 },
  { id: 'flame', slot: 'paint', name: '火焰', price: 290 },
  { id: 'galaxy', slot: 'paint', name: '星空', price: 390 },
  { id: 'neon', slot: 'paint', name: '霓虹', price: 360 },
  { id: 'checker', slot: 'paint', name: '赛车格', price: null, goal: 'win-garage' },
  { id: 'gold', slot: 'paint', name: '纯金', price: null, goal: 'stars45' },
  { id: 'basic', slot: 'wheels', name: '小圆轮', price: 0 },
  { id: 'chrome', slot: 'wheels', name: '亮银轮', price: 160 },
  { id: 'big', slot: 'wheels', name: '大脚轮', price: 260 },
  { id: 'goldrim', slot: 'wheels', name: '金轮毂', price: 340 },
  { id: 'none', slot: 'top', name: '不戴', price: 0 },
  { id: 'flag', slot: 'top', name: '小旗', price: 90 },
  { id: 'spoiler', slot: 'top', name: '尾翼', price: 140 },
  { id: 'duck', slot: 'top', name: '小黄鸭', price: null, goal: 'win-bathroom' },
  { id: 'crown', slot: 'top', name: '王冠', price: null, goal: 'champ' }
];
export function freshMeta() {
  return {
    coins: 0, total: 0, races: 0, stars: {}, wins: {}, best: {},
    gear: { engine: 0, tyres: 0, drift: 0, nitro: 0 },
    owned: ['coupe', 'red', 'basic', 'none'], wear: { body: 'coupe', paint: 'red', wheels: 'basic', top: 'none' }, seen: {}
  };
}
// Three cups per room: 普通 / 高手 / 冠军. Rivals get faster each cup; a cup opens at 2 stars in the one before.
export const CUPS = [{ name: '普通杯', ai: 1, pay: 1 }, { name: '高手杯', ai: 1.1, pay: 1.3 }, { name: '冠军杯', ai: 1.2, pay: 1.6 }];
export const roomStars = (meta, id) => { const s = meta.stars[id]; return Array.isArray(s) ? s : [typeof s === 'number' ? s : 0, 0, 0]; };
export const starTotal = meta => ROOMS.reduce((a, r) => a + roomStars(meta, r.id).reduce((x, y) => x + y, 0), 0);
export const unlocked = (meta, room) => starTotal(meta) >= room.need;
export const cupOpen = (meta, room, cup) => unlocked(meta, room) && (cup === 0 || roomStars(meta, room.id)[cup - 1] >= 2);
export function buyUpgrade(meta, id) {
  const u = UPGRADES.find(x => x.id === id), lv = meta.gear[id], price = u?.cost[lv];
  if (price === undefined || meta.coins < price) return false;
  meta.coins -= price; meta.gear[id]++; return true;
}
export function buyItem(meta, id) {
  const it = ITEMS.find(x => x.id === id);
  if (!it || meta.owned.includes(id) || it.price == null || meta.coins < it.price) return false;
  meta.coins -= it.price; meta.owned.push(id); meta.wear[it.slot] = id; return true;
}

// ---------- race ----------
function rng(seed) { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const TRACKS = {};
export const trackOf = room => TRACKS[room.id] || (TRACKS[room.id] = buildTrack(room));

function makeCar(id, look, gear, top, slot) {
  return {
    id, look, gear, topBase: top, s: -1.8 - Math.floor(slot / 2) * 2.6, d: slot % 2 ? 1.5 : -1.5, psi: 0, v: 0, h: 0, vh: 0, air: false,
    lap: 0, drift: 0, hold: 0, dtime: 0, tier: 0, boost: 0, boostMul: 1, spin: 0, fall: 0, scrape: 0, prog: 0, place: slot + 1,
    lastS: 0, coins: 0, boosts: 0, nears: 0, crashes: 0, finished: false, wheel: 0, roll: 0
  };
}

// Optional stunt line: punch through the ring above an obstacle, or take the safe lane.
export const GIANT=3.8;
export const SPRING_TIME=2.15;
// A hoop beyond the start line already belongs to the upcoming lap.
export function hoopInPlay(r,g){
  const c=r.player, lap=c.lap+Number(g.s<c.s);
  return !r.over && lap>=0 && lap<r.laps && g.claimed!==lap;
}
export function jumpTarget(r){
  const c=r.player;
  return r.hoops.find(g=>{
    const ds=wrap(g.s-c.s,r.F.L);
    return hoopInPlay(r,g) && Math.abs(g.d-c.d)<1.18 &&
      ds>Math.max(3.5,c.v*.27) && ds<Math.max(7.1,c.v*.59);
  });
}
export function canHop(r){
  const c=r.player;
  return !r.over && r.t>=0 && !c.air && c.spin<=0 && c.fall<=0 && c.spring<=0 && !frameAt(r.F,c.s).loop;
}
export function createRace(roomId, meta = freshMeta(), seed = 1, cup = 0) {
  const room = roomById(roomId), F = trackOf(room), rand = rng(seed), cupK = CUPS[cup].ai;
  const player = makeCar(0, { ...meta.wear, name: '我' }, { ...meta.gear }, TOP * (1 + 0.05 * meta.gear.engine), 3);
  player.isPlayer = true;
  Object.assign(player,{giant:0,smashes:0,chain:0,peak:0,spring:0,rings:0,trickJump:false,charge:false});
  const targets={kitchen:[0,1,3],living:[0,2,4],bedroom:[0,1,4],bathroom:[4,0,3],garage:[0,3,2]};
  const hoops=targets[room.id].map(i=>{
    const o=F.obstacles[i];
    return {s:o.s,d:o.d*.84,y:Math.max(2.71,o.h+1.19),claimed:-1};
  });
  // Three toy brick stacks mark a slalom line after each hoop. They only
  // pop up during the giant power and never block an ordinary racer.
  const stacks=hoops.flatMap(g=>[15,28,41].map((gap,i)=>{
    const s=wrap(g.s+gap,F.L);
    const d=(Math.sign(g.d)||1)*[1.65,-.8,1.1][i];
    return {gate:g,s,d,hit:-1};
  }).filter(a=>!inGap(F,a.s)&&!frameAt(F,a.s).loop&&
    !F.obstacles.some(o=>Math.abs(sdiff(a.s,o.s,F.L))<2.6)&&
    !F.hazards.some(o=>Math.abs(sdiff(a.s,o.s,F.L))<4)));
  const cars = [player];
  RIVALS.forEach((r, i) => {
    const c = makeCar(i + 1, r, { engine: 0, tyres: 2, drift: 2, nitro: 1 }, TOP * room.aiTop * r.pace * cupK, i);
    c.skill = { err: r.err, look: 1, seed: rand() * 100, lane: [-1, 0.2, 1][i] };
    cars.push(c);
  });
  for (const c of cars) { c.s = wrap(c.s, F.L); c.lap = c.s > F.L / 2 ? -1 : 0; c.lastS = c.s; c.prog = c.lap * F.L + c.s; }
  return {
    room, cup, F, cars, player, hoops, stacks, broken:new Float32Array(F.obstacles.length), t: -3.2, laps: room.laps, rand, events: [], over: false, coinsTaken: new Uint8Array(F.coins.length),
    hz: F.hazards.map(h => ({ ...h, phase: 'idle', t: rand() * h.every, d0: 0, lightsOff: false })), touchedAtGo: false, lastPlace: 4, finalLap: false
  };
}
const emit = (r, type, data = {}) => r.events.push({ type, ...data });

function startBoost(c, tier, r) {
  const n = c.gear.nitro;
  c.boost = Math.max(c.boost, BOOST_T[tier - 1] * (1 + 0.12 * n)); c.boostMul = BOOST_MUL + 0.03 * n + (tier - 1) * 0.04;
  c.boosts++; emit(r, 'boost', { car: c.id, tier });
}

function physics(r, c, input, dt) {
  const F = r.F, f = frameAt(F, c.s), halfW = f.w / 2 - HALF_CAR;
  if (c.fall > 0) {
    c.fall -= dt; c.vh -= G * dt; c.h += c.vh * dt;
    if (c.fall <= 0) {
      const g = c.fallGap; c.s = wrap(g[1] + 2, F.L); if (c.s < c.lastS - F.L / 2) c.lap++;
      c.lastS = c.s; c.d = 0; c.psi = 0; c.h = 0; c.vh = 0; c.air = false; c.v = c.topBase * 0.35; c.spin = 0; emit(r, 'respawn', { car: c.id });
    }
    return;
  }
  const racing = r.t >= 0 && !c.finished;
  let u = racing && c.spin <= 0 ? Math.max(-1, Math.min(1, input.steer || 0)) : 0;
  // What is under the wheels: soap and oil are slippery, bath water is slow and splashy.
  let surf = null;
  if (!c.air) for (const z of F.zones) { const x = wrap(c.s - z.s, F.L); if (x < z.len && Math.abs(c.d - z.d) < z.w / 2) { surf = z.kind; break; } }
  if (surf !== c.surf) { c.surf = surf; if (surf && racing) emit(r, 'surface', { car: c.id, kind: surf }); }
  if (surf === 'water' && c.v > 4) { c.splashT = (c.splashT || 0) - dt; if (c.splashT <= 0) { c.splashT = 0.14; emit(r, 'splash', { car: c.id }); } }
  // Speed: chase the target, boosted by nitro, held back by spins and drifting.
  let top = c.topBase;
  if (c.boost > 0) { top *= c.boostMul; c.boost -= dt; }
  if (c.draftOn) top *= 1.08;
  if (c.spin > 0) { top *= 0.3; c.spin -= dt; }
  c.immune = Math.max(0, (c.immune || 0) - dt);
  if (c.drift) top *= 0.97;
  if (surf === 'water') top *= 0.8;
  if (!racing) top = c.finished ? c.topBase * 0.6 : 0;
  const rate = c.v < top ? ACC * (c.boost > 0 ? 2.2 : 1) : 2.2;
  c.v += (top - c.v) * (1 - Math.exp(-rate * dt));
  if (!c.air) c.v -= SLOPE * (F.ty[f.i] || 0) * dt * (f.loop ? 0.35 : 1);
  if (f.loop) c.v = Math.max(c.v, 9);
  c.v = Math.max(0, c.v);
  // Drift: steer hard at speed to slide; the longer the slide the hotter the sparks.
  if (!c.air && racing) {
    if (!c.drift) {
      if (Math.abs(u) > 0.55 && c.v > 0.55 * c.topBase && c.spin <= 0) { c.hold += dt; if (c.hold > 0.12) { c.drift = Math.sign(u); c.dtime = 0; c.tier = 0; emit(r, 'drift', { car: c.id }); } }
      else c.hold = 0;
    } else {
      c.dtime += dt * (1 + 0.15 * c.gear.drift);
      const tier = c.dtime > DRIFT_T[2] ? 3 : c.dtime > DRIFT_T[1] ? 2 : c.dtime > DRIFT_T[0] ? 1 : 0;
      if (tier > c.tier) { c.tier = tier; emit(r, 'tier', { car: c.id, tier }); }
      if (Math.abs(u) < 0.25 || u * c.drift < -0.3 || c.spin > 0) {
        if (c.tier && c.spin <= 0) startBoost(c, c.tier, r);
        c.drift = 0; c.tier = 0; c.hold = 0; c.dtime = 0;
      }
    }
  }
  // Heading relative to the track. Turning keeps the car's own heading; the track bends under it.
  const grip = 1 + 0.07 * c.gear.tyres, slick = surf === 'oil' ? 0.4 : surf === 'soap' ? 0.5 : 1;
  const turn = (c.air ? u * TURN * 0.35 : (c.drift ? TURN * grip * 1.22 * u + c.drift * 0.6 : TURN * grip * u)) * slick;
  const speedFactor = Math.min(1, c.v / 6);
  const sdot = c.v * Math.cos(c.psi) / Math.max(0.4, 1 - f.k * c.d);
  if(input.manual && racing && c.spin<=0){
    // Command a lateral speed in track units, so nitro and engine upgrades
    // cannot multiply a thumb correction. Only part of the bend is assisted.
    const bend=Math.max(-1,Math.min(1,f.k*10));
    const gripGain=1+(grip-1)*Math.abs(u);
    const demand=(4.65*u*gripGain + (c.drift ? .65*u : 0))*(c.air ? .56 : 1);
    const lateral=(demand-bend*(1.9+.45*Math.min(1,c.v/TOP)))*speedFactor;
    const goal=Math.asin(Math.max(-.72,Math.min(.72,lateral/Math.max(c.v,1))));
    const response=(c.air?5:Math.abs(u)<.055?12:8.6)*slick*slick;
    c.psi+=(goal-c.psi)*(1-Math.exp(-dt*response));
  } else {
    c.psi += (turn * speedFactor - f.k * sdot - (c.air ? 0 : ASSIST * slick * slick * c.psi * (Math.abs(u) < 0.1 ? 1 : 0.35))) * dt;
  }
  if (surf === 'oil' || surf === 'soap') { c.wob = (c.wob || 0) + dt; c.psi += Math.sin(c.wob * 7 + c.id * 2) * (surf === 'oil' ? 1.1 : 0.7) * dt; }
  if (c.spin > 0) c.roll += dt * 14;
  // A centred take-off stabilises the toy over the curved approach.
  // Any deliberate steering cancels the assist for this jump.
  if(c.trickJump && c.hoopAim){
    const left=sdiff(c.s,c.hoopAim.s,F.L);
    if(Math.abs(u)>.32 || left < -1) c.hoopAim=null;
    else {
      const aim=Math.max(-.24,Math.min(.24,(c.hoopAim.d-c.d)/Math.max(1.4,left)));
      c.psi+=(aim-c.psi)*(1-Math.exp(-dt*21));
    }
  }
  c.psi = Math.max(-1, Math.min(1, c.psi));
  c.d += c.v * Math.sin(c.psi) * dt;
  c.s = wrap(c.s + sdot * dt, F.L);
  // Rails.
  if (Math.abs(c.d) > halfW) {
    c.d = Math.sign(c.d) * halfW;
    if (Math.sign(c.psi) === Math.sign(c.d)) c.psi *= -0.25;
    if (c.scrape <= 0 && c.v > 4) { c.v *= 1 - 0.07 / grip; c.scrape = 0.18; if (c.drift) c.dtime = Math.max(0, c.dtime - 0.25); emit(r, 'scrape', { car: c.id, side: Math.sign(c.d) }); }
  }
  c.scrape = Math.max(0, c.scrape - dt);
  // Air time.
  const crossed = (a, b, x) => { const l = wrap(b - a, F.L); return l < F.L / 2 && wrap(x - a, F.L) <= l && wrap(x - a, F.L) > 0; };
  for (const g of F.gaps) if (crossed(c.lastS, c.s, g[0]) && c.fall <= 0) { const kick = 0.38 * c.v + 3; if (!c.air || c.vh < kick) { c.air = true; c.vh = Math.max(c.vh, kick); emit(r, 'jump', { car: c.id }); } }
  for (const p of F.pads) if (crossed(c.lastS, c.s, p.s) && Math.abs(c.d - p.d) < p.w && c.h < 0.5) {
    if (p.kind === 'bounce') { c.air = true; c.vh = 11; emit(r, 'bounce', { car: c.id }); }
    else { c.boost = Math.max(c.boost, 0.75); c.boostMul = Math.max(c.boost > 0.75 ? c.boostMul : 0, BOOST_MUL); emit(r, 'pad', { car: c.id }); }
  }
  if (c.air) {
    c.vh -= G * dt; c.h += c.vh * dt;
    if (c.h <= 0) {
      const g = inGap(F, c.s);
      if (g) { c.giant=0; c.fall = 1.1; c.fallGap = g; c.drift = 0; c.boost = 0; c.air = false; emit(r, 'fall', { car: c.id }); }
      else { c.h = 0; c.vh = 0; c.air = false; emit(r, 'land', { car: c.id }); }
    }
  }
  if(c.isPlayer && !r.over){
    if(c.air && c.trickJump) for(const hoop of r.hoops){
      if(hoop.claimed!==c.lap && crossed(c.lastS,c.s,hoop.s) &&
          Math.hypot(c.d-hoop.d,c.h+.45-hoop.y)<1.17){
        // Brief upward impulse clears the far edge even on a slightly early jump.
        c.vh=Math.max(c.vh,-1.6);
        c.gate=hoop; hoop.claimed=c.lap; c.charge=true; c.rings++;
        emit(r,'hoop',{car:0});
      }
    }
    if(!c.air){
      if(c.charge && c.fall<=0 && c.spin<=0){
        startBoost(c,3,r); c.giant=GIANT; c.chain=0; emit(r,'giant',{car:0});
      }
      c.trickJump=c.charge=false;
    }
  }
  // Laps.
  if (c.s < c.lastS - F.L / 2) c.lap++;
  else if (c.s > c.lastS + F.L / 2) c.lap--;
  c.lastS = c.s; c.prog = c.lap * F.L + c.s;
  c.wheel += c.v * dt / 0.28;
}

function smash(r, target) {
  const p=r.player;
  p.smashes++; p.chain++; p.peak=Math.max(p.peak,p.chain);
  emit(r,'smash',{car:0,target,chain:p.chain});
}
function hitObstacles(r, c, prevS) {
  if (c.fall > 0 || c.spin > 0) return;
  const F = r.F;
  if(c.giant>0 && c.h<1.45)for(const [j,a] of r.stacks.entries()){
    if(a.gate===c.gate && a.hit!==a.gate.claimed && Math.abs(c.d-a.d)<1.45 && Math.abs(sdiff(a.s,c.s,F.L))<1.43){
      a.hit=a.gate.claimed;smash(r,{stack:j});
    }
  }
  for (const h of r.hz) {
    if (h.kind !== 'gate' || c.h > 2.5 || !h.side) continue;
    const a = sdiff(h.s, prevS, F.L), b = sdiff(h.s, c.s, F.L);
    if (a < 0 && b >= 0 && c.d * h.side > -0.5) {
      crash(r, c, -h.side, 'gate'); c.immune = 0.6;
      c.s = wrap(h.s - 1.2, F.L); c.lastS = c.s; c.prog = c.lap * F.L + c.s; c.v = Math.min(c.v, 3); c.d = -h.side * 1.7;
      emit(r, 'gatehit', { car: c.id }); return;
    }
  }
  for (let i=0;i<F.obstacles.length;i++) {
    if(r.broken[i]>0) continue;
    const o=F.obstacles[i];
    const ds = sdiff(o.s, c.s, F.L), dd = c.d - o.d;
    if(c.giant>0 && Math.abs(ds)<o.r+1.08 && Math.abs(dd)<o.r+.86 && c.h<o.h){
      r.broken[i]=4; smash(r,{i});continue;
    }
    if (c.immune <= 0 && Math.abs(ds) < o.r + 0.6 && Math.abs(dd) < o.r + HALF_CAR && c.h < o.h) {
      crash(r, c, Math.sign(dd) || 1, o.kind);
      // Knock the car clear so it cannot hit the same thing again when it recovers.
      const halfW = frameAt(F, c.s).w / 2 - HALF_CAR, side = Math.sign(dd) || 1, want = o.d + side * (o.r + HALF_CAR + 0.15);
      if (Math.abs(want) <= halfW) c.d = want; else c.d = o.d - side * (o.r + HALF_CAR + 0.15);
      return;
    }
    // Near miss: we just went past it, close but clean.
    const before = sdiff(o.s, prevS, F.L);
    if (before < 0 && ds >= 0 && Math.abs(dd) < o.r + HALF_CAR + 0.9 && c.h < o.h + 0.5) {
      c.nears++; if (c.drift) c.dtime += 0.3; else c.boost = Math.max(c.boost, 0.35), c.boostMul = Math.max(c.boostMul, 1.2);
      emit(r, 'near', { car: c.id, kind: o.kind });
    }
  }
}
function crash(r, c, side, cause = 'thing') {
  c.giant=0; c.charge=false; c.trickJump=false; c.immune = 1.3; c.spin = 0.6; c.v *= 0.55; c.drift = 0; c.tier = 0; c.dtime = 0; c.boost = 0; c.crashes++; c.d += side * 0.3;
  emit(r, 'crash', { car: c.id, cause });
}

function hazards(r, dt) {
  const F = r.F;
  for (const h of r.hz) {
    h.t += dt;
    if (h.kind === 'cat') {
      const cyc = h.t % h.every;
      const phase = cyc < 1.2 ? 'idle' : cyc < 2.2 ? 'warn' : cyc < 2.6 ? 'swipe' : 'back';
      if (phase !== h.phase) {
        h.phase = phase;
        if (phase === 'warn') { h.d0 = [-1.8, 0, 1.8][Math.floor(r.rand() * 3)]; emit(r, 'catwarn', { d: h.d0 }); }
        if (phase === 'swipe') emit(r, 'catswipe', { d: h.d0 });
      }
      if (phase === 'swipe') for (const c of r.cars) {
        if (c.immune > 0 || c.fall > 0 || c.h > 1.5) continue;
        if (Math.abs(sdiff(h.s, c.s, F.L)) < 2.4 && Math.abs(c.d - h.d0) < 1.8) { crash(r, c, Math.sign(c.d - h.d0) || 1, 'cat'); c.d += (Math.sign(c.d - h.d0) || 1) * 0.8; emit(r, 'whack', { car: c.id }); }
      }
    } else if (h.kind === 'vacuum') {
      const fr = frameAt(F, h.s);
      h.d0 = Math.sin(h.t / h.every * Math.PI * 2) * (fr.w / 2 + 1.6);
      for (const c of r.cars) {
        if (c.immune > 0 || c.fall > 0 || c.h > 1) continue;
        if (Math.abs(sdiff(h.s, c.s, F.L)) < 1.9 && Math.abs(c.d - h.d0) < 1.9) { crash(r, c, Math.sign(c.d - h.d0) || 1, 'vacuum'); emit(r, 'bonk', { car: c.id }); }
      }
    } else if (h.kind === 'shower') {
      const cyc = h.t % h.every, phase = cyc < h.every - h.len - 1.1 ? 'idle' : cyc < h.every - h.len ? 'warn' : 'spray';
      if (phase !== h.phase) { h.phase = phase; if (phase === 'warn') emit(r, 'showerwarn'); if (phase === 'spray') emit(r, 'shower'); }
      if (phase === 'spray') for (const c of r.cars) {
        if (c.fall > 0 || c.air || Math.abs(sdiff(h.s, c.s, F.L)) > 4.5) continue;
        c.d += h.push * 4.6 * dt; c.v *= 1 - 0.45 * dt;
      }
    } else if (h.kind === 'gate') {
      const side = Math.floor(h.t / h.every) % 2 ? 1 : -1, warn = h.t % h.every > h.every - 0.9;
      if (side !== h.side) { h.side = side; emit(r, 'gate', { side }); }
      h.warn = warn;
    } else if (h.kind === 'lights') {
      const cyc = h.t % h.every, off = cyc > h.every - h.length;
      if (off !== h.lightsOff) { h.lightsOff = off; emit(r, 'lights', { off }); }
    }
  }
}

function bumps(r) {
  const cs = r.cars, F = r.F;
  for (const c of cs) c.draftNow = false;
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j];
    if (a.fall > 0 || b.fall > 0 || Math.abs(a.h - b.h) > 0.8) continue;
    const ds = sdiff(a.s, b.s, F.L), dd = b.d - a.d;
    const [back, front] = ds > 0 ? [a, b] : [b, a];
    // Slipstream: tucked in behind another car, you get pulled along.
    if (Math.abs(ds) > 1.3 && Math.abs(ds) < 7 && Math.abs(dd) < 1.1) back.draftNow = true;
    if (a.flat>0 || b.flat>0) continue;
    if(a.giant>0 && Math.abs(ds)<1.87 && Math.abs(dd)<1.32){
      if(b.safe<=0){
        b.flat=.76; b.safe=GIANT; b.v*=.62; b.drift=0; b.boost=0; b.hold=0;
        smash(r,{id:b.id});
      }
      continue;
    }
    if (Math.abs(ds) < 1.25 && Math.abs(dd) < 0.8) {
      const sd = Math.sign(dd) || (a.id < b.id ? 1 : -1), push = 0.8 - Math.abs(dd);
      // Rub, don't block: you shove rivals aside; between rivals the push is shared.
      const ka = a.isPlayer ? 0.15 : b.isPlayer ? 0.85 : 0.5;
      a.d -= sd * push * ka; b.d += sd * push * (1 - ka);
      const halfA = F.w[Math.floor(a.s / 0.25) % F.n] / 2 - 0.4, halfB = F.w[Math.floor(b.s / 0.25) % F.n] / 2 - 0.4;
      a.d = Math.max(-halfA, Math.min(halfA, a.d)); b.d = Math.max(-halfB, Math.min(halfB, b.d));
      if (!back.isPlayer) back.v = Math.min(back.v, front.v * 0.985);
      else { back.v *= 0.995; front.v *= 0.97; }
      if ((a.isPlayer || b.isPlayer) && !r.bumpCool) { r.bumpCool = 0.3; emit(r, 'bump', {}); }
    }
  }
  for (const c of cs) {
    c.draft = c.draftNow ? Math.min(1, (c.draft || 0) + STEP / 0.6) : Math.max(0, (c.draft || 0) - STEP / 0.35);
    if (c.draft >= 1 && !c.draftOn) { c.draftOn = true; if (c.isPlayer) emit(r, 'draft', { car: c.id }); }
    if (c.draft <= 0) c.draftOn = false;
  }
}

function collect(r) {
  const p = r.player, F = r.F;
  if (p.fall > 0) return;
  F.coins.forEach((cn, i) => {
    if (r.coinsTaken[i]) return;
    if (Math.abs(sdiff(cn.s, p.s, F.L)) < 0.9 && Math.abs(p.d - cn.d) < 1.0 && p.h < 1.8) { r.coinsTaken[i] = 1; p.coins++; emit(r, 'coin', { i }); }
  });
}

// One frame. input = {steer: -1..1, touch: bool}; pilot(car, race) drives the rivals.
export function stepRace(r, dt, input = {}, pilot) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 0.1);
  const n = Math.ceil(dt / STEP), h = dt / n;
  for (let k = 0; k < n; k++) {
    const before = r.t;
    r.t += h;
    if (before < -2 && r.t >= -2) emit(r, 'count', { n: 2 });
    if (before < -1 && r.t >= -1) emit(r, 'count', { n: 1 });
    if (before < -3 && r.t >= -3) emit(r, 'count', { n: 3 });
    if (before < 0 && r.t >= 0) emit(r, 'go');
    if (r.t >= 0 && r.t < 0.4 && input.tap && !r.touchedAtGo) { r.touchedAtGo = true; startBoost(r.player, 2, r); emit(r, 'startboost'); }
    const driver=r.player;
    driver.giant=Math.max(0,driver.giant-h);
    for(let i=0;i<r.broken.length;i++) if(r.broken[i]>0)r.broken[i]=Math.max(0,r.broken[i]-h);
    driver.spring=Math.max(0,driver.spring-h);
    if(!k && input.hop && canHop(r)){
      driver.hoopAim=jumpTarget(r);
      Object.assign(driver,{spring:SPRING_TIME,trickJump:true,air:true,vh:12.36,drift:0,dtime:0,hold:0,tier:0});
      emit(r,'bounce',{car:0});
    }
    if (r.t >= 0) hazards(r, h);
    r.bumpCool = Math.max(0, (r.bumpCool || 0) - h);
    for (const c of r.cars) {
      c.flat=Math.max(0,(c.flat||0)-h); c.safe=Math.max(0,(c.safe||0)-h);
      const prevS = c.s;
      physics(r, c, c.isPlayer ? input : (pilot ? pilot(c, r) : { steer: 0 }), h);
      if (r.t >= 0) hitObstacles(r, c, prevS);
      // Rivals stay in the race: a little faster when far behind, a little slower far ahead.
      if (!c.isPlayer && r.t >= 0) {
        const gap = r.player.prog - c.prog;
        c.topBase = c.topRef ? c.topRef * (1 + Math.max(-0.03, Math.min(0.07, gap / 70))) : (c.topRef = c.topBase);
      }
      // And a gentle tow for you when the leader gets away.
      if (c.isPlayer && r.t >= 0) {
        let top = -1e9; for (const x of r.cars) if (x.prog > top) top = x.prog;
        c.topBase = (c.topRef || (c.topRef = c.topBase)) * (1 + Math.max(0, Math.min(0.05, (top - c.prog - 10) / 120)));
      }
    }
    if (r.t >= 0) { bumps(r); collect(r); }
    // Places and the finish.
    const order = [...r.cars].sort((a, b) => b.prog - a.prog);
    order.forEach((c, i) => c.place = i + 1);
    const p = r.player;
    if (!r.over && r.t > 0) {
      if (p.place < r.lastPlace) emit(r, 'overtake', { place: p.place });
      else if (p.place > r.lastPlace) emit(r, 'passed', { place: p.place });
      r.lastPlace = p.place;
      if (p.lap >= r.laps - 1 && !r.finalLap) { r.finalLap = true; if (r.laps > 1) emit(r, 'finallap'); }
      else if (p.lap > (r.lapSeen ?? 0) && p.lap < r.laps) { emit(r, 'lap', { lap: p.lap + 1 }); }
      r.lapSeen = Math.max(r.lapSeen ?? 0, p.lap);
      if (p.lap >= r.laps) { p.finished = true; r.over = true; r.place = p.place; r.time = r.t; emit(r, 'finish', { place: p.place }); }
    }
  }
}

// ---------- payout ----------
export const PLACE_PAY = [60, 40, 27, 17];
export function settle(meta, r) {
  const room = r.room, cup = r.cup || 0, p = r.player, place = r.place || 4;
  const stars = place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0;
  const base = Math.round(PLACE_PAY[place - 1] * room.pay * CUPS[cup].pay), coinPay = p.coins * 2, trick = Math.min(30, p.boosts * 2 + p.nears * 2 + p.smashes * 3);
  const arr = [...roomStars(meta, room.id)], prevStars = arr[cup], prevTotal = starTotal(meta);
  const starBonus = stars > prevStars ? (stars - prevStars) * 25 : 0;
  const earned = base + coinPay + trick + starBonus;
  meta.coins += earned; meta.total += earned; meta.races++;
  if (stars > prevStars) { arr[cup] = stars; meta.stars[room.id] = arr; }
  const cupOpened = stars >= 2 && prevStars < 2 && cup < 2;
  if (place === 1) meta.wins[room.id] = (meta.wins[room.id] || 0) + 1;
  const bk = room.id + cup, bt = meta.best[bk];
  const record = place === 1 && (!bt || r.time < bt);
  if (record) meta.best[bk] = r.time;
  const opened = ROOMS.filter(x => x.need > prevTotal && x.need <= starTotal(meta)).map(x => x.id);
  const got = [];
  for (const it of ITEMS) {
    if (!it.goal || meta.owned.includes(it.id)) continue;
    const ok = (it.goal === 'stars45' && starTotal(meta) >= 45) || (it.goal === 'champ' && cup === 2 && place === 1)
      || (it.goal === 'win-bathroom' && room.id === 'bathroom' && place === 1) || (it.goal === 'win-garage' && room.id === 'garage' && place === 1)
      || (it.goal === 'champ-garage' && room.id === 'garage' && cup === 2 && place === 1);
    if (ok) { meta.owned.push(it.id); got.push(it.id); }
  }
  return { place, stars, prevStars, base, coinPay, trick, starBonus, earned, record, opened, got, cupOpened, cup, time: r.time };
}

