// 全部用 Web Audio 现场合成：八音盒《平安夜》、踮脚、开门吱呀、心跳、火车铃、猫叫、吃饼干、胜利铃声
export function makeSound(initialMuted = false) {
  let ctx = null, master = null, musicBus = null, noiseBuf = null, muted = initialMuted;
  function unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = .9; musicBus.connect(master);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  const now = () => ctx.currentTime;
  function tone(f, f2, dur, vol, { delay = 0, type = 'sine', bus = master, attack = .01 } = {}) {
    if (!ctx || muted) return;
    const t = now() + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol, { delay = 0, f = 1200, q = 1, type = 'bandpass', f2 } = {}) {
    if (!ctx || muted) return;
    const t = now() + delay, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const bell = (f, delay = 0, vol = .12, bus) => { tone(f, f, .9, vol, { delay, bus }); tone(f * 2.76, f * 2.76, .3, vol * .25, { delay, bus }); tone(f * 5.4, f * 5.4, .12, vol * .1, { delay, bus }); };
  // 吱呀：锯齿波 + 颤音，过带通
  function creak(base = 300, dur = .55, vol = .07, delay = 0) {
    if (!ctx || muted) return;
    const t = now() + delay, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 1.5, t + dur * .6); o.frequency.linearRampToValueAtTime(base * 1.1, t + dur);
    lfo.frequency.value = 28; lg.gain.value = base * .12; lfo.connect(lg).connect(o.frequency);
    fl.type = 'bandpass'; fl.frequency.value = base * 3; fl.Q.value = 4;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(fl).connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + dur + .05); lfo.stop(t + dur + .05);
  }
  function fx(name, arg) {
    if (!ctx || muted) return;
    switch (name) {
      case 'cuckoo': tone(784,760,.19,.10); tone(622,605,.27,.11,{delay:.23}); break;
      case 'vapor': noise(.48,.06,{f:1800,q:.65,f2:740}); break;
      case 'stamp': tone(165,75,.13,.13,{type:'triangle'}); bell(988,.10,.065); break;
      case 'step': noise(.06, .05, { f: 900 + Math.random() * 300, q: 2 }); tone(140, 90, .07, .04, { type: 'triangle' }); break;
      case 'plonk': tone(180, 110, .14, .12, { type: 'triangle' }); noise(.12, .06, { f: 2400, q: 1.5 });
        [1568, 1976, 2349].forEach((f, i) => tone(f, f, .25, .025, { delay: .03 + i * .04 })); break;
      case 'warn': creak(260, .7, .08); break;
      case 'look': tone(330, 520, .22, .1, { type: 'triangle' }); tone(520, 470, .15, .06, { delay: .2, type: 'triangle' }); break;
      case 'grandpaWarn': tone(110, 160, .3, .1, { type: 'sawtooth' }); break;
      case 'safe': noise(.35, .03, { f: 500, q: .7, f2: 300 }); tone(330, 330, .4, .03, { delay: .1 }); break;
      case 'close': tone(880, 880, .12, .05); tone(660, 660, .2, .05, { delay: .1 }); break;
      case 'heart': tone(70, 55, .12, .18, { type: 'sine' }); tone(70, 50, .12, .14, { delay: .16 }); break;
      case 'bump': bell(1320, 0, .11); bell(1760, .1, .1); bell(1320, .2, .08); noise(.1, .08, { f: 400, q: 1 }); break;
      case 'creak': creak(arg ? 340 : 420, arg ? .5 : .3, arg ? .1 : .045); break;
      case 'cat': tone(700, 1100, .18, .07, { type: 'triangle' }); tone(1100, 600, .3, .07, { delay: .17, type: 'triangle' }); [2093, 2637].forEach((f, i) => bell(f, .15 + i * .08, .05)); break;
      case 'cookie': noise(.05, .08, { f: 3000, q: 1 }); noise(.05, .07, { delay: .08, f: 2600, q: 1 }); bell(1568, .05, .06); bell(2093, .12, .05); break;
      case 'caught': tone(392, 370, .25, .12, { type: 'square' }); tone(311, 294, .35, .12, { delay: .25, type: 'square' }); tone(196, 185, .6, .12, { delay: .55, type: 'square' }); break;
      case 'dawn': [523, 659, 784].forEach((f, i) => tone(f, f, .5, .06, { delay: i * .18, type: 'triangle' })); tone(700, 1200, .4, .06, { delay: .7, type: 'sawtooth' }); break;
      case 'won': { // 《铃儿响叮当》开头
        const n = [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659];
        n.forEach((f, i) => f && bell(f, i * .14, .11)); [1047, 1319, 1568].forEach((f, i) => bell(f, 1.9 + i * .07, .06)); break; }
      case 'star': bell(1047 * Math.pow(1.26, arg || 0), 0, .1); break;
      case 'tap': tone(660, 880, .08, .05, { type: 'triangle' }); break;
      case 'drop': tone(300, 200, .12, .1, { type: 'triangle' }); bell(1568, .08, .06); break;
    }
  }
  // 《平安夜》八音盒（公版旋律），只在孩子睡着时轻轻响
  const C4 = 261.63, n = s => C4 * Math.pow(2, s / 12);
  const G = n(7), A = n(9), E = n(4), D5 = n(14), B = n(11), C5 = n(12), F5 = n(17), E5 = n(16), F = n(5), D = n(2), C = n(0);
  const tune = [[G, 3], [A, 1], [G, 2], [E, 6], [G, 3], [A, 1], [G, 2], [E, 6], [D5, 4], [D5, 2], [B, 6], [C5, 4], [C5, 2], [G, 6], [A, 4], [A, 2], [C5, 3], [B, 1], [A, 2], [G, 3], [A, 1], [G, 2], [E, 6], [A, 4], [A, 2], [C5, 3], [B, 1], [A, 2], [G, 3], [A, 1], [G, 2], [E, 6], [D5, 4], [D5, 2], [F5, 3], [D5, 1], [B, 2], [C5, 6], [E5, 6], [C5, 3], [G, 1], [E, 2], [G, 3], [F, 1], [D, 2], [C, 12]];
  let ti = 0, wait = .4, musicVol = 1;
  function music(dt, quiet) {
    if (!ctx || muted) return;
    musicVol += ((quiet ? .25 : 1) - musicVol) * Math.min(1, dt * 4);
    musicBus.gain.value = .9 * musicVol;
    wait -= dt; if (wait > 0) return;
    const [f, d] = tune[ti++ % tune.length]; wait = d * .2;
    bell(f * 2, 0, .045, musicBus);
    if (ti % 4 === 1) bell(f, 0, .02, musicBus);
  }
  function setMuted(m) {
    muted = m; if (m === false) unlock();
    if (master) master.gain.setTargetAtTime(m ? 0 : .5, ctx.currentTime, .02);
  }
  function visibility(hidden) { if (!ctx) return; if (hidden) ctx.suspend().catch(() => {}); else if (!muted) ctx.resume().catch(() => {}); }
  return { unlock, fx, music, setMuted, visibility, get muted() { return muted; }, restart() { ti = 0; wait = .4; } };
}
