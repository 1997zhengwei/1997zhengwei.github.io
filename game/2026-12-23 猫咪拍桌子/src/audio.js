// 全部音色在浏览器里合成，不带任何录音素材。
const TAU = Math.PI * 2, sin = Math.sin, exp = Math.exp, min = Math.min
const hz = m => 440 * 2 ** ((m - 69) / 12)

const SR = 32000
const LEN = { pizz: .5, bass: .55, reed: .6, bell: 1.4, brass: .6, strings: .42, timp: .8, kick: .35, paw: .13, tick: .07, crash: 1.8, thud: .3, plop: .14, whoosh: .42, boom: 1.5, crack: 1.3, whistle: 1, horn: .34, pea: .36, quack: .2, screech: .42,
  snare: .22, clap: .24, hat: .05, ohat: .22, shaker: .08, rim: .06, cowbell: .22, sleigh: .14, bike: .6, tock: .06,
  sub: .42, organ: .2, epiano: .7, mute: .5, celesta: .9, marimba: .5, steel: .8, saw: .38,
  square: .34, piano: .9, xylo: .45, clari: .55, tuba: .46, wah: .45, slideup: .7, slidedown: .55, glass: .7, china: .45, wood: .16, tin: .7, shatter: .75, boing: .42, splat: .3, meow: .5 }

function render(voice, m, sr) {
  const d = LEN[voice], n = Math.floor(d * sr), y = new Float32Array(n), f = hz(m)
  const top = i => i * f < sr * .45
  const add = (amp, ratio, env, ph = 0) => {
    const w = TAU * f * ratio / sr
    for (let k = 0; k < n; k++) y[k] += amp * env(k / sr) * sin(w * k + ph)
  }
  let seed = 7
  const noise = () => (seed = seed * 16807 % 2147483647) / 1073741824 - 1
  const white = (dec, hp = false, attack = .001) => { let prev = 0; for (let k = 0; k < n; k++) { const t = k / sr, v = noise(); y[k] += (hp ? v - prev : v) * exp(-t * dec) * min(1, t / attack); prev = v } }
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
  if (voice === 'kick') for (let k = 0; k < n; k++) { const t = k / sr; y[k] = (sin(TAU * (54*t + 3*(1-exp(-t*42)))) + .30*sin(TAU*152*t)*exp(-t*20))*exp(-t*11) }
  if (voice === 'tick' || voice === 'crash') {
    let prev = 0
    for (let k = 0; k < n; k++) { const t = k / sr, v = noise(); y[k] = (v - prev) * exp(-t * (voice === 'tick' ? 80 : 2.6)); prev = v }
  }
  // 短促的掌垫落桌声，中频在手机扬声器上也能听清。
  if (voice === 'paw') {
    let prev = 0
    for(let i=0;i<n;i++){
      const t=i/sr, v=noise()
      y[i]=.8*sin(TAU*(185*t+.95*(1-exp(-85*t))))*exp(-36*t)
          +.42*sin(TAU*640*t)*exp(-64*t)+.42*(v-prev)*exp(-105*t)
      prev=v
    }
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
  if (voice === 'horn') for (const [amp, ratio] of [[1, 1], [.7, 1.26]]) for (let i = 1; i <= 9 && top(i * ratio); i += 2)
    add(amp / i, i * ratio, t => min(1, t / .008) * (t < .2 ? 1 : exp(-(t - .2) * 24)))
  if (voice === 'pea') for (let k = 0; k < n; k++) { const t = k / sr; y[k] = (sin(TAU * 2350 * t + 3.4 * sin(TAU * 34 * t)) * .8 + noise() * .12) * min(1, t / .008) * min(1, (d - t) / .06) }
  if (voice === 'quack') { let ph = 0; for (let k = 0; k < n; k++) { const t = k / sr; ph += TAU * (520 - 1100 * t) / sr; y[k] = Math.tanh(sin(ph) * 3 + sin(ph * 2.03) * 2) * sin(Math.PI * t / d) ** .6 } }
  if (voice === 'screech') { let ph = 0; for (let k = 0; k < n; k++) { const t = k / sr; ph += TAU * (1500 - 900 * t + 60 * sin(TAU * 41 * t)) / sr; y[k] = (sin(ph) * .5 + noise() * .35) * min(1, t / .02) * (1 - t / d) } }
  if (voice === 'snare') { white(22, true); add(.9, 190 / f, t => exp(-t * 28)) }
  if (voice === 'clap') { let low = 0, prev = 0; for (let k = 0; k < n; k++) { const t = k / sr, v = noise(); low += (v - low) * .45; y[k] = (low - prev) * (t < .033 ? exp(-(t % .011) * 300) : exp(-(t - .033) * 24)); prev = low * .6 } }
  if (voice === 'hat') white(110, true)
  if (voice === 'ohat') white(16, true)
  if (voice === 'shaker') white(60, true, .016)
  if (voice === 'rim') { white(220, true); add(1.2, 1750 / f, t => exp(-t * 90)) }
  if (voice === 'cowbell') for (const hzz of [540, 805]) for (let i = 1; i <= 5; i += 2) add(1 / i, i * hzz / f, t => exp(-t * 20))
  if (voice === 'sleigh') for (const [hzz, ph] of [[4100, 0], [5300, 1], [6700, 2], [8900, 3], [3300, 4]]) add(.3, hzz / f, t => exp(-t * 26) * (.6 + .4 * sin(TAU * 38 * t + ph)), ph)
  if (voice === 'bike') for (const [hzz, a] of [[2093, 1], [2630, .7], [5200, .3]]) add(a, hzz / f, t => exp(-t * 6) * (.55 + .45 * Math.abs(sin(TAU * 17 * t))))
  if (voice === 'tock') { add(1, 1, t => exp(-t * 110)); add(.7, 3.1, t => exp(-t * 180)); white(400, true) }
  if (voice === 'sub') { add(1, 1, t => min(1, t / .006) * exp(-t * 5)); add(.45, 2, t => exp(-t * 9)); add(.22, 3, t => exp(-t * 16)) }
  if (voice === 'organ') for (const [r, a] of [[1, 1], [2, .7], [3, .45], [4, .3], [6, .12]]) add(a, r, t => min(1, t / .006) * (t < .09 ? 1 : exp(-(t - .09) * 40)))
  if (voice === 'epiano') { add(1, 1, t => min(1, t / .004) * exp(-t * 4)); add(.45, 2, t => exp(-t * 7)); add(.2, 1.003, t => exp(-t * 3)); if (top(7)) add(.16, 7.02, t => exp(-t * 34)) }
  if (voice === 'mute') for (let i = 1; i <= 16 && top(i); i++) {
    const shape = (.25 + 1.8 * exp(-(((i * f - 1500) / 550) ** 2))) / i ** .75
    add(shape, i, t => min(1, t / (.012 + i * .002)) * (t < .26 ? 1 - t : .74 * exp(-(t - .26) * 14)) * (1 + .12 * sin(TAU * 6 * t) * min(1, t / .2)), i * .7)
  }
  if (voice === 'celesta') { add(1, 1, t => min(1, t / .002) * exp(-t * 4.5)); add(.4, 2, t => exp(-t * 7)); if (top(4)) add(.3, 4.01, t => exp(-t * 11)); if (top(6.8)) add(.12, 6.8, t => exp(-t * 20)) }
  if (voice === 'marimba') { add(1, 1, t => min(1, t / .003) * exp(-t * 7)); if (top(3.93)) add(.45, 3.93, t => exp(-t * 22)); if (top(9.2)) add(.15, 9.2, t => exp(-t * 60)); add(.2, 2, t => exp(-t * 12)) }
  if (voice === 'steel') { add(1, 1, t => min(1, t / .004) * exp(-t * 4)); add(.6, 2.004, t => min(1, t / .02) * exp(-t * 5)); if (top(3)) add(.35, 2.996, t => min(1, t / .01) * exp(-t * 7)); if (top(4.2)) add(.18, 4.2, t => exp(-t * 16)) }
  if (voice === 'saw') for (let i = 1; i <= 18 && top(i); i++) for (const v of [-1, 1]) add(1 / i, i * (1 + v * .004), t => min(1, t / .008) * exp(-t * (2.6 + i * .5)) * (t < .3 ? 1 : exp(-(t - .3) * 30)), v * i)
  if (voice === 'square') for (let i = 1; i <= 15 && top(i); i += 2) add(1 / i, i, t => min(1, t / .004) * (t < .2 ? 1 - t * 2 : .6 * exp(-(t - .2) * 30)))
  if (voice === 'glass') for (const [r, a, dec] of [[1, 1, 6], [2.32, .55, 9], [4.25, .3, 14], [6.63, .15, 20]]) if (top(r * 2)) add(a, r * 2, t => min(1, t / .001) * exp(-t * dec))
  if (voice === 'china') for (const [r, a, dec] of [[1, 1, 12], [2.7, .6, 18], [5.2, .25, 28]]) if (top(r)) add(a, r, t => exp(-t * dec))
  if (voice === 'wood') { add(1, 1, t => exp(-t * 34)); if (top(2.6)) add(.6, 2.6, t => exp(-t * 60)); white(300) }
  if (voice === 'tin') for (const [r, a] of [[1, 1], [2.76, .7], [5.4, .4]]) if (top(r)) add(a, r, t => exp(-t * 7) * (.5 + .5 * Math.abs(sin(TAU * 14 * t))))
  if (voice === 'shatter') { let prev = 0, env = 1; for (let k = 0; k < n; k++) { const t = k / sr; if (noise() > .996) env = .3 + Math.abs(noise()) * .7; env *= .993; const v = noise(); y[k] = (v - prev) * (exp(-t * 26) + env * exp(-t * 5.5) * .6); prev = v } for (const [h, del] of [[3200, .02], [4700, .07], [2600, .13], [6100, .18]]) for (let k = Math.floor(del * sr); k < n; k++) { const t = k / sr - del; y[k] += .5 * sin(TAU * h * t) * exp(-t * 16) } }
  if (voice === 'boing') { let ph = 0; for (let k = 0; k < n; k++) { const t = k / sr; ph += TAU * f * (1 + .35 * sin(TAU * 13 * t) * exp(-t * 7)) / sr; y[k] = sin(ph) * exp(-t * 7) } }
  if (voice === 'splat') { let low = 0; for (let k = 0; k < n; k++) { const t = k / sr; low += (noise() - low) * (.3 - t * .8); y[k] = low * exp(-t * 13) + .3 * sin(TAU * 130 * t) * exp(-t * 26) } }
  if (voice === 'meow') {
    let ph = 0
    for (let k = 0; k < n; k++) {
      const t = k / sr, u = t / d, f0 = f * (1 + .28 * sin(Math.PI * min(1, u * 1.3))) * (1 - .18 * u), F = 900 + 1500 * sin(Math.PI * min(1, u * 1.15))
      ph += TAU * f0 / sr
      let v = 0
      for (let i = 1; i <= 9 && i * f0 < sr * .45; i++) v += sin(ph * i) * (exp(-(((i * f0 - F) / 420) ** 2)) + .12 / i)
      y[k] = v * sin(Math.PI * min(1, u)) ** .7
    }
  }
  // 动画配乐的几样家伙：旧钢琴、木琴、单簧管、大号、闷音长号、滑哨
  if (voice === 'piano') for (let i = 1; i <= 9 && top(i); i++) for (const v of [0, 1]) add(i ** -1.25, i * (1 + v * .0025), t => min(1, t / .003) * exp(-t * (2.6 + i * .8)), v + i * .5)
  if (voice === 'xylo') { add(1, 1, t => min(1, t / .0015) * exp(-t * 11)); if (top(3)) add(.55, 3, t => exp(-t * 24)); if (top(6.2)) add(.2, 6.2, t => exp(-t * 55)); white(520, true) }
  if (voice === 'clari') for (const [i, a] of [[1, 1], [2, .05], [3, .55], [4, .06], [5, .3], [7, .14], [9, .06]]) if (top(i)) add(a, i, t => min(1, t / .018) * (t < .26 ? 1 - t * .7 : .82 * exp(-(t - .26) * 16)) * (1 + .06 * sin(TAU * 5.5 * t)))
  if (voice === 'tuba') for (const [i, a] of [[1, 1], [2, .75], [3, .4], [4, .2], [5, .1]]) add(a, i, t => min(1, t / .016) * exp(-t * (6 + i)))
  if (voice === 'wah') { let ph = 0; for (let k = 0; k < n; k++) { const t = k / sr, F = 350 + 1100 * sin(Math.PI * min(1, t / .3)) ** 2; ph += TAU * f * (1 - .04 * t / d) / sr; let v = 0; for (let i = 1; i <= 16 && i * f < sr * .45; i++) v += sin(ph * i) * (exp(-(((i * f - F) / 300) ** 2)) + .25 / i) / i ** .4; y[k] = v * min(1, t / .02) * min(1, (d - t) / .12) } }
  if (voice === 'slideup' || voice === 'slidedown') { let ph = 0; for (let k = 0; k < n; k++) { const t = k / sr, u = voice === 'slideup' ? t / d : 1 - t / d; ph += TAU * f * (.8 + 1.7 * u * u) / sr; y[k] = (sin(ph) + .15 * sin(ph * 2) + noise() * .03) * min(1, t / .02) * min(1, (d - t) / .08) } }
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

export function createAudio(ac = new AudioContext()) {
  // 试听文件用离线上下文渲染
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
