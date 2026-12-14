// Sound for 警笛别追了: engine, a two-tone siren that swells as the police close in,
// crashes, and an original chase tune that gets busier with every wanted star.
const BASS = [38, 38, 41, 43]; // D D F G
const RIFF = [62, 0, 65, 62, 67, 0, 65, 0, 62, 0, 60, 62, 65, 0, 69, 0];
export function makeAudio(muted) {
  let ctx, master, music, sfx, layers = {}, noise, next = 0, step = 0, playing = false, paused = false;
  let eng, engF, engG, sir, sirG, sirLfo;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ctx.destination);
        master = ctx.createGain(); master.gain.value = 0.85; master.connect(comp);
        music = ctx.createGain(); music.gain.value = 0.38; music.connect(master);
        sfx = ctx.createGain(); sfx.gain.value = 0.7; sfx.connect(master);
        for (const k of ['drum', 'hat', 'bass', 'riff', 'stab']) { layers[k] = ctx.createGain(); layers[k].gain.value = 0; layers[k].connect(music); }
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        eng = [ctx.createOscillator(), ctx.createOscillator()]; eng[0].type = 'sawtooth'; eng[1].type = 'square'; eng[1].detune.value = 9;
        engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 700; engF.Q.value = 3; engG = ctx.createGain(); engG.gain.value = 0;
        const e2 = ctx.createGain(); e2.gain.value = 0.3; eng[0].connect(engF); eng[1].connect(e2).connect(engF); engF.connect(engG).connect(sfx); eng.forEach(o => { o.frequency.value = 50; o.start(); });
        // Siren: a triangle whose pitch is swung between two notes by a slow square LFO.
        sir = ctx.createOscillator(); sir.type = 'triangle'; sir.frequency.value = 720;
        sirLfo = ctx.createOscillator(); sirLfo.type = 'square'; sirLfo.frequency.value = 1.4; const lg = ctx.createGain(); lg.gain.value = 160; sirLfo.connect(lg).connect(sir.frequency);
        sirG = ctx.createGain(); sirG.gain.value = 0; const sf = ctx.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 2600; sir.connect(sf).connect(sirG).connect(sfx); sir.start(); sirLfo.start();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      vol();
    } catch { }
  }
  function vol() { if (ctx) master.gain.setTargetAtTime(muted || paused ? 0 : 0.85, ctx.currentTime, 0.03); }
  function tone(bus, m, at, len, { type = 'sine', level = 0.3, cut = 0, glide = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(hz(m + glide), at); if (glide) o.frequency.exponentialRampToValueAtTime(hz(m), at + 0.06);
    let out = o; if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); out = f; }
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + len); out.connect(g).connect(bus); o.start(at); o.stop(at + len + 0.05);
  }
  function hiss(bus, at, len, level, freq, q = 1, type = 'bandpass', sweep = 0) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, at); if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, at + len); f.Q.value = q;
    g.gain.setValueAtTime(level, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len); s.connect(f).connect(g).connect(bus); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02);
  }
  function kick(at) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.12); g.gain.setValueAtTime(0.9, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.26); o.connect(g).connect(layers.drum); o.start(at); o.stop(at + 0.28); }
  function play(at, i, stars) {
    const bar = Math.floor(i / 16) % 4, st = i % 16;
    if (st % 4 === 0) kick(at);
    if (st === 4 || st === 12) hiss(layers.drum, at, 0.16, 0.7, 1700, 0.7);
    if (st % 2 === 1 || stars >= 3) hiss(layers.hat, at, 0.03, 0.3, 9000, 1, 'highpass');
    if (st % 2 === 0) tone(layers.bass, BASS[bar] + (st % 8 === 6 ? 12 : 0), at, 0.14, { type: 'square', level: 0.22, cut: 650 });
    const m = RIFF[st]; if (m) tone(layers.riff, m + (bar === 3 ? 2 : 0), at, 0.12, { type: 'sawtooth', level: 0.09, cut: 2400 });
    if (st === 0 || st === 10) for (const n of [0, 3, 7]) tone(layers.stab, BASS[bar] + 24 + n, at, 0.18, { type: 'square', level: 0.05, cut: 3000 });
  }
  function tick(s, racing) {
    if (!ctx || muted || paused) return;
    const now = ctx.currentTime, stars = s ? s.stars : 1;
    const want = racing ? { drum: 0.9, hat: stars >= 2 ? 0.8 : 0.3, bass: 0.9, riff: stars >= 2 ? 0.9 : 0.4, stab: stars >= 4 ? 0.9 : 0.2 } : { drum: 0, hat: 0, bass: 0.6, riff: 0.5, stab: 0 };
    for (const k in layers) layers[k].gain.setTargetAtTime(want[k], now, 0.3);
    if (!playing) { playing = true; next = now + 0.06; step = 0; }
    const beat = 60 / (racing ? 132 + stars * 4 : 112) / 4;
    while (next < now + 0.12) { play(next, step, stars); step++; next += beat; }
    if (s && racing && !s.over) {
      const p = s.player, sp = Math.hypot(p.vx, p.vz) / 25;
      eng.forEach(o => o.frequency.setTargetAtTime(45 + sp * 85 + (p.boost > 0 ? 25 : 0), now, 0.05));
      engF.frequency.setTargetAtTime(400 + sp * 1200, now, 0.05); engG.gain.setTargetAtTime(0.05 + sp * 0.05, now, 0.08);
      let near = 1e9; for (const c of s.cops) if (!c.wrecked) near = Math.min(near, Math.hypot(c.x - p.x, c.z - p.z));
      sirG.gain.setTargetAtTime(near < 120 ? Math.min(0.14, 6 / Math.max(14, near)) : 0, now, 0.15);
    } else { engG.gain.setTargetAtTime(0, now, 0.1); sirG.gain.setTargetAtTime(0, now, 0.2); }
  }
  const cue = {
    count: () => tone(sfx, 72, ctx.currentTime, 0.25, { type: 'square', level: 0.15, cut: 2500 }),
    go: () => { const t = ctx.currentTime; tone(sfx, 84, t, 0.45, { type: 'square', level: 0.16, cut: 3500 }); tone(sfx, 79, t, 0.45, { type: 'square', level: 0.1, cut: 3500 }); },
    tier: e => tone(sfx, [0, 79, 84, 91][e.tier], ctx.currentTime, 0.16, { type: 'triangle', level: 0.2 }),
    boost: e => { const t = ctx.currentTime; hiss(sfx, t, 0.5, 0.5, 600, 0.8, 'bandpass', 4500); tone(sfx, 58 + e.tier * 5, t, 0.3, { type: 'sawtooth', level: 0.1, cut: 2200, glide: -12 }); },
    wreck: e => { const t = ctx.currentTime; hiss(sfx, t, 0.9, 0.9, 400, 0.8, 'lowpass'); tone(sfx, 40, t, 0.5, { type: 'square', level: 0.25, cut: 500, glide: 12 }); if (e.combo > 1) tone(sfx, 76 + Math.min(12, e.combo * 2), t + 0.15, 0.25, { type: 'triangle', level: 0.2 }); },
    bash: () => { const t = ctx.currentTime; hiss(sfx, t, 0.3, 0.7, 700, 1); tone(sfx, 50, t, 0.25, { type: 'square', level: 0.18, cut: 900 }); },
    copcrash: () => hiss(sfx, ctx.currentTime, 0.4, 0.5, 600, 1),
    wall: e => { if (e.id === 0) hiss(sfx, ctx.currentTime, 0.25, 0.5, 500, 1); },
    scrape: () => hiss(sfx, ctx.currentTime, 0.12, 0.2, 3000, 3),
    smash: e => { if (!e.byPlayer) return; const t = ctx.currentTime; hiss(sfx, t, 0.2, 0.4, e.kind === 'hydrant' ? 3000 : 1200, 1.5); tone(sfx, e.kind === 'cone' ? 72 : 60, t, 0.12, { type: 'square', level: 0.08, cut: 1500 }); },
    boing:()=>tone(sfx,73,ctx.currentTime,.28,{type:'triangle',level:.24,glide:-24}),
    guard:()=>[64,71].forEach((n,i)=>tone(sfx,n,ctx.currentTime+i*.06,.18,{type:'triangle',level:.22})),
    pad:()=>hiss(sfx,ctx.currentTime,.36,.16,550,1,'bandpass',4800),
    shatter:()=>[95,102,91].forEach((n,i)=>tone(sfx,n,ctx.currentTime+i*.035,.12,{level:.1})),
    pickup: e => { const t = ctx.currentTime; if (e.kind === 'coin') { tone(sfx, 88, t, 0.08, { type: 'square', level: 0.07, cut: 5000 }); tone(sfx, 95, t + 0.05, 0.14, { type: 'square', level: 0.06, cut: 5000 }); } else [72, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.05, 0.18, { type: 'triangle', level: 0.18 })); },
    near: () => hiss(sfx, ctx.currentTime, 0.3, 0.35, 2500, 2, 'bandpass', 700),
    star: e => { const t = ctx.currentTime; [67, 71, 74, 79].slice(0, 2 + e.stars % 3).forEach((m, i) => tone(sfx, m + 5, t + i * 0.08, 0.25, { type: 'square', level: 0.12, cut: 3000 })); },
    skill: e => { const t = ctx.currentTime; if (e.kind === 'horn') { tone(sfx, 55, t, 0.6, { type: 'sawtooth', level: 0.25, cut: 1200 }); tone(sfx, 59, t, 0.6, { type: 'sawtooth', level: 0.2, cut: 1200 }); } else if (e.kind === 'bounce') tone(sfx, 55, t, 0.5, { level: 0.3, glide: -14 }); else if (e.kind === 'dash') hiss(sfx, t, 0.9, 0.5, 300, 0.8, 'bandpass', 2500); else [84, 88, 91].forEach((m, i) => tone(sfx, m, t + i * 0.1, 0.15, { type: 'triangle', level: 0.15 })); },
    slip: () => tone(sfx, 76, ctx.currentTime, 0.4, { type: 'triangle', level: 0.12, glide: 12 }),
    jump: e => { if (e.id === 0) tone(sfx, 60, ctx.currentTime, 0.3, { type: 'triangle', level: 0.15, glide: -7 }); },
    land: e => { if (e.id === 0) hiss(sfx, ctx.currentTime, 0.15, 0.4, 300, 1); },
    over: e => { const t = ctx.currentTime; (e.reason === 'busted' ? [67, 63, 60, 55] : [64, 60, 55, 48]).forEach((m, i) => tone(sfx, m, t + i * 0.14, 0.35, { type: 'square', level: 0.12, cut: 2000 })); },
    buy: () => { const t = ctx.currentTime; [72, 79, 84].forEach((m, i) => tone(sfx, m, t + i * 0.06, 0.2, { type: 'triangle', level: 0.2 })); },
    tap: () => tone(sfx, 84, ctx.currentTime, 0.06, { type: 'triangle', level: 0.12 }),
    no: () => tone(sfx, 55, ctx.currentTime, 0.15, { type: 'square', level: 0.08, cut: 1200 })
  };
  return {
    unlock, toggle() { muted = !muted; if (!muted) unlock(); vol(); return muted; },
    pause(v) { paused = v; vol(); if (v) playing = false; },
    event(e) { if (!ctx || muted || paused) return; const f = cue[e.type]; if (f) try { f(e); } catch { } }, tick
  };
}
