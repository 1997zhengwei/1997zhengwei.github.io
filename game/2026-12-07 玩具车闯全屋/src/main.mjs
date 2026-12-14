// 玩具车闯全屋: screens, input, save, and the frame loop.
import { makeView } from './view.mjs';
import { makeAudio } from './audio.mjs';
import { jumpTarget,canHop,SPRING_TIME,createRace, stepRace, freshMeta, settle, UPGRADES, ITEMS, SLOTS, buyUpgrade, buyItem, starTotal, unlocked, CUPS, cupOpen, roomStars } from './rules.mjs';
import { ROOMS, roomById } from './rooms.mjs';
import { makePilot } from './pilot.mjs';
import { GIANT } from './rules.mjs';
import { PAINTS } from './cars.mjs';

const $ = id => document.getElementById(id);
const dev = /[?&]dev\b/.test(location.search);
const KEY = dev ? 'toycar-house-dev' : 'toycar-house-v1', MUTE = 'toycar-house-mute';
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
function loadMeta() {
  const m = freshMeta();
  try { const s = JSON.parse(read(KEY) || 'null'); if (s) { Object.assign(m, s); m.gear = { ...freshMeta().gear, ...s.gear }; m.wear = { ...freshMeta().wear, ...s.wear }; m.owned = [...new Set([...freshMeta().owned, ...(s.owned || [])])]; } } catch { }
  return m;
}
const meta = loadMeta();
const save = () => write(KEY, JSON.stringify(meta));

const ICON = {
  star: on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z" fill="#ffd23f" stroke="#b5740b" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  sound: on => on ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  kitchen: '<svg viewBox="0 0 48 40"><rect x="6" y="14" width="30" height="18" rx="5" fill="#ff7a5c"/><rect x="2" y="12" width="38" height="5" rx="2.5" fill="#d95a3f"/><rect x="36" y="20" width="10" height="4" rx="2" fill="#d95a3f"/><path d="M14 8c0-3 3-3 3-6M22 8c0-3 3-3 3-6" stroke="#9aa3ad" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  living: '<svg viewBox="0 0 48 40"><rect x="4" y="10" width="40" height="14" rx="5" fill="#5d8fd6"/><rect x="2" y="18" width="8" height="14" rx="3" fill="#4a78bd"/><rect x="38" y="18" width="8" height="14" rx="3" fill="#4a78bd"/><rect x="9" y="20" width="30" height="9" rx="3" fill="#7aa7e6"/><rect x="7" y="32" width="3" height="5" fill="#5a3d36"/><rect x="38" y="32" width="3" height="5" fill="#5a3d36"/></svg>',
  bedroom: '<svg viewBox="0 0 48 40"><rect x="3" y="8" width="7" height="28" rx="2" fill="#c98a55"/><rect x="8" y="20" width="36" height="10" rx="4" fill="#fff"/><rect x="20" y="18" width="24" height="12" rx="4" fill="#9b6bff"/><rect x="10" y="15" width="10" height="7" rx="3" fill="#ffe3f0"/><rect x="40" y="28" width="4" height="8" fill="#c98a55"/><path d="M36 4a5 5 0 1 0 5 7 4 4 0 0 1-5-7z" fill="#ffd23f"/></svg>',
  bathroom: '<svg viewBox="0 0 48 40"><rect x="3" y="18" width="42" height="12" rx="5" fill="#ffffff" stroke="#9fd8f2" stroke-width="2"/><rect x="6" y="18" width="36" height="4" rx="2" fill="#6fcbff"/><rect x="8" y="30" width="4" height="5" fill="#9fd8f2"/><rect x="36" y="30" width="4" height="5" fill="#9fd8f2"/><circle cx="16" cy="12" r="3" fill="#e8f8ff" stroke="#9fd8f2"/><circle cx="24" cy="8" r="2.2" fill="#e8f8ff" stroke="#9fd8f2"/><path d="M30 16c2-2 6-2 6 1s-3 2-6 2z" fill="#ffd23f"/></svg>',
  garage: '<svg viewBox="0 0 48 40"><path d="M4 26h40v-5l-7-2-5-6H17l-6 6-7 2z" fill="#e9503f"/><path d="M18 14h12l4 5H14z" fill="#20344a"/><circle cx="13" cy="27" r="5" fill="#2b2b33"/><circle cx="35" cy="27" r="5" fill="#2b2b33"/><circle cx="13" cy="27" r="2" fill="#e9eef5"/><circle cx="35" cy="27" r="2" fill="#e9eef5"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="13" height="10" rx="2" fill="#ff7a1f"/><rect x="7" y="5" width="7" height="3" rx="1" fill="#c25500"/><path d="M17 11h3v4h-3M4 12H2" stroke="#c25500" stroke-width="2"/></svg>',
  tyre: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#2b2b33"/><circle cx="12" cy="12" r="4" fill="#e9eef5"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 2l2 7 7 1-6 3 2 8-5-5-5 5 2-8-6-3 7-1z" fill="#4fb8ff"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill="#ff7a1f"/><path d="M12 12c1 2 3 3 3 5a3 3 0 0 1-6 0c0-2 2-3 3-5z" fill="#ffd23f"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="14" height="14"><rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="2.4" fill="none"/></svg>',
  cup: k => `<svg viewBox="0 0 24 24"><path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="${['#e0995b', '#c9d3dd', '#ffd23f'][k]}" stroke="${['#9a5a26', '#7d8a96', '#b5740b'][k]}" stroke-width="1.4"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" stroke="${['#9a5a26', '#7d8a96', '#b5740b'][k]}" stroke-width="1.6" fill="none"/><rect x="10.5" y="13" width="3" height="4" fill="${['#9a5a26', '#7d8a96', '#b5740b'][k]}"/><rect x="7.5" y="17" width="9" height="3" rx="1" fill="${['#e0995b', '#c9d3dd', '#ffd23f'][k]}" stroke="${['#9a5a26', '#7d8a96', '#b5740b'][k]}" stroke-width="1.2"/></svg>`,
  steer: '<svg viewBox="0 0 34 22"><path d="M3 11h28M3 11l5-5M3 11l5 5M31 11l-5-5M31 11l-5 5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

function run() {
  const frame = $('frame'), canvas = $('c');
  const view = makeView(canvas);
  let muted = read(MUTE) === '1', audio = makeAudio(muted);
  let mode = 'title', roomId = (meta.last && unlocked(meta, roomById(meta.last))) ? meta.last : 'kitchen', cup = 0, race = null, pilots = [], seed = Date.now() % 100000;
  const bestCup = id => { const r = roomById(id), s = roomStars(meta, id); let c = 0; for (let k = 0; k < 3; k++) if (cupOpen(meta, r, k)) { c = k; if (s[k] < 3) break; } return c; };
  cup = bestCup(roomId);
  let leap=false, tapped = false, keys = new Set(), resultAt = 0, lastHud = 0, hintShown = 0, hintTimer = 0;
  const ai = (c, r) => pilots[c.id](c, r);

  function newRace() {
    race = createRace(roomId, meta, seed++, cup);
    pilots = race.cars.map(c => c.isPlayer ? null : makePilot(c.skill));
    view.setRace(race);
  }
  function setMode(m) { mode = m; $('floaters').replaceChildren(); frame.className = m; view.setMode(m === 'garage' ? 'garage' : m); $('result').hidden = m !== 'result'; $('garage').hidden = m !== 'garage'; if (m !== 'race') { $('hint').classList.remove('on'); $('stick').classList.remove('on'); frame.classList.remove('boost'); } }

  // ---------- title ----------
  function showTitle() {
    newRace(); setMode('title');
    $('titleCoins').textContent = meta.coins;
    const box = $('rooms'); box.innerHTML = '';
    for (const r of ROOMS) {
      const ok = unlocked(meta, r), st = roomStars(meta, r.id).reduce((a, b) => a + b, 0);
      const b = document.createElement('button');
      b.className = 'room' + (r.id === roomId ? ' sel' : '') + (ok ? '' : ' lock');
      b.innerHTML = `<span class="ico">${ICON[r.id]}</span><b>${r.name}</b>` + (ok ? `<span class="st">★ ${st}/9</span>` : `<span class="need">${ICON.lock} ★${r.need}</span>`);
      b.onclick = () => { audio.unlock(); if (!ok) { audio.event({ type: 'passed' }); floater(`再拿 ${r.need - starTotal(meta)} 颗 ★`, 'bad'); return; } audio.event({ type: 'tap' }); roomId = r.id; cup = bestCup(r.id); meta.last = r.id; save(); showTitle(); };
      box.appendChild(b);
    }
    requestAnimationFrame(() => { const sel = box.querySelector('.sel'); if (sel) box.scrollTo({ left: sel.offsetLeft - (box.clientWidth - sel.offsetWidth) / 2, behavior: 'smooth' }); });
    const cb = $('cups'); cb.innerHTML = '';
    const room = roomById(roomId), rs = roomStars(meta, roomId);
    CUPS.forEach((c, k) => {
      const open = cupOpen(meta, room, k), b = document.createElement('button');
      b.className = 'cup' + (k === cup ? ' sel' : '') + (open ? '' : ' lock');
      b.innerHTML = `${ICON.cup(k)}<span>${c.name}</span>` + (open ? `<i>${'★'.repeat(rs[k])}<s>${'★'.repeat(3 - rs[k])}</s></i>` : `<i class="need">${ICON.lock}</i>`);
      b.onclick = () => { if (!open) { audio.event({ type: 'passed' }); floater('上一杯拿 2 颗 ★', 'bad'); return; } audio.event({ type: 'tap' }); cup = k; showTitle(); };
      cb.appendChild(b);
    });
  }
  $('go').onclick = () => startRace();
  $('garageBtn').onclick = () => openGarage();

  function startRace() {
    $('mega').hidden=true;resetInput(); audio.unlock(); newRace(); setMode('race'); hintShown = 0; hintTimer = 0;
    hud(0);
    $('place').textContent = '4'; $('lap').textContent = `1/${race.laps}`; $('coins').textContent = '0'; $('lapPill').classList.remove('final');
    if (!meta.seen.steer) { showHint(`${ICON.steer}<span>左右轻拖转向 · 上滑跳</span>`, 3.4); frame.classList.add('sides'); setTimeout(() => frame.classList.remove('sides'), 3400); }
  }

  // ---------- input (phone first) ----------
  // Two ways to steer, both always on:
  //  · press and hold the left or right half of the screen (progressive lock);
  //  · or press anywhere and slide left/right like a little steering wheel.
  // Commit to drag before a small sideways correction can turn into a full hold.
  // The newest finger wins, so two thumbs can hand over without a gap.
  const touches = new Map(); let active = null;
  const lim = () => Math.max(52, Math.min(88, canvas.clientWidth * 0.205));
  const ramp = x => { const t = Math.max(0, Math.min(1, x)); return t*t*(3-2*t); };
  let keySince = 0;
  const keySide = () => Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
  function steerValue() {
    const t = active !== null ? touches.get(active) : null;
    if (t) {
      if (t.mode === 'drag') {
        const dx=t.x-t.anchor, a=Math.min(1,Math.max(0,(Math.abs(dx)-6)/(lim()-6)));
        return Math.sign(dx)*a*(.62+.38*a);
      }
      return t.side * ramp((performance.now()-t.t0-72)/330);
    }
    return keySide() * (.16+.84*ramp((performance.now()-keySince)/225));
  }
  const showStick = () => {
    const st = $('stick'), t = active !== null ? touches.get(active) : null, rc = frame.getBoundingClientRect();
    if (!t || t.mode !== 'drag') { st.classList.remove('on'); return; }
    st.classList.add('on'); st.style.left = (t.anchor - rc.left) + 'px'; st.style.top = (t.y0 - rc.top) + 'px';
    st.firstChild.style.transform = `translateX(${Math.max(-1, Math.min(1, (t.x - t.anchor) / lim())) * 30}px)`;
  };
  function hop(){
    if(mode==='race' && canHop(race)) leap=true;
  }
  $('hop').addEventListener('pointerdown',e=>{e.preventDefault();hop()});
  $('hop').onclick=e=>{if(!e.detail)hop()};
  canvas.addEventListener('pointerdown', e => {
    if (mode !== 'race' || e.button > 0) return;
    audio.unlock(); e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { }
    const rc = canvas.getBoundingClientRect();
    touches.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, anchor: e.clientX, t0: performance.now(), mode: 'hold', side: e.clientX - rc.left < rc.width / 2 ? -1 : 1 });
    active = e.pointerId; tapped = true; showStick();
  });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t) return;
    t.x = e.clientX;
    if(!t.flick && t.y0-e.clientY>34){
      t.flick=true;
      if(t.mode==='hold'){t.mode='drag'; t.anchor=t.x;}
      hop();
    }
    if (t.mode === 'hold' && Math.abs(t.x - t.x0) > 7) { t.mode = 'drag'; t.anchor = t.x0; }
    if (t.mode === 'drag') { const L = lim(); if (Math.abs(t.x - t.anchor) > L) t.anchor = t.x - Math.sign(t.x - t.anchor) * L; }
    if (e.pointerId === active) showStick();
  });
  const release = e => {
    if (!touches.delete(e.pointerId)) return;
    if (active === e.pointerId) { active = null; for (const id of touches.keys()) active = id; }
    showStick();
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    if(mode==='race' && e.code==='Space'){e.preventDefault();if(!e.repeat)hop();return}
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) { e.preventDefault(); const old=keySide(); keys.add(e.code); if(old!==keySide())keySince=performance.now(); if (mode === 'race') tapped = true; }
    if ((e.code === 'Space' || e.code === 'Enter') && mode === 'title') startRace();
    if ((e.code === 'Space' || e.code === 'Enter') && mode === 'result' && performance.now() - resultAt > 1200) startRace();
  });
  window.addEventListener('keyup', e => {const old=keySide();keys.delete(e.code);if(old!==keySide())keySince=performance.now()});
  const resetInput = () => { leap=tapped=false; touches.clear(); active = null; keys.clear(); $('stick').classList.remove('on'); };
  // Short buzzes on Android phones (iPhone browsers ignore this).
  const buzz = p => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch { } };
  window.addEventListener('blur', resetInput);

  // ---------- floaters / hints ----------
  function floater(text, cls = '', big) {
    const el = document.createElement('div'); el.className = 'fl ' + cls + (big ? ' big' : ''); el.textContent = text;
    const stack=$('floaters');
    const last=stack.firstElementChild;
    if(mode==='race' && last?.classList.contains('big') && !big && cls!=='bad')return;
    stack.replaceChildren(el); setTimeout(() => el.remove(), 1000);
  }
  function showHint(html, secs) { const h = $('hint'); h.innerHTML = html; h.classList.add('on'); hintTimer = secs; }

  // ---------- events ----------
  let lastLightsNote = -99, lastShowerNote = -99;
  function events() {
    for (const e of race.events) {
      view.event(e); audio.event(e);
      const me = e.car === 0;
      switch (e.type) {
        case 'count': { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = e.n; c.className = 'pop'; break; }
        case 'go': { if(!meta.seen.spring)showHint('绿灯跳！穿圈变巨车',1.25); const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = 'GO!'; c.className = 'pop go'; break; }
        case 'startboost': floater('起步喷射!', 'gold', true); break;
        case 'boost': if (me) { buzz([12, 18, 22][e.tier - 1] || 12); floater(['', '喷射!', '大喷射!', '超级喷射!'][e.tier], 't' + e.tier, e.tier > 1); if (!meta.seen.boost) { meta.seen.boost = 1; save(); $('hint').classList.remove('on'); } } break;
        case 'tier': if (me) buzz(6 + e.tier * 4); if (me && e.tier === 1 && !meta.seen.boost) showHint('<span>松手 → 喷射!</span>', 2.2); break;
        case 'drift': if (me && !meta.seen.drift) { meta.seen.drift = 1; save(); } break;
        case 'giant': buzz(32);floater('巨车出动！','gold',true); break;
        case 'smash': buzz(22);floater((e.target.id?'压扁对手':e.target.stack!=null?'积木飞啦':'撞飞玩具')+' × '+e.chain,'gold',true); break;
        case 'hoop': if(!meta.seen.spring){meta.seen.spring=1;save()} buzz([12,30,18]); floater('穿圈 × '+race.player.rings,'gold',true); break;
        case 'near': if (me) floater('擦边!', 'good'); break;
        case 'draft': floater('尾流加速!', 't1'); break;
        case 'surface': if (me && (e.kind === 'soap' || e.kind === 'oil')) { buzz(15); floater(e.kind === 'soap' ? '肥皂滑!' : '机油滑!', 'bad'); } break;
        case 'showerwarn': if (race.t - lastShowerNote > 12) { lastShowerNote = race.t; floater('花洒要开了!', 't1'); } break;
        case 'gatehit': if (me) { buzz(45); floater('撞门啦!', 'bad', true); } break;
        case 'overtake': buzz(10); floater('超车!', 'good'); break;
        case 'crash': if (me) buzz(35); if (me && e.cause !== 'cat' && e.cause !== 'vacuum') floater('哎呀!', 'bad'); break;
        case 'whack': if (me) floater('被猫拍了!', 'bad', true); break;
        case 'bonk': if (me) floater('撞上扫地机!', 'bad'); break;
        case 'fall': if (me) { buzz([20, 40, 20]); floater('掉下去了!', 'bad', true); } break;
        case 'lap': floater(`第 ${e.lap} 圈`, 'gold'); break;
        case 'finallap': floater('最后一圈!', 'gold', true); $('lapPill').classList.add('final'); break;
        case 'lights': if (e.off && race.t - lastLightsNote > 20) { lastLightsNote = race.t; floater('关灯啦!', 'gold'); } break;
        case 'finish': buzz(e.place === 1 ? [30, 50, 30, 50, 60] : 30); resultAt = performance.now() + 1700; break;
      }
    }
    race.events.length = 0;
  }

  function hud(now) {
    const p = race.player;
    const meter=$('mega');
    meter.hidden=!(p.giant>0);
    if(!meter.hidden){
      meter.firstElementChild.style.transform='scaleX('+p.giant/GIANT+')';
      meter.lastElementChild.textContent='巨车 '+p.giant.toFixed(1)+'s'+(p.chain?'  ×'+p.chain:'');
    }
    const ready=canHop(race),btn=$('hop');
    const cue=ready && !!jumpTarget(race);
    btn.classList.toggle('ready',ready);btn.classList.toggle('cue',cue);
    btn.style.setProperty('--turn',360*(1-p.spring/SPRING_TIME)+'deg');
    btn.querySelector('span').textContent=cue?'跳！':p.spring>0?p.spring.toFixed(1):'弹跳';
    $('place').textContent = p.place; $('place').parentElement.classList.toggle('first', p.place === 1);
    $('lap').textContent = `${Math.max(1, Math.min(race.laps, p.lap + 1))}/${race.laps}`;
    $('coins').textContent = p.coins;
    frame.classList.toggle('boost', (p.boost > 0 || p.draftOn) && mode === 'race');
    const sv = steerValue(), bar = $('steerbar');
    bar.style.setProperty('--s', sv.toFixed(3));
    bar.dataset.tier = p.drift ? p.tier : -1;
    bar.classList.toggle('l', sv < -0.2); bar.classList.toggle('r', sv > 0.2);
    bar.classList.toggle('slick', p.surf === 'soap' || p.surf === 'oil');
  }

  // ---------- result ----------
  function showResult() {
    const res = settle(meta, race); save();
    setMode('result'); resetInput();
    const pl = $('rplace'); pl.className = 'rplace' + (res.place === 1 ? ' first' : ''); pl.innerHTML = `第${res.place}<small>名</small>`;
    const st = $('rstars'); st.innerHTML = [1, 2, 3].map(() => ICON.star(false)).join('');
    [...st.children].forEach((s, i) => { if (i < res.stars) setTimeout(() => { s.classList.add('on'); audio.event({ type: 'star', n: i }); }, 350 + i * 260); });
    const chips = [`<span>${ICON.star(true).replace('class="on"', '')}+${res.base}</span>`];
    chips.length = 0;
    chips.push(`<span>🏁 ${res.base}</span>`.replace('🏁', '<svg viewBox="0 0 24 24"><path d="M5 3v18M5 4h11l-2 3.5 2 3.5H5" fill="#3a2a50" stroke="#3a2a50" stroke-width="2" stroke-linejoin="round"/></svg>'));
    if (res.coinPay) chips.push(`<span><i class="coin"></i>×${race.player.coins}</span>`);
    if (res.trick) chips.push(`<span>${ICON.flame}+${res.trick}</span>`);
    if (res.starBonus) chips.push(`<span>${ICON.star(true)}+${res.starBonus}</span>`);
    chips.push(`<span class="tot"><i class="coin"></i>+${res.earned}</span>`);
    $('rearn').innerHTML = chips.join('');
    const un = []; if(race.player.smashes) un.push('碾压 '+race.player.smashes+' 次 · 最高连击 ×'+race.player.peak); else if(race.player.rings) un.push('空中穿圈 × '+race.player.rings);
    for (const id of res.opened) un.push(`新房间：${roomById(id).name}`);
    if (res.cupOpened) un.push(`${CUPS[res.cup + 1].name}开放!`);
    for (const id of res.got) un.push(`解锁：${ITEMS.find(i => i.id === id).name}`);
    if (res.record) un.push('最快纪录!');
    $('runlock').innerHTML = un.map(t => `<span>${t}</span>`).join('');
    setTimeout(() => audio.event({ type: 'cash' }), 1100);
    resultAt = performance.now();
  }
  $('again').onclick = () => startRace();
  $('home').onclick = () => { if (unlocked(meta, roomById(roomId))) showTitle(); };
  $('rgarage').onclick = () => openGarage();

  // ---------- garage ----------
  let gTab = 'upgrade', preview = null, back = 'title';
  function openGarage() { back = mode === 'result' ? 'result' : 'title'; audio.unlock(); setMode('garage'); preview = null; view.garageLook(meta.wear); renderGarage(); }
  $('gback').onclick = () => { if (back === 'result') { setMode('result'); } else showTitle(); };
  function swatch(it) {
    if (it.slot === 'paint') { const p = PAINTS[it.id]; const bg = it.id === 'stripes' ? `linear-gradient(90deg,${p.base} 0 38%,#fff 38% 46%,#ff5d73 46% 54%,#fff 54% 62%,${p.base} 62%)` : it.id === 'dots' ? `radial-gradient(circle,#fff 0 22%,#0000 24%) 0 0/14px 14px,${p.base}` : it.id === 'flame' ? `linear-gradient(0deg,#ffd23f 0 20%,#ff6b1a 20% 45%,${p.base} 45%)` : it.id === 'galaxy' ? `radial-gradient(circle at 30% 30%,#fff 0 4%,#0000 5%),radial-gradient(circle at 70% 60%,#fff 0 3%,#0000 4%),radial-gradient(#8a5cff,#241a5c)` : it.id === 'gold' ? 'linear-gradient(135deg,#fff3a8,#f5c542 45%,#c99212)' : it.id === 'neon' ? 'linear-gradient(160deg,#1b1b2e 30%,#2bffd5 32% 40%,#1b1b2e 42% 55%,#ff4fd8 57% 65%,#1b1b2e 67%)' : it.id === 'checker' ? 'conic-gradient(#1d1d24 25%,#fff 0 50%,#1d1d24 0 75%,#fff 0) 0 0/14px 14px' : p.base; return `<span class="sw" style="background:${bg}"></span>`; }
    const icons = { coupe: '🏎️', beetle: '🐞', icecream: '🍦', monster: '🛻', basic: '⚪', chrome: '💿', big: '⚫', none: '—', flag: '🚩', spoiler: '🪽', crown: '👑' };
    const svgs = {
      coupe: '<svg viewBox="0 0 40 24"><path d="M3 16h34v-4l-6-1-5-5H14l-6 5-5 1z" fill="#ff4b3e"/><circle cx="11" cy="17" r="4" fill="#23232b"/><circle cx="29" cy="17" r="4" fill="#23232b"/><path d="M15 7h10l4 4H11z" fill="#1f3045"/></svg>',
      beetle: '<svg viewBox="0 0 40 24"><path d="M4 17c0-9 7-13 16-13s16 4 16 13z" fill="#ff4b3e"/><path d="M12 10c2-3 5-4 8-4s6 1 8 4z" fill="#1f3045"/><circle cx="11" cy="17" r="4" fill="#23232b"/><circle cx="29" cy="17" r="4" fill="#23232b"/></svg>',
      icecream: '<svg viewBox="0 0 40 24"><rect x="3" y="9" width="34" height="8" rx="3" fill="#ff4b3e"/><rect x="5" y="4" width="20" height="7" rx="2" fill="#fff6e8"/><path d="M15 4l-2-3h4z" fill="#e8b36a"/><circle cx="15" cy="1.5" r="2" fill="#ff9ec7"/><circle cx="11" cy="18" r="4" fill="#23232b"/><circle cx="29" cy="18" r="4" fill="#23232b"/></svg>',
      monster: '<svg viewBox="0 0 40 24"><path d="M5 11h30v-3l-5-1-4-4H15l-5 4-5 1z" fill="#ff4b3e"/><circle cx="11" cy="16" r="6.5" fill="#23232b"/><circle cx="29" cy="16" r="6.5" fill="#23232b"/><circle cx="11" cy="16" r="2.5" fill="#ffd23f"/><circle cx="29" cy="16" r="2.5" fill="#ffd23f"/></svg>',
      basic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#23232b"/><circle cx="12" cy="12" r="5" fill="#fff"/></svg>',
      chrome: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#23232b"/><circle cx="12" cy="12" r="6" fill="#dfe6ee"/><path d="M12 6v12M6 12h12" stroke="#9aa3ad" stroke-width="2"/></svg>',
      big: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#23232b"/><circle cx="12" cy="12" r="4.5" fill="#ffd23f"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="#3a3a44" stroke-width="2.4"/></svg>',
      none: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#c9bfd6" stroke-width="2.4"/><path d="M6 18L18 6" stroke="#c9bfd6" stroke-width="2.4"/></svg>',
      flag: '<svg viewBox="0 0 24 24"><path d="M6 3v18" stroke="#fff" stroke-width="2.4"/><path d="M7 4h11l-3 4 3 4H7z" fill="#ffd23f"/></svg>',
      spoiler: '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="4" rx="2" fill="#ff4b3e"/><rect x="5" y="11" width="2.5" height="8" fill="#3a3a44"/><rect x="16.5" y="11" width="2.5" height="8" fill="#3a3a44"/></svg>',
      crown: '<svg viewBox="0 0 24 24"><path d="M3 18l1.5-11 5 5L12 4l2.5 8 5-5L21 18z" fill="#ffd23f" stroke="#b5740b" stroke-width="1.2"/></svg>',
      racer: '<svg viewBox="0 0 40 24"><path d="M2 15h36v-2l-8-1-4-3h-6l-3 3H4z" fill="#ff4b3e"/><rect x="1" y="9" width="5" height="6" rx="1" fill="#3d3d48"/><rect x="34" y="12" width="5" height="3" rx="1" fill="#ff4b3e"/><circle cx="9" cy="16" r="4.5" fill="#23232b"/><circle cx="30" cy="16" r="3.5" fill="#23232b"/><circle cx="20" cy="9" r="2.2" fill="#ffd23f"/></svg>',
      goldrim: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#23232b"/><circle cx="12" cy="12" r="6" fill="#ffd23f"/><circle cx="12" cy="12" r="2" fill="#b5740b"/></svg>',
      duck: '<svg viewBox="0 0 24 24"><ellipse cx="11" cy="16" rx="8" ry="5" fill="#ffd23f"/><circle cx="15" cy="9" r="4.5" fill="#ffd23f"/><path d="M19 9l4 1-4 1.5z" fill="#ff8c2b"/><circle cx="16" cy="8" r="0.9" fill="#222"/></svg>'
    };
    return `<span class="sw" style="background:#f3ecf8">${svgs[it.id] || icons[it.id] || ''}</span>`;
  }
  function renderGarage() {
    $('gCoins').textContent = meta.coins;
    const tabs = [{ id: 'upgrade', name: '改装' }, ...SLOTS];
    $('tabs').innerHTML = tabs.map(t => `<button class="tab${t.id === gTab ? ' on' : ''}" data-t="${t.id}">${t.name}</button>`).join('');
    [...$('tabs').children].forEach(b => b.onclick = () => { gTab = b.dataset.t; preview = null; view.garageLook(meta.wear); audio.event({ type: 'tap' }); renderGarage(); });
    const list = $('glist');
    if (gTab === 'upgrade') {
      list.className = 'list up';
      list.innerHTML = UPGRADES.map(u => {
        const lv = meta.gear[u.id], price = u.cost[lv];
        return `<div class="upg"><span class="ic">${ICON[u.icon]}</span><div><b>${u.name}</b><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><small>${price === undefined ? u.fx(lv) : lv ? u.fx(lv) + ' → ' + u.fx(lv + 1).replace(/^\S+ /, '') : '→ ' + u.fx(1)}</small></div>` +
          (price === undefined ? `<button class="buy max">MAX</button>` : `<button class="buy${meta.coins < price ? ' no' : ''}" data-u="${u.id}"><i class="coin"></i>${price}</button>`) + '</div>';
      }).join('');
      list.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { if (buyUpgrade(meta, b.dataset.u)) { save(); audio.event({ type: 'buy' }); floater('升级!', 'good'); } else audio.event({ type: 'passed' }); renderGarage(); });
    } else {
      list.className = 'list';
      list.innerHTML = ITEMS.filter(i => i.slot === gTab).map(it => {
        const own = meta.owned.includes(it.id), worn = meta.wear[it.slot] === it.id, sel = preview === it.id;
        const pr = worn ? '<span class="pr ok">✓</span>' : own ? '<span class="pr ok">换上</span>' : it.price == null ? `<span class="pr">${({ stars45: '★45', champ: '冠军杯第1', 'win-bathroom': '浴室第1', 'win-garage': '车库第1', 'champ-garage': '车库冠军杯' })[it.goal]}</span>` : `<span class="pr"><i class="coin"></i>${it.price}</span>`;
        return `<button class="item${sel ? ' sel' : ''}${worn ? ' worn' : ''}${!own && it.price == null ? ' locked' : ''}" data-i="${it.id}">${swatch(it)}<span>${it.name}</span>${pr}</button>`;
      }).join('');
      list.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const it = ITEMS.find(x => x.id === b.dataset.i), own = meta.owned.includes(it.id);
        if (preview !== it.id && meta.wear[it.slot] !== it.id) { preview = it.id; view.garageLook({ ...meta.wear, [it.slot]: it.id }); audio.event({ type: 'tap' }); renderGarage(); return; }
        if (own) { meta.wear[it.slot] = it.id; save(); audio.event({ type: 'buy' }); }
        else if (it.price != null && buyItem(meta, it.id)) { save(); audio.event({ type: 'buy' }); floater('到手!', 'good'); }
        else { audio.event({ type: 'passed' }); floater(it.price == null ? '还没解锁' : '金币不够', 'bad'); }
        preview = null; view.garageLook(meta.wear); renderGarage();
      });
    }
  }
  let gx = null;
  canvas.addEventListener('pointerdown', e => { if (mode === 'garage') { gx = e.clientX; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', e => { if (mode === 'garage' && gx !== null) { view.spinGarage(e.clientX - gx); gx = e.clientX; } });
  canvas.addEventListener('pointerup', () => { gx = null; });

  // ---------- sound ----------
  function updateSound() { $('mute').innerHTML = ICON.sound(!muted); }
  $('mute').onclick = () => { muted = audio.toggle(); write(MUTE, muted ? '1' : '0'); updateSound(); };

  // ---------- loop ----------
  let stamp = 0, now = 0, crashes = 0;
  function frameStep(dt) {
    now += dt;
    if (mode === 'garage') { view.drawGarage(dt); audio.tick(null, false); return; }
    if (mode === 'race' || mode === 'result' || mode === 'title') {
      const input = mode === 'race' ? { steer: steerValue(), manual:true, touch: active !== null, tap: tapped,hop:leap } : { steer: 0 };
      leap=tapped=false;
      if (mode === 'title') { race.t = Math.min(race.t, -3.3); }
      stepRace(race, dt, input, ai);
      events();
      if (mode === 'race') {
        if (now - lastHud > 0.033) { hud(now); lastHud = now; }
        if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) { $('hint').classList.remove('on'); if (!meta.seen.steer) { meta.seen.steer = 1; save(); } } }
        // First races: point out the slide on the first big bend.
        if (!meta.seen.boost && race.t > 4 && hintTimer <= 0 && race.player.v > 9 && hintShown < 3) {
          const k = Math.abs(race.F.k[Math.floor(((race.player.s + 9) % race.F.L) / 0.25)]);
          if (k > 0.12) { hintShown++; showHint(`${ICON.steer}<span>拐弯按住不放 → 漂移</span>`, 2.4); }
        }
        if (race.over && performance.now() > resultAt) { $('hint').classList.remove('on'); showResult(); }
      }
      view.draw(race, dt, now);
      audio.tick(race, mode === 'race' && race.t > -3);
    }
  }
  // Keep phones smooth: watch the frame time while racing and step quality down (or back up once).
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
    watchFps(stamp && ms ? dt : 0);
    if (document.hidden) return;
    try { frameStep(dt); } catch (err) { if (crashes++ < 5) console.error(err); }
  }
  document.addEventListener('visibilitychange', () => { stamp = 0; audio.pause(document.hidden); if (document.hidden) resetInput(); });
  window.addEventListener('resize', () => view.resize());
  new ResizeObserver(() => view.resize()).observe(frame);
  view.resize();

  if (dev) window.__tc = {
    meta, view, get race() { return race; }, save, steer: () => steerValue(), get quality() { return quality; },
    async play(sec = 10, skill = { err: 0.2, look: 1 }) { if (mode !== 'race') startRace(); const me = makePilot(skill); for (let t = 0; t < sec && !race.over; t += 1 / 60) { stepRace(race, 1 / 60, me(race.player, race), ai); events(); } view.snap(); hud(now); view.draw(race, 1 / 60, now); return { t: +race.t.toFixed(1), place: race.player.place, lap: race.player.lap, over: race.over }; },
    frame(dt = 1 / 60) { frameStep(dt); },
    finish(place = 1) { race.player.lap = race.laps; race.player.prog = 1e9; stepRace(race, 1 / 60, {}, ai); race.place = place; events(); resultAt = 0; frameStep(1 / 60); },
    give(n) { meta.coins += n; save(); if (mode === 'title') showTitle(); if (mode === 'garage') renderGarage(); },
    stars(n) { let left = n; for (const r of ROOMS) { const a = [0, 0, 0]; for (let k = 0; k < 3; k++) { a[k] = Math.min(3, left); left -= a[k]; } meta.stars[r.id] = a; } save(); showTitle(); },
    reset() { Object.assign(meta, freshMeta()); save(); showTitle(); },
    room(id) { roomId = id; showTitle(); }, start: () => startRace(), garage: () => openGarage(), title: () => showTitle(), mode: () => mode
  };
  updateSound(); showTitle();
  requestAnimationFrame(loop);
}
try { run(); } catch (err) { console.error(err); const e = $('error'); e.hidden = false; e.textContent = '3D 场景没能启动，请换用支持 WebGL 的浏览器并打开硬件加速后刷新。'; }
