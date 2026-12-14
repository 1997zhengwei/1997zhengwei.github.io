// Sound for 玩具车闯全屋: a buzzy toy engine that follows speed, tyre squeal while drifting,
// rising chimes as the sparks heat up, and an original bouncy race tune. All synthesized.
const LEAD = [ // 4 bars x 8 eighths, G major pentatonic, 0 = rest
  [67, 71, 74, 71, 76, 74, 71, 0], [69, 72, 76, 72, 74, 0, 71, 69], [67, 71, 74, 79, 78, 76, 74, 0], [76, 74, 71, 69, 71, 0, 67, 0]];
const ROOTS = [43, 40, 36, 38]; // G Em C D
export function makeAudio(muted) {
  let ctx, master, music, sfx, eng, engGain, engFilt, squeal, squealGain, noise, next = 0, step = 0, playing = false, paused = false, layers = {};
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ctx.destination);
        master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp);
        music = ctx.createGain(); music.gain.value = 0.42; music.connect(master);
        sfx = ctx.createGain(); sfx.gain.value = 0.7; sfx.connect(master);
        for (const k of ['drum', 'bass', 'lead', 'chord', 'hat']) { layers[k] = ctx.createGain(); layers[k].gain.value = 0; layers[k].connect(music); }
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // Engine: two detuned saws through a lowpass, pitch follows speed.
        engGain = ctx.createGain(); engGain.gain.value = 0; engFilt = ctx.createBiquadFilter(); engFilt.type = 'lowpass'; engFilt.frequency.value = 900; engFilt.Q.value = 4;
        engFilt.connect(engGain).connect(sfx);
        eng = [ctx.createOscillator(), ctx.createOscillator()]; eng[0].type = 'sawtooth'; eng[1].type = 'square'; eng[1].detune.value = 12;
        const eg2 = ctx.createGain(); eg2.gain.value = 0.35; eng[0].connect(engFilt); eng[1].connect(eg2).connect(engFilt); eng.forEach(o => { o.frequency.value = 60; o.start(); });
        // Tyre squeal: band-passed noise loop.
        squeal = ctx.createBufferSource(); squeal.buffer = noise; squeal.loop = true;
        const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 6;
        squealGain = ctx.createGain(); squealGain.gain.value = 0; squeal.connect(sf).connect(squealGain).connect(sfx); squeal.start();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      vol();
    } catch { }
  }
  function vol() { if (ctx) master.gain.setTargetAtTime(muted || paused ? 0 : 0.85, ctx.currentTime, 0.03); }
  function tone(bus, m, at, len, { type = 'sine', level = 0.3, attack = 0.006, cut = 0, glide = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(hz(m + glide), at); if (glide) o.frequency.exponentialRampToValueAtTime(hz(m), at + 0.05);
    let out = o; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); out = f; }
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    out.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.05);
  }
  function hiss(bus, at, len, level, freq, q = 1, type = 'bandpass', sweep = 0) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, at); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + len); f.Q.value = q;
    g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02);
  }
  function kick(at) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.11); g.gain.setValueAtTime(0.9, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.25); o.connect(g).connect(layers.drum); o.start(at); o.stop(at + 0.27); }
  function play(at, i) {
    const bar = Math.floor(i / 16) % 4, st = i % 16, root = ROOTS[bar];
    if (st % 4 === 0) kick(at);
    if (st === 4 || st === 12) { hiss(layers.drum, at, 0.14, 0.7, 1800, 0.7); tone(layers.drum, 50, at, 0.08, { type: 'triangle', level: 0.25 }); }
    if (st % 2 === 1) hiss(layers.hat, at, 0.035, 0.32, 9000, 1, 'highpass');
    if ([0, 3, 6, 8, 11, 14].includes(st)) tone(layers.bass, root + [0, 0, 7, 12, 7, 0][[0, 3, 6, 8, 11, 14].indexOf(st)], at, 0.16, { type: 'square', level: 0.22, cut: 700 });
    if (st % 2 === 0) { const m = LEAD[bar][st / 2]; if (m) tone(layers.lead, m + 12, at, 0.15, { type: 'square', level: 0.1, cut: 3200, glide: -1 }); }
    if (st === 2 || st === 10) for (const n of [0, 4, 7]) tone(layers.chord, root + 24 + n + (bar === 1 ? (n === 4 ? -1 : 0) : 0), at, 0.12, { type: 'triangle', level: 0.08 });
  }
  function tick(r, racing) {
    if (!ctx || muted || paused) return;
    const now = ctx.currentTime, p = r?.player;
    const want = racing ? { drum: 0.9, bass: 0.9, hat: 0.8, chord: 0.7, lead: p && p.place === 1 ? 1 : 0.35 } : { drum: 0, bass: 0.6, hat: 0, chord: 0.7, lead: 0.5 };
    for (const k in layers) layers[k].gain.setTargetAtTime(want[k], now, 0.3);
    if (!playing) { playing = true; next = now + 0.06; step = 0; }
    const beat = 60 / (racing ? 148 : 120) / 4;
    while (next < now + 0.12) { play(next, step); step++; next += beat; }
    // Engine and squeal.
    if (p && racing && p.fall <= 0) {
      const sp = Math.min(1.6, p.v / 15), f = 55 + sp * 95 + (p.boost > 0 ? 25 : 0);
      eng.forEach(o => o.frequency.setTargetAtTime(f, now, 0.05));
      engFilt.frequency.setTargetAtTime(500 + sp * 1300 + (p.boost > 0 ? 800 : 0), now, 0.05);
      engGain.gain.setTargetAtTime(0.06 + sp * 0.05, now, 0.08);
      squealGain.gain.setTargetAtTime(p.drift && !p.air ? 0.12 + p.tier * 0.03 : 0, now, 0.05);
    } else { engGain.gain.setTargetAtTime(racing ? 0.03 : 0, now, 0.1); squealGain.gain.setTargetAtTime(0, now, 0.05); }
  }
  const cue = {
    count: () => tone(sfx, 72, ctx.currentTime, 0.25, { type: 'square', level: 0.16, cut: 2500 }),
    go: () => { const t = ctx.currentTime; tone(sfx, 84, t, 0.5, { type: 'square', level: 0.18, cut: 3500 }); tone(sfx, 79, t, 0.5, { type: 'square', level: 0.12, cut: 3500 }); },
    startboost: () => hiss(sfx, ctx.currentTime, 0.6, 0.5, 800, 1, 'bandpass', 5000),
    tier: e => { if (e.car !== 0) return; const t = ctx.currentTime, m = [0, 79, 84, 91][e.tier]; tone(sfx, m, t, 0.18, { type: 'triangle', level: 0.22 }); tone(sfx, m + 7, t + 0.05, 0.16, { level: 0.12 }); },
    boost: e => { if (e.car !== 0) return; const t = ctx.currentTime; hiss(sfx, t, 0.5 + e.tier * 0.15, 0.55, 600, 0.8, 'bandpass', 4500); tone(sfx, 60 + e.tier * 5, t, 0.35, { type: 'sawtooth', level: 0.12, cut: 2200, glide: -12 }); },
    surface: e => { if (e.car !== 0 || e.kind === 'water') return; hiss(sfx, ctx.currentTime, 0.35, 0.35, e.kind === 'oil' ? 600 : 2600, 3, 'bandpass', e.kind === 'oil' ? 300 : 1200); },
    splash: e => { if (e.car === 0 && Math.random() < 0.5) hiss(sfx, ctx.currentTime, 0.18, 0.25, 1800, 1.2, 'bandpass', 700); },
    showerwarn: () => { const t = ctx.currentTime; [0, 0.25, 0.5].forEach(d => tone(sfx, 96, t + d, 0.06, { level: 0.07 })); },
    shower: () => hiss(sfx, ctx.currentTime, 2.2, 0.25, 3500, 0.6, 'bandpass', 2500),
    gate: () => { const t = ctx.currentTime; hiss(sfx, t, 0.5, 0.2, 400, 1.5, 'bandpass', 900); tone(sfx, 48, t + 0.4, 0.12, { type: 'square', level: 0.06, cut: 600 }); },
    gatehit: e => { if (e.car !== 0) return; const t = ctx.currentTime; tone(sfx, 45, t, 0.3, { type: 'square', level: 0.2, cut: 700 }); hiss(sfx, t, 0.4, 0.5, 900, 1); },
    draft: () => hiss(sfx, ctx.currentTime, 0.7, 0.3, 400, 0.7, 'bandpass', 2200),
    pad: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.4, 0.4, 900, 1, 'bandpass', 4000); },
    scrape: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.12, 0.25, 3200, 3); },
    crash: e => { if (e.car !== 0) return; const t = ctx.currentTime; hiss(sfx, t, 0.25, 0.7, 500, 1); tone(sfx, 55, t, 0.25, { type: 'square', level: 0.2, cut: 800, glide: 7 }); tone(sfx, 76, t + 0.05, 0.12, { type: 'triangle', level: 0.15 }); },
    near: e => { if (e.car !== 0) return; const t = ctx.currentTime; hiss(sfx, t, 0.22, 0.35, 2500, 2, 'bandpass', 900); },
    coin: () => { const t = ctx.currentTime; tone(sfx, 88, t, 0.1, { type: 'square', level: 0.08, cut: 5000 }); tone(sfx, 95, t + 0.06, 0.16, { type: 'square', level: 0.07, cut: 5000 }); },
    jump: e => { if (e.car === 0) tone(sfx, 67, ctx.currentTime, 0.3, { type: 'triangle', level: 0.16, glide: -7 }); },
    giant:()=>[42,49,54,61].forEach((n,i)=>tone(sfx,n,ctx.currentTime+.05*i,.25,{type:'triangle',level:.21,glide:5})),
    smash:e=>tone(sfx,61+Math.min(10,e.chain*2),ctx.currentTime,.18,{type:'triangle',level:.37,glide:-25}),
    hoop: () => [76,83,88].forEach((n,i)=>tone(sfx,n,ctx.currentTime+.055*i,.24,{type:'sine',level:.18})),
    bounce: e => { if (e.car === 0) { const t = ctx.currentTime; tone(sfx, 60, t, 0.35, { type: 'sine', level: 0.3, glide: -12 }); tone(sfx, 72, t + 0.08, 0.3, { type: 'sine', level: 0.15, glide: -12 }); } },
    land: e => { if (e.car === 0) hiss(sfx, ctx.currentTime, 0.15, 0.4, 300, 1); },
    fall: e => { if (e.car !== 0) return; const t = ctx.currentTime; tone(sfx, 79, t, 0.8, { type: 'triangle', level: 0.18, glide: 0 }); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.9); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); o.connect(g).connect(sfx); o.start(t); o.stop(t + 1); },
    respawn: e => { if (e.car === 0) tone(sfx, 76, ctx.currentTime, 0.2, { type: 'triangle', level: 0.15 }); },
    overtake: () => { const t = ctx.currentTime; [76, 81, 88].forEach((m, i) => tone(sfx, m, t + i * 0.05, 0.14, { type: 'triangle', level: 0.16 })); },
    passed: () => tone(sfx, 64, ctx.currentTime, 0.18, { type: 'triangle', level: 0.1, glide: 3 }),
    lap: () => { const t = ctx.currentTime; [72, 79].forEach((m, i) => tone(sfx, m, t + i * 0.08, 0.2, { type: 'square', level: 0.1, cut: 3000 })); },
    finallap: () => { const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.07, 0.22, { type: 'square', level: 0.12, cut: 3200 })); },
    finish: e => { const t = ctx.currentTime; const notes = e.place === 1 ? [72, 76, 79, 84, 88, 91] : [72, 76, 79, 84]; notes.forEach((m, i) => tone(sfx, m, t + i * 0.09, 0.35, { type: 'square', level: 0.12, cut: 3500 })); hiss(sfx, t, 1.2, 0.3, 2000, 0.5); },
    catwarn: () => { const t = ctx.currentTime; tone(sfx, 79, t, 0.35, { type: 'sine', level: 0.12, glide: 5 }); tone(sfx, 74, t + 0.2, 0.4, { type: 'sine', level: 0.1, glide: 3 }); },
    catswipe: () => hiss(sfx, ctx.currentTime, 0.2, 0.5, 1500, 1, 'bandpass', 400),
    bonk: () => tone(sfx, 50, ctx.currentTime, 0.2, { type: 'square', level: 0.15, cut: 900 }),
    whack: () => tone(sfx, 48, ctx.currentTime, 0.22, { type: 'square', level: 0.18, cut: 900 }),
    lights: e => { const t = ctx.currentTime; tone(sfx, e.off ? 60 : 72, t, 0.12, { type: 'square', level: 0.12, cut: 1500 }); },
    bump: () => hiss(sfx, ctx.currentTime, 0.08, 0.3, 700, 1),
    buy: () => { const t = ctx.currentTime; [72, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.06, 0.2, { type: 'triangle', level: 0.2 })); },
    tap: () => tone(sfx, 84, ctx.currentTime, 0.06, { type: 'triangle', level: 0.12 }),
    star: e => tone(sfx, 79 + e.n * 5, ctx.currentTime, 0.3, { type: 'triangle', level: 0.22 }),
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
