// 样张一：盘山下坡道。车自己往下冲，越来越快；发卡弯按住甩尾过弯，松手回正。
// 过弯不甩会被甩向外侧撞拐杖糖护栏；直道乱甩会蹭到内侧雪墙。
import {T, TAU, clamp, mix, rng, mat, model, group, box, rod, sphere, cylinder, halo, groundGlow, pine, cottage, lamp, present, lightString,
  plowTruck, createSnowField, createParticles, makeFlakes, createWorld, holdInput} from './kit.mjs';

const $ = id => document.getElementById(id);
const HALF = 4.0, CAR = .95, LIM = HALF - CAR - .05, SLOPE = .42;

// —— 山路中线：四段横向长直道 + 三个发卡弯，一路往 +z 下山 ——
const CTRL = [[-24, -12], [-20, -6], [-12, -1], [0, 0], [11, 0], [16.5, 3], [17.5, 8], [16.5, 13], [11, 16], [0, 16], [-11, 16], [-16.5, 19], [-17.5, 24], [-16.5, 29], [-11, 32], [0, 32], [11, 32], [16.5, 35], [17.5, 40], [16.5, 45], [11, 48], [0, 48], [-12, 48.5], [-20, 51], [-24, 56]];
const cat = (a, b, c, d, t) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const path = [];
{
  const P = [CTRL[0], ...CTRL, CTRL.at(-1)];
  let s = 0, prev = null;
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, x = cat(P[i - 1][0], P[i][0], P[i + 1][0], P[i + 2][0], t), z = cat(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1], t);
    if (prev) s += Math.hypot(x - prev.x, z - prev.z);
    prev = {x, z, s}; path.push(prev);
  }
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 2)], b = path[Math.min(path.length - 1, i + 2)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    Object.assign(path[i], {tx: (b.x - a.x) / L, tz: (b.z - a.z) / L});
    path[i].yaw = Math.atan2(path[i].tx, path[i].tz);
  }
  for (let i = 0; i < path.length; i++) {
    const a = path[Math.max(0, i - 3)], b = path[Math.min(path.length - 1, i + 3)];
    let d = b.yaw - a.yaw; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    path[i].k = d / Math.max(.01, b.s - a.s);
    path[i].y = -SLOPE * path[i].z;
  }
}
const LENGTH = path.at(-1).s, FINISH = LENGTH - 6;
function at(s) {
  s = clamp(s, 0, LENGTH);
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].s <= s) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], t = (s - a.s) / Math.max(1e-6, b.s - a.s);
  const tx = mix(a.tx, b.tx, t), tz = mix(a.tz, b.tz, t), L = Math.hypot(tx, tz);
  return {x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), y: mix(a.y, b.y, t), tx: tx / L, tz: tz / L, nx: tz / L, nz: -tx / L, k: mix(a.k, b.k, t), yaw: Math.atan2(tx, tz)};
}
function nearest(x, z) {
  let best = 1e9, bi = 0;
  for (let i = 0; i < path.length; i += 2) { const p = path[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
  for (let i = Math.max(0, bi - 2); i <= Math.min(path.length - 1, bi + 2); i++) { const p = path[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; bi = i; } }
  const p = path[bi], side = (x - p.x) * p.tz - (z - p.z) * p.tx;
  return {p, d: Math.sqrt(best), side};
}
const natural = (x, z) => -SLOPE * z + Math.sin(x * .21) * .6 + Math.cos(z * .17 + x * .05) * .5;
function baseHeight(x, z) {
  const {p, d} = nearest(x, z), nat = natural(x, z);
  if (d <= HALF + .4) return p.y;
  const t = clamp((d - HALF - .4) / 3.2);
  const e = t * t * (3 - 2 * t);
  return mix(p.y, nat, e) + (nat > p.y ? e * .8 : 0);
}
function groundColor(x, z) {
  const {p, d} = nearest(x, z);
  if (d <= HALF + .15) {
    return d > HALF - .45 ? 0x9cb0c8 : 0x5d6f88;
  }
  return d < HALF + 1 ? 0x5a6b80 : 0x6c7f96;
}

// —— 世界 ——
const world = createWorld($('view'), {bg: 0x0b1733, fog: [26, 62]});
const {scene, camera} = world;
const field = createSnowField(scene, {x0: -30, z0: -18, w: 60, d: 80, cell: .32, texel: .2, maxSnow: 1.25, base: baseHeight, ground: groundColor});
const roadMask = new Uint8Array(field.tw * field.td);
field.fill((x, z) => {
  const {d, p} = nearest(x, z);
  if (d <= HALF) return (.36 + .06 * Math.sin(x * .7) * Math.cos(z * .9)) * (p.s < 4 ? 0 : 1);
  return .55 + .1 * Math.sin(x * .9 + z * .4);
}, (x, z) => nearest(x, z).d <= HALF);

// 拐杖糖护栏（外侧是下坡的那一边）
const decor = group(scene), outerSide = [];
const R = rng(7);
for (let s = 2; s < LENGTH - 2; s += 2.2) {
  const p = at(s), l = natural(p.x + p.nx * (HALF + 3), p.z + p.nz * (HALF + 3)), r = natural(p.x - p.nx * (HALF + 3), p.z - p.nz * (HALF + 3));
  const side = l < r ? 1 : -1; outerSide.push({s, side});
  if (Math.abs(l - r) < 1.2) continue;
  const x = p.x + p.nx * (HALF + .45) * side, z = p.z + p.nz * (HALF + .45) * side;
  const post = group(decor, x, p.y, z);
  for (let i = 0; i < 4; i++) model(post, cylinder, mat(i % 2 ? 0xffffff : 0xd8283a, .45), 0, .18 + i * .2, 0, .1, .2, .1);
  const q = at(s + 2.2), x2 = q.x + q.nx * (HALF + .45) * side, z2 = q.z + q.nz * (HALF + .45) * side;
  rod(decor, mat(0xd8283a, .45), [x, p.y + .62, z], [x2, q.y + .62, z2], .07);
  rod(decor, mat(0xffffff, .45), [x, p.y + .36, z], [x2, q.y + .36, z2], .05);
}
const outerAt = s => (outerSide.find(o => o.s >= s) || outerSide.at(-1)).side;
// 山坡松树、内侧路灯、弯道彩灯
for (let i = 0; i < 230; i++) {
  const x = -29 + R() * 58, z = -17 + R() * 78, {d} = nearest(x, z);
  if (d < HALF + 2.2) continue;
  pine(decor, x, baseHeight(x, z) + .2, z, 1.6 + R() * 1.6, R() < .12, i);
}
for (let s = 10; s < LENGTH; s += 13) { const p = at(s), side = -outerAt(s); lamp(decor, p.x + p.nx * (HALF + 1.2) * side, p.y, p.z + p.nz * (HALF + 1.2) * side, 2.8); }
for (const s of [LENGTH * .2, LENGTH * .47, LENGTH * .74]) { const p = at(s); lightString(decor, [p.x + p.nx * (HALF + .5), p.y, p.z + p.nz * (HALF + .5)], [p.x - p.nx * (HALF + .5), p.y, p.z - p.nz * (HALF + .5)], 4.2, 1); }
// 起点拱门、终点小镇
function arch(s, color) {
  const p = at(s), g = group(decor, p.x, p.y, p.z); g.rotation.y = p.yaw + Math.PI / 2;
  for (const sd of [-1, 1]) { model(g, cylinder, mat(color, .5), 0, 2, sd * (HALF + .6), .16, 4, .16); halo(g, 0xffd27a, 1.2, 4.1, .6).position.z = sd * (HALF + .6); }
  lightString(g, [0, 0, -(HALF + .6)], [0, 0, HALF + .6], 4, .7);
}
arch(5, 0xd8283a); arch(FINISH, 0xffc94d);
{ const p = at(FINISH + 3); pine(decor, p.x + 6, p.y, p.z + 6, 5.5, true, 2); cottage(decor, p.x - 2, p.y, p.z + 8, 3.2, 2.6, 0xc9564a, Math.PI); cottage(decor, p.x + 3, p.y, p.z - 7, 3, 2.4, 0x3f7d6a, 0); }

// 雪里埋的礼物
const GIFT_S = [LENGTH * .14, LENGTH * .3, LENGTH * .45, LENGTH * .6, LENGTH * .77, LENGTH * .9];
const gifts = GIFT_S.map((s, i) => {
  const p = at(s), off = (i % 2 ? 1 : -1) * 1.6, x = p.x + p.nx * off, z = p.z + p.nz * off;
  const g = present(scene, x, p.y - .8, z, [0xe2474b, 0x3aa58f, 0xf5b840, 0x5b8fe0][i % 4], 0xffffff, .9);
  g.rotation.y = i; return {g, x, z, y: p.y, state: 'buried', t: 0};
});

const truck = plowTruck(scene);
const parts = createParticles(scene, 1100), flakes = makeFlakes(130);

// —— 游戏状态 ——
let st;
function reset() {
  st = {phase: 'ready', s: 0, off: 0, offV: 0, v: 0, drift: 0, slip: 0, time: 0, combo: 0, comboT: 0, grace: 0, best: 0, crashes: 0, found: 0, score: 0, wobble: 0, shake: 0, hitCool: 0};
  $('ready').hidden = false; $('result').hidden = true;
}
const input = holdInput($('stage'), () => { if (st.phase === 'ready') start(); });
function start() { st.phase = 'play'; $('ready').hidden = true; }
$('go').onclick = start;
$('again').onclick = () => location.reload();

const cam = {p: new T.Vector3(-30, 12, -24), look: new T.Vector3()};
function popText(text, x, y, z, bad = false) {
  const v = new T.Vector3(x, y, z).project(camera);
  const el = document.createElement('div'); el.className = 'pop' + (bad ? ' bad' : ''); el.textContent = text;
  el.style.left = (v.x + 1) / 2 * innerWidth + 'px'; el.style.top = (1 - v.y) / 2 * innerHeight + 'px';
  document.body.append(el); setTimeout(() => el.remove(), 1000);
}

function step(dt) {
  const held = st.phase === 'play' && input.held;
  st.drift = mix(st.drift, held ? 1 : 0, 1 - Math.exp(-(held ? 7 : 9) * dt));
  const p = at(st.s);
  if (st.phase === 'play') {
    st.time += dt;
    const ahead = at(st.s + 3 + st.v * .25), curveSign = Math.sign(Math.abs(ahead.k) > .03 ? ahead.k : p.k) || 0;
    const vmax = Math.min(15.5, 8.2 + st.s * .03) + st.combo * .45;
    st.v = mix(st.v, vmax * (1 - st.drift * .07), 1 - Math.exp(-.9 * dt));
    const acc = -st.v * st.v * p.k + st.drift * st.v * st.v * .15 * curveSign - 3 * st.off - 3.4 * st.offV;
    st.offV += acc * dt; st.off += st.offV * dt;
    st.hitCool -= dt;
    if (Math.abs(st.off) > LIM) {
      const outer = Math.sign(st.off) === outerAt(st.s);
      st.off = Math.sign(st.off) * LIM; st.offV = -st.offV * .35;
      if (st.hitCool <= 0) {
        st.hitCool = .6; st.v *= outer ? .38 : .72; st.wobble = outer ? 1 : .5; st.shake = outer ? .55 : .25;
        if (st.combo) popText('连击断了', p.x, p.y + 2, p.z, true);
        st.combo = 0; st.comboT = 0; st.crashes++;
        popText(outer ? '撞护栏！' : '蹭到雪墙', p.x + p.nx * st.off, p.y + 2.5, p.z + p.nz * st.off, true);
        parts.spray(p.x + p.nx * st.off, p.y + .8, p.z + p.nz * st.off, 0, 5, 0, 40, .14, 3, outer ? 0xff6b6b : 0xffffff, .8);
      }
    }
    st.s += st.v * dt;
    if (st.s >= FINISH) finish();
  }
  // 车身：位置 + 甩尾角
  const q = at(st.s), x = q.x + q.nx * st.off, z = q.z + q.nz * st.off;
  const slipAim = st.drift * .62 * (Math.sign(at(st.s + 3).k) || 1) + clamp(st.offV * .06, -.25, .25);
  st.slip = mix(st.slip, slipAim, 1 - Math.exp(-8 * dt));
  st.wobble = Math.max(0, st.wobble - dt * 1.6);
  const yaw = q.yaw + st.slip + Math.sin(st.time * 30) * st.wobble * .25;
  truck.origin.position.set(x, q.y, z); truck.origin.rotation.y = yaw;
  truck.body.rotation.z = -st.slip * .12; truck.body.position.y = Math.abs(Math.sin(st.time * 21)) * .03 * (st.v / 12);
  for (const w of truck.wheels) w.rotation.x += st.v * dt / .38;
  truck.brush.rotation.x += dt * 16;
  truck.beaconGlow.material.opacity = .35 + .3 * Math.sin(st.time * 9);
  // 铲雪：前铲 + 甩尾时车尾刷子
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
  let got = field.plow(x + fx * 1.95, z + fz * 1.95, fx, fz, 2.9, .9);
  if (st.drift > .3) got += field.plow(x - fx * 1.5, z - fz * 1.5, fx, fz, 2.4 + st.drift * 1.4, 1.1);
  if (got > .002) {
    for (const sd of [-1, 1]) {
      field.pile(x + fx * 1.5 + rx * sd * 2.05, z + fz * 1.5 + rz * sd * 2.05, got * .42, .55);
      parts.spray(x + fx * 2 + rx * sd * 1.4, q.y + .6, z + fz * 2 + rz * sd * 1.4, rx * sd * 4 + fx * st.v * .5, 4.5, rz * sd * 4 + fz * st.v * .5, Math.min(9, 2 + got * 40), .11, 1.2);
    }
    if (st.drift > .3) parts.spray(x - fx * 1.6, q.y + .4, z - fz * 1.6, -rx * st.slip * 7, 3.5, -rz * st.slip * 7, Math.min(8, 1 + got * 30), .1, 1.5);
    st.score += got * 40 * (1 + st.combo * .5);
    if (st.phase === 'play' && st.drift > .55) { st.comboT += dt; st.grace = 1; }
  }
  st.grace -= dt;
  if (st.grace < 0 && st.comboT > 0) { st.comboT = Math.max(0, st.comboT - dt * 2); }
  const lv = Math.min(5, Math.floor(st.comboT / 1.1));
  if (lv > st.combo) { st.combo = lv; $('combo').classList.remove('bump'); void $('combo').offsetWidth; $('combo').classList.add('bump'); }
  if (st.comboT === 0) st.combo = 0;
  st.best = Math.max(st.best, st.combo);
  // 礼物：雪铲开后冒出来，车经过就收下
  for (const g of gifts) {
    if (g.state === 'buried' && field.depth(g.x, g.z) < .12) { g.state = 'up'; g.t = 0; }
    if (g.state === 'up') { g.t += dt; g.g.position.y = g.y + Math.min(1, g.t * 3) * .5 + Math.sin(g.t * 6) * .08; g.g.rotation.y += dt * 2;
      if (Math.hypot(g.x - x, g.z - z) < 2.2) { g.state = 'got'; g.g.visible = false; st.found++; st.score += 150; popText('礼物 +150', g.x, g.y + 1.5, g.z); parts.spray(g.x, g.y + .6, g.z, 0, 6, 0, 30, .12, 3, 0xffd36b, 1); } }
  }
  field.update();
  // 镜头：跟在车后上方，速度越快拉得越远
  const tall = world.aspect < 1 ? 1.5 : 1;
  const back = (8 + st.v * .25) * (world.aspect < 1 ? 1.25 : 1), high = (5.2 + st.v * .12) * tall;
  const hy = q.yaw + st.slip * .35;
  cam.p.lerp(new T.Vector3(x - Math.sin(hy) * back, q.y + high, z - Math.cos(hy) * back), 1 - Math.exp(-4 * dt));
  const look = at(st.s + (world.aspect < 1 ? 9 : 6));
  cam.look.lerp(new T.Vector3(look.x, look.y + .5, look.z), 1 - Math.exp(-5 * dt));
  st.shake = Math.max(0, st.shake - dt * 1.4);
  camera.position.copy(cam.p).add(new T.Vector3((Math.random() - .5) * st.shake, (Math.random() - .5) * st.shake, 0));
  camera.fov = 52 + st.v * .9 + st.combo * 1.5; camera.updateProjectionMatrix();
  camera.lookAt(cam.look);
  world.moon.position.set(x - 8, q.y + 18, z - 6); world.moon.target.position.set(x, q.y, z);
  parts.update(dt, flakes, {x, y: q.y, z});
  // HUD
  $('time').textContent = st.time.toFixed(1);
  $('prog').style.width = clamp(st.s / FINISH) * 100 + '%';
  $('combo').hidden = st.combo < 1; $('combo-n').textContent = '×' + (1 + st.combo);
  $('score').textContent = Math.round(st.score);
  $('hold').classList.toggle('on', held);
}
function finish() {
  st.phase = 'over';
  const cleared = field.cleared(), stars = 1 + (st.crashes <= 2 ? 1 : 0) + (st.found >= 5 && st.time < 40 ? 1 : 0);
  $('r-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
  $('r-time').textContent = st.time.toFixed(1) + 's'; $('r-gift').textContent = st.found + '/' + gifts.length;
  $('r-crash').textContent = st.crashes; $('r-combo').textContent = '×' + (1 + st.best);
  $('r-score').textContent = Math.round(st.score);
  setTimeout(() => { $('result').hidden = false; }, 900);
}

reset();
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  step(dt); world.render(); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('qa')) window.__plow = {get st() { return st; }, start, field, at, LENGTH, input};
