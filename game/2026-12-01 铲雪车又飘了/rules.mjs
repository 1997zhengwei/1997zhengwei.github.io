// 铲雪车又飘了 · 无尽下山：山路生成、障碍分布、驾驶规则、升级（纯逻辑，可在 Node 里跑机器人）
import {buildPath, zonedCtrl, makeHeight, clamp, mix, rng} from './track.mjs';
export {clamp, mix};
// 各分区：图标、名字（进区时大字提示）
export const ZONES = {
  forest: {icon: '🌲', name: '松林盘山路'}, village: {icon: '🏘', name: '圣诞小镇'}, lake: {icon: '🧊', name: '冰湖'},
  mud: {icon: '🟤', name: '融雪泥路'}, jump: {icon: '🛷', name: '跳台坡'}, canyon: {icon: '💎', name: '冰峡谷'},
};
export const RAMP_L = 4.2, RAMP_H = 1.3;
// 整体比例 K：路、弯、车都放大 1.25 倍；车速也提高
export const K = 1.25, SLOPE = .42, CAR = .95 * K, STEER = 64, HALF = 4.0 * K, LEGS = 110, GAP = 16 * K;

// 车库升级：礼物攒着买，每样 10 级，价格一级比一级贵（约 ×1.6）
export const MAX_LV = 10;
const price = (base, lv) => Math.round(base * Math.pow(1.6, lv));
export const UPGRADES = [
  {id: 'engine', name: '引擎', icon: '🔥', desc: '跑得更快，冲得更远', base: 8},
  {id: 'plow', name: '大雪铲', icon: '🧹', desc: '铲子更宽，礼物更好铲到', base: 6},
  {id: 'tires', name: '防滑胎', icon: '❄', desc: '方向更稳，冰面不打滑', base: 6},
  {id: 'bumper', name: '保险杠', icon: '🛡', desc: '撞了掉速少；3/6/9 级各多一条命', base: 7},
  {id: 'magnet', name: '礼物磁铁', icon: '🧲', desc: '离得远也能吸到礼物', base: 6},
].map(u => ({...u, cost: Array.from({length: MAX_LV}, (_, i) => price(u.base, i))}));
// 车身涂装：所有装备等级加起来到这些数就解锁
export const PAINTS = [
  {at: 0, name: '圣诞红', color: 0xce3443}, {at: 8, name: '冬青绿', color: 0x23895f}, {at: 16, name: '极光蓝', color: 0x3b6fd6},
  {at: 24, name: '姜饼棕', color: 0xa8643a}, {at: 32, name: '雪夜紫', color: 0x7b4fc4}, {at: 40, name: '星光金', color: 0xe0a92e}, {at: 50, name: '彩虹糖', color: 0xff5fa2},
];
export const totalLevel = u => UPGRADES.reduce((n, x) => n + clamp(u[x.id] | 0, 0, MAX_LV), 0);
export const stats = (u = {}) => {
  const lv = id => clamp(u[id] | 0, 0, MAX_LV);
  return {
    top: 16.5 + lv('engine') * .35, accel: 1 + lv('engine') * .05,
    plow: 2.9 * K + lv('plow') * .22, reach: 2.5 + lv('plow') * .16,
    steer: STEER * (1 + lv('tires') * .018), iceGrip: .8 + lv('tires') * .02, iceDamp: 1.1 + lv('tires') * .16,
    keepOuter: .4 + lv('bumper') * .045, keepInner: .72 + lv('bumper') * .025, keepMan: .55 + lv('bumper') * .04,
    magnet: lv('magnet') * .38, hearts: 3 + Math.floor(lv('bumper') / 3), mud: .5 + lv('tires') * .03,
  };
};

// —— 生成一条无尽山路和上面的东西（越往下越难） ——
export function makeWorld(seed = 1) {
  const R = rng(seed * 7919 + 3);
  const gen = zonedCtrl(seed, GAP, 3), zz = gen.pts.map(p => p[1]);
  const height = makeHeight(gen.zones.filter(z => z.type !== 'forest'), SLOPE, Math.min(...zz), Math.max(...zz));
  const track = buildPath(gen.pts, height);
  const zones = gen.zones.map((z, i) => ({...z, i, s0: i ? track.knots[z.at] : 0, s1: i + 1 < gen.zones.length ? track.knots[gen.zones[i + 1].at] : track.length + 1}));
  const zoneAt = s => { let lo = 0, hi = zones.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (zones[m].s0 <= s) lo = m; else hi = m - 1; } return zones[lo]; };
  const downs = zones.filter(z => z.type !== 'forest');
  const typeAtZ = z => { for (const d of downs) if (z >= d.z0 - 4 && z <= d.z1 + 4) return d.type; return 'forest'; };
  const bends = [];
  let cur = null;
  for (const p of track.path) {
    const hard = Math.abs(p.k) > .07;
    if (hard && !cur) cur = {s0: p.s, s1: p.s, kmax: Math.abs(p.k)};
    else if (hard) { cur.s1 = p.s; cur.kmax = Math.max(cur.kmax, Math.abs(p.k)); }
    else if (cur) { if (cur.s1 - cur.s0 > 4) bends.push(cur); cur = null; }
  }
  const straights = [];
  let from = 6;
  for (const b of bends) { if (b.s0 - from > 10) straights.push({s0: from + 2, s1: b.s0 - 3}); from = b.s1 + 3; }
  const gifts = [], snowmen = [], ice = [], bridges = [], storms = [];
  const level = s => clamp((s - 150) / 1500);           // 0→1 的难度
  for (const st of straights) {
    const mid = (st.s0 + st.s1) / 2, len = st.s1 - st.s0;
    if (zoneAt(st.s0).type !== 'forest' || zoneAt(st.s1).type !== 'forest') continue;
    // 木桥（400 米后偶尔出现）
    let bridge = null;
    if (st.s0 > 400 && len > 22 && R() < .12 + level(st.s0) * .14 && !bridges.some(b => st.s0 - b.s1 < 120)) { bridge = {s0: mid - 5.5, s1: mid + 5.5}; bridges.push(bridge); }
    const free = s => !bridge || s < bridge.s0 - 3 || s > bridge.s1 + 3;
    // 礼物：每段直道 1–2 个
    const n = R() < .45 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      let s = mix(st.s0, st.s1, n === 1 ? .35 + R() * .3 : (i ? .7 : .3) + (R() - .5) * .1);
      if (!free(s)) s = st.s0 + 2;
      const edge = R() < .4;
      gifts.push({s, off: (R() < .5 ? 1 : -1) * (edge ? HALF - 1.7 : 1.2 + R() * .8)});
    }
    // 雪人（250 米后，越往下越多）
    const want = st.s0 < 250 ? 0 : Math.floor(R() * (1.2 + level(st.s0) * 3.4));
    for (let i = 0; i < want; i++) {
      let s = mix(st.s0, st.s1, .2 + R() * .6), tries = 0;
      while ((!free(s) || gifts.some(g => Math.abs(g.s - s) < 4) || snowmen.some(m => Math.abs(m.s - s) < 7)) && tries++ < 10) s = mix(st.s0, st.s1, .15 + R() * .7);
      if (tries > 10) continue;
      snowmen.push({s, off: [-1, 0, 1][Math.floor(R() * 3)] * (HALF - 1.8), kind: 'man'});
    }
  }
  // 冰面弯（180 米后）
  for (const b of bends) if (b.s0 > 180 && zoneAt(b.s0).type === 'forest' && zoneAt(b.s1).type === 'forest' && R() < .15 + level(b.s0) * .35) ice.push({s0: b.s0 - 6, s1: b.s1 + 3});
  // —— 各分区自己的花样 ——
  const mud = [], ramps = [], lane = () => [-1, 0, 1][Math.floor(R() * 3)] * (HALF - 1.8);
  const clear = (s, gap = 4) => !gifts.some(g => Math.abs(g.s - s) < gap) && !snowmen.some(m => Math.abs(m.s - s) < 6) && !mud.some(m => Math.abs(m.s - s) < 6) && !ramps.some(r => s > r.s - 8 && s < r.s + RAMP_L + 22);
  for (const Z of downs) {
    const a = Z.s0 + 16, b = Z.s1 - 14, lv = level(Z.s0);
    if (Z.type === 'village') { // 小镇：礼物多，雪人站路上
      for (let s = a; s < b; s += 26 + R() * 10) gifts.push({s, off: (R() < .5 ? 1 : -1) * (R() < .5 ? HALF - 1.7 : 1 + R())});
      for (let s = a + 10; s < b; s += 60 - lv * 24 + R() * 14) if (clear(s)) snowmen.push({s, off: lane(), kind: 'man'});
    } else if (Z.type === 'lake') { // 冰湖：整片打滑，有冰窟窿
      for (let s = a; s < b; s += 40 + R() * 12) { const o = (R() < .5 ? 1 : -1) * (1 + R() * 2); gifts.push({s, off: o}, {s: s + 3.5, off: o}); }
      for (let s = a + 12; s < b; s += 36 - lv * 13 + R() * 10) if (clear(s)) snowmen.push({s, off: lane(), kind: 'hole'});
    } else if (Z.type === 'mud') { // 泥路：泥坑会把车拖慢，绕开走
      for (let s = a; s < b; s += 19 - lv * 5 + R() * 6) {
        const l = Math.floor(R() * 3), two = lv > .3 && R() < lv * .6;
        mud.push({s, off: (l - 1) * (HALF - 2.1), len: 5.2, w: 3.3});
        if (two) mud.push({s: s + 1.5, off: (((l + 1 + Math.floor(R() * 2)) % 3) - 1) * (HALF - 2.1), len: 5.2, w: 3.3});
      }
      for (let s = a + 8; s < b; s += 28 + R() * 10) if (!mud.some(m => Math.abs(m.s - s) < 4)) gifts.push({s, off: (R() - .5) * 2 * (HALF - 1.8)});
    } else if (Z.type === 'jump') { // 跳台：飞起来在空中吃礼物
      for (let s = a + 14; s + RAMP_L + 30 < b; s += 62 + R() * 18) {
        ramps.push({s, off: 0});
        const o = [-1.8, 0, 1.8][Math.floor(R() * 3)];
        gifts.push({s: s + RAMP_L + 7.5, off: o, h: 3}, {s: s + RAMP_L + 10.5, off: o, h: 2.9});
      }
      for (let s = a + 6; s < b; s += 22 + R() * 8) if (clear(s, 6) && R() < .5 + lv * .4) snowmen.push({s, off: lane(), kind: 'man'});
    } else if (Z.type === 'canyon') { // 冰峡谷：冰道加速，冰晶挡路，礼物一串一串
      for (let s = a + 6; s < b; s += 64 + R() * 18) { const o = (R() - .5) * 2 * (HALF - 1.8); for (let i = 0; i < 3; i++) gifts.push({s: s + i * 3.2, off: o}); }
      for (let s = a + 20; s < b; s += 27 - lv * 9 + R() * 8) if (clear(s, 5)) snowmen.push({s, off: lane(), kind: 'crystal'});
    }
  }
  gifts.sort((p, q) => p.s - q.s); snowmen.sort((p, q) => p.s - q.s);
  // 暴风雪路段
  for (let s = 900; s < track.length; s += 1100 + R() * 500) storms.push({s0: s, s1: s + 260 + R() * 200});
  const within = (list, s) => list.some(r => s >= r.s0 && s <= r.s1);
  const mudAt = (s, off) => mud.find(m => ((m.s - s) / (m.len / 2)) ** 2 + ((m.off - off) / (m.w / 2 + .2)) ** 2 < 1);
  return {seed, track, bends, straights, gifts, snowmen, ice, bridges, storms, zones, mud, ramps, height, zoneAt, typeAtZ, mudAt,
    onIce: s => within(ice, s) || zoneAt(s).type === 'lake', onBridge: s => within(bridges, s), inStorm: s => within(storms, s) && zoneAt(s).type !== 'canyon', level};
}

export function createRun(world, upgrades = {}, random = Math.random) {
  return {random,
    world, st: stats(upgrades), hearts: stats(upgrades).hearts, hurtCool: 0, phase: 'ready', t: 0, s: 3, off: 0, offV: 0, v: 0, drift: 0, steer: 0, combo: 0, comboT: 0, best: 0,
    crashes: 0, falls: 0, found: 0, score: 0, hitCool: 0, invuln: 0, bendDrift: 0, bendHits: 0, inBend: -1, nextMile: 500, zone: 0, h: 0, air: null, inMud: null, jumps: 0,
    gifts: world.gifts.map(g => ({...g, got: false})), snowmen: world.snowmen.map(m => ({...m, alive: true})),
    ball: {state: 'idle', s: -99, v: 0, on: false, nextAt: 140, fallS: 0, chases: 0}, events: [], result: null,
  };
}
export function begin(run) { if (run.phase === 'ready') run.phase = 'play'; }
export const meters = run => Math.max(0, Math.floor(run.s - 3));
// 大雪球的速度只按“没升级的车”算，再随距离慢慢变快：升级引擎就能跑得更远
const cruise = s => Math.min(16.5, 10.5 + Math.max(0, s) * .0065);

function hurt(run, why) {
  if (run.hurtCool > 0) return;
  run.hearts--; run.hurtCool = 1.2; run.events.push({type: 'hurt', why, hearts: run.hearts});
  if (run.hearts <= 0) end(run, 'wreck');
}
function end(run, why) {
  if (run.phase !== 'play') return;
  run.phase = 'over';
  run.result = {why, meters: meters(run), gifts: run.found, crashes: run.crashes, best: run.best, score: Math.round(run.score + meters(run) * 2), time: run.t};
  run.events.push({type: 'over', why});
}
// steer：-1..1，正数往左（车头方向的左边）
export function stepRun(run, steer, dt) {
  if (run.phase !== 'play') return;
  const W = run.world, st = run.st, ev = run.events, track = W.track, lim = HALF - CAR - .05;
  run.t += dt;
  const p = track.at(run.s), ice = W.onIce(run.s), curveSign = Math.sign(p.k) || 0;
  const sTarget = clamp(steer, -1, 1), rising = Math.abs(sTarget) > Math.abs(run.steer) && Math.sign(sTarget) === Math.sign(run.steer || sTarget);
  run.steer = mix(run.steer, sTarget, 1 - Math.exp(-(rising ? (ice ? 2.2 : 3.4) : (ice ? 3 : 7)) * dt));
  const carving = Math.abs(p.k) > .04 && Math.sign(run.steer) === curveSign && Math.abs(run.steer) > .45;
  run.drift = mix(run.drift, carving || Math.abs(run.offV) > 3.2 ? 1 : Math.abs(run.steer) * .25, 1 - Math.exp(-7 * dt));
  const Z = W.zoneAt(run.s);
  if (Z.i !== run.zone) { run.zone = Z.i; ev.push({type: 'zone', zone: Z}); }
  // 泥坑：车被拖慢（防滑胎越好陷得越少）；飞在空中不算
  const mudNow = run.h < .3 ? W.mudAt(run.s, run.off) : null;
  if (mudNow && mudNow !== run.inMud) ev.push({type: 'mud', m: mudNow});
  run.inMud = mudNow;
  let vmax = Math.min(st.top, 10.5 + run.s * .0065 + (st.top - 16.5) * .5) + run.combo * .55;
  if (Z.type === 'canyon') vmax += 2.4;
  if (mudNow) vmax *= st.mud;
  run.v = mix(run.v, vmax * (1 - run.drift * .07), 1 - Math.exp(-(mudNow ? 3.2 : st.accel) * dt));
  const spring = ice ? .3 : .8, damp = ice ? st.iceDamp : 3.6, grip = ice ? st.iceGrip : 1;
  const acc = -run.v * run.v * p.k + run.steer * st.steer * grip - spring * run.off - damp * run.offV;
  run.offV += acc * dt; run.off += run.offV * dt;
  run.hitCool -= dt; run.invuln -= dt; run.hurtCool -= dt;
  if (Math.abs(run.off) > lim) {
    if (W.onBridge(run.s) && run.invuln <= 0) {
      const b = W.bridges.find(r => run.s >= r.s0 && r.s1 >= run.s);
      ev.push({type: 'fall'}); run.falls++; run.combo = 0; run.comboT = 0; hurt(run, 'fall');
      run.s = b.s0 - 5; run.off = 0; run.offV = 0; run.v = 4; run.invuln = 1.2;
    } else {
      const outer = Math.abs(p.k) > .03 ? Math.sign(run.off) === -Math.sign(p.k) : Math.abs(run.offV) > 4;
      run.off = Math.sign(run.off) * lim; run.offV = -run.offV * .35;
      if (run.hitCool <= 0) {
        run.hitCool = .6; run.v *= outer ? st.keepOuter : st.keepInner; run.crashes++;
        if (run.inBend >= 0) run.bendHits++;
        ev.push({type: 'crash', outer, combo: run.combo}); run.combo = 0; run.comboT = 0;
        if (outer && Math.abs(p.k) > .03) hurt(run, 'rail');
      }
    }
  }
  run.s += run.v * dt;
  // 跳台：开上去抬高，冲出台面就飞起来，落地前左右还能微调
  if (run.air) {
    const a = run.air; a.t += dt; run.h = a.h0 + a.vy * a.t - 10 * a.t * a.t;
    if (run.h <= 0 && a.t > .1) { run.h = 0; run.air = null; run.jumps++; run.score += 100; ev.push({type: 'land', t: a.t}); }
  } else {
    const r = W.ramps.find(q => run.s >= q.s && run.s < q.s + RAMP_L + 1);
    if (r && run.s < r.s + RAMP_L) run.h = (run.s - r.s) / RAMP_L * RAMP_H;
    else if (r) { run.air = {t: 0, vy: 4.5 + run.v * .32, h0: RAMP_H}; run.h = RAMP_H; ev.push({type: 'launch'}); }
    else run.h = 0;
  }
  if (meters(run) >= run.nextMile) { const heal = run.nextMile % 1000 === 0 && run.hearts < run.st.hearts; if (heal) run.hearts++; ev.push({type: 'mile', m: run.nextMile, heal}); run.nextMile += 500; }
  // 连击：一直甩着过弯，撞车清零
  if (run.drift > .55) run.comboT += dt; else run.comboT = Math.max(0, run.comboT - dt * .6);
  const lvCombo = Math.min(5, Math.floor(run.comboT / 1.1));
  if (lvCombo > run.combo) ev.push({type: 'combo', n: lvCombo});
  run.combo = run.comboT === 0 ? 0 : Math.max(run.combo, lvCombo);
  run.best = Math.max(run.best, run.combo);
  // 完美过弯
  const bi = W.bends.findIndex(b => run.s >= b.s0 && run.s <= b.s1);
  if (bi !== run.inBend) {
    if (run.inBend >= 0 && bi < 0) {
      const b = W.bends[run.inBend];
      if (run.bendHits === 0 && run.bendDrift > (b.s1 - b.s0) / Math.max(4, run.v) * .55) { run.score += 100; ev.push({type: 'perfect'}); }
    }
    run.inBend = bi; run.bendDrift = 0; run.bendHits = 0;
  }
  if (bi >= 0 && run.drift > .5) run.bendDrift += dt;
  // 礼物（磁铁会把附近的礼物吸过来）
  for (const g of run.gifts) {
    if (g.got || g.s < run.s - 3 || g.s > run.s + 8) continue;
    if (st.magnet && Math.abs(g.s - run.s) < 3 + st.magnet * 2) g.off = mix(g.off, run.off, clamp(dt * st.magnet * 1.6));
    if (g.h ? Math.abs(run.h - g.h) > 1.7 : run.h > 1.2) continue;
    if (Math.abs(g.s - run.s) < 2 + st.magnet * .3 && Math.abs(g.off - run.off) < st.reach + st.magnet * .3) { g.got = true; run.found++; run.score += 150; ev.push({type: 'gift', g}); }
  }
  for (const m of run.snowmen) if (m.alive && run.h < .8 && Math.abs(m.s - run.s) < 1.6 && Math.abs(m.off - run.off) < 1.7) {
    m.alive = false; run.v *= st.keepMan; run.crashes++; ev.push({type: 'snowman', m, combo: run.combo}); run.combo = 0; run.comboT = 0; hurt(run, 'snowman');
  }
  // 大雪球：一阵一阵来。从身后冲下来紧咬着你（约 11 米），咬住一阵后在弯道转不过弯、冲出护栏滚下山；撞车掉速就会被它追上
  const ball = run.ball;
  if (ball.state !== 'chase' && meters(run) >= ball.nextAt && !W.onBridge(run.s) && !run.air) {
    ball.state = 'chase'; ball.on = true; ball.s = run.s - 26; ball.v = run.v + 4; ball.near = 0; ball.chases++;
    ev.push({type: 'ballStart'});
  }
  if (ball.state === 'chase') {
    const gap = run.s - ball.s, keep = 11 - Math.min(5, Math.max(0, ball.s) / 400);
    const want = Math.max(4, run.v + clamp((gap - keep) * .7, -3, 6));
    ball.v = mix(ball.v, want, 1 - Math.exp(-1.1 * dt));
    ball.s += ball.v * dt;
    if (gap < 16) ball.near += dt;
    const bend = W.bends.find(b => ball.s >= b.s0 + (b.s1 - b.s0) * .35 && ball.s <= b.s1);
    // 下冲路段弯少：贴着追够久，它自己就冲出路边
    if ((bend && ball.near > 3) || (ball.near > 6 && Z.type !== 'forest' && !W.ramps.some(q => Math.abs(q.s - ball.s) < 12))) {
      ball.state = 'fall'; ball.on = false;
      ball.nextAt = meters(run) + Math.max(140, 320 - meters(run) * .04) + run.random() * 120;
      run.score += 200; run.found++;
      ev.push({type: 'ballFall', s: ball.s, side: -Math.sign(track.at(ball.s).k) || (run.off > 0 ? -1 : 1)});
    }
  }
  run.score += run.v * dt * (1 + run.combo * .5);
  if (ball.state === 'chase' && ball.s > run.s - 2.4) end(run, 'ball');
  if (run.s > track.length - 30) end(run, 'summit');
}

// 机器人：PD 控制把车开到目标横向位置（躲雪人、去拿礼物）；skill 低就反应慢、手抖、只会按死键
export function bot(run, skill = 1, random = Math.random) {
  const W = run.world, st = run.st, lim = HALF - CAR - .3;
  const ahead = W.track.at(run.s + run.v * (.22 + (1 - skill) * .25)), ice = W.onIce(run.s);
  let target = 0;
  const g = run.gifts.find(x => !x.got && x.s > run.s && x.s - run.s < 18);
  if (g && skill > .5) target = g.off;
  const m = run.snowmen.find(x => x.alive && x.s > run.s - 1 && x.s - run.s < 15);
  if (m && skill > .4) target = m.off > .5 ? m.off - 2.9 : m.off < -.5 ? m.off + 2.9 : (run.off >= 0 ? 2.5 : -2.5);
  const pits = W.mud.filter(x => x.s > run.s - 2 && x.s - run.s < 14);
  if (pits.length && skill > .4) { const lanes = [-1, 0, 1].map(l => l * (HALF - 2.1)).filter(o => !pits.some(p => Math.abs(p.off - o) < 1)); if (lanes.length) target = lanes.reduce((a, b) => Math.abs(b - run.off) < Math.abs(a - run.off) ? b : a); }
  if (W.onBridge(run.s + 6)) target = 0;
  target = clamp(target, -lim, lim);
  const spring = ice ? .3 : .8, damp = ice ? st.iceDamp : 3.6, grip = ice ? st.iceGrip : 1;
  const want = 3.5 * (target - run.off) - 3 * run.offV;
  let u = (want + run.v * run.v * ahead.k + spring * run.off + damp * run.offV) / (st.steer * grip);
  u += (random() - .5) * (1 - skill) * 1.2;
  if (skill < 1) u = u > .35 ? 1 : u < -.35 ? -1 : 0;
  return clamp(u, -1, 1);
}
