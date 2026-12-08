// Synthesised sound: gloops, drips, sizzles, a pipe whoosh, a meow, waves and a light
// pitter-patter marimba loop that brightens when the sun comes out.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    next = 0,
    step = 0,
    playing = false,
    root = 60;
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
  function tone(f, at, len, vol, type = 'sine', glide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * glide), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  function noise(at, len, vol, f0 = 1200, f1 = 300) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const n = Math.floor(ctx.sampleRate * len),
      b = ctx.createBuffer(1, n, ctx.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(t);
  }
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
  let sunny = 0;
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      if (beat % 8 === 0) tone(hz(root - 24), at, 0.5, 0.08, 'triangle');
      if (beat % 8 === 4) tone(hz(root - 17), at, 0.35, 0.05, 'triangle');
      if ([0, 3, 6, 8, 10, 13].includes(beat)) {
        const n = root + SCALE[(step * 5 + Math.floor(step / 16) * 3) % SCALE.length];
        tone(hz(n), at, 0.22, 0.045);
        tone(hz(n) * 4, at, 0.07, 0.01 + sunny * 0.006);
      }
      // rain: soft random ticks
      if (sunny < 0.5 && Math.random() < 0.7) noise(at + Math.random() * 0.15, 0.02, 0.025, 7000, 4000);
      if (sunny >= 0.5 && (beat === 4 || beat === 12)) noise(at, 0.05, 0.03, 6000, 3000);
      step++;
      next += 0.17;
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
    weather(w) {
      sunny = 1 - w;
      root = w > 0.5 ? 57 : 60;
    },
    fx(type, data = {}) {
      if (!ctx || muted) return;
      const k = data.size ? Math.pow(0.86, data.size) : 1; // bigger water, lower sounds
      switch (type) {
        case 'gulp': {
          const n = Math.min(24, data.combo || 0);
          tone(hz(67 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36][n % 16] * 0.5 + Math.floor(n / 16) * 12), 0, 0.09, 0.07, 'sine', 1.5);
          tone(380 + n * 18, 0, 0.07, 0.05, 'sine', 0.6);
          break;
        }
        case 'pour': {
          const m = data.mult || 1;
          noise(0, 1.1, 0.35, 2200, 250);
          tone(110, 0, 0.8, 0.22, 'sine', 0.5);
          const notes = m >= 2 ? [60, 64, 67, 72, 76, 79, 84, 88] : m >= 1.5 ? [60, 64, 67, 72, 76] : m > 1 ? [60, 64, 67, 72] : [60, 67];
          notes.forEach((n, i) => tone(hz(n), 0.25 + i * 0.07, 0.45, 0.09, 'triangle'));
          if (m >= 2) noise(0.8, 0.6, 0.12, 7000, 2000);
          break;
        }
        case 'buy':
          [72, 79, 84].forEach((n, i) => tone(hz(n), i * 0.05, 0.18, 0.08, 'square'));
          break;
        case 'tick':
          tone(880, 0, 0.06, 0.08, 'square', 0.9);
          break;
        case 'gloop':
          tone(520 * k, 0, 0.14, 0.18, 'sine', 0.45);
          tone(900 * k, 0.05, 0.1, 0.08, 'sine', 1.8);
          noise(0, 0.08, 0.08, 2500, 600);
          break;
        case 'drip':
          tone(1300 + Math.random() * 400, 0, 0.06, 0.07, 'sine', 0.55);
          break;
        case 'plip':
          tone(900 + Math.random() * 500, 0, 0.05, 0.05, 'sine', 1.6);
          break;
        case 'slurp':
          tone(300 * k + Math.random() * 80, 0, 0.12, 0.08, 'sine', 1.8);
          break;
        case 'sizzle':
          noise(0, 0.18, 0.12, 8000, 4000);
          break;
        case 'soak':
          noise(0, 0.35, 0.3, 1200, 200);
          tone(260, 0, 0.3, 0.12, 'triangle', 0.5);
          break;
        case 'pipe':
          for (let i = 0; i < 6; i++) tone(700 - i * 80, i * 0.12, 0.14, 0.08, 'sine', 0.6);
          noise(0, 0.9, 0.12, 2000, 300);
          break;
        case 'splash':
          noise(0, 0.5, 0.28, 3000, 300);
          tone(200, 0.05, 0.25, 0.08, 'sine', 0.5);
          break;
        case 'drain':
          tone(500, 0, 0.8, 0.12, 'sine', 0.3);
          noise(0, 0.7, 0.15, 1500, 200);
          break;
        case 'hop':
          tone(380 * k, 0, 0.12, 0.12, 'sine', 1.8);
          break;
        case 'land':
          tone(180 * k, 0, 0.12, 0.16, 'sine', 0.6);
          noise(0, 0.08, 0.1, 2000, 400);
          break;
        case 'form':
          [60, 64, 67, 72, 76, 79].forEach((n, i) => tone(hz(n + (data.i || 0) * 2), i * 0.07, 0.35, 0.09, 'triangle'));
          tone(110, 0, 0.5, 0.18, 'sine', 0.5);
          break;
        case 'pick':
          [79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.06, 0.2, 0.07, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.1, 'square', 0.8);
          tone(200, 0.14, 0.16, 0.1, 'square', 0.8);
          break;
        case 'knock':
          tone(700, 0, 0.06, 0.1, 'square', 0.6);
          noise(0, 0.06, 0.15, 3000, 800);
          break;
        case 'cone':
          tone(300, 0, 0.18, 0.14, 'triangle', 0.6);
          tone(220, 0.15, 0.18, 0.12, 'triangle', 0.6);
          break;
        case 'meow':
          tone(700, 0, 0.35, 0.08, 'sawtooth', 1.25);
          tone(880, 0.12, 0.25, 0.05, 'sine', 0.7);
          break;
        case 'lap':
          noise(0, 0.07, 0.15, 2500, 1200);
          break;
        case 'hiss':
          noise(0, 0.4, 0.2, 6000, 2500);
          tone(900, 0, 0.3, 0.05, 'sawtooth', 0.7);
          break;
        case 'wave':
          noise(0, 1.4, 0.4, 2500, 200);
          tone(90, 0, 1, 0.25, 'sine', 0.5);
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.3 + i * 0.1, 0.6, 0.09, 'triangle'));
          break;
        case 'cloud':
          [72, 76, 79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.14, 0.8, 0.05, 'sine'));
          break;
        case 'stamp':
          noise(0, 0.06, 0.4, 900, 200);
          tone(160, 0, 0.12, 0.2, 'triangle', 0.7);
          tone(hz(79), 0.12, 0.25, 0.07, 'triangle');
          break;
        case 'card':
          noise(0, 0.08, 0.3, 8000, 2000);
          [72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.15 + i * 0.09, 0.4, 0.09, 'triangle'));
          break;
      }
    },
  };
}
