// 气球越多飞越高 — input, HUD (chips, goal bar, altitude meter), labels, onboarding, shop,
// autosave, auto quality and the ?dev API (window.__bt).
import { create, step, newSave, toSave, goal, remOf, liftOf, ceilOf, capOf, upCost, upVal, buy, buyHat, liftedCount, placeOf, bunchC, LIFTS, LIFT, LAYERS, COLS, UPGRADES, HATS, FRIENDS, TOP, MOON, BIRD_NAME, layerAt, ceilingOf } from './rules.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'balloon-town-v1' + (DEV ? '-dev' : '');
let save = { ...newSave(), muted: false, tut: 0, seen: {}, layersSeen: [0] };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
} catch {}
let noSave = false;
const persist = () => {
  if (noSave) return;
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
let s = create(save);
view.snap(s);
let mode = 'intro';
const commit = () => {
  save = { ...toSave(s, save) };
  persist();
};
const ICON = { doghouse: '🐶', mailbox: '📮', bench: '🪑', car: '🚗', cow: '🐮', tree: '🍎', house_red: '🏠', house_blue: '🏠', house_yel: '🏠', house_grn: '🏠', fountain: '⛲', bakery: '🥐', firetruck: '🚒', windmill: '🌾', school: '🏫', clock: '🕰️', ferris: '🎡' };
const FR_ICON = { cat: '🐱', kid: '🧒', lamb: '🐑', duck: '🐤', chick: '🐣', bear: '🐻' };
const LAYER_IC = ['🚲', '🏠', '🕰️', '☁️', '🏝️', '🪁', '⭐'];
const COIN = '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9" fill="#ffd23f" stroke="#a5602e" stroke-width="2"/></svg>';
const STAR = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 2.5l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20l1.4-6.4L2.7 9.2l6.5-.7z" fill="#ffd23f" stroke="#a5602e" stroke-width="1.6"/></svg>';
const dot = (c) => `<i style="--c:${COLS[c].hex}"></i>`;

// ── input: a floating stick anywhere; two thumb buttons; keys as a fallback ──
const keys = new Set();
let stick = null,
  holdBtn = false,
  jumpPress = false;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || stick) return;
  audio.unlock();
  const r = game.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
  stickEl.hidden = false;
  stickEl.style.left = x + 'px';
  stickEl.style.top = y + 'px';
  nub.style.transform = '';
  try {
    world.setPointerCapture?.(e.pointerId);
  } catch {}
});
world.addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const r = game.getBoundingClientRect();
  let dx = e.clientX - r.left - stick.x0,
    dy = e.clientY - r.top - stick.y0;
  const max = 48,
    d = Math.hypot(dx, dy);
  if (d > max) {
    stick.x0 += (dx * (d - max)) / d;
    stick.y0 += (dy * (d - max)) / d;
    stickEl.style.left = stick.x0 + 'px';
    stickEl.style.top = stick.y0 + 'px';
    dx = e.clientX - r.left - stick.x0;
    dy = e.clientY - r.top - stick.y0;
  }
  stick.x = dx / max;
  stick.y = dy / max;
  nub.style.transform = `translate(${dx}px,${dy}px)`;
});
const endStick = (e) => {
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  }
};
world.addEventListener('pointerup', endStick);
world.addEventListener('pointercancel', endStick);
let touched = false;
addEventListener('pointerdown', () => (touched = true), true);
addEventListener('keydown', () => (touched = true), true);
const vib = (ms) => {
  if (!touched) return;
  try {
    navigator.vibrate?.(ms);
  } catch {}
};
const hb = $('holdBtn'),
  jb = $('jumpBtn');
hb.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  holdBtn = true;
  hb.classList.add('down');
  try {
    hb.setPointerCapture(e.pointerId);
  } catch {}
  vib(10);
});
const hbUp = () => {
  holdBtn = false;
  hb.classList.remove('down');
};
hb.addEventListener('pointerup', hbUp);
hb.addEventListener('pointercancel', hbUp);
hb.addEventListener('lostpointercapture', hbUp);
jb.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  jumpPress = true;
  jb.classList.add('down');
  setTimeout(() => jb.classList.remove('down'), 120);
  vib(8);
});
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    jumpPress = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  stick = null;
  stickEl.hidden = true;
  hbUp();
});
function input() {
  let x = 0,
    z = 0;
  if (stick) {
    const m = Math.hypot(stick.x, stick.y);
    if (m > 0.16) (x = stick.x), (z = stick.y);
  }
  x += (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  z += (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const hold = holdBtn || keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE') || keys.has('KeyX');
  const inp = { x, z, hold, jump: jumpPress };
  jumpPress = false;
  return inp;
}

// ── altitude meter ──
const meterBar = $('meterBar');
const yToPct = (y) => Math.max(0, Math.min(100, (y / (TOP - 2)) * 100));
LAYERS.forEach((L, i) => {
  const b = document.createElement('i');
  const y1 = i < LAYERS.length - 1 ? LAYERS[i + 1].y : TOP;
  b.style.bottom = yToPct(L.y) + '%';
  b.style.height = yToPct(y1) - yToPct(L.y) + '%';
  b.style.background = L.col;
  b.dataset.i = i;
  meterBar.appendChild(b);
  const ic = document.createElement('span');
  ic.className = 'layIc';
  ic.textContent = LAYER_IC[i];
  ic.style.bottom = yToPct(L.y + 3) + '%';
  ic.dataset.i = i;
  $('meter').appendChild(ic);
});
{
  const ic = document.createElement('span');
  ic.className = 'layIc';
  ic.id = 'moonIc';
  ic.textContent = '🌙';
  ic.style.bottom = yToPct(MOON.y - 4) + '%';
  $('meter').appendChild(ic);
}

// ── HUD ──
let shown = {};
const bump = (el, cls = 'up') => {
  el.classList.remove('up', 'down');
  void el.offsetWidth;
  el.classList.add(cls);
};
function hud() {
  const n = s.bunch.length,
    cap = capOf(s);
  if (n !== shown.n || cap !== shown.cap) {
    if (shown.n != null) bump($('balChip'), n < shown.n ? 'down' : 'up');
    shown.n = n;
    shown.cap = cap;
    $('balN').textContent = n;
    $('balCap').textContent = '/' + cap;
    $('balChip').classList.toggle('full', n >= cap);
  }
  if (s.coins !== shown.coins) {
    if (shown.coins != null && s.coins > shown.coins) bump($('coinChip'));
    shown.coins = s.coins;
    $('coinN').textContent = s.coins;
    $('shopDot').hidden = !UPGRADES.some((u) => upCost(s, u.id) != null && upCost(s, u.id) <= s.coins);
  }
  if (s.stars !== shown.stars) {
    if (shown.stars != null && s.stars > shown.stars) bump($('starChip'));
    shown.stars = s.stars;
    $('starN').textContent = s.stars;
    $('hatDot').hidden = !HATS.some((h) => !s.hats.includes(h.id) && h.cost <= s.stars);
  }
  // meter
  const C = ceilOf(s);
  $('meterMe').style.bottom = yToPct(s.p.y) + '%';
  $('meterY').textContent = Math.round(s.p.y) + 'm';
  $('meterCeil').style.bottom = yToPct(C) + '%';
  $('meterCeil').hidden = C <= 0;
  if (s.best !== shown.best) {
    shown.best = s.best;
    meterBar.querySelectorAll('i').forEach((b) => b.classList.toggle('got', +b.dataset.i <= s.best));
    document.querySelectorAll('.layIc').forEach((b) => b.dataset.i != null && b.classList.toggle('got', +b.dataset.i <= s.best));
  }
  $('moonIc').classList.toggle('got', s.moon);
  goalUI();
}
let goalKey = '';
// The roof and the hand have separate inventories, including after partial deliveries.
let flightUntil = 0;
function dogStage() {
  if (flightUntil > s.t) return 'flight';
  if (s.lift.doghouse.st !== 'ground') return '';
  const o = LIFT.doghouse;
  const dx = Math.max(0, Math.abs(s.p.x - o.x) - o.hw);
  const dz = Math.max(0, Math.abs(s.p.z - o.z) - o.hd);
  const nearby = Math.hypot(dx, dz) <= 2.4;
  const reds = s.bunch.filter(c => c === 'r').length;
  if (nearby && reds && (s.near?.id === o.id && (s.p.ground || s.p.hold))) return 'tie';
  if (reds < remOf(s, o.id).r) return 'collect';
  return nearby ? 'descend' : 'return';
}
function dogGoal(stage) {
  const tied = s.lift.doghouse.tied.r || 0;
  const left = LIFT.doghouse.need.r - tied;
  const held = Math.min(left, s.bunch.filter(c => c === 'r').length);
  const action = {
    collect: held || tied ? '去摊位再拿' + (left - held) + '个红球' : '拖到气球摊，拿3个红球',
    return: '带红球去小狗屋',
    descend: '按住下降，给狗屋绑球',
    tie: '正在给小狗屋绑球',
    flight: '小狗屋飞起来啦！'
  }[stage];
  const progress = stage === 'flight' ? '屋顶已绑 3/3' :
    stage === 'collect' && !tied ? '手上红球 ' + held + '/3' : '屋顶已绑 ' + tied + '/3';
  const key = action + progress;
  if (key === goalKey) return;
  goalKey = key;
  $('goal').hidden = false;
  $('goalIc').textContent = stage === 'collect' ? '🎈' : '🐶';
  $('goalName').textContent = action;
  $('goalNeed').textContent = progress;
}
function goalUI() {
  const stage = dogStage();
  $('goal').classList.toggle('dogGoal', !!stage);
  if (stage) return dogGoal(stage);
  const g = goal(s);
  let key = 'none';
  if (g && g.kind === 'lift') {
    const have = {};
    for (const c of s.bunch) have[c] = (have[c] || 0) + 1;
    key = g.id + JSON.stringify(g.rem) + JSON.stringify(have);
    if (key !== goalKey) {
      const anim = !goalKey.startsWith(g.id);
      goalKey = key;
      $('goal').hidden = false;
      $('goalIc').textContent = ICON[g.id];
      $('goalName').textContent = g.o.name;
      $('goalNeed').innerHTML = Object.keys(g.rem)
        .filter((c) => g.rem[c] > 0)
        .map((c) => `<span class="need ${(have[c] || 0) >= g.rem[c] ? 'ok' : ''}">${dot(c)}${Math.min(have[c] || 0, g.rem[c])}/${g.rem[c]}</span>`)
        .join('');
      if (anim) {
        $('goal').style.animation = 'none';
        void $('goal').offsetWidth;
        $('goal').style.animation = '';
      }
    }
  } else if (g && g.kind === 'moon') {
    if (goalKey !== 'moon') {
      goalKey = 'moon';
      $('goal').hidden = false;
      $('goalIc').textContent = '🌙';
      $('goalName').textContent = '飞到月亮';
      $('goalNeed').innerHTML = '';
    }
  } else if (goalKey !== 'none') {
    goalKey = 'none';
    $('goal').hidden = true;
  }
}

// ── labels over things ──
const labelEls = new Map();
function lab(key, x, y, z, html, cls = '') {
  let el = labelEls.get(key);
  if (!el) {
    el = document.createElement('div');
    $('labels').appendChild(el);
    labelEls.set(key, el);
  }
  const p = view.project(x, y, z);
  const W = game.clientWidth,
    H = game.clientHeight;
  el.className = 'lab ' + cls;
  if (el._h !== html) el.innerHTML = el._h = html;
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  el.style.display = p.behind || p.y < 100 || p.y > H - 10 || p.x < -20 || p.x > W + 20 ? 'none' : '';
  el._live = true;
  return !(p.behind || p.x < 0 || p.x > W || p.y < 100 || p.y > H);
}
function edgeLab(key, x, y, z, html) {
  const p = view.project(x, y, z);
  const W = game.clientWidth,
    H = game.clientHeight;
  const cx = W / 2,
    cy = H / 2;
  let dx = p.x - cx,
    dy = p.y - cy;
  if (p.behind) (dx = -dx), (dy = -dy);
  const k = Math.min((W / 2 - 60) / Math.abs(dx || 1), (H / 2 - 170) / Math.abs(dy || 1));
  let el = labelEls.get(key);
  if (!el) {
    el = document.createElement('div');
    $('labels').appendChild(el);
    labelEls.set(key, el);
  }
  el.className = 'lab edge';
  const ang = Math.atan2(dy, dx);
  const h = `<span style="display:inline-block;transform:rotate(${ang.toFixed(2)}rad)">➜</span>${html}`;
  if (el._h !== h) el.innerHTML = el._h = h;
  el.style.left = cx + dx * Math.min(1, k) + 'px';
  el.style.top = cy + dy * Math.min(1, k) + 'px';
  el.style.display = '';
  el._live = true;
}
function needHtml(id) {
  const rem = remOf(s, id);
  const have = {};
  for (const c of s.bunch) have[c] = (have[c] || 0) + 1;
  return Object.keys(rem)
    .filter((c) => rem[c] > 0)
    .map((c) => `<span class="need ${(have[c] || 0) >= rem[c] ? 'ok' : ''}">${dot(c)}${rem[c]}</span>`)
    .join('');
}
function labels() {
  for (const el of labelEls.values()) el._live = false;
  if (mode === 'play') {
    const P = s.p;
    const g = goal(s);
    const stage = dogStage();
    if (stage && stage !== 'flight') {
      const collect = stage === 'collect';
      const obj = collect ? s.stalls[0] : LIFT.doghouse;
      const name = collect ? '气球摊' : '小狗屋';
      const height = collect ? 5.6 : 4.2;
      if (!lab('first', obj.x, height, obj.z, name, 'tag firstTag'))
        edgeLab('firstEdge', obj.x, height, obj.z, name);
    } else if (!stage && g && g.kind === 'lift') {
      const o = g.o;
      const top = o.id === 'clock' ? 6 : Math.min(o.h, 10);
      const on = lab('goal', o.x, top + 1.2, o.z, `${ICON[o.id]}${needHtml(o.id)}`, 'tag' + (s.near && s.near.id === o.id ? ' near' : ''));
      if (!on && Math.hypot(o.x - P.x, o.z - P.z) > 6) edgeLab('goalE', o.x, top, o.z, ICON[o.id]);
    } else if (g && g.kind === 'moon' && P.y > 120) {
      if (!lab('moon', MOON.x, MOON.y - MOON.r - 2, MOON.z, '🌙', 'tag')) edgeLab('moonE', MOON.x, MOON.y, MOON.z, '🌙');
    }
    if (!stage && s.near && (!g || s.near.id !== g.id)) {
      const o = LIFT[s.near.id];
      lab('near', o.x, Math.min(o.h, 10) + 1.2, o.z, `${ICON[o.id]}${needHtml(o.id)}`, 'tag near');
    }
    // birds about to swoop
    for (const b of s.birds) if (b.st === 'warn' || b.st === 'dive') lab('b' + b.id, b.x, b.y + 1.6, b.z, '!', 'warn');
    for (const st of s.storms) if (st.st === 'warn') lab('z' + st.id, st.sx, Math.min(st.y - 4, P.y + 5), st.sz, '⚡', 'warn');
    // friends calling for help
    for (const f of FRIENDS) {
      if (stage || s.rescued.includes(f.id)) continue;
      const q = placeOf(s, f);
      if (Math.hypot(q.x - P.x, q.z - P.z, (q.y - P.y) * 0.6) < 40) lab('f' + f.id, q.x, q.y + 2.4, q.z, '救我!', 'help');
    }
  }
  for (const el of labelEls.values()) if (!el._live) el.style.display = 'none';
}
// ── hints, pops, toasts, banners ──
const hintQ = [];
let hintT = 0;
function hint(text, t = 1.8) {
  if (hintQ.some((h) => h.text === text) || ($('hint').textContent === text && hintT > 0)) return;
  hintQ.push({ text, t });
}
const once = (k, text, t = 2) => {
  if (save.seen[k]) return false;
  save.seen[k] = 1;
  persist();
  hint(text, t);
  return true;
};
function showHints(dt) {
  if (hintT > 0) {
    if ((hintT -= dt) <= 0) $('hint').hidden = true;
    return;
  }
  const h = hintQ.shift();
  if (!h) return;
  $('hint').textContent = h.text;
  $('hint').hidden = false;
  $('hint').style.animation = 'none';
  void $('hint').offsetWidth;
  $('hint').style.animation = '';
  hintT = h.t;
}
let popN = 0;
function pop(text, x, y, z, cls = '') {
  const p = view.project(x, y, z);
  if (p.behind) return;
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.innerHTML = text;
  el.style.left = Math.max(60, Math.min(game.clientWidth - 60, p.x + ((popN++ % 3) - 1) * 18)) + 'px';
  el.style.top = Math.max(110, p.y) + 'px';
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), cls === 'huge' ? 1650 : 950);
}
let toastT = 0;
function toast(pic, title, text = '') {
  const el = $('toast');
  el.querySelector('.pic').textContent = pic;
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 2.4;
}
let revealT = 0;
function reveal(title, sub, col = '#ff7a8a') {
  const el = $('reveal');
  el.style.setProperty('--lc', col);
  el.querySelector('strong').textContent = title;
  el.querySelector('small').textContent = sub;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = 2.2;
  $('flash').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on')));
}

// ── onboarding: grab 3 → float up → hold 放气 at the dog house → first lift ──
const handEl = $('hand');
function tutorial() {
  const want = tutorialHand();
  if (handEl.hidden !== !want) handEl.hidden = !want;
  if (want && handEl.className !== want) handEl.className = want;
  hb.classList.toggle('glow', want === 'press');
}
function tutorialHand() {
  const stage = dogStage();
  if (mode !== 'play' || !stage || stage === 'flight' || stage === 'tie') return '';
  if (stage === 'descend') {
    const r = hb.getBoundingClientRect(), gr = game.getBoundingClientRect();
    handEl.style.left = r.left - gr.left + r.width * 0.45 + 'px';
    handEl.style.top = r.top - gr.top + r.height * 0.45 + 'px';
    return holdBtn ? '' : 'press';
  }
  if (stick) return '';
  const obj = stage === 'collect' ? s.stalls[0] : LIFT.doghouse;
  const a = view.project(s.p.x, s.p.y + 1, s.p.z), b = view.project(obj.x, 1, obj.z);
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  handEl.style.left = a.x - 10 + 'px';
  handEl.style.top = a.y + 25 + 'px';
  handEl.style.setProperty('--dx', (b.x - a.x) / d * 44 + 'px');
  handEl.style.setProperty('--dy', (b.y - a.y) / d * 44 + 'px');
  return 'drag';
}

// ── events ──
let lastWarn = 0;
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    switch (e.k) {
      case 'pick':
        audio.fx('pick', e);
        if (COLS[e.col].lift >= 2) pop(`+${COLS[e.col].lift}`, e.x, e.y + 2, e.z, 'cool');
        break;
      case 'catch':
        audio.fx('pick', e);
        pop('接住!', e.x, e.y + 2, e.z, 'big');
        once('catch', '小朋友松手了 快接!', 2);
        break;
      case 'swap':
        audio.fx('pick', e);
        pop('换!', e.x, e.y + 2, e.z, 'cool');
        once('swap', '满了会换成更好的', 2.2);
        break;
      case 'pump':
        audio.fx('pick', e);
        break;
      case 'full':
        audio.fx('full');
        pop('满啦!', e.x, e.y + 4, e.z, 'sad');
        once('full', '手满啦 去升级把手', 2.2);
        break;
      case 'tie':
        audio.fx('tie', { i: e.left });
        vib(6);
        break;
      case 'lift': {
        const o = LIFT[e.id];
        audio.fx(o.big ? 'bigLift' : 'lift');
        vib(o.big ? [30, 40, 60] : 30);
        if (e.id === 'doghouse') {
          flightUntil = s.t + 2.8;
          save.tut = 2;
          hintT = revealT = 0;
          hintQ.length = 0;
          $('hint').hidden = $('reveal').hidden = true;
        } else {
          reveal(o.big ? `${o.name}起飞!` : e.n === 1 ? '飞上天啦!' : `${o.name}飞走啦!`, `天空小镇 ${e.n}/${LIFTS.length}`, o.big ? '#9b6bff' : '#4fa8f2');
          setTimeout(() => pop(`${COIN}+${e.coins}`, s.p.x, s.p.y + 4, s.p.z, 'big'), 500);
          setTimeout(() => pop(`${STAR}+${e.stars}`, s.p.x + 1, s.p.y + 5, s.p.z, 'big'), 850);
        }
        audio.setLayers(Math.min(5, Math.ceil(liftedCount(s) / 3)));
        commit();
        break;
      }
      case 'arrive': {
        const o = LIFT[e.id];
        audio.fx('arrive');
        if (o.shop) {
          toast(ICON[o.id], `云上${o.name}开张`, `卖${COLS[o.shop].name}气球`);
        } else toast(ICON[o.id], `${o.name}到天空小镇`, '');
        commit();
        break;
      }
      case 'layer': {
        const L = LAYERS[e.i];
        audio.fx('layer');
        if (!save.layersSeen.includes(e.i)) {
          save.layersSeen.push(e.i);
          if (!dogStage()) reveal(L.name, `新高度!  +${e.bonus} 金币`, L.col);
        }
        break;
      }
      case 'warn':
        if (s.t - lastWarn > 0.6) {
          audio.fx('warn');
          lastWarn = s.t;
        }
        if (!once('bird', `${BIRD_NAME[e.what]}来啦 躲开!`, 1.8)) {
          /* already explained */
        }
        break;
      case 'miss':
        pop('躲开了!', s.p.x, s.p.y + 5, s.p.z, 'cool');
        break;
      case 'pop':
        audio.fx('pop');
        vib(25);
        break;
      case 'hurt':
        pop(e.n > 1 ? `啪×${e.n}!` : '啪!', s.p.x, s.p.y + 5.5, s.p.z, 'sad');
        once('pop', e.cause === 'branch' ? '小心树枝!' : e.cause === 'vane' ? '风向标会戳破!' : e.cause === 'mill' ? '风车叶子!' : e.cause === 'kite' ? '小心风筝!' : e.cause === 'zap' ? '躲开闪电!' : '气球被戳破了!', 1.8);
        break;
      case 'bounce':
        audio.fx('bounce');
        pop('没破!', e.x, e.y, e.z, 'cool');
        break;
      case 'guard':
        audio.fx('guard');
        pop('保镖挡住!', e.x, e.y + 1, e.z, 'cool');
        break;
      case 'fall':
        audio.fx('fall');
        pop('哇啊啊!', s.p.x, s.p.y + 3, s.p.z, 'sad');
        once('fall', '掉下去了 再捡气球!', 2);
        break;
      case 'boing':
        audio.fx('boing');
        pop('嘣~', e.x, e.y + 2, e.z, 'cool');
        break;
      case 'thud':
        audio.fx('thud');
        break;
      case 'jump':
      case 'kick':
        audio.fx('jump');
        break;
      case 'rescue': {
        const f = FRIENDS.find((o) => o.id === e.id);
        audio.fx('rescue');
        toast(FR_ICON[e.id], `${f.name} 跟上啦`, `浮力 +1`);
        pop(`${COIN}+20`, e.x, e.y + 3, e.z, 'big');
        commit();
        break;
      }
      case 'star':
        audio.fx('star');
        pop(`${STAR}+1`, e.x, e.y + 1, e.z, 'big');
        once('star', '星星可以换帽子', 2);
        break;
      case 'zapwarn':
        audio.fx('zapwarn');
        once('zap', '闪电! 快躲开', 1.6);
        break;
      case 'zap':
        audio.fx('zap');
        vib(40);
        break;
      case 'gustwarn':
        once('gust', '大风来了!', 1.6);
        break;
      case 'gust':
        audio.fx('gust');
        pop('呼——', s.p.x - e.dx * 3, s.p.y + 4, s.p.z - e.dz * 3, 'cool');
        break;
      case 'slip':
        pop('嗖', e.x, e.y + 1, e.z, 'cool');
        break;
      case 'moon':
        audio.fx('moon');
        vib([40, 60, 40, 60, 120]);
        reveal('到月亮啦!', `${COIN}+500  ${STAR}+10`.replace(/<[^>]+>/g, '') || '+500', '#3a3a8a');
        $('reveal').querySelector('small').textContent = '金币 +500  星星 +10';
        commit();
        break;
    }
  }
  s.ev.length = 0;
}
// contextual nudges that are not tied to a single event
let nudgeT = 0;
function nudges(dt) {
  if (dogStage()) return;
  if ((nudgeT -= dt) > 0) return;
  nudgeT = 1;
  const g = goal(s);
  if (!g || g.kind !== 'lift' || save.tut < 2) return;
  const C = ceilOf(s);
  // the colours it needs grow higher up than you can float
  const LOW = { r: 0, y: 0, b: 8, p: 50, v: 90, g: 140 };
  const hi = Object.keys(g.rem).filter((c) => g.rem[c] > 0 && !s.bunch.includes(c));
  if (hi.length && hi.some((c) => LOW[c] > C + 2)) once('higher' + hi.join(''), '再多拿气球 飞更高', 2.2);
  if (s.coins >= 30 && !save.seen.shopNudge && UPGRADES.some((u) => upCost(s, u.id) <= s.coins)) once('shopNudge', '可以升级啦!', 2);
}

// ── flow ──
function introStats() {
  const n = liftedCount(s);
  $('introStats').textContent = save.played > 20 ? `天空小镇 ${n}/${LIFTS.length}${s.moon ? ' · 到过月亮' : ''}` : '把三个红气球系上屋顶，送小狗屋上天。';
  $('start').textContent = save.played > 20 ? '继续' : '开始';
}
function begin() {
  view.syncBunch(s);
  audio.unlock();
  audio.play(true);
  audio.setLayers(Math.min(5, Math.ceil(liftedCount(s) / 3)));
  mode = 'play';
  for (const id of ['intro', 'shop']) $(id).hidden = true;
  $('hud').hidden = false;
  $('side').hidden = false;
  $('btns').hidden = false;
  shown = {};
  hintQ.length = 0;
  hintT = 0;
  $('hint').hidden = true;
  goalUI();
}
// shop: upgrades (coins) and hats (stars)
let shopTab = 'up';
const UP_ICON = { cap: '✋', helium: '🎈', tough: '🛡️', pump: '💨', guard: '🐦' };
const HAT_ICON = { cap: '🧢', flower: '🌸', chef: '👨‍🍳', propeller: '🚁', crown: '👑', helmet: '🚀' };
function openShop(tab) {
  audio.unlock();
  audio.fx('click');
  shopTab = tab;
  mode = 'shop';
  $('shop').hidden = false;
  holdBtn = false;
  stick = null;
  stickEl.hidden = true;
  drawShop();
}
function drawShop() {
  if (shopTab === 'up') {
    $('shopTitle').textContent = '升级';
    $('shopMoney').innerHTML = `${COIN} ${s.coins}`;
    $('shopList').innerHTML = UPGRADES.map((u) => {
      const L = s.up[u.id] || 0;
      const c = upCost(s, u.id);
      const lv = u.costs.map((_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('');
      const btn = c == null ? '<button disabled>满级</button>' : `<button data-up="${u.id}" ${s.coins < c ? 'disabled' : ''}>${COIN}${c}</button>`;
      return `<div class="upg"><span class="ico">${UP_ICON[u.id]}</span><span><b>${u.name}</b><small>${u.fmt(u.vals[L])}${c != null ? ' → ' + u.fmt(u.vals[L + 1]) : ''}</small><span class="lv">${lv}</span></span>${btn}</div>`;
    }).join('');
  } else {
    $('shopTitle').textContent = '帽子';
    $('shopMoney').innerHTML = `${STAR} ${s.stars}`;
    $('shopList').innerHTML = HATS.map((h) => {
      const own = s.hats.includes(h.id);
      const btn = s.hat === h.id ? '<button class="on" disabled>戴着</button>' : own ? `<button data-hat="${h.id}">戴上</button>` : `<button data-hat="${h.id}" ${s.stars < h.cost ? 'disabled' : ''}>${STAR}${h.cost}</button>`;
      return `<div class="upg"><span class="ico">${HAT_ICON[h.id]}</span><span><b>${h.name}</b></span>${btn}</div>`;
    }).join('');
  }
}
$('shopList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-up],button[data-hat]');
  if (!b) return;
  const ok = b.dataset.up ? buy(s, b.dataset.up) : buyHat(s, b.dataset.hat);
  audio.fx(ok ? 'buy' : 'nope');
  if (ok) {
    vib(15);
    commit();
  }
  shown = {};
  drawShop();
});
$('start').addEventListener('click', begin);
$('shopOpen').addEventListener('click', () => openShop('up'));
$('hatOpen').addEventListener('click', () => openShop('hat'));
$('shopClose').addEventListener('click', () => {
  audio.fx('click');
  $('shop').hidden = true;
  mode = 'play';
});
const ICON_ON = '<svg viewBox="0 0 32 32"><path d="M6 12h5l7-6v20l-7-6H6z" fill="#fff"/><path d="M22 11c2 3 2 7 0 10M25 8c4 5 4 11 0 16" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 32 32"><path d="M6 12h5l7-6v20l-7-6H6z" fill="#fff"/><path d="M22 12l7 8M29 12l-7 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>';
const muteUI = () => ($('mute').innerHTML = save.muted ? ICON_OFF : ICON_ON);
$('mute').addEventListener('click', () => {
  save.muted = !save.muted;
  audio.unlock();
  audio.setMute(save.muted);
  persist();
  muteUI();
});
muteUI();
introStats();

// ── loop ──
let frames = 0,
  fpsT = 0,
  quality = 1,
  last = performance.now(),
  paused = false,
  saveT = 5;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  if (paused) return;
  advance(dt);
  frames++;
  if ((fpsT += dt) > 2.5) {
    const fps = frames / fpsT;
    if (fps < 40 && quality > 0.6) view.setQuality((quality = Math.max(0.6, quality - 0.2)));
    frames = fpsT = 0;
  }
}
function advance(dt, inp = null) {
  if (mode === 'play') {
    step(s, dt, inp || input());
    events();
    view.syncBunch(s);
    audio.tick();
    if (s.gust.st === 'blow') audio.wind(Math.min(1, s.gust.k / 8));
    hud();
    tutorial();
    nudges(dt);
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
  } else if (mode === 'intro') {
    s.t += dt;
  } else audio.tick();
  view.update(s, dt, dogStage());
  view.render();
  labels();
  showHints(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
addEventListener('visibilitychange', () => document.hidden && mode !== 'intro' && commit());
requestAnimationFrame(frame);

if (DEV)
  window.__bt = {
    get s() {
      return s;
    },
    state() {
      return { x: +s.p.x.toFixed(1), y: +s.p.y.toFixed(1), z: +s.p.z.toFixed(1), bunch: s.bunch.join(''), lift: +liftOf(s).toFixed(1), ceil: +ceilOf(s).toFixed(1), coins: s.coins, stars: s.stars, lifted: liftedCount(s), layer: s.layer, mode, tut: save.tut };
    },
    get save() {
      return save;
    },
    view,
    go: begin,
    pause(on = true) {
      paused = on;
    },
    step(ms = 16, inp = null) {
      const n = Math.max(1, Math.round(ms / (1000 / 30)));
      for (let i = 0; i < n; i++) advance(1 / 30, inp ? { x: 0, z: 0, ...inp } : null);
      return this.state();
    },
    teleport(x, y, z) {
      Object.assign(s.p, { x, y, z, vx: 0, vy: 0, vz: 0, fall: false });
      view.snap(s);
      return this.state();
    },
    give(col, n = 1) {
      for (let i = 0; i < n; i++) s.bunch.push(col);
      view.syncBunch(s);
      return this.state();
    },
    coins(n) {
      s.coins += n;
    },
    // finish tying something right now (plays the lift-off)
    lift(id) {
      const o = LIFT[id];
      const L = s.lift[id];
      L.tied = { ...o.need };
      L.st = 'rising';
      L.t = 0;
      s.coins += o.coins;
      s.stars += o.stars;
      s.ev.push({ k: 'lift', id, coins: o.coins, stars: o.stars, x: o.x, y: o.h, z: o.z, n: liftedCount(s) });
    },
    // put the first n things straight into the sky town
    sky(n) {
      LIFTS.slice(0, n).forEach((o) => {
        s.lift[o.id].st = 'sky';
        s.lift[o.id].t = 1;
        s.lift[o.id].tied = { ...o.need };
      });
      s.solidKey = '';
    },
    rescue(...ids) {
      for (const id of ids) if (!s.rescued.includes(id)) s.rescued.push(id);
    },
    clean() {
      for (const id of ['hint', 'toast', 'reveal']) $(id).hidden = true;
      hintQ.length = 0;
      hintT = 0;
      document.querySelectorAll('.pop').forEach((e) => e.remove());
      $('flash').style.transition = 'none';
      $('flash').classList.remove('on');
      void $('flash').offsetWidth;
      $('flash').style.transition = '';
      $('reveal').hidden = true;
    },
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
