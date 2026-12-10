// 小火车铺到天边 — all sounds are synthesised: chuffs in time with the wheels, a two-note
// whistle, the bell, rail clacks, a ratchet as rails snap down, coin jingles, a comic crash,
// moos, and a marching tune that gains an instrument for every few grown towns.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    next = 0,
    step = 0,
    playing = false,
    layers = 1,
    noiseBuf = null;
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
        const n = ctx.sampleRate;
        noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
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
      lg.gain.value = f * 0.02;
      l.connect(lg);
      lg.connect(o.frequency);
      l.start(t);
      l.stop(t + len + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest || out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  function noise(at, len, vol, f0 = 1200, f1 = 300, type = 'lowpass', dest = null, q = 0.7) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + len + 0.05);
  }
  // a bright marching tune in C; each layer joins as the land fills with towns
  const MEL = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 9, 7];
  const CH = [0, 0, 5, 5, 7, 7, 0, 0];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const root = 48 + CH[Math.floor(step / 16) % 8];
      if (beat % 4 === 0) tone(hz(root - 12 + (beat % 8 ? 7 : 0)), at, 0.22, 0.11, 'triangle', 0.9, 0, music);
      if (beat % 4 === 2) noise(at, 0.05, 0.035, 6000, 2500, 'highpass', music);
      if (layers >= 2 && beat % 2 === 0) {
        const n = root + 24 + MEL[(beat + Math.floor(step / 16) * 3) % 16] - (CH[Math.floor(step / 16) % 8] > 4 ? 0 : 0);
        tone(hz(n), at, 0.16, 0.03, 'square', 0, 0, music);
      }
      if (layers >= 3 && beat % 4 === 1) [0, 4, 7].forEach((iv) => tone(hz(root + 12 + iv), at, 0.12, 0.016, 'triangle', 0, 0, music));
      if (layers >= 4 && (beat === 0 || beat === 6 || beat === 10)) tone(hz(root + 36 + MEL[beat]), at, 0.3, 0.022, 'sine', 0, 6, music);
      if (layers >= 5 && beat % 8 === 4) noise(at, 0.18, 0.03, 9000, 5000, 'highpass', music);
      step++;
      next += 0.16;
    }
  }
  let lastChuff = 0;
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
    get ctx() {
      return ctx;
    },
    // one chuff per wheel turn; quieter when far away
    chuff(v, near = 1) {
      if (!ctx || muted || near < 0.05) return;
      const now = ctx.currentTime;
      if (now - lastChuff < 0.06) return;
      lastChuff = now;
      noise(0, 0.16, 0.09 * near, 1800, 300, 'bandpass', null, 1.2);
    },
    clack(near = 1) {
      if (!ctx || muted || near < 0.05) return;
      tone(1900, 0, 0.03, 0.03 * near, 'square', 0.5);
      tone(1500, 0.07, 0.03, 0.025 * near, 'square', 0.5);
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'ratchet':
          tone(900 + Math.random() * 120, 0, 0.035, 0.05, 'square', 0.4);
          noise(0, 0.03, 0.05, 5000, 2000, 'highpass');
          break;
        case 'snap':
          tone(hz(76), 0, 0.08, 0.08, 'triangle');
          tone(hz(83), 0.06, 0.14, 0.08, 'triangle');
          break;
        case 'whistle': {
          // a cheerful two-note steam whistle
          const v = d.v || 0.07;
          tone(hz(77), 0, 0.5, v, 'sine', 0, 7);
          tone(hz(81), 0, 0.5, v * 0.8, 'sine', 0, 7);
          tone(hz(84), 0.42, 0.42, v * 0.7, 'sine', 0, 7);
          noise(0, 0.8, 0.05, 3000, 2000, 'bandpass', null, 2);
          break;
        }
        case 'bell':
          [0, 0.22].forEach((a) => {
            tone(hz(96), a, 0.5, 0.06, 'triangle');
            tone(hz(103), a, 0.35, 0.03, 'sine');
          });
          break;
        case 'coin': {
          const n = Math.min(8, 2 + (d.n || 1));
          for (let i = 0; i < n; i++) tone(hz(84 + [0, 4, 7, 12, 16, 19, 24, 28][i]), i * 0.05, 0.18, 0.06, 'square');
          break;
        }
        case 'cheer':
          for (let i = 0; i < 6; i++) tone(hz(86 + Math.random() * 10), i * 0.04 + Math.random() * 0.05, 0.12, 0.025, 'triangle', 1.3);
          break;
        case 'lap':
          [72, 76, 79, 84, 88].forEach((n, i) => tone(hz(n), i * 0.08, 0.35, 0.08, 'square'));
          break;
        case 'board':
          tone(hz(79 + (d.k || 0) % 5), 0, 0.06, 0.04, 'triangle', 1.4);
          break;
        case 'derail':
          noise(0, 0.5, 0.35, 1400, 200);
          tone(160, 0, 0.35, 0.2, 'sawtooth', 0.4);
          tone(hz(84), 0.1, 0.8, 0.07, 'sine', 0.35); // slide whistle down
          [0.35, 0.55, 0.7].forEach((a, i) => tone(hz(60 - i * 5), a, 0.12, 0.12, 'triangle', 1.5)); // boing boing
          noise(0.6, 0.3, 0.12, 800, 200);
          break;
        case 'rerail':
          tone(hz(67), 0, 0.12, 0.08, 'triangle', 1.3);
          tone(hz(74), 0.1, 0.18, 0.08, 'triangle', 1.2);
          break;
        case 'moo':
          tone(140, 0, 0.7, 0.12, 'sawtooth', 0.75, 5);
          tone(210, 0, 0.7, 0.04, 'sine', 0.75);
          break;
        case 'shoo':
          tone(hz(88), 0, 0.08, 0.06, 'square', 1.5);
          tone(hz(91), 0.08, 0.1, 0.06, 'square', 1.5);
          break;
        case 'rock':
          noise(0, 0.25, 0.25, 900, 150);
          tone(90, 0, 0.2, 0.15, 'sine', 0.6);
          break;
        case 'rockfall':
          for (let i = 0; i < 6; i++) noise(i * 0.09, 0.25, 0.18, 700, 120);
          break;
        case 'stage':
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.07, 0.6, 0.08, 'square'));
          tone(hz(48), 0, 1.0, 0.12, 'triangle');
          break;
        case 'boom':
          noise(0, 0.6, 0.12, 700, 80);
          noise(0.05, 0.5, 0.05, 6000, 3000, 'highpass');
          break;
        case 'buy':
          [76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.06, 0.3, 0.09, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.14, 0.1, 'square', 0.8);
          break;
        case 'click':
          tone(700, 0, 0.04, 0.05, 'triangle');
          break;
        case 'dry':
          tone(hz(64), 0, 0.2, 0.07, 'triangle', 0.7);
          tone(hz(60), 0.2, 0.3, 0.07, 'triangle', 0.7);
          break;
        case 'refill':
          noise(0, 0.5, 0.1, 2500, 1200, 'bandpass', null, 3);
          break;
        case 'erase':
          tone(hz(72), 0, 0.12, 0.07, 'triangle', 0.6);
          noise(0, 0.15, 0.08, 3000, 800);
          break;
      }
    },
  };
}
