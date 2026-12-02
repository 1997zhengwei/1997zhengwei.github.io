import { tr, dawnLine } from './locale.mjs';
// 入口：输入、流程（封面 → 关卡 → 结算）、HUD、气泡、音效触发
import * as R from './rules.mjs';
import { createWorld } from './scene.mjs';
import { makeSound } from './sound.mjs';
import { atPost, inSteam, secondsActive, STAMP_SECONDS } from './second-route.mjs';

const $ = id => document.getElementById(id);
const app = $('app'), canvas = $('stage');
const save = R.loadSave();
const qs = new URLSearchParams(location.search);
if (qs.has('unlock')) save.stars = save.stars.map(v => Math.max(v, 1));
const sound = makeSound(save.muted);
const world = createWorld(canvas);

let mode = 'title';                 // title | play | end
let li = firstOpen(), s = null, held = false, pointer = null;
const view = { time: 0, walking: false, demoPhase: 'sleep', endT: 0, wobble: 0, zoom: 1, scared: false };
let stepT = 0, heartT = 0, resultShown = false, hinted = save.seenHint;
let bubbleEls = [], menuOpener = null, resultAt = 0;

function firstOpen() { const i = save.stars.findIndex(v => !v); return i < 0 ? 0 : i; }

// ---------- 关卡 ----------
function loadLevel(i, toMode = 'play') {
  cancelHold();
  li = i; s = R.create(i);
  world.load(s); world.snapCamera();
  mode = toMode; held = false; pointer = null; resultShown = false;
  view.endT = 0; view.wobble = 0; view.scared = false;
  setMenuVisible(false);
  $('pops').replaceChildren();
  const play = toMode === 'play';
  $('title').hidden = play; $('hud').hidden = !play; $('ctrl').hidden = !play;
  $('lvNum').textContent = s.lv.id; $('lvName').textContent = tr(s.lv.name);
  $('cookieRow').hidden = !play || !s.cookies.length;
  $('cookieRow').innerHTML = s.cookies.map(() => '<i></i>').join('');
  $('hand').hidden = !(play && !hinted);
  // 每个看守一个气泡（手电筒的不用）
  $('bubbles').innerHTML = ''; bubbleEls = s.lv.watchers.map(w => {
    const el = document.createElement('div'); el.className = 'bub'; if (R.carriesLight(w)) el.hidden = true;
    $('bubbles').appendChild(el); return el;
  });
  sound.restart();
}

// ---------- 输入 ----------
function press() {
  if (mode !== 'play' || !s || !$('levels').hidden) return;
  sound.unlock();
  if (s.status === 'ready') { R.start(s); if (!hinted) { hinted = true; save.seenHint = true; R.writeSave(save); $('hand').hidden = true; } }
  if (s.status !== 'playing') return;
  held = true;
}
function release() {
  if (held && s?.status === 'playing' && s.v > .05) { sound.fx('plonk'); }
  held = false;
}
function cancelHold() {
  const id = pointer;
  pointer = null;
  release();
  if (id !== null && app.hasPointerCapture(id)) app.releasePointerCapture(id);
}
app.addEventListener('pointerdown', e => {
  if (e.target.closest('button, #levels, #result, #title')) return;
  if (pointer !== null) return;
  pointer = e.pointerId; try { app.setPointerCapture(pointer); } catch {}
  e.preventDefault(); press();
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) app.addEventListener(ev, e => { if (e.pointerId === pointer) { pointer = null; release(); } });
addEventListener('keydown', e => {
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) $('levels').hidden ? openLevels() : closeLevels();
    return;
  }
  if (!$('levels').hidden) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) { if (mode === 'title') start(); else if (mode === 'end' && resultShown) $('rNext').hidden ? again() : next(); else press(); } }
  if (e.code === 'KeyR' && mode !== 'title') again();
});
addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release(); });
addEventListener('blur', cancelHold);
document.addEventListener('visibilitychange', () => { cancelHold(); last = performance.now(); sound.visibility(document.hidden); });
app.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 按钮 ----------
function start() { sound.unlock(); sound.fx('tap'); loadLevel(li); }
$('startBtn').onclick = start;
$('levelsBtn').onclick = () => { sound.unlock(); sound.fx('tap'); openLevels(); };
$('menuBtn').onclick = () => { sound.fx('tap'); openLevels(); };
$('levelsClose').onclick = () => { sound.fx('tap'); closeLevels(); };
$('rAgain').onclick = again;
$('rNext').onclick = next;
function again() { sound.fx('tap'); loadLevel(li); }
function next() { sound.fx('tap'); if (li + 1 < R.LEVELS.length) loadLevel(li + 1); else openLevels(); }
function refreshSound() { $('soundBtn').classList.toggle('off', sound.muted); }
$('soundBtn').onclick = () => { sound.setMuted(!sound.muted); save.muted = sound.muted; R.writeSave(save); refreshSound(); sound.fx('tap'); };
refreshSound();

function setMenuVisible(open) {
  $('levels').hidden = !open;
  $('result').hidden = open || !resultShown || mode !== 'end';
  for (const id of ['title', 'hud', 'ctrl', 'result']) $(id).inert = open;
}
function closeLevels() {
  setMenuVisible(false);
  last = performance.now();
  if (menuOpener?.getClientRects().length) menuOpener.focus({ preventScroll: true });
  menuOpener = null;
}
function openLevels() {
  if (!$('levels').hidden) return;
  menuOpener = document.activeElement;
  cancelHold();
  const grid = $('grid'); grid.innerHTML = '';
  R.LEVELS.forEach((lv, i) => {
    const b = document.createElement('button'), open = R.unlocked(save, i), st = save.stars[i];
    b.className = 'lv' + (open ? '' : ' lock') + (i === li ? ' cur' : '');
    b.innerHTML = open ? `<b>${lv.id}</b><small>${tr(lv.name)}</small><span class="st">${'★'.repeat(st)}<span class="no">${'★'.repeat(3 - st)}</span></span>` : `<b>🔒</b><small>${tr(lv.name)}</small>`;
    b.onclick = () => { if (!open) { b.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }], { duration: 80, iterations: 3 }); return; } sound.fx('tap'); loadLevel(i); };
    grid.appendChild(b);
  });
  setMenuVisible(true);
  (grid.querySelector('.cur:not(.lock)') || $('levelsClose')).focus({ preventScroll: true });
}

// ---------- 飘字 ----------
function pop(text, x, y, cls = '') {
  const el = document.createElement('div'); el.className = 'pop ' + cls; el.textContent = tr(text);
  el.style.left = x + 'px'; el.style.top = y + 'px'; $('pops').appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function popAtSanta(text, cls) { const p = world.screenOf(world.level.santa.root, 2.1); pop(text, p.x, p.y, cls); }

// ---------- 事件 ----------
function onEvent(ev) {
  const W = world.level;
  switch (ev.e) {
    case 'chime': sound.fx('cuckoo'); break;
    case 'steam': sound.fx('vapor'); break;
    case 'stamp': sound.fx('stamp'); popAtSanta(tr('已盖邮戳 ') + s.stampCount + '/' + s.lv.stamps.length, 'gold'); break;
    case 'warn': {
      const w = s.lv.watchers[ev.i];
      sound.fx(w.type === 'grandpa' ? 'grandpaWarn' : 'warn');
      break;
    }
    case 'look': sound.fx('look'); heartT = 0; break;
    case 'safe': sound.fx('safe'); break;
    case 'close': sound.fx('close'); popAtSanta('好险！', 'gold'); view.wobble = .6; break;
    case 'bump': sound.fx('bump'); popAtSanta('叮叮！', 'red big'); world.shake(.6); view.wobble = 1; break;
    case 'creak': sound.fx('creak', ev.loud); world.creak(); if (ev.loud) popAtSanta('吱——', 'red'); break;
    case 'cat': { sound.fx('cat'); const p = world.screenAt(s.lv.cat.x, .9, s.lv.cat.z); pop('喵！', p.x, p.y, 'red big'); view.wobble = 1; world.shake(.3); break; }
    case 'cookie': {
      sound.fx('cookie'); popAtSanta('+1秒', 'gold');
      const c = W.cookies[ev.i].root.position; world.burst(c.x, .3, c.z, [0xffd65a, 0xfff3dc], 14, { speed: 1.2, up: 2.4 });
      $('cookieRow').children[ev.i]?.classList.add('got');
      break;
    }
    case 'caught': sound.fx('caught'); world.shake(1); end(); break;
    case 'dawn': sound.fx('dawn'); end(); break;
    case 'won': end(); break;
  }
}

function end() {
  mode = 'end'; held = false; view.endT = 0;
  $('ctrl').hidden = true; $('vignette').className = '';
  if (s.status === 'won') {
    const st = R.stars(s); if (st > save.stars[li]) { save.stars[li] = st; R.writeSave(save); }
  }
}

function showResult() {
  resultShown = true;
  resultAt = view.endT;
  const won = s.status === 'won', lastLevel = li + 1 >= R.LEVELS.length;
  $('result').className = won ? '' : 'lose'; $('result').hidden = false;
  const by = s.lv.watchers[s.caughtBy];
  $('rTitle').textContent = won ? (lastLevel ? tr('平安夜全部送完！') : tr('礼物送到啦！')) : s.status === 'caught' ? tr('这棵树有靴子！') : tr('天亮啦……');
  $('rLine').textContent = won ? dawnLine(Math.ceil(R.timeLeft(s))) :
    s.status === 'caught' ? (by?.type === 'soldier' ? tr('锡兵举起灯：“站住，那棵穿靴子的树！”') : by?.type === 'grandpa' ? tr('爷爷推了推眼镜：“圣诞树……会走路？”') : tr('“妈妈！圣诞树长腿了！”')) : tr('第一缕阳光照到了红帽子');
  for (const el of $('rStars').children) el.className = '';
  $('rNext').hidden = !won;
  $('rNext').textContent = lastLevel ? tr('选关') : tr('下一家');
  $('rAgain').className = won ? 'ghost' : 'primary';
  $('rAgain').textContent = won ? tr('再来') : tr('再来一次');
  (won ? $('rNext') : $('rAgain')).focus({ preventScroll: true });
}

// ---------- HUD ----------
let shown = {};
function setText(el, v) { if (el.textContent !== v) el.textContent = v; }
function updateHud() {
  if (!s) return;
  const left = R.timeLeft(s), total = s.lv.time + s.bonus;
  $('dawnFill').style.transform = `scaleX(${Math.max(0, left / Math.max(total, s.lv.time))})`;
  setText($('secs'), String(Math.ceil(left)));
  $('dawn').classList.toggle('urgent', left <= 6 && s.status === 'playing');
  // 按钮状态
  const position = s.route.at(s.s);
  const fog = inSteam(s,position), chime = secondsActive(s.lv.clock,s.beamTime);
  const lit = s.watchers.some(w => R.carriesLight(w) && R.inBeam(w, s.beamTime, position.x, position.z));
  const looking = s.watchers.some(w => w.phase === 'look');
  const anyLook = !fog && (lit || (!chime && looking));
  const fogFading = fog && (lit || looking) && secondsActive(s.lv.steam,s.beamTime)<.5;
  const anyWarn = fogFading || (!fog && (chime ? looking && chime<.5 : s.watchers.some(w => w.phase==='warn')));
  const stamping = atPost(s);
  const state = s.status !== 'playing' && s.status !== 'ready' ? 'tree' : stamping ? 'warn' : anyLook ? 'look' : anyWarn ? 'warn' : held ? 'go' : 'tree';
  const hb = $('holdBtn');
  if (hb.dataset.state !== state) hb.dataset.state = state;
  hb.classList.toggle('held', held);
  let label = s.status === 'ready' ? (anyLook ? '等光扫开…' : '按住走') : anyLook ? (held ? '快松手！' : '别动…') : anyWarn ? (held ? '松手！' : '要来了…') : held ? '踮脚走…' : '按住走';
  if (s.status==='playing') {
    if (stamping) label=held?'松手盖戳':tr('盖戳中 ')+Math.min(99,Math.floor(s.stampTime/STAMP_SECONDS*100))+'%';
    else if (!anyLook && !anyWarn && fog) label='借雾前进';
    else if (!anyLook && !anyWarn && chime && looking) label='趁钟响，走！';
  }
  setText($('holdText'), tr(label));
  const hint=$('roomHint');
  hint.hidden=!s.lv.hint || s.t>2.8;
  if (!hint.hidden) setText(hint,tr(s.lv.hint));
  // 红色边缘：有人在看（走着 → 危险）
  const v = $('vignette'), vc = s.status === 'playing' && anyLook ? (held ? 'danger' : 'watch') : '';
  if (v.className !== vc) v.className = vc;
  // 气泡
  s.lv.watchers.forEach((w, i) => {
    const el = bubbleEls[i]; if (!el || R.carriesLight(w)) return;
    const sw = s.watchers[i];
    const phase = s.status === 'ready' ? view.demoPhase : (s.status === 'caught' && s.caughtBy === i) ? 'look' : sw.phase;
    let cls, txt;
    if (phase === 'sleep') { const d = s.status === 'ready' ? 'deep' : R.sleepDepth(sw); cls = d; txt = d === 'deep' ? 'Z Z Z' : 'z…'; }
    else if (phase === 'warn') { cls = 'warn'; txt = w.type === 'grandpa' ? '嗯…？' : '吱呀…'; }
    else { cls = 'look'; txt = s.status === 'caught' ? '！！' : '谁？'; }
    if (chime && phase!=='sleep' && s.status!=='caught') { cls='deep'; txt='听！布谷♪'; }
    if (!s.lv.creaks && cls === 'light') { cls = 'deep'; txt = 'Z Z Z'; }   // 没有嘎吱地板的关卡不用区分深浅睡
    if (el.dataset.c !== cls) { el.dataset.c = cls; el.className = 'bub ' + cls; }
    setText(el, tr(txt));
    const p = world.screenOf(world.level.watchers[i].anchor, .45);
    const W = app.clientWidth, half = el.offsetWidth / 2 + 6;
    el.style.left = Math.max(half, Math.min(W - half, p.x)).toFixed(1) + 'px'; el.style.top = Math.max(el.offsetHeight + 70, p.y).toFixed(1) + 'px';
    el.style.opacity = mode === 'title' ? '0' : '';
  });
}

// ---------- 主循环 ----------
let last = performance.now();
function frame(now, manual) {
  if (!manual) requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now;
  if ((document.hidden && !manual) || !$('levels').hidden) return;
  view.time += dt;
  if (s) {
    if (s.status === 'playing') {
      let left = dt; while (left > 1e-6) { const d = Math.min(left, 1 / 120); R.advance(s, d, held).forEach(onEvent); left -= d; if (s.status !== 'playing') break; }
      if (s.status === 'playing') {
        const anyLook = s.watchers.some(w => !R.carriesLight(w) && w.phase === 'look');
        sound.music(dt, anyLook || s.watchers.some(w => w.phase === 'warn'));
        if (s.moving) { stepT -= dt; if (stepT <= 0) { stepT = .3; sound.fx('step'); } } else stepT = .05;
        if (anyLook) { heartT -= dt; if (heartT <= 0) { heartT = held ? .38 : .7; sound.fx('heart'); } }
      }
    } else if (s.status === 'ready') {
      s.beamTime += dt;
      const a = view.time % 7; view.demoPhase = a < 4 ? 'sleep' : a < 5 ? 'warn' : 'look';
      if (mode === 'title') sound.music(dt, false);
    }
    view.walking = s.status === 'playing' ? s.moving : (mode === 'title' && view.demoPhase === 'sleep' && view.time % 7 > 1.2);
    view.wobble = Math.max(0, view.wobble - dt * 1.5);
    if (mode === 'end') {
      const previous = view.endT;
      view.endT += dt;
      if (s.status === 'won') {
        if (previous < .25 && view.endT >= .25) sound.fx('drop');
        if (previous < .7 && view.endT >= .7) sound.fx('won');
        if (resultShown) {
          for (let i = 0; i < R.stars(s); i++) {
            const at = resultAt + .25 + i * .26;
            if (previous < at && view.endT >= at) {
              $('rStars').children[i].classList.add('on');
              sound.fx('star', i);
            }
          }
        }
      }
      if (s.status === 'won' && view.endT > .75 && !view.burst) {
        view.burst = true; const [x, z] = s.lv.target;
        world.burst(x, 2.8, z, [0xffd65a, 0xff6a5a, 0x7fd6ff, 0x9dff8a, 0xffffff], 60, { speed: 2.6, up: 3, size: .16, life: 1.6 });
      }
      if (!resultShown && view.endT > (s.status === 'won' ? 2.1 : 1.5)) showResult();
    } else view.burst = false;
    world.frame(dt, s, view);
    updateHud();
  }
}

addEventListener('resize', () => world.resize());
new ResizeObserver(() => world.resize()).observe(app);

// 启动：封面先显示当前关卡的房间
const qLevel = parseInt(qs.get('level') || '', 10);
if (qLevel >= 1 && qLevel <= R.LEVELS.length) loadLevel(qLevel - 1, 'play');
else loadLevel(li, 'title');
requestAnimationFrame(frame);

// 调试
window.__tree = { world, R, get s() { return s; }, save, loadLevel, view, setHeld: v => (v ? press() : release()),
  // 面板隐藏时 rAF 不跑：手动推进 n 帧
  tick(n = 1, ms = 1000 / 60) { for (let i = 0; i < n; i++) { const t = performance.now(); last = t - ms; frame(t, true); } } };
