// Hermit Crab — input, HUD, album, save.
// Left thumb: a floating stick (the crab scuttles sideways). Right thumb: hold TUCK to
// hide in the shell; SWAP pops up next to a shell lying around. Drag elsewhere to turn.
import { SPOTS, sc, MAXL, TIDE } from './world.mjs';
import { create, step, trySwap, nearShell, wantShell, blocked, need, STAMPS, SHELLS, SHELL, FOODS, FOOD, TRAITS, BRAVE, CREWS, tideNow, safeFromGull, safeFromKid, GULL, KID, count, total, followers, goal, startPhoto, endPhoto, KING_STEPS, pointShell } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';
import { createMinimap } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'hermit-crab-v1' + (DEV ? '-dev' : '');
let save = { muted: false, tut: 0 };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
} catch {}
const audio = createAudio(save.muted);
let s = create(save.state || {});
let noSave = false;
const persist = () => {
  if (noSave) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const remember = () => {
  save.state = {
    L: s.L,
    xp: s.xp,
    shell: s.shell,
    shells: s.shells.map(({ id, x, y, z, r, hp, gone }) =>
      gone > 0 ? { id, gone } : { id, x, y, z, r, hp }
    ),
    stamps: [...s.stamps],
    time: Math.round(s.time),
    pos: s.mode === 'walk' ? { x: +s.p.x.toFixed(3), y: +s.p.y.toFixed(3), z: +s.p.z.toFixed(3) } : save.state?.pos,
    eaten: s.eaten,
    crew: followers(s).map((c) => ({ L: c.L, sh: c.sh })),
    crowned: s.crowned,
  };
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
  tuckHeld = false;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
addEventListener('keydown', (e) => {
  if (mode !== 'play' || s.photo) return;
  keys.add(e.code);
  if (e.code === 'KeyE' && mode === 'play') doSwap();
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearControls() {
  keys.clear();
  stick = drag = null;
  stickEl.hidden = true;
  tuckHeld = false;
  $('tuckBtn').classList.remove('down');
}
addEventListener('blur', clearControls);
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || s.photo) return;
  audio.unlock();
  const r = world.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (x < r.width * 0.5 && y > r.height * 0.3 && !stick) {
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
{
  const b = $('tuckBtn');
  const on = (e) => {
    if (mode !== 'play' || s.photo) return;
    e.preventDefault();
    audio.unlock();
    tuckHeld = true;
    b.classList.add('down');
    if (s.shell) audio.fx('tuck', { size: s.L });
  };
  const off = () => {
    tuckHeld = false;
    b.classList.remove('down');
  };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
  $('swapBtn').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    doSwap();
  });
}
function doSwap() {
  if (mode !== 'play' || s.photo) return;
  const n = nearShell(s);
  if (!n) return;
  if (!trySwap(s)) {
    audio.fx('nope');
    hint(n.fit === 'small' ? `${SHELL[n.w.id].name}太小了，挤不进去` : `${SHELL[n.w.id].name}太大了，背不动`, 'fit', 1.6);
  }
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
  return { x: -fz * sx + fx * -sy, z: fx * sx + fz * -sy, tuck: tuckHeld || keys.has('Space') };
}

// ── little UI helpers ─────────────────────────────────
const setText = (el, v) => {
  v = String(v);
  if (el.textContent !== v) el.textContent = v;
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
  revealT = pic ? 2.6 : 1.6;
}
let toastQ = [],
  toastT = 0;
const stampPic = (st) => (st.kind === 'shell' ? thumbs['shell:' + st.ref] : st.kind === 'food' ? thumbs['food:' + st.ref] : '');
function showToast(dt) {
  if ((toastT -= dt) > 0) return;
  const el = $('toast');
  const st = toastQ.shift();
  if (!st) {
    el.hidden = true;
    return;
  }
  const pic = stampPic(st);
  el.querySelector('.pic').innerHTML = pic ? `<img src="${pic}" alt="">` : `<span>★</span>`;
  setText(el.querySelector('b'), { food: '新吃的！', spot: '新地点', brave: '勇气章' }[st.kind] || '');
  setText(el.querySelector('small'), st.name);
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 1.8;
  audio.fx('stamp');
}

// ── HUD ───────────────────────────────────────────────
let hudKey = '';
function hud() {
  const full = blocked(s);
  const k = s.L >= MAXL ? 1 : Math.min(1, s.xp / need(s.L));
  $('sizeBar').style.width = (k * 100).toFixed(1) + '%';
  setText($('sizeN'), s.L);
  $('sizeChip').classList.toggle('full', full);
  const key = s.shell ? s.shell.id + ':' + s.shell.hp : 'none';
  if (key !== hudKey) {
    hudKey = key;
    $('shellChip').classList.toggle('none', !s.shell);
    if (s.shell) {
      $('shellPic').src = thumbs['shell:' + s.shell.id];
      const max = SHELL[s.shell.id].hp;
      $('hp').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < s.shell.hp ? '' : 'off'}"></i>`).join('');
    } else $('hp').innerHTML = '';
  }
  // tide: rising or falling
  const rising = Math.cos((s.time * Math.PI * 2) / TIDE.period) > 0;
  setText($('tideArrow'), rising ? '涨' : '退');
  // context buttons
  const n = s.mode === 'walk' ? nearShell(s) : null;
  const sb = $('swapBtn');
  if (n) {
    sb.hidden = false;
    const img = sb.querySelector('img');
    const src = thumbs['shell:' + n.w.id];
    if (img.getAttribute('src') !== src) img.src = src;
    sb.classList.toggle('no', n.fit !== 'ok');
    setText(sb.querySelector('small'), n.fit === 'ok' ? '换壳' : n.fit === 'small' ? '太小' : '太大');
  } else sb.hidden = true;
  const tb = $('tuckBtn');
  tb.classList.toggle('off', !s.shell);
  tb.classList.toggle('call', !!s.shell && s.gull.state === 'windup' && !safeFromGull(s));
}

// pointer at the shell worth heading for (when naked or the shell is full)
function pointer() {
  const el = $('arrow');
  const want = pointShell(s);
  const ns = nearShell(s);
  if (!want || s.mode !== 'walk' || (ns && ns.w === want)) {
    el.hidden = true;
    return;
  }
  const k = sc(SHELL[want.id].f);
  const sp = view.project(want.x, want.y + k * 1.6, want.z);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  let x = sp.x,
    y = sp.y;
  const on = !sp.behind && x > 30 && x < W - 30 && y > 110 && y < H - 60;
  if (!on) {
    if (sp.behind) {
      x = W - x;
      y = H - y;
    }
    const cx = W / 2,
      cy = H / 2,
      dx = x - cx,
      dy = y - cy;
    const kk = Math.min((W / 2 - 34) / Math.abs(dx || 1), (H / 2 - 120) / Math.abs(dy || 1));
    x = cx + dx * kk;
    y = cy + dy * kk;
    el.style.setProperty('--a', (Math.atan2(dy, dx) * 180) / Math.PI - 90 + 'deg');
  }
  el.className = on ? 'here' : '';
  el.hidden = false;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  const img = el.querySelector('img');
  const src = thumbs['shell:' + want.id];
  if (img.getAttribute('src') !== src) img.src = src;
}
function gullUI() {
  const isKid = s.kid.state !== 'away';
  const g = isKid ? s.kid : s.gull;
  const el = $('predMark');
  const st = g.state === 'stalk' ? 'circle' : g.state;
  const danger = st === 'windup' || st === 'strike' ? 1 : st === 'circle' || st === 'come' ? 0.35 : 0;
  const safe = isKid ? safeFromKid(s) : safeFromGull(s);
  game.style.setProperty('--danger', (safe ? danger * 0.3 : danger).toFixed(2));
  if (st === 'away' || st === 'leave' || st === 'carry') {
    el.hidden = true;
    return;
  }
  const sp = view.project(g.x, g.y + (isKid ? 1.3 : 0.25), g.z);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  let x = sp.x,
    y = sp.y;
  const on = !sp.behind && x > 24 && x < W - 24 && y > 100 && y < H - 40;
  if (!on) {
    if (sp.behind) {
      x = W - x;
      y = H - y;
    }
    const cx = W / 2,
      cy = H / 2,
      dx = x - cx,
      dy = y - cy;
    const k = Math.min((W / 2 - 30) / Math.abs(dx || 1), (H / 2 - 110) / Math.abs(dy || 1));
    x = cx + dx * k;
    y = cy + dy * k;
  }
  el.hidden = false;
  el.className = (on ? '' : 'edge ') + st;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  setText(el.querySelector('small'), st === 'stunned' ? '晕了' : safe ? '安全' : '');
}

// one short goal under the chips, and how many little crabs follow you
const GOAL_TEXT = {
  shell: () => '找个壳住',
  bigger: () => '换个大壳',
  spot: (g) => g.spot.id === 'bar' ? '去红白潮标旁的沙洲' : `去${g.spot.name}`,
  tide: () => '沙洲还在水下，先去觅食',
  crew: () => '换壳时带上小蟹',
  grow: (g) => `长到 ${g.spot.need} 号去${g.spot.name}`,
  king: (g) => g.step.text,
  free: () => '自由探索',
};
let goalKey = '';
function goalUI() {
  const g = goal(s);
  const key = g ? g.kind + GOAL_TEXT[g.kind](g) : '';
  if (key !== goalKey) {
    goalKey = key;
    $('goal').hidden = !g;
    if (g) {
      setText($('goalText'), GOAL_TEXT[g.kind](g));
      $('goal').className = 'k-' + g.kind;
      $('goal').style.animation = 'none';
      void $('goal').offsetWidth;
      $('goal').style.animation = '';
    }
  }
  // breath bubbles
  const under = s.diving && s.shell?.id !== 'divehelm' && SHELL[s.shell?.id]?.trait !== 'dive';
  const br = $('breath');
  br.hidden = !under;
  if (under) {
    const max = Math.round(s.breathMax),
      left = Math.ceil(Math.max(0, s.breath));
    const key2 = max + ':' + left;
    if (br.dataset.k !== key2) {
      br.dataset.k = key2;
      br.innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < left ? '' : 'off'}"></i>`).join('');
      br.className = left <= 2 ? 'low' : '';
      if (left < max) audio.fx('bubble');
    }
  }
  const nf = followers(s).length;
  $('crewChip').hidden = nf === 0;
  setText($('crewN'), nf);
}

// ── events ────────────────────────────────────────────
let wasWet = false,
  firstWindup = !!save.tutGull,
  stepT = 0;
function events() {
  for (const e of s.events) {
    view.event(e, s);
    switch (e.type) {
      case 'bite':
        audio.fx('bite', { size: s.L });
        if (e.done) audio.fx('gulp', { size: s.L });
        if (e.full) hint(s.shell ? '壳挤满了！换个大点的壳' : '先找个壳住进去', 'full', 2.2, true);
        break;
      case 'grow':
        audio.fx('grow', { L: e.L });
        reveal(`长到 ${e.L} 号！`, e.L === GULL.maxL + 1 ? '海鸥不敢惹你了' : e.L === 10 ? '去海那边看看吧' : e.L === MAXL ? '最大号了，去灯塔岩' : '');
        break;
      case 'swapStart':
        audio.fx('pop', { size: s.L });
        break;
      case 'wear': {
        audio.fx('wear', { size: s.L });
        const sh = SHELL[e.id];
        if (e.first) reveal(sh.name, `${TRAITS[sh.trait].name} · ${TRAITS[sh.trait].desc}`, thumbs['shell:' + e.id]);
        if (!save.tut) {
          save.tut = 1;
          hint('碰到吃的就会吃', 'tut1', 3);
          hint('吃饱就长大', 'tut2', 2.4);
        }
        break;
      }
      case 'tight':
        hint('壳挤了！找大一号的壳', 'tight', 3, true);
        break;
      case 'naked':
        hint('光溜溜的！快找个壳', 'naked', 3, true);
        break;
      case 'stamp': {
        const st = STAMPS.find((x) => x.id === e.id);
        if (st && st.kind !== 'shell') toastQ.push(st);
        $('albumDot').hidden = false;
        break;
      }
      case 'gullCome':
        audio.fx('gull');
        hint('海鸥来了！', 'gull', 1.8, true);
        break;
      case 'windup':
        audio.fx('windup');
        if (!firstWindup) {
          firstWindup = true;
          save.tutGull = 1;
          hint(s.shell ? '跑出红圈！或按住 缩' : '跑出红圈！', 'ring', 2.6, true);
        }
        break;
      case 'dive':
        audio.fx('dive');
        break;
      case 'miss':
        hint('躲开了！', 'miss', 1.0);
        break;
      case 'block':
        audio.fx('block', { size: s.L });
        hint(e.hp > 0 ? '咚！挡住了' : '咚！壳碎了', 'block', 1.4, e.hp <= 0);
        navigator.vibrate?.(30);
        break;
      case 'shellBreak':
        audio.fx('crack');
        break;
      case 'tooHeavy':
        audio.fx('block', { size: s.L });
        hint('叼不动！', 'heavy', 1.6);
        break;
      case 'caught':
        audio.fx('caught');
        navigator.vibrate?.([40, 40, 60]);
        break;
      case 'dropped':
        audio.fx('land', { size: s.L });
        if (e.by !== 'kid') hint(e.lost ? '被叼走了…壳掉在旁边' : '被叼走了…', 'dropped', 2.4, true);
        break;
      case 'escaped':
        hint('海鸥飞走了', 'esc', 1.6);
        break;
      case 'land':
        audio.fx('land', { size: s.L });
        break;
      case 'kidCome':
        audio.fx('kid');
        hint('有小孩来捡贝壳！', 'kid', 1.8, true);
        break;
      case 'kidWindup':
        audio.fx('windup');
        if (!save.tutKid) {
          save.tutKid = 1;
          hint('跑出红圈！缩壳没用', 'kidring', 2.6, true);
        }
        break;
      case 'grab':
        audio.fx('grab');
        break;
      case 'kidMiss':
        hint('没抓着！', 'miss', 1.0);
        break;
      case 'kidHeavy':
        audio.fx('block', { size: s.L });
        hint('太沉了，拎不动！', 'heavy', 1.6);
        break;
      case 'kidCaught':
        audio.fx('caught');
        navigator.vibrate?.([40, 40, 60]);
        break;
      case 'shellTaken':
        hint(`${SHELL[e.id].name}被小孩拿走了…`, 'taken', 2.4, true);
        break;
      case 'kidGone':
        hint('小孩走了', 'kidgone', 1.4);
        break;
      case 'chainStart':
        hint(`${e.n} 只小蟹排队来换壳！`, 'chain', 2, false);
        break;
      case 'chainStep':
        audio.fx('chain', { n: e.n });
        break;
      case 'chainEnd':
        audio.fx('chainEnd');
        reveal(`${e.n} 连换壳！`, e.n >= 2 ? '小蟹们跟上你了' : '这只小蟹跟上你了');
        break;
      case 'dive':
        if (!save.tutDive) {
          save.tutDive = 1;
          hint(SHELL[s.shell?.id]?.trait === 'heavy' ? '憋气！沉壳能多憋一会' : '憋气！浮壳能漂过去', 'dive', 2.6, true);
        }
        break;
      case 'gasp':
        audio.fx('gasp');
        hint('憋不住了，被冲回岸边', 'gasp', 2.4, true);
        break;
      case 'crowned':
        audio.fx('crown');
        remember();
        $('coronation').hidden = false;
        coronationTime = 0;
        break;
      case 'shield':
        audio.fx('shield');
        hint(e.left > 0 ? '小弟替你挡了一下！' : '最后一只小弟替你挡了！', 'shield', 2, true);
        break;
    }
  }
  if (s.wet !== wasWet) {
    wasWet = s.wet;
    audio.fx('splash');
    view.splash(s.p.x, s.p.y + sc(s.L) * 0.4, s.p.z, sc(s.L));
  }
  const mv = Math.hypot(s.vel.x, s.vel.z) / sc(s.L);
  if (mv > 0.8 && (stepT -= 1 / 60) < 0) {
    stepT = 0.22;
    audio.fx('step', { size: s.L });
  }
}

// ── album ─────────────────────────────────────────────
const TABS = [
  { kind: 'shell', name: '壳' },
  { kind: 'food', name: '吃的' },
  { kind: 'spot', name: '地点' },
  { kind: 'crew', name: '蟹群' },
  { kind: 'king', name: '王者' },
  { kind: 'photo', name: '合影' },
  { kind: 'brave', name: '勇气' },
];
let albumTab = 0;
function openAlbum(tab = albumTab) {
  if (s.photo || (mode !== 'play' && mode !== 'album')) return;
  if (mode === 'play') {
    clearControls();
    remember();
    mode = 'album';
  }
  albumTab = tab;
  $('albumDot').hidden = true;
  const tabs = $('albumTabs');
  tabs.replaceChildren();
  TABS.forEach((tb, i) => {
    const b = document.createElement('button');
    b.className = 'tab' + (i === tab ? ' on' : '');
    b.innerHTML = tb.kind === 'king' ? `${tb.name}<small>${KING_STEPS.filter((k) => k.done(s)).length}/${KING_STEPS.length}</small>` : tb.kind === 'photo' ? `${tb.name}<small>${(save.album || []).length}</small>` : `${tb.name}<small>${count(s, tb.kind)}/${total(tb.kind)}</small>`;
    b.onclick = () => openAlbum(i);
    tabs.append(b);
  });
  setText($('albumCount'), `${s.stamps.size}/${STAMPS.length}`);
  const body = $('albumPage');
  body.replaceChildren();
  const kind = TABS[tab].kind;
  if (kind === 'shell') {
    const lg = document.createElement('div');
    lg.className = 'legend';
    const col = { heavy: '#6b7480', float: '#33b6e8', fast: '#56c94a', sturdy: '#c0802a', rare: '#ff9a5a' };
    lg.innerHTML = Object.entries(TRAITS)
      .map(([k, v]) => `<span><i style="background:${col[k]}">${v.name}</i>${v.desc}</span>`)
      .join('');
    body.append(lg);
    const g = document.createElement('div');
    g.className = 'sgrid';
    for (const sh of SHELLS) {
      const got = s.stamps.has('shell:' + sh.id);
      const f = document.createElement('figure');
      f.className = 'sh' + (got ? '' : ' no');
      f.innerHTML = `<span class="f">${sh.f}号</span>${got ? `<span class="tr ${sh.trait}">${TRAITS[sh.trait].name}</span>` : ''}<img src="${thumbs['shell:' + sh.id]}" alt=""><b></b>`;
      f.querySelector('b').textContent = got ? sh.name : '？？？';
      g.append(f);
    }
    body.append(g);
  } else if (kind === 'food') {
    const g = document.createElement('div');
    g.className = 'sgrid';
    for (const fd of FOODS) {
      const got = s.stamps.has('food:' + fd.id);
      const f = document.createElement('figure');
      f.className = 'sh' + (got ? '' : ' no');
      f.innerHTML = `<span class="f">${fd.t}号</span><img src="${thumbs['food:' + fd.id]}" alt=""><b></b>`;
      f.querySelector('b').textContent = got ? fd.name : '？？？';
      g.append(f);
    }
    body.append(g);
  } else if (kind === 'king') {
    KING_STEPS.forEach((k, i) => {
      const got = k.done(s);
      const f = document.createElement('div');
      f.className = 'ch' + (got ? ' got' : '');
      f.innerHTML = `<i>${got ? '★' : i + 1}</i><span><b></b></span>`;
      f.querySelector('b').textContent = k.text;
      body.append(f);
    });
    body.append(Object.assign(document.createElement('p'), { className: 'tip', textContent: s.crowned ? '你已经是海滩之王了 ♛' : '12 号、背着海盗宝箱、站上灯塔岩：加冕' }));
  } else if (kind === 'photo') {
    const g = document.createElement('div');
    g.className = 'photos';
    for (const url of save.album || []) g.append(Object.assign(document.createElement('img'), { src: url, alt: '' }));
    body.append(g);
    if (!(save.album || []).length) body.append(Object.assign(document.createElement('p'), { className: 'tip', textContent: '按左边的相机，和小弟们拍一张' }));
  } else {
    const list = kind === 'spot' ? SPOTS : kind === 'crew' ? CREWS : BRAVE;
    for (const it of list) {
      const got = s.stamps.has(kind + ':' + it.id);
      const f = document.createElement('div');
      f.className = 'ch' + (got ? ' got' : '');
      f.innerHTML = `<i>${got ? '★' : '☆'}</i><span><b></b><br><small></small></span>`;
      f.querySelector('b').textContent = got || kind !== 'spot' ? it.name : '？？？';
      f.querySelector('span small').textContent = kind === 'spot' ? `${it.need} 号能到 · ${it.desc}` : it.desc;
      body.append(f);
    }
    if (kind === 'brave' || kind === 'crew') {
      const p = document.createElement('p');
      p.className = 'tip';
      p.textContent = kind === 'crew' ? `现在跟着你的小蟹：${followers(s).length} 只` : `一共吃了 ${s.eaten} 口东西`;
      body.append(p);
    }
  }
  $('album').hidden = false;
}
$('albumBtn').addEventListener('click', () => {
  audio.unlock();
  openAlbum();
});
$('albumClose').addEventListener('click', () => {
  $('album').hidden = true;
  mode = 'play';
  last = performance.now();
});


// ── group photo ───────────────────────────────────────
let photoT = -1,
  photoURL = '',
  lastBeat = -1;
function takePhoto() {
  audio.unlock();
  if (mode !== 'play' || s.photo || photoT >= 0) return;
  if (s.gull.state !== 'away' || s.kid.state !== 'away') {
    audio.fx('nope');
    hint('危险！先甩掉它', 'photoNo', 1.5, true);
    return;
  }
  if (!startPhoto(s, view.yaw)) return;
  clearControls();
  photoT = 0;
  lastBeat = -1;
  game.classList.add('photo');
}
$('photoBtn').addEventListener('click', () => takePhoto());
function photoTick(dt) {
  if (photoT < 0 || !s.photo) return;
  photoT += dt;
  const beats = [
    [0.9, '3'],
    [1.5, '2'],
    [2.1, '1'],
  ];
  const el = $('countdown');
  const idx = beats.findIndex(([at], i) => photoT >= at && (i === beats.length - 1 || photoT < beats[i + 1][0]));
  if (photoT < 0.9 && lastBeat !== -2) {
    lastBeat = -2;
    el.textContent = followers(s).length ? '站好啦！' : '摆个姿势！';
    el.className = 'small';
    el.hidden = false;
  }
  if (idx >= 0 && idx !== lastBeat && photoT < 2.7) {
    lastBeat = idx;
    el.textContent = beats[idx][1];
    el.className = '';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    audio.fx('tick');
  }
  if (photoT >= 2.7) {
    photoT = -1;
    el.hidden = true;
    audio.fx('shutter');
    const f = $('flash');
    f.className = '';
    void f.offsetWidth;
    f.className = 'on';
    capturePhoto().then((url) => {
      photoURL = url;
      $('photoCard').querySelector('img').src = url;
      $('photoCard').hidden = false;
    }).catch(() => {
      closePhoto();
      hint('合影没拍好，再拍一次吧', 'photoError', 2, true);
    });
  }
}
async function capturePhoto() {
  const url = await makePolaroid(view.snap());
  const small = await shrink(url, 360);
  save.album = [small, ...(save.album || [])].slice(0, 6);
  persist();
  return url;
}
function loadImg(src) {
  return new Promise((r, reject) => {
    const i = new Image();
    i.onload = () => r(i);
    i.onerror = () => reject(new Error('Photo could not be decoded'));
    i.src = src;
  });
}
async function makePolaroid(src) {
  const img = await loadImg(src);
  const W = 720,
    P = 34,
    S = W - P * 2,
    H = W + 150;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fffdf6';
  x.fillRect(0, 0, W, H);
  // square crop around the middle of the screen, slightly above centre
  const side = Math.min(img.width, img.height * 0.82);
  const sx = (img.width - side) / 2,
    sy = Math.max(0, img.height * 0.44 - side / 2);
  x.drawImage(img, sx, sy, side, side, P, P, S, S);
  x.strokeStyle = 'rgba(0,0,0,0.12)';
  x.lineWidth = 2;
  x.strokeRect(P, P, S, S);
  const n = followers(s).length;
  x.fillStyle = '#2f3a40';
  x.textAlign = 'center';
  x.font = '900 46px "PingFang SC","Microsoft YaHei",system-ui';
  x.fillText(s.crowned ? '海滩之王' : n >= 10 ? '蟹王游行' : n >= 3 ? '蟹王和小弟们' : n ? '我和小弟' : '一只寄居蟹', W / 2, W + 62);
  x.font = '700 28px "PingFang SC","Microsoft YaHei",system-ui';
  x.fillStyle = '#8a7a5c';
  const d = new Date();
  x.fillText(`${s.L} 号 · ${s.shell ? SHELL[s.shell.id].name : '光溜溜'}${n ? ` · 小弟 ${n} 只` : ''} · ${d.getMonth() + 1}月${d.getDate()}日`, W / 2, W + 110);
  return c.toDataURL('image/jpeg', 0.9);
}
async function shrink(src, w) {
  const img = await loadImg(src);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round((img.height / img.width) * w);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}
$('photoSave').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = photoURL;
  a.download = `寄居蟹合影-${Date.now()}.jpg`;
  document.body.append(a);
  a.click();
  a.remove();
});
function closePhoto() {
  $('photoCard').hidden = true;
  photoURL = '';
  photoT = -1;
  endPhoto(s);
  game.classList.remove('photo');
}
$('photoClose').addEventListener('click', closePhoto);

let coronationTime = -1;
function updateCoronation(dt) {
  if (coronationTime < 0) return;
  const previous = coronationTime;
  coronationTime += dt;
  if (previous < 1 && coronationTime >= 1) {
    capturePhoto().catch(() => hint('可以用相机补拍加冕照', 'crownPhoto', 2, true));
  }
  if (coronationTime >= 4) {
    $('coronation').hidden = true;
    coronationTime = -1;
  }
}

// ── start ─────────────────────────────────────────────
function begin() {
  audio.unlock();
  mode = 'play';
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('pad').hidden = false;
  audio.play(true);
  if (!s.shell && !s.stamps.size) hint('光溜溜的！钻进旁边的小海螺', 'start', 3.2, true);
}
$('start').addEventListener('click', begin);
{
  const n = s.stamps.size;
  $('introStats').textContent = n > 0 ? `${s.L} 号 · 壳 ${count(s, 'shell')}/${SHELLS.length} · 图鉴 ${n}/${STAMPS.length}` : '';
  setText($('start'), n ? '继续' : '出发');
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
  saveT = 4,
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
  if (mode === 'album') return;
  if (mode === 'play') {
    step(s, dt, inp || input());
    events();
    audio.tick();
    if ((saveT -= dt) < 0) {
      saveT = 4;
      remember();
    }
  } else s.time += dt * 0.3;
  view.update(s, dt);
  view.render();
  if (mode === 'play') {
    hud();
    pointer();
    gullUI();
    goalUI();
    updateCoronation(dt);
    photoTick(dt);
    if ((mapT -= dt) <= 0) {
      mapT = 1 / 20;
      minimap(s, view.yaw, performance.now() / 1000);
    }
  }
  showHints(dt);
  showToast(dt);
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
requestAnimationFrame(frame);

if (DEV)
  window.__hc = {
    get state() {
      return s;
    },
    view,
    go: begin,
    album: openAlbum,
    swap: doSwap,
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30, { x: 0, z: 0, ...inp });
    },
    put(x, z, y) {
      s.p.x = x;
      s.p.z = z;
      s.p.y = y ?? 5;
      s.vel.x = s.vel.y = s.vel.z = 0;
    },
    size(L, id) {
      s.L = L;
      s.xp = 0;
      if (id) {
        if (s.shell) s.shells.find((o) => o.id === s.shell.id).gone = 0;
        s.shell = { id, hp: SHELL[id].hp };
        s.shells.find((o) => o.id === id).gone = -1;
      }
    },
    gull() {
      s.gull.next = 0;
      s.stamps.add('shell:periwinkle');
    },
    metrics: () => ({ ...view.renderer.info.render }),
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
