// Synthesised sound: crunchy bites, shell clinks, waves, a gull, and a lazy
// ukulele-ish beach loop.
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
  const ROOTS = [60, 62, 57, 64, 55, 67];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      // bass on 1 and 9, marimba melody on a loose pattern
      if (beat % 8 === 0) tone(hz(root - 24), at, 0.5, 0.09, 'triangle');
      if ([0, 3, 6, 8, 10, 13].includes(beat)) {
        const n = root + SCALE[(step * 5 + Math.floor(step / 16) * 3) % SCALE.length];
        tone(hz(n), at, 0.22, 0.05);
        tone(hz(n) * 4, at, 0.08, 0.012);
      }
      if (beat === 4 || beat === 12) noise(at, 0.05, 0.03, 6000, 3000);
      step++;
      next += 0.18;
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
    region(i) {
      root = ROOTS[i] || 60;
    },
    fx(type, data = {}) {
      if (!ctx || muted) return;
      const k = data.size ? Math.pow(0.82, data.size - 1) : 1; // bigger crab, lower sounds
      switch (type) {
        case 'bite':
          noise(0, 0.05, 0.22, 5000 * k, 1500 * k);
          tone(700 * k + Math.random() * 200, 0, 0.05, 0.06, 'square', 0.6);
          break;
        case 'gulp':
          tone(420 * k, 0, 0.12, 0.16, 'sine', 0.5);
          noise(0.03, 0.12, 0.12, 1500, 300);
          break;
        case 'newFood':
          [79, 84, 88].forEach((n, i) => tone(hz(n), 0.06 + i * 0.06, 0.2, 0.06, 'triangle'));
          break;
        case 'grow':
          [60, 64, 67, 72, 76].forEach((n, i) => tone(hz(n + (data.L || 1)), i * 0.07, 0.35, 0.09, 'triangle'));
          tone(120, 0, 0.4, 0.18, 'sine', 0.5);
          break;
        case 'pop':
          tone(500 * k, 0, 0.12, 0.18, 'sine', 2.4);
          noise(0, 0.08, 0.15, 3000, 800);
          break;
        case 'wear':
          tone(200 * k, 0, 0.1, 0.2, 'triangle', 0.6);
          noise(0, 0.06, 0.25, 1500, 300);
          [72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.12 + i * 0.07, 0.3, 0.08, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.12, 'square', 0.8);
          tone(200, 0.14, 0.16, 0.12, 'square', 0.8);
          break;
        case 'tuck':
          tone(260 * k, 0, 0.08, 0.12, 'sine', 0.5);
          break;
        case 'step':
          noise(0, 0.03, 0.05 * k, 6000 * k, 2500 * k);
          break;
        case 'splash':
          noise(0, 0.5, 0.25, 3000, 300);
          tone(200, 0.05, 0.25, 0.06, 'sine', 0.5);
          break;
        case 'land':
          tone(150 * k, 0, 0.12, 0.18, 'sine', 0.6);
          noise(0, 0.06, 0.08, 2000, 400);
          break;
        case 'gull':
          tone(1100, 0, 0.16, 0.07, 'sawtooth', 0.75);
          tone(1250, 0.2, 0.14, 0.06, 'sawtooth', 0.7);
          tone(1050, 0.38, 0.22, 0.06, 'sawtooth', 0.65);
          break;
        case 'windup':
          tone(300, 0, 0.6, 0.08, 'triangle', 1.9);
          break;
        case 'dive':
          noise(0, 0.3, 0.32, 4000, 700);
          break;
        case 'block':
          tone(140, 0, 0.18, 0.3, 'triangle', 0.6);
          tone(900, 0, 0.08, 0.12, 'square', 0.5);
          noise(0, 0.08, 0.3, 2500, 600);
          break;
        case 'crack':
          noise(0, 0.25, 0.4, 5000, 600);
          tone(300, 0, 0.3, 0.12, 'sawtooth', 0.4);
          break;
        case 'caught':
          tone(500, 0, 0.5, 0.12, 'sine', 0.4);
          tone(1100, 0.05, 0.2, 0.06, 'sawtooth', 0.7);
          break;
        case 'kid':
          [76, 79, 83, 79, 84].forEach((n, i) => tone(hz(n), i * 0.07, 0.09, 0.07, 'square'));
          break;
        case 'grab':
          noise(0, 0.22, 0.3, 2500, 500);
          tone(220, 0.05, 0.15, 0.1, 'triangle', 0.6);
          break;
        case 'chain':
          tone(hz(72 + Math.min(14, (data.n || 1) * 2)), 0, 0.18, 0.09, 'triangle');
          tone(hz(79 + Math.min(14, (data.n || 1) * 2)), 0.06, 0.18, 0.06, 'sine');
          break;
        case 'chainEnd':
          [72, 76, 79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.06, 0.3, 0.08, 'triangle'));
          break;
        case 'shield':
          tone(300, 0, 0.25, 0.16, 'sine', 2.2);
          noise(0, 0.1, 0.2, 3000, 800);
          break;
        case 'crown':
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.11, 0.6, 0.1, 'triangle'));
          [72, 76, 79].forEach((n) => tone(hz(n), 0.9, 1.4, 0.06, 'sine'));
          noise(0.9, 0.6, 0.15, 6000, 1500);
          break;
        case 'gasp':
          tone(700, 0, 0.3, 0.1, 'sine', 1.8);
          noise(0.1, 0.5, 0.25, 2500, 400);
          break;
        case 'bubble':
          tone(500 + Math.random() * 300, 0, 0.08, 0.05, 'sine', 1.6);
          break;
        case 'tick':
          tone(880, 0, 0.08, 0.1, 'square', 0.9);
          break;
        case 'shutter':
          noise(0, 0.05, 0.5, 8000, 2500);
          noise(0.09, 0.06, 0.35, 6000, 1500);
          tone(1200, 0, 0.04, 0.06, 'square');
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
