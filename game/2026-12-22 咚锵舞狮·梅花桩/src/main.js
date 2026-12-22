import * as T from './vendor/three.module.js'
import { STAGES, buildStage, beatAt, continueNight } from './chart.js'
import { createAudio, buffer, VOICES } from './audio.js'
import { createLion, SKINS } from './lion.js'
import { createWorld, createPole, createDeck, createGreens, halo, rand } from './world.js'

const $ = s => document.querySelector(s), PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
const SPEED = 6.2, GOOD = .16, PERFECT = .075, FREE = 6
const SIDE_HEX = { '-1': 0xff4d5e, 0: 0xffd34a, 1: 0x35a8ff }

/* ---------- 存档 ---------- */
let save = { stars: [], best: [], stage: 0, skin: 0, muted: false, coins: 0, upg: {}, own: null, endless: 0 }
try { save = Object.assign(save, JSON.parse(localStorage.xingshi1 || '{}')) } catch { }
const store = () => { try { localStorage.xingshi1 = JSON.stringify(save) } catch { } }
for (let i = 0; i < STAGES.length; i++) { save.stars[i] ||= 0; save.best[i] ||= 0 }
// 老存档里靠过关解锁的狮头直接送
save.own ||= [0, 1, 2, 3].filter(i => i === 0 || save.stars[i - 1] > 0)
const stageOpen = i => i === 0 || save.stars[i - 1] > 0
const endlessOpen = () => save.stars[1] > 0

const UPGRADES = [
  { id: 'lantern', icon: '🏮', name: '添灯笼', desc: '多一条命', price: [200, 600, 1500] },
  { id: 'drum', icon: '🥁', name: '金鼓槌', desc: '判定放宽 12%', price: [250, 700, 1600] },
  { id: 'bell', icon: '🔔', name: '招财铃', desc: '金币 +25%', price: [150, 350, 700, 1200, 2000] },
  { id: 'charm', icon: '🧿', name: '护身符', desc: '每局挡一次失误', price: [300, 900] },
  { id: 'packet', icon: '🧧', name: '大红包', desc: '采青金币加倍', price: [200, 500, 1000] },
]
const level = id => save.upg[id] || 0
const affordable = () => UPGRADES.some(u => level(u.id) < u.price.length && save.coins >= u.price[level(u.id)]) || SKINS.some((s, i) => !save.own.includes(i) && save.coins >= s.price)
let buff = { lives: 5, win: 1, coin: 1, packet: 1 }, charms = 0, earned = 0, banked = true
function rollBuffs() {
  const s = SKINS[lion.skin]
  buff = { lives: 5 + level('lantern') + (s.life || 0), win: 1 + .12 * level('drum') + (s.window || 0), coin: 1 + .25 * level('bell') + (s.coin || 0), packet: 1 + level('packet') }
  charms = level('charm')
}
// 这一局挣的金币进口袋（中途退出也算）
function bank() { if (banked) return; banked = true; save.coins += Math.floor(earned); store() }

/* ---------- 场景 ---------- */
let renderer
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('#err').hidden = false; throw e }
document.body.prepend(renderer.domElement)
const canvas = renderer.domElement
const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .3, 140)
let ratio = Math.min(devicePixelRatio, 1.75), baseFov = 58
function size() {
  const w = innerWidth, h = innerHeight
  renderer.setPixelRatio(Math.min(ratio, Math.sqrt(1800000 / (w * h))))
  renderer.setSize(w, h)
  cam.aspect = w / h
  baseFov = clamp(2 * Math.atan(.37 / cam.aspect) * 180 / PI, 56, 74)
  cam.updateProjectionMatrix()
}
size(); addEventListener('resize', size)

const world = createWorld(scene), lion = createLion(scene)
const shadow = new T.Mesh(new T.CircleGeometry(.42, 24), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .34, depthWrite: false }))
shadow.rotation.x = -PI / 2; scene.add(shadow)

// 桩、鼓台、采青都是池子，按时间分给看得见的音符
const ringGeo = new T.RingGeometry(.4, .47, 40).rotateX(-PI / 2)
const overlay = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false })
const POLES = Array.from({ length: 30 }, () => {
  const p = createPole(scene), ring = new T.Mesh(ringGeo, overlay(0xffffff, 0))
  ring.renderOrder = 5; scene.add(ring)
  return { ...p, ring }
})
const DECKS = Array.from({ length: 4 }, () => createDeck(scene))
const GREENS = Array.from({ length: 2 }, () => createGreens(scene))
const MARKS = [-1, 1].map(side => {
  const m = new T.Mesh(new T.RingGeometry(.44, .5, 40).rotateX(-PI / 2), overlay(SIDE_HEX[side], .4))
  m.renderOrder = 4; scene.add(m)
  return { m, side, flash: 0 }
})

/* 粒子：彩纸、火星、烟花 */
const PN = 900
const pool = new T.InstancedMesh(new T.BoxGeometry(1, 1, .35), new T.MeshBasicMaterial(), PN)
pool.frustumCulled = false; scene.add(pool)
const dummy = new T.Object3D(), tint = new T.Color()
let parts = []
const CONFETTI = [0xff4d5e, 0xffd34a, 0x35e0a8, 0x35a8ff, 0xff8fd0, 0xffffff]
function burst(x, y, z, n, hex, speed, size = .05, gravity = 6, life = .7) {
  for (let i = 0; i < n && parts.length < PN; i++) {
    const a = rand() * TAU, e = rand() * 2 - 1, r = Math.sqrt(1 - e * e), v = speed * (.45 + rand() * .75)
    parts.push({ x, y, z, vx: cos(a) * r * v, vy: Math.abs(e) * v + speed * .25, vz: sin(a) * r * v, g: gravity, life: life * (.6 + rand() * .7), age: 0, size: size * (.6 + rand()), spin: rand() * 9, hex: hex ?? CONFETTI[i % 6] })
  }
}
const shocks = Array.from({ length: 8 }, () => {
  const m = new T.Mesh(ringGeo, overlay(0xffffff, 0)); m.renderOrder = 6; scene.add(m)
  return { m, t: 9 }
})
let shockAt = 0
function shock(x, hex) { const s = shocks[shockAt++ % shocks.length]; s.t = 0; s.m.position.set(x, .06, 0); s.m.material.color.setHex(hex) }
const glow = halo(scene, 0xffd35a, 3.4, 0)

/* ---------- 状态 ---------- */
let stageNo = STAGES[save.stage] ? save.stage : 0, S = buildStage(stageNo), au = null
let mode = 'home', t0 = 0, now = -9
let lionX = 0, side = 0, lives = 5, score = 0, combo = 0, maxCombo = 0, hits = 0, perfects = 0, judged = 0
let events = [], ev = 0, holding = null, leapAt = -9, caught = null, hurt = 0, squash = 0, nod = 0, happy = 0, flash = 0
let finaleAt = 0, rollAt = 0, mouth = 0, dist = 0, yaw = PI, camMix = 0, freeze = 0, section = 0, endShown = false, litBoost = 0

lion.setSkin(save.own.includes(save.skin) ? save.skin : 0)
world.setSky(S.sky)

/* ---------- 声音 ---------- */
let warmJobs = VOICES.map(v => [v])
for (let i = 0; i < STAGES.length; i++) for (const n of buildStage(i).melody) warmJobs.push(['suona', n.m, n.dur])
function warm() {
  const start = performance.now()
  while (warmJobs.length && performance.now() - start < 12) buffer(...warmJobs.shift())
  if (warmJobs.length) setTimeout(warm, 16)
}
setTimeout(warm, 100)
function ensureAudio() {
  if (!au) au = createAudio()
  au.ac.resume()
  au.master.gain.value = save.muted ? 0 : .85
}
const sfx = (name, gain = 1, pan = 0, rate = 1, at = au.ac.currentTime) => au.play(buffer(name), at, gain, pan, rate)

// 伴奏：起鼓、锣钹、唢呐、给耳朵的提示鼓边。连中越多打得越满
function score_(stage) {
  const list = []
  const add = (t, fn) => list.push({ t, fn })
  const hit = (name, gain, pan, rate) => at => au.play(buffer(name), at, gain, pan, rate)
  if (!stage.offset) for (let k = 0; k < 4; k++) add(stage.times[k * 2], hit('rim', .7, 0, 1 + (k === 3 ? .25 : 0)))
  if (!stage.offset) add(stage.times[0], hit('luo', .45))
  for (let b = 1; b <= stage.bars; b++) for (let k = 0; k < 8; k++) {
    const t = stage.times[b * 8 + k], part = Math.floor((b - 1) / 4)
    if (k === 0 && (b - 1) % 4 === 0) add(t, hit('luo', .42, 0, part % 2 ? 1.12 : 1))
    if (k === 2 || k === 6) add(t, hit('bo', .2, k === 2 ? -.35 : .35))
    if (k === 3 || k === 7) add(t, at => { if (combo >= 8 || part >= 3) au.play(buffer('xiaoluo'), at, .15, .2) })
    if (k % 2) add(t, at => { if (combo >= 16) au.play(buffer('bo'), at, .07, -.2, 1.5) })
    if (k === 0 || k === 4) add(t, at => { if (combo >= 24) au.play(buffer('dagu'), at, .3, 0, .72) })
  }
  for (const n of stage.melody) add(n.t, at => au.play(buffer('suona', n.m, n.dur), at, combo >= 8 ? .17 : .12, 0, 1, au.tune))
  for (const n of stage.notes) if (n.bar >= stage.offset) add(n.t, hit('rim', .2, n.side * .6, n.type === 'swipe' ? 1.6 : n.side > 0 ? 1.2 : 1))
  const end = stage.times[(stage.bars + 1) * 8]
  if (!stage.endless) { add(end, hit('luo', .8)); add(end, hit('dagu', .8)); add(end, hit('crack', .35)) }
  return list.sort((a, b) => a.t - b.t)
}

/* ---------- 流程 ---------- */
function reset() {
  S = buildStage(stageNo); world.setSky(S.sky)
  lionX = side = score = combo = maxCombo = hits = perfects = judged = hurt = squash = nod = happy = flash = dist = section = litBoost = 0
  rollBuffs(); lives = buff.lives; earned = 0; holding = caught = null; leapAt = -9; parts = []; endShown = false
  for (const n of S.notes) { n.state = 0; n.got = null }
  buildLives()
}
function buildLives() { $('#lives').innerHTML = '<i></i>'.repeat(buff.lives) }
function start() {
  if (!$('#shop').hidden) return
  if (stageNo >= 0 && !stageOpen(stageNo)) return nudge($('#stagecard'))
  ensureAudio()
  bank(); au.newRun(); reset(); banked = false
  events = score_(S); ev = 0
  t0 = au.ac.currentTime + .08; now = -.08
  mode = 'play'; show(); hud()
}
function home() {
  bank()
  mode = 'home'; if (au) { au.newRun(); au.ac.resume() }
  if (stageNo < 0) stageNo = save.stage
  reset(); now = -9; show()
}
function nudge(el) { el.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '8px' }, { translate: '0' }], 260) }
function pause() { if (mode !== 'play') return; mode = 'pause'; au.ac.suspend(); show() }
function resume() {
  if (mode !== 'pause') return
  if (holding?.detached) holding.rejoinUntil = now + .35
  au.ac.resume(); mode = 'play'; show()
}
function fail() {
  mode = 'fail'; finaleAt = performance.now(); holding = null
  au.newRun(); sfx('thud', 1); sfx('luo', .5, 0, .6)
  say('哎呀！', 'bad')
}
function celebrate() {
  mode = 'finale'; finaleAt = performance.now(); holding = null; flash = 1
  sfx('cheer', .5); sfx('crack', .5); sfx('luo', .7, 0, 1.1)
  for (let i = 0; i < 5; i++) sfx('dagu', .8, 0, 1, au.ac.currentTime + .25 + i * .14)
  sfx('luo', .8, 0, 1, au.ac.currentTime + 1.05)
  say('大吉大利', 'big')
}
function results(win) {
  endShown = true; mode = 'end'
  const total = S.notes.length, rate = hits / total, endless = stageNo < 0
  const stars = !win || endless ? 0 : rate >= .95 && perfects >= total * .5 ? 3 : rate >= .85 ? 2 : 1
  const waves = Math.max(0, Math.floor((beatAt(S, now) - 4) / 4))
  const fresh = endless ? waves > save.endless : score > save.best[stageNo]
  const first = win && !endless && save.stars[stageNo] === 0
  if (win && !endless) earned += (40 + stageNo * 20 + stars * 20) * buff.coin
  if (endless) { earned += waves * 3 * buff.coin; save.endless = Math.max(waves, save.endless) }
  else { save.best[stageNo] = Math.max(score, save.best[stageNo]); save.stars[stageNo] = Math.max(stars, save.stars[stageNo]) }
  const got = Math.floor(earned)
  bank(); store()
  $('#stars').textContent = endless ? '第 ' + waves + ' 节' : win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : Math.round(clamp(now / S.end) * 100) + '%'
  $('#total').textContent = score
  $('#detail').textContent = '命中 ' + Math.round(hits / Math.max(1, judged) * 100) + '% · 连中 ' + maxCombo + (fresh && (win || endless) ? ' · 新纪录' : '')
  const gift = !first ? '' : stageNo + 1 < STAGES.length ? '✦ 新关卡 · ' + STAGES[stageNo + 1].name : '✦ 八关全部舞完'
  $('#gift').hidden = !gift; $('#gift').textContent = gift + (first && stageNo === 1 ? '  ∞ 无尽夜游' : '')
  countUp($('#earn'), got)
  const next = win && !endless && stageNo + 1 < STAGES.length
  $('#next').hidden = !next
  if (next) $('#next').textContent = '▶ ' + STAGES[stageNo + 1].name
  $('#again').className = next ? '' : 'main'
  $('#toShop').classList.toggle('dot', affordable())
  show()
}
function countUp(el, n) {
  const t0 = performance.now()
  const step = t => { const k = clamp((t - t0 - 150) / 700); el.textContent = '+' + Math.round(n * k); if (k < 1) requestAnimationFrame(step) }
  el.textContent = '+0'; requestAnimationFrame(step)
}
// 金币从狮子身上飞进钱袋
let flying = 0
function coins(n) {
  earned += n * buff.coin
  $('#purse').textContent = Math.floor(earned)
  const v = lion.root.position.clone(); v.y += .9; v.project(cam)
  const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight, to = $('#purse').getBoundingClientRect()
  for (let i = 0; i < Math.min(5, Math.ceil(n / 3)) && flying < 16; i++) {
    const el = document.createElement('i'); el.className = 'fly'; document.body.append(el); flying++
    const mx = x + (rand() - .5) * 110, my = y - 20 - rand() * 60
    el.animate([{ transform: `translate(${x}px,${y}px) scale(.6)` }, { transform: `translate(${mx}px,${my}px) scale(1.2)`, offset: .35 }, { transform: `translate(${to.left - 14}px,${to.top}px) scale(.7)` }], { duration: 520 + i * 70, easing: 'ease-in', fill: 'forwards' }).onfinish = () => { el.remove(); flying-- }
  }
}

/* ---------- 判定 ---------- */
function gain(points) {
  score += Math.round(points * (1 + Math.min(4, Math.floor(combo / 10)) * .25))
}
function good(n, perfect, word) {
  n.state = 1; judged++; hits++; combo++; if (perfect) perfects++
  maxCombo = Math.max(maxCombo, combo)
  gain(perfect ? 100 : 60)
  nod = 1; squash = 1; mouth = 1; litBoost = Math.min(1, litBoost + .1)
  if (combo % 10 === 0) {
    say('连中 ' + combo, 'big'); sfx('cheer', .3); sfx('crack', .16); happy = 1.3; flash = .7
    for (const s of [-1, 1]) burst(s * 2.2, 1.6, -6, 46, null, 3.4, .1, 3, 1.3)
  } else say(word || (perfect ? '好！' : '稳'), perfect ? 'gold' : '')
  coins((n.type === 'swipe' ? 20 * buff.packet : n.type === 'hold' ? 6 : n.type === 'both' ? 3 : n.type === 'trap' ? 3 : perfect ? 2 : 1) + Math.floor(combo / 25))
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(perfect ? 16 : 9)
  hud()
}
function bad(n, text = '踩空') {
  n.state = 2; judged++
  if (charms > 0 && judged > FREE) { charms--; flash = .6; sfx('chime', .5, 0, .7); say('护身符！', 'gold'); return }
  combo = 0; hurt = 1; litBoost = Math.max(0, litBoost - .25)
  if (judged > FREE) lives--
  sfx('thud', .8)
  au.tune.gain.setTargetAtTime(.15, au.ac.currentTime, .02)
  au.tune.gain.setTargetAtTime(1, au.ac.currentTime + .45, .15)
  say(text, 'bad'); hud()
  if (lives <= 0) fail()
}
const nextNote = () => S.notes.find(n => n.state === 0 && n.type !== 'trap')

function tap(dir, id, when = now) {
  if (mode !== 'play') return
  if (holding?.detached) {
    holding.id = id
    holding.detached = false
    return
  }
  const mark = MARKS[dir < 0 ? 0 : 1]; mark.flash = 1
  padFlash(dir)
  const n = nextNote(), W = GOOD * buff.win
  // 点到爆竹桩
  const trap = S.notes.find(m => m.state === 0 && m.type === 'trap' && m.side === dir && Math.abs(m.t - when) <= W * .85)
  if (trap && !(n && (n.side === dir || n.type === 'both') && Math.abs(n.t - when) < Math.abs(trap.t - when))) {
    side = dir; sfx('crack', .5); burst(dir * S.lanes, .4, 0, 40, null, 4, .08); flash = .8; bad(trap, '炸啦！'); return
  }
  // 采青前后的按下交给上滑手势
  if (n && n.type === 'swipe' && Math.abs(n.t - when) < .3) return
  if (!n || n.t - when > W) { sfx('rim', .35, dir * .5, .8); return }
  const d = Math.abs(n.t - when), perfect = d <= PERFECT * buff.win, x = dir * S.lanes
  if (n.type === 'both') {
    n.got ||= {}
    if (n.got[dir] !== undefined) return
    n.got[dir] = d; side = 0
    sfx('dagu', .85, dir * .5, dir < 0 ? 1 : 1.16); shock(x, 0xffd34a); burst(x, .08, 0, 12, 0xffe27a, 2.6)
    if (n.got[-dir] !== undefined) { sfx('xiaoluo', .35); good(n, Math.max(d, n.got[-dir]) <= PERFECT * buff.win, '双响！') }
    return
  }
  if (n.type === 'hold') {
    n.state = 3; holding = { n, id, next: n.t + .2 }; side = 0
    sfx('dagu', .9); shock(0, 0xffd34a); burst(0, .1, 0, 14, 0xffd34a, 2.6)
    say(perfect ? '好！' : '稳', 'gold'); return
  }
  side = n.side === dir ? n.side : dir
  if (n.side !== dir) { sfx('rim', .5, dir * .5, .7); bad(n); return }
  sfx('dagu', 1, dir * .45, dir < 0 ? 1 : 1.16)
  if (perfect) sfx('chime', .12, dir * .4, 1 + Math.min(combo, 20) * .012)
  shock(x, SIDE_HEX[dir]); burst(x, .08, 0, perfect ? 22 : 10, perfect ? 0xffe27a : SIDE_HEX[dir], perfect ? 3 : 2.2)
  good(n, perfect)
}
function release(id) {
  if (!holding || (id !== holding.id && id !== undefined)) return
  if (mode === 'pause') { holding.detached = true; return }
  if (mode !== 'play') return
  const n = holding.n
  const done = (now - n.t) / (n.end - n.t)
  holding = null
  if (done >= .6) finishHold(n)
  else bad(n, '松早了')
}
function finishHold(n) {
  holding = null
  sfx('luo', .5, 0, 1.3); sfx('dagu', 1); shock(0, 0xffd34a); burst(0, 1.1, -.4, 40, null, 3.6, .07)
  good(n, true)
}
function swipe(when = now) {
  if (mode !== 'play') return
  const n = nextNote()
  if (!n || n.type !== 'swipe' || n.t - when > .3 * buff.win || when - n.t > .25 * buff.win) return
  leapAt = when; side = 0; caught = n
  const perfect = Math.abs(n.t - when) <= .12
  sfx('dagu', 1); sfx('bo', .5); sfx('luo', .55, 0, 1.5); sfx('cheer', .3)
  happy = 1.2; flash = .8
  good(n, perfect); gain(300); hud()
  say('采青！', 'big')
}

/* ---------- 界面 ---------- */
function say(text, kind = '') {
  const el = $('#judge'); el.textContent = text; el.className = kind
  el.getAnimations().forEach(a => a.cancel())
  const big = kind === 'big'
  el.animate([{ opacity: 0, transform: 'scale(' + (big ? 2 : 1.45) + ')' }, { opacity: 1, transform: 'scale(1)', offset: .18 }, { opacity: 1, offset: .65 }, { opacity: 0, transform: 'translateY(-18px)' }], { duration: big ? 900 : 420, fill: 'forwards' })
}
function padFlash(dir) {
  const el = $(dir < 0 ? '#padL' : '#padR')
  el.getAnimations().forEach(a => a.cancel())
  el.animate([{ transform: 'scale(.82)', filter: 'brightness(1.7)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 160)
}
function hud() {
  $('#score').textContent = score
  $('#lives').querySelectorAll('i').forEach((e, i) => e.className = i < lives ? 'on' : '')
  $('#purse').textContent = Math.floor(earned)
  $('#combo').innerHTML = combo > 1 ? combo + '<small>连中</small>' : ''
}
function show() {
  const inGame = mode !== 'home'
  $('#home').hidden = inGame
  $('#hud').hidden = !inGame; $('#pads').hidden = !(mode === 'play' || mode === 'pause')
  $('#progress').hidden = !inGame
  $('#pause').hidden = mode !== 'play'
  $('#result').hidden = mode !== 'end'
  $('#paused').hidden = mode !== 'pause'
  if (mode !== 'play') $('#cue').hidden = true
  if (mode !== 'play' && mode !== 'finale' && mode !== 'fail') { $('#judge').getAnimations().forEach(a => a.cancel()); $('#judge').textContent = '' }
  if (mode === 'home') {
    const i = stageNo, open = stageOpen(i)
    $('#stagename').textContent = (open ? '' : '🔒 ') + STAGES[i].name
    $('#stageinfo').textContent = '第 ' + (i + 1) + ' / ' + STAGES.length + ' 关  ' + '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i])
    $('#stagecard').classList.toggle('shut', !open)
    $('#go').querySelector('span').textContent = open ? '点一下开锣' : '先舞完《' + STAGES[i - 1].name + '》'
    $('#wallet').textContent = save.coins
    $('#shopBtn').classList.toggle('dot', affordable())
    $('#endlessBtn').classList.toggle('shut', !endlessOpen())
    $('#endlessBtn').textContent = endlessOpen() ? '∞ 无尽夜游' + (save.endless ? ' · ' + save.endless : '') : '🔒 无尽夜游'
  }
}
function drawShop() {
  $('#wallet2').textContent = save.coins
  $('#upgrades').innerHTML = UPGRADES.map(u => {
    const l = level(u.id), full = l >= u.price.length
    return `<div class="row"><i>${u.icon}</i><div><b>${u.name}</b><small>${u.desc}</small><s>${u.price.map((p, k) => `<u class="${k < l ? 'on' : ''}"></u>`).join('')}</s></div><button data-u="${u.id}" class="${full ? 'full' : save.coins >= u.price[l] ? 'can' : ''}">${full ? '满' : u.price[l]}</button></div>`
  }).join('')
  $('#skins').innerHTML = SKINS.map((s, i) => {
    const own = save.own.includes(i)
    return `<button data-s="${i}" class="${i === lion.skin ? 'on' : ''} ${own || save.coins >= s.price ? '' : 'shut'}"><i style="background:${s.dot}"></i><b>${s.name}</b><small>${s.perk}</small><em>${i === lion.skin ? '使用中' : own ? '换上' : s.price}</em></button>`
  }).join('')
}
let shopFrom = 'home'
function openShop() { shopFrom = mode; drawShop(); $('#shop').hidden = false; $('#result').hidden = true }
function closeShop() { $('#shop').hidden = true; if (shopFrom === 'end') { $('#result').hidden = false; $('#toShop').classList.toggle('dot', affordable()) } else show() }
function buySound(ok) { ensureAudio(); if (ok) { sfx('chime', .6); sfx('xiaoluo', .4) } else sfx('rim', .5, 0, .7) }

/* ---------- 画面 ---------- */
let pi = 0, di = 0, gi = 0
function putPole(x, z, hex, lead, dead, dip, bomb) {
  if (pi >= POLES.length) return
  const p = POLES[pi++]
  p.bomb.visible = !!bomb
  if (bomb) { p.spark.scale.setScalar(.4 + Math.random() * .5); hex = 0x2a1830; lead = null }
  p.g.visible = true; p.g.position.set(x, -dip, z)
  p.cap.color.setHex(dead ? 0x6b6478 : hex)
  const k = lead / 1.05
  if (lead !== null && k > -.15 && k < 1) {
    p.ring.visible = true; p.ring.position.set(x, .05, z)
    p.ring.scale.setScalar(1.05 + Math.max(0, k) * 1.9)
    p.ring.material.color.setHex(hex).lerp(tint.setHex(0xffffff), k < .12 ? .8 : .3)
    p.ring.material.opacity = clamp((1 - k) * 2.2) * .95
  } else p.ring.visible = false
}
function putDeck(a, b) {
  if (di >= DECKS.length) return
  const za = -(a - now) * SPEED, zb = -(b - now) * SPEED
  if (za < -32 || zb > 7) return
  const d = DECKS[di++]
  d.g.visible = true; d.g.position.set(0, 0, (za + zb) / 2); d.set(Math.abs(za - zb))
}
function layout() {
  pi = di = gi = 0
  if (mode === 'home') { putDeck(now - .25, now + .25); DECKS[0].g.position.z = .2 }
  else {
    const first = S.notes[0], last = S.notes[S.notes.length - 1]
    if (!S.offset) putDeck(-.6, first.t - .3)
    putDeck(last.t + .35, last.t + 4)
    for (const n of S.notes) {
      const z = -(n.t - now) * SPEED
      if (z < -30) break
      if (n.type === 'hold') { putDeck(n.t - .08, n.end + .08); continue }
      if (z > 2.6) continue
      const lead = n.state === 0 && mode === 'play' ? n.t - now : null
      const dip = n.state === 1 ? .14 * Math.exp(-Math.max(0, now - n.t) * 14) : n.state === 2 ? .2 : 0
      if (n.type === 'swipe') {
        putPole(0, z, SIDE_HEX[0], lead, n.state === 2, dip)
        if (gi < GREENS.length) {
          const g = GREENS[gi++]; g.g.visible = true; g.g.position.set(0, 0, z - .7)
          g.prize.visible = caught !== n
          g.prize.rotation.z = sin(performance.now() / 300) * .12
        }
      } else if (n.type === 'both') {
        for (const s of [-1, 1]) putPole(s * S.lanes, z, SIDE_HEX[0], lead, n.state === 2, dip)
      } else if (n.type === 'trap') putPole(n.side * S.lanes, z, 0, null, false, 0, n.state !== 2)
      else putPole(n.side * S.lanes, z, SIDE_HEX[n.side], lead, n.state === 2, dip)
    }
  }
  for (let i = pi; i < POLES.length; i++) POLES[i].g.visible = POLES[i].ring.visible = false
  for (let i = di; i < DECKS.length; i++) DECKS[i].g.visible = false
  for (let i = gi; i < GREENS.length; i++) GREENS[i].g.visible = false
  world.arch.visible = mode !== 'home'
  world.arch.position.z = -(S.notes[S.notes.length - 1].t + 1.5 - now) * SPEED
}

// 狮子高度：在相邻两个音之间划一道弧，落点正好压在拍子上
function jump() {
  if (holding) return { y: .03 + Math.abs(sin(now * 26)) * .04, air: 0 }
  let a = null, b = null
  for (const n of S.notes) { if (n.type === 'trap') continue; if (n.t <= now) a = n; else { b = n; break } }
  let from = a ? (a.type === 'hold' ? a.end : a.t) : null
  let to = b ? b.t : (a ? from + .9 : null)
  if (a?.type === 'hold' && now < a.end) return { y: 0, air: 0 }
  if (from === null || now < S.notes[0].t - .5) {
    // 起鼓时原地点步
    const f = ((beatAt(S, now) % 1) + 1) % 1
    return { y: 4 * f * (1 - f) * .2, air: f }
  }
  const gap = Math.max(.12, to - from), p = clamp((now - from) / gap)
  return { y: 4 * p * (1 - p) * (.18 + Math.min(gap, 1.1) * .62), air: p }
}

let hintLeft = { swipe: 2, hold: 2 }, cueKind = '', lastFrame = performance.now(), frames = 0, slow = 0, clock = 0
const padState = [$('#padL .ring'), $('#padR .ring')]
function update(dt, stamp) {
  if (mode === 'play') {
    now = au.ac.currentTime - t0 - latency()
    if (S.endless && now >= S.end - 8) {
      S = continueNight(S, now)
      events = events.slice(ev).concat(score_(S))
      ev = 0
    }
    while (ev < events.length && events[ev].t < au.ac.currentTime - t0 + .22) { const e = events[ev++]; if (e.t > au.ac.currentTime - t0 - .05) e.fn(t0 + e.t) }

    for (const n of S.notes) {
      if (mode !== 'play') break
      if (n.state !== 0) continue
      const W = GOOD * buff.win
      if (n.type === 'trap') {
        // 爆竹桩：狮子自己让开，没点就算躲过
        if (side === n.side && n.t - now < .22) side = -n.side
        if (now > n.t + W * .85) good(n, false, '躲开！')
        continue
      }
      if (n.type === 'swipe' ? now > n.t + .25 * buff.win : now > n.t + W) { side = n.side; bad(n, n.type === 'swipe' ? '没采到' : n.type === 'both' ? '要一起点' : '踩空') }
      else break
    }
    // 暂停时松手，恢复后允许重新按住。暂停时间不计入长鼓。
    if (holding?.detached && now >= holding.rejoinUntil) {
      const h = holding
      holding = null
      if ((h.rejoinUntil - .35 - h.n.t) / (h.n.end - h.n.t) >= .6) finishHold(h.n)
      else bad(h.n, '松早了')
    }
    if (holding && !holding.detached) {
      const n = holding.n
      while (holding.next < au.ac.currentTime - t0 + .12 && holding.next < n.end - .05) {
        sfx('dagu', .34 + .3 * clamp((holding.next - n.t) / (n.end - n.t)), rand() - .5, 1.25 + rand() * .1, t0 + holding.next); holding.next += .085
      }
      gain(dt * 120); $('#score').textContent = score; mouth = 1
      if (rand() < .6) burst((rand() - .5) * 2.2, 0, -.3, 1, 0xffd34a, 2.4, .05)
      if (now >= n.end) finishHold(n)
    }
    const s = Math.floor((beatAt(S, now) - 4) / 16)
    if (s > section && mode === 'play') {
      section = s; if (lives < buff.lives) lives++; hud()
      if (S.endless && s % 4 === 0) { world.setSky([1, 3, 4, 5, 6, 7, 2, 0][(s / 4) % 8]); flash = 1; sfx('luo', .5); say('换景！', 'big') }
    }
    if (!S.endless && mode === 'play' && now > S.notes[S.notes.length - 1].t + .75 && !S.notes.some(n => n.state === 0)) celebrate()
    dist = Math.max(0, now) * SPEED
  } else if (mode === 'finale') {
    now += dt * Math.max(0, .5 - (stamp - finaleAt) / 2600)
    dist = now * SPEED
    if (rand() < dt * 9) { const x = (rand() - .5) * 6, y = 2.2 + rand() * 2.2, hex = CONFETTI[Math.floor(rand() * 5)]; burst(x, y, -9, 60, hex, 3.2, .09, 1.6, 1.2); sfx('rim', .12, x / 4, .5) }
    mouth = .55 + .45 * sin(stamp / 110); happy = Math.sin(stamp / 300) > .9 ? 1 : 0
    if (stamp - finaleAt > 3000 && !endShown) results(true)
  } else if (mode === 'fail') {
    if (stamp - finaleAt > 1300 && !endShown) results(false)
  } else if (mode === 'home') { now = stamp / 1000 % 1000; dist = 0 }
}

function frame(stamp) {
  requestAnimationFrame(frame)
  const dt = clamp((stamp - lastFrame) / 1000, 0, .05); lastFrame = stamp
  if (mode !== 'pause') clock += dt
  update(dt, stamp)
  const t = clock, paused = mode === 'pause'
  const beat = mode === 'home' ? t * 1.6 : beatAt(S, now)
  const pulse = Math.exp(-((beat % 1 + 1) % 1) * 5)

  if (!paused) {
    layout()
    hurt = Math.max(0, hurt - dt * 2.6); squash = Math.max(0, squash - dt * 8); nod = Math.max(0, nod - dt * 6)
    happy = Math.max(0, happy - dt); mouth = Math.max(0, mouth - dt * 4); flash = Math.max(0, flash - dt * 2)

    const home = mode === 'home', win = mode === 'finale' || (mode === 'end' && lives > 0)
    const fallen = mode === 'fail' || (mode === 'end' && lives <= 0)
    lionX = ease(lionX, side * S.lanes, 32, dt)
    let j = home ? { y: Math.abs(sin(t * 3.4)) * .12, air: 0 } : jump()
    // 采青腾空
    const lp = (now - leapAt) / .62
    const leaping = mode !== 'home' && lp >= 0 && lp < 1
    if (leaping) j = { y: sin(PI * lp) * 1.35, air: lp }
    if (win) j = { y: Math.abs(sin(t * 6)) * .18, air: 0 }
    yaw = ease(yaw, home ? PI + sin(t * .7) * .35 : win ? PI : 0, home || win ? 5 : 9, dt)
    lion.root.position.set(win ? ease(lion.root.position.x, 0, 4, dt) : lionX, fallen ? Math.max(-2.3, lion.root.position.y - dt * (1.5 + (stamp - finaleAt) / 220)) : j.y - hurt * .12, 0)
    lion.root.rotation.set(fallen ? Math.max(-1.2, lion.root.rotation.x - dt * 2) : 0, yaw, fallen ? lion.root.rotation.z + dt * 1.8 : 0)
    lion.root.scale.set(1 + squash * .12, 1 - squash * .14, 1 + squash * .12)
    const next = mode === 'play' ? nextNote() : null
    const lookTo = home || win ? sin(t * 2.1) * .55 : next && next.side && next.t - now < .7 ? -next.side * .72 : -side * .3
    lion.update(dt, {
      t, air: j.air, rear: holding ? 1 : win ? .5 + sin(t * 3) * .3 : leaping ? sin(PI * lp) * .8 : home ? Math.max(0, sin(t * 1.7)) * .25 : 0,
      mouth: Math.max(mouth, leaping ? 1 : 0, home ? Math.max(0, sin(t * 3.4)) * .5 : 0), turn: lookTo,
      happy: clamp(happy), hurt: clamp(hurt * 1.5), nod, shake: holding ? 1 : 0, sway: home ? sin(t * 1.7) : hurt * sin(t * 30),
      drag: clamp((lionX - side * S.lanes) * .25, -.2, .2), idle: home || win,
    })
    shadow.position.set(lion.root.position.x, .012, .15); shadow.scale.setScalar(1 / (1 + j.y * .7)); shadow.visible = !fallen
    // 接住的青：腾空时举在头顶，收场时叼在嘴边
    const holdPrize = caught && (leaping || win)
    for (const g of GREENS) { g.rope.visible = true; g.prize.scale.setScalar(1); g.prize.position.set(0, 2.05, 0) }
    if (holdPrize) {
      const g = GREENS[GREENS.length - 1], L = lion.root.position
      g.g.visible = true; g.g.position.set(0, 0, 0); g.rope.visible = false; g.prize.visible = true; g.prize.scale.setScalar(.85)
      g.prize.position.set(L.x, L.y + (win ? .82 : 1.75), win ? .95 : -.55)
    }

    glow.position.set(lion.root.position.x, lion.root.position.y + .8, -.2)
    glow.material.opacity = mode === 'home' ? .12 : clamp((combo - 7) / 25) * .34 + flash * .25

    for (const m of MARKS) {
      m.flash = Math.max(0, m.flash - dt * 6)
      m.m.visible = mode === 'play'
      m.m.position.set(m.side * S.lanes, .04, 0)
      m.m.scale.setScalar(1 + m.flash * .35 + pulse * .04)
      m.m.material.opacity = .34 + m.flash * .6
    }
    for (const s of shocks) {
      s.t += dt
      s.m.visible = s.t < .32
      s.m.scale.setScalar(1 + s.t * 6); s.m.material.opacity = Math.max(0, 1 - s.t / .32) * .85
    }
    let count = 0
    parts = parts.filter(p => {
      p.age += dt
      if (p.age > p.life) return false
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      if (mode === 'play') p.z += dt * SPEED * .5
      const k = 1 - p.age / p.life
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.age * p.spin, p.age * p.spin * .7, p.spin); dummy.scale.setScalar(p.size * Math.min(1, k * 2.5)); dummy.updateMatrix()
      pool.setMatrixAt(count, dummy.matrix); pool.setColorAt(count++, tint.setHex(p.hex))
      return true
    })
    pool.count = count; pool.instanceMatrix.needsUpdate = true; if (pool.instanceColor) pool.instanceColor.needsUpdate = true

    if (mode === 'play' && world.party && rand() < dt * 2.5) burst((rand() - .5) * 7, 2 + rand() * 2.5, -10, 40, CONFETTI[Math.floor(rand() * 5)], 2.8, .08, 1.6, 1.1)
    const lit = mode === 'home' ? .3 : mode === 'finale' || (mode === 'end' && lives > 0) ? 1 : clamp(litBoost * .25 + combo / 32 + Math.max(0, now / S.end) * .15)
    const hype = mode === 'finale' ? 1 : clamp((combo - 6) / 18)
    world.update(dt, dist, beat, lit, hype, t)
    world.skyU.flash.value = flash * .8 + pulse * .05

    // 镜头：首页近看狮头，开打后退到身后；只跟着拍子轻轻起伏
    camMix = ease(camMix, mode === 'home' ? 0 : win ? .25 : 1, 3.2, dt)
    const m = camMix
    cam.fov = baseFov - (flash * 1.5); cam.updateProjectionMatrix()
    cam.position.set(lion.root.position.x * .12, 2.35 + 1.25 * m + pulse * .025, 4.3 + 1.0 * m)
    cam.lookAt(lion.root.position.x * .06, .75 - .1 * m, -2.6 * m)
  }

  if (mode === 'play') guides()
  $('#bar').style.width = clamp(now / S.end) * 100 + '%'
  renderer.render(scene, cam)

  // 掉帧就降清晰度
  if (mode === 'play') { frames++; slow += dt; if (frames === 90) { if (slow > 2 && ratio > .9) { ratio *= .8; size() } frames = 0; slow = 0 } }
}

// 底部两面鼓的收缩圈、采青和长鼓的手势提示
function guides() {
  for (let i = 0; i < 2; i++) {
    const dir = i ? 1 : -1
    const n = S.notes.find(n => n.state === 0 && (n.type === 'both' ? n.got?.[dir] === undefined : n.type === 'tap' && n.side === dir) && n.t > now - GOOD)
    const k = n ? (n.t - now) / .9 : 9
    padState[i].style.opacity = k < 1 ? clamp((1 - k) * 2.5) : 0
    padState[i].style.transform = 'scale(' + (1 + Math.max(0, k) * .85) + ')'
  }
  const n = nextNote()
  let kind = ''
  if (holding) kind = 'holding'
  else if (n && n.type === 'swipe' && n.t - now < 1.3) kind = 'swipe'
  else if (n && n.type === 'hold' && n.t - now < 1.3) kind = 'hold'
  else if (n && n.type === 'both' && n.t - now < 1.3 && n.bar < 4 + (S.index === 3 ? 4 : 0)) kind = 'both'
  if (!kind) { const m = S.notes.find(m => m.state === 0 && m.type === 'trap' && m.t - now < 1.3 && m.t > now - .1); if (m && (S.index === 5 ? m.bar < 8 : m.bar < 2)) kind = 'trap' }
  const cue = $('#cue')
  if (kind !== cueKind) { cueKind = kind; cue.className = kind; cue.innerHTML = kind === 'swipe' ? '<i>︿</i><i>︿</i><span>上滑采青</span>' : kind === 'hold' ? '<b></b><span>按住</span>' : kind === 'holding' ? '<b></b>' : kind === 'both' ? '<em>👆👆</em><span>两边一起点</span>' : kind === 'trap' ? '<em>🧨</em><span>爆竹桩别点！</span>' : '' }
  cue.hidden = !kind
  if (kind === 'hold' || kind === 'holding') {
    const p = kind === 'holding' ? clamp((now - holding.n.t) / (holding.n.end - holding.n.t)) : 0
    cue.style.setProperty('--p', p * 360 + 'deg')
  }
}

const latency = () => au ? clamp(au.ac.outputLatency || au.ac.baseLatency || 0, 0, .12) : 0

/* ---------- 操作 ---------- */
const touches = new Map()
const eventTime = e => now - clamp((performance.now() - e.timeStamp) / 1000, 0, .08)
addEventListener('pointerdown', e => {
  if (e.target.closest('button,#result,#paused,#shop,#stagecard')) return
  e.preventDefault()
  if (mode === 'home') { start(); return }
  if (mode !== 'play') return
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp, used: false })
  tap(e.clientX < innerWidth / 2 ? -1 : 1, e.pointerId, eventTime(e))
})
addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId)
  if (!p || p.used) return
  const up = p.y - e.clientY
  if (up > 28 && up > Math.abs(e.clientX - p.x) * .7 && e.timeStamp - p.at < 500) { p.used = true; swipe(eventTime(e)) }
  else if (e.timeStamp - p.at > 500) { p.x = e.clientX; p.y = e.clientY; p.at = e.timeStamp }
})
const lift = e => { touches.delete(e.pointerId); release(e.pointerId) }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
addEventListener('contextmenu', e => e.preventDefault())
// 手机浏览器要等手指抬起才允许出声；声音时钟不走，整局就停在原地
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (au && mode !== 'pause' && au.ac.state !== 'running') au.ac.resume() }, true)
const KEYS = { ArrowLeft: -1, KeyF: -1, KeyA: -1, ArrowRight: 1, KeyJ: 1, KeyD: 1 }
addEventListener('keydown', e => {
  if (!$('#shop').hidden) {
    if (e.code === 'Escape') closeShop()
    if (e.code in KEYS || ['Space', 'KeyW', 'ArrowUp'].includes(e.code)) e.preventDefault()
    return
  }
  if (e.repeat) return
  if (e.code === 'Escape') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); return }
  if (mode === 'home' && (e.code === 'Space' || e.code in KEYS)) { e.preventDefault(); start(); return }
  if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyW') { e.preventDefault(); swipe() }
  else if (e.code in KEYS) tap(KEYS[e.code], e.code)
})
addEventListener('keyup', e => release(e.code))
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

$('#pause').onclick = pause
$('#resume').onclick = resume
$('#quit').onclick = home
$('#again').onclick = start
$('#next').onclick = () => { stageNo++; save.stage = stageNo; store(); start() }
$('#back').onclick = home
const pick = d => { stageNo = (stageNo + d + STAGES.length) % STAGES.length; save.stage = stageNo; store(); reset(); show() }
$('#prev').onclick = () => pick(-1)
$('#fwd').onclick = () => pick(1)
$('#endlessBtn').onclick = () => { if (!endlessOpen()) { nudge($('#endlessBtn')); say('舞完前两关开启', 'bad'); return } stageNo = -1; start() }
$('#shopBtn').onclick = openShop
$('#toShop').onclick = openShop
$('#closeShop').onclick = closeShop
$('#upgrades').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const u = UPGRADES.find(u => u.id === b.dataset.u), l = level(u.id)
  if (l >= u.price.length || save.coins < u.price[l]) { nudge(b); buySound(false); return }
  save.coins -= u.price[l]; save.upg[u.id] = l + 1; store(); buySound(true); drawShop()
}
$('#skins').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const i = +b.dataset.s
  if (!save.own.includes(i)) {
    if (save.coins < SKINS[i].price) { nudge(b); buySound(false); return }
    save.coins -= SKINS[i].price; save.own.push(i)
  }
  save.skin = i; lion.setSkin(i); store(); buySound(true); drawShop()
}
function soundIcon() { $('#waves').setAttribute('d', save.muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14') }
$('#sound').onclick = () => { save.muted = !save.muted; store(); if (au) au.master.gain.value = save.muted ? 0 : .85; soundIcon() }

soundIcon(); reset(); show(); requestAnimationFrame(frame)
