// audio.js —— 洗头 ASMR，全部 WebAudio 合成：
// 抓头皮沙沙、干发窸窣、泡沫咕叽 + 细碎破泡、花洒水声、水打在头上的闷响、吹风机、挤洗发水。
// 声音跟着手的位置左右移动（头的左边就在左耳）。
export class WashAudio {
  constructor() { this.ctx = null; this.loops = {}; this.ready = false; this.muted = false; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);
    this.fx = ctx.createGain(); this.fx.gain.value = this.muted ? 0 : 1; this.fx.connect(this.master);
    this.pan = ctx.createStereoPanner(); this.pan.connect(this.fx);
    this.tool = ctx.createGain(); this.tool.connect(this.pan);
    // 小浴室混响
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    this.verb = ctx.createConvolver(); this.verb.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.18; this.verb.connect(wet).connect(this.fx);
    const send = ctx.createGain(); send.gain.value = 0.2; this.tool.connect(send).connect(this.verb);
    const mk = kind => {
      const len = ctx.sampleRate * 3, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      let l = 0, b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w;
        else if (kind === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; }
        else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; }
      }
      return b;
    };
    this.noise = { white: mk('white'), pink: mk('pink'), brown: mk('brown') };
    this.makeLoop('scratch', 'white', [['bandpass', 2600, 0.7], ['highshelf', 6000, 0, 3]]);
    this.makeLoop('rustle', 'white', [['highpass', 4200, 0.6]]);
    this.makeLoop('suds', 'pink', [['bandpass', 700, 1.4], ['peaking', 1400, 3, 6]]);
    this.makeLoop('shower', 'pink', [['highpass', 700, 0.5], ['lowpass', 9000, 0.5]]);
    this.makeLoop('splash', 'brown', [['lowpass', 500, 0.7]]);
    this.makeLoop('dryer', 'pink', [['bandpass', 1100, 0.5]]);
    // 吹风机的马达嗡嗡
    const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 172;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 700;
    this.humG = ctx.createGain(); this.humG.gain.value = 0;
    hum.connect(hf).connect(this.humG).connect(this.tool); hum.start();
    this.ready = true;
  }
  makeLoop(name, noise, filters) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noise[noise]; src.loop = true;
    let node = src;
    const fl = [];
    for (const [type, f, q, gain] of filters) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (gain !== undefined) b.gain.value = gain; node.connect(b); node = b; fl.push(b); }
    const out = ctx.createGain(); out.gain.value = 0; node.connect(out).connect(this.tool);
    src.start(0, Math.random() * 2);
    this.loops[name] = { out, fl };
  }
  loop(name, level, tc = 0.05, freq) {
    if (!this.ready) return;
    const L = this.loops[name], t = this.ctx.currentTime;
    L.out.gain.setTargetAtTime(level, t, tc);
    if (freq) L.fl[0].frequency.setTargetAtTime(freq, t, 0.08);
  }
  allOff() { if (!this.ready) return; for (const k in this.loops) this.loop(k, 0, 0.1); this.humG.gain.setTargetAtTime(0, this.ctx.currentTime, 0.15); }
  setPan(x) { if (this.ready) this.pan.pan.setTargetAtTime(Math.max(-0.9, Math.min(0.9, x)), this.ctx.currentTime, 0.06); }
  setHum(v) { if (this.ready) this.humG.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12); }
  setMuted(m) { this.muted = m; if (this.fx) this.fx.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, 0.05); }
  burst(dest, dur, f, q, gain, when = 0, type = 'bandpass', noise = 'white') {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noise[noise];
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(b).connect(g).connect(dest); s.start(t, Math.random() * 2.5, dur + 0.03);
  }
  tone(dest, f0, f1, dur, gain, when = 0, type = 'sine') {
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.03);
  }
  // 头发窸窣：一粒一粒的"沙"
  grain(k = 0.5) { if (this.ready) this.burst(this.tool, 0.006 + Math.random() * 0.012, 3000 + Math.random() * 6000, 1.5, 0.05 + k * 0.18); }
  // 泡沫"咕叽"
  squish(k = 0.5) {
    if (!this.ready) return;
    const f = 300 + Math.random() * 500;
    this.tone(this.tool, f, f * (1.6 + Math.random()), 0.05 + Math.random() * 0.05, 0.05 + k * 0.1, 0, 'triangle');
    this.burst(this.tool, 0.05, 800 + Math.random() * 900, 3, 0.06 + k * 0.12, 0, 'bandpass', 'pink');
  }
  // 小泡泡破掉
  pop(k = 0.3) { if (this.ready) { const f = 2200 + Math.random() * 3500; this.tone(this.tool, f, f * 0.7, 0.012, 0.03 + k * 0.05); } }
  pump() {
    if (!this.ready) return;
    this.burst(this.tool, 0.12, 900, 0.8, 0.35, 0, 'bandpass', 'pink');
    this.tone(this.tool, 180, 90, 0.1, 0.15);
  }
  splat() {
    if (!this.ready) return;
    this.burst(this.tool, 0.09, 600, 1.2, 0.3, 0, 'lowpass', 'pink');
    this.tone(this.tool, 420, 220, 0.07, 0.12, 0, 'triangle');
  }
  click() { if (this.ready) { this.tone(this.fx, 1100, 700, 0.06, 0.06); } }
  chime() { if (this.ready) [880, 1318.5, 1760].forEach((f, i) => this.tone(this.fx, f, f, 2, 0.05, i * 0.12)); }
}
