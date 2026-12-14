// SkyLeague — input, HUD, flow (lineup → countdown → race → finish → podium), save.
import { createRace, step, NAMES, COLORS, TIERS, MAPS, TOP, MAX, DASH_CD, H, floorS, floorEnd, rankOf, order, costAhead } from './rules.mjs';
import { createView } from './view.mjs';
import { createAudio } from './audio.mjs';

const $ = (id) => document.getElementById(id);
const KEY = 'skyleague-v1';
// save v2: per-map stars for 4 tiers; v1 saves (6 tiers, one map) are migrated
const blankStars = () => Object.fromEntries(MAPS.map((m) => [m.id, [0, 0, 0, 0]]));
let save = { v: 2, coached: false, muted: false, hero: 0, map: 'sky', tier: 1, tierUnlocked: 1, mapsUnlocked: 1, stars: blankStars() };
try {
  const o = JSON.parse(localStorage.getItem(KEY));
  if (o && typeof o === 'object') save = migrate(o);
} catch {}
function migrate(o) {
  const out = { ...save, stars: blankStars() };
  const T6 = [1, 2, 3, 3, 4, 4]; // 新秀 进阶 精英 大师 传奇 巅峰 → 新秀 进阶 大师 巅峰
  if (typeof o.muted === 'boolean') out.muted = o.muted;
  if (Number.isInteger(o.hero) && o.hero >= 0 && o.hero < 8) out.hero = o.hero;
  if (o.v === 2) {
    out.map = MAPS.some((m) => m.id === o.map) ? o.map : 'sky';
    out.tier = Math.min(4, Math.max(1, o.tier | 0 || 1));
    out.tierUnlocked = Math.min(4, Math.max(1, o.tierUnlocked | 0 || 1));
    out.mapsUnlocked = Math.min(MAPS.length, Math.max(1, o.mapsUnlocked | 0 || 1));
    for (const m of MAPS) if (o.stars && Array.isArray(o.stars[m.id])) out.stars[m.id] = [0, 1, 2, 3].map((j) => Math.min(3, Math.max(0, o.stars[m.id][j] | 0)));
  } else {
    const t = Math.min(6, Math.max(1, o.tier | 0 || 1)),
      u = Math.min(6, Math.max(1, o.unlocked | 0 || 1));
    out.tier = T6[t - 1];
    out.tierUnlocked = T6[u - 1];
    if (Array.isArray(o.stars)) o.stars.forEach((st, j) => j < 6 && (out.stars.sky[T6[j] - 1] = Math.max(out.stars.sky[T6[j] - 1], Math.min(3, st | 0))));
    if (out.stars.sky.some((x) => x > 0)) out.mapsUnlocked = 2;
  }
  out.coached = o.coached === true || Object.values(out.stars).some(row => row.some(Boolean));
  // A preview of a locked course is not a playable selection on the next launch.
  if (MAPS.findIndex(m => m.id === out.map) >= out.mapsUnlocked) out.map = MAPS[out.mapsUnlocked - 1].id;
  out.tier = Math.min(out.tier, out.tierUnlocked);
  out.v = 2;
  return out;
}
const mapIdx = () => Math.max(0, MAPS.findIndex((m) => m.id === save.map));
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {}
};
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const audio = createAudio(save.muted);
let view;
try {
  view = createView($('world'));
} catch (e) {
  $('error').hidden = false;
  $('error').textContent = '画面加载失败，请用支持 WebGL 的浏览器打开。';
  throw e;
}
let r = null,
  mode = 'lineup',
  countT = 0,
  finishT = 0,
  slowT = 0,
  slowK = 1,
  resultT = -1,
  intro = 0,
  lastRank = 0,
  lastFloor = -1,
  stealT = 0,
  last = performance.now();
let summary, dashes, steals, lesson, shownFor;
function clearCoach() {
  $('coach').hidden = true;
  $('dashBtn').classList.remove('teach');
}
function coach(dt) {
  if (save.coached) return;
  const me = r.players[r.me];
  if ($('coach').hidden) {
    const ready = lesson === 0 ? r.time > 0.5 :
      lesson === 1 ? me.n > 0 || r.time > 5 :
      me.st >= 0 || me.s > floorEnd(me.f) - 7 || r.time > 11;
    if (!ready) return;
    $('coach').textContent = ['拖动捡同色砖，灰砖也能捡', '点右下角冲撞，撞散对手的砖', '抢别人的梯子，两级只用一块砖'][lesson];
    $('coach').hidden = false;
    $('dashBtn').classList.toggle('teach', lesson === 1);
    shownFor = 0;
  }
  shownFor += dt;
  if (shownFor >= 2.15) {
    clearCoach();
    if (++lesson === 3) {
      save.coached = true;
      persist();
    }
  }
}
function newRace() {
  summary = null;
  dashes = steals = lesson = shownFor = 0;
  dashQ = false;
  clearCoach();
  r = createRace({ seed: (Math.random() * 1e9) | 0, tier: save.tier, hero: save.hero, map: save.map });
  view.setMap(save.map);
  view.clearPodium();
  view.setPick(save.hero);
}
// ── input ──
const keys = new Set();
let stick = null,
  dashQ = false;
newRace();
const stickEl = $('stick'),
  nub = stickEl.querySelector('b'),
  world = $('world');
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) dashQ = true;
  }
  if (mode === 'lineup') {
    if (e.code === 'ArrowLeft') pickHero(-1);
    if (e.code === 'ArrowRight') pickHero(1);
    if (e.code === 'Enter') begin();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  keys.clear();
  stick = null;
  stickEl.hidden = true;
});
world.addEventListener('pointerdown', (e) => {
  if (mode !== 'race' && mode !== 'count') return;
  audio.unlock();
  if (stick) return;
  const rc = world.getBoundingClientRect();
  const x = e.clientX - rc.left,
    y = e.clientY - rc.top;
  stick = { id: e.pointerId, x0: x, y0: y, x: 0, y: 0 };
  stickEl.hidden = false;
  stickEl.style.left = x + 'px';
  stickEl.style.top = y + 'px';
  nub.style.transform = '';
  world.setPointerCapture?.(e.pointerId);
});
world.addEventListener('pointermove', (e) => {
  if (!stick || e.pointerId !== stick.id) return;
  const rc = world.getBoundingClientRect();
  let dx = e.clientX - rc.left - stick.x0,
    dy = e.clientY - rc.top - stick.y0;
  const max = 46,
    d = Math.hypot(dx, dy);
  if (d > max) {
    stick.x0 += (dx * (d - max)) / d;
    stick.y0 += (dy * (d - max)) / d;
    stickEl.style.left = stick.x0 + 'px';
    stickEl.style.top = stick.y0 + 'px';
    dx = e.clientX - rc.left - stick.x0;
    dy = e.clientY - rc.top - stick.y0;
  }
  stick.x = dx / max;
  stick.y = dy / max;
  nub.style.transform = `translate(${dx}px,${dy}px)`;
});
const endPointer = (e) => {
  if (stick && e.pointerId === stick.id) {
    stick = null;
    stickEl.hidden = true;
  }
};
world.addEventListener('pointerup', endPointer);
world.addEventListener('pointercancel', endPointer);
{
  const b = $('dashBtn');
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    dashQ = true;
    b.classList.add('down');
  });
  const off = () => b.classList.remove('down');
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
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
  const d = dashQ;
  dashQ = false;
  return { x: sx, y: -sy, dash: d };
}

// ── pops ──
const popsEl = $('pops');
let lastPop = { t: 0, x: 0, y: 0, n: 0 };
function pop(text, x, y, cls = '') {
  const now = performance.now();
  if (now - lastPop.t < 500 && Math.abs(lastPop.x - x) < 160 && Math.abs(lastPop.y - y) < 60) {
    lastPop.n++;
    y = lastPop.y - 48 * lastPop.n;
  } else lastPop = { t: now, x, y, n: 0 };
  lastPop.t = now;
  const el = document.createElement('div');
  el.className = 'pop ' + cls;
  el.textContent = text;
  el.style.left = Math.max(70, Math.min(popsEl.clientWidth - 70, x)) + 'px';
  el.style.top = Math.max(110, y) + 'px';
  popsEl.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}
function popAt(p, text, cls, dy = 4.2) {
  const c = view.cast[p.i].root.position;
  const s = view.project(c.x, c.y + dy, c.z);
  if (!s.behind) pop(text, s.x, s.y, cls);
}
function slow(k, t) {
  slowK = k;
  slowT = t;
}
function flash() {
  $('flash').classList.add('on');
  setTimeout(() => $('flash').classList.remove('on'), 60);
}
const tagEl = $('stackTag');
// per-lane brick cost badges at the foot of each stair lane
const laneTagWrap = $('laneTags');
const laneTagEls = Array.from({ length: 8 }, () => {
  const el = document.createElement('div');
  el.className = 'laneTag';
  el.hidden = true;
  el.innerHTML = '<i></i><b></b>';
  laneTagWrap.appendChild(el);
  return el;
});
let enoughFloor = -1;
const tagXY = { x: -999, y: -999 };
function emit(e, p, o) {
  view.event(e, p, o, r);
  const me = r.players[r.me];
  const near = Math.hypot(p.x - me.x, p.s - me.s) < 14;
  if (p.me && e === 'dash') dashes++;
  if (p.me && e === 'paint' && o.prev >= 0 && o.prev < 8) steals++;
  if (e === 'get' && p.me) {
    audio.fx('get', { n: p.n });
    tagEl.classList.remove('bump');
    void tagEl.offsetWidth;
    tagEl.classList.add('bump');
    if (p.n === MAX) popAt(p, '满了！', 'gold small', 6);
  } else if (e === 'paint' && p.me) {
    audio.fx('paint', { k: o.k });
    if (o.prev >= 0 && stealT <= 0) {
      popAt(p, '抢梯！', 'gold');
      audio.fx('steal');
      stealT = 1.5;
    }
  } else if (e === 'dash') {
    if (p.me || near) audio.fx('dash');
  } else if (e === 'bump') {
    const q = o.q;
    if (p.me) {
      popAt(q, '撞飞！', 'big gold');
      view.shake(0.55);
      slow(0.25, 0.32);
      audio.fx('bump');
      flash();
    } else if (q.me) {
      popAt(q, o.drop > 0 ? '撒了！' : '哎哟！', 'big red');
      view.shake(0.7);
      slow(0.3, 0.3);
      audio.fx('bump');
    } else if (near) {
      audio.fx('bump');
      view.shake(0.15);
      if (o.drop >= 4) popAt(q, '撞飞！', 'small');
    }
  } else if (e === 'fall') {
    if (p.me) {
      popAt(p, '哇——', 'big');
      audio.fx('fall');
    } else if (near) audio.fx('fall');
  } else if (e === 'land' && (p.me || near)) {
    audio.fx('land');
    if (p.me) view.shake(0.3);
  } else if (e === 'knock') {
    if (p.me) {
      popAt(p, o.why === 'snow' ? '雪球！' : '扫到了！', 'big red');
      view.shake(0.5);
      audio.fx('bump');
    } else if (near) audio.fx('bump');
  } else if (e === 'pad' && p.me) {
    popAt(p, '弹！', 'small');
    audio.fx('land');
  } else if (e === 'portal' && (p.me || near)) {
    if (p.me) popAt(p, '嗖！', 'small');
    audio.fx('dash');
  } else if (e === 'bounce' && p.me) {
    popAt(p, '没砖了！', 'red');
    audio.fx('bounce');
    view.shake(0.2);
  } else if (e === 'floor' && p.me) {
    if (p.f < TOP) popAt(p, r.map.floors[p.f] + '！', 'gold', 5);
    audio.fx('floor');
  } else if (e === 'finish') {
    if (p.me) {
      popAt(p, '登顶！', 'big gold', 5);
      audio.fx('win');
      slow(0.3, 1.2);
      flash();
    }
  }
}

// ── HUD ──
const floorDots = [...$('floors').children];
function hud(dt) {
  const me = r.players[r.me];
  const f = me.fall > 0 ? me.to.f : me.f;
  if (f !== lastFloor) {
    floorDots.forEach((d, j) => {
      d.classList.toggle('on', j < f);
      d.classList.toggle('cur', j === f);
    });
    lastFloor = f;
  }
  const rk = rankOf(r, me);
  if (rk !== lastRank) {
    $('rankN').textContent = rk;
    const c = $('rankChip');
    c.classList.remove('bump');
    void c.offsetWidth;
    c.classList.add('bump');
    lastRank = rk;
  }
  const b = $('dashBtn');
  const cd = me.cd / DASH_CD;
  b.style.setProperty('--cd', cd.toFixed(3));
  const cool = cd > 0.01;
  if (b.classList.contains('cool') && !cool) {
    b.classList.remove('ready');
    void b.offsetWidth;
    b.classList.add('ready');
  }
  b.classList.toggle('cool', cool);
  // stack counter on top of the tower
  if (mode === 'race' && me.fall <= 0 && !me.done) {
    const s = view.towerTop(me);
    tagEl.hidden = s.behind;
    tagXY.x = s.x;
    tagXY.y = Math.max(90, s.y);
    tagEl.style.left = s.x + 'px';
    tagEl.style.top = Math.max(90, s.y) + 'px';
    // how many bricks the next climb needs: the current lane from the next step, else the cheapest lane
    let need = -1;
    if (f < r.lanes.length && r.stairs[f]) {
      if (me.st >= 0) need = costAhead(r, me, f, me.st, me.k + 1);
      else need = Math.min(...r.lanes[f].map((_, k) => costAhead(r, me, f, k)));
    }
    const ok = need >= 0 && me.n >= need;
    tagEl.querySelector('b').textContent = need >= 0 ? me.n : me.n;
    tagEl.querySelector('u').textContent = need >= 0 ? '/' + need : '';
    tagEl.classList.toggle('full', me.n >= MAX);
    tagEl.classList.toggle('ok', ok);
    tagEl.classList.toggle('short', need >= 0 && !ok && me.st >= 0);
    tagEl.querySelector('i').style.background = `linear-gradient(#fff, ${hex(COLORS[me.i])})`;
    if (ok && me.st < 0 && enoughFloor !== f) {
      enoughFloor = f;
      popAt(me, '够了！冲！', 'gold', 6);
      audio.fx('ready');
    }
  } else {
    tagEl.hidden = true;
    tagXY.x = tagXY.y = -999;
  }
  // cost badge on every stair lane of the current floor, shown as the player nears the cliff
  const showLanes = mode === 'race' && !me.done && me.fall <= 0 && f < r.lanes.length && r.stairs[f] && me.s > floorEnd(f) - 16;
  laneTagEls.forEach((el, k) => {
    const ln = showLanes && r.lanes[f][k];
    if (!ln) {
      el.hidden = true;
      return;
    }
    const c = costAhead(r, me, f, k, me.st === k ? me.k + 1 : 0);
    const sp = view.project(ln.c, f * H + 0.4, -(floorEnd(f) - 0.2));
    // never sit on top of the tower counter
    if (sp.behind || (Math.abs(sp.x - tagXY.x) < 62 && Math.abs(sp.y - tagXY.y) < 40)) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.style.left = sp.x + 'px';
    el.style.top = sp.y + 'px';
    el.querySelector('b').textContent = c;
    el.classList.toggle('ok', me.n >= c);
    el.classList.toggle('mine', me.st === k);
  });
}

// ── start screen ──
function lineupUI() {
  $('heroName').textContent = NAMES[save.hero];
  $('heroName').style.color = hex(COLORS[save.hero]);
  const dots = $('dots');
  if (!dots.children.length)
    COLORS.forEach((c, i) => {
      const d = document.createElement('i');
      d.style.background = hex(c);
      d.addEventListener('click', () => {
        save.hero = i;
        afterPick();
      });
      dots.appendChild(d);
    });
  [...dots.children].forEach((d, i) => d.classList.toggle('on', i === save.hero));
  // map card
  const mi = mapIdx(),
    M = MAPS[mi],
    locked = mi + 1 > save.mapsUnlocked;
  const card = $('mapCard');
  card.className = 'map-' + M.id + (locked ? ' locked' : '');
  card.querySelector('b').textContent = M.name;
  card.querySelector('small').textContent = locked ? '前一张图拿前三解锁' : (save.stars[M.id] || []).reduce((a, x) => a + x, 0) + ' / 12 ★';
  $('mapDots').innerHTML = MAPS.map((m, j) => `<i class="${j === mi ? 'on' : ''}${j + 1 > save.mapsUnlocked ? ' lk' : ''}"></i>`).join('');
  $('start').disabled = locked;
  const tiers = $('tiers');
  tiers.innerHTML = '';
  TIERS.forEach((name, j) => {
    const b = document.createElement('button');
    const st = (save.stars[M.id] || [])[j] || 0;
    b.innerHTML = `${name}<small>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</small>`;
    b.disabled = j + 1 > save.tierUnlocked;
    b.classList.toggle('on', j + 1 === save.tier);
    b.addEventListener('click', () => {
      save.tier = j + 1;
      audio.unlock();
      audio.fx('tap');
      persist();
      lineupUI();
    });
    tiers.appendChild(b);
  });
}
function afterPick() {
  audio.unlock();
  audio.fx('tap');
  persist();
  newRace();
  lineupUI();
}
function pickHero(d) {
  save.hero = (save.hero + d + 8) % 8;
  afterPick();
}
function pickMap(d) {
  save.map = MAPS[(mapIdx() + d + MAPS.length) % MAPS.length].id;
  afterPick();
}
$('mapPrev').addEventListener('click', () => pickMap(-1));
$('mapNext').addEventListener('click', () => pickMap(1));
$('prev').addEventListener('click', () => pickHero(-1));
$('next').addEventListener('click', () => pickHero(1));
function begin() {
  if (mode !== 'lineup' || mapIdx() + 1 > save.mapsUnlocked) return;
  audio.unlock();
  audio.play(true);
  newRace();
  mode = 'count';
  countT = 2.0;
  intro = 1;
  $('intro').hidden = true;
  $('hud').hidden = false;
  $('dashBtn').hidden = false;
  $('home').hidden = false;
  lastRank = lastFloor = -1;
  enoughFloor = -1;
}
$('start').addEventListener('click', begin);
function toLineup() {
  mode = 'lineup';
  $('skip').hidden = true;
  $('result').hidden = true;
  $('hud').hidden = true;
  $('dashBtn').hidden = true;
  $('home').hidden = true;
  $('count').hidden = true;
  $('intro').hidden = false;
  tagEl.hidden = true;
  stick = null;
  stickEl.hidden = true;
  newRace();
  lineupUI();
}
$('home').addEventListener('click', () => {
  audio.fx('tap');
  toLineup();
});
// Freeze the race outcome before the camera flyover, including early returns.
function commitResult() {
  if (summary) return;
  const place = r.result.place;
  const stars = place === 1 ? 3 : place === 2 ? 2 : place === 3 ? 1 : 0;
  const ms = save.stars[save.map] || (save.stars[save.map] = [0, 0, 0, 0]);
  ms[save.tier - 1] = Math.max(ms[save.tier - 1] || 0, stars);
  if (place === 1) save.tierUnlocked = Math.max(save.tierUnlocked, Math.min(4, save.tier + 1));
  const mi = mapIdx();
  const newMap = place <= 3 && mi + 1 === save.mapsUnlocked && mi + 1 < MAPS.length;
  if (newMap) save.mapsUnlocked = mi + 2;
  summary = { place, stars, newMap, mi, dashes, steals, seconds: r.result.time.toFixed(1) };
  save.coached = true;
  persist();
}
function showResult() {
  const { place, stars, newMap, mi, dashes, steals, seconds } = summary;
  $('speedStat').textContent = seconds + ' 秒';
  $('dashStat').textContent = dashes + ' 次';
  $('stealStat').textContent = steals + ' 级';
  $('skip').hidden = true;
  const nm = $('newMap');
  nm.hidden = !newMap;
  if (newMap) {
    nm.querySelector('b').textContent = MAPS[mi + 1].name;
    nm.className = 'map-' + MAPS[mi + 1].id;
    setTimeout(() => audio.fx('floor'), 500);
  }
  $('nextMap').hidden = !newMap;
  $('placeN').textContent = place;
  $('placeS').textContent = place === 1 ? '冠军！' : '名';
  [...$('resStars').children].forEach((s, j) => s.classList.toggle('on', j < stars));
  $('nextTier').hidden = newMap || !(place === 1 && save.tier < 4);
  $('result').hidden = false;
  $('dashBtn').hidden = true;
  $('hud').hidden = true;

}
function enterPodium() {
  mode = 'podium';
  const ids = r.result.podium;
  view.setPodium(ids.concat(order(r).map(p => p.i).filter(i => !ids.includes(i))));
  view.confetti(0, TOP * H + 2, -(floorS(TOP) + 10), 140);
  resultT = 1.55;
}
$('skip').addEventListener('click', () => {
  if (mode === 'finish') enterPodium();
  if (mode === 'podium') {
    resultT = -1;
    showResult();
  }
});
$('again').addEventListener('click', () => {
  audio.fx('tap');
  $('result').hidden = true;
  mode = 'lineup';
  begin();
});
$('nextTier').addEventListener('click', () => {
  audio.fx('tap');
  save.tier = Math.min(4, save.tier + 1);
  persist();
  $('result').hidden = true;
  mode = 'lineup';
  begin();
});

$('nextMap').addEventListener('click', () => {
  audio.fx('tap');
  save.map = MAPS[Math.min(MAPS.length - 1, mapIdx() + 1)].id;
  persist();
  $('result').hidden = true;
  mode = 'lineup';
  begin();
});

const ICON_ON = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12q4 4 0 8M24.5 8.5q8 7.5 0 15"/></svg>';
const ICON_OFF = '<svg viewBox="0 0 32 32" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13h5l7-6v18l-7-6H5z" fill="#fff"/><path d="M21 12l7 8M28 12l-7 8"/></svg>';
const muteUI = () => ($('mute').innerHTML = save.muted ? ICON_OFF : ICON_ON);
$('mute').addEventListener('click', () => {
  save.muted = !save.muted;
  audio.unlock();
  audio.setMute(save.muted);
  if (!save.muted) audio.play(mode !== 'lineup');
  persist();
  muteUI();
});
muteUI();
lineupUI();

// ── loop ──
let frames = 0,
  fpsT = 0,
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
  let sdt = dt;
  if (slowT > 0) {
    slowT -= dt;
    sdt = dt * slowK;
  }
  stealT -= dt;
  if (mode === 'count') {
    const before = Math.ceil(countT / 0.5);
    countT -= dt;
    intro = Math.max(0, countT / 2);
    const n = Math.ceil(countT / 0.5);
    if (n !== before || !$('count').textContent) {
      const el = $('count');
      el.hidden = false;
      el.textContent = n > 1 ? String(n - 1) : '冲！';
      el.classList.remove('tick');
      void el.offsetWidth;
      el.classList.add('tick');
      audio.fx(n > 1 ? 'count' : 'go');
    }
    if (countT <= 0) {
      mode = 'race';
      intro = 0;
      setTimeout(() => {
        if (mode !== 'count') $('count').hidden = true;
        $('count').textContent = '';
      }, 450);
    }
  }
  if (mode === 'race') {
    const i = inp || input();
    step(r, sdt, i, emit);
    if (r.time > 0.5 && !$('count').hidden) $('count').hidden = true;
    audio.tick();
    coach(dt);
    if (r.over) {
      commitResult();
      clearCoach();
      $('dashBtn').hidden = true;
      $('skip').hidden = false;
      mode = 'finish';
      finishT = r.players[r.me].done ? 1.5 : 0.6;
      r.coast = true;
      if (!r.players[r.me].done) audio.fx('lose');
    }
  } else if (mode === 'finish') {
    step(r, sdt, { x: 0, y: 0 }, () => {});
    audio.tick();
    if ((finishT -= dt) <= 0) enterPodium();
  } else if (mode === 'podium') {
    if (resultT > 0 && (resultT -= dt) <= 0) showResult();
    if (Math.random() < dt * 1.2) view.confetti((Math.random() - 0.5) * 8, TOP * H + 1, -(floorS(TOP) + 10), 30);
  }
  const vm = mode === 'lineup' ? 'lineup' : mode === 'podium' ? 'podium' : 'race';
  view.update(r, sdt, vm, { intro });
  view.render();
  if (mode === 'race' || mode === 'count' || mode === 'finish') hud(dt);
}
requestAnimationFrame(frame);
addEventListener('resize', () => view.resize());
