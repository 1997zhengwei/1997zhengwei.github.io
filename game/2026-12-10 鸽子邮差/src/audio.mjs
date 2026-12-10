// 鸽子邮差 — synthesised sound: a breezy accordion + glockenspiel waltz that adds layers as the
// town comes alive, wind that rises with speed, flaps, coos, letter rustles, delivery chimes that
// climb with the chain, a cat hiss, a crow caw, bonks and splashes.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    music = null,
    windG = null,
    windF = null,
    next = 0,
    step = 0,
    playing = false,
    layers = 0;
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
        // wind: looped noise through a band-pass, louder and brighter when fast
        const n = ctx.sampleRate * 2,
          b = ctx.createBuffer(1, n, ctx.sampleRate),
          d = b.getChannelData(0);
        let last = 0;
        for (let i = 0; i < n; i++) {
          last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
          d[i] = last * 6;
        }
        const src = ctx.createBufferSource();
        src.buffer = b;
        src.loop = true;
        windF = ctx.createBiquadFilter();
        windF.type = 'bandpass';
        windF.frequency.value = 500;
        windF.Q.value = 0.7;
        windG = ctx.createGain();
        windG.gain.value = 0;
        src.connect(windF);
        windF.connect(windG);
        windG.connect(out);
        src.start();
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
      lg.gain.value = f * 0.012;
      l.connect(lg);
      lg.connect(o.frequency);
      l.start(t);
      l.stop(t + len + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g);
    g.connect(dest || out);
    o.start(t);
    o.stop(t + len + 0.05);
  }
  // accordion: two detuned reeds through a soft low-pass, with bellows vibrato
  function reed(f, at, len, vol) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.05);
    g.gain.setValueAtTime(vol, t + len * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    lp.connect(g);
    g.connect(music);
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      const l = ctx.createOscillator(),
        lg = ctx.createGain();
      l.frequency.value = 5.2;
      lg.gain.value = 5;
      l.connect(lg);
      lg.connect(o.detune);
      o.connect(lp);
      o.start(t);
      l.start(t);
      o.stop(t + len + 0.05);
      l.stop(t + len + 0.05);
    }
  }
  // glockenspiel: a bright sine with a faint inharmonic partial
  function glock(n, at, vol = 0.05) {
    tone(hz(n), at, 0.9, vol, 'sine', 0, 0, music);
    tone(hz(n) * 2.76, at, 0.25, vol * 0.3, 'sine', 0, 0, music);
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
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + len);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(dest || out);
    src.start(t);
  }
  // a waltz in C: C F G C / Am F G C, six eighths a bar
  const BARS = [
    [48, [60, 64, 67]],
    [53, [60, 65, 69]],
    [55, [59, 62, 67]],
    [48, [60, 64, 67]],
    [45, [60, 64, 69]],
    [53, [60, 65, 69]],
    [55, [59, 62, 65]],
    [48, [60, 64, 67]],
  ];
  const MEL = [76, -1, 79, 76, 74, -1, 72, -1, 74, 76, 77, -1, 79, -1, 77, 74, 71, -1, 72, -1, -1, 76, -1, -1, 72, -1, 76, 81, 79, -1, 77, -1, 76, 74, 72, -1, 74, -1, 71, 74, 79, -1, 76, 74, 72, -1, -1, -1];
  const CTR = [67, -1, -1, 69, -1, -1, 69, -1, -1, 72, -1, -1, 67, -1, -1, 71, -1, -1, 64, -1, -1, 67, -1, -1];
  const E = 0.2;
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.3) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const bar = Math.floor(step / 6) % BARS.length,
        e8 = step % 6;
      const [root, ch] = BARS[bar];
      // oom-pah-pah: bass on one, accordion chords on two and three
      if (e8 === 0) tone(hz(root - 12), at, 0.5, 0.1, 'triangle', 0.98);
      if (e8 === 2 || e8 === 4) ch.forEach((n) => reed(hz(n), at, 0.3, 0.012));
      if (layers >= 1) {
        const m = MEL[step % MEL.length];
        if (m > 0) glock(m + 12, at, 0.045);
      }
      if (layers >= 2) {
        const c = CTR[Math.floor(step / 2) % CTR.length];
        if (c > 0 && step % 2 === 0) reed(hz(c), at, 0.9, 0.014);
      }
      if (layers >= 3) noise(at, 0.05, e8 % 2 ? 0.02 : 0.035, 9000, 5000, 'highpass', music);
      if (layers >= 4 && e8 === 3) glock(ch[(step >> 3) % 3] + 24, at, 0.025);
      if (layers >= 5 && e8 === 5) tone(hz(ch[1] + 12), at, 0.12, 0.03, 'triangle', 1, 0, music);
      step++;
      next += E;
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
    wind(k, lane = 0) {
      if (!ctx || !windG) return;
      const t = ctx.currentTime;
      windG.gain.setTargetAtTime(muted ? 0 : 0.012 + k * 0.11 + lane * 0.05, t, 0.15);
      windF.frequency.setTargetAtTime(380 + k * 1400 + lane * 500, t, 0.2);
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'flap':
          noise(0, 0.09, 0.18, 1400, 300);
          noise(0.11, 0.08, 0.12, 1200, 300);
          break;
        case 'takeoff':
          for (let i = 0; i < 4; i++) noise(i * 0.08, 0.07, 0.2 - i * 0.03, 1500, 300);
          this.fx('coo');
          break;
        case 'coo':
          tone(330, 0, 0.18, 0.07, 'sine', 0.8, 9);
          tone(300, 0.2, 0.3, 0.07, 'sine', 0.75, 9);
          break;
        case 'perch':
          noise(0, 0.12, 0.15, 900, 200);
          tone(280, 0.12, 0.25, 0.06, 'sine', 0.8, 8);
          break;
        case 'load':
          noise(0, 0.07, 0.1, 6000, 2500, 'highpass');
          tone(hz(79 + Math.min(12, d.n || 0)), 0.02, 0.08, 0.04, 'triangle');
          break;
        case 'full':
          [72, 76, 79].forEach((n, i) => tone(hz(n), i * 0.06, 0.2, 0.06, 'triangle'));
          break;
        case 'deliver': {
          const c = Math.min(9, d.chain || 1);
          const base = 72 + [0, 2, 4, 5, 7, 9, 11, 12, 14][c - 1];
          tone(hz(base), 0, 0.5, 0.09, 'sine');
          tone(hz(base + 7), 0.07, 0.5, 0.07, 'sine');
          tone(hz(base) * 2.76, 0, 0.2, 0.025, 'sine');
          noise(0, 0.12, 0.08, 7000, 3000, 'highpass');
          if (c >= 3) tone(hz(base + 12), 0.14, 0.6, 0.05, 'triangle');
          break;
        }
        case 'alive':
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => {
            tone(hz(n), i * 0.09, 0.7, 0.08, 'triangle');
            glock(n + 12, i * 0.09 + 0.02, 0.04);
          });
          noise(0.6, 0.8, 0.08, 9000, 3000, 'highpass');
          break;
        case 'unlock':
          [55, 60, 64, 67, 72, 79, 84].forEach((n, i) => reed(hz(n), i * 0.12, 0.6, 0.03));
          [84, 88, 91, 96].forEach((n, i) => glock(n, 0.9 + i * 0.08, 0.05));
          break;
        case 'hit':
          noise(0, 0.25, 0.3, 2500, 400);
          tone(520, 0, 0.18, 0.09, 'square', 0.5);
          noise(0.1, 0.4, 0.08, 7000, 3000, 'highpass');
          break;
        case 'bonk':
          tone(180, 0, 0.16, 0.16, 'sine', 0.6);
          noise(0, 0.08, 0.15, 900, 200);
          break;
        case 'hiss':
          noise(0, 0.5, 0.16, 6000, 3500, 'highpass');
          break;
        case 'meow':
          tone(700, 0, 0.12, 0.06, 'triangle', 1.3, 6);
          tone(900, 0.12, 0.25, 0.06, 'triangle', 0.6, 6);
          break;
        case 'caw':
          for (let i = 0; i < 2; i++) {
            tone(420, i * 0.26, 0.18, 0.1, 'sawtooth', 0.7);
            noise(i * 0.26, 0.18, 0.1, 1800, 700, 'bandpass');
          }
          break;
        case 'catch':
          [84, 88].forEach((n, i) => tone(hz(n), i * 0.05, 0.15, 0.06, 'triangle'));
          break;
        case 'near':
          tone(hz(88), 0, 0.08, 0.04, 'sine', 1.2);
          noise(0, 0.25, 0.1, 3000, 9000, 'bandpass');
          break;
        case 'splash':
          noise(0, 0.4, 0.2, 4000, 500);
          break;
        case 'waterSkim':
          noise(0, 0.16, 0.12, 3600, 1200, 'bandpass');
          tone(hz(86), 0, 0.1, 0.035, 'sine', 1.15);
          break;
        case 'ring': {
          const c = Math.min(8, d.chain || 1);
          const n = 76 + [0, 2, 4, 7, 9, 12, 14, 16][c - 1];
          noise(0, 0.25, 0.12, 500, 3800, 'bandpass');
          glock(n, 0, 0.08);
          glock(n + 7, 0.06, 0.06);
          break;
        }
        case 'feather':
          [72, 76, 79, 84, 88, 91].forEach((n, i) => glock(n, i * 0.055, 0.075));
          break;
        case 'bell':
          tone(220, 0, 2.2, 0.14, 'sine');
          tone(440, 0, 1.8, 0.08, 'sine');
          tone(659, 0, 1.3, 0.05, 'triangle');
          tone(220 * 2.41, 0, 0.9, 0.04, 'sine');
          break;
        case 'dive':
          noise(0, 0.6, 0.12, 400, 2600, 'bandpass');
          break;
        case 'updraft':
          [67, 71, 74, 79].forEach((n, i) => tone(hz(n), i * 0.05, 0.3, 0.03, 'sine'));
          break;
        case 'lane':
          noise(0, 0.9, 0.12, 300, 3000, 'bandpass');
          [72, 79, 84].forEach((n, i) => glock(n, i * 0.07, 0.04));
          break;
        case 'warn':
          tone(880, 0, 0.08, 0.06, 'square');
          tone(880, 0.12, 0.08, 0.06, 'square');
          break;
        case 'gift':
          [79, 83, 86, 91].forEach((n, i) => glock(n, i * 0.08, 0.06));
          break;
        case 'buy':
          [76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.06, 0.3, 0.09, 'triangle'));
          break;
        case 'nope':
          tone(240, 0, 0.12, 0.1, 'square', 0.8);
          break;
        case 'click':
          tone(660, 0, 0.05, 0.06, 'triangle');
          break;
      }
    },
  };
}
