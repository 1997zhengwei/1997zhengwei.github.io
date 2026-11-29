/**
 * audio.js — NIGHT BLADE 程序化 WebAudio 音效层（零音频文件、零外部依赖）
 *
 * 生命周期（与 audio-integration.md 一致）：
 *   - 首次 pointerdown 调 unlock() 才创建 / 恢复 AudioContext。
 *   - 静音偏好存 localStorage['nb-asmr-muted']；静音启动时**完全不创建** AudioContext。
 *   - 运行中按 M 静音：suspend 已有上下文，之后不再创建任何节点、不再 resume。
 *   - 切后台 pause() / resume()：停止连续声与 ambient，暂停上下文。
 *   - 不使用任何 JS 定时器（连续声/环境声都是常驻 WebAudio 节点），切后台无残留 timer。
 *
 * 测试：createAudio({contextFactory:()=>offlineCtx, enableAmbient:false}) 后调用各 sfx，
 *       用 OfflineAudioContext.startRendering() 计算 RMS 验证有输出且不外放。
 */

const MUTE_KEY = 'nb-asmr-muted';

/** 确定性噪声发生器（避免 Math.random，保证可复现）。 */
function seededNoise(seed = 0x4e424c41) {
  let a = seed >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296 * 2 - 1;
  };
}

/** 每种工具的连续声配置。 */
const CONTINUOUS = {
  brush:  { freq: 880,  q: 0.65, freqK: 620,  base: 0.055, speedK: 0.150, sub: 0.055 },
  cloth:  { freq: 3100, q: 0.55, freqK: 900,  base: 0.028, speedK: 0.085, sub: 0.020 },
  blower: { freq: 1350, q: 0.38, freqK: 480,  base: 0.070, speedK: 0.190, sub: 0.008 },
};

export function createAudio(opts = {}) {
  const muteKey = opts.muteKey || MUTE_KEY;
  const enableAmbient = opts.enableAmbient !== false;
  const makeContext = opts.contextFactory || (() => new (globalThis.AudioContext || globalThis.webkitAudioContext)());

  const readMuted = () => {
    try { return localStorage.getItem(muteKey) === '1'; } catch { return false; }
  };
  let muted = opts.muted !== undefined ? !!opts.muted : readMuted();
  let paused = false;
  let ctx = null, master, comp, sfxBus, ambBus, noiseBuf;
  let continuous = null, ambient = null;
  let tool = 'brush';
  let active = false, speed = 0;
  const rnd = seededNoise();                  // [-1,1]：白噪声样本
  const r01 = () => (rnd() + 1) * 0.5;       // [0,1)：随机起始偏移 / 随机音高
  const now = () => (globalThis.performance ? performance.now() : 0);
  let lastSqueak = -1e9, lastBurst = -1e9, lastDebris = -1e9;

  /* ---------------- 基础设施 ---------------- */

  function ensure() {
    if (muted) return null;                       // 静音：绝不创建 AudioContext
    if (paused) return null;
    if (!ctx) {
      try { ctx = makeContext(); } catch { return null; }
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      master = ctx.createGain(); master.gain.value = 0.9;
      master.connect(comp); comp.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(master);
      ambBus = ctx.createGain(); ambBus.gain.value = 0.9; ambBus.connect(master);

      // 2 秒确定性白噪声缓冲，循环使用
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = rnd();

      buildContinuous();
      if (enableAmbient) buildAmbient();
    }
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* OfflineAudioContext 无 resume */ }
    }
    return ctx;
  }

  function tone(freq, dur, { type = 'sine', vol = 0.12, at = 0, slide = 0, bus } = {}) {
    if (!ensure()) return;
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, { vol = 0.15, at = 0, type = 'highpass', freq = 3000, to = 0, q = 1, bus } = {}) {
    if (!ensure()) return;
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, r01() * 0.9 + 0.05); s.stop(t + dur + 0.02);
  }

  /* ---------------- 连续刷洗声（随移动速度变化） ---------------- */

  function buildContinuous() {
    // 主摩擦层：白噪声 → 带通 → 增益
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 880; bp.Q.value = 0.65;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(sfxBus);
    src.start();

    // 低频摩擦层：给软毛刷/纤维布「厚实」的摩擦感
    const sub = ctx.createBufferSource();
    sub.buffer = noiseBuf; sub.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
    const sg = ctx.createGain(); sg.gain.value = 0;
    sub.connect(lp); lp.connect(sg); sg.connect(sfxBus);
    sub.start();

    continuous = { src, bp, g, sub, sg };
    retarget(0);
  }

  function retarget(instant = 0.045) {
    if (!continuous || !ctx) return;
    const cfg = CONTINUOUS[tool] || CONTINUOUS.brush;
    const sf = Math.min(1, Math.max(0, speed / 9));
    const target = active ? cfg.base + cfg.speedK * sf : 0;
    const t = ctx.currentTime;
    continuous.g.gain.setTargetAtTime(target, t, instant);
    continuous.bp.frequency.setTargetAtTime(cfg.freq + cfg.freqK * sf, t, 0.07);
    continuous.bp.Q.setTargetAtTime(cfg.q, t, 0.07);
    continuous.sg.gain.setTargetAtTime(active ? cfg.sub * (0.35 + 0.65 * sf) : 0, t, 0.06);
  }

  /**
   * 每帧由 game.js 调用。
   * @param {boolean} isActive 指针是否按下并在键盘上
   * @param {number} speedU    移动速度（u/s），决定音量与音色
   */
  function setContinuous(isActive, speedU) {
    active = !!isActive;
    speed = Math.max(0, speedU || 0);
    if (muted || paused) return;
    // 关键：未解锁（尚无用户手势）且没有实际擦拭动作时，绝不创建 AudioContext。
    // 只有 unlock() / 手势事件触发的 sfx 才负责创建。
    if (!ctx) {
      if (!active) return;
      if (!ensure()) return;
    }
    retarget();
  }

  function setTool(next) {
    if (!TOOLS_SET.has(next)) return;
    tool = next;
    // 未解锁时只记录工具，不创建上下文
    if (muted || paused || !ctx) return;
    retarget(0.03);
  }
  const TOOLS_SET = new Set(['brush', 'cloth', 'blower']);

  /* ---------------- 低音量 ambient（替代 BGM，避免破坏 ASMR） ---------------- */

  function buildAmbient() {
    const nodes = [];
    // 房间底噪
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 190;
    const g = ctx.createGain(); g.gain.value = 0.020;
    src.connect(lp); lp.connect(g); g.connect(ambBus); src.start();
    nodes.push(src);
    // 极轻的电源 hum（两个不成整数倍的低频，形成缓慢拍频）
    [55, 82.4].forEach((f, i) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.value = i === 0 ? 0.006 : 0.0035;
      o.connect(og); og.connect(ambBus); o.start();
      nodes.push(o);
    });
    // 极慢的呼吸调制
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.11; lg.gain.value = 0.10;
    lfo.connect(lg); lg.connect(ambBus.gain); lfo.start();
    nodes.push(lfo);
    ambient = { nodes, bus: ambBus };
  }

  /* ---------------- 一次性音效 ---------------- */

  const sfx = {
    /** 工具切换 / UI 轻点：不同工具不同音高 */
    tap(which = 'ui') {
      if (muted || paused) return;
      const f = which === 'brush' ? 620 : which === 'cloth' ? 780 : which === 'blower' ? 940 : 700;
      tone(f, 0.07, { type: 'triangle', slide: f * 1.5, vol: 0.075 });
    },

    /** 纤维布 squeak：短促高频滑音，节流 220ms */
    squeak() {
      if (muted || paused || !ensure()) return;
      const t = now(); if (t - lastSqueak < 220) return; lastSqueak = t;
      tone(1350, 0.085, { type: 'sine', slide: 2050, vol: 0.045 });
      noise(0.055, { type: 'bandpass', freq: 3800, q: 3.2, vol: 0.040 });
    },

    /** 气吹 burst：气流爆发 + 低频「噗」，节流 190ms */
    burst() {
      if (muted || paused || !ensure()) return;
      const t = now(); if (t - lastBurst < 190) return; lastBurst = t;
      noise(0.30, { type: 'bandpass', freq: 1500, to: 280, q: 0.6, vol: 0.28 });
      noise(0.11, { type: 'lowpass', freq: 520, vol: 0.15 });
      tone(190, 0.13, { type: 'sine', slide: 92, vol: 0.045 });
    },

    /** 碎屑掉落：污渍清零时触发，节流 55ms 防止 finalize 时爆音 */
    debris(intensity = 1) {
      if (muted || paused || !ensure()) return;
      const t = now(); if (t - lastDebris < 55) return; lastDebris = t;
      const v = Math.min(1.35, Math.max(0.5, intensity));
      for (let i = 0; i < 3; i++) {
        tone(1700 + r01() * 1500, 0.038, { type: 'triangle', vol: 0.030 * v, at: i * 0.026 });
      }
      noise(0.085, { type: 'bandpass', freq: 2300, q: 1.2, vol: 0.062 * v });
    },

    /** 清洁完成 chime：五音递升 + 微光噪声 */
    chime() {
      if (muted || paused || !ensure()) return;
      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((f, i) => {
        tone(f, 0.62, { type: 'triangle', vol: 0.105, at: i * 0.105 });
        tone(f * 2, 0.34, { type: 'sine', vol: 0.022, at: i * 0.105 + 0.02 });
      });
      noise(0.75, { type: 'highpass', freq: 5200, vol: 0.045, at: 0.10 });
    },

    /** 麻将音：两张牌一碰的清脆「啪」——高频硬击 + 短促的骨质共鸣；宽键（空格）声音更厚 */
    mahjong(width = 1) {
      if (muted || paused || !ensure()) return;
      const w = Math.min(6.25, Math.max(1, width)), body = 1 / Math.sqrt(w);
      const f = (2300 + r01() * 500) * (0.8 + 0.2 * body);
      noise(0.022, { type: 'bandpass', freq: 5200 + r01() * 1200, q: 1.6, vol: 0.32 });
      tone(f, 0.05, { type: 'triangle', vol: 0.10, slide: f * 0.93 });
      tone(f * 1.52, 0.035, { type: 'sine', vol: 0.045 });
      tone(620 * (0.85 + 0.15 * body), 0.07, { type: 'sine', vol: 0.06 + 0.03 * (1 - body) });
      noise(0.045, { type: 'bandpass', freq: 1700, q: 2.2, vol: 0.10, at: 0.004 });
    },

    /** 机械键盘：低沉的「咔嗒」（thock）——触底闷响 + 键帽撞击 */
    thock(width = 1) {
      if (muted || paused || !ensure()) return;
      const w = Math.min(6.25, Math.max(1, width));
      const low = 150 / Math.pow(w, 0.18) * (0.95 + r01() * 0.1);
      tone(low, 0.09, { type: 'sine', slide: low * 0.7, vol: 0.16 });
      noise(0.03, { type: 'bandpass', freq: 2400 + r01() * 500, q: 1.4, vol: 0.16 });
      noise(0.07, { type: 'lowpass', freq: 900, vol: 0.10 + 0.04 * (w > 2 ? 1 : 0) });
      if (w > 2) noise(0.05, { type: 'bandpass', freq: 3600, q: 4, vol: 0.05, at: 0.012 });   // 大键的钢丝声
    },

    /** 收尾扫光：一阵向上的「刷——」 */
    sweep() {
      if (muted || paused || !ensure()) return;
      noise(1.15, { type: 'bandpass', freq: 900, to: 7200, q: 0.9, vol: 0.12 });
      tone(880, 1.0, { type: 'sine', slide: 1760, vol: 0.025 });
    },

    /** 键帽上闪一下 */
    sparkle() {
      if (muted || paused || !ensure()) return;
      const f = 2600 + r01() * 1800;
      tone(f, 0.18, { type: 'sine', vol: 0.025 });
      tone(f * 1.5, 0.12, { type: 'sine', vol: 0.012, at: 0.03 });
    },

    /** 重开 / 通用确认 */
    go() {
      if (muted || paused) return;
      tone(523, 0.10, { type: 'square', vol: 0.045 });
      tone(784, 0.16, { type: 'square', vol: 0.045, at: 0.09 });
    },
  };

  /* ---------------- 生命周期 ---------------- */

  function unlock() {
    if (muted) return false;                 // 静音：完全不创建
    paused = false;
    const c = ensure();
    if (!c) return false;
    setContinuous(false, 0);
    return true;
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(muteKey, muted ? '1' : '0'); } catch { /* 无痕模式 */ }
    if (muted) {
      active = false;
      if (ctx) {
        try { if (continuous) continuous.g.gain.setTargetAtTime(0, ctx.currentTime, 0.01); } catch { /* noop */ }
        try { if (ambient) ambient.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.01); } catch { /* noop */ }
        if (typeof ctx.suspend === 'function') { try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch { /* noop */ } }
      }
    } else {
      if (!ctx) { ensure(); }                                  // 从静音启动：此刻才创建
      else if (typeof ctx.resume === 'function') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* noop */ } }
      paused = false;
      if (ambient) ambient.bus.gain.setTargetAtTime(0.9, ctx.currentTime, 0.08);
      retarget();
    }
    return muted;   // 返回当前是否静音
  }

  /** 切后台：停止连续声、环境声与上下文（无 JS timer 需要清理）。 */
  function pause() {
    if (muted || !ctx) { paused = true; return; }
    paused = true;
    active = false;
    try { retarget(0.01); } catch { /* noop */ }
    try { if (ambient) ambient.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch { /* noop */ }
    if (typeof ctx.suspend === 'function') {
      // 留一点时间让 gain 平滑下来；不引入 JS timer，用 WebAudio 自身的 suspend 语义
      try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch { /* noop */ }
    }
  }

  function resume() {
    if (muted) return;
    paused = false;
    if (!ctx) return;
    if (typeof ctx.resume === 'function') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch { /* noop */ } }
    if (ambient) ambient.bus.gain.setTargetAtTime(0.9, ctx.currentTime, 0.06);
    retarget();
  }

  return {
    sfx,
    unlock, toggleMute, pause, resume,
    setContinuous, setTool,
    get muted() { return muted; },
    get ready() { return !!ctx; },
    get tool() { return tool; },
    get context() { return ctx; },   // 仅供 OfflineAudioContext 验收
    MUTE_KEY: muteKey,
  };
}
