// 五首原创配乐。旋律按八分音符写：一小节 8 格，'.' 表示接着唱上一个音，'-' 是休止。
export const BODY = 80, TAIL = 16

const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }
const midi = s => PC[s.slice(0, -1)] + (+s.slice(-1) + 1) * 12
const TYPES = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] }
function chord(name, up = 0) {
  const [, root, type] = name.match(/^([A-G]#?)(.*)$/), r = (PC[root] + up) % 12
  return { root: 36 + r + (r < 4 ? 12 : 0), ch: TYPES[type].map(i => 60 + ((r + i) % 12)).sort((a, b) => a - b) }
}

/* 每段 4 小节 16 拍：[和弦(每小节一个，空格可分两半), 旋律] */
const sec = (chords, ...bars) => ({ chords: chords.split('|').map(c => c.trim().split(/\s+/)), bars })

// 1 早高峰：斯卡摇摆，加弱音小号。句头两声“叭叭”
const m1A = sec('C | F G | C | F G',
  'G4 G4 - E4 G4 . C5 .', 'A4 . C5 A4 G4 . . -', 'G4 G4 - E4 G4 . C5 .', 'D5 . C5 B4 C5 . . -')
const m1A2 = sec('C | F G | C | G C',
  'G4 G4 - E4 G4 . C5 .', 'A4 . C5 A4 G4 . . -', 'E5 E5 - C5 E5 . G5 .', 'F5 . E5 D5 C5 . . .')
const m1B = sec('Am | Em | F | G',
  'E5 . . D5 C5 . A4 .', 'B4 . . A4 G4 . E4 .', 'A4 A4 C5 . A4 C5 F5 .', 'E5 . D5 . B4 . D5 .')
const m1C = sec('C | C | F | G',
  'C5 - C5 - - - - -', 'E5 - E5 - - - - -', 'F5 - F5 - A5 - F5 -', 'G5 . . . G4 A4 B4 .')

// 2 圣诞雪夜：摇摆叮当车，铃声主奏
const m2A = sec('F | Dm | Gm | C7',
  'A4 C5 F5 . C5 . A4 .', 'D5 . D5 . F5 . D5 .', 'A#4 D5 G5 . D5 . A#4 .', 'C5 . E5 . G5 . . -')
const m2A2 = sec('F | Dm | Gm C7 | F',
  'A4 C5 F5 . C5 . A4 .', 'D5 F5 A5 . F5 . D5 .', 'G5 . G5 . E5 . C5 .', 'F5 . . . F5 - F5 -')
const m2B = sec('A# | Am | Gm | C7',
  'D5 . . F5 . . D5 .', 'C5 . . E5 . . C5 .', 'A#4 . . D5 . . G5 .', 'E5 . G5 . A#5 . . .')
const m2C = sec('F | Gm | F C7 | F',
  'C6 - A5 - - - - -', 'A#5 - G5 - - - - -', 'A5 - F5 - G5 - E5 -', 'F5 . . . C5 D5 E5 .')

// 3 樱花午后：城市流行 + 波萨律动，马林巴主奏
const m3A = sec('Gmaj7 | A7 | F#m7 | Bm7',
  'B4 . D5 . F#5 . . E5', '. D5 . C#5 . . A4 .', 'A4 . C#5 . E5 . . D5', '. C#5 . B4 . . - -')
const m3A2 = sec('Gmaj7 | A7 | F#m7 | Bm7',
  'B4 . D5 . F#5 . . E5', '. D5 . E5 . . A5 .', 'A5 . F#5 . E5 . C#5 .', 'D5 . . . - - F#5 -')
const m3B = sec('Em7 | A7 | Dmaj7 | B7',
  'G5 . G5 F#5 E5 . B4 .', 'C#5 . C#5 D5 E5 . A4 .', 'F#5 . F#5 E5 D5 . A4 .', 'D#5 . F#5 . A5 . B5 .')
const m3C = sec('Gmaj7 | A7 | F#m7 | Bm7',
  'D5 - B4 - D5 - B4 -', 'E5 - C#5 - E5 - C#5 -', 'F#5 - E5 - C#5 - A4 -', 'B4 . D5 . F#5 . A5 .')

// 4 海滨黄昏：卡里普索 3-3-2，钢鼓主奏
const m4A = sec('G | C | D | G',
  'D5 . . B4 . . D5 .', 'E5 . . C5 . . G4 .', 'F#5 . F#5 E5 . D5 . A4', 'B4 . . G4 . . - -')
const m4A2 = sec('G | C | D | G',
  'D5 . . B4 . . D5 .', 'E5 . . C5 . . E5 .', 'F#5 . G5 F#5 . E5 . D5', 'G5 . . . - - D5 -')
const m4B = sec('Em | C | G | D',
  'E5 E5 - G5 . . E5 .', 'E5 E5 - G5 . . C5 .', 'D5 D5 - G5 . . B4 .', 'A4 . D5 . F#5 . A5 .')
const m4C = sec('G | C | D | D',
  'G5 . D5 . B4 . D5 .', 'G5 . E5 . C5 . E5 .', 'A5 . F#5 . D5 . F#5 .', 'A5 . - - D5 E5 F#5 .')

// 5 霓虹雨夜：电子放克，合成器主奏
const m5A = sec('Am | F | C | G',
  'A4 - A4 C5 - E5 . D5', '. C5 . A4 . . - -', 'G4 - G4 C5 - E5 . G5', '. D5 . B4 . . - -')
const m5A2 = sec('Am | F | C | G',
  'A4 - A4 C5 - E5 . D5', '. C5 . A4 . . C5 .', 'E5 - E5 G5 - C6 . B5', '. G5 . D5 . . E5 .')
const m5B = sec('F | G | Em | Am',
  'A5 . . G5 F5 . C5 .', 'B5 . . A5 G5 . D5 .', 'G5 . . E5 B4 . E5 .', 'A5 . . . E5 . A5 .')
const m5C = sec('Am | Am | F | E',
  'A4 - - A4 - - A4 -', 'C5 - - C5 - - E5 -', 'F5 - - F5 - - A5 -', 'G#5 . . . E5 . G#5 .')

/* 鼓和伴奏：16 格一小节 */
export const SONGS = [
  {
    title: '早高峰叭叭歌', style: '斯卡摇摆', bpm: [104, 122], swing: .62, lead: 'mute', gain: .34, parts: [m1A, m1A2, m1B, m1C, m1A2],
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    comp: { voice: 'organ', at: '..x...x...x...x.', gain: .085 },
    bass: { at: 'x...x...x...x...', step: [0, 7, 12, 7], gain: .34 },
  },
  {
    title: '雪夜叮叮车', style: '圣诞摇摆', bpm: [108, 128], swing: .66, lead: 'celesta', gain: .34, parts: [m2A, m2A2, m2B, m2C, m2A2],
    drums: { kick: 'x.......x.......', clap: '....x.......x...', sleigh: 'x.x.x.x.x.x.x.x.' },
    comp: { voice: 'epiano', at: '....x.......x.x.', gain: .085 },
    bass: { at: 'x...x...x...x...', step: [0, 4, 7, 9], gain: .34 },
  },
  {
    title: '樱花单车道', style: '城市流行', bpm: [100, 118], swing: .5, lead: 'marimba', gain: .4, parts: [m3A, m3A2, m3B, m3C, m3A2],
    drums: { kick: 'x.....x.x.....x.', rim: 'x..x..x...x.x...', shaker: 'xxxxxxxxxxxxxxxx', bike: '..............x.' },
    comp: { voice: 'epiano', at: 'x..x..x.....x...', gain: .085 },
    bass: { at: 'x.....x.x.....x.', step: [0, 7, 0, 7], gain: .36 },
  },
  {
    title: '海边冰淇淋车', style: '海岛节拍', bpm: [106, 126], swing: .5, lead: 'steel', gain: .34, parts: [m4A, m4A2, m4B, m4C, m4A2],
    drums: { kick: 'x...x...x...x...', clap: '...x..x....x..x.', shaker: 'x.xxx.xxx.xxx.xx', cowbell: 'x..x..x.x..x..x.' },
    comp: { voice: 'organ', at: '..x...x...x...x.', gain: .055 },
    bass: { at: 'x..x..x.x..x..x.', step: [0, 0, 7, 12, 7, 0], gain: .36 },
  },
  {
    title: '霓虹下班潮', style: '电子放克', bpm: [116, 136], swing: .5, lead: 'saw', gain: .24, parts: [m5A, m5A2, m5B, m5C, m5A2],
    drums: { kick: 'x...x...x...x...', clap: '....x.......x...', ohat: '..x...x...x...x.', hat: 'x..xx..xx..xx..x' },
    comp: { voice: 'saw', at: '...x..x....x..x.', gain: .045 },
    bass: { at: 'x.x.x.x.x.x.x.x.', step: [0, 12, 0, 12, 0, 12, 7, 10], gain: .3 },
  },
]
const DRUM = { kick: [.5, 0], snare: [.24, 0], clap: [.22, .1], hat: [.07, .35], ohat: [.08, .35], sleigh: [.09, -.3], rim: [.16, -.25], shaker: [.05, .4], cowbell: [.07, -.4], bike: [.1, .5] }

export function buildSong(index) {
  const song = SONGS[index], [v0, v1] = song.bpm
  const R = v1 / v0, LR = Math.log(R), TB = 60 / v0 * BODY / LR * (1 - 1 / R)
  const timeAt = b => b < 0 ? b * 60 / v0 : b <= BODY ? 60 / v0 * BODY / LR * (1 - Math.pow(R, -b / BODY)) : TB + (b - BODY) * 60 / v1
  const beatAt = t => t < 0 ? t * v0 / 60 : t <= TB ? -BODY / LR * Math.log(1 - t * v0 * LR / (60 * BODY)) : BODY + (t - TB) * v1 / 60
  // 摇摆：反拍往后靠一点
  const swung = b => { const f = ((b % 1) + 1) % 1; return Math.abs(f - .5) < .01 ? b - .5 + song.swing : b }
  const at = b => timeAt(swung(b))

  // 最后一段升两个半音，下班后再把它唱一遍
  const plan = song.parts.map((p, i) => ({ p, up: i === 4 ? 2 : 0 }))
  plan.push({ p: song.parts[4], up: 2 })
  const notes = [], chords = []
  plan.forEach(({ p, up }, i) => {
    const start = i * 16
    p.chords.forEach((c, bar) => { for (let h = 0; h < 2; h++) chords[(start + bar * 4) / 2 + h] = chord(c[Math.min(h, c.length - 1)], up) })
    let last = null
    p.bars.forEach((bar, j) => bar.split(/\s+/).forEach((s, k) => {
      if (s === '.') { if (last) last.dur += .5; return }
      if (s === '-') { last = null; return }
      const b = start + j * 4 + k * .5
      notes.push(last = { b, dur: .5, m: midi(s) + up, sec: i })
    }))
  })
  for (const n of notes) n.t = at(n.b)
  const chordAt = beat => chords[Math.max(0, Math.min(chords.length - 1, Math.floor(beat / 2)))]

  // k = 第几个十六分格（从 -16 开始是开场的转向灯）
  function step(k, play, excite) {
    const b = k / 4, t = at(b), s16 = ((k % 16) + 16) % 16
    if (b < 0) {
      if (s16 % 4 === 0) play('tock', s16 % 8 ? 55 : 67, t, .5, 0, .3)
      if (b === -2 || b === -1.5) { play('horn', 67, t, .12, -.2, .5); play('horn', 71, t, .1, .2, .5) }
      return
    }
    const part = Math.min(5, Math.floor(b / 16)), bar = Math.floor(b / 4) % 4, brk = part === 3, soft = part === 0
    const c = chordAt(b)
    for (const [name, pat] of Object.entries(song.drums)) {
      if (pat[s16] !== 'x') continue
      if (soft && (name === 'snare' || name === 'clap' || name === 'cowbell')) continue
      if (brk && name !== 'clap' && name !== 'snare' && name !== 'rim') continue
      const [g, pan] = DRUM[name]
      play(name, 60, t, g, pan, name === 'clap' || name === 'snare' ? .25 : .05)
    }
    // 间奏只剩拍手和转向灯，最后一小节滚鼓冲回主歌
    if (brk) {
      if (s16 % 4 === 0) play('tock', s16 % 8 ? 55 : 67, t, .35, .3, .2)
      if (s16 % 8 === 0) play('kick', 36, t, .4, 0, 0)
      if (bar === 3 && (s16 >= 8 ? true : s16 % 2 === 0)) play('snare', 60, t, .06 + s16 * .012, 0, .2)
    }
    if (b % 16 === 0 && b) play('crash', 60, t, .14, -.2, .5)
    const B = song.bass
    if (B.at[s16] === 'x' && (!brk || s16 === 0)) {
      const i = B.at.slice(0, s16).split('x').length - 1
      play('sub', c.root + B.step[i % B.step.length], t, B.gain, 0, .08)
    }
    const C = song.comp
    if (C.at[s16] === 'x' && !brk) c.ch.forEach((m, i) => play(C.voice, m, t, C.gain * (soft ? .7 : 1), (i - 1) * .5, .35))
    // 越顺越热闹：长铺底和拍手
    if (excite > .7 && s16 === 0 && !brk) c.ch.forEach((m, i) => play('strings', m + 12, t, .045, (i - 1) * .7, .6))
    if (excite > .9 && (s16 === 4 || s16 === 12)) play('clap', 60, t, .1, .4, .4)
  }
  return { ...song, index, notes, chordAt, timeAt, beatAt, step }
}
