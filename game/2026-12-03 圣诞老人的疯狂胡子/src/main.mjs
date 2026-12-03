// 入口：流程（封面 → 房间 → 结算 → 下一间）、拖胡子输入、事件演出、HUD
import * as R from './rules.mjs';
import { T, disposeTree } from './kit.mjs';
import { createWorld } from './scene.mjs';
import { createBeard } from './beard.mjs';
import { createSanta } from './santa.mjs';
import { makeGift, animateGift, makeHazard, animateHazard, hazardWorld } from './pieces.mjs';
import { createFx } from './fx.mjs';
import { makeSound } from './sound.mjs';

const $ = id => document.getElementById(id);
const qs = new URLSearchParams(location.search);
const DEV = qs.has('dev');
const SAVE_KEY = 'santa-beard-3d-v1';

// ---------- 存档 ----------
function loadSave() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch {}
  return { room: 1, score: 0, best: 0, muted: false, seed: (Math.random() * 2 ** 31) | 0, hint: false, rewindHint: false, seenHaz: {}, ...s };
}
const save = loadSave();
const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
if (qs.has('room')) save.room = Math.max(1, +qs.get('room') | 0);
if (qs.has('seed')) save.seed = +qs.get('seed') | 0;

const canvas = $('stage');
const world = createWorld(canvas);
const fx = createFx(world.scene);
const santa = createSanta(world.scene);
const beard = createBeard(world.scene);
const sound = makeSound(save.muted);

let s = null, mode = 'title', pieces = null, giftMeshes = new Map(), hazMeshes = [], flights = [];
let grabbing = false, pointerId = null, grabOffset = { x: 0, y: 0 }, queue = [], dirty = true;
let jingleAcc = 0, tug = 0, lastTaut = 0, lastBlocked = 0, lastRewind = 0, visTime = 0, now = 0, firstGrabDone = false;
let hand = { on: false, t: 0 };

// ---------- 房间 ----------
function loadRoom(n, { title = false } = {}) {
  s = R.createState(n, save.seed);
  const info = world.load(s);
  if (pieces) { world.scene.remove(pieces); disposeTree(pieces); }
  pieces = new T.Group(); world.scene.add(pieces);
  giftMeshes.clear(); hazMeshes = []; flights = [];
  for (const g of s.level.gifts) { const m = makeGift(g); pieces.add(m); giftMeshes.set(g.id, m); }
  for (const h of s.hazards) { const m = makeHazard(h); pieces.add(m); hazMeshes.push(m); }
  fx.clear(); fx.setGlows(world.glows);
  beard.setLevel(s.level); beard.setLead(santa.leadPoints()); dirty = true;
  santa.sackReset(); santa.react('reset'); if (title) santa.react('sleep');
  world.openDoor(0);
  visTime = 0; queue = []; grabbing = false; pointerId = null; firstGrabDone = false;
  $('result').hidden = true;
  buildHud(); hud();
  if (!title) introHazards();
}

function introHazards() {
  // 新机关第一次出现：头顶冒个“!”，圣诞老人提醒一句
  const fresh = s.hazards.find(h => R.INTRO[h.kind] === s.room && !save.seenHaz[h.kind]);
  if (!fresh) { if (s.room === 1 && !save.hint) showHand(); return; }
  save.seenHaz[fresh.kind] = 1; writeSave();
  const words = { train: 'Toy train!', blade: 'Scissors!', mouse: 'A mouse!', crate: 'Conveyor!', fan: 'Spinning top!', laser: 'Sparkle gate!' };
  later(.5, () => { say(words[fresh.kind] + ' Careful!', 2.2); tagOn(fresh, 2.6); });
}

// ---------- HUD ----------
function buildHud() {
  $('roomNum').textContent = s.room;
  $('giftRow').innerHTML = s.level.gifts.map(g => `<i class="${g.gold ? 'gold' : ''}" style="--c:${g.color}"></i>`).join('');
}
function hud() {
  const left = Math.max(0, R.remaining(s)) / s.level.budget;
  $('meterFill').style.width = (left * 100).toFixed(1) + '%';
  $('meter').classList.toggle('low', left < .18);
  const icons = $('giftRow').children;
  s.level.gifts.forEach((g, i) => icons[i]?.classList.toggle('got', g.got));
  $('scoreNum').textContent = save.score;
}
function hurtMeter() {
  const m = $('meter'); m.classList.remove('hurt'); void m.offsetWidth; m.classList.add('hurt');
  const h = $('meterHurt'); h.style.transition = 'none'; h.style.opacity = .9; h.style.left = $('meterFill').style.width; h.style.width = '12%';
  requestAnimationFrame(() => { h.style.transition = 'opacity .7s'; h.style.opacity = 0; });
}

// ---------- 世界坐标的 HTML 小东西 ----------
const tmpV = new T.Vector3(), lastChin = new T.Vector3();
function pop(text, wpos, cls = '') {
  const p = world.project(wpos), el = document.createElement('div');
  el.className = 'pop ' + cls; el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  $('pops').appendChild(el); setTimeout(() => el.remove(), 1000);
}
let sayT = 0;
function say(text, dur = 1.3) { const el = $('say'); el.textContent = text; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; sayT = dur; }
let tagT = 0, tagH = null;
function tagOn(h, dur) { tagH = h; tagT = dur; $('tag').textContent = '!'; $('tag').hidden = false; }
function showHand() { hand.on = true; hand.t = 0; $('hand').hidden = false; }
function hideHand() { hand.on = false; $('hand').hidden = true; }

const timers = [];
function later(sec, fn) { timers.push({ t: sec, fn }); }

// ---------- 输入 ----------
function canGrab() { return mode === 'play' && s.status === 'play'; }
canvas.addEventListener('pointerdown', e => {
  sound.unlock();
  if (!canGrab() || pointerId !== null) return;
  const p = world.pick(e.clientX, e.clientY); if (!p) return;
  const tip = R.tip(s);
  let start = null;
  if (R.dist(p, tip) < 1.0) start = tip;
  else {
    const near = R.nearestOnPath(s, p);
    if (near.i >= 0 && near.d < .5) { onEvents(R.retractTo(s, near.i)); start = R.tip(s); sound.fx('zip'); }
  }
  if (!start) { say('Grab the bell!', 1.1); beard.ding(1); return; }
  grabbing = true; pointerId = e.pointerId; grabOffset = { x: start.x - p.x, y: start.y - p.y };
  try { canvas.setPointerCapture(pointerId); } catch {}
  sound.fx('grab'); beard.ding(1.2);
  if (!firstGrabDone) { firstGrabDone = true; }
  if (hand.on) { hideHand(); save.hint = true; writeSave(); }
  e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!grabbing || e.pointerId !== pointerId) return;
  const list = e.getCoalescedEvents?.() || []; if (!list.length) list.push(e);
  for (const v of list) { const p = world.pick(v.clientX, v.clientY); if (p) queue.push({ x: R.clamp(p.x + grabOffset.x, .16, 8.84), y: R.clamp(p.y + grabOffset.y, .16, 9.84) }); }
  if (queue.length > 300) queue.splice(0, queue.length - 300);
  e.preventDefault();
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, e => { if (e.pointerId === pointerId) { grabbing = false; pointerId = null; } });
addEventListener('blur', () => { grabbing = false; pointerId = null; });
document.addEventListener('visibilitychange', () => sound.visibility(document.hidden));
$('app').addEventListener('contextmenu', e => e.preventDefault());

function processQueue() {
  if (!queue.length || s.status !== 'play') { queue.length = 0; return; }
  const batch = queue.splice(0, 80);
  for (const q of batch) {
    if (s.status !== 'play') break;
    // 往回拖：手指落在胡子尖后面一小段上 → 收回
    const near = R.nearestOnPath(s, q, 3);
    if (near.i >= 0 && near.d < .2 && near.arc > .22) { onEvents(R.retractTo(s, near.i)); continue; }
    const before = s.used;
    onEvents(R.move(s, q));
    const moved = s.used - before;
    if (moved > 0) { jingleAcc += moved; if (jingleAcc > .55) { jingleAcc = 0; sound.fx('jingle'); beard.ding(.5); } }
  }
  dirty = true;
}

// ---------- 事件 → 演出 ----------
const HIT_SFX = { train: 'toot', blade: 'snip', mouse: 'squeak', crate: 'thud', fan: 'whirr', laser: 'zap' };
const HIT_SAY = { train: 'My beard!', blade: 'Snip?!', mouse: 'Shoo, mouse!', crate: 'Oof!', fan: 'Whoa-oa!', laser: 'Zap!' };
function onEvents(evs) {
  for (const e of evs) {
    if (e.type === 'gift') {
      const m = giftMeshes.get(e.g.id), wp = m.position.clone().setY(.5);
      fx.emit('sparkle', wp, e.g.gold ? 40 : 24, { power: e.g.gold ? 1.3 : 1 }); fx.emit('ring', wp.clone().setY(.15), 1, { color: e.g.gold ? '#ffd24a' : '#fff0b0' });
      sound.fx(e.g.gold ? 'gold' : 'gift'); later(.12, () => sound.fx(e.g.gold ? 'hoBig' : 'ho'));
      santa.react(e.g.gold ? 'gold' : 'gift'); say(e.g.gold ? 'HO HO HO!' : 'Ho ho!', 1);
      pop(e.g.gold ? '+250' : '+100', wp, e.g.gold ? 'gold' : '');
      flights = flights.filter(f => f.g !== e.g);
      flights.push({ g: e.g, m, from: m.position.clone(), t: 0, dur: .8 }); later(.05, () => sound.fx('fly'));
    } else if (e.type === 'ungift') {
      const m = giftMeshes.get(e.g.id); flights = flights.filter(f => f.g !== e.g);
      m.visible = true; m.position.set(e.g.x - 4.5, 0, e.g.y - 5); m.scale.setScalar(1); m.userData.bob.scale.setScalar(m.userData.s); m.userData.pop = 0;
      m.userData.back = .35; fx.emit('twinkle', m.position, 8);
    } else if (e.type === 'hit') {
      const wp = new T.Vector3(e.at.x - 4.5, .25, e.at.y - 5);
      fx.emit('fluff', wp, 22); fx.emit('sparkle', wp, 6, { color: '#ff8a7a', scale: .8 });
      sound.fx(HIT_SFX[e.h.kind]); later(.08, () => sound.fx('ouch'));
      santa.react('hit', e.h.kind); say(HIT_SAY[e.h.kind], 1.3);
      world.kick(e.h.kind === 'train' ? 1 : .7); hurtMeter(); pop('−' + e.amount.toFixed(1), wp, 'bad');
      if (navigator.vibrate) try { navigator.vibrate(40); } catch {}
    } else if (e.type === 'taut') {
      if (now - lastTaut > .7) {
        lastTaut = now; sound.fx('taut'); santa.react('taut'); say(save.rewindHint ? 'Too far!' : 'Drag back to rewind!', 1.4);
        if (!save.rewindHint) { save.rewindHint = true; writeSave(); }
      }
    } else if (e.type === 'blocked') {
      if (now - lastBlocked > .35) { lastBlocked = now; sound.fx('blocked'); }
    } else if (e.type === 'rewind') {
      if (now - lastRewind > .12) { lastRewind = now; sound.fx('rewind'); }
      santa.react('rewind');
    } else if (e.type === 'win') win();
  }
  hud();
}

function win() {
  mode = 'won'; grabbing = false; pointerId = null; queue.length = 0;
  const r = R.result(s);
  world.openDoor(1); sound.fx('door');
  const door = new T.Vector3(s.level.exit.x - 4.5, .6, -4.6);
  fx.emit('confetti', door, r.all ? 70 : 35, { power: 1.1 }); fx.emit('sparkle', door, 30);
  fx.glowList.forEach(g => { g.mult = 1; });
  santa.react(r.all ? 'win' : 'gift'); later(.25, () => sound.fx(r.all ? 'hoBig' : 'ho'));
  say(r.all ? 'Merry Christmas!' : r.got ? 'Phew! The door!' : 'The gifts…?', 2);
  if (!r.all) later(1.1, () => { santa.react('sad'); for (const g of s.level.gifts) if (!g.got) { const m = giftMeshes.get(g.id); m.userData.shake = 1.2; } });
  save.score += r.award; save.best = Math.max(save.best, save.score); save.room = s.room + 1; writeSave();
  later(r.all ? 1.1 : 1.6, () => showResult(r));
}
function showResult(r) {
  $('result').hidden = false;
  const stars = [...$('stars').children]; stars.forEach(i => { i.className = ''; });
  stars.forEach((el, i) => setTimeout(() => { el.classList.add('show'); if (i < r.stars) { el.classList.add('on'); sound.fx('star', i); } }, 380 + i * 260));
  let shown = 0; const target = r.award, t0 = performance.now();
  const count = () => { const k = Math.min(1, (performance.now() - t0) / 900); shown = Math.round(target * k); $('rScore').textContent = '+' + shown; if (k < 1) requestAnimationFrame(count); };
  count(); hud();
}

// ---------- 转场 ----------
let transit = null;
function goRoom(n) {
  if (transit) return;
  sound.fx('click');
  $('result').hidden = true;
  // 胡子“唰”地收回去
  transit = { t: 0, phase: 'zip', n, total: s.used };
  sound.fx('zip'); santa.react('idle');
}
function stepTransit(dt) {
  if (!transit) return;
  transit.t += dt;
  if (transit.phase === 'zip') {
    R.retractBy(s, Math.max(dt * (transit.total / .45), dt * 6)); dirty = true;
    if (s.path.length <= 1 || transit.t > .6) { transit.phase = 'close'; transit.t = 0; $('iris').classList.add('closed'); }
  } else if (transit.phase === 'close' && transit.t > .5) {
    loadRoom(transit.n); mode = 'play'; transit.phase = 'open'; transit.t = 0;
    requestAnimationFrame(() => $('iris').classList.remove('closed'));
  } else if (transit.phase === 'open' && transit.t > .45) transit = null;
}

// ---------- 按钮 ----------
$('playBtn').onclick = () => {
  sound.unlock(); sound.fx('click');
  $('title').hidden = true; $('hud').hidden = false; $('ctrl').hidden = false;
  santa.react('wake'); sound.fx('wake'); say('Ho? Gifts to deliver!', 1.6);
  mode = 'play';
  later(.7, () => { santa.react('idle'); introHazards(); });
};
$('retryBtn').onclick = () => { if (mode === 'play' && s.status === 'play' && s.path.length > 1) goRoom(s.room); else sound.fx('click'); };
$('rAgain').onclick = () => { save.score -= R.result(s).award; save.room = s.room; writeSave(); goRoom(s.room); };
$('rNext').onclick = () => goRoom(s.room + 1);
const soundBtn = $('soundBtn');
soundBtn.classList.toggle('off', save.muted);
soundBtn.onclick = () => { save.muted = !save.muted; sound.setMuted(save.muted); soundBtn.classList.toggle('off', save.muted); writeSave(); if (!save.muted) { sound.unlock(); sound.fx('click'); } };
addEventListener('keydown', e => {
  if (e.code === 'KeyR' && mode === 'play') $('retryBtn').click();
  if ((e.code === 'Enter' || e.code === 'Space') && mode === 'won' && !$('result').hidden) $('rNext').click();
  if ((e.code === 'Enter' || e.code === 'Space') && mode === 'title') $('playBtn').click();
});

// ---------- 背景雪 ----------
const snowC = $('snow'), sg = snowC.getContext('2d'); let flakes = [];
function resizeSnow() { snowC.width = innerWidth; snowC.height = innerHeight; flakes = Array.from({ length: Math.round(innerWidth * innerHeight / 9000) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: .6 + Math.random() * 2.2, v: 12 + Math.random() * 30, w: Math.random() * 6 })); }
function drawSnow(dt) {
  sg.clearRect(0, 0, snowC.width, snowC.height); sg.fillStyle = '#ffffff';
  for (const f of flakes) { f.y += f.v * dt; f.x += Math.sin(now * .8 + f.w) * 10 * dt; if (f.y > snowC.height + 4) { f.y = -4; f.x = Math.random() * snowC.width; } sg.globalAlpha = .25 + f.r * .18; sg.beginPath(); sg.arc(f.x, f.y, f.r, 0, 7); sg.fill(); }
  sg.globalAlpha = 1;
}

// ---------- 主循环 ----------
function resize() {
  world.resize(); resizeSnow();
  const h = world.renderer.domElement.height;
  fx.setScale(h / 2 / Math.tan(world.camera.fov * Math.PI / 360));
}
addEventListener('resize', resize);

let last = performance.now();
// 掉帧就降分辨率（手机保流畅）
let perfAcc = 0, perfN = 0, dpr = Math.min(devicePixelRatio || 1, 2);
function adapt(rawDt) {
  if (document.hidden || DEV) return;
  perfAcc += rawDt; perfN++;
  if (perfN >= 90) {
    const avg = perfAcc / perfN; perfAcc = 0; perfN = 0;
    if (avg > 1 / 42 && dpr > 1) { dpr = Math.max(1, dpr - .25); world.renderer.setPixelRatio(dpr); resize(); }
  }
}
function frame(tNow) {
  const raw = (tNow - last) / 1000 || 0, dt = Math.min(.05, raw); last = tNow;
  if (raw < .2) adapt(raw);
  step(dt);
  requestAnimationFrame(frame);
}
function step(dt) {
  now += dt;
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
  if (mode === 'play' && s.status === 'play') {
    processQueue();
    onEvents(R.tick(s, dt));
    visTime = s.time;
  } else visTime += dt;
  stepTransit(dt);
  tug = grabbing ? Math.min(1, tug + dt * 4) : Math.max(0, tug - dt * 2);

  // 下巴动了（仰头、受惊）就重新接胡子根
  santa.chin(tmpV); if (tmpV.distanceTo(lastChin) > .025) { lastChin.copy(tmpV); beard.setLead(santa.leadPoints()); dirty = true; }
  if (dirty) { beard.update(s.path, s.level.budget - s.damage); dirty = false; }
  beard.animate(dt, { active: mode === 'play' && s.status === 'play', grabbing, taut: now - lastTaut < .4, hidden: false });
  santa.update(dt, { look: beard.tip.pos, tug });
  for (const m of giftMeshes.values()) {
    animateGift(m, now, dt);
    const u = m.userData;
    if (u.back > 0) { u.back -= dt; const k = 1 - u.back / .35; m.scale.setScalar(Math.max(.01, k)); }
    if (u.shake > 0) { u.shake -= dt; m.rotation.z = Math.sin(now * 30) * .15 * Math.min(1, u.shake); }
  }
  for (const m of hazMeshes) animateHazard(m, visTime, dt);
  // 礼物飞进袋子
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i]; f.t += dt; const k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k);
    const to = santa.sackMouth(tmpV), mid = f.from.clone().lerp(to, .5); mid.y += 2.6;
    const a = f.from.clone().lerp(mid, e), b = mid.clone().lerp(to, e);
    f.m.position.copy(a.lerp(b, e)); f.m.scale.setScalar(1 - e * .55); f.m.rotation.y += dt * 8;
    if (Math.random() < .5) fx.emit('twinkle', f.m.position, 1, { color: f.g.gold ? '#ffd24a' : '#fff2b0' });
    if (k >= 1) { f.m.visible = false; flights.splice(i, 1); santa.sackReceive(); sound.fx('sack'); fx.emit('sparkle', to, 10, { power: .6 }); }
  }
  // 门开着的时候往外冒光点
  if (mode === 'won' && Math.random() < .4) fx.emit('twinkle', new T.Vector3(s.level.exit.x - 4.5 + (Math.random() - .5) * .6, .3, -4.8), 1, { color: '#ffe08a' });
  world.update(dt);
  fx.update(dt);
  world.render();
  drawSnow(dt);
  // 气泡、标记、手势
  if (mode === 'title' && santa.sleeping && sayT <= 0) say('Zzz…', 2.4);
  if (sayT > 0) { sayT -= dt; const p = world.project(santa.headTop(tmpV)); const el = $('say'), half = el.offsetWidth / 2 + 8; el.style.left = R.clamp(p.x, half, innerWidth - half) + 'px'; el.style.top = (p.y - 6) + 'px'; if (sayT <= 0) el.hidden = true; }
  if (tagT > 0) { tagT -= dt; const p = world.project(hazardWorld(tagH, visTime, tmpV).setY(1.05)); const el = $('tag'); el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; if (tagT <= 0) el.hidden = true; }
  if (hand.on) {
    hand.t += dt; const cyc = hand.t % 2.2, k = Math.min(1, Math.max(0, (cyc - .4) / 1.2)), e = k * k * (3 - 2 * k);
    const tip = R.tip(s), g = s.level.gifts.find(g => !g.got) || s.level.exit, route = s.level.route;
    const target = route[Math.min(route.length - 1, 3)];
    const a = world.project(tmpV.set(tip.x - 4.5, 0, tip.y - 5)), b = world.project(new T.Vector3(target.x - 4.5, 0, target.y - 5));
    const el = $('hand'); el.style.left = (a.x + (b.x - a.x) * e) + 'px'; el.style.top = (a.y + (b.y - a.y) * e) + 'px'; el.style.opacity = cyc > 1.9 ? 0 : 1;
  }
}

// ---------- 启动 ----------
loadRoom(save.room, { title: true });
resize();
if (save.room > 1) { $('playTxt').textContent = 'Room ' + save.room; }
if (save.best > 0) $('bestLine').innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>${save.best}`;
requestAnimationFrame(frame);

// 调试/测试钩子
window.__beard = {
  get s() { return s; }, world, beard, santa, fx, save,
  go(n) { loadRoom(n); mode = 'play'; $('title').hidden = true; $('hud').hidden = false; $('ctrl').hidden = false; },
  // 沿算好的路线走 frac 比例（测试截图用）
  walk(frac = 1, stepLen = .12) {
    const pts = s.level.route, upto = Math.max(1, Math.round((pts.length - 1) * frac));
    for (let i = 1; i <= upto && s.status === 'play'; i++) { const a = R.tip(s), b = pts[i], n = Math.max(1, Math.ceil(R.dist(a, b) / stepLen)); for (let k = 1; k <= n && s.status === 'play'; k++) onEvents(R.move(s, { x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })); }
    dirty = true;
  },
  tick(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) step(1 / 60); },
  play() { $('playBtn').click(); },
  to(x, y) { onEvents(R.move(s, { x, y })); dirty = true; },
  ev(list) { onEvents(list); },
};
