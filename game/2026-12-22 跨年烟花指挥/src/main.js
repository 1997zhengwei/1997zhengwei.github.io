import * as T from './vendor/three.module.js'
import { SONGS, buildSong, BODY } from './songs.js'
import { createAudio, buffer } from './audio.js'
import { createFx, WATER } from './fx.js'
import { createCity } from './city.js'

const $ = s => document.querySelector(s), PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, rnd = Math.random
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const GOOD = .19, PERFECT = .085, FLIGHT = 1.15
const COLORS = [0xff4d6d, 0xffd34a, 0x4de1ff, 0x8cff66, 0xd47bff, 0xff8a3a, 0xff7ad0, 0x6aa2ff]

const LEVELS = [
  { name: '江滩倒数', song: 1, bpm: [92, 126] },
  { name: '雪城灯火', song: 2, bpm: [96, 134] },
  { name: '欢乐广场', song: 0, bpm: [100, 142] },
  { name: '月下水城', song: 3, bpm: [84, 122] },
  { name: '不夜之城', song: 4, bpm: [98, 144] },
]
const UPGRADES = [
  { id: 'baton', icon: '✨', name: '金指挥棒', desc: '判定放宽 12%', price: [200, 500, 1200] },
  { id: 'lucky', icon: '🧧', name: '招财红包', desc: '金币 +25%', price: [150, 350, 700, 1200] },
  { id: 'crowd', icon: '🎈', name: '铁杆观众', desc: '失误时人气掉得少', price: [250, 600, 1200] },
]
const SHAPES = [
  { id: 'peony', name: '牡丹', icon: '🌸', price: 0 }, { id: 'ring', name: '光环', icon: '⭕', price: 0 }, { id: 'double', name: '双层', icon: '🎯', price: 0 },
  { id: 'heart', name: '爱心', icon: '❤️', price: 200 }, { id: 'star', name: '星星', icon: '⭐', price: 400 }, { id: 'willow', name: '金柳', icon: '🌾', price: 700 },
  { id: 'smile', name: '笑脸', icon: '😊', price: 1100 }, { id: 'flower', name: '花轮', icon: '🏵️', price: 1600 },
]

/* ---------- 存档 ---------- */
let save = { stars: [], best: [], level: 0, muted: false, coins: 0, upg: {}, shapes: ['peony', 'ring', 'double'] }
try { save = Object.assign(save, JSON.parse(localStorage.nye1 || '{}')) } catch { }
const store = () => { try { localStorage.nye1 = JSON.stringify(save) } catch { } }
for (let i = 0; i < LEVELS.length; i++) { save.stars[i] ||= 0; save.best[i] ||= 0 }
const open = i => i === 0 || save.stars[i - 1] > 0
const up = id => save.upg[id] || 0
const affordable = () => UPGRADES.some(u => up(u.id) < u.price.length && save.coins >= u.price[up(u.id)]) || SHAPES.some(s => !save.shapes.includes(s.id) && save.coins >= s.price)

/* ---------- 场景 ---------- */
let renderer
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('#err').hidden = false; throw e }
document.body.prepend(renderer.domElement)
const scene = new T.Scene(), cam = new T.PerspectiveCamera(62, 1, .3, 300)
const city = createCity(scene), fx = createFx(scene)
let ratio = Math.min(devicePixelRatio, 1.75)
function size() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(ratio, Math.sqrt(1700000 / (w * h))))
  renderer.setSize(w, h)
  cam.aspect = w / h
  cam.fov = clamp(2 * Math.atan(.42 / cam.aspect) * 180 / PI, 56, 74)
  cam.position.set(0, 2.5, 10); cam.lookAt(0, 7.5, -22)
  cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  fx.uni.scale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * PI / 360))
}
// 屏幕上的一点落到指定深度的平面上
function worldAt(u, v, z = -22) {
  const p = new T.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(cam).sub(cam.position)
  return p.multiplyScalar((z - cam.position.z) / p.z).add(cam.position)
}

/* ---------- 谱面：从旋律里挑出要点的音 ---------- */
function buildLevel(no) {
  const L = LEVELS[no]
  SONGS[L.song].bpm = L.bpm
  const S = buildSong(L.song)
  const pitches = S.notes.map(n => n.m), lo = Math.min(...pitches), hi = Math.max(...pitches)
  const targets = [], taken = new Set()
  let lastT = -9, busy = -9, section = -1, gotHold = false, gotSwipe = false, pu = .5, pv = .36
  S.notes.forEach((n, i) => {
    const sec = Math.floor(n.b / 16)
    if (sec !== section) { section = sec; gotHold = gotSwipe = false }
    if (n.b < 0 || n.b >= BODY || n.b % 1 || n.t < busy) return
    const gap = [.95, .8, .68, .58, .5][Math.min(4, sec)] - no * .025
    if (n.t - lastT < gap) return
    let type = 'tap', end
    if (!gotSwipe && n.b % 16 >= 12 && sec >= (no ? 0 : 1) && n.t - lastT > .7) { type = 'swipe'; gotSwipe = true; busy = n.t + .75 }
    else if (!gotHold && n.dur >= 2 && sec >= 0) { type = 'hold'; gotHold = true; end = S.timeAt(n.b + n.dur); busy = end + .35 }
    // 位置跟着音高走，相邻两个隔开一点，又不至于够不着
    const k = (n.m - lo) / (hi - lo || 1), side = targets.length % 2 ? 1 : -1
    let u = clamp(.5 + (k - .5) * .5 + side * .13 + sin(n.b * 1.7) * .08, .14, .86), v = clamp(.46 - k * .2 + sin(n.b * .9) * .07, .24, .52)
    if (Math.hypot(u - pu, (v - pv) * 1.4) < .2) u = clamp(u + (u > .5 ? -.26 : .26), .14, .86)
    pu = u; pv = v; lastT = n.t
    const t = { t: n.t, b: n.b, m: n.m, type, end, u, v, state: 0, color: COLORS[((n.m % 12) + 12) % 8] }
    if (type === 'swipe') {
      const dir = sec % 2 ? -1 : 1
      t.pts = [0, 1, 2, 3, 4].map(j => ({ u: .5 + dir * (-.34 + j * .17), v: .38 - sin(j / 4 * PI) * .09 + (sec % 3) * .02 }))
      t.u = t.pts[2].u; t.v = t.pts[2].v
    }
    targets.push(t); taken.add(i)
  })
  return { ...S, level: no, targets, auto_: S.notes.filter((n, i) => !taken.has(i) && n.b < BODY), title: SONGS[L.song].title }
}

/* ---------- 状态 ---------- */
let levelNo = open(save.level) && LEVELS[save.level] ? save.level : 0, S = null, au = null
let mode = 'home', t0 = 0, now = -9, step = -8, ai = 0, clock = 0, lastFrame = performance.now()
let score = 0, combo = 0, maxCombo = 0, hits = 0, perfects = 0, judged = 0, excite = .6, holding = null, shapeAt = 0, earned = 0, banked = true
let win = 1, coinMul = 1, bonusAt = 0, bonusTaps = 0, bonusStep = 0, ambient = 0, failAt = 0, frames = 0, slow = 0
const flash = new T.Color(0, 0, 0)

function setLevel() { S = buildLevel(levelNo); city.setNight(levelNo); place() }
function place() {
  if (!S) return
  for (const n of S.targets) {
    n.p = worldAt(n.u, n.v)
    if (n.pts) for (const q of n.pts) q.p = worldAt(q.u, q.v)
    const b = city.barges.reduce((a, c) => Math.abs(c.position.x - n.p.x * .7) < Math.abs(a.position.x - n.p.x * .7) ? c : a)
    n.from = new T.Vector3(b.position.x, WATER + .8, b.position.z)
  }
}

/* ---------- 声音 ---------- */
let warm = [['boom', 60], ['crack', 60], ['whistle', 60], ['tick', 60], ['crash', 60], ['kick', 36], ['timp', 35]]
function queueSong() {
  const add = (v, m) => warm.push([v, m])
  for (let b = 0; b < BODY + 2; b += 2) { const c = S.chordAt(b); c.bass.forEach(m => add('bass', m)); c.ch.forEach(m => add('strings', m)) }
  for (const n of S.notes) { add('bell', n.m); add('reed', n.m); add('pizz', n.m); add('brass', n.m >= 76 ? n.m - 12 : n.m); add('bell', n.m + 12) }
}
function warmSome(ms) { const s = performance.now(); while (warm.length && performance.now() - s < ms) buffer(...warm.shift()) }
;(function idle() { if (mode === 'home') warmSome(8); setTimeout(idle, 30) })()
function ensureAudio() {
  if (!au) au = createAudio()
  au.ac.resume(); au.master.gain.value = save.muted ? 0 : .8
}
const sfx = (v, m, gain = 1, pan = 0, send = .4, at = au.ac.currentTime) => au.play(v, m, at, gain, pan, send)

function accompany() {
  const ct = au.ac.currentTime - t0
  while (step < BODY * 2) {
    const b = step / 2, t = S.timeAt(b)
    if (t > ct + .2) break
    step++
    const at = t0 + t
    if (b < 0) { if (b % 1 === 0) au.play('tick', 60, at, .2, 0, .5); continue }
    const c = S.chordAt(b), on = b % 1 === 0, bar = b % 4
    if (on) au.play('bass', c.bass[bar % 2], at, .3, 0, .2)
    if (!on) au.play('tick', 60, at, .07, .4)
    if (excite > .45 && !on) c.ch.forEach((m, i) => au.play('strings', m, at, .06, (i - 1) * .6))
    if (excite > .7 && on) au.play('kick', 36, at, .32, 0, 0)
    if (excite > .85 && b % 8 === 0) au.play('crash', 60, at, .12, -.3)
  }
  // 不用点的音自己唱，曲子始终听得出来
  while (ai < S.auto_.length && S.auto_[ai].t < ct + .2) {
    const n = S.auto_[ai++]
    au.play('pizz', n.m, t0 + n.t, .22); au.play('reed', n.m, t0 + n.t, .11, .2)
  }
}
function sing(m, perfect, pan) {
  sfx('bell', m, .36, pan, .8); sfx('brass', m >= 76 ? m - 12 : m, .2, pan); sfx('pizz', m, .3, pan)
  if (perfect) sfx('bell', m + 12, .1, -pan, 1)
  sfx('boom', 60, .3, pan, .6, au.ac.currentTime + .03)
}

/* ---------- 流程 ---------- */
const chain = []
const swipeWindow = () => .34 * win
const playTime = () => au.ac.currentTime - t0 - latency()
function reset() {
  chain.length = 0; touches.clear()
  document.querySelectorAll('.word').forEach(el => el.remove())
  setLevel()
  now = -9; step = -8; ai = 0; score = combo = maxCombo = hits = perfects = judged = earned = shapeAt = bonusTaps = bonusStep = 0
  excite = .6; holding = null; win = 1 + .12 * up('baton'); coinMul = 1 + .25 * up('lucky')
  fx.clear(); flash.setRGB(0, 0, 0)
}
function bank() { if (banked) return; banked = true; save.coins += Math.floor(earned); store() }
function start() {
  if (mode !== "home" && mode !== "end" || !$("#shop").hidden) return
  if (!open(levelNo)) return nudge($('#card'))
  ensureAudio(); bank(); au.newRun(); reset(); banked = false
  warm = []; queueSong(); warmSome(250)
  t0 = au.ac.currentTime + .15 - S.timeAt(-4); now = S.timeAt(-4) - .15
  mode = 'play'; show(); hud()
}
function home() { bank(); if (au) { au.newRun(); au.ac.resume() } mode = 'home'; reset(); show() }
function pause() { if (mode !== 'play' && mode !== 'bonus') return; touches.clear(); prevMode = mode; mode = 'pause'; au.ac.suspend(); show() }
let prevMode = 'play'
function resume() {
  if (mode !== 'pause') return
  if (holding?.detached) holding.until = playTime() + .35
  au.ac.resume(); mode = prevMode; show()
}
function fail() {
  mode = 'fail'; failAt = performance.now(); holding = null; au.newRun()
  sfx('thud', 40, .8); say('冷场了…', innerWidth / 2, innerHeight * .4, 'bad')
}
function startBonus() {
  mode = 'bonus'; bonusAt = au.ac.currentTime; holding = null; hud()
  const at = au.ac.currentTime
  for (let i = 0; i < 12; i++) au.play('bell', [72, 67][i % 2] - (i > 7 ? 0 : 12), at + i * .17, .3, 0, 1)
  show()
}
function results(won) {
  mode = 'end'
  const total = S.targets.length, rate = hits / total
  const stars = !won ? 0 : rate >= .95 && perfects >= total * .5 ? 3 : rate >= .85 ? 2 : 1
  const fresh = score > save.best[levelNo], first = won && save.stars[levelNo] === 0
  if (won) earned += (40 + levelNo * 20 + stars * 20) * coinMul
  save.best[levelNo] = Math.max(score, save.best[levelNo]); save.stars[levelNo] = Math.max(stars, save.stars[levelNo])
  const got = Math.floor(earned); bank(); store()
  $('#stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '冷场了'
  $('#total').textContent = score
  $('#detail').textContent = (won ? '' : '撑到 ' + Math.round(clamp(now / S.timeAt(BODY)) * 100) + '% · ') + '点中 ' + hits + '/' + total + ' · 连中 ' + maxCombo + (fresh && won ? ' · 新纪录' : '')
  $('#earn').textContent = '+' + got
  $('#gift').hidden = !first
  $('#gift').textContent = levelNo + 1 < LEVELS.length ? '✦ 新夜景 · ' + LEVELS[levelNo + 1].name : '✦ 五城全部点亮'
  const next = won && levelNo + 1 < LEVELS.length
  $('#next').hidden = !next
  if (next) $('#next').textContent = '▶ ' + LEVELS[levelNo + 1].name
  $('#again').className = next ? '' : 'main'
  $('#toShop').classList.toggle('dot', affordable())
  show()
}

/* ---------- 放烟花 ---------- */
function shapeNext() { const own = SHAPES.filter(s => save.shapes.includes(s.id)); return own[shapeAt++ % own.length].id }
function explode(p, color, power = 1) {
  const shape = shapeNext(), other = COLORS[Math.floor(rnd() * COLORS.length)]
  fx.burst(p, shape, color, other, 3.7 * power, Math.round(130 * power), .9 + power * .2)
  if (combo >= 20) fx.burst(p, 'ring', 0xffffff, color, 5.4 * power, 70, .7)
  const c = new T.Color(color)
  flash.r = Math.min(.55, flash.r + c.r * .2 * power); flash.g = Math.min(.55, flash.g + c.g * .2 * power); flash.b = Math.min(.55, flash.b + c.b * .2 * power)
}
function coins(n) { earned += n * coinMul; $('#purse').textContent = Math.floor(earned) }
function good(n, perfect, px, py, word) {
  n.state = 1; judged++; hits++; combo++; if (perfect) perfects++
  maxCombo = Math.max(maxCombo, combo)
  excite = clamp(excite + (perfect ? .045 : .03))
  score += Math.round((perfect ? 100 : 60) * (1 + Math.min(4, Math.floor(combo / 10)) * .25))
  coins((perfect ? 2 : 1) + Math.floor(combo / 20))
  say(word || (perfect ? '好！' : '妙'), px, py, perfect ? 'gold' : '')
  if (combo % 10 === 0) { sfx('crack', 60, .25); say('连中 ' + combo, innerWidth / 2, innerHeight * .62, 'big') }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(perfect ? 16 : 9)
  hud()
}
function bad(n, word = '哑火') {
  n.state = 2; judged++; combo = 0
  excite = clamp(excite - .11 * (1 - .22 * up('crowd')))
  for (let i = 0; i < 16; i++) fx.add(n.p.x, n.p.y, n.p.z, (rnd() - .5) * 3, (rnd() - .5) * 2, 0, 0x6a6a90, .5, .7, 2, 1.5)
  sfx('thud', 40, .3)
  say(word, n.u * innerWidth, n.v * innerHeight, 'bad'); hud()
  if (excite <= 0) fail()
}

function tap(px, py, id, when) {
  if (mode === 'bonus') {
    if (au.ac.currentTime - bonusAt < 2.6 || au.ac.currentTime - bonusAt >= 9.5) return
    bonusTaps++
    explode(worldAt(px / innerWidth, py / innerHeight), COLORS[bonusTaps % 8], .9)
    sfx('boom', 60, .3, px / innerWidth - .5); sfx('bell', [72, 74, 76, 79, 81, 84][bonusTaps % 6], .2, 0, 1)
    if (bonusTaps <= 30) coins(2)
    if (bonusTaps <= 60) score += 20; hud(); return
  }
  if (mode !== 'play') return
  if (holding?.detached && when <= holding.until && when < holding.n.end &&
      Math.hypot(holding.n.u * innerWidth - px, holding.n.v * innerHeight - py) < 105) {
    holding.id = id; holding.detached = false; return
  }
  const W = GOOD * win
  let n = null, near = Math.max(105, innerWidth * .26)
  for (const m of S.targets) {
    if (m.state !== 0 || m.type === 'swipe' || Math.abs(m.t - when) > W) continue
    const d = Math.hypot(m.u * innerWidth - px, m.v * innerHeight - py)
    if (d < near) { near = d; n = m }
  }
  if (!n) {
    const p = worldAt(px / innerWidth, py / innerHeight)
    for (let i = 0; i < 6; i++) fx.add(p.x, p.y, p.z, (rnd() - .5) * 5, (rnd() - .5) * 5, 0, 0xbfd8ff, .3, .35, 3, 2)
    return
  }
  const perfect = Math.abs(n.t - when) <= PERFECT * win
  if (n.type === 'hold') {
    n.state = 3; holding = { n, id, perfect }
    sfx('bell', n.m, .3, 0, 1); sfx('whistle', 60, .25); return
  }
  explode(n.p, n.color, perfect ? 1.12 : .9); sing(n.m, perfect, n.u - .5)
  good(n, perfect, n.u * innerWidth, n.v * innerHeight)
}
function release(id, when) {
  if (!holding || id !== holding.id || holding.detached) return
  if (mode === 'pause') {
    holding.detached = true; holding.lifted = now; return
  }
  if (mode !== 'play') return
  const n = holding.n, done = (when - n.t) / (n.end - n.t)
  if (done >= .6) finishHold()
  else { holding = null; bad(n, '松早了') }
}
function finishHold() {
  const { n, perfect } = holding; holding = null
  explode(n.p, n.color, 1.6)
  fx.burst(n.p, 'willow', 0xffc85a, 0xffc85a, 4.6, 120)
  sing(n.m, true, 0); sfx('boom', 60, .45); sfx('crack', 60, .3, 0, .4, au.ac.currentTime + .2)
  coins(6); good(n, perfect, n.u * innerWidth, n.v * innerHeight, '大团圆！')
}
function sweep(n, when) {
  const perfect = Math.abs(n.t - when) <= .12
  n.pts.forEach((q, i) => chain.push({at: when + i * .065, fire: () => { explode(q.p, COLORS[(i * 3 + 1) % 8], .78); sfx('bell', n.m + [0, 4, 7, 12, 16][i], .22, q.u - .5, .9); sfx('boom', 60, .16, q.u - .5) } }))
  sing(n.m, perfect, 0); coins(8); good(n, perfect, innerWidth / 2, n.v * innerHeight, '一串红！')
}

/* ---------- 界面 ---------- */
function say(text, x, y, kind = '') {
  const el = document.createElement('div'); el.className = 'word ' + kind; el.textContent = text
  el.style.left = clamp(x, 70, innerWidth - 70) + 'px'; el.style.top = Math.max(150, y) + 'px'; document.body.append(el)
  el.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.8)' }, { opacity: 1, transform: 'translate(-50%,-90%) scale(1)', offset: .2 }, { opacity: 1, offset: .65 }, { opacity: 0, transform: 'translate(-50%,-170%) scale(1)' }], { duration: kind === 'big' ? 1000 : 650, fill: 'forwards' }).onfinish = () => el.remove()
}
function nudge(el) { el.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '8px' }, { translate: '0' }], 260) }
function hud() {
  $('#score').textContent = score
  $('#purse').textContent = Math.floor(earned)
  $('#combo').innerHTML = combo > 1 && mode === 'play' ? combo + '<small>连中</small>' : ''
  $('#meter i').style.width = excite * 100 + '%'
  $('#meter').classList.toggle('low', excite < .3)
}
function show() {
  const inGame = mode !== 'home'
  $('#home').hidden = inGame
  $('#hud').hidden = !inGame
  $('#pause').hidden = !(mode === 'play' || mode === 'bonus')
  $('#paused').hidden = mode !== 'pause'
  $('#result').hidden = mode !== 'end'
  $('#free').hidden = mode !== 'bonus' || bonusStep < 3
  $('#guide').hidden = $('#finalCount').hidden = true
  $('#path').setAttribute('hidden', '')
  if (mode !== 'play') { for (const e of marks) e.style.display = 'none'; $('#hint').hidden = true }
  if (mode === 'home') {
    const i = levelNo, o = open(i)
    $('#name').textContent = (o ? '' : '🔒 ') + LEVELS[i].name
    $('#info').textContent = '《' + SONGS[LEVELS[i].song].title + '》 ' + '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i])
    $('#card').classList.toggle('shut', !o)
    $('#go span').textContent = o ? '点一下点火' : '先放完《' + LEVELS[i - 1].name + '》'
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
  $('#shapes').innerHTML = SHAPES.map(s => {
    const own = save.shapes.includes(s.id)
    return `<button data-s="${s.id}" class="${own ? 'on' : save.coins >= s.price ? '' : 'shut'}"><i>${s.icon}</i><b>${s.name}</b><em>${own ? '✓' : s.price}</em></button>`
  }).join('')
}
let shopFrom = 'home'
function openShop() { shopFrom = mode; drawShop(); $('#shop').hidden = false; $('#result').hidden = true }
function closeShop() { $('#shop').hidden = true; if (shopFrom === 'end') { $('#result').hidden = false; $('#toShop').classList.toggle('dot', affordable()) } else show() }

/* 屏幕上的落点圈 */
const marks = Array.from({ length: 16 }, () => { const e = document.createElement('div'); e.className = 'mark'; e.innerHTML = '<b></b><i></i><span></span>'; $('#marks').append(e); return e })
function drawMarks() {
  let k = 0
  const put = (u, v, kind, lead, p, label) => {
    if (k >= marks.length) return
    const e = marks[k++]
    e.style.display = 'block'; e.className = 'mark ' + kind
    e.style.transform = `translate(${u * innerWidth}px,${v * innerHeight}px)`
    e.style.opacity = clamp((FLIGHT - lead) * 3)
    e.children[0].style.transform = `scale(${1 + clamp(lead / FLIGHT) * (kind[0] === 's' ? .5 : 1.6)})`
    e.style.setProperty('--p', p * 360 + 'deg')
    e.children[2].textContent = label || ''
  }
  let hint = ''
  for (const n of S.targets) {
    const lead = n.t - now
    if (lead > FLIGHT) break
    if (n.state !== 0 && n.state !== 3) continue
    if (n.type === 'swipe') {
      const path = $('#path')
      path.querySelector('polyline').setAttribute('points', n.pts.map(q => [q.u * 100, q.v * 100].join(',')).join(' '))
      path.style.opacity = clamp((FLIGHT - lead) * 3) * (lead > swipeWindow() ? .42 : 1)
      n.pts.forEach((q, i) => put(q.u, q.v, 'swipe' + (Math.abs(lead) < .14 ? ' hot' : ''), Math.max(0, lead), 0)); hint = lead > swipeWindow() ? '准备连划' : '划过去！' }
    else if (n.type === 'hold') put(n.u, n.v, 'hold' + (n.state === 3 ? ' on' : ''), Math.max(0, lead), n.state === 3 ? clamp((now - n.t) / (n.end - n.t)) : 0, holding?.detached ? '继续按住' : n.state === 3 ? '蓄力中' : '按住')
    else put(n.u, n.v, 'tap' + (Math.abs(lead) < .1 ? ' hot' : ''), Math.max(0, lead), 0)
  }
  for (; k < marks.length; k++) marks[k].style.display = 'none'
  $('#path').toggleAttribute('hidden', !hint)
  const guide = $('#guide'), count = $('#finalCount'), left = S.timeAt(BODY) - now
  guide.hidden = now >= 0
  if (!guide.hidden) guide.textContent = '两圈重合时点火  ·  ' + clamp(Math.ceil(-S.beatAt(now)), 1, 4)
  count.hidden = left > 5 || left <= 0
  if (!count.hidden) count.textContent = Math.ceil(left)
  $('#hint').hidden = !hint; $('#hint').textContent = hint
}
// 升空的弹体和尾焰
function rockets() {
  for (const n of S.targets) {
    const lead = n.t - now
    if (lead > FLIGHT) break
    if (n.state === 1 || n.state === 2) continue
    for (const q of n.pts || [n]) {
      const k = clamp(1 - lead / FLIGHT), e = 1 - (1 - k) ** 2, from = n.from
      const x = from.x + (q.p.x - from.x) * k, y = from.y + (q.p.y - from.y) * e, z = from.z + (q.p.z - from.z) * k
      const big = n.type === 'hold' ? 1.7 : n.type === 'swipe' ? .7 : 1
      fx.add(x, y, z, 0, 0, 0, n.color, 1.05 * big, .06, 0, 0)
      if (k < 1) fx.add(x + (rnd() - .5) * .15, y, z, (rnd() - .5) * .6, -1.2, 0, 0xffc070, .34 * big, .42, 2, 1.5, 1)
    }
    if (n.state === 3) {
      const p = clamp((now - n.t) / (n.end - n.t))
      for (let i = 0; i < 4; i++) { const a = now * 9 + i * TAU / 4, r = 1.4 + p * 1.8; fx.add(n.p.x + cos(a) * r, n.p.y + sin(a) * r, n.p.z, -cos(a) * r * 1.4, -sin(a) * r * 1.4, 0, i % 2 ? n.color : 0xffd86a, .5, .5, 1, 0) }
      fx.add(n.p.x, n.p.y, n.p.z, 0, 0, 0, n.color, 2 + p * 4, .07, 0, 0)
    }
  }
}

const latency = () => au ? clamp(au.ac.outputLatency || au.ac.baseLatency || 0, 0, .12) : 0

function update(dt, stamp) {
  if (mode === 'play') {
    now = au.ac.currentTime - t0 - latency()
    warmSome(3); accompany()
    while (chain.length && chain[0].at <= now) chain.shift().fire()
    for (const n of S.targets) {
      if (mode !== 'play' || n.t > now) break
      if (n.state === 0 && now > n.t + (n.type === 'swipe' ? swipeWindow() : GOOD * win)) bad(n, n.type === 'swipe' ? '漏了' : '哑火')
    }
    if (holding?.detached && (now >= holding.until || now >= holding.n.end)) {
      const h = holding
      h.detached = false; release(h.id, h.lifted)
    }
    if (holding && now >= holding.n.end) finishHold()
    if (mode === 'play') { rockets(); if (now >= S.timeAt(BODY)) startBonus() }
  } else if (mode === 'bonus') {
    now = au.ac.currentTime - t0
    const e = au.ac.currentTime - bonusAt
    if (bonusStep === 0 && e > .2) { bonusStep = 1; fx.text(worldAt(.5, .27), String(new Date().getFullYear() + (new Date().getMonth() === 0 ? 0 : 1)), 0xffd34a, Math.min(15, worldAt(.84,.27).x*2), 3); sfx('boom', 60, .6); sfx('crash', 60, .25); flash.setRGB(.5, .4, .2) }
    if (bonusStep === 1 && e > 1.7) { bonusStep = 2; fx.text(worldAt(.5, .45), '新年快乐', 0xff5a6a, Math.min(18, worldAt(.89,.45).x*2), 3.2); sfx('boom', 60, .6); sfx('crack', 60, .5); flash.setRGB(.5, .15, .2) }
    if (bonusStep === 2 && e > 2.6) { bonusStep = 3; $('#free').hidden = false }
    if (rnd() < dt * (e > 3 ? 1.6 : 3)) { explode(worldAt(.1 + rnd() * .8, .2 + rnd() * .35, -34), COLORS[Math.floor(rnd() * 8)], .7); sfx('boom', 60, .12, rnd() - .5) }
    for (let i = 0; i < Math.min(16, Math.floor(e * 6)); i++) if (step < BODY * 2 + 16 && au.ac.currentTime + .1 > bonusAt + 2 + (step - BODY * 2) * .3) {
      const c = S.chordAt(BODY), m = c.ch[step % 3]; step++; sfx('bell', m + 12, .2, 0, 1); sfx('strings', m, .1); if (step % 2) sfx('kick', 36, .3)
    }
    if (e > 9.5) results(true)
  } else if (mode === 'home' || mode === 'end' || mode === 'fail') {
    if (mode === 'fail' && stamp - failAt > 1200) results(false)
    ambient -= dt
    if (ambient <= 0 && mode !== 'fail') {
      ambient = .55 + rnd() * .7
      explode(worldAt(.1 + rnd() * .8, .2 + rnd() * .32, -26 - rnd() * 10), COLORS[Math.floor(rnd() * 8)], .65 + rnd() * .35)
    }
  }
}

function frame(stamp) {
  requestAnimationFrame(frame)
  const dt = clamp((stamp - lastFrame) / 1000, 0, .05); lastFrame = stamp
  if (mode === 'pause') { renderer.render(scene, cam); return }
  clock += dt
  update(dt, stamp)
  const inSong = mode === 'play' || mode === 'bonus'
  const beat = inSong ? S.beatAt(now) : clock * 1.7
  flash.multiplyScalar(Math.exp(-dt * 4.5))
  const duration = S.timeAt(BODY)
  const count = mode === 'home' ? 0 : mode === 'bonus' || (mode === 'end' && excite > 0) ? 1 :
    clamp((now >= duration - 5 ? 60 - (duration - now) : 55 * now / (duration - 5)) / 60)
  const hype = mode === 'bonus' ? 1 : mode === 'home' || mode === 'end' ? .7 : excite * .9 + clamp(combo / 40) * .1
  fx.update(dt, clock)
  city.update(clock, beat, flash, hype, count)
  if (mode === 'play') drawMarks()
  if (inSong) {
    const sec = Math.floor(count * 60)
    $('#time').textContent = mode === 'bonus' ? '00:00' : '23:59:' + String(Math.min(59, sec)).padStart(2, '0')
  }
  renderer.render(scene, cam)
  if (mode === 'play') { frames++; slow += dt; if (frames === 90) { if (slow > 2.1 && ratio > .9) { ratio *= .8; size() } frames = 0; slow = 0 } }
}

/* ---------- 操作 ---------- */
const touches = new Map()
const eventTime = e => playTime() - clamp((performance.now() - e.timeStamp) / 1000, 0, .08)
addEventListener('pointerdown', e => {
  if (e.target.closest('button,#result,#paused,#shop,#card')) return
  e.preventDefault()
  if (mode === 'home') { start(); return }
  if (mode !== 'play' && mode !== 'bonus') return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, path: 0, seen: new Set() })
  tap(e.clientX, e.clientY, e.pointerId, eventTime(e))
})
addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId)
  if (!p || mode !== 'play') return
  const x = e.clientX, y = e.clientY, len = Math.hypot(x - p.x, y - p.y)
  const when = eventTime(e)
  const n = S.targets.find(n => n.state === 0 && n.type === 'swipe' && Math.abs(n.t - when) <= swipeWindow())
  if (p.target !== n) { p.target = n; p.path = 0; p.seen.clear() }
  if (n && len > 0) {
    p.path += len
    // 按线段判断扫过了哪几发，划得快也不会漏
    n.pts.forEach((q, i) => {
      const qx = q.u * innerWidth, qy = q.v * innerHeight, k = clamp(((qx - p.x) * (x - p.x) + (qy - p.y) * (y - p.y)) / (len * len))
      if (Math.hypot(p.x + (x - p.x) * k - qx, p.y + (y - p.y) * k - qy) < clamp(innerWidth * .13, 37, 62)) p.seen.add(i)
    })
    const c = worldAt(x / innerWidth, y / innerHeight)
    fx.add(c.x, c.y, c.z, 0, 0, 0, 0xffffff, .7, .3, 0, 0)
    if (p.path > Math.min(90, innerWidth * .2) && p.seen.size >= 3) { sweep(n, when); p.path = 0; p.seen.clear() }
  }
  p.x = x; p.y = y
})
const lift = e => { touches.delete(e.pointerId); if (holding) release(e.pointerId, eventTime(e)) }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
addEventListener('contextmenu', e => e.preventDefault())
// 手机浏览器要等手指抬起才允许出声
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (au && mode !== 'pause' && au.ac.state !== 'running') au.ac.resume() }, true)
addEventListener('keydown', e => {
  if (!$('#shop').hidden) {
    if (e.code === 'Escape') closeShop()
    return
  }
  if (e.repeat) return
  if (e.code === 'Escape') { if (mode === 'pause') resume(); else pause() }
  if (e.code === 'Space' && mode === 'home' && !e.target.closest?.('button')) { e.preventDefault(); start() }
})
addEventListener('resize', () => { size(); place() })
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
function buy(ok) { ensureAudio(); if (ok) { sfx('bell', 84, .4); sfx('bell', 88, .3, 0, 1, au.ac.currentTime + .09) } else sfx('thud', 40, .4) }
$('#upgrades').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const u = UPGRADES.find(u => u.id === b.dataset.u), l = up(u.id)
  if (l >= u.price.length || save.coins < u.price[l]) { nudge(b); buy(false); return }
  save.coins -= u.price[l]; save.upg[u.id] = l + 1; store(); buy(true); drawShop()
}
$('#shapes').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const s = SHAPES.find(s => s.id === b.dataset.s)
  if (save.shapes.includes(s.id)) return
  if (save.coins < s.price) { nudge(b); buy(false); return }
  save.coins -= s.price; save.shapes.push(s.id); store(); buy(true); drawShop()
}
function soundIcon() { $('#waves').setAttribute('d', save.muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14') }
$('#sound').onclick = () => { save.muted = !save.muted; store(); if (au) au.master.gain.value = save.muted ? 0 : .8; soundIcon() }

size(); soundIcon(); reset(); show(); requestAnimationFrame(frame)
