// Synthesised sound: a tiptoe music-box night tune, puff-up whoosh, BOO, screams that
// climb with the chain, barks, hisses, torch hum, dawn chime.
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
export function createAudio(muted = false) {
  let ctx = null,
    out = null,
    next = 0,
    step = 0,
    playing = false,
    hum = null,
    humG = null;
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
  function tone(f, at, len, vol, type = 'sine', glide = 0, dest = out) {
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
    g.connect(dest);
    o.start(t);
    o.stop(t + len + 0.05);
    return o;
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
  // a "voice": sawtooth through a moving band-pass (vowel-ish)
  function voice(f, at, len, vol, glide, formant = 900, formant2 = 600) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(),
      g = ctx.createGain(),
      bp = ctx.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, f * glide), t + len);
    const vib = ctx.createOscillator(),
      vg = ctx.createGain();
    vib.frequency.value = 7;
    vg.gain.value = f * 0.04;
    vib.connect(vg);
    vg.connect(o.frequency);
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(formant, t);
    bp.frequency.exponentialRampToValueAtTime(formant2, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + len * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(bp);
    bp.connect(g);
    g.connect(out);
    o.start(t);
    vib.start(t);
    o.stop(t + len + 0.05);
    vib.stop(t + len + 0.05);
  }
  // music: minor-key music box over a soft pizzicato bass, tiptoeing
  const MEL = [69, 72, 76, 74, 72, 69, 71, 72, 74, 71, 67, 69, 72, 71, 69, 64];
  const BASS = [45, 45, 43, 43, 41, 41, 40, 40];
  function tick() {
    if (!ctx || muted || !playing) return;
    while (next < ctx.currentTime + 0.25) {
      if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
      const at = next - ctx.currentTime;
      const beat = step % 16;
      const bar = Math.floor(step / 16) % 8;
      if (beat % 4 === 0) tone(hz(BASS[bar] + (beat === 8 ? 7 : 0)), at, 0.25, 0.09, 'triangle');
      if (beat % 2 === 0 || beat === 7) {
        const n = MEL[(step + bar * 3) % MEL.length];
        if ((step * 7 + bar) % 5 !== 0) {
          tone(hz(n + 12), at, 0.5, 0.035);
          tone(hz(n + 24), at, 0.15, 0.01);
        }
      }
      if (beat === 4 || beat === 12) noise(at, 0.04, 0.02, 7000, 4000);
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
    // a hum that follows how hard a torch is on you
    beam(k) {
      if (!ctx || muted) {
        if (humG) humG.gain.value = 0;
        return;
      }
      if (!hum) {
        hum = ctx.createOscillator();
        hum.type = 'sawtooth';
        hum.frequency.value = 110;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 600;
        humG = ctx.createGain();
        humG.gain.value = 0;
        hum.connect(f);
        f.connect(humG);
        humG.connect(out);
        hum.start();
      }
      humG.gain.setTargetAtTime(k * 0.05, ctx.currentTime, 0.05);
      hum.frequency.setTargetAtTime(110 + k * 40 + Math.random() * 6, ctx.currentTime, 0.05);
    },
    fx(type, d = {}) {
      if (!ctx || muted) return;
      switch (type) {
        case 'puff':
          noise(0, 0.6, 0.12, 300, 2500, 'bandpass');
          tone(220, 0, 0.6, 0.05, 'sine', 1.8);
          break;
        case 'boo': {
          const k = d.charge || 0;
          voice(260 - k * 70, 0, 0.42 + k * 0.25, 0.32, 0.55, 700, 380);
          noise(0, 0.25, 0.25, 1800, 200);
          tone(90, 0, 0.35, 0.25, 'sine', 0.5);
          break;
        }
        case 'miss':
          tone(300, 0, 0.12, 0.06, 'triangle', 0.7);
          break;
        case 'scream': {
          // higher and higher as the chain grows
          const n = Math.min(10, d.n || 1);
          const base = { kid: 1100, granny: 700, jogger: 650, guard: 420, couple: 900, walker: 820, rider: 600, cat: 1300 }[d.ptype] || 800;
          const f = base * Math.pow(1.06, n - 1) * (0.95 + Math.random() * 0.1);
          if (d.ptype === 'cat') {
            noise(0, 0.45, 0.35, 6000, 2500, 'highpass');
            voice(f, 0, 0.25, 0.08, 0.8, 2500, 1800);
          } else if (d.ptype === 'guard') {
            voice(f, 0, 0.5, 0.2, 0.4, 900, 400);
            [72, 67, 60].forEach((m, i) => tone(hz(m), 0.3 + i * 0.12, 0.2, 0.06, 'triangle'));
          } else voice(f, 0, 0.45, 0.17, 0.62, 1600, 1000);
          if (n > 1) [0, 4, 7].forEach((m, i) => tone(hz(72 + Math.min(n, 10) * 2 + m), 0.04 + i * 0.05, 0.22, 0.05, 'triangle'));
          break;
        }
        case 'behind':
          [84, 88].forEach((n, i) => tone(hz(n), i * 0.06, 0.18, 0.07, 'square'));
          break;
        case 'chain':
          [72, 76, 79, 84, 88].slice(0, Math.min(5, d.n || 3)).forEach((n, i) => tone(hz(n + Math.min(12, d.n || 0)), i * 0.06, 0.35, 0.08, 'triangle'));
          break;
        case 'granny':
          voice(330, 0, 0.3, 0.22, 0.7, 700, 500);
          tone(160, 0.05, 0.3, 0.25, 'triangle', 0.5);
          noise(0.02, 0.2, 0.3, 1200, 300);
          break;
        case 'bark':
          for (let i = 0; i < 3; i++) {
            voice(520, i * 0.22, 0.12, 0.2, 0.6, 1200, 700);
            noise(i * 0.22, 0.06, 0.12, 2000, 800);
          }
          break;
        case 'spotted':
          tone(880, 0, 0.12, 0.09, 'square');
          tone(660, 0.12, 0.2, 0.09, 'square');
          break;
        case 'hunterScared':
          voice(500, 0, 0.6, 0.2, 1.6, 1200, 1800);
          break;
        case 'level':
          [60, 64, 67, 71, 72, 76].forEach((n, i) => tone(hz(n + (d.lv || 1)), i * 0.08, 0.5, 0.09, 'triangle'));
          tone(120, 0, 0.5, 0.18, 'sine', 0.5);
          break;
        case 'unlock':
          [72, 79, 84, 88, 91].forEach((n, i) => tone(hz(n), 0.1 + i * 0.09, 0.6, 0.08, 'sine'));
          noise(0.1, 0.6, 0.12, 6000, 2000);
          break;
        case 'haunt':
          voice(180, 0, 0.9, 0.18, 1.5, 500, 900);
          [63, 66, 70].forEach((n, i) => tone(hz(n), i * 0.1, 0.6, 0.06, 'sine'));
          break;
        case 'phase':
          noise(0, 0.3, 0.12, 400, 1600, 'bandpass');
          break;
        case 'stamp':
          noise(0, 0.06, 0.4, 900, 200);
          tone(160, 0, 0.12, 0.2, 'triangle', 0.7);
          tone(hz(79), 0.12, 0.25, 0.07, 'triangle');
          break;
        case 'dawn':
          [67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), i * 0.14, 0.8, 0.08, 'sine'));
          voice(700, 0.8, 0.5, 0.06, 1.3, 1500, 2200);
          voice(900, 1.35, 0.7, 0.06, 0.8, 1800, 1200);
          break;
        case 'tick':
          tone(1200, 0, 0.05, 0.05, 'square', 0.9);
          break;
        case 'megaReady':
          [72, 79, 84].forEach((n, i) => tone(hz(n), i * 0.07, 0.4, 0.07, 'triangle'));
          noise(0, 0.4, 0.08, 6000, 2000);
          break;
        case 'megaArmed':
          tone(180, 0, 0.5, 0.12, 'sawtooth', 3);
          noise(0, 0.5, 0.15, 800, 5000, 'bandpass');
          break;
        case 'mega':
          voice(180, 0, 1.2, 0.4, 0.4, 600, 260);
          tone(55, 0, 1.4, 0.4, 'sine', 0.5);
          noise(0, 1.2, 0.45, 2500, 120);
          [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone(hz(n), 0.25 + i * 0.07, 0.6, 0.07, 'triangle'));
          break;
        case 'bank': {
          noise(0, 0.6, 0.25, 600, 4000, 'bandpass');
          const top = d.mult >= 2 ? 96 : d.mult > 1 ? 91 : 88;
          [76, 79, 84, 88, top].forEach((n, i) => tone(hz(n), 0.2 + i * 0.07, 0.5, 0.08, 'sine'));
          tone(hz(top), 0.6, 1.0, 0.06, 'triangle');
          break;
        }
        case 'spill':
          [88, 84, 79, 76].forEach((n, i) => tone(hz(n), i * 0.05, 0.15, 0.06, 'sine'));
          noise(0, 0.2, 0.15, 5000, 1500, 'highpass');
          break;
        case 'wisp':
          tone(hz(88 + Math.floor(Math.random() * 5)), 0, 0.12, 0.06, 'sine', 1.3);
          break;
        case 'disguise':
          noise(0, 0.35, 0.3, 300, 3000, 'bandpass');
          tone(400, 0, 0.25, 0.08, 'sine', 0.4);
          break;
        case 'ambush':
          tone(120, 0, 0.18, 0.25, 'square', 3);
          voice(300, 0.08, 0.5, 0.3, 0.6, 800, 400);
          break;
        case 'house':
          [[57, 60, 64], [56, 59, 64], [57, 61, 64]].forEach((ch, i) => ch.forEach((n) => tone(hz(n), i * 0.35, 0.6, 0.05, 'sawtooth')));
          noise(0.2, 1.2, 0.12, 900, 300);
          [84, 91].forEach((n, i) => tone(hz(n), 1.1 + i * 0.12, 0.6, 0.06, 'sine'));
          break;
        case 'street':
          for (let i = 0; i < 6; i++) tone(2600 + Math.random() * 1200, i * 0.11, 0.05, 0.04, 'square', 1.3);
          break;
        case 'buy':
          tone(hz(84), 0, 0.12, 0.1, 'square');
          tone(hz(91), 0.09, 0.3, 0.1, 'square');
          noise(0, 0.15, 0.2, 7000, 3000);
          break;
        case 'tap':
          tone(600, 0, 0.06, 0.08, 'triangle', 1.4);
          break;
      }
    },
  };
}
