// main.js —— 洗头小馆：挤洗发水 → 抓揉出泡沫 → 花洒冲干净 → 吹风机吹干。没有分数，洗好了可以再洗一次。
import * as THREE from 'three';
import { makeRenderer, makeLights, makeHead } from './scene.js';
import { Hair, HEAD, SEGS, ellipsoidNormal, bowlZ } from './hair.js';
import { Foam, Shampoo, Water } from './foam.js';
import { makeBottle, makeFingers, makeShower, makeDryer, makeComb, makeSpray } from './tools.js';
import { WashAudio } from './audio.js';
import { toonify } from './toon.js';
import { STYLES, COLORS, makeMask } from './hair.js';
import { SKINS, DEFAULT_PROFILE, avatarSVG, grayOf, recedeOf } from './avatar.js';

const V3 = THREE.Vector3;
const $ = s => document.querySelector(s);
const DEV = new URLSearchParams(location.search).has('dev');
const SAVE_KEY = DEV ? 'hair-wash-dev-v1' : 'hair-wash-v1';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } }
const save = Object.assign({ muted: false, washes: 0, hints: {}, profile: null, album: [], photos: 0 }, loadSave());
const profile = Object.assign({}, DEFAULT_PROFILE, save.profile || {});
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* */ } }

const audio = new WashAudio(); audio.muted = !!save.muted;
const buzz = ms => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch { /* */ } };

const canvas = $('#stage');
const { renderer, scene, camera } = makeRenderer(canvas);
makeLights(scene);
const env = makeHead(scene);
let hair = null;
const foam = new Foam(scene), shampoo = new Shampoo(scene), water = new Water(scene);
let soap = null;          // 每根引导发上的洗发水量

const tools = { shampoo: makeBottle(), fingers: makeFingers(), shower: makeShower(), dryer: makeDryer(), comb: makeComb(), spray: makeSpray() };
for (const t of Object.values(tools)) { toonify(t, 0x4a2a1e, 0.07); t.visible = false; scene.add(t); }
let toolName = 'shampoo';
const HINTS = {
  shampoo: '点一下头发，挤一坨洗发水',
  fingers: '按住在头上抓一抓、揉一揉，会起泡',
  shower: '按住冲水，把泡沫冲进盆里',
  dryer: '按住吹一吹，头发会飘起来慢慢变干',
  dryerStyle: '按哪儿就往外吹，拖动能改风向；按得越久风越大',
  comb: '按住拖动梳头：往哪边拖，头发就往哪边梳顺',
  spray: '按住喷一喷，把造型定住',
};

// —— 镜头 ——
const cam = { yaw: 0, pitch: 0.28, zoom: 1, yawT: 0, pitchT: 0.28, zoomT: 1, base: 70, tgt: new V3(0, -7.5, -2), look: new V3(0, -7.5, -2) };
const nearAngle = (from, to) => from + ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  foam.setScale(renderer, camera);
  const tH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  cam.base = Math.max(34 / (2 * tH), 22 / (2 * tH * camera.aspect));
}
addEventListener('resize', resize);
function placeCamera(dt) {
  const k = 1 - Math.exp(-dt * 5);
  cam.yaw = lerp(cam.yaw, cam.yawT, k); cam.pitch = lerp(cam.pitch, cam.pitchT, k); cam.zoom = lerp(cam.zoom, cam.zoomT, k);
  // 打造形象时，头往上挪、远一点，避开下面的面板
  cam.lift = lerp(cam.lift || 0, started ? 0 : 1, k);
  // 越往侧面/正面转，镜头越对准整颗头（而不是盆里的头发），并让头顶朝上、脸是正的
  const side = THREE.MathUtils.smoothstep(cam.pitch, 0.35, 1.05);
  const d = cam.base * cam.zoom * (1 + cam.lift * 0.22) * (1 - side * 0.3);
  const tx = cam.tgt.x, ty = lerp(cam.tgt.y - cam.lift * 9, 0.5, side), tz = lerp(cam.tgt.z, styling ? 0.8 : -1.5, side);
  camera.position.set(tx + Math.sin(cam.yaw) * Math.sin(cam.pitch) * d, ty - Math.cos(cam.yaw) * Math.sin(cam.pitch) * d, tz + Math.cos(cam.pitch) * d);
  const upTop = new V3(-Math.sin(cam.yaw), Math.cos(cam.yaw), 0);
  camera.up.copy(upTop.lerp(new V3(0, 0, 1), side).normalize()); camera.lookAt(tx, ty, tz);
  cam.look.set(tx, ty, tz);
}

// —— 点到哪里：头（略微鼓起的椭球）或者盆里的头发 ——
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function surfaceHit(sx, sy) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((sx - r.left) / r.width) * 2 - 1, -((sy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const pad = 0.9, A = HEAD.a + pad, B = HEAD.b + pad, C = HEAD.c + pad;
  const ox = o.x / A, oy = o.y / B, oz = o.z / C, dx = d.x / A, dy = d.y / B, dz = d.z / C;
  const qa = dx * dx + dy * dy + dz * dz, qb = 2 * (ox * dx + oy * dy + oz * dz), qc = ox * ox + oy * oy + oz * oz - 1;
  const disc = qb * qb - 4 * qa * qc;
  if (disc > 0) {
    const t = (-qb - Math.sqrt(disc)) / (2 * qa);
    if (t > 0) { const p = o.clone().addScaledVector(d, t); return { p, n: ellipsoidNormal(p), zone: 'head' }; }
  }
  if (styling) {
    const nrm = camera.position.clone().sub(cam.look).normalize();
    const den = d.dot(nrm); if (Math.abs(den) < 1e-4) return null;
    const t = cam.look.clone().sub(o).dot(nrm) / den;
    return t > 0 ? { p: o.clone().addScaledVector(d, t), n: nrm, zone: 'air' } : null;
  }
  // 盆里：沿射线往下找到盆面（加一层头发厚度）
  let t0 = 0, t1 = 400;
  const f = t => { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; return z - (bowlZ(x, y) + 0.6); };
  if (f(t1) > 0) return null;
  for (let i = 0; i < 40; i++) { const m = (t0 + t1) / 2; if (f(m) > 0) t0 = m; else t1 = m; }
  const p = o.clone().addScaledVector(d, t1);
  return { p, n: new V3(0, 0.25, 1).normalize(), zone: 'bowl' };
}
// 水滴落到哪：头顶（椭球）或者盆面
const surfZ = (x, y) => {
  const u = x / (HEAD.a + 0.5), v = y / (HEAD.b + 0.5), r2 = u * u + v * v;
  const hz = r2 < 1 ? (HEAD.c + 0.5) * Math.sqrt(1 - r2) : -99;
  return Math.max(hz, bowlZ(x, y) + 0.4);
};

// —— 指针 ——
const pointers = new Map();
let contact = null, hover = null, gesture = null, lookMode = false;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!started) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size >= 2 || e.button === 2 || lookMode) {
    endContact();
    const pts = [...pointers.values()];
    gesture = { cx: avg(pts, 'x'), cy: avg(pts, 'y'), dist: spread(pts), yaw: cam.yawT, pitch: cam.pitchT, zoom: cam.zoomT };
    return;
  }
  if (gesture) return;
  contact = { id: e.pointerId, sx: e.clientX, sy: e.clientY, touch: e.pointerType !== 'mouse', t0: performance.now() };
  onContactStart();
});
canvas.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (gesture) {
    const pts = [...pointers.values()]; if (!pts.length) return;
    cam.yawT = gesture.yaw - (avg(pts, 'x') - gesture.cx) * 0.008;
    cam.pitchT = clamp(gesture.pitch - (avg(pts, 'y') - gesture.cy) * 0.005, 0.05, 1.45);
    if (pts.length >= 2 && gesture.dist > 10) cam.zoomT = clamp(gesture.zoom * gesture.dist / spread(pts), 0.5, styling ? 1.8 : 1.3);
    return;
  }
  if (contact && contact.id === e.pointerId) { contact.sx = e.clientX; contact.sy = e.clientY; }
  else if (e.pointerType === 'mouse' && !contact) hover = { sx: e.clientX, sy: e.clientY };
});
const endPtr = e => { pointers.delete(e.pointerId); if (gesture && pointers.size === 0) gesture = null; if (contact && contact.id === e.pointerId) endContact(); };
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.zoomT = clamp(cam.zoomT * Math.exp(e.deltaY * 0.0012), 0.5, styling ? 1.8 : 1.3); }, { passive: false });
function avg(pts, k) { return pts.reduce((s, p) => s + p[k], 0) / pts.length; }
function spread(pts) { return pts.length < 2 ? 0 : Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y); }

// —— 工具 ——
const tip = { p: new V3(), n: new V3(0, 0, 1), prev: new V3(), speed: 0, vel: new V3(), has: false, zone: '' };
let grainT = 0, squishT = 0, foamAcc = 0, popAcc = 0, basinWater = 0, steamAcc = 0, wetAtRinse = 0, handSoap = 0, rinsePeak = 1, dryTime = 0;
function onContactStart() {
  audio.init();
  hideHint();
  tip.has = false;
  if (toolName === 'shampoo') {
    const h = contactHit();
    if (h) {
      const t = tools.shampoo;
      shampoo.drop(t.position.clone(), h.p.clone().addScaledVector(h.n, 0.15), h.n);
      audio.pump(); buzz(15);
      t.userData.body.scale.set(0.86, 1, 0.86);
      step.shampoo = true; refreshSteps();
    }
  }
}
function endContact() {
  if (!contact) return;
  contact = null;
  audio.allOff();
  if (hair) hair.wind = null;
  blowT = 0; $('#power').classList.remove('show'); windInit = false;
}
function contactHit() { const pt = contact || hover; if (!pt) return null; return surfaceHit(pt.sx, pt.sy - (contact && contact.touch ? 26 : 0)); }
function setTool(name) {
  if (!tools[name]) return;
  if (contact) endContact();
  toolName = name;
  for (const t of Object.values(tools)) t.visible = false;
  document.querySelectorAll('.tool').forEach(b => b.classList.toggle('on', b.dataset.tool === name));
  audio.init(); audio.click();
  showHint(name === 'dryer' && styling ? 'dryerStyle' : name);
}
document.querySelectorAll('.tool').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));

// 引导发里离 p 近的
function guidesNear(p, r, fn) {
  const P = hair.pos, r2 = r * r;
  for (let g = 0; g < hair.G; g++) {
    for (const k of [2, 6, 10]) {
      const i = (g * SEGS + k) * 3, dx = P[i] - p.x, dy = P[i + 1] - p.y, dz = P[i + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r2) { fn(g, Math.sqrt(d2) / r); break; }
    }
  }
}

function stepTool(dt, now) {
  const t = tools[toolName];
  const pointer = contact || hover;
  const h = pointer && !gesture ? contactHit() : null;
  const right = new V3().setFromMatrixColumn(camera.matrixWorld, 0), up = new V3().setFromMatrixColumn(camera.matrixWorld, 1);
  const toCam = camera.position.clone().sub(cam.look).normalize();
  let target = null, q = new THREE.Quaternion();
  if (h) {
    tip.p.copy(h.p); tip.n.copy(h.n); tip.zone = h.zone;
    if (!tip.has) { tip.prev.copy(h.p); tip.has = true; }
    const v = h.p.clone().sub(tip.prev).divideScalar(Math.max(dt, 1e-3));
    tip.vel.lerp(v, 0.3); tip.speed = tip.vel.length();
    tip.prev.copy(h.p);
    audio.setPan(h.p.x / 8);
  } else tip.speed *= 0.8;
  if (toolName === 'shampoo') {
    target = h ? h.p.clone().addScaledVector(toCam, 5.5).addScaledVector(up, 0.5) : null;
    q.setFromUnitVectors(new V3(0, 1, 0), toCam.clone().multiplyScalar(0.6).addScaledVector(up, 0.8).normalize());
    t.userData.body.scale.lerp(new V3(1, 1, 1), 0.12);
  } else if (toolName === 'fingers') {
    target = h ? h.p.clone().addScaledVector(h.n, contact ? -0.05 : 0.9) : null;
    const yAxis = (h ? h.n.clone() : toCam.clone()).multiplyScalar(0.55).addScaledVector(toCam, 0.6).addScaledVector(up, 0.35).normalize();
    const xAxis = right.clone().addScaledVector(yAxis, -right.dot(yAxis)).normalize();
    q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, new V3().crossVectors(xAxis, yAxis)));
    // 手指交替地抓
    t.userData.fingers.forEach((f, i) => { f.position.y = Math.abs(f.position.x) * 0.18 + (contact ? Math.max(0, Math.sin(now * 11 + i * 1.7)) * 0.35 : 0); });
  } else if (toolName === 'shower') {
    target = h ? h.p.clone().addScaledVector(new V3(0, -0.15, 1).normalize(), 7.5).addScaledVector(toCam, 1.5) : null;
    q.setFromUnitVectors(new V3(0, 1, 0), toCam.clone().multiplyScalar(0.3).addScaledVector(up, 0.2).add(new V3(0, 0, 1)).normalize());
  } else if (toolName === 'dryer' && styling) {
    // 吹造型的风向（在画面平面里）：
    //  · 刚按下：从头的中心朝手指往外吹 —— 按头顶往上吹，按两边往两边吹，按下面往下吹
    //  · 拖动：风转向拖的方向，停下后保持最后的方向
    const flat = v => v.addScaledVector(toCam, -v.dot(toCam));
    if (h && (!windInit || !contact)) {
      const radial = flat(h.p.clone().sub(cam.look));
      if (radial.lengthSq() < 0.5) radial.copy(up);
      windGoal.copy(radial.normalize());
      if (contact) { windAim.copy(windGoal); windInit = true; }
    }
    if (contact && tip.speed > 2.5) {
      const dd = flat(tip.vel.clone()); if (dd.lengthSq() > 1e-4) windGoal.lerp(dd.normalize(), 1 - Math.exp(-dt * 6 * Math.min(1, tip.speed / 10))).normalize();
    }
    windAim.lerp(windGoal, 1 - Math.exp(-dt * 6)).normalize();   // 风向慢慢转过去，手抖不会乱
    windDir.copy(windAim).addScaledVector(toCam, -0.3).normalize();   // 再稍微往头里吹一点
    // 吹风机摆在风的上游、靠近镜头一点；风从吹风机吹向手指
    target = h ? h.p.clone().addScaledVector(windDir, -8).addScaledVector(toCam, 2) : null;
    if (h) q.setFromUnitVectors(new V3(0, -1, 0), windDir);
    else q.setFromUnitVectors(new V3(0, 1, 0), toCam);
  } else if (toolName === 'dryer') {
    target = h ? h.p.clone().addScaledVector(toCam, 9).addScaledVector(up, 2.5) : null;
    if (h) q.setFromUnitVectors(new V3(0, -1, 0), h.p.clone().sub(target).normalize());
    else q.setFromUnitVectors(new V3(0, 1, 0), toCam);
  } else if (toolName === 'comb') {
    target = h ? h.p.clone().addScaledVector(h.n, contact ? 0.2 : 1.2) : null;
    const yAxis = (h ? h.n.clone() : toCam.clone()).multiplyScalar(0.6).addScaledVector(toCam, 0.5).normalize();
    let xAxis = right.clone();
    if (tip.speed > 1) { const dd = tip.vel.clone().normalize(); xAxis = new V3().crossVectors(yAxis, dd); if (xAxis.lengthSq() < 1e-4) xAxis = right.clone(); }
    xAxis.addScaledVector(yAxis, -xAxis.dot(yAxis)).normalize();
    q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, new V3().crossVectors(xAxis, yAxis)));
  } else if (toolName === 'spray') {
    target = h ? h.p.clone().addScaledVector(toCam, 7).addScaledVector(up, 2) : null;
    if (h) q.setFromUnitVectors(new V3(0, -1, 0), h.p.clone().sub(target).normalize());
    else q.setFromUnitVectors(new V3(0, 1, 0), toCam);
  }
  if (!target) {
    // 休息位：画面右下方
    target = cam.look.clone().addScaledVector(right, 9).addScaledVector(up, -6 + Math.sin(now * 1.3) * 0.2).addScaledVector(toCam, 8);
  }
  t.visible = started && !lookMode && !photoOpen;
  const k = 1 - Math.exp(-dt * (contact ? 30 : 12));
  if (!t.userData.placed) { t.position.copy(target); t.quaternion.copy(q); t.userData.placed = true; }
  t.position.lerp(target, k); t.quaternion.slerp(q, k);

  if (!contact || !h || !hair) return;
  const sp = tip.speed;
  if (toolName === 'fingers') {
    // 拨动头发：顺着手的方向拖 + 往头皮压
    const dir = tip.vel.clone(); const l = dir.length(); if (l > 0.01) dir.divideScalar(l);
    hair.force(tip.p, 2.4, dir, 330 * Math.min(1, sp / 6));
    hair.force(tip.p, 2.4, h.n.clone().negate(), 420);
    // 洗发水 → 头发上的"肥皂"
    const used = shampoo.use(tip.p, 3.2, dt * 0.55);
    handSoap = Math.min(1.5, handSoap + used * 3);
    let localSoap = 0, cnt = 0, wetSum = 0;
    guidesNear(tip.p, 3.4, (g, d) => {
      // 手上的洗发水抹到头发上，头发上的也会沾回手上
      soap[g] = Math.min(1.2, soap[g] + (used * 2.5 + handSoap * dt * 1.2) * (1 - d));
      handSoap = Math.min(1.5, handSoap + soap[g] * dt * 0.02);
      localSoap += soap[g]; wetSum += hair.wet[g]; cnt++;
    });
    if (cnt) { localSoap /= cnt; wetSum /= cnt; }
    handSoap = Math.max(0, handSoap - dt * 0.03);
    localSoap = Math.max(localSoap, Math.min(1, handSoap));
    // 有洗发水就起泡：揉得越快越多，湿头发更容易起泡
    if (localSoap > 0.04) {
      if (sp > 0.3) guidesNear(tip.p, 4.6, (g, d) => { hair.grease[g] = Math.max(0, hair.grease[g] - dt * 0.75 * Math.min(1, soap[g] * 2 + 0.4) * (1 - d * 0.5)); });
      // 泡沫会自己往整头头发里渗：揉着揉着全头慢慢都干净
      if (foam.count > 120 && sp > 0.5) { const k = dt * 0.058 * Math.min(1, foam.count / 500); for (let g = 0; g < hair.G; g++) if (soap[g] > 0.01 || hair.grease[g] > 0.3) hair.grease[g] = Math.max(0, hair.grease[g] - k); }
      foamAcc += dt * (40 + Math.min(sp, 14) * 12) * Math.min(1, localSoap * 1.5) * (0.6 + wetSum * 0.8);
      const n = Math.floor(foamAcc); foamAcc -= n;
      if (n) foam.add(tip.p.clone().addScaledVector(h.n, 0.1), h.n, n, 1.7);
      guidesNear(tip.p, 3.0, g => { soap[g] = Math.max(0, soap[g] - dt * 0.006); });
    }
    const suds = foam.squish(tip.p, 2.4);
    const sudsK = clamp(suds / 60, 0, 1);
    audio.loop('suds', (0.15 + clamp(sp / 10, 0, 0.8)) * sudsK * 0.9, 0.05, 600 + sp * 25);
    audio.loop('scratch', (0.12 + clamp(sp / 12, 0, 0.6)) * (1 - sudsK * 0.7) * (1 - wetSum * 0.5) * 0.7, 0.05);
    squishT -= dt;
    if (sudsK > 0.1 && squishT <= 0) { squishT = 0.07 + Math.random() * 0.1 / (0.3 + sudsK); audio.squish(sudsK); }
    grainT -= dt;
    if (grainT <= 0 && wetSum < 0.5) { grainT = 1 / (10 + sp * 6); audio.grain((1 - sudsK) * (0.3 + Math.min(sp, 10) / 14)); }
    if (foam.count > 300 && !step.foam) { step.foam = true; refreshSteps(); floater('起泡啦～', tip.p); }
  } else if (toolName === 'shower') {
    const face = t.localToWorld(new V3(0, -0.1, 0));
    const dir = tip.p.clone().sub(face).normalize();
    water.spray(face, dir, Math.max(1, Math.round(dt * 900)), surfZ);
    showSpray(face, tip.p, now);
    // 水打到的地方：头发湿、往下贴，泡沫和洗发水被冲走
    guidesNear(tip.p, 4.5, (g, d) => {
      hair.wet[g] = Math.min(1, hair.wet[g] + dt * 1.3 * (1 - d * 0.6));
      soap[g] = Math.max(0, soap[g] - dt * 0.7 * (1 - d * 0.5));
      hair.grease[g] = Math.max(0, hair.grease[g] - dt * (soap[g] > 0.02 ? 0.3 : 0.04));
    });
    hair.force(tip.p, 3.6, new V3(0, -0.5, -1).normalize(), 500);
    popAcc += foam.rinse(tip.p, 3.6, dt);
    shampoo.rinse(tip.p, 3.6, dt);
    for (const b of shampoo.blobs) b.amt -= dt * 0.12;
    for (let g = 0; g < hair.G; g++) if (soap[g] > 0) soap[g] = Math.max(0, soap[g] - dt * 0.07);
    handSoap = 0;
    // 冲水时远处的泡沫也会慢慢塌下去被带走
    if (Math.random() < dt * 8) popAcc += foam.rinse(foam.b.length ? foam.b[Math.floor(Math.random() * foam.b.length)].p : tip.p, 1.5, dt);
    basinWater = Math.min(1, basinWater + dt * 0.25);
    audio.loop('shower', 0.42, 0.1);
    audio.loop('splash', 0.35 * (tip.zone === 'head' ? 1 : 0.6), 0.1);
  } else if (toolName === 'dryer' && styling) {
    // 力度：按得越久风越大（柔风 → 中风 → 强风）
    blowT += dt;
    const pw = clamp((blowT - 0.3) / 2.6, 0, 1);
    const lv = pw < 0.33 ? 1 : pw < 0.8 ? 2 : 3;
    const pe = $('#power'); pe.classList.add('show');
    pe.querySelectorAll('b').forEach((b, i) => b.classList.toggle('on', i < lv));
    pe.querySelector('span').textContent = ['柔风', '中风', '强风'][lv - 1];
    const from = t.position.clone();
    hair.wind = { p: from, d: windDir.clone(), len: 15, k: 450 + pw * 1700, cone: 1.25, flutter: 0.15 + pw * 0.7, lift: 0 };
    // 强风把头发吹蓬，柔风让它顺
    hair.boost = clamp((hair.boost ?? 1) + dt * (pw - 0.35) * 0.25, 0.5, 2.6);
    showAir(from.clone().addScaledVector(windDir, 1.2), tip.p, now);
    air.material.opacity = Math.max(air.material.opacity, 0.2 + pw * 0.35);
    styleUse.blow += dt; if (styleUse.blow > 1) markStyle('blow');
    audio.loop('dryer', 0.22 + pw * 0.3, 0.15);
    audio.setHum(0.02 + pw * 0.04);
    if (Math.random() < dt * (10 + pw * 40)) audio.grain(0.1 + pw * 0.2);
  } else if (toolName === 'comb') {
    const dir = tip.vel.clone(); const l = dir.length(); if (l > 0.01) dir.divideScalar(l);
    if (sp > 0.6) {
      hair.force(tip.p, 3.0, dir, 560 * Math.min(1, sp / 5));
      hair.force(tip.p, 3.0, h.n.clone().negate(), 140);
      hair.setNear(tip.p, 3.4, dt * 5, dt * 1.2);
      hair.boost = Math.max(0.5, (hair.boost ?? 1) - dt * 0.12);
      grainT -= dt; if (grainT <= 0) { grainT = 1 / (14 + sp * 4); audio.grain(0.25 + Math.min(sp, 10) / 20); }
    }
  } else if (toolName === 'spray') {
    hair.setNear(tip.p, 6, dt * 1.5, dt * 2.5);
    if (hair.S.mask === 'none' || hair.S.mask === 'ring') gloss = Math.min(1, gloss + dt * 0.5);
    sprayAcc += dt * 70;
    const dirS = tip.p.clone().sub(t.position).normalize();
    while (sprayAcc > 1) { sprayAcc--; emitSteam(t.position.clone().addScaledVector(dirS, 1.5 + Math.random() * 5).add(new V3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2)), dirS); }
    if (Math.random() < dt * 6) emitSparkle(tip.p.clone().add(new V3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6)));
    styleUse.set += dt; if (styleUse.set > 0.6) markStyle('set');
    audio.loop('shower', 0.12, 0.05);
  } else if (toolName === 'dryer') {
    const from = t.position.clone();
    hair.wind = { p: from, d: tip.p.clone().sub(from).normalize(), len: 22, k: 1400 };
    hair.dry(tip.p, 6.5, dt * 0.2);
    if (step.rinse) dryTime += dt;
    showAir(from.clone().addScaledVector(hair.wind.d, 1.2), tip.p, now);
    // 湿的地方：冒水汽、甩出小水珠
    let localWet = 0, cnt = 0;
    guidesNear(tip.p, 5, g => { localWet += hair.wet[g]; cnt++; });
    localWet = cnt ? localWet / cnt : 0;
    if (localWet > 0.05) {
      steamAcc += dt * 110 * localWet;
      while (steamAcc > 1) { steamAcc--; emitSteam(tip.p.clone().add(new V3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 0.5)), hair.wind.d); }
      if (Math.random() < dt * 25 * localWet) water.spray(tip.p.clone().add(new V3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, 0.6)), hair.wind.d.clone().multiplyScalar(0.25).add(new V3(0, 0, 0.6)), 1, surfZ);
    }
    audio.loop('dryer', 0.38, 0.15);
    audio.setHum(0.035);
    if (Math.random() < dt * 30) audio.grain(0.15);
  }
}

// 花洒的水柱：一个半透明、流动条纹的圆锥
const sprayTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(230,245,255,${0.15 + Math.random() * 0.5})`; g.fillRect(Math.random() * 64, Math.random() * 128, 1 + Math.random() * 1.5, 6 + Math.random() * 22); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const spray = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.9, 1, 32, 1, true), new THREE.MeshBasicMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0xbfdfff }));
spray.renderOrder = 5; scene.add(spray);
function showSpray(from, to, now) {
  const mid = from.clone().add(to).multiplyScalar(0.5), len = from.distanceTo(to);
  spray.position.copy(mid); spray.scale.set(1, len, 1);
  spray.quaternion.setFromUnitVectors(new V3(0, 1, 0), from.clone().sub(to).normalize());
  sprayTex.offset.y = now * 3.5; sprayTex.repeat.set(3, Math.max(1, len / 4));
  spray.material.opacity = Math.min(0.55, spray.material.opacity + 0.1);
}
// 吹风机的暖风流 + 水汽
const air = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 3.2, 1, 32, 1, true), new THREE.MeshBasicMaterial({ map: sprayTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color: 0xffe2c4 }));
air.renderOrder = 5; scene.add(air);
function showAir(from, to, now) {
  const mid = from.clone().add(to).multiplyScalar(0.5), len = from.distanceTo(to);
  air.position.copy(mid); air.scale.set(1, len, 1);
  air.quaternion.setFromUnitVectors(new V3(0, 1, 0), from.clone().sub(to).normalize());
  air.material.opacity = Math.min(0.22, air.material.opacity + 0.05);
}
const STEAM = 260, steamPos = new Float32Array(STEAM * 3), steamCol = new Float32Array(STEAM * 3);
const steamP = Array.from({ length: STEAM }, () => ({ life: 0, p: new V3(), v: new V3() }));
let steamHead = 0;
const steamGeo = new THREE.BufferGeometry();
steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3)); steamGeo.setAttribute('color', new THREE.BufferAttribute(steamCol, 3));
const steamTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const steam = new THREE.Points(steamGeo, new THREE.PointsMaterial({ size: 3.4, map: steamTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
steam.frustumCulled = false; scene.add(steam);
function emitSparkle(p) {
  const s = steamP[steamHead = (steamHead + 1) % STEAM];
  s.life = s.max = 0.7 + Math.random() * 0.5; s.p.copy(p); s.v.set(0, 0, 1.5); s.sparkle = true;
}
function emitSteam(p, windDir) {
  const s = steamP[steamHead = (steamHead + 1) % STEAM];
  s.life = s.max = 1 + Math.random() * 0.8; s.p.copy(p); s.sparkle = false;
  s.v.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 3 + Math.random() * 3).addScaledVector(windDir, 4);
}
function stepSteam(dt) {
  for (let i = 0; i < STEAM; i++) {
    const s = steamP[i];
    if (s.life > 0) {
      s.life -= dt; s.p.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-dt * 1.2));
      const a = Math.max(0, s.life / s.max) * Math.min(1, (s.max - s.life) * 5) * (s.sparkle ? 0.9 : 0.32);
      steamPos[i * 3] = s.p.x; steamPos[i * 3 + 1] = s.p.y; steamPos[i * 3 + 2] = s.p.z;
      steamCol[i * 3] = a; steamCol[i * 3 + 1] = a * (s.sparkle ? 0.92 : 1); steamCol[i * 3 + 2] = a * (s.sparkle ? 0.7 : 1);
    } else steamCol[i * 3] = steamCol[i * 3 + 1] = steamCol[i * 3 + 2] = 0;
  }
  steamGeo.attributes.position.needsUpdate = true; steamGeo.attributes.color.needsUpdate = true;
}
const floatersEl = $('#floaters');
function floater(text, p) {
  const w = p.clone().project(camera);
  const el = document.createElement('div'); el.className = 'floater'; el.textContent = text;
  el.style.left = `${(w.x * 0.5 + 0.5) * 100}%`; el.style.top = `${(-w.y * 0.5 + 0.5) * 100 - 6}%`;
  floatersEl.appendChild(el); setTimeout(() => el.remove(), 1700);
}

// —— 步骤（只是提示，不按顺序也没关系）——
const step = { shampoo: false, foam: false, rinse: false, dry: false };
let doneShown = false, oilWarned = false, shineT = 0;
function refreshSteps() {
  const order = ['shampoo', 'foam', 'rinse', 'dry'];
  const now = order.find(k => !step[k]);
  document.querySelectorAll('#steps span').forEach(s => { s.classList.toggle('done', step[s.dataset.step]); s.classList.toggle('now', s.dataset.step === now); });
}
let checkT = 0;
function stepProgress(dt) {
  if (styling) return;
  checkT += dt; if (checkT < 0.5) return; checkT = 0;
  let s = 0; for (const v of soap) s += v;
  const soapLeft = s / soap.length, wet = hair.avgWet();
  const dryChip = document.querySelector('#steps [data-step="dry"]'), rinseChip = document.querySelector('#steps [data-step="rinse"]');
  // 冲干净：看还剩多少泡沫和洗发水（零星落在别处的不算）
  const rinseLeft = foam.count / 400 + soapLeft * 6 + shampoo.blobs.reduce((a, b) => a + Math.max(0, b.amt), 0) * 0.15;
  if (step.foam && !step.rinse) {
    rinsePeak = Math.max(rinsePeak, rinseLeft);
    rinseChip.textContent = toolName === 'shower' ? `冲干净 ${Math.round(clamp(1 - rinseLeft / rinsePeak, 0, 1) * 100)}%` : '冲干净';
    if (foam.count < 60 && soapLeft < 0.06 && rinseLeft < 0.35) {
      step.rinse = true; wetAtRinse = wet; dryTime = 0; shampoo.clear(); refreshSteps(); audio.chime();
      toast('冲干净啦～', hair.avgGrease() > 0.3 ? '还有点油，吹干看看，不够干净就再洗一遍' : '用吹风机吹一吹');
    }
  } else rinseChip.textContent = '冲干净';

  if (step.rinse && !step.dry && dryTime > 0) { wetAtRinse = Math.max(wetAtRinse, wet, 0.12); dryChip.textContent = `吹干 ${Math.round(clamp(1 - (wet - 0.1) / Math.max(0.01, wetAtRinse - 0.1), 0, 1) * 100)}%`; }
  else dryChip.textContent = '吹干';
  if (step.rinse && !step.dry && wet < 0.1 && dryTime > 2.5) { step.dry = true; refreshSteps(); }
  // 洗了一轮还不够干净：提示再洗一遍，步骤回到挤洗发水（油不会回去）
  if (step.dry && !doneShown && hair.avgGrease() > 0.3) {
    for (const k in step) step[k] = false; refreshSteps(); rinsePeak = 1; dryTime = 0;
    toast('还有点油油的～', `干净 ${Math.round((1 - hair.avgGrease()) * 100)}% · 再挤点洗发水洗一遍`);
    setTool('shampoo');
  }
  const grease = hair.avgGrease();
  if (step.dry && !doneShown) {
    {
      doneShown = true; save.washes += 1; persist();
      audio.chime(); buzz([20, 50, 20]);
      toast('✨ 秀发闪闪～', `第 ${save.washes} 次洗头 · 坐起来吹个造型吧`);
      shineT = 0.001;
      $('#again').classList.add('show');
    }
  }
  const st = $('#hair-state');
  const clean = Math.round((1 - grease) * 100);
  st.textContent = doneShown ? '头发：✨ 秀发' : (foam.count > 60 || soapLeft > 0.05) && grease <= 0.3 ? '头发：满头泡泡，冲一冲吧' : grease > 0.6 ? `头发：油油的、乱糟糟 · 干净 ${clean}%` : grease > 0.3 ? `头发：慢慢清爽了 · 干净 ${clean}%` : wet > 0.1 ? '头发：干净啦，吹干吧' : '头发：清清爽爽';
  if (DEV) window.__hw.stats = { soapLeft, wet, foam: foam.count, steps: { ...step } };
}
$('#again').addEventListener('click', () => enterStyling());

// —— 吹造型：坐起来、睁开眼，正面对着你 ——
let gloss = 0;
let styling = false, sitT = 0, snapped = false, blowT = 0, sprayAcc = 0, photoOpen = false, styleBase = null, styleName = '', nameT = 0;
const windDir = new V3(0, 0, 1), windAim = new V3(0, 0, 1), windGoal = new V3(0, 0, 1);
let windInit = false;
const styleUse = { blow: 0, set: 0 };
function markStyle(k) { const el = document.querySelector(`#style-steps [data-st="${k}"]`); if (el && !el.classList.contains('used')) { el.classList.add('used'); audio.click(); } }
const PORTRAIT_ZOOM = 1.42;
function portrait() { cam.yawT = nearAngle(cam.yaw, Math.PI); cam.pitchT = 1.42; cam.zoomT = PORTRAIT_ZOOM; }
function enterStyling() {
  if (!hair || styling) return;
  audio.init(); audio.chime();
  if (contact) endContact();
  if (lookMode) { lookMode = false; $('#look-btn').classList.remove('on'); $('#app').classList.remove('looking'); }
  styling = true; sitT = 0; snapped = false; styleBase = null; styleName = '';
  styleUse.blow = styleUse.set = 0;
  document.querySelectorAll('#style-steps span').forEach(e => e.classList.remove('used'));
  foam.clear(); shampoo.clear();
  $('#again').classList.remove('show');
  $('#app').classList.add('styling');
  portrait();
  setTool('dryer');
  if (hair.virtual && !hair.few) toast('光头不用吹～', '喷点定型喷雾亮一亮，直接拍照吧');
  else toast('坐起来啦～', '用吹风机吹个造型：按得越久风越大');
}
function exitStyling() {
  styling = false; sitT = 0; snapped = false; photoOpen = false;
  $('#app').classList.remove('styling'); $('#photo').classList.remove('show');
  env.basin.visible = true; env.water.visible = true; env.band.visible = true; env.floor.visible = true; env.setEyes(0); gloss = 0;
  cam.yawT = nearAngle(cam.yaw, 0); cam.pitchT = 0.28; cam.zoomT = 1;
  doneShown = false; shineT = 0;
  lookKey = ''; applyLook();     // 换一头新的（脏的）头发
  setTool('shampoo');
}
function stepStyling(dt) {
  sitT += dt;
  const s = THREE.MathUtils.smootherstep(sitT, 0, 1.2);
  hair.sit = s;
  hair.gdir.set(0, lerp(-0.62, -0.1, s), lerp(-0.78, -0.995, s)).normalize();
  env.basin.visible = s < 0.35; env.water.visible = s < 0.35; env.band.visible = s < 0.15; env.floor.visible = s < 0.35;
  // 睁眼，偶尔眨一下
  let ev = THREE.MathUtils.smoothstep(sitT, 0.9, 1.25);
  const bt = (sitT - 2.2) % 4.3;
  if (sitT > 2.2 && bt < 0.22) ev = Math.abs(bt - 0.11) / 0.11;
  env.setEyes(photoOpen ? 1 : ev);
  if (!snapped && sitT > 1.9) { hair.snapshotRest(); hair.styling = true; hair.hold.fill(0); styleBase = styleMetrics(); snapped = true; }
  nameT -= dt;
  if (snapped && nameT <= 0) { nameT = 0.5; styleName = nameStyle(); $('#hair-state').textContent = `造型：${styleName}`; }
}
// 造型的"指标"：发梢往上 / 往一边 / 往后 / 蓬不蓬 / 乱不乱
function styleMetrics() {
  if (!hair || hair.virtual) return { up: 0, side: 0, back: 0, vol: 0, mess: 0, peak: 0, wide: 0 };
  const P = hair.pos, c = new V3(0, 0, -1);
  let n = 0, up = 0, side = 0, back = 0, vol = 0, mess = 0, pd = null;
  const tz = [], tx = [];
  for (let g = 0; g < hair.G; g++) {
    if (hair.seg[g] < 0.02) continue;
    const r = g * SEGS * 3, t = (g * SEGS + SEGS - 1) * 3, L = hair.seg[g] * (SEGS - 1);
    const d = new V3(P[t] - P[r], P[t + 1] - P[r + 1], P[t + 2] - P[r + 2]);
    up += d.z / L; side += d.x / L; back += d.y / L;
    vol += Math.hypot(P[t] - c.x, P[t + 1] - c.y, P[t + 2] - c.z) - Math.hypot(P[r] - c.x, P[r + 1] - c.y, P[r + 2] - c.z);
    d.normalize(); if (pd) mess += 1 - d.dot(pd); pd = d; n++;
    for (const k of [SEGS >> 1, SEGS - 1]) { const i = (g * SEGS + k) * 3; tz.push(P[i + 2]); if (P[i + 2] > -6) tx.push(Math.abs(P[i])); }
  }
  if (!n) return { up: 0, side: 0, back: 0, vol: 0, mess: 0, peak: 0, wide: 0 };
  // 最高的那 5% 平均有多高、最宽的那 5% 有多宽
  const top = (arr) => { arr.sort((a, b) => b - a); const m = Math.max(1, Math.floor(arr.length * 0.05)); let s2 = 0; for (let i = 0; i < m; i++) s2 += arr[i]; return s2 / m; };
  return { up: up / n, side: side / n, back: back / n, vol: vol / n, mess: mess / n, peak: top(tz), wide: tx.length ? top(tx) : 0 };
}
const DEFAULT_NAMES = { long: '温柔长直', waves: '慵懒大波浪', bob: '乖巧齐肩', short: '清爽短发', buzz: '精神小寸头', curly: '元气小卷毛', afro: '爆炸能量', mohawk: '朋克莫西干', m: 'M 字型男', combover: '地方支援中央（稳）', three: '三根倔强的毛', ring: '地中海绅士', bald: '锃光瓦亮' };
function nameStyle() {
  if (!hair) return '';
  if (hair.virtual) return gloss > 0.6 && !hair.few ? '闪闪发光的卤蛋' : DEFAULT_NAMES[profile.style] || '锃光瓦亮';
  const m = styleMetrics(), b = styleBase || m;
  const dUp = m.up - b.up, dSide = m.side - b.side, dBack = m.back - b.back, dVol = m.vol - b.vol, dMess = m.mess - b.mess, dPeak = m.peak - b.peak, dWide = m.wide - b.wide;
  if (DEV) window.__hw.metrics = { dUp, dSide, dBack, dVol, dMess, dPeak, dWide, boost: hair.boost };
  const lady = profile.gender === 'f';
  if ((dUp > 0.3 || dPeak > 2.2) && (dMess > 0.2 || dWide > 2.5)) return '超级赛亚人';
  if (dUp > 0.3 || dPeak > 2.2) return dPeak > 7 ? (lady ? '通天小高塔' : '冲天大火箭') : (lady ? '冲天小丸子' : '冲天小火苗');
  if (dWide > 3 || (dVol > 1.4 && dMess > 0.2)) return '炸毛小狮子';
  if (dMess > 0.3) return '风中凌乱';
  if (dVol > 1.0 || (hair.boost ?? 1) > 1.9) return lady ? '蓬松空气感' : '蓬松小绵羊';
  if (Math.abs(dSide) > 0.22) return lady ? '侧分温柔风' : '偏分男神';
  if (dBack < -0.25) return lady ? '高颅顶背头' : '大背头总裁';
  if (dUp < -0.25 || (hair.boost ?? 1) < 0.7) return '服帖顺毛';
  return DEFAULT_NAMES[profile.style] || '清清爽爽';
}

// —— 拍照定妆 ——
function shutter() {
  if (!audio.ready) return;
  audio.burst(audio.fx, 0.03, 3200, 0.9, 0.22);
  audio.burst(audio.fx, 0.05, 1600, 0.9, 0.18, 0.08);
}
let photoURL = '';
async function takePhoto() {
  if (!hair || !styling || photoOpen) return;
  audio.init();
  if (contact) endContact();
  photoOpen = true;
  for (const t of Object.values(tools)) t.visible = false;
  air.material.opacity = 0; spray.material.opacity = 0;
  const yaw = nearAngle(cam.yaw, Math.PI);
  cam.yaw = cam.yawT = yaw; cam.pitch = cam.pitchT = 1.42; cam.zoom = cam.zoomT = PORTRAIT_ZOOM;
  placeCamera(1);
  env.setEyes(1);
  if (!snapped) { styleName = nameStyle(); }
  const name = styleName || nameStyle();
  // 以头为中心裁一个正方形
  const W = canvas.width, H = canvas.height;
  const toPx = v => { const w = v.clone().project(camera); return { x: (w.x * 0.5 + 0.5) * W, y: (-w.y * 0.5 + 0.5) * H }; };
  // 头发实际有多高多宽（吹成冲天塔也拍得全）
  let zTop = HEAD.c + 1.5, xW = HEAD.a + 1;
  if (!hair.virtual) { const P = hair.pos; for (let i = 0; i < P.length; i += 3) { if (P[i + 2] > zTop) zTop = P[i + 2]; if (P[i + 2] > -10 && Math.abs(P[i]) > xW) xW = Math.abs(P[i]); } }
  else if (hair.few) zTop = HEAD.c + 9;
  zTop = Math.min(zTop + 1.5, 34); xW = Math.min(xW + 1, 24);
  // 头发太高太宽放不进画面时，镜头往后退
  let top, bot, l, r, mid;
  for (let it = 0; it < 4; it++) {
    placeCamera(1); camera.updateMatrixWorld();
    top = toPx(new V3(0, 0, zTop)); bot = toPx(new V3(0, 3, -12.5));
    l = toPx(new V3(xW, 0, -1.5)); r = toPx(new V3(-xW, 0, -1.5)); mid = toPx(new V3(0, 0, -1.5));
    const span = Math.max(bot.y - top.y, Math.abs(r.x - l.x)), room = Math.min(W, H) * 0.94;
    if (span <= room && top.y > 0) break;
    cam.zoom = cam.zoomT = cam.zoom * Math.max(span / room, 1.08);
  }
  renderer.render(scene, camera);
  let side = Math.min(W, H, Math.max(60, (bot.y - top.y) * 1.06, Math.abs(r.x - l.x) * 1.06));
  const sx = clamp(mid.x - side / 2, 0, W - side), sy = clamp((top.y + bot.y) / 2 - side / 2, 0, H - side);
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 740;
  const g = cv.getContext('2d');
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 600, 740);
  g.drawImage(canvas, sx, sy, side, side, 30, 30, 540, 540);
  g.strokeStyle = 'rgba(74,52,38,.12)'; g.lineWidth = 2; g.strokeRect(30, 30, 540, 540);
  try { await document.fonts.load('44px "ZCOOL KuaiLe"'); } catch { /* */ }
  g.textAlign = 'center'; g.fillStyle = '#4a3426';
  g.font = '46px "ZCOOL KuaiLe", "PingFang SC", "Microsoft YaHei", sans-serif';
  g.fillText(name, 300, 636);
  const d = new Date();
  save.photos = (save.photos || 0) + 1;
  g.font = '20px "ZCOOL KuaiLe", "PingFang SC", "Microsoft YaHei", sans-serif'; g.fillStyle = 'rgba(74,52,38,.55)';
  g.fillText(`${d.getMonth() + 1}月${d.getDate()}日 · 洗头小馆定妆照 No.${save.photos}`, 300, 682);
  g.font = '34px sans-serif'; g.fillText('✨', 66, 86); g.fillText('✨', 536, 548);
  photoURL = cv.toDataURL('image/png');
  // 相册：存一张小缩略图
  const th = document.createElement('canvas'); th.width = 120; th.height = 148;
  th.getContext('2d').drawImage(cv, 0, 0, 120, 148);
  save.album = [th.toDataURL('image/jpeg', 0.72), ...(save.album || [])].slice(0, 8);
  persist();
  markStyle('photo');
  // 闪光 + 快门
  shutter(); buzz(30);
  const fl = $('#flash'); fl.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => fl.classList.remove('on')));
  setTimeout(() => {
    $('#ph-img').src = photoURL; $('#ph-img').dataset.name = name;
    $('#ph-album').innerHTML = (save.album || []).map(u => `<img src="${u}" alt="">`).join('');
    $('#photo').classList.add('show');
    audio.chime();
  }, 380);
}
$('#shot-btn').addEventListener('click', takePhoto);
$('#ph-again').addEventListener('click', () => { audio.click(); photoOpen = false; $('#photo').classList.remove('show'); });
$('#ph-save').addEventListener('click', () => {
  audio.click();
  try { const a = document.createElement('a'); a.href = photoURL; a.download = `洗头小馆-${$('#ph-img').dataset.name || '定妆照'}.png`; document.body.appendChild(a); a.click(); a.remove(); } catch { /* */ }
  toast('照片保存好啦', '没反应的话，长按照片也能保存');
});
$('#ph-new').addEventListener('click', () => {
  audio.click();
  exitStyling();
  openCreator();
});

// —— UI ——
let toastTimer = 0;
function toast(a, b) { const el = $('#toast'); el.innerHTML = `${a}${b ? `<small>${b}</small>` : ''}`; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200); }
let hintTimer = 0;
function showHint(name) { if ((save.hints[name] || 0) >= 2) return; const el = $('#hint'); el.textContent = HINTS[name]; el.dataset.k = name; el.classList.add('show'); clearTimeout(hintTimer); hintTimer = setTimeout(() => el.classList.remove('show'), 4200); }
function hideHint() { const el = $('#hint'); if (el.classList.contains('show')) { const k = el.dataset.k || toolName; save.hints[k] = (save.hints[k] || 0) + 1; persist(); } el.classList.remove('show'); }
function setMuteIcon() { $('#ic-on').style.display = audio.muted ? 'none' : ''; $('#ic-off').style.display = audio.muted ? '' : 'none'; }
$('#mute-btn').addEventListener('click', () => { audio.init(); audio.setMuted(!audio.muted); save.muted = audio.muted; persist(); setMuteIcon(); });
setMuteIcon();
let started = false;
$('#start-btn').addEventListener('click', () => {
  if (building) return;
  audio.init(); started = true;
  save.profile = { ...profile }; persist();
  $('#creator').classList.add('hide'); $('#app').classList.remove('creating');
  refreshSteps(); setTool('shampoo');
});
$('#look-btn').addEventListener('click', () => {
  lookMode = !lookMode;
  audio.init(); audio.click();
  $('#look-btn').classList.toggle('on', lookMode);
  $('#app').classList.toggle('looking', lookMode);
  if (contact) endContact();
  if (lookMode) { cam.yawT = cam.yaw + Math.PI * 0.85; cam.pitchT = 1.1; cam.zoomT = 0.85; toast('转着看～', styling ? '单指拖动转一圈，再点一下回到正面' : '单指拖动转一圈，再点一下回去洗头'); }
  else if (styling) portrait();
  else { cam.yawT = Math.round(cam.yaw / (Math.PI * 2)) * Math.PI * 2; cam.pitchT = 0.28; cam.zoomT = 1; }
});
function openCreator() {
  if (contact) endContact();
  started = false;
  for (const t of Object.values(tools)) t.visible = false;
  $('#creator').classList.remove('hide'); $('#app').classList.add('creating');
  $('#start-btn').textContent = '就这样，开始洗头';
}
$('#edit-btn').addEventListener('click', () => {
  audio.init(); audio.click();
  if (styling) { exitStyling(); openCreator(); return; }
  if (contact) endContact();
  started = false;
  for (const t of Object.values(tools)) t.visible = false;
  $('#creator').classList.remove('hide'); $('#app').classList.add('creating');
  $('#start-btn').textContent = '就这样，接着洗';
});

// —— 打造形象 ——
function styleIcon(k) { return avatarSVG({ ...profile, style: k, glasses: 'none' }); }
function renderCreator() {
  document.querySelectorAll('#creator .seg').forEach(seg => seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', profile[seg.dataset.k] === b.dataset.v)));
  $('#cr-skin').innerHTML = SKINS.map((s, i) => `<button data-v="${i}" class="${profile.skin === i ? 'on' : ''}" style="background:${s.hex}"></button>`).join('');
  $('#cr-colors').innerHTML = Object.entries(COLORS).map(([k, c]) => `<button data-v="${k}" class="${profile.color === k ? 'on' : ''}" style="background:linear-gradient(135deg,#${new THREE.Color(c.tip).getHexString()},#${new THREE.Color(c.base).getHexString()})"><span>${c.name}</span></button>`).join('');
  $('#cr-styles').innerHTML = Object.entries(STYLES).map(([k, s]) => `<button data-v="${k}" class="${profile.style === k ? 'on' : ''}">${styleIcon(k)}${s.name}</button>`).join('');
  $('#avatar').innerHTML = avatarSVG(profile);
  $('#mini-av').innerHTML = avatarSVG(profile);
}
let userPickedStyle = !!save.profile;
function choose(k, v) {
  if (profile[k] === v) return;
  profile[k] = v;
  if (k === 'style') userPickedStyle = true;
  // 没自己挑过发型时，性别决定默认发型；长辈默认掺白发
  if (k === 'gender' && !userPickedStyle) profile.style = v === 'm' ? 'short' : 'long';
  audio.init(); audio.click();
  renderCreator();
  applyLook(k === 'skin' || k === 'glasses');
}
document.querySelectorAll('#creator .seg').forEach(seg => seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(seg.dataset.k, b.dataset.v); }));
$('#cr-skin').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose('skin', +b.dataset.v); });
$('#cr-colors').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose('color', b.dataset.v); });
$('#cr-styles').addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose('style', b.dataset.v); });

// 换发型 / 发色：重新长一头头发（约 1 秒）
let building = false, lookTimer = 0, lookKey = '';
function applyLook(cheap) {
  env.setGlasses(profile.glasses);
  const key = [profile.style, profile.color, grayOf(profile), recedeOf(profile)].join('|');
  const mask = makeMask(STYLES[profile.style].mask, recedeOf(profile));
  // 头皮底色跟着白发一起变灰
  env.paint(mask, SKINS[profile.skin].rgb, new THREE.Color(COLORS[profile.color].base).lerp(new THREE.Color(0xc2c2c8), Math.min(0.9, grayOf(profile))).getHex());
  if (key === lookKey) return;
  clearTimeout(lookTimer);
  building = true;
  $('#cr-busy').textContent = '正在换发型…';
  $('#start-btn').disabled = true;
  lookTimer = setTimeout(() => {
    if (hair) { hair.dispose(); }
    hair = new Hair({ style: profile.style, color: profile.color, gray: grayOf(profile), recede: recedeOf(profile) });
    soap = hair.soap;
    scene.add(hair.mesh);
    foam.clear(); shampoo.clear();
    for (const k in step) step[k] = false; doneShown = false; refreshSteps();
    $('#again').classList.remove('show');
    lookKey = key; building = false;
    $('#cr-busy').textContent = '';
    $('#start-btn').disabled = false;
  }, 60);
}

// —— 主循环 ——
let last = performance.now(), fps = 0, fr = 0, ft = 0, simAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05)); last = now;
  const ts = now / 1000;
  placeCamera(dt);
  if (hair) {
    if (styling) stepStyling(dt);
    stepTool(dt, ts);
    simAcc += dt;
    let n = 0;
    while (simAcc > 1 / 60 && n < 2) { hair.step(1 / 60); simAcc -= 1 / 60; n++; }
    if (simAcc > 0.1) simAcc = 0;
    hair.upload();
    // 光头 / 地中海：头皮湿了会亮
    env.setScalpShine(hair.S.mask === 'none' || hair.S.mask === 'ring' ? Math.min(1, 0.3 + Math.max(hair.avgWet(), gloss) * 0.65) : 0);
    stepProgress(dt);
  }
  const popped = foam.step(dt, ts) + popAcc; popAcc = 0;
  for (let i = 0; i < Math.min(popped, 4); i++) audio.pop(Math.random() * 0.5);
  if (foam.count > 50 && Math.random() < dt * Math.min(foam.count / 120, 12)) audio.pop(0.15);
  shampoo.step(dt, () => { audio.splat(); buzz(8); });
  water.step(dt, surfZ);
  if (!(contact && toolName === 'shower')) spray.material.opacity *= 0.8;
  if (!(contact && toolName === 'dryer')) air.material.opacity *= 0.8;
  stepSteam(dt);
  if (shineT > 0 && hair) {
    shineT += dt;
    hair.boost = Math.min(1, shineT / 1.2);
    if (hair.uniforms) { hair.uniforms.uShine.value = Math.min(1, shineT / 1.5); hair.uniforms.uSweep.value = shineT < 2.6 ? 9 - shineT * 14 : 99; }
    if (shineT < 2.6 && Math.random() < dt * 40) { const y = 9 - shineT * 14 + (Math.random() - 0.5) * 3, x = (Math.random() - 0.5) * 14; emitSparkle(new V3(x, y, Math.max(surfZ(x, y) + 0.8, 0))); }
  }
  basinWater = Math.max(0, basinWater - dt * 0.05);
  env.water.material.opacity = basinWater * 0.55;
  renderer.render(scene, camera);
  fr++; ft += dt; if (ft > 1) { fps = fr / ft; fr = 0; ft = 0; }
}

async function boot() {
  resize();
  await new Promise(r => setTimeout(r, 30));
  const t0 = performance.now();
  renderCreator();
  applyLook();
  await new Promise(r => setTimeout(r, 120));
  for (const t of Object.values(tools)) t.visible = true;
  renderer.compile(scene, camera);
  for (const t of Object.values(tools)) t.visible = false;
  $('#start-btn').textContent = save.profile ? '就这样，开始洗头' : '就这样，开始洗头';
  if (DEV) window.__hw.buildMs = performance.now() - t0;
}
if (DEV) {
  window.__hw = {
    get state() { return { grease: hair ? +hair.avgGrease().toFixed(3) : 1, shine: hair && hair.uniforms ? hair.uniforms.uShine.value : 0, tool: toolName, fps, foam: foam.count, shampoo: shampoo.blobs.length, wet: hair ? hair.avgWet() : 0, steps: { ...step } }; },
    tool: setTool, start: () => $('#start-btn').click(), choose, profile, get building() { return building; }, camera,
    screenOf(x, y, z) { const w = new V3(x, y, z).project(camera), r = canvas.getBoundingClientRect(); return { x: r.left + (w.x * 0.5 + 0.5) * r.width, y: r.top + (-w.y * 0.5 + 0.5) * r.height }; },
    view(pitch, zoom) { cam.pitch = cam.pitchT = pitch; cam.zoom = cam.zoomT = zoom; },
    hideTools() { for (const t of Object.values(tools)) t.visible = false; },
    cam, get hair() { return hair; }, foam, audio,
    enterStyling, takePhoto, exitStyling, styleMetrics, nameStyle, get styling() { return styling; }, get snapped() { return snapped; }, get styleName() { return styleName; },
  };
}
requestAnimationFrame(frame);
boot();
