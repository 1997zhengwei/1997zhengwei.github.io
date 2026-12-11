// 拖车贪吃蛇 — input, HUD, labels, menus, events → juice, autosave, dev API.
// Drag anywhere to drive (the truck turns toward the stick and rolls while you hold it).
import { create, step, newSave, toSave, buy, buyLook, upCost, honk, capOf, multOf, chainW, nearestGarage, nextDistrict, districtAt, KIND, KINDS, DISTRICTS, GATES, GARAGES, UPGRADES, PAINTS, DRIVERS, HORNS, CAP, SPEED, GRIP, MAGNET, GLV, CONVOY, START, gateOpen, garageLv, startDeliver } from './world.mjs';
import { createView, CANDY } from './view.mjs';
import { createAudio } from './audio.mjs';
import { drawMini, drawBig } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const Q = new URLSearchParams(location.search);
const DEV = Q.has('dev');
const STILL = Q.has('shot');
const KEY = 'tow-snake-v1' + (DEV ? '-dev' : '');
let save = { ...newSave(), muted: false, tut: 0, seen: {} };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object' && !Q.has('fresh')) save = { ...save, ...o };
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
  view = createView($('world'), { keep: STILL || DEV });
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
let s = create(save);
view.snap(s);
let mode = 'intro';
const commit = () => {
  save = { ...save, ...toSave(s, save) };
  persist();
};
let touched = false;
addEventListener('pointerdown', () => (touched = true), { capture: true });
const buzz = (ms) => {
  if (!touched) return;
  try {
    navigator.vibrate?.(ms);
  } catch {}
};
const COIN_I = '<svg viewBox="0 0 28 28" style="width:17px;height:17px;vertical-align:-3px"><circle cx="14" cy="14" r="11.5" fill="#ffd23f" stroke="#a86a10" stroke-width="2.4"/><path d="M11 10.5h6M14 10.5v8" stroke="#a86a10" stroke-width="2.4" stroke-linecap="round"/></svg>';

// ── input: a floating stick anywhere; keys as a fallback ──
const keys = new Set();
let stick = null,
  hornPress = false,
  moved = 0;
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
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'KeyH') {
    e.preventDefault();
    hornPress = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  stick = null;
  stickEl.hidden = true;
});
$('hornBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  hornPress = true;
  $('hornBtn').classList.add('down');
  setTimeout(() => $('hornBtn').classList.remove('down'), 150);
});
function input() {
  let x = 0,
    z = 0;
  if (stick) {
    const m = Math.hypot(stick.x, stick.y);
    // a held finger with no drag still drives straight on
    if (m > 0.15) (x = stick.x / Math.max(1, m)), (z = stick.y / Math.max(1, m));
    else {
      const yw = s.truck.yaw;
      return { x: Math.sin(yw) * 0.8, z: Math.cos(yw) * 0.8, honk: takeHorn() };
    }
  }
  x += (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  z += (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const m = Math.hypot(x, z);
  if (m > 1) (x /= m), (z /= m);
  const yw = view.yaw,
    c = Math.cos(yw),
    sn = Math.sin(yw);
  return { x: c * x + sn * z, z: -sn * x + c * z, honk: takeHorn() };
}
function takeHorn() {
  const h = hornPress;
  hornPress = false;
  return h;
}

// ── goal: where the arrow points ───────────────────────
let goal = null,
  goalT = 0;
function computeGoal() {
  const T = s.truck;
  if (s.deliv) return null;
  const cap = capOf(s);
  const n = s.chain.length;
  const g = nearestGarage(s, T.x, T.z);
  // the nearest broken car (prefer ones roughly ahead)
  let best = null,
    bd = 1e9;
  for (const c of s.cars) {
    if (c.cool > 0 || !s.unl[districtAt(c.x, c.z)]) continue;
    const dx = c.x - T.x,
      dz = c.z - T.z;
    const ahead = dx * Math.sin(T.yaw) + dz * Math.cos(T.yaw);
    const d = Math.hypot(dx, dz) + (ahead < 0 ? 15 : 0);
    if (d < bd) (bd = d), (best = c);
  }
  const toG = g && n && (n >= cap || (save.tut === 0 && n >= 3) || !best || bd > 90);
  if (toG) return { x: g.x, z: g.z, col: '#5cff8a', kind: 'garage', big: n >= cap };
  if (best) return { x: best.x, z: best.z, col: '#ffd23f', kind: 'car' };
  return g && n ? { x: g.x, z: g.z, col: '#5cff8a', kind: 'garage' } : null;
}

// ── HUD ───────────────────────────────────────────────
let shownCoins = s.coins,
  targetCoins = s.coins,
  lastCoinTxt = -1,
  lastDots = '',
  lastMult = 0,
  lastGoal = '',
  mapT = 0;
const bump = (el, cls = 'up') => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};
const canAfford = () => UPGRADES.some((u) => u.costs[s.up[u.id]] != null && u.costs[s.up[u.id]] <= s.coins);
function hud(dt) {
  if (targetCoins !== s.coins) targetCoins = s.coins;
  const prev = Math.round(shownCoins);
  shownCoins += (targetCoins - shownCoins) * Math.min(1, dt * 3.5);
  if (Math.abs(targetCoins - shownCoins) < 0.6) shownCoins = targetCoins;
  const ct = Math.round(shownCoins);
  if (ct !== lastCoinTxt) {
    lastCoinTxt = ct;
    $('coinN').textContent = ct;
    if (ct > prev) bump($('coinChip'));
  }
  // chain: one dot per winch slot, coloured by the car hooked there
  const cap = capOf(s);
  const n = s.chain.length;
  const key = cap + ':' + s.chain.map((L) => L.k[0]).join('');
  if (key !== lastDots) {
    const grew = n > (lastDots.split(':')[1] || '').length;
    lastDots = key;
    $('dots').innerHTML = Array.from({ length: cap }, (_, i) => (i < n ? `<i class="on" style="--c:${KIND[s.chain[i].k].col}"></i>` : '<i></i>')).join('');
    $('loadTxt').textContent = n ? `${n}/${cap}` : '';
    $('loadBar').classList.toggle('full', n >= cap);
    $('loadBar').classList.toggle('many', cap > 9);
    if (grew) bump($('loadBar'), 'up');
  }
  const mult = multOf(n);
  $('comboChip').hidden = n < 2;
  if (mult !== lastMult) {
    if (mult > lastMult && lastMult) bump($('comboChip'));
    lastMult = mult;
    $('multN').textContent = mult.toFixed(1);
    $('comboChip').classList.toggle('hot', n >= CONVOY);
  }
  // goal pill: the next district (or the garage level when all are open)
  const nd = nextDistrict(s);
  let ic, txt, bar;
  if (s.deliv) (ic = '🔧'), (txt = '修车中…'), (bar = null);
  else if (n >= cap) (ic = '🔧'), (txt = '满了! 去修车厂'), (bar = null);
  else if (nd >= 0) {
    const D = DISTRICTS[nd];
    const prevNeed = nd > 0 ? DISTRICTS[nd - 1].need : 0;
    ic = '🔒';
    txt = `${D.name} ${s.delivered}/${D.need}`;
    bar = (s.delivered - prevNeed) / Math.max(1, D.need - prevNeed);
  } else {
    const lv = s.lvl;
    ic = '🏁';
    txt = lv < GLV.length ? `修车厂 Lv${lv + 1} ${s.delivered}/${GLV[lv]}` : `小镇 ${s.town.length} 辆车`;
    bar = lv < GLV.length ? (s.delivered - GLV[lv - 1]) / (GLV[lv] - GLV[lv - 1]) : null;
  }
  const gk = ic + txt;
  if (gk !== lastGoal) {
    lastGoal = gk;
    $('goalIc').textContent = ic;
    $('goalTxt').textContent = txt;
    $('goal').classList.toggle('nobar', bar == null);
    $('goal').classList.toggle('go', n >= cap);
  }
  if (bar != null) $('goalBar').firstChild.style.width = Math.max(0, Math.min(1, bar)) * 100 + '%';
  if ((mapT -= dt) <= 0) {
    mapT = 0.12;
    drawMini($('minimap'), s, view.yaw, goal);
    const L = 2 * Math.PI * 47;
    $('miniArc').setAttribute('stroke-dasharray', `${((bar == null ? 1 : Math.max(0, Math.min(1, bar))) * L).toFixed(1)} 999`);
    $('shopBtn').querySelector('.dot').hidden = !canAfford();
  }
  // onboarding hand
  const hand = $('hand');
  if (mode === 'play' && save.tut === 0 && moved < 6) {
    hand.hidden = false;
    hand.className = 'drag';
    hand.style.left = '50%';
    hand.style.top = '72%';
  } else hand.hidden = true;
}
// labels over things
const labelEls = new Map();
function label(key, x, y, z, html, cls) {
  let el = labelEls.get(key);
  if (!el) {
    el = document.createElement('div');
    $('labels').appendChild(el);
    labelEls.set(key, el);
  }
  const p = view.project(x, y, z);
  el.className = 'lab ' + (cls || '');
  if (el._h !== html) el.innerHTML = el._h = html;
  el.style.left = p.x + 'px';
  el.style.top = p.y + 'px';
  el.style.display = p.behind || p.y < 120 || p.y > game.clientHeight - 30 || p.x < 10 || p.x > game.clientWidth - 10 ? 'none' : '';
  el._live = true;
}
function labels() {
  for (const el of labelEls.values()) el._live = false;
  if (mode === 'play' || mode === 'still') {
    const T = s.truck;
    for (const g of GATES) {
      if (gateOpen(s, g) || !(s.unl[g.a] || s.unl[g.b])) continue;
      if (Math.hypot(g.x - T.x, g.z - T.z) > 75) continue;
      const di = s.unl[g.a] ? g.b : g.a;
      const need = Math.max(DISTRICTS[g.a].need, DISTRICTS[g.b].need);
      label('g' + g.id, g.x, 9, g.z, `🔒 ${DISTRICTS[di].name}<small>${s.delivered}/${need} 辆</small>`, 'lock');
    }
    if (s.chain.length && !s.deliv)
      for (const gg of GARAGES) {
        if (!s.unl[gg.d] || Math.hypot(gg.x - T.x, gg.z - T.z) > 90) continue;
        label('a' + gg.d, gg.x, 9.5, gg.z, `🔧 ×${multOf(s.chain.length).toFixed(1)}`, 'ok');
      }
  }
  for (const el of labelEls.values()) if (!el._live) el.style.display = 'none';
}
// hints: one at a time, short
const hintQ = [];
let hintT = 0;
function hint(text, t = 1.8) {
  if (hintQ.some((h) => h.text === text) || ($('hint').textContent === text && hintT > 0)) return;
  hintQ.push({ text, t });
}
const once = (k, text, t = 2.2) => {
  save.seen = save.seen || {};
  if (save.seen[k]) return;
  save.seen[k] = 1;
  persist();
  hint(text, t);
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
  el.style.left = Math.max(60, Math.min(game.clientWidth - 60, p.x)) + 'px';
  el.style.top = Math.max(150, Math.min(game.clientHeight - 150, p.y - (popN++ % 3) * 8)) + 'px';
  $('pops').appendChild(el);
  if (STILL) {
    el.style.animation = 'none';
    el.style.transform = 'translate(-50%, -90%)';
  } else setTimeout(() => el.remove(), cls.includes('huge') ? 1650 : 1000);
}
const popTruck = (text, cls, dy = 5) => pop(text, s.truck.x, dy, s.truck.z, cls);
let toastT = 0;
function toast(img, title, text) {
  const el = $('toast');
  el.querySelector('.pic').innerHTML = img || '';
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 2.4;
}
let revealT = 0;
function reveal(title, sub, col = '#ff8a3d') {
  const el = $('reveal');
  el.style.setProperty('--lc', col);
  el.querySelector('strong').textContent = title;
  el.querySelector('small').innerHTML = sub;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = 2.2;
  flash();
}
function flash(red = false) {
  if (STILL) return;
  const f = $('flash');
  f.classList.toggle('red', red);
  f.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  setTimeout(() => f.classList.remove('on'), 60);
}
// coins fly from the garage to the coin chip
function flyCoins(x, y, z, n) {
  const p = view.project(x, y, z);
  const tgt = $('coinChip').getBoundingClientRect(),
    gr = game.getBoundingClientRect();
  for (let i = 0; i < Math.min(n, 8); i++) {
    const el = document.createElement('div');
    el.className = 'fly';
    el.innerHTML = COIN_I;
    el.style.left = p.x + (Math.random() - 0.5) * 40 + 'px';
    el.style.top = p.y + (Math.random() - 0.5) * 30 + 'px';
    $('flyers').appendChild(el);
    const dx = tgt.left - gr.left + 18 - parseFloat(el.style.left),
      dy = tgt.top - gr.top + 14 - parseFloat(el.style.top);
    el.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(calc(-50% + ${dx * 0.3}px), calc(-50% + ${dy * 0.3 - 50}px)) scale(1.3)`, offset: 0.35 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.6)` }], { duration: 650 + i * 50, easing: 'ease-in', delay: i * 40 }).onfinish = () => el.remove();
  }
}

// ── events → juice ────────────────────────────────────
let scrapeT = 0,
  hookCount = 0;
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    switch (e.k) {
      case 'hook':
        hookCount++;
        audio.fx('hook', { n: e.n });
        buzz(15);
        pop(e.n >= e.cap ? '满了!' : `+1`, e.x, 4, e.z, e.n >= e.cap ? 'gold' : 'small');
        if (e.n >= e.cap) once('full1', '满了! 去修车厂 🔧', 2.4);
        if (save.tut === 0 && e.n === 1) hint('擦过就挂上!', 1.8);
        if (save.tut === 0 && e.n === 3) hint('开进拱门 🔧', 2.6);
        if (e.n === 5) once('long', '越长越值钱 但会甩!', 2.4);
        break;
      case 'full':
        audio.fx('full');
        popTruck('满了!', 'bad');
        break;
      case 'snap':
        audio.fx('snap');
        buzz([50, 30, 30]);
        pop('咔!', e.x, 3, e.z, 'bad huge');
        once('snap1', '撞断了! 回去捡', 2.2);
        break;
      case 'tangle':
        audio.fx('tangle');
        buzz([40, 30, 40, 30, 60]);
        popTruck('打结了!', 'bad huge', 6);
        once('tangle1', '别撞自己的车尾', 2.2);
        break;
      case 'knock':
        if (e.coin) {
          audio.fx('knock', { soft: true });
          pop(`+${e.coin}`, e.x, 2.5, e.z, 'small gold');
        } else audio.fx('knock', { soft: false });
        break;
      case 'strike':
        audio.fx('strike');
        pop('全中!', e.x, 4, e.z, 'gold huge');
        buzz([20, 20, 40]);
        break;
      case 'deliver':
        save.tut = 1;
        commit();
        audio.fx('deliver');
        buzz(25);
        break;
      case 'repair': {
        const g = GARAGES[e.g];
        audio.fx('repair', { i: e.i });
        pop(`+${e.got}`, g.x, 7 + Math.min(4, e.i * 0.25), g.z, e.i > 6 ? 'gold' : 'small gold');
        flyCoins(g.x, 6, g.z, 1);
        buzz(8);
        break;
      }
      case 'delivEnd': {
        const g = GARAGES[e.g];
        audio.fx('pay', { got: e.total, big: !!e.bonus });
        if (e.bonus) {
          reveal('车队!', `${e.n} 辆 · ${COIN_I} +${e.total}`, '#ff4fd8');
          buzz([40, 40, 80]);
        } else pop(`${COIN_I}+${e.total}`, g.x, 10, g.z, 'gold huge');
        flyCoins(g.x, 6, g.z, 6);
        if (canAfford()) once('shop1', '去改装 🔧 左边扳手', 2.4);
        commit();
        break;
      }
      case 'unlock': {
        const D = DISTRICTS[e.i];
        audio.fx('unlock');
        reveal(`${D.name} 开放!`, '新的坏车在等你', '#3fbf5a');
        const gt = GATES.find((g) => (g.a === e.i || g.b === e.i) && gateOpen(s, g));
        if (gt) view.focus(gt.x, gt.z, 42, 2.6);
        updateLayers();
        commit();
        break;
      }
      case 'garageUp':
        audio.fx('garageUp');
        setTimeout(() => toast('<span style="font-size:30px">🔧</span>', '修车厂升级!', `Lv${e.lv}`), 900);
        break;
      case 'bump':
        audio.fx('bump');
        buzz(20);
        break;
      case 'scrape':
        if (scrapeT <= 0) {
          scrapeT = 0.3;
          audio.fx('scrape');
        }
        break;
      case 'drift':
        audio.fx('drift');
        break;
      case 'boost':
        audio.fx('boost');
        popTruck('冲!', 'gold', 4);
        break;
      case 'breakdown':
        if (Math.hypot(e.x - s.truck.x, e.z - s.truck.z) < 60) audio.fx('breakdown');
        break;
      case 'honked':
        audio.fx('beep', { n: e.id % 4 });
        pop('哔哔', e.x, 4, e.z, 'small');
        break;
      case 'honk':
        audio.fx('honk', { horn: s.horn });
        break;
      case 'rain':
        audio.fx('rain');
        hint('下雨了 路滑 🌧', 2.2);
        break;
      case 'zone':
        if (s.unl[e.i]) {
          save.seen = save.seen || {};
          if (!save.seen['z' + e.i]) {
            save.seen['z' + e.i] = 1;
            toast('<span style="font-size:30px">' + ['🏘️', '🚜', '⚓', '⛰️', '🎡', '🛣️'][e.i] + '</span>', DISTRICTS[e.i].name, '');
          }
        }
        break;
      case 'upgrade':
      case 'look':
        break;
    }
  }
  s.ev.length = 0;
}
function updateLayers() {
  audio.setLayers(1 + s.unl.filter(Boolean).length);
}

// ── shop ──────────────────────────────────────────────
let shopTab = 'up';
const UP_ICON = {
  winch: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="12" fill="#ffd23f" stroke="#1e2b33" stroke-width="3"/><circle cx="20" cy="20" r="4" fill="#1e2b33"/><path d="M20 32v6" stroke="#1e2b33" stroke-width="3"/></svg>',
  engine: '<svg viewBox="0 0 40 40"><rect x="6" y="12" width="26" height="18" rx="4" fill="#ff6a4a" stroke="#1e2b33" stroke-width="3"/><path d="M12 12V7h10v5M32 18h4v8h-4" fill="none" stroke="#1e2b33" stroke-width="3"/><path d="M18 15l-4 8h6l-3 6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>',
  stab: '<svg viewBox="0 0 40 40"><path d="M6 26c6-8 22-8 28 0" fill="none" stroke="#1e2b33" stroke-width="3"/><circle cx="20" cy="17" r="7" fill="#4ab0ff" stroke="#1e2b33" stroke-width="3"/><path d="M4 32h32" stroke="#1e2b33" stroke-width="3" stroke-linecap="round"/></svg>',
  magnet: '<svg viewBox="0 0 40 40"><path d="M10 8v14a10 10 0 0 0 20 0V8h-7v14a3 3 0 0 1-6 0V8z" fill="#ff4d4d" stroke="#1e2b33" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="6" width="7" height="6" fill="#e8e8e8" stroke="#1e2b33" stroke-width="2.4"/><rect x="23" y="6" width="7" height="6" fill="#e8e8e8" stroke="#1e2b33" stroke-width="2.4"/></svg>',
};
const UP_SUB = {
  winch: (lv) => `车链 ${CAP[lv]} → ${CAP[lv + 1] ?? CAP[lv]} 辆`,
  engine: (lv) => `更快更有劲`,
  stab: (lv) => `少甩一点 不易断`,
  magnet: (lv) => `离远点也能钩上`,
};
const DRIVER_IC = { dog: '🐶', cat: '🐱', panda: '🐼', frog: '🐸' };
const HORN_IC = { toot: '📯', duck: '🦆', tuba: '🎺' };
function drawShop() {
  $('shop').querySelector('.have').innerHTML = `${COIN_I} ${s.coins}`;
  document.querySelectorAll('#shopTabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopTab));
  const L = $('shopList');
  if (shopTab === 'up') {
    L.innerHTML = UPGRADES.map((u) => {
      const lv = s.up[u.id];
      const cost = u.costs[lv];
      const pips = u.costs.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      return `<div class="row ${cost == null ? 'done' : ''}"><span class="ico">${UP_ICON[u.id]}</span><div><b>${u.name}</b><small>${cost == null ? '已满级' : UP_SUB[u.id](lv)}</small><span class="lv">${pips}</span></div>${cost == null ? '<button disabled>MAX</button>' : `<button data-up="${u.id}" ${s.coins < cost ? 'disabled' : ''}>${COIN_I}${cost}</button>`}</div>`;
    }).join('');
  } else {
    const list = shopTab === 'paint' ? PAINTS : shopTab === 'driver' ? DRIVERS : HORNS;
    const own = shopTab === 'paint' ? s.paints : shopTab === 'driver' ? s.drivers : s.horns;
    const cur = s[shopTab];
    L.innerHTML = list
      .map((p) => {
        const ic = shopTab === 'paint' ? `<i class="sw" style="background:linear-gradient(135deg,${p.body} 55%,${p.trim} 55%)"></i>` : `<span style="font-size:30px">${shopTab === 'driver' ? DRIVER_IC[p.id] : HORN_IC[p.id]}</span>`;
        const have = own.includes(p.id);
        const btn = cur === p.id ? '<button class="on" disabled>使用中</button>' : have ? `<button data-look="${p.id}">换上</button>` : `<button data-look="${p.id}" ${s.coins < p.cost ? 'disabled' : ''}>${COIN_I}${p.cost}</button>`;
        return `<div class="row"><span class="ico">${ic}</span><div><b>${p.name}</b></div>${btn}</div>`;
      })
      .join('');
  }
}
function openShop() {
  if (mode !== 'play') return;
  audio.fx('click');
  mode = 'menu';
  $('hand').hidden = true;
  stick = null;
  stickEl.hidden = true;
  drawShop();
  $('shop').hidden = false;
}
function closeShop() {
  audio.fx('click');
  $('shop').hidden = true;
  mode = 'play';
}
$('shopBtn').addEventListener('click', openShop);
$('shopClose').addEventListener('click', closeShop);
$('shopTabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  shopTab = b.dataset.tab;
  audio.fx('click');
  drawShop();
});
$('shopList').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.up) {
    if (buy(s, b.dataset.up)) {
      audio.fx('buy');
      buzz(30);
      const u = UPGRADES.find((o) => o.id === b.dataset.up);
      toast(UP_ICON[u.id], '升级!', `${u.name} Lv${s.up[u.id]}`);
    } else audio.fx('nope');
  } else if (b.dataset.look) {
    if (buyLook(s, shopTab, b.dataset.look)) {
      audio.fx('buy');
      if (shopTab === 'horn') audio.fx('honk', { horn: s.horn });
    } else audio.fx('nope');
  }
  targetCoins = shownCoins = s.coins;
  s.ev.length = 0;
  commit();
  drawShop();
});
$('mini').addEventListener('click', () => {
  if (mode !== 'play') return;
  audio.fx('click');
  mode = 'map';
  $('hand').hidden = true;
  $('bigmap').hidden = false;
  drawBig($('bigmapC'), s);
});
$('bigmapClose').addEventListener('click', () => {
  $('bigmap').hidden = true;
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

// ── flow ──────────────────────────────────────────────
function introStats() {
  const n = s.unl.filter(Boolean).length;
  $('introStats').innerHTML = save.played > 20 ? `🏘️ ${n}/6 · 🚗 ${s.town.length} · ${COIN_I} ${s.coins}` : '';
  $('start').textContent = save.played > 20 ? '继续' : '出发';
}
function begin() {
  audio.unlock();
  audio.play(true);
  updateLayers();
  mode = 'play';
  for (const id of ['intro', 'shop']) $(id).hidden = true;
  $('hud').hidden = false;
  $('side').hidden = false;
  $('hornBtn').hidden = false;
  hintQ.length = 0;
  hintT = 0;
  $('hint').hidden = true;
  if (save.tut === 0) hint('把坏车都拖回家!', 2.4);
}
$('start').addEventListener('click', begin);
introStats();

// ── loop ──────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  quality = 1,
  last = performance.now(),
  paused = false,
  saveT = 5,
  drvT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (paused) return;
  advance(dt);
  view.render();
  frames++;
  if ((fpsT += dt) > 2.5) {
    const fps = frames / fpsT;
    if (fps < 40 && quality > 0.6) view.setQuality((quality = Math.max(0.6, quality - 0.2)));
    frames = fpsT = 0;
  }
}
function advance(dt, inp = null) {
  scrapeT -= dt;
  if (mode === 'play') {
    const x0 = s.truck.x,
      z0 = s.truck.z;
    step(s, dt, inp || input());
    moved += Math.hypot(s.truck.x - x0, s.truck.z - z0);
    events();
    if ((goalT -= dt) <= 0) {
      goalT = 0.3;
      goal = computeGoal();
      view.setGoal(goal);
    }
    audio.tick();
    if ((drvT -= dt) <= 0) {
      drvT = 0.1;
      audio.drive(s.truck.v, s.chain.length, s.rain.k, !!s.truck.drift);
    }
    hud(dt);
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
  } else if (mode === 'intro') {
    s.ev.length = 0;
  } else audio.tick();
  view.update(s, dt);
  labels();
  showHints(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
addEventListener('visibilitychange', () => document.hidden && mode !== 'intro' && commit());
addEventListener('pagehide', () => mode !== 'intro' && commit());
requestAnimationFrame(frame);

// ── dev API (?dev): a fake clock so the hidden pane can be driven frame by frame ──
if (DEV) {
  const mix = ['mini', 'taxi', 'van', 'icecream', 'bus', 'tractor', 'fire', 'bumper'];
  const api = {
    get s() {
      return s;
    },
    state: () => ({ x: +s.truck.x.toFixed(1), z: +s.truck.z.toFixed(1), yaw: +s.truck.yaw.toFixed(2), v: +s.truck.v.toFixed(1), chain: s.chain.length, cap: capOf(s), cars: s.cars.length, coins: s.coins, delivered: s.delivered, unl: s.unl.map(Number).join(''), lvl: s.lvl, snaps: s.snaps, tangles: s.tangles, deliv: !!s.deliv, mode }),
    go() {
      begin();
      if (!Q.has('tut')) {
        save.tut = 1;
        moved = 99;
        hintQ.length = 0;
      }
    },
    freeze(on = true) {
      paused = on;
    },
    step(ms = 1000, inp = null) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) advance(1 / 30, inp ? { x: 0, z: 0, ...inp } : null);
      view.render();
      return api.state();
    },
    // hold the stick in a world direction (or toward a point) for ms
    drive(x, z, ms = 3000, point = true) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) {
        let dx = x,
          dz = z;
        if (point) {
          dx = x - s.truck.x;
          dz = z - s.truck.z;
          const d = Math.hypot(dx, dz);
          if (d < 2) break;
          dx /= d;
          dz /= d;
        }
        advance(1 / 30, { x: dx, z: dz });
      }
      view.render();
      return api.state();
    },
    teleport(x, z, yaw) {
      s.truck.x = x;
      s.truck.z = z;
      if (yaw != null) s.truck.yaw = yaw;
      s.truck.vx = s.truck.vz = s.truck.v = 0;
      // the chain follows in a line behind
      let ax = x - Math.sin(s.truck.yaw) * 2.9,
        az = z - Math.cos(s.truck.yaw) * 2.9;
      for (const L of s.chain) {
        const D = 1.35 + KIND[L.k].len / 2;
        L.x = ax - Math.sin(s.truck.yaw) * D;
        L.z = az - Math.cos(s.truck.yaw) * D;
        L.yaw = s.truck.yaw;
        L.vx = L.vz = L.svx = L.svz = 0;
        L.pull = 1;
        ax = L.x - Math.sin(s.truck.yaw) * (KIND[L.k].len / 2);
        az = L.z - Math.cos(s.truck.yaw) * (KIND[L.k].len / 2);
      }
      view.snap(s);
      return api.step(0);
    },
    give(n = 1000) {
      s.coins += n;
      targetCoins = shownCoins = s.coins;
      $('coinN').textContent = lastCoinTxt = s.coins;
    },
    // hook n cars straight onto the chain
    chain(n = 6, kinds = null) {
      s.up.winch = Math.max(s.up.winch, CAP.findIndex((c) => c >= n));
      for (let i = 0; i < n && s.chain.length < capOf(s); i++) {
        const k = kinds ? kinds[i % kinds.length] : mix[i % mix.length];
        s.chain.push({ k, x: s.truck.x, z: s.truck.z, yaw: s.truck.yaw, vx: 0, vz: 0, svx: 0, svz: 0, pull: 1, inv: 0, id: 9000 + i + s.chain.length * 17, ax: 0, az: 0, touch: false });
      }
      return api.teleport(s.truck.x, s.truck.z, s.truck.yaw);
    },
    // a broken car d metres ahead of the truck
    spawn(k = 'mini', d = 10, side = 0) {
      const T = s.truck;
      const c = { id: s.nid++, k, x: T.x + Math.sin(T.yaw) * d + Math.cos(T.yaw) * side, z: T.z + Math.cos(T.yaw) * d - Math.sin(T.yaw) * side, yaw: T.yaw + 0.5, vx: 0, vz: 0, spin: 0, cool: 0, spot: -1, age: 0 };
      s.cars.push(c);
      return c.id;
    },
    // n broken cars in a line ahead (drive through them to build a real chain)
    line(n = 8, d0 = 8, gap = 5, kinds = null) {
      for (let i = 0; i < n; i++) api.spawn(kinds ? kinds[i % kinds.length] : mix[i % mix.length], d0 + i * gap, (i % 2 ? 1 : -1) * 0.8);
      s.up.winch = Math.max(s.up.winch, CAP.findIndex((c) => c >= n));
    },
    deliver(gi = 0) {
      if (s.chain.length) startDeliver(s, gi);
    },
    setDelivered(n) {
      s.delivered = n;
      for (let i = 0; i < 6; i++) if (n >= DISTRICTS[i].need) s.unl[i] = true;
      s.lvl = garageLv(n);
      while (s.town.length < n) s.town.push(mix[s.town.length % 6]);
      s.traffic.length = 0;
      s.ev.push({ k: 'zone', i: s.zone });
      // rebuild traffic through a fresh state that keeps everything else
      const keep = toSave(s);
      const coins = s.coins;
      s = create({ ...keep, chain: s.chain.map((L) => L.k) });
      s.coins = coins;
      view.snap(s);
      updateLayers();
      return api.state();
    },
    up(lv = 3) {
      s.up = { winch: Math.min(7, lv), engine: Math.min(4, lv), stab: Math.min(4, lv), magnet: Math.min(4, lv) };
    },
    rain(on = true) {
      s.rain.on = on;
      s.rain.k = on ? 1 : 0;
      s.rain.t = 60;
    },
    look(kind, id) {
      if (kind === 'paint' && !s.paints.includes(id)) s.paints.push(id);
      if (kind === 'driver' && !s.drivers.includes(id)) s.drivers.push(id);
      s[kind] = id;
    },
    yaw(y) {
      view.setYaw(y);
    },
    shop: (tab = 'up') => {
      openShop();
      shopTab = tab;
      drawShop();
    },
    close: () => {
      $('shop').hidden = true;
      $('bigmap').hidden = true;
      mode = 'play';
    },
    map: () => $('mini').click(),
    hideUI() {
      for (const id of ['hint', 'toast', 'reveal']) $(id).hidden = true;
      document.querySelectorAll('.pop').forEach((e) => e.remove());
      const f = $('flash');
      f.style.transition = 'none';
      f.classList.remove('on');
      void f.offsetWidth;
      setTimeout(() => (f.style.transition = ''), 400);
    },
    hint,
    stats: () => view.stats(),
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
    save: () => commit(),
    view,
  };
  window.__ts = api;
}
