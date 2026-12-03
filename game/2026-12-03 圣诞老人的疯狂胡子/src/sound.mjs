// Web Audio 合成：八音盒配乐 + 雪橇铃 + 各种音效（铃铛、剪刀、吱吱、火车汽笛、圣诞老人“吼吼”）
export function makeSound(muted0 = false) {
  let ac = null, master = null, musicBus = null, fxBus = null, noiseBuf = null, muted = muted0, timer = null, next = 0, step = 0, hidden = false;
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (ac) return true;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = muted ? 0 : .9;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
      master.connect(comp); comp.connect(ac.destination);
      musicBus = ac.createGain(); musicBus.gain.value = .32; musicBus.connect(master);
      fxBus = ac.createGain(); fxBus.gain.value = .8; fxBus.connect(master);
      // 小混响（短延迟回声）
      const dl = ac.createDelay(); dl.delayTime.value = .19; const fb = ac.createGain(); fb.gain.value = .22; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
      musicBus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch { ac = null; return false; }
  }
  function unlock() { if (!ensure()) return; if (ac.state !== 'running') ac.resume().catch(() => {}); if (!timer) startMusic(); }

  function env(g, t, a, peak, d) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function osc(type, f, t, a, peak, d, dest = fxBus, detune = 0) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    env(g, t, a, peak, d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + d + .05); return o;
  }
  function noise(t, d, peak, type, f, q = 1, dest = fxBus) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 1 + Math.random() * .2;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    const g = ac.createGain(); env(g, t, .003, peak, d); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * .5); s.stop(t + d + .05); return fl;
  }
  // 铃（不和谐泛音）
  function bell(f, t, peak = .2, d = 1.2, dest = fxBus) {
    [[1, 1], [2.76, .45], [5.4, .22], [8.93, .1]].forEach(([r, a], i) => osc('sine', f * r, t, .002, peak * a, d / (1 + i * .9), dest));
  }
  // 简单共振峰人声（“吼”）
  function voice(t, f0, f1, dur, vowel = 'o', peak = .22) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 6; vg.gain.value = 4; vib.connect(vg); vg.connect(o.frequency);
    const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .03); g.gain.setValueAtTime(peak, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    const F = { o: [450, 800, 2830], a: [730, 1090, 2440], u: [325, 700, 2530], e: [530, 1840, 2480] }[vowel];
    F.forEach((fr, i) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = 6 + i * 3; const bg = ac.createGain(); bg.gain.value = [1, .5, .18][i]; o.connect(b); b.connect(bg); bg.connect(g); });
    g.connect(fxBus); o.start(t); vib.start(t); o.stop(t + dur + .05); vib.stop(t + dur + .05);
  }

  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
  let jingleI = 0;
  function fx(name, arg) {
    if (!ac || muted || hidden) return; const t = ac.currentTime + .005;
    switch (name) {
      case 'jingle': { // 拖胡子时铃铛叮当
        const m = PENTA[(jingleI = (jingleI + 1 + (Math.random() < .3 ? 1 : 0)) % PENTA.length)];
        bell(midi(m + 12), t, .045, .5); noise(t, .06, .05, 'bandpass', 8000, 2); break;
      }
      case 'grab': osc('sine', 520, t, .005, .15, .08); osc('sine', 780, t + .04, .005, .12, .12); noise(t, .05, .06, 'bandpass', 7000, 2); break;
      case 'gift': [84, 88, 91, 96].forEach((m, i) => bell(midi(m), t + i * .06, .14, .9)); noise(t, .25, .05, 'highpass', 9000); break;
      case 'gold': [84, 88, 91, 96, 100, 103].forEach((m, i) => bell(midi(m), t + i * .055, .15, 1.2)); for (let i = 0; i < 6; i++) bell(midi(103 + (i % 3) * 2), t + .4 + i * .05, .05, .5); break;
      case 'fly': { const f = noise(t, .35, .09, 'bandpass', 1200, 3); f.frequency.exponentialRampToValueAtTime(4500, t + .3); break; }
      case 'sack': osc('sine', 140, t, .005, .25, .18); noise(t, .12, .08, 'lowpass', 900); bell(midi(91), t + .05, .06, .5); break;
      case 'snip': for (let i = 0; i < 2; i++) { noise(t + i * .09, .05, .3, 'highpass', 4000 + i * 1500); osc('square', 2600 - i * 400, t + i * .09, .001, .04, .03); } break;
      case 'squeak': [0, .14].forEach(d => { const o = osc('sine', 1800, t + d, .01, .12, .1); o.frequency.exponentialRampToValueAtTime(2900, t + d + .05); o.frequency.exponentialRampToValueAtTime(1600, t + d + .1); }); break;
      case 'toot': [0, .22].forEach(d => { for (const f of [620, 780]) { const o = osc('triangle', f, t + d, .02, .09, .25); o.frequency.linearRampToValueAtTime(f * .97, t + d + .25); } }); noise(t, .3, .05, 'lowpass', 600); break;
      case 'thud': { const o = osc('sine', 160, t, .004, .4, .22); o.frequency.exponentialRampToValueAtTime(55, t + .2); noise(t, .1, .15, 'lowpass', 500); break; }
      case 'whirr': { const o = osc('sawtooth', 300, t, .02, .06, .4); o.frequency.exponentialRampToValueAtTime(900, t + .35); noise(t, .35, .05, 'bandpass', 2500, 4); break; }
      case 'zap': { const o = osc('sawtooth', 1400, t, .002, .09, .25); o.frequency.exponentialRampToValueAtTime(160, t + .25); osc('square', 90, t, .002, .05, .2); break; }
      case 'ouch': voice(t, 260, 420, .35, 'a', .2); break;
      case 'ho': [0, .26, .52].forEach((d, i) => voice(t + d, 118 - i * 4, 104 - i * 4, .2, 'o', .25)); break;
      case 'hoBig': [0, .24, .48].forEach((d, i) => voice(t + d, 125, 110, .22, 'o', .28)); [72, 76, 79, 84].forEach((m, i) => bell(midi(m + 12), t + .1 + i * .08, .08, 1)); break;
      case 'taut': { const o = osc('sine', 180, t, .005, .2, .3); o.frequency.setValueAtTime(180, t); o.frequency.linearRampToValueAtTime(240, t + .08); o.frequency.linearRampToValueAtTime(170, t + .3); voice(t, 160, 150, .25, 'u', .1); break; }
      case 'blocked': osc('sine', 300, t, .003, .06, .06); break;
      case 'zip': { const f = noise(t, .3, .12, 'bandpass', 3000, 4); f.frequency.exponentialRampToValueAtTime(500, t + .28); osc('sine', 900, t, .01, .05, .25).frequency.exponentialRampToValueAtTime(300, t + .25); break; }
      case 'rewind': { const f = noise(t, .14, .07, 'bandpass', 2500, 5); f.frequency.exponentialRampToValueAtTime(900, t + .12); break; }
      case 'door': { const o = osc('sawtooth', 90, t, .05, .05, .5); o.frequency.linearRampToValueAtTime(140, t + .2); o.frequency.linearRampToValueAtTime(80, t + .5); [72, 76, 79, 84, 88].forEach((m, i) => bell(midi(m), t + .25 + i * .07, .13, 1.4)); break; }
      case 'star': bell(midi(84 + (arg || 0) * 4), t, .16, 1); osc('triangle', midi(72 + (arg || 0) * 4), t, .005, .08, .4); break;
      case 'sad': [67, 64, 60].forEach((m, i) => osc('triangle', midi(m), t + i * .16, .01, .1, .35)); break;
      case 'click': osc('sine', 880, t, .002, .08, .05); break;
      case 'wake': voice(t, 140, 200, .3, 'e', .18); break;
    }
  }

  // ---------- 配乐 ----------
  const MEL = [72, 76, 79, 76, 74, 72, 74, 76, 76, 0, 81, 79, 76, 0, 72, 0, 77, 76, 74, 72, 69, 72, 74, 77, 79, 0, 74, 0, 71, 74, 79, 0,
    84, 83, 81, 79, 76, 79, 81, 79, 76, 0, 71, 74, 76, 0, 79, 0, 77, 81, 84, 81, 77, 76, 74, 72, 74, 0, 79, 77, 74, 71, 72, 0];
  const CH = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59], [48, 55, 64], [40, 47, 55], [41, 48, 57], [43, 50, 59]];
  const BEAT = 60 / 96 / 2;
  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime - .2) next = ac.currentTime + .05;
    while (next < ac.currentTime + .25) {
      const i = step % MEL.length, bar = Math.floor(i / 8), m = MEL[i];
      if (!muted && !hidden) {
        if (m) { bell(midi(m), next, .07, .7, musicBus); osc('sine', midi(m), next, .004, .05, .3, musicBus); }
        if (i % 8 === 0) for (const n of CH[bar]) { const o = osc('triangle', midi(n), next, .08, .028, BEAT * 7.5, musicBus); }
        if (i % 4 === 0) osc('sine', midi(CH[bar][0] - 12), next, .01, .09, BEAT * 3, musicBus);
        if (i % 2 === 1) noise(next, .05, .025, 'bandpass', 9000, 3, musicBus); // 雪橇铃沙沙
      }
      step++; next += BEAT;
    }
  }
  function startMusic() { if (!ac) return; next = ac.currentTime + .1; timer = setInterval(tick, 80); }

  function setMuted(v) { muted = v; if (master) master.gain.setTargetAtTime(v ? 0 : .9, ac.currentTime, .05); }
  function visibility(h) { hidden = h; if (!ac) return; if (h) ac.suspend?.().catch(() => {}); else ac.resume?.().catch(() => {}); }
  return { unlock, fx, setMuted, visibility, get muted() { return muted; } };
}
