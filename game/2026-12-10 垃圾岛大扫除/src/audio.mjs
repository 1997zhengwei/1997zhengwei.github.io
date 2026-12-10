// 垃圾岛大扫除 — all sounds are synthesised: a vacuum hum that follows the truck, suction pops
// whose pitch climbs with the combo, creaks when the pile wobbles, a crash when it tips,
// the machine rumble + a cascade of brick clinks, and a sunny island tune that gains a
// layer for every zone you clean.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const PENTA = [0, 2, 4, 7, 9];
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    next = 0,
    step = 0,
    playing = false,
    layers = 1,
    hum = null,
    rainN = null;
  function unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        out = ctx.createGain();
        out.gain.value = muted ? 0 : 0.75;
        const comp = ctx.createDynamicsCompressor();
        out.connect(comp);
        comp.connect(ctx.destination);
        music = ctx.createGain();
        music.gain.value = 0.55;
        music.connect(out);
        startHum();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
  }
  function noiseBuf(len) {
    const n = Math.floor(ctx.sampleRate * len),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function startHum() {
    // engine + vacuum: a low saw through a lowpass, and a filtered noise "whoosh"
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 55;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.value = 0;
    o.connect(lp);
    lp.connect(g);
    g.connect(out);
    o.start();
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf(2);
    ns.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.8;
    const ng = ctx.createGain();
    ng.gain.value = 0;
    ns.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    ns.start();
    hum = { o, lp, g, bp, ng };
    const rs = ctx.createBufferSource();
    rs.buffer = noiseBuf(2);
    rs.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const rg = ctx.createGain();
    rg.gain.value = 0;
    rs.connect(hp);
    hp.connect(rg);
    rg.connect(out);
    rs.start();
    rainN = rg;
  }
  function tone(f, at, len, vol, type = 'sine', glide = 0, vib = 0, dest = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * glide), t + len);
    if (vib) {
      const l = ctx.createOscillator(),
        lg = ctx.createGain();
      l.frequency.value = vib;
      lg.gain.value = f * 0.06;
      l.connect(lg);
      lg.connect(o.frequency);
      l.start(t);
      l.stop(t + len + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest || out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  function noise(at, len, vol, f0 = 1200, f1 = 300, type = 'lowpass', dest = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const n = Math.floor(ctx.sampleRate * len),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t);
  }
  // I – V – vi – IV, sunny and bouncy
  const CHORDS = [
    [60, 64, 67],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ];
  const MEL = [0, 2, 4, 2, 7, 4, 2, 0, 4, 7, 9, 7, 4, 2, 4, -1];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const bar = Math.floor(step / 16) % 4;
      const C = CHORDS[bar];
      const M = music;
      // bass + shaker: always
      if (beat % 8 === 0 || beat === 6 || beat === 14) tone(hz(C[0] - 24 + (beat === 6 || beat === 14 ? 7 : 0)), at, 0.22, 0.14, 'triangle', 0, 0, M);
      if (beat % 2 === 1) noise(at, 0.04, 0.035, 9000, 5000, 'highpass', M);
      // marimba stabs on the off-beats
      if (layers >= 2 && (beat === 2 || beat === 6 || beat === 10 || beat === 14)) C.forEach((n, i) => tone(hz(n + 12), at + i * 0.004, 0.16, 0.035, 'sine', 0, 0, M));
      // the tune
      if (layers >= 3 && beat % 2 === 0) {
        const d = MEL[(beat >> 1) + (bar % 2) * 8];
        if (d >= 0) tone(hz(72 + d + (bar === 3 ? -2 : 0)), at, 0.22, 0.05, 'triangle', 0, 0, M);
      }
      // steel-drum counter line
      if (layers >= 4 && (beat === 3 || beat === 7 || beat === 11)) {
        const n = 84 + PENTA[(step >> 2) % 5];
        tone(hz(n), at, 0.3, 0.03, 'sine', 0, 0, M);
        tone(hz(n) * 2.01, at, 0.18, 0.012, 'sine', 0, 0, M);
      }
      // soft pad at the bar start
      if (layers >= 5 && beat === 0) C.forEach((n) => tone(hz(n), at, 1.9, 0.018, 'sawtooth', 0, 0, M));
      // kick & clap
      if (layers >= 6) {
        if (beat % 4 === 0) tone(110, at, 0.14, 0.12, 'sine', 0.4, 0, M);
        if (beat === 4 || beat === 12) noise(at, 0.09, 0.06, 2500, 1200, 'bandpass', M);
      }
      step++;
      next += 0.13;
    }
  }
  let lastSuck = 0;
  return {
    unlock,
    tick,
    play(on) {
      playing = on;
    },
    setLayers(n) {
      layers = n;
    },
    setMute(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : 0.75;
    },
    // continuous: engine by speed, vacuum by suction, rain by wetness
    drive(speed, suck, rain) {
      if (!hum || muted) return;
      const t = ctx.currentTime;
      hum.o.frequency.setTargetAtTime(48 + speed * 5, t, 0.1);
      hum.lp.frequency.setTargetAtTime(220 + speed * 40, t, 0.1);
      hum.g.gain.setTargetAtTime(0.025 + Math.min(1, speed / 10) * 0.04, t, 0.15);
      hum.bp.frequency.setTargetAtTime(700 + suck * 900, t, 0.1);
      hum.ng.gain.setTargetAtTime(0.012 + suck * 0.05, t, 0.1);
      rainN.gain.setTargetAtTime(rain * 0.06, t, 0.5);
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'suck': {
          // fwip + pop, a pentatonic step higher every piece
          const now = ctx.currentTime;
          if (now - lastSuck < (d.soft ? 0.07 : 0.03)) return;
          lastSuck = now;
          const c = Math.min(d.combo || 0, 40);
          const n = 67 + Math.floor(c / 5) * 12 / 5 + PENTA[c % 5];
          noise(0, 0.08, 0.08, 1800, 5000, 'bandpass');
          tone(hz(n), 0.03, 0.09, 0.09, 'sine', 1.5);
          tone(hz(n + 12), 0.05, 0.05, 0.03, 'triangle');
          if (d.big) {
            tone(110, 0, 0.35, 0.2, 'sine', 0.5);
            noise(0, 0.4, 0.2, 600, 120);
          }
          break;
        }
        case 'combo':
          [76, 79, 84].forEach((nn, i) => tone(hz(nn + (d.lv || 0)), i * 0.05, 0.18, 0.07, 'square'));
          break;
        case 'full':
          tone(330, 0, 0.1, 0.08, 'square', 0.9);
          tone(262, 0.12, 0.14, 0.08, 'square', 0.9);
          break;
        case 'creak':
          tone(140, 0, 0.5, 0.1, 'sawtooth', 1.35, 9);
          tone(95, 0.15, 0.4, 0.06, 'sawtooth', 0.8, 7);
          break;
        case 'tip':
          noise(0, 0.6, 0.45, 1500, 150);
          tone(220, 0, 0.5, 0.18, 'square', 0.35);
          for (let i = 0; i < 14; i++) noise(0.1 + i * 0.05 + Math.random() * 0.03, 0.05, 0.12, 5000, 2000, 'bandpass');
          [64, 60, 55].forEach((nn, i) => tone(hz(nn), 0.5 + i * 0.12, 0.22, 0.07, 'triangle'));
          break;
        case 'upright':
          tone(hz(60), 0, 0.1, 0.1, 'triangle', 1.6);
          tone(hz(67), 0.08, 0.14, 0.09, 'triangle', 1.4);
          break;
        case 'dump': {
          // the machine rumbles and clanks while the load pours in
          const len = 1.2 + Math.min(1.4, (d.n || 10) * 0.02);
          tone(48, 0, len, 0.25, 'sawtooth', 1.0, 11);
          noise(0, len, 0.18, 500, 200);
          for (let i = 0; i < Math.min(18, d.n || 5); i++) noise(0.3 + i * (len / 20), 0.06, 0.1, 3000, 1500, 'bandpass');
          tone(hz(48), len * 0.5, 0.12, 0.15, 'square');
          tone(hz(48), len * 0.5 + 0.15, 0.12, 0.15, 'square');
          break;
        }
        case 'pay': {
          const n = Math.min(26, 6 + Math.round((d.got || 10) / 12));
          for (let i = 0; i < n; i++) tone(hz(84 + PENTA[i % 5] + Math.floor(i / 5) * 12 * 0.5), i * 0.045, 0.12, 0.06, 'triangle');
          if (d.big) [60, 64, 67, 72, 76, 79, 84].forEach((nn, i) => tone(hz(nn), 0.3 + i * 0.07, 0.6, 0.09, 'square'));
          break;
        }
        case 'zoneClear':
          [60, 64, 67, 72, 67, 72, 76, 84].forEach((nn, i) => tone(hz(nn), i * 0.11, 0.55, 0.1, 'square'));
          [72, 76, 79, 84, 88, 91].forEach((nn, i) => tone(hz(nn), 0.9 + i * 0.08, 0.7, 0.07, 'triangle'));
          noise(0.6, 0.8, 0.1, 9000, 3000, 'highpass');
          break;
        case 'build':
          for (let i = 0; i < 8; i++) {
            noise(i * 0.22, 0.05, 0.2, 2500, 800, 'bandpass');
            tone(hz(60 + (i % 4) * 3), i * 0.22, 0.1, 0.06, 'triangle');
          }
          [72, 76, 79, 84].forEach((nn, i) => tone(hz(nn), 1.9 + i * 0.08, 0.5, 0.09, 'triangle'));
          break;
        case 'gate':
          noise(0, 0.9, 0.35, 400, 3000, 'bandpass');
          tone(80, 0, 0.8, 0.25, 'sawtooth', 2.5);
          [67, 72, 76, 79].forEach((nn, i) => tone(hz(nn), 0.8 + i * 0.08, 0.4, 0.09, 'square'));
          break;
        case 'locked':
          tone(220, 0, 0.12, 0.1, 'square', 0.8);
          tone(196, 0.14, 0.18, 0.1, 'square', 0.8);
          break;
        case 'gull':
          tone(1300, 0, 0.18, 0.07, 'sawtooth', 0.6, 18);
          tone(1500, 0.22, 0.22, 0.07, 'sawtooth', 0.55, 16);
          break;
        case 'steal':
          tone(1700, 0, 0.12, 0.07, 'sawtooth', 0.7, 20);
          noise(0, 0.3, 0.15, 2500, 700);
          break;
        case 'honk':
          tone(392, 0, 0.22, 0.1, 'square');
          tone(494, 0, 0.22, 0.08, 'square');
          tone(392, 0.26, 0.18, 0.1, 'square');
          tone(494, 0.26, 0.18, 0.08, 'square');
          break;
        case 'buy':
          [76, 79, 84, 88].forEach((nn, i) => tone(hz(nn), i * 0.06, 0.3, 0.09, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.12, 'square', 0.8);
          break;
        case 'click':
          tone(660, 0, 0.05, 0.06, 'triangle');
          break;
        case 'rain':
          noise(0, 1.2, 0.08, 6000, 2000, 'highpass');
          tone(hz(55), 0, 0.8, 0.05, 'sine');
          break;
        case 'tide':
          noise(0, 1.0, 0.1, 600, 1500, 'bandpass');
          break;
        case 'pet':
          [84, 88].forEach((nn, i) => tone(hz(nn), i * 0.08, 0.12, 0.06, 'sine', 1.2));
          break;
      }
    },
  };
}
