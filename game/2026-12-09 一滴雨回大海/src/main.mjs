// 一滴雨回大海 v0.2.1 — input, HUD, pointers, minimap, results, shop, album, save.
import { MAP, BAY, height, SPOTS, KINDS, KIND, LEVELS, levelOf } from './world.mjs';
import { create, startShower, step, buy, capOf, SHOWER, UPS, COSTS, MAXLV, nextLevel, levelK, saveOf } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'rain-drop-v2' + (DEV ? '-dev' : '');
const buzz = (p) => navigator.userActivation?.hasBeenActive && navigator.vibrate?.(p);
let save = { muted: false, tut: 0 };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
} catch {}
const audio = createAudio(save.muted);
let s = create(save.game || {});
let noSave = false;
const persist = () => {
  if (noSave) return;
  save.game = saveOf(s);
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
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
let mode = 'intro',
  last = performance.now();

// ── input ─────────────────────────────────────────────
const keys = new Set();
let stick = null,
  drag = null;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
addEventListener('keydown', (e) => {
  if (mode === 'play') {
    keys.add(e.code);
    if (e.code === 'Space' && !e.target.closest?.('button')) e.preventDefault();
  }
  if (e.code === 'Enter' && mode === 'result' && $('shop').hidden && !e.target.closest?.('button') && !e.repeat) {
    e.preventDefault();
    again();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  stick = drag = null;
  stickEl.hidden = true;
}
addEventListener('blur', clearInput);
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  audio.unlock();
  const r = world.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  if (x < r.width * 0.6 && y > r.height * 0.22 && !stick) {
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
    const max = 46,
      d = Math.hypot(dx, dy);
    if (d > max) {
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
  const y = view.yaw;
  const fx = -Math.sin(y),
    fz = -Math.cos(y);
  return { x: -fz * sx + fx * -sy, z: fx * sx + fz * -sy };
}

// ── UI helpers ────────────────────────────────────────
const setText = (el, v) => {
  v = String(v);
  if (el.textContent !== v) el.textContent = v;
};
let hintQ = [],
  hintT = 0,
  hintKey = '';
function hint(text, key = text, sec = 2, warn = false) {
  if (hintKey === key && !$('hint').hidden) return;
  if (hintQ.some((h) => h.key === key)) return;
  if (warn) hintQ.unshift({ text, key, sec, warn });
  else hintQ.push({ text, key, sec, warn });
  if (hintQ.length > 3) hintQ.length = 3;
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
function reveal(text, sub) {
  const el = $('reveal');
  el.querySelector('strong').textContent = text;
  el.querySelector('small').textContent = sub || '';
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = 3;
}
let popT = 0;
function popBig(big, small, x2) {
  const el = $('pop');
  setText(el.querySelector('b'), big);
  setText(el.querySelector('small'), small || '');
  el.className = x2 ? 'x2' : '';
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  popT = 1.7;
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
  el.querySelector('.pic').innerHTML = `<img src="${st.pic}" alt="">`;
  setText(el.querySelector('b'), st.title);
  setText(el.querySelector('small'), st.name);
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 1.6;
  audio.fx('stamp');
}

// ── HUD ───────────────────────────────────────────────
{
  const ticks = $('seaTicks');
  const top = LEVELS[LEVELS.length - 1].tons;
  for (let i = 1; i < LEVELS.length; i++) {
    const t = document.createElement('i');
    t.style.left = ((LEVELS[i].tons / top) * 100).toFixed(1) + '%';
    ticks.append(t);
  }
}
let lastShells = -1;
function hud() {
  const cap = capOf(s);
  const k = s.load / cap;
  $('loadBar').style.width = (Math.min(1, k) * 100).toFixed(1) + '%';
  setText($('loadN'), Math.round(s.load));
  $('loadChip').classList.toggle('full', k >= 0.95);
  const left = Math.max(0, Math.ceil(SHOWER - s.t));
  setText($('timeN'), left);
  $('timeChip').classList.toggle('low', left <= 10);
  const top = LEVELS[LEVELS.length - 1].tons;
  $('seaFill').style.width = (Math.min(1, s.tons / top) * 100).toFixed(1) + '%';
  [...$('seaTicks').children].forEach((t, i) => t.classList.toggle('got', s.level >= i + 1));
  setText($('seaL'), 'L' + s.level);
  if (s.shells !== lastShells) {
    if (lastShells >= 0) {
      $('shellChip').classList.remove('pop');
      void $('shellChip').offsetWidth;
      $('shellChip').classList.add('pop');
    }
    lastShells = s.shells;
    setText($('shellN'), s.shells);
  }
  // hot sun glow at the screen edge when you're losing a lot
  game.style.setProperty('--hot', Math.min(0.55, (s.evap || 0) / (cap * 0.04)).toFixed(2));
}
function edgePointer(el, x, y, z, show, cls = '') {
  if (!show) {
    el.hidden = true;
    return;
  }
  const sp = view.project(x, y, z);
  const r = game.getBoundingClientRect();
  const W = r.width,
    H = r.height;
  let px = sp.x,
    py = sp.y;
  const on = !sp.behind && px > 40 && px < W - 40 && py > 120 && py < H - 70;
  if (on) {
    el.hidden = true;
    return;
  }
  if (sp.behind) {
    px = W - px;
    py = H - py;
  }
  const cx = W / 2,
    cy = H / 2,
    dx = px - cx,
    dy = py - cy;
  const kk = Math.min((W / 2 - 34) / Math.abs(dx || 1), (H / 2 - 130) / Math.abs(dy || 1));
  el.style.left = cx + dx * kk + 'px';
  el.style.top = cy + dy * kk + 'px';
  el.style.setProperty('--a', (Math.atan2(dy, dx) * 180) / Math.PI + 90 + 'deg');
  el.className = 'ptr ' + cls;
  el.hidden = false;
}
function pointers() {
  if (mode !== 'play' || s.mode !== 'play') {
    $('ptrCloud').hidden = $('ptrSea').hidden = true;
    return;
  }
  const k = s.load / capOf(s);
  let best = null,
    bd = 1e9;
  for (const c of s.clouds) {
    if (c.k < 0.3) continue;
    const d = Math.hypot(c.x - s.p.x, c.z - s.p.z);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  edgePointer($('ptrCloud'), best?.x, height(best?.x || 0, best?.z || 0) + 4, best?.z, !!best && k < 0.7 && !s.underCloud);
  // the nearest sea: walk toward the bay centre until the ground is under water
  let sx = BAY.x,
    sz = BAY.z;
  const dx = BAY.x - s.p.x,
    dz = BAY.z - s.p.z,
    dl = Math.hypot(dx, dz) || 1;
  for (let d = 0; d < dl; d += 2) {
    const x = s.p.x + (dx / dl) * d,
      z = s.p.z + (dz / dl) * d;
    if (height(x, z) < s.seaY) {
      sx = x;
      sz = z;
      break;
    }
  }
  const late = SHOWER - s.t < 12 && s.load > 5;
  edgePointer($('ptrSea'), sx, s.seaY + 1, sz, !s.inSea && (k >= 0.7 || late), k >= 0.95 || late ? 'call' : '');
}
// minimap: land colours baked once, the sea redrawn as it rises
const mm = $('minimap'),
  mctx = mm.getContext('2d');
const MMN = 88;
const mmH = new Float32Array(MMN * MMN);
for (let j = 0; j < MMN; j++)
  for (let i = 0; i < MMN; i++) {
    const x = MAP.x0 + ((i + 0.5) / MMN) * (MAP.x1 - MAP.x0),
      z = MAP.z0 + ((j + 0.5) / MMN) * (MAP.z1 - MAP.z0);
    mmH[j * MMN + i] = height(x, z);
  }
const mmImg = mctx.createImageData(MMN, MMN);
let mmSea = null;
const mmCan = document.createElement('canvas');
mmCan.width = mmCan.height = MMN;
function minimap() {
  if (mmSea !== s.seaY.toFixed(2)) {
    mmSea = s.seaY.toFixed(2);
    for (let i = 0; i < MMN * MMN; i++) {
      const h = mmH[i];
      let c;
      if (h < s.seaY) c = h < s.seaY - 2 ? [31, 120, 220] : [80, 180, 235];
      else if (h < 0.3) c = [190, 160, 118];
      else if (h < 1.1) c = [242, 217, 164];
      else c = [140 - Math.min(40, h * 2), 205 - Math.min(40, h * 2), 105];
      mmImg.data.set([...c, 255], i * 4);
    }
    mmCan.getContext('2d').putImageData(mmImg, 0, 0);
  }
  const W = mm.width;
  mctx.save();
  mctx.clearRect(0, 0, W, W);
  mctx.beginPath();
  mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
  mctx.clip();
  // centred on the player, rotated with the camera
  const sc = W / 110;
  mctx.translate(W / 2, W / 2);
  mctx.rotate(view.yaw);
  mctx.scale(sc, sc);
  const toM = (x, z) => [x - s.p.x, z - s.p.z];
  mctx.imageSmoothingEnabled = true;
  const [ox, oz] = toM(MAP.x0, MAP.z0);
  mctx.drawImage(mmCan, ox, oz, MAP.x1 - MAP.x0, MAP.z1 - MAP.z0);
  if (s.mode === 'play') {
    for (const c of s.clouds) {
      const [x, z] = toM(c.x, c.z);
      mctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * c.k})`;
      mctx.strokeStyle = 'rgba(30,43,51,0.6)';
      mctx.lineWidth = 1.2;
      mctx.beginPath();
      mctx.arc(x, z, c.rad, 0, Math.PI * 2);
      mctx.fill();
      mctx.stroke();
    }
    mctx.fillStyle = '#ffd43b';
    for (const c of s.critters) {
      if (c.taken) continue;
      const [x, z] = toM(c.x, c.z);
      mctx.beginPath();
      mctx.arc(x, z, 1.6, 0, Math.PI * 2);
      mctx.fill();
    }
  }
  mctx.restore();
  mctx.fillStyle = '#ffffff';
  mctx.strokeStyle = '#1f6fc0';
  mctx.lineWidth = 3;
  mctx.beginPath();
  mctx.arc(W / 2, W / 2, 7, 0, Math.PI * 2);
  mctx.fill();
  mctx.stroke();
}

// ── events ────────────────────────────────────────────
let comboT = 0;
function events() {
  for (const e of s.events) {
    view.event(e, s);
    switch (e.type) {
      case 'gulp':
        audio.fx('gulp', { combo: e.combo });
        if (e.combo >= 5) {
          setText($('combo'), `连吸 ×${e.combo}`);
          $('combo').hidden = false;
          $('combo').style.animation = 'none';
          void $('combo').offsetWidth;
          $('combo').style.animation = '';
          comboT = 0.8;
        }
        if (e.full) hint('装满了！滚回海边', 'full', 2, true);
        break;
      case 'spill':
        hint('装满了！滚回海边', 'full', 1.6, true);
        break;
      case 'scoop': {
        audio.fx('pick');
        const k = KIND[e.kind];
        if (e.first) toastQ.push({ pic: thumbs['kind:' + e.kind], title: '新朋友！', name: k.name });
        else hint(`装上了${k.name}`, 'sc' + e.kind, 1.2);
        if (!save.tutCrit) {
          save.tutCrit = 1;
          hint('带它回大海！', 'tc', 1.8);
        }
        break;
      }
      case 'tooMany':
        hint('水球里挤满了', 'many', 1.4);
        break;
      case 'steam':
        if (Math.random() < 0.35) audio.fx('sizzle');
        break;
      case 'hot':
        hint('太阳好晒！快回海边', 'hot', 2, true);
        break;
      case 'enterSea':
        audio.fx('splash');
        break;
      case 'pour':
        audio.fx('pour', { mult: e.mult });
        popBig(`+${e.tons} 吨`, e.mult > 1 ? `${e.name} ×${e.mult}` : '', e.mult >= 2);
        buzz(e.mult >= 2 ? [30, 40, 80] : 30);
        if (e.freed.length) setTimeout(() => hint(`${e.freed.length} 个小家伙回家了`, 'freed' + Math.random(), 1.8), 900);
        persist();
        break;
      case 'milestone': {
        const L = LEVELS[e.L];
        setTimeout(() => {
          reveal(L.name, L.desc);
          audio.fx('wave');
        }, 700);
        break;
      }
      case 'release':
        audio.fx('splash');
        hint(`${e.freed.length} 个小家伙回家了`, 'rel' + Math.random(), 1.8);
        break;
      case 'freed':
        audio.fx('drip');
        break;
      case 'treasure':
        audio.fx('form', { i: 3 });
        popBig('+150', '宝箱！贝壳', true);
        break;
      case 'end':
        audio.fx('cloud');
        setTimeout(showResult, 900);
        break;
    }
  }
  if (s.mode === 'play' && !s.inSea && s.t > SHOWER - 10 && s.load > 10) hint('雨要停了，快去倒水', 'late', 2, true);
}

// ── results + shop ───────────────────────────────────
function showResult() {
  mode = 'result';
  const R = s.round;
  setText($('resTons'), R.tons);
  $('resRow').innerHTML = `<span>倒了 ${R.pours} 次</span>${R.bestMult > 1 ? `<span>最高 ×${R.bestMult}</span>` : ''}<span>+${R.shells} 贝壳</span>${R.lost > 1 ? `<span>晒掉 ${Math.round(R.lost)} 吨</span>` : ''}`;
  $('resCrit').innerHTML = R.rescued.map((k) => `<img src="${thumbs['kind:' + k]}" alt="">`).join('');
  const nl = nextLevel(s);
  setText($('resLvl'), nl ? `L${s.level} → L${s.level + 1} ${nl.name}` : '海湾已经满了！');
  $('resBar').style.width = '0%';
  requestAnimationFrame(() => ($('resBar').style.width = (levelK(s) * 100).toFixed(1) + '%'));
  setText($('resNext'), nl ? `还差 ${Math.max(0, nl.tons - s.tons)} 吨` : `一共倒了 ${s.tons} 吨`);
  setText($('shopShells'), `🐚 ${s.shells}`);
  $('shopBtn').classList.toggle('call', UPS.some((u) => s.up[u.id] < MAXLV && s.shells >= COSTS[s.up[u.id]]));
  $('result').hidden = false;
  $('hud').hidden = true;
  audio.fx('card');
  persist();
}
const UP_ICON = {
  cloud: '<svg viewBox="0 0 32 32"><path d="M8 20a5 5 0 0 1 0-10 7 7 0 0 1 13-1.5A5.5 5.5 0 0 1 24 20z" fill="#cfd8e2" stroke="#1e2b33" stroke-width="1.6"/><path d="M10 23l-1 4M15 23l-1 4M20 23l-1 4" stroke="#3aa2ff" stroke-width="2.4" stroke-linecap="round"/></svg>',
  cap: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#e8f8ff" stroke="#1e2b33" stroke-width="1.6"/><path d="M5.4 18a11 11 0 0 0 21.2 0z" fill="#3aa2ff"/><path d="M16 7v6M13 10h6" stroke="#2f9a3a" stroke-width="2.4" stroke-linecap="round"/></svg>',
  sun: '<svg viewBox="0 0 32 32"><circle cx="12" cy="12" r="5" fill="#ffd34d" stroke="#1e2b33" stroke-width="1.4"/><path d="M6 27c0-7 4-11 10-11s10 4 10 11z" fill="#ff8fab" stroke="#1e2b33" stroke-width="1.6"/><path d="M16 16v11" stroke="#1e2b33" stroke-width="1.4"/></svg>',
  mag: '<svg viewBox="0 0 32 32"><path d="M8 6v10a8 8 0 0 0 16 0V6h-5v10a3 3 0 0 1-6 0V6z" fill="#ff6b6b" stroke="#1e2b33" stroke-width="1.6"/><rect x="8" y="6" width="5" height="4" fill="#dee2e6"/><rect x="19" y="6" width="5" height="4" fill="#dee2e6"/></svg>',
};
function openShop() {
  audio.unlock();
  const list = $('shopList');
  list.replaceChildren();
  setText($('shopN'), `🐚 ${s.shells}`);
  for (const u of UPS) {
    const lv = s.up[u.id];
    const row = document.createElement('div');
    row.className = 'up';
    const cost = lv < MAXLV ? COSTS[lv] : 0;
    row.innerHTML = `<span class="ico">${UP_ICON[u.id]}</span><span><b></b><small></small><span class="pips">${Array.from({ length: MAXLV }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></span><button>${lv < MAXLV ? '🐚' + cost : '满级'}</button>`;
    row.querySelector('b').textContent = u.name;
    row.querySelector('small').textContent = u.desc;
    const b = row.querySelector('button');
    b.disabled = lv >= MAXLV || s.shells < cost;
    b.onclick = () => {
      if (buy(s, u.id)) {
        audio.fx('buy');
        persist();
        openShop();
      }
    };
    list.append(row);
  }
  $('shop').hidden = false;
  $('result').inert = true;
  (list.querySelector('button:enabled') || $('shopClose')).focus({ preventScroll: true });
}
$('shopBtn').addEventListener('click', openShop);
$('shopClose').addEventListener('click', () => {
  $('shop').hidden = true;
  $('result').inert = false;
  if (mode === 'result') showResult();
  $('shopBtn').focus({ preventScroll: true });
});
function again() {
  audio.unlock();
  $('result').hidden = true;
  $('shop').hidden = true;
  $('hud').hidden = false;
  startShower(s);
  events();
  mode = 'play';
  hintQ = [];
  if (!save.tut) {
    save.tut = 1;
    hint('拖动左边，追着雨云跑', 'tut1', 2.6);
    hint('装满了就滚回海边倒进去', 'tut2', 2.6);
  }
  persist();
}
$('again').addEventListener('click', again);

// ── album ─────────────────────────────────────────────
function openAlbum() {
  if (mode !== 'play' || s.mode !== 'play') return;
  clearInput();
  mode = 'album';
  $('side').inert = true;
  $('albumDot').hidden = true;
  const got = KINDS.filter((k) => s.album[k.id]).length;
  setText($('albumCount'), `${got}/${KINDS.length}`);
  const body = $('albumPage');
  body.replaceChildren();
  const g = document.createElement('div');
  g.className = 'grid4';
  for (const k of KINDS) {
    const n = s.album[k.id] || 0;
    const f = document.createElement('figure');
    f.className = n ? '' : 'no';
    f.innerHTML = `<img src="${thumbs['kind:' + k.id]}" alt=""><b></b><small></small>`;
    f.querySelector('b').textContent = n ? k.name : '？？？';
    f.querySelector('small').textContent = n ? `回家 ×${n}` : ['', '水坑里', '镇子里', '很远的地方'][k.rare];
    g.append(f);
  }
  body.append(g);
  const tip = document.createElement('p');
  tip.className = 'tip';
  tip.textContent = `海平面 L${s.level} · 一共倒了 ${s.tons} 吨 · ${s.showers} 阵雨`;
  body.append(tip);
  $('album').hidden = false;
}
$('albumBtn').addEventListener('click', () => {
  audio.unlock();
  openAlbum();
});
$('albumClose').addEventListener('click', () => {
  $('album').hidden = true;
  $('side').inert = false;
  mode = 'play';
  last = performance.now();
  $('albumBtn').focus({ preventScroll: true });
});

// ── start ─────────────────────────────────────────────
function begin() {
  audio.unlock();
  $('intro').hidden = true;
  audio.play(true);
  audio.weather(1);
  again();
}
$('start').addEventListener('click', begin);
$('introStats').textContent = s.showers ? `海平面 L${s.level} · ${s.tons} 吨 · 图鉴 ${KINDS.filter((k) => s.album[k.id]).length}/${KINDS.length}` : '';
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
addEventListener('visibilitychange', () => document.hidden && persist());

// ── loop ──────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  quality = 1,
  mapT = 0,
  wT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) {
    last = now;
    return;
  }
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // a beat of slow motion on a full-load pour
  if (s.pour && s.pour.mult >= 1.5 && s.pour.t < 0.6) dt *= 0.5;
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
    // the camera visits a milestone: the world pauses for it
    if (!view.focusing) step(s, dt, inp || input());
    else s.events.length = 0;
    events();
    audio.tick();
    if ((wT -= dt) < 0) {
      wT = 1;
      audio.weather(s.underCloud ? 1 : 0);
    }
  }
  view.update(s, dt);
  view.render();
  if (mode === 'play') {
    hud();
    pointers();
    if ((mapT -= dt) <= 0) {
      mapT = 1 / 15;
      minimap();
    }
  }
  if ((comboT -= dt) <= 0) $('combo').hidden = true;
  showHints(dt);
  showToast(dt);
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
  if (popT > 0 && (popT -= dt) <= 0) $('pop').hidden = true;
}
requestAnimationFrame(frame);

if (DEV)
  window.__g = {
    get state() {
      return s;
    },
    view,
    go: begin,
    again,
    shop: openShop,
    album: openAlbum,
    tick(sec, inp = {}) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30, { x: 0, z: 0, ...inp });
    },
    put(x, z) {
      s.p.x = x;
      s.p.z = z;
      s.vel.x = s.vel.z = 0;
    },
    fill(t) {
      s.load = t;
    },
    tons(t) {
      s.tons = t;
    },
    metrics: () => ({ ...view.renderer.info.render }),
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
