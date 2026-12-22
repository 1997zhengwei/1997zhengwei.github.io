// 六首公版旋律，本项目自行编配。单位：拍（四分音符）。每首正文 80 拍 + 三记终章。
export const BODY = 80, END = 86, U = 2.9

const h = .5
// 不带时值的数字 = 1 拍
const expand = tune => tune.map(n => typeof n === 'number' ? [n, 1] : n)

// 和弦名 → 低音两音 + 三和弦
const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
function chord(name) {
  const aug = name.endsWith('+'), minor = name.endsWith('m'), pc = PC[name.replace(/[m+]$/, '')]
  const root = 42 + (pc - 6 + 12) % 12
  const low = 55 + (pc - 7 + 12) % 12
  return { bass: [root, root + 7], ch: [low, low + (minor ? 3 : 4), low + (aug ? 8 : 7)] }
}
const part = (tune, chords, oct = 0) => ({ tune: expand(tune), chords: chords.split(' ').map(chord), oct })

/* 欢乐颂 */
const ode1 = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, [64, 1.5], [62, h], [62, 2]]
const ode2 = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, [62, 1.5], [60, h], [60, 2]]
const ode3 = [62, 62, 64, 60, 62, [64, h], [65, h], 64, 60, 62, [64, h], [65, h], 64, 62, 60, 62, [55, 2]]
const odeA = 'C C C G C C G G', odeB = 'C C C G C C G C', odeC = 'G C G C G C D G'

/* 友谊地久天长 */
const aulA = [55, [60, 1.5], [60, h], 60, 64, [62, 1.5], [60, h], 62, 64, [60, 1.5], [60, h], 64, 67, [69, 3]]
const aulB = [69, [67, 1.5], [64, h], 64, 60, [62, 1.5], [60, h], 62, 64, [60, 1.5], [57, h], 57, 55, [60, 3]]
const aulC = [69, [67, 1.5], [64, h], 64, 60, [62, 1.5], [60, h], 62, 69, [67, 1.5], [64, h], 64, 67, [69, 3]]
const aulH1 = 'C C G G C C F F', aulH2 = 'C C G G C F C C'

/* 铃儿响叮当 */
const bellA = [64, 64, [64, 2], 64, 64, [64, 2], 64, 67, [60, 1.5], [62, h], [64, 4]]
const bellB = [65, 65, [65, 1.5], [65, h], 65, 64, 64, [64, h], [64, h], 64, 62, 62, 64, [62, 2], [67, 2]]
const bellC = [65, 65, [65, 1.5], [65, h], 65, 64, 64, [64, h], [64, h], 67, 67, 65, 62, [60, 4]]
const bellHA = 'C C C C C C C C', bellHB = 'F F C C D D G G', bellHC = 'F F C C G G C C'

/* 卡农 */
const can1 = [78, 76, 74, 73, 71, 69, 71, 73, 74, 73, 71, 69, 67, 66, 67, 64]
const can2 = [62, 66, 69, 67, 66, 62, 66, 64, 62, 59, 62, 69, 67, 71, 69, 67]
const can3 = [74, 71, 73, 74, 71, 73, 74, 62, 64, 66, 67, 69, 71, 69, 67, 66, 67, 64, 66, 67, 55, 57, 59, 61, 62, 64, 66, 67, 69, 67, 66, 64].map(m => [m, h])
const can4 = [66, 74, 73, 71, 73, 69, 71, 73, 74, 73, 71, 69, 67, 66, 64, 62, 67, 64, 66, 67, 69, 71, 73, 74, 76, 74, 73, 71, 69, 67, 66, 64].map(m => [m, h])
const canH = 'D A Bm F#m G D G A'

/* 康康舞曲 */
const cancan = [[60, 2], [62, h], [65, h], [64, h], [62, h], 67, 67, [67, h], [69, h], [64, h], [65, h],
  62, 62, [62, h], [65, h], [64, h], [62, h], [60, h], [72, h], [71, h], [69, h], [67, h], [65, h], [64, h], [62, h]]
const cancanH = 'C G C C G G C G'

/* 山魔王的宫殿 */
const kingA = [59, 61, 62, 64, 66, 62].map(m => [m, h]).concat([[66, 1], [65, h], [61, h], [65, 1], [64, h], [60, h], [64, 1],
  ...[59, 61, 62, 64, 66, 62, 66, 71, 69, 66, 62, 66].map(m => [m, h]), [69, 2]])
const kingB = [66, 68, 70, 71, 73, 70].map(m => [m, h]).concat([[73, 1], [74, h], [70, h], [74, 1], [73, h], [70, h], [73, 1],
  ...[66, 68, 70, 71, 73, 70].map(m => [m, h]), [73, 1], [74, h], [70, h], [74, 1], [73, 2]])
const kingHA = 'Bm Bm C# C Bm Bm D D', kingHB = 'F# F# D+ F# F# F# D+ F#'

// sky：五段各用哪套天色（下标见 main.js 的 pal）
export const SONGS = [
  {
    title: '欢乐颂', level: 1, bpm: [104, 164], sky: [1, 2, 7, 3, 3], end: 'C', finale: [60, 72, 67],
    parts: [part(ode1, odeA), part(ode2, odeB), part(ode3, odeC), part(ode2, odeB), part(ode2, odeB, 12)],
  },
  {
    title: '友谊地久天长', level: 1, bpm: [100, 156], sky: [0, 1, 7, 2, 3], end: 'C', finale: [60, 72, 67],
    parts: [part(aulA, aulH1), part(aulB, aulH2), part(aulC, aulH1), part(aulB, aulH2), part(aulA, aulH1, 12)],
  },
  {
    title: '铃儿响叮当', level: 2, bpm: [112, 176], sky: [6, 6, 1, 0, 6], end: 'C', finale: [60, 72, 67], snow: true,
    parts: [part(bellA, bellHA), part(bellB, bellHB), part(bellA, bellHA), part(bellC, bellHC), part(bellA, bellHA, 12)],
  },
  {
    title: '卡农', level: 2, bpm: [88, 136], sky: [7, 1, 2, 3, 3], end: 'D', finale: [62, 74, 69],
    parts: [part(can1, canH), part(can2, canH), part(can3, canH), part(can4, canH), part(can1, canH)],
  },
  {
    title: '康康舞曲', level: 3, bpm: [100, 160], sky: [2, 3, 4, 2, 4], end: 'C', finale: [60, 72, 67],
    parts: [part(cancan, cancanH), part(cancan, cancanH), part(cancan, cancanH, 12), part(cancan, cancanH), part(cancan, cancanH, 12)],
  },
  {
    title: '山魔王的宫殿', level: 3, bpm: [84, 156], sky: [0, 1, 2, 3, 4], end: 'Bm', finale: [59, 71, 67],
    parts: [part(kingA, kingHA, -12), part(kingA, kingHA), part(kingB, kingHB), part(kingA, kingHA), part(kingA, kingHA, 12)],
  },
]

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// 三圈：同样六首，一圈比一圈快、大跳更密、分数加倍，天色也换
export const LAPS = [
  { speed: 1, gap: 7, mult: 1 },
  { speed: 1.14, gap: 5.5, mult: 1.5, sky: [8, 9, 7, 8, 9] },
  { speed: 1.27, gap: 4, mult: 2, sky: [10, 11, 4, 10, 11] },
]
export const keyOf = (index, lap) => SONGS[index].title + (lap ? '·' + (lap + 1) : '')

export function buildSong(index, lap = 0) {
  const song = SONGS[index], L = LAPS[lap], [v0, v1] = song.bpm.map(v => v * L.speed)
  const R = v1 / v0, LR = Math.log(R), TB = 60 / v0 * BODY / LR * (1 - 1 / R)
  const timeAt = b => b < 0 ? b * 60 / v0 : b <= BODY ? 60 / v0 * BODY / LR * (1 - Math.pow(R, -b / BODY)) : TB + (b - BODY) * 60 / v1
  const beatAt = t => t < 0 ? t * v0 / 60 : t <= TB ? -BODY / LR * Math.log(1 - t * v0 * LR / (60 * BODY)) : BODY + (t - TB) * v1 / 60

  const pitches = song.parts.flatMap(p => p.tune.map(n => n[0]))
  const lo = Math.min(...pitches), hi = Math.max(...pitches), mid = (lo + hi) / 2, half = Math.max(6, (hi - lo) / 2)

  const notes = [], chords = []
  let b = 0
  for (const p of song.parts) {
    const start = b
    for (const [m, dur] of p.tune) {
      notes.push({ b, dur, m: m + p.oct, raw: (m - mid) / half })
      b += dur
    }
    for (let k = 0; k < (b - start) / 2; k++) chords.push(p.chords[k % p.chords.length])
  }
  // 落点跟音高走（左低右高），同音连打时轻轻摆开；相邻落点的距离限制在手指来得及的范围
  let px = 0, pt = -1
  for (const n of notes) {
    n.t = timeAt(n.b); n.sec = Math.min(4, Math.floor(n.b / 16))
    const want = clamp(n.raw * .9 + .16 * Math.sin(n.b * .9), -1.05, 1.05)
    const reach = Math.min(.8, 2.8 * (n.t - pt))
    n.x = clamp(want, px - reach, px + reach); px = n.x; pt = n.t
  }
  // 空中星星：放在时值够长的跳跃上，上滑大跳才吃得到
  let lastStar = -9, starHops = 0
  notes.forEach((n, i) => {
    if (n.b >= 6 && n.dur >= 1 && i < notes.length - 1 && n.b - lastStar >= L.gap) { n.star = true; lastStar = n.b; starHops++ }
  })
  song.finale.forEach((m, i) => {
    const fb = BODY + i
    notes.push({ b: fb, dur: i < 2 ? 1 : 2, m: m + 12, x: [-.75, .55, 0][i], sec: 5, t: timeAt(fb) })
  })
  const last = chord(song.end)
  const chordAt = beat => beat < 0 || beat >= BODY ? last : chords[Math.floor(beat / 2)] || last
  return { ...song, index, lap, key: keyOf(index, lap), mult: L.mult, bpm: [v0, v1], sky: L.sky || song.sky, notes, chordAt, timeAt, beatAt, starTotal: starHops * 3 }
}
