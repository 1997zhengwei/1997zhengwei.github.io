// 锣鼓和唢呐全部用代码合成，没有录音
const SR = 32000, TAU = Math.PI * 2
const cache = new Map()
let seed = 7
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 * 2 - 1

function make(sec, fn) {
  const n = Math.ceil(sec * SR), d = new Float32Array(n)
  fn(d, n)
  let peak = 0
  for (const v of d) peak = Math.max(peak, Math.abs(v))
  const k = .92 / (peak || 1), fade = Math.min(n, SR * .012)
  for (let i = 0; i < n; i++) d[i] *= k * (i > n - fade ? (n - i) / fade : 1)
  const b = new AudioBuffer({ length: n, sampleRate: SR })
  b.copyToChannel(d, 0)
  return b
}
// 一组不成整数倍的泛音 + 可滑动的音高，锣和钹都靠它
function metal(d, base, parts, decay, bend) {
  for (const [ratio, amp, dk = 1] of parts) {
    let ph = rnd() * 3
    for (let i = 0; i < d.length; i++) {
      const t = i / SR
      ph += TAU * base * ratio * bend(t) / SR
      d[i] += Math.sin(ph) * amp * Math.exp(-t / (decay * dk)) * Math.min(1, t * 900)
    }
  }
}
function noise(d, amp, decay, lo, hi, attack = .0005) {
  let a = 0, b = 0
  const ka = Math.min(1, TAU * hi / SR), kb = Math.min(1, TAU * lo / SR)
  for (let i = 0; i < d.length; i++) {
    const t = i / SR, x = rnd()
    a += ka * (x - a); b += kb * (a - b)
    d[i] += (a - b) * amp * Math.exp(-t / decay) * Math.min(1, t / attack)
  }
}

const VOICE = {
  dagu: () => make(.75, d => {
    let p = 0, q = 0
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, f = 66 + 92 * Math.exp(-t / .045)
      p += TAU * f / SR; q += TAU * f * 1.59 / SR
      d[i] = Math.sin(p) * Math.exp(-t / .24) + .42 * Math.sin(q) * Math.exp(-t / .09) + .2 * Math.sin(p * 2.3) * Math.exp(-t / .05)
    }
    noise(d, 1.6, .012, 200, 2600)
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.5)
  }),
  rim: () => make(.09, d => { metal(d, 1150, [[1, .7], [2.31, .4]], .014, () => 1); noise(d, 1, .008, 900, 6000) }),
  luo: () => make(2.4, d => {
    metal(d, 188, [[1, 1], [1.48, .7], [2.09, .55, .8], [2.56, .4, .6], [3.42, .35, .45], [4.31, .25, .3], [5.9, .18, .2]], .85, t => 1 + .035 * Math.exp(-t / .25))
    noise(d, .7, .09, 500, 5000)
  }),
  xiaoluo: () => make(.8, d => {
    metal(d, 590, [[1, 1], [1.52, .45, .7], [2.34, .35, .5], [3.15, .2, .35]], .26, t => 1 + .13 * Math.min(1, t / .2))
    noise(d, .35, .02, 1500, 7000)
  }),
  bo: () => make(.55, d => {
    metal(d, 410, [[5.3, .2], [7.9, .16, .8], [11.4, .14, .7], [15.7, .1, .6]], .13, () => 1)
    noise(d, 1.4, .1, 3200, 11000)
  }),
  thud: () => make(.22, d => { noise(d, 1, .05, 60, 500); metal(d, 74, [[1, .5]], .06, () => 1) }),
  chime: () => make(.6, d => metal(d, 1568, [[1, 1], [1.5, .5, .7], [2.76, .25, .4]], .16, () => 1)),
  cheer: () => make(1.3, d => {
    noise(d, 1, 2, 500, 2400, .18)
    for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] *= (.7 + .3 * Math.sin(t * 38) * Math.sin(t * 11)) * Math.min(1, (1.3 - t) / .7) }
  }),
  crack: () => make(1.5, d => {
    let env = 0, amp = 0, last = 0
    for (let i = 0; i < d.length; i++) {
      if (rnd() > .9962) { env = 1; amp = .3 + Math.abs(rnd()) }
      env *= .986
      const x = rnd() * env * amp
      d[i] = (x - last) * (1 - .55 * i / d.length); last = x
    }
  }),
}

// 唢呐：带鼻音的锯齿波，起音上滑，后半加揉音
function suona(m, len) {
  const f0 = 440 * Math.pow(2, (m - 69) / 12)
  const harm = []
  for (let h = 1; h <= 14 && f0 * h < 7000; h++) {
    const f = f0 * h
    harm.push([h, (1 / Math.pow(h, .75)) * (.35 + 1.4 * Math.exp(-Math.pow((f - 1500) / 800, 2)) + .7 * Math.exp(-Math.pow((f - 2900) / 700, 2)))])
  }
  return make(len + .08, d => {
    let ph = 0
    for (let i = 0; i < d.length; i++) {
      const t = i / SR
      const scoop = 1 - .045 * Math.exp(-t / .03)
      const vib = 1 + .011 * Math.sin(TAU * 5.8 * t) * Math.min(1, Math.max(0, t - .1) * 6)
      ph += TAU * f0 * scoop * vib / SR
      let v = 0
      for (const [h, a] of harm) v += a * Math.sin(ph * h)
      d[i] = v * Math.min(1, t / .022) * (t > len ? Math.max(0, 1 - (t - len) / .08) : 1)
    }
  })
}

export function buffer(name, m, len) {
  const key = name === 'suona' ? name + m + ':' + Math.round(len * 20) : name
  let b = cache.get(key)
  if (!b) cache.set(key, b = name === 'suona' ? suona(m, len) : VOICE[name]())
  return b
}
export const VOICES = Object.keys(VOICE)

export function createAudio() {
  const ac = new AudioContext({ latencyHint: 'interactive' })
  const master = ac.createGain(), comp = ac.createDynamicsCompressor(), meter = ac.createAnalyser()
  comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = .003; comp.release.value = .18
  master.gain.value = .85
  master.connect(comp); comp.connect(meter); meter.connect(ac.destination)
  let run = ac.createGain(), tune = ac.createGain()
  const wire = () => { run.connect(master); tune.connect(run) }
  wire()
  return {
    ac, master, meter,
    get tune() { return tune },
    play(b, at, gain = 1, pan = 0, rate = 1, out = run) {
      const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner()
      s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan))
      s.connect(g); g.connect(p); p.connect(out)
      s.start(Math.max(at, ac.currentTime))
    },
    // 换一局时直接断开旧总线，排进去的声音一起丢掉
    newRun() { run.disconnect(); run = ac.createGain(); tune = ac.createGain(); wire() },
  }
}
