// 样张二：圣诞广场自由铲雪。车一直往前开，按住就一直左转、松手直走，45 秒内把广场铲干净。
import {T, TAU, clamp, mix, rng, mat, model, group, box, sphere, cylinder, halo, pine, cottage, lamp, present, lightString,
  plowTruck, createSnowField, createParticles, makeFlakes, createWorld, holdInput} from './kit.mjs';

const $ = id => document.getElementById(id);
const RAD = 14.5, TREE = 2.3, TIME = 45, SPEED = 6.6, TURN = 2.25;
const inPlaza = (x, z) => { const r = Math.hypot(x, z); return r < RAD && r > TREE + .2; };

const world = createWorld($('view'), {bg: 0x0b1733, fog: [34, 80]});
const {scene, camera} = world;
const field = createSnowField(scene, {x0: -24, z0: -24, w: 48, d: 48, cell: .3, texel: .2, maxSnow: 1.1,
  base: (x, z) => { const r = Math.hypot(x, z); return r < RAD + .3 ? 0 : Math.min(1.2, (r - RAD - .3) * .35); },
  ground: (x, z) => {
    const r = Math.hypot(x, z);
    if (r > RAD + .2) return 0x6c7f96;
    // 广场石砖：一圈圈同心花纹
    const ring = Math.floor(r / 1.6), a = Math.floor((Math.atan2(z, x) + Math.PI) / TAU * (8 + ring * 6));
    if (r < TREE + .6) return 0x8a6a55;
    if (Math.abs(r - 7.5) < .25 || Math.abs(r - RAD + .5) < .25) return 0xc9a46a;
    return (ring + a) % 2 ? 0x6d7f99 : 0x7b8ea8;
  }});
field.fill((x, z) => {
  const r = Math.hypot(x, z);
  if (r < TREE + .3) return 0;
  if (r < RAD) return .34 + .06 * Math.sin(x * .8) * Math.cos(z * .7);
  return .6;
}, inPlaza);
// 已铲干净的比例：按格子数算（雪墙不会让进度倒退太多）
const plazaCells = [];
for (let j = 0; j < field.td; j++) for (let i = 0; i < field.tw; i++) { const x = -24 + (i + .5) * .2, z = -24 + (j + .5) * .2; if (inPlaza(x, z)) plazaCells.push(j * field.tw + i); }
const cleanFraction = () => { let n = 0; for (const k of plazaCells) if (field.data[k] < 26) n++; return n / plazaCells.length; };

// —— 布景：中央大圣诞树、一圈路灯和彩灯、广场外的小房子 ——
const decor = group(scene);
pine(decor, 0, 0, 0, 7.5, true, 1);
for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; present(decor, Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9, [0xe2474b, 0x3aa58f, 0xf5b840][i % 3], 0xffffff, .9).rotation.y = a; }
const lamps = [];
for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; lamps.push([Math.cos(a) * (RAD + .9), Math.sin(a) * (RAD + .9)]); lamp(decor, lamps[i][0], 0, lamps[i][1], 3); }
for (let i = 0; i < 10; i++) { const a = lamps[i], b = lamps[(i + 1) % 10]; lightString(decor, [a[0], 0, a[1]], [b[0], 0, b[1]], 3.05, .7); }
const R = rng(5);
for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2, r = RAD + 6; cottage(decor, Math.cos(a) * r, 1.2, Math.sin(a) * r, 3 + R(), 2.5, [0xc9564a, 0x3f7d6a, 0xd99a3e, 0x5a6fb8][i % 4], -a - Math.PI / 2); }
for (let i = 0; i < 26; i++) { const a = R() * TAU, r = RAD + 3 + R() * 9; pine(decor, Math.cos(a) * r, Math.min(1.2, (r - RAD) * .35), Math.sin(a) * r, 1.8 + R() * 1.8, R() < .2, i); }
for (let i = 0; i < 4; i++) { const p = new T.PointLight(0xffc27a, 9, 15, 1.3); const a = i / 4 * TAU + .4; p.position.set(Math.cos(a) * 11, 3.2, Math.sin(a) * 11); scene.add(p); }
{ const p = new T.PointLight(0xffd48a, 13, 13, 1.25); p.position.set(0, 5, 0); scene.add(p); }

// 礼物埋在雪里
const gifts = [[6, 3], [-8, 5], [3, -9], [-5, -6], [10, -4], [-11, -2], [1, 11]].map(([x, z], i) => {
  const g = present(scene, x, -.8, z, [0xe2474b, 0x3aa58f, 0xf5b840, 0x5b8fe0][i % 4], 0xffffff, .9); g.rotation.y = i;
  return {g, x, z, state: 'buried', t: 0};
});

const truck = plowTruck(scene);
const parts = createParticles(scene, 1100), flakes = makeFlakes(120);

let st;
function reset() {
  st = {phase: 'ready', x: 0, z: RAD - 2.5, yaw: Math.PI / 2 + Math.PI, v: 0, drift: 0, slip: 0, time: 0, combo: 0, comboT: 0, idle: 0, best: 0, bumps: 0, found: 0, score: 0, wobble: 0, shake: 0, clean: 0, checkAt: 0, cool: 0};
  $('ready').hidden = false; $('result').hidden = true;
}
const input = holdInput($('stage'), () => { if (st.phase === 'ready') start(); });
function start() { st.phase = 'play'; $('ready').hidden = true; }
$('go').onclick = start; $('again').onclick = () => location.reload();

function popText(text, x, y, z, bad = false) {
  const v = new T.Vector3(x, y, z).project(camera);
  const el = document.createElement('div'); el.className = 'pop' + (bad ? ' bad' : ''); el.textContent = text;
  el.style.left = (v.x + 1) / 2 * innerWidth + 'px'; el.style.top = (1 - v.y) / 2 * innerHeight + 'px';
  document.body.append(el); setTimeout(() => el.remove(), 1000);
}
function bump(nx, nz, label) {
  const dot = Math.sin(st.yaw) * nx + Math.cos(st.yaw) * nz;
  if (dot >= 0) return;
  // 反弹：朝向沿法线镜像
  // 反弹后大致朝广场里面开，免得贴着边一直撞
  const fx = (Math.sin(st.yaw) - 2 * dot * nx) * .45 + nx * .55, fz = (Math.cos(st.yaw) - 2 * dot * nz) * .45 + nz * .55;
  st.yaw = Math.atan2(fx, fz); st.v *= .45; st.wobble = .8; st.shake = .45;
  if (st.cool <= 0) { st.bumps++; st.cool = .5; popText(label, st.x, 2.5, st.z, true); if (st.combo) popText('连击断了', st.x, 3.4, st.z, true); }
  st.combo = 0; st.comboT = 0;
  parts.spray(st.x, .8, st.z, nx * 3, 5, nz * 3, 30, .13, 2.5, 0xffffff, .8);
}

const cam = {p: new T.Vector3(0, 30, 30), look: new T.Vector3()};
function step(dt) {
  const held = st.phase === 'play' && input.held;
  st.drift = mix(st.drift, held ? 1 : 0, 1 - Math.exp(-(held ? 8 : 10) * dt));
  st.cool -= dt;
  if (st.phase === 'play') {
    st.time += dt;
    st.v = mix(st.v, SPEED + st.combo * .35, 1 - Math.exp(-2.2 * dt));
    st.yaw += TURN * st.drift * dt;
    st.x += Math.sin(st.yaw) * st.v * dt; st.z += Math.cos(st.yaw) * st.v * dt;
    const r = Math.hypot(st.x, st.z);
    if (r > RAD - 1.1) { st.x *= (RAD - 1.1) / r; st.z *= (RAD - 1.1) / r; bump(-st.x / r, -st.z / r, '撞到路边！'); }
    if (r < TREE + 1.25) { const k = (TREE + 1.25) / Math.max(.01, r); st.x *= k; st.z *= k; bump(st.x / r, st.z / r, '小心圣诞树！'); }
    if (st.time >= TIME) finish();
  }
  st.slip = mix(st.slip, st.drift * .55, 1 - Math.exp(-7 * dt));
  st.wobble = Math.max(0, st.wobble - dt * 1.8);
  const yaw = st.yaw + st.slip + Math.sin(st.time * 30) * st.wobble * .25, x = st.x, z = st.z;
  truck.origin.position.set(x, 0, z); truck.origin.rotation.y = yaw;
  truck.body.rotation.z = -st.slip * .14;
  for (const w of truck.wheels) w.rotation.x += st.v * dt / .38;
  truck.brush.rotation.x += dt * 16;
  truck.beaconGlow.material.opacity = .35 + .3 * Math.sin(performance.now() / 110);
  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
  let got = 0;
  if (st.phase === 'play') {
    got = field.plow(x + fx * 1.95, z + fz * 1.95, fx, fz, 2.9, .9);
    if (st.drift > .3) got += field.plow(x - fx * 1.5, z - fz * 1.5, fx, fz, 2.4 + st.drift * 1.2, 1.1);
  }
  if (got > .002) {
    for (const sd of [-1, 1]) {
      field.pile(x + fx * 1.5 + rx * sd * 2.05, z + fz * 1.5 + rz * sd * 2.05, got * .2, .5);
      parts.spray(x + fx * 2 + rx * sd * 1.4, .6, z + fz * 2 + rz * sd * 1.4, rx * sd * 4 + fx * st.v * .4, 4.5, rz * sd * 4 + fz * st.v * .4, Math.min(9, 2 + got * 40), .11, 1.2);
    }
    if (st.drift > .3) parts.spray(x - fx * 1.6, .4, z - fz * 1.6, -rx * st.slip * 6, 3.5, -rz * st.slip * 6, Math.min(8, 1 + got * 30), .1, 1.4);
    st.score += got * 60 * (1 + st.combo * .5);
    if (got > .01) { st.comboT += dt; st.idle = 0; }
  } else st.idle += dt;
  if (st.idle > .8) { st.comboT = 0; st.combo = 0; }
  const lv = Math.min(5, Math.floor(st.comboT / 1.4));
  if (lv > st.combo) { st.combo = lv; $('combo').classList.remove('bump'); void $('combo').offsetWidth; $('combo').classList.add('bump'); }
  st.best = Math.max(st.best, st.combo);
  for (const g of gifts) {
    if (g.state === 'buried' && field.depth(g.x, g.z) < .1) { g.state = 'up'; g.t = 0; }
    if (g.state === 'up') { g.t += dt; g.g.position.y = Math.min(1, g.t * 3) * .5 + Math.sin(g.t * 6) * .08; g.g.rotation.y += dt * 2;
      if (Math.hypot(g.x - x, g.z - z) < 2.2) { g.state = 'got'; g.g.visible = false; st.found++; st.score += 150; popText('礼物 +150', g.x, 1.5, g.z); parts.spray(g.x, .6, g.z, 0, 6, 0, 30, .12, 3, 0xffd36b, 1); } }
  }
  field.update();
  st.checkAt -= dt;
  if (st.checkAt <= 0) { st.clean = cleanFraction(); st.checkAt = .25; if (st.phase === 'play' && st.clean >= .97) finish(); }
  // 镜头：从斜上方看整个广场，稍微跟着车
  const fit = RAD + 2.5, aspect = world.aspect, vfov = 46 * Math.PI / 180;
  const need = Math.max(fit / Math.tan(vfov / 2), fit / (Math.tan(vfov / 2) * aspect)) * (aspect < 1 ? .74 : .84);
  scene.fog.near = need * .9; scene.fog.far = need * 2.2;
  const target = new T.Vector3(x * .25, 0, z * .25 + 1.2);
  cam.look.lerp(target, 1 - Math.exp(-3 * dt));
  cam.p.lerp(new T.Vector3(cam.look.x, need * .82, cam.look.z + need * .58), 1 - Math.exp(-3 * dt));
  st.shake = Math.max(0, st.shake - dt * 1.4);
  camera.fov = 46; camera.updateProjectionMatrix();
  camera.position.copy(cam.p).add(new T.Vector3((Math.random() - .5) * st.shake, 0, (Math.random() - .5) * st.shake));
  camera.lookAt(cam.look);
  world.moon.position.set(-10, 24, -8); world.moon.target.position.set(0, 0, 0);
  parts.update(dt, flakes, {x: cam.look.x, y: 0, z: cam.look.z});
  const left = Math.max(0, TIME - st.time);
  $('time').textContent = Math.ceil(left); $('time').parentElement.classList.toggle('hot', left <= 8 && st.phase === 'play');
  $('prog').style.width = st.clean * 100 + '%'; $('pct').textContent = Math.floor(st.clean * 100) + '%';
  $('combo').hidden = st.combo < 1; $('combo-n').textContent = '×' + (1 + st.combo);
  $('score').textContent = Math.round(st.score);
  $('hold').classList.toggle('on', held);
}
function finish() {
  if (st.phase !== 'play') return;
  st.phase = 'over'; st.clean = cleanFraction();
  const stars = (st.clean >= .7) + (st.clean >= .85) + (st.clean >= .95);
  $('r-stars').innerHTML = [0, 1, 2].map(i => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('');
  $('r-title').textContent = st.clean >= .95 ? '广场亮晶晶！' : st.clean >= .7 ? '扫得不错！' : '还有好多雪…';
  $('r-pct').textContent = Math.floor(st.clean * 100) + '%'; $('r-gift').textContent = st.found + '/' + gifts.length;
  $('r-bump').textContent = st.bumps; $('r-combo').textContent = '×' + (1 + st.best); $('r-score').textContent = Math.round(st.score);
  setTimeout(() => { $('result').hidden = false; }, 700);
}
reset();
let last = performance.now();
function frame(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt); world.render(); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('qa')) window.__plow = {get st() { return st; }, start, field, input};
