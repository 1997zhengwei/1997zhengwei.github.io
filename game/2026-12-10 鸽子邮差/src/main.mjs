// 鸽子邮差 — input (one finger: drag to steer, pull down to dive, release to climb, tap to perch),
// HUD, onboarding, labels over wanted windows, events → sound / pops / haptics, shop, wardrobe,
// autosave, auto quality, and the ?dev API (window.__pp).
import { create, step, newSave, toSave, buy, goal, needsTutorialCopy, capOf, stamMax, nearestPile, devDeliver, devGive, HOUSES, SLOTS, STREETS, DISTRICTS, PILES, CATS, UPGRADES, COSMETICS, GIFTS, CAPS, TUTOR, FEATHERS, districtAt } from './rules.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';
import { drawMini } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'pigeon-post-v1' + (DEV ? '-dev' : '');
let save = { ...newSave(), muted: false, seen: {} };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o, wear: { ...save.wear, ...(o.wear || {}) } };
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
  const response = await fetch(new URL('../assets/sky.rgb16', import.meta.url));
  if (!response.ok) throw new Error('Sky atlas unavailable');
  view = createView($('world'), new Uint16Array(await response.arrayBuffer()));
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
const portrait = id => new URL('../assets/wardrobe/' + id.replace(':', '-') + '.png', import.meta.url).href;
let s = create(save);
if (!save.own.includes('trail:mist')) save.own.push('trail:mist');
if (!save.wear.trail) save.wear.trail = 'mist';
view.setWear(save.wear);
view.setMood(save.mood || 'day');
view.snap(s);
let mode = 'intro';
const commit = () => {
  save = { ...toSave(s, save) };
  persist();
};
const COIN = '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9" fill="#ffd23f" stroke="#a5602e" stroke-width="2"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#e8a020" stroke-width="1.8"/></svg>';
const ENV = (c = '#fff6e2') => `<svg viewBox="0 0 32 32"><rect x="3" y="7" width="26" height="18" rx="3" fill="${c}" stroke="#2f3a48" stroke-width="2.4"/><path d="M4 8l12 9 12-9" fill="none" stroke="#2f3a48" stroke-width="2.4" stroke-linejoin="round"/><rect x="21" y="11" width="5" height="5" fill="#ff5a5a"/></svg>`;
const BOX = '<svg viewBox="0 0 32 32"><rect x="7" y="9" width="18" height="20" rx="4" fill="#e8483f" stroke="#fff" stroke-width="2.4"/><path d="M7 15c0-6 4-10 9-10s9 4 9 10" fill="#e8483f" stroke="#fff" stroke-width="2.4"/><rect x="11" y="15" width="10" height="3" rx="1.5" fill="#2f3a48"/><path d="M23 6l5-3v6" fill="#ffd23f"/></svg>';
const vibe = (p) => {
  try {
    if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(p);
  } catch {}
};

// ── input ─────────────────────────────────────────────
const keys = new Set();
let finger = null,
  tapPress = false;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
const world = $('world');
const MAXR = 58;
world.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (mode !== 'play' || finger) return;
  const r = game.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  finger = { id: e.pointerId, x0: x, y0: y, sx: x, sy: y, x: 0, y: 0, t0: performance.now(), moved: 0 };
  stickEl.style.left = x + 'px';
  stickEl.style.top = y + 'px';
  nub.style.transform = '';
  try {
    world.setPointerCapture?.(e.pointerId);
  } catch {}
});
world.addEventListener('pointermove', (e) => {
  if (!finger || e.pointerId !== finger.id) return;
  const r = game.getBoundingClientRect();
  const px = e.clientX - r.left,
    py = e.clientY - r.top;
  finger.moved = Math.max(finger.moved, Math.hypot(px - finger.sx, py - finger.sy));
  let dx = px - finger.x0,
    dy = py - finger.y0;
  const d = Math.hypot(dx, dy);
  if (d > MAXR) {
    finger.x0 += (dx * (d - MAXR)) / d;
    finger.y0 += (dy * (d - MAXR)) / d;
    dx = px - finger.x0;
    dy = py - finger.y0;
  }
  finger.x = dx / MAXR;
  finger.y = dy / MAXR;
  if (finger.moved > 12) {
    stickEl.hidden = false;
    stickEl.style.left = finger.x0 + 'px';
    stickEl.style.top = finger.y0 + 'px';
    nub.style.transform = `translate(${dx}px,${dy}px)`;
  }
});
const endFinger = (e) => {
  if (!finger || e.pointerId !== finger.id) return;
  if (performance.now() - finger.t0 < 260 && finger.moved < 14) tapPress = true;
  finger = null;
  stickEl.hidden = true;
};
world.addEventListener('pointerup', endFinger);
world.addEventListener('pointercancel', endFinger);
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) tapPress = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  finger = null;
  stickEl.hidden = true;
});
function input() {
  let sx = 0,
    sy = 0,
    hold = false;
  if (finger) {
    hold = finger.moved > 12 || performance.now() - finger.t0 > 260;
    const dz = (v) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88);
    sx = dz(finger.x);
    sy = dz(finger.y);
  }
  const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  const ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  if (kx || ky) {
    hold = true;
    sx = kx;
    sy = ky;
  }
  const inp = { sx, sy, hold, tap: tapPress };
  tapPress = false;
  return inp;
}

// ── HUD ───────────────────────────────────────────────
let shown = { coins: -1, n: -1, cap: -1, goal: '', chain: 0, feathers: -1 };
const bump = (el, cls = 'up') => {
  el.classList.remove('up', 'down');
  void el.offsetWidth;
  el.classList.add(cls);
};
let mapT = 0;
function hud(dt) {
  if (s.coins !== shown.coins) {
    if (shown.coins >= 0 && s.coins > shown.coins) bump($('coinChip'));
    shown.coins = s.coins;
    $('coinN').textContent = s.coins;
    const can = UPGRADES.some((u) => u.costs[s.up[u.id] || 0] != null && u.costs[s.up[u.id] || 0] <= s.coins);
    $('shopDot').hidden = !can;
  }
  const cap = capOf(s);
  if (s.letters.length !== shown.n || cap !== shown.cap) {
    if (s.letters.length < shown.n && mode === 'play') bump($('letterChip'), 'down');
    else if (s.letters.length > shown.n && shown.n >= 0) bump($('letterChip'));
    shown.n = s.letters.length;
    shown.cap = cap;
    $('letterN').textContent = s.letters.length;
    $('letterCap').textContent = '/' + cap;
    $('letterChip').classList.toggle('full', s.letters.length >= cap);
  }
  const fn = s.feathers ? s.feathers.size : 0;
  if (fn !== shown.feathers) {
    if (shown.feathers >= 0 && fn > shown.feathers) bump($('featherChip'));
    shown.feathers = fn;
    if ($('featherN')) $('featherN').textContent = fn;
  }
  const g = goal(s);
  const reissue = needsTutorialCopy(s);
  const gk = reissue ? 'reissue' : g ? `${g.st}:${g.done}` : 'none';
  if (gk !== shown.goal) {
    const prev = shown.goal;
    shown.goal = gk;
    $('goal').hidden = !g;
    if (g) {
      $('goalName').textContent = reissue ? '回邮局补领首封信' : STREETS[g.st].name;
      $('goalPips').hidden = reissue;
      $('goalPips').innerHTML = Array.from({ length: g.n }, (_, i) => `<i class="${i < g.done ? 'on' : ''}${i === g.done - 1 && prev.startsWith(g.st + ':') ? ' new' : ''}"></i>`).join('');
    }
  }
  // the chain badge with its fading ring
  $('chain').hidden = s.chain < 2;
  if (s.chain >= 2) {
    if (s.chain !== shown.chain) {
      $('chainN').textContent = '×' + s.chain;
      bump($('chain'));
    }
    $('chainRing').setAttribute('stroke-dashoffset', String(107 * (1 - s.chainT / 9)));
  }
  shown.chain = s.chain;
  // stamina only when it matters
  const sm = stamMax(s);
  const k = s.stam / sm;
  $('stam').hidden = k > 0.97 || !!s.perch;
  $('stamBar').style.transform = `scaleX(${k})`;
  $('stam').classList.toggle('low', k < 0.25);
  if ((mapT -= dt) <= 0) {
    mapT = 0.1;
    drawMini($('minimap'), s, view.yaw);
  }
}

// labels: envelopes over the windows you carry letters for, the kiosk when you're empty, warnings
const labelEls = new Map();
function el(key) {
  let e = labelEls.get(key);
  if (!e) {
    e = document.createElement('div');
    $('labels').appendChild(e);
    labelEls.set(key, e);
  }
  e._live = true;
  return e;
}
function label(key, x, y, z, html, cls) {
  const p = view.project(x, y, z);
  const e = el(key);
  e.className = 'lab ' + cls;
  if (e._h !== html) e.innerHTML = e._h = html;
  const W = game.clientWidth,
    H = game.clientHeight;
  const off = p.behind || p.x < 10 || p.x > W - 10 || p.y < 80 || p.y > H - 10;
  e.style.display = off ? 'none' : '';
  e.style.left = p.x + 'px';
  e.style.top = p.y + 'px';
  return !off;
}
function edge(key, x, y, z, html) {
  const p = view.project(x, y, z);
  const W = game.clientWidth,
    H = game.clientHeight;
  const cx = W / 2,
    cy = H * 0.52;
  let dx = p.x - cx,
    dy = p.y - cy;
  if (p.behind) {
    dx = -dx;
    dy = -dy;
    if (dy < 0) dy = Math.abs(dy) + 40;
  }
  const k = Math.min((W / 2 - 44) / Math.abs(dx || 1), (H * 0.36) / Math.abs(dy || 1));
  const e = el(key);
  e.className = 'lab edge';
  const ang = Math.atan2(dy, dx);
  const h = `<i class="arr" style="transform:rotate(${ang}rad)"></i>${html}`;
  if (e._h !== h) e.innerHTML = e._h = h;
  e.style.display = '';
  e.style.left = Math.max(40, Math.min(W - 40, cx + dx * k)) + 'px';
  e.style.top = Math.max(130, Math.min(H - 60, cy + dy * k)) + 'px';
}
function labels() {
  for (const e of labelEls.values()) e._live = false;
  if (mode === 'play') {
    const P = s.p;
    let best = null,
      bd = 1e9;
    for (const l of s.letters) {
      const S = SLOTS[l.h];
      const d = Math.hypot(S.win.x - P.x, S.win.z - P.z);
      if (d < bd) (bd = d), (best = S);
      label('L' + l.h, S.win.x, S.win.y + 1.5, S.win.z, ENV(l.rep ? '#ffe4ec' : '#fff6e2'), 'env' + (d < 20 ? ' near' : ''));
    }
    for (const b of s.buddies) if (b.st === 'go' && b.h >= 0) label('B' + b.h, SLOTS[b.h].win.x, SLOTS[b.h].win.y + 1.5, SLOTS[b.h].win.z, ENV(), 'env buddy');
    if (best) {
      const p = view.project(best.win.x, best.win.y, best.win.z);
      if (p.behind || p.x < 0 || p.x > game.clientWidth || p.y < 60 || p.y > game.clientHeight) edge('edgeL', best.win.x, best.win.y, best.win.z, ENV());
    } else if (!s.perch || s.perch.kind !== 'pile') {
      const pl = needsTutorialCopy(s) ? PILES[0] : nearestPile(s);
      if (pl) {
        const onScreen = label('pile', pl.x, pl.y + 3.4, pl.z, BOX, 'pile');
        if (!onScreen) edge('edgeP', pl.x, pl.y, pl.z, BOX);
      }
    }
    s.cats.forEach((c, i) => {
      if (c.st === 'crouch') label('cat' + i, c.x, c.y + 2.2, c.z, '!', 'warn');
    });
    if (s.crow.st === 'chase') {
      if (!label('crow', s.crow.x, s.crow.y + 1.5, s.crow.z, '!', 'warn')) edge('crowE', s.crow.x, s.crow.y, s.crow.z, '<b style="font:900 20px system-ui;color:#ff4d4d">!</b>');
    }
    // the next district, locked under clouds
    const nd = DISTRICTS[s.unlocked];
    if (nd) {
      const B = nd.box;
      const cx = (B[0] + B[2]) / 2,
        cz = (B[1] + B[3]) / 2;
      if (Math.hypot(cx - P.x, cz - P.z) < 170) {
        const p = view.project(cx, 36, cz);
        if ((p.x > 150 || p.y > 300) && !(p.x > game.clientWidth - 240 && p.y < 130)) label('lock', cx, 36, cz, `🔒 ${nd.name}`, 'lock');
      }
    }
  }
  for (const e of labelEls.values()) if (!e._live) e.style.display = 'none';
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
function pop(text, x, y, z, cls = '') {
  const p = view.project(x, y, z);
  const e = document.createElement('div');
  e.className = 'pop ' + cls;
  e.innerHTML = text;
  e.style.left = Math.max(70, Math.min(game.clientWidth - 70, p.behind ? game.clientWidth / 2 : p.x)) + 'px';
  e.style.top = Math.max(110, Math.min(game.clientHeight - 80, p.behind ? game.clientHeight * 0.4 : p.y)) + 'px';
  $('pops').appendChild(e);
  setTimeout(() => e.remove(), cls === 'huge' ? 1650 : 1050);
}
const popMe = (text, cls = '', dy = 1.4) => pop(text, s.p.x, s.p.y + dy, s.p.z, cls);
let toastT = 0;
function toast(img, title, text) {
  const e = $('toast');
  e.querySelector('.pic').innerHTML = img ? `<img src="${img}" alt="">` : '';
  e.querySelector('.pic').hidden = !img;
  e.querySelector('b').textContent = title;
  e.querySelector('small').textContent = text;
  e.hidden = false;
  e.style.animation = 'none';
  void e.offsetWidth;
  e.style.animation = '';
  toastT = 2.6;
}
let revealT = 0;
function reveal(title, sub, col = '#ff8a4a') {
  const e = $('reveal');
  e.style.setProperty('--lc', col);
  e.querySelector('strong').textContent = title;
  e.querySelector('small').textContent = sub;
  e.hidden = false;
  e.style.animation = 'none';
  void e.offsetWidth;
  e.style.animation = '';
  revealT = 2.2;
  flash();
}
function flash(red = false) {
  $('flash').classList.toggle('red', red);
  $('flash').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on')));
}
// onboarding: a ghost finger until you've done each move once
let ghostMode = '',
  flyT = 0,
  dived = false,
  wasDiving = false;
function ghost(m) {
  if (m === ghostMode) return;
  ghostMode = m;
  $('ghost').hidden = !m;
  $('ghost').className = m === 'drag' ? '' : m;
}
function onboarding(dt) {
  if (mode !== 'play') return ghost('');
  if (s.perch && !save.seen.takeoff) return ghost('drag');
  if (!s.perch) flyT += dt;
  if (!save.seen.dive && !dived && flyT > 7 && s.letters.length) {
    ghost('down');
    once('diveHint', '往下拉 俯冲', 2.4);
    return;
  }
  if (save.tut >= 1 && !save.seen.perchDone && s.letters.length === 0 && !s.perch) {
    const pl = nearestPile(s);
    if (pl && pl.dist < 26) {
      ghost('tap');
      once('tapHint', '轻点 落在邮局', 2.4);
      return;
    }
  }
  ghost('');
}

// ── events ────────────────────────────────────────────
function giveGift() {
  const id = GIFTS.find((g) => !save.own.includes(g));
  if (!id) return;
  save.own.push(id);
  const c = COSMETICS.find((o) => o.id === id);
  setTimeout(() => {
    audio.fx('gift');
    toast(portrait(id), '居民送你', c.name);
    $('wardDot').hidden = false;
  }, 2300);
}
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    switch (e.k) {
      case 'takeoff':
        audio.fx('takeoff');
        if (!save.seen.takeoff) {
          save.seen.takeoff = 1;
          hint('飞向发光的窗', 2.4);
        }
        break;
      case 'landing':
        audio.fx('flap');
        break;
      case 'perch':
        audio.fx('perch');
        if (e.kind === 'pile') {
          save.seen.perchDone = 1;
          once('loadHint', '待一会 装更多信', 2.2);
        } else if (e.kind === 'balloon') {
          popMe('搭上热气球!', 'gold', 2.2);
        }
        break;
      case 'flap':
        audio.fx('flap');
        break;
      case 'load':
        audio.fx('load', e);
        if (save.tut < 2 && save.tut >= 1) save.tut = 2;
        if (e.n >= 4) once('heavy', '信越多 飞得越低', 2.4);
        break;
      case 'full':
        audio.fx('full');
        popMe('装满啦!', 'gold', 2);
        vibe(15);
        break;
      case 'empty':
        hint('这里没信了', 1.6);
        break;
      case 'deliver': {
        audio.fx('deliver', e);
        vibe(e.chain >= 3 ? [12, 30, 12] : 12);
        pop(`${COIN}+${e.got}`, e.x, e.y + 1.8, e.z, 'gold');
        if (e.chain >= 3) setTimeout(() => pop(`×${e.chain} 连送!`, e.x, e.y + 3.6, e.z, e.chain >= 6 ? 'huge' : 'gold'), 250);
        if (!save.tut) {
          save.tut = 1;
          commit();
          hintQ.length = 0;
          hintT = 0;
          $('hint').hidden = true;
          hint('送到啦!', 1.4);
          setTimeout(() => hint('回邮局 拿信', 2.6), 600);
        }
        break;
      }
      case 'alive': {
        const st = STREETS[e.st];
        audio.fx('alive');
        audio.setLayers(Math.min(5, s.alive.size));
        reveal(`${st.name}活过来了!`, `+${e.bonus} 金币`, '#4fc85a');
        vibe([30, 40, 30, 40, 60]);
        giveGift();
        if (e.buddy) setTimeout(() => toast('', '新伙伴', '鸽子伙伴加入!'), 5200);
        commit();
        break;
      }
      case 'unlock': {
        const D = DISTRICTS[e.d];
        setTimeout(() => {
          audio.fx('unlock');
          reveal(`新街区 ${D.name}`, '云散开了', '#4b97d6');
        }, 2400);
        commit();
        break;
      }
      case 'city':
        setTimeout(() => reveal('全城都活了!', '谢谢你 小邮差', '#ff6a8a'), 2400);
        giveGift();
        break;
      case 'hit': {
        audio.fx('hit');
        vibe(45);
        flash(true);
        const what = { laundry: '晾衣绳!', wire: '电线!', tram: '电车线!', net: '渔网!', cat: '被猫扑了!' }[e.kind] || '哎呀!';
        popMe(e.n ? `${what} -${e.n}` : what, 'sad');
        if (e.n) once('dropped', '掉的信 能接住', 2.2);
        break;
      }
      case 'bonk':
        audio.fx('bonk');
        vibe(20);
        popMe(e.n ? `咚! -${e.n}` : '咚!', 'sad');
        break;
      case 'catch':
        audio.fx('catch');
        pop(`接住! ${COIN}+4`, e.x, e.y + 1, e.z, 'cool');
        break;
      case 'nearmiss':
        audio.fx('near');
        popMe('好险! +5', 'cool', 1.8);
        break;
      case 'skim':
        audio.fx('near');
        popMe('擦檐 +2', 'cool', 1.6);
        break;
      case 'catWarn':
        audio.fx('meow');
        once('cat', '小心猫!', 1.6);
        break;
      case 'pounce':
        audio.fx('hiss');
        break;
      case 'crow':
        audio.fx('caw');
        once('crow', '乌鸦! 俯冲甩掉', 2.4);
        break;
      case 'snatch':
        audio.fx('caw');
        audio.fx('hit');
        vibe(45);
        flash(true);
        popMe(`被叼走 -${e.n}`, 'sad');
        break;
      case 'shook':
        audio.fx('catch');
        popMe(`甩掉啦! ${COIN}+15`, 'gold');
        break;
      case 'updraft':
        audio.fx('updraft');
        popMe('上升气流', 'cool', 2);
        break;
      case 'lane':
        audio.fx('lane');
        popMe('顺风!', 'gold', 2);
        vibe(15);
        break;
      case 'headwind':
        hint('风太大 过不去', 1.6);
        break;
      case 'zone':
        if (save.seen['zone' + e.d]) break;
        save.seen['zone' + e.d] = 1;
        hint(DISTRICTS[e.d].name, 1.6);
        break;
      case 'splash':
        audio.fx('splash');
        break;
      case 'waterSkim':
        audio.fx('waterSkim');
        pop(`贴水滑行 +3`, e.x, 1.4, e.z, 'cool');
        break;
      case 'ring':
        audio.fx('ring', e);
        vibe(14);
        pop(e.chain >= 2 ? `穿环 ×${e.chain}! ${COIN}+${e.got}` : `风环加速 ${COIN}+${e.got}`, e.x, e.y + 1.8, e.z, 'gold');
        break;
      case 'feather': {
        audio.fx('feather');
        vibe([20, 30, 20]);
        pop(`金羽毛 ${e.n}/${e.total} ${COIN}+50`, e.x, e.y + 2, e.z, 'huge');
        toast('', `收集金羽毛 (${e.n}/${e.total})`, e.tip);
        if (e.unlockTrail && !save.own.includes(e.unlockTrail)) {
          save.own.push(e.unlockTrail);
          const tc = COSMETICS.find((o) => o.id === e.unlockTrail);
          if (tc) {
            setTimeout(() => {
              audio.fx('gift');
              toast(portrait(e.unlockTrail), '解锁新尾迹!', tc.name);
              $('wardDot').hidden = false;
            }, 2200);
          }
        }
        commit();
        break;
      }
      case 'bell':
        audio.fx('bell');
        vibe([30, 40, 30]);
        reveal('钟声响彻全城!', '+35 金币 · 气流升腾', '#ffd23f');
        break;
      case 'lost':
        if (needsTutorialCopy(s)) hint('首封信掉了，回邮局补领', 2.4);
        setTimeout(() => pop('↺', e.x, e.y + 1, e.z, 'cool'), 800);
        break;
      case 'buddyGo':
        audio.fx('coo');
        break;
    }
  }
  s.ev.length = 0;
}

// ── flow ──────────────────────────────────────────────
function introStats() {
  const n = save.del.length;
  $('introStats').textContent = n ? `送出 ${save.stats.del} 封 · 活起来的街 ${save.alive.length}/${STREETS.length}` : '';
  $('start').textContent = n ? '继续飞' : '起飞';
}
function begin() {
  audio.unlock();
  audio.play(true);
  audio.setLayers(Math.min(5, s.alive.size));
  mode = 'play';
  game.classList.add('playing');
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('playSide').hidden = false;
  view.snap(s);
  shown = { coins: -1, n: -1, cap: -1, goal: '', chain: 0, feathers: -1 };
  hintQ.length = 0;
  hintT = 0;
  $('hint').hidden = true;
  if (!save.seen.takeoff) hint('拖一下 起飞', 3);
}
const UP_ICON = {
  bag: '<svg viewBox="0 0 32 32"><rect x="6" y="10" width="20" height="16" rx="4" fill="#b0703e"/><rect x="6" y="10" width="20" height="7" rx="3" fill="#8a5430"/><circle cx="16" cy="17" r="2" fill="#ffd23f"/><path d="M10 10c0-4 3-6 6-6s6 2 6 6" stroke="#8a5430" stroke-width="2.4" fill="none"/></svg>',
  wing: '<svg viewBox="0 0 32 32"><path d="M3 20c5-10 14-14 26-14-3 4-4 7-5 10-2 7-8 10-14 10-3 0-6-2-7-6z" fill="#9aa8c4" stroke="#5a6478" stroke-width="2"/><path d="M9 21c5-3 10-7 14-12" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  stam: '<svg viewBox="0 0 32 32"><path d="M16 28S4 20 4 12a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 16-12 16z" fill="#ff6a7a" stroke="#c0404a" stroke-width="2"/><path d="M9 14h4l2-4 3 8 2-4h3" stroke="#fff" stroke-width="2" fill="none"/></svg>',
  speed: '<svg viewBox="0 0 32 32"><path d="M4 12h12M2 18h10M6 24h8" stroke="#4b97d6" stroke-width="3" stroke-linecap="round"/><path d="M18 8l10 8-10 8z" fill="#ffb02e" stroke="#a5502e" stroke-width="2" stroke-linejoin="round"/></svg>',
};
function drawShop() {
  $('shopCoins').innerHTML = `${COIN} ${s.coins}`;
  $('shopList').innerHTML = UPGRADES.map((u) => {
    const L = s.up[u.id] || 0;
    const c = u.costs[L];
    const lv = u.costs.map((_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('');
    const btn = c == null ? '<button disabled>满级</button>' : `<button data-up="${u.id}" ${s.coins < c ? 'disabled' : ''}>${COIN}${c}</button>`;
    return `<div class="upg"><span class="ico">${UP_ICON[u.id]}</span><span><b>${u.name}</b><small>${u.info(L)}</small><span class="lv">${lv}</span></span>${btn}</div>`;
  }).join('');
}
$('shopList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-up]');
  if (!b) return;
  if (buy(s, b.dataset.up)) {
    audio.fx('buy');
    vibe(15);
    commit();
  } else audio.fx('nope');
  drawShop();
});
function openPanel(id) {
  audio.unlock();
  audio.fx('click');
  mode = id;
  audio.wind(0);
  finger = null;
  stickEl.hidden = true;
  $(id).hidden = false;
  labels();
}
function closePanel(id) {
  audio.fx('click');
  $(id).hidden = true;
  mode = 'play';
  last = performance.now();
}
$('start').addEventListener('click', begin);
$('shopOpen').addEventListener('click', () => {
  openPanel('shop');
  drawShop();
});
$('shopClose').addEventListener('click', () => closePanel('shop'));
let wtab = 'hat';
function drawWard() {
  $('wardCoins').innerHTML = `${COIN} ${s.coins}`;
  document.querySelectorAll('#wardTabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === wtab));
  $('wardList').innerHTML = COSMETICS.filter((c) => c.slot === wtab)
    .map((c) => {
      const own = save.own.includes(c.id);
      const on = save.wear[c.slot] === c.id.split(':')[1];
      const img = `<img src="${portrait(c.id)}" alt="" decoding="async">`;
      const btn = on ? '<button disabled>穿着</button>' : own ? `<button data-w="${c.id}">穿上</button>` : c.gift ? `<span class="gift">${c.featherAt ? '集齐' + c.featherAt + '根金羽' : '全城的礼物'}</span>` : `<button data-b="${c.id}" ${s.coins < c.cost ? 'disabled' : ''}>${COIN}${c.cost}</button>`;
      return `<div class="item ${on ? 'on' : ''} ${own ? '' : 'lock'}">${img}<span>${c.name}</span>${btn}</div>`;
    })
    .join('');
}
$('wardTabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  wtab = b.dataset.tab;
  audio.fx('click');
  drawWard();
});
$('wardList').addEventListener('click', (e) => {
  const w = e.target.closest('button[data-w]'),
    b = e.target.closest('button[data-b]');
  if (w) {
    const [slot, id] = w.dataset.w.split(':');
    save.wear[slot] = id;
    view.setWear(save.wear);
    audio.fx('buy');
    commit();
  } else if (b) {
    const c = COSMETICS.find((o) => o.id === b.dataset.b);
    if (s.coins >= c.cost) {
      s.coins -= c.cost;
      save.own.push(c.id);
      save.wear[c.slot] = c.id.split(':')[1];
      view.setWear(save.wear);
      audio.fx('gift');
      commit();
    } else audio.fx('nope');
  }
  drawWard();
});
$('wardOpen').addEventListener('click', () => {
  openPanel('ward');
  $('wardDot').hidden = true;
  drawWard();
});
$('wardClose').addEventListener('click', () => closePanel('ward'));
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
const ICON_DAY = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="6.5" fill="#ffd23f"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M24.5 7.5l-2.8 2.8M10.3 21.7l-2.8 2.8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
const ICON_SUNSET = '<svg viewBox="0 0 32 32"><path d="M6 21h20" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M9 21a7 7 0 0 1 14 0" fill="#ff9a4a" stroke="#fff" stroke-width="2"/><path d="M16 7v4M9 10l2.5 2.5M23 10l-2.5 2.5" stroke="#ffd23f" stroke-width="2.2" stroke-linecap="round"/></svg>';
const ICON_NIGHT = '<svg viewBox="0 0 32 32"><path d="M21 19a7.5 7.5 0 0 1-9.5-9.5A8 8 0 1 0 22.5 20.5 7.5 7.5 0 0 1 21 19z" fill="#ffe678" stroke="#fff" stroke-width="1.8"/><circle cx="22" cy="9" r="1.6" fill="#fff"/></svg>';
const MOOD_LIST = ['day', 'sunset', 'night'];
const MOOD_NAME = { day: '晴空午后', sunset: '黄金日落', night: '童话暖夜' };
const moodUI = () => {
  const m = save.mood || 'day';
  if ($('moodBtn')) $('moodBtn').innerHTML = m === 'sunset' ? ICON_SUNSET : m === 'night' ? ICON_NIGHT : ICON_DAY;
};
if ($('moodBtn')) {
  $('moodBtn').addEventListener('click', () => {
    audio.unlock();
    audio.fx('click');
    const cur = save.mood || 'day';
    const next = MOOD_LIST[(MOOD_LIST.indexOf(cur) + 1) % MOOD_LIST.length];
    save.mood = next;
    view.setMood(next);
    moodUI();
    persist();
    hint(MOOD_NAME[next], 1.5);
  });
}
muteUI();
moodUI();

// ── loop ──────────────────────────────────────────────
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
  const realDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, realDt);
  last = now;
  if (paused || mode === 'shop' || mode === 'ward') return;
  advance(dt);
  frames++;
  if ((fpsT += realDt) > 2.5) {
    const fps = frames / fpsT;
    if (fps < 40 && quality > 0.55) view.setQuality((quality = Math.max(0.55, quality - 0.15)));
    frames = fpsT = 0;
  }
}
let viewOpts = {};
function advance(dt, inp = null) {
  if (mode === 'play') {
    const i = inp || input();
    step(s, dt, i);
    const diving = !s.perch && s.p.pitch < -0.35;
    if (diving && !wasDiving) {
      audio.fx('dive');
      if (!dived) {
        dived = true;
        save.seen.dive = 1;
      }
    }
    wasDiving = diving;
    events();
    audio.tick();
    audio.wind(s.perch ? 0 : Math.min(1, Math.max(0, (s.p.v - 10) / 18)), s.lane ? 1 : 0);
    hud(dt);
    onboarding(dt);
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
  } else if (mode === 'intro') {
    s.ev.length = 0;
  } else return;
  view.update(s, dt, { intro: mode === 'intro', ...viewOpts });
  view.render();
  labels();
  showHints(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
// A resize clears the canvas. Repaint once behind an open panel.
addEventListener('resize', () => {
  if (mode === 'shop' || mode === 'ward') view.render();
});
addEventListener('visibilitychange', () => document.hidden && mode !== 'intro' && commit());
requestAnimationFrame(() => {
  advance(0);
  $('start').disabled = false;
  introStats();
  last = performance.now();
  requestAnimationFrame(frame);
});

if (DEV)
  window.__pp = {
    get s() {
      return s;
    },
    get save() {
      return save;
    },
    view,
    start: begin,
    pause(on = true) {
      paused = on;
    },
    // fake clock: run `ms` of game time in 1/30 s frames with a fixed input
    step(ms, inp = null) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) advance(1 / 30, inp ? { sx: 0, sy: 0, hold: false, ...inp } : null);
    },
    state() {
      const P = s.p;
      return { x: +P.x.toFixed(1), y: +P.y.toFixed(1), z: +P.z.toFixed(1), yaw: +P.yaw.toFixed(2), v: +P.v.toFixed(1), pitch: +P.pitch.toFixed(2), perch: s.perch?.kind || null, letters: s.letters.length, coins: s.coins, chain: s.chain, del: s.del.size, alive: [...s.alive], unlocked: s.unlocked, buddies: s.buddies.length, mode, info: view.info() };
    },
    teleport(x, y, z, yaw = s.p.yaw) {
      s.perch = null;
      s.land = null;
      Object.assign(s.p, { x, y, z, yaw, pitch: 0, v: 13, turn: 0 });
      view.snap(s);
    },
    perchAt(kind = 'pile', i = 0) {
      const q = (window.__ppPerches || []).find(() => false);
      s.land = null;
      const P = s.p;
      const pile = PILES[i];
      s.perch = { x: pile.x, y: pile.y, z: pile.z + (pile.kind === 'office' ? -2.5 : 0), kind: 'pile', pile: i, d: pile.d };
      Object.assign(P, { x: s.perch.x, y: s.perch.y, z: s.perch.z });
      view.snap(s);
      return q;
    },
    give(n = 3) {
      devGive(s, n);
    },
    coins(n = 500) {
      s.coins += n;
    },
    completeStreet(id) {
      for (const sid of STREETS[id].targets) devDeliver(s, sid);
      events();
    },
    deliver(slot) {
      devDeliver(s, slot);
    },
    unlock(n) {
      s.unlocked = Math.max(s.unlocked, n);
    },
    drop(n = 3) {
      s.hitCD = 0;
      const was = s.letters.length;
      for (let i = 0; i < n; i++) s.letters.length && s.drops.push({ ...s.letters.pop(), x: s.p.x, y: s.p.y, z: s.p.z, vx: (Math.random() - 0.5) * 6, vz: (Math.random() - 0.5) * 6, vy: 2, t0: s.t, ph: Math.random() * 6 });
      return was - s.letters.length;
    },
    opts(o) {
      viewOpts = o;
    },
    slots: SLOTS,
    houses: HOUSES,
    streets: STREETS,
    cats: CATS,
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
