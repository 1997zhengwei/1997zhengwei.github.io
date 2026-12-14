// 警笛别追了: screens, phone-first input, save, and the frame loop.
import {createAtlas,drawLoop,directions} from './atlas.mjs';
import { makeView } from './view.mjs';
import { makeAudio } from './audio.mjs';
import { stickInput,ITEMS,createRun, step, freshMeta, settle, CARS, UPGRADES, PAINTS, STARS, buyUpgrade, buyCar, buyPaint } from './rules.mjs';
import { AREAS,BOUND, blocks, buildings, circles } from './city.mjs';
import { makeDriver } from './pilot.mjs';

const $ = id => document.getElementById(id);
const dev = /[?&]dev\b/.test(location.search);
const KEY = dev ? 'siren-chase-dev' : 'siren-chase-v1', MUTE = 'siren-chase-mute';
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
function loadMeta() {
  const m = freshMeta();
  try { const s = JSON.parse(read(KEY) || 'null'); if (s) { Object.assign(m, s); m.gear = { ...freshMeta().gear, ...s.gear }; m.cars = [...new Set(['icecream', ...(s.cars || [])])]; m.paints = [...new Set(['base', ...(s.paints || [])])]; m.seen = s.seen || {}; } } catch { }
  delete m.startArea; // Ignore old saved starting points without touching the garage.
  return m;
}
const meta = loadMeta();
const save = () => write(KEY, JSON.stringify(meta));

const STAR = on => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}"><path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z" fill="${on ? '#ffd23f' : '#ffffff22'}" stroke="${on ? '#b5740b' : '#ffffff55'}" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
const ICON = {
  sound: on => on ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="#fff"/><path d="M16 9l5 6M21 9l-5 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>',
  icecream: '<svg viewBox="0 0 54 34"><rect x="3" y="13" width="48" height="12" rx="4" fill="#ff9ec7"/><rect x="5" y="5" width="30" height="10" rx="3" fill="#fff6e8"/><path d="M20 5l-3-5h6z" fill="#e8b36a"/><circle cx="20" cy="1.5" r="3" fill="#ff9ec7"/><rect x="37" y="8" width="12" height="7" rx="2" fill="#20344a"/><circle cx="14" cy="27" r="5" fill="#23232b"/><circle cx="40" cy="27" r="5" fill="#23232b"/></svg>',
  sofa: '<svg viewBox="0 0 54 34"><rect x="6" y="15" width="42" height="9" rx="4" fill="#e9603f"/><rect x="8" y="5" width="38" height="12" rx="4" fill="#e9603f"/><rect x="3" y="10" width="8" height="15" rx="3" fill="#c94f33"/><rect x="43" y="10" width="8" height="15" rx="3" fill="#c94f33"/><rect x="12" y="12" width="30" height="5" rx="2" fill="#ffd166"/><circle cx="14" cy="28" r="4.5" fill="#23232b"/><circle cx="40" cy="28" r="4.5" fill="#23232b"/></svg>',
  scooter: '<svg viewBox="0 0 54 34"><rect x="8" y="18" width="38" height="7" rx="3" fill="#7cc6a6"/><rect x="16" y="9" width="12" height="9" rx="3" fill="#9b6bff"/><circle cx="22" cy="6" r="5" fill="#ffd9c0"/><circle cx="22" cy="3" r="4.5" fill="#e8e8f0"/><path d="M38 6v12M33 6h9" stroke="#9aa3ad" stroke-width="2.5"/><path d="M10 18V2l8 3-8 3" fill="#ff7a1f" stroke="#fff" stroke-width="1"/><circle cx="14" cy="28" r="4" fill="#23232b"/><circle cx="40" cy="28" r="4" fill="#23232b"/></svg>',
  mower: '<svg viewBox="0 0 54 34"><rect x="6" y="14" width="40" height="11" rx="4" fill="#5fbf4a"/><rect x="18" y="5" width="14" height="10" rx="2" fill="#2b2b33"/><rect x="36" y="8" width="3" height="8" fill="#3d3d48"/><circle cx="14" cy="26" r="7" fill="#23232b"/><circle cx="14" cy="26" r="3" fill="#ffd23f"/><circle cx="42" cy="28" r="4.5" fill="#23232b"/></svg>',
  tub: '<svg viewBox="0 0 54 34"><path d="M6 12h42v4c0 7-6 10-12 10H18C12 26 6 23 6 16z" fill="#ffffff" stroke="#9fd8f2" stroke-width="2"/><circle cx="18" cy="11" r="3" fill="#e8f8ff"/><circle cx="24" cy="9" r="3.5" fill="#e8f8ff"/><circle cx="30" cy="11" r="2.5" fill="#e8f8ff"/><path d="M35 7c2-2 5-1 5 1s-3 2-5 1z" fill="#ffd23f"/><path d="M8 4v8M8 4h5" stroke="#ffd23f" stroke-width="2"/><circle cx="14" cy="29" r="4" fill="#23232b"/><circle cx="40" cy="29" r="4" fill="#23232b"/></svg>',
  hotdog: '<svg viewBox="0 0 54 34"><rect x="3" y="14" width="48" height="11" rx="4" fill="#ff7a3a"/><rect x="6" y="8" width="28" height="8" rx="2" fill="#fff6e0"/><rect x="36" y="10" width="12" height="6" rx="2" fill="#1d3a55"/><rect x="8" y="2" width="24" height="7" rx="3.5" fill="#f2c27a"/><rect x="6" y="3" width="28" height="4" rx="2" fill="#c0392b"/><path d="M8 5l3-2 3 2 3-2 3 2 3-2 3 2 3-2" stroke="#ffd23f" stroke-width="1.4" fill="none"/><circle cx="14" cy="27" r="5" fill="#23232b"/><circle cx="40" cy="27" r="5" fill="#23232b"/></svg>',
  cart: '<svg viewBox="0 0 54 34"><path d="M12 6h30l-4 16H16z" fill="none" stroke="#9aa3ad" stroke-width="2.2"/><path d="M16 10h24M15 14h24M15 18h22M22 6l-2 16M30 6v16M37 6l-2 16" stroke="#c7d2da" stroke-width="1.2"/><rect x="2" y="10" width="11" height="7" rx="3.5" fill="#e63946"/><path d="M2 13.5l-2-2v4z" fill="#ff8a1f"/><circle cx="18" cy="27" r="3.5" fill="#23232b"/><circle cx="36" cy="27" r="3.5" fill="#23232b"/></svg>',
  neon: '<svg viewBox="0 0 54 34"><path d="M3 22l2-6 12-3 8-6h10l9 6 7 2v7z" fill="#2b1d4f"/><path d="M5 20h46" stroke="#2bffd5" stroke-width="2"/><path d="M25 8h9l6 5H21z" fill="#1d3a55"/><path d="M41 7h9" stroke="#b46bff" stroke-width="2"/><circle cx="14" cy="25" r="5" fill="#23232b"/><circle cx="41" cy="25" r="5" fill="#23232b"/><circle cx="14" cy="25" r="2" fill="#e9eef5"/><circle cx="41" cy="25" r="2" fill="#e9eef5"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#bff0ff" stroke="#5a2a00" stroke-width="2"/><circle cx="9" cy="9" r="2" fill="#fff"/></svg>',
  magnet: '<svg viewBox="0 0 24 24"><path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z" fill="#e63946" stroke="#5a2a00" stroke-width="1.5"/><path d="M6 4h4v3H6zM14 4h4v3h-4z" fill="#e9eef5"/></svg>',
  rocket: '<svg viewBox="0 0 24 24"><path d="M12 2c4 3 5 8 3 13H9C7 10 8 5 12 2z" fill="#5a2a00"/><path d="M9 15l-3 4h4zM15 15l3 4h-4z" fill="#5a2a00"/><circle cx="12" cy="8" r="2" fill="#ffd23f"/><path d="M11 17h2l-1 5z" fill="#ff7a1f"/></svg>',
  emp: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="#5a2a00"/><circle cx="12" cy="12" r="7" fill="none" stroke="#5a2a00" stroke-width="2" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10.5" fill="none" stroke="#5a2a00" stroke-width="1.5" opacity=".6"/></svg>',
  cone: '<svg viewBox="0 0 24 24"><path d="M12 22l-5-11h10z" fill="#e8b36a"/><circle cx="12" cy="8" r="5" fill="#ff9ec7"/><circle cx="12" cy="4" r="2.5" fill="#fff3c4"/></svg>',
  bounce: '<svg viewBox="0 0 24 24"><path d="M5 20h14M8 20c0-3 8-3 8-6s-8-3-8-6 8-3 8-6" fill="none" stroke="#5a2a00" stroke-width="2.4" stroke-linecap="round"/><path d="M12 1l3 4H9z" fill="#5a2a00"/></svg>',
  horn: '<svg viewBox="0 0 24 24"><path d="M3 10v4h4l7 5V5L7 10z" fill="#5a2a00"/><path d="M17 8a6 6 0 0 1 0 8M19.5 5.5a9.5 9.5 0 0 1 0 13" stroke="#5a2a00" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
  dash: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-2 8 10-13h-7z" fill="#5a2a00"/></svg>',
  engine: '<svg viewBox="0 0 24 24"><rect x="4" y="8" width="13" height="10" rx="2" fill="#ff7a1f"/><rect x="7" y="5" width="7" height="3" rx="1" fill="#c25500"/><path d="M17 11h3v4h-3M4 12H2" stroke="#c25500" stroke-width="2"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z" fill="#3b7bff"/><path d="M8 12l3 3 5-6" stroke="#fff" stroke-width="2.2" fill="none"/></svg>',
  tyre: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#2b2b33"/><circle cx="12" cy="12" r="4" fill="#e9eef5"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-2 8 10-13h-7z" fill="#ffb21e"/></svg>',
  joy: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="#fff" stroke-width="2" opacity=".6"/><circle cx="15" cy="9" r="4.5" fill="#fff"/><path d="M12 1.5l2 2.5h-4zM12 22.5l2-2.5h-4zM1.5 12l2.5 2v-4zM22.5 12l-2.5 2v-4z" fill="#fff"/></svg>',
  steer: '<svg viewBox="0 0 34 22"><path d="M3 11h28M3 11l5-5M3 11l5 5M31 11l-5-5M31 11l-5 5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

function run() {
  const frame = $('frame'), canvas = $('c');
  const view = makeView(canvas);
  let muted = read(MUTE) === '1', audio = makeAudio(muted);
  let mode = 'title', s = null, seed = Date.now() % 100000, overAt = 0, runResult = null, tapped = false, skillQueued = false;
  const keys = new Set();
  const atlas=$('atlas'),openAtlas=createAtlas();
  const viewMap=()=>{
    if(atlas.open || mode!=='race' || s.over)return;
    resetInput();skillQueued=false;audio.pause(true);openAtlas(s);
  };

  atlas.onclose=()=>{resetInput();audio.pause(document.hidden);stamp=0};

  function newRun() { runResult = null; s = createRun(meta, seed++); view.bindRun(s, meta); }
  function setMode(m) {
    mode = m; frame.className = m; $('result').hidden = m !== 'result'; $('garage').hidden = m !== 'garage';
    if (m !== 'race') { $('hint').classList.remove('on'); $('stick').classList.remove('on'); $('bust').classList.remove('on'); }
  }

  // ---------- title ----------
  let selected;
  const skills={cone:'让追兵打滑',bounce:'飞过警车',horn:'震飞追兵',dash:'撞翻警车',shield:'挡住伤害',magnet:'吸满金币',rocket:'腾空加速',emp:'让警车断电'};
  function preview(c){
    selected=c;
    const own=meta.cars.includes(c.id);
    view.preview(c,meta.paint);
    $('cars').querySelectorAll('button').forEach(b=>{
      b.classList.toggle('sel',b.dataset.id===c.id);
      b.setAttribute('aria-pressed',String(b.dataset.id===c.id));
    });
    $('carinfo').innerHTML='<span class="ci">'+ICON[c.skill]+'</span><b>'+c.name+'</b><em>'+c.skillName+' · '+skills[c.skill]+'</em>';
    $('go').textContent=own?'快跑！':'解锁  '+c.price;
    $('go').classList.toggle('buy',!own);
    $('go').setAttribute('aria-label',own?'快跑':'花 '+c.price+' 金币解锁'+c.name);
  }
  function showTitle() {
    $('floaters').replaceChildren();setMode('title');if(quality!==2){quality=2;ema=1/60;slowFor=0;view.setQuality(quality)}
    $('titleCoins').textContent=meta.coins;
    $('best').textContent=meta.runs?'最高 '+meta.best:'';
    const box=$('cars');box.innerHTML='';
    for(const c of CARS){
      const own=meta.cars.includes(c.id),b=document.createElement('button');
      b.className='car'+(own?'':' locked');b.dataset.id=c.id;b.setAttribute('aria-label',c.name);
      b.innerHTML='<span class="ico">'+ICON[c.id]+'</span><b>'+c.name.replace('奶奶','').replace('火箭','')+'</b><span class="pr">'+(own?'已拥有':'<i class="coin"></i>'+c.price)+'</span>';
      b.onclick=()=>{
        audio.unlock();audio.event({type:'tap'});
        if(meta.cars.includes(c.id)){meta.car=c.id;save()}
        preview(c);
        box.scrollTo({left:b.offsetLeft-box.offsetLeft-(box.clientWidth-b.offsetWidth)/2,behavior:'smooth'});
      };
      box.appendChild(b);
    }
    preview(CARS.find(c=>c.id===meta.car)||CARS[0]);
    const sel=box.querySelector('.sel');
    box.scrollLeft=sel.offsetLeft-box.offsetLeft-(box.clientWidth-sel.offsetWidth)/2;
  }
  $('go').onclick=()=>{
    audio.unlock();
    if(meta.cars.includes(selected.id)){startRun();return}
    if(!buyCar(meta,selected.id)){audio.event({type:'no'});floater('还差 '+(selected.price-meta.coins)+' 金币','gold');return}
    save();audio.event({type:'buy'});showTitle();floater('新车到手！','good');
  };
  $('garageBtn').onclick = () => openGarage();
  let slow=0,peak=0;
  function startRun() {
    lastArea=-10;slow=peak=0;resetInput();$('radar').replaceChildren();$('floaters').replaceChildren();
    skillQueued=false; audio.unlock(); newRun(); setMode('race');
    hud();drawMini();$('hint').classList.remove('on');
    const car = CARS.find(c => c.id === meta.car);
    $('skill').setAttribute('aria-label',car.skillName);
    $('skillIcon').innerHTML = ICON[car.skill];
    if (!meta.seen.steer) showHint(`${ICON.joy}<span>按住拖动，往哪推就往哪开</span>`, 3.6);
    else if (!meta.seen.wreck) showHint('<span>急转弯，让警车撞墙!</span>', 3);
  }

  // ---------- input (phone first): a floating joystick ----------
  // Press anywhere and push: the car heads the way you push (up the screen = up the town),
  // further = more throttle; let go and it keeps rolling straight. The camera never turns,
  // so "right" always means the same way on screen.
  const touches = new Map(); let active = null;
  const R = () => Math.max(44, Math.min(64, canvas.clientWidth * 0.14));
  function controls() {
    const t=active!==null?touches.get(active):null;
    if(t)return stickInput(t.x-t.bx,t.y-t.by,R());
    const x=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    const y=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));
    return {aim:x||y?Math.atan2(x,y):null,throttle:1};
  }
  const showStick = () => {
    const el = $('stick'), t = active !== null ? touches.get(active) : null, rc = frame.getBoundingClientRect();
    if (!t) { el.classList.remove('on'); return; }
    el.classList.add('on'); el.style.left = (t.bx - rc.left) + 'px'; el.style.top = (t.by - rc.top) + 'px';
    const r = R(), dx = t.x - t.bx, dy = t.y - t.by, d = Math.hypot(dx, dy), k = d > r ? r / d : 1;
    el.firstChild.style.transform = `translate(${dx * k * 0.62}px,${dy * k * 0.62}px)`;
  };
  // The radar accepts a tap but still allows a joystick drag to start here.
  for(const surface of [canvas,$('mini')]) surface.addEventListener('pointerdown', e => {
    if (mode === 'garage') { gx = e.clientX; try { canvas.setPointerCapture(e.pointerId); } catch { } return; }
    if (mode !== 'race' || e.button > 0) return;
    audio.unlock(); e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { }
    touches.set(e.pointerId, { radar:e.currentTarget===$('mini'), bx: e.clientX, by: e.clientY, x: e.clientX, y: e.clientY });
    active = e.pointerId; tapped = true; showStick();
  });
  for(const surface of [canvas,$('mini')]) surface.addEventListener('pointermove', e => {
    if (mode === 'garage' && gx !== null) { view.spinGarage(e.clientX - gx); gx = e.clientX; return; }
    const t = touches.get(e.pointerId); if (!t) return;
    t.x = e.clientX; t.y = e.clientY;
    // The base follows a finger that runs past the rim, so pulling the other way answers at once.
    const r = R() * 1.15, dx = t.x - t.bx, dy = t.y - t.by, d = Math.hypot(dx, dy);
    if(d>8)t.radar=false;
    if (d > r) { t.bx = t.x - dx / d * r; t.by = t.y - dy / d * r; }
    if (e.pointerId === active) showStick();
  });
  const release = e => {
    const t=touches.get(e.pointerId);
    if(e.type==='pointerup' && t?.radar && Math.hypot(t.x-e.clientX,t.y-e.clientY)<9){viewMap();return}
    gx = null; if (!touches.delete(e.pointerId)) return; if (active === e.pointerId) { active = null; for (const id of touches.keys()) active = id; } showStick(); };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'])for(const surface of [canvas,$('mini')]) surface.addEventListener(t, release);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  $('skill').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); audio.unlock(); skillQueued = true; });
  window.addEventListener('keydown', e => {
    if(atlas.open){if(e.code==='KeyM'&&!e.repeat)atlas.close();return}
    if(e.code==='KeyM'&&!e.repeat){viewMap();return}
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) { e.preventDefault(); keys.add(e.code); }
    if (e.code === 'Space' || e.code === 'KeyF') { e.preventDefault(); if (mode === 'race') skillQueued = true; else if (mode === 'title' && meta.cars.includes(selected.id)) startRun(); else if (mode === 'result' && performance.now() - overAt > 1500) startRun(); }
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  const resetInput = () => { touches.clear(); active = null; keys.clear(); $('stick').classList.remove('on'); };
  window.addEventListener('blur', resetInput);
  const buzz = p => { try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(p); } catch { } };

  // ---------- feedback ----------
  function floater(text, cls = '', big) { const stack=$('floaters');if(stack.lastChild?.classList.contains('big')&&!big)return;stack.replaceChildren();const el = document.createElement('div'); el.className = 'fl ' + cls + (big ? ' big' : ''); el.textContent = text; $('floaters').appendChild(el); setTimeout(() => el.remove(), 1000); }
  let hintTimer = 0;
  function showHint(html, secs) { const h = $('hint'); h.innerHTML = html; h.classList.add('on'); hintTimer = secs; }
  function points(e){
    const xy=view.screenPoint(e.x,e.z);
    if(!xy)return;
    const el=document.createElement('i');el.className='points';el.textContent='+'+e.pts;
    el.style.left=xy[0]+'%';el.style.top=xy[1]+'%';frame.appendChild(el);
    setTimeout(()=>el.remove(),820);
  }
  function flash() { const f = $('flash'); f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 60); }
  function events() {
    if (mode === 'race' && s.over && !runResult) {
      runResult = settle(meta, s);
      save();
      overAt = performance.now();
    }
    for (const e of s.events) {
      view.event(e); audio.event(e);
      switch (e.type) {
        case 'count': { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = e.n; c.className = 'pop'; break; }
        case 'go': { const c = $('count'); c.className = ''; void c.offsetWidth; c.textContent = '开溜!'; c.className = 'pop go'; break; }
        case 'wreck': points(e);peak=Math.max(peak,e.combo);if(e.combo>1 && Math.hypot(e.x-s.player.x,e.z-s.player.z)<26)slow=.22; buzz(30); floater(e.combo > 1 ? `连环撞 ×${e.combo}!` : '撞毁一辆!', e.combo > 1 ? 't3' : 'gold', e.combo > 1); if (!meta.seen.wreck) { meta.seen.wreck = 1; save(); } break;
        case 'near': floater('擦边!', 'good'); break;
        case 'star': floater(`${'★'.repeat(e.stars)} 通缉升级!`, 't2', true); const st = $('stars'); st.classList.remove('pulse'); void st.offsetWidth; st.classList.add('pulse'); buzz([20, 30, 20]); break;
        case 'hurt': if (e.dmg > 6) { flash(); buzz(e.dmg > 20 ? 45 : 20); } break;
        case 'boost': buzz(15); floater(['', '喷!', '大喷!', '超级喷!'][e.tier], 't' + e.tier, e.tier > 1); break;
        case 'tier': buzz(8); break;
        case 'pad':floater('加速带！','t1');break;
        case 'guard':floater('防撞胎挡住了！','good');break;
        case 'shatter':floater('碎冰！','t1');break;
        case 'area':if(now-lastArea>2){floater(AREAS[e.area].name,'gold');lastArea=now}break;
        case 'pickup':
          if(ITEMS[e.kind]){
            const what=ITEMS[e.kind];
            floater(e.kind==='cell'?(s.stored?'多存一次技能！':'技能已就绪！'):what.name+' · '+what.label,'good');
          }
          if (e.kind === 'wrench') floater('修好了!', 'good'); if (e.kind === 'nitro') floater('氮气!', 't1'); break;
        case 'slip': floater('警车滑倒啦!', 'good'); break;
        case 'skill': buzz(25); floater({ cone: '甩冰淇淋!', bounce: '弹!', horn: '叭——!', dash: '割草冲刺!', shield: '泡泡罩!', magnet: '金币来!', rocket: '火箭起飞!', emp: '电磁脉冲!' }[e.kind] || '', 't2', true); break;
        case 'boing': floater('弹飞!', 'good'); break;
        case 'smash': if (e.byPlayer && Math.random() < 0.5) floater('+15', 'gold'); break;
        case 'over': buzz(e.reason === 'busted' ? [40, 60, 40] : [80]); resetInput(); break;
      }
    }
    s.events.length = 0;
  }
  let lastStars = 0;
  function hud() {
    const region=AREAS[s.area],way=$('way');
    $('district').textContent=region.name+'  ⤢';
    $('district').style.color=region.color;
    const text=s.t>0&&!s.over?directions(s.player,s.area):'';
    if(way.textContent!==text)way.textContent=text;
    way.hidden=!text;
    $('buff').textContent=[s.armor?'防撞胎':'',s.stored?'技能 +1':'',s.decoy?'替身 '+Math.ceil(s.decoy.t)+'s':'',s.frost>0?'冰冻 '+Math.ceil(s.frost)+'s':''].filter(Boolean).join(' · ');
    const p = s.player;
    if (s.stars !== lastStars) { $('stars').innerHTML = [1, 2, 3, 4, 5].map(i => STAR(i <= s.stars)).join(''); lastStars = s.stars; }
    $('time').textContent = Math.max(0, Math.floor(s.t)); $('coins').textContent = s.coins; $('score').textContent = Math.round(s.score);
    const hp = p.hp / p.maxHp; $('hp').style.width = (hp * 100).toFixed(0) + '%'; $('hp').parentElement.classList.toggle('low', hp < 0.3);
    view.alerts($('radar'));
    $('timer').textContent=s.skillT>0?Math.ceil(s.skillT):'';
    const cd = s.skillT / p.spec.skillCD; $('skillRing').style.strokeDashoffset = (283 * cd).toFixed(1);
    $('skill').classList.toggle('cool', s.skillT > 0); $('skill').classList.toggle('ready', s.skillT <= 0 && s.t > 0);
    $('bust').classList.toggle('on', s.bust > 0.15 && !s.over); $('bustFill').style.width = Math.min(100, s.bust / 1.8 * 100).toFixed(0) + '%';
    frame.classList.toggle('boost', p.boost > 0 && mode === 'race');

  }
  const mini = $('mini'), mg = mini.getContext('2d');
  function drawMini() {
    const p = s.player, R = 100, k = R / 115;
    mg.clearRect(0, 0, 200, 200); mg.save(); mg.beginPath(); mg.arc(100, 100, 100, 0, 7); mg.clip();
    mg.setTransform(1, 0, 0, 1, 100, 100); // north up, like the camera
    const tx = x => (x - p.x) * k, tz = z => (z - p.z) * k;
    for(const b of blocks){
      if(Math.abs(b.x0+18-p.x)>140||Math.abs(b.z0+18-p.z)>140)continue;
      mg.fillStyle=AREAS[b.area].color+'55';mg.fillRect(tx(b.x0),tz(b.z0),36*k,36*k);
    }
    drawLoop(mg,tx,tz,k);
    mg.fillStyle = '#ffffff22'; for (const b of buildings) mg.fillRect(tx(b.x - b.w / 2), tz(b.z - b.d / 2), b.w * k, b.d * k);
    mg.fillStyle = '#4fb2e8'; for (const c of circles) if (c.kind === 'lake') { mg.beginPath(); mg.arc(tx(c.x), tz(c.z), c.r * k, 0, 7); mg.fill(); }
    mg.strokeStyle = '#ffffff55'; mg.lineWidth = 3; mg.strokeRect(tx(-BOUND), tz(-BOUND), BOUND * 2 * k, BOUND * 2 * k);
    for (const q of s.pickups) if (q.kind !== 'coin') { mg.fillStyle = ITEMS[q.kind]?.color || (q.kind === 'wrench' ? '#7cf2a5' : '#5bb5ff'); mg.beginPath(); mg.arc(tx(q.x), tz(q.z), 5, 0, 7); mg.fill(); }
    for (const c of s.cops) { if (c.wrecked) continue; mg.fillStyle = Math.sin(performance.now() / 90 + c.id) > 0 ? '#ff4040' : '#3b7bff'; mg.beginPath(); mg.arc(tx(c.x), tz(c.z), 7, 0, 7); mg.fill(); }
    mg.restore();
    mg.save(); mg.translate(100, 100); mg.rotate(Math.PI - p.a); mg.fillStyle = '#ffd23f'; mg.beginPath(); mg.moveTo(0, -16); mg.lineTo(10, 10); mg.lineTo(0, 4); mg.lineTo(-10, 10); mg.closePath(); mg.fill(); mg.strokeStyle = '#5a2a00'; mg.lineWidth = 2; mg.stroke(); mg.restore();
  }

  // ---------- result ----------
  function showResult(res) {
    setMode('result');
    const why = $('why'); why.className = 'why' + (res.reason === 'busted' ? ' busted' : ''); why.textContent = res.reason === 'busted' ? '被抓住了!' : '车撞坏了!';
    $('badge').textContent=peak>=4?'连撞魔术师':res.stars>=5?'全城头号麻烦精':res.wrecks>=6?'拆车专家':res.time>35?'海湾漂移王':'街头小滑头';
    $('rscore').textContent = res.score;
    $('rearn').innerHTML = `<span>⏱ ${Math.floor(res.time)}″</span><span>${STAR(true)}×${res.stars}</span><span>💥 ${res.wrecks}</span><span class="tot"><i class="coin"></i>+${res.earned}</span>`.replace('⏱', '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="#3a2a50" stroke-width="2.4"/><path d="M12 13V9M10 3h4" stroke="#3a2a50" stroke-width="2.4" stroke-linecap="round"/></svg>').replace('💥', '<svg viewBox="0 0 24 24"><path d="M12 2l2 6 6-3-3 6 5 2-6 2 2 6-6-4-6 4 2-6-6-2 5-2-3-6 6 3z" fill="#ff7a1f"/></svg>');
    const un = peak?['最高连撞 ×'+peak]:[]; if (res.record) un.push('新纪录!'); for (const id of res.got) un.push('解锁：' + PAINTS.find(p => p.id === id).name);
    $('runlock').innerHTML = un.map(t => `<span>${t}</span>`).join('');
  }
  $('again').onclick = () => startRun();
  $('home').onclick = () => showTitle();
  $('rgarage').onclick = () => openGarage();

  // ---------- garage ----------
  let gTab = 'upgrade', gx = null, back = 'title', armed = null;
  function openGarage() { back = mode === 'result' ? 'result' : 'title'; audio.unlock(); setMode('garage'); view.garageCar(meta.car, meta.paint); renderGarage(); }
  $('gback').onclick = () => { if (back === 'result') setMode('result'); else showTitle(); };
  function renderGarage() {
    $('gCoins').textContent = meta.coins;
    $('tabs').innerHTML = [['upgrade', '改装'], ['paint', '涂装']].map(([id, n]) => `<button class="tab${id === gTab ? ' on' : ''}" data-t="${id}">${n}</button>`).join('');
    [...$('tabs').children].forEach(b => b.onclick = () => { gTab = b.dataset.t; armed = null; view.garageCar(meta.car, meta.paint); audio.event({ type: 'tap' }); renderGarage(); });
    const list = $('glist');
    if (gTab === 'upgrade') {
      list.className = 'list up';
      list.innerHTML = UPGRADES.map(u => { const lv = meta.gear[u.id], price = u.cost[lv]; return `<div class="upg"><span class="ic">${ICON[u.icon]}</span><div><b>${u.name}</b><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div><small>${price === undefined ? u.fx(lv) : lv ? u.fx(lv) + ' → ' + u.fx(lv + 1).replace(/^\S+ /, '') : '→ ' + u.fx(1)}</small></div>` + (price === undefined ? '<button class="buy max">MAX</button>' : `<button class="buy${meta.coins < price ? ' no' : ''}" data-u="${u.id}"><i class="coin"></i>${price}</button>`) + '</div>'; }).join('');
      list.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { if (buyUpgrade(meta, b.dataset.u)) { save(); audio.event({ type: 'buy' }); floater('升级!', 'good'); } else audio.event({ type: 'no' }); renderGarage(); });
    } else {
      list.className = 'list';
      const sw = { base: '#ff9ec7', mint: '#5fd3a8', sky: '#5bb5ff', grape: '#9b6bff', stripe: 'linear-gradient(90deg,#ff9ec7 0 34%,#fff 34% 44%,#ff9ec7 44% 56%,#fff 56% 66%,#ff9ec7 66%)', camo: 'radial-gradient(circle at 30% 30%,#3e5a2e 0 18%,#0000 19%),radial-gradient(circle at 70% 65%,#a4b56a 0 20%,#0000 21%),#6b8f4e', gold: 'linear-gradient(135deg,#fff3a8,#f5c542 45%,#c99212)', police: 'linear-gradient(180deg,#fff 0 50%,#ffd23f 50% 56%,#1d2b4f 56%)' };
      list.innerHTML = PAINTS.map(p => { const own = meta.paints.includes(p.id), worn = meta.paint === p.id; const pr = worn ? '<span class="pr ok">✓</span>' : own ? '<span class="pr ok">换上</span>' : p.price == null ? `<span class="pr">${p.goal === 'stars5' ? '★★★★★' : '撞毁 150'}</span>` : `<span class="pr"><i class="coin"></i>${p.price}</span>`; return `<button class="item${armed === p.id ? ' sel' : ''}${worn ? ' worn' : ''}${!own && p.price == null ? ' locked' : ''}" data-p="${p.id}"><span class="sw" style="background:${sw[p.id]}"></span><span>${p.name}</span>${pr}</button>`; }).join('');
      list.querySelectorAll('[data-p]').forEach(b => b.onclick = () => {
        const p = PAINTS.find(x => x.id === b.dataset.p), own = meta.paints.includes(p.id);
        if (armed !== p.id && meta.paint !== p.id) { armed = p.id; view.garageCar(meta.car, p.id); audio.event({ type: 'tap' }); renderGarage(); return; }
        if (own) { meta.paint = p.id; save(); audio.event({ type: 'buy' }); }
        else if (p.price != null && buyPaint(meta, p.id)) { save(); audio.event({ type: 'buy' }); floater('到手!', 'good'); }
        else { audio.event({ type: 'no' }); floater(p.price == null ? '还没解锁' : '金币不够', 'bad'); }
        armed = null; view.garageCar(meta.car, meta.paint); renderGarage();
      });
    }
  }

  // ---------- sound ----------
  function updateSound() { $('mute').innerHTML = ICON.sound(!muted); }
  $('mute').onclick = () => { muted = audio.toggle(); write(MUTE, muted ? '1' : '0'); updateSound(); };

  // ---------- loop ----------
  let lastArea=-10,stamp = 0, now = 0, crashes = 0, lastHud = 0, lastMini = 0;
  let quality = 2, slowFor = 0, fastFor = 0, raised = false, ema = 1 / 60;
  view.setQuality(quality);
  function watchFps(dt) {
    if (mode !== 'race' || dt <= 0 || dt > 0.25) return;
    ema += (dt - ema) * 0.05;
    if (ema > 1 / 40) { slowFor += dt; fastFor = 0; } else if (ema < 1 / 57) { fastFor += dt; slowFor = 0; } else slowFor = fastFor = 0;
    if (slowFor > 2 && quality > 0) { quality--; view.setQuality(quality); slowFor = 0; ema = 1 / 60; }
    if (fastFor > 10 && quality < 2 && !raised) { quality++; raised = true; view.setQuality(quality); fastFor = 0; }
  }
  function frameStep(dt) {
    if(atlas.open)return;
    now += dt;
    if (mode === 'garage') { view.drawGarage(dt); audio.tick(null, false); return; }
    if (mode === 'title') { view.title(dt,now); audio.tick(null,false);return; }
    const input = mode === 'race' ? { ...controls(), skill: skillQueued } : { steer: 0 };
    skillQueued = false;
    if(slow>0 && !s.over){slow-=dt;dt*=.52}
    step(s, dt, input);
    events();
    if (mode === 'race') {
      if (now - lastHud > 0.05) { hud(); lastHud = now; }
      if (now - lastMini > 0.1) { drawMini(); lastMini = now; }
      if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) { $('hint').classList.remove('on'); if (!meta.seen.steer) { meta.seen.steer = 1; save(); } } }
      if (runResult && performance.now() - overAt > 1500) showResult(runResult);
    }
    view.draw(dt, now, mode);
    audio.tick(s, mode === 'race' && s.t > -2);
  }
  function loop(ms) {
    requestAnimationFrame(loop);
    const dt = stamp ? Math.min((ms - stamp) / 1000, 0.1) : 0; stamp = ms;
    if(!atlas.open)watchFps(dt);
    if (document.hidden) return;
    try { frameStep(dt); } catch (err) { if (crashes++ < 5) console.error(err); }
  }
  document.addEventListener('visibilitychange', () => { stamp = 0; audio.pause(document.hidden||atlas.open); if (document.hidden) resetInput(); });
  window.addEventListener('resize', () => view.resize());
  new ResizeObserver(() => view.resize()).observe(frame);
  view.resize();

  if (dev) window.__sc = {
    meta, view, get s() { return s; }, save, controls: () => controls(), mode: () => mode,
    async play(sec = 10, skill = { err: 0.2, think: 1.2 }) { if (mode !== 'race') startRun(); const d = makeDriver(skill, 3); for (let t = 0; t < sec && !s.over; t += 1 / 60) { step(s, 1 / 60, s.t > 0 ? d(s) : {}); events(); } view.snap(); hud(); drawMini(); view.draw(1 / 60, now, mode); return { t: +s.t.toFixed(1), stars: s.stars, wrecks: s.wrecks, hp: Math.round(s.player.hp), over: s.over }; },
    frame(dt = 1 / 60) { frameStep(dt); },
    end() { s.player.hp = 0; step(s, 1 / 60, {}); s.over = true; s.reason = 'wrecked'; events(); overAt = -Infinity; frameStep(1 / 60); },
    give(n) { meta.coins += n; save(); if (mode === 'title') showTitle(); if (mode === 'garage') renderGarage(); },
    reset() { Object.assign(meta, freshMeta()); save(); showTitle(); },
    car(id) { if (!meta.cars.includes(id)) meta.cars.push(id); meta.car = id; save(); showTitle(); }, start: () => startRun(), garage: () => openGarage(), title: () => showTitle()
  };
  updateSound(); showTitle();
  requestAnimationFrame(loop);
}
try { run(); } catch (err) { console.error(err); const e = $('error'); e.hidden = false; e.textContent = '3D 场景没能启动，请换用支持 WebGL 的浏览器并打开硬件加速后刷新。'; }
