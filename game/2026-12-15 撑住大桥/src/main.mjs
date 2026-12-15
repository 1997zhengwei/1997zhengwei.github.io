// 撑住大桥 — input, HUD, flow (plaza → the hero catches the deck → hold & send cars → bend it back →
// LIVE news freeze frame → medal card), save, dev API.
import { createRound, step, BRAINS, falling, pending, waiting, INTRO, DECK_Y, SAFE_X, clamp, deckY } from './rules.mjs';
import { ORDER, HEROES, STAGES, VEHICLES, UPGRADES, TWIST_NAME } from './data.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';
import { PLAZA } from './camera.mjs';

const $ = (id) => document.getElementById(id);
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'hold-bridge-v1' + (DEV ? '-dev' : '');
const NS = STAGES.length;
let save = { v: 1, muted: false, hero: 2, si: 0, unlocked: 1, stars: [0, 0, 0, 0, 0], coins: 0, total: 0, owned: [0, 0, 1, 0, 0, 0, 0, 0], up: { str: 0, rec: 0, fly: 0, cd: 0 }, seen: {} };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && o.v === 1) {
    save = { ...save, ...o, up: { ...save.up, ...(o.up || {}) }, seen: o.seen || {} };
    save.hero = clamp(save.hero | 0, 0, 7);
    save.si = clamp(save.si | 0, 0, NS - 1);
    save.unlocked = clamp(save.unlocked | 0, 1, NS);
    if (!Array.isArray(save.owned) || save.owned.length !== 8) save.owned = [0, 0, 1, 0, 0, 0, 0, 0];
    if (!Array.isArray(save.stars) || save.stars.length !== NS) save.stars = [0, 0, 0, 0, 0];
  }
} catch {}
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const audio = createAudio(save.muted);
let view;
try {
  view = createView($('world'));
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
const buzz = (p) => {
  try {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p);
  } catch {}
};
const POWER_SVG = {
  pillar: '<svg viewBox="0 0 48 48"><path d="M14 44V18l4-6h12l4 6v26z" fill="#fff"/><path d="M14 26h20M14 35h20M22 12v32" stroke="#c87a5a" stroke-width="2.5"/><path d="M6 8h36" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>',
  ice: '<svg viewBox="0 0 48 48"><g stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M24 5v38M7.5 14.5l33 19M7.5 33.5l33-19"/><path d="M18 8l6 5 6-5M18 40l6-5 6 5" fill="none"/></g></svg>',
  slow: '<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="16" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M24 16v10l7 5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M19 5h10" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/></svg>',
  vine: '<svg viewBox="0 0 48 48"><path d="M6 40c10-2 8-14 18-16s14-10 16-18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M16 28c-6-1-8 4-6 7 4 0 7-3 6-7zM30 18c0-6 5-8 8-6 0 4-3 7-8 6z" fill="#fff"/></svg>',
  shield: '<svg viewBox="0 0 48 48"><path d="M24 4l16 6v12c0 10-7 18-16 22C15 40 8 32 8 22V10z" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="round"/><path d="M14 30l20-10" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
  jet: '<svg viewBox="0 0 48 48"><path d="M24 4c6 6 8 14 6 24h-12c-2-10 0-18 6-24z" fill="#fff"/><path d="M18 28l-6 8h8zM30 28l6 8h-8z" fill="#fff"/><path d="M21 34l3 10 3-10" fill="#ffe27a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>',
  wind: '<svg viewBox="0 0 48 48"><g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M6 18h24a6 6 0 1 0-6-6"/><path d="M6 28h32a6 6 0 1 1-6 6"/><path d="M6 38h14"/></g></svg>',
  strong: '<svg viewBox="0 0 48 48"><path d="M10 30c0-8 4-14 10-16l4 6-4 4 6 2c4-6 10-6 14-2 2 8-2 16-12 18-10 2-18-2-18-12z" fill="#fff"/></svg>',
};
const UP_SVG = {
  str: '<svg viewBox="0 0 24 24"><path d="M4 15c0-4 2-8 6-9l2 3-2 2 4 1c2-3 5-3 7-1 1 5-1 9-7 10-6 1-10-1-10-6z" fill="#ffd2b0" stroke="#1e2b48" stroke-width="1.6"/></svg>',
  rec: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z" fill="#ff6a8a" stroke="#1e2b48" stroke-width="1.6"/><path d="M8 11h3l1-2 2 4 1-2h2" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>',
  fly: '<svg viewBox="0 0 24 24"><path d="M3 9h6M2 13h7M4 17h5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M12 5l9 7-9 7 2-7z" fill="#7ad0ff" stroke="#1e2b48" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  cd: '<svg viewBox="0 0 24 24"><path d="M13 2L5 13h6l-1 9 8-11h-6z" fill="#ffd25a" stroke="#1e2b48" stroke-width="1.6" stroke-linejoin="round"/></svg>',
};
const STAGE_BG = ['linear-gradient(135deg,#ff9a6a,#ffe2b0)', 'linear-gradient(135deg,#1e2a6a,#6a7ad8)', 'linear-gradient(135deg,#4a6a6a,#a8c8b8)', 'linear-gradient(135deg,#c8402e,#ffc86a)', 'linear-gradient(135deg,#5a5ad8,#ff9a7a)'];

let r = null,
  mode = 'plaza',
  slowT = 0,
  slowK = 1,
  endT = 0,
  newsShown = false,
  last = performance.now(),
  lastPassed = -1,
  honkT = 2,
  creakT = 0,
  lastGoT = 0,
  plazaR = null;

// ── input: hold anywhere = push; drag = fly (only when a car is falling or you carry one) ──
const keys = new Set();
let ptr = null,
  goQ = 0,
  powerQ = false;
const world = $('world');
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  if (['KeyQ', 'KeyK', 'ShiftLeft', 'ShiftRight'].includes(e.code)) powerQ = true;
  if (['Enter', 'KeyG', 'KeyE'].includes(e.code) && mode === 'play') goQ++;
  if (mode === 'plaza') {
    if (e.code === 'ArrowLeft') pickHero(-1);
    if (e.code === 'ArrowRight') pickHero(1);
    if (e.code === 'Enter') $('start').click();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  ptr = null;
});
world.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (mode === 'plaza') {
    ptr = { id: e.pointerId, x0: e.clientX, t: performance.now(), swipe: true };
    world.setPointerCapture?.(e.pointerId);
    return;
  }
  if (mode !== 'play' || (ptr && !ptr.swipe)) return;
  const rc = world.getBoundingClientRect();
  ptr = { id: e.pointerId, x0: e.clientX - rc.left, y0: e.clientY - rc.top, x: e.clientX - rc.left, y: e.clientY - rc.top, drag: false };
  world.setPointerCapture?.(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id || ptr.swipe) return;
  const rc = world.getBoundingClientRect();
  ptr.x = e.clientX - rc.left;
  ptr.y = e.clientY - rc.top;
  if(r.hero.mode!=='fly' && !falling(r).length){
    ptr.x0=ptr.x;ptr.y0=ptr.y;ptr.drag=false;
  }else if(Math.hypot(ptr.x-ptr.x0,ptr.y-ptr.y0)>12)ptr.drag=true;
});
const endPointer = (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  if (ptr.swipe && mode === 'plaza') {
    const dx = e.clientX - ptr.x0;
    if (Math.abs(dx) > 40 && performance.now() - ptr.t < 700) pickHero(dx < 0 ? 1 : -1);
  }
  ptr = null;
};
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
function tapBtn(b, fn) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    b.classList.add('down');
    fn();
  });
  const off = () => b.classList.remove('down');
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
}
tapBtn($('powerBtn'), () => (powerQ = true));
tapBtn($('goBtn'), () => mode === 'play' && goQ++);
function input() {
  const h = r.hero;
  let fly = null;
  if (ptr && ptr.drag && (h.mode==='fly'||falling(r).length)) fly = view.unproject(ptr.x, ptr.y);
  let kx = 0,
    ky = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;
  if ((kx || ky) && !fly) fly = { x: (h.mode === 'fly' ? h.x : 0) + kx * 4, y: (h.mode === 'fly' ? h.y : 3) + ky * 4 };
  const g = r.phase === 'play' ? goQ : 0,
    p = powerQ;
  goQ = 0;
  powerQ = false;
  return { hold: !!ptr || keys.has('Space'), fly, go: g, power: p };
}

// ── pops & hints: at most 2 on screen, queued, in two lanes near the top, never over the hero or the cars on the deck ──
const popsEl = $('pops');
const popSeen = {};
let popAct = [],
  popQ = [];
const FONT = (cls) => (cls.includes('big') ? 40 : cls.includes('small') ? 22 : cls.includes('hint') ? 24 : 28);
function pop(text, x, y, cls = '') {
  const now = performance.now();
  if (popSeen[text] > now - 900) return;
  popSeen[text] = now;
  popQ.push({ text, x, cls, t: now, pri: cls.includes('big') || cls.includes('hint') ? 1 : 0 });
  if (popQ.length > 3) popQ.splice(popQ.findIndex((q) => !q.pri) >= 0 ? popQ.findIndex((q) => !q.pri) : 0, 1);
  pumpPops();
}
function blockers() {
  const W = popsEl.clientWidth;
  const side = { l: W - 80, r: W + 10, t: 0, b: 220 }; // host capsule + sound / home buttons
  if (mode !== 'play' || !r) return [side];
  const B = [side, view.heroBox()];
  for (const c of r.cars) {
    if (!(c.st === 'drive' || c.st === 'fall' || c.st === 'carried') || c.passed || c.x < -14) continue;
    const a = view.project(c.x - c.len, c.y, view.LANE),
      b = view.project(c.x, c.y + 2.0, view.LANE);
    B.push({ l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), t: Math.min(a.y, b.y), b: Math.max(a.y, b.y) });
  }
  return B;
}
function pumpPops() {
  const now = performance.now();
  popAct = popAct.filter((p) => p.until > now);
  while (popAct.length < 2 && popQ.length) {
    const p = popQ.shift();
    if (now - p.t > 1600) continue;
    const W = popsEl.clientWidth,
      H = popsEl.clientHeight;
    const fs = FONT(p.cls);
    const w = Math.max(40, [...p.text].length * fs * 0.98),
      hh = fs * 1.3;
    const lanes = [H * 0.17, H * 0.245, H * 0.32].filter((y) => !popAct.some((a) => Math.abs(a.y - y) < 30));
    const B = blockers();
    const hit = (x, y) => B.some((b) => x + w / 2 > b.l - 6 && x - w / 2 < b.r + 6 && y + hh / 2 > b.t - 6 && y - hh / 2 < b.b + 6) || popAct.some((a) => Math.abs(a.y - y) < hh && Math.abs(a.x - x) < (a.w + w) / 2);
    let best = null;
    const x0 = clamp(p.x ?? W / 2, w / 2 + 6, W - w / 2 - 6);
    for (const y of lanes) {
      for (const x of [x0, W / 2, w / 2 + 8, W - w / 2 - 8]) {
        if (!hit(x, y)) {
          best = [x, y];
          break;
        }
      }
      if (best) break;
    }
    if (!best) {
      popQ.unshift(p);
      break;
    }
    const el = document.createElement('div');
    el.className = 'pop ' + p.cls;
    el.textContent = p.text;
    el.style.left = best[0] + 'px';
    el.style.top = best[1] + 'px';
    popsEl.appendChild(el);
    const life = p.cls.includes('hint') ? 2100 : 1100;
    setTimeout(() => el.remove(), life);
    popAct.push({ x: best[0], y: best[1], w, until: now + life });
  }
}
function popWorld(text, x, y, z, cls) {
  const s = view.project(x, y, z);
  if (!s.behind) pop(text, s.x, s.y, cls);
}
function popHero(text, cls = '') {
  const b = view.heroBox();
  pop(text, (b.l + b.r) / 2, b.t, cls);
}
let bannerT = 0;
function banner(text) {
  const el = $('banner');
  const H = HEROES[r.hero.i];
  el.style.setProperty('--hc', H.col);
  el.querySelector('i').innerHTML = POWER_SVG[H.power];
  el.querySelector('b').textContent = text;
  el.hidden = false;
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => (el.hidden = true), 950);
}
// operation hints: each shows at most twice, ever (saved)
function hint(key, text, max = 2) {
  save.hints = save.hints || {};
  if ((save.hints[key] || 0) >= max) return;
  save.hints[key] = (save.hints[key] || 0) + 1;
  persist();
  pop(text, popsEl.clientWidth / 2, 0, 'hint');
}
function slow(k, t) {
  slowK = k;
  slowT = t;
}
function flash() {
  $('flash').classList.add('on');
  setTimeout(() => $('flash').classList.remove('on'), 60);
}
function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}

function emit(e, o) {
  view.event(e, o, r);
  const h = r.hero;
  switch (e) {
    case 'load':
      audio.fx('creak', { k: 0.4 + o.c.w * 0.2 });
      audio.fx('thud', { w: o.c.w });
      buzz(12);
      break;
    case 'grab':
      audio.fx('land');
      audio.fx('groan');
      slow(0.3, 0.6);
      flash();
      buzz(60);
      popHero('撑住！', 'big gold');
      break;
    case 'start':
      if (!save.seen.hold) $('holdHint').hidden = false;
      if (r.S.twist) setTimeout(() => mode === 'play' && pop('⚠ ' + TWIST_NAME[r.S.twist], popsEl.clientWidth / 2, popsEl.clientHeight * 0.34, 'hint red'), 900);
      break;
    case 'go':
      audio.fx('honk', { f: 300 + (o.c.id % 4) * 40, two: o.n >= 2 });
      lastGoT = r.time;
      buzz(10);
      if (o.n >= 3) popWorld('贪心×' + o.n, -9, DECK_Y + 3, 0.5, 'gold');
      if (o.c.kind === 'train') pop('火车来了！', popsEl.clientWidth / 2, popsEl.clientHeight * 0.3, 'big red');
      save.seen.go = 1;
      break;
    case 'pass': {
      audio.fx('save', { k: Math.min(6, o.wave - 1) });
      if (o.c.via === 'hero') popWorld('谢谢英雄！', SAFE_X + 3, DECK_Y + 3, 0.5, 'pink');
      else if (o.wave >= 2) popWorld('连过×' + o.wave, SAFE_X + 2.5, DECK_Y + 3.2, 0.5, 'gold');
      else if (o.c.clean) popHero('稳过 +2','small gold');
      else if (o.c.id % 3 === 0) popWorld(['谢谢！', '加油！', '♥'][o.c.id % 2], SAFE_X + 2.5, DECK_Y + 3.2, 0.5, 'pink');
      setTimeout(() => audio.fx('cheer'), 200);
      break;
    }
    case 'wave':
      audio.fx('coin');
      pop('+' + o.b, popsEl.clientWidth - 90, popsEl.clientHeight * 0.36, 'gold');
      break;
    case 'skid':
      audio.fx('screech');
      popWorld('要滑了！', o.c.x - o.c.len / 2, o.c.y + 2.6, 0.5, 'small red');
      break;
    case 'slide':
      audio.fx('screech');
      audio.fx('gasp');
      if (!save.seen.fly) slow(0.35, 0.7);
      else slow(0.6, 0.3);
      hint('fly', '拖过去 接住！', 3);
      break;
    case 'letgo':
      audio.fx('whoosh');
      $('holdHint').hidden = true;
      break;
    case 'catch':
      audio.fx('catch');
      slow(0.25, 0.55);
      flash();
      buzz(30);
      popHero('接住了！', 'big gold');
      save.seen.fly = 1;
      if (!o.first) break;
      setTimeout(() => hint('drop', '放到对岸 ➡', 2), 500);
      break;
    case 'drop':
      audio.fx('land');
      setTimeout(() => hint('back', '快回去撑住！', 2), 200);
      break;
    case 'back':
      audio.fx('punch');
      audio.fx('groan');
      break;
    case 'splash':
      audio.fx('splash');
      buzz(60);
      popWorld('扑通！', o.c.x - o.c.len / 2, 2.2, 2, 'big red');
      if (!o.quiet) setTimeout(() => popWorld('没事～', o.c.x - o.c.len / 2, 1.2, 2, 'small'), 700);
      break;
    case 'buckle':
      audio.fx('groan');
      audio.fx('creak', { k: 1 });
      buzz(90);
      popHero('撑不住了…', 'big red');
      setTimeout(() => hint('rest', '松手 回口气', 2), 500);
      break;
    case 'power': {
      audio.fx('power');
      banner(HEROES[h.i].pname + '！');
      flash();
      slow(0.3, 0.35);
      buzz(40);
      if (o.kind === 'wind' && o.got.length) setTimeout(() => popWorld('呼——！', 2, DECK_Y + 4, 0.5, 'big'), 300);
      break;
    }
    case 'gustWarn':
      audio.fx('warn');
      pop('阵风！', popsEl.clientWidth / 2, popsEl.clientHeight * 0.3, 'big red');
      break;
    case 'gust':
      audio.fx('whoosh');
      break;
    case 'finale':
      audio.fx('gasp');
      slow(0.4, 1.6);
      $('holdHint').hidden = true;
      $('goBtn').hidden = $('powerBtn').hidden = true;
      popHero('起——！', 'big gold');
      break;
    case 'snap':
      audio.fx('snap');
      buzz([40, 40, 80]);
      flash();
      setTimeout(() => audio.fx('cheer'), 200);
      setTimeout(() => audio.fx('cheer'), 700);
      break;
    case 'sunk':
      audio.fx('splash');
      audio.fx('collapse');
      buzz(120);
      popHero('咕噜咕噜…', 'big red');
      $('goBtn').hidden = $('powerBtn').hidden = true;
      break;
    case 'end':
      onEnd(o);
      break;
  }
}

// ── HUD ──
const tagsEl = $('tags');
let tagEls = [];
function tag(i, cls, html, x, y) {
  let el = tagEls[i];
  if (!el) {
    el = tagEls[i] = document.createElement('div');
    tagsEl.appendChild(el);
  }
  if (el._c !== cls) {
    el.className = 'tag ' + cls;
    el._c = cls;
  }
  if (el._h !== html) {
    el.innerHTML = html;
    el._h = html;
  }
  el.hidden = false;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
}
const stEl = $('strength'),
  stFill = $('stFill');
function hud(dt) {
  const h = r.hero;
  if (r.passed !== lastPassed) {
    $('carN').textContent = r.passed;
    if (lastPassed >= 0) bump($('carChip'));
    lastPassed = r.passed;
  }
  $('carT').textContent = '/' + r.total;
  const t = Math.max(0, Math.floor(r.time - INTRO));
  $('timeN').textContent = t+' / '+r.S.par+'s';
  $('timeChip').classList.toggle('late', t > r.S.par);
  // strength bar: shakes harder with the load
  const st = h.st;
  stFill.style.width = (st * 100).toFixed(1) + '%';
  stFill.style.background = st > 0.5 ? 'linear-gradient(#9dff7a,#3ac04a)' : st > 0.25 ? 'linear-gradient(#ffe27a,#ffb02e)' : 'linear-gradient(#ff9a8a,#ff3a3a)';
  const sh = h.pushing ? h.strain * 7 + 1 : h.mode === 'buckle' ? 6 : 0;
  stEl.style.transform = sh ? `translate(${(Math.random() - 0.5) * sh}px,${(Math.random() - 0.5) * sh}px)` : '';
  stEl.classList.toggle('low', st < 0.25);
  stEl.classList.toggle('buckle', h.mode === 'buckle');
  $('stLoad').style.width = clamp(r.load / 8, 0, 1) * 100 + '%';
  $('sinkWarn').hidden = !(r.sag > 0.68 && r.phase === 'play');
  // power button
  const b = $('powerBtn');
  const cd = h.cd / h.cdMax;
  b.style.setProperty('--cd', cd.toFixed(3));
  const cool = cd > 0.01 || !!h.pw;
  if (b.classList.contains('cool') && !cool) {
    b.classList.remove('ready');
    void b.offsetWidth;
    b.classList.add('ready');
    audio.fx('tap');
  }
  b.classList.toggle('cool', cool);
  // go button
  const q=waiting(r),wq=q.length;
  const n=pending(r).length,fall=falling(r).length;
  const info=$('dispatch');
  info.hidden=r.phase!=='play';
  const msg= h.mode==='fly'?(h.carry.length?'拖到右岸':'松手回位'):fall?'拖向落车':h.mode==='buckle'?'力竭 · 等回气':r.gustWarn||r.gust>0?'阵风 · 暂缓放车':r.sag>r.S.slip0?'按住 · 抬桥':h.st<.29&&!['strong','pillar'].includes(h.pw?.kind)?'松手回气':n?'撑稳 · '+n+'辆在途':!wq?'即将通车':h.pushing?'稳住 · 自动放车':'按住 · 自动放车';
  info.firstElementChild.textContent=q.length?'下辆  '+VEHICLES[q[0].kind].name+'  '+(q[0].w>=3?'重载':q[0].w>=2?'偏重':'轻载'):'末批车辆';
  info.lastElementChild.textContent=msg;
  info.classList.toggle('danger',!!fall||r.sag>r.S.slip0||h.st<.29);
  $('goBtn').querySelector('b').textContent=n?'加放':'放车';
  $('goN').textContent = wq;
  $('goBtn').disabled=!wq || n>=5 || !!fall || h.mode !== 'hold' || r.phase!=='play';
  $('goBtn').classList.toggle('off',$('goBtn').disabled);
  // hold hint: until the first push, and whenever the deck sinks while nobody pushes
  if (h.pushing && !save.seen.hold) {
    save.seen.hold = 1;
    $('holdHint').hidden = true;
    if(r.si===0)hint('go','绿灯加放',1);
  }
  if (save.seen.hold) {
    save.hints = save.hints || {};
    const want = r.sag > 0.45 && h.mode === 'hold' && !h.pushing && r.phase === 'play' && (save.hints.holdAgain || 0) < 2;
    if (want && $('holdHint').hidden) save.hints.holdAgain = (save.hints.holdAgain || 0) + 1;
    $('holdHint').hidden = !want;
  }
  // in-world tags: falling cars, where to put a caught car, the way back
  let ti = 0;
  const hb = view.heroBox();
  const T = (cls, html, x, y, z) => {
    const s = view.project(x, y, z);
    if (s.behind || s.y < 70 || s.y > popsEl.clientHeight - 20) return;
    tag(ti++, cls, html, clamp(s.x, 24, popsEl.clientWidth - 24), s.y);
  };
  if (r.phase === 'play') {
    for (const c of falling(r)) T('sos', '!', c.x - c.len / 2, c.y + 2.2, view.LANE + c.z);
    if (h.carry.length) T('pin hot', '⬇', SAFE_X + 2.6, DECK_Y + 3.4, 0.5);
    else if (h.mode === 'fly' && !falling(r).length) T('pin back hot', '💪', 0, deckY(0, r.sag) - 0.6, 0.5);
    for (const c of r.cars) if (c.st === 'drive' && !c.passed && c.slip > 0.35) T('sos warn', '!', c.x - c.len / 2, c.y + 2.4, view.LANE);
  }
  void hb;
  for (let j = ti; j < tagEls.length; j++) if (tagEls[j]) tagEls[j].hidden = true;
  // honks from the queue when the light stays red, creaks under strain
  honkT -= dt;
  if (honkT <= 0 && r.phase === 'play') {
    honkT = 2.2 + Math.random() * 2.5;
    const wq0 = waiting(r);
    if (wq0.length && r.time - lastGoT > 3) {
      audio.fx('honk', { f: 280 + Math.random() * 120, two: Math.random() < 0.5 });
      const c = wq0[Math.floor(Math.random() * Math.min(3, wq0.length))];
      if (Math.random() < 0.35) popWorld(['滴滴！', '叭叭！', '快点～'][Math.floor(Math.random() * 3)], c.x - c.len / 2, DECK_Y + 2.6, 0.5, 'small');
    }
  }
  creakT -= dt;
  if (creakT <= 0 && h.pushing && (h.strain > 0.3 || h.st < 0.5)) {
    creakT = 1.5 - (1 - h.st) * 0.6;
    audio.fx('hmm', { k: Math.max(h.strain, 1 - h.st) });
    if (h.strain > 0.4) audio.fx('creak', { k: h.strain });
  }
}

// ── start screen ──
function plazaRound() {
  plazaR = createRound({ si: save.si, hero: save.hero, seed: 3 });
  view.buildVehicles(plazaR);
}
function heroUI() {
  const H = HEROES[save.hero];
  document.documentElement.style.setProperty('--hero', H.col);
  $('rank').textContent = '力量 '+H.force;
  $('heroName').textContent = H.name;
  $('heroName').style.color = H.col;
  $('heroPower').textContent = H.pname;
  $('skillTip').textContent=['6秒稳桥，车速提升70%','5秒减缓下沉与打滑','石柱撑桥5秒，恢复35%体力','7秒内桥面减负65%','7秒护送滑车到对岸','托桥6秒，飞行加速70%','送走桥上和落下的车，回气50%','6秒不耗力，恢复50%体力'][save.hero];
  const dots = $('dots');
  if (!dots.children.length)
    ORDER.forEach(i => {
      const h = HEROES[i];
      const d = document.createElement('i');
      d.style.background = h.col;
      d.addEventListener('click', () => {
        save.hero = i;
        afterPick();
      });
      dots.appendChild(d);
    });
  [...dots.children].forEach((d, j) => {
    const i = ORDER[j];
    d.classList.toggle('on', i === save.hero);
    d.classList.toggle('lk', !save.owned[i]);
  });
  const owned = save.owned[save.hero];
  const st = $('start');
  st.classList.toggle('locked', !owned);
  const bLocked = save.si + 1 > save.unlocked;
  st.innerHTML = owned ? (bLocked ? '先过上一关' : '撑住！') : `🔒 <i class="coin"></i> ${H.cost}`;
  st.style.opacity = owned && bLocked ? 0.6 : 1;
  $('powerIc').innerHTML = POWER_SVG[H.power];
  const S = STAGES[save.si];
  const card = $('bCard');
  card.classList.toggle('locked', bLocked);
  card.querySelector('b').textContent = S.name;
  card.querySelector('small').textContent = '★'.repeat(save.stars[save.si]) + '☆'.repeat(3 - save.stars[save.si]) + '  ' + S.q.length + '辆 · ' + S.par+'秒';
  card.style.background = STAGE_BG[save.si];
  const ups = $('ups');
  ups.innerHTML = '';
  for (const U of UPGRADES) {
    const lv = save.up[U.id] || 0;
    const b = document.createElement('button');
    const max = lv >= 3;
    const cost = U.cost[lv];
    b.className = max ? 'max' : save.coins < cost ? 'cant' : '';
    b.setAttribute('aria-label', U.name);
    b.innerHTML = `${UP_SVG[U.id]}<span class="pips">${[0, 1, 2].map((j) => `<u class="${j < lv ? 'on' : ''}"></u>`).join('')}</span><small>${max ? 'MAX' : `<i class="coin"></i>${cost}`}</small>`;
    b.addEventListener('click', () => {
      audio.unlock();
      if (max || save.coins < cost) {
        audio.fx('tap');
        b.classList.add('shake');
        return;
      }
      save.coins -= cost;
      save.up[U.id] = lv + 1;
      audio.fx('coin');
      persist();
      heroUI();
    });
    ups.appendChild(b);
  }
  $('coinN').textContent = save.coins;
  $('fansN').textContent = save.total;
}
function afterPick() {
  audio.unlock();
  audio.fx('tap');
  persist();
  view.setStatue(save.hero, save.total);
  heroUI();
}
function pickHero(d) {
  save.hero = ORDER[(ORDER.indexOf(save.hero) + d + 8) % 8];
  afterPick();
}
function pickB(d) {
  save.si = (save.si + d + NS) % NS;
  audio.fx('tap');
  persist();
  plazaRound();
  heroUI();
}
$('prev').addEventListener('click', () => pickHero(-1));
$('next').addEventListener('click', () => pickHero(1));
$('bPrev').addEventListener('click', () => pickB(-1));
$('bNext').addEventListener('click', () => pickB(1));
$('start').addEventListener('click', () => {
  audio.unlock();
  const H = HEROES[save.hero];
  if (!save.owned[save.hero]) {
    if (save.coins >= H.cost) {
      save.coins -= H.cost;
      save.owned[save.hero] = 1;
      audio.fx('coin');
      flash();
      persist();
      heroUI();
    } else {
      audio.fx('tap');
      const s = $('start');
      s.classList.remove('shake');
      void s.offsetWidth;
      s.classList.add('shake');
    }
    return;
  }
  begin();
});

function begin() {
  if (mode !== 'plaza' && mode !== 'result') return;
  if (!save.owned[save.hero] || save.si + 1 > save.unlocked) return;
  audio.unlock();
  audio.play(true);
  r = createRound({ si: save.si, hero: save.hero, up: save.up, seed: (Math.random() * 1e9) | 0 });
  view.buildVehicles(r);
  goQ=0;powerQ=false;
  mode = 'play';
  endT = 0;
  newsShown = false;
  lastPassed = -1;
  lastGoT = 0;
  ptr = null;
  $('intro').hidden = true;
  $('result').hidden = true;
  $('news').hidden = true;
  $('hud').hidden = false;
  $('strength').style.visibility = '';
  $('powerBtn').hidden = false;
  $('goBtn').hidden = false;
  $('home').hidden = false;
  $('holdHint').hidden = true;
  document.documentElement.style.setProperty('--hero', HEROES[save.hero].col);
  tagsEl.innerHTML = '';
  tagEls = [];
  view.update(r, 0, 'play', {});
  view.snap();
}
function toPlaza() {
  mode = 'plaza';
  slowT=0;popQ=[];popAct=[];popsEl.replaceChildren();$('banner').hidden=true;
  $('result').hidden = true;
  $('news').hidden = true;
  $('hud').hidden = true;
  $('powerBtn').hidden = true;
  $('goBtn').hidden = true;
  $('home').hidden = true;
  $('holdHint').hidden = true;
  $('intro').hidden = false;
  tagsEl.innerHTML = '';
  tagEls = [];
  ptr = null;
  audio.play(false);
  plazaRound();
  view.setStatue(save.hero, save.total);
  view.snap();
  heroUI();
}
$('home').addEventListener('click', () => {
  audio.fx('tap');
  toPlaza();
});
$('toHome').addEventListener('click', () => {
  audio.fx('tap');
  toPlaza();
});
$('again').addEventListener('click', () => {
  audio.fx('tap');
  mode = 'result';
  begin();
});

let pendingRes = null;
function onEnd(res) {
  mode = 'end';
  endT = 0;
  pendingRes = res;
  audio.fx('jingle');
  setTimeout(() => audio.fx('cheer'), 300);
  $('powerBtn').hidden = true;
  $('goBtn').hidden = true;
  $('holdHint').hidden = true;
  $('strength').style.visibility = 'hidden';
  ptr = null;
  tagsEl.innerHTML = '';
  tagEls = [];
  const si = r.si;
  save.stars[si] = Math.max(save.stars[si], res.n);
  save.coins += res.coins;
  save.total += res.passed;
  res.newB = res.n >= 1 && si + 1 === save.unlocked && si + 1 < NS;
  if (res.newB) save.unlocked = si + 2;
  persist();
}
function showNews() {
  newsShown = true;popAct=[];popQ=[];popsEl.replaceChildren();$('banner').hidden=true;
  const res = pendingRes;
  flash();
  audio.fx('punch');
  $('news').hidden = false;
  const H = HEROES[r.hero.i];
  $('newsHead').textContent = res.why==='time'?'救援时间到！':res.sunk ? `${H.name} 泡在海里了！` : `${H.name} 撑住了大桥！`;
  $('newsSub').textContent = `突发 · ${r.S.name} · ${res.passed} 辆车安全通过`;
  $('hud').hidden = true;
  const ended=r;setTimeout(()=>{if(r===ended && mode==='end')showResult();},1300);
}
function showResult() {
  const res = pendingRes;
  mode = 'result';
  $('runStats').textContent='稳过 '+res.clean+' 辆　最长连过 '+res.maxWave+' 辆';
  $('resN').textContent = res.passed;
  $('resPct').textContent = res.passed + '/' + res.total;
  $('resWet').textContent = res.wet ? '落水 ' + res.wet : '无车落水';
  $('resTime').textContent = Math.round(res.time) + '″/' + res.par + '″';
  [...$('resStars').children].forEach((d, j) => d.classList.toggle('on', res.stars[j]));
  res.stars.forEach((s, j) => s && setTimeout(() => audio.fx('star', { k: j }), 250 + j * 200));
  $('resCoins').querySelector('b').textContent = '+' + res.coins;
  $('newB').hidden = !res.newB;
  if (res.newB) $('newB').querySelector('b').textContent = STAGES[r.si + 1].name;
  const next = res.newB || (res.n >= 1 && r.si + 1 < save.unlocked);
  $('again').textContent = next && r.si + 1 < NS ? '下一座！' : '再撑一次';
  if (next && r.si + 1 < NS) save.si = r.si + 1;
  persist();
  $('result').hidden = false;
}

const ICON_ON = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12q4 4 0 8M24.5 8.5q8 7.5 0 15"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12l7 8M28 12l-7 8"/></svg>';
const muteUI = () => ($('mute').innerHTML = save.muted ? ICON_OFF : ICON_ON);
$('mute').addEventListener('click', () => {
  save.muted = !save.muted;
  audio.unlock();
  audio.setMute(save.muted);
  if (!save.muted) audio.play(mode === 'play');
  persist();
  muteUI();
});
muteUI();
plazaRound();
view.setStatue(save.hero, save.total);
heroUI();

// ── loop ──
let frames = 0,
  fpsT = 0,
  quality = 1;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  advance(dt);
  frames++;
  if ((fpsT += dt) > 2.5) {
    const fps = frames / fpsT;
    if (fps < 40 && quality > 0.6) view.setQuality((quality = Math.max(0.6, quality - 0.2)));
    frames = fpsT = 0;
  }
}
function advance(dt, inp = null) {
  let sdt = dt;
  if (slowT > 0) {
    slowT -= dt;
    sdt = dt * slowK;
  }
  if (mode === 'plaza') {
    view.update(null, dt, 'plaza', { pick: save.hero, fans: Math.min(110, Math.floor(save.total / 3)), si: save.si, fixed: save.stars[save.si] > 0, stars: save.stars, parade: plazaR });
    view.render();
    const sp = view.project(PLAZA.x - 3.2, 0.8, PLAZA.z - 2.9);
    const fe = $('fans');
    fe.style.left = sp.x + 'px';
    fe.style.top = sp.y - 12 + 'px';
    return;
  }
  if (mode === 'play') {
    step(r, sdt, inp || input(), emit);
    audio.tick();
    audio.setTense(r.hero.st < 0.3 || r.sag > 0.5 ? 1 : 0);
  } else if (mode === 'end' || mode === 'result') {
    endT += dt;
    audio.tick();
    if (mode === 'end') {
      if (Math.random() < dt * 3) view.confetti((Math.random() - 0.5) * 12, DECK_Y + 6 + Math.random() * 4, 3, 40);
      if (!newsShown && endT > 1.2) showNews();
    }
  }
  if (!(mode === 'result' && endT > 5)) {
    view.update(r, mode === 'end' && newsShown ? dt * 0.3 : sdt, mode === 'play' ? 'play' : 'end', {});
    view.render();
  }
  if (mode === 'play') hud(dt);
  if (popQ.length) pumpPops();
}
requestAnimationFrame(frame);
addEventListener('resize', () => view.resize());

if (DEV)
  window.__g = {
    get state() {
      return r;
    },
    get mode() {
      return mode;
    },
    get save() {
      return save;
    },
    view,
    go(si) {
      if (si != null) {
        save.si = si;
        save.unlocked = Math.max(save.unlocked, si + 1);
      }
      if (mode !== 'plaza' && mode !== 'result') toPlaza();
      begin();
    },
    home: toPlaza,
    pick(i) {
      save.hero = i;
      save.owned[i] = 1;
      afterPick();
    },
    // tick(sec, {hold, fly:{x,y}, go, power})
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) {
        const g = goQ + (i === 0 ? inp.go | 0 : 0),
          p = powerQ || (i === 0 && !!inp.power);
        goQ = 0;
        powerQ = false;
        advance(1 / 30, mode === 'play' ? { hold: !!inp.hold, fly: inp.fly || null, go: g, power: p } : null);
      }
      $('flash').style.transition = 'none';
      $('flash').classList.remove('on');
      void $('flash').offsetWidth;
      $('flash').style.transition = '';
    },
    auto(kind = 'good') {
      r.ai = kind ? { ...BRAINS[kind], t: 0, seen: -1, sendT: 0, lapse: BRAINS[kind].lapse || 0, lapseT: 3 } : null;
    },
    coins(n) {
      save.coins = n;
      heroUI();
    },
    unlockAll() {
      save.owned = [1, 1, 1, 1, 1, 1, 1, 1];
      save.unlocked = NS;
      heroUI();
    },
    stars(a) {
      save.stars = a;
      heroUI();
    },
    metrics: () => ({ ...view.renderer.info.render }),
    reset() {
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
