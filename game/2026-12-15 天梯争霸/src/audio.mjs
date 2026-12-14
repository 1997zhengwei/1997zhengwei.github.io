// Synth sound: bouncy race BGM, pickup ticks that rise with the stack, step clicks,
// dash whoosh, scatter crash, falling "wah", boing, fanfare.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    next = 0,
    step = 0,
    playing = false,
    tempo = 0.14;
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
  function tone(f, at, len, vol, type = 'sine', glide = 0, dest) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * glide), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest || out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  function noise(at, len, vol, f0 = 1200, f1 = 300, type = 'lowpass', dest) {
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
    f.frequency.exponentialRampToValueAtTime(f1, t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t);
  }
  // C major-ish bouncy loop: I – vi – IV – V
  const CH = [
    [60, 64, 67],
    [57, 60, 64],
    [53, 57, 60],
    [55, 59, 62],
  ];
  const MEL = [0, 2, 1, 2, 0, 1, 2, 1, 2, 1, 0, 2, 1, 0, 2, 1];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16,
        bar = Math.floor(step / 16) % 4,
        ch = CH[bar];
      if (beat % 4 === 0) {
        tone(hz(ch[0] - 24), at, 0.22, 0.12, 'triangle', 0, music);
        noise(at, 0.08, 0.09, 180, 60, 'lowpass', music); // kick-ish thump
      }
      if (beat % 4 === 2) tone(hz(ch[0] - 12), at, 0.12, 0.06, 'triangle', 0, music);
      if (beat % 8 === 4) noise(at, 0.09, 0.05, 4000, 1500, 'bandpass', music); // clap
      if (beat % 2 === 1) noise(at, 0.03, 0.02, 9000, 6000, 'highpass', music); // hat
      if ([0, 3, 6, 8, 10, 12, 14].includes(beat)) {
        const n = ch[MEL[beat]] + 12;
        tone(hz(n), at, 0.16, 0.045, 'square', 0, music);
        tone(hz(n) * 2, at, 0.06, 0.012, 'sine', 0, music);
      }
      step++;
      next += tempo;
    }
  }
  const fx = {
    get: (o) => {
      const n = Math.min(40, o.n || 0);
      tone(hz(72 + n * 0.6), 0, 0.09, 0.07, 'triangle');
      tone(hz(84 + n * 0.6), 0.03, 0.07, 0.04, 'sine');
    },
    paint: (o) => tone(hz(55 + (o.k || 0) * 2), 0, 0.08, 0.08, 'square', 0.7),
    step: () => noise(0, 0.03, 0.05, 2500, 900),
    steal: () => {
      tone(hz(76), 0, 0.08, 0.06, 'square');
      tone(hz(81), 0.06, 0.1, 0.06, 'square');
    },
    dash: () => {
      noise(0, 0.28, 0.22, 600, 3800, 'bandpass');
      tone(220, 0, 0.2, 0.05, 'sawtooth', 2.2);
    },
    bump: () => {
      noise(0, 0.35, 0.45, 2600, 120);
      tone(140, 0, 0.3, 0.2, 'square', 0.35);
      for (let i = 0; i < 6; i++) tone(hz(84 + Math.random() * 14), 0.04 + i * 0.035, 0.07, 0.05, 'triangle');
    },
    fall: () => {
      tone(hz(76), 0, 0.9, 0.09, 'sawtooth', 0.4);
      tone(hz(79), 0.02, 0.9, 0.05, 'triangle', 0.4);
    },
    land: () => tone(160, 0, 0.35, 0.16, 'sine', 3),
    bounce: () => {
      tone(300, 0, 0.25, 0.12, 'sine', 0.4);
      tone(hz(55), 0.05, 0.2, 0.06, 'square', 0.8);
    },
    floor: () => [0, 4, 7, 12].forEach((s, i) => tone(hz(72 + s), i * 0.06, 0.2, 0.07, 'triangle')),
    ready: () => tone(hz(81), 0, 0.15, 0.08, 'sine'),
    go: () => tone(hz(84), 0, 0.4, 0.1, 'square'),
    count: () => tone(hz(72), 0, 0.12, 0.08, 'square'),
    win: () => [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone(hz(67 + s), i * 0.11, 0.32, 0.09, i % 2 ? 'triangle' : 'square')),
    lose: () => [7, 4, 0, -5].forEach((s, i) => tone(hz(67 + s), i * 0.16, 0.3, 0.07, 'triangle')),
    tap: () => tone(hz(79), 0, 0.06, 0.06, 'triangle'),
  };
  return {
    unlock,
    tick,
    fx(name, o = {}) {
      if (!ctx || muted) return;
      fx[name]?.(o);
    },
    play(on) {
      playing = on;
      if (on && ctx) next = ctx.currentTime + 0.05;
    },
    setTempo(t) {
      tempo = t;
    },
    setMute(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : 0.75;
    },
  };
}
