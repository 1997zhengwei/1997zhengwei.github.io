// 全部音色在浏览器里合成，不带任何录音素材。
const TAU = Math.PI * 2, sin = Math.sin, exp = Math.exp, min = Math.min
const hz = m => 440 * 2 ** ((m - 69) / 12)

const SR = 32000
const LEN = { pizz: .5, bass: .55, reed: .6, bell: 1.4, brass: .6, strings: .42, timp: .8, kick: .35, tick: .07, crash: 1.8, thud: .3, plop: .14, whoosh: .42, boom: 1.5, crack: 1.3, whistle: 1 }

function render(voice, m, sr) {
  const d = LEN[voice], n = Math.floor(d * sr), y = new Float32Array(n), f = hz(m)
  const top = i => i * f < sr * .45
  const add = (amp, ratio, env, ph = 0) => {
    const w = TAU * f * ratio / sr
    for (let k = 0; k < n; k++) y[k] += amp * env(k / sr) * sin(w * k + ph)
  }
  let seed = 7
  const noise = () => (seed = seed * 16807 % 2147483647) / 1073741824 - 1
  if (voice === 'pizz') for (let i = 1; i <= 8 && top(i); i++) add(i ** -1.1, i, t => exp(-t * (6 + i * 2.6)))
  if (voice === 'bass') for (let i = 1; i <= 7 && top(i); i++) add(1 / i, i, t => exp(-t * (5 + i * 2)))
  if (voice === 'reed') for (let i = 1; i <= 14 && top(i); i++)
    add((.35 + 2.2 * exp(-(((i * f - 520) / 260) ** 2)) + .7 * exp(-(((i * f - 1400) / 300) ** 2))) / i, i, t => min(1, t / .012) * exp(-t * 3.2), i * .4)
  if (voice === 'bell') {
    add(1, 1, t => exp(-t * 3)); add(.35, 2, t => exp(-t * 5))
    if (top(3)) add(.3, 2.76, t => exp(-t * 7)); if (top(6)) add(.12, 5.4, t => exp(-t * 13))
  }
  if (voice === 'brass') for (let i = 1; i <= 14 && top(i); i++) for (const v of [-1, 1])
    add(i ** -.95, i * (1 + v * .003), t => min(1, t / (.008 + i * .004)) * exp(-t * 2.4), v * i)
  if (voice === 'strings') for (let i = 1; i <= 9 && top(i); i++) for (const v of [-1, 0, 1])
    add(i ** -1.2, i * (1 + v * .005), t => min(1, t / .025) * exp(-t * 5), v * 2 + i)
  if (voice === 'timp') {
    for (let k = 0; k < n; k++) {
      const t = k / sr
      y[k] = sin(TAU * f * (t + .012 * (1 - exp(-t * 30)))) * exp(-t * 6) + .4 * sin(TAU * f * 1.5 * t) * exp(-t * 9) + .25 * noise() * exp(-t * 45)
    }
  }
  if (voice === 'kick') for (let k = 0; k < n; k++) { const t = k / sr; y[k] = sin(TAU * (48 * t + 3 * (1 - exp(-t * 42)))) * exp(-t * 11) }
  if (voice === 'tick' || voice === 'crash') {
    let prev = 0
    for (let k = 0; k < n; k++) { const t = k / sr, v = noise(); y[k] = (v - prev) * exp(-t * (voice === 'tick' ? 80 : 2.6)); prev = v }
  }
  if (voice === 'thud') { let low = 0; for (let k = 0; k < n; k++) { const t = k / sr; low += (noise() - low) * .05; y[k] = (low * 2 + sin(TAU * 90 * t * (1 - t))) * exp(-t * 14) } }
  if (voice === 'plop') for (let k = 0; k < n; k++) { const t = k / sr; y[k] = sin(TAU * (420 * t + 2600 * t * t)) * exp(-t * 30) }
  if (voice === 'whoosh') {
    let low = 0
    for (let k = 0; k < n; k++) { const t = k / sr; low += (noise() - low) * (.03 + t * .9); y[k] = low * sin(Math.PI * t / d) ** 2 + .18 * sin(TAU * (380 * t + 900 * t * t)) * exp(-t * 6) }
  }
  if (voice === 'boom') {
    let low = 0, mid = 0
    for (let k = 0; k < n; k++) {
      const t = k / sr, v = noise()
      low += (v - low) * .02; mid += (v - mid) * .22
      y[k] = Math.tanh((sin(TAU * (38 * t + 2.2 * (1 - exp(-t * 26)))) * exp(-t * 6) + low * 4.5 * exp(-t * 3.2) + mid * .7 * exp(-t * 11)) * 1.3)
    }
  }
  if (voice === 'crack') {
    let env = 0, last = 0
    for (let k = 0; k < n; k++) { const t = k / sr; if (noise() > .993) env = .4 + Math.abs(noise()); env *= .975; const x = noise() * env; y[k] = (x - last) * exp(-t * 1.8); last = x }
  }
  if (voice === 'whistle') for (let k = 0; k < n; k++) { const t = k / sr; y[k] = (sin(TAU * (700 * t + 520 * t * t)) * .25 + noise() * .12) * sin(Math.PI * min(1, t / d)) ** 2 }
  let peak = 0
  for (let k = 0; k < n; k++) peak = Math.max(peak, Math.abs(y[k]))
  const fadeIn = sr * .002, fadeOut = sr * .03
  for (let k = 0; k < n; k++) y[k] *= min(1, k / fadeIn, (n - k) / fadeOut) / (peak || 1)
  return y
}

// 音色缓存与 AudioContext 无关，页面一打开就能在后台合成
const cache = new Map()
export function buffer(voice, m) {
  const key = voice + m
  let b = cache.get(key)
  if (!b) {
    const data = render(voice, m, SR)
    b = new AudioBuffer({ length: data.length, sampleRate: SR }); b.getChannelData(0).set(data); cache.set(key, b)
  }
  return b
}

export function createAudio() {
  const ac = new AudioContext()
  const master = ac.createGain(), comp = ac.createDynamicsCompressor(), meter = ac.createAnalyser()
  comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18
  master.connect(comp); comp.connect(meter); meter.connect(ac.destination)
  const verb = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 2, ac.sampleRate), wet = ac.createGain()
  for (let c = 0; c < 2; c++) {
    const a = ir.getChannelData(c)
    for (let i = 600; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * exp(-i / ac.sampleRate * 3.2)
  }
  verb.buffer = ir; wet.gain.value = .22; verb.connect(wet); wet.connect(master)

  let run = null
  function newRun() {
    if (run) { run.dry.disconnect(); run.send.disconnect() }
    run = { dry: ac.createGain(), send: ac.createGain() }
    run.dry.connect(master); run.send.connect(verb)
  }
  newRun()
  function play(voice, m, at, gain, pan = 0, send = .5) {
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner()
    s.buffer = buffer(voice, m); g.gain.value = gain; p.pan.value = Math.max(-1, Math.min(1, pan))
    s.connect(g); g.connect(p); p.connect(run.dry)
    if (send) { const a = ac.createGain(); a.gain.value = send; p.connect(a); a.connect(run.send) }
    s.start(Math.max(at, ac.currentTime))
  }
  return { ac, master, meter, play, newRun }
}
