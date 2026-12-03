import { create, step, stars, GATES, RINGS, gateNeed, clamp, speedOf } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { makeSound } from './sound.mjs';

const $ = (id) => document.getElementById(id);
const args = new URLSearchParams(location.search),
  dev = args.has('dev');
// Same island every round, so players learn where the big stuff is.
const SEED = Number(args.get('seed') || 7);
const SAVE = 'tornado-town-v1';
const save = (() => {
  try {
    return JSON.parse(localStorage.getItem(SAVE)) || {};
  } catch {
    return {};
  }
})();
const persist = () => {
  try {
    localStorage.setItem(SAVE, JSON.stringify(save));
  } catch {}
};
let s = create(SEED),
  mode = 'intro',
  clock = 0,
  stamp = 0,
  paused = false,
  drag = null,
  lastSec = -1,
  pops = [],
  acc = 0,
  seen = new Set(),
  shownScore = 0;
const keys = new Set(),
  sound = makeSound(),
  canvas = $('world'),
  thumbs = makeThumbs(),
  view = createView(canvas, s);
view.reset(s);
const img = (id, cls = '') => `<img class="${cls}" src="${thumbs[id]}" alt="">`;

const star = '<svg viewBox="0 0 28 26"><path d="m14 2 3 7 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1z"/></svg>';
const speaker = (m) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z"/>' +
  (m ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>') +
  '</svg>';
const muteUI = () => ($('mute').innerHTML = speaker(sound.muted));
muteUI();
$('mute').onclick = () => {
  sound.unlock();
  sound.toggle();
  muteUI();
};
// One picture per ring, from that ring's signature thing.
const RING_ICON = ['flower', 'car', 'house', 'lighthouse', 'cargo', 'island', 'skyscraper', 'cruise', 'volcano', 'mountain'];
function bestUI() {
  const far = save.farIdx || 0;
  $('best').innerHTML = far > 0 ? img(RING_ICON[far]) + '<span>最远到过 ' + RINGS[far].name + '</span>' : '';
}
bestUI();

function start() {
  sound.unlock();
  s = create(SEED);
  view.reset(s);
  mode = 'play';
  acc = 0;
  lastSec = -1;
  shownScore = 0;
  $('intro').hidden = $('results').hidden = true;
  $('hud').hidden = false;
  $('reveal').hidden = $('hint').hidden = true;
  for (const p of pops) p.el.remove();
  pops = [];
  seen = new Set();
  hints = [];
  hintT = revealUntil = 0;
  hud();
}
$('start').onclick = start;
$('again').onclick = start;

function pop(html, x, y, z, cls = '') {
  if (pops.length > 18) pops.shift().el.remove();
  const el = document.createElement('span');
  el.className = 'pop ' + cls;
  el.innerHTML = html;
  $('pops').appendChild(el);
  pops.push({ el, x, y, z, age: 0, life: cls.includes('big') ? 1.4 : 0.9 });
}
// Hint line: one at a time, queued, white stroked text with a small picture.
let hints = [],
  hintT = 0,
  revealUntil = 0;
function hint(html, now = false) {
  if (now) {
    hints = [];
    hintT = 0;
  }
  if (hints.length > 3) hints.shift();
  hints.push(html);
}
function showHints(dt) {
  if ((hintT -= dt) > 0) return;
  const h = $('hint');
  if (!hints.length) {
    h.hidden = true;
    return;
  }
  h.innerHTML = hints.shift();
  h.hidden = false;
  h.style.animation = 'none';
  void h.offsetWidth;
  h.style.animation = '';
  hintT = 1.4;
}
// Reuse the goal row and leave the playfield free while the gate breaks.
function reveal(icon, text, sub = '') {
  const r = $('reveal');
  r.querySelector('img').src = thumbs[icon];
  r.querySelector('strong').textContent = text;
  r.querySelector('small').textContent = sub;
  r.hidden = false;
  r.style.animation = 'none';
  void r.offsetWidth;
  r.style.animation = '';
  revealUntil = performance.now() + 1000;
}
function events() {
  for (const e of s.events) {
    if (e.type === 'eat') {
      sound.eat(e.rel, e.s);
      if (e.rel > 0.35) view.puff(e.x, e.z, e.s * 0.6, 10);
      if (e.rel > 0.6) view.kick(0.5);
      // A picture of each kind of thing the first time it gets lifted.
      if (!seen.has(e.kind + e.k) && e.s >= 0.3) {
        seen.add(e.kind + e.k);
        pop(img(e.kind) + '<b>+' + e.pts.toLocaleString('zh-CN') + '</b>', e.x, e.s * 1.2 + 0.6, e.z, e.s >= 3 ? 'big' : '');
      } else if (e.pts >= 50) pop('+' + e.pts.toLocaleString('zh-CN'), e.x, e.s + 0.5, e.z, 'pts');
    } else if (e.type === 'unlock') {
      sound.unlockChime();
      hint(img(e.id) + '<span>' + e.name + ' 能卷了</span>');
    } else if (e.type === 'landmark') {
      // The first lighthouse, volcano, stadium and mountain each add a few seconds.
      view.kick(1);
      addTime(e.add);
      hint(img(e.kind) + '<span>' + e.name + '！</span>', true);
    } else if (e.type === 'gate') {
      addTime(e.add);
      // The whole ring blows open: big shake, dust all round it, a fanfare.
      sound.gate();
      view.kick(1.4);
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        view.puff(Math.cos(a) * e.r, Math.sin(a) * e.r, 1.6 + e.r * 0.03, 4, 1);
      }
      reveal(RING_ICON[e.index + 1], '新区域 ' + e.name, '+' + e.add + ' 秒');
    } else if (e.type === 'bump') {
      sound.bump();
      view.kick(0.25);
    } else if (e.type === 'land') {
      sound.land();
      view.puff(e.x, e.z, 0.5, 6);
    } else if (e.type === 'end') end();
  }
  s.events.length = 0;
}
function addTime(n) {
  const el = document.createElement('span');
  el.className = 'plus';
  el.textContent = '+' + n + '秒';
  const chip = $('timeChip');
  chip.appendChild(el);
  setTimeout(() => el.remove(), 1400);
  chip.classList.remove('gain');
  void chip.offsetWidth;
  chip.classList.add('gain');
}
function setImg(el, id) {
  if (el.dataset.id === id) return;
  el.dataset.id = id;
  el.src = thumbs[id] || '';
  el.hidden = !thumbs[id];
}
function compactScore(points) {
  if (points < 10000) return String(points);
  const unit = points >= 1e8 ? 1e8 : 1e4;
  const value = points / unit;
  const short = value < 10 ? Math.floor(value * 10) / 10 : Math.floor(value);
  return short + (unit === 1e8 ? '亿' : '万');
}
function hud() {
  const sec = Math.ceil(s.time);
  $('time').textContent = sec;
  $('timeChip').classList.toggle('low', sec <= 10);
  if (mode === 'play' && sec !== lastSec && sec <= 5) sound.tick();
  lastSec = sec;
  // score rolls up quickly
  shownScore += (s.score - shownScore) * 0.25;
  if (s.score - shownScore < 1) shownScore = s.score;
  $('score').textContent = compactScore(Math.round(shownScore));
  // goal: the next ring to break open, and how far along
  const g = GATES[s.opened];
  if (g) {
    const prev = s.opened ? gateNeed(s, s.opened - 1) : 0,
      need = gateNeed(s, s.opened);
    $('goalBar').firstElementChild.style.width = clamp((s.score - prev) / (need - prev), 0, 1) * 100 + '%';
    $('goalText').textContent = '冲开 ' + g.name;
    $('goalAmount').textContent = Math.round((clamp((s.score - prev) / (need - prev), 0, 1)) * 100) + '%';
    setImg($('goalIcon'), RING_ICON[s.opened + 1]);
  } else {
    $('goalBar').firstElementChild.style.width = '100%';
    $('goalText').textContent = '到了世界尽头';
    $('goalAmount').textContent = '';
    setImg($('goalIcon'), RING_ICON[RINGS.length - 1]);
  }
  // next thing that becomes liftable
  const next = s.ladder[s.unlocked];
  $('goal').querySelector('.also').hidden = !next;
  if (next) setImg($('nextImg'), next.id);
}
function end() {
  mode = 'end';
  drag = null;
  $('stick').hidden = true;
  $('hud').hidden = true;
  $('reveal').hidden = true;
  sound.end();
  const n = stars(s),
    here = s.opened;
  // The result is how far out you got, not the single biggest thing.
  $('reached').innerHTML = img(RING_ICON[here]) + '<strong>' + RINGS[here].name + '</strong>';
  $('trail').innerHTML = RINGS.map((r, i) => `<li class="${i < here ? 'on' : i === here ? 'here' : ''}" title="${r.name}"></li>`).join('');
  $('stars').innerHTML = [0, 1, 2].map((i) => star.replace('<svg', `<svg class="${i < n ? 'on' : ''}"`)).join('');
  $('summary').innerHTML = '<b>' + s.score.toLocaleString('zh-CN') + '</b> 分 · 卷走 ' + s.eaten + ' 样';
  if (!save.farIdx || here > save.farIdx) save.farIdx = here;
  save.top = Math.max(save.top || 0, s.score);
  persist();
  bestUI();
  $('results').hidden = false;
}

// ── input: floating stick, screen up = north ───────────────
canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: 0, az: 0 };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  const r = canvas.getBoundingClientRect();
  const st = $('stick');
  st.style.left = e.clientX - r.left + 'px';
  st.style.top = e.clientY - r.top + 'px';
  st.firstElementChild.style.transform = '';
  st.hidden = false;
});
canvas.addEventListener('pointermove', (e) => {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y,
    len = Math.hypot(dx, dy);
  // Full speed from a short drag; the knob follows up to 44 px.
  const k = len < 6 ? 0 : Math.min(1, len / 40) / (len || 1);
  drag.ax = dx * k;
  drag.az = dy * k;
  const kk = Math.min(28, len) / (len || 1);
  $('stick').firstElementChild.style.transform = `translate(${dx * kk}px,${dy * kk}px)`;
});
const release = (e) => {
  if (drag?.id !== e.pointerId) return;
  drag = null;
  $('stick').hidden = true;
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', (e) => {
  if (!KEYS.includes(e.code)) return;
  e.preventDefault();
  keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
function input() {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  return {
    x: (drag?.ax || 0) + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
    z: (drag?.az || 0) + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp'),
  };
}

// ── loop ───────────────────────────────────────────────────
let avg = 1 / 60,
  samples = 0;
function frame(dt) {
  clock += dt;
  if (mode === 'play') {
    acc += dt;
    const u = input();
    while (acc >= 1 / 60) {
      step(s, 1 / 60, u);
      acc -= 1 / 60;
      events();
      if (mode !== 'play') break;
    }
    const sp = Math.hypot(s.tw.vx, s.tw.vz) / speedOf(s.tw.r);
    sound.wind(s.tw.r, sp, true);
    hud();
  } else sound.wind(s.tw.r, 0, mode === 'end');
  view.update(s, dt, clock, false, mode);
  showHints(dt);
  if (revealUntil && performance.now() >= revealUntil) {
    $('reveal').hidden = true;
    revealUntil = 0;
  }
  pops = pops.filter((p) => {
    p.age += dt;
    if (p.age >= p.life) {
      p.el.remove();
      return false;
    }
    const a = view.project(p.x, p.y + p.age * 2, p.z);
    p.el.style.left = a.x + 'px';
    p.el.style.top = a.y + 'px';
    p.el.style.opacity = Math.min(1, (p.life - p.age) * 4);
    return true;
  });
}
function loop(t) {
  const raw = stamp ? (t - stamp) / 1000 : 0;
  stamp = t;
  if (!paused && !document.hidden) {
    const dt = clamp(raw, 0, 0.05);
    if (!dev && raw > 0 && raw < 0.3) {
      avg = avg * 0.95 + raw * 0.05;
      if (++samples > 90 && avg > 1 / 42 && view.dpr > 1) {
        view.setDpr(Math.max(1, view.dpr - 0.25));
        samples = 0;
      }
    }
    frame(dt);
  }
  requestAnimationFrame(loop);
}
addEventListener('resize', view.resize);
new ResizeObserver(view.resize).observe(canvas);
view.update(s, 0.016, 0, true, 'intro');
$('start').disabled = false;
requestAnimationFrame(loop);

if (dev)
  window.__tw = {
    get state() {
      return s;
    },
    get mode() {
      return mode;
    },
    go() {
      start();
    },
    pause(v = true) {
      paused = v;
    },
    // Fast-forward with a steering input; frames are drawn at the end.
    tick(sec, u = { x: 0, z: 0 }) {
      for (let t = 0; t < sec - 1e-6; t += 1 / 60) {
        if (mode === 'play') {
          step(s, 1 / 60, u);
          events();
        }
        clock += 1 / 60;
      }
      frame(1 / 60);
    },
    frame: (dt = 1 / 60) => frame(dt),
    grow(r) {
      s.tw.r = r;
      frame(1 / 60);
    },
    teleport(x, z) {
      s.tw.x = x;
      s.tw.z = z;
      frame(1 / 60);
    },
    thumbs,
    metrics: () => ({ ...view.renderer.info.render, dpr: view.dpr }),
  };
