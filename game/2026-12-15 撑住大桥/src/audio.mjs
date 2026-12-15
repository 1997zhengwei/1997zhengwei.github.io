// 摩天楼救援 — synth sound: a brassy heroic march, rescue jingles, whooshes, crashes, crowd cheers.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    next = 0,
    step = 0,
    playing = false,
    tempo = 0.13,
    tense = 0;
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
        music.gain.value = 0.5;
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
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest || out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  // brass-ish: two detuned saws through a lowpass that opens
  function brass(f, at, len, vol, dest) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(500, t);
    flt.frequency.exponentialRampToValueAtTime(2600, t + 0.06);
    flt.frequency.exponentialRampToValueAtTime(900, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    flt.connect(g);
    g.connect(dest || out);
    for (const d of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.detune.value = d;
      o.connect(flt);
      o.start(t);
      o.stop(t + len + 0.05);
    }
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
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t);
  }
  // heroic march in D: I – IV – I – V, with a brass call every other bar
  const CH = [
    [62, 66, 69],
    [67, 71, 74],
    [62, 66, 69],
    [69, 73, 76],
  ];
  const CALL = [0, -1, -1, 2, 4, -1, 7, -1, 4, -1, -1, -1, 2, -1, 0, -1];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16,
        bar = Math.floor(step / 16) % 4,
        ch = CH[bar];
      if (beat % 4 === 0) {
        tone(hz(ch[0] - 24), at, 0.25, 0.13, 'triangle', 0, music);
        noise(at, 0.1, 0.12, 200, 60, 'lowpass', music);
      }
      if (beat % 4 === 2) tone(hz(ch[0] - 12), at, 0.12, 0.06, 'triangle', 0, music);
      if (beat % 8 === 4) noise(at, 0.12, 0.07, 3500, 1200, 'bandpass', music); // snare
      if (beat % 2 === 1) noise(at, 0.03, 0.02 + tense * 0.02, 9000, 6000, 'highpass', music);
      if (beat % 2 === 0) tone(hz(ch[1]), at, 0.09, 0.025, 'square', 0, music);
      if (bar % 2 === 0 && CALL[beat] >= 0) brass(hz(62 + CALL[beat] + (bar === 2 ? 5 : 0)), at, 0.22, 0.05, music);
      step++;
      next += tempo * (1 - tense * 0.15);
    }
  }
  const fx = {
    pick: (o) => {
      const n = Math.min(10, o.n || 0);
      tone(hz(74 + n * 2), 0, 0.1, 0.08, 'triangle');
      tone(hz(81 + n * 2), 0.05, 0.12, 0.05, 'sine');
    },
    save: (o) => {
      const k = Math.min(8, o.k || 0);
      [0, 4, 7, 12].forEach((s, i) => brass(hz(67 + s + k), i * 0.07, 0.22, 0.06));
    },
    jingle: () => [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => brass(hz(62 + s), i * 0.1, 0.3, 0.08)),
    throw: () => {
      noise(0, 0.25, 0.18, 800, 3000, 'bandpass');
    },
    bounce: () => tone(180, 0, 0.3, 0.14, 'sine', 2.6),
    jump: () => tone(300, 0, 0.18, 0.08, 'sine', 2),
    climb: () => noise(0, 0.05, 0.05, 2500, 900),
    hit: () => {
      noise(0, 0.35, 0.4, 2400, 120);
      tone(140, 0, 0.3, 0.18, 'square', 0.35);
    },
    caught: () => {
      noise(0, 0.6, 0.35, 1500, 100);
      tone(hz(76), 0, 0.9, 0.09, 'sawtooth', 0.4);
    },
    crash: () => noise(0, 0.3, 0.25, 1800, 150),
    glass: () => {
      noise(0, 0.3, 0.2, 9000, 4000, 'highpass');
      for (let i = 0; i < 5; i++) tone(hz(96 + Math.random() * 10), i * 0.03, 0.08, 0.03, 'triangle');
    },
    smash: () => {
      noise(0, 0.45, 0.45, 2200, 100);
      tone(90, 0, 0.35, 0.22, 'square', 0.4);
    },
    punch: () => noise(0, 0.07, 0.2, 1400, 300),
    power: () => {
      noise(0, 0.6, 0.3, 300, 5000, 'bandpass');
      [0, 7, 12].forEach((s, i) => brass(hz(62 + s), i * 0.08, 0.4, 0.07));
    },
    pound: () => {
      noise(0, 0.8, 0.55, 900, 60);
      tone(70, 0, 0.6, 0.3, 'sine', 0.5);
    },
    ignite: () => noise(0, 0.6, 0.18, 300, 1200, 'lowpass'),
    warn: () => [0, 0.18, 0.36].forEach((t) => tone(hz(70), t, 0.12, 0.06, 'square')),
    collapse: () => {
      noise(0, 1.4, 0.45, 500, 50);
      tone(55, 0, 1.2, 0.25, 'sine', 0.6);
    },
    land: () => {
      noise(0, 0.7, 0.5, 700, 60);
      tone(80, 0, 0.5, 0.3, 'sine', 0.5);
    },
    cheer: () => {
      for (let i = 0; i < 6; i++) noise(i * 0.05, 0.5, 0.06, 1800 + Math.random() * 1200, 900, 'bandpass');
    },
    gasp: () => noise(0, 0.5, 0.08, 1200, 2400, 'bandpass'),
    catch: () => [0, 5, 9].forEach((s, i) => tone(hz(79 + s), i * 0.06, 0.18, 0.08, 'triangle')),
    help: () => [0, 3].forEach((s, i) => tone(hz(84 + s), i * 0.12, 0.12, 0.05, 'square')),
    tap: () => tone(hz(79), 0, 0.06, 0.06, 'triangle'),
    coin: () => [0, 7].forEach((s, i) => tone(hz(88 + s), i * 0.06, 0.1, 0.06, 'square')),
    star: (o) => brass(hz(67 + (o.k || 0) * 5), 0, 0.35, 0.09),
    gas: () => noise(0, 0.6, 0.2, 400, 2400, 'bandpass'),
    elev: () => [0, 0.2, 0.4].forEach((t) => tone(hz(88), t, 0.1, 0.05, 'triangle')),
    honk: (o) => {
      const f = o.f || 330;
      tone(f, 0, 0.16, 0.07, 'square');
      tone(f * 1.26, 0, 0.16, 0.05, 'square');
      if (o.two) {
        tone(f, 0.22, 0.2, 0.07, 'square');
        tone(f * 1.26, 0.22, 0.2, 0.05, 'square');
      }
    },
    creak: (o) => {
      const k = o.k || 0.5;
      tone(70 + Math.random() * 30, 0, 0.35, 0.05 + k * 0.06, 'sawtooth', 0.7);
      noise(0, 0.25, 0.04 + k * 0.05, 400, 120);
    },
    groan: () => {
      tone(140, 0, 0.5, 0.12, 'sawtooth', 0.5);
      noise(0, 0.6, 0.3, 600, 80);
    },
    splash: () => {
      noise(0, 0.9, 0.35, 2600, 200);
      noise(0.05, 0.5, 0.2, 800, 3000, 'bandpass');
    },
    hmm: (o) => {
      // a low strained "mmmh—": two detuned saws, lowpassed, with a shaky vibrato
      if (!ctx || muted) return;
      const k = o.k || 0.5,
        t = ctx.currentTime;
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 380 + k * 200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06 + k * 0.06, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      flt.connect(g);
      g.connect(out);
      const lfo = ctx.createOscillator(),
        lg = ctx.createGain();
      lfo.frequency.value = 7 + k * 6;
      lg.gain.value = 3 + k * 5;
      lfo.connect(lg);
      for (const d of [-8, 8]) {
        const os = ctx.createOscillator();
        os.type = 'sawtooth';
        os.frequency.setValueAtTime(105 - k * 15, t);
        os.frequency.linearRampToValueAtTime(95 - k * 10, t + 0.7);
        os.detune.value = d;
        lg.connect(os.frequency);
        os.connect(flt);
        os.start(t);
        os.stop(t + 0.8);
      }
      lfo.start(t);
      lfo.stop(t + 0.8);
    },
    thud: (o) => {
      tone(70 - (o.w || 1) * 6, 0, 0.25, 0.12 + (o.w || 1) * 0.03, 'sine', 0.6);
      noise(0, 0.15, 0.08, 500, 120);
    },
    whoosh: () => noise(0, 0.45, 0.22, 400, 3200, 'bandpass'),
    screech: () => {
      tone(hz(96), 0, 0.4, 0.04, 'sawtooth', 0.85);
      noise(0, 0.4, 0.1, 5000, 3000, 'bandpass');
    },
    snap: () => {
      noise(0, 0.9, 0.5, 900, 60);
      tone(60, 0, 0.7, 0.3, 'sine', 0.5);
      [0, 4, 7, 12, 16].forEach((s, i) => brass(hz(62 + s), 0.25 + i * 0.09, 0.35, 0.08));
    },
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
    setTense(t) {
      tense = t;
    },
    setMute(m) {
      muted = m;
      if (out) out.gain.value = m ? 0 : 0.75;
    },
  };
}
