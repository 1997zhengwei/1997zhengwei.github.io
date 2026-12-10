// 气球越多飞越高 — synthesised sounds: squeaky rubber pickups, pops, a little whoosh as balloons
// hop to the thing you tie them to, a fanfare when it floats away, bird chirps, thunder, wind,
// boing landings, and a bouncy tune that adds instruments as the sky town grows.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    next = 0,
    step = 0,
    playing = false,
    layers = 0,
    windG = null;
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
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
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
      lg.gain.value = f * 0.05;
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
    const n = Math.max(1, Math.floor(ctx.sampleRate * len)),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t);
  }
  // a bouncy major tune; more instruments join as the sky town grows
  const MEL = [0, 4, 7, 9, 7, 4, 2, 4, 5, 9, 12, 9, 7, 5, 4, 2];
  const CH = [0, 5, 7, 0];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const bar = Math.floor(step / 16) % 4;
      const root = 60 + CH[bar];
      // bass bounce
      if (beat % 4 === 0) tone(hz(root - 24), at, 0.22, 0.12, 'triangle', 0.85, 0, music);
      if (beat % 4 === 2) tone(hz(root - 17), at, 0.16, 0.07, 'triangle', 0.9, 0, music);
      // soft shaker
      if (beat % 2 === 1) noise(at, 0.04, 0.025, 7000, 4000, 'highpass', music);
      // melody (layer 1+)
      if (layers >= 1 && beat % 2 === 0) {
        const n = root + 12 + MEL[(beat / 2 + bar * 3) % 16];
        tone(hz(n), at, 0.18, 0.035, 'square', 0, 0, music);
      }
      // chords (layer 2+)
      if (layers >= 2 && beat === 0) [0, 4, 7].forEach((k) => tone(hz(root + k), at, 0.9, 0.025, 'sine', 0, 5, music));
      // bells (layer 3+)
      if (layers >= 3 && (beat === 6 || beat === 14)) tone(hz(root + 24 + (beat === 6 ? 7 : 4)), at, 0.5, 0.03, 'sine', 0, 0, music);
      // claps (layer 4+)
      if (layers >= 4 && beat % 8 === 4) noise(at, 0.08, 0.05, 2400, 900, 'bandpass', music);
      // counter-melody (layer 5)
      if (layers >= 5 && beat % 4 === 1) tone(hz(root + 7 + MEL[(beat + 5) % 16]), at, 0.14, 0.025, 'triangle', 0, 0, music);
      step++;
      next += 0.14;
    }
  }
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
    wind(k) {
      if (!ctx || muted) return;
      if (k > 0.05 && Math.random() < 0.3) noise(0, 0.5, 0.05 * k, 900 + k * 600, 300, 'bandpass');
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'pick': {
          // squeaky rubber, higher for rarer balloons
          const up = { r: 0, y: 2, b: 4, p: 7, v: 9, g: 12 }[d.col] || 0;
          tone(hz(72 + up), 0, 0.16, 0.09, 'sine', 1.5, 18);
          tone(hz(79 + up), 0.06, 0.12, 0.05, 'triangle', 1.3);
          break;
        }
        case 'pop':
          noise(0, 0.12, 0.5, 6000, 900, 'highpass');
          tone(180, 0, 0.08, 0.2, 'square', 0.4);
          tone(1400, 0.02, 0.1, 0.05, 'sine', 0.3);
          break;
        case 'tie':
          tone(hz(76 + (d.i || 0) % 8), 0, 0.12, 0.07, 'triangle', 1.25);
          noise(0, 0.08, 0.04, 4000, 1500, 'bandpass');
          break;
        case 'lift':
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.05 + i * 0.08, 0.5, 0.08, 'square'));
          [72, 76, 79].forEach((n) => tone(hz(n), 0.65, 1.2, 0.06, 'triangle', 1.0, 5));
          noise(0.1, 1.2, 0.1, 400, 3000, 'bandpass');
          break;
        case 'bigLift':
          [48, 55, 60, 64, 67, 72, 76, 79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.09, 0.7, 0.08, 'square'));
          [60, 64, 67, 72].forEach((n) => tone(hz(n), 0.95, 1.8, 0.07, 'triangle', 1.0, 5));
          noise(0, 1.6, 0.12, 300, 3500, 'bandpass');
          break;
        case 'arrive':
          [84, 88, 91].forEach((n, i) => tone(hz(n), i * 0.07, 0.3, 0.05, 'sine'));
          break;
        case 'layer':
          [67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.07, 0.4, 0.08, 'triangle'));
          break;
        case 'warn':
          tone(1900, 0, 0.07, 0.07, 'sine', 1.4);
          tone(2300, 0.09, 0.07, 0.07, 'sine', 1.3);
          tone(880, 0.2, 0.1, 0.07, 'square');
          break;
        case 'zapwarn':
          noise(0, 0.6, 0.08, 300, 1200, 'bandpass');
          break;
        case 'zap':
          noise(0, 0.12, 0.6, 9000, 2000, 'highpass');
          noise(0.05, 1.2, 0.5, 600, 60);
          tone(60, 0.05, 0.8, 0.3, 'sine', 0.6);
          break;
        case 'gust':
          noise(0, 1.6, 0.18, 500, 1400, 'bandpass');
          noise(0.4, 1.4, 0.12, 1200, 400, 'bandpass');
          break;
        case 'fall':
          tone(900, 0, 0.9, 0.08, 'sine', 0.3);
          break;
        case 'boing':
          tone(160, 0, 0.35, 0.18, 'sine', 3, 12);
          break;
        case 'thud':
          tone(80, 0, 0.3, 0.3, 'sine', 0.5);
          noise(0, 0.25, 0.25, 800, 100);
          break;
        case 'jump':
          tone(300, 0, 0.14, 0.08, 'sine', 2.2);
          break;
        case 'rescue':
          [72, 79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.08, 0.35, 0.08, 'triangle'));
          break;
        case 'star':
          [88, 91, 96].forEach((n, i) => tone(hz(n), i * 0.05, 0.25, 0.06, 'sine'));
          break;
        case 'guard':
          tone(2200, 0, 0.1, 0.07, 'sine', 1.5);
          tone(1600, 0.08, 0.12, 0.07, 'square', 0.8);
          break;
        case 'bounce':
          tone(500, 0, 0.12, 0.08, 'sine', 1.6);
          break;
        case 'full':
          tone(330, 0, 0.1, 0.07, 'square', 0.9);
          tone(262, 0.1, 0.12, 0.07, 'square', 0.9);
          break;
        case 'buy':
          [76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.06, 0.3, 0.09, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.12, 'square', 0.8);
          break;
        case 'click':
          tone(660, 0, 0.05, 0.06, 'triangle');
          break;
        case 'moon':
          [60, 64, 67, 72, 76, 79, 84, 88, 91, 96].forEach((n, i) => tone(hz(n), i * 0.11, 1.0, 0.08, 'triangle', 1, 5));
          for (let i = 0; i < 8; i++) noise(0.8 + i * 0.25, 0.3, 0.2, 5000, 800, 'highpass');
          break;
      }
    },
  };
}
