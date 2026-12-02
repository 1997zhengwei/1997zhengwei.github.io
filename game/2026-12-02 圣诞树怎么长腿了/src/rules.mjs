// 纯逻辑：关卡数据 + 每帧推进。不碰 DOM / three.js，可以直接用 node 跑机器人。
// 坐标：房间地板 x∈[-3.2,3.2]，z∈[-5.4,3.2]；z 越小越靠里（后墙 z=-5.4）。时间单位：秒。

import { SECOND_ROUTE, atPost, inSteam, secondsActive, STAMP_SECONDS } from './second-route.mjs';
export const ROOM = { x0: -3.2, x1: 3.2, z0: -5.4, z1: 3.2, h: 3.1 };
export const GRACE = .26;          // 被看着还在走，累计超过这么久就露馅
const HIDE_SETTLE = .18;           // 蹲稳后才开始消退暴露，松手仍然立即停步
const RECOVERY_RATE = .8;
export const SHORT_WARN = .62;     // 火车/小猫/地板吵醒时，留给你松手的时间

// 关卡：route 是脚印路线（起点→真圣诞树），target 是真圣诞树的位置
// watchers：door 门缝里的孩子 / grandpa 打盹的爷爷 / torch 被窝里打手电的孩子
export const LEVELS = [
  {
    id: 1, name: '小客厅', time: 24, speed: 1.0, par: [8, 3],
    theme: 'green',
    route: [[0, 2.5], [0.7, 1], [-0.5, -0.8], [0.2, -2.6], [1.2, -3.36]], target: [2.15, -4.45],
    watchers: [{ type: 'door', wall: 'back', at: -1.35, sleep: [2.6, 3.6], warn: 1.15, look: [1.3, 1.9] }],
    cookies: [.35, .7],
    props: ['sofaL', 'fireL', 'windowR', 'lampR', 'shelfBack'],
  },
  {
    id: 2, name: '小火车', time: 24, speed: 1.05, par: [9, 4],
    theme: 'red',
    route: [[-0.2, 2.5], [0.35, 0.9], [0.05, -1.2], [-0.7, -2.8], [-1.33, -3.34]], target: [-2.2, -4.5],
    watchers: [{ type: 'door', wall: 'back', at: 1.25, sleep: [2.5, 3.5], warn: 1.1, look: [1.3, 1.8] }],
    train: { cx: .1, cz: -.55, rx: 2.15, rz: 1.35, speed: 1.55, cars: 3, start: .3 },
    cookies: [.3, .62],
    props: ['sofaR', 'fireR', 'windowL', 'shelfBack'],
  },
  {
    id: 3, name: '嘎吱地板', time: 30, speed: 1.05, par: [10, 4],
    theme: 'blue',
    route: [[0.3, 2.5], [-0.6, 0.9], [0.6, -0.6], [-0.4, -2.2], [0.6, -3.3], [1.26, -3.4]], target: [2.2, -4.5],
    watchers: [{ type: 'door', wall: 'back', at: -1.2, sleep: [3.2, 4.2], warn: 1.1, look: [1.2, 1.7], deep: .6 }],
    creaks: [[.2, .3], [.55, .66]],
    cookies: [.45, .82],
    props: ['sofaL', 'windowR', 'fireL', 'lampR'],
  },
  {
    id: 4, name: '手电筒', time: 34, speed: 1.05, par: [10, 4],
    theme: 'night',
    route: [[2, 2.5], [1.3, 0.9], [-0.4, 0.3], [-1.9, -0.7], [-1.3, -2.4], [0.6, -3.1], [1.17, -3.47]], target: [2.2, -4.5],
    watchers: [{ type: 'torch', x: -2.45, z: -4.35, base: .62, amp: .95, w1: .62, w2: 1.37, half: .25, range: 7.5 }],
    cookies: [.28, .58, .86],
    props: ['bunkL', 'windowR', 'toyboxR', 'rugNone'],
  },
  {
    id: 5, name: '小猫', time: 26, speed: 1.05, par: [10, 4],
    theme: 'green',
    route: [[-0.4, 2.5], [0.6, 1.1], [0.3, -0.6], [-0.8, -1.8], [-0.3, -3.2], [1, -3.57]], target: [2.15, -4.45],
    watchers: [{ type: 'door', wall: 'back', at: -1.5, sleep: [2.6, 3.6], warn: 1.1, look: [1.4, 2.0] }],
    cat: { x: -.05, z: -1.05, r: 1.35, fill: 1.5 },
    cookies: [.25, .55, .85],
    props: ['sofaR', 'fireL', 'windowR', 'shelfBack'],
  },
  {
    id: 6, name: '爷爷打盹', time: 26, speed: 1.05, par: [10, 4],
    theme: 'brown',
    route: [[0.2, 2.5], [-0.9, 1.2], [-1.4, -0.6], [-0.2, -1.9], [-0.9, -3.3], [-1.35, -3.36]], target: [-2.25, -4.5],
    watchers: [{ type: 'grandpa', x: 2.15, z: -1.2, sleep: [2.2, 3.2], warn: .85, look: [1.0, 1.5], deep: .55 }],
    creaks: [[.36, .46], [.7, .8]],
    cookies: [.3, .6, .9],
    props: ['fireBack', 'windowL', 'lampL', 'rugRound'],
  },
  {
    id: 7, name: '双胞胎', time: 44, speed: 1.1, par: [12, 5],
    theme: 'red',
    route: [[1.4, 2.5], [0.1, 1.3], [-0.9, -0.2], [0.2, -1.5], [1.2, -2.6], [0.3, -3.6], [-1.06, -3.6]], target: [-2.2, -4.5],
    watchers: [
      { type: 'door', wall: 'back', at: 1.6, sleep: [2.8, 4.2], warn: 1.1, look: [1.2, 1.8] },
      { type: 'door', wall: 'right', at: -.4, sleep: [3.0, 4.6], warn: 1.1, look: [1.2, 1.8] },
    ],
    cat: { x: -1.1, z: .55, r: 1.3, fill: 1.4 },
    cookies: [.22, .5, .78],
    props: ['sofaL', 'fireL', 'shelfBack'],
  },
  {
    id: 8, name: '平安夜', time: 40, speed: 1.1, par: [14, 6],
    theme: 'gold',
    route: [[-1.6, 2.5], [-0.4, 1.4], [0.9, 0.6], [1.1, -0.9], [-0.2, -1.6], [-1.6, -2.4], [-0.9, -3.5], [0.57, -3.64]], target: [1.7, -4.55],
    watchers: [
      { type: 'door', wall: 'back', at: -1.6, sleep: [3.0, 4.2], warn: 1.1, look: [1.2, 1.7], deep: .6 },
      { type: 'grandpa', x: 2.45, z: -2.45, sleep: [3.0, 4.4], warn: .95, look: [1.0, 1.5], deep: .55 },
    ],
    train: { cx: .05, cz: -.75, rx: 1.75, rz: 1.1, speed: 1.35, cars: 3, start: .75 },
    creaks: [[.75, .83]],
    cookies: [.2, .45, .66, .9],
    props: ['fireL', 'windowR', 'lampL', 'rugRound'],
  },
  ...SECOND_ROUTE,
];

// ---------- 路线 ----------
export function makeRoute(points) {
  const seg = []; let L = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az); seg.push({ ax, az, bx, bz, len, s0: L }); L += len;
  }
  function at(s) {
    s = Math.max(0, Math.min(L, s));
    let k = seg.findIndex(q => s <= q.s0 + q.len); if (k < 0) k = seg.length - 1;
    const q = seg[k], t = q.len ? (s - q.s0) / q.len : 0;
    return { x: q.ax + (q.bx - q.ax) * t, z: q.az + (q.bz - q.az) * t, dir: Math.atan2(q.bx - q.ax, q.bz - q.az) };
  }
  return { L, at, seg };
}

// ---------- 小火车 ----------
export function trainCars(tr, u) {
  const cars = [], P = trainPerimeter(tr);
  for (let i = 0; i < tr.cars; i++) {
    const uu = u - i * .62 / P;            // 每节车厢 .62 长
    const a = uu * Math.PI * 2;
    cars.push({ x: tr.cx + Math.cos(a) * tr.rx, z: tr.cz + Math.sin(a) * tr.rz, a,
      dir: Math.atan2(-Math.sin(a) * tr.rx, Math.cos(a) * tr.rz) });
  }
  return cars;
}
export const trainPerimeter = tr => Math.PI * (3 * (tr.rx + tr.rz) - Math.sqrt((3 * tr.rx + tr.rz) * (tr.rx + 3 * tr.rz)));

// ---------- 手电筒 ----------
export function torchAngle(w, t) { return w.base + w.amp * (.72 * Math.sin(t * w.w1) + .28 * Math.sin(t * w.w2 + 1.3)); }
export const carriesLight = w => w.type === 'torch' || w.type === 'soldier';
export const lightZ = (w,t) => w.type === 'soldier' ? w.z + w.travel * Math.sin(t * w.rate + w.phaseOffset) : w.z;
export function inBeam(w, t, x, z) {
  const dx = x - w.x, dz = z - lightZ(w,t), d = Math.hypot(dx, dz);
  if (d > w.range) return false;
  let da = Math.atan2(dz, dx) - torchAngle(w, t);
  da = Math.atan2(Math.sin(da), Math.cos(da));
  return Math.abs(da) <= w.half;
}

// ---------- 状态 ----------
const between = (r, rng) => r[0] + (r[1] - r[0]) * rng();

export function create(levelIndex, rng = Math.random) {
  const lv = LEVELS[levelIndex], route = makeRoute(lv.route);
  return {
    lv, li: levelIndex, route, status: 'ready', t: 0, beamTime: 0, s: 0, v: 0, moving: false, hiddenFor: 0,
    watchers: lv.watchers.map((w, i) => { const left = between(w.sleep || [3, 3], rng) * (i ? 1.35 : .8); return { ...w, phase: 'sleep', left, total: left, age: 0, exposure: 0, near: false, peeks: 0 }; }),
    trainU: lv.train ? lv.train.start : 0, bumpCd: 0, stampCount: 0, stampTime: 0,
    catMeter: 0, catCd: 0, catSwipe: 0,
    cookies: (lv.cookies || []).map(() => false), bonus: 0,
    creakCd: 0, inCreak: false, stumble: 0, caughtBy: -1,
  };
}

export function start(s) { if (s.status === 'ready') s.status = 'playing'; }
export const timeLeft = s => Math.max(0, s.lv.time + s.bonus - s.t);
export function sleepDepth(w) { return w.phase !== 'sleep' ? 'awake' : (w.age < (w.deep ?? .6) * w.total ? 'deep' : 'light'); }

// 把某个看守叫醒（进入短预警）
function rouse(s, events, why) {
  let any = false;
  for (const w of s.watchers) {
    if (carriesLight(w)) continue;
    if (w.phase === 'sleep') { w.phase = 'warn'; w.left = SHORT_WARN; w.age = 0; any = true; }
    else if (w.phase === 'warn') w.left = Math.min(w.left, SHORT_WARN);
  }
  if (any) events.push({ e: 'rouse', why });
}

function observe(s, w, i, visible, dt, ev) {
  if (!visible) {
    if (carriesLight(w) && !w.near && w.exposure > .06) ev.push({ e: 'close', i });
    w.exposure = 0;
    w.near = false;
    return;
  }
  if (s.moving) {
    w.exposure += dt;
    if (w.exposure >= GRACE) caught(s, ev, i);
    return;
  }
  if (s.hiddenFor <= HIDE_SETTLE) return;
  if (!w.near && w.exposure > .06) {
    ev.push({ e: 'close', i });
    w.near = true;
  }
  const recoveryTime = Math.min(dt, s.hiddenFor - HIDE_SETTLE);
  w.exposure = Math.max(0, w.exposure - recoveryTime * RECOVERY_RATE);
}

export function advance(s, dt, held, rng = Math.random) {
  const ev = [];
  if (s.status !== 'playing') return ev;
  s.t += dt;
  const previousClock = secondsActive(s.lv.clock, s.beamTime);
  const previousSteam = secondsActive(s.lv.steam, s.beamTime);
  s.beamTime += dt;
  const lv = s.lv;
  const clock = secondsActive(lv.clock, s.beamTime);
  if (!previousClock && clock) ev.push({e:'chime'});
  if (!previousSteam && secondsActive(lv.steam, s.beamTime)) ev.push({e:'steam'});
  // 走路：按住就走，起步有一点点加速；松手立刻变回树
  const vmax = lv.speed * (s.stumble > 0 ? .25 : 1);
  if (held) s.v = Math.min(vmax, s.v + vmax * dt * 7 + (s.v < vmax * .45 ? vmax * .45 : 0));
  else s.v = 0;
  s.moving = held && s.v > .01;
  s.hiddenFor = s.moving ? 0 : s.hiddenFor + dt;
  const stop = lv.stamps?.[s.stampCount] ?? 1;
  s.s = Math.min(stop * s.route.L, s.s + s.v * dt);
  if (atPost(s)) {
    s.stampTime = held ? 0 : s.stampTime + dt;
    if (s.stampTime >= STAMP_SECONDS) {
      s.stampTime = 0; s.stampCount++; ev.push({e:'stamp'});
    }
  }
  s.stumble = Math.max(0, s.stumble - dt);
  const p = s.route.at(s.s), frac = s.s / s.route.L;
  const covered = inSteam(s,p);

  // 看守
  s.watchers.forEach((w, i) => {
    if (carriesLight(w)) {
      observe(s, w, i, !covered && inBeam(w, s.beamTime, p.x, p.z), dt, ev);
      return;
    }
    w.left -= dt; w.age += dt;
    if (w.left <= 0) {
      w.age = 0;
      if (w.phase === 'sleep') { w.phase = 'warn'; w.left = w.warn; ev.push({ e: 'warn', i }); }
      else if (w.phase === 'warn') { w.phase = 'look'; w.left = between(w.look, rng); w.near = false; ev.push({ e: 'look', i }); }
      else { w.phase = 'sleep'; w.left = w.total = between(w.sleep, rng); w.exposure = 0; w.peeks++; ev.push({ e: 'safe', i }); }
      if (w.phase !== 'sleep') w.total = w.left;
    }
    observe(s, w, i, !covered && !clock && w.phase === 'look', dt, ev);
  });
  if (s.status !== 'playing') return ev;

  // 小火车：站在轨道上被撞、或者走进火车里，都会叮叮响
  if (lv.train) {
    s.trainU = (s.trainU + lv.train.speed * dt / trainPerimeter(lv.train)) % 1;
    s.bumpCd = Math.max(0, s.bumpCd - dt);
    if (!s.bumpCd) for (const c of trainCars(lv.train, s.trainU)) {
      if (Math.hypot(c.x - p.x, c.z - p.z) < .5) { s.bumpCd = 2.2; s.stumble = .45; ev.push({ e: 'bump' }); rouse(s, ev, 'train'); break; }
    }
  }
  // 嘎吱地板：浅睡时踩上去会把人吵醒
  if (lv.creaks) {
    s.creakCd = Math.max(0, s.creakCd - dt);
    const inside = lv.creaks.some(([a, b]) => frac >= a && frac <= b);
    if (inside && s.moving && !s.creakCd) {
      s.creakCd = .55;
      const light = s.watchers.some(w => !carriesLight(w) && (w.phase === 'warn' || sleepDepth(w) === 'light'));
      ev.push({ e: 'creak', loud: light });
      if (light) rouse(s, ev, 'creak');
    }
    s.inCreak = inside;
  }
  // 小猫：在它旁边站太久，它会扑你身上的铃铛
  if (lv.cat) {
    s.catCd = Math.max(0, s.catCd - dt); s.catSwipe = Math.max(0, s.catSwipe - dt);
    const near = Math.hypot(lv.cat.x - p.x, lv.cat.z - p.z) < lv.cat.r;
    if (near && !s.moving && !s.catCd) s.catMeter += dt;
    else s.catMeter = Math.max(0, s.catMeter - dt * 1.6);
    if (s.catMeter >= lv.cat.fill) { s.catMeter = 0; s.catCd = 2.5; s.catSwipe = .7; ev.push({ e: 'cat' }); rouse(s, ev, 'cat'); }
  }
  // 饼干：路过就吃，+1 秒
  (lv.cookies || []).forEach((c, i) => { if (!s.cookies[i] && frac >= c) { s.cookies[i] = true; s.bonus += 1; ev.push({ e: 'cookie', i }); } });

  if (s.s >= s.route.L) { s.status = 'won'; ev.push({ e: 'won' }); }
  else if (timeLeft(s) <= 0) { s.status = 'dawn'; ev.push({ e: 'dawn' }); }
  return ev;
}

function caught(s, ev, i) { if (s.status !== 'playing') return; s.status = 'caught'; s.caughtBy = i; ev.push({ e: 'caught', i }); }

export function stars(s) {
  if (s.status !== 'won') return 0;
  const left = timeLeft(s), [a, b] = s.lv.par;
  return left >= a ? 3 : left >= b ? 2 : 1;
}

// ---------- 存档 ----------
const KEY = 'walking-tree-3d-15-v1';
export function loadSave() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('walking-tree-3d-v1'));
    if (d && Array.isArray(d.stars)) {
      return { ...d, stars: LEVELS.map((_,i) => Math.max(0, Math.min(3, Math.trunc(Number(d.stars[i])) || 0))) };
    }
  } catch {}
  return { stars: LEVELS.map(() => 0), muted: false, seenHint: false };
}
export function writeSave(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }
export const unlocked = (save, i) => i === 0 || save.stars[i - 1] > 0;
