// 拖车贪吃蛇 — all sounds are synthesised: a chunky engine that follows the truck, a chain
// rattle that grows with the tail, a clank per hook (higher every link), snap, tangle boing,
// a repair chime cascade whose pitch climbs, and a bouncy town tune that gains a layer as
// the town fills up.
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
    eng = null,
    rattle = null,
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
        music.gain.value = 0.5;
        music.connect(out);
        startLoops();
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
  function startLoops() {
    // engine: two detuned saws through a lowpass, a little putt-putt from an LFO
    const o1 = ctx.createOscillator(),
      o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'square';
    o1.frequency.value = 50;
    o2.frequency.value = 25;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.value = 0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.4;
    o1.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(out);
    const lfo = ctx.createOscillator(),
      lg = ctx.createGain();
    lfo.frequency.value = 9;
    lg.gain.value = 0.012;
    lfo.connect(lg);
    lg.connect(g.gain);
    o1.start();
    o2.start();
    lfo.start();
    eng = { o1, o2, lp, g, lfo };
    // chain rattle: bandpassed noise chopped by a fast LFO
    const ns = ctx.createBufferSource();
    ns.buffer = noiseBuf(2);
    ns.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 2.5;
    const rg = ctx.createGain();
    rg.gain.value = 0;
    const chop = ctx.createGain();
    chop.gain.value = 0.5;
    const cl = ctx.createOscillator(),
      cg = ctx.createGain();
    cl.type = 'square';
    cl.frequency.value = 13;
    cg.gain.value = 0.5;
    cl.connect(cg);
    cg.connect(chop.gain);
    ns.connect(bp);
    bp.connect(chop);
    chop.connect(rg);
    rg.connect(out);
    ns.start();
    cl.start();
    rattle = { g: rg, cl };
    const rs = ctx.createBufferSource();
    rs.buffer = noiseBuf(2);
    rs.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const rr = ctx.createGain();
    rr.gain.value = 0;
    rs.connect(hp);
    hp.connect(rr);
    rr.connect(out);
    rs.start();
    rainN = rr;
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
  function clank(at, pitch = 1, vol = 0.12) {
    // metal on metal: two inharmonic partials + a click
    tone(520 * pitch, at, 0.16, vol, 'square', 0.98);
    tone(1370 * pitch, at, 0.1, vol * 0.5, 'triangle');
    noise(at, 0.04, vol * 1.4, 5000, 2500, 'bandpass');
  }
  // I – vi – IV – V, bouncy town march
  const CHORDS = [
    [60, 64, 67],
    [57, 60, 64],
    [53, 57, 60],
    [55, 59, 62],
  ];
  const MEL = [7, 9, 7, 4, 2, 4, 7, -1, 9, 12, 9, 7, 4, 7, 9, -1];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const bar = Math.floor(step / 16) % 4;
      const C = CHORDS[bar];
      const M = music;
      // oom-pah bass + tick: always
      if (beat % 4 === 0) tone(hz(C[0] - 24 + (beat % 8 === 4 ? 7 : 0)), at, 0.2, 0.13, 'triangle', 0, 0, M);
      if (beat % 2 === 1) noise(at, 0.03, 0.03, 9000, 6000, 'highpass', M);
      if (layers >= 2 && beat % 4 === 2) C.forEach((n, i) => tone(hz(n + 12), at + i * 0.004, 0.14, 0.03, 'square', 0, 0, M));
      if (layers >= 3 && beat % 2 === 0) {
        const d = MEL[(beat >> 1) + (bar % 2) * 8];
        if (d >= 0) tone(hz(72 + d - (bar === 2 ? 2 : 0)), at, 0.2, 0.045, 'triangle', 0, 0, M);
      }
      if (layers >= 4 && (beat === 3 || beat === 11 || beat === 14)) {
        const n = 84 + PENTA[(step >> 2) % 5];
        tone(hz(n), at, 0.25, 0.028, 'sine', 0, 0, M);
        tone(hz(n) * 2.01, at, 0.14, 0.01, 'sine', 0, 0, M);
      }
      if (layers >= 5 && beat === 0) C.forEach((n) => tone(hz(n), at, 1.9, 0.016, 'sawtooth', 0, 0, M));
      if (layers >= 6) {
        if (beat % 4 === 0) tone(110, at, 0.14, 0.11, 'sine', 0.4, 0, M);
        if (beat === 4 || beat === 12) noise(at, 0.09, 0.06, 2500, 1200, 'bandpass', M);
      }
      step++;
      next += 0.135;
    }
  }
  let lastHook = 0;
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
    // continuous: engine by speed, rattle by chain × speed, rain by wetness
    drive(speed, chain, rain, drift) {
      if (!eng || muted) return;
      const t = ctx.currentTime;
      const f = 42 + speed * 4.2 + (drift ? 18 : 0);
      eng.o1.frequency.setTargetAtTime(f, t, 0.12);
      eng.o2.frequency.setTargetAtTime(f / 2, t, 0.12);
      eng.lfo.frequency.setTargetAtTime(7 + speed * 0.9, t, 0.2);
      eng.lp.frequency.setTargetAtTime(240 + speed * 45, t, 0.12);
      eng.g.gain.setTargetAtTime(0.03 + Math.min(1, speed / 12) * 0.04, t, 0.15);
      rattle.g.gain.setTargetAtTime(Math.min(0.06, chain * Math.min(1, speed / 8) * 0.008), t, 0.1);
      rattle.cl.frequency.setTargetAtTime(8 + speed * 1.4, t, 0.1);
      rainN.gain.setTargetAtTime(rain * 0.06, t, 0.5);
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'hook': {
          const now = ctx.currentTime;
          const at = now - lastHook < 0.08 ? 0.06 : 0;
          lastHook = now + at;
          const p = Math.pow(2, Math.min(18, d.n || 1) / 12);
          clank(at, p, 0.13);
          tone(hz(64 + PENTA[(d.n || 0) % 5] + 12 * Math.floor((d.n || 0) / 5)), at + 0.05, 0.14, 0.07, 'triangle', 1.3);
          break;
        }
        case 'full':
          tone(330, 0, 0.1, 0.08, 'square', 0.9);
          tone(262, 0.12, 0.14, 0.08, 'square', 0.9);
          break;
        case 'snap':
          noise(0, 0.25, 0.3, 4000, 600, 'bandpass');
          clank(0, 0.7, 0.18);
          tone(900, 0.02, 0.35, 0.12, 'sawtooth', 0.3);
          [0.25, 0.42, 0.56].forEach((t, i) => clank(t, 0.5 - i * 0.05, 0.06));
          break;
        case 'tangle':
          tone(220, 0, 0.6, 0.18, 'sine', 2.4, 9);
          tone(330, 0.12, 0.5, 0.12, 'sine', 0.4, 12);
          for (let i = 0; i < 6; i++) clank(0.15 + i * 0.07, 0.6 + Math.random() * 0.6, 0.06);
          [76, 72, 67].forEach((n, i) => tone(hz(n), 0.6 + i * 0.1, 0.16, 0.06, 'triangle'));
          break;
        case 'knock': {
          const soft = d.soft;
          if (soft) {
            tone(hz(72 + Math.floor(Math.random() * 5) * 2), 0, 0.12, 0.08, 'square', 1.6);
            noise(0, 0.08, 0.12, 3000, 800, 'bandpass');
          } else {
            clank(0, 0.4, 0.14);
            noise(0, 0.3, 0.16, 900, 200);
          }
          break;
        }
        case 'strike':
          noise(0, 0.6, 0.25, 1500, 300);
          [72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.1 + i * 0.07, 0.3, 0.08, 'square'));
          break;
        case 'deliver':
          noise(0, 0.5, 0.15, 400, 2500, 'bandpass');
          tone(hz(60), 0, 0.15, 0.1, 'square');
          break;
        case 'repair': {
          // the cascade: each car a step higher on the pentatonic scale, plus a little honk
          const i = d.i || 0;
          const n = 72 + PENTA[i % 5] + 12 * Math.floor(i / 5);
          tone(hz(Math.min(n, 108)), 0, 0.22, 0.08, 'triangle');
          tone(hz(Math.min(n, 108) + 12), 0.03, 0.12, 0.035, 'sine');
          noise(0, 0.05, 0.05, 9000, 5000, 'highpass');
          if (i % 2 === 0) tone(hz(67 + (i % 4)), 0.08, 0.1, 0.04, 'square');
          break;
        }
        case 'pay': {
          const n = Math.min(20, 4 + Math.round((d.got || 10) / 20));
          for (let i = 0; i < n; i++) tone(hz(84 + PENTA[i % 5]), i * 0.04, 0.1, 0.05, 'triangle');
          if (d.big) [60, 64, 67, 72, 76, 79, 84].forEach((nn, i) => tone(hz(nn), 0.25 + i * 0.07, 0.6, 0.09, 'square'));
          break;
        }
        case 'unlock':
          [60, 64, 67, 72, 67, 72, 76, 84].forEach((nn, i) => tone(hz(nn), i * 0.11, 0.55, 0.1, 'square'));
          [72, 76, 79, 84, 88, 91].forEach((nn, i) => tone(hz(nn), 0.9 + i * 0.08, 0.7, 0.07, 'triangle'));
          noise(0.6, 0.8, 0.1, 9000, 3000, 'highpass');
          break;
        case 'garageUp':
          for (let i = 0; i < 6; i++) {
            noise(i * 0.12, 0.05, 0.15, 2500, 800, 'bandpass');
            clank(i * 0.12, 0.8 + i * 0.08, 0.05);
          }
          [67, 72, 76, 79, 84].forEach((nn, i) => tone(hz(nn), 0.8 + i * 0.08, 0.5, 0.09, 'triangle'));
          break;
        case 'bump':
          tone(120, 0, 0.18, 0.16, 'sine', 0.5);
          noise(0, 0.12, 0.12, 800, 200);
          break;
        case 'scrape':
          noise(0, 0.25, 0.06, 6000, 3000, 'bandpass');
          break;
        case 'drift':
          noise(0, 0.5, 0.05, 2500, 1800, 'bandpass');
          tone(700, 0, 0.4, 0.025, 'sawtooth', 0.85, 20);
          break;
        case 'boost':
          noise(0, 0.5, 0.12, 300, 3000, 'bandpass');
          tone(hz(72), 0, 0.12, 0.06, 'square');
          tone(hz(79), 0.08, 0.16, 0.06, 'square');
          break;
        case 'breakdown':
          noise(0, 0.45, 0.07, 1800, 400);
          tone(160, 0, 0.3, 0.05, 'sawtooth', 0.6);
          break;
        case 'honk': {
          const h = d.horn || 'toot';
          if (h === 'duck') {
            tone(700, 0, 0.12, 0.1, 'sawtooth', 0.7, 30);
            tone(650, 0.16, 0.16, 0.1, 'sawtooth', 0.65, 30);
          } else if (h === 'tuba') {
            tone(hz(43), 0, 0.3, 0.2, 'sawtooth', 1, 5);
            tone(hz(50), 0.3, 0.4, 0.2, 'sawtooth', 1, 5);
          } else {
            tone(392, 0, 0.16, 0.1, 'square');
            tone(494, 0, 0.16, 0.08, 'square');
            tone(392, 0.2, 0.16, 0.1, 'square');
            tone(494, 0.2, 0.16, 0.08, 'square');
          }
          break;
        }
        case 'beep':
          tone(hz(76 + (d.n || 0)), 0, 0.08, 0.05, 'square');
          tone(hz(81 + (d.n || 0)), 0.09, 0.08, 0.05, 'square');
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
        case 'coin':
          tone(hz(88 + (d.n || 0)), 0, 0.06, 0.04, 'square');
          break;
        case 'rain':
          noise(0, 1.2, 0.08, 6000, 2000, 'highpass');
          break;
      }
    },
  };
}
