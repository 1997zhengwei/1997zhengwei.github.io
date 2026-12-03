// 全程序合成的声音：材质摩擦（随手速变化）、呼噜、喵、午后环境声、八音盒/钢琴小曲
const N = n => 440 * 2 ** ((n - 69) / 12);

// 各材质的持续摩擦声：滤波器类型、中心频率、Q、音量、颗粒感
const RUB = {
  card: { type: 'bandpass', f: 2600, q: .9, vol: .55, grain: 'crunch' },
  chalk: { type: 'bandpass', f: 3800, q: 1.4, vol: .32, grain: 'grit' },
  rope: { type: 'bandpass', f: 1700, q: .8, vol: .5, grain: 'fiber' },
  slime: { type: 'lowpass', f: 520, q: 2.5, vol: .5, grain: 'squish' },
  ball: { type: 'bandpass', f: 3000, q: 1.2, vol: .38, grain: 'crackle' },
  velvet: { type: 'lowpass', f: 1100, q: .6, vol: .4, grain: null },
  soap: { type: 'bandpass', f: 1400, q: 1.1, vol: .5, grain: 'shave' },
  bubble: { type: 'highpass', f: 4000, q: .7, vol: .08, grain: null },
  sand: { type: 'bandpass', f: 1200, q: .7, vol: .5, grain: 'crumble' },
};

export function makeSound(vol0) {
  let ctx = null, master, bus = {}, noiseBuf, brown, vol = { ...vol0 }, started = false;
  const rubs = {};
  let purr = null, petOn = false, sleepy = false, music = null, amb = null;

  function ensure() {
    if (!ctx) {
      try { ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)(); } catch { return null; }
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5;
      master = ctx.createGain(); master.gain.value = .9; master.connect(comp).connect(ctx.destination);
      for (const k of ['sfx', 'purr', 'music', 'amb']) { bus[k] = ctx.createGain(); bus[k].connect(master); }
      applyVol();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      brown = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const b = brown.getChannelData(0); let l = 0; for (let i = 0; i < b.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; b[i] = l * 3.5; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function applyVol() { if (!ctx) return; const s = { sfx: 1.1, purr: 1, music: .5, amb: .7 }; for (const k in bus) bus[k].gain.setTargetAtTime(vol[k] * s[k], ctx.currentTime, .05); }
  function tone(f, dur, { type = 'sine', v = .2, at = 0, slide = 0, b = 'sfx', attack = .006 } = {}) {
    if (!ensure()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(bus[b]); o.start(t); o.stop(t + dur + .03);
  }
  function noise(dur, { type = 'bandpass', f = 2000, to = 0, q = 1, v = .2, at = 0, b = 'sfx', src } = {}) {
    if (!ensure()) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = src || noiseBuf; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl).connect(g).connect(bus[b]); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
  }

  // —— 材质摩擦：每帧给一个“力度”，声音跟着手速起伏 ——
  function rub(kind, amt) {
    if (!ensure()) return; const spec = RUB[kind]; if (!spec) return;
    let r = rubs[kind];
    if (!r) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = kind === 'slime' || kind === 'velvet' ? brown : noiseBuf; s.loop = true;
      f.type = spec.type; f.frequency.value = spec.f; f.Q.value = spec.q; f2.type = 'lowpass'; f2.frequency.value = 9000;
      g.gain.value = 0; s.connect(f).connect(f2).connect(g).connect(bus.sfx); s.start();
      r = rubs[kind] = { s, f, g, grainT: 0 };
    }
    const a = Math.min(1, amt);
    r.g.gain.setTargetAtTime(a * spec.vol, ctx.currentTime, a > r.last ? .02 : .08); r.last = a;
    r.f.frequency.setTargetAtTime(spec.f * (.75 + a * .6), ctx.currentTime, .05);
    // 颗粒：随机的小咔嚓
    if (spec.grain && a > .05) {
      r.grainT -= 1 / 60;
      if (r.grainT < 0) { grain(spec.grain, a); r.grainT = (spec.grain === 'squish' ? .18 : .045) / (.4 + a); }
    }
  }
  function grain(g, a) {
    const R = Math.random();
    if (g === 'crunch') noise(.03, { f: 1800 + R * 2200, q: 2, v: .12 + a * .2 });
    if (g === 'grit') noise(.02, { f: 4500 + R * 2500, q: 3, v: .05 + a * .08 });
    if (g === 'fiber') { noise(.04, { f: 1200 + R * 1600, q: 3, v: .1 + a * .12 }); if (R < .15) tone(2200 + R * 800, .03, { v: .02 }); }
    if (g === 'squish') { tone(180 + R * 120, .12, { type: 'sine', v: .08 + a * .08, slide: 90 + R * 60 }); noise(.08, { type: 'lowpass', f: 700, v: .1 * a }); }
    if (g === 'crackle') noise(.02, { f: 2500 + R * 3000, q: 4, v: .08 + a * .12 });
    if (g === 'shave') noise(.05, { f: 1100 + R * 900, q: 2, v: .06 + a * .1 });
    if (g === 'crumble') noise(.05, { type: 'lowpass', f: 900 + R * 900, v: .1 + a * .14 });
  }
  function rubStop() { if (!ctx) return; for (const k in rubs) rubs[k].g.gain.setTargetAtTime(0, ctx.currentTime, .06); }

  // —— 一次性的材质事件 ——
  const ev = {
    pop(big = 1) { const p = .85 + Math.random() * .4; noise(.05, { type: 'highpass', f: 1800 * p, v: .55 * big }); noise(.03, { f: 900 * p, q: 1.2, v: .4 * big }); tone(140 * p, .07, { v: .18 * big, slide: 70 }); },
    shard() { for (let i = 0; i < 3; i++) noise(.03, { f: 3000 + Math.random() * 2500, q: 3, v: .14, at: i * .03 }); tone(900 + Math.random() * 600, .06, { type: 'triangle', v: .04 }); },
    layer() { noise(.25, { f: 2500, to: 900, q: 1, v: .3 }); tone(523, .2, { type: 'triangle', v: .06, at: .1 }); tone(784, .3, { type: 'triangle', v: .05, at: .18 }); },
    stamp() { tone(110, .1, { v: .2, slide: 60 }); noise(.12, { type: 'lowpass', f: 1400, v: .25 }); noise(.4, { f: 4000, q: .8, v: .05, at: .05 }); },
    curl() { noise(.18, { f: 1600, to: 900, q: 1.4, v: .12 }); },
    snap() { noise(.03, { f: 2400, q: 2, v: .2 }); tone(1800, .04, { type: 'triangle', v: .03 }); },
    fall() { for (let i = 0; i < 4; i++) noise(.04, { type: 'lowpass', f: 900, v: .09, at: i * .05 + Math.random() * .03 }); },
    squelch() { tone(260, .18, { v: .14, slide: 120 }); noise(.15, { type: 'lowpass', f: 600, v: .2 }); },
    renew() { [659, 784, 988, 1319].forEach((f, i) => { tone(f, .5, { type: 'triangle', v: .07, at: i * .08 }); tone(f * 2, .2, { v: .015, at: i * .08 }); }); },
    sparkle() { [1568, 2093, 2637].forEach((f, i) => tone(f, .3, { type: 'triangle', v: .04, at: i * .05 })); },
  };

  // —— 喵 ——
  function meow(p = 1) {
    if (!ensure() || !started && p < .9) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), out = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle';
    const f0 = 560 * p * (.95 + Math.random() * .1), d = .42 + Math.random() * .2;
    for (const osc of [o, o2]) { osc.frequency.setValueAtTime(f0 * .85, t); osc.frequency.linearRampToValueAtTime(f0 * 1.25, t + d * .35); osc.frequency.exponentialRampToValueAtTime(f0 * .7, t + d); }
    o2.detune.value = 8;
    // 元音共振峰：i → a → u
    const forms = [[900, 2400], [1300, 2900], [700, 1900]];
    out.gain.value = .7; out.connect(bus.sfx);
    for (let k = 0; k < 2; k++) {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6;
      f.frequency.setValueAtTime(forms[0][k], t); f.frequency.linearRampToValueAtTime(forms[1][k], t + d * .4); f.frequency.linearRampToValueAtTime(forms[2][k], t + d);
      g.connect(f).connect(out);
    }
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .05); g.gain.setValueAtTime(.45, t + d * .7); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); o2.connect(g); o.start(t); o2.start(t); o.stop(t + d + .05); o2.stop(t + d + .05);
    noise(d * .6, { f: 3000, q: .8, v: .03 });
  }

  // —— 呼噜：25Hz 的颗粒 + 一呼一吸 ——
  function purrNode() {
    if (purr || !ensure()) return purr;
    const s = ctx.createBufferSource(); s.buffer = brown; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 1.2;
    const am = ctx.createGain(); am.gain.value = .5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 24; const lg = ctx.createGain(); lg.gain.value = .5; lfo.connect(lg).connect(am.gain);
    const breath = ctx.createGain(); breath.gain.value = .7; const bl = ctx.createOscillator(); bl.frequency.value = .42; const bg = ctx.createGain(); bg.gain.value = .3; bl.connect(bg).connect(breath.gain);
    const g = ctx.createGain(); g.gain.value = 0;
    s.connect(f).connect(am).connect(breath).connect(g).connect(bus.purr); s.start(); lfo.start(); bl.start();
    purr = { g };
    return purr;
  }
  function purrLevel() {
    if (!purr) return; const want = petOn ? 1.6 : playing ? .9 : sleepy ? .55 : 0;
    purr.g.gain.setTargetAtTime(want, ctx.currentTime, .4);
  }
  let playing = false;

  // —— 背景：鸟叫、风、远处的钟 + 小曲 ——
  function startAmb() {
    if (amb || !ensure()) return;
    const s = ctx.createBufferSource(); s.buffer = brown; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = ctx.createGain(); g.gain.value = .12;
    const wl = ctx.createOscillator(); wl.frequency.value = .07; const wg = ctx.createGain(); wg.gain.value = .07; wl.connect(wg).connect(g.gain);
    s.connect(f).connect(g).connect(bus.amb); s.start(); wl.start();
    let wait = 2;
    amb = { s, iv: setInterval(() => {
      if (document.hidden) return; if ((wait -= .25) > 0) return;
      const r = Math.random();
      if (r < .7) { const f0 = 2600 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(f0 + (i % 2) * 380, .1, { v: .035, at: i * .13, slide: f0 * 1.2, b: 'amb' }); wait = 3 + Math.random() * 6; }
      else if (r < .85) { noise(1.6, { type: 'bandpass', f: 600, to: 1200, q: .5, v: .05, b: 'amb' }); wait = 4 + Math.random() * 5; }
      else { tone(1760, 1.2, { v: .02, b: 'amb' }); tone(2637, .6, { v: .01, b: 'amb' }); wait = 6 + Math.random() * 6; }
    }, 250) };
  }
  const SONGS = [
    { ms: 520, play(st) { const ch = [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]][(st >> 3) % 4], b = st % 8; if (b === 0) piano(N(ch[0] - 12), .05); piano(N(ch[[0, 1, 2, 1, 2, 1, 0, 1][b]] + 12), .028); if (b === 6 && (st >> 3) % 2) piano(N(ch[2] + 24), .018); } },
    { ms: 430, play(st) { const mel = [84, 0, 79, 81, 84, 0, 86, 0, 88, 86, 84, 0, 81, 0, 79, 0, 81, 0, 84, 79, 77, 0, 76, 0, 77, 79, 81, 0, 79, 0, 0, 0][st % 32]; if (mel) { tone(N(mel), .6, { type: 'triangle', v: .05, b: 'music' }); tone(N(mel) * 2, .15, { v: .012, b: 'music' }); } if (st % 8 === 0) tone(N([60, 57, 53, 55][(st >> 3) % 4]), 1.8, { v: .035, b: 'music' }); } },
  ];
  function piano(f, v) { tone(f, 1.8, { v, b: 'music' }); tone(f * 2, .5, { v: v * .3, b: 'music' }); tone(f * 3, .2, { v: v * .1, b: 'music' }); }
  let song = 0, step = 0;
  function startMusic() {
    if (music) return; const sg = () => SONGS[song];
    const run = () => { if (!document.hidden) sg().play(step++); if (step >= 128) { step = 0; song = (song + 1) % SONGS.length; clearInterval(music); music = setInterval(run, sg().ms); } };
    music = setInterval(run, sg().ms);
  }

  return {
    unlock() { ensure(); },
    start() { if (!ensure()) return; started = true; startAmb(); startMusic(); purrNode(); purrLevel(); },
    pause() { clearInterval(music); music = null; if (amb) { clearInterval(amb.iv); try { amb.s.stop(); } catch {} amb = null; } rubStop(); },
    setVol(v) { vol = { ...v }; applyVol(); },
    tap() { tone(880, .06, { type: 'triangle', v: .06 }); tone(1320, .05, { v: .02, at: .02 }); },
    meow,
    petStart() { petOn = true; purrNode(); purrLevel(); },
    petEnd() { petOn = false; purrLevel(); },
    setSleepy(v) { sleepy = v; purrNode(); purrLevel(); },
    setPlaying(v) { playing = v; purrNode(); purrLevel(); },
    purrBurst() { purrNode(); petOn = true; purrLevel(); setTimeout(() => { petOn = false; purrLevel(); }, 2200); },
    levelUp() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, .5, { type: 'triangle', v: .08, at: i * .09 }); }); setTimeout(() => meow(1.15), 500); },
    toyTap(kind) { const r = RUB[kind]; if (!r) return; if (kind === 'bubble') ev.pop(.6); else if (kind === 'slime') ev.squelch(); else noise(.15, { type: r.type, f: r.f, q: r.q, v: .25 }); },
    rub, rubStop, ev,
  };
}
