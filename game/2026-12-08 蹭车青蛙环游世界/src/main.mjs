// Frog Hitchhike v0.4.1 — input, HUD, album, save.
// Left thumb: a floating stick to hop around. Right thumb: JUMP (hold to charge) and
// TONGUE. Drag on empty screen to turn the camera; tap a bug, ride or lamp to aim the
// tongue right at it.
import { RIDES, STOPS, REGIONS, HIDDEN } from './world.mjs';
import { create, step, lick, targets, HATS, STAMPS, BUGS, isNight, count, DAY, MOVE, predSafe } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'frog-hitchhike-v3' + (DEV ? '-dev' : '');
let save = { stamps: [], photos: {}, flies: 0, pos: null, regions: [0], hat: 'none', muted: false, letters: 0, tut: 0, time: 30 };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o, photos: o.photos || {} };
  else {
    // carry postcards, ride stamps, photos and flies over from v0.1 / v0.2
    const old = JSON.parse(localStorage.getItem('frog-hitchhike-v1' + (DEV ? '-dev' : '')));
    if (old && typeof old === 'object') {
      const keep = [...(old.stamps || []), ...(old.cards || []).map((c) => 'card:' + c)].filter((id) => STAMPS.some((x) => x.id === id));
      save = { ...save, stamps: [...new Set(keep)], photos: old.photos || {}, flies: old.flies || 0, hat: old.hat || 'none', letters: old.letters || 0, muted: !!old.muted };
    }
  }
} catch {}
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    const k = Object.keys(save.photos)[0];
    if (k) {
      delete save.photos[k];
      persist();
    }
  }
};
const audio = createAudio(save.muted);
// Older saves only tracked the current balance and the equipped hat.
const equippedNeed = HATS.find(h => h.id === save.hat)?.need ?? 0;
let s = create({ ...save, peakFlies: Math.max(save.peakFlies || 0, equippedNeed) });
s.escapes = save.escapes || 0;
s.caught = save.caught || 0;
let view;
try {
  view = createView($('world'), s);
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
const thumbs = makeThumbs();
const stampPic = (st) => (st.kind === 'ride' ? thumbs[RIDES.find((r) => r.id === st.ref).kind] : st.kind === 'bug' ? thumbs['bug:' + st.ref] : st.kind === 'card' ? save.photos[st.ref] || '' : '');
let mode = 'intro',
  t = 0,
  last = performance.now();
const remember = (atRespawn = false) => {
  save.stamps = [...s.stamps];
  save.flies = s.fliesEaten;
  save.peakFlies = s.peakFlies;
  save.mail = { ...s.mail };
  save.letters = s.letters;
  save.regions = [...s.regionsSeen];
  save.time = Math.round(s.time);
  save.escapes = s.escapes;
  save.caught = s.caught;
  if (atRespawn || s.mode === 'ground' || s.mode === 'swim') save.pos = { x: +s.pos.x.toFixed(2), y: +(s.pos.y + 0.2).toFixed(2), z: +s.pos.z.toFixed(2) };
  persist();
};

addEventListener('pagehide', () => { if (mode === 'play') remember(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play') remember();
});

// ── input ─────────────────────────────────────────────────
const keys = new Set();
let stick = null,
  drag = null,
  jumpHeld = false,
  jumpPressed = false;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
addEventListener('keydown', (e) => {
  if (mode !== 'play' || !$('album').hidden) return;
  keys.add(e.code);
  if (e.code === 'Space') {
    if (!e.repeat) jumpPressed = true;
    e.preventDefault();
    audio.unlock();
  }
  if ((e.code === 'KeyF' || e.code === 'KeyJ') && !e.repeat) {
    audio.unlock();
    tongue();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  stick = drag = null;
  stickEl.hidden = true;
  jumpHeld = jumpPressed = false;
  s.charge = -1;
  $('jumpBtn').classList.remove('down');
  $('tongueBtn').classList.remove('down');
}
addEventListener('blur', clearInput);
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || !$('album').hidden) return;
  audio.unlock();
  const r = game.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  // lower-left of the screen: the move stick
  if (x < r.width * 0.5 && y > r.height * 0.35 && !stick) {
    stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
    stickEl.hidden = false;
    stickEl.style.left = x + 'px';
    stickEl.style.top = y + 'px';
    nub.style.transform = '';
    world.setPointerCapture?.(e.pointerId);
    return;
  }
  // elsewhere: a tap aims the tongue, a drag turns the camera
  drag = { id: e.pointerId, x, y, lx: x, ly: y, moved: 0, t: performance.now() };
  world.setPointerCapture?.(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  const r = game.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (stick && e.pointerId === stick.id) {
    let dx = x - stick.x0,
      dy = y - stick.y0;
    const d = Math.hypot(dx, dy),
      max = 46;
    if (d > max) {
      dx *= max / d;
      dy *= max / d;
    }
    stick.x = dx / max;
    stick.y = dy / max;
    nub.style.transform = `translate(${dx}px, ${dy}px)`;
  } else if (drag && e.pointerId === drag.id) {
    view.orbit(x - drag.lx, y - drag.ly);
    drag.moved += Math.hypot(x - drag.lx, y - drag.ly);
    drag.lx = x;
    drag.ly = y;
  }
});
const endPointer = (e) => {
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  } else if (drag && e.pointerId === drag.id) {
    if (e.type === 'pointerup' && drag.moved < 12 && performance.now() - drag.t < 350) tapAt(drag.x, drag.y);
    drag = null;
  }
};
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
// tap on something: tongue right at it
function tapAt(x, y) {
  let pick = null,
    bd = 70;
  for (const tg of targets(s)) {
    const p = view.screen(tg.x, tg.y, tg.z);
    if (p.behind) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      pick = tg.key;
    }
  }
  tongue(pick);
}
function tongue(pick = null) {
  if (mode !== 'play' || !$('album').hidden) return;
  const r = lick(s, pick ?? view.aim?.key, s.mode === 'ride' ? view.camYaw : s.yaw);
  if (r === 'miss') {
    audio.fx('croak');
    view.croak();
  }
}
const btn = (id, down, up) => {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || !$('album').hidden) return;
    e.stopPropagation();
    e.preventDefault();
    audio.unlock();
    el.classList.add('down');
    down();
  });
  const off = (e) => {
    el.classList.remove('down');
    up && up(e.type === 'pointercancel');
  };
  el.addEventListener('pointerup', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('pointercancel', off);
};
btn('jumpBtn', () => { jumpPressed = jumpHeld = true; }, cancelled => {
  jumpHeld = false;
  if (cancelled) {
    jumpPressed = false;
    s.charge = -1;
  }
});
btn('tongueBtn', () => tongue());
// move input in world space, relative to the camera
function input() {
  let sx = 0,
    sy = 0;
  if (stick) {
    sx = stick.x;
    sy = stick.y;
    if (Math.hypot(sx, sy) < 0.15) sx = sy = 0;
  }
  if (keys.has('KeyA') || keys.has('ArrowLeft')) sx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) sx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) sy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) sy += 1;
  const yaw = view.camYaw;
  const fx = Math.sin(yaw),
    fz = Math.cos(yaw),
    rx = -Math.cos(yaw),
    rz = Math.sin(yaw);
  const jump = jumpHeld || keys.has('Space');
  const jumpTap = jumpPressed && !jump;
  jumpPressed = false;
  return { x: fx * -sy + rx * sx, z: fz * -sy + rz * sx, jump, jumpTap };
}

// ── HUD ───────────────────────────────────────────────────
const setText = (el, v) => {
  v = String(v);
  if (el.textContent !== v) el.textContent = v;
};
let hintQ = [],
  hintT = 0,
  hintKey = '';
function hint(text, key = text, sec = 2.4) {
  if (hintKey === key && !$('hint').hidden) return;
  if (hintQ.some((h) => h.key === key)) return;
  hintQ.push({ text, key, sec });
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
  $('hint').hidden = false;
  $('hint').style.animation = 'none';
  void $('hint').offsetWidth;
  $('hint').style.animation = '';
  hintKey = h.key;
  hintT = h.sec;
}
let revealT = 0;
function reveal(text, sub) {
  $('reveal').querySelector('strong').textContent = text;
  $('reveal').querySelector('small').textContent = sub || '';
  $('reveal').hidden = false;
  $('reveal').style.animation = 'none';
  void $('reveal').offsetWidth;
  $('reveal').style.animation = '';
  revealT = 2.2;
}
let toastQ = [],
  toastT = 0;
function showToast(dt) {
  if ((toastT -= dt) > 0) return;
  const el = $('toast');
  const st = toastQ.shift();
  if (!st) {
    el.hidden = true;
    return;
  }
  const pic = stampPic(st);
  el.className = 'k-' + st.kind;
  el.querySelector('.pic').innerHTML = pic ? `<img src="${pic}" alt="">` : `<span>★</span>`;
  setText(el.querySelector('b'), { bug: '新虫子！', ride: '坐骑邮票', hidden: '隐藏邮票', card: '风景明信片' }[st.kind]);
  setText(el.querySelector('small'), st.name);
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 2;
  audio.fx(st.kind === 'hidden' ? 'hat' : 'stamp');
}
let cardT = 0;
function showCard(stop, url) {
  const el = $('card');
  el.querySelector('img').src = url;
  el.querySelector('b').textContent = STOPS[stop].name + ' · ' + REGIONS[STOPS[stop].region].name;
  el.hidden = false;
  el.className = '';
  void el.offsetWidth;
  el.className = 'in';
  cardT = 2.6;
}
const fmt = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function hud() {
  setText($('flies'), s.fliesEaten);
  setText($('bugsN'), `${count(s, 'bug')}/${BUGS.length}`);
  $('clockChip').classList.toggle('night', isNight(s.clock));
  const m = s.mail;
  $('mailChip').hidden = m.state !== 'carry';
  if (m.state === 'carry') {
    const left = m.par - m.t;
    setText($('mailTime'), left >= 0 ? fmt(left) : '超时');
    $('mailChip').classList.toggle('late', left < 0);
  }
  // the nearest bug you have not caught yet that is out right now
  const p = s.pos;
  let bd = Infinity;
  for (const b of s.bugs) {
    const sp = BUGS[b.sp];
    if (s.stamps.has('bug:' + sp.id) || b.gone > 0) continue;
    if (!(sp.time === 'any' || (sp.time === 'night') === isNight(s.clock))) continue;
    bd = Math.min(bd, Math.hypot(b.x - p.x, b.z - p.z));
  }
  const st = STOPS[m.state === 'carry' ? m.to : m.at];
  setText($('goalText'), m.state === 'carry' ? `送信到 ${st.name}` : `去 ${st.name} 取信`);
  setText($('goalSub'), bd < 60 ? `附近有没见过的虫子 · ${Math.round(bd)} 米` : `虫子图鉴 ${count(s, 'bug')}/${BUGS.length} · ${isNight(s.clock) ? '夜里出来的虫不一样' : '天黑后会出来夜行的虫'}`);
  const k = s.charge >= 0 ? Math.min(1, s.charge / MOVE.charge) : 0;
  $('jumpBtn').style.setProperty('--k', k);
  // the tongue button says what it would do
  const aim = view.aim;
  setText($('tongueText'), !aim ? '舌头' : aim.kind === 'pred' ? '啪！' : aim.kind === 'bug' ? '吃！' : aim.kind === 'ride' ? '蹭车' : '荡');
  $('tongueBtn').className = 'act ' + (aim ? 'k-' + aim.kind : '');
}
// the predator: a "!" over its head (or at the screen edge), red edges when it is close
const DODGE_HINT = '红圈亮了，往旁边跑！';
function predUI() {
  game.style.setProperty('--danger', view.danger.toFixed(2));
  const el = $('predMark');
  const pp = view.predPos(s);
  if (!pp || s.pred.state === 'leave') {
    el.hidden = true;
    return;
  }
  const pr = s.pred;
  const sp = view.screen(pp.x, pp.y, pp.z);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  let x = sp.x,
    y = sp.y;
  const on = !sp.behind && x > 24 && x < W - 24 && y > 90 && y < H - 40;
  if (!on) {
    if (sp.behind) {
      x = W - x;
      y = H - y;
    }
    const cx = W / 2,
      cy = H / 2,
      dx = x - cx,
      dy = y - cy;
    const k = Math.min((W / 2 - 30) / Math.abs(dx || 1), (H / 2 - 100) / Math.abs(dy || 1));
    x = cx + dx * k;
    y = cy + dy * k;
  }
  el.hidden = false;
  el.className = (on ? '' : 'edge ') + pr.state;
  el.style.top = y + 'px';
  const safe = predSafe(s, pr.kind);
  setText(el.querySelector('small'), pr.state === 'windup' ? DODGE_HINT : pr.state === 'stunned' ? '晕了' : safe ? '安全' : pr.state === 'come' ? (pr.kind === 'owl' ? '猫头鹰' : '苍鹭') : '');
  if (pr.state === 'windup') {
    const margin = el.offsetWidth / 2 + 5;
    x = Math.max(margin, Math.min(W - margin, x));
  }
  el.style.left = x + 'px';
}
// pin / edge arrow toward the letter's stop
function pointer() {
  const m = s.mail;
  const best = STOPS[m.state === 'carry' ? m.to : m.at];
  const arrow = $('arrow');
  arrow.classList.toggle('carry', m.state === 'carry');
  const sp = view.screen(best.x, best.y + 2.8, best.z);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  const onScreen = !sp.behind && sp.x > 30 && sp.x < W - 30 && sp.y > 120 && sp.y < H - 150;
  arrow.hidden = false;
  arrow.classList.toggle('here', onScreen);
  let x = sp.x,
    y = sp.y;
  if (sp.behind) {
    x = W - x;
    y = H - 60;
  }
  const cx = W / 2,
    cy = H / 2;
  if (!onScreen) {
    const dx = x - cx,
      dy = y - cy;
    const k = Math.min((W / 2 - 34) / Math.abs(dx || 1), (H / 2 - 160) / Math.abs(dy || 1));
    x = cx + dx * k;
    y = cy + dy * k;
  }
  arrow.style.left = x + 'px';
  arrow.style.top = y + 'px';
  arrow.style.setProperty('--a', Math.atan2(y - cy, x - cx) + 'rad');
  setText($('arrowDist'), Math.round(Math.hypot(best.x - s.pos.x, best.z - s.pos.z)) + '米');
}

// ── tutorial: one line at a time, only the first time ─────
function tut(n, text, sec = 3) {
  if (save.tut >= n) return;
  save.tut = n;
  hint(text, 'tut' + n, sec);
  persist();
}
let tutT = 0;
function tutorial(dt) {
  tutT += dt;
  if (save.tut === 0 && tutT > 0.5) tut(1, '按住左下拖动，蹦蹦跳跳地走', 3.2);
  if (save.tut === 1 && tutT > 6) tut(2, '按「跳」，按住久一点跳得更高', 3);
  if (save.tut === 2 && tutT > 11) tut(3, '虫子靠近时按「舌」，也可以直接点虫子', 3.2);
  if (save.tut === 3 && tutT > 17) tut(4, '一直往墙上走就能爬上去', 3);
  if (save.tut === 4 && tutT > 23) tut(5, '舌头还能钩住路灯、树顶和路过的车', 3.2);
}

// ── events ────────────────────────────────────────────────
let pendingCard = null;
function events() {
  for (const e of s.events.splice(0)) {
    switch (e.type) {
      case 'jump':
        audio.fx('jump');
        break;
      case 'land':
        if (e.h > 1.5) {
          audio.fx('land', { combo: 0 });
          view.burst(s.pos.x, s.pos.y, s.pos.z, '#ffffff', 6, 2, 1.2, 0.22);
        }
        break;
      case 'splat':
        audio.fx('splat');
        view.burst(e.x, e.y + 0.2, e.z, '#d9c49a', 22, 4, 3, 0.4);
        hint('啪叽！', 'splat', 1);
        break;
      case 'splash':
        audio.fx('splash');
        view.burst(e.x, 0.1, e.z, '#dff7ff', e.h > 6 ? 36 : 14, 4, 6, 0.45);
        break;
      case 'stick':
        audio.fx('hop');
        break;
      case 'mantle':
        audio.fx('land', { combo: 0 });
        break;
      case 'lick':
        audio.fx('tongue');
        break;
      case 'eat':
        audio.fx('fly');
        view.burst(e.x, e.y, e.z, BUGS[e.sp].color, 8, 1.6, 1, 0.22, 2);
        if (e.air) hint('空中吃！', 'air', 0.8);
        break;
      case 'escape':
        audio.fx('short');
        hint(`${BUGS[e.sp].name}溜了`, 'esc', 1);
        break;
      case 'grab':
        audio.fx(e.kind === 'ride' ? 'honk' : 'jump');
        break;
      case 'fling':
        audio.fx('perfect');
        break;
      case 'mount':
        audio.fx('land', { combo: 0 });
        break;
      case 'hat':
        audio.fx('hat');
        save.hat = e.id;
        remember();
        reveal('新帽子：' + e.name, `吃了 ${s.fliesEaten} 只虫子`);
        break;
      case 'stamp': {
        const st = STAMPS.find((x) => x.id === e.id);
        if (st.kind === 'card') pendingCard = { i: e.i, at: t + 0.35 };
        else toastQ.push(st);
        if (st.kind === 'bug') {
          const b = BUGS.find((x) => x.id === st.ref);
          hint(b.desc, 'desc' + b.id, 3);
        }
        remember();
        break;
      }
      case 'pickup': {
        remember();
        audio.fx('stamp');
        const to = STOPS[e.to];
        reveal('接到一封信', `送到 ${to.name}（${REGIONS[to.region].name}）· ${fmt(e.par)} 内拿金邮戳`);
        break;
      }
      case 'deliver':
        audio.fx('card');
        reveal(e.gold ? '金邮戳送达！' : '信送到了', `+${e.bonus} · 已送 ${s.letters} 封`);
        remember();
        break;
      case 'region':
        audio.fx('region');
        audio.region(e.i);
        reveal(REGIONS[e.i].name, '新的虫子住在这里');
        remember();
        break;
      case 'predCome':
        audio.fx(e.kind === 'owl' ? 'owl' : 'heron');
        hint(e.kind === 'owl' ? '远处传来猫头鹰的叫声……' : '有只苍鹭在附近……', 'come', 2);
        break;
      case 'spotted':
        audio.fx(e.kind === 'owl' ? 'owl' : 'heron');
        if (!save.metPred || !save.metPred[e.kind]) {
          save.metPred = { ...(save.metPred || {}), [e.kind]: 1 };
          persist();
          reveal(e.kind === 'owl' ? '猫头鹰盯上你了！' : '苍鹭盯上你了！', (e.kind === 'owl' ? '躲到路灯底下。' : '爬到高处或跳上车。') + DODGE_HINT);
        } else hint(e.kind === 'owl' ? '猫头鹰盯上你了！' : '苍鹭盯上你了！', 'spot', 1.4);
        break;
      case 'windup':
        audio.fx('windup');
        break;
      case 'miss':
        audio.fx('whoosh');
        view.burst(e.x, e.y + 0.1, e.z, '#d9c49a', 10, 3, 2, 0.3);
        hint('躲开了！', 'dodge', 0.9);
        break;
      case 'slap':
        audio.fx('slap');
        view.burst(e.x, e.y, e.z, '#ffffff', 14, 3, 2, 0.3);
        hint('啪！它晕了，快跑', 'slap', 1.2);
        break;
      case 'escaped':
        audio.fx('perfect');
        reveal(e.kind === 'owl' ? '甩掉猫头鹰了' : '甩掉苍鹭了', `+6 · 一共躲过 ${e.n} 次`);
        break;
      case 'caught':
        audio.fx('gulp');
        view.burst(e.x, e.y + 0.4, e.z, '#7ccf5a', 20, 4, 3, 0.35);
        reveal(e.kind === 'owl' ? '被猫头鹰叼走了！' : '被苍鹭叼走了！', `少了 ${e.lose} 只虫子${e.dropped ? ' · 信掉了' : ''} · 在${e.at}醒来`);
        view.snap(s);
        remember(true);
        break;
      case 'dusk':
        audio.fx('region');
        reveal('天黑了', '萤火虫、飞蛾、蟋蟀出来了');
        break;
      case 'dawn':
        audio.fx('region');
        reveal('天亮了', '蜜蜂、蜻蜓、瓢虫回来了');
        break;
    }
  }
}

// ── album ─────────────────────────────────────────────────
const TABS = [
  { kind: 'bug', name: '虫子' },
  { kind: 'card', name: '明信片' },
  { kind: 'ride', name: '坐骑' },
  { kind: 'hidden', name: '隐藏' },
  { kind: 'brave', name: '天敌' },
  { kind: 'hat', name: '帽子' },
];
let albumTab = 0;
function openAlbum(tab = albumTab) {
  if ($('album').hidden) clearInput();
  albumTab = tab;
  const tabs = $('albumTabs');
  tabs.replaceChildren();
  TABS.forEach((tb, i) => {
    const b = document.createElement('button');
    const all = STAMPS.filter((x) => x.kind === tb.kind);
    b.className = 'tab' + (i === tab ? ' on' : '');
    b.innerHTML = tb.kind === 'hat' ? tb.name : `${tb.name}<small>${all.filter((x) => s.stamps.has(x.id)).length}/${all.length}</small>`;
    b.onclick = () => openAlbum(i);
    tabs.append(b);
  });
  setText($('albumCount'), `${s.stamps.size}/${STAMPS.length}`);
  const body = $('albumPage');
  body.replaceChildren();
  const kind = TABS[tab].kind;
  if (kind === 'bug') {
    const g = document.createElement('div');
    g.className = 'grid bugs';
    for (const b of BUGS) {
      const got = s.stamps.has('bug:' + b.id);
      const f = document.createElement('figure');
      f.className = 'bug' + (got ? '' : ' no');
      f.innerHTML = `<div class="frame"><img src="${thumbs['bug:' + b.id]}" alt=""><i>${b.time === 'night' ? '☾' : b.time === 'day' ? '☀' : ''}</i></div><figcaption><b></b><small></small></figcaption>`;
      f.querySelector('b').textContent = got ? b.name : '???';
      f.querySelector('small').textContent = got ? b.desc : `${REGIONS[b.region].name} · ${b.time === 'night' ? '夜里' : b.time === 'day' ? '白天' : '随时'}`;
      g.append(f);
    }
    body.append(g);
  } else if (kind === 'card') {
    const g = document.createElement('div');
    g.className = 'grid cards';
    for (const st of STAMPS.filter((x) => x.kind === 'card')) {
      const got = s.stamps.has(st.id);
      const f = document.createElement('figure');
      f.className = got ? '' : 'no';
      f.innerHTML = got && save.photos[st.ref] ? `<img src="${save.photos[st.ref]}" alt="">` : `<div class="blank">?</div>`;
      f.append(Object.assign(document.createElement('figcaption'), { textContent: got ? st.name : REGIONS[st.region].name + ' · ?' }));
      g.append(f);
    }
    body.append(g);
  } else if (kind === 'ride') {
    const g = document.createElement('div');
    g.className = 'grid rides';
    for (const st of STAMPS.filter((x) => x.kind === 'ride')) {
      const got = s.stamps.has(st.id);
      const f = document.createElement('figure');
      f.className = 'stamp' + (got ? '' : ' no');
      f.innerHTML = `<div class="frame"><img src="${stampPic(st)}" alt=""></div>`;
      f.append(Object.assign(document.createElement('figcaption'), { textContent: got ? st.name : '用舌头钩住它' }));
      g.append(f);
    }
    body.append(g);
  } else if (kind === 'hidden') {
    for (const h of HIDDEN) {
      const got = s.stamps.has('hid:' + h.id);
      const f = document.createElement('div');
      f.className = 'ch' + (got ? ' got' : '');
      f.innerHTML = `<i>${got ? '★' : '☆'}</i><span></span><small>${REGIONS[h.region].name}</small>`;
      f.querySelector('span').textContent = got ? h.name : '藏在' + REGIONS[h.region].name + '一个很难到的地方';
      body.append(f);
    }
  } else if (kind === 'brave') {
    const info = [
      ['brave:heron', '躲过苍鹭', '白天出没，走得比你快。可以爬到 4.5 米以上，或跳上车。' + DODGE_HINT],
      ['brave:owl', '躲过猫头鹰', '夜里从天上扑下来。它怕路灯，躲到灯底下就安全。' + DODGE_HINT],
      ['brave:slap', '用舌头拍晕天敌', '它靠近的时候按舌头，啪一下能让它晕 1.6 秒。'],
    ];
    for (const [id, name, tip] of info) {
      const got = s.stamps.has(id);
      const f = document.createElement('div');
      f.className = 'ch' + (got ? ' got' : '');
      f.innerHTML = `<i>${got ? '★' : '☆'}</i><span><b></b><br><small></small></span>`;
      f.querySelector('b').textContent = name;
      f.querySelector('span small').textContent = tip;
      body.append(f);
    }
    const p = document.createElement('p');
    p.className = 'tip';
    p.textContent = `一共躲过 ${s.escapes} 次 · 被叼走 ${s.caught} 次`;
    body.append(p);
  } else {
    const row = document.createElement('div');
    row.className = 'hats';
    for (const h of HATS) {
      const b = document.createElement('button');
      const ok = s.peakFlies >= h.need;
      b.className = 'hat' + (save.hat === h.id ? ' on' : '') + (ok ? '' : ' locked');
      b.textContent = ok ? h.name : `${h.need} 只虫子`;
      b.disabled = !ok;
      b.onclick = () => {
        save.hat = h.id;
        persist();
        openAlbum(tab);
      };
      row.append(b);
    }
    const p = document.createElement('p');
    p.className = 'tip';
    p.textContent = `一共吃了 ${s.fliesEaten} 只虫子 · 送了 ${s.letters} 封信`;
    body.append(row, p);
  }
  $('album').hidden = false;
}
$('albumBtn').addEventListener('click', () => {
  audio.unlock();
  openAlbum();
});
$('albumClose').addEventListener('click', () => ($('album').hidden = true));

// ── flow ──────────────────────────────────────────────────
function begin() {
  audio.unlock();
  mode = 'play';
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('pad').hidden = false;
  audio.play(true);
  audio.region(s.region);
  audio.fx('croak');
  view.croak();
  if (save.tut >= 5) hint(`继续觅食：虫子 ${count(s, 'bug')}/${BUGS.length}`, 'back', 2);
}
$('start').addEventListener('click', begin);
{
  const n = s.stamps.size;
  $('introStats').textContent = n > 0 ? `虫子 ${count(s, 'bug')}/${BUGS.length} · 邮票 ${n}/${STAMPS.length} · 送信 ${s.letters} 封` : '';
  setText($('start'), save.tut >= 5 ? '继续' : '出发');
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

// ── loop ──────────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  saveT = 3;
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
  if ((fpsT += dt) > 2) {
    if (frames / fpsT < 42 && view.dpr > 1) view.setDpr(Math.max(1, view.dpr - 0.25));
    frames = fpsT = 0;
  }
}
function advance(dt, inp = null) {
  if (!$('album').hidden) return;
  t += dt;
  if (mode === 'play') {
    step(s, dt, inp || input());
    events();
    audio.tick();
    tutorial(dt);
    if ((saveT -= dt) < 0) {
      saveT = 3;
      remember();
    }
  } else s.time += dt * 0.2;
  view.update(s, dt, t, save.hat);
  if (pendingCard && t >= pendingCard.at && s.mode !== 'pull') {
    const i = pendingCard.i;
    pendingCard = null;
    const url = view.postcard(s);
    save.photos[STOPS[i].id] = url;
    remember();
    audio.fx('card');
    showCard(i, url);
  }
  view.render();
  if (mode === 'play') {
    hud();
    pointer();
    predUI();
  }
  showHints(dt);
  showToast(dt);
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
  if (cardT > 0 && (cardT -= dt) <= 0) $('card').className = 'out';
}
requestAnimationFrame(frame);

if (DEV)
  window.__fh = {
    get state() {
      return s;
    },
    view,
    go: begin,
    lick: (k) => tongue(k),
    album: openAlbum,
    // run the game for `sec` seconds with a held input {x, z, jump}
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30, inp);
    },
    put(x, y, z) {
      s.pos.x = x;
      s.pos.y = y;
      s.pos.z = z;
      s.vel.x = s.vel.y = s.vel.z = 0;
      s.mode = 'air';
      s.ride = s.pull = s.wall = null;
      view.snap(s);
    },
    night() {
      s.time = Math.ceil(s.time / DAY) * DAY + DAY * 0.7;
    },
    metrics: () => ({ ...view.renderer.info.render }),
  };
