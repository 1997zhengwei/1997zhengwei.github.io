import * as T from './vendor/three.module.js'
import { SONGS, BODY, TAIL } from './music.js'
import { LEVELS, SMALL, buildLevel } from './chart.js'
import { createAudio, buffer } from './audio.js'
import { createWorld, ITEMS, laneX, SPOT, THEMES } from './world.js'

const $ = s => document.querySelector(s), PI = Math.PI, sin = Math.sin, rnd = Math.random
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const GOOD = .18, PERFECT = .085, HOPS = 3, STEP = 2.05, LOOKAHEAD = 1.15, FAR = -6.4
const YUAN = { mug: 39, glass: 28, pot: 66, phone: 4999, plate: 45, clock: 88, remote: 120, yarn: 12, book: 58, apple: 6, cake: 268, gift: 199, vase: 2888, bowl: 1666 }

const UPGRADES = [
  { id: 'paw', icon: '🐾', name: '长爪子', desc: '判定放宽 12%', price: [200, 500, 1200] },
  { id: 'fish', icon: '🐟', name: '小鱼干', desc: '金币 +25%', price: [150, 350, 700, 1200] },
  { id: 'face', icon: '😼', name: '厚脸皮', desc: '失误掉得少', price: [250, 600, 1200] },
]
const SKINS = [
  { id: 'orange', icon: '#ffa445', name: '橘猫', price: 0 }, { id: 'black', icon: '#2e2c38', name: '黑猫', price: 200 }, { id: 'cow', icon: 'linear-gradient(135deg,#fff 50%,#2e2c38 50%)', name: '奶牛猫', price: 400 },
  { id: 'siam', icon: 'radial-gradient(#8a6050 35%,#f2e2c8 40%)', name: '暹罗', price: 700 }, { id: 'calico', icon: 'conic-gradient(#ff9a30 33%,#3a3440 0 66%,#fff 0)', name: '三花', price: 1100 }, { id: 'queen', icon: 'linear-gradient(#ffd23a 40%,#fff 0)', name: '女王', price: 1600 },
]

/* ---------- 存档 ---------- */
let save = { stars: [], best: [], level: 0, muted: false, coins: 0, upg: {}, skins: ['orange'], wear: 'orange' }
try { save = Object.assign(save, JSON.parse(localStorage.cat1 || '{}')) } catch { }
const store = () => { try { localStorage.cat1 = JSON.stringify(save) } catch { } }
for (let i = 0; i < LEVELS.length; i++) { save.stars[i] ||= 0; save.best[i] ||= 0 }
const open = i => i === 0 || save.stars[i - 1] > 0
const up = id => save.upg[id] || 0
const affordable = () => UPGRADES.some(u => up(u.id) < u.price.length && save.coins >= u.price[up(u.id)]) || SKINS.some(o => !save.skins.includes(o.id) && save.coins >= o.price)
const money = v => '¥' + v.toLocaleString('en-US')

/* ---------- 场景 ---------- */
let renderer
try { renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }) } catch (e) { $('#err').hidden = false; throw e }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap
document.body.prepend(renderer.domElement)
const scene = new T.Scene(), cam = new T.PerspectiveCamera(48, 1, 1, 90)
const world = createWorld(scene)
world.skin(save.wear)
let ratio = Math.min(devicePixelRatio, 1.75), W = 400, H = 580
const camBase = new T.Vector3(0, 6.2, 9), camLook = new T.Vector3(0, 0, -2.5)
function size() {
  W = innerWidth; H = innerHeight
  renderer.setPixelRatio(Math.min(ratio, Math.sqrt(1700000 / (W * H))))
  renderer.setSize(W, H)
  cam.aspect = W / H
  cam.fov = clamp(2 * Math.atan(.31 / cam.aspect) * 180 / PI, 40, 72)
  cam.position.copy(camBase); cam.lookAt(camLook)
  cam.setViewOffset(W, H, 0, Math.round(H * .025), W, H)
  cam.updateProjectionMatrix(); cam.updateMatrixWorld()
}
const tmp = new T.Vector3()
function screen(x, y, z) { const p = tmp.set(x, y, z).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H] }
const markPos = n => n.type === 'look' ? screen(3, 2.85, -8.4) : screen(laneX(n.side), n.type === 'big' ? .75 : .42, SPOT)

/* ---------- 状态 ---------- */
let levelNo = open(save.level) && LEVELS[save.level] ? save.level : 0, S = null, au = null
let mode = 'home', t0 = 0, now = -9, step = -16, ai = 0, clock = 0, lastFrame = performance.now()
let score = 0, combo = 0, maxCombo = 0, hits = 0, perfects = 0, judged = 0, excite = .6, holding = null, earned = 0, banked = true
let win = 1, coinMul = 1, bonusAt = 0, ambient = 0, spawnT = 0, spawnN = 0, partyHits = 0, failAt = 0, shake = 0, frames = 0, slow = 0, returned = false
let watch = null // 铲屎官正在看的那一次
let live = [] // 桌上的东西

function clearTable() { for (const n of live) { n.g && world.free(n.g); n.g = null } live = []; world.clear(); world.push('l', null); world.push('r', null) }
function setLevel() {
  clearTable(); S = buildLevel(levelNo); world.setTheme(levelNo)
  world.look(false); world.angry(false); world.leave(false); world.face('normal'); watch = null
}

/* ---------- 声音 ---------- */
let warm = [['paw',60], ['thud', 40], ['crash', 60], ['slideup', 60], ['slideup', 72], ['slidedown', 72], ['wah', 46], ['wah', 43], ['wah', 40], ['timp', 36], ['meow', 67], ['meow', 76], ['meow', 58], ['shatter', 60], ['splat', 60], ['wood', 60], ['wood', 67], ['wood', 74], ['bell', 88], ['bell', 84], ['bell', 79]]
function queueSong() {
  const add = (v, m) => warm.push([v, m])
  for (let k = -16; k < (BODY + TAIL) * 4; k++) S.step(k, add, 1)
  for (const n of S.notes) add(S.lead, n.m)
  for (const n of S.targets) if (n.kind) add(ITEMS[n.kind][2], n.m)
}
function warmSome(ms) { const s = performance.now(); while (warm.length && performance.now() - s < ms) buffer(...warm.shift()) }
;(function idle() { if (mode === 'home') warmSome(8); setTimeout(idle, 30) })()
function ensureAudio() {
  if (!au) au = createAudio()
  au.ac.resume(); au.master.gain.value = save.muted ? 0 : .8
}
const sfx = (v, m, gain = 1, pan = 0, send = .4, delay = 0) => au.play(v, m, au.ac.currentTime + delay, gain, pan, send)
const voice = (v, m, t, gain, pan, send) => au.play(v, m, t0 + t, gain, pan, send)
function accompany() {
  const ct = au.ac.currentTime - t0
  while (step < (BODY + TAIL) * 4 && S.timeAt(step / 4) <= ct + .2) S.step(step++, voice, excite)
  while (ai < S.auto_.length && S.auto_[ai].t < ct + .2) {
    const n = S.auto_[ai++]
    au.play(S.lead, n.m, t0 + n.t, S.gain * (n.guide ? .27 : .66), 0, .32)
  }
}
const panOf = side => side === 'l' ? -.45 : .45
// 拍中的那一下：主奏乐器 + 这件东西自己的声音
function sing(n, perfect) {
  const p = panOf(n.side)
  sfx(S.lead, n.m, S.gain*.8, p, .34)
  sfx('xylo', n.m, .16, p, .35)
  sfx(ITEMS[n.kind][2], n.m, .17, p, .4)
  sfx('thud', 40, .17, p, .06)
  sfx('paw',60,perfect ? .41 : .30,p,.07)
  if (perfect) sfx('bell', n.m + 12, .085, -p, .55, .015)
}
// 离现在至少 gap 拍的下一个整拍，还有几秒
const toBeat = gap => clamp(S.timeAt(Math.ceil(S.beatAt(now) + gap)) - now, .45, 1.15)

/* ---------- 流程 ---------- */
function reset() {
  setLevel()
  now = -9; step = -16; ai = 0; score = combo = maxCombo = hits = perfects = judged = earned = partyHits = 0
  excite = .6; holding = null; win = 1 + .12 * up('paw'); coinMul = 1 + .25 * up('fish'); shake = 0; returned = false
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
function pause() { if (mode !== 'play' && mode !== 'bonus') return; prevMode = mode; mode = 'pause'; au.ac.suspend(); show() }
function resume() { au.ac.resume(); mode = prevMode; show() }
function fail() {
  mode = 'fail'; failAt = performance.now(); holding = null; au.newRun()
  world.look(true); world.angry(true); world.face('shock', 9); shake = .4
  ;[46, 43, 40].forEach((m, i) => sfx('wah', m, .5, 0, .5, i * .24)); sfx('meow', 58, .5, 0, .5, .75)
  say('被拎走啦！', W / 2, H * .4, 'bad')
}
function startBonus() {
  mode = 'bonus'; bonusAt = au.ac.currentTime; holding = null; spawnT = 0; spawnN = 0; returned = false
  world.look(false); world.angry(false); world.leave(true); world.face('normal'); watch = null; hud()
  for (let i = 0; i < 8; i++) sfx('bell', [72, 76, 79, 84, 79, 84, 88, 91][i], .28, 0, 1, i * .1)
  sfx('meow', 76, .3); show(); $('#free').hidden = false
}
function results(won) {
  mode = 'end'
  const total = S.targets.length, rate = hits / total
  const stars = !won ? 0 : rate >= .95 && perfects >= total * .5 ? 3 : rate >= .85 ? 2 : 1
  const fresh = score > save.best[levelNo], first = won && save.stars[levelNo] === 0
  if (won) earned += (40 + levelNo * 20 + stars * 20) * coinMul
  save.best[levelNo] = Math.max(score, save.best[levelNo]); save.stars[levelNo] = Math.max(stars, save.stars[levelNo])
  const got = Math.floor(earned); bank(); store()
  $('#stars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '被抓现行'
  $('#total').textContent = money(score)
  $('#detail').textContent = (won ? '' : '撑到 ' + Math.round(clamp(now / S.timeAt(BODY)) * 100) + '% · ') + '得手 ' + hits + '/' + total + ' · 连中 ' + maxCombo + (fresh && won ? ' · 闯祸新纪录' : '')
  $('#earn').textContent = '+' + got
  $('#gift').hidden = !first
  $('#gift').textContent = levelNo + 1 < LEVELS.length ? '✦ 新房间 · ' + LEVELS[levelNo + 1].name : '✦ 全屋沦陷'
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
  if (YUAN[n.kind]) score += Math.round(YUAN[n.kind] * (perfect ? 1 : .7) * (1 + Math.min(4, Math.floor(combo / 10)) * .25))
  coins((perfect ? 2 : 1) + Math.floor(combo / 20))
  const [x, y] = n.type === 'look' ? screen(0, 2.7, -2.2) : markPos(n)
  say(word || (YUAN[n.kind] ? money(YUAN[n.kind]) : '好'), x, y, perfect ? 'gold' : '')
  if (combo % 10 === 0) { say('连中 ' + combo, W / 2, H * .34, 'big'); sfx('meow', 76, .28, 0, .6); for (const x of [-2.6, 2.6]) world.burst(x, 2.4, -2, 0xff6aa0, 16) }
  if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(perfect ? 16 : 9)
  hud()
}
function bad(n, word, heavy = 1) {
  n.state = 2; n.age = 0; judged++; combo = 0
  excite = clamp(excite - .11 * heavy * (1 - .22 * up('face')))
  sfx('thud', 40, .4)
  const [x, y] = n.type === 'look' ? screen(0, 2.7, -2.2) : markPos(n)
  say(word, x, y, 'bad'); hud()
  if (excite <= 0) fail()
}
const windowFor = n => GOOD * win * (n.b < 8 && levelNo === 0 ? 1.3 : 1) * (n.type === 'look' ? 1.35 : 1)
function smash(n, power = 1) {
  n.state = 1; n.hopping = false
  const g = n.g || world.take(n.kind)
  if (!n.g) g.position.set(laneX(n.side), 0, SPOT)
  n.g = null
  const kind = n.kind, p = panOf(n.side), [breaks, color, v] = ITEMS[kind], big = kind === 'vase' || kind === 'bowl'
  g.scale.setScalar(g.userData.size)
  const T_ = toBeat(.9)
  if (au && mode !== 'home') {
    if (breaks) { sfx(v === 'splat' ? 'splat' : 'shatter', 60, big ? .42 : .17, p, .4, T_); if (big) sfx('crash', 60, .2, p, .5, T_) }
    else sfx(v, n.m, .13, p, .3, T_)
  }
  world.knock(g, n.side, power, T_, at => {
    if (mode === 'home') return
    if (big) { shake = .3; say('哐当！', ...screen(at.x * .7, .2, at.z), 'big') }
  })
  world.burst(laneX(n.side), .6, SPOT, color, 9)
  if (mode !== 'home') pow(n.side)
}
// 拍中时爪子上炸开的漫画字
function pow(side) {
  const [x, y] = screen(laneX(side) * 1.12, .55, SPOT), el = document.createElement('div')
  el.className = 'pow ' + side; el.textContent = ['啪！', '嘭！', '嗖！', '啪叽！'][Math.floor(rnd() * 4)]
  el.style.left = clamp(x, 44, W - 44) + 'px'; el.style.top = y + 'px'; document.body.append(el)
  el.animate([{ transform: 'translate(-50%,-50%) scale(.3) rotate(-14deg)' }, { transform: 'translate(-50%,-60%) scale(1.12) rotate(6deg)', offset: .35 }, { transform: 'translate(-50%,-70%) scale(1) rotate(0)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-90%) scale(.8)', opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => el.remove()
}
// 闯祸被看见
function caught(side) {
  combo = 0; excite = clamp(excite - .18 * (1 - .22 * up('face')))
  world.angry(true); world.face('shock', 1.1); shake = .35
  sfx('wah', 46, .45); sfx('wah', 40, .45, 0, .5, .22); sfx('thud', 40, .5); sfx('meow', 58, .3, panOf(side), .5, .15)
  say('喂！！', W / 2, H * .3, 'bad'); hud()
  if (excite <= 0) fail()
}
function swat(side, when, id) {
  if (mode === 'bonus') return party(side)
  if (mode !== 'play') return
  world.swat(side)
  if (watch && now >= watch.t + .04 && now < watch.end - .06) { sfx('thud', 40, .3, panOf(side)); return caught(side) }
  let match = null, other = null
  for (const n of S.targets) {
    if (n.state !== 0 || n.type === 'look') continue
    const off = Math.abs(n.t - when)
    if (off > windowFor(n)) continue
    if (n.side === side) { if (!match || off < Math.abs(match.t - when)) match = n }
    else if (!other || off < Math.abs(other.t - when)) other = n
  }
  if (!match) {
    sfx('wood', 60, .2, panOf(side))
    // 拍错边只断连击，对的那件还能补
    if (other && other.type !== 'cactus') { combo = 0; excite = clamp(excite - .02, .05); const [x, y] = markPos(other); say('另一只爪！', x, y, 'bad'); hud() }
    return
  }
  const n = match, perfect = Math.abs(n.t - when) <= PERFECT * win
  if (n.type === 'cactus') {
    world.face('ouch', .9); shake = .2; sfx('meow', 76, .4, panOf(side)); world.burst(laneX(side), .8, SPOT, 0xff5a6a, 14)
    bad(n, '扎手！'); return
  }
  if (n.type === 'big') {
    n.state = 3; holding = { n, id, perfect, side }
    n.hopping = false; world.face('smug', n.end - now + .3)
    sfx('paw',60,.36,panOf(side),.08); sfx(S.lead, n.m, S.gain*.8, panOf(side), .4); sfx(ITEMS[n.kind][2], n.m, .16, panOf(side)); sfx('slideup', 60, .2, panOf(side), .4); return
  }
  smash(n); world.face('smug', .32); sing(n, perfect); good(n, perfect)
}
function innocent(when) {
  if (mode === 'bonus') { world.face('innocent', .6); sfx('bell', 84, .2, 0, 1); return }
  if (mode !== 'play') return
  const n = S.targets.find(n => n.state === 0 && n.type === 'look' && Math.abs(n.t - when) <= windowFor(n))
  if (!n) { world.face('innocent', .45); sfx('meow', 67, .1); return }
  const perfect = Math.abs(n.t - when) <= PERFECT * win * 1.35
  n.state = 1; world.face('innocent', Math.max(.6, n.end - now + .15))
  sfx('bell', 79, .3, 0, 1); sfx('bell', 84, .24, 0, 1, .09); sfx('meow', 76, .22, 0, .6, .05)
  score += perfect ? 300 : 200; coins(2); good(n, perfect, '我很乖～')
}
function letGo(id) {
  if (mode !== 'play' || !holding || (id !== undefined && id !== holding.id)) return
  const n = holding.n
  if ((now - n.t) / (n.end - n.t) >= .55) finishHold()
  else { world.push(holding.side, null); holding = null; world.face('ouch', .5); sfx('slidedown', 72, .2); bad(n, '松早了') }
}
function finishHold() {
  const { n, side } = holding; holding = null
  world.push(side, null); world.swat(side)
  smash(n, 1.15); world.face('smug', .7); sing(n, true); sfx(S.lead, n.m + 7, S.gain * .7, 0, .6, .09); shake = .25
  coins(6); good(n, true, money(YUAN[n.kind]) + '！')
}
// 主人出门：左右乱拍
function party(side) {
  if (au.ac.currentTime - bonusAt < .4 || returned) return
  world.swat(side)
  const n = live.filter(n => n.type === 'show' && n.side === side && n.g && n.z > -3).sort((a, b) => b.z - a.z)[0]
  if (!n) { sfx('wood', 60, .2, panOf(side)); return }
  partyHits++; n.m = [72, 74, 76, 79, 81, 84, 79, 76][partyHits % 8]
  live.splice(live.indexOf(n), 1); smash(n)
  sfx(S.lead, n.m, S.gain * .8, panOf(side)); sfx(ITEMS[n.kind][2], n.m, .18, panOf(side)); sfx('thud', 40, .2)
  if (partyHits <= 30) coins(1)
  score += YUAN[n.kind] || 20; hud()
}

/* ---------- 东西滑过来 ---------- */
// 蹦法：每拍一跳，先蹲一下再起跳，正好在拍点落地；返回 [离爪子还有几步, 离地高度, 压扁程度]
function hop(d) {
  if (d <= 0) return [0, 0, Math.max(0, 1 + d * 7)]
  const k = Math.floor(d), p = 1 - (d - k), m = clamp((p - .42) / .58)
  return [k + 1 - m * m * (3 - 2 * m), sin(PI * m), Math.max(0, 1 - p / .22) + clamp((p - .25) / .17) * (m ? 0 : .7)]
}
function pose(g, x, z, up, squash) {
  const s = g.userData.size
  g.position.set(x, up * .75, z)
  g.scale.set(s * (1 + squash * .2 - up * .06), s * (1 - squash * .26 + up * .1), s * (1 + squash * .2 - up * .06))
}
function table(dt) {
  const beat = S.beatAt(now)
  if (mode === 'play') for (const n of S.targets) {
    if (n.beat - beat > HOPS) { if (n.t - now > 3) break; continue }
    if (n.type !== 'look' && !n.g && !n.gone && n.state === 0) { n.g = world.take(n.kind); n.hopping = true; live.push(n) }
  }
  for (let i = live.length - 1; i >= 0; i--) {
    const n = live[i]
    if (!n.g) { live.splice(i, 1); n.gone = true; continue }
    const x = laneX(n.side)
    if (n.type === 'show') {
      // 主人出门时（和首页上）的东西：照着拍子蹦，蹦到头自己被拍掉
      const [steps, up, squash] = hop(n.at - (mode === 'bonus' ? beat : clock * 1.7))
      n.z = SPOT - steps * STEP
      if (steps === 0 && squash < .5) { live.splice(i, 1); world.swat(n.side); smash(n, .8); continue }
      pose(n.g, x, n.z, up, squash); continue
    }
    if (n.state === 0) {
      const d = n.beat - beat, [steps, up, squash] = hop(d)
      n.z = SPOT - steps * STEP
      pose(n.g, x, n.z, up, squash)
      n.g.visible = d <= HOPS
    } else if (n.state === 3) {
      // 大件被慢慢推到桌边，跟着晃
      const p = clamp((now - n.t) / (n.end - n.t))
      n.g.position.set(x + (n.side === 'l' ? -1 : 1) * p * 1.15, 0, SPOT)
      n.g.rotation.z = sin(clock * 38) * .06 * (.4 + p) + (n.side === 'l' ? 1 : -1) * p * .18
      world.push(n.side, n.g.position)
    } else if (n.state === 2) {
      // 没拍到：原地晃两下，被收走
      n.age += dt
      n.g.rotation.z = sin(n.age * 40) * .1 * Math.max(0, 1 - n.age * 2)
      if (n.age > .4) n.g.position.y += dt * (n.age - .4) * 30
      if (n.age > .9) { world.free(n.g); n.g = null; n.gone = true; live.splice(i, 1) }
    }
    if (n.g?.userData.fish) n.g.userData.fish.position.x = sin(clock * 3) * .18
  }
}

/* ---------- 界面 ---------- */
function say(text, x, y, kind = '') {
  const el = document.createElement('div'); el.className = 'word ' + kind; el.textContent = text
  el.style.left = clamp(x, 70, W - 70) + 'px'; el.style.top = Math.max(120, y) + 'px'; document.body.append(el)
  el.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(1.8)' }, { opacity: 1, transform: 'translate(-50%,-90%) scale(1)', offset: .2 }, { opacity: 1, offset: .65 }, { opacity: 0, transform: 'translate(-50%,-180%) scale(1)' }], { duration: kind === 'big' ? 900 : 650, fill: 'forwards' }).onfinish = () => el.remove()
}
function nudge(el) { el.animate([{ translate: '0' }, { translate: '-8px' }, { translate: '8px' }, { translate: '0' }], 260) }
function hud() {
  $('#score').textContent = money(score)
  $('#purse').textContent = Math.floor(earned)
  $('#combo').innerHTML = combo > 1 && mode === 'play' ? combo + '<small>连中</small>' : ''
  $('#meter i').style.width = excite * 100 + '%'
  $('#meter').classList.toggle('low', excite < .3)
}
function show() {
  const inGame = mode !== 'home'
  $('#home').hidden = inGame
  $('#hud').hidden = !inGame
  $('#pads').hidden = !(mode === 'play' || mode === 'bonus')
  $('#pause').hidden = !(mode === 'play' || mode === 'bonus')
  $('#paused').hidden = mode !== 'pause'
  $('#result').hidden = mode !== 'end'
  $('#free').hidden = true
  if (mode !== 'play') { for (const e of marks) e.style.display = 'none'; $('#hint').hidden = true; for (const el of Object.values(pads)) el.classList.remove('due', 'hot', 'no') }
  if (mode === 'home') {
    const i = levelNo, o = open(i)
    $('#name').textContent = (o ? '' : '🔒 ') + LEVELS[i].name
    $('#info').textContent = SONGS[i].by + '《' + SONGS[i].title + '》 ' + '★'.repeat(save.stars[i]) + '☆'.repeat(3 - save.stars[i])
    $('#card').classList.toggle('shut', !o)
    $('#go span').textContent = o ? '点一下开拍' : '先拍完《' + LEVELS[i - 1].name + '》'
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
  $('#outfits').innerHTML = SKINS.map(o => {
    const own = save.skins.includes(o.id)
    return `<button data-o="${o.id}" class="${save.wear === o.id ? 'on' : own || save.coins >= o.price ? '' : 'shut'}"><i style="background:${o.icon}"></i><b>${o.name}</b><em>${save.wear === o.id ? '✓' : own ? '换上' : o.price}</em></button>`
  }).join('')
}
let shopFrom = 'home'
function openShop() { shopFrom = mode; drawShop(); $('#shop').hidden = false; $('#result').hidden = true }
function closeShop() { $('#shop').hidden = true; if (shopFrom === 'end') { $('#result').hidden = false; $('#toShop').classList.toggle('dot', affordable()) } else show() }

/* 爪子位置上的提示圈，按钮跟着一起收缩 */
const marks = Array.from({ length: 6 }, () => { const e = document.createElement('div'); e.className = 'mark'; e.innerHTML = '<b></b><i></i><span></span>'; $('#marks').append(e); return e })
const pawIcons = document.querySelectorAll('#pads svg')
const pads = Object.fromEntries([...document.querySelectorAll('#pads button')].map(b => [b.dataset.d, b]))
function drawMarks() {
  let k = 0, hint = ''
  const due = {}
  for (const n of S.targets) {
    const lead = n.t - now
    if (lead > LOOKAHEAD) break
    if (n.state !== 0 && n.state !== 3) continue
    due[n.side] ||= { n, lead }
    if (n.type === 'look') hint = '主人要回头！按“装乖”'
    else if (n.type === 'cactus') hint ||= '仙人掌！别碰'
    else if (n.type === 'big') hint ||= '大件：按住推下去'
    else if (judged < 3 && levelNo === 0) hint ||= '圈合上时，拍那一边'
    if (k >= marks.length) continue
    const e = marks[marks.length - 1 - k++], [x, y] = markPos(n)
    e.style.display = 'block'
    e.className = 'mark ' + n.type + ' ' + n.side + (Math.abs(lead) < .11 ? ' hot' : '') + (n.state === 3 ? ' on' : '')
    e.style.transform = `translate(${x}px,${y}px)`
    e.style.zIndex = 20 - k
    e.style.opacity = clamp((LOOKAHEAD - lead) * 3.5) * (k > 3 ? .5 : 1)
    e.style.setProperty('--p', (n.state === 3 ? clamp((now - n.t) / (n.end - n.t)) : 0) * 360 + 'deg')
    e.children[0].style.transform = `scale(${1 + clamp(lead / LOOKAHEAD) * 1.4})`
    e.children[2].textContent = n.type === 'look' ? '装乖' : n.type === 'cactus' ? '别碰' : n.type === 'big' ? '按住' : ''
  }
  for (let i = 0; i < marks.length - k; i++) marks[i].style.display = 'none'
  if (watch && now < watch.end) hint = watch.state === 1 ? '……别动' : '主人盯着呢，别动！'
  $('#hint').hidden = !hint; $('#hint').textContent = hint
  for (const [d, el] of Object.entries(pads)) {
    const x = due[d], cactus = x?.n.type === 'cactus'
    el.classList.toggle('due', !!x && !cactus)
    el.classList.toggle('no', cactus || (d !== 'm' && !!watch && now < watch.end))
    el.classList.toggle('hot', !!x && !cactus && (x.n.state === 3 || Math.abs(x.lead) < .11))
    if (x) el.querySelector('u').style.transform = `scale(${1 + clamp(x.lead / LOOKAHEAD) * .5})`
  }
}

const latency = () => au ? clamp(au.ac.outputLatency || au.ac.baseLatency || 0, 0, .12) : 0

function update(dt, stamp) {
  if (mode === 'play') {
    now = au.ac.currentTime - t0 - latency()
    warmSome(3); accompany()
    // 主人回头：提前一拍开始转身
    if (watch && now >= watch.end) { watch = null; world.look(false); world.angry(false) }
    if (!watch) {
      const l = S.targets.find(n => n.type === 'look' && now >= n.t - .34 && now < n.end)
      if (l) { watch = l; world.look(true); say('？', ...screen(2.1, 3.3, -8.4), 'big') }
    }
    for (const n of S.targets) {
      if (mode !== 'play' || n.t > now) break
      if (n.state !== 0 || now <= n.t + windowFor(n)) continue
      if (n.type === 'cactus') { n.state = 1; good(n, false, '忍住了'); if (n.g) n.fade = true }
      else if (n.type === 'look') { world.angry(true); world.face('shock', 1); shake = .3; sfx('brass', 45, .3); bad(n, '被发现啦', 1.3) }
      else bad(n, '没拍到')
    }
    for (const n of live) if (n.fade && n.g) { n.state = 2; n.age = .4; n.fade = false }
    if (holding && now >= holding.n.end) finishHold()
    if (mode === 'play' && now >= S.timeAt(BODY)) startBonus()
  } else if (mode === 'bonus') {
    now = au.ac.currentTime - t0
    accompany()
    const e = au.ac.currentTime - bonusAt
    spawnT -= dt
    if (spawnT <= 0 && e < 6.6) {
      spawnT = .26; spawnN++
      const side = spawnN % 2 ? 'l' : 'r', kind = SMALL[Math.floor(rnd() * SMALL.length)], g = world.take(kind)
      g.position.set(laneX(side), -9, FAR)
      live.push({ type: 'show', side, kind, g, z: FAR, at: Math.ceil(S.beatAt(now) * 2) / 2 + 2, m: 72 })
    }
    if (e > 7.4 && !returned) {
      // 主人回来了
      returned = true; world.leave(false); world.look(true); world.angry(true); world.face('innocent', 5); shake = .4; $('#free').hidden = true
      sfx('wah', 46, .5); sfx('wah', 43, .5, 0, .5, .24); sfx('wah', 40, .55, 0, .5, .48); sfx('crash', 60, .2)
      say('！！！', W / 2, H * .3, 'big')
    }
    if (e > 9.6) results(true)
  } else if (mode === 'home' || mode === 'end' || mode === 'fail') {
    if (mode === 'fail' && stamp - failAt > 1500) results(false)
    ambient -= dt
    if (mode === 'home' && ambient <= 0) {
      ambient = 1.8 + rnd()
      const side = rnd() < .5 ? 'l' : 'r', kind = SMALL[Math.floor(rnd() * SMALL.length)], g = world.take(kind)
      g.position.set(laneX(side), -9, FAR)
      live.push({ type: 'show', side, kind, g, z: FAR, at: Math.ceil(clock * 1.7) + 3, m: 72 })
    }
  }
}

function frame(stamp) {
  requestAnimationFrame(frame)
  const dt = clamp((stamp - lastFrame) / 1000, 0, .05); lastFrame = stamp
  if (mode === 'pause') { renderer.render(scene, cam); return }
  clock += dt
  update(dt, stamp)
  table(dt)
  const inSong = mode === 'play' || mode === 'bonus'
  const beat = inSong ? S.beatAt(now) : clock * 1.7
  if (inSong) {
    const pulse = Math.exp(-7 * (beat - Math.floor(beat)))
    const scale = 1 + (watch ? 0 : .105*pulse)
    for(const icon of pawIcons) icon.style.scale = scale.toFixed(3)
  }
  const coming = mode === 'play' ? live.find(n => n.state === 0 && n.g && n.g.visible) : null
  world.update(dt, clock, beat, mode === 'bonus' ? 1 : mode === 'play' ? excite * .8 + clamp(combo / 30) * .3 : .5, coming ? (coming.side === 'l' ? -1 : 1) : 0)
  shake *= Math.exp(-dt * 9)
  const breathe = 1 - Math.exp(-((beat % 1 + 1) % 1) * 5) * (Math.floor(beat) % 4 === 0 ? .016 : .006) * (inSong && !watch ? 1 : 0)
  cam.position.copy(camBase).multiplyScalar(breathe); cam.position.x += sin(clock * 70) * shake * .5
  if (mode === 'play') drawMarks()
  if (inSong) $('#prog i').style.width = clamp(now / S.timeAt(BODY)) * 100 + '%'
  renderer.render(scene, cam)
  if (mode === 'play') { frames++; slow += dt; if (frames === 90) { if (slow > 2.1 && ratio > .9) { ratio *= .8; size() } frames = 0; slow = 0 } }
}

/* ---------- 操作：三个大按钮；点屏幕左右两边也能拍 ---------- */
const touches = new Map()
const eventTime = e => now - clamp((performance.now() - e.timeStamp) / 1000, 0, .08)
function press(d, when, id) { if (d === 'm') innocent(when); else swat(d, when, id) }
addEventListener('pointerdown', e => {
  const pad = e.target.closest('#pads button')
  if (!pad && e.target.closest('button,#result,#paused,#shop,#card,#pads')) return
  e.preventDefault()
  if (mode === 'home') { start(); return }
  if (mode !== 'play' && mode !== 'bonus') return
  pad?.classList.add('down')
  touches.set(e.pointerId, pad)
  press(pad ? pad.dataset.d : e.clientX < W / 2 ? 'l' : 'r', eventTime(e), e.pointerId)
})
const lift = e => { touches.get(e.pointerId)?.classList.remove('down'); touches.delete(e.pointerId); letGo(e.pointerId) }
addEventListener('pointerup', lift); addEventListener('pointercancel', lift)
addEventListener('contextmenu', e => e.preventDefault())
// 手机浏览器要等手指抬起才允许出声
for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (au && mode !== 'pause' && au.ac.state !== 'running') au.ac.resume() }, true)
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'm', KeyS: 'm', Space: 'm' }
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (mode === 'pause') resume(); else pause(); return }
  if (e.repeat) return
  if (mode === 'home' && e.code === 'Space') { e.preventDefault(); start(); return }
  if (KEYS[e.code]) { e.preventDefault(); press(KEYS[e.code], now, e.code) }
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
function buy(ok) { ensureAudio(); if (ok) { sfx('bell', 84, .4); sfx('meow', 76, .25, 0, .5, .08) } else sfx('thud', 40, .4) }
$('#upgrades').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const u = UPGRADES.find(u => u.id === b.dataset.u), l = up(u.id)
  if (l >= u.price.length || save.coins < u.price[l]) { nudge(b); buy(false); return }
  save.coins -= u.price[l]; save.upg[u.id] = l + 1; store(); buy(true); drawShop()
}
$('#outfits').onclick = e => {
  const b = e.target.closest('button'); if (!b) return
  const o = SKINS.find(o => o.id === b.dataset.o)
  if (!save.skins.includes(o.id)) {
    if (save.coins < o.price) { nudge(b); buy(false); return }
    save.coins -= o.price; save.skins.push(o.id)
  }
  save.wear = o.id; store(); buy(true); drawShop(); world.skin(o.id)
}
function soundIcon() { $('#waves').setAttribute('d', save.muted ? 'M16 9l6 6m0-6-6 6' : 'M16 8q4 4 0 8M19 5q7 7 0 14') }
$('#sound').onclick = () => { save.muted = !save.muted; store(); if (au) au.master.gain.value = save.muted ? 0 : .8; soundIcon() }

size(); soundIcon(); reset(); show(); requestAnimationFrame(frame)
