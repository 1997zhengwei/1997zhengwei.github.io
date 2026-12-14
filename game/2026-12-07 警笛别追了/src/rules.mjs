// Rules of 警笛别追了: arcade driving, the police, the wanted stars, wrecks and payouts.
// No DOM and no three.js, so node can run the robots.
import { START,AREAS,district,pads,BOUND, wallHit, blocked, flowField, cellOf, cellCenter, NAV, roadSpots, props as PROPS, ramps, circles } from './city.mjs';

const STEP = 1 / 120;
export const DRIFT_T = [0.45, 1.0, 1.6];
const BOOST_T = [0.5, 0.85, 1.2];

// ---------- cars ----------
export const CARS = [
  { id: 'icecream', name: '冰淇淋车', price: 0, top: 25, grip: 7.5, turn: 2.35, hp: 120, mass: 1.35, skill: 'cone', skillName: '甩冰淇淋', skillCD: 9 },
  { id: 'sofa', name: '沙发车', price: 250, top: 26.5, grip: 8.5, turn: 2.55, hp: 95, mass: 1.0, skill: 'bounce', skillName: '弹簧跳', skillCD: 8 },
  { id: 'scooter', name: '奶奶代步车', price: 400, top: 24, grip: 10, turn: 3.0, hp: 85, mass: 0.85, skill: 'horn', skillName: '大喇叭', skillCD: 8 },
  { id: 'mower', name: '割草机', price: 600, top: 27.5, grip: 8, turn: 2.45, hp: 110, mass: 1.15, skill: 'dash', skillName: '割草冲刺', skillCD: 9 },
  { id: 'tub', name: '浴缸车', price: 650, top: 26, grip: 8.5, turn: 2.5, hp: 115, mass: 1.25, skill: 'shield', skillName: '泡泡罩', skillCD: 10 },
  { id: 'hotdog', name: '热狗车', price: 800, top: 26.5, grip: 8, turn: 2.4, hp: 125, mass: 1.4, skill: 'magnet', skillName: '金币磁铁', skillCD: 10 },
  { id: 'cart', name: '火箭购物车', price: 1000, top: 27, grip: 9.5, turn: 2.7, hp: 110, mass: 1.0, skill: 'rocket', skillName: '火箭飞跃', skillCD: 8 },
  { id: 'neon', name: '霓虹跑车', price: 1300, top: 28.2, grip: 10.5, turn: 2.75, hp: 130, mass: 1.2, skill: 'emp', skillName: '电磁脉冲', skillCD: 11 }
];
export const COPS = {
  patrol: { top: 24.5, grip: 8, turn: 2.4, hp: 50, mass: 1.0 },
  fast: { top: 29, grip: 8.5, turn: 2.6, hp: 38, mass: 0.9 },
  heavy: { top: 23, grip: 9, turn: 2.0, hp: 110, mass: 2.0 }
};
export const STARS = [0, 22, 50, 88, 135];          // heat needed for each star
const CAP = [2, 3, 4, 6, 8];                         // police on the map per star

// ---------- garage ----------
export const UPGRADES = [
  { id: 'engine', name: '引擎', icon: 'engine', cost: [35, 85, 155, 250, 385], fx: lv => `极速 +${lv * 4}%` },
  { id: 'armor', name: '装甲', icon: 'shield', cost: [35, 85, 155, 250, 385], fx: lv => `耐撞 +${lv * 12}%` },
  { id: 'grip', name: '轮胎', icon: 'tyre', cost: [30, 70, 140, 230, 350], fx: lv => `抓地 +${lv * 6}%` },
  { id: 'skill', name: '技能', icon: 'bolt', cost: [40, 95, 180, 290, 430], fx: lv => `冷却 −${lv * 9}%` }
];
export const PAINTS = [
  { id: 'base', name: '原色', price: 0 }, { id: 'mint', name: '薄荷', price: 70 }, { id: 'sky', name: '天蓝', price: 70 },
  { id: 'grape', name: '葡萄紫', price: 120 }, { id: 'stripe', name: '赛车条纹', price: 190 }, { id: 'camo', name: '迷彩', price: 230 },
  { id: 'gold', name: '纯金', price: null, goal: 'wrecks150' }, { id: 'police', name: '警车涂装', price: null, goal: 'stars5' }
];
export function freshMeta() {
  return { coins: 0, total: 0, runs: 0, best: 0, bestTime: 0, bestStars: 0, wrecks: 0, gear: { engine: 0, armor: 0, grip: 0, skill: 0 }, cars: ['icecream'], car: 'icecream', paints: ['base'], paint: 'base', seen: {} };
}
export function buyUpgrade(meta, id) { const u = UPGRADES.find(x => x.id === id), lv = meta.gear[id], p = u?.cost[lv]; if (p === undefined || meta.coins < p) return false; meta.coins -= p; meta.gear[id]++; return true; }
export function buyCar(meta, id) { const c = CARS.find(x => x.id === id); if (!c || meta.cars.includes(id) || meta.coins < c.price) return false; meta.coins -= c.price; meta.cars.push(id); meta.car = id; return true; }
export function buyPaint(meta, id) { const p = PAINTS.find(x => x.id === id); if (!p || meta.paints.includes(id) || p.price == null || meta.coins < p.price) return false; meta.coins -= p.price; meta.paints.push(id); meta.paint = id; return true; }

// ---------- state ----------
const rng = seed => { let s = seed % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
function vehicle(kind, spec, x, z, a) {
  return { kind, spec, x, z, a, vx: 0, vz: 0, hp: spec.hp, maxHp: spec.hp, h: 0, vh: 0, air: false, drift: 0, hold: 0, dtime: 0, tier: 0, boost: 0, spin: 0, stun: 0, reverse: 0, slow: 0, wrecked: 0, hitCool: 0, id: 0 };
}
export const ITEMS={
  frost:{name:'冰冻星',label:'冰住附近警车',color:'#4ae2ff'},
  duck:{name:'替身鸭',label:'引开追兵 5 秒',color:'#ff9620'},
  tire:{name:'防撞胎',label:'抵消一次伤害',color:'#ab8eff'},
  cell:{name:'闪电电池',label:'刷新或储存技能',color:'#76fe50'},
  chest:{name:'宝箱',label:'金币 +5',color:'#ffe045'}
};

const spawnPools=AREAS.map((a,i)=>roadSpots.filter(q=>district(q.x,q.z)===i && !pads.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<7)));
export function createRun(meta = freshMeta(), seed = 1) {
  const area=START;
  const car = CARS.find(c => c.id === meta.car) || CARS[0], g = meta.gear;
  const spec = { ...car, top: car.top * (1 + 0.04 * g.engine), hp: Math.round(car.hp * (1 + 0.12 * g.armor)), grip: car.grip * (1 + 0.06 * g.grip), turn: car.turn * (1 + 0.04 * g.grip), skillCD: car.skillCD * (1 - 0.09 * g.skill) };
  const p = vehicle('player', spec, area.x, area.z, Math.PI); p.isPlayer = true;
  p.steering=0; p.holdSide=0;
  const s = {
    t: -2.2, rand: rng(seed), player: p, cops: [], events: [], over: false, reason: '', heat: 0, stars: 1, score: 0, wrecks: 0, combo: 0, comboT: 0,
    coins: 0, nears: 0, smash: 0, skillT: 1.5, puddles: [], pickups: [], props: PROPS.map(q => ({ ...q, down: 0 })), nextCop: 1, spawnT: 1.5, bust: 0,
    area:0,decoy:null,armor:false,stored:false,bonus:0,padTime:0,field: null, fieldT: 0, copId: 1, maxStars: 1, nearCool: 0
  };
  // Start with one patrol in view. It shares the countdown and takes
  // the original first spawn slot; the second patrol still joins at 3.85s.
  const tail=vehicle('patrol',{...COPS.patrol},area.x+.85,area.z+10,Math.PI);tail.id=s.copId++;
  s.cops.push(tail);s.spawnT=3.85;
  // The same old-town straight opens every run. Refill pickups in their own district.
  const starter='tire';
  s.pickups.push({kind:starter,x:p.x,z:p.z-32,area:s.area});
  for(let i=0;i<5;i++){
    const ratio=spawnPools[i].length/roadSpots.length;
    for(const [kind,n] of Object.entries({wrench:17,nitro:23,frost:12,duck:12,tire:12,cell:15,chest:11,coin:220})){
      const count=Math.round(n*ratio)-(s.area===i && starter===kind?1:0);
      for(let j=0;j<count;j++)spawnPickup(s,kind,i);
    }
  }
  return s;
}
const emit = (s, type, d = {}) => s.events.push({ type, ...d });
function spawnPickup(s,kind,area){
  const pool=spawnPools[area],start=Math.floor(s.rand()*pool.length);
  for(let k=0;k<pool.length;k++){
    const p=pool[(start+k)%pool.length];
    // Reserve the opening straight so a duplicate pickup cannot block the area's first item.
    if(s.t<0 && Math.abs(p.x-s.player.x)<5 && p.z<s.player.z && s.player.z-p.z<=39)continue;
    if(Math.hypot(p.x-s.player.x,p.z-s.player.z)<22 || s.pickups.some(q=>Math.abs(q.x-p.x)<6 && Math.abs(q.z-p.z)<6))continue;
    s.pickups.push({kind,x:p.x,z:p.z,area});return;
  }
}
function collectBonus(s,q){
  const p=s.player;
  s.bonus++;
  if(q.kind==='tire')s.armor=true;
  if(q.kind==='chest'){s.coins+=5;s.score+=50}
  if(q.kind==='cell'){
    if(s.skillT>.1)s.skillT=0;
    else s.stored=true;
  }
  if(q.kind==='duck'){
    s.decoy={x:q.x,z:q.z,vx:0,vz:0,t:5};
    s.fieldT=0;
  }
  if(q.kind==='frost'){
    s.frost=2.6;
    for(const c of s.cops)if(!c.wrecked && Math.hypot(p.x-c.x,p.z-c.z)<56){
      c.frozen=2.6;c.vx=0;c.vz=0;c.spin=0;c.drift=0;
    }
  }
}
function spawnCop(s) {
  const p = s.player, star = s.stars;
  const kind = star >= 4 && s.rand() < 0.3 ? 'heavy' : star >= 3 && s.rand() < 0.4 ? 'fast' : 'patrol';
  const start=Math.floor(s.rand()*roadSpots.length);
  for (let k = 0; k < roadSpots.length; k++) {
    const q = roadSpots[(start+k*113)%roadSpots.length], d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < 55 || d > 105) continue;
    const spec = { ...COPS[kind], top: COPS[kind].top * (1 + 0.03 * (star - 1)) };
    const c = vehicle(kind, spec, q.x, q.z, Math.atan2(p.x - q.x, p.z - q.z)); c.id = s.copId++;
    s.cops.push(c); emit(s, 'copspawn', { kind }); return;
  }
}

// ---------- driving ----------
function drive(s, c, u, dt, throttle = 1) {
  const sp = c.spec, f = [Math.sin(c.a), Math.cos(c.a)], r = [-Math.cos(c.a), Math.sin(c.a)];
  let vl = c.vx * f[0] + c.vz * f[1], vlat = c.vx * r[0] + c.vz * r[1];
  let top = sp.top * throttle;
  if (c.boost > 0) { top *= 1.42; c.boost -= dt; }
  if (c.slow > 0) { top *= 0.55; c.slow -= dt; }
  if (c.drift) top *= 0.96;
  const lost = c.spin > 0 || c.stun > 0;
  if (lost) { top *= 0.4; u = c.spin > 0 ? Math.sin(c.spin * 12) : 0; }
  vl += (top - vl) * (1 - Math.exp(-(vl < top ? (c.boost > 0 ? 3 : 1.5) : 2) * dt));
  // Ramp up the player's turn only. Release, counter-steer and straightening
  // must not keep any turn from the previous direction.
  if(c.isPlayer){
    if(lost || c.steering*u<=0)c.steering=0;
    const rising=Math.abs(u)>Math.abs(c.steering);
    c.steering=rising?u+(c.steering-u)*Math.exp(-dt/.078):u;
    if(!lost)u=c.steering;
    if(c.holdSide!==Math.sign(u) || c.air || lost)c.hold=0;
    c.holdSide=Math.sign(u);
  }
  // Drift: steer hard at speed; let go (or straighten) to fire the sparks as a boost.
  if (!c.air && !lost) {
    if (!c.drift) {
      const hard=Math.abs(u)>(c.isPlayer ? .78 : .65);
      if(hard && vl>.55*sp.top){
        c.hold+=dt;
        if(c.hold>(c.isPlayer ? .18 : .14)){
          c.drift=Math.sign(u);
          // Count the deliberate wind-up only after drift engages. This keeps a
          // full 90-degree turn eligible for the first boost even on quick cars.
          c.dtime=c.isPlayer ? .13 : 0;
          c.tier=0;
          if(c.isPlayer)emit(s,'drift');
        }
      }else c.hold=0;
    } else {
      c.dtime += dt;
      const tier = c.dtime > DRIFT_T[2] ? 3 : c.dtime > DRIFT_T[1] ? 2 : c.dtime > DRIFT_T[0] ? 1 : 0;
      if (tier > c.tier) { c.tier = tier; if (c.isPlayer) emit(s, 'tier', { tier }); }
      if (Math.abs(u) < (c.isPlayer ? .32 : .25) || u * c.drift < -0.3) {
        if (c.tier) { c.boost = Math.max(c.boost, BOOST_T[c.tier - 1]); if (c.isPlayer) emit(s, 'boost', { tier: c.tier }); }
        c.drift = 0; c.tier = 0; c.hold = 0; c.dtime = 0;
      }
    }
  }
  const grip = c.air ? .3 : c.spin > 0 ? .6 : c.drift ? sp.grip*(c.isPlayer ? .46 : .28) : sp.grip;
  // Settle lateral slip quickly when the driver straightens out.
  const settle = c.isPlayer && !c.air && !lost && !c.drift && !c.hitCool && Math.abs(u)<.1 ? 1.38 : 1;
  vlat *= Math.exp(-grip * settle * dt);
  const steerK = Math.max(c.isPlayer ? 0.55 : 0.3, Math.min(1, Math.abs(vl) / 7)) * (vl < -0.5 ? -1 : 1); // can still pivot when slow
  const turnRate = c.isPlayer ? (c.drift ? 1.02 : .91) : (c.drift ? 1.3 : 1);
  c.a -= u * sp.turn * turnRate * (c.air ? 0.3 : 1) * steerK * dt;
  c.vx = f[0] * vl + r[0] * vlat; c.vz = f[1] * vl + r[1] * vlat;
  const nf = [Math.sin(c.a), Math.cos(c.a)], nr = [-Math.cos(c.a), Math.sin(c.a)];
  // Re-express velocity in the turned frame (keeps the slide feeling).
  const L = c.vx * nf[0] + c.vz * nf[1], T = c.vx * nr[0] + c.vz * nr[1];
  c.vx = nf[0] * L + nr[0] * T; c.vz = nf[1] * L + nr[1] * T;
  c.x += c.vx * dt; c.z += c.vz * dt;
  if (c.air) { c.vh -= 32 * dt; c.h += c.vh * dt; if (c.h <= 0) { c.h = 0; c.vh = 0; c.air = false; emit(s, 'land', { id: c.id }); } }
  // Ramps: drive up one at speed and you fly.
  if (!c.air) for (const rp of ramps) {
    if(Math.abs(c.x-rp.x)>10 || Math.abs(c.z-rp.z)>10)continue;
    const dx = c.x - rp.x, dz = c.z - rp.z, fa = [Math.sin(rp.a), Math.cos(rp.a)];
    const along = dx * fa[0] + dz * fa[1], side = Math.abs(dx * fa[1] - dz * fa[0]);
    if (side < rp.w / 2 && along > rp.len / 2 - 1 && along < rp.len / 2 + 0.6) {
      const vin = c.vx * fa[0] + c.vz * fa[1];
      if (vin > 9) { c.air = true; c.vh = vin * 0.42; emit(s, 'jump', { id: c.id }); }
    }
  }
  // Walls.
  const radius = c.kind === 'heavy' ? 2.6 : 2.2;
  if (!c.air || c.h < 6) {
    const push = wallHit(c.x, c.z, radius);
    c.pushing = !!push;
    if (push) {
      const l = Math.hypot(push[0], push[1]) || 1, n = [push[0] / l, push[1] / l];
      c.x += push[0]; c.z += push[1];
      const vn = c.vx * n[0] + c.vz * n[1];
      if (vn < 0) {
        c.vx -= 1.3 * vn * n[0]; c.vz -= 1.3 * vn * n[1];
        const impact = -vn;
        if(push[2] && impact>3 && c.hitCool<=0){
          c.vx+=n[0]*17;c.vz+=n[1]*17;c.hitCool=.35;
          if(!c.isPlayer)hurt(s,c,28,'bumper');
          emit(s,'boing',{x:c.x,z:c.z,id:c.id,post:true});
        }else if (impact > 7 && c.hitCool <= 0) { c.hitCool = 0.3; hurt(s, c, (impact - 7) * (c.isPlayer ? 1.1 : 2.6), 'wall'); emit(s, 'wall', { id: c.id, v: impact }); }
        else if (impact > 3) { c.vx *= 0.97; c.vz *= 0.97; if (c.isPlayer && c.hitCool <= 0) { c.hitCool = 0.25; emit(s, 'scrape'); } }
      }
    }
  }
  c.hitCool = Math.max(0, c.hitCool - dt); c.spin = Math.max(0, c.spin - dt); c.stun = Math.max(0, c.stun - dt);
}
function hurt(s, c, dmg, why) {
  if (s.over || c.wrecked || (c.isPlayer && c.shield > 0)) return;
  if(c.isPlayer && s.armor && dmg>0){s.armor=false;c.hitCool=.5;emit(s,'guard',{x:c.x,z:c.z});return}
  c.hp -= dmg;
  if (c.isPlayer) { emit(s, 'hurt', { dmg, why }); if (c.hp <= 0) { c.hp = 0; end(s, 'wrecked'); } return; }
  if (c.hp <= 0) wreck(s, c, why);
}
function wreck(s, c, why) {
  c.wrecked = 3; c.hp = 0;
  s.wrecks++; s.combo = s.comboT > 0 ? s.combo + 1 : 1; s.comboT = 2.8;
  const pts = 100 * s.combo; s.score += pts; s.heat += 3;
  emit(s, 'wreck', { id: c.id, combo: s.combo, pts, why, x: c.x, z: c.z });
}
function end(s, reason) { if (s.over) return; s.over = true; s.reason = reason; emit(s, 'over', { reason }); }

// ---------- the police ----------
function copInput(s, c) {
  const p = s.decoy || s.player, dx = p.x - c.x, dz = p.z - c.z, dist = Math.hypot(dx, dz);
  let tx, tz;
  if (dist < 38 && !blocked(c.x, c.z, p.x, p.z)) {
    const lead = Math.min(1.1, dist / 26);
    tx = p.x + p.vx * lead; tz = p.z + p.vz * lead;
  } else {
    // Follow the flow field: step to the neighbouring cell that is closest to the player.
    const [gx, gz] = cellOf(c.x, c.z), N = NAV.N, F = s.field;
    let best = 1e9, bx = gx, bz = gz;
    for (let r = 1; r <= 2; r++) for (let oz = -r; oz <= r; oz++) for (let ox = -r; ox <= r; ox++) {
      const x = gx + ox, z = gz + oz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const v = F[z * N + x] + Math.hypot(ox, oz) * 0.2; if (v < best) { best = v; bx = x; bz = z; }
    }
    [tx, tz] = cellCenter(bx, bz);
  }
  // Keep a little apart from other police so they do not stack up.
  for (const o of s.cops) { if (o === c || o.wrecked) continue; const ox = c.x - o.x, oz = c.z - o.z, d = Math.hypot(ox, oz); if (d < 7 && d > 0.01) { tx += ox / d * 3; tz += oz / d * 3; } }
  const want = Math.atan2(tx - c.x, tz - c.z);
  let diff = want - c.a; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
  const u = Math.max(-1, Math.min(1, -diff * 2.2));
  // Stuck against something: back up for a moment.
  const speed = Math.hypot(c.vx, c.vz);
  if (c.reverse > 0) { c.reverse -= STEP; return { u: -u * 0.8, th: -0.55 }; }
  if (speed < 2 && s.t > 0) { c.stuck = (c.stuck || 0) + STEP; if (c.stuck > 1.1) { c.stuck = 0; c.reverse = 0.8; } } else c.stuck = 0;
  const th = Math.abs(diff) > 2.2 && dist < 20 ? 0.6 : 1;
  return { u, th };
}

// ---------- contacts ----------
function carHits(s) {
  const all = [s.player, ...s.cops];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.wrecked > 0 && b.wrecked > 0) continue;
    if (Math.abs(a.h - b.h) > 2) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = 4.2;
    if (d >= m || d < 1e-4) continue;
    const n = [dx / d, dz / d], over = m - d, ma = a.spec.mass, mb = b.spec.mass;
    a.x -= n[0] * over * mb / (ma + mb); a.z -= n[1] * over * mb / (ma + mb); b.x += n[0] * over * ma / (ma + mb); b.z += n[1] * over * ma / (ma + mb);
    const rv = (b.vx - a.vx) * n[0] + (b.vz - a.vz) * n[1];
    if (rv >= 0) continue;
    const jimp = -(1.4) * rv / (1 / ma + 1 / mb);
    a.vx -= jimp * n[0] / ma; a.vz -= jimp * n[1] / ma; b.vx += jimp * n[0] / mb; b.vz += jimp * n[1] / mb;
    const impact = -rv;
    if (a.isPlayer || b.isPlayer) {
      const p = a.isPlayer ? a : b, cop = a.isPlayer ? b : a;
      if (cop.wrecked) continue;
      if(cop.frozen>0){cop.frozen=0;hurt(s,cop,999,'shatter');emit(s,'shatter',{x:cop.x,z:cop.z});continue}
      if (p.dash > 0) { hurt(s, cop, 999, 'dash'); emit(s, 'ram', { x: cop.x, z: cop.z }); continue; }
      if (p.shield > 0) { hurt(s, cop, 18 + impact * 2, 'bubble'); emit(s, 'boing', { x: cop.x, z: cop.z }); continue; }
      if (p.hitCool <= 0 && impact > 4) { p.hitCool = 0.35; hurt(s, p, impact * 1.05 * cop.spec.mass, 'cop'); emit(s, 'bash', { v: impact, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); }
      hurt(s, cop, impact * 0.6 * p.spec.mass, 'player');
    } else if (impact > 6) {
      hurt(s, a, impact * 1.0 * b.spec.mass, 'cop'); hurt(s, b, impact * 1.0 * a.spec.mass, 'cop');
      emit(s, 'copcrash', { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, v: impact });
    }
  }
}

function skill(s) {
  const p = s.player, k = p.spec.skill;
  s.skillT = s.stored?0:p.spec.skillCD;s.stored=false;
  if (k === 'cone') { s.dropT = 0.7; s.drops = 3; }
  if (k === 'bounce') { p.air = true; p.vh = 15; }
  if (k === 'horn') for (const c of s.cops) { const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz); if (d > 0.001 && d < 18 && !c.wrecked) { c.vx += dx / d * 26; c.vz += dz / d * 26; c.stun = 1.3; hurt(s, c, 6, 'horn'); } }
  if (k === 'dash') { p.boost = Math.max(p.boost, 2); p.dash = 2; }
  if (k === 'shield') p.shield = 4.5;
  if (k === 'magnet') s.magnet = 6;
  if (k === 'rocket') { p.air = true; p.vh = 13; p.boost = Math.max(p.boost, 1.6); }
  if (k === 'emp') for (const c of s.cops) { if (!c.wrecked && Math.hypot(c.x - p.x, c.z - p.z) < 34) { c.stun = 2.8; c.vx *= 0.3; c.vz *= 0.3; } }
  emit(s, 'skill', { kind: k });
}

// Convert CSS pixels to steering authority separately from throttle.
export function stickInput(dx,dy,radius){
  const d=Math.hypot(dx,dy),dead=8;
  if(d<=dead || radius<=dead)return {aim:null,throttle:1};
  const travel=Math.min(1,(d-dead)/(radius-dead));
  const power=.42*travel+.58*travel*travel*(3-2*travel);
  return {aim:Math.atan2(dx,dy),throttle:.55+.45*Math.min(1,d/radius),power};
}

// ---------- one frame ----------
export function step(s, dt, input = {}, autopilot) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  dt = Math.min(dt, 0.1);
  const n = Math.ceil(dt / STEP), h = dt / n;
  if (input.skill && s.skillT <= 0 && !s.over && s.t > 0) skill(s);
  for (let k = 0; k < n; k++) {
    const before = s.t; s.t += h;
    if (before < -1 && s.t >= -1) emit(s, 'count', { n: 1 });
    if (before < -2 && s.t >= -2) emit(s, 'count', { n: 2 });
    if (before < 0 && s.t >= 0) emit(s, 'go');
    const p = s.player, live = s.t >= 0 && !s.over;
    // You.
    // Nose against a wall and not moving: back off for a moment on your own.
    if (live) { if (Math.hypot(p.vx, p.vz) < 1.5 && p.pushing) p.stuckT = (p.stuckT || 0) + h; else p.stuckT = 0; if (p.stuckT > 0.5) { p.reverse = 0.7; p.stuckT = 0; emit(s, 'reverse'); } }
    const backing = p.reverse > 0; if (backing) p.reverse -= h;
    // Joystick: steer toward the direction you push (world angle), throttle by how far you push.
    let u = Math.max(-1, Math.min(1, input.steer || 0)), th = 1;
    if (input.aim != null) {
      const delta=input.aim-p.a;
      const diff=Math.atan2(Math.sin(delta),Math.cos(delta));
      const power=input.power??1;
      // At high speed, soften small corrections without taking away full lock.
      const speed=Math.min(1,Math.max(0,(Math.hypot(p.vx,p.vz)/p.spec.top-1)/.42));
      u=Math.max(-1,Math.min(1,-diff*2.05))*power*(1-.26*speed*(1-power));
      th=input.throttle??1;
    }
    drive(s, p, live ? u * (backing ? -1 : 1) : 0, h, live ? (backing ? -0.5 : th) : s.over ? 0.15 : 0);
    if (p.dash > 0) p.dash -= h;
    if (p.shield > 0) p.shield -= h;
    if (s.magnet > 0) { s.magnet -= h; for (const q of s.pickups) { if (q.kind !== 'coin') continue; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 32 && d > 0.1) { const sp = Math.min(d, (18 + (32 - d)) * h); q.x += dx / d * sp; q.z += dz / d * sp; } } }
    if (!live) { if(s.over)for (const c of s.cops) drive(s, c, 0, h, 0.2); continue; }
    if(s.over)break;
    s.skillT = Math.max(0, s.skillT - h);
    s.frost=Math.max(0,(s.frost||0)-h);
    if(s.decoy && (s.decoy.t-=h)<=0){s.decoy=null;s.fieldT=0}
    s.padTime=Math.max(0,s.padTime-h);
    if(!s.padTime && !p.air)for(const pad of pads){
      if(Math.abs(p.x-pad.x)<(pad.side?4:3.8)&&Math.abs(p.z-pad.z)<(pad.side?3.8:4)){
        p.boost=Math.max(p.boost,1.18);s.padTime=1.65;emit(s,'pad');break;
      }
    }
    const area=district(p.x,p.z);
    if(area!==s.area){s.area=area;emit(s,'area',{area})}
    // Ice cream puddles drop one by one behind you.
    if (s.drops > 0) { s.dropT -= h; if (s.dropT <= 0.7 - (3 - s.drops + 1) * 0.2) { s.puddles.push({ x: p.x - Math.sin(p.a) * 4, z: p.z - Math.cos(p.a) * 4, t: 9 }); s.drops--; emit(s, 'puddle'); } }
    for (const q of s.puddles) q.t -= h;
    s.puddles = s.puddles.filter(q => q.t > 0);
    // The police.
    s.fieldT -= h;
    if (s.fieldT <= 0) { const target=s.decoy||p;s.field = flowField(target.x, target.z, s.field || undefined); s.fieldT = 0.3; }
    for (const c of s.cops) {
      if (c.wrecked > 0) { c.wrecked -= h; drive(s, c, 0, h, 0); continue; }
      if(c.frozen>0){
        c.frozen=Math.max(0,c.frozen-h);
        c.vx=c.vz=0;
        drive(s,c,0,h,0);
        continue;
      }
      const ai = copInput(s, c); drive(s, c, ai.u, h, ai.th);
      for (const q of s.puddles) if (Math.hypot(c.x - q.x, c.z - q.z) < 3.2 && c.spin <= 0) { c.spin = 1.3; emit(s, 'slip', { id: c.id }); }
      // Near miss: a cop flashes past without touching you.
      const d = Math.hypot(c.x - p.x, c.z - p.z), rel = Math.hypot(c.vx - p.vx, c.vz - p.vz);
      if (d < 5.6 && d > 4.3 && rel > 14 && (c.nearCool || 0) <= 0) { c.nearCool = 1.5; s.nears++; s.score += 30; s.heat += 1; emit(s, 'near'); }
      c.nearCool = Math.max(0, (c.nearCool || 0) - h);
    }
    s.cops = s.cops.filter(c => !(c.wrecked > 0 && c.wrecked < 0.05) && c.wrecked >= 0);
    carHits(s);
    if(s.over)break;
    // Knock-over things.
    const vehicles=[p,...s.cops];
    for (const q of s.props) {
      if (q.down > 0) { q.down -= h; continue; }
      for (const c of vehicles) {
        if (c.h > 2 || Math.abs(c.x-q.x)>5 || Math.abs(c.z-q.z)>5 || Math.hypot(c.x - q.x, c.z - q.z) > q.r + 2.2) continue;
        q.down = 25; const sp = Math.hypot(c.vx, c.vz); c.vx *= 0.9; c.vz *= 0.9;
        if (c.isPlayer) { s.smash++; s.score += 15; s.heat += 1; }
        emit(s, 'smash', { id: q.id, kind: q.kind, x: q.x, z: q.z, vx: c.vx, vz: c.vz, sp, byPlayer: !!c.isPlayer });
        break;
      }
    }
    // Pickups.
    for (let i = s.pickups.length - 1; i >= 0; i--) {
      const q = s.pickups[i];
      if (p.h>3 || Math.abs(p.x-q.x)>3.2 || Math.abs(p.z-q.z)>3.2 || Math.hypot(p.x-q.x,p.z-q.z)>3.2)continue;
      if((q.kind==='tire'&&s.armor)||(q.kind==='cell'&&s.stored))continue;
      if(ITEMS[q.kind])collectBonus(s,q);
      s.pickups.splice(i, 1);
      if (q.kind === 'coin') { const n = s.magnet > 0 ? 2 : 1; s.coins += n; s.score += 10 * n; }
      if (q.kind === 'wrench') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.3);
      if (q.kind === 'nitro') p.boost = Math.max(p.boost, 2.2);
      emit(s, 'pickup', { kind: q.kind, x: q.x, z: q.z });
      spawnPickup(s, q.kind,q.area??s.area);
    }
    // Heat, stars, more police.
    s.heat += h; s.score += h * 10;
    const star = STARS.filter(v => s.heat >= v).length;
    if (star > s.stars) { s.stars = star; s.maxStars = Math.max(s.maxStars, star); emit(s, 'star', { stars: star }); }
    s.comboT = Math.max(0, s.comboT - h); if (s.comboT <= 0) s.combo = 0;
    s.spawnT -= h;
    if (s.spawnT <= 0) { s.spawnT = 2.6 - s.stars * 0.25; if (s.cops.filter(c => !c.wrecked).length < CAP[s.stars - 1]) spawnCop(s); }
    // Busted: boxed in and stopped.
    const speed = Math.hypot(p.vx, p.vz), close = s.cops.some(c => !c.wrecked && !(c.frozen>0) && Math.hypot(c.x - p.x, c.z - p.z) < 7.5);
    s.bust = speed < 3.5 && close && !p.air ? s.bust + h : Math.max(0, s.bust - h * 2);
    if (s.bust > 1.8) end(s, 'busted');
  }
}

// ---------- payout ----------
export function settle(meta, s) {
  const time = Math.max(0, s.t), earned = s.coins * 3 + s.wrecks * 8 + Math.floor(time / 2.5) + s.smash;
  meta.coins += earned; meta.total += earned; meta.runs++; meta.wrecks += s.wrecks;
  const score = Math.round(s.score), record = score > meta.best;
  if (record) meta.best = score;
  meta.bestTime = Math.max(meta.bestTime, time); meta.bestStars = Math.max(meta.bestStars, s.maxStars);
  const got = [];
  for (const p of PAINTS) {
    if (!p.goal || meta.paints.includes(p.id)) continue;
    if ((p.goal === 'stars5' && s.maxStars >= 5) || (p.goal === 'wrecks150' && meta.wrecks >= 150)) { meta.paints.push(p.id); got.push(p.id); }
  }
  return { score, record, earned, time, wrecks: s.wrecks, coins: s.coins, stars: s.maxStars, reason: s.reason, got };
}
