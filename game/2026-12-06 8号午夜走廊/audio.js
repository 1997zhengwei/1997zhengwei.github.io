// audio.js —— 《8号午夜走廊 3D》电影级动态恐怖氛围 BGM + 脚步/心跳/贴脸音效引擎（零外部音频文件）

const MUTE_KEY = 'exit8-midnight-v1-muted';

// 原创暗黑游乐场八音盒旋律（C 小调，带经典诡异小二度/三全音张力，32 步循环）
const N = {
  C2: 65.41, G1: 49.0, Ab1: 51.91, F1: 43.65,
  C3: 130.81, G2: 98.0, Ab2: 103.83, Eb3: 155.56,
  C4: 261.63, D4: 293.66, Eb4: 311.13, F4: 349.23, Gb4: 369.99, G4: 392.0, Ab4: 415.3, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, F5: 698.46, Gb5: 739.99, G5: 783.99, Ab5: 830.61, B5: 987.77,
};

// 基准间温和略带怀旧的游乐场八音盒
const BASELINE_MELODY = [
  N.G5, 0, N.Eb5, 0, N.C5, 0, N.D5, 0,
  N.Eb5, 0, N.G5, 0, N.F5, 0, N.D5, 0,
  N.C5, 0, N.Eb5, 0, N.G5, 0, N.F5, 0,
  N.Eb5, 0, N.D5, 0, N.C5, 0, 0, 0,
];

// 巡逻期诡异失谐暗黑八音盒（融入 Gb 增四度与 B4 导音，毛骨悚然又洗脑）
const PATROL_MELODY = [
  N.G5, 0, N.Eb5, 0, N.C5, 0, N.B4, 0,
  N.C5, 0, N.Gb5, 0, N.G5, 0, 0, 0,
  N.Ab5, 0, N.G5, 0, N.Gb5, 0, N.F5, 0,
  N.Eb5, 0, N.D5, 0, N.B4, 0, N.C5, 0,
];

// 低音悬疑铺底和弦根音（每 8 步切一次）
const BASS_ROOTS = [N.C2, N.Ab1, N.F1, N.G1];

export function createCorridorAudio({ muteKey = MUTE_KEY } = {}) {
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
  let sfxBus = null;
  let musicBus = null;
  let echoSend = null;
  let ambBus = null;
  let ambNodes = null;
  let noiseBuf = null;

  let running = false;
  let schedTimer = null;
  let step = 0;
  let nextAt = 0;

  // 动态情绪状态（由 game.js 实时同步）
  let mood = {
    phase: 'baseline', // baseline | active | reveal | jumpscare | won | lost
    tension: 0,        // 0..1 随走廊层数与夜数递增
    nightId: 1,
    urgent: false,
  };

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
      comp.threshold.value = -14;
      comp.ratio.value = 4.5;

      master = ctx.createGain();
      master.gain.value = 0.88;
      master.connect(comp).connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.96;
      sfxBus.connect(master);

      musicBus = ctx.createGain();
      musicBus.gain.value = 0.62;
      musicBus.connect(master);

      // 走廊空间回声总线（模拟空荡瓷砖走廊的阴森残响！）
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.34;
      const fb = ctx.createGain();
      fb.gain.value = 0.36;
      const echoLP = ctx.createBiquadFilter();
      echoLP.type = 'lowpass';
      echoLP.frequency.value = 2100;
      echoSend = ctx.createGain();
      echoSend.gain.value = 0.42;

      echoSend.connect(delay);
      delay.connect(echoLP);
      echoLP.connect(fb);
      fb.connect(delay);
      echoLP.connect(musicBus);

      ambBus = ctx.createGain();
      ambBus.gain.value = 0.085;
      ambBus.connect(master);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function startAmbience() {
    if (!ensure() || ambNodes) return;
    // 深夜空走廊呼吸感 Sub Drone + 极轻老旧荧光灯管嗡鸣
    const drone = ctx.createOscillator();
    const drone2 = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    drone.type = 'sawtooth';
    drone.frequency.value = 65.41; // C2
    drone2.type = 'triangle';
    drone2.frequency.value = 98.35; // G2 微失谐营造不稳定空旷感

    filter.type = 'lowpass';
    filter.frequency.value = 160;
    filter.Q.value = 2.2;

    lfo.type = 'sine';
    lfo.frequency.value = 0.14; // 7 秒一次缓慢呼吸
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain).connect(filter.frequency);

    drone.connect(filter);
    drone2.connect(filter);
    filter.connect(ambBus);

    drone.start();
    drone2.start();
    lfo.start();
    ambNodes = { drone, drone2, lfo, filter };
  }

  function stopAmbience() {
    if (!ambNodes) return;
    try {
      ambNodes.drone.stop();
      ambNodes.drone2.stop();
      ambNodes.lfo.stop();
    } catch {
      // ignore
    }
    ambNodes = null;
  }

  // 合成带空间回声的复古八音盒音符
  function playMusicBoxNote(freq, at, dur, detuneCents = 0, vol = 0.17) {
    if (!ctx) return;
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const g = ctx.createGain();

    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, at);
    o1.detune.setValueAtTime(detuneCents, at);

    // 金属弹片高次泛音
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(freq * 2, at);
    o2.detune.setValueAtTime(detuneCents - 8, at);

    const g2 = ctx.createGain();
    g2.gain.value = 0.24;

    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);

    o1.connect(g);
    o2.connect(g2).connect(g);
    g.connect(musicBus);
    g.connect(echoSend);

    o1.start(at);
    o2.start(at);
    o1.stop(at + dur + 0.04);
    o2.stop(at + dur + 0.04);
  }

  // 低沉悬疑大提琴/合成贝斯长音
  function playDarkPad(freq, at, dur, vol = 0.14) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, at);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(240 + mood.tension * 180, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(f).connect(g).connect(musicBus);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  // 空旷走廊机械挂钟滴答声
  function playClockTick(at, accent) {
    if (!ctx) return;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = accent ? 2400 : 1750;
    f.Q.value = 6;
    g.gain.setValueAtTime(accent ? 0.075 : 0.045, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.032);
    s.connect(f).connect(g).connect(musicBus);
    g.connect(echoSend);
    s.start(at, Math.random() * 0.4);
    s.stop(at + 0.04);
  }

  // 偶发的远处金属风管回声（增强 3D 走廊临场感）
  function playDistantCreak(at) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160 + Math.random() * 90, at);
    o.frequency.exponentialRampToValueAtTime(75, at + 0.7);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(0.035, at + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.72);
    o.connect(g).connect(echoSend);
    o.start(at);
    o.stop(at + 0.75);
  }

  function scheduleMusic() {
    if (!running || !ctx) return;
    if (mood.phase === 'jumpscare' || mood.phase === 'won' || mood.phase === 'lost') return;

    // 越紧张节奏微微加快（基础 74 BPM -> 94 BPM）
    const bpm = mood.phase === 'baseline'
      ? 74
      : 78 + mood.tension * 14 + (mood.urgent ? 10 : 0);
    const eighth = 60 / bpm / 2;

    while (nextAt < ctx.currentTime + 0.18) {
      const s = step % 32;
      const t = nextAt;

      // 1. 复古八音盒主旋律（随层数与夜数轻微失谐变诡异）
      const melody = mood.phase === 'baseline' ? BASELINE_MELODY : PATROL_MELODY;
      const freq = melody[s];
      if (freq) {
        const eerieDetune =
          mood.phase === 'baseline'
            ? -4
            : -10 - mood.tension * 22 + Math.sin(step * 0.9) * (6 + mood.tension * 12);
        playMusicBoxNote(freq, t, eighth * 2.4, eerieDetune, mood.phase === 'baseline' ? 0.15 : 0.17);
      }

      // 2. 低沉悬疑铺底长音（每 8 步一次）
      if (s % 8 === 0) {
        const root = BASS_ROOTS[Math.floor(s / 8) % 4];
        playDarkPad(root, t, eighth * 7.6, mood.phase === 'baseline' ? 0.08 : 0.13 + mood.tension * 0.07);
      }

      // 3. 遥远挂钟滴答（每 2 步一次，进入巡逻后出现）
      if (mood.phase === 'active' && s % 2 === 0) {
        playClockTick(t, s % 4 === 0);
      }

      // 4. 高张力阶段：不协和高音微颤（最后 4 秒或后半夜）
      if (mood.phase === 'active' && (mood.urgent || mood.tension > 0.65) && s % 8 === 4) {
        playMusicBoxNote(N.Gb5, t, eighth * 1.4, 24, 0.07);
      }

      // 5. 偶发远处风管轻响
      if (mood.phase === 'active' && s === 18 && Math.random() < 0.45) {
        playDistantCreak(t);
      }

      nextAt += eighth;
      step += 1;
    }
  }

  function startMusic() {
    if (!ensure()) return;
    startAmbience();
    if (running) return;
    running = true;
    step = 0;
    nextAt = ctx.currentTime + 0.06;
    scheduleMusic();
    schedTimer = setInterval(scheduleMusic, 55);
  }

  function stopMusic() {
    running = false;
    if (schedTimer) {
      clearInterval(schedTimer);
      schedTimer = null;
    }
    stopAmbience();
  }

  function tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, slide = 0 } = {}) {
    if (!ensure()) return;
    const t = at > 0 ? at : ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(sfxBus);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  function noise(dur, { vol = 0.2, at = 0, type = 'bandpass', freq = 1800, to = 0, q = 1.4 } = {}) {
    if (!ensure()) return;
    const t = at > 0 ? at : ctx.currentTime;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(Math.max(50, to), t + dur);
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus);
    s.start(t, Math.random() * 0.4);
    s.stop(t + dur + 0.03);
  }

  const sfx = {
    stepForward() {
      const now = ctx?.currentTime || 0;
      tone(110, 0.07, { type: 'triangle', slide: 55, vol: 0.25, at: now });
      noise(0.05, { type: 'lowpass', freq: 900, vol: 0.16, at: now });
      tone(118, 0.07, { type: 'triangle', slide: 58, vol: 0.23, at: now + 0.13 });
      tone(880, 0.09, { type: 'sine', vol: 0.11, at: now + 0.23 });
    },
    turnBack() {
      const now = ctx?.currentTime || 0;
      noise(0.15, { type: 'bandpass', freq: 1450, to: 420, q: 1.8, vol: 0.28, at: now });
      tone(145, 0.1, { type: 'triangle', slide: 62, vol: 0.28, at: now + 0.05 });
      tone(1046.5, 0.12, { type: 'triangle', vol: 0.13, at: now + 0.16 });
    },
    heartbeat() {
      const now = ctx?.currentTime || 0;
      tone(74, 0.12, { type: 'sine', slide: 36, vol: 0.38, at: now });
      tone(64, 0.12, { type: 'sine', slide: 32, vol: 0.28, at: now + 0.17 });
    },
    wrong() {
      const now = ctx?.currentTime || 0;
      tone(220, 0.26, { type: 'sawtooth', slide: 105, vol: 0.24, at: now });
      noise(0.2, { type: 'bandpass', freq: 2000, to: 460, vol: 0.26, at: now });
    },
    jumpscare() {
      const now = ctx?.currentTime || 0;
      tone(195, 0.58, { type: 'sawtooth', slide: 980, vol: 0.32, at: now });
      tone(295, 0.58, { type: 'square', slide: 112, vol: 0.24, at: now });
      noise(0.54, { type: 'bandpass', freq: 1500, to: 4500, q: 1.1, vol: 0.35, at: now });
    },
    // 断电拉闸声（看漏异常灯一黑的瞬间）
    powerCut() {
      const now = ctx?.currentTime || 0;
      tone(140, 0.14, { type: 'sawtooth', slide: 38, vol: 0.28, at: now });
      noise(0.08, { type: 'lowpass', freq: 700, vol: 0.24, at: now });
    },
    // 吉祥物待机关节轻微“咔哒”声（似动非动的瘆人感）
    jointClick() {
      const now = ctx?.currentTime || 0;
      noise(0.025, { type: 'bandpass', freq: 2400, q: 4, vol: 0.1, at: now });
      tone(320, 0.03, { type: 'triangle', slide: 180, vol: 0.07, at: now + 0.01 });
    },
    // 监控转场短暂雪花滋啦
    camStatic() {
      noise(0.14, { type: 'bandpass', freq: 3000, to: 1400, q: 1.2, vol: 0.12 });
    },
    // 6:00 AM 清晨明亮大调钟声 + 和弦（走出噩梦的释然感）
    win() {
      const now = ctx?.currentTime || 0;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        playMusicBoxNote(f, now + i * 0.13, 0.9, 0, 0.2);
      });
    },
    tap() {
      tone(720, 0.05, { type: 'triangle', vol: 0.1 });
    },
  };

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(muteKey, muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (muted) {
      stopMusic();
      if (ctx) {
        try {
          ctx.close();
        } catch {
          // ignore
        }
        ctx = null;
      }
    } else {
      startMusic();
    }
    return muted;
  }

  return {
    unlock() {
      startMusic();
    },
    stop: stopMusic,
    setMood(next) {
      mood = { ...mood, ...next };
      if (ambBus && ctx) {
        const targetAmb =
          mood.phase === 'jumpscare' || mood.phase === 'won'
            ? 0.01
            : 0.07 + mood.tension * 0.055;
        ambBus.gain.setTargetAtTime(targetAmb, ctx.currentTime, 0.25);
      }
    },
    toggleMute,
    isMuted: () => muted,
    sfx,
  };
}
