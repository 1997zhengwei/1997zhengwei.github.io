// 蚂蚁搬家大队 — synthesised sounds: tiny marching patter, heave-ho lifts, a cascade when
// food pours into the nest, hatching pops, bird chirps, a big stomp, splashes, fanfares,
// and a little marching-band loop.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    next = 0,
    step = 0,
    playing = false,
    layer = 0,
    charge = null;
  function unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        out = ctx.createGain();
        out.gain.value = muted ? 0 : 0.7;
        const comp = ctx.createDynamicsCompressor();
        out.connect(comp);
        comp.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
  }
  function tone(f, at, len, vol, type = 'sine', glide = 0, vib = 0) {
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
    g.connect(out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  function noise(at, len, vol, f0 = 1200, f1 = 300, type = 'lowpass') {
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
    g.connect(out);
    src.start(t);
  }
  const SCALE = [0, 2, 4, 5, 7, 9, 11, 12];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const root = 60 + (Math.floor(step / 32) % 2 ? 5 : 0);
      // oom-pah march: bass on 1/3, snare on 2/4, a piccolo tune on top
      if (beat % 4 === 0) tone(hz(root - 24 + (beat % 8 ? 7 : 0)), at, 0.18, 0.11, 'triangle', 0.8);
      if (beat % 4 === 2) noise(at, 0.06, 0.05, 5000, 1800);
      if ([0, 2, 3, 6, 8, 10, 11, 14].includes(beat)) {
        const n = root + 12 + SCALE[(step * 3 + Math.floor(step / 16)) % 8];
        tone(hz(n), at, 0.12, 0.035, 'square');
      }
      step++;
      next += 0.15;
    }
  }
  return {
    unlock,
    tick,
    play(on) {
      playing = on;
    },
    setMute(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : 0.7;
    },
    // marching patter, louder with more ants
    patter(n, moving) {
      if (!ctx || muted || !moving) return;
      if (Math.random() < Math.min(0.9, 0.25 + n * 0.01)) noise(Math.random() * 0.03, 0.02, 0.025 + Math.min(0.05, n * 0.0006), 7000, 4000, 'highpass');
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'lift': {
          const k = Math.min(1, (d.need || 1) / 50);
          tone(hz(60 - k * 12), 0, 0.14, 0.16, 'triangle', 1.3);
          tone(hz(67 - k * 12), 0.12, 0.18, 0.14, 'triangle', 1.2);
          break;
        }
        case 'cant':
          tone(330, 0, 0.1, 0.07, 'square', 0.9);
          break;
        case 'deliver': {
          const n = Math.min(10, 3 + (d.kinds || 1));
          for (let i = 0; i < n; i++) tone(hz(72 + SCALE[i % 8] + (i >= 8 ? 12 : 0)), 0.05 + i * 0.07, 0.25, 0.08, 'triangle');
          noise(0, 0.3, 0.12, 3000, 600);
          if (d.mult >= 1.5) [60, 64, 67, 72, 76, 79, 84].forEach((nn, i) => tone(hz(nn), 0.6 + i * 0.08, 0.6, 0.1, 'square'));
          break;
        }
        case 'hatch':
          tone(hz(84 + Math.floor(Math.random() * 6)), 0, 0.07, 0.05, 'sine', 1.6);
          break;
        case 'warn':
          tone(880, 0, 0.1, 0.09, 'square');
          tone(880, 0.16, 0.1, 0.09, 'square');
          break;
        case 'bird':
          tone(2200, 0, 0.08, 0.06, 'sine', 1.4);
          tone(2600, 0.1, 0.08, 0.06, 'sine', 1.3);
          noise(0.2, 0.4, 0.25, 2500, 400);
          break;
        case 'stomp':
          tone(70, 0, 0.45, 0.5, 'sine', 0.5);
          noise(0, 0.35, 0.45, 900, 120);
          break;
        case 'splash':
          noise(0, 0.4, 0.2, 4000, 600);
          break;
        case 'web':
          tone(520, 0, 0.2, 0.06, 'sawtooth', 0.6);
          break;
        case 'rivals':
          for (let i = 0; i < 4; i++) tone(180 + i * 20, i * 0.06, 0.08, 0.06, 'sawtooth', 0.9);
          break;
        case 'clash':
          noise(0, 0.12, 0.18, 2500, 600);
          tone(300 + Math.random() * 200, 0, 0.06, 0.06, 'square', 0.6);
          tone(180, 0.05, 0.08, 0.08, 'triangle', 0.7);
          break;
        case 'scare':
          [72, 76, 79].forEach((nn, i) => tone(hz(nn), i * 0.05, 0.15, 0.08, 'square'));
          break;
        case 'build':
          for (let i = 0; i < 12; i++) tone(hz(60 + (i % 6) * 2), i * 0.22, 0.12, 0.06, 'triangle');
          break;
        case 'built':
          [60, 64, 67, 72, 67, 72, 76, 84].forEach((nn, i) => tone(hz(nn), i * 0.1, 0.5, 0.1, 'square'));
          noise(0.5, 0.6, 0.12, 8000, 2000, 'highpass');
          break;
        case 'chamber':
          [72, 76, 79, 84, 88, 91].forEach((nn, i) => tone(hz(nn), i * 0.09, 0.7, 0.08, 'triangle'));
          break;
        case 'newfood':
          [79, 84, 88].forEach((nn, i) => tone(hz(nn), i * 0.06, 0.2, 0.06, 'triangle'));
          break;
        case 'sunset':
          [72, 67, 64, 60].forEach((nn, i) => tone(hz(nn), i * 0.14, 0.4, 0.08, 'triangle'));
          break;
        case 'regroup':
          tone(1500, 0, 0.12, 0.08, 'sine', 1.3);
          tone(1500, 0.15, 0.2, 0.08, 'sine', 1.5);
          break;
        case 'buy':
          [76, 79, 84].forEach((nn, i) => tone(hz(nn), i * 0.06, 0.3, 0.09, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.12, 'square', 0.8);
          break;
        case 'click':
          tone(660, 0, 0.05, 0.06, 'triangle');
          break;
      }
    },
  };
}
