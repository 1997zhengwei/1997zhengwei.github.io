// 小火车铺到天边 — input (one finger draws rails, drag pans, pinch zooms), HUD, labels,
// tutorial ghost finger, shop, autosave and the ?dev API (window.__tt).
import { create, step, toSave, newSave, planStroke, commitStroke, pickStart, pieceAt, erasePlan, erasePiece, tapTrain, tapHerd, tapRock, buy, price, UPG, STATIONS, TYPES, CFG, samplePath, endInfo, connectedCount, tankOf, height, LINE_COLS, projectU, nightK } from './rules.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const Q = new URLSearchParams(location.search);
const DEV = Q.has('dev');
const KEY = 'toy-train-v1' + (DEV ? '-dev' : '');
let save = { ...newSave(), muted: false, seen: {} };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
} catch {}
let noSave = DEV && Q.has('shot');
const persist = () => {
  if (noSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const audio = createAudio(save.muted);
let view;
try {
  if (Q.get('vw')) Object.assign(game.style, { width: Q.get('vw') + 'px', right: 'auto' });
  view = createView($('world'), { keep: DEV });
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
let s = create(save);
let titleWorld = s.lines.some(L => L.path) ? create(save) : null;
view.rebuild(s);
let mode = 'intro';
const commit = () => {
  save = { ...save, ...toSave(s) };
  persist();
};
let touched = false;
addEventListener('pointerdown', () => (touched = true), { capture: true });
const buzz = (ms) => {
  if (!touched || !navigator.userActivation?.hasBeenActive) return;
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch {}
};
const COIN = '<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9" fill="#ffcf3a" stroke="#8a5a10" stroke-width="1.8"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#e0a020" stroke-width="1.6"/></svg>';
const RAIL = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="3" rx="1" fill="#a5683a"/><rect x="3" y="11" width="18" height="3" rx="1" fill="#a5683a"/><rect x="3" y="17" width="18" height="3" rx="1" fill="#a5683a"/><path d="M8 2v21M16 2v21" stroke="#7a8490" stroke-width="2.4"/></svg>';
const ICONS = {
  home: '<path d="M4 12L12 5l8 7v8h-5v-5H9v5H4z" fill="#fff"/>',
  farm: '<path d="M12 21V9M12 13c-4 0-6-3-6-6 4 0 6 3 6 6zM12 11c4 0 6-3 6-6-4 0-6 3-6 6zM12 17c-3 0-5-2-5-4 3 0 5 2 5 4zM12 17c3 0 5-2 5-4-3 0-5 2-5 4z" fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/>',
  market: '<path d="M4 9l2-5h12l2 5zM5 10h14v10H5z" fill="#fff"/><path d="M9 20v-5h6v5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  wood: '<path d="M12 2l6 8h-3l4 6H5l4-6H6z" fill="#fff"/><rect x="10.5" y="16" width="3" height="5" fill="#fff"/>',
  harbour: '<circle cx="12" cy="5" r="2.2" fill="none" stroke="#fff" stroke-width="2"/><path d="M12 7v13M7 11h10M5 14c0 4 3 6 7 6s7-2 7-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  resort: '<path d="M4 18c2-2 4 2 6 0s4 2 6 0 4 2 4 0M8 13c-1-2 1-3 0-5M12 13c-1-2 1-3 0-5M16 13c-1-2 1-3 0-5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" fill="none" stroke="#2a8ab8" stroke-width="2.2" stroke-linecap="round"/>',
  oasis: '<path d="M12 21v-9M12 12c-2-4-6-4-8-2 3-1 5 0 8 2zM12 12c2-4 6-4 8-2-3-1-5 0-8 2zM12 12c-1-4 1-7 4-8-2 2-3 5-4 8z" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/><path d="M6 21h12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
};
const STAGE_NAMES = ['', '帐篷营地', '木屋小村', '集市小镇', '砖瓦小城'];

// ── HUD numbers that count up ──
const shown = { coins: s.coins, track: s.track };
function hud(dt) {
  for (const k of ['coins', 'track']) {
    const target = Math.floor(s[k]);
    if (shown[k] !== target) {
      const d = target - shown[k];
      shown[k] += Math.sign(d) * Math.max(1, Math.ceil(Math.abs(d) * Math.min(1, dt * 8)));
      if (Math.abs(target - shown[k]) < 1) shown[k] = target;
    }
  }
  $('coinN').textContent = Math.floor(shown.coins);
  $('railN').textContent = Math.floor(shown.track) + '米';
  $('netN').textContent = connectedCount(s);
  $('railChip').classList.toggle('low', s.track < 25 && s.lines.some((L) => L.path));
  const canBuy = UPG.some((u) => s.coins >= price(s, u.id) && !(u.id === 'line' && s.lines.some((L) => !L.pieces.length)));
  $('shopDot').hidden = !canBuy;
}
const bump = (id) => {
  const el = $(id);
  el.classList.remove('up');
  void el.offsetWidth;
  el.classList.add('up');
};

// ── hints (one at a time, short) ──
const hintQ = [];
let hintT = 0;
function hint(text, t = 2) {
  if (hintQ.some((h) => h.text === text) || ($('hint').textContent === text && hintT > 0)) return;
  hintQ.push({ text, t });
}
const once = (k, text, t = 2.4) => {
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
function pop(text, x, y, z, cls = '') {
  const p = view.project(x, y, z);
  if (p.behind) return;
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.innerHTML = text;
  el.style.left = Math.max(60, Math.min(game.clientWidth - 60, p.x)) + 'px';
  el.style.top = Math.max(110, Math.min(game.clientHeight - 60, p.y)) + 'px';
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), cls.includes('big') ? 1650 : 1050);
}
function flyCoins(x, y, z, n) {
  const p = view.project(x, y, z);
  if (p.behind) return;
  const chip = $('coinChip').getBoundingClientRect(),
    g = game.getBoundingClientRect();
  const tx = chip.left - g.left + 18,
    ty = chip.top - g.top + 17;
  for (let i = 0; i < Math.min(8, n); i++) {
    const el = document.createElement('div');
    el.className = 'flyCoin';
    const sx = p.x + (Math.random() - 0.5) * 40,
      sy = p.y + (Math.random() - 0.5) * 30;
    el.style.left = sx + 'px';
    el.style.top = sy + 'px';
    $('flyers').appendChild(el);
    const mx = (tx - sx) * 0.35 + (Math.random() - 0.5) * 60,
      my = Math.min(ty - sy, 0) * 0.3 - 70 - Math.random() * 40;
    const an = el.animate(
      [
        { transform: 'translate(0,0) scale(0.4)', opacity: 0.2 },
        { transform: `translate(${mx * 0.4}px, ${my * 0.9}px) scale(1.25)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${mx}px, ${my}px) scale(1.1)`, offset: 0.5 },
        { transform: `translate(${tx - sx}px, ${ty - sy}px) scale(0.7)`, opacity: 1 },
      ],
      { duration: 760, delay: i * 55, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' },
    );
    an.onfinish = () => {
      el.remove();
      bump('coinChip');
    };
    setTimeout(() => el.remove(), 1600 + i * 55);
  }
}
let revealT = 0;
function reveal(title, sub) {
  const el = $('reveal');
  el.querySelector('strong').textContent = title;
  el.querySelector('small').textContent = sub;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = 2.2;
  $('flash').classList.add('on');
  setTimeout(() => $('flash').classList.remove('on'), 60);
}
let toastT = 0;
function toast(text, t = 2) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastT = t;
}

// ── labels over stations and trains ──
const stLabels = STATIONS.map((st) => {
  const el = document.createElement('div');
  el.className = 'st';
  const ty = TYPES[st.type];
  el.innerHTML = `<div class="badge" style="background:${ty.col};color:${ty.dark}"><svg viewBox="0 0 24 24">${ICONS[st.type]}</svg><span class="q" hidden></span></div><span class="stars"></span><span class="name">${st.name}</span>`;
  $('labels').appendChild(el);
  return { el, q: el.querySelector('.q'), stars: el.querySelector('.stars'), name: el.querySelector('.name'), lastQ: -1, lastStage: -1, lastServed: null };
});
const trLabels = LINE_COLS.map((col) => {
  const el = document.createElement('div');
  el.className = 'tr';
  el.style.background = col;
  $('labels').appendChild(el);
  return { el, last: '' };
});
function labels(worldState = s) {
  const d = view.cam.d;
  const far = d > 170;
  STATIONS.forEach((st, i) => {
    const L = stLabels[i],
      S = worldState.stations[i];
    const p = view.project(st.x - 5.8, st.y + (far ? 3 : 8.4), st.z - 4.2);
    const vis = !p.behind && p.x > -40 && p.x < game.clientWidth + 40 && p.y > -10 && p.y < game.clientHeight + 60;
    L.el.style.display = vis ? '' : 'none';
    if (!vis) return;
    const sc = far ? 0.85 : Math.max(0.7, Math.min(1.1, 70 / d));
    L.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%) scale(${sc})`;
    if (L.lastQ !== S.queue.length) {
      L.lastQ = S.queue.length;
      L.q.hidden = !S.queue.length;
      L.q.textContent = S.queue.length;
      L.q.classList.toggle('full', S.queue.length >= 6 + 2 * S.stage);
    }
    if (L.lastStage !== S.stage) {
      L.lastStage = S.stage;
      L.stars.textContent = '★'.repeat(S.stage);
    }
    if (L.lastServed !== S.served) {
      L.lastServed = S.served;
      L.el.classList.toggle('off', !S.served);
    }
    L.name.style.display = far || d < 60 ? '' : 'none';
  });
  worldState.lines.forEach((Ln, li) => {
    const T = trLabels[li];
    const tr = Ln.train;
    if (!tr || !Ln.path || d > 260) {
      T.el.style.display = 'none';
      return;
    }
    const p0 = samplePath(Ln.path, tr.u);
    const p = view.project(p0.x, p0.y + 6.5, p0.z);
    if (p.behind) {
      T.el.style.display = 'none';
      return;
    }
    const low = tr.water < tankOf(worldState) * 0.25;
    const txt = (tr.combo >= 2 ? '×' + tr.combo : '') + (low ? `<span class="w ${tr.water <= 0 ? 'dry' : ''}">${tr.water <= 0 ? '缺水' : '水少'}</span>` : '');
    T.el.style.display = txt ? '' : 'none';
    if (T.last !== txt) {
      T.last = txt;
      T.el.innerHTML = txt;
      T.el.classList.toggle('hot', tr.combo >= 6);
    }
    T.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
  });
}

// ── input ─────────────────────────────────────────────
const world = $('world');
const ptrs = new Map();
let gesture = null; // {kind:'draw'|'pan'|'pinch'|'tap', ...}
let bin = null;
const gpos = (e) => {
  const r = game.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
function planeAt(sx, sy, y) {
  // intersect the view ray with a flat plane (keeps panning steady over hills)
  const v = view.camera;
  const ndc = { x: (sx / game.clientWidth) * 2 - 1, y: -(sy / game.clientHeight) * 2 + 1 };
  const o = v.position.clone();
  const dir = new (o.constructor)(ndc.x, ndc.y, 0.5).unproject(v).sub(o).normalize();
  if (Math.abs(dir.y) < 1e-4) return null;
  const t = (y - o.y) / dir.y;
  if (t < 0) return null;
  return { x: o.x + dir.x * t, z: o.z + dir.z * t };
}
function hitTest(x, y) {
  // trains first (tap = toot + speed boost), then cows and rocks
  let best = null,
    bd = 46;
  s.lines.forEach((L, li) => {
    if (!L.train || !L.path) return;
    const p0 = samplePath(L.path, L.train.u - L.train.dir * 2);
    const p = view.project(p0.x, p0.y + 1.2, p0.z);
    const d = Math.hypot(p.x - x, p.y - y);
    const r = Math.max(34, 1600 / view.cam.d);
    if (d < Math.min(bd, r)) (bd = d), (best = { kind: 'train', li });
  });
  for (const h of s.herds) {
    if (h.state !== 'block' && h.state !== 'walk') continue;
    const p = view.project(h.x, height(h.x, h.z) + 1, h.z);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < Math.max(50, 2400 / view.cam.d) && d < (best ? bd : 999)) (bd = d), (best = { kind: 'herd', id: h.id });
  }
  for (const r of s.rocks) {
    const p = view.project(r.x, r.y + 1, r.z);
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < Math.max(50, 2400 / view.cam.d) && d < (best ? bd : 999)) (bd = d), (best = { kind: 'rock', id: r.id });
  }
  return best;
}
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  audio.unlock();
  const p = gpos(e);
  ptrs.set(e.pointerId, p);
  try {
    world.setPointerCapture(e.pointerId);
  } catch {}
  hideBin();
  if (ptrs.size === 2) {
    // a second finger: drop a fresh stroke and pinch instead
    if (gesture && gesture.kind === 'draw' && gesture.raw.length > 6) return;
    endDraw(false);
    const [a, b] = [...ptrs.values()];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    gesture = { kind: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y), cd: view.cam.d, anchor: planeAt(mid.x, mid.y, groundY()), mid };
    return;
  }
  if (ptrs.size > 2) return;
  const hit = hitTest(p.x, p.y);
  if (hit) {
    gesture = { kind: 'tap' };
    if (hit.kind === 'train') {
      if (tapTrain(s, hit.li)) {
        audio.fx('whistle');
        audio.fx('bell');
        buzz(15);
        const L = s.lines[hit.li];
        const p0 = samplePath(L.path, L.train.u);
        pop('嘟嘟!', p0.x, p0.y + 7, p0.z, 'small');
        once('boost', '加速! 弯道小心', 2);
      }
    } else if (hit.kind === 'herd') tapHerd(s, hit.id);
    else if (hit.kind === 'rock') tapRock(s, hit.id);
    return;
  }
  const w = view.pick(p.x, p.y);
  if (w) {
    const ref = pickStart(s, w.x, w.z, Math.max(6, view.cam.d * 0.07));
    if (ref) {
      gesture = { kind: 'draw', ref, raw: [], last: p, sx: p.x, sy: p.y, plan: null, t: 0 };
      view.cam.follow = -1;
      ghost.on = false;
      return;
    }
  }
  gesture = { kind: 'pan', start: p, moved: false, anchor: planeAt(p.x, p.y, groundY()), t0: performance.now() };
});
const groundY = () => height(view.cam.x, view.cam.z) * Math.max(0, 1 - (view.cam.d - 40) / 500);
world.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId)) return;
  const p = gpos(e);
  ptrs.set(e.pointerId, p);
  if (!gesture) return;
  if (gesture.kind === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    view.cam.d = Math.max(34, Math.min(760, gesture.cd * (gesture.d0 / Math.max(10, d))));
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    view.place();
    const now = planeAt(mid.x, mid.y, groundY());
    if (gesture.anchor && now) view.pan(gesture.anchor.x - now.x, gesture.anchor.z - now.z);
    view.cam.follow = -1;
  } else if (gesture.kind === 'pan') {
    if (!gesture.moved && Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > 8) gesture.moved = true;
    if (gesture.moved && gesture.anchor) {
      const now = planeAt(p.x, p.y, groundY());
      if (now) view.pan(gesture.anchor.x - now.x, gesture.anchor.z - now.z);
      view.cam.follow = -1;
    }
  } else if (gesture.kind === 'draw') {
    gesture.last = p;
    addDrawPoint(p);
  }
});
function addDrawPoint(p) {
  const g = gesture;
  const w = view.pick(p.x, p.y);
  if (!w) return;
  const lp = g.raw[g.raw.length - 1];
  if (lp && Math.hypot(lp[0] - w.x, lp[1] - w.z) < Math.max(0.8, view.cam.d * 0.012)) return;
  g.raw.push([w.x, w.z]);
  g.dirty = true;
}
function refreshPlan(g = gesture) {
  if (!g || g.kind !== 'draw' || !g.dirty) return;
  g.dirty = false;
  g.plan = planStroke(s, g.ref, g.raw);
  const plan = g.plan;
  // tail beyond the rail budget
  let tail = null;
  if (plan && plan.cut && plan.pts.length) {
    const lp = plan.pts[plan.pts.length - 1];
    let bi = 0,
      bd = 1e9;
    g.raw.forEach((r, i) => {
      const d = Math.hypot(r[0] - lp[0], r[1] - lp[1]);
      if (d < bd) (bd = d), (bi = i);
    });
    tail = [[lp[0], lp[1]], ...g.raw.slice(bi + 1)];
  }
  view.setPreview(plan, s.lines[g.ref.li].col, tail);
  const tag = $('drawTag');
  if (plan && plan.pts.length) {
    const cost = Math.ceil(plan.len);
    let html = `${RAIL}−${cost}米`;
    if (plan.cut) html = `${RAIL}<span class="bad">铁轨不够</span>`;
    else if (plan.closes) html += ` <span class="good">成环!</span>`;
    if (plan.hits.length) html += ` <span class="good">接入${plan.hits.map(id => STATIONS[id].name).join('、')}</span>`;
    if (!plan.cut && plan.danger.some((d) => d === 2)) html += ` <span class="bad">急弯</span>`;
    tag.innerHTML = html;
    tag.hidden = false;
    tag.style.left = Math.max(70, Math.min(game.clientWidth - 70, g.last.x)) + 'px';
    tag.style.top = Math.max(150, g.last.y - 30) + 'px';
  } else tag.hidden = true;
}
function endDraw(commitIt) {
  const g = gesture;
  view.setPreview(null);
  $('drawTag').hidden = true;
  if (!g || g.kind !== 'draw') return;
  gesture = null;
  if (!commitIt) return;
  g.dirty = true;
  refreshPlan(g);
  view.setPreview(null);
  $('drawTag').hidden = true;
  const plan = g.plan;
  if (!plan || !plan.ok) {
    if (g.raw.length > 3) {
      if (s.track < 4) {
        hint('铁轨用完了', 1.6);
        openShopSoon();
      } else hint('画长一点', 1.4);
    }
    return;
  }
  const pc = commitStroke(s, plan);
  if (!pc) {
    hint('铁轨不够', 1.4);
    return;
  }
  lastBuilt = { id: pc.id, t: 8 };
  $('undoBtn').hidden = false;
  if (plan.cut) {
    hint('铁轨不够了', 1.6);
    openShopSoon();
  }
}
let shopSoonT = 0,
  duskShown = false;
function openShopSoon() {
  if (s.coins >= price(s, 'track')) shopSoonT = 0.6;
}
const endPtr = (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (!gesture) return;
  if (gesture.kind === 'draw') {
    if (ptrs.size === 0) {
      const p = gpos(e);
      gesture.last = p;
      addDrawPoint(p);
      endDraw(true);
    }
  } else if (gesture.kind === 'pinch') {
    if (ptrs.size < 2) gesture = null;
  } else if (gesture.kind === 'pan') {
    if (!gesture.moved && performance.now() - gesture.t0 < 400) {
      const p = gpos(e);
      const w = view.pick(p.x, p.y);
      if (w) {
        const hitP = pieceAt(s, w.x, w.z, Math.max(2.6, view.cam.d * 0.03));
        if (hitP) showBin(hitP.id, p);
      }
    }
    gesture = null;
  } else gesture = null;
};
world.addEventListener('pointerup', endPtr);
world.addEventListener('pointercancel', (e) => {
  if (gesture && gesture.kind === 'draw') endDraw(false);
  endPtr(e);
});
world.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (mode !== 'play') return;
    const p = gpos(e);
    const w = planeAt(p.x, p.y, groundY());
    view.zoom(Math.exp(e.deltaY * 0.0015), w && w.x, w && w.z);
    view.cam.follow = -1;
  },
  { passive: false },
);
function edgePan(dt) {
  const g = gesture;
  if (!g || g.kind !== 'draw' || !g.last) return;
  const m = 56,
    W = game.clientWidth,
    H = game.clientHeight;
  let dx = 0,
    dz = 0;
  if (g.last.x < m) dx = -1;
  if (g.last.x > W - m) dx = 1;
  if (g.last.y < m + 40) dz = -1;
  if (g.last.y > H - m) dz = 1;
  if (dx || dz) {
    const sp = view.cam.d * 0.9 * dt;
    view.pan(dx * sp, dz * sp);
    addDrawPoint(g.last);
  }
}
// tap a piece of rail → a bin pops up to take it back out
let binT = 0;
function showBin(id, p) {
  const plan = erasePlan(s, id);
  if (!plan) return;
  bin = id;
  const pts = plan.gone.flatMap((pc, i) => i ? pc.pts.slice(1) : pc.pts);
  view.setPreview({ pts, hits: [], danger: Array(pts.length).fill(2) }, '#ff3b30');
  $('binInfo').textContent = `拆 ${plan.gone.length} 段，退 ${plan.back} 米`;
  const b = $('binBtn');
  b.hidden = false;
  const half = b.offsetWidth / 2 + 6;
  b.style.left = Math.max(half, Math.min(game.clientWidth - half, p.x)) + 'px';
  b.style.top = Math.max(b.offsetHeight + 8, p.y - 12) + 'px';
  binT = 3;
}
function hideBin() {
  if (bin != null) view.setPreview(null);
  bin = null;
  $('binBtn').hidden = true;
}
$('binBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  if (bin != null) {
    const back = erasePiece(s, bin);
    if (back) {
      audio.fx('erase');
      toast(`+${back} 铁轨`, 1.4);
    }
  }
  hideBin();
});
let lastBuilt = null;
$('undoBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  hideBin();
  if (lastBuilt) {
    const back = erasePiece(s, lastBuilt.id);
    if (back) {
      audio.fx('erase');
      toast(`+${back} 铁轨`, 1.4);
    }
  }
  lastBuilt = null;
  $('undoBtn').hidden = true;
});
let mapBack = null;
$('mapBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  audio.fx('click');
  hideBin();
  const c = view.cam;
  if (c.d > 300 && mapBack) {
    view.goTo(mapBack.x, mapBack.z, mapBack.d);
    mapBack = null;
    $('mapBtn').classList.remove('on');
  } else {
    mapBack = { x: c.x, z: c.z, d: c.d };
    view.goTo(0, -40, 700);
    $('mapBtn').classList.add('on');
    c.follow = -1;
  }
});
let followIdx = -1;
$('trainBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  const live = s.lines.filter((L) => L.train && L.path).map((L) => L.id);
  if (!live.length) {
    const st = STATIONS[0];
    view.goTo(st.x, st.z, 110);
    return;
  }
  followIdx = live[(live.indexOf(followIdx) + 1) % live.length];
  const L = s.lines[followIdx];
  const p = samplePath(L.path, L.train.u);
  view.goTo(p.x, p.z + 6, Math.min(view.cam.d, 95));
  view.cam.follow = followIdx;
  audio.fx('bell');
  mapBack = null;
  $('mapBtn').classList.remove('on');
});
const muteUI = () => {
  $('mute').innerHTML = save.muted
    ? '<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#fff"/><path d="M21 11l8 10M29 11l-8 10" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>'
    : '<svg viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#fff"/><path d="M21 11c2.5 3 2.5 7 0 10M24.5 8c4.5 4.5 4.5 11.5 0 16" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
};
$('mute').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  save.muted = !save.muted;
  audio.unlock();
  audio.setMute(save.muted);
  persist();
  muteUI();
});
muteUI();

// ── shop ──
const UPIC = {
  track: '<svg viewBox="0 0 48 48"><g fill="#a5683a" stroke="#3a2418" stroke-width="1.5"><rect x="6" y="9" width="36" height="6" rx="2"/><rect x="6" y="21" width="36" height="6" rx="2"/><rect x="6" y="33" width="36" height="6" rx="2"/></g><path d="M16 4v42M32 4v42" stroke="#dfe4ec" stroke-width="5"/><path d="M16 4v42M32 4v42" stroke="#5a6470" stroke-width="1.5"/></svg>',
  car: '<svg viewBox="0 0 48 48"><rect x="6" y="18" width="36" height="16" rx="4" fill="#ff5a4a" stroke="#26303a" stroke-width="2"/><rect x="6" y="14" width="36" height="6" rx="2" fill="#d9a066" stroke="#26303a" stroke-width="2"/><circle cx="14" cy="22" r="4" fill="#ffd9b8"/><circle cx="24" cy="22" r="4" fill="#ffd9b8"/><circle cx="34" cy="22" r="4" fill="#ffd9b8"/><path d="M10 18a4 4 0 0 1 8 0M20 18a4 4 0 0 1 8 0M30 18a4 4 0 0 1 8 0" fill="#3a9cff"/><circle cx="14" cy="37" r="4" fill="#e8433a" stroke="#26303a" stroke-width="2"/><circle cx="34" cy="37" r="4" fill="#e8433a" stroke="#26303a" stroke-width="2"/></svg>',
  boiler: '<svg viewBox="0 0 48 48"><rect x="8" y="18" width="28" height="16" rx="8" fill="#ff5a4a" stroke="#26303a" stroke-width="2"/><rect x="12" y="8" width="7" height="12" fill="#2e3440"/><circle cx="16" cy="4" r="4" fill="#fff"/><circle cx="24" cy="2" r="3" fill="#fff"/><path d="M38 20l6 6-6 6M30 20l6 6-6 6" stroke="#ffb020" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="16" cy="38" r="5" fill="#e8433a" stroke="#26303a" stroke-width="2"/><circle cx="30" cy="38" r="5" fill="#e8433a" stroke="#26303a" stroke-width="2"/></svg>',
  spring: '<svg viewBox="0 0 48 48"><path d="M10 40c-6-8 14-6 14-12S6 22 10 16s16-2 16-8" stroke="#3ad06a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M28 36c8-14 14-16 16-26" stroke="#ff5a4a" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="4 4"/><rect x="4" y="40" width="26" height="5" rx="2" fill="#7a4e32"/></svg>',
  tank: '<svg viewBox="0 0 48 48"><path d="M24 4c8 10 14 18 14 25a14 14 0 0 1-28 0c0-7 6-15 14-25z" fill="#5ac0ff" stroke="#1d64c0" stroke-width="2.4"/><path d="M17 30c0 4 3 7 7 7" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  line: '<svg viewBox="0 0 48 48"><path d="M6 38C16 20 30 30 42 10" stroke="#ff5a4a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M6 14c12 6 20 22 36 22" stroke="#2f8cff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="24" cy="25" r="7" fill="#ffd23f" stroke="#26303a" stroke-width="2"/><path d="M24 21v8M20 25h8" stroke="#26303a" stroke-width="2.4"/></svg>',
};
const UDESC = { track: '+60 米', car: '多坐 6 人', boiler: '跑得更快', spring: '过弯更稳', tank: '跑得更远', line: '再开一列' };
function shopList() {
  $('shopCoins').innerHTML = COIN + Math.floor(s.coins);
  $('shopList').innerHTML = UPG.map((u) => {
    const p = price(s, u.id),
      lv = s.upg[u.id] || 0;
    const max = p === Infinity;
    const dots = u.max < 10 ? `<div class="lv">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>` : '<div class="lv"></div>';
    const blocked = u.id === 'line' && s.lines.some((L) => !L.pieces.length);
    return `<div class="item"><div class="pic">${UPIC[u.id]}</div><div class="nm">${u.name}</div><div class="ds">${blocked ? '先画新线' : UDESC[u.id]}</div>${dots}<button class="buy ${max ? 'max' : ''}" data-id="${u.id}" ${max || blocked || s.coins < p ? 'disabled' : ''}>${max ? '满级' : COIN + p}</button></div>`;
  }).join('');
}
function openShop() {
  if (mode !== 'play') return;
  hideBin();
  shopList();
  $('shopList').scrollTop = 0;
  $('shop').hidden = false;
  audio.fx('click');
}
$('shopBtn').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  audio.unlock();
  openShop();
});
$('shopList').addEventListener('click', (e) => {
  const b = e.target.closest('.buy');
  if (!b || b.disabled) return;
  if (buy(s, b.dataset.id)) {
    audio.fx('buy');
    buzz(12);
    const id = b.dataset.id;
    if (id === 'line') {
      hint('从任意车站画出新线', 2.6);
      $('shop').hidden = true;
    }
    if (id === 'car') view.rebuild(s);
    commit();
    shopList();
    const it = b.closest('.item');
    it.animate([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
  } else audio.fx('nope');
});
$('shopClose').addEventListener('pointerdown', () => {
  $('shop').hidden = true;
  audio.fx('click');
});
$('shop').addEventListener('pointerdown', (e) => {
  if (e.target.id === 'shop') $('shop').hidden = true;
});

// ── tutorial ghost finger ──
const ghostC = $('ghost'),
  gx = ghostC.getContext('2d');
const ghost = { on: false, t: 0, from: null, to: null };
function ghostTarget() {
  if (mode !== 'play' || gesture) return null;
  const L0 = s.lines[0];
  if (!L0.pieces.length) return { from: [STATIONS[0].x, STATIONS[0].y, STATIONS[0].z], to: [STATIONS[1].x, STATIONS[1].y, STATIONS[1].z] };
  if (s.stats.delivered >= 3 && connectedCount(s) < 3 && L0.path && !L0.closed && !save.seen.ghost2) {
    const e = endInfo(L0, 0);
    const st = STATIONS[2];
    return { from: [e.x, e.y, e.z], to: [st.x, st.y, st.z], mid: [e.x + e.tx * 14, e.y, e.z + e.tz * 14] };
  }
  return null;
}
function drawGhost(dt) {
  const W = game.clientWidth,
    H = game.clientHeight;
  if (ghostC.width !== W || ghostC.height !== H) {
    ghostC.width = W;
    ghostC.height = H;
  }
  gx.clearRect(0, 0, W, H);
  const tg = ghostTarget();
  if (!tg) {
    ghost.idle = 0;
    return;
  }
  ghost.idle = (ghost.idle || 0) + dt;
  if (ghost.idle < 0.6) return;
  ghost.t = (ghost.t + dt) % 2.6;
  const a = view.project(...tg.from),
    b = view.project(...tg.to),
    m = tg.mid ? view.project(...tg.mid) : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 14 };
  const k = Math.min(1, Math.max(0, (ghost.t - 0.35) / 1.5));
  const ek = k * k * (3 - 2 * k);
  const qp = (t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * m.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * m.y + t * t * b.y });
  // dotted trail
  gx.lineCap = 'round';
  gx.setLineDash([2, 14]);
  gx.lineWidth = 9;
  gx.strokeStyle = 'rgba(255,255,255,0.95)';
  gx.beginPath();
  for (let i = 0; i <= 30; i++) {
    const p = qp((i / 30) * ek);
    i ? gx.lineTo(p.x, p.y) : gx.moveTo(p.x, p.y);
  }
  gx.stroke();
  gx.setLineDash([]);
  // target ring
  const pul = 1 + Math.sin(ghost.t * 6) * 0.12;
  gx.lineWidth = 4;
  gx.strokeStyle = 'rgba(255,255,255,0.9)';
  gx.beginPath();
  gx.arc(b.x, b.y, 22 * pul, 0, Math.PI * 2);
  gx.stroke();
  // the finger
  const f = qp(ek);
  const fade = ghost.t > 2.2 ? 1 - (ghost.t - 2.2) / 0.4 : 1;
  gx.globalAlpha = Math.max(0, fade);
  const press = ghost.t < 0.35 ? ghost.t / 0.35 : 1;
  gx.save();
  gx.translate(f.x + 10, f.y + 16);
  gx.rotate(-0.35);
  gx.fillStyle = '#fff';
  gx.strokeStyle = '#1e2b33';
  gx.lineWidth = 3.5;
  gx.beginPath();
  gx.roundRect(-9, -26, 18, 40, 9);
  gx.fill();
  gx.stroke();
  gx.beginPath();
  gx.roundRect(-16, 4, 32, 30, 12);
  gx.fill();
  gx.stroke();
  gx.restore();
  gx.fillStyle = `rgba(255,255,255,${0.55 * press})`;
  gx.beginPath();
  gx.arc(f.x, f.y, 12 + 8 * (1 - press), 0, Math.PI * 2);
  gx.fill();
  gx.globalAlpha = 1;
}

// ── events from the rules ──
let tutStarted = false;
function nearK(x, z) {
  const c = view.cam;
  const d = Math.hypot(x - c.x, z - c.z);
  return Math.max(0, 1 - d / (c.d * 1.3 + 30)) * (c.d < 260 ? 1 : 0.35);
}
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    const st = e.st != null ? STATIONS[e.st] : null;
    switch (e.type) {
      case 'build':
        view.rebuild(s, { animate: true, flip: e.flip ? e.id : -1 });
        audio.fx('snap');
        buzz(10);
        if (e.closes) {
          reveal('成环啦!', '倍数一直叠');
          audio.fx('lap');
        } else if (e.hits) pop(`+${e.hits}站`, ...(() => {
          const L = s.lines[e.li];
          const p = samplePath(L.path, L.path.len / 2);
          return [p.x, p.y + 3, p.z];
        })(), 'gold');
        commit();
        break;
      case 'erase':
        view.rebuild(s);
        commit();
        break;
      case 'arrive': {
        const near = nearK(st.x, st.z);
        if (near > 0.1) audio.fx('bell');
        if (e.coins) {
          pop(`+${e.coins}`, st.x, st.y + 6, st.z, e.combo >= 4 ? 'big' : 'gold');
          if (e.combo >= 3) setTimeout(() => pop(`×${e.combo}`, st.x, st.y + 9, st.z, 'small'), 180);
          flyCoins(st.x, st.y + 3, st.z, 2 + e.off);
          audio.fx('coin', { n: e.off + e.combo });
          if (near > 0.1) audio.fx('cheer');
          buzz(e.combo >= 5 ? 30 : 12);
          if (!save.seen.first) {
            save.seen.first = 1;
            reveal('送到啦!', '戴绿帽的人要去绿站');
          }
        }
        if (e.on && near > 0.2) for (let k = 0; k < Math.min(4, e.on); k++) setTimeout(() => audio.fx('board', { k }), k * 90);
        if (e.lap) {
          pop(`一圈! +${e.lapCoins}`, st.x, st.y + 11, st.z, 'big');
          audio.fx('lap');
          once('lap', '环线倍数不清零', 2.4);
        }
        if (e.refill && near > 0.2) {
          audio.fx('refill');
          pop('加水', st.x, st.y + 5, st.z, 'small');
        }
        break;
      }
      case 'depart': {
        const L = s.lines[e.li];
        const p = samplePath(L.path, L.train.u);
        if (Math.random() < 0.35 && nearK(p.x, p.z) > 0.3) audio.fx('whistle', { v: 0.04 });
        break;
      }
      case 'turn':
        break;
      case 'stage': {
        const S = s.stations[e.st];
        if (e.stage === 1) pop('有人住了!', st.x, st.y + 10, st.z, 'gold');
        else reveal('小镇升级!', `${st.name} · ${STAGE_NAMES[e.stage]}`);
        audio.fx('stage');
        buzz([20, 40, 30]);
        if (nearK(st.x, st.z) < 0.2 && e.stage >= 2) view.goTo(st.x, st.z + 10, Math.min(view.cam.d, 130));
        commit();
        updateMusic();
        void S;
        break;
      }
      case 'derail':
        pop('翻车!', e.x, e.y + 5, e.z, 'red');
        if (e.combo >= 2) setTimeout(() => pop(`×${e.combo} 没了`, e.x, e.y + 8, e.z, 'small'), 250);
        audio.fx('derail');
        buzz([40, 30, 60]);
        once('derail', '红白弯道别加速', 2.6);
        break;
      case 'rerail':
        audio.fx('rerail');
        break;
      case 'cowsComing':
        once('cows', '牛群过铁路!', 2);
        break;
      case 'cows':
        pop('哞~', e.x, height(e.x, e.z) + 4, e.z);
        audio.fx('moo');
        hint('点牛 赶走它们', 2.2);
        break;
      case 'shoo':
        audio.fx('shoo');
        audio.fx('moo');
        pop('走开~', e.x, height(e.x, e.z) + 4, e.z, 'small');
        break;
      case 'rockfall':
        audio.fx('rockfall');
        hint('落石! 点碎它', 2.2);
        pop('落石!', e.x, e.y + 6, e.z, 'red');
        break;
      case 'rockHit':
        audio.fx('rock');
        buzz(10);
        break;
      case 'rockGone':
        audio.fx('rock');
        audio.fx('coin', { n: 2 });
        pop('+3', e.x, e.y + 4, e.z, 'gold');
        break;
      case 'dry': {
        const L = s.lines[e.li];
        const p = samplePath(L.path, L.train.u);
        pop('缺水', p.x, p.y + 6, p.z, 'red');
        audio.fx('dry');
        once('dry', '长线要经过水塔站', 2.6);
        break;
      }
      case 'toot':
        break;
      case 'buy':
        break;
    }
  }
  s.ev.length = 0;
}
function updateMusic() {
  const grown = s.stations.filter((x) => x.stage >= 2).length;
  audio.setLayers(2 + Math.min(3, Math.floor(grown / 2)));
}
// train sounds: chuffs (from the smoke puffs) and rail clacks
view.trains.forEach((tv, li) => {
  tv.onChuff = (v) => {
    const L = s.lines[li];
    if (!L || !L.train) return;
    const p = samplePath(L.path, L.train.u);
    const n = nearK(p.x, p.z);
    if (n > 0.05) audio.chuff(v, n);
  };
});
const clackAt = [0, 0, 0];
function clacks() {
  s.lines.forEach((L, li) => {
    if (!L.train) return;
    if (L.train.roll - clackAt[li] > 9) {
      clackAt[li] = L.train.roll;
      const p = samplePath(L.path, L.train.u);
      const n = nearK(p.x, p.z);
      if (n > 0.15) audio.clack(n * 0.8);
    }
  });
}
let clickN = 0;
view.onClick.fn = () => {
  audio.fx('ratchet');
  if (++clickN % 3 === 0) buzz(4);
};
view.onBoom.fn = () => audio.fx('boom');

// ── intro / start ──
function introStats() {
  const n = connectedCount(s);
  const grown = s.stations.filter((x) => x.stage >= 2).length;
  $('start').textContent = s.stats.built || s.t > 0 ? '继续' : '出发';
  $('introStats').textContent = n ? `${n} 个车站 · ${grown} 座小镇` : '';
}
introStats();
function begin() {
  if (mode === 'play') return;
  mode = 'play';
  if (titleWorld) {
    titleWorld = null;
    view.rebuild(s);
  }
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('dock').hidden = false;
  audio.unlock();
  audio.play(true);
  updateMusic();
  if (!s.lines[0].pieces.length) {
    view.goTo((STATIONS[0].x + STATIONS[1].x) / 2, (STATIONS[0].z + STATIONS[1].z) / 2 + 8, 105);
    hint('从车站画到车站', 3);
  } else {
    const L = s.lines[0];
    const p = samplePath(L.path, L.train ? L.train.u : 0);
    view.goTo(p.x, p.z + 8, 120);
  }
}
$('start').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  begin();
});
// the title shot: a slow drift over the start meadow (or your network)
{
  const L = s.lines[0];
  if (L.path) {
    const p = samplePath(L.path, L.train ? L.train.u : 0);
    view.cam.x = p.x;
    view.cam.z = p.z + 10;
    view.cam.d = 130;
  } else {
    view.cam.x = 4;
    view.cam.z = 166;
    view.cam.d = 120;
  }
}

// ── loop ──────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  quality = 1,
  last = performance.now(),
  paused = false,
  saveT = 5,
  introA = 0;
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
  frames++;
  if ((fpsT += dt) > 2.5) {
    const fps = frames / fpsT;
    if (fps < 38 && quality > 0.6) view.setQuality((quality = Math.max(0.6, quality - 0.2)));
    frames = fpsT = 0;
  }
}
function advance(dt) {
  if (mode === 'play') {
    if ($('shop').hidden) step(s, dt);
    events();
    audio.tick();
    clacks();
    hud(dt);
    edgePan(dt);
    refreshPlan();
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
    if (lastBuilt && (lastBuilt.t -= dt) <= 0) {
      lastBuilt = null;
      $('undoBtn').hidden = true;
    }
    if (binT > 0 && (binT -= dt) <= 0) hideBin();
    if (shopSoonT > 0 && (shopSoonT -= dt) <= 0) openShop();
    if (!save.seen.ghost2 && connectedCount(s) >= 3) save.seen.ghost2 = 1;
    {
      const nk = nightK(s.t);
      if (nk > 0.5 && !duskShown && s.stations.some((x) => x.stage >= 2)) {
        duskShown = true;
        hint('天黑了 小镇亮灯', 2.4);
      }
      if (nk < 0.05) duskShown = false;
    }
    if (s.stats.delivered >= 3 && !save.seen.next && connectedCount(s) < 3) {
      save.seen.next = 1;
      hint('再连一个车站', 2.6);
    }
  } else {
    introA += dt;
    view.cam.x += Math.cos(introA * 0.2) * dt * 2;
    if (titleWorld) {
      step(titleWorld, dt);
      titleWorld.ev.length = 0;
    }
  }
  view.update(titleWorld ?? s, dt);
  view.render();
  labels(titleWorld ?? s);
  drawGhost(dt);
  showHints(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
addEventListener('visibilitychange', () => document.hidden && mode === 'play' && commit());
addEventListener('pagehide', () => mode === 'play' && commit());
requestAnimationFrame(frame);

// ── dev API ──────────────────────────────────────────
if (DEV) {
  const api = {
    get s() {
      return s;
    },
    state: () => ({ t: +s.t.toFixed(1), coins: Math.floor(s.coins), track: Math.floor(s.track), lines: s.lines.map((L) => ({ pieces: L.pieces.length, len: L.path ? Math.round(L.path.len) : 0, closed: L.closed, stops: (L.stops || []).map((x) => x.st), train: L.train && { u: +L.train.u.toFixed(1), v: +L.train.v.toFixed(2), state: L.train.state, pax: L.train.pax.length, combo: L.train.combo, water: Math.round(L.train.water) } })), stages: s.stations.map((x) => x.stage).join(''), cam: { ...view.cam }, mode }),
    view,
    get gesture() {
      return gesture;
    },
    go: begin,
    pause(on = true) {
      paused = on;
    },
    // advance the game by ms of fake time (frames of 1/30 s)
    step(ms = 1000) {
      const n = Math.ceil(ms / (1000 / 30));
      for (let i = 0; i < n; i++) advance(1 / 30);
      return api.state();
    },
    // draw rails through world points [[x,z],...]; the first point picks the start
    drawTrack(pts, li = null) {
      let ref = pickStart(s, pts[0][0], pts[0][1], 10);
      if (!ref) return 'no start';
      if (li != null && ref.li !== li) ref = { ...ref, li };
      const plan = planStroke(s, ref, pts.slice(1));
      const pc = commitStroke(s, plan);
      events();
      return pc ? { id: pc.id, len: Math.round(plan.len), closes: plan.closes, hits: plan.hits } : 'fail';
    },
    preview(pts, sx = null, sy = null) {
      const ref = pickStart(s, pts[0][0], pts[0][1], 10);
      gesture = { kind: 'draw', ref, raw: pts.slice(1), last: sx != null ? { x: sx, y: sy } : view.project(pts[pts.length - 1][0], 0, pts[pts.length - 1][1]), dirty: true };
      refreshPlan();
      return gesture.plan && { len: Math.round(gesture.plan.len), danger: gesture.plan.danger.filter((d) => d).length };
    },
    endPreview() {
      endDraw(false);
    },
    give(coins = 1000, track = 0) {
      s.coins += coins;
      s.track += track;
    },
    growTown(i, stage) {
      const g = CFG.STAGES[stage - 1] ?? 0;
      s.stations[i].g = Math.max(s.stations[i].g, g) - 0.5;
      // nudge over the line so the real stage-up event fires
      s.stations[i].g += 0;
      const st = s.stations[i];
      const before = st.stage;
      st.g = g;
      st.stage = stage;
      st.tower = true;
      if (stage > before) s.ev.push({ type: 'stage', st: i, stage });
      events();
    },
    cam(x, z, d) {
      view.cam.x = x;
      view.cam.z = z;
      if (d) view.cam.d = d;
      view.cam.tx = view.cam.tz = view.cam.td = null;
      view.cam.follow = -1;
    },
    boost(li = 0) {
      return tapTrain(s, li);
    },
    shop: openShop,
    buy: (id) => buy(s, id),
    hideUI(on = true) {
      for (const id of ['hint', 'toast', 'reveal']) $(id).hidden = true;
      document.querySelectorAll('.pop').forEach((e) => e.remove());
      const f = $('flash');
      f.style.transition = 'none';
      f.classList.remove('on');
      void f.offsetWidth;
      f.style.transition = '';
      void on;
    },
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
  // a ready-made network for screenshots and quick checks
  api.demo = (towns = true) => {
    begin();
    api.step(300);
    s.coins += 5000;
    s.track += 4000;
    const D = [
      [[-14, 196], [-4, 190], [6, 184], [14, 179], [20, 176]],
      [[20, 176], [34, 164], [50, 142], [64, 124]],
      [[64, 124], [70, 100], [70, 60], [66, 20], [62, -8]],
      [[-14, 196], [-36, 196], [-58, 178], [-66, 156]],
      [[-66, 156], [-60, 130], [-40, 110], [-8, 112]],
      [[62, -8], [40, -40], [40, -90], [48, -158]],
    ];
    for (const d of D) api.drawTrack(d);
    buy(s, 'line');
    api.drawTrack([[126, -36], [110, -70], [130, -120], [168, -150]], 1);
    buy(s, 'car');
    if (towns) {
      [[0, 4], [1, 3], [2, 2], [3, 3], [6, 1], [13, 2], [15, 2]].forEach(([i, k]) => api.growTown(i, k));
    }
    api.step(6000);
    api.hideUI();
    return api.state();
  };
  api.fresh = () => {
    s = create(newSave());
    save.seen = {};
    view.rebuild(s);
    shown.coins = 0;
    shown.track = s.track;
  };
  api.scene = (name) => {
    noSave = true;
    paused = false;
    api.fresh();
    if (name !== 'title' && mode !== 'play') begin();
    const L0 = () => s.lines[0];
    const camTrain = (li = 0, d = 70) => {
      const L = s.lines[li];
      const p = samplePath(L.path, L.train.u);
      api.cam(p.x, p.z + 6, d);
    };
    if (name === 'title') {
      introStats();
      api.cam(4, 166, 120);
      api.step(1500);
    }
    else if (name === 'onboard') {
      begin();
      api.step(3200);
      ghost.t = 1.3;
      drawGhost(0.0001);
    } else if (name === 'draw') {
      api.demo(true);
      api.cam(-20, 130, 120);
      api.step(200);
      const e = endInfo(L0(), 0);
      const pts = [[e.x, e.z]];
      for (let a = 0; a <= 1.0; a += 0.05) pts.push([e.x - 6 - a * 40, e.z - 10 - Math.sin(a * 6) * 14 + a * 30]);
      const p = view.project(pts[pts.length - 1][0], 1, pts[pts.length - 1][1]);
      api.preview(pts, p.x, p.y);
      view.render();
    } else if (name === 'run') {
      api.demo(true);
      api.step(9000);
      camTrain(0, 62);
      api.step(400);
    } else if (name === 'derail') {
      api.demo(true);
      api.step(5000);
      const L = L0();
      // find a bend away from stations and launch the train into it at full steam
      const P = L.path;
      let bu = 0,
        bk = 0;
      for (let i = 20; i < P.pts.length - 20; i++) {
        const near = STATIONS.some((st) => Math.hypot(st.x - P.pts[i][0], st.z - P.pts[i][1]) < 30);
        if (!near && P.kap[i] > bk) (bk = P.kap[i]), (bu = P.cum[i]);
      }
      const tr = L.train;
      tr.dir = 1;
      tr.u = bu - 14;
      tr.state = 'run';
      tr.pax = ['farm', 'market', 'home', 'wood', 'farm', 'market'];
      tr.combo = 5;
      for (let i = 0; i < 90; i++) {
        if (tr.state === 'run') {
          tr.boost = 3;
          tr.v = Math.max(tr.v, 16);
        }
        api.step(1000 / 30);
        if (tr.state === 'derail') break;
      }
      camTrain(0, 55);
      api.step(450);
    } else if (name === 'cows') {
      api.demo(true);
      api.step(3000);
      const L = L0(),
        tr = L.train;
      const u = tr.u + tr.dir * 40;
      const p = samplePath(L.path, u);
      const h = s.herds[0];
      Object.assign(h, { x: p.x, z: p.z, tx: p.x, tz: p.z, state: 'block', li: 0, u: projectU(L.path, p.x, p.z), t: 0 });
      api.step(6000);
      api.cam(p.x, p.z + 4, 70);
      s.ev.push({ type: 'cows', id: 0, li: 0, x: p.x, z: p.z });
      api.step(300);
    } else if (name === 'coins') {
      api.demo(true);
      for (let i = 0; i < 6000; i++) {
        const before = s.coins;
        advance(1 / 30);
        if (s.coins - before >= 8) break;
      }
      const L = L0();
      const st = STATIONS[L.train.justLeft];
      api.cam(st.x, st.z + 6, 70);
      advance(1 / 30);
      const ev = { type: 'arrive', li: 0, st: st.id, off: 3, on: 0, coins: 12, combo: 4, lap: false, offTypes: [] };
      flyCoins(st.x, st.y + 3, st.z, 5);
      pop('+12', st.x, st.y + 6, st.z, 'big');
      view.coinBurst(st.x, st.y + 1, st.z, 16);
      view.burst(st.x, st.y + 2.5, st.z, ['#ffd23f', '#ffffff'], 30, 6, 0.3, 9, 6);
      void ev;
      api.step(250);
    } else if (/^stage\d$/.test(name)) {
      // the same camera for every stage so growth can be compared
      api.demo(false);
      api.growTown(0, +name[5]);
      api.step(2600);
      api.cam(-4, 222, 125);
      api.hideUI();
      api.step(60);
    } else if (name === 'dusk') {
      api.demo(true);
      s.t = 184;
      api.step(4000);
      api.cam(-4, 222, 135);
      api.hideUI();
      api.step(60);
    } else if (name === 'map') {
      api.demo(true);
      api.cam(0, -40, 700);
      api.step(300);
    } else if (name === 'shop') {
      api.demo(true);
      camTrain(0, 90);
      api.step(100);
      openShop();
    }
    $('reveal').hidden = true;
    revealT = 0;
    const f = $('flash');
    f.style.transition = 'none';
    f.classList.remove('on');
    void f.offsetWidth;
    f.style.transition = '';
    paused = true;
    view.render();
    document.title = 'READY';
    return api.state();
  };
  window.__tt = api;
  if (Q.has('shot')) setTimeout(() => api.scene(Q.get('shot')), 300);
}
