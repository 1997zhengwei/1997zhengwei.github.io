// 《猫咪拍桌子》配乐：五首公版名曲，按卡通追逐配乐的方式自己编配。
// 旋律按格子写：一小节 8 格（八分）或 16 格（十六分），'.' 接着唱，'-' 休止。
// hits 是出东西的节奏，一小节 8 格：l/r 左右爪，L/R 大件（后面的 = 是按住多久），c/v 左右仙人掌，! 主人回头。
export const BODY = 80, TAIL = 24

const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const midi = s => PC[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12
const TYPES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] }
function chord(name, up = 0) {
  const [, root, type] = name.match(/^([A-G]#?)(.*)$/), r = (PC[root] + up) % 12
  return { root: 36 + r + (r < 4 ? 12 : 0), ch: TYPES[type].map(i => 60 + ((r + i) % 12)).sort((a, b) => a - b) }
}
const sec = (chords, ...bars) => ({ chords: chords.split('|').map(c => c.trim().split(/\s+/)), bars })

/* 1 乔普林《娱乐家》：拉格泰姆 */
const en1 = sec('C | C | C G7 | C',
  'E5 C6 . E5 C6 . E5 C6', '. . . . . C6 D6 D#6', 'E6 C6 D6 E6 . B5 D6 .', 'C6 . . . . . D5 D#5')
const en2 = sec('C | C | D7 | G7',
  'E5 C6 . E5 C6 . E5 C6', '. . . . . A5 G5 F#5', 'A5 C6 E6 . . D6 C6 A5', 'D6 . . . . . D5 D#5')
const en3 = sec('C | C | C G7 | C',
  'E6 C6 D6 E6 . C6 D6 C6', 'E6 C6 D6 E6 . C6 D6 C6', 'E6 C6 D6 E6 . B5 D6 .', 'C6 . . . . . D5 D#5')

/* 2 柴可夫斯基《糖果仙子舞曲》：踮脚 */
const sp1 = sec('Em | B7 G | A Am | Em',
  '- - G5 E5 G5 . F#5 .', 'D#5 . E5 . D5 D5 D5 .', 'C#5 C#5 C#5 . C5 C5 C5 .', 'B4 E5 C5 E5 B4 . . .')
const sp2 = sec('Em | B7 Em | B7 C | B7 Em',
  '- - G5 E5 G5 . F#5 .', 'D#5 . E5 . G5 G5 G5 .', 'F#5 F#5 F#5 . E5 E5 E5 .', 'D#5 E5 F#5 D#5 E5 . . .')

/* 3 比才《哈巴涅拉》：慢摇 */
const ha1 = sec('Dm | A7 | A7 | Dm',
  'D5 . C#5 . C5 C5 C5 .', 'B4 . A#4 . A4 . A4 A4', 'G#4 . G4 . F4 G4 F4 .', 'E4 F4 G4 F4 E4 . - -')
const ha2 = sec('Dm | A7 | Gm A7 | Dm',
  'D5 . C#5 . C5 C5 C5 .', 'B4 . A#4 . A4 . A4 A4', 'G4 . F4 . E4 F4 F#4 .', 'D4 . . . . . - -')
const ha3 = sec('D | D G | D | A7 D',
  'A4 . D5 . F#5 F#5 F#5 .', 'F#5 . E5 D5 E5 . D5 .', 'A4 . D5 . F#5 . G5 F#5', 'E5 . . . A5 . D6 .')

/* 4 莫扎特《土耳其进行曲》 */
const tk1 = sec('Am | Am | Em | Em B7',
  'C5 . - - D5 C5 B4 C5 E5 . - - F5 E5 D#5 E5', 'B5 A5 G#5 A5 B5 A5 G#5 A5 C6 . . . A5 . C6 .',
  'B5 . A5 . G5 . A5 . B5 . A5 . G5 . A5 .', 'B5 . A5 . G5 . F#5 . E5 . . . B4 A4 G#4 A4')
const tk2 = sec('C G | C G | Am E | Am E',
  'G5 . G5 . A5 G5 F5 E5 D5 . . . E5 . F5 .', 'G5 . G5 . A5 G5 F5 E5 D5 . . . C5 . D5 .',
  'E5 . E5 . F5 E5 D5 C5 B4 . . . C5 . D5 .', 'E5 . E5 . F5 E5 D5 C5 B4 . . . B4 A4 G#4 A4')
const tk3 = sec('A | E A | E | D A',
  'A5 . B5 . C#6 . . . B5 . A5 . G#5 . A5 .', 'B5 . G#5 . E5 . . . A5 . B5 . C#6 . . .',
  'B5 . A5 . G#5 . A5 . B5 . G#5 . E5 . . .', 'F#5 . D6 . B5 . G#5 . A5 . . . B4 A4 G#4 A4')

/* 5 罗西尼《威廉退尔》终曲：大追逐 */
const wt1 = sec('E | E B7 | E | E B7',
  'B4 B4 B4 . B4 B4 B4 . B4 B4 E5 . F#5 . G#5 .', 'B4 B4 B4 . B4 B4 E5 . G#5 . G#5 F#5 D#5 . B4 .',
  'B4 B4 B4 . B4 B4 B4 . B4 B4 E5 . F#5 . G#5 .', 'E5 . G#5 . B5 . . A5 G#5 . F#5 . E5 . - -')
const wt2 = sec('C#m | G#7 | C#m | B7',
  'C#5 C#5 G#5 . G#5 . G#5 . A5 G#5 F#5 . E5 . D#5 .', 'D#5 D#5 G#5 . G#5 . G#5 . F#5 E5 D#5 . C5 . G#4 .',
  'C#5 C#5 G#5 . G#5 . G#5 . A5 G#5 F#5 . E5 . C#5 .', 'B4 B4 D#5 . F#5 . A5 . G#5 . F#5 . E5 . D#5 .')

export const SONGS = [
  {
    title: '娱乐家', by: '乔普林', bpm: [100, 116], swing: .56, lead: 'piano', gain: .5, parts: [en1, en2, en1, en3, en1],
    pickup: { notes: 'D5 D#5', step: .5 },
    hits: [
      ['l...r...', '......r.', 'l.r...l.', 'r.......'],
      ['l...r...', '......l.', 'r.l...r.', '..!.....'],
      ['l..r..l.', '.....l.r', 'l.r...l.', 'R==.....'],
      ['l.r..l.r', '..!.....', 'r.l..r..', 'l.......'],
      ['l..r..l.', '.....r.l', 'r.l...r.', 'L===....'],
    ],
    drums: { kick: 'x.......x.......', rim: '....x.......x...', hat: '..x...x...x...x.' },
    comp: { voice: 'pizz', at: '....x.......x...', gain: .17 },
    bass: { at: 'x.......x.......', step: [0, 7], gain: .5 },
  },
  {
    title: '糖果仙子舞曲', by: '柴可夫斯基', bpm: [100, 116], swing: .5, lead: 'celesta', gain: .42, parts: [sp1, sp2, sp1, sp2, sp1],
    hits: [
      ['..l.r.l.', 'r...l...', 'r...l...', '..r.l...'],
      ['..l.r.l.', 'r...lll.', 'rrr.....', '..!.....'],
      ['..l.r.l.', 'l.r.lll.', 'rrr.....', 'l.r.R==.'],
      ['..l.r.l.', '..!.....', 'rrr.lll.', 'r...L==.'],
      ['..lrl.r.', 'l.r.lll.', 'rrr.lll.', 'R===....'],
    ],
    drums: { sleigh: 'x...x...x...x...', wood: '..x...x...x...x.' },
    comp: { voice: 'pizz', at: '....x.......x...', gain: .2 },
    bass: { at: 'x.......x.......', step: [0, 7], gain: .4 },
  },
  {
    title: '哈巴涅拉', by: '比才', bpm: [96, 112], swing: .5, lead: 'clari', gain: .46, parts: [ha1, ha2, ha1, ha3, ha1],
    hits: [
      ['l...rrr.', 'l...r...', 'l...r...', 'l.r.R==.'],
      ['l.r.lll.', 'c...r.ll', 'r...l...', '..!.....'],
      ['l.r.rrr.', 'l.r.l.rr', 'v.l.rrr.', 'l...R==.'],
      ['l.r.lll.', 'r.lrl.v.', 'l.r.l.rl', 'R===....'],
      ['l.r.rrr.', '..!.....', 'l.r.lrl.', 'r.l.L==='],
    ],
    drums: { kick: 'x.......x.......', shaker: 'x..xx.x.x..xx.x.', rim: '......x.......x.' },
    comp: { voice: 'pizz', at: '....x.x.....x.x.', gain: .15 },
    bass: { at: 'x..xx.x.x..xx.x.', step: [0, 7, 12, 7], gain: .42 },
  },
  {
    title: '土耳其进行曲', by: '莫扎特', bpm: [108, 128], swing: .5, lead: 'xylo', gain: .5, parts: [tk1, tk2, tk1, tk3, tk1],
    pickup: { notes: 'B4 A4 G#4 A4', step: .25 },
    hits: [
      ['l...r...', 'l.l.r...', 'l.r.l.r.', 'l.r.R=..'],
      ['ll..r.l.', 'rr..l.r.', 'll..r...', '..!.....'],
      ['l.lrr.ll', 'llrrL==.', 'l.r.l.r.', 'l.r.v...'],
      ['r.l.R==.', '..!.....', 'r.r.l.l.', 'c.l.r...'],
      ['l.lrr.ll', 'llrrr.ll', 'l.r.l.r.', 'L===....'],
    ],
    drums: { kick: 'x.......x.......', snare: '....x.......x...', sleigh: '..x...x...x...x.' },
    comp: { voice: 'pizz', at: '..x...x...x...x.', gain: .14 },
    bass: { at: 'x...x...x...x...', step: [0, 7, 0, 7], gain: .46 },
  },
  {
    title: '威廉退尔序曲', by: '罗西尼', bpm: [116, 138], swing: .5, lead: 'brass', gain: .3, parts: [wt1, wt1, wt2, wt1, wt1],
    hits: [
      ['.l.r....', '.l.r.l.r', '.l.r....', 'lrL==...'],
      ['.l.r.lrl', '.r.l.r.l', '.l.r.v..', '..!.....'],
      ['l.r.lrl.', 'c.l.r.l.', 'rrll....', 'R===....'],
      ['.l.l.r.r', '..!.....', 'lrlr.l.r', '..!.....'],
      ['lrlr.lrl', 'rlrl.rlr', '.l.r.lrl', 'L===....'],
    ],
    drums: { kick: 'x...x...x...x...', snare: '..xx..xx..xx..xx', hat: 'x.x.x.x.x.x.x.x.' },
    comp: { voice: 'pizz', at: '..x...x...x...x.', gain: .16 },
    bass: { at: 'x...x...x...x...', step: [0, 7, 0, 7], gain: .48 },
  },
]
// 每行十六格，留出主人的两拍停顿。末段的加花随嚣张值淡入。
const GROOVES = [
  {kick:'X.....x.X.....x.', back:'....X.......X...', bounce:'..x.......x.....'},
  {kick:'X.......x.......', back:'....x.......x...', bounce:'......x.......x.'},
  {kick:'X..x..x.X.....x.', back:'....x.......X...', bounce:'................'},
  {kick:'X...x...X...x...', back:'....X.......X...', bounce:'......x.......x.'},
  {kick:'X...x...X...x...', back:'....X.......X...', bounce:'................'},
]
const DRUM = { snare: [.13, .1], hat: [.095, .35], sleigh: [.07, -.3], rim: [.13, -.25], shaker: [.05, .4], wood: [.1, .3] }

export function buildSong(index) {
  const song = SONGS[index], [v0, v1] = song.bpm
  const R = v1 / v0, LR = Math.log(R), TB = 60 / v0 * BODY / LR * (1 - 1 / R)
  const timeAt = b => b < 0 ? b * 60 / v0 : b <= BODY ? 60 / v0 * BODY / LR * (1 - Math.pow(R, -b / BODY)) : TB + (b - BODY) * 60 / v1
  const beatAt = t => t < 0 ? t * v0 / 60 : t <= TB ? -BODY / LR * Math.log(1 - t * v0 * LR / (60 * BODY)) : BODY + (t - TB) * v1 / 60
  const swung = b => { const f = ((b % 1) + 1) % 1; return Math.abs(f - .5) < .01 ? b - .5 + song.swing : b }
  const at = b => timeAt(swung(b))

  const plan = song.parts.map((p, i) => ({ p, up: i === 4 ? 2 : 0 }))
  plan.push({ p: song.parts[4], up: 2 })
  const notes = [], chords = []
  song.pickup?.notes.split(' ').forEach((s, k, all) => notes.push({ b: (k - all.length) * song.pickup.step, dur: song.pickup.step, m: midi(s), sec: 0 }))
  plan.forEach(({ p, up }, i) => {
    const start = i * 16
    p.chords.forEach((c, bar) => { for (let h = 0; h < 2; h++) chords[(start + bar * 4) / 2 + h] = chord(c[Math.min(h, c.length - 1)], up) })
    let last = null
    p.bars.forEach((bar, j) => {
      const slots = bar.trim().split(/\s+/), d = 4 / slots.length
      slots.forEach((s, k) => {
        if (s === '.') { if (last) last.dur += d; return }
        if (s === '-') { last = null; return }
        const b = start + j * 4 + k * d
        notes.push(last = { b, dur: d, m: midi(s) + up, sec: i })
      })
    })
  })
  for (const n of notes) n.t = at(n.b)
  const chordAt = beat => chords[Math.max(0, Math.min(chords.length - 1, Math.floor(beat / 2)))]

  // 主人回头的拍子：回头前两声“噔、噔”，回头时乐队收声只剩定音鼓心跳
  const looks = []
  const watched = b => looks.some(l => b >= l && b < l + 2)

  // k = 第几个十六分格（从 -16 开始是开场）
  function step(k, play, excite) {
    const b = k / 4, t = at(b), s16 = ((k % 16) + 16) % 16
    if (b < 0) {
      if (s16 % 4 === 0) play('wood', s16 % 8 ? 67 : 74, t, .34, 0, .3)
      if (b === -4) play('slideup', 72, t, .1, 0, .5)
      return
    }
    for (const l of looks) {
      if (b === l - 1) { play('wah', 50, t, .32, 0, .4); play('timp', 38, t, .3, 0, .4) }
      if (b === l - .5) { play('wah', 51, t, .34, 0, .4); play('timp', 39, t, .3, 0, .4) }
    }
    if (watched(b)) { if (s16 % 4 === 0) { play('timp', 36, t, .3, 0, .2); play('timp', 36, t + .14, .17, 0, .2) } return }
    const part = Math.min(5, Math.floor(b / 16)), bar = Math.floor(b / 4) % 4, soft = part === 0
    const c = chordAt(b)
    for (const [name, pat] of Object.entries(song.drums)) {
      if (pat[s16] !== 'x') continue
      if (name === 'kick') continue
      const [g, pan] = DRUM[name]
      play(name, name === 'wood' ? 79 : 60, t, g, pan, name === 'snare' ? .25 : .08)
    }
    const groove = GROOVES[index], kick = groove.kick[s16], back = groove.back[s16]
    const energy = soft ? .88 : .92 + excite * .15
    if (kick !== '.') play('kick', 60, t, (kick === 'X' ? .62 : .36)*energy, 0, .02)
    if (back !== '.') play('clap', 60, t, (back === 'X' ? .27 : .18)*energy, -.06, .12)
    if (groove.bounce[s16] === 'x') play('bass', c.root + 12, t, .145*energy, .09, .06)
    if (index===1 && s16%4===2) play('shaker', 60, t, .10, .24, .1)
    if (!soft && excite>.72 && s16===14 && bar%2===1) play('ohat',60,t,.105,.22,.1)
    if (bar===3 && s16>=13 && !looks.some(l=>l>b && l-b<=1))
      play('snare',60,t,.07+.045*(s16-13),.12*(s16-14),.08)
    // 段落交界：钹一下、定音鼓滚一小段
    if (b % 16 === 0 && b) { play('crash', 60, t, .12, -.2, .5); play('timp', c.root, t, .26, 0, .4) }
    if (bar === 3 && part > 0 && b % 16 >= 15) play('timp', 43, t, .08 + (b % 1) * .12, 0, .3)
    const B = song.bass
    if (B.at[s16] === 'x') {
      const i = B.at.slice(0, s16).split('x').length - 1
      play('tuba', c.root + B.step[i % B.step.length], t, B.gain, 0, .1)
    }
    const C = song.comp
    if (C.at[s16] === 'x') c.ch.forEach((m, i) => play(C.voice, m, t, C.gain * (soft ? .75 : 1), (i - 1) * .5, .35))
    if (excite > .7 && s16 === 0) c.ch.forEach((m, i) => play('strings', m, t, .05, (i - 1) * .7, .6))
    if (excite > .9 && s16 % 8 === 4) play('sleigh', 60, t, .05, .4, .4)
  }
  return { ...song, index, notes, chordAt, timeAt, beatAt, swung, step, looks, watched }
}
