// Sound for 越跑越进化, all synthesized: an engine voice per tier (squeaky pedals → kart buzz →
// off-road growl → sports whine → rocket roar), transform fanfare with clanks, drift screech, and an
// original bouncy chiptune whose layers pile up as you evolve.
const LEAD = [[72, 0, 76, 79, 81, 79, 76, 0], [74, 0, 77, 81, 79, 77, 74, 72], [72, 76, 79, 84, 83, 79, 76, 0], [77, 76, 74, 72, 74, 0, 79, 0]];
const ARP = [0, 7, 12, 16, 12, 7, 4, 7];
const ROOTS = [48, 45, 41, 43]; // C Am F G
export function makeAudio(muted) {
  let ctx, master, music, sfx, noise, next = 0, step = 0, playing = false, paused = false, layers = {};
  let eng = null, squeal, squealGain, wind, windGain, voice = -1;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ctx.destination);
        master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp);
        music = ctx.createGain(); music.gain.value = 0.36; music.connect(master);
        sfx = ctx.createGain(); sfx.gain.value = 0.75; sfx.connect(master);
        for (const k of ['drum', 'bass', 'lead', 'chord', 'hat', 'arp']) { layers[k] = ctx.createGain(); layers[k].gain.value = 0; layers[k].connect(music); }
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // Engine: two oscillators + a noise rumble through a lowpass; the tier picks their colour.
        const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = 3;
        const gain = ctx.createGain(); gain.gain.value = 0; filt.connect(gain).connect(sfx);
        const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(); g2.gain.value = 0.4;
        o1.connect(filt); o2.connect(g2).connect(filt); o1.start(); o2.start();
        const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfoG.gain.value = 0; lfo.frequency.value = 8; lfo.connect(lfoG).connect(gain.gain); lfo.start();
        const rum = ctx.createBufferSource(); rum.buffer = noise; rum.loop = true; const rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.frequency.value = 200; rf.Q.value = 1.2; const rg = ctx.createGain(); rg.gain.value = 0; rum.connect(rf).connect(rg).connect(sfx); rum.start();
        eng = { filt, gain, o1, o2, g2, lfo, lfoG, rf, rg };
        squeal = ctx.createBufferSource(); squeal.buffer = noise; squeal.loop = true;
        const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 6;
        squealGain = ctx.createGain(); squealGain.gain.value = 0; squeal.connect(sf).connect(squealGain).connect(sfx); squeal.start();
        wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'highpass'; wf.frequency.value = 900;
        windGain = ctx.createGain(); windGain.gain.value = 0; wind.connect(wf).connect(windGain).connect(sfx); wind.start();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      vol();
    } catch { }
  }
  function vol() { if (ctx) master.gain.setTargetAtTime(muted || paused ? 0 : 0.85, ctx.currentTime, 0.03); }
  function tone(bus, m, at, len, { type = 'sine', level = 0.3, attack = 0.006, cut = 0, glide = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(hz(m + glide), at); if (glide) o.frequency.exponentialRampToValueAtTime(hz(m), at + 0.06);
    let out = o; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); out = f; }
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    out.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.05);
  }
  function hiss(bus, at, len, level, freq, q = 1, type = 'bandpass', sweep = 0) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, at); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + len); f.Q.value = q;
    g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02);
  }
  const clank = (at, k = 1) => { hiss(sfx, at, 0.09, 0.5 * k, 3200, 8); tone(sfx, 88 + Math.random() * 6, at, 0.12, { type: 'square', level: 0.06 * k, cut: 6000 }); tone(sfx, 52, at, 0.08, { type: 'triangle', level: 0.18 * k }); };
  function kick(at) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.11); g.gain.setValueAtTime(0.9, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25); o.connect(g).connect(layers.drum); o.start(at); o.stop(at + 0.27); }
  function play(at, i) {
    const bar = Math.floor(i / 16) % 4, st = i % 16, root = ROOTS[bar];
    if (st % 4 === 0) kick(at);
    if (st === 4 || st === 12) { hiss(layers.drum, at, 0.14, 0.7, 1800, 0.7); tone(layers.drum, 50, at, 0.08, { type: 'triangle', level: 0.25 }); }
    if (st % 2 === 1) hiss(layers.hat, at, 0.035, 0.3, 9000, 1, 'highpass');
    if (st % 2 === 0) tone(layers.bass, root + (st % 8 === 6 ? 7 : st % 8 === 4 ? 12 : 0), at, 0.14, { type: 'square', level: 0.2, cut: 800 });
    if (st % 2 === 0) { const m = LEAD[bar][st / 2]; if (m) tone(layers.lead, m, at, 0.16, { type: 'square', level: 0.09, cut: 3400, glide: -1 }); }
    if (st === 2 || st === 10) for (const n of [0, bar === 1 ? 3 : 4, 7]) tone(layers.chord, root + 24 + n, at, 0.12, { type: 'triangle', level: 0.07 });
    tone(layers.arp, root + 36 + ARP[st % 8], at, 0.06, { type: 'square', level: 0.035, cut: 5000 });
  }
  // Engine colour per tier: [osc1 type, osc2 type, base Hz, Hz per speed, filter base, filter per speed, level, lfo, rumble]
  const VOICE = [
    ['triangle', 'sine', 110, 7, 600, 40, 0.035, 0, 0],
    ['square', 'square', 70, 6.5, 700, 70, 0.05, 0.02, 0.05],
    ['sawtooth', 'square', 38, 3.2, 380, 40, 0.07, 0.015, 0.2],
    ['sawtooth', 'sawtooth', 70, 7.5, 900, 110, 0.055, 0, 0.04],
    ['sawtooth', 'triangle', 34, 2.2, 300, 30, 0.05, 0, 0.42]
  ];
  let pedal = 0;
  function tick(r, racing, dt = 1 / 60) {
    if (!ctx || muted || paused) return;
    const now = ctx.currentTime, p = r?.player;
    const tier = p ? p.tier : 0;
    const want = racing ? { drum: 0.9, bass: 0.85, hat: tier >= 1 ? 0.8 : 0.3, chord: 0.6, lead: tier >= 2 ? 1 : 0.4, arp: tier >= 3 ? 1 : 0 } : { drum: 0, bass: 0.55, hat: 0, chord: 0.6, lead: 0.5, arp: 0 };
    for (const k in layers) layers[k].gain.setTargetAtTime(want[k], now, 0.3);
    if (!playing) { playing = true; next = now + 0.06; step = 0; }
    const beat = 60 / (racing ? 140 + tier * 4 : 116) / 4;
    while (next < now + 0.12) { play(next, step); step++; next += beat; }
    if (p && racing && p.fall <= 0) {
      const V = VOICE[tier];
      if (voice !== tier) { voice = tier; eng.o1.type = V[0]; eng.o2.type = V[1]; eng.o2.detune.value = tier === 3 ? 7 : 14; eng.lfoG.gain.value = V[7]; }
      const v = p.v, f = V[2] + v * V[3] + (p.boost > 0 ? 20 : 0);
      eng.o1.frequency.setTargetAtTime(f, now, 0.05); eng.o2.frequency.setTargetAtTime(tier === 0 ? f * 2.01 : f * 1.5, now, 0.05);
      eng.filt.frequency.setTargetAtTime(V[4] + v * V[5] + (p.boost > 0 ? 900 : 0), now, 0.05);
      eng.gain.gain.setTargetAtTime(V[6] * (0.6 + Math.min(1, v / 15) * 0.6), now, 0.08);
      eng.rg.gain.setTargetAtTime(V[8] * Math.min(1, v / 12) * (p.boost > 0 ? 1.5 : 1), now, 0.1); eng.rf.frequency.setTargetAtTime(tier === 4 ? 500 + v * 20 : 160 + v * 8, now, 0.1);
      squealGain.gain.setTargetAtTime(p.drift && !p.air ? 0.1 + p.dtier * 0.03 : 0, now, 0.05);
      windGain.gain.setTargetAtTime(Math.max(0, v - 12) * 0.006 + (p.air ? 0.05 : 0), now, 0.2);
      // Tricycle: pedal squeaks keep time with the wheels.
      if (tier === 0 && v > 2) { pedal += dt * v * 0.22; if (pedal > 1) { pedal = 0; tone(sfx, 86 + Math.random() * 2, now, 0.07, { type: 'sine', level: 0.03, glide: 3 }); } }
    } else if (eng) { eng.gain.gain.setTargetAtTime(racing ? 0.02 : 0, now, 0.1); eng.rg.gain.setTargetAtTime(0, now, 0.1); squealGain.gain.setTargetAtTime(0, now, 0.05); windGain.gain.setTargetAtTime(0, now, 0.2); }
  }
  const cue = {
    count: () => tone(sfx, 72, ctx.currentTime, 0.25, { type: 'square', level: 0.16, cut: 2500 }),
    go: () => { const t = ctx.currentTime; tone(sfx, 84, t, 0.5, { type: 'square', level: 0.18, cut: 3500 }); tone(sfx, 79, t, 0.5, { type: 'square', level: 0.12, cut: 3500 }); tone(sfx, 96, t, 0.25, { level: 0.1 }); },
    startboost: () => hiss(sfx, ctx.currentTime, 0.6, 0.5, 800, 1, 'bandpass', 5000),
    bell: () => { const t = ctx.currentTime; tone(sfx, 93, t, 0.5, { level: 0.12 }); tone(sfx, 93, t + 0.14, 0.6, { level: 0.1 }); },
    part: e => { if (e.car !== 0) return; const t = ctx.currentTime, b = [79, 83, 86, 88][e.kind]; tone(sfx, b, t, 0.1, { type: 'square', level: 0.07, cut: 5000 }); tone(sfx, b + 7, t + 0.05, 0.14, { type: 'triangle', level: 0.14 }); clank(t + 0.02, 0.35); },
    evolve: e => {
      if (e.car !== 0) { const t = ctx.currentTime; tone(sfx, 72 + e.tier * 2, t, 0.2, { type: 'triangle', level: 0.05 }); return; }
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) clank(t + 0.04 + i * 0.075, 0.9);
      hiss(sfx, t, 0.45, 0.4, 500, 0.8, 'bandpass', 6000);
      const base = 60 + e.tier * 2;
      [0, 4, 7, 12, 16].forEach((n, i) => tone(sfx, base + n, t + 0.34 + i * 0.06, 0.3, { type: 'square', level: 0.12, cut: 4200 }));
      tone(sfx, base + 24, t + 0.66, 0.6, { type: 'triangle', level: 0.18 });
      tone(sfx, base - 12, t + 0.34, 0.5, { type: 'sawtooth', level: 0.14, cut: 900 });
    },
    devolve: e => { if (e.car !== 0) return; const t = ctx.currentTime; hiss(sfx, t, 0.35, 0.8, 400, 1); for (let i = 0; i < 5; i++) clank(t + 0.05 + i * 0.06 + Math.random() * 0.03, 0.7); [76, 72, 67, 60].forEach((m, i) => tone(sfx, m, t + 0.15 + i * 0.1, 0.18, { type: 'square', level: 0.1, cut: 2200 })); tone(sfx, 48, t + 0.5, 0.4, { type: 'sawtooth', level: 0.1, cut: 600, glide: 5 }); },
    crash: e => { if (e.car !== 0) return; const t = ctx.currentTime; hiss(sfx, t, 0.25, 0.7, 500, 1); tone(sfx, 55, t, 0.25, { type: 'square', level: 0.2, cut: 800, glide: 7 }); tone(sfx, 76, t + 0.05, 0.12, { type: 'triangle', level: 0.15 }); },
    shield: e => { if (e.car !== 0) return; const t = ctx.currentTime; tone(sfx, 84, t, 0.3, { type: 'sine', level: 0.2, glide: 12 }); hiss(sfx, t, 0.3, 0.3, 4000, 2); },
    boost: e => { if (e.car !== 0 || e.kind === 'part') return; const t = ctx.currentTime; hiss(sfx, t, 0.5 + (e.tier || 1) * 0.12, 0.5, 600, 0.8, 'bandpass', 4500); if (e.kind === 'drift') tone(sfx, 60 + e.tier * 5, t, 0.35, { type: 'sawtooth', level: 0.12, cut: 2200, glide: -12 }); },
    dtier: e => { if (e.car !== 0) return; const t = ctx.currentTime, m = [0, 79, 84, 91][e.tier]; tone(sfx, m, t, 0.18, { type: 'triangle', level: 0.2 }); },
    scrape: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.12, 0.25, 3200, 3); },
    bump: e => { if (e.car === 0) { const t = ctx.currentTime; tone(sfx, 50, t, 0.2, { type: 'square', level: 0.15, cut: 900 }); tone(sfx, 70, t + 0.03, 0.1, { type: 'sine', level: 0.12, glide: 10 }); } },
    contact: e => {
      if (!e.player) return;
      const t = ctx.currentTime;
      if (e.kind === 'rear') tone(sfx, 52, t, 0.14, { type: 'triangle', level: 0.24, glide: 9 });
      hiss(sfx, t, e.kind === 'side' ? 0.14 : 0.07, 0.16 + e.strength * 0.12, 1100, 1);
    },
    near: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.22, 0.35, 2500, 2, 'bandpass', 900); },
    jump: e => { if (e.car === 0) tone(sfx, e.big ? 60 : 67, ctx.currentTime, e.big ? 0.8 : 0.3, { type: 'triangle', level: 0.16, glide: -7 }); },
    land: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.15, 0.4, 300, 1); },
    fall: e => { if (e.car !== 0) return; const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.9); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g).connect(sfx); o.start(t); o.stop(t + 1); },
    shortcut: e => { if (e.car !== 0) return; const t = ctx.currentTime; [79, 83, 86, 91].forEach((m, i) => tone(sfx, m, t + i * 0.05, 0.16, { type: 'triangle', level: 0.15 })); },
    blocked: e => { if (e.car !== 0) return; const t = ctx.currentTime; tone(sfx, 52, t, 0.2, { type: 'square', level: 0.14, cut: 900 }); tone(sfx, 47, t + 0.12, 0.25, { type: 'square', level: 0.12, cut: 900 }); },
    dropwarn: () => { const t = ctx.currentTime; [0, 0.2, 0.4].forEach(d => tone(sfx, 90, t + d, 0.06, { level: 0.05 })); },
    drop: () => { const t = ctx.currentTime; tone(sfx, 40, t, 0.4, { type: 'sine', level: 0.3, glide: 12 }); hiss(sfx, t, 0.4, 0.4, 300, 1); },
    knock: e => { if (e.car === 0) { const t = ctx.currentTime; tone(sfx, 64, t, 0.15, { type: 'square', level: 0.1, cut: 1500, glide: 12 }); } },
    overtake: () => { const t = ctx.currentTime; [76, 81, 88].forEach((m, i) => tone(sfx, m, t + i * 0.05, 0.14, { type: 'triangle', level: 0.16 })); },
    passed: () => tone(sfx, 64, ctx.currentTime, 0.18, { type: 'triangle', level: 0.08, glide: 3 }),
    lap: () => { const t = ctx.currentTime; [72, 79].forEach((m, i) => tone(sfx, m, t + i * 0.08, 0.2, { type: 'square', level: 0.1, cut: 3000 })); },
    finallap: () => { const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.07, 0.22, { type: 'square', level: 0.12, cut: 3200 })); },
    finish: e => { const t = ctx.currentTime; const notes = e.place === 1 ? [72, 76, 79, 84, 88, 91, 96] : e.place <= 3 ? [72, 76, 79, 84] : [72, 74, 76]; notes.forEach((m, i) => tone(sfx, m, t + i * 0.09, 0.35, { type: 'square', level: 0.12, cut: 3500 })); hiss(sfx, t, 1.6, 0.3, 2000, 0.5); },
    buy: () => { const t = ctx.currentTime; [72, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.06, 0.2, { type: 'triangle', level: 0.2 })); },
    tap: () => tone(sfx, 84, ctx.currentTime, 0.06, { type: 'triangle', level: 0.12 }),
    no: () => tone(sfx, 55, ctx.currentTime, 0.18, { type: 'square', level: 0.1, cut: 800 }),
    star: e => { const t = ctx.currentTime; tone(sfx, 79 + e.n * 5, t, 0.3, { type: 'triangle', level: 0.22 }); tone(sfx, 91 + e.n * 5, t + 0.05, 0.2, { level: 0.1 }); },
    cash: () => { const t = ctx.currentTime; [88, 91, 96].forEach((m, i) => tone(sfx, m, t + i * 0.05, 0.12, { type: 'square', level: 0.07, cut: 5000 })); }
  };
  return {
    unlock,
    toggle() { muted = !muted; if (!muted) unlock(); vol(); return muted; },
    pause(v) { paused = v; vol(); if (v) playing = false; },
    event(e) { if (!ctx || muted || paused) return; const f = cue[e.type]; if (f) try { f(e); } catch { } },
    tick
  };
}
