// 垃圾岛大扫除 — input, HUD, labels, menus, events → juice, autosave, dev API.
// Drag anywhere to drive (the truck turns toward the stick and rolls while you hold it).
// The green 卸货 button only appears on a station pad.
import { nearestDirt, CELLS, create, step, newSave, toSave, buy, buyPaint, build, plotOpen, startDump, tipOver, honk, reachable, route, cleanOf, loadFrac, riskOf, multOf, capOf, zoneAt, ZONES, GATES, STATIONS, PLOTS, BUILDS, KIND, UPGRADES, PAINTS, NOZZLE_R, CAP, MAX_FILL, START } from './world.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';
import { drawMini, drawBig } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const Q = new URLSearchParams(location.search);
const DEV = Q.has('dev');
const STILL = Q.has('shot'); // headless screenshots: pops stay put
const KEY = 'trash-island-v1' + (DEV ? '-dev' : '');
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
  view = createView($('world'), { keep: Q.has('shot') });
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
const thumbs = makeThumbs();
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
const BRICK = '<svg viewBox="0 0 28 24"><rect x="2" y="8" width="24" height="13" rx="3" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="1.6"/><rect x="5.5" y="3.5" width="6" height="5.5" rx="2" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="1.6"/><rect x="16.5" y="3.5" width="6" height="5.5" rx="2" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="1.6"/></svg>';
const BRICK_I = '<svg viewBox="0 0 28 24" style="width:18px;height:15px;vertical-align:-2px"><rect x="2" y="8" width="24" height="13" rx="3" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="2"/><rect x="5.5" y="3.5" width="6" height="5.5" rx="2" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="2"/><rect x="16.5" y="3.5" width="6" height="5.5" rx="2" fill="#ff4d4d" stroke="#7a1a1a" stroke-width="2"/></svg>';

// ── input: a floating stick anywhere; keys as a fallback ──
const keys = new Set();
let stick = null,
  dumpPress = false,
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
    // the base follows the finger (drag-anywhere)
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
  if (mode !== 'play' || (e.repeat && !keys.has(e.code))) return;
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'Enter') {
    e.preventDefault();
    dumpPress = true;
  }
  if (e.code === 'KeyH' || e.code === 'KeyE') hornPress = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  dumpPress = hornPress = false;
  stick = null;
  stickEl.hidden = true;
}
addEventListener('blur', clearInput);
$('dumpBtn').addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  e.preventDefault();
  audio.unlock();
  dumpPress = true;
});
$('hornBtn').addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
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
    if (m > 0.15) (x = stick.x / Math.max(1, m)), (z = stick.y / Math.max(1, m));
  }
  x += (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  z += (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const m = Math.hypot(x, z);
  if (m > 1) (x /= m), (z /= m);
  // camera-relative: up on the stick = away from the camera
  const yw = view.yaw,
    c = Math.cos(yw),
    sn = Math.sin(yw);
  const inp = { x: c * x + sn * z, z: -sn * x + c * z, dump: dumpPress, honk: hornPress };
  dumpPress = hornPress = false;
  return inp;
}

// ── goal: where the arrow points ───────────────────────
let goal = null,
  goalT = 0;
function nearestPad() {
  const reach = reachable(s);
  const T = s.truck;
  let best = null,
    bd = 1e9;
  for (const st of STATIONS) {
    if (!reach.has(st.zone)) continue;
    const d = Math.hypot(st.px - T.x, st.pz - T.z) + (st.zone === s.zone ? 0 : 40);
    if (d < bd) (bd = d), (best = st);
  }
  return best;
}
function computeGoal() {
  const T = s.truck;
  const lf = loadFrac(s);
  const reach = reachable(s);
  if (s.dump) return null;
  if (lf >= 0.7 || (s.load.length && lf >= 0.35 && save.dumps === 0 && s.dumps === 0)) {
    const st = nearestPad();
    if (st) return { x: st.px, z: st.pz, col: '#7dff9a', kind: 'pad', big: lf >= 1 };
  }
  // the nearest piece we can suck in a reachable zone (prefer the current zone if it is dirty)
  let best = null,
    bd = 1e9;
  const tier = s.up.nozzle;
  for (const it of s.items) {
    if (!it.a || KIND[it.k].tier > tier || !reach.has(it.zn)) continue;
    let d = Math.hypot(it.x - T.x, it.z - T.z);
    if (it.zn !== s.zone) d += s.zclear[s.zone] ? 0 : 60;
    if (s.zclear[it.zn]) d += 25;
    if (d < bd) (bd = d), (best = it);
  }
  const cz = s.zone;
  const cell = nearestDirt(s, T.x, T.z, reach, 4, (zn) => (zn !== cz ? (s.zclear[cz] ? 0 : 60) : 0) + (s.zclear[zn] ? 25 : 0));
  if (cell) {
    let d = Math.abs(cell.x - T.x) + Math.abs(cell.z - T.z);
    if (cell.zn !== s.zone) d += s.zclear[s.zone] ? 0 : 60;
    if (d < bd) (bd = d), (best = { x: cell.x, z: cell.z, zn: cell.zn });
  }
  // a junk wall we can now open beats tidying a clean zone
  for (const g of GATES)
    if (g.kind === 'junk' && !s.open[g.id] && tier >= g.tier && (reach.has(g.a) || reach.has(g.b))) {
      const d = Math.hypot(g.mx - T.x, g.mz - T.z) - 30;
      if (d < bd || (best && s.zclear[best.zn])) return { x: g.mx, z: g.mz, col: '#ff8a3d', kind: 'gate' };
    }
  if (best && bd < 400) {
    const r = best.zn !== s.zone ? route(s, s.zone, best.zn) : [];
    if (r && r.length) {
      const [x, z] = r.find(([x, z]) => Math.hypot(x - T.x, z - T.z) > 8) || r[r.length - 1];
      return { x, z, col: '#ffd23f', kind: 'junk' };
    }
    return { x: best.x, z: best.z, col: '#ffd23f', kind: 'junk' };
  }
  if (s.load.length) {
    const st = nearestPad();
    if (st) return { x: st.px, z: st.pz, col: '#7dff9a', kind: 'pad' };
  }
  return null;
}

// ── HUD ───────────────────────────────────────────────
let shownBricks = s.bricks,
  targetBricks = s.bricks,
  lastBrickTxt = -1;
let lastMult = 0,
  lastZonePct = -1,
  mapT = 0,
  overWarned = false;
const bump = (el, cls = 'up') => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};
function canAfford() {
  const up = UPGRADES.some((u) => u.costs[s.up[u.id]] != null && u.costs[s.up[u.id]] <= s.bricks);
  const reach = reachable(s);
  const bl = PLOTS.some((p) => plotOpen(s, p) && p.cost <= s.bricks) || GATES.some((g) => g.kind === 'bridge' && !s.open[g.id] && reach.has(g.a) && g.cost <= s.bricks);
  return { up, bl };
}
function hud(dt) {
  // bricks roll up
  if (roll) {
    roll.t += dt;
    const u = Math.max(0, Math.min(1, roll.t / roll.dur));
    targetBricks = Math.round(roll.from + (roll.to - roll.from) * u);
    if (roll.t > 0 && Math.floor(roll.t * 12) !== roll.tick) {
      roll.tick = Math.floor(roll.t * 12);
      bump($('brickChip'));
      audio.fx('click');
    }
    if (u >= 1) roll = null;
  } else if ((!s.dump || s.dump.paid) && targetBricks !== s.bricks) targetBricks = s.bricks;
  shownBricks += (targetBricks - shownBricks) * Math.min(1, dt * 6);
  if (Math.abs(targetBricks - shownBricks) < 0.6) shownBricks = targetBricks;
  const bt = Math.round(shownBricks);
  if (bt !== lastBrickTxt) {
    lastBrickTxt = bt;
    $('brickN').textContent = bt;
  }
  // hopper bar: 0..150% (the white tick marks 100%)
  const lf = loadFrac(s);
  const f = Math.min(1, lf) / MAX_FILL,
    o = Math.max(0, Math.min(MAX_FILL, lf) - 1) / MAX_FILL;
  $('loadFill').style.width = f * 100 + '%';
  $('loadOver').style.width = o * 100 + '%';
  $('loadTxt').textContent = s.load.length ? Math.round(lf * 100) + '%' : '';
  $('loadBar').classList.toggle('full', s.loadW + 1 > capOf(s) * MAX_FILL);
  $('loadBar').classList.toggle('warn', s.truck.tip > 0.3);
  const mult = multOf(s.combo);
  const mt = Math.floor(mult * 10) / 10;
  $('comboChip').hidden = s.combo < 2;
  if (mt !== lastMult) {
    if (mt > lastMult && lastMult) bump($('comboChip'));
    lastMult = mt;
    $('multN').textContent = mt.toFixed(1);
    $('comboChip').style.setProperty('--cs', Math.min(10, (mult - 1) * 6));
    $('comboChip').classList.toggle('hot', mult >= 2);
  }
  // goal pill
  const zi = s.zone;
  const pct = Math.round(cleanOf(s, zi) * 100);
  const G = $('goal');
  let ic = '🧹',
    txt = '',
    bar = null;
  if (s.dump) (ic = '♻️'), (txt = '分拣中…');
  else if (goal && goal.kind === 'pad') (ic = '♻️'), (txt = lf >= 1 ? '超载! 快去卸货' : '去回收站卸货');
  else if (!s.zclear[zi]) (ic = '🧹'), (txt = ZONES[zi].name), (bar = Math.min(1, pct / 85));
  else if (goal && goal.kind === 'gate') (ic = '💥'), (txt = '去吸开垃圾墙');
  else (ic = '✨'), (txt = ZONES[zi].name + ' 干净');
  $('goalIc').textContent = ic;
  $('goalTxt').textContent = txt;
  G.classList.toggle('go', !!goal && goal.kind === 'pad' && lf >= 0.7);
  G.classList.toggle('nobar', bar == null);
  if (bar != null) $('goalBar').firstChild.style.width = bar * 100 + '%';
  // minimap ring = current zone cleanliness
  if (pct !== lastZonePct) {
    lastZonePct = pct;
    const L = 2 * Math.PI * 47;
    $('miniArc').setAttribute('stroke-dasharray', `${(Math.min(1, pct / 85) * L).toFixed(1)} 999`);
    $('miniPct').textContent = s.zclear[zi] ? '✓' : pct + '%';
  }
  if ((mapT -= dt) <= 0) {
    mapT = 0.12;
    drawMini($('minimap'), s, view.yaw, goal);
    const a = canAfford();
    $('shopBtn').querySelector('.dot').hidden = !a.up;
    $('buildBtn').querySelector('.dot').hidden = !a.bl;
  }
  // the dump button lives only on a pad
  const onPad = s.atPad >= 0 && s.load.length > 0 && !s.dump && s.truck.down <= 0;
  const db = $('dumpBtn');
  if (onPad !== !db.hidden) {
    db.hidden = !onPad;
    if (onPad) {
      buzz(20);
      audio.fx('click');
    }
  }
  if (onPad) db.classList.toggle('big', lf >= 1 || multOf(s.combo) >= 2);
  // onboarding hand
  const hand = $('hand');
  if (mode === 'play' && save.tut === 0 && moved < 5) {
    hand.hidden = false;
    hand.className = 'drag';
    hand.style.left = '50%';
    hand.style.top = '74%';
  } else if (mode === 'play' && save.tut <= 1 && onPad) {
    hand.hidden = false;
    hand.className = 'tap';
    const r = db.getBoundingClientRect(),
      gr = game.getBoundingClientRect();
    hand.style.left = r.left - gr.left + r.width * 0.55 + 'px';
    hand.style.top = r.top - gr.top + r.height * 0.55 + 'px';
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
  el.style.display = p.behind || p.y < 130 || p.y > game.clientHeight - 20 ? 'none' : '';
  el._live = true;
}
function labels() {
  for (const el of labelEls.values()) el._live = false;
  if (mode === 'play' && !s.dump) {
    const T = s.truck;
    const reach = reachable(s);
    for (const g of GATES) {
      const d = Math.hypot(g.mx - T.x, g.mz - T.z);
      if (d > 55) continue;
      if (g.kind === 'junk' && !s.open[g.id]) label('g' + g.id, g.mx, 5.5, g.mz, s.up.nozzle >= g.tier ? '💥 开过去!' : `🔒 吸嘴 Lv${g.tier}`, s.up.nozzle >= g.tier ? 'ok' : 'lock');
      if (g.kind === 'bridge' && !s.open[g.id] && reach.has(g.a)) label('g' + g.id, g.x0 + g.ux * 2, 4, g.z0 + g.uz * 2, `修桥 ${BRICK_I}${g.cost}`, s.bricks >= g.cost ? 'ok' : 'plot');
    }
    for (const p of PLOTS)
      if (plotOpen(s, p) && !p.free && Math.hypot(p.x - T.x, p.z - T.z) < 45) label('p' + p.id, p.x, 3, p.z, `<img src="${thumbs['b:' + p.kind]}" alt="">${BRICK_I}${p.cost}`, s.bricks >= p.cost ? 'ok' : 'plot');
    if (s.nearBig) {
      const it = s.nearBig;
      label('big', it.x, KIND[it.k].r * 1.6 + 1.2, it.z, `🔒 吸嘴 Lv${KIND[it.k].tier}`, 'lock');
    }
    if (s.load.length && loadFrac(s) >= 0.5) {
      const st = nearestPad();
      if (st && Math.hypot(st.x - T.x, st.z - T.z) < 80) label('st', st.x, 8.5, st.z, '♻️', 'st');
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
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.innerHTML = text;
  el.style.left = Math.max(70, Math.min(game.clientWidth - 70, p.x)) + 'px';
  el.style.top = Math.max(140, Math.min(game.clientHeight - 150, p.y - (popN++ % 3) * 6)) + 'px';
  $('pops').appendChild(el);
  if (STILL) {
    el.style.animation = 'none';
    el.style.transform = 'translate(-50%, -90%)';
  } else setTimeout(() => el.remove(), cls === 'huge' ? 1650 : 1000);
}
const popTruck = (text, cls, dy = 5) => pop(text, s.truck.x, s.truck.y + dy, s.truck.z, cls);
let toastT = 0;
function toast(img, title, text) {
  const el = $('toast');
  el.querySelector('.pic').innerHTML = img ? (img.startsWith('data:') ? `<img src="${img}" alt="">` : img) : '';
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 2.4;
}
let revealT = 0;
function reveal(title, sub, col = '#3fbf5a') {
  const el = $('reveal');
  el.style.setProperty('--lc', col);
  el.querySelector('strong').textContent = title;
  el.querySelector('small').textContent = sub;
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
// bricks fly from the machine into the counter
let flying = 0;
function flyBricks(x, y, z, n, got) {
  const p = view.project(x, y, z);
  const tgt = $('brickChip').getBoundingClientRect(),
    gr = game.getBoundingClientRect();
  const tx = tgt.left - gr.left + 20,
    ty = tgt.top - gr.top + 16;
  const before = targetBricks;
  flying++;
  const k = Math.min(18, Math.max(6, n));
  for (let i = 0; i < k; i++) {
    const el = document.createElement('div');
    el.className = 'fly';
    el.innerHTML = BRICK;
    el.style.left = p.x + (Math.random() - 0.5) * 60 + 'px';
    el.style.top = p.y + (Math.random() - 0.5) * 40 + 'px';
    $('flyers').appendChild(el);
    setTimeout(() => {
      el.style.transform = `translate(${tx - parseFloat(el.style.left)}px, ${ty - parseFloat(el.style.top)}px) scale(0.8)`;
      el.style.opacity = '0';
    }, 250 + i * 45);
    setTimeout(() => {
      el.remove();
      if (i === k - 1) flying--;
    }, 1000 + i * 45);
  }
}

// things that happen a moment later (driven by game time, so the fake clock sees them too)
const laters = [];
const later = (sec, fn) => laters.push({ t: sec, fn });
function tickLater(dt) {
  for (let i = laters.length - 1; i >= 0; i--)
    if ((laters[i].t -= dt) <= 0) {
      const f = laters[i].fn;
      laters.splice(i, 1);
      f();
    }
}
let roll = null;
// ── events ────────────────────────────────────────────
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    switch (e.k) {
      case 'suck': {
        const K = KIND[e.kind];
        audio.fx('suck', { combo: e.combo, big: K.w >= 8 });
        if (K.w >= 8) {
          buzz(30);
          pop(`+${K.v}`, e.x, 3, e.z, 'gold');
        }
        if (e.combo >= 10 && Math.floor(e.combo / 10) !== Math.floor((e.combo - (K.w >= 8 ? 4 : K.w >= 3 ? 2 : 1)) / 10)) {
          popTruck(`连吸 ${Math.floor(e.combo / 10) * 10}!`, 'combo', 6);
          audio.fx('combo', { lv: Math.min(12, Math.floor(e.combo / 10) * 2) });
        }
        if (!overWarned && loadFrac(s) >= 1) {
          overWarned = true;
          popTruck('超载!', 'bad', 7);
          once('over', '超载 转弯慢点!', 2.4);
          buzz(25);
        }
        break;
      }
      case 'bits': {
        audio.fx('suck', { combo: e.combo, soft: true });
        const c0 = Math.floor((e.combo - e.n * 0.04) / 10),
          c1 = Math.floor(e.combo / 10);
        if (c1 > c0 && c1 >= 1) {
          popTruck(`连吸 ${c1 * 10}!`, 'combo', 6);
          audio.fx('combo', { lv: Math.min(12, c1 * 2) });
        }
        if (!overWarned && loadFrac(s) >= 1) {
          overWarned = true;
          popTruck('超载!', 'bad', 7);
          once('over', '超载 转弯慢点!', 2.4);
        }
        break;
      }
      case 'full':
        popTruck('满啦!', 'bad', 6);
        audio.fx('full');
        hint('去回收站卸货', 1.8);
        break;
      case 'wobble':
        audio.fx('creak');
        popTruck('要翻了!', 'bad', 7);
        flash(true);
        buzz([30, 40, 30]);
        once('wobble', '松开 慢慢转', 2);
        break;
      case 'tip':
        audio.fx('tip');
        flash(true);
        buzz(160);
        popTruck(e.n ? `翻车! 撒了 ${e.n}` : '翻车!', 'bad', 4);
        if (e.n) once('tip', '撒的还能再吸回来', 2.4);
        overWarned = false;
        break;
      case 'upright':
        audio.fx('upright');
        break;
      case 'dump':
        audio.fx('dump', { n: e.n });
        buzz(40);
        if (save.tut < 2) save.tut = 2;
        commit();
        overWarned = false;
        break;
      case 'pay': {
        audio.fx('pay', { got: e.got, big: e.big });
        const st = STATIONS[e.st];
        const y = s.truck.y + 6;
        pop(`+${e.got}${BRICK_I}`, st.x, y + 2, st.z, 'gold');
        if (e.big) later(0.2, () => pop('爆仓!', st.x, y + 7, st.z, 'huge'));
        else if (e.mult >= 1.5) later(0.2, () => pop(`×${e.mult.toFixed(1)}`, st.x, y + 6, st.z, 'combo'));
        flyBricks(st.x, y, st.z, Math.round(e.got / 6), e.got);
        roll = { from: Math.round(shownBricks), to: s.bricks, t: -0.45, dur: Math.min(1.6, 0.6 + e.got / 300), tick: -1 };
        buzz(e.big ? [40, 60, 40, 60, 80] : 40);
        if (s.dumps === 1) later(2.2, () => once('shop', '积木能改装车', 2.4));
        commit();
        break;
      }
      case 'zoneClear': {
        audio.fx('zoneClear');
        buzz([60, 60, 120]);
        reveal(`${ZONES[e.i].name} 干净啦!`, `+${e.bonus} 积木 · 小动物回来了`, '#3fbf5a');
        later(1.4, () => {
          audio.fx('pet');
          popTruck('🦀 🐢 🦜', 'teal', 7);
        });
        later(3.2, () => once('build', '能建度假村了!', 2.4));
        updateLayers();
        commit();
        break;
      }
      case 'gate': {
        audio.fx('gate');
        buzz([50, 40, 100]);
        const g = GATES.find((o) => o.id === e.id);
        reveal('开路啦!', `去 ${ZONES[g.b].name}`, '#ff8a3d');
        pop(`+${e.bonus}${BRICK_I}`, e.x, 6, e.z, 'gold');
        commit();
        break;
      }
      case 'gateLocked':
        audio.fx('locked');
        hint(`需要吸嘴 Lv${e.tier}`, 2);
        break;
      case 'tooBig':
        audio.fx('locked');
        break;
      case 'gullWarn':
        audio.fx('gull');
        hint('海鸥来偷! 按喇叭', 2);
        $('hornBtn').classList.add('down');
        setTimeout(() => $('hornBtn').classList.remove('down'), 300);
        break;
      case 'gullSteal':
        audio.fx('steal');
        popTruck(`-${e.n} 被叼走`, 'bad', 6);
        buzz(30);
        break;
      case 'gullScared':
        popTruck('吓跑了!', 'teal', 7);
        break;
      case 'honk':
        audio.fx('honk');
        break;
      case 'rain':
        audio.fx('rain');
        hint('下雨了 路滑', 2);
        break;
      case 'tide':
        audio.fx('tide');
        once('tide', '海浪冲来新垃圾', 2);
        break;
      case 'zone': {
        save.zonesSeen = save.zonesSeen || [0];
        if (!save.zonesSeen.includes(e.i)) {
          save.zonesSeen.push(e.i);
          hint(ZONES[e.i].name, 1.6);
        }
        break;
      }
    }
  }
  s.ev.length = 0;
}
function updateLayers() {
  audio.setLayers(1 + s.zclear.filter(Boolean).length);
}

// ── menus ─────────────────────────────────────────────
const UP_ICON = {
  nozzle: '<svg viewBox="0 0 40 40"><path d="M4 26h18l10-8v16l-10-4H4z" fill="#ffc83a" stroke="#1e2b33" stroke-width="2"/><path d="M34 14c3 2 4 6 3 10M30 10c5 3 7 9 6 16" stroke="#4ab0ff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  hopper: '<svg viewBox="0 0 40 40"><path d="M5 14h30l-4 20H9z" fill="#ffc83a" stroke="#1e2b33" stroke-width="2"/><circle cx="13" cy="11" r="4" fill="#4fd67a" stroke="#1e2b33" stroke-width="1.5"/><rect x="18" y="4" width="6" height="9" rx="2" fill="#ff5a5a" stroke="#1e2b33" stroke-width="1.5"/><circle cx="29" cy="10" r="4" fill="#4ab0ff" stroke="#1e2b33" stroke-width="1.5"/><path d="M20 20v9M16 24l4-4 4 4" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  tyre: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="#2c3038"/><circle cx="20" cy="20" r="7" fill="#d8dde4"/><path d="M20 5v6M20 29v6M5 20h6M29 20h6" stroke="#556" stroke-width="3"/></svg>',
  engine: '<svg viewBox="0 0 40 40"><path d="M22 4L8 23h10l-3 13 17-20H21z" fill="#ffd23f" stroke="#1e2b33" stroke-width="2" stroke-linejoin="round"/></svg>',
};
function upInfo(id, L) {
  const nx = L + 1;
  if (id === 'nozzle') return nx > 3 ? '最强吸嘴' : `能吸${['沙发', '冰箱', '汽车和船'][L]} · 范围更大`;
  if (id === 'hopper') return nx >= CAP.length ? `能装 ${CAP[L]}` : `能装 ${CAP[L]} → ${CAP[nx]}`;
  if (id === 'tyre') return '更稳 更难翻车';
  return '跑得更快';
}
let shopTab = 'up';
function drawShop() {
  document.querySelectorAll('.have').forEach((el) => (el.innerHTML = `${BRICK_I} ${s.bricks}`));
  document.querySelectorAll('#shopTabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopTab));
  if (shopTab === 'up')
    $('shopList').innerHTML = UPGRADES.map((u) => {
      const L = s.up[u.id];
      const c = u.costs[L];
      const lv = u.costs.map((_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('');
      const btn = c == null ? '<button disabled>满级</button>' : `<button data-up="${u.id}" ${s.bricks < c ? 'disabled' : ''}>${BRICK_I}${c}</button>`;
      return `<div class="row"><span class="ico">${u.id === 'nozzle' && L < 3 ? `<img src="${thumbs['k:' + ['sofa', 'fridge', 'car'][L]]}" alt="">` : UP_ICON[u.id]}</span><span><b>${u.name} Lv${L}</b><small>${upInfo(u.id, L)}</small><span class="lv">${lv}</span></span>${btn}</div>`;
    }).join('');
  else
    $('shopList').innerHTML = PAINTS.map((p) => {
      const own = s.paints.includes(p.id);
      const on = s.paint === p.id;
      const btn = on ? '<button class="on" disabled>使用中</button>' : own ? `<button data-paint="${p.id}">使用</button>` : `<button data-paint="${p.id}" ${s.bricks < p.cost ? 'disabled' : ''}>${BRICK_I}${p.cost}</button>`;
      return `<div class="row"><span class="ico"><img src="${thumbs['p:' + p.id]}" alt=""></span><span><b>${p.name}</b><small>涂装</small></span>${btn}</div>`;
    }).join('');
}
function drawBuild() {
  document.querySelectorAll('.have').forEach((el) => (el.innerHTML = `${BRICK_I} ${s.bricks}`));
  const reach = reachable(s);
  let html = '';
  const bridges = GATES.filter((g) => g.kind === 'bridge' && !s.open[g.id] && reach.has(g.a));
  for (const g of bridges) html += `<div class="row"><span class="ico"><svg viewBox="0 0 48 48"><rect x="0" y="34" width="48" height="14" fill="#5ac8f0"/><path d="M2 26h44" stroke="#b87a42" stroke-width="6"/><path d="M6 26v14M18 26v14M30 26v14M42 26v14" stroke="#8a5a30" stroke-width="3.5"/><path d="M2 18h44" stroke="#ff6a4a" stroke-width="2.5"/><path d="M8 18v8M20 18v8M32 18v8M44 18v8" stroke="#fff" stroke-width="2.5"/></svg></span><span><b>${g.name}</b><small>通往 ${ZONES[g.b].name}</small></span><button data-build="${g.id}" ${s.bricks < g.cost ? 'disabled' : ''}>${BRICK_I}${g.cost}</button></div>`;
  ZONES.forEach((Z, zi) => {
    const ps = PLOTS.filter((p) => p.zone === zi && !p.free);
    if (!reach.has(zi)) return;
    if (!s.zclear[zi]) {
      html += `<div class="row locked"><span class="ico">🧹</span><span><b>${Z.name}</b><small>清理干净解锁 ${ps.length} 个建筑</small></span><button disabled>${Math.round(cleanOf(s, zi) * 100)}%</button></div>`;
      return;
    }
    html += `<div class="zoneHead">${Z.name}</div>`;
    for (const p of ps) {
      const done = s.built[p.id];
      html += `<div class="row ${done ? 'done' : ''}"><span class="ico"><img src="${thumbs['b:' + p.kind]}" alt=""></span><span><b>${BUILDS[p.kind].name}</b><small>${done ? '游客很喜欢' : '游客会来玩'}</small></span>${done ? '<button disabled>✓</button>' : `<button data-build="${p.id}" ${s.bricks < p.cost ? 'disabled' : ''}>${BRICK_I}${p.cost}</button>`}</div>`;
    }
  });
  $('buildList').innerHTML = html || '<div class="empty">先把沙滩清理干净</div>';
}
function openSheet(id) {
  audio.unlock();
  audio.fx('click');
  clearInput();
  mode = 'menu';
  $(id).hidden = false;
  if (id === 'shop') drawShop();
  else drawBuild();
}
function closeSheets() {
  audio.fx('click');
  $('shop').hidden = $('buildSheet').hidden = true;
  mode = 'play';
}
$('shopBtn').addEventListener('click', () => openSheet('shop'));
$('buildBtn').addEventListener('click', () => openSheet('buildSheet'));
$('shopClose').addEventListener('click', closeSheets);
$('buildClose').addEventListener('click', closeSheets);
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
  } else if (b.dataset.paint) {
    if (buyPaint(s, b.dataset.paint)) audio.fx('buy');
    else audio.fx('nope');
  }
  targetBricks = shownBricks = s.bricks;
  commit();
  drawShop();
});
$('buildList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-build]');
  if (!b || b.disabled) return;
  const id = b.dataset.build;
  if (!build(s, id)) return audio.fx('nope');
  audio.fx('build');
  buzz([30, 40, 30, 40, 60]);
  targetBricks = shownBricks = s.bricks;
  commit();
  closeSheets();
  const g = GATES.find((o) => o.id === id);
  if (g) setTimeout(() => reveal('桥修好了!', `去 ${ZONES[g.b].name}`, '#4a9be0'), 600);
  else {
    const p = PLOTS.find((o) => o.id === id);
    setTimeout(() => reveal(`${BUILDS[p.kind].name}建好啦!`, '游客来玩了', '#ff8a3d'), 1800);
  }
});
$('mini').addEventListener('click', () => {
  if (mode !== 'play') return;
  audio.fx('click');
  clearInput();
  mode = 'map';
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
  const n = s.zclear.filter(Boolean).length;
  const b = Object.keys(s.built).length;
  $('introStats').innerHTML = save.played > 20 ? `干净 ${n}/8 片 · 建筑 ${b} · ${BRICK_I} ${s.bricks}` : '';
  $('start').textContent = save.played > 20 ? '继续' : '出发';
}
function begin() {
  audio.unlock();
  audio.play(true);
  updateLayers();
  mode = 'play';
  for (const id of ['intro', 'shop', 'buildSheet']) $(id).hidden = true;
  $('hud').hidden = false;
  $('side').hidden = false;
  $('hornBtn').hidden = false;
  hintQ.length = 0;
  hintT = 0;
  $('hint').hidden = true;
  if (save.tut === 0) hint('拖动 开车吸垃圾', 3);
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
  if (mode === 'play') {
    const x0 = s.truck.x,
      z0 = s.truck.z;
    step(s, dt, inp || input());
    moved += Math.hypot(s.truck.x - x0, s.truck.z - z0);
    if (save.tut === 0 && moved > 5) save.tut = 1;
    events();
    tickLater(dt);
    if ((goalT -= dt) <= 0) {
      goalT = 0.4;
      goal = computeGoal();
      view.setGoal(goal);
    }
    audio.tick();
    if ((drvT -= dt) <= 0) {
      drvT = 0.1;
      audio.drive(Math.abs(s.truck.v), s.truck.v > 1 ? 0.5 : 0.15, s.rain.k);
    }
    hud(dt);
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
  } else if (mode === 'intro') {
    // idle: the truck noses about on the beach while the title shows
    s.ev.length = 0;
  } else if (mode === 'menu' || mode === 'map') {
    audio.tick();
  }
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
  const api = {
    get s() {
      return s;
    },
    state: () => s,
    go() {
      begin();
      if (Q.get('shot') !== 'onboarding') {
        save.tut = 2;
        moved = 99;
        hintQ.length = 0;
      }
    },
    pause(on = true) {
      paused = on;
    },
    step(ms = 1000, inp = null) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) advance(1 / 30, inp ? { x: 0, z: 0, ...inp } : null);
      view.render();
      return { x: +s.truck.x.toFixed(1), z: +s.truck.z.toFixed(1), load: s.load.length, bricks: s.bricks, combo: Math.round(s.combo) };
    },
    // drive toward a point for up to ms
    drive(x, z, ms = 3000) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) {
        const dx = x - s.truck.x,
          dz = z - s.truck.z,
          d = Math.hypot(dx, dz);
        if (d < 1.2) break;
        advance(1 / 30, { x: dx / d, z: dz / d });
      }
      view.render();
      return api.step(0);
    },
    teleport(x, z, yaw) {
      if (typeof x === 'number' && z === undefined) {
        const Z = ZONES[x];
        const st = STATIONS[x];
        (x = st.px + Math.sin(st.face) * 8), (z = st.pz + Math.cos(st.face) * 8);
      }
      s.truck.x = x;
      s.truck.z = z;
      if (yaw != null) s.truck.yaw = yaw;
      s.truck.v = 0;
      view.snap(s);
      return api.step(0);
    },
    give(n = 1000) {
      s.bricks += n;
      targetBricks = shownBricks = s.bricks;
      $('brickN').textContent = lastBrickTxt = s.bricks;
    },
    fill(frac = 1) {
      const cap = capOf(s);
      while (s.loadW < cap * frac) {
        const k = ['bottle', 'can', 'bag', 'crate', 'tyre'][s.load.length % 5];
        s.load.push(k);
        s.loadW += KIND[k].w;
        s.loadV += KIND[k].v;
        s.combo += 1;
      }
    },
    cleanZone(zi, keep = 0) {
      let n = 0;
      for (const it of s.items)
        if (it.a && it.zn === zi && it.gen && n++ >= keep) {
          it.a = false;
          s.zw[zi] -= Math.min(3, KIND[it.k].w);
        }
      if (keep === 0) for (const c of CELLS) if (c.zn === zi) (s.zw[zi] -= s.cells[c.i] * 0.018), (s.cells[c.i] = 0);
      view.snap(s);
      if (keep === 0) {
        // fire the real event through a final suck-free check
        s.zclear[zi] = true;
        const p = PLOTS.find((q) => q.zone === zi && q.free);
        if (p) s.built[p.id] = true;
        s.ev.push({ k: 'zoneClear', i: zi, bonus: 0, plot: p && p.id, x: s.truck.x, z: s.truck.z });
      }
    },
    openAll() {
      for (const g of GATES) s.open[g.id] = true;
      view.snap(s);
    },
    up(lv = 3) {
      s.up = { nozzle: Math.min(3, lv), hopper: Math.min(5, lv), tyre: Math.min(4, lv), engine: Math.min(4, lv) };
    },
    tip: () => tipOver(s),
    dump() {
      if (s.atPad >= 0 && s.load.length) startDump(s, s.atPad);
    },
    build(id) {
      return build(s, id);
    },
    buildAll(zi) {
      for (const p of PLOTS) if (p.zone === zi) s.built[p.id] = true;
      view.snap(s);
    },
    shop: () => openSheet('shop'),
    buildMenu: () => openSheet('buildSheet'),
    map: () => $('mini').click(),
    hideUI() {
      for (const id of ['hint', 'toast', 'reveal']) $(id).hidden = true;
      document.querySelectorAll('.pop').forEach((e) => e.remove());
    },
    stats: () => view.stats(),
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
    save: () => commit(),
    view,
  };
  window.__ti = api;
  if (Q.has('shot')) import('../tools/shots.mjs').then((m) => m.run(Q.get('shot'), api)).catch((e) => console.error(e));
}
