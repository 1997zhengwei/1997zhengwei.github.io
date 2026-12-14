// 摩天楼救援 — input, HUD, flow (plaza → landing → rescue → news freeze frame → medal), save, dev API.
import { createRound, step, BRAINS, FH, stairX, HELI_X, fireTop, fireSpan, introGuide, rescueGuide, exitInfo, exitsOn, canThrow, capOf, collapseAt, LAND, clamp } from './rules.mjs';
import { ORDER, freeRoster, nextLocked, HEROES, BUILDINGS, LEGACY_STAGES, KINDS, UPGRADES, HAZARD_NAME } from './data.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';


const $ = (id) => document.getElementById(id);
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'tower-rescue-v1' + (DEV ? '-dev' : '');
let save = { v: 1, muted: false, hero: ORDER[1], bi: 0, unlocked: 1, stars: Array(BUILDINGS.length).fill(0), coins: 0, total: 0, owned: freeRoster(), up: { cap: 0, speed: 0, cd: 0, bag: 0 } };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && o.v === 1) {
    save = { ...save, ...o, up: { ...save.up, ...(o.up || {}) } };
    save.hero = clamp(save.hero | 0, 0, 7);
    if(Array.isArray(o.stars) && o.stars.length===LEGACY_STAGES.length){
      save.bi=LEGACY_STAGES[clamp(o.bi|0,0,LEGACY_STAGES.length-1)];
      save.unlocked=1+LEGACY_STAGES[clamp((o.unlocked|0)-1,0,LEGACY_STAGES.length-1)];
      save.stars=Array(BUILDINGS.length).fill(0);
      LEGACY_STAGES.forEach((to,i)=>save.stars[to]=o.stars[i]);
    }
    save.bi = clamp(save.bi | 0, 0, BUILDINGS.length - 1);
    save.unlocked = clamp(save.unlocked | 0, 1, BUILDINGS.length);
    if (!Array.isArray(save.owned) || save.owned.length !== 8) save.owned = freeRoster();
    // Stored IDs never move. Grant new starters without taking any previous unlock away.
    save.owned = freeRoster().map((free,i)=>Number(free || !!save.owned[i]));
    if (!Array.isArray(save.stars) || save.stars.length !== BUILDINGS.length) save.stars = Array(BUILDINGS.length).fill(0);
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
const SP_ICON = { baby: '👶', grandma: '👵', cat: '🐱', dog: '🐶', patient: '🤕', teacher: '👩‍🏫', bride: '👰', anchor: '🎤', boss: '💼' };
const POWER_SVG = {
  freeze: '<svg viewBox="0 0 48 48"><path d="M27 3L8 28h13l-3 17 22-27H26l6-15Z" fill="white"/></svg>',
  flight: '<svg viewBox="0 0 48 48" fill="#fff"><path d="M24 3 3 23l17-5v17h8V18l17 5zM10 25h5v12h-5zm23 0h5v12h-5zM21 38h6v7h-6z"/></svg>',
  rage: '<svg viewBox="0 0 48 48" fill="#fff"><path d="M7 12h7v13H7zm9-5h7v18h-7zm9-2h7v20h-7zm9 5h7v15h-7zM7 27h14l4 6 6-5h10l-6 10v6H15v-5z"/></svg>',
  vine: '<svg viewBox="0 0 48 48"><path d="M6 40c10-2 8-14 18-16s14-10 16-18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M16 28c-6-1-8 4-6 7 4 0 7-3 6-7zM30 18c0-6 5-8 8-6 0 4-3 7-8 6z" fill="#fff"/></svg>',
  disc: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="none" stroke="#fff" stroke-width="4.5"/><circle cx="24" cy="24" r="8" fill="#fff"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M24 11v3M24 34v3M11 24h3M34 24h3"/></g></svg>',
  jet: '<svg viewBox="0 0 48 48"><path d="M24 4c6 6 8 14 6 24h-12c-2-10 0-18 6-24z" fill="#fff"/><path d="M18 28l-6 8h8zM30 28l6 8h-8z" fill="#fff"/><path d="M21 34l3 10 3-10" fill="#ffe27a" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>',
  wind: '<svg viewBox="0 0 48 48"><g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"><path d="M6 18h24a6 6 0 1 0-6-6"/><path d="M6 28h32a6 6 0 1 1-6 6"/><path d="M6 38h14"/></g></svg>',
  strong: '<svg viewBox="0 0 48 48"><path d="M10 30c0-8 4-14 10-16l4 6-4 4 6 2c4-6 10-6 14-2 2 8-2 16-12 18-10 2-18-2-18-12z" fill="#fff"/></svg>',
};
const UP_SVG = {
  cap: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="3" fill="#ffd2b0" stroke="#1e2b48" stroke-width="1.6"/><circle cx="12" cy="12" r="3" fill="#ffd2b0" stroke="#1e2b48" stroke-width="1.6"/><path d="M6 23c0-4 3-6 6-6s6 2 6 6z" fill="#ff7a6a" stroke="#1e2b48" stroke-width="1.6"/></svg>',
  speed: '<svg viewBox="0 0 24 24"><path d="M3 9h6M2 13h7M4 17h5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M12 5l9 7-9 7 2-7z" fill="#7ad0ff" stroke="#1e2b48" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  cd: '<svg viewBox="0 0 24 24"><path d="M13 2L5 13h6l-1 9 8-11h-6z" fill="#ffd25a" stroke="#1e2b48" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><rect x="2" y="12" width="20" height="9" rx="4" fill="#ffcf3a" stroke="#1e2b48" stroke-width="1.6"/><path d="M8 12V6M16 12V6M5 9l3-4 3 4M13 9l3-4 3 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

let r = null,
  mode = 'plaza',
  slowT = 0,
  slowK = 1,
  endT = 0,
  newsShown = false,
  last = performance.now(),
  heat = 0,
  lastSaved = -1,
  chain = 0,
  chainT = 0;

// ── input ──
const keys = new Set();
let stick = null,
  powerQ = false,
  actQueued = false,
  actHeld = false,
  swipe = null;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b'),
  world = $('world');
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') e.preventDefault();
  if (['KeyQ', 'KeyK', 'ShiftLeft', 'ShiftRight'].includes(e.code) && !e.repeat) powerQ = true;
  if (mode === 'plaza') {
    if (e.code === 'ArrowLeft') pickHero(-1);
    if (e.code === 'ArrowRight') pickHero(1);
    if (e.code === 'Enter') begin();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  stick = null;
  stickEl.hidden = true;
});
world.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (mode === 'plaza') {
    swipe = { x: e.clientX, t: performance.now() };
    return;
  }
  if (mode !== 'play' || stick) return;
  const rc = world.getBoundingClientRect();
  const x = e.clientX - rc.left,
    y = e.clientY - rc.top;
  stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
  stickEl.hidden = false;
  stickEl.style.left = x + 'px';
  stickEl.style.top = y + 'px';
  nub.style.transform = '';
  world.setPointerCapture?.(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const rc = world.getBoundingClientRect();
  let dx = e.clientX - rc.left - stick.x0,
    dy = e.clientY - rc.top - stick.y0;
  const max = 48,
    d = Math.hypot(dx, dy);
  if (d > max) {
    stick.x0 += (dx * (d - max)) / d;
    stick.y0 += (dy * (d - max)) / d;
    stickEl.style.left = stick.x0 + 'px';
    stickEl.style.top = stick.y0 + 'px';
    dx = e.clientX - rc.left - stick.x0;
    dy = e.clientY - rc.top - stick.y0;
  }
  stick.x = dx / max;
  stick.y = dy / max;
  nub.style.transform = `translate(${dx}px,${dy}px)`;
});
const endPointer = (e) => {
  if (swipe && mode === 'plaza') {
    const dx = e.clientX - swipe.x;
    if (Math.abs(dx) > 40 && performance.now() - swipe.t < 700) pickHero(dx < 0 ? 1 : -1);
    swipe = null;
  }
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  }
};
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
function holdBtn(b, down, up) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    b.classList.add('down');
    down();
  });
  const off = () => {
    b.classList.remove('down');
    up?.();
  };
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
}
holdBtn($('powerBtn'), () => (powerQ = true));
holdBtn(
  $('throwBtn'),
  () => { actHeld = actQueued = true; },
  () => (actHeld = false),
);
function input() {
  let sx = 0,
    sy = 0;
  if (stick) {
    sx = stick.x;
    sy = -stick.y;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space')) sy += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) sy -= 1;
  // a mostly-horizontal drag should never trigger stairs or a jump
  if (stick && Math.abs(sy) < Math.abs(sx) * 0.8) sy *= 0.5;
  const p = powerQ, tap = actQueued;
  actQueued = false;
  powerQ = false;
  return { x: clamp(sx, -1, 1), y: clamp(sy, -1, 1), act: tap || actHeld || keys.has('KeyE') || keys.has('KeyJ') || keys.has('Enter'), power: p };
}

// ── pops & hints ──
const popsEl = $('pops');
let lastPop = { t: 0, x: 0, y: 0, n: 0 };
const popSeen = {};
// global rule: no pop / tag may land on the hero's on-screen box (hero + the people tower)
const FONT = (cls) => (cls.includes('big') ? 44 : cls.includes('small') ? 22 : cls.includes('hint') ? 24 : 30);
function clearOfHero(x, y, w, hh, side = 1) {
  if (mode !== 'play' || !r) return [x, y];
  const b = view.heroBox();
  if (!b) return [x, y];
  const hit = (X, Y) => X + w / 2 > b.l - 6 && X - w / 2 < b.r + 6 && Y + hh / 2 > b.t - 6 && Y - hh / 2 < b.b + 6;
  if (!hit(x, y)) return [x, y];
  // first try above the box, then beside it (the side with more room)
  const up = b.t - hh / 2 - 10;
  if (up > 110) return [x, up];
  const W = popsEl.clientWidth;
  const right = b.r + w / 2 + 10,
    left = b.l - w / 2 - 10;
  const goRight = side > 0 ? right + w / 2 < W - 4 || left - w / 2 < 4 : !(left - w / 2 > 4);
  return [goRight ? right : left, y];
}
function pop(text, x, y, cls = '', side = 1) {
  if (mode === 'plaza') return;
  const now = performance.now();
  if (popSeen[text] > now - (text.length <= 3 ? 450 : 900)) return;
  popSeen[text] = now;
  if (now - lastPop.t < 500 && Math.abs(lastPop.x - x) < 160 && Math.abs(lastPop.y - y) < 60) {
    lastPop.n++;
    y = lastPop.y - 46 * lastPop.n;
  } else lastPop = { t: now, x, y, n: 0 };
  lastPop.t = now;
  const fs = FONT(cls);
  const w = Math.max(40, [...text].length * fs * 0.98),
    hh = fs * 1.3;
  [x, y] = clearOfHero(clamp(x, 80, popsEl.clientWidth - 80), clamp(y, 120, popsEl.clientHeight - 60), w, hh, side);
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.textContent = text;
  if (cls.includes('hint') && popsEl.clientWidth<400) {
    el.style.fontSize='17px';
    el.style.left='47%';
  } else el.style.left = clamp(x, w / 2 + 4, popsEl.clientWidth - w / 2 - 4) + 'px';
  el.style.top = clamp(y, 110, popsEl.clientHeight - 60) + 'px';
  popsEl.appendChild(el);
  setTimeout(() => el.remove(), cls.includes('hint') ? 2300 : 1150);
}
function popWorld(text, x, y, z, cls) {
  const s = view.project(x, y, z);
  if (!s.behind) pop(text, s.x, s.y, cls);
}
// above the hero's head, off to one side — never on top of the hero or the tower
function popHero(text, cls = '') {
  const b = view.heroBox();
  if (!b) return;
  const fs = FONT(cls);
  const w = [...text].length * fs * 0.98;
  const side = (b.l + b.r) / 2 < popsEl.clientWidth / 2 ? 1 : -1;
  // leave room for one more person joining the tower and the pop's own float-up
  pop(text, (b.l + b.r) / 2 + side * (w / 2 + 14), b.t - fs * 0.7 - 44, cls, side);
}
// the superpower banner under the HUD chips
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
const hintsSeen = {};
function hint(key, text, max = 2) {
  if ((hintsSeen[key] || 0) >= max || hintsSeen._t > performance.now()) return;
  hintsSeen[key] = (hintsSeen[key] || 0) + 1;
  hintsSeen._t = performance.now() + 2400;
  pop(text, popsEl.clientWidth / 2, popsEl.clientHeight * 0.3, 'hint');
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
  const near = (f) => Math.abs(f - h.f) <= 1;
  switch (e) {
    case 'landed':
      audio.fx('land');
      audio.fx('gasp');
      slow(0.3, 0.55);
      flash();
      if(r.B.tutorial) break;
      setTimeout(() => pop('哇——！', popsEl.clientWidth / 2, popsEl.clientHeight - 150, 'pink'), 450);
      setTimeout(() => mode === 'play' && hint('move', '拖动 → 跑起来', 1), 1300);
      break;
    case 'pick': {
      audio.fx('pick', { n: h.stack.length });
      const k = o.c.kind;
      popHero(o.c.sp ? (SP_ICON[k] || '★') + KINDS[k].name + '！' : '♥', o.c.sp ? 'gold' : 'pink');
      if (o.c.sp) {
        // a short close-up: camera pushes in, they hug the hero, hearts
        view.closeUp(o.c);
        slow(0.45, 0.6);
        const b = view.heroBox();
        if (b)
          [0, 1].forEach((j) =>
            setTimeout(() => {
              const el = document.createElement('div');
              el.className = 'pop big pink';
              el.textContent = '♥';
              el.style.left = (j ? b.r + 24 : b.l - 24) + 'px';
              el.style.top = (b.t + b.b) / 2 - 20 * j + 'px';
              popsEl.appendChild(el);
              setTimeout(() => el.remove(), 1150);
            }, 120 + j * 160),
          );
        audio.fx('catch');
      }
      if (h.stack.length >= capOf(h)) setTimeout(() => popHero('满了！', 'small gold'), 300);

      break;
    }
    case 'catch':
      audio.fx('catch');
      slow(0.22, 0.6);
      flash();
      popHero('接住了！', 'big gold');
      break;
    case 'save': {
      chain = chainT > 0 ? chain + 1 : 0;
      chainT = 1.2;
      audio.fx('save', { k: chain });
      const via = o.via;
      if (exitInfo[via] && !h.stack.length) receipt={via,f:h.f,mark:'✓',action:'已送达',until:r.time+1.15};
      const p = view.heroPos;
      const text = o.c.sp && o.c.bonus ? '★谢谢！' : '谢谢！';
      if (via === 'heli') popWorld(text, HELI_X, r.N * FH + 3, 0, 'pink');
      else if (via === 'ladder') popWorld(text, 8.5, r.ladderF * FH + 2.5, 2, 'pink');
      else if (via === 'bag' || via === 'blown') setTimeout(() => popWorld(text, -11.4, 3, 2, 'pink'), 700);
      else popWorld(text, p.x, p.y + 4, p.z, 'pink');
      if (via === 'bag') {
        view.glance();
        audio.fx('throw');
        setTimeout(() => audio.fx('bounce'), 650);
      }
      setTimeout(() => audio.fx('cheer'), 600);
      if (chain === 3) setTimeout(() => pop(HEROES[h.i].name + '！' + HEROES[h.i].name + '！', popsEl.clientWidth / 2, popsEl.clientHeight - 140, 'gold'), 700);
      break;
    }
    case 'hit':
      audio.fx('hit');
      popHero(o.off.length ? '哎哟！' : '咚！', 'big red');
      if (o.off.length) setTimeout(() => hint('catch', '快接住他们！', 2), 200);
      break;
    case 'block':
      audio.fx('punch');
      popHero('挡住！', 'small');
      break;
    case 'caught':
      audio.fx('caught');
      $('vignette').classList.add('on');
      setTimeout(() => $('vignette').classList.remove('on'), 120);
      popHero(o.why === 'fire' ? '烫烫烫——' : '塌了——', 'big red');
      if (o.n) setTimeout(() => pop('落到气垫上了', popsEl.clientWidth / 2, popsEl.clientHeight * 0.32, 'small'), 600);
      break;
    case 'back':
      popHero('我回来了！', 'small gold');
      break;
    case 'punch':
      audio.fx('punch');
      break;
    case 'smash':
      audio.fx('smash');
      popHero('砰！', 'big gold');
      break;
    case 'miss': popHero(o.msg,'small'); break;
    case 'power': {
      audio.fx('power');
      const H = HEROES[h.i];
      banner(H.pname + '！');
      flash();
      slow(0.25, 0.35);
      break;
    }
    case 'pound':
      audio.fx('pound');
      break;
    case 'vine':
      if (!o.got.length) popHero('够不到…', 'small');
      break;
    case 'ignite':
      if (near(o.f) || o.f === h.f - 2) audio.fx('ignite');
      break;
    case 'warn':
      if (Math.abs(o.f - h.f) <= 1 && h.out <= 0) {
        audio.fx('warn');
        popWorld('要塌了！', h.x, o.f * FH + 2.5, 1, 'red');
      }
      break;
    case 'collapse':
      if (Math.abs(o.f - h.f) <= 3) {
        audio.fx('collapse');
        view.shake(0.6);
      }
      break;
    case 'spawn':
      if (Math.abs(o.c.f - h.f) <= 2) {
        audio.fx('help');
        popWorld('救命！', o.c.x, o.c.f * FH + 2.2, 0.5, 'small');
      }
      break;
    case 'crash':
      if (o.f === h.f) audio.fx(o.kind === 'glass' ? 'glass' : 'crash');
      break;
    case 'gas':
      if (o.f === h.f) audio.fx('gas');
      break;
    case 'elevWarn':
      if (h.f < r.N && Math.abs(h.x) < 3) {
        audio.fx('elev');
        popHero('电梯掉下来了！', 'small red');
      }
      break;
    case 'jump':
      audio.fx('jump');
      break;
    case 'climb':
      audio.fx('climb');
      break;
    case 'end':
      onEnd(o);
      break;
  }
}

// ── HUD ──
let receipt=null;
const gaugeEl = $('gauge');
let gaugeRows = [],
  tagEls = [],
  hudT = 0;
const tagsEl = $('tags');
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
function buildHud() {
  receipt=null;
  actHeld=actQueued=false;
  $('route').hidden=true;
  gaugeEl.innerHTML = '';
  gaugeRows = [];
  for (let f = 0; f <= r.N; f++) {
    const i = document.createElement('i');
    i.appendChild(document.createElement('b'));
    gaugeEl.appendChild(i);
    gaugeRows.push(i);
  }
  const gh = Math.min(15, Math.floor(380 / (r.N + 1)) - 2);
  gaugeRows.forEach((el) => (el.style.height = gh + 'px'));
  $('spChip').innerHTML = r.civs
    .filter((c) => c.sp)
    .map((c) => `<i data-id="${c.id}">${SP_ICON[c.kind] || '★'}</i>`)
    .join('');
  $('spChip').hidden = !r.spTotal;
  lastSaved = -1;
  tagsEl.innerHTML = '';
  tagEls = [];
}
function hud(dt) {
  const h = r.hero;
  if (r.saved !== lastSaved) {
    $('savedN').textContent = r.saved;
    if (lastSaved >= 0) bump($('savedChip'));
    lastSaved = r.saved;
  }
  $('savedT').textContent = '/' + r.total;
  // power button
  const b = $('powerBtn');
  const cd = h.cd / h.cdMax;
  b.style.setProperty('--cd', cd.toFixed(3));
  const cool = h.cd > 0;
  const active = Math.max(h.flight,h.rage,h.strong);
  const label = active>0 ? Math.ceil(active)+'秒' : cool ? Math.ceil(h.cd)+'s' : '';
  if (b.dataset.time!==label) b.dataset.time=label;
  b.classList.toggle('activePower',active>0);
  if (b.classList.contains('cool') && !cool) {
    b.classList.remove('ready');
    void b.offsetWidth;
    b.classList.add('ready');
    audio.fx('tap');
  }
  b.classList.toggle('cool', cool);
  const th = canThrow(r) && mode === 'play';
  if(h.stack.length || h.out>0 || r.time>=receipt?.until) receipt=null;
  const guide=rescueGuide(r) || receipt || introGuide(r);
  const bar=$('route');
  bar.hidden=!guide;
  if(guide){
    const info=guide.via==='learn'?{name:'救人',color:'#087655'}:exitInfo[guide.via] || {name:'飓风',color:'#108671'};
    const name=(!receipt && guide.f>h.f ? (guide.f===r.N?'屋顶':('上'+(guide.f-h.f)+'层'))+' · ':'')+info.name;
    const key=name+guide.action+guide.mark;
    if(bar.dataset.key!==key) {
      bar.dataset.key=key;
      bar.style.setProperty('--exit',info.color);
      bar.children[0].textContent=guide.mark;
      bar.children[1].textContent=name;
      bar.children[2].textContent=guide.action;
    }
  }
  const throwText=h.throwing?'投送中':'投送';
  if(th && $('throwBtn').lastElementChild.textContent!==throwText) $('throwBtn').lastElementChild.textContent=throwText;
  $('throwBtn').hidden = !th;
  if (!th) actHeld = actQueued = false;
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.15;
    const ft = fireTop(r);
    gaugeRows.forEach((el, f) => {
      let cls = f === r.N ? 'roof' : r.gone[f] ? 'gone' : f <= ft ? 'fire' : f === ft + 1 ? 'smoke' : '';
      if (f === (h.out > 0 ? -1 : h.f)) cls += ' me';
      if (r.bags.includes(f) && !r.gone[f]) cls += ' bag';
      if (f === r.ladderF && !r.gone[f]) cls += ' lad';
      if (!receipt && guide?.f===f && guide.via!=='wind') cls += ' targetFloor';
      el.className = cls;
      const n = r.civs.filter((c) => c.f === f && (c.st === 'wait' || c.st === 'panic' || c.st === 'fall'));
      const html = n
        .slice(0, 4)
        .map((c) => (c.sp ? '<u class="sp"></u>' : '<u></u>'))
        .join('');
      const bb = el.firstChild;
      if (bb._h !== html) bb.innerHTML = bb._h = html;
    });
    for (const el of $('spChip').children) {
      const c = r.civs[+el.dataset.id];
      el.classList.toggle('got', c.st === 'saved' && c.bonus);
      el.classList.toggle('lost', c.st === 'lost' || (c.st === 'saved' && !c.bonus));
    }
    $('vignette').classList.toggle('heat', h.f < r.N && h.out <= 0 && (fireSpan(r, h.f) || r.ign[h.f] - r.clock < 2.5));
  }
  // in-world tags: stairs, delivery pins, people calling for help, the stack counter
  let ti = 0;
  const hb = view.heroBox();
  const T = (cls, html, x, y, z) => {
    const s = view.project(x, y, z);
    if (s.behind || s.y < 70 || s.y > popsEl.clientHeight - 20) return;
    // tags hang above their point (translate -50%, -100%): skip any that would cover the hero
    if (hb && s.x + 22 > hb.l && s.x - 22 < hb.r && s.y > hb.t && s.y - 36 < hb.b) return;
    tag(ti++, cls, html, s.x, s.y);
  };
  if (mode === 'play' && h.out <= 0 && r.phase === 'play' && !h.climb) {
    const f = h.f,
      y0 = f * FH;
    if (f < r.N) {
      const sx = stairX(f);
      T('arrow' + (guide && !receipt && guide.f>f ? ' guideUp' : '') + (Math.abs(h.x - sx) < 1.2 ? ' hot' : ''), '▲', sx, y0 + 3.0, -1.6);
    }
    if (f > (r.B.tutorial ? 1 : 0) && !r.gone[f - 1]) {
      const sx = stairX(f - 1);
      T('arrow' + (Math.abs(h.x - sx) < 1.2 ? ' hot' : ''), '▼', sx, y0 + 1.4, 0.4);
    }
    if (r.holes[f] != null && f > 0 && !r.gone[f - 1] && Math.abs(h.x - r.holes[f]) < 2.5) T('arrow' + (Math.abs(h.x - r.holes[f]) < 1 ? ' hot' : ''), '▼', r.holes[f], y0 + 0.9, -1.1);
    // Only real exits on this floor get a label. The route remains visible offscreen.
    for(const via of exitsOn(r,f)){
      const info=exitInfo[via], goal=guide?.via===via && guide.f===f;
      const p=view.project(info.x,y0+3.46,1.2);
      const w=popsEl.clientWidth;
      if(p.behind || p.x < -8 || p.x>w+8 || p.y<146 || p.y>popsEl.clientHeight-36) continue;
      const x=clamp(p.x,via==='bag' && p.y<320 ? 78 : 40,w-40);
      if(hb && x+35>hb.l && x-35<hb.r && p.y>hb.t && p.y-35<hb.b) continue;
      if(p.y<220 && x>w-103) continue;
      tag(ti++,'pin '+via+(goal?' hot':''),info.name,x,p.y);
      tagEls[ti-1].style.setProperty('--exit',info.color);
    }
    for (const c of r.civs) {
      if ((c.st !== 'wait' && c.st !== 'panic') || Math.abs(c.f - f) > 1) continue;
      if (ti > 24) break;
      const x = c.ledge ? Math.sign(c.x) * 8.75 : c.x;
      const y = c.f * FH + (c.ledge ? 1.6 : c.shelf ? 2.4 : 2.0);
      T('sos' + (c.sp ? ' sp' : ''), c.shelf && c.f === f ? '↑' : c.deb >= 0 && r.debris[c.deb].hp > 0 ? '!' : c.sp ? '★' : '!', x, y, c.ledge ? 1.8 : 0.4);
    }
    if (h.stack.length) {
      const p = view.heroPos;
      const full = h.stack.length >= capOf(h);
      if (hb) {
        const right = hb.r + 34 < popsEl.clientWidth - 120;
        tag(ti++, 'count' + (full ? ' full' : ''), `<b>${h.stack.length}/${capOf(h)}</b>`, right ? hb.r + 30 : hb.l - 30, (hb.t + hb.b) / 2 + 14);
      }
      void p;
    }
    // situational hints
    const cat = r.civs.find((c) => c.shelf && c.st === 'wait' && c.f === f && Math.abs(c.x - h.x) < 1.6);
    if (cat) hint('cat', '往上拖 → 跳！', 2);
    const deb = r.debris.find((d) => d.hp > 0 && d.f === f && Math.abs(d.x - h.x) < 1.6);
    if (deb) hint('deb', '一直推 → 砸开！', 2);
    if (!guide && f < r.N && Math.abs(h.x - stairX(f)) < 1.2 && !h.stack.length) hint('stairs', '往上拖 ▲ 上楼', 1);
    if (!guide && f > 0 && Math.abs(h.x - stairX(f - 1)) < 1.2 && !h.stack.length && f === r.N) hint('down', '往下拖 ▼ 下楼', 1);
    if (!guide && h.cd <= 0 && r.time > 14) hint('power', '超能力好了！', 1);
  }
  for (let j = ti; j < tagEls.length; j++) if (tagEls[j]) tagEls[j].hidden = true;
}

// ── start screen ──
function heroUI() {
  const H = HEROES[save.hero];
  document.documentElement.style.setProperty('--hero', H.col);
  $('heroName').textContent = H.name;
  $('heroName').style.color = H.col;
  $('heroPower').textContent = H.pname;
  $('skillTip').textContent = H.tip;
  $('powerBtn').setAttribute('aria-label',H.pname+'，'+H.tip);
  const dots = $('dots');
  if (!dots.children.length)
    ORDER.forEach((i) => {
      const h=HEROES[i];
      const d = document.createElement('i');
      d.title=h.name+' · '+h.pname;
      d.style.background = h.col;
      d.addEventListener('click', () => {
        save.hero = i;
        afterPick();
      });
      dots.appendChild(d);
    });
  [...dots.children].forEach((d, rank) => {
    const i = ORDER[rank];
    d.classList.toggle('on', i === save.hero);
    d.classList.toggle('lk', !save.owned[i]);
  });
  const owned = save.owned[save.hero];
  const st = $('start');
  st.classList.toggle('locked', !owned);
  const bLocked = save.bi + 1 > save.unlocked;
  const next=nextLocked(save.owned);
  const gated=!owned && next!==save.hero;
  st.classList.toggle('gated',gated);
  st.innerHTML=owned ? (bLocked ? '楼宇未解锁' : '出发！') :
    gated ? '先解锁'+HEROES[next].name : '<i class="coin"></i> '+H.cost+' 解锁';
  st.style.opacity = owned && bLocked ? .6 : 1;
  $('powerIc').innerHTML = POWER_SVG[H.power];
  // building card
  const B = BUILDINGS[save.bi];
  const card = $('bCard');
  card.classList.toggle('locked', bLocked);
  card.querySelector('b').textContent = B.name;
  card.querySelector('small').textContent = '★'.repeat(save.stars[save.bi]) + '☆'.repeat(3 - save.stars[save.bi]) + '  ' + (save.bi+1) + '/' + BUILDINGS.length + ' · ' + B.floors + '层';
  card.style.background = ['linear-gradient(135deg,#ff7a4a,#ffd25a)', 'linear-gradient(135deg,#36b5a8,#bff0e8)', 'linear-gradient(135deg,#e48b4e,#ffe7a8)', 'linear-gradient(135deg,#a0343c,#ffb38a)', 'linear-gradient(135deg,#5a3f9a,#e07ab8)', 'linear-gradient(135deg,#14204a,#4f8fd0)'][B.theme];
  // upgrades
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
  save.hero = ORDER[(HEROES[save.hero].rank + d + ORDER.length) % ORDER.length];
  afterPick();
}
function pickB(d) {
  save.bi = (save.bi + d + BUILDINGS.length) % BUILDINGS.length;
  audio.fx('tap');
  persist();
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
    const next = nextLocked(save.owned);
    if (next!==save.hero) {
      save.hero=next;
      afterPick();
      return;
    }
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
  if (!save.owned[save.hero] || save.bi + 1 > save.unlocked) return;
  audio.unlock();
  audio.play(true);
  powerQ=false;
  r = createRound({ bi: save.bi, hero: save.hero, up: save.up, seed: (Math.random() * 1e9) | 0 });
  mode = 'play';
  endT = 0;
  newsShown = false;
  chain = 0;
  $('intro').hidden = true;
  $('result').hidden = true;
  $('news').hidden = true;
  $('hud').hidden = false;
  $('powerBtn').hidden = false;
  $('home').hidden = false;
  document.documentElement.style.setProperty('--hero', HEROES[save.hero].col);
  buildHud();
  view.update(r, 0, 'play', {});
  view.snap();
  const B = r.B;
  if (B.hazard) setTimeout(() => mode === 'play' && pop('⚠ ' + HAZARD_NAME[B.hazard], popsEl.clientWidth / 2, popsEl.clientHeight * 0.36, 'hint red'), 2600);
}
function toPlaza() {
  mode = 'plaza';
  clearTimeout(bannerT);
  $('banner').hidden = true;
  popsEl.replaceChildren();
  $('result').hidden = true;
  $('news').hidden = true;
  $('hud').hidden = true;
  $('powerBtn').hidden = true;
  $('throwBtn').hidden = true;
  $('home').hidden = true;
  $('intro').hidden = false;
  tagsEl.innerHTML = '';
  tagEls = [];
  stick = null;
  stickEl.hidden = true;
  audio.play(false);
  view.setStatue(save.hero, save.total);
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
  $('route').hidden=true;
  endT = 0;
  pendingRes = res;
  slow(0.35, 1.4);
  audio.fx('jingle');
  setTimeout(() => audio.fx('cheer'), 300);
  $('powerBtn').hidden = true;
  $('throwBtn').hidden = true;
  stick = null;
  stickEl.hidden = true;
  tagsEl.innerHTML = '';
  tagEls = [];
  // bank the result
  const bi = r.bi;
  save.stars[bi] = Math.max(save.stars[bi], res.n);
  save.coins += res.coins;
  save.total += res.saved;
  res.newB = res.n >= 1 && bi + 1 === save.unlocked && bi + 1 < BUILDINGS.length;
  if (res.newB) save.unlocked = bi + 2;
  persist();
}
function showNews() {
  newsShown = true;
  const res = pendingRes;
  flash();
  audio.fx('punch');
  $('news').hidden = false;
  $('newsHead').textContent = `${HEROES[r.hero.i].name} 救出 ${res.saved} 人！`;
  $('newsSub').textContent = `突发 · ${r.B.name}${res.why === 'clear' ? ' · 全员撤离' : ' · 大楼倒塌前最后一刻'}`;
  $('hud').hidden = true;
  setTimeout(showResult, 1300);
}
function showResult() {
  const res = pendingRes;
  mode = 'result';
  $('resN').textContent = res.saved;
  $('resPct').textContent = Math.round((res.saved / res.total) * 100) + '%';
  $('resSp').innerHTML = r.civs
    .filter((c) => c.sp)
    .map((c) => (c.st === 'saved' && c.bonus ? SP_ICON[c.kind] : `<span style="filter:grayscale(1);opacity:.4">${SP_ICON[c.kind]}</span>`))
    .join('');
  [...$('resStars').children].forEach((d, j) => d.classList.toggle('on', res.stars[j]));
  res.stars.forEach((s, j) => s && setTimeout(() => audio.fx('star', { k: j }), 250 + j * 200));
  $('resCoins').querySelector('b').textContent = '+' + res.coins;
  $('newB').hidden = !res.newB;
  if (res.newB) $('newB').querySelector('b').textContent = BUILDINGS[r.bi + 1].name;
  const next = res.newB || (res.n >= 1 && r.bi + 1 < save.unlocked);
  $('again').textContent = next && r.bi + 1 < BUILDINGS.length ? '下一栋！' : '再救一栋';
  $('again').onclick = null;
  if (next && r.bi + 1 < BUILDINGS.length) save.bi = r.bi + 1;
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
  chainT -= dt;
  if (mode === 'plaza') {
    view.update(null, dt, 'plaza', { pick: save.hero, fans: Math.min(150, Math.floor(save.total / 2)) });
    view.render();
    return;
  }
  if (mode === 'play') {
    // the landing: slow-mo just before touchdown
    if (r.phase === 'land' && r.time > LAND - 0.35 && r.time - sdt <= LAND - 0.35) slow(0.3, 0.45);
    step(r, sdt, inp || input(), emit);
    audio.tick();
    audio.setTense(r.hero.f < r.N && r.ign[r.hero.f] - r.clock < 4 ? 1 : 0);
  } else if (mode === 'end' || mode === 'result') {
    endT += dt;
    r.endT = endT;
    audio.tick();
    if (mode === 'end') {
      if (Math.random() < dt * 3) view.confetti((Math.random() - 0.5) * 16, r.N * FH * 0.4 + Math.random() * 10, 6, 40);
      if (!newsShown && endT > 2.4) showNews();
    }
  }
  if (!(mode === 'result' && endT > 4.2)) {
    view.update(r, mode === 'end' && newsShown ? 0 : sdt, mode === 'play' ? 'play' : 'end', {});
    view.render();
  }
  if (mode === 'play') hud(dt);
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
    go(bi) {
      if (bi != null) {
        save.bi = bi;
        save.unlocked = Math.max(save.unlocked, bi + 1);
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
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) {
        const p = powerQ;
        powerQ = false;
        advance(1 / 30, { x: 0, y: 0, ...inp, power: p || !!inp.power });
      }
      $('flash').style.transition = 'none';
      $('flash').classList.remove('on');
      void $('flash').offsetWidth;
      $('flash').style.transition = '';
    },
    put(f, x) {
      const h = r.hero;
      h.f = f;
      h.x = x;
      h.y = 0;
      h.climb = null;
      advance(1 / 30, { x: 0, y: 0 });
      view.snap();
    },
    carry(n) {
      const h = r.hero;
      for (const c of r.civs) {
        if (h.stack.length >= n) break;
        if (c.st === 'wait') {
          c.st = 'carried';
          h.stack.push(c.id);
        }
      }
    },
    power() {
      powerQ = true;
    },
    auto(kind = 'good') {
      r.hero.ai = kind ? { ...BRAINS[kind], t: 0, goal: null, jumpT: 0 } : null;
    },
    coins(n) {
      save.coins = n;
      heroUI();
    },
    unlockAll() {
      save.owned = [1, 1, 1, 1, 1, 1, 1, 1];
      save.unlocked = BUILDINGS.length;
      heroUI();
    },
    metrics: () => ({ ...view.renderer.info.render }),
    reset() {
      localStorage.removeItem(KEY);
      location.reload();
    },
  };

