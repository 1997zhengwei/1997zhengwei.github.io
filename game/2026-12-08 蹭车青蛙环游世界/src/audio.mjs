// Synthesised sound: boings, plops, splashes, a frog croak, camera shutter and a
// light marimba tune that changes key with the region.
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
      switch (type) {
        case 'jump':
          tone(320, 0, 0.18, 0.18, 'sine', 2.4);
          break;
        case 'land':
          tone(180, 0, 0.12, 0.2, 'sine', 0.6);
          noise(0, 0.06, 0.06, 2000, 400);
          if (data.combo > 1) tone(hz(72 + Math.min(12, data.combo * 2)), 0.05, 0.18, 0.08, 'triangle');
          break;
        case 'hop':
          tone(260, 0, 0.12, 0.1, 'sine', 1.6);
          break;
        case 'croak':
          tone(110, 0, 0.12, 0.2, 'sawtooth', 0.8);
          tone(130, 0.14, 0.16, 0.2, 'sawtooth', 0.7);
          break;
        case 'fly':
          tone(900, 0, 0.06, 0.08, 'square', 0.5);
          tone(1300, 0.05, 0.08, 0.06, 'sine', 1.4);
          break;
        case 'tongue':
          tone(500, 0, 0.1, 0.1, 'sine', 3);
          break;
        case 'short':
          tone(500, 0, 0.5, 0.12, 'sine', 0.3);
          break;
        case 'splash':
          noise(0, 0.7, 0.35, 3000, 300);
          tone(200, 0.05, 0.3, 0.08, 'sine', 0.5);
          break;
        case 'splat':
          noise(0, 0.25, 0.35, 900, 200);
          tone(90, 0, 0.25, 0.2, 'triangle', 0.6);
          break;
        case 'card':
          noise(0, 0.08, 0.3, 8000, 2000);
          [72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.15 + i * 0.09, 0.4, 0.09, 'triangle'));
          break;
        case 'region':
          [67, 71, 74, 79].forEach((n, i) => tone(hz(n), i * 0.12, 0.6, 0.08, 'triangle'));
          break;
        case 'hat':
          [79, 83, 86, 91].forEach((n, i) => tone(hz(n), i * 0.07, 0.3, 0.07));
          break;
        case 'stamp':
          noise(0, 0.06, 0.4, 900, 200);
          tone(160, 0, 0.12, 0.2, 'triangle', 0.7);
          tone(hz(79), 0.12, 0.25, 0.07, 'triangle');
          break;
        case 'perfect':
          [76, 83, 88].forEach((n, i) => tone(hz(n), i * 0.05, 0.25, 0.08, 'triangle'));
          break;
        case 'gold':
          [84, 88, 91, 96].forEach((n, i) => tone(hz(n), i * 0.04, 0.18, 0.06));
          break;
        case 'heron':
          tone(220, 0, 0.35, 0.14, 'sawtooth', 0.6);
          tone(180, 0.3, 0.3, 0.12, 'sawtooth', 0.6);
          break;
        case 'owl':
          tone(392, 0, 0.35, 0.1, 'sine', 0.92);
          tone(330, 0.45, 0.6, 0.1, 'sine', 0.9);
          break;
        case 'windup':
          tone(300, 0, 0.5, 0.08, 'triangle', 1.8);
          break;
        case 'whoosh':
          noise(0, 0.25, 0.3, 3000, 600);
          break;
        case 'slap':
          noise(0, 0.08, 0.5, 4000, 1500);
          tone(600, 0, 0.1, 0.15, 'square', 0.5);
          break;
        case 'gulp':
          tone(260, 0, 0.15, 0.2, 'sine', 0.5);
          tone(160, 0.15, 0.3, 0.2, 'sine', 0.4);
          noise(0.05, 0.2, 0.2, 800, 200);
          break;
        case 'honk':
          tone(370, 0, 0.18, 0.08, 'square');
          tone(440, 0.2, 0.18, 0.08, 'square');
          break;
      }
    },
  };
}
