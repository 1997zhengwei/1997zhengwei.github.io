// 谱面：旋律里的音变成一辆辆车
import { buildSong, BODY } from './music.js'

// gap 越小车越密
export const LEVELS = [
  { name: '清晨小镇', gap: 1 },
  { name: '圣诞雪夜', gap: .9 },
  { name: '樱花午后', gap: .95 },
  { name: '海滨黄昏', gap: .79 },
  { name: '霓虹雨夜', gap: .64 },
]
export const KINDS = ['car', 'car', 'taxi', 'van', 'scooter', 'icecream']

export function buildLevel(no) {
  const L = LEVELS[no], S = buildSong(no)
  const targets = [], taken = new Set()
  let lastT = -9, busy = -9, section = -1, gotHold = false, gotDuck = false, prev = null, lastDir = 'u', alt = 0, run = 0
  S.notes.forEach((n, i) => {
    const sec = Math.floor(n.b / 16)
    if (sec !== section) { section = sec; gotHold = gotDuck = false }
    if (n.b >= BODY || n.t < busy) return
    // 开头两段的第一关只在正拍来车
    if (no === 0 && sec < 2 && n.b % 1) return
    const gap = [.9, .76, .64, .55, .5][Math.min(4, sec)] * L.gap
    if (n.t - lastT < gap) return
    let type = 'car', end
    if (!gotDuck && n.b % 16 >= 10 && (sec > 0 || no > 0) && n.t - lastT > .7) { type = 'duck'; gotDuck = true; busy = n.t + .8 }
    else if (!gotHold && n.dur >= 1.5 && (sec > 0 || no > 0)) { type = 'bus'; gotHold = true; end = S.timeAt(n.b + n.dur); busy = end + .5 }
    // 旋律往上走从下面来车，往下走从上面来车，再掺进左右
    const diff = prev === null ? 1 : n.m - prev, two = no === 0 && sec === 0
    let dir = lastDir
    if (diff) { const main = two || alt++ % 2 === 0; dir = diff > 0 ? (main ? 'u' : 'r') : (main ? 'd' : 'l') }
    run = dir === lastDir ? run + 1 : 0
    if (run >= 3) { dir = two ? (dir === 'u' ? 'd' : 'u') : { u: 'r', r: 'd', d: 'l', l: 'u' }[dir]; run = 0 }
    // 挨得很近的两辆车不从同一边来，免得叠在一起
    if (dir === lastDir && n.t - lastT < .58) dir = { u: 'r', r: 'd', d: 'l', l: 'u' }[dir]
    lastDir = dir; prev = n.m; lastT = n.t
    const kind = type === 'bus' ? 'bus' : n.b % 16 === 0 && sec >= 2 ? 'ambulance' : KINDS[(i * 7 + sec) % KINDS.length]
    targets.push({ t: n.t, b: n.b, m: n.m, type, dir, kind, end, state: 0 }); taken.add(i)
  })
  // 鸭子过马路的时候，上下方向别开车
  let side = 0
  for (const d of targets) if (d.type === 'duck') for (const n of targets) if (n !== d && n.type !== 'duck' && Math.abs(n.t - d.t) < 1.7 && (n.dir === 'u' || n.dir === 'd')) n.dir = side++ % 2 ? 'l' : 'r'
  return { ...S, level: no, targets, auto_: S.notes.filter((n, i) => !taken.has(i) && n.b < BODY) }
}
