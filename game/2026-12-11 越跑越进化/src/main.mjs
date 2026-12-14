// 越跑越进化: screens, input (auto throttle, drag = steer), save, the frame loop and the ?dev API.
import { makeView, THEMES } from './view.mjs';
import { makeAudio } from './audio.mjs';
import { SUITS,TARGETS,rankOf,createRace, stepRace, freshMeta, settle, UPGRADES, ITEMS, SLOTS, buyUpgrade, buyItem, unlocked, courseStars, COURSES, courseById, TIERS, MAX_TIER, devEvolve, devCrash, pathOf } from './rules.mjs';
import { makePilot } from './pilot.mjs';
import { TIER_NAMES } from './courses.mjs';
import { PAINT, DRIVERS } from './models.mjs';
import { wrap } from './track.mjs';

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search), dev = Q.has('dev');
const KEY = dev ? 'evo-racer-dev' : 'evo-racer-v1', MUTE = 'evo-racer-mute';
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
function loadMeta() {
  const m = freshMeta();
  try { const s = JSON.parse(read(KEY) || 'null'); if (s) { Object.assign(m, s); m.up = { ...freshMeta().up, ...s.up }; m.wear = { ...freshMeta().wear, ...s.wear }; m.owned = [...new Set([...freshMeta().owned, ...(s.owned || [])])]; m.seen = s.seen || {}; } } catch { }
  return m;
}
const meta = loadMeta();
const save = () => write(KEY, JSON.stringify(meta));

// Vehicle silhouettes (HUD, title chain, garage).
const VEH = [
  '<svg viewBox="0 0 48 32"><circle cx="34" cy="22" r="8" fill="#26262e"/><circle cx="34" cy="22" r="3.5" fill="#ffd23f"/><circle cx="10" cy="25" r="5" fill="#26262e"/><circle cx="10" cy="25" r="2" fill="#fff"/><path d="M10 25L22 18 34 22M22 18l9-9M27 8h8" stroke="#ff5d4a" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="5" y="15" width="12" height="6" rx="2" fill="#ff5d4a"/><circle cx="20" cy="9" r="4.5" fill="#ffa24a"/></svg>',
  '<svg viewBox="0 0 48 32"><path d="M4 22h40l-2-5H30l-3-4h-8l-4 4H6z" fill="#3aa0ff"/><rect x="3" y="21" width="42" height="3" rx="1.5" fill="#26262e"/><circle cx="12" cy="24" r="5" fill="#26262e"/><circle cx="37" cy="24" r="5" fill="#26262e"/><circle cx="12" cy="24" r="2" fill="#dfe6ee"/><circle cx="37" cy="24" r="2" fill="#dfe6ee"/><circle cx="23" cy="10" r="4.5" fill="#ffa24a"/></svg>',
  '<svg viewBox="0 0 48 32"><rect x="5" y="12" width="38" height="11" rx="4" fill="#3fd0a0"/><path d="M14 12V5h18l4 7" stroke="#2e3140" stroke-width="2.6" fill="none"/><rect x="15" y="3" width="16" height="3" rx="1.5" fill="#fff4b8"/><circle cx="12" cy="24" r="7" fill="#26262e"/><circle cx="36" cy="24" r="7" fill="#26262e"/><circle cx="12" cy="24" r="2.6" fill="#ffcf33"/><circle cx="36" cy="24" r="2.6" fill="#ffcf33"/></svg>',
  '<svg viewBox="0 0 48 32"><path d="M2 22h44v-3l-6-3-10-3H18l-7 3-8 2z" fill="#ff4b3e"/><path d="M20 13l6-0 3 3H18z" fill="#30476a"/><rect x="2" y="9" width="8" height="3" rx="1" fill="#c92f2a"/><rect x="5" y="12" width="2" height="5" fill="#2e3140"/><rect x="20" y="17" width="20" height="2" fill="#fff"/><circle cx="12" cy="23" r="5" fill="#26262e"/><circle cx="37" cy="23" r="5" fill="#26262e"/><circle cx="12" cy="23" r="2.2" fill="#dfe6ee"/><circle cx="37" cy="23" r="2.2" fill="#dfe6ee"/></svg>',
  '<svg viewBox="0 0 48 32"><path d="M1 16l6-4v8z" fill="#ffb03a"/><path d="M3 16l4-2v4z" fill="#fff4a8"/><rect x="7" y="10" width="28" height="12" rx="6" fill="#9a5cff"/><path d="M35 10l11 6-11 6z" fill="#fff"/><path d="M42 14l4 2-4 2z" fill="#ff4b3e"/><path d="M9 10l-2-6h6l4 6z" fill="#6a38c4"/><circle cx="24" cy="10" r="4.5" fill="#ffa24a"/><circle cx="14" cy="24" r="4" fill="#26262e"/><circle cx="32" cy="24" r="4" fill="#26262e"/></svg>'
];
const ICON = {
  star: on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z" fill="#ffd23f" stroke="#b5740b" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  sound: on => on ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
  flag: '<svg viewBox="0 0 24 24"><path d="M5 3v18M5 4h11l-2 3.5 2 3.5H5" fill="#3a2a50" stroke="#3a2a50" stroke-width="2" stroke-linejoin="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6" fill="#ffcf33" stroke="#c27c08" stroke-width="1.5"/><circle cx="12" cy="12" r="2.2" fill="#c27c08"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" stroke="#ffcf33" stroke-width="3" stroke-linecap="round"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#ff7a1f"/><path d="M12 12c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#ffd23f"/></svg>',
  magnet: '<svg viewBox="0 0 24 24"><path d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0z" fill="#ff4b3e"/><rect x="5" y="4" width="4" height="3" fill="#dfe6ee"/><rect x="15" y="4" width="4" height="3" fill="#dfe6ee"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#3aa0ff"/><path d="M12 5l5 2v4c0 3-2 6-5 7z" fill="#7cf2ff"/></svg>',
  start: '<svg viewBox="0 0 24 24"><path d="M4 18l6-6 4 3 6-8" stroke="#3fd0a0" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 6h5v5" stroke="#3fd0a0" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  podium: '<svg viewBox="0 0 24 24"><rect x="2" y="12" width="6" height="9" rx="1" fill="#c9d3dd"/><rect x="9" y="6" width="6" height="15" rx="1" fill="#ffd23f"/><rect x="16" y="14" width="6" height="7" rx="1" fill="#e0995b"/></svg>'
};
const goalText = def => ['前三名', '拿第一', def.goal.label];

// Theme swatches for the course cards.
const swatch = id => {
  const t = THEMES[courseById(id).theme], g = t.ground || ['#141040', '#2a2060'];
  const deco = { town: '<rect x="62" y="10" width="16" height="14" fill="#fff3e0"/><path d="M60 11l10-7 10 7z" fill="#ff6b5a"/><circle cx="20" cy="14" r="8" fill="#6cc24a"/>', beach: '<circle cx="80" cy="10" r="6" fill="#fff4a8"/><rect x="0" y="30" width="100" height="14" fill="#36b4e6"/><path d="M20 30c0-10 4-16 6-18M26 12c-6-2-10 0-12 3M26 12c4-3 9-2 11 1" stroke="#3fbf5a" stroke-width="3" fill="none"/>', forest: '<path d="M14 30l9-22 9 22zM40 30l8-18 8 18zM66 30l9-22 9 22z" fill="#2f8a52"/><rect x="0" y="30" width="100" height="14" fill="#6e4a2c"/>', desert: '<path d="M0 30l20-16h20l14 16zM56 30l16-12h14l14 12z" fill="#c8703a"/><rect x="78" y="14" width="5" height="16" rx="2" fill="#3aa05a"/>', snow: '<path d="M0 32l26-26 26 26zM40 32l24-22 24 22z" fill="#9fb4d8"/><path d="M19 13l7-7 7 7-4-1-3 3-3-3z" fill="#fff"/>', city: '<rect x="8" y="8" width="14" height="30" fill="#3a2f6a"/><rect x="28" y="2" width="16" height="36" fill="#2a3a6a"/><rect x="52" y="12" width="14" height="26" fill="#4a2a5a"/><rect x="11" y="12" width="3" height="3" fill="#ffe36a"/><rect x="32" y="8" width="3" height="3" fill="#6af2ff"/><rect x="38" y="16" width="3" height="3" fill="#ff7ae0"/><rect x="72" y="18" width="20" height="4" rx="2" fill="#ff4fd8"/>', volcano: '<path d="M10 40l26-30h14l26 30z" fill="#4a3530"/><path d="M36 10h14l-3 6h-8z" fill="#ff5a1a"/><circle cx="44" cy="4" r="4" fill="#ff9a3a"/>', space: '<circle cx="74" cy="16" r="11" fill="#ff9d5a"/><ellipse cx="74" cy="16" rx="18" ry="4" fill="none" stroke="#ffe0a0" stroke-width="2"/><circle cx="20" cy="10" r="1.5" fill="#fff"/><circle cx="40" cy="24" r="1.2" fill="#fff"/><circle cx="12" cy="30" r="1" fill="#fff"/>' }[id] || '';
  return `<svg viewBox="0 0 100 44" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t.sky[0]}"/><stop offset="1" stop-color="${t.sky[1]}"/></linearGradient></defs><rect width="100" height="44" fill="url(#g${id})"/><rect y="32" width="100" height="12" fill="${g[0]}"/>${deco}<rect x="0" y="36" width="100" height="5" fill="${t.road}"/></svg>`;
};

function run() {
  const frame = $('frame'), canvas = $('c');
  const view = makeView(canvas);
  let muted = read(MUTE) === '1';
  const audio = makeAudio(muted);
  let mode = 'title', courseId = (meta.last && unlocked(meta, meta.last)) ? meta.last : 'town', race = null, pilots = [], seed = Date.now() % 100000;
  let keys = new Set(), resultAt = 0, lastHud = 0, hintTimer = 0, timeScale = 1, slow = 0, autoPilot = null, lastTier = -1, lastParts = -1, lastPlace = 0;
  const ai = (c, r) => pilots[c.id](c, r);

  function newRace(tutorial = false) {
    race = createRace(courseId, meta, seed++, { tutorial });
    pilots = race.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
    view.setRace(race);
    lastTier = -1; lastParts = -1;
  }
  function setMode(m) {
    mode = m; frame.className = m; view.setMode(m === 'garage' ? 'garage' : m);
    $('result').hidden = m !== 'result'; $('garage').hidden = m !== 'garage';
    if (m !== 'race') { resetInput(); $('hint').classList.remove('on'); $('stick').classList.remove('on'); $('ghost').classList.remove('on'); }
  }

  // ---------- title ----------
  $('chain').innerHTML = VEH.map((v, i) => `<span style="animation-delay:${i * 0.25}s">${v}</span>`).join('<i>›</i>');
  function showTitle() {
    newRace(); setMode('title');
    const lv=rankOf(meta);
    $('crewBtn').innerHTML=itemSwatch({slot:'driver',id:meta.wear.driver})+'<b>LV.'+(lv+1)+' '+SUITS[lv]+'  ›</b>';
    $('crewBtn').onclick=()=>{gTab='driver'; gTier=lv;openGarage()};
    $('titleCoins').textContent = meta.coins;
    $('courseGoal').textContent = '本关挑战 · ' + courseById(courseId).goal.label;
    const box = $('courses'); box.innerHTML = '';
    COURSES.forEach((c, i) => {
      const ok = unlocked(meta, c.id), st = courseStars(meta, c.id);
      const b = document.createElement('button');
      b.className = 'course' + (c.id === courseId ? ' sel' : '') + (ok ? '' : ' lock');
      b.innerHTML = `<span class="sw">${swatch(c.id)}</span><b>${c.name}</b>` + (ok ? `<span class="st">${st.map(x => x ? '★' : '<s>★</s>').join('')}</span>` : `<span class="need">${ICON.lock}</span>`);
      b.onclick = () => { audio.unlock(); if (!ok) { audio.event({ type: 'no' }); floater('先拿上一关 ★', 'bad'); return; } audio.event({ type: 'tap' }); courseId = c.id; meta.last = c.id; save(); showTitle(); };
      box.appendChild(b);
    });
    requestAnimationFrame(() => { const sel = box.querySelector('.sel'); if (sel) box.scrollTo({ left: sel.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2, behavior: 'smooth' }); });
  }
  $('go').onclick = () => startRace();
  $('garageBtn').onclick = () => openGarage();

  function startRace() {
    resetInput(); audio.unlock(); const tut = !meta.seen.first; newRace(tut); setMode('race'); hintTimer = 0;
    $('place').textContent = '4'; $('lap').textContent = `1/${race.laps}`; $('lapPill').classList.remove('final');
    $('shieldPill').hidden = !race.player.shield; $('shields').textContent = race.player.shield;
    $('ghost').classList.toggle('on', !meta.seen.cruise);
    audio.event({ type: 'bell' });
  }

  // ---------- input (phone first) ----------
  const brake = $('brake');
  const brakePointers = new Set();
  let touch = null, steering = 0;
  const lim = () => Math.max(50, Math.min(88, canvas.clientWidth * 0.20));
  function steerValue() {
    if (touch) {
      const dx = touch.x - touch.x0;
      const amount = Math.min(1, Math.max(0, Math.abs(dx) - 8) / (lim() - 8));
      return Math.sign(dx) * amount * (0.54 + 0.46 * amount);
    }
    return (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
  }
  function manualSteer(dt) {
    const target = steerValue();
    if (target === 0 || Math.sign(steering) !== Math.sign(target)) steering = 0;
    const rate = Math.abs(target) < Math.abs(steering) ? 10 : 3.4;
    steering += Math.max(-rate * dt, Math.min(rate * dt, target - steering));
    return steering;
  }
  function drivingInput(dt) {
    const braking = keys.has('ArrowDown') || keys.has('KeyS') || brakePointers.size > 0 || touch?.braking;
    const engaged = touch !== null || keys.size > 0;
    return { steer: manualSteer(dt), gas: !braking && (race.t >= 0 || engaged), manual: true };
  }
  const showStick = () => {
    const st = $('stick');
    if (!touch || Math.abs(touch.x - touch.x0) <= 8) { st.classList.remove('on'); return; }
    const rc = frame.getBoundingClientRect();
    st.classList.add('on');
    st.style.left = (touch.x0 - rc.left) + 'px';
    st.style.top = (touch.y0 - rc.top) + 'px';
    const offset = Math.max(-1, Math.min(1, (touch.x - touch.x0) / lim()));
    st.firstChild.style.transform = 'translateX(' + offset * 30 + 'px)';
  };
  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'race' || touch || e.button !== 0) return;
    audio.unlock(); e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { }
    touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, braking: false };
    if (!meta.seen.cruise) { meta.seen.cruise = 1; save(); $('ghost').classList.remove('on'); }
  });
  canvas.addEventListener('pointermove', e => {
    if (touch?.id !== e.pointerId) return;
    touch.x = e.clientX;
    const down = e.clientY - touch.y0, dx = Math.abs(touch.x - touch.x0);
    touch.braking = touch.braking ? down > 20 : down > 42 && down > dx * 1.4;
    showStick();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, e => {
      if (touch?.id === e.pointerId) { touch = null; steering = 0; showStick(); }
    });
    brake.addEventListener(type, e => {
      brakePointers.delete(e.pointerId);
      brake.setAttribute('aria-pressed', String(brakePointers.size > 0));
    });
  }
  brake.addEventListener('pointerdown', e => {
    if (mode !== 'race' || e.button !== 0) return;
    e.preventDefault();
    audio.unlock();
    brake.setPointerCapture(e.pointerId);
    brakePointers.add(e.pointerId);
    brake.setAttribute('aria-pressed', 'true');
  });
  brake.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space'].includes(e.code)) { e.preventDefault(); if (mode === 'race') { keys.add(e.code); if (!meta.seen.cruise) { meta.seen.cruise = 1; save(); $('ghost').classList.remove('on'); } } }
    if ((e.code === 'Space' || e.code === 'Enter') && mode === 'title') startRace();
    if ((e.code === 'Space' || e.code === 'Enter') && mode === 'result' && performance.now() - resultAt > 1200) startRace();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function resetInput() {
    steering = 0; touch = null; keys.clear(); brakePointers.clear();
    brake.setAttribute('aria-pressed', 'false'); showStick();
  }
  const buzz = p => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch { } };
  window.addEventListener('blur', resetInput);

  // ---------- floaters / hints ----------
  function floater(text, cls = '', big) { const el = document.createElement('div'); el.className = 'fl ' + cls + (big ? ' big' : ''); el.textContent = text; $('floaters').appendChild(el); setTimeout(() => el.remove(), 1000); }
  function bigWord(word, tier, down) {
    $('floaters').querySelectorAll('.evoword').forEach(x => x.remove());
    const el = document.createElement('div'); el.className = 'evoword' + (down ? ' down' : '');
    el.innerHTML = `<b>${word}</b><small>${VEH[tier]}${TIER_NAMES[tier]}</small>`;
    $('floaters').appendChild(el); setTimeout(() => el.remove(), 1500);
  }
  function flashScreen(red) { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = 'on' + (red ? ' red' : ''); }
  function showHint(html, secs) { const h = $('hint'); h.innerHTML = html; h.classList.add('on'); hintTimer = secs; }

  // ---------- events ----------
  function events() {
    for (const e of race.events) {
      if (e.type === 'finish') {
        settle(meta, race);
        save();
      }
      view.event(e); audio.event(e);
      const me = e.car === 0;
      switch (e.type) {
        case 'count': { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = e.n; c.className = 'pop'; break; }
        case 'go': { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = 'GO!'; c.className = 'pop go'; break; }
        case 'startboost': floater('起步加速!', 'gold', true); buzz(20); break;
        case 'evolve': if (me) { buzz([20, 40, 60]); slow = 0.32; setTimeout(() => { if (mode === 'race') { flashScreen(); bigWord('进化!', e.tier); $('evo').classList.remove('burst'); void $('evo').offsetWidth; $('evo').classList.add('burst'); } }, 300); if (!meta.seen.first) { meta.seen.first = 1; save(); } } break;
        case 'devolve': if (me) { buzz([60, 30, 60]); flashScreen(true); bigWord('散架啦!', e.tier, true); } break;
        case 'crash': if (me) { buzz(40); floater('哎哟!', 'bad', true); } break;
        case 'shield': if (me) { buzz(30); floater('护盾挡住!', 't1', true); $('shields').textContent = race.player.shield; } break;
        case 'part': if (me) buzz(8); break;
        case 'boost': if (me && e.kind === 'drift') { buzz([12, 18, 22][e.tier - 1] || 12); floater(['', '加速!', '大加速!', '超级加速!'][e.tier], 't' + e.tier, e.tier > 1); if (!meta.seen.drift) { meta.seen.drift = 1; save(); $('hint').classList.remove('on'); } } if (me && e.kind === 'pad') floater('加速带!', 'gold'); break;
        case 'dtier': if (me) buzz(6 + e.tier * 4); if (me && e.tier === 1 && !meta.seen.drift) showHint('<span>松开 → 加速!</span>', 2); break;
        case 'near': if (me) floater('好险!', 'good'); break;
        case 'shortcut': if (me) { floater('抄近道!', 'good', true); buzz(15); } break;
        case 'blocked': if (me) { floater(`要${TIER_NAMES[e.need]}!`, 'bad', true); buzz(25); } break;
        case 'jump': if (me && e.big) floater('飞——!', 'gold', true); break;
        case 'bump': if (me) { buzz(15); if (e.cause !== 'cone') floater('咚!', 'bad'); } break;
        case 'contact': if (e.player) buzz(e.kind === 'rear' ? 22 : 12); break;
        case 'knock': if (me) floater('撞飞!', 'gold'); break;
        case 'fall': if (me) { buzz([20, 40, 20]); floater('掉下去啦!', 'bad', true); } break;
        case 'overtake': buzz(10); floater('超车!', 'good'); break;
        case 'lap': floater(`第 ${e.lap} 圈`, 'gold'); break;
        case 'finallap': floater('最后一圈!', 'gold', true); $('lapPill').classList.add('final'); break;
        case 'timeout': resultAt = 0; break;
        case 'finish': buzz(e.place === 1 ? [30, 50, 30, 50, 60] : 30); resultAt = performance.now() + 1900; break;
      }
    }
    race.events.length = 0;
  }

  function hud() {
    const p = race.player;
    if (p.place !== lastPlace) { lastPlace = p.place; const pl = $('place'); pl.textContent = p.place; pl.parentElement.classList.toggle('first', p.place === 1); pl.parentElement.classList.remove('pop'); void pl.parentElement.offsetWidth; pl.parentElement.classList.add('pop'); }
    $('lap').textContent = `${Math.max(1, Math.min(race.laps, p.lap + 1))}/${race.laps}`;
    if (p.tier !== lastTier || p.parts !== lastParts) {
      const T = TIERS[p.tier], evo = $('evo');
      evo.classList.toggle('max', p.tier >= MAX_TIER);
      if (p.tier !== lastTier) { $('evoCur').innerHTML = VEH[p.tier]; $('evoNext').innerHTML = p.tier < MAX_TIER ? VEH[p.tier + 1] : ''; }
      const pips = $('evoPips');
      if (p.tier !== lastTier) { pips.innerHTML = p.tier < MAX_TIER ? '<i></i>'.repeat(T.need) : ''; pips.classList.toggle('many', T.need > 8); }
      [...pips.children].forEach((x, i) => { const on = i < p.parts; if (on && !x.classList.contains('on')) { x.classList.add('on', 'pop'); setTimeout(() => x.classList.remove('pop'), 300); } else if (!on) x.classList.remove('on'); });
      lastTier = p.tier; lastParts = p.parts;
    }
    frame.classList.toggle('boost', p.boost > 0 && mode === 'race');
    frame.classList.toggle('fast', p.boost <= 0 && p.v > 20 && mode === 'race');
  }

  // ---------- result ----------
  function showResult() {
    setMode('result');
    resultAt = performance.now();
    if (race.outcome === 'timeout') {
      $('rplace').className = 'rplace dnf';
      $('rplace').textContent = '未完赛';
      $('rgoals').textContent = '200 秒已到 · 已跑完 ' + Math.max(0, race.player.lap) + '/' + race.laps + ' 圈';
      $('rearn').textContent = '跑完三圈即可获得完赛奖励';
      $('runlock').replaceChildren();
      $('next').hidden = true;
      return;
    }
    const res = race.result;
    const pl = $('rplace'); pl.className = 'rplace' + (res.place === 1 ? ' first' : ''); pl.innerHTML = `第${res.place}<small>名</small>`;
    const g = $('rgoals'), labels = goalText(race.def);
    g.innerHTML = labels.map((t, i) => `<div class="goal${res.prev[i] ? ' on' : ''}">${ICON.star(false)}<span>${t}</span></div>`).join('');
    [...g.children].forEach((s, i) => { if (res.got[i]) setTimeout(() => { s.classList.add('on'); s.querySelector('svg').classList.add('on'); audio.event({ type: 'star', n: i }); buzz(12); }, 420 + i * 300); else if (res.prev[i]) s.querySelector('svg').classList.add('on'); });
    const chips = [`<span>${ICON.flag} ${res.base}</span>`];
    if (res.partPay) chips.push(`<span>${ICON.gear}+${res.partPay}</span>`);
    if (res.style) chips.push(`<span>${ICON.flame}+${res.style}</span>`);
    if (res.starBonus) chips.push(`<span>${ICON.star(true)}+${res.starBonus}</span>`);
    chips.push(`<span class="tot"><i class="coin"></i>+${res.earned}</span>`);
    $('rearn').innerHTML = chips.join('');
    const rank=rankOf(meta), promoted=TARGETS[rank]===meta.races;
    const un = promoted?['车手升级 · 永久获得'+SUITS[rank]]:rank<4?['再完赛'+(TARGETS[rank+1]-meta.races)+'场 · '+SUITS[rank+1]]:[];
    for (const id of res.opened) un.push(`新赛道：${courseById(id).name}`);
    if (res.record) un.push('最快纪录!');
    $('runlock').innerHTML = un.map(t => `<span>${t}</span>`).join('');
    const idx = COURSES.findIndex(c => c.id === courseId), nxt = COURSES[idx + 1];
    $('next').hidden = !(nxt && unlocked(meta, nxt.id));
    setTimeout(() => audio.event({ type: 'cash' }), 1300);
    resultAt = performance.now();
  }
  $('again').onclick = () => startRace();
  $('home').onclick = () => showTitle();
  $('rgarage').onclick = () => openGarage();
  $('next').onclick = () => { const idx = COURSES.findIndex(c => c.id === courseId); courseId = COURSES[idx + 1].id; meta.last = courseId; save(); startRace(); };

  // ---------- garage ----------
  let gTab = 'upgrade', preview = null, back = 'title', gTier = Math.min(MAX_TIER, 1);
  function openGarage() { back = mode === 'result' ? 'result' : 'title'; audio.unlock(); setMode('garage'); preview = null; view.garageLook({...meta.wear,rank:rankOf(meta)}, gTier, gTab === 'driver'); renderGarage(); }
  $('gback').onclick = () => { audio.event({ type: 'tap' }); if (back === 'result') setMode('result'); else showTitle(); };
  function itemSwatch(it) {
    if (it.slot === 'paint') { const p = PAINT[it.id]; const bg = it.id === 'zebra' ? 'repeating-linear-gradient(60deg,#fff 0 6px,#26262e 6px 12px)' : it.id === 'night' ? 'linear-gradient(135deg,#2b2b36 55%,#ffc83a 55% 70%,#2b2b36 70%)' : `linear-gradient(160deg,${p[0]} 60%,${p[1]})`; return `<span class="sw" style="background:${bg}"></span>`; }
    if (it.slot === 'driver') {
      const [c,a]=DRIVERS[it.id], ears={cat:'M9 14L10 2L18 10M31 14L30 2L22 10',dog:'M10 9L3 21L8 25L14 12M30 9L37 21L32 25L26 12',panda:'M9 17a6 6 0 1 1 7-7M31 17a6 6 0 1 0-7-7',bunny:'M12 12L8 1H14L18 10M28 12L32 1H26L22 10',frog:'M9 15a5 5 0 1 1 9-5M31 15a5 5 0 1 0-9-5',penguin:'M18 11L16 1L23 4L23 10'}[it.id];
      return '<span class="sw"><svg viewBox="0 0 40 40"><rect x="8" y="10" width="24" height="26" rx="6" fill="#ffdc44"/><path fill="'+c+'" d="'+ears+' M6 17Q6 6 20 6T34 17Z"/><rect x="7" y="15" width="26" height="2" rx="1" fill="'+a+'"/><path d="M15 26Q20 34 25 26M15 21v1M25 21v1" fill="none" stroke="#171326" stroke-width="2.2" stroke-linecap="round"/></svg></span>';
    }
    const st = { none: '<circle cx="20" cy="20" r="11" fill="none" stroke="#c9bfd6" stroke-width="3"/><path d="M12 28L28 12" stroke="#c9bfd6" stroke-width="3"/>', star: '<path d="M20 6l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffcf33"/>', heart: '<path d="M20 32S7 24 7 15a6 6 0 0 1 13-2 6 6 0 0 1 13 2c0 9-13 17-13 17z" fill="#ff4f7a"/>', bolt: '<path d="M23 4L10 22h9l-3 14 14-19h-9z" fill="#ffb21e"/>', flame: '<path d="M20 4c2 7 10 9 10 19a10 10 0 0 1-20 0c0-5 3-8 5-10 0 4 2 5 3 5 0-6-1-9 2-14z" fill="#ff6b1a"/>', num: '<circle cx="20" cy="20" r="14" fill="#26262e"/><path d="M14 13h12l-7 15" stroke="#fff" stroke-width="3.4" fill="none" stroke-linejoin="round"/>' }[it.id] || '';
    return `<span class="sw" style="background:#f3ecf8"><svg viewBox="0 0 40 40">${st}</svg></span>`;
  }
  function renderGarage() {
    $('gCoins').textContent = meta.coins;
    $('gtiers').innerHTML = VEH.map((v, i) => `<button class="${i === gTier ? 'on' : ''}" data-t="${i}" aria-label="${TIER_NAMES[i]}">${v}</button>`).join('');
    [...$('gtiers').children].forEach(b => b.onclick = () => { gTier = +b.dataset.t; audio.event({ type: 'tap' }); view.garageLook(preview ? { ...meta.wear, rank:rankOf(meta), [ITEMS.find(x => x.id === preview).slot]: preview } : {...meta.wear,rank:rankOf(meta)}, gTier, gTab === 'driver'); renderGarage(); });
    const tabs = [{ id: 'upgrade', name: '改装' }, ...SLOTS];
    $('tabs').innerHTML = tabs.map(t => `<button class="tab${t.id === gTab ? ' on' : ''}" data-t="${t.id}">${t.name}</button>`).join('');
    [...$('tabs').children].forEach(b => b.onclick = () => { gTab = b.dataset.t; if(gTab==='driver')gTier=rankOf(meta); preview = null; view.garageLook({...meta.wear,rank:rankOf(meta)}, gTier, gTab === 'driver'); audio.event({ type: 'tap' }); renderGarage(); });
    const rank=rankOf(meta), bar=$('rankBar');
    bar.hidden=gTab!=='driver';
    if(!bar.hidden) {
      const lv=Math.max(rank,gTier);
      bar.textContent=SUITS[lv]+(lv>rank?' · 局内进化可穿，完赛 '+meta.races+'/'+TARGETS[lv]+' 场永久解锁':rank<4?' · 再完赛 '+(TARGETS[rank+1]-meta.races)+' 场升到'+SUITS[rank+1]:' · 全套已解锁');
    }
    const list = $('glist');
    if (gTab === 'upgrade') {
      list.className = 'list up';
      list.innerHTML = UPGRADES.map(u => {
        const lv = meta.up[u.id], price = u.cost[lv], max = u.cost.length;
        const fx = u.id === 'start' ? `${VEH[lv]}${price !== undefined ? ' → ' + VEH[lv + 1] : ''}` : u.id === 'magnet' ? `吸取范围 ${['', '+', '++', '+++'][lv] || '标准'}` : `每局 ${lv} 次`;
        return `<div class="upg"><span class="ic">${ICON[u.icon]}</span><div><b>${u.name}</b><div class="pips2">${Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><small>${fx}</small></div>` +
          (price === undefined ? `<button class="buy max">MAX</button>` : `<button class="buy${meta.coins < price ? ' no' : ''}" data-u="${u.id}"><i class="coin"></i>${price}</button>`) + '</div>';
      }).join('');
      list.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { if (buyUpgrade(meta, b.dataset.u)) { save(); audio.event({ type: 'buy' }); floater('升级!', 'good'); if (b.dataset.u === 'start') { gTier = meta.up.start; view.garageLook({...meta.wear,rank:rankOf(meta)}, gTier, gTab === 'driver'); } } else { audio.event({ type: 'no' }); floater('金币不够', 'bad'); } renderGarage(); });
    } else {
      list.className = 'list';
      list.innerHTML = ITEMS.filter(i => i.slot === gTab).map(it => {
        const own = meta.owned.includes(it.id), worn = meta.wear[it.slot] === it.id, sel = preview === it.id;
        const pr = worn ? '<span class="pr ok">✓</span>' : own ? '<span class="pr ok">换上</span>' : `<span class="pr"><i class="coin"></i>${it.price}</span>`;
        return `<button class="item${sel ? ' sel' : ''}${worn ? ' worn' : ''}" data-i="${it.id}">${itemSwatch(it)}<span>${it.name}</span>${pr}</button>`;
      }).join('');
      list.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const it = ITEMS.find(x => x.id === b.dataset.i), own = meta.owned.includes(it.id);
        if (preview !== it.id && meta.wear[it.slot] !== it.id) { preview = it.id; view.garageLook({ ...meta.wear, rank:rankOf(meta), [it.slot]: it.id }, gTier, gTab === 'driver'); audio.event({ type: 'tap' }); renderGarage(); return; }
        if (own) { meta.wear[it.slot] = it.id; save(); audio.event({ type: 'buy' }); }
        else if (buyItem(meta, it.id)) { save(); audio.event({ type: 'buy' }); floater('到手!', 'good'); }
        else { audio.event({ type: 'no' }); floater('金币不够', 'bad'); }
        preview = null; view.garageLook({...meta.wear,rank:rankOf(meta)}, gTier, gTab === 'driver'); renderGarage();
      });
    }
  }
  let gx = null;
  canvas.addEventListener('pointerdown', e => { if (mode === 'garage') { gx = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch { } } });
  canvas.addEventListener('pointermove', e => { if (mode === 'garage' && gx !== null) { view.spinGarage(e.clientX - gx); gx = e.clientX; } });
  canvas.addEventListener('pointerup', () => { gx = null; });

  // ---------- sound ----------
  function updateSound() { $('mute').innerHTML = ICON.sound(!muted); }
  $('mute').onclick = () => { muted = audio.toggle(); write(MUTE, muted ? '1' : '0'); updateSound(); };

  // ---------- loop ----------
  let stamp = 0, now = 0, crashes = 0, frozen = false;
  function frameStep(dtReal, input) {
    // Hit-stop on a transform, slow motion on a photo finish.
    if (slow > 0) { slow -= dtReal; timeScale = 0.3; } else timeScale += (1 - timeScale) * Math.min(1, dtReal * 6);
    if (mode === 'race' && race && race.finalLap && !race.over) {
      const p = race.player, toLine = race.F.L - p.s;
      if (toLine < 14 && race.cars.some(c => c !== p && !c.finished && Math.abs(c.prog - p.prog) < 4)) timeScale = Math.min(timeScale, 0.35);
    }
    const dt = dtReal * timeScale;
    now += dt;
    if (mode === 'garage') { view.drawGarage(dtReal); audio.tick(null, false, dtReal); return; }
    const inp = input || (mode === 'race' ? (autoPilot ? autoPilot(race.player, race) : drivingInput(dt)) : { steer: 0, gas: false });
    race.player.aimSteer = inp.steer;
    if (mode === 'title') race.t = Math.min(race.t, -3.3);
    stepRace(race, dt, inp, ai);
    events();
    if (mode === 'race') {
      if (now - lastHud > 0.033) { hud(); lastHud = now; }
      if (hintTimer > 0) { hintTimer -= dtReal; if (hintTimer <= 0) $('hint').classList.remove('on'); }
      // First races: point out the slide on a big bend.
      if (!meta.seen.drift && race.t > 8 && hintTimer <= 0 && race.player.v > 12 && race.player.br < 0) {
        const k = Math.abs(race.F.k[Math.floor(wrap(race.player.s + 12, race.F.L) / 0.5)]);
        if (k > 0.05 && Math.random() < 0.02) showHint(`<svg viewBox="0 0 34 22"><path d="M3 11h28M3 11l5-5M3 11l5 5M31 11l-5-5M31 11l-5 5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><span>拐弯拖到底 = 漂移</span>`, 2.4);
      }
      if (race.over && performance.now() > resultAt) showResult();
    }
    if (mode === 'race' && race.t > 4 && !meta.seen.cruise) { meta.seen.cruise = 1; save(); $('ghost').classList.remove('on'); }
    view.draw(dt, now, dtReal);
    audio.tick(race, mode === 'race' && race.t > -3, dt);
  }
  let quality = (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900) ? 1 : 2, slowFor = 0, fastFor = 0, raised = false, ema = 1 / 60;
  view.setQuality(quality);
  function watchFps(dt) {
    if (mode !== 'race' || dt <= 0 || dt > 0.25) return;
    ema += (dt - ema) * 0.05;
    if (ema > 1 / 40) { slowFor += dt; fastFor = 0; } else if (ema < 1 / 57) { fastFor += dt; slowFor = 0; } else { slowFor = fastFor = 0; }
    if (slowFor > 2 && quality > 0) { quality--; view.setQuality(quality); slowFor = 0; ema = 1 / 60; }
    if (fastFor > 10 && quality < 2 && !raised) { quality++; raised = true; view.setQuality(quality); fastFor = 0; }
  }
  function loop(ms) {
    requestAnimationFrame(loop);
    const dt = stamp ? Math.min((ms - stamp) / 1000, 0.1) : 0; stamp = ms;
    if (frozen) return;
    watchFps(dt);
    if (document.hidden) return;
    try { frameStep(dt); } catch (err) { if (crashes++ < 5) console.error(err); }
  }
  document.addEventListener('visibilitychange', () => { stamp = 0; audio.pause(document.hidden); if (document.hidden) resetInput(); });
  window.addEventListener('resize', () => view.resize());
  new ResizeObserver(() => view.resize()).observe(frame);
  view.resize();

  if (dev) {
    const api = window.__er = {
      meta, view, get race() { return race; }, mode: () => mode,
      freeze(on = true) { frozen = on; return frozen; },
      // Advance the game by ms of fake time in 1/60 s frames (input defaults to: hold, straight).
      step(ms = 16.7, input) { const n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) frameStep(1 / 60, mode === 'race' ? (input || (autoPilot ? null : { steer: 0, gas: true })) : undefined); return api.state(); },
      auto(on = true, skill = { err: 0.08, greed: 0.8 }) { autoPilot = on ? makePilot({ ...skill, seed: 5 }) : null; return !!autoPilot; },
      state() { const p = race.player; return { mode, course: courseId, t: +race.t.toFixed(2), place: p.place, lap: p.lap, tier: p.tier, parts: p.parts, s: +p.s.toFixed(1), d: +p.d.toFixed(2), v: +p.v.toFixed(1), br: p.br, over: race.over, quality, info: view.info() }; },
      give(n) { meta.coins += n; save(); if (mode === 'title') showTitle(); if (mode === 'garage') renderGarage(); return meta.coins; },
      setTier(t) { race.player.tier = t; race.player.parts = 0; lastTier = -1; return t; },
      evolve() { devEvolve(race); return race.player.tier; },
      crash(cause = 'wall') { devCrash(race, race.player, cause); return race.player.tier; },
      teleport(at, d = 0, onShortcut = false) { const p = race.player, F = race.F; if (onShortcut) { p.br = 0; p.u = at; } else { p.br = -1; p.s = at < 1 ? at * F.L : at; } p.d = d; p.lastS = p.s; p.prog = p.lap * F.L + p.s; view.snap(); return api.state(); },
      grid() { for (const c of race.cars) { /* already on the grid */ } view.snap(); },
      start(id = courseId, tutorial = false) { courseId = id; if (tutorial) meta.seen.first = 0; else meta.seen.first = 1; startRace(); return api.state(); },
      finish(place = 1) { const p = race.player; p.lap = race.laps; p.prog = 1e9; race.cars.forEach((c, i) => { if (c !== p) c.prog = -i; }); stepRace(race, 1 / 60, { steer: 0, gas: true }, ai); events(); resultAt = 0; frameStep(1 / 60); return mode; },
      stars(list) { for (const [id, s] of Object.entries(list)) meta.stars[id] = s; save(); showTitle(); },
      reset() { Object.assign(meta, freshMeta()); save(); showTitle(); },
      course(id) { courseId = id; meta.last = id; showTitle(); }, garage(tab = 'upgrade', tier = 1) { gTab = tab; gTier = tier; openGarage(); }, title: () => showTitle(),
      hint(on) { $('hint').classList.toggle('on', on); },
      setSeen(k, v = 1) { meta.seen[k] = v; save(); }
    };
  }
  updateSound(); showTitle();
  requestAnimationFrame(loop);
}
try { run(); } catch (err) { console.error(err); const e = $('error'); e.hidden = false; e.textContent = '3D 场景没能启动，请换用支持 WebGL 的浏览器并打开硬件加速后刷新。'; }
