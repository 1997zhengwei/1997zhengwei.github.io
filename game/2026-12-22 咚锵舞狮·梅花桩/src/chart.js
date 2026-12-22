// 谱面：每小节 8 个八分音符。L 左鼓  R 右鼓  H 按住（- 延长） S 上滑采青  D 左右一起  Q/P 左/右爆竹桩(别点)  . 休止
export const STAGES = [
  {
    name: '村口开锣', bpm: [92, 96, 100, 106], sky: 0, lanes: 0.82,
    bars: [
      'L...R...', 'L...R...', 'L...L...', 'R...R...',
      'L.R.L...', 'R.L.R...', 'L.L.R.R.', 'L.R...S.',
      'L...R.L.', 'R...L.R.', 'H-----..', 'L.R.L.R.',
      'LL..RR..', 'L.R.LL..', 'RR..L.R.', 'L.R...S.',
    ],
    tune: 'ABAD',
  },
  {
    name: '长街灯会', bpm: [106, 112, 118, 122], sky: 1, lanes: 0.86,
    bars: [
      'L.R.L.R.', 'LL..R...', 'RR..L...', 'L.R...S.',
      'LL.RR...', 'L.LRR...', 'H---..R.', 'L.L.R.R.',
      'LRLR....', 'RR.LL...', 'L.R.LRL.', 'R.L...S.',
      'H-----..', 'LL.LRR..', 'R.RR.L..', 'L.R.H---',
      'LRL.RLR.', 'LL.RR.LL', 'LRLR.R..', 'L.R...S.',
    ],
    tune: 'ABCAD',
  },
  {
    name: '高桩夺青', bpm: [118, 124, 130, 138], sky: 2, lanes: 0.9,
    bars: [
      'L.R.L.R.', 'LL.RR.LL', 'R.LLR.L.', 'LRL...S.',
      'LRLR.L..', 'RLRL.R..', 'LL.R.LL.', 'H---L.R.',
      'L.LRL.L.', 'R.RLR.R.', 'LLRRL.R.', 'L.R...S.',
      'H-----..', 'LRLLRLR.', 'RLRRLRL.', 'LR..S...',
      'LL.LL.RR', 'LRLR.LRL', 'R.LRL.LR', 'L.R...S.',
    ],
    tune: 'BCBCD',
  },
  {
    name: '水乡夜渡', bpm: [104, 110, 116, 120], sky: 3, lanes: 0.86, tip: '双响：左右一起点',
    bars: [
      'L.R.L.R.', 'D...D...', 'L.L.D...', 'R.R.D.S.',
      'LR..D...', 'RL..D...', 'H---D...', 'L.R.D.L.',
      'D.L.D.R.', 'LL.RR.D.', 'H-----..', 'L.R.D.S.',
      'LRL.D...', 'RLR.D...', 'D.D.LR..', 'L.R...S.',
    ],
    tune: 'ABAD',
  },
  {
    name: '雪夜庙会', bpm: [110, 116, 122, 128], sky: 4, lanes: 0.86,
    bars: [
      'L.R.L.R.', 'LL.D.RR.', 'H---L.R.', 'D.L.R.S.',
      'LRL.RLR.', 'D...LL..', 'D...RR..', 'H---D.S.',
      'L.LRR.L.', 'R.RLL.R.', 'D.D.D...', 'L.R...S.',
      'H-----D.', 'LRLR.D..', 'RLRL.D..', 'LL.RR.D.',
      'D.LRD.RL', 'LR..S...', 'L.R.LRL.', 'D.D...S.',
    ],
    tune: 'ACABD',
  },
  {
    name: '竹林月下', bpm: [112, 118, 124, 130], sky: 5, lanes: 0.9, tip: '爆竹桩：别点它！',
    bars: [
      'L.R.L.R.', 'L.Q.R.P.', 'R.R.Q.L.', 'L.R.P.S.',
      'LL.Q.RR.', 'D.P.D.Q.', 'H---Q.R.', 'LR.PLR.Q',
      'L.L.Q.D.', 'R.R.P.D.', 'LRQ.RLP.', 'L.R...S.',
      'H-----..', 'L.Q.Q.R.', 'D.LR.P.D', 'LRL.Q...',
      'RLR.P...', 'D.Q.D.P.', 'L.R.LQ..', 'D.D...S.',
    ],
    tune: 'BABCD',
  },
  {
    name: '云上天桩', bpm: [120, 126, 134, 140], sky: 6, lanes: 0.95,
    bars: [
      'L.R.L.R.', 'LL.RR.LL', 'D.Q.D.P.', 'LRL...S.',
      'LRLR.Q..', 'RLRL.P..', 'H---D.D.', 'L.Q.R.S.',
      'D.LRD.RL', 'LLRRQ.D.', 'R.LLP.R.', 'L.R...S.',
      'H-----..', 'LRLLRLR.', 'RLRRLRL.', 'LR..S...',
      'D.D.LQ.R', 'D.D.RP.L', 'LRLRD.D.', 'L.R...S.',
    ],
    tune: 'CBCAD',
  },
  {
    name: '除夕大典', bpm: [124, 132, 140, 150], sky: 7, lanes: 0.95,
    bars: [
      'D...D...', 'LRLRD...', 'RLRLD...', 'D.D...S.',
      'LL.RR.D.', 'Q.LRP.RL', 'H---LRD.', 'LRL.RLS.',
      'D.LQD.RP', 'LRLR.LRL', 'R.DDL.DD', 'L.R...S.',
      'H-----D.', 'LRQLRP..', 'RLPRLQ..', 'DD..S...',
      'LL.LL.RR', 'RR.RR.LL', 'LRD.RLD.', 'D.D.D.S.',
      'LRLRLRD.', 'RLRLRLD.', 'H-----..', 'D.D...S.',
    ],
    tune: 'ACBCCD',
  },
]

// 唢呐旋律（原创，五声宫调）。5=低so 6=低la 1 2 3 = do re mi  s l i = 高 so la do
const PITCH = { 5: 67, 6: 69, 1: 72, 2: 74, 3: 76, s: 79, l: 81, i: 84 }
const PHRASE = {
  A: ['1.13s-s.', 'l.s3s---', '3.s3212.', '1-----..'],
  B: ['s.sls-3.', '2.23s---', 'l.ls3.s.', '2-----..'],
  C: ['i.i.lsl.', 's.3sl---', 'i.lsi.l.', 's-----..'],
  D: ['3.s.l.i.', 'l.s.3.2.', '1.2.3.s.', '1---....'],
}

// 无尽夜游：从小节库里随机拼，每 8 小节快一点、花样多一层
const POOL = [
  ['L...R...', 'R...L...', 'L.R.L...', 'R.L.R...', 'L.L.R.R.', 'L.R.L.R.'],
  ['LL..RR..', 'L.LRR...', 'LRLR....', 'RR.LL.R.', 'H---L.R.', 'L.R.LRL.'],
  ['D...D...', 'L.R.D...', 'D.L.D.R.', 'LRL.D...', 'LL.RR.D.', 'H---D.D.'],
  ['L.Q.R.P.', 'LL.Q.RR.', 'D.P.D.Q.', 'LRQ.RLP.', 'LRLLRLR.', 'D.LRD.RL'],
]
function endlessStage(offset) {
  const bars = []
  for (let b = 0; b < 160; b++) {
    const tier = Math.min(3, Math.floor((offset + b) / 8))
    const pick = POOL[Math.random() < .55 ? tier : Math.floor(Math.random() * (tier + 1))]
    bars.push(b % 8 === 7 ? 'L.R...S.' : pick[Math.floor(Math.random() * pick.length)])
  }
  return { name: '无尽夜游', bpm: Array.from({ length: 40 }, (_, i) => Math.min(150, 100 + (offset / 4 + i) * 3)), sky: 1, lanes: .9, bars, tune: 'ABCD'.repeat(10), endless: true }
}

export function buildStage(index, offset = 0, start = 0) {
  const st = index < 0 ? endlessStage(offset) : STAGES[index]
  // 先算每个八分音符的时间。第 0 小节是起鼓（四下鼓边）
  const times = []
  let t = offset ? start - 240 / st.bpm[0] : 0.25
  const barBpm = b => st.bpm[Math.min(st.bpm.length - 1, Math.floor(Math.max(0, b - 1) / 4))]
  const total = st.bars.length + 3
  for (let bar = 0; bar < total; bar++) for (let k = 0; k < 8; k++) { times.push(t); t += 30 / barBpm(bar) }
  const at = i => times[Math.min(i, times.length - 1)]

  const notes = []
  st.bars.forEach((s, b) => {
    for (let k = 0; k < 8; k++) {
      const c = s[k], i = (b + 1) * 8 + k
      if (c === '.' || c === '-') continue
      const n = { t: at(i), i, type: c === 'H' ? 'hold' : c === 'S' ? 'swipe' : c === 'D' ? 'both' : c === 'Q' || c === 'P' ? 'trap' : 'tap', side: c === 'L' || c === 'Q' ? -1 : c === 'R' || c === 'P' ? 1 : 0, section: Math.floor((offset + b) / 4), bar: offset + b }
      if (c === 'H') { let j = k + 1; while (s[j] === '-') j++; n.end = at(i + j - k) }
      notes.push(n)
    }
  })

  const melody = []
  const bars = [...st.tune].flatMap(p => PHRASE[p]).slice(0, st.bars.length)
  bars.forEach((s, b) => {
    for (let k = 0; k < 8; k++) {
      if (!(s[k] in PITCH)) continue
      let j = k + 1
      while (s[j] === '-') j++
      const i = (b + 1) * 8 + k
      melody.push({ t: at(i), i, m: PITCH[s[k]], dur: at(i + j - k) - at(i) })
    }
  })

  const beats = []
  for (let i = 0; i < total * 8; i += 2) beats.push(at(i))
  return { ...st, index, offset, notes, melody, times, beats, bars: st.bars.length, end: at((st.bars.length + 1) * 8) }
}

// 当前处在第几拍（带小数），给跳动、灯光用
export function beatAt(stage, t) {
  const b = stage.beats
  const base = stage.beatBase || 0
  if (t <= b[0]) return base + (t - b[0]) / (b[1] - b[0])
  let lo = 0, hi = b.length - 1
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (b[m] <= t) lo = m; else hi = m }
  return base + lo + (t - b[lo]) / (b[hi] - b[lo])
}

// 拼接时保留接缝前的落点和节拍。后续块不重复播放开场四拍。
export function continueNight(previous, now) {
  const next = buildStage(-1, previous.offset + previous.bars, previous.end)
  const lead = previous.beats.slice(-40, -8)
  next.beats = lead.concat(next.beats.slice(4))
  next.beatBase = 4 + next.offset * 4 - lead.length
  for (const n of next.notes) { n.state = 0; n.got = null }
  next.notes = previous.notes.filter(n => n.t >= now - 3).concat(next.notes)
  return next
}
