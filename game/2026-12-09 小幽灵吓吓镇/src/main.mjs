// 小幽灵吓吓镇 — input, HUD, floating words, album, dawn card, save.
// Left thumb: a floating stick (anywhere on the left half). Right thumb: hold 吓 to puff
// up, release to BOO. 附身 pops up next to lamps / bins / TVs from level 5. Drag the
// right half to turn the camera. Keyboard: WASD + Space (hold) + E.
import { NIGHT, MAXLV, LV, TYPES, TYPE_IDS, ACHIEVE, STAMPS, HAUNT_LV, PHASE_LV, HAUNT_NAME, BOO_COOL, HAUNT_COOL, HAUNT_TIME, HAUNT_KEEP, create, step, nextNight, toSave, fearInLevel, liveChain, nearHaunt, booRadius, isBehind, gScale, bellyFrac, megaReady, MEGA_HOLD, MEGA_AT, hauntedCount, UP_KEYS, UPS, upCost, buy, DISGUISES, DISGUISE_IDS, disguiseKind, disguiseCoolT, nearestBank, ghostSize, grannySees } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';
import { createMinimap } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'ghost-town-v2' + (DEV ? '-dev' : '');
let save = { muted: false };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
  else {
    // carry a v0.1 ghost over: its level, album and records
    const v1 = JSON.parse(localStorage.getItem('ghost-town-v1' + (DEV ? '-dev' : '')));
    if (v1 && v1.state) save = { ...save, muted: !!v1.muted, tips: v1.tips, state: { lv: v1.state.lv, fear: v1.state.fear, night: v1.state.night, stamps: v1.state.stamps, best: v1.state.best } };
  }
} catch {}
const audio = createAudio(save.muted);
let tapped = false;
addEventListener('pointerdown', () => (tapped = true), true);
addEventListener('keydown', () => (tapped = true), true);
const buzz = (p) => tapped && navigator.vibrate?.(p);
let s = create(save.state || {});
let noSave = false;
const persist = () => {
  if (noSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const remember = () => {
  save.state = toSave(s);
  persist();
};
let view;
try {
  view = createView($('world'), s);
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
const thumbs = makeThumbs();
const minimap = createMinimap($('minimap'));
let mapT = 0;
let mode = 'intro',
  last = performance.now();

// ── input ─────────────────────────────────────────────
const keys = new Set();
let stick = null,
  drag = null,
  hauntTap = false,
  booTap = false, // a press that has not been seen by a frame yet
  hauntFocus = null, // the lamp / bin / TV the 附身 button points at
  disgTap = false;
const booPtrs = new Set(); // fingers holding 吓 (multi-touch safe)
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
const nightInput = () => mode === 'play' && s.phase === 'night' && $('album').hidden && $('shop').hidden;
addEventListener('keydown', (e) => {
  if (!nightInput() || (e.repeat && !keys.has(e.code))) return;
  keys.add(e.code);
  if (e.code === 'KeyE' && mode === 'play') hauntTap = true;
  if (e.code === 'KeyQ' && mode === 'play') disgTap = true;
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  stick = drag = null;
  stickEl.hidden = true;
  booPtrs.clear();
  hauntTap = booTap = disgTap = false;
  s.g.holding = false;
  s.g.charge = s.g.holdT = 0;
  s.g.pending = null;
  $('hauntBtn').classList.remove('down');
  $('disgBtn').classList.remove('down');
  $('booBtn').classList.remove('down');
}
addEventListener('blur', clearInput);
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (!nightInput()) return;
  audio.unlock();
  const r = world.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (x < r.width * 0.5 && y > r.height * 0.25 && !stick) {
    stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
    stickEl.hidden = false;
    stickEl.style.left = x + 'px';
    stickEl.style.top = y + 'px';
    nub.style.transform = '';
    world.setPointerCapture?.(e.pointerId);
    return;
  }
  drag = { id: e.pointerId, lx: x, ly: y };
  world.setPointerCapture?.(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  const r = world.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (stick && e.pointerId === stick.id) {
    let dx = x - stick.x0,
      dy = y - stick.y0;
    const max = 44,
      d = Math.hypot(dx, dy);
    if (d > max) {
      // the base follows the thumb so you never run out of stick
      stick.x0 += (dx * (d - max)) / d;
      stick.y0 += (dy * (d - max)) / d;
      stickEl.style.left = stick.x0 + 'px';
      stickEl.style.top = stick.y0 + 'px';
      dx = x - stick.x0;
      dy = y - stick.y0;
    }
    stick.x = dx / max;
    stick.y = dy / max;
    nub.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (drag && e.pointerId === drag.id) {
    view.orbit(x - drag.lx, y - drag.ly);
    drag.lx = x;
    drag.ly = y;
  }
});
const endPointer = (e) => {
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  } else if (drag && e.pointerId === drag.id) drag = null;
};
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
const wobble = (el) => restart(el, 'nope');
{
  // 吓: each finger is tracked by its pointer id; leaving the button does not cancel.
  // A tap that starts and ends between two frames is latched so it still BOOs.
  const b = $('booBtn');
  const on = (e) => {
    if (!nightInput()) return;
    e.preventDefault();
    audio.unlock();
    booPtrs.add(e.pointerId);
    booTap = true;
    b.classList.add('down');
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
    if (s.g.cool > 0 || s.g.pending != null) wobble(b);
  };
  const off = (e) => {
    booPtrs.delete(e.pointerId);
    if (!booPtrs.size) b.classList.remove('down');
  };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('lostpointercapture', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  const hb = $('hauntBtn');
  hb.addEventListener('pointerdown', (e) => {
    if (!nightInput()) return;
    e.preventDefault();
    audio.unlock();
    hauntTap = true;
    hb.classList.add('down');
  });
  const up = () => hb.classList.remove('down');
  hb.addEventListener('pointerup', up);
  hb.addEventListener('pointercancel', up);
  const db = $('disgBtn');
  db.addEventListener('pointerdown', (e) => {
    if (!nightInput()) return;
    e.preventDefault();
    audio.unlock();
    disgTap = true;
    db.classList.add('down');
    if (s.g.disguiseCool > 0 && !s.g.disguise) wobble(db);
  });
  const up2 = () => db.classList.remove('down');
  db.addEventListener('pointerup', up2);
  db.addEventListener('pointercancel', up2);
}
// which haunt spot the 附身 button is about: appears within HAUNT_SHOW, sticks until HAUNT_KEEP
function updateHauntFocus() {
  if (s.lv < HAUNT_LV || s.phase !== 'night') hauntFocus = null;
  else if (!hauntFocus || Math.hypot(hauntFocus.x - s.g.x, hauntFocus.z - s.g.z) > HAUNT_KEEP) hauntFocus = nearHaunt(s);
  s.hauntFocus = hauntFocus;
}
function input() {
  let sx = 0,
    sy = 0;
  if (stick) {
    sx = stick.x;
    sy = stick.y;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) sy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) sy += 1;
  const m = Math.hypot(sx, sy);
  if (m > 1) {
    sx /= m;
    sy /= m;
  }
  // camera-relative: up on the stick = away from the camera
  const y = view.yaw;
  const fx = -Math.sin(y),
    fz = -Math.cos(y);
  const inp = { x: -fz * sx + fx * -sy, z: fx * sx + fz * -sy, hold: booPtrs.size > 0 || booTap || keys.has('Space'), haunt: hauntTap, hauntSpot: hauntFocus, disguise: disgTap };
  hauntTap = booTap = disgTap = false;
  return inp;
}

// ── little UI helpers ─────────────────────────────────
const setText = (el, v) => {
  v = String(v);
  if (el.textContent !== v) el.textContent = v;
};
const restart = (el, cls) => {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
};
let hintQ = [],
  hintT = 0,
  hintKey = '';
function hint(text, key = text, sec = 2.4, warn = false) {
  if (hintKey === key && !$('hint').hidden) {
    hintT = Math.max(hintT, 0.6);
    return;
  }
  if (hintQ.some((h) => h.key === key)) return;
  hintQ.push({ text, key, sec, warn });
}
function showHints(dt) {
  if ((hintT -= dt) > 0) return;
  const h = hintQ.shift();
  if (!h) {
    $('hint').hidden = true;
    hintKey = '';
    return;
  }
  setText($('hint'), h.text);
  $('hint').className = h.warn ? 'warn' : '';
  $('hint').hidden = false;
  $('hint').style.animation = 'none';
  void $('hint').offsetWidth;
  $('hint').style.animation = '';
  hintKey = h.key;
  hintT = h.sec;
}
const once = (key, text, sec = 2.4, warn = false) => {
  save.tips = save.tips || {};
  if (save.tips[key]) return;
  save.tips[key] = 1;
  hint(text, key, sec, warn);
};
let revealT = 0;
function reveal(text, sub, pic = '') {
  const el = $('reveal');
  el.querySelector('strong').textContent = text;
  el.querySelector('small').textContent = sub || '';
  el.querySelector('img').src = pic;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = pic ? 2.6 : 1.8;
}
let toastQ = [],
  toastT = 0;
const stampInfo = (id) => {
  const [k, ref] = id.split(':');
  if (k === 'p') return { pic: thumbs['p:' + ref], title: '吓到新路人', name: TYPES[ref].name };
  const a = ACHIEVE.find((x) => x.id === ref);
  return { pic: '', title: '成就', name: a ? a.name : ref };
};
function showToast(dt) {
  if ((toastT -= dt) > 0) return;
  const el = $('toast');
  const id = toastQ.shift();
  if (!id) {
    el.hidden = true;
    return;
  }
  const st = stampInfo(id);
  el.querySelector('.pic').innerHTML = st.pic ? `<img src="${st.pic}" alt="">` : `<span>★</span>`;
  setText(el.querySelector('b'), st.title);
  setText(el.querySelector('small'), st.name);
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 1.8;
  audio.fx('stamp');
}

// ── floating words ────────────────────────────────────
const labelsEl = $('labels');
const pool = [];
let popups = [];
let popId = 0;
const offs = new Map(); // key -> smoothed screen nudge {x, y}
function labels(dt) {
  const list = [];
  const H = (i) => view.personH(i);
  // priority: BOO! word > speech bubbles > score floaters > small tags
  s.people.forEach((p, i) => {
    if (p.sayT > 0) list.push({ key: 's' + i, pr: 1, x: p.x, y: H(i) + 0.35, z: p.z, text: p.say, cls: 'say' + (p.state === 'panic' || p.state === 'faint' ? ' scream' : ' no'), op: Math.min(1, p.sayT * 3), sc: p.sayT > 1.3 ? 0.4 + (1.5 - p.sayT) * 6 : p.sayT > 1.15 ? 1.6 - (1.3 - p.sayT) * 4 : 1 });
    if (p.dog && p.dog.bark > 0 && Math.sin(s.time * 9) > -0.3) list.push({ key: 'd' + i, pr: 3, x: p.dog.x, y: 0.9, z: p.dog.z, text: '汪汪！', cls: 'bark', op: 1 });
  });
  s.hunters.forEach((h, i) => h.sayT > 0 && list.push({ key: 'h' + i, pr: 1, x: h.x, y: 2.1, z: h.z, text: h.say, cls: 'say hunter', op: Math.min(1, h.sayT * 3) }));
  // while puffing up: who will count double
  if (s.g.holding) {
    const R = booRadius(s);
    s.people.forEach((p, i) => {
      if (p.state === 'panic' || p.state === 'faint' || p.imm > 0) return;
      if (Math.hypot(p.x - s.g.x, p.z - s.g.z) > R + p.r) return;
      if (p.type === 'granny') return;
      if (isBehind(p, s.g.x, s.g.z)) list.push({ key: 'x' + i, pr: 3, x: p.x, y: H(i) + 0.3, z: p.z, text: '×2', cls: 'x2tag', op: 1 });
    });
  }
  // grannies: in front of her → "go behind" icon; behind her → ×2 (whenever you are in reach)
  if (s.phase === 'night' && !s.g.disguise) {
    const R = booRadius(s, 1) + 0.6;
    s.people.forEach((p, i) => {
      if (p.type !== 'granny' || p.state === 'panic' || p.state === 'faint' || p.imm > 0 || p.sayT > 0) return;
      if (Math.hypot(p.x - s.g.x, p.z - s.g.z) > R) return;
      if (grannySees(p, s.g.x, s.g.z)) list.push({ key: 'x' + i, pr: 1, x: p.x, y: H(i) + 0.32, z: p.z, text: '', cls: 'gaze', op: 1, sc: 1 + Math.sin(performance.now() / 160) * 0.06 });
      else if (isBehind(p, s.g.x, s.g.z)) list.push({ key: 'x' + i, pr: 1, x: p.x, y: H(i) + 0.3, z: p.z, text: '×2', cls: 'x2tag', op: 1 });
    });
  }
  popups = popups.filter((u) => (u.t += dt) < 1);
  for (const u of popups) list.push({ key: 'p' + u.id, pr: u.cls.startsWith('boo') ? 0 : 2, x: u.x, y: u.y + u.t * (u.cls.startsWith('boo') ? 0.6 : 1.2), z: u.z, text: u.text, cls: u.cls, op: 1 - Math.max(0, u.t - 0.6) / 0.4, sc: u.t < 0.12 ? 0.5 + u.t * 6 : u.t < 0.25 ? 1.22 - (u.t - 0.12) * 1.7 : 1 });
  list.sort((a, b) => a.pr - b.pr);
  while (pool.length < list.length) {
    const el = document.createElement('div');
    labelsEl.append(el);
    pool.push(el);
  }
  const r = game.getBoundingClientRect();
  // the big chain counter is a no-go zone
  const taken = [];
  const ch = $('chain');
  if (!ch.hidden) {
    // its resting layout box (it is centred with translateX(-50%)), padded for the bump animation
    const w = ch.offsetWidth * 1.25,
      h = ch.offsetHeight * 1.2;
    taken.push({ x0: ch.offsetLeft - w / 2 - 8, x1: ch.offsetLeft + w / 2 + 8, y0: ch.offsetTop - 10, y1: ch.offsetTop + h + 6 });
  }
  for (const id of ['toast', 'reveal', 'hint', 'belly', 'booBtn', 'disgBtn', 'hauntBtn', 'minimap', 'side']) {
    const el = $(id);
    if (el.hidden) continue;
    const c = el.getBoundingClientRect();
    taken.push({ x0: c.left - r.left - 4, x1: c.right - r.left + 4, y0: c.top - r.top - 4, y1: c.bottom - r.top + 4 });
  }
  const hit = (b) => taken.some((t) => b.x0 < t.x1 && b.x1 > t.x0 && b.y0 < t.y1 && b.y1 > t.y0);
  const live = new Set();
  // try straight above the anchor, then step up, then sideways, until it clears what is placed
  const TRIES = [
    [0, 0],
    [0, -1],
    [-0.6, -0.5],
    [0.6, -0.5],
    [0, -2],
    [-0.7, -1.5],
    [0.7, -1.5],
    [0, -3],
    [-1.1, 0],
    [1.1, 0],
  ];
  pool.forEach((el, i) => {
    const L = list[i];
    if (!L) {
      el.style.display = 'none';
      return;
    }
    const sp = view.project(L.x, L.y, L.z);
    if (sp.behind || sp.x < -40 || sp.x > r.width + 40 || sp.y < -40 || sp.y > r.height + 40) {
      el.style.display = 'none';
      return;
    }
    el.style.display = '';
    if (el.className !== 'lab ' + L.cls) el.className = 'lab ' + L.cls;
    setText(el, L.text);
    const sc = L.sc || 1;
    const w = el.offsetWidth * Math.max(1, sc),
      h = el.offsetHeight * Math.max(1, sc);
    let best = null;
    const prev = offs.get(L.key);
    const order = prev ? [prev.slot, ...TRIES.keys()] : [...TRIES.keys()];
    for (const n of order) {
      const [fx, fy] = TRIES[n];
      let ox = fx * w;
      const oy = fy * (h + 3);
      // keep it on screen
      ox += Math.max(0, 4 - (sp.x + ox - w / 2)) - Math.max(0, sp.x + ox + w / 2 - (r.width - 4));
      const b = { x0: sp.x + ox - w / 2, x1: sp.x + ox + w / 2, y0: sp.y + oy - h, y1: sp.y + oy };
      if (!hit(b)) {
        best = { ox, oy, b, slot: n };
        break;
      }
    }
    if (!best) {
      // nowhere free: low-priority things simply wait
      if (L.pr >= 2) {
        el.style.display = 'none';
        return;
      }
      best = { ox: 0, oy: -3 * (h + 3), b: { x0: sp.x - w / 2, x1: sp.x + w / 2, y0: sp.y - 4 * h, y1: sp.y - 3 * h }, slot: 7 };
    }
    taken.push(best.b);
    live.add(L.key);
    const o = prev || { x: best.ox, y: best.oy };
    o.slot = best.slot;
    const k = 1 - Math.exp(-dt * 26);
    o.x += (best.ox - o.x) * k;
    o.y += (best.oy - o.y) * k;
    offs.set(L.key, o);
    el.style.opacity = L.op.toFixed(2);
    el.style.transform = `translate(${(sp.x + o.x).toFixed(1)}px,${(sp.y + o.y).toFixed(1)}px) translate(-50%,-100%) scale(${sc.toFixed(2)})`;
  });
  for (const k of offs.keys()) if (!live.has(k)) offs.delete(k);
}
// at most three score floaters on screen; the rest add up on the chain counter
function floater(u) {
  if (popups.filter((p) => p.cls !== 'boo').length >= 3) return;
  popups.push({ ...u, id: ++popId });
}

// ── torch-bearers off screen: a red ! at the edge pointing at them ──
const hmEls = [];
function hunterMarks() {
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  s.hunters.forEach((h, i) => {
    let el = hmEls[i];
    if (!el) {
      el = document.createElement('div');
      el.className = 'hm';
      el.textContent = '!';
      $('hmarks').append(el);
      hmEls[i] = el;
    }
    const d = Math.hypot(h.x - s.g.x, h.z - s.g.z);
    const sp = view.project(h.x, 1.4, h.z);
    const on = !sp.behind && sp.x > 20 && sp.x < W - 20 && sp.y > 90 && sp.y < H - 30;
    if (on || d > 26 || h.state === 'flee' || s.phase !== 'night') {
      el.hidden = true;
      return;
    }
    let x = sp.x,
      y = sp.y;
    if (sp.behind) {
      x = W - x;
      y = H - y;
    }
    const cx = W / 2,
      cy = H / 2,
      dx = x - cx,
      dy = y - cy;
    const k = Math.min((W / 2 - 30) / Math.abs(dx || 1), (H / 2 - 130) / Math.abs(dy || 1));
    el.hidden = false;
    el.style.left = cx + dx * k + 'px';
    el.style.top = Math.min(cy + dy * k, H * 0.5) + 'px';
    el.style.setProperty('--a', (Math.atan2(dy, dx) * 180) / Math.PI + 'deg');
    el.classList.toggle('chase', h.state === 'chase' || h.state === 'alert');
  });
  for (let i = s.hunters.length; i < hmEls.length; i++) hmEls[i].hidden = true;
}

// ── HUD ───────────────────────────────────────────────
let chainShown = 0,
  chainHold = 0,
  lastScared = 0;
function hud(dt) {
  setText($('lvN'), s.lv);
  $('lvBar').style.width = (fearInLevel(s) * 100).toFixed(1) + '%';
  $('lvChip').classList.toggle('drain', s.g.inBeam);
  const nk = Math.min(1, s.nightT / NIGHT);
  $('nightBar').style.width = (nk * 100).toFixed(1) + '%';
  $('clockChip').classList.toggle('late', nk > 0.86 && s.phase === 'night');
  setText($('scareN'), s.stats.scared);
  if (s.stats.scared !== lastScared) {
    lastScared = s.stats.scared;
    restart($('scareChip'), 'pop');
  }
  // the live chain counter
  const n = liveChain(s);
  if (n >= 2) {
    if (n !== chainShown) {
      chainShown = n;
      setText($('chain').querySelector('b'), '×' + n);
      const C = [
        ['#ffd34d', '#6a2a8a'],
        ['#ffb04d', '#8a3a1a'],
        ['#ff7aa8', '#7a1a4a'],
        ['#c8a0ff', '#3a1a7a'],
        ['#7ae8ff', '#1a3a8a'],
      ][Math.min(4, n - 2)];
      const ch = $('chain');
      ch.style.setProperty('--c', C[0]);
      ch.style.setProperty('--e', C[1]);
      ch.style.setProperty('--s', (1 + Math.min(8, n - 2) * 0.09).toFixed(2));
      $('chain').hidden = false;
      restart($('chain'), 'bump');
    }
    chainHold = 1.1;
  } else if ((chainHold -= dt) <= 0) {
    $('chain').hidden = true;
    chainShown = 0;
  }
  const b = $('booBtn');
  b.style.setProperty('--k', s.g.holding ? s.g.charge.toFixed(3) : '0');
  const waiting = s.g.cool > 0 || s.g.pending != null;
  b.style.setProperty('--cd', waiting ? Math.max(0.05, s.g.cool / BOO_COOL).toFixed(3) : '0');
  b.classList.toggle('cool', waiting && !s.g.holding);
  // 附身: shown whenever a target is in reach; says why it can't act right now
  const hb = $('hauntBtn');
  hb.hidden = !hauntFocus;
  if (hauntFocus) {
    const busy = !!s.haunt,
      cool = !busy && s.g.hauntCool > 0;
    hb.classList.toggle('wait', busy || cool);
    hb.dataset.why = busy ? 'busy' : cool ? 'cool' : '';
    setText(hb.querySelector('small'), busy ? '附身中' : cool ? Math.ceil(s.g.hauntCool) + '秒' : '附身');
    hb.style.setProperty('--cd', busy ? (s.haunt.t / HAUNT_TIME).toFixed(3) : cool ? (s.g.hauntCool / HAUNT_COOL).toFixed(3) : '0');
  }
  // belly, soul power, the town
  const bf = bellyFrac(s);
  const bel = $('belly');
  bel.style.setProperty('--f', bf.toFixed(3));
  bel.classList.toggle('mega', bf >= MEGA_AT);
  setText($('bellyTag'), bf >= 1 ? '满了！' : bf >= MEGA_AT ? '超级!' : Math.round(bf * 100) + '%');
  setText($('soulN'), Math.round(s.soul));
  setText($('townN'), hauntedCount(s) + '/9');
  const mr = megaReady(s);
  b.classList.toggle('mega', mr);
  b.classList.toggle('armed', mr && s.g.holding && s.g.holdT >= MEGA_HOLD);
  setText(b.querySelector('small'), mr ? (s.g.holding ? (s.g.holdT >= MEGA_HOLD ? '放！' : '按住…') : '超级') : '吓');
  if (mr && s.g.holding) b.style.setProperty('--k', Math.min(1, s.g.holdT / MEGA_HOLD).toFixed(3));
  // 伪装: shows what you would turn into here
  const db = $('disgBtn');
  const D = s.g.disguise;
  db.hidden = s.phase !== 'night';
  const kind = D ? D.kind : disguiseKind(s.g.x, s.g.z);
  const src = thumbs['d:' + kind];
  const img = db.querySelector('img');
  if (img.getAttribute('src') !== src) img.src = src;
  db.classList.toggle('on', !!D);
  db.classList.toggle('wait', !D && s.g.disguiseCool > 0);
  db.style.setProperty('--cd', D ? (1 - D.t / D.max).toFixed(3) : s.g.disguiseCool > 0 ? (s.g.disguiseCool / disguiseCoolT(s)).toFixed(3) : '0');
  setText(db.querySelector('small'), D ? '现身' : s.g.disguiseCool > 0 ? Math.ceil(s.g.disguiseCool) + '秒' : DISGUISES[kind].name.slice(-2));
  bankMark();
  audio.beam(s.g.inBeam ? 1 : 0);
}
// when the belly is heavy, point at the nearest place to bank
function bankMark() {
  const el = $('bankMark');
  const bf = bellyFrac(s);
  if (bf < 0.7 || s.phase !== 'night' || s.g.disguise) {
    el.hidden = true;
    return;
  }
  const b = nearestBank(s);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  const sp = view.project(b.x, 2.6, b.z);
  let x = sp.x,
    y = sp.y;
  const on = !sp.behind && x > 30 && x < W - 30 && y > 120 && y < H - 60;
  if (!on) {
    if (sp.behind) {
      x = W - x;
      y = H - y;
    }
    const cx = W / 2,
      cy = H / 2,
      dx = x - cx,
      dy = y - cy;
    const k = Math.min((W / 2 - 34) / Math.abs(dx || 1), (H / 2 - 130) / Math.abs(dy || 1));
    x = cx + dx * k;
    y = Math.min(cy + dy * k, H * 0.5);
    el.style.setProperty('--a', (Math.atan2(dy, dx) * 180) / Math.PI + 'deg');
  }
  el.className = on ? 'here' : '';
  el.hidden = false;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
}

// ── events ────────────────────────────────────────────
let newStamps = [];
function events() {
  for (const e of s.events) {
    view.event(e, s);
    switch (e.type) {
      case 'puff':
        audio.fx('puff');
        break;
      case 'boo':
        audio.fx('boo', { charge: e.charge });
        popups.push({ x: e.x, y: 1.9 * gScale(s.lv), z: e.z, text: 'BOO!', cls: 'boo', t: 0, id: ++popId });
        buzz(e.charge > 0.7 ? 25 : 12);
        break;
      case 'booMiss':
        if (s.stats.scared === 0) hint('靠近一点再吓', 'closer', 1.6);
        break;
      case 'scare': {
        audio.fx('scream', { ptype: e.ptype, n: e.n });
        const h = view.personH(e.id);
        // chained scares already show on the big counter, so only direct hits get a number
        if (!popups.some((u) => u.chain === e.chain && u.cls !== 'boo') || e.behind) floater({ x: e.x, y: h + 1.05, z: e.z, text: (e.behind ? '×2 +' : '+') + e.pts, cls: 'pts' + (e.behind ? ' x2' : ''), t: 0, chain: e.chain });
        if (e.behind) audio.fx('behind');
        else if (e.n === 1) once('behind', '绕到背后吓 ×2', 2.4);
        if (e.n >= 3) buzz(20);
        if (e.ptype === 'guard') once('faint', '保安吓晕了！', 1.8);
        if (e.ptype === 'rider') once('parcel', '外卖撒了一地！', 1.6);
        break;
      }
      case 'granny':
        audio.fx('granny');
        buzz([50, 40, 50]);
        save.tips = save.tips || {};
        save.tips.grannyN = (save.tips.grannyN || 0) + 1;
        if (save.tips.grannyN <= 3) hint('从背后吓她！', 'granny', 2.4, true);
        if (e.lost > 0) floater({ x: s.g.x, y: 2.2, z: s.g.z, text: '-' + Math.round(e.lost), cls: 'pts', t: 0 });
        break;
      case 'bark':
        audio.fx('bark');
        once('bark', '狗叫招来捉鬼人！', 2.2, true);
        break;
      case 'spotted':
        audio.fx('spotted');
        break;
      case 'beamIn':
        once('beam', '被照到了！快躲开', 2.2, true);
        break;
      case 'tired':
        once('tired', '他跑累了，快溜！', 1.8);
        break;
      case 'hunterNo':
        audio.fx('miss');
        hint('要从背后吓他', 'hunterNo', 1.8, true);
        break;
      case 'hunterScared':
        audio.fx('hunterScared');
        floater({ x: e.x, y: 2.5, z: e.z, text: '+' + e.pts, cls: 'pts x2', t: 0 });
        reveal('反吓捉鬼人！', '', thumbs.hunter);
        break;
      case 'level':
        audio.fx('level', { lv: e.lv });
        restart($('lvChip'), 'pop');
        if (e.lv === PHASE_LV) {
          audio.fx('unlock');
          reveal('解锁 穿墙', '能飘过房子和栅栏', thumbs.ghost);
        } else if (e.lv === HAUNT_LV) {
          audio.fx('unlock');
          reveal('解锁 附身', '靠近路灯·垃圾桶·电视', thumbs.ghost);
        } else reveal(`长到 ${e.lv} 级！`, e.lv === MAXLV ? '镇上最大的幽灵' : '吓得更远了', thumbs.ghost);
        break;
      case 'phase':
        audio.fx('phase');
        break;
      case 'hauntFail':
        audio.fx('miss');
        wobble($('hauntBtn'));
        hint(e.why === 'busy' ? '已经附身啦' : e.why === 'cool' ? '附身冷却中' : e.why === 'far' ? '再靠近一点' : '5 级才能附身', 'hf' + e.why, 1.2, true);
        break;
      case 'haunt':
        audio.fx('haunt');
        hint(`附身${HAUNT_NAME[e.spot.kind]}！`, 'hauntOn', 1.6);
        break;
      case 'hauntScare':
        break;
      case 'chainEnd':
        if (e.n >= 3) {
          audio.fx('chain', { n: e.n });
          const f = $('flash');
          f.className = '';
          void f.offsetWidth;
          f.className = 'on';
          if (e.n >= 4) reveal(`${e.n} 连锁！`, `+${e.pts} 恐惧`);
        }
        break;
      case 'stamp':
        toastQ.push(e.id);
        newStamps.push(e.id);
        $('albumDot').hidden = false;
        break;
      case 'dawn':
        showDawn(e);
        break;
      case 'megaReady':
        audio.fx('megaReady');
        once('megaReady', '肚子满了！按住吓不放', 2.6);
        break;
      case 'bellyFull':
        hint('肚子满了！快去存', 'full', 1.8);
        break;
      case 'megaArmed':
        audio.fx('megaArmed');
        buzz(20);
        break;
      case 'mega': {
        audio.fx('mega');
        buzz([40, 30, 80]);
        slowT = 1.1;
        const f = $('flash');
        f.className = 'gold';
        void f.offsetWidth;
        f.className = 'gold on';
        popups.push({ x: e.x, y: 2.6 * ghostSize(s), z: e.z, text: '超级BOO!!', cls: 'boo big', t: 0, id: ++popId });
        break;
      }
      case 'bank': {
        audio.fx('bank', { mult: e.mult });
        buzz(30);
        restart($('soulChip'), 'pop');
        restart($('belly'), 'bank');
        reveal(`+${e.amt} 灵力`, e.mult >= 2 ? '满肚子！×2' : e.mult > 1 ? `×${e.mult}` : '存进鬼屋', thumbs.home);
        once('bankTip', '越满存得越多', 2.2);
        break;
      }
      case 'spill':
        audio.fx('spill');
        restart($('belly'), 'spill');
        popups.push({ x: e.x, y: 2.2 * ghostSize(s), z: e.z, text: '-' + Math.round(e.amt), cls: 'pts soul', t: 0, id: ++popId });
        once('spill', '洒了！快捡回来', 2);
        break;
      case 'wisp':
        audio.fx('wisp');
        break;
      case 'disguise':
        audio.fx('disguise');
        once('disg', '别动，等人靠近', 2.2);
        break;
      case 'disguiseNew':
        newStamps.push('d:' + e.kind);
        $('albumDot').hidden = false;
        remember();
        audio.fx('unlock');
        reveal('新伪装！', DISGUISES[e.kind].name, thumbs['d:' + e.kind]);
        break;
      case 'disguiseFail':
        audio.fx('miss');
        wobble($('disgBtn'));
        break;
      case 'undisguise':
        if (e.why !== 'ambush') audio.fx('disguise');
        break;
      case 'ambushPop':
        audio.fx('ambush');
        popups.push({ x: e.x, y: 2.2, z: e.z, text: '埋伏！', cls: 'boo', t: 0, id: ++popId });
        break;
      case 'houseHaunted':
        audio.fx('house');
        restart($('townChip'), 'pop');
        reveal('鬼屋 +1！', `鬼镇 ${e.n}/9`, thumbs.home);
        if (e.n === 1) hint('鬼屋也能存灵力', 'house1', 2.4);
        break;
      case 'ghostStreet':
        audio.fx('street');
        setTimeout(() => reveal('鬼街！', e.side === 'n' ? '北边一整条街闹鬼了' : '南边一整条街闹鬼了'), 2200);
        break;
      case 'townHaunted':
        remember();
        setTimeout(() => reveal('整个小镇都闹鬼了！', '明晚：百鬼夜行'), 4400);
        break;
    }
  }
}

// ── dawn ──────────────────────────────────────────────
let lvStart = s.lv,
  xpStart = s.fear;
const lvFrac = (lv, xp) => (lv >= MAXLV ? 1 : Math.max(0, Math.min(1, (xp - LV[lv - 1]) / (LV[lv] - LV[lv - 1]))));
function showDawn(e) {
  clearInput();
  $('album').hidden = $('shop').hidden = true;
  $('side').hidden = $('pad').hidden = true;
  // clear the night's floating bits so the card is clean
  $('chain').hidden = true;
  chainShown = 0;
  hintQ = [];
  hintT = 0;
  $('hint').hidden = true;
  toastQ = [];
  $('toast').hidden = true;
  audio.fx('dawn');
  audio.play(false);
  setText($('dawnNight'), e.stats.finale ? '百鬼夜行！' : `第 ${s.night} 夜`);
  $('dawn').classList.toggle('finale', !!e.stats.finale);
  setText($('dScared'), e.stats.scared);
  setText($('dChain'), e.stats.chain);
  setText($('dFear'), Math.round(e.stats.banked));
  $('dFear').nextElementSibling.textContent = '灵力';
  setText($('dMega').querySelector('b'), e.stats.mega);
  setText($('dAmbush').querySelector('b'), e.stats.ambush);
  setText($('dHouses').querySelector('b'), e.stats.houses);
  setText($('dTown'), e.haunted + '/9');
  $('dawnHome').src = thumbs.home;
  $('dTownBar').style.width = '0%';
  setText($('dSoul'), Math.round(e.soul));
  $('dawnFace').src = thumbs['p:kid'];
  $('dawnGhost').src = thumbs.ghost;
  setText($('dLv'), e.lv);
  const up = e.lv > lvStart;
  $('dLvBar').style.width = (up ? 0 : lvFrac(lvStart, xpStart) * 100).toFixed(1) + '%';
  setText($('dLvNext'), e.lv >= MAXLV ? (up ? '升到满级了！' : '满级幽灵') : (up ? `升到 ${e.lv} 级！` : '') + `再吓 ${Math.ceil(LV[e.lv] - s.fear)} 点升 ${e.lv + 1} 级`);
  $('dawnLv').classList.toggle('up', up);
  const fresh = newStamps.length;
  setText($('dawnNew'), [e.stats.finale ? '小幽灵们陪你游了一整晚街' : '', e.stats.dawnBank ? `天亮匆匆存了 ${e.stats.dawnBank}` : '', fresh ? `图鉴 +${fresh}` : e.record ? '新纪录！' : ''].filter(Boolean).join(' · '));
  newStamps = [];
  setTimeout(() => {
    $('dawn').hidden = false;
    requestAnimationFrame(() => {
      $('dLvBar').style.width = (fearInLevel(s) * 100).toFixed(1) + '%';
      $('dTownBar').style.width = ((e.haunted / 9) * 100).toFixed(1) + '%';
    });
  }, 900);
  remember();
}
$('nextNight').addEventListener('click', () => {
  if ($('dawn').hidden || !$('shop').hidden || s.phase !== 'dawn') return;
  clearInput();
  $('album').hidden = true;
  audio.unlock();
  audio.fx('tap');
  nextNight(s);
  lvStart = s.lv;
  xpStart = s.fear;
  view.rebuild(s);
  s.lookAhead = true;
  $('dawn').hidden = true;
  $('side').hidden = $('pad').hidden = false;
  view.setYaw(Math.PI + 0.25);
  lastScared = 0;
  popups = [];
  audio.play(true);
  remember();
  nightIntro();
});
$('dawnShop').addEventListener('click', () => openShop());
function nightIntro() {
  if (s.finale) {
    audio.fx('house');
    reveal('百鬼夜行！', '小幽灵们来陪你游街');
    return;
  }
  if (s.hunters.some((h) => h.van)) hint('捉鬼车来了！', 'van', 2, true);
  else if (s.hunters.length > 1) hint(`捉鬼人 ×${s.hunters.length}`, 'hunters' + s.hunters.length, 1.8, true);
  if (s.people.some((p) => p.type === 'tvcrew')) hint('电视台来拍鬼屋！', 'tv', 2.2);
  else if (s.people.some((p) => p.type === 'tourist')) hint('游客来鬼屋找吓', 'tour', 2.2);
}
// ── shop ──────────────────────────────────────────────
const UP_ICON = {
  range: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="#8a6ae8" stroke-width="3" stroke-dasharray="4 3"/><circle cx="16" cy="16" r="6" fill="#b48cff"/></svg>',
  belly: '<svg viewBox="0 0 32 32"><path d="M16 4c-6 0-10 5-10 11v13l3.3-2.4 3.4 2.4 3.3-2.4 3.4 2.4 3.3-2.4L26 28V15c0-6-4-11-10-11z" fill="#fff" stroke="#3a2a6a" stroke-width="2"/><circle cx="16" cy="18" r="5" fill="#9ff0ff"/></svg>',
  sneak: '<svg viewBox="0 0 32 32"><path d="M4 16c4-6 8-8 12-8s8 2 12 8c-4 6-8 8-12 8s-8-2-12-8z" fill="#fff" stroke="#3a2a6a" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="#3a2a6a"/><path d="M5 27L27 5" stroke="#e2453a" stroke-width="3" stroke-linecap="round"/></svg>',
  speed: '<svg viewBox="0 0 32 32"><path d="M6 10h10M4 16h12M6 22h10" stroke="#8a6ae8" stroke-width="2.6" stroke-linecap="round"/><path d="M22 6c-3 0-5 3-5 6v12l1.5-1 1.5 1 1.5-1 1.5 1 1.5-1 1.5 1V12c0-3-2-6-4-6z" fill="#fff" stroke="#3a2a6a" stroke-width="1.8"/></svg>',
  disguise: '<svg viewBox="0 0 32 32"><path d="M8 16c0-5 4-8 8-8s8 3 8 8-4 11-8 11-8-6-8-11z" fill="#ff8a2a" stroke="#7a3a08" stroke-width="2"/><path d="M16 8c0-2 1-3 3-4" stroke="#4f8a2c" stroke-width="2.4" stroke-linecap="round"/><circle cx="12.5" cy="15" r="1.8" fill="#3a1a08"/><circle cx="19.5" cy="15" r="1.8" fill="#3a1a08"/></svg>',
};
function openShop(flash = null) {
  if (mode !== 'play' || !$('album').hidden || (s.phase !== 'night' && $('dawn').hidden)) return;
  clearInput();
  audio.unlock();
  setText($('shopSoul'), `灵力 ${Math.round(s.soul)}`);
  const L = $('shopList');
  L.replaceChildren();
  for (const k of UP_KEYS) {
    const c = upCost(s, k);
    const row = document.createElement('div');
    row.className = 'up' + (flash === k ? ' bought' : '');
    row.innerHTML = `<i class="ic">${UP_ICON[k]}</i><span><b></b><small></small><i class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < s.up[k] ? 'on' : ''}"></i>`).join('')}</i></span><button class="buy${c == null ? ' max' : ''}"></button>`;
    row.querySelector('b').textContent = UPS[k].name;
    row.querySelector('small').textContent = UPS[k].desc;
    const bt = row.querySelector('.buy');
    if (c == null) bt.textContent = '满级';
    else bt.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 2c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-3 0-5 1-7z" fill="#e8fff8" stroke="#2a6a8a" stroke-width="2"/></svg>${c}`;
    bt.disabled = c == null || s.soul < c;
    bt.onclick = () => {
      if (buy(s, k)) {
        audio.fx('buy');
        remember();
        openShop(k);
      } else audio.fx('miss');
    };
    L.append(row);
  }
  $('shop').hidden = false;
}
$('shopBtn').addEventListener('click', () => openShop());
$('shopClose').addEventListener('click', () => {
  $('shop').hidden = true;
  setText($('dSoul'), Math.round(s.soul));
});

// ── album ─────────────────────────────────────────────
const TABS = [
  { kind: 'folk', name: '路人' },
  { kind: 'disg', name: '伪装' },
  { kind: 'ach', name: '成就' },
];
let albumTab = 0;
function openAlbum(tab = albumTab) {
  if (mode !== 'play' || s.phase !== 'night' || !$('shop').hidden) return;
  clearInput();
  albumTab = tab;
  $('albumDot').hidden = true;
  const tabs = $('albumTabs');
  tabs.replaceChildren();
  let collected = 0;
  TABS.forEach((tb, i) => {
    const b = document.createElement('button');
    b.className = 'tab' + (i === tab ? ' on' : '');
    const got = tb.kind === 'folk' ? TYPE_IDS.filter((id) => s.stamps.has('p:' + id)).length : tb.kind === 'disg' ? s.disguises.size : ACHIEVE.filter((a) => s.stamps.has('a:' + a.id)).length;
    collected += got;
    b.innerHTML = `${tb.name}<small>${got}/${tb.kind === 'folk' ? TYPE_IDS.length : tb.kind === 'disg' ? DISGUISE_IDS.length : ACHIEVE.length}</small>`;
    b.onclick = () => openAlbum(i);
    tabs.append(b);
  });
  setText($('albumCount'), `${collected}/${STAMPS.length + DISGUISE_IDS.length}`);
  const body = $('albumPage');
  body.replaceChildren();
  if (TABS[tab].kind === 'folk') {
    const g = document.createElement('div');
    g.className = 'folk';
    for (const id of TYPE_IDS) {
      const got = s.stamps.has('p:' + id);
      const T = TYPES[id];
      const f = document.createElement('div');
      f.className = 'card' + (got ? '' : ' no');
      f.innerHTML = `<div class="frame"><img src="${thumbs['p:' + id]}" alt="">${got ? '<i>吓</i>' : ''}</div><span><b></b><small></small></span>`;
      f.querySelector('b').textContent = got ? T.name : '？？？';
      f.querySelector('small').textContent = got ? T.desc : '还没吓到过';
      g.append(f);
    }
    body.append(g);
    body.append(Object.assign(document.createElement('p'), { className: 'tip', textContent: `最长连锁 ×${s.best.chain} · 一夜最多吓到 ${s.best.night} 人` }));
  } else if (TABS[tab].kind === 'disg') {
    const g = document.createElement('div');
    g.className = 'folk';
    for (const id of DISGUISE_IDS) {
      const got = s.disguises.has(id);
      const f = document.createElement('div');
      f.className = 'card' + (got ? '' : ' no');
      f.innerHTML = `<div class="frame"><img src="${thumbs['d:' + id]}" alt=""></div><span><b></b><small></small></span>`;
      f.querySelector('b').textContent = got ? DISGUISES[id].name : '？？？';
      f.querySelector('small').textContent = got ? '在' + DISGUISES[id].where + '变' : '去' + DISGUISES[id].where + '试试';
      g.append(f);
    }
    body.append(g);
    body.append(Object.assign(document.createElement('p'), { className: 'tip', textContent: '伪装时别动，路人会走过来；跳出来吓 ×2' }));
  } else {
    for (const a of ACHIEVE) {
      const got = s.stamps.has('a:' + a.id);
      const f = document.createElement('div');
      f.className = 'ch' + (got ? ' got' : '');
      f.innerHTML = `<i>${got ? '★' : '☆'}</i><span><b></b><br><small></small></span>`;
      f.querySelector('b').textContent = a.name;
      f.querySelector('small').textContent = a.desc;
      body.append(f);
    }
  }
  $('album').hidden = false;
}
$('albumBtn').addEventListener('click', () => {
  audio.unlock();
  openAlbum();
});
$('albumClose').addEventListener('click', () => ($('album').hidden = true));

// ── start ─────────────────────────────────────────────
function begin() {
  audio.unlock();
  mode = 'play';
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('pad').hidden = false;
  audio.play(true);
  view.setYaw(Math.PI + 0.25);
  s.lookAhead = true;
  once('start', '按住「吓」，松手 BOO！', 3);
  nightIntro();
}
$('start').addEventListener('click', begin);
{
  const n = s.stamps.size;
  $('introStats').textContent = n > 0 || s.night > 1 ? `第 ${s.night} 夜 · ${s.lv} 级 · 灵力 ${Math.round(s.soul)} · 鬼镇 ${hauntedCount(s)}/9` : '';
  setText($('start'), s.night > 1 ? '继续' : '出发');
  $('start').disabled = false;
}
const ICON_ON = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12q4 4 0 8M24.5 8.5q8 7.5 0 15"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12l7 8M28 12l-7 8"/></svg>';
const muteUI = () => ($('mute').innerHTML = save.muted ? ICON_OFF : ICON_ON);
$('mute').addEventListener('click', () => {
  save.muted = !save.muted;
  audio.unlock();
  audio.setMute(save.muted);
  persist();
  muteUI();
});
muteUI();
addEventListener('visibilitychange', () => document.hidden && mode === 'play' && remember());

// ── loop ──────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  saveT = 5,
  quality = 1,
  lateWarned = false;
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
let slowT = 0;
function advance(dt0, inp = null) {
  const paused = !$('album').hidden || !$('shop').hidden;
  // a 超级BOO plays in slow motion for a moment
  slowT = Math.max(0, slowT - dt0);
  const dt = slowT > 0 ? dt0 * (0.3 + 0.7 * (1 - slowT / 1.1) ** 3) : dt0;
  if (mode === 'play' && !paused) {
    updateHauntFocus();
    step(s, dt, inp || input());
    events();
    audio.tick();
    if (s.phase === 'night' && s.nightT > NIGHT - 10 && !lateWarned) {
      lateWarned = true;
      hint('天快亮了！', 'late', 1.8, true);
    }
    if (s.nightT < 1) lateWarned = false;
    if ((saveT -= dt) < 0) {
      saveT = 5;
      remember();
    }
  }
  if (!paused) view.update(s, dt);
  view.render();
  if (mode === 'play') {
    hud(dt);
    labels(dt);
    hunterMarks();
    if ((mapT -= dt) <= 0) {
      mapT = 1 / 20;
      minimap(s, view.yaw, performance.now() / 1000);
    }
  }
  showHints(dt0);
  showToast(dt0);
  if (revealT > 0 && (revealT -= dt0) <= 0) $('reveal').hidden = true;
}
requestAnimationFrame(frame);

if (DEV)
  window.__g = {
    get state() {
      return s;
    },
    view,
    go: begin,
    album: openAlbum,
    // step frames reading the real input (buttons, stick, keys)
    frames(sec) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30);
    },
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30, { x: 0, z: 0, ...inp });
    },
    put(x, z) {
      s.g.x = x;
      s.g.z = z;
      s.g.vx = s.g.vz = 0;
    },
    lv(n) {
      s.lv = n;
      s.fear = LV[n - 1];
    },
    belly(f) {
      s.belly = f * (100 + 35 * s.up.belly);
    },
    soul(n) {
      s.soul = n;
    },
    houseFear(i, v) {
      s.houseFear[i] = v;
    },
    shop: () => openShop(),
    dawn() {
      s.nightT = NIGHT - 0.01;
    },
    next: () => $('nextNight').click(),
    metrics: () => ({ ...view.renderer.info.render }),
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
