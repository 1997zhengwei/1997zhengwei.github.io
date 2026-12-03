// All sound is synthesised: a wind bed that deepens as the twister grows, pops for
// each pick-up, a thump for big ones, and a chime when something new becomes liftable.
export function makeSound() {
  let ctx = null,
    master,
    wind,
    windGain,
    windFilter,
    muted = localStorage.getItem('tornado-town-muted') === '1';
  function unlock() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    const len = ctx.sampleRate * 2,
      buf = ctx.createBuffer(1, len, ctx.sampleRate),
      d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      d[i] = last * 3.2;
    }
    wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.Q.value = 0.8;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    return ctx;
  }
  function tone(f, dur, vol = 0.15, to = 0, type = 'triangle', at = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + at,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  let popGap = 0;
  return {
    unlock,
    get muted() {
      return muted;
    },
    toggle() {
      muted = !muted;
      localStorage.setItem('tornado-town-muted', muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : 0.8;
    },
    // r: twister size, speed 0..1, playing
    wind(r, speed, on) {
      if (!ctx) return;
      const t = ctx.currentTime;
      windGain.gain.setTargetAtTime(on ? 0.1 + 0.1 * speed + Math.min(0.15, r * 0.008) : 0, t, 0.15);
      windFilter.frequency.setTargetAtTime(Math.max(160, 1100 / (1 + r * 0.18)), t, 0.2);
    },
    eat(rel, s) {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      if (now < popGap && rel < 0.5) return;
      popGap = now + 0.035;
      const f = Math.min(1600, 260 / Math.sqrt(s + 0.05));
      tone(f, 0.09, 0.08 + rel * 0.08, f * 1.5, 'sine');
      if (rel > 0.55) {
        tone(70 + 60 / (1 + s), 0.35, 0.22, 40, 'sine');
        tone(f * 0.5, 0.2, 0.06, f, 'square', 0.02);
      }
    },
    unlockChime() {
      [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), 0.22, 0.09, 0, 'triangle', i * 0.07));
    },
    gate() {
      if (!ctx || muted) return;
      // a deep boom, a rush of air, then a little fanfare
      tone(60, 0.9, 0.35, 32, 'sine');
      tone(120, 0.5, 0.12, 50, 'sawtooth');
      const t = ctx.currentTime,
        n = ctx.createBufferSource(),
        g = ctx.createGain(),
        f = ctx.createBiquadFilter();
      n.buffer = wind.buffer;
      f.type = 'bandpass';
      f.frequency.setValueAtTime(300, t);
      f.frequency.exponentialRampToValueAtTime(2400, t + 0.6);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      n.connect(f).connect(g).connect(master);
      n.start(t);
      n.stop(t + 1.2);
      [0, 4, 7, 12, 16].forEach((k, i) => tone(392 * 2 ** (k / 12), 0.28, 0.11, 0, 'triangle', 0.25 + i * 0.08));
    },
    bump() {
      tone(90, 0.16, 0.18, 55, 'sine');
    },
    land() {
      tone(180, 0.12, 0.06, 90, 'triangle');
    },
    end() {
      [0, 5, 9, 12, 16].forEach((n, i) => tone(392 * 2 ** (n / 12), 0.3, 0.1, 0, 'triangle', i * 0.1));
    },
    tick() {
      tone(880, 0.05, 0.08, 0, 'square');
    },
  };
}
