// audio.js —— 122/132/138 BPM 午夜监控室多轨同步合成器 + 10夜全套机制音效

const MUTE_STORAGE_KEY = 'midnight-cam-beatbox-v3-muted';

const DAY_BPM = 122;
const NIGHT_BPM = 132;
const TURBO_BPM = 138;

const N = {
  C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, G2: 98.0, Ab2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Gb4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Gb5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33,
};

const BOX_DAY = [
  N.G4, 0, N.E4, 0, N.C5, 0, N.G4, N.A4, N.G4, 0, N.E4, 0, N.D4, 0, N.G4, 0,
  N.A4, 0, N.F4, 0, N.D5, 0, N.C5, N.B4, N.G4, 0, N.E4, 0, N.C5, 0, 0, 0,
];
const BOX_NIGHT = [
  N.G4, 0, N.Eb4, 0, N.C5, 0, N.Gb4, N.G4, N.Eb4, 0, N.D4, 0, N.C4, 0, N.G4, 0,
  N.Ab4, 0, N.G4, 0, N.Gb4, 0, N.F4, N.Eb4, N.D4, 0, N.B3, 0, N.C4, 0, 0, 0,
];

const FOX_DAY = [
  0, 0, N.C5, N.D5, 0, N.E5, 0, N.G5, 0, N.E5, N.D5, 0, N.C5, 0, N.A4, 0,
  0, 0, N.D5, N.E5, 0, N.G5, 0, N.A5, 0, N.G5, N.E5, N.D5, N.C5, 0, 0, 0,
];
const FOX_NIGHT = [
  0, N.C5, 0, N.Eb5, 0, N.Gb5, N.G5, 0, N.Eb5, 0, N.D5, N.C5, 0, N.G4, 0, 0,
  0, N.Ab4, 0, N.G4, 0, N.C5, N.Eb5, 0, N.G5, 0, N.Gb5, N.F5, N.Eb5, 0, 0, 0,
];

const RABBIT_DAY = [
  N.C2, 0, N.C3, 0, N.G2, 0, N.C3, N.E2, N.F2, 0, N.F3, 0, N.G2, 0, N.G3, 0,
  N.A2, 0, N.A3, 0, N.E2, 0, N.A2, N.G2, N.F2, 0, N.G2, 0, N.C3, 0, N.G2, 0,
];
const RABBIT_NIGHT = [
  N.C2, N.C2, N.C3, 0, N.Eb2, 0, N.G2, 0, N.Ab2, 0, N.G2, N.Gb2, N.F2, 0, N.G2, 0,
  N.C2, 0, N.C3, N.Bb2, N.Ab2, 0, N.G2, 0, N.F2, N.Eb2, N.D2, 0, N.G2, 0, N.B2, 0,
];

const CAT_DAY = [
  N.C2, 0, 0, N.G2, 0, 0, N.A2, 0, N.F2, 0, 0, N.C2, N.G2, 0, 0, 0,
  N.A2, 0, 0, N.E2, 0, 0, N.F2, 0, N.G2, 0, N.A2, 0, N.G2, 0, 0, 0,
];
const CAT_NIGHT = [
  N.C2, 0, 0, N.Eb2, 0, 0, N.Gb2, 0, N.G2, 0, 0, N.F2, N.Eb2, 0, N.D2, 0,
  N.C2, 0, 0, N.Ab2, 0, 0, N.G2, 0, N.Gb2, 0, N.F2, 0, N.G2, 0, N.B2, 0,
];

export function createBeatboxAudio({ muteKey = MUTE_STORAGE_KEY } = {}) {
  const readMuted = () => {
    try {
      return localStorage.getItem(muteKey) === '1';
    } catch {
      return false;
    }
  };

  let muted = readMuted();
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let noiseBuf = null;

  let running = false;
  let timer = null;
  let step = 0;
  let nextAt = 0;
  let onBeatCallback = null;

  let activeChars = new Set();
  let isMidnight = false;
  let isTurbo = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
      } catch {
        return null;
      }
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.ratio.value = 5;
      master = ctx.createGain();
      master.gain.value = 0.88;
      master.connect(comp).connect(ctx.destination);

      musicBus = ctx.createGain();
      musicBus.gain.value = 0.62;
      musicBus.connect(master);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.98;
      sfxBus.connect(master);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0, detune = 0, bus } = {}) {
    if (!ensure()) return;
    const t = at > 0 ? at : ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (detune) o.detune.setValueAtTime(detune, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, { vol = 0.2, at = 0, type = 'highpass', freq = 3000, to = 0, q = 1, bus } = {}) {
    if (!ensure()) return;
    const t = at > 0 ? at : ctx.currentTime;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus || sfxBus);
    s.start(t, Math.random() * 0.45);
    s.stop(t + dur + 0.03);
  }

  function scheduleStep(s, t, sixteenth) {
    const step32 = s % 32;
    const step16 = s % 16;

    if (activeChars.size === 0) {
      if (step16 % 4 === 0) {
        noise(0.03, { vol: isMidnight ? 0.06 : 0.035, at: t, type: 'bandpass', freq: 900, q: 3, bus: musicBus });
      }
      return;
    }

    if (activeChars.has('bear')) {
      const hit = isMidnight
        ? (step16 === 0 || step16 === 3 || step16 === 6 || step16 === 10 || step16 === 12)
        : (step16 % 4 === 0 || step16 === 14);
      if (hit) {
        tone(isMidnight ? 132 : 150, isMidnight ? 0.22 : 0.16, {
          type: isMidnight ? 'triangle' : 'sine',
          slide: isMidnight ? 35 : 45,
          vol: isMidnight ? 0.56 : 0.48,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('rooster')) {
      if (step16 === 4 || step16 === 12) {
        noise(0.11, { vol: isMidnight ? 0.34 : 0.26, at: t, type: 'bandpass', freq: isMidnight ? 1700 : 2200, q: 1.1, bus: musicBus });
        tone(isMidnight ? 185 : 225, 0.07, { type: 'triangle', slide: 110, vol: 0.16, at: t, bus: musicBus });
      }
      if (isMidnight ? (step16 % 2 === 1 || step16 === 14 || step16 === 15) : step16 % 2 === 1) {
        noise(0.038, { vol: step16 % 4 === 2 ? 0.14 : 0.09, at: t, type: 'highpass', freq: 7200, bus: musicBus });
      }
    }

    if (activeChars.has('rabbit')) {
      const f = (isMidnight ? RABBIT_NIGHT : RABBIT_DAY)[step32];
      if (f) {
        tone(f, sixteenth * 1.65, {
          type: isMidnight ? 'sawtooth' : 'triangle',
          vol: isMidnight ? 0.17 : 0.28,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('cat')) {
      const f = (isMidnight ? CAT_NIGHT : CAT_DAY)[step32];
      if (f) {
        tone(f, sixteenth * 2.5, {
          type: 'sawtooth',
          slide: isMidnight ? f * 0.92 : f * 1.03,
          vol: isMidnight ? 0.18 : 0.14,
          at: t,
          bus: musicBus,
        });
        tone(f * 0.5, sixteenth * 2.5, {
          type: 'sine',
          vol: 0.24,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('box')) {
      const f = (isMidnight ? BOX_NIGHT : BOX_DAY)[step32];
      if (f) {
        tone(f, sixteenth * 2.4, {
          type: 'sine',
          vol: 0.22,
          detune: isMidnight ? -26 : 0,
          at: t,
          bus: musicBus,
        });
        tone(f * 2, sixteenth * 1.1, {
          type: 'triangle',
          vol: 0.08,
          detune: isMidnight ? 19 : 0,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('fox')) {
      const f = (isMidnight ? FOX_NIGHT : FOX_DAY)[step32];
      if (f) {
        tone(f, sixteenth * 1.7, {
          type: isMidnight ? 'square' : 'sawtooth',
          vol: isMidnight ? 0.1 : 0.11,
          detune: isMidnight ? 12 : 4,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('tv')) {
      if (step16 === 2 || step16 === 7 || step16 === 11 || (isMidnight && step16 === 15)) {
        noise(0.055, {
          vol: isMidnight ? 0.22 : 0.14,
          at: t,
          type: 'bandpass',
          freq: isMidnight ? 2800 : 1800,
          to: isMidnight ? 600 : 3400,
          q: 3,
          bus: musicBus,
        });
        tone(isMidnight ? 920 : 1320, 0.045, {
          type: 'square',
          slide: isMidnight ? 440 : 1760,
          vol: 0.06,
          at: t,
          bus: musicBus,
        });
      }
    }

    if (activeChars.has('clown')) {
      if (step16 === 4 || step16 === 12 || (isMidnight && step16 === 14)) {
        noise(0.09, { vol: 0.24, at: t, type: 'bandpass', freq: 1450, q: 1.5, bus: musicBus });
      }
      if (step32 === 6 || step32 === 8 || step32 === 22 || step32 === 24) {
        const base = isMidnight ? 520 : 680;
        tone(base, 0.08, {
          type: 'triangle',
          slide: isMidnight ? 310 : 880,
          vol: 0.14,
          at: t,
          bus: musicBus,
        });
      }
    }
  }

  function tickScheduler() {
    if (!running || !ctx) return;
    const bpm = isMidnight ? (isTurbo ? TURBO_BPM : NIGHT_BPM) : DAY_BPM;
    const sixteenth = 60 / bpm / 4;
    while (nextAt < ctx.currentTime + 0.14) {
      const currentStep = step;
      scheduleStep(currentStep, nextAt, sixteenth);
      if (onBeatCallback && currentStep % 4 === 0) {
        const delayMs = Math.max(0, (nextAt - ctx.currentTime) * 1000);
        setTimeout(() => {
          if (running && onBeatCallback) onBeatCallback(currentStep);
        }, delayMs);
      }
      nextAt += sixteenth;
      step += 1;
    }
  }

  const sfx = {
    place() {
      const now = ctx?.currentTime || 0;
      noise(0.045, { type: 'bandpass', freq: 2600, q: 2, vol: 0.18, at: now });
      tone(380, 0.08, { type: 'triangle', slide: 720, vol: 0.2, at: now });
    },
    remove() {
      noise(0.04, { type: 'highpass', freq: 1800, vol: 0.14 });
      tone(520, 0.09, { type: 'triangle', slide: 240, vol: 0.15 });
    },
    tap() {
      tone(680, 0.05, { type: 'triangle', vol: 0.11 });
    },
    cool() {
      const now = ctx?.currentTime || 0;
      noise(0.06, { type: 'highpass', freq: 3800, vol: 0.28, at: now });
      tone(980, 0.09, { type: 'sine', slide: 420, vol: 0.16, at: now });
    },
    save(urgent) {
      const now = ctx?.currentTime || 0;
      tone(130, 0.22, { type: 'triangle', slide: 44, vol: 0.42, at: now });
      noise(0.11, { type: 'lowpass', freq: 1100, vol: 0.34, at: now });
      tone(urgent ? 1175 : 880, 0.14, { type: 'triangle', vol: 0.18, at: now + 0.05 });
      if (urgent) tone(1568, 0.18, { type: 'sine', vol: 0.16, at: now + 0.11 });
    },
    staticJam() {
      noise(0.2, { type: 'bandpass', freq: 3200, to: 1100, q: 1.5, vol: 0.25 });
    },
    fixSignal() {
      const now = ctx?.currentTime || 0;
      tone(660, 0.06, { type: 'sine', vol: 0.16, at: now });
      tone(1100, 0.09, { type: 'sine', vol: 0.18, at: now + 0.055 });
    },
    phantomTrap() {
      const now = ctx?.currentTime || 0;
      tone(320, 0.35, { type: 'sawtooth', slide: 95, vol: 0.24, at: now });
      noise(0.28, { type: 'bandpass', freq: 2400, to: 420, q: 2, vol: 0.3, at: now });
    },
    roam() {
      const now = ctx?.currentTime || 0;
      tone(95, 0.07, { type: 'triangle', slide: 55, vol: 0.2, at: now });
      tone(110, 0.07, { type: 'triangle', slide: 60, vol: 0.18, at: now + 0.09 });
    },
    lowPower() {
      const now = ctx?.currentTime || 0;
      tone(240, 0.09, { type: 'square', vol: 0.1, at: now });
      tone(180, 0.12, { type: 'square', vol: 0.1, at: now + 0.1 });
    },
    overload() {
      const now = ctx?.currentTime || 0;
      tone(110, 0.11, { type: 'sawtooth', slide: 70, vol: 0.22, at: now });
      tone(880, 0.07, { type: 'square', vol: 0.08, at: now + 0.02 });
      tone(660, 0.08, { type: 'square', vol: 0.08, at: now + 0.11 });
    },
    midnight(on) {
      const now = ctx?.currentTime || 0;
      if (on) {
        tone(196, 0.75, { type: 'sine', vol: 0.32, at: now });
        tone(392, 0.65, { type: 'triangle', detune: -14, vol: 0.14, at: now });
        noise(0.32, { type: 'bandpass', freq: 2200, to: 380, q: 2, vol: 0.32, at: now + 0.04 });
      } else {
        tone(523.25, 0.15, { type: 'triangle', vol: 0.16, at: now });
        tone(783.99, 0.2, { type: 'triangle', vol: 0.18, at: now + 0.08 });
      }
    },
    blast() {
      const now = ctx?.currentTime || 0;
      tone(130, 0.3, { type: 'sawtooth', slide: 42, vol: 0.36, at: now });
      noise(0.28, { type: 'lowpass', freq: 1100, vol: 0.38, at: now });
    },
    jumpscare() {
      const now = ctx?.currentTime || 0;
      tone(210, 0.55, { type: 'sawtooth', slide: 980, vol: 0.3, at: now });
      tone(295, 0.55, { type: 'square', slide: 120, vol: 0.22, at: now });
      noise(0.52, { type: 'bandpass', freq: 1500, to: 4400, q: 1.1, vol: 0.34, at: now });
    },
    win() {
      const now = ctx?.currentTime || 0;
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        tone(f, 0.38, { type: 'triangle', vol: 0.2, at: now + i * 0.14 });
      });
    },
    fail() {
      const now = ctx?.currentTime || 0;
      [330, 293.66, 246.94, 196].forEach((f, i) => {
        tone(f, 0.28, { type: 'triangle', vol: 0.16, at: now + i * 0.12 });
      });
    },
  };

  function start() {
    if (!ensure()) return;
    if (running) return;
    running = true;
    step = 0;
    nextAt = ctx.currentTime + 0.05;
    tickScheduler();
    timer = setInterval(tickScheduler, 40);
  }

  function stop() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function syncStage(charIds, midnight, turbo = false) {
    activeChars = new Set(charIds || []);
    isMidnight = Boolean(midnight);
    isTurbo = Boolean(turbo);
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(muteKey, muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (muted) {
      stop();
      if (ctx) {
        try {
          ctx.close();
        } catch {
          // ignore
        }
        ctx = null;
      }
    } else {
      start();
    }
    return muted;
  }

  return {
    unlock() {
      if (ensure()) start();
    },
    start,
    stop,
    syncStage,
    toggleMute,
    isMuted: () => muted,
    setOnBeat(fn) {
      onBeatCallback = fn;
    },
    sfx,
  };
}
