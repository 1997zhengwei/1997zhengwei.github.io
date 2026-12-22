import * as T from './vendor/three.module.js'
import { SONGS, BODY, TAIL } from './music.js'
import { LEVELS, KINDS, buildLevel } from './chart.js'
import { createAudio, buffer } from './audio.js'
import { createWorld, lanePos, DIR, STOP, THEMES } from './world.js'

const $ = s => document.querySelector(s), PI = Math.PI, sin = Math.sin, rnd = Math.random
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const GOOD = .2, PERFECT = .09, FLIGHT = 1.5, LOOK = 1.15
const LENGTH = { car: 2.25, taxi: 2.25, van: 2.3, icecream: 2.3, ambulance: 2.35, scooter: 1.7, bus: 4.2 }
const KEYS = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r' }

const UPGRADES = [
  { id: 'whistle', icon: '📣', name: '金哨子', desc: '判定放宽 12%', price: [200, 500, 1200] },
  { id: 'lucky', icon: '🧧', name: '招财红包', desc: '金币 +25%', price: [150, 350, 700, 1200] },
  { id: 'patient', icon: '😊', name: '好脾气司机', desc: '失误时堵得慢', price: [250, 600, 1200] },
]
const OUTFITS = [
  { id: 'police', icon: '👮', name: '交警', price: 0 }, { id: 'santa', icon: '🎅', name: '圣诞', price: 200 }, { id: 'chef', icon: '🍳', name: '大厨', price: 400 },
  { id: 'panda', icon: '🐼', name: '熊猫', price: 700 }, { id: 'astro', icon: '🚀', name: '宇航员', price: 1100 }, { id: 'cat', icon: '🐱', name: '招财猫', price: 1600 },
]

/* ---------- 存档 ---------- */
let save = { stars: [], best: [], level: 0, muted: false, coins: 0, upg: {}, outfits: ['police'], wear: 'police' }
try { save = Object.assign(save, JSON.parse(localStorage.road1 || '{}')) } catch { }
const store = () => { try { localStorage.road1 = JSON.stringify(save) } catch { } }
for (let i = 0; i < LEVELS.length; i++) { save.stars[i] ||= 0; save.best[i] ||= 0 }
const open = i => i === 0 || save.stars[i - 1] > 0
const up = id => save.upg[id] || 0
const affordable = () => UPGRADES.some(u => up(u.id) < u.price.length && save.coins >= u.price[up(u.id)]) || OUTFITS.some(o => !save.outfits.includes(o.id) && save.coins >= o.price)

/* ---------- 场景 ---------- */
let renderer
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('#err').hidden = false; throw e }
document.body.prepend(renderer.domElement)
const scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 1, 1, 120)
const world = createWorld(scene)
world.conductor.outfit(save.wear)
let ratio = Math.min(devicePixelRatio, 1.75), W = 400, H = 580
const camBase = new T.Vector3(0, 21, 14), camLook = new T.Vector3(0, 0, .6)
function size() {
  W = innerWidth; H = innerHeight
  renderer.setPixelRatio(Math.min(ratio, Math.sqrt(1700000 / (W * H))))
  renderer.setSize(W, H)
  cam.aspect = W / H
  cam.fov = clamp(2 * Math.atan(.29 / cam.aspect) * 180 / PI, 38, 70)
  cam.position.copy(camBase); cam.lookAt(camLook)
  cam.setViewOffset(W, H, 0, Math.round(H * .065), W, H)
  cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  world.uni.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * PI / 360))
}
const tmp = new T.Vector3()
function screen(v) { const p = tmp.copy(v).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H] }
const stopAt = n => STOP + LENGTH[n.kind] / 2
function markPos(n) {
  if (n.type === 'duck') return screen(new T.Vector3(0, .8, 5.6))
  const v = lanePos(n.dir, stopAt(n)); v.y = .8
  return screen(v)
}

/* ---------- 状态 ---------- */
let levelNo = open(save.level) && LEVELS[save.level] ? save.level : 0, S = null, au = null
let mode = 'home', t0 = 0, now = -9, step = -16, ai = 0, clock = 0, lastFrame = performance.now()
let score = 0, combo = 0, maxCombo = 0, hits = 0, perfects = 0, judged = 0, excite = .6, holding = null, earned = 0, banked = true
let win = 1, coinMul = 1, bonusAt = 0, bonusSwipes = 0, ambient = 0, parade = 0, failAt = 0, shake = 0, frames = 0, slow = 0
let live = [] // 路上正在跑的东西

function clearRoad() { for (const n of live) { n.v && world.free(n.v); n.f && n.f.free(); n.v = n.f = null } live = []; world.clear() }
function setLevel() { clearRoad(); S = buildLevel(levelNo); world.setTheme(levelNo) }

/* ---------- 声音 ---------- */
let warm = [['tick', 60], ['thud', 40], ['screech', 60], ['pea', 60], ['quack', 60], ['bell', 88], ['bell', 84]]
function queueSong() {
  const add = (v, m) => warm.push([v, m])
  for (let k = -16; k < (BODY + TAIL) * 4; k++) S.step(k, add, 1)
  for (const n of S.notes) { add(S.lead, n.m); add('horn', n.m > 76 ? n.m - 12 : n.m); add('bell', n.m + 12) }
}
function warmSome(ms) { const s = performance.now(); while (warm.length && performance.now() - s < ms) buffer(...warm.shift()) }
;(function idle() { if (mode === 'home') warmSome(8); setTimeout(idle, 30) })()
function ensureAudio() {
  if (!au) au = createAudio()
  au.ac.resume(); au.master.gain.value = save.muted ? 0 : .8
}
const sfx = (v, m, gain = 1, pan = 0, send = .4, delay = 0) => au.play(v, m, au.ac.currentTime + delay, gain, pan, send)

// 提前两百毫秒排伴奏；不用划的音自己唱，曲子始终听得出来
const voice = (v, m, t, gain, pan, send) => au.play(v, m, t0 + t, gain, pan, send)
function accompany() {
  const ct = au.ac.currentTime - t0
  while (step < (BODY + TAIL) * 4 && S.timeAt(step / 4) <= ct + .2) S.step(step++, voice, excite)
  while (ai < S.auto_.length && S.auto_[ai].t < ct + .2) {
    const n = S.auto_[ai++]
    au.play(S.lead, n.m, t0 + n.t, S.gain * .62, 0, .45)
  }
}
// 划中的那一下：主奏乐器 + 一声车喇叭
function sing(m, perfect, pan) {
  sfx(S.lead, m, S.gain, pan, .5); sfx('horn', m > 76 ? m - 12 : m, .06, pan, .3)
  if (perfect) sfx('bell', m + 12, .09, -pan, 1, .03)
}
const panOf = dir => dir === 'l' ? .5 : dir === 'r' ? -.5 : 0

/* ---------- 流程 ---------- */
function reset() {
  touches.clear()
  setLevel()
  now = -9; step = -16; ai = 0; score = combo = maxCombo = hits = perfects = judged = earned = bonusSwipes = 0
  excite = .6; holding = null; win = 1 + .12 * up('whistle'); coinMul = 1 + .25 * up('lucky'); shake = 0
}
function bank() { if (banked) return; banked = true; save.coins += Math.floor(earned); store() }
function start() {
  if (!open(levelNo)) return nudge($('#card'))
  ensureAudio(); bank(); au.newRun(); reset(); banked = false
  warm = []; queueSong(); warmSome(250)
  t0 = au.ac.currentTime + .15 - S.timeAt(-4); now = S.timeAt(-4) - .15
  mode = 'play'; show(); hud()
}
function home() { bank(); if (au) { au.newRun(); au.ac.resume() } mode = 'home'; reset(); show() }
let prevMode = 'play'
function pause() { if (mode !== 'play' && mode !== 'bonus') return; touches.clear(); prevMode = mode; mode = 'pause'; au.ac.suspend(); show() }
function resume() { au.ac.resume(); mode = prevMode; show() }
function fail() {
  mode = 'fail'; failAt = performance.now(); holding = null; au.newRun()
  sfx('screech', 60, .5); sfx('thud', 40, .8, 0, .4, .25)
  for (const d of ['u', 'd', 'l', 'r']) world.puff(lanePos(d, STOP), 0x777788, 18)
  say('堵死啦…', W / 2, H * .38, 'bad')
}
function startBonus() {
  mode = 'bonus'; bonusAt = au.ac.currentTime; holding = null; parade = 0; hud()
  for (let i = 0; i < 8; i++) sfx('bell', [72, 76, 79, 84, 79, 84, 88, 91][i], .3, 0, 1, i * .11)
  sfx('crash', 60, .3)
  show(); $('#free').hidden = false
}
function results(won) {
  mode = 'end'
  const total = S.targets.length, rate = hits / total
  const stars = !won ? 0 : rate >= .95 && perfects >= total * .5 ? 3 : rate >= .85 ? 2 : 1
  const fresh = score > save.best[levelNo], first = won && save.stars[levelNo] === 0
  if (won) earned += (40 + levelNo * 20 + stars * 20) * coinMul
  save.best[levelNo] = Math.max(score, save.best[levelNo]); save.stars[levelNo] = Math.max(stars, save.stars[levelNo])
  const got = Math.floor(earned); bank(); store()
  $('#stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '堵车了'
  $('#total').textContent = score
  $('#detail').textContent = (won ? '' : '撑到 ' + Math.round(clamp(now / S.timeAt(BODY)) * 100) + '% · ') + '放行 ' + hits + '/' + total + ' · 连中 ' + maxCombo + (fresh && won ? ' · 新纪录' : '')
  $('#earn').textContent = '+' + got
  $('#gift').hidden = !first
  $('#gift').textContent = levelNo + 1 < LEVELS.length ? '✦ 新路口 · ' + LEVELS[levelNo + 1].name : '✦ 全城畅通'
  const next = won && levelNo + 1 < LEVELS.length
  $('#next').hidden = !next
  if (next) $('#next').textContent = '▶ ' + LEVELS[levelNo + 1].name
  $('#again').className = next ? '' : 'main'
  $('#toShop').classList.toggle('dot', affordable())
  show()
}

/* ---------- 判定 ---------- */
function coins(n) { earned += n * coinMul; $('#purse').textContent = Math.floor(earned) }
function good(n, perfect, word) {
  judged++; hits++; combo++; if (perfect) perfects++
  maxCombo = Math.max(maxCombo, combo)
  excite = clamp(excite + (perfect ? .045 : .03))
  const gold = n.kind === 'ambulance' && n.type === 'car'
  score += Math.round((perfect ? 100 : 60) * (1 + Math.min(4, Math.floor(combo / 10)) * .25) * (gold ? 2 : 1))
  coins((perfect ? 2 : 1) + Math.floor(combo / 20) + (gold ? 5 : 0))
  const [x, y] = markPos(n)
  say(word || (gold ? '让行！' : perfect ? '漂亮！' : '走你'), x, y, perfect ? 'gold' : '')
  if (combo % 10 === 0) { say('连中 ' + combo, W / 2, H * .7, 'big'); world.conductor.spin(); for (const sx of [-1, 1]) for (const sz of [-1, 1]) world.confetti(tmp.set(sx * 4, 0, sz * 4), 0xff5a7a, 18, 1.2) }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(perfect ? 16 : 9)
  hud()
}
function bad(n, word) {
  n.state = 2; n.age = 0; judged++; combo = 0
  excite = clamp(excite - .11 * (1 - .22 * up('patient')))
  const at = n.type === 'duck' ? tmp.set(0, 0, 5.6) : lanePos(n.dir, n.d ?? stopAt(n), tmp)
  world.puff(at, n.type === 'duck' ? 0xffffff : 0x8a8a9a, 14); shake = .3
  if (n.type === 'duck') { sfx('quack', 60, .5); sfx('quack', 60, .4, 0, .4, .14) } else sfx('screech', 60, .22, panOf(n.dir))
  sfx('thud', 40, .45)
  const [x, y] = markPos(n)
  say(word, x, y, 'bad'); say('💢', x, y - 46, 'big'); hud()
  if (excite <= 0) fail()
}
const windowFor = n => GOOD * win * (n.b < 8 && levelNo === 0 ? 1.3 : 1)
function release_(n, perfect) {
  n.state = 1
  const p = lanePos(n.dir, n.d ?? stopAt(n), tmp)
  world.confetti(p, DIR[n.dir].color, perfect ? 22 : 12, perfect ? 1 : .7)
}
function swipe(dir, when, id) {
  if (mode === 'bonus') return party(dir)
  if (mode !== 'play') return
  steer(dir); world.conductor.point(dir); world.light(dir)
  let match = null, other = null
  for (const n of S.targets) {
    if (n.state !== 0 || n.type === 'duck') continue
    const off = Math.abs(n.t - when)
    if (off > windowFor(n)) continue
    if (n.dir === dir) { if (!match || off < Math.abs(match.t - when)) match = n }
    else if (!other || off < Math.abs(other.t - when)) other = n
  }
  if (!match) {
    sfx('tick', 60, .2)
    if (other) { combo = 0; excite = clamp(excite - .02, .05); sfx('thud', 40, .25); const [x, y] = markPos(other); say('上滑或顺箭头滑', x, y, 'bad'); hud() }
    return
  }
  const n = match, perfect = Math.abs(n.t - when) <= PERFECT * win
  if (n.type === 'bus') {
    n.state = 3; holding = { n, id, perfect }
    n.from = n.d ?? stopAt(n)
    sfx(S.lead, n.m, S.gain, panOf(dir), .5); sfx('horn', n.m > 76 ? n.m - 12 : n.m, .2, panOf(dir)); return
  }
  release_(n, perfect); sing(n.m, perfect, panOf(dir))
  if (n.kind === 'ambulance') { sfx('bell', 88, .3, 0, 1, .08); sfx('bell', 84, .3, 0, 1, .2) }
  good(n, perfect)
}
function whistle(when) {
  if (mode !== 'play') return false
  const n = S.targets.find(n => n.state === 0 && n.type === 'duck' && Math.abs(n.t - when) <= windowFor(n))
  if (!n) return false
  const perfect = Math.abs(n.t - when) <= PERFECT * win
  n.state = 1; steer('duck'); world.conductor.whistle()
  sfx('pea', 60, .34); sing(n.m, perfect, 0); sfx('quack', 60, .3, 0, .4, .16); sfx('quack', 60, .22, 0, .4, .32)
  world.confetti(tmp.set(0, 0, 5.6), 0xffdc3a, 20); coins(3); good(n, perfect, '鸭队通过！')
  return true
}
function letGo(id) {
  if (mode !== 'play' || !holding || (id !== undefined && id !== holding.id)) return
  const n = holding.n
  if ((now - n.t) / (n.end - n.t) >= .55) finishHold()
  else { holding = null; bad(n, '松早了') }
}
function finishHold() {
  const { n, perfect } = holding; holding = null
  release_(n, true); sing(n.m, true, panOf(n.dir)); sfx('horn', n.m > 76 ? n.m - 12 : n.m, .18, 0, .4, .16)
  coins(5); good(n, perfect, '全车通过！')
}
// 下班时间：随便划，划哪边哪边过车
function party(dir) {
  if (au.ac.currentTime - bonusAt < .5 || bonusSwipes > 60) return
  bonusSwipes++
  steer(dir); world.conductor.point(dir); world.light(dir)
  const n = passing(dir, KINDS[bonusSwipes % KINDS.length], 16)
  world.confetti(lanePos(n.dir, STOP, tmp), DIR[dir].color, 18)
  const m = [72, 74, 76, 79, 81, 84, 79, 76][bonusSwipes % 8]
  sfx('horn', m, .16, panOf(dir)); sfx('bell', m, .25, 0, 1)
  if (bonusSwipes <= 30) coins(1)
  score += 20; hud()
}
function passing(dir, kind, speed) {
  const n = { dir, kind, type: 'show', state: 1, d: 11, speed }
  live.push(n); return n
}

/* ---------- 车和鸭子跑起来 ---------- */
function traffic(dt) {
  if (mode === 'play') for (const n of S.targets) {
    const lead = n.t - now
    if (lead > FLIGHT + (n.type === 'duck' ? .9 : 0)) break
    if (!n.v && !n.f && !n.gone) live.push(n)
    if (n.type === 'duck') n.f ||= n.gone ? null : world.ducks()
  }
  for (let i = live.length - 1; i >= 0; i--) {
    const n = live[i], lead = n.t - now
    if (n.type === 'duck') {
      if (!n.f) n.f = world.ducks()
      if (n.state === 0) n.x = 1.4 - lead * 3.4
      else n.x += dt * (n.state === 1 ? 6 : 3.4)
      n.f.set(n.x, clock, n.state === 1)
      if (n.x > 13) { n.f.free(); n.f = null; n.gone = true; live.splice(i, 1) }
      continue
    }
    if (!n.v) n.v = world.take(n.kind, n.dir)
    let jitter = 0
    if (n.state === 0) n.d = stopAt(n) + Math.max(0, lead) * DIR[n.dir].speed
    else if (n.state === 3) n.d = n.from + (-stopAt(n) - n.from) * clamp((now - n.t) / (n.end - n.t))
    else if (n.state === 1) n.d -= dt * (n.speed || 17)
    else { n.age += dt; if (n.age < .3) jitter = sin(n.age * 90) * .12; else n.d -= dt * 11 }
    const g = n.v.g
    lanePos(n.dir, n.d, g.position); g.position.x += n.dir === 'u' || n.dir === 'd' ? jitter : 0; g.position.z += n.dir === 'l' || n.dir === 'r' ? jitter : 0
    g.position.y = Math.abs(sin(clock * 14 + i)) * .045
    const k = n.state === 1 && n.type !== 'show' ? 1.08 : 1
    g.scale.set(k, 2 - k, k)
    if (g.userData.siren) g.userData.siren.forEach((s, j) => s.visible = (Math.floor(clock * 8) + j) % 2 === 0)
    if (n.state === 1 && n.d > -2 && rnd() < dt * 30) world.add(g.position.x, .4, g.position.z, (rnd() - .5), .6, (rnd() - .5), 0xd8dcec, .34, .35, -1, 2)
    if (n.state === 3 && rnd() < dt * 40) world.add(g.position.x + (rnd() - .5) * 2, 1.8, g.position.z + (rnd() - .5), (rnd() - .5) * 2, 3, (rnd() - .5) * 2, 0xffe060, .26, .5, 4, 1)
    if (n.d < -15) { world.free(n.v); n.v = null; n.gone = true; live.splice(i, 1) }
  }
}

/* ---------- 界面 ---------- */
function say(text, x, y, kind = '') {
  const el = document.createElement('div'); el.className = 'word ' + kind; el.textContent = text
  el.style.left = clamp(x, 70, W - 70) + 'px'; el.style.top = Math.max(150, y) + 'px'; document.body.append(el)
  el.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.8)' }, { opacity: 1, transform: 'translate(-50%,-90%) scale(1)', offset: .2 }, { opacity: 1, offset: .65 }, { opacity: 0, transform: 'translate(-50%,-170%) scale(1)' }], { duration: kind === 'big' ? 900 : 600, fill: 'forwards' }).onfinish = () => el.remove()
}
function nudge(el) { el.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '8px' }, { translate: '0' }], 260) }
function hud() {
  $('#score').textContent = score
  $('#purse').textContent = Math.floor(earned)
  $('#combo').innerHTML = combo > 1 && mode === 'play' ? combo + '<small>连中</small>' : ''
  $('#meter i').style.width = excite * 100 + '%'
  $('#meter').classList.toggle('low', excite < .3)
}
const helm = $('#helm'), rim = $('#rim'), signal = $('#signal'), quack = $('#quack')
function cue(dir, hot) {
  helm.classList.toggle('hot',hot)
  if (helm.dataset.dir === dir) return
  helm.dataset.dir = dir
  helm.style.setProperty('--cue',DIR[dir]?.css || '#ffda49')
  signal.style.display = dir === 'duck' ? 'none' : ''
  quack.style.display = dir === 'duck' ? '' : 'none'
  signal.style.transform = 'rotate(' + (DIR[dir]?.angle || 0) + 'deg)'
}
let turn
function steer(dir) {
  const angle = {l:-62,r:62,d:100,u:0,duck:0}[dir]
  turn?.cancel()
  turn = rim.animate([{transform:'none'},{transform:'rotate('+angle+'deg) scale(1.09)',offset:.29},{transform:'none'}],{duration:320,easing:'ease-out'})
}
function show() {
  helm.hidden = mode !== 'play' && mode !== 'bonus'
  cue('u',false)
  const inGame = mode !== 'home'
  $('#home').hidden = inGame
  $('#hud').hidden = !inGame
  $('#pause').hidden = !(mode === 'play' || mode === 'bonus')
  $('#paused').hidden = mode !== 'pause'
  $('#result').hidden = mode !== 'end'
  $('#free').hidden = mode !== 'bonus'
  if (mode !== 'play') { for (const e of marks) e.style.display = 'none'; $('#hint').hidden = true }
  if (mode === 'home') {
    const i = levelNo, o = open(i)
    $('#name').textContent = (o ? '' : '🔒 ') + LEVELS[i].name
    $('#info').textContent = '《' + SONGS[i].title + '》' + SONGS[i].style + ' ' + '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i])
    $('#card').classList.toggle('shut', !o)
    $('#go span').textContent = o ? '点一下开工' : '先指挥好《' + LEVELS[i - 1].name + '》'
    $('#wallet').textContent = save.coins
    $('#shopBtn').classList.toggle('dot', affordable())
  }
}
function drawShop() {
  $('#wallet2').textContent = save.coins
  $('#upgrades').innerHTML = UPGRADES.map(u => {
    const l = up(u.id), full = l >= u.price.length
    return `<div class="row"><i>${u.icon}</i><div><b>${u.name}</b><small>${u.desc}</small><s>${u.price.map((p, k) => `<u class="${k < l ? 'on' : ''}"></u>`).join('')}</s></div><button data-u="${u.id}" class="${full ? 'full' : save.coins >= u.price[l] ? 'can' : ''}">${full ? '满' : u.price[l]}</button></div>`
  }).join('')
  $('#outfits').innerHTML = OUTFITS.map(o => {
    const own = save.outfits.includes(o.id)
    return `<button data-o="${o.id}" class="${save.wear === o.id ? 'on' : own || save.coins >= o.price ? '' : 'shut'}"><i>${o.icon}</i><b>${o.name}</b><em>${save.wear === o.id ? '✓' : own ? '换上' : o.price}</em></button>`
  }).join('')
}
let shopFrom = 'home'
function openShop() { shopFrom = mode; drawShop(); $('#shop').hidden = false; $('#result').hidden = true }
function closeShop() { $('#shop').hidden = true; if (shopFrom === 'end') { $('#result').hidden = false; $('#toShop').classList.toggle('dot', affordable()) } else show() }

/* 停车点上的提示圈 */
const marks = Array.from({ length: 6 }, () => { const e = document.createElement('div'); e.className = 'mark'; e.innerHTML = '<b></b><i></i><svg viewBox="-12 -12 24 24"><path d="M0-10 9 0H4v9h-8V0h-5Z"/></svg><em>🦆</em><span></span>'; $('#marks').append(e); return e })
function drawMarks() {
  let k = 0, hint = ''
  let hot = false, direction = 'u'
  for (const n of S.targets) {
    const lead = n.t - now
    if (lead > LOOK) break
    if (n.state !== 0 && n.state !== 3) continue
    if (!hint && n.state === 0) {
      direction = n.type === 'duck' ? 'duck' : n.dir
      hot = Math.abs(lead) < .11
      if (n.type === 'duck') hint = '鸭队来了 · 上滑或轻点吹哨'
      if (n.type === 'bus') hint = '公交车 · 上滑或顺箭头滑一次'
      if (!hint) hint = '全屏上滑 · 顺箭头滑 · 点圆心'
    }
    if (k >= marks.length) continue
    const e = marks[marks.length - 1 - k++], [x, y] = markPos(n), duck = n.type === 'duck'
    e.style.display = 'block'
    e.className = 'mark ' + n.type + (Math.abs(lead) < .11 ? ' hot' : '') + (n.state === 3 ? ' on' : '') + (n.kind === 'ambulance' ? ' gold' : '')
    e.style.transform = `translate(${x}px,${y}px)`
    e.style.zIndex = 20 - k
    e.style.opacity = clamp((LOOK - lead) * 3.5) * (k > 2 ? .5 : 1)
    e.style.setProperty('--c', duck ? '#fff' : DIR[n.dir].css)
    e.style.setProperty('--p', (n.state === 3 ? clamp((now - n.t) / (n.end - n.t)) : 0) * 360 + 'deg')
    e.children[0].style.transform = `scale(${1 + clamp(lead / LOOK) * 1.5})`
    e.children[2].style.transform = `rotate(${duck ? 0 : DIR[n.dir].angle}deg)`
    e.children[4].textContent = duck ? '吹哨' : n.type === 'bus' ? (n.state === 3 ? '通行中' : '公交车') : ''
  }
  for (let i = 0; i < marks.length - k; i++) marks[i].style.display = 'none'
  cue(direction, hot)
  const label = $('#hint')
  label.hidden = false
  const text = hint || '全屏上滑 · 顺箭头滑 · 点圆心'
  if (label.textContent !== text) label.textContent = text
  label.classList.toggle('hot', hot)
}
function ringAt(x, y, when) {
  let best = null, near = 56
  for (const n of S.targets) {
    if (n.state !== 0 || n.type === 'duck' || Math.abs(n.t - when) > windowFor(n)) continue
    const [mx, my] = markPos(n), d = Math.hypot(mx - x, my - y)
    if (d < near) { near = d; best = n }
  }
  return best
}

const latency = () => au ? clamp(au.ac.outputLatency || au.ac.baseLatency || 0, 0, .12) : 0

function update(dt, stamp) {
  if (mode === 'play') {
    now = au.ac.currentTime - t0 - latency()
    warmSome(3); accompany()
    for (const n of S.targets) {
      if (mode !== 'play' || n.t > now) break
      if (n.state === 0 && now > n.t + windowFor(n)) bad(n, n.type === 'duck' ? '鸭子急了' : '堵住啦')
    }
    if (holding && now >= holding.n.end) finishHold()
    if (mode === 'play' && now >= S.timeAt(BODY)) startBonus()
  } else if (mode === 'bonus') {
    now = au.ac.currentTime - t0
    accompany()
    const e = au.ac.currentTime - bonusAt
    parade -= dt
    if (parade <= 0 && e < 7) {
      parade = .42
      const dir = 'urdl'[Math.floor(e * 2.4) % 4]
      passing(dir, KINDS[Math.floor(rnd() * KINDS.length)], 9); world.light(dir)
      world.confetti(tmp.set((rnd() - .5) * 9, 2, (rnd() - .5) * 12), DIR[dir].color, 24, 1.1)
    }
    if (e > 8) results(true)
  } else if (mode === 'home' || mode === 'end' || mode === 'fail') {
    if (mode === 'fail' && stamp - failAt > 1300) results(false)
    ambient -= dt
    if (ambient <= 0 && mode !== 'fail') { ambient = .9 + rnd() * .9; passing('urdl'[Math.floor(rnd() * 4)], KINDS[Math.floor(rnd() * KINDS.length)], 5 + rnd() * 2) }
  }
}

function frame(stamp) {
  requestAnimationFrame(frame)
  const dt = clamp((stamp - lastFrame) / 1000, 0, .05); lastFrame = stamp
  if (mode === 'pause') { renderer.render(scene, cam); return }
  clock += dt
  update(dt, stamp)
  traffic(dt)
  const inSong = mode === 'play' || mode === 'bonus'
  const beat = inSong ? S.beatAt(now) : clock * 1.8
  const hype = mode === 'bonus' ? 1 : mode === 'fail' ? 0 : mode === 'play' ? excite * .9 + clamp(combo / 40) * .25 : .7
  world.update(dt, clock, beat, hype)
  // 镜头跟着拍子轻轻呼吸
  shake *= Math.exp(-dt * 9)
  const breathe = 1 - Math.exp(-((beat % 1 + 1) % 1) * 5) * .007 * (inSong ? 1 : 0)
  cam.position.copy(camBase).multiplyScalar(breathe); cam.position.x += sin(clock * 70) * shake
  if (mode === 'play') drawMarks()
  if (inSong) $('#prog i').style.width = clamp(now / S.timeAt(BODY)) * 100 + '%'
  renderer.render(scene, cam)
  if (mode === 'play') { frames++; slow += dt; if (frames === 90) { if (slow > 2.1 && ratio > .9) { ratio *= .8; size() } frames = 0; slow = 0 } }
}

/* ---------- 操作：划方向；点一下吹哨 ---------- */
const touches = new Map()
const eventTime = e => au.ac.currentTime - t0 - latency() - clamp((performance.now() - e.timeStamp) / 1000, 0, .08)
function gesture(dir, when) {
  if (mode === 'play' && dir === 'u') {
    let nearest, distance = Infinity
    for (const n of S.targets) {
      const off = Math.abs(n.t - when)
      if (n.state === 0 && off <= windowFor(n) && off < distance) {
        nearest = n; distance = off
      }
    }
    if (nearest?.type === 'duck') return whistle(when)
    if (nearest) dir = nearest.dir
  }
  // 触屏的公交车沿用原来的过车时长，由节拍结束判定。
  swipe(dir, when, null)
}
addEventListener('pointerdown', e => {
  blocked.delete(e.pointerId)
  if (e.button !== 0 || e.target.closest('#result,#paused,#shop,#card')) return
  const button = e.target.closest('button')
  if (mode === 'home' && !button) { e.preventDefault(); start(); return }
  if (mode !== 'play' && mode !== 'bonus') return
  if (!button) e.preventDefault()
  e.target.setPointerCapture?.(e.pointerId)
  touches.set(e.pointerId, {x:e.clientX, y:e.clientY, when:eventTime(e), horn:e.target.id === "horn", button})
})
function track(e) {
  const p = touches.get(e.pointerId)
  if (!p || p.used) return
  const dx = e.clientX - p.x, dy = e.clientY - p.y
  if (Math.hypot(dx,dy) < 18) return
  p.used = true
  const dir = -dy >= Math.abs(dx)*.75 ? 'u' : Math.abs(dx)>Math.abs(dy) ? (dx>0?'r':'l') : 'd'
  gesture(dir,eventTime(e))
}
addEventListener('pointermove', track)
const blocked = new Set()
addEventListener('pointerup', e => {
  track(e)
  const p = touches.get(e.pointerId)
  touches.delete(e.pointerId)
  if (!p) return
  if (p.button && p.used) {
    blocked.add(e.pointerId)
    setTimeout(()=>blocked.delete(e.pointerId),400)
  }
  if (p.button || p.used) return
  if (p.horn) return gesture('u',p.when)
  if (mode !== 'play') return
  const ring = ringAt(p.x,p.y,p.when)
  if (ring) swipe(ring.dir,p.when,null)
  else whistle(p.when)
})
addEventListener('click', e => {
  if (blocked.delete(e.pointerId)) { e.stopImmediatePropagation(); e.preventDefault() }
},true)
addEventListener('pointercancel', e => touches.delete(e.pointerId))
addEventListener('contextmenu', e => e.preventDefault())
// 手机浏览器要等手指抬起才允许出声
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (au && mode !== 'pause' && au.ac.state !== 'running') au.ac.resume() }, true)
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (mode === 'pause') resume(); else pause(); return }
  if (e.repeat || !$('#shop').hidden) return
  if (mode === 'home' && e.code === 'Space') { e.preventDefault(); start(); return }
  if (KEYS[e.code]) { e.preventDefault(); swipe(KEYS[e.code], now, e.code) }
  if (e.code === 'Space') { e.preventDefault(); whistle(now) }
})
addEventListener('keyup', e => letGo(e.code))
addEventListener('resize', size)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

$('#pause').onclick = pause
$('#resume').onclick = resume
$('#quit').onclick = home
$('#again').onclick = start
$('#next').onclick = () => { levelNo++; save.level = levelNo; store(); start() }
$('#back').onclick = home
const pick = d => { levelNo = (levelNo + d + LEVELS.length) % LEVELS.length; save.level = levelNo; store(); reset(); show() }
$('#prev').onclick = () => pick(-1)
$('#fwd').onclick = () => pick(1)
$('#shopBtn').onclick = openShop
$('#toShop').onclick = openShop
$('#closeShop').onclick = closeShop
function buy(ok) { ensureAudio(); if (ok) { sfx('bell', 84, .4); sfx('bell', 88, .3, 0, 1, .09) } else sfx('thud', 40, .4) }
$('#upgrades').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const u = UPGRADES.find(u => u.id === b.dataset.u), l = up(u.id)
  if (l >= u.price.length || save.coins < u.price[l]) { nudge(b); buy(false); return }
  save.coins -= u.price[l]; save.upg[u.id] = l + 1; store(); buy(true); drawShop()
}
$('#outfits').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const o = OUTFITS.find(o => o.id === b.dataset.o)
  if (!save.outfits.includes(o.id)) {
    if (save.coins < o.price) { nudge(b); buy(false); return }
    save.coins -= o.price; save.outfits.push(o.id)
  }
  save.wear = o.id; store(); buy(true); drawShop(); world.conductor.outfit(o.id); world.conductor.spin()
}
function soundIcon() { $('#waves').setAttribute('d', save.muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14') }
$('#sound').onclick = () => { save.muted = !save.muted; store(); if (au) au.master.gain.value = save.muted ? 0 : .8; soundIcon() }

size(); soundIcon(); reset(); show(); requestAnimationFrame(frame)
