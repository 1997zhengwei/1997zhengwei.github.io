// 午后猫爪屋 v2：小猫在家里慢悠悠地过一个下午；点玩具进近景，用猫爪抓、按、拍、挖
import { T, damp, clamp, rand, pick, fitDistance, lerp, makeEnv } from './kit.mjs?v=2.2.0';
import { makeRoom, makeLights, PLACES, BED, ROOM, BLOCKS, blob } from './room.mjs?v=2.2.0';
import { makeCat, COLLARS } from './cat.mjs?v=2.2.0';
import { TOYS, roomToy } from './toys.mjs?v=2.2.0';
import { makeCloseup } from './closeup.mjs?v=2.2.0';
import { makeSound } from './sound.mjs?v=2.2.0';
import * as Rules from './rules.mjs?v=2.2.0';

const $ = id => document.getElementById(id);
window.__errs = []; addEventListener('error', e => window.__errs.push(String(e.message)));
const DEV = new URLSearchParams(location.search);
const state = Rules.load();
let saveTimer = 0; const persist = () => { saveTimer = .6; };

// —— 渲染器 ——
const canvas = $('stage');
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { $('error').hidden = false; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = T.SRGBColorSpace;

const scene = new T.Scene(); scene.background = new T.Color('#f3e2c9');
scene.environment = makeEnv(renderer); scene.environmentIntensity = .32;
const camera = new T.PerspectiveCamera(30, 1, .6, 90);
const lights = makeLights(scene);
const room = makeRoom(scene);
const cat = makeCat(scene); cat.place(BED.x + .9, BED.z + 1.3, .6); cat.setPose('sit');
const catShadow = blob(scene, 0, 0, 1.1, 1.5, .55);
const followT = new T.Vector3(cat.pos.x, .5, cat.pos.z);
cat.setCollar(Rules.levelOf(state.total).lv - 1);
const collarOf = lv => COLLARS[(lv - 1) % COLLARS.length];
const sound = makeSound(state.vol);
const closeup = makeCloseup(renderer, sound, {
  purr: (n, x, y) => addPurr(n, x, y),
  progress: p => { $('matFill').style.width = (p * 100).toFixed(1) + '%'; $('renew').classList.toggle('ready', p > .55); },
  complete: kind => { state.done[kind] = (state.done[kind] || 0) + 1; persist(); refreshTray(); },
  heart: (x, y, ch) => popAt(x, y, ch || '♡', 'heart'),
  say: text => toast(text),
});

// —— 相机（房间）——
const cam = { yaw: 0, yawT: 0, zoom: 1, zoomT: 1, target: new T.Vector3(0, .9, 0), dist: 20, base: new T.Vector3() };
const camDir = yaw => portrait ? new T.Vector3(Math.sin(.45 + yaw) * .8, 1.25, Math.cos(.45 + yaw) * 1.0).normalize() : new T.Vector3(Math.sin(.5 + yaw) * .95, 1.05, Math.cos(.5 + yaw) * 1.25).normalize();
let W = 1, H = 1, portrait = false;
function resize() {
  W = innerWidth; H = innerHeight; portrait = H > W * 1.05;
  renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = portrait ? 34 : 28; camera.updateProjectionMatrix();
  refit(); closeup.resize(W, H);
  if (!resize.done) { cam.zoomT = cam.zoom = portrait ? 2.4 : 1.1; } resize.done = true;
}
const ROOM_PTS = [];
for (const x of [ROOM.x0, ROOM.x1]) for (const z of [ROOM.z0, ROOM.z1]) for (const y of [0, z === ROOM.z0 || x === ROOM.x0 ? ROOM.wallH : 0]) ROOM_PTS.push(new T.Vector3(x, y, z));
function refit() {
  const top = (portrait ? 74 : 74) / H, bottom = (portrait ? 150 : 96) / H;
  cam.target.set(portrait ? .1 : 0, portrait ? .9 : 1.0, portrait ? .2 : 0);
  cam.dist = fitDistance(camera, cam.target, camDir(cam.yaw), ROOM_PTS, { mx: portrait ? .015 : .05, top, bottom });
}
addEventListener('resize', resize);

// —— 小猫寻路：绕开家具 ——
const PAD = .28;
const inBlock = (x, z, pad = PAD) => BLOCKS.find(b => x > b[0] - pad && x < b[1] + pad && z > b[2] - pad && z < b[3] + pad);
function segHits(ax, az, bx, bz) {
  for (const b of BLOCKS) {
    for (let k = 1; k < 20; k++) { const t = k / 20, x = lerp(ax, bx, t), z = lerp(az, bz, t); if (x > b[0] - PAD + .02 && x < b[1] + PAD - .02 && z > b[2] - PAD + .02 && z < b[3] + PAD - .02) return b; }
  }
  return null;
}
const clampRoom = (x, z) => [clamp(x, ROOM.x0 + .45, ROOM.x1 - .35), clamp(z, ROOM.z0 + .5, ROOM.z1 - .3)];
function pushOut(x, z) {
  [x, z] = clampRoom(x, z);
  const b = inBlock(x, z); if (!b) return [x, z];
  const opts = [[b[0] - PAD - .05, z], [b[1] + PAD + .05, z], [x, b[2] - PAD - .05], [x, b[3] + PAD + .05]].map(p => clampRoom(...p)).filter(p => !inBlock(p[0], p[1]));
  opts.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z));
  return opts[0] || [x, z];
}
function route(tx, tz, depth = 0) {
  const p = cat.pos; const from = [p.x, p.z];
  const plan = (a, b, d) => {
    const hit = segHits(a[0], a[1], b[0], b[1]); if (!hit || d > 3) return [b];
    const cs = [[hit[0] - PAD - .08, hit[2] - PAD - .08], [hit[1] + PAD + .08, hit[2] - PAD - .08], [hit[0] - PAD - .08, hit[3] + PAD + .08], [hit[1] + PAD + .08, hit[3] + PAD + .08]].map(c => clampRoom(...c)).filter(c => !inBlock(c[0], c[1], PAD - .05));
    let best = null, bl = 1e9;
    for (const c of cs) { if (segHits(a[0], a[1], c[0], c[1]) === hit) continue; const l = Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1]); if (l < bl) { bl = l; best = c; } }
    if (!best) return [b];
    return [...plan(a, best, d + 1), ...plan(best, b, d + 1)];
  };
  return plan(from, [tx, tz], depth);
}

// —— 小猫的日常 ——
const ai = { busy: false, next: 3, idleFor: 0, task: null, sleepZ: 0, petHold: false, petT: 0 };
function goTo(x, z, then, speed = 1) {
  [x, z] = pushOut(x, z); ai.task = 'walk';
  cat.walkTo(route(x, z), () => { ai.task = null; then?.(); }, speed);
}
const camPoint = () => camera.position.clone();
function sitAndLook(sec = 3) { cat.setPose('sit'); cat.setAct('idle'); cat.look(camPoint(), .9); ai.next = sec; }
function doBehavior() {
  const r = Math.random();
  if (ai.idleFor > 40 || (r < .22 && ai.idleFor > 12)) return goNap();
  if (r < .4) { cat.setPose('sit'); cat.setAct('groom'); cat.look(null, 0); ai.next = rand(3, 5); return; }
  if (r < .55) { cat.setPose('loaf'); cat.setAct('idle'); cat.look(camPoint(), .6); ai.next = rand(4, 7); return; }
  if (r < .78) { const [x, z] = pushOut(rand(-4, 4), rand(-2.8, 3.4)); cat.look(null, 0); goTo(x, z, () => sitAndLook(rand(2, 4))); ai.next = 99; return; }
  // 自己跑去拍一下玩具
  const t = pick(TOYS), p = PLACES[t.kind];
  cat.look(null, 0);
  goTo(p.stand[0], p.stand[1], () => { faceToy(t.kind); cat.setPose('crouch'); cat.setAct('play'); sound.toyTap(t.kind); ai.next = 1.6; setTimeout(() => { if (cat.act === 'play' && mode === 'room' && !pending) sitAndLook(3); }, 1500); });
  ai.next = 99;
}
function goNap() {
  cat.look(null, 0);
  goTo(BED.x, BED.z, () => { cat.setPose('loaf'); cat.setAct('idle'); cat.turnTo(.4); ai.task = 'nap'; ai.next = 4;
    setTimeout(() => { if (ai.task === 'nap') { cat.setPose('sleep'); sound.setSleepy(true); ai.sleepFor = rand(28, 50); } }, 3500); });
  ai.next = 99;
}
function wake() { if (cat.pose === 'sleep' || ai.task === 'nap') { ai.task = null; sound.setSleepy(false); cat.setPose('stretch'); cat.setAct('idle'); setTimeout(() => { if (cat.pose === 'stretch') sitAndLook(3); }, 1300); } }
function faceToy(kind) { const p = PLACES[kind]; cat.turnTo(Math.atan2(p.x - cat.pos.x, p.z - cat.pos.z)); }
function updateAI(dt) {
  // 去玩玩具的路上：最多等 2.4 秒，到不了也直接进近景，不让人干等
  if (mode === 'room' && pending && !entering && (pendingT += dt) > 2.4) enterClose(pending);
  if (mode !== 'room' || pending || window.__noai) return;
  ai.idleFor += dt;
  if (ai.petHold) { ai.petT += dt; if (ai.petT > .35) { ai.petT = 0; addPurr(.9, ...headScreen(), '♡'); } return; }
  if (cat.moving) return;
  ai.next -= dt;
  if (cat.pose === 'sleep' && (ai.sleepFor -= dt) < 0) { wake(); ai.idleFor = 0; ai.next = 4; return; }
  if (ai.next <= 0) { if (cat.pose === 'sleep') { ai.next = 5; return; } doBehavior(); }
  if (cat.pose === 'sleep') { ai.sleepZ -= dt; if (ai.sleepZ < 0) { ai.sleepZ = 1.3; const [x, y] = headScreen(); popAt(x + 18, y - 16, 'z', 'z'); } }
}
function headScreen() { const v = new T.Vector3(); cat.head.getWorldPosition(v); v.project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

// —— 进入玩具近景 ——
let mode = 'home', pending = null, pendingT = 0, entering = false, activeKind = null;
function cancelPending() { if (!pending) return; pending = null; markTray(null); }
function playToy(kind) {
  if (mode !== 'room' || entering) return;
  if (pending === kind) { enterClose(kind); return; }      // 同一个玩具再点一下：直接进
  pending = kind; pendingT = 0; wake(); ai.idleFor = 0; ai.petHold = false; sound.petEnd();
  markTray(kind); cat.meow(); sound.meow(1.15);           // 马上有回应：喵一声、跑起来
  const p = PLACES[kind]; cat.look(null, 0);
  goTo(p.stand[0], p.stand[1], () => {
    if (pending !== kind) return;
    faceToy(kind); cat.setPose('crouch'); cat.setAct('play'); sound.toyTap(kind);
    setTimeout(() => { if (pending === kind) enterClose(kind); }, 550);
  }, 2.3);
}
function enterClose(kind) {
  if (mode !== 'room' || entering) return;
  entering = true;
  $('fade').classList.add('on');
  setTimeout(() => {
    mode = 'close'; activeKind = kind; pending = null; entering = false;
    document.body.classList.add('close');
    $('tray').hidden = true; $('renew').hidden = false; $('back').hidden = false; $('matChip').hidden = false;
    $('matIcon').src = icons[kind] || '';
    closeup.enter(kind);
    showHint(kind);
    $('fade').classList.remove('on');
  }, 340);
}
function exitClose() {
  if (mode !== 'close') return;
  $('fade').classList.add('on'); hideHint();
  setTimeout(() => {
    closeup.exit(); mode = 'room'; document.body.classList.remove('close');
    $('tray').hidden = false; $('renew').hidden = true; $('back').hidden = true; $('matChip').hidden = true;
    markTray(null);
    sitAndLook(3); cat.setAct('happy'); setTimeout(() => cat.act === 'happy' && cat.setAct('idle'), 1500); sound.meow(1.2); cat.meow();
    $('fade').classList.remove('on');
    if (collarShow) { const lv = collarShow; setTimeout(() => mode === 'room' && showCollar(lv), 500); }
  }, 320);
}
$('back').onclick = () => { sound.tap(); exitClose(); };
$('renew').onclick = () => { sound.tap(); closeup.renew(true); };

// —— 提示：每种玩具第一次玩时出现一下 ——
const HINTS = { card: '按住拖动，抓一抓', chalk: '按住画，或点一下按个爪印', rope: '按住往下拉，把麻绳抓毛', slime: '按住拉一拉，松手弹回去', ball: '按住划开彩色外壳', velvet: '来回抚摸，绒毛会变色', soap: '按住划过去，刨出皂屑', bubble: '点一下，或一口气划一排', sand: '按住挖，堆成小山' };
let hintTimer = 0;
function showHint(kind) {
  if (state.seen[kind] >= 2) return;
  state.seen[kind] = (state.seen[kind] || 0) + 1; persist();
  $('hintText').textContent = HINTS[kind]; $('hint').hidden = false; clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, 4200);
}
function hideHint() { $('hint').hidden = true; }

// —— 呼噜值 ——
let lastLv = Rules.levelOf(state.total).lv;
function addPurr(n, x, y, ch) {
  state.total += n; persist(); ai.idleFor = 0;
  const { lv, frac } = Rules.levelOf(state.total);
  $('purrFill').style.width = (frac * 100).toFixed(1) + '%'; $('purrLv').textContent = lv;
  if (lv > lastLv) {
    lastLv = lv; sound.levelUp(); toast(`Lv.${lv}`, true);
    $('purr').classList.remove('bump'); void $('purr').offsetWidth; $('purr').classList.add('bump');
    if (mode === 'room' && !entering) showCollar(lv); else collarShow = lv;   // 在玩玩具：回房间再给小猫戴上
  }
  if (!collarShow) $('purr').style.setProperty('--collar', collarOf(lv).color);
  if (x != null && ch) popAt(x, y, ch, 'heart');
}
// 升级：镜头凑近，小猫开心地亮出新项圈，周围冒星星
let collarShow = 0, collarZoomT = 0;
function showCollar(lv) {
  collarShow = 0; cancelPending(); cat.stop();
  if (cat.pose === 'sleep' || ai.task === 'nap') { ai.task = null; sound.setSleepy(false); }
  cat.turnTo(Math.atan2(camera.position.x - cat.pos.x, camera.position.z - cat.pos.z));
  sitAndLook(4.5); cat.setAct('happy'); cat.setCollar(lv - 1, true); cat.meow(); sound.meow(1.3);
  $('purr').style.setProperty('--collar', collarOf(lv).color);
  const z0 = cam.zoomT; cam.zoomT = Math.max(z0, portrait ? 4.6 : 3.4);
  clearTimeout(collarZoomT); collarZoomT = setTimeout(() => { cam.zoomT = Math.min(z0, 3.2); if (cat.act === 'happy') cat.setAct('idle'); }, 3000);
  for (let i = 0; i < 10; i++) setTimeout(() => { if (mode !== 'room') return; const [x, y] = headScreen(); popAt(x + rand(-70, 70), y + rand(0, 70), pick(['✦', '✧', '♡', collarOf(lv).icon]), 'spark'); }, 350 + i * 110);
}
function popAt(x, y, ch, cls = '') {
  const el = document.createElement('div'); el.className = 'pop ' + cls; el.textContent = ch;
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.fontSize = (cls === 'heart' ? 18 + Math.random() * 10 : 18) + 'px';
  $('fx').appendChild(el); setTimeout(() => el.remove(), 2500);
}
let toastT = 0;
function toast(text, collar) {
  const el = $('toast'); el.innerHTML = '';
  if (collar) { const c = collarOf(lastLv), s = document.createElement('span'); s.className = 'sw'; s.style.background = c.color; s.textContent = c.icon; el.append(s, document.createTextNode(`${text} · 新项圈：${c.name}`)); }
  else el.textContent = text;
  el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

// —— 玩具栏（3D 图标）——
const icons = {};
function renderIcons() {
  const size = 160, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping;
  const s = new T.Scene(); s.add(new T.HemisphereLight('#fff6ea', '#caa27c', 2.2)); const d = new T.DirectionalLight('#fff', 2); d.position.set(3, 5, 4); s.add(d);
  const c = new T.PerspectiveCamera(30, 1, .1, 50);
  for (const t of TOYS) {
    const g = roomToy(t.kind); s.add(g); g.rotation.y = -.5;
    const box = new T.Box3().setFromObject(g), ctr = box.getCenter(new T.Vector3()), sz = box.getSize(new T.Vector3()).length();
    c.position.copy(ctr).add(new T.Vector3(.8, .75, 1.3).normalize().multiplyScalar(sz * 1.75)); c.lookAt(ctr);
    r.render(s, c); icons[t.kind] = r.domElement.toDataURL('image/png'); s.remove(g);
  }
  r.dispose(); r.forceContextLoss?.();
}
function buildTray() {
  const tray = $('tray'); tray.innerHTML = '';
  for (const t of TOYS) {
    const b = document.createElement('button'); b.className = 'toy'; b.dataset.kind = t.kind; b.setAttribute('aria-label', t.name); b.title = t.name;
    const img = document.createElement('img'); img.src = icons[t.kind]; img.alt = '';
    const badge = document.createElement('i');
    b.append(img, badge); b.onclick = () => { sound.tap(); playToy(t.kind); };
    tray.appendChild(b);
  }
  refreshTray();
}
function refreshTray() { for (const b of $('tray').children) b.querySelector('i').textContent = state.done[b.dataset.kind] ? '×' + state.done[b.dataset.kind] : ''; }
function markTray(kind) { for (const b of $('tray').children) b.classList.toggle('on', b.dataset.kind === kind); }

// —— 房间里的点按 / 拖动 ——
const ray = new T.Raycaster(), ndc = new T.Vector2();
const toyMeshes = []; for (const k in room.toys) room.toys[k].traverse(o => { if (o.isMesh) { o.userData.kind = k; toyMeshes.push(o); } });
const ptrs = new Map(); let drag = null;
function hit(x, y, list) { ndc.set(x / W * 2 - 1, -(y / H) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(list, false)[0]; }
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); sound.unlock();
  if (mode === 'close') { closeup.pointer('down', e.clientX, e.clientY, e); return; }
  if (mode !== 'room') return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: cam.zoomT }; return; }
  drag = { x: e.clientX, y: e.clientY, yaw: cam.yawT, moved: 0, cat: !!hit(e.clientX, e.clientY, cat.pickables) };
  if (drag.cat) startPet();
});
canvas.addEventListener('pointermove', e => {
  if (mode === 'close') { closeup.pointer('move', e.clientX, e.clientY, e); return; }
  if (!drag || mode !== 'room') return;
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (drag.pinch) { const [a, b] = [...ptrs.values()]; if (b) cam.zoomT = clamp(drag.zoom * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch, 1, 3.2); return; }
  const dx = e.clientX - drag.x; drag.moved = Math.max(drag.moved, Math.hypot(dx, e.clientY - drag.y));
  if (drag.cat) { if (!hit(e.clientX, e.clientY, cat.pickables) && drag.moved > 40) { /* 手滑出去了也继续摸 */ } return; }
  if (drag.moved > 10) cam.yawT = clamp(drag.yaw - dx / W * 1.6, -.75, .75);
});
const endPtr = e => {
  if (mode === 'close') { closeup.pointer('up', e.clientX, e.clientY, e); return; }
  ptrs.delete(e.pointerId);
  if (!drag || mode !== 'room') { drag = null; return; }
  const d = drag; drag = null;
  if (d.pinch) return;
  if (d.cat) { endPet(); return; }
  if (d.moved > 10) return;
  const th = hit(e.clientX, e.clientY, toyMeshes);
  if (th) { playToy(th.object.userData.kind); return; }
  const fh = hit(e.clientX, e.clientY, [room.floor]);
  if (fh) {
    cancelPending(); wake(); ai.idleFor = 0; sound.tap(); ripple(e.clientX, e.clientY);
    cat.look(fh.point.clone().setY(.2), .8);
    goTo(fh.point.x, fh.point.z, () => sitAndLook(rand(3, 5)));
  }
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { if (mode === 'room') cam.zoomT = clamp(cam.zoomT * (e.deltaY > 0 ? .9 : 1.1), 1, 3.2); else closeup.wheel?.(e.deltaY); }, { passive: true });
function startPet() {
  const sleeping = cat.pose === 'sleep';
  cancelPending(); ai.petHold = true; ai.petT = 0; ai.idleFor = 0; cat.stop(); ai.task = null;
  if (!sleeping) { cat.setPose(cat.pose === 'loaf' ? 'loaf' : 'sit'); }
  cat.setAct('pet'); cat.look(camPoint(), .7); sound.petStart(); addPurr(.6, ...headScreen(), '♡');
}
function endPet() { ai.petHold = false; sound.petEnd(); setTimeout(() => { if (cat.act === 'pet') { cat.setAct('idle'); if (Math.random() < .5) { cat.meow(); sound.meow(1.25); } } }, 900); ai.next = rand(3, 5); }
function ripple(x, y) { popAt(x, y, '·', ''); }

// —— 声音面板 ——
const SL = [['sfx', '🐾'], ['purr', '💤'], ['music', '🎵'], ['amb', '🌿']];
for (const [k, ic] of SL) {
  const l = document.createElement('label'); l.innerHTML = `<span>${ic}</span>`; const r = document.createElement('input');
  r.type = 'range'; r.min = 0; r.max = 1; r.step = .01; r.value = state.vol[k]; r.oninput = () => { state.vol[k] = +r.value; sound.setVol(state.vol); persist(); };
  l.appendChild(r); $('sliders').appendChild(l);
}
$('gear').onclick = () => { sound.tap(); $('sheet').hidden = false; };
$('closeSheet').onclick = () => { $('sheet').hidden = true; };
$('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').hidden = true; };
$('testMeow').onclick = () => { sound.unlock(); sound.meow(1); cat.meow(); };
$('testPurr').onclick = () => { sound.unlock(); sound.purrBurst(); };

// —— 开始 ——
$('start').onclick = () => {
  sound.unlock(); sound.start(); sound.tap();
  $('home').classList.add('out'); setTimeout(() => $('home').hidden = true, 520);
  mode = 'room'; $('hud').hidden = false; $('tray').hidden = false;
  addPurr(0);
  setTimeout(() => { cat.meow(); sound.meow(1); sitAndLook(3); }, 600);
  if (state.firstVisit) { state.firstVisit = false; persist(); setTimeout(() => toast('点玩具，小猫会跑过去玩'), 1400); }
};

// —— 主循环 ——
let last = performance.now(), tt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, .05); last = Math.max(last, now); tt += dt;
  if (saveTimer > 0 && (saveTimer -= dt) <= 0) Rules.save(state);
  if (mode === 'close') {
    closeup.update(dt, tt);
    closeup.render(renderer);
  } else {
    updateAI(dt);
    cat.update(dt, tt); room.update(dt, tt);
    catShadow.position.set(cat.pos.x, .006, cat.pos.z); catShadow.rotation.y = cat.heading; catShadow.scale.set(cat.pose === 'sleep' || cat.pose === 'loaf' ? 1.3 : 1.05, 1, 1.6);
    cam.yaw = damp(cam.yaw, cam.yawT, 6, dt); cam.zoom = damp(cam.zoom, cam.zoomT, 6, dt);
    // 放大时镜头往小猫那边靠
    followT.lerp(new T.Vector3(cat.pos.x, .5, cat.pos.z), 1 - Math.exp(-5 * dt));
    const tgt = cam.target.clone().lerp(followT, clamp((cam.zoom - 1) / .45, 0, 1) * .9);
    camera.position.copy(tgt).addScaledVector(camDir(cam.yaw), cam.dist / cam.zoom); camera.lookAt(tgt);
    if (window.__camOv) { camera.position.copy(window.__camOv[0]); camera.lookAt(window.__camOv[1]); }
    if (ai.petHold && cat.act !== 'pet') cat.setAct('pet');
    renderer.render(scene, camera);
  }
}
resize(); renderIcons(); buildTray();
{ const { lv, frac } = Rules.levelOf(state.total); $('purrFill').style.width = (frac * 100) + '%'; $('purrLv').textContent = lv; }
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (document.hidden) { Rules.save(state); sound.pause(); } else if (mode !== 'home') sound.start(); });

// 调试入口：?toy=card 直接进近景；?room 直接进房间
if (DEV.has('room') || DEV.has('toy')) { $('home').hidden = true; mode = 'room'; $('hud').hidden = false; $('tray').hidden = false; if (DEV.get('toy')) enterClose(DEV.get('toy')); }
window.__cozy = { renderer, scene, followT, cat, room, closeup, state, playToy, enterClose, exitClose, goNap, wake, camera, get mode() { return mode; }, addPurr, sound, cam };
