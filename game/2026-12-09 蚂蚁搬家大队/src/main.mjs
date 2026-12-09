// 蚂蚁搬家大队 v0.2.2 — input, HUD, minimap, labels, battles, shop, album, autosave.
// One continuous world (no day timer): drag to lead the line, the green button whistles
// everyone back (集合). Shop and the nest view open from the side buttons.
import { create, step, moveLead, newSave, toSave, migrateV1, buyLive, colonyOf, carriedNeed, nearestOwned, territory, FOOD, FOODS, GATES, NESTS, ZONES, CHAMBERS, CRITTERS, UPGRADES, chambersAt, zoneAt, capOf, needOf, nightK, isNight, powerOf } from './rules.mjs';
import { createView, makeThumbs } from './view.mjs';
import { createAudio } from './audio.mjs';
import { drawMini, drawBig } from './minimap.mjs';

const $ = (id) => document.getElementById(id);
const game = $('game');
const DEV = new URLSearchParams(location.search).has('dev');
const KEY = 'ant-march-v2' + (DEV ? '-dev' : '');
let save = { ...newSave(), muted: false, tut: 0 };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = { ...save, ...o };
  else {
    // carry the colony over from v0.1
    const v1 = JSON.parse(localStorage.getItem('ant-march-v1' + (DEV ? '-dev' : '')));
    if (v1 && typeof v1 === 'object') save = { ...save, ...migrateV1(v1), muted: !!v1.muted, migrated: true };
  }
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
const thumbs = makeThumbs();
// A disposable parade on the title screen never runs gameplay rules.
let s = create();
let started = false;
view.snap(s);
let mode = 'intro';
const GRAIN = '<svg viewBox="0 0 24 24" width="18" height="18"><ellipse cx="12" cy="13" rx="6.5" ry="8.5" fill="#ffd23f" stroke="#3a2418" stroke-width="1.6"/></svg>';
const commit = () => {
  save = { ...toSave(s, save) };
  persist();
};

// ── input: a floating stick anywhere; keys as a fallback ──
const keys = new Set();
let stick = null,
  orbitP = null,
  regroupPress = false;
const stickEl = $('stick'),
  nub = stickEl.querySelector('b');
const world = $('world');
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  audio.unlock();
  const r = game.getBoundingClientRect();
  const x = e.clientX - r.left,
    y = e.clientY - r.top;
  // drag the top-right part of the screen to look around; anywhere else is the stick
  if (x > r.width * 0.62 && y < r.height * 0.62) {
    if (orbitP) return;
    orbitP = { id: e.pointerId, lx: x };
    world.setPointerCapture(e.pointerId);
    return;
  }
  if (stick) return;
  stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
  stickEl.hidden = false;
  stickEl.style.left = x + 'px';
  stickEl.style.top = y + 'px';
  nub.style.transform = '';
  world.setPointerCapture(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  if (orbitP && e.pointerId === orbitP.id) {
    const x = e.clientX - game.getBoundingClientRect().left;
    view.orbit(x - orbitP.lx);
    orbitP.lx = x;
    return;
  }
  if (!stick || e.pointerId !== stick.id) return;
  const r = game.getBoundingClientRect();
  let dx = e.clientX - r.left - stick.x0,
    dy = e.clientY - r.top - stick.y0;
  const max = 46,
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
  if (orbitP && e.pointerId === orbitP.id) orbitP = null;
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  }
};
world.addEventListener('pointerup', endStick);
world.addEventListener('pointercancel', endStick);
world.addEventListener('lostpointercapture', endStick);
addEventListener('keydown', (e) => {
  if (mode !== 'play') return;
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    regroupPress = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
function clearInput() {
  keys.clear();
  regroupPress = false;
  orbitP = null;
  stick = null;
  stickEl.hidden = true;
}
addEventListener('blur', clearInput);
$('regroupBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  regroupPress = true;
});
function input() {
  let x = 0,
    z = 0;
  if (stick) {
    const m = Math.hypot(stick.x, stick.y);
    if (m > 0.18) (x = stick.x), (z = stick.y);
  }
  x += (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  z += (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  // camera-relative: up on the stick = away from the camera
  const yw = view.yaw,
    c = Math.cos(yw),
    sn = Math.sin(yw);
  const inp = { x: c * x + sn * z, z: -sn * x + c * z, regroup: regroupPress };
  regroupPress = false;
  return inp;
}

// ── HUD ───────────────────────────────────────────────
let shown = { free: -1, tot: -1, grain: -1, zone: -1, night: null };
const bump = (el, cls = 'up') => {
  el.classList.remove('up', 'down');
  void el.offsetWidth;
  el.classList.add(cls);
};
let mapT = 0;
function hud(dt) {
  const tot = colonyOf(s);
  if (s.free !== shown.free || tot !== shown.tot) {
    if (tot < shown.tot) bump($('antChip'), 'down');
    else if (tot > shown.tot && shown.tot >= 0) bump($('antChip'));
    shown.free = s.free;
    shown.tot = tot;
    $('antN').textContent = s.free;
    $('antTot').textContent = '/' + tot;
  }
  if (s.grain !== shown.grain) {
    if (shown.grain >= 0 && s.grain > shown.grain) bump($('grainChip'));
    shown.grain = s.grain;
    $('grainN').textContent = s.grain;
    const can = UPGRADES.some((u) => u.costs[s.up[u.id] || 0] != null && u.costs[s.up[u.id] || 0] <= s.grain);
    $('shopDot').hidden = !can;
  }
  if (s.zone !== shown.zone) {
    shown.zone = s.zone;
    $('zoneN').textContent = ZONES[s.zone].name;
  }
  const night = nightK(s.t) > 0.5;
  if (night !== shown.night) {
    shown.night = night;
    $('sunIc').toggleAttribute('hidden', night);
    $('moonIc').toggleAttribute('hidden', !night);
  }
  $('regroupBtn').classList.toggle('cool', s.regroupT > 0);
  // the fight counter
  const B = s.battle;
  $('vs').hidden = !B;
  if (B) {
    const nb = B.kind === 'nest' ? NESTS.find((n) => n.id === B.nest) : null;
    $('vsB').textContent = s.free;
    $('vsR').textContent = Math.max(0, Math.round(B.red));
    $('vsName').textContent = nb ? nb.name : '红蚁偷袭队';
  }
  if ((mapT -= dt) <= 0) {
    mapT = 0.1;
    drawMini($('minimap'), s, view.yaw);
  }
}

// labels over things: x/N on food, crossing needs, warning "!", nest names, raids, the way home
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
  el.style.display = p.behind || p.y < 96 ? 'none' : '';
  el._live = true;
}
function edgeLabel(key, x, y, z, html, cls) {
  const p = view.project(x, y, z);
  const W = game.clientWidth,
    H = game.clientHeight;
  if (!(p.behind || p.x < 0 || p.x > W || p.y < 60 || p.y > H)) return false;
  const cx = W / 2,
    cy = H / 2;
  let dx = p.x - cx,
    dy = p.y - cy;
  if (p.behind) (dx = -dx), (dy = -dy);
  const k = Math.min((W / 2 - 70) / Math.abs(dx || 1), (H / 2 - 160) / Math.abs(dy || 1));
  let el = labelEls.get(key);
  if (!el) {
    el = document.createElement('div');
    $('labels').appendChild(el);
    labelEls.set(key, el);
  }
  el.className = 'lab ' + (cls || '');
  const ang = Math.atan2(dy, dx);
  const h = `<span style="display:inline-block;transform:rotate(${ang}rad)">➜</span> ${html}`;
  if (el._h !== h) el.innerHTML = el._h = h;
  el.style.left = cx + dx * k + 'px';
  el.style.top = cy + dy * k + 20 + 'px';
  el.style.display = '';
  el._live = true;
  return true;
}
function labels() {
  for (const el of labelEls.values()) el._live = false;
  if (mode === 'play') {
    const L = s.lead;
    if (s.near) {
      const F = FOOD[s.near.kind];
      label('near', s.near.x, F.s + 2, s.near.z, `<b>${s.near.have}</b>/${s.near.need}`, '');
    }
    if (s.gateNear) {
      const g = GATES.find((o) => o.id === s.gateNear.id);
      label('gate', g.x, 4, g.z1 + 2, `${g.name} 需要 <b>${s.gateNear.have}</b>/${g.need}`, 'gate');
    }
    for (const g of GATES)
      if (!s.open[g.id] && !s.build && Math.abs(L.z - g.z1) < 70 && (!s.gateNear || s.gateNear.id !== g.id)) label('g' + g.id, g.x, 4, g.z1 + 1, `${g.name} ${g.need}只`, 'gate');
    for (const h of [s.bird, s.foot]) if (h.state === 'warn') label(h === s.bird ? 'wb' : 'wf', h.x, 3, h.z, '!', 'warn');
    for (const n of s.nests)
      if (n.id !== 'home' && Math.hypot(n.x - L.x, n.z - L.z) < 90 && !(s.battle && s.battle.nest === n.id))
        label('n' + n.id, n.x, n.mound + 9, n.z, n.owned ? `⚑ ${n.name.replace(/红蚁\S*/, '前哨')}` : `${n.name} <b>${Math.round(n.g)}</b>`, 'nestlab' + (n.owned ? ' mine' : ''));
    // raids coming: an arrow at the screen edge (or a tag over them)
    s.raids.forEach((g, i) => {
      if (s.battle && s.battle.raid === g) return;
      if (!edgeLabel('raid' + i, g.x, 2, g.z, `红蚁偷袭 ${g.n}`, 'raid')) label('raid' + i, g.x, 4, g.z, `偷袭 ${g.n}`, 'raid');
    });
    // the way to the nearest nest you own when you carry something
    if (s.squads.length) {
      const n = nearestOwned(s, L.x, L.z);
      edgeLabel('home', n.x, 4, n.z, n.id === 'home' ? '蚁丘' : '前哨');
    }
  }
  for (const el of labelEls.values()) if (!el._live) el.style.display = 'none';
}
// hints: one at a time, short
const hintQ = [];
let hintT = 0;
function hint(text, t = 1.8) {
  if (hintQ.some((h) => h.text === text) || $('hint').textContent === text && hintT > 0) return;
  hintQ.push({ text, t });
}
const once = (k, text, t = 2) => {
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
function pop(text, x, y, z, cls = '') {
  const p = view.project(x, y, z);
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.innerHTML = text;
  el.style.left = Math.max(70, Math.min(game.clientWidth - 70, p.x)) + 'px';
  el.style.top = Math.max(90, p.y) + 'px';
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), cls === 'huge' ? 1650 : 950);
}
let toastT = 0;
function toast(img, title, text) {
  const el = $('toast');
  el.querySelector('.pic').innerHTML = img ? `<img src="${img}" alt="">` : '';
  el.querySelector('b').textContent = title;
  el.querySelector('small').textContent = text;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  toastT = 2.4;
}
let revealT = 0;
function reveal(title, sub, col = '#5cc94a') {
  const el = $('reveal');
  el.style.setProperty('--lc', col);
  el.querySelector('strong').textContent = title;
  el.querySelector('small').textContent = sub;
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  revealT = 1.9;
  $('flash').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => $('flash').classList.remove('on')));
}

// ── events ────────────────────────────────────────────
let diveT = 0,
  clashT = 0;
function events() {
  for (const e of s.ev) {
    view.fx(e, s);
    switch (e.k) {
      case 'lift':
        audio.fx('lift', e);
        pop('嘿咻!', e.x, FOOD[e.kind].s + 1.5, e.z, 'ant');
        if (save.tut < 1) {
          save.tut = 1;
          hint('送回蚁丘!', 2.2);
        }
        break;
      case 'deliver': {
        audio.fx('deliver', { kinds: e.kinds.length, mult: e.mult });
        pop(`${GRAIN}+${e.got} 粮`, e.x, 9, e.z, 'big');
        if (e.mult > 1) setTimeout(() => pop(e.mult >= 2 ? `大丰收！×${e.mult}` : `×${e.mult}`, e.x, 13, e.z, e.mult >= 2 ? 'huge' : 'big'), 350);
        if (e.hatch) {
          setTimeout(() => pop(`+${e.hatch} 只新蚂蚁`, e.x + 4, 6, e.z, 'ant'), 900);
          for (let i = 0; i < Math.min(12, e.hatch); i++) setTimeout(() => audio.fx('hatch'), 900 + i * 70);
        } else if (colonyOf(s) >= s.cap) once('cap', '育婴室满了 去升级', 2.4);
        if (e.nest !== 'home') once('outpost', '前哨也能收粮孵蚁', 2.2);
        for (const k of e.kinds)
          if (!save.foods.includes(k)) {
            save.foods.push(k);
            toast(thumbs['food:' + k], '新食物', FOOD[k].name);
            $('albumDot').hidden = $('moreBtn').querySelector('i').hidden = false;
          }
        break;
      }
      case 'chamber':
        audio.fx('chamber');
        diveT = 2.8;
        view.showNest(true, e.i);
        reveal(CHAMBERS[e.i].name, '蚁巢长大了', '#e08a46');
        break;
      case 'warn':
        audio.fx('warn');
        if (e.what === 'bird' || e.what === 'bee') {
          audio.fx('bird');
          once('bird', '红圈里 快躲开!', 2);
        } else once(e.what, e.what === 'beetle' ? '屎壳郎推球来了!' : '大脚要踩下来!', 2);
        break;
      case 'knock':
        if (e.cause === 'foot' || e.cause === 'beetle') audio.fx('stomp');
        else if (e.cause === 'water') audio.fx('splash');
        else if (e.cause === 'web') {
          audio.fx('web');
          once('web', '绕开蜘蛛网', 1.8);
        }
        if (e.n > 0) {
          pop(`-${e.n}`, e.x, 3, e.z, 'sad');
          if (e.n >= 5) once('dizzy', '晕倒的会自己回来', 2.2);
        }
        break;
      case 'snatch':
        pop('被叼走了!', e.x, 3, e.z, 'sad');
        break;
      case 'drop':
        pop('掉了!', e.x, 3, e.z, 'sad');
        break;
      case 'build':
        audio.fx('build');
        hint(e.parked ? '先放下 一起搭!' : '搭起来!', 2.5);
        break;
      case 'built': {
        audio.fx('built');
        const g = GATES.find((o) => o.id === e.id);
        const zi = GATES.indexOf(g) + 1;
        reveal(g.name + '搭好了!', '去 ' + ZONES[zi].name, '#4a9be0');
        commit();
        break;
      }
      case 'battle': {
        audio.fx('rivals');
        const nb = NESTS.find((n) => n.id === e.nest);
        reveal('开战!', nb ? nb.name : '红蚁偷袭队', '#ef4c44');
        once('battle', '人多就能赢 打不过就撤', 2.4);
        break;
      }
      case 'clash':
        if ((clashT -= 1) <= 0) {
          clashT = 3;
          audio.fx('clash');
          for (let i = 0; i < Math.min(2, e.kr); i++) pop('×', e.x + (Math.random() - 0.5) * 12, 3, e.z + (Math.random() - 0.5) * 12, 'teal');
          if (e.ko) pop('×', e.x + (Math.random() - 0.5) * 12, 3, e.z + (Math.random() - 0.5) * 12, 'sad');
          bump($('vs'), 'hit');
        }
        break;
      case 'capture': {
        audio.fx('built');
        audio.fx('chamber');
        const nb = NESTS.find((n) => n.id === e.nest);
        reveal(e.castle ? '攻下红蚁城堡!' : '占领!', `${nb.name} 变成你的前哨  +${e.bonus} 粮`, '#1d1f24');
        pop(`${GRAIN}+${e.bonus}`, e.x, 12, e.z, 'big');
        commit();
        break;
      }
      case 'defeat':
        audio.fx('nope');
        reveal('打输了…', '撤退 晕倒的会走回家', '#8a5a3a');
        break;
      case 'rescue':
        view.snap(s);
        reveal('回窝重新出发', e.nest + '补了 1 只工蚁，交粮重建队伍', '#5cc94a');
        commit();
        break;
      case 'retreat':
        hint('撤退了', 1.4);
        break;
      case 'raid':
        audio.fx('warn');
        hint(`红蚁来偷袭 ${e.n} 只!`, 2.2);
        break;
      case 'raided':
        pop(`-${e.took} 粮`, e.x, 5, e.z, 'sad');
        hint('粮被偷了!', 1.8);
        break;
      case 'raidWon':
        audio.fx('scare');
        pop(`打退了! ${GRAIN}+${e.bonus}`, e.x, 5, e.z, 'big');
        break;
      case 'regroup':
        audio.fx('regroup');
        if (e.n) pop(`集合 +${e.n}`, s.lead.x, 4, s.lead.z, 'ant');
        break;
      case 'meet': {
        const c = CRITTERS.find((o) => o.id === e.id);
        if (c && !save.critters.includes(e.id)) {
          save.critters.push(e.id);
          toast(thumbs['critter:' + e.id], '遇见了', c.name);
          $('albumDot').hidden = $('moreBtn').querySelector('i').hidden = false;
        }
        break;
      }
      case 'zone': {
        save.zonesSeen = save.zonesSeen || [0];
        if (!save.zonesSeen.includes(e.i)) {
          save.zonesSeen.push(e.i);
          reveal(ZONES[e.i].name, '新地方!', '#5cc94a');
        }
        break;
      }
      case 'dusk':
        audio.fx('sunset');
        hint('天黑了 萤火虫出来了', 2);
        once('night', '夜里有发光的食物', 2.2);
        break;
      case 'dawn':
        hint('天亮了', 1.4);
        break;
    }
  }
  s.ev.length = 0;
}

// ── flow: one continuous world ────────────────────────
function introStats() {
  const n = chambersAt(save.stored);
  const own = (save.owned || ['home']).length - 1;
  $('introStats').textContent = save.played > 30 ? `蚂蚁 ${save.colony} · 前哨 ${own}/${NESTS.length - 1} · 蚁巢 ${n}/${CHAMBERS.length}` : save.migrated ? `从上个版本带来 ${save.colony} 只蚂蚁` : '';
  $('start').textContent = save.played > 30 ? '继续' : '出发';
}
function begin() {
  if (started) return;
  s = create(save);
  started = true;
  view.snap(s);
  $('playSide').appendChild($('side'));
  setMenu(false);
  audio.unlock();
  audio.play(true);
  mode = 'play';
  game.classList.add('playing');
  for (const id of ['intro', 'shop']) $(id).hidden = true;
  $('hud').hidden = false;
  $('regroupBtn').hidden = false;
  $('playSide').hidden = false;
  shown = { free: -1, tot: -1, grain: -1, zone: -1, night: null };
  hintQ.length = 0;
  hintT = 0;
  $('hint').hidden = true;
  if (save.tut < 1) hint('拖动 带队去找吃的', 3);
}
function openShop() {
  audio.unlock();
  audio.fx('click');
  mode = 'shop';
  $('shop').hidden = false;
  drawShop();
}
const UP_ICON = {
  cap: '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="20" rx="12" ry="8" fill="#c99458"/><ellipse cx="16" cy="19" rx="4" ry="2.4" fill="#3a2418"/><circle cx="10" cy="12" r="3" fill="#fffaf0"/><circle cx="17" cy="10" r="3" fill="#fffaf0"/><circle cx="23" cy="13" r="3" fill="#fffaf0"/></svg>',
  speed: '<svg viewBox="0 0 32 32"><path d="M6 20c4-1 6-6 10-6h6c3 0 5 2 5 5v3H6z" fill="#4a9be0"/><rect x="5" y="22" width="23" height="4" rx="2" fill="#fff" stroke="#4a9be0"/><path d="M2 12h7M4 16h5" stroke="#ffb02e" stroke-width="2.4" stroke-linecap="round"/></svg>',
  strength: '<svg viewBox="0 0 32 32"><rect x="6" y="14" width="20" height="4" rx="2" fill="#5b6470"/><rect x="3" y="9" width="5" height="14" rx="2" fill="#ff4d5e"/><rect x="24" y="9" width="5" height="14" rx="2" fill="#ff4d5e"/></svg>',
  dodge: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="none" stroke="#ff4d4d" stroke-width="3" stroke-dasharray="5 4"/><path d="M13 12l8 4-8 4z" fill="#5cc94a"/></svg>',
  scout: '<svg viewBox="0 0 32 32"><circle cx="13" cy="13" r="8" fill="#bfe9ff" stroke="#4a5560" stroke-width="3"/><path d="M19 19l8 8" stroke="#4a5560" stroke-width="4" stroke-linecap="round"/></svg>',
};
UP_ICON.soldier = '<svg viewBox="0 0 32 32"><path d="M16 3l10 4v8c0 7-5 12-10 14C11 27 6 22 6 15V7z" fill="#1d1f24" stroke="#ffd23f" stroke-width="2"/><path d="M11 15l4 4 7-8" stroke="#ffd23f" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
function drawShop() {
  $('shopGrain').innerHTML = `${GRAIN} ${s.grain}`;
  $('shopList').innerHTML = UPGRADES.map((u) => {
    const L = s.up[u.id] || 0;
    const c = u.costs[L];
    const lv = u.costs.map((_, i) => `<i class="${i < L ? 'on' : ''}"></i>`).join('');
    const btn = c == null ? '<button disabled>满级</button>' : `<button data-up="${u.id}" ${s.grain < c ? 'disabled' : ''}>${c}</button>`;
    return `<div class="upg"><span class="ico">${UP_ICON[u.id]}</span><span><b>${u.name}</b><small>${u.info(L)}</small><span class="lv">${lv}</span></span>${btn}</div>`;
  }).join('');
}
$('shopList').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-up]');
  if (!b) return;
  if (buyLive(s, b.dataset.up)) {
    audio.fx('buy');
    commit();
  } else audio.fx('nope');
  drawShop();
});
$('start').addEventListener('click', begin);
$('shopOpen').addEventListener('click', openShop);
$('shopClose').addEventListener('click', () => {
  audio.fx('click');
  $('shop').hidden = true;
  mode = 'play';
});
$('nestOpen').addEventListener('click', () => {
  audio.unlock();
  audio.fx('click');
  mode = 'nest';
  $('nestBack').hidden = false;
  for (const id of ['hud', 'regroupBtn', 'playSide']) $(id).hidden = true;
  view.showNest(true, -1, true);
});
$('nestBack').addEventListener('click', () => {
  $('nestBack').hidden = true;
  for (const id of ['hud', 'regroupBtn', 'playSide']) $(id).hidden = false;
  view.showNest(false);
  mode = 'play';
});
$('minimap').addEventListener('click', () => {
  audio.fx('click');
  mode = 'map';
  $('bigmap').hidden = false;
  drawBig($('bigmapC'), s);
});
$('bigmapClose').addEventListener('click', () => {
  $('bigmap').hidden = true;
  mode = 'play';
});

// ── album ─────────────────────────────────────────────
let tab = 'foods';
function drawAlbum() {
  $('cFoods').textContent = `${save.foods.length}/${FOODS.length}`;
  $('cCrit').textContent = `${save.critters.length}/${CRITTERS.length}`;
  const n = chambersAt(started ? s.stored : save.stored);
  $('cNest').textContent = `${n}/${CHAMBERS.length}`;
  document.querySelectorAll('#albumTabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  let html = '';
  if (tab === 'foods') html = FOODS.map((f) => `<figure class="${save.foods.includes(f.id) ? '' : 'no'}"><img src="${thumbs['food:' + f.id]}" alt=""><figcaption>${save.foods.includes(f.id) ? f.name : '？？？'}</figcaption><b>${f.need} 只</b></figure>`).join('');
  else if (tab === 'critters') html = CRITTERS.map((c) => `<figure class="${save.critters.includes(c.id) ? '' : 'no'}"><img src="${thumbs['critter:' + c.id]}" alt=""><figcaption>${save.critters.includes(c.id) ? c.name : '？？？'}</figcaption></figure>`).join('');
  else html = CHAMBERS.map((c, i) => `<figure class="${i < n ? '' : 'no'}"><div class="chamber">${i < n ? c.name : c.at + ' 粮'}</div><figcaption>${i < n ? c.name : '？？？'}</figcaption></figure>`).join('');
  $('albumPage').innerHTML = html;
}
$('albumTabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  tab = b.dataset.tab;
  audio.fx('click');
  drawAlbum();
});
$('albumBtn').addEventListener('click', () => {
  audio.unlock();
  audio.fx('click');
  if (started) {
    if (mode !== 'play') return;
    setMenu(false);
    mode = 'album';
    clearInput();
  }
  $('album').hidden = false;
  $('albumDot').hidden = $('moreBtn').querySelector('i').hidden = true;
  drawAlbum();
});
$('albumClose').addEventListener('click', () => {
  $('album').hidden = true;
  if (started) mode = 'play';
});
function setMenu(open) {
  $('side').hidden = !open;
  $('moreBtn').setAttribute('aria-expanded', String(open));
}
$('moreBtn').addEventListener('click', () => setMenu($('side').hidden));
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

// ── loop ──────────────────────────────────────────────
let frames = 0,
  fpsT = 0,
  quality = 1,
  last = performance.now(),
  paused = false,
  patT = 0,
  saveT = 5;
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
    if (fps < 40 && quality > 0.6) view.setQuality((quality = Math.max(0.6, quality - 0.2)));
    frames = fpsT = 0;
  }
}
function advance(dt, inp = null) {
  if (mode === 'play') {
    if (diveT > 0) {
      if ((diveT -= dt) <= 0) view.showNest(false);
    } else {
      step(s, dt, inp || input());
      if ((patT -= dt) < 0) {
        patT = 0.07;
        audio.patter(s.free, Math.hypot(s.lead.vx, s.lead.vz) > 1);
      }
    }
    events();
    audio.tick();
    hud(dt);
    if ((saveT -= dt) <= 0) {
      saveT = 5;
      commit();
    }
  } else if (mode === 'intro') {
    // the line marches in a slow circle round the nest
    const a = performance.now() / 3000;
    moveLead(s, dt, { x: Math.cos(a), z: Math.sin(a) * 0.6 - 0.15 });
  }
  if (mode === 'map' && (mapBigT -= dt) <= 0) {
    mapBigT = 0.3;
    drawBig($('bigmapC'), s);
  }
  view.update(s, dt, {});
  view.render();
  labels();
  showHints(dt);
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (revealT > 0 && (revealT -= dt) <= 0) $('reveal').hidden = true;
}
let mapBigT = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden && started) { clearInput(); commit(); }
});
addEventListener('pagehide', () => { if (started) commit(); });
requestAnimationFrame(frame);

if (DEV)
  window.__g = {
    get state() {
      return s;
    },
    get save() {
      return save;
    },
    view,
    go: begin,
    pause(on = true) {
      paused = on;
    },
    tick(sec, inp = null) {
      for (let i = 0; i < Math.ceil(sec * 30); i++) advance(1 / 30, inp ? { x: 0, z: 0, ...inp } : null);
    },
    put(x, z) {
      s.lead.x = x;
      s.lead.z = z;
      for (let i = 0; i < s.trail.length; i++) s.trail[i] = [x, z + i * 0.5];
      view.snap(s);
    },
    shop: openShop,
    reset() {
      noSave = true;
      localStorage.removeItem(KEY);
      location.reload();
    },
  };
