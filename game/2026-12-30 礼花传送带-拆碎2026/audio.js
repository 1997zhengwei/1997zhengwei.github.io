'use strict';
// 《礼花传送带：拆碎 2026》· V3.0 真 3D 跨年派对版 · 五声庆典 + 铭牌锣声 + 烟花升空 + 人群欢呼音频引擎

function createAudio() {
  let ac = null, master = null, comp = null, bgmBus = null, sfxBus = null;
  let noise = null, muted = false, mode = '', beat = 0, nextBeat = 0;

  function ensureNoise() {
    if (!ac || noise) return;
    noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 1.4), ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.7 + 0.25 * Math.sin(i * 0.019));
  }

  function open() {
    if (muted) return;
    try {
      if (!ac) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ac = new Ctx();
        comp = ac.createDynamicsCompressor();
        comp.threshold.value = -13;
        comp.knee.value = 18;
        comp.ratio.value = 5.5;
        comp.attack.value = 0.003;
        comp.release.value = 0.12;

        master = ac.createGain();
        master.gain.value = 0.42;
        bgmBus = ac.createGain();
        bgmBus.gain.value = 0.46;
        sfxBus = ac.createGain();
        sfxBus.gain.value = 0.94;

        bgmBus.connect(comp);
        sfxBus.connect(comp);
        comp.connect(master);
        master.connect(ac.destination);
        ensureNoise();
      }
      if (ac.state === 'suspended') ac.resume().catch(() => {});
    } catch (e) {}
  }

  function duck(amount = 0.2, hold = 0.24) {
    if (!ac || !bgmBus || muted || mode === 'pause' || mode === 'end') return;
    const now = ac.currentTime;
    bgmBus.gain.cancelScheduledValues(now);
    bgmBus.gain.setTargetAtTime(amount, now, 0.016);
    bgmBus.gain.setTargetAtTime(0.46, now + hold, 0.16);
  }

  function tone(f0, f1, delay, len, vol, kind = 'triangle', toBgm = false) {
    if (!ac || muted) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    const a = ac.currentTime + delay;
    o.type = kind;
    o.frequency.setValueAtTime(Math.max(100, f0), a);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(85, f1), a + len);
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(vol, a + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, a + len + 0.01);
    o.connect(g); g.connect(toBgm ? bgmBus : sfxBus);
    o.start(a); o.stop(a + len + 0.02);
  }

  function midi(n, delay = 0, len = 0.16, vol = 0.15, kind = 'triangle', bend = 0, toBgm = false) {
    const f = 440 * Math.pow(2, (n - 69) / 12);
    tone(f, bend ? f * Math.pow(2, bend / 12) : f, delay, len, vol, kind, toBgm);
  }

  function hiss(delay, len, hz, vol, q = 0.7, filterType = 'bandpass', toBgm = false) {
    if (!ac || muted) return;
    ensureNoise();
    const src = ac.createBufferSource();
    const f = ac.createBiquadFilter();
    const g = ac.createGain();
    const a = ac.currentTime + delay;
    src.buffer = noise;
    f.type = filterType;
    f.frequency.value = hz;
    f.Q.value = q;
    g.gain.setValueAtTime(Math.max(0.0001, vol), a);
    g.gain.exponentialRampToValueAtTime(0.0001, a + len);
    src.connect(f); f.connect(g); g.connect(toBgm ? bgmBus : sfxBus);
    src.start(a); src.stop(a + len + 0.02);
  }

  function music(m) {
    if (m === mode) return;
    mode = m; beat = 0; nextBeat = 0;
    if (ac && bgmBus) {
      const now = ac.currentTime;
      bgmBus.gain.cancelScheduledValues(now);
      bgmBus.gain.setTargetAtTime((muted || !m || m === 'pause' || m === 'end') ? 0.0001 : 0.46, now, 0.03);
    }
  }

  function run(act = 0) {
    if (!ac || muted || !['play', 'gala'].includes(mode) || ac.currentTime < nextBeat) return;
    const gala = mode === 'gala';
    const step = beat % 16;
    const bar = Math.floor(beat / 16) % 4;
    const tick = gala ? 0.175 : [0.150, 0.136, 0.125][act] || 0.14;
    nextBeat = Math.max(ac.currentTime + 0.035, nextBeat + tick);
    beat++;

    const roots = gala ? [50, 57, 55, 50] : [48, 53, 55, 48];
    const root = roots[bar];
    const pent = [0, 2, 4, 7, 9, 12, 14, 16];

    if (step % 4 === 0) {
      midi(root, 0, 0.26, 0.18, 'triangle', 0, true);
      tone(215, 96, 0, 0.09, 0.22, 'sine', true);
    }
    if (step % 4 === 2) hiss(0, 0.045, 5800, act > 0 || gala ? 0.07 : 0.045, 0.9, 'highpass', true);
    if (step % 4 === 2 || (gala && step % 4 === 0)) {
      for (const idx of [2, 3, 5]) midi(root + pent[idx], 0, gala ? 0.44 : 0.18, 0.052, 'triangle', 0, true);
    }
    const riff = gala
      ? [5, 4, 3, 2, 3, -1, 5, 6, 7, -1, 5, 4, 3, 4, 5, -1]
      : [3, 4, 5, -1, 3, 2, 0, -1, 2, 3, 4, 3, 2, -1, 3, -1];
    const pick = riff[(step + (bar % 2) * 4) % 16];
    if (pick >= 0) {
      midi(root + 12 + pent[pick], 0, gala ? 0.42 : 0.20, gala ? 0.145 : 0.105, 'triangle', 0, true);
      if (gala || act >= 1) midi(root + 24 + pent[pick], 0, 0.12, 0.035, 'sine', 0, true);
    }
  }

  function play(type, param = 0, delay = 0) {
    if (!ac || muted) return;

    if (type === 'shot') {
      const pent = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
      const f = 490 * Math.pow(2, pent[Math.abs(param | 0) % pent.length] / 12);
      tone(f * 1.24, f * 0.78, delay, 0.068, 0.16, 'triangle');
      tone(f * 2.0, f * 1.48, delay, 0.034, 0.065, 'sine');
      return;
    }

    if (type === 'pop') {
      const pent = [62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
      midi(pent[Math.abs(param | 0) % pent.length], delay, 0.095, 0.18, 'sine', 2);
      hiss(delay, 0.025, 3000, 0.06, 1.4);
      return;
    }

    // 方块变烟花在夜空轻盈炸开的清脆星爆音
    if (type === 'skyPop') {
      hiss(delay, 0.16, 2600 + (param % 4) * 500, 0.09, 0.85);
      midi(79 + (param % 5) * 2, delay, 0.14, 0.075, 'sine');
      return;
    }

    // 烦恼铭牌砸落/轰碎的喜庆大锣震响！
    if (type === 'gong') {
      duck(0.18, 0.35);
      tone(240, 118, delay, 0.42, 0.28, 'triangle');
      tone(520, 480, delay, 0.46, 0.16, 'sine');
      tone(790, 740, delay, 0.34, 0.11, 'sine');
      hiss(delay, 0.35, 1600, 0.20, 0.6);
      return;
    }

    if (type === 'launch') {
      tone(280, 720, delay, 0.095, 0.20, 'sine');
      hiss(delay, 0.055, 2200, 0.08, 0.9);
      return;
    }

    if (type === 'dock') { tone(380, 240, delay, 0.08, 0.16, 'triangle'); return; }
    if (type === 'retire') { midi(76, delay, 0.11, 0.14, 'triangle'); midi(83, delay + 0.045, 0.18, 0.16, 'sine'); return; }

    if (type === 'merge') {
      duck(0.18, 0.36);
      [60, 64, 67, 72, 76, 79, 84].forEach((k, i) => midi(k, delay + i * 0.036, 0.32, 0.16, 'triangle'));
      hiss(delay + 0.04, 0.25, 3400, 0.14, 0.8);
      return;
    }

    if (type === 'starBurst') {
      duck(0.20, 0.30);
      tone(290, 96, delay, 0.28, 0.30, 'triangle');
      hiss(delay, 0.32, 1850, 0.24, 0.6);
      [72, 76, 79, 84, 88].forEach((k, i) => midi(k, delay + 0.03 + i * 0.032, 0.26, 0.13, 'sine'));
      return;
    }

    if (type === 'milestone') {
      for (let i = 0; i < 5; i++) hiss(delay + i * 0.045, 0.055, 2400 + i * 520, 0.14, 1.1);
      [72, 74, 76, 79, 84].forEach((k, i) => midi(k, delay + i * 0.04, 0.24, 0.14, 'triangle'));
      return;
    }

    if (type === 'hongbao') { midi(83, delay, 0.08, 0.13, 'sine'); midi(88, delay + 0.05, 0.16, 0.14, 'triangle'); return; }
    if (type === 'starDrop') { midi(74, delay, 0.14, 0.18, 'triangle', -2); midi(69, delay + 0.12, 0.18, 0.18, 'triangle', -3); return; }
    if (type === 'warn') { midi(74, delay, 0.11, 0.17, 'triangle'); midi(71, delay + 0.12, 0.14, 0.17, 'triangle'); return; }
    if (type === 'hush') { tone(300, 200, delay, 0.12, 0.15, 'sine'); return; }

    if (type === 'win') {
      duck(0.15, 0.5);
      [60, 62, 64, 67, 69, 72, 76, 79, 84].forEach((k, i) => midi(k, delay + i * 0.068, 0.40, 0.18, 'triangle'));
      return;
    }

    if (type === 'jam') { [60, 56, 53].forEach((k, i) => midi(k, delay + i * 0.12, 0.28, 0.20, 'triangle', -3)); return; }
    if (type === 'boom') {
      tone(220 + (param % 5) * 14, 88, delay, 0.38, 0.24, 'sine');
      hiss(delay, 0.46, 420, 0.28, 0.6);
      for (let i = 0; i < 5; i++) hiss(delay + 0.06 + i * 0.07, 0.06, 3000 + i * 450, 0.06, 0.9);
      return;
    }
    if (type === 'bell') { for (const n of [50, 57, 62, 74, 81]) midi(n, delay, 1.65, 0.135, 'triangle'); return; }
    if (type === 'tick') midi(84, delay, 0.08, 0.15, 'sine');
  }

  return {
    open, play, run, music,
    sleep(hidden) { if (!ac) return; if (hidden) ac.suspend().catch(() => {}); else if (!muted) open(); },
    mute(v) { muted = !!v; if (!muted && ac) open(); if (ac && master) master.gain.setTargetAtTime(muted ? 0.0001 : 0.42, ac.currentTime, 0.015); }
  };
}
