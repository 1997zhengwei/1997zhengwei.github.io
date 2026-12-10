/* ONE TOWN, ONE MASTER - 100% code-synthesized audio (Web Audio API)
   Original wuxia BGM: dizi / guzheng / pipa / drums. Weapon SFX with 2 layers.
   No external audio files, no samples. */
(function (global) {
  'use strict';

  var ctx = null, master = null, sfxBus = null, musicBus = null;
  var enabled = true, started = false;
  var sched = null, nextNoteTime = 0, step = 0, bpm = 108, tension = 0;
  var scale = [0, 2, 4, 7, 9]; // pentatonic (gong shang jue zhi yu)
  var ROOT = 293.66; // D4

  function midi(semi) { return ROOT * Math.pow(2, semi/12); }

  function ensure() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1.0; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.42; musicBus.connect(master);
    return ctx;
  }

  function resume() {
    ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // ---- Helpers ----
  function env(node, t, a, d, peak, bus) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    node.connect(g); g.connect(bus || sfxBus);
    return g;
  }
  function tone(freq, type, t, dur, peak, bus, detune) {
    if (!ctx) return;
    var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
    if (detune) o.detune.value = detune;
    env(o, t, 0.008, dur, peak, bus);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }
  function noise(dur, filterType, freq, t, peak, bus, q) {
    if (!ctx) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random()*2-1;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = filterType || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    src.connect(f);
    env(f, t, 0.004, dur, peak, bus);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function slide(freq0, freq1, type, t, dur, peak, bus) {
    if (!ctx) return;
    var o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq0, t);
    o.frequency.exponentialRampToValueAtTime(freq1, t + dur);
    env(o, t, 0.006, dur, peak, bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---- Instrument voices ----
  // Dizi (bamboo flute): sine with breath noise + vibrato
  function dizi(freq, t, dur, peak) {
    if (!ctx) return;
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    var vib = ctx.createOscillator(); vib.frequency.value = 5.5;
    var vg = ctx.createGain(); vg.gain.value = freq*0.012;
    vib.connect(vg); vg.connect(o.frequency);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t+0.05);
    g.gain.setValueAtTime(peak, t+dur*0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t+dur+0.05); vib.start(t); vib.stop(t+dur+0.05);
    // breath
    noise(dur*0.5, 'highpass', 2500, t, peak*0.05, musicBus);
  }
  // Guzheng (zither): plucked, bright decaying string with harmonics
  function guzheng(freq, t, peak) {
    if (!ctx) return;
    tone(freq, 'triangle', t, 0.9, peak, musicBus);
    tone(freq*2, 'sine', t, 0.5, peak*0.35, musicBus, 4);
    tone(freq*3, 'sine', t, 0.3, peak*0.15, musicBus, -6);
    noise(0.08, 'highpass', 1800, t, peak*0.25, musicBus);
  }
  // Pipa (lute): short sharp pluck
  function pipa(freq, t, peak) {
    if (!ctx) return;
    tone(freq, 'sawtooth', t, 0.28, peak*0.6, musicBus);
    noise(0.05, 'bandpass', 3000, t, peak*0.4, musicBus, 2);
  }
  // Drum: transient + body + sub
  function drum(t, peak, low) {
    if (!ctx) return;
    noise(0.02, 'highpass', 3000, t, peak*0.9, musicBus);
    slide(low ? 140 : 220, low ? 70 : 110, 'sine', t, 0.18, peak*0.8, musicBus);
  }

  // ---- Sequencer: an original looping wuxia groove ----
  function scheduleNote(time, s) {
    var beat = s % 16;
    var bar = Math.floor(s/16) % 4;
    var melody = [0, 4, 7, 9, 7, 4, 2, 0, 4, 7, 12, 9, 7, 4, 2, 0];
    var diziSeq = [12, -1, 9, -1, 7, -1, -1, 4, 5, -1, 7, -1, 9, -1, 7, -1];

    // drums
    if (beat % 4 === 0) drum(time, 0.5, true);
    if (beat % 4 === 2) drum(time, 0.3, false);
    if (beat % 2 === 1) noise(0.03, 'highpass', 4000, time, 0.05, musicBus);

    // guzheng arpeggio every beat
    if (beat % 2 === 0) {
      var gnote = scale[(Math.floor(beat/2)+bar)%5] + (bar%2?12:0);
      guzheng(midi(gnote), time, 0.18);
    }
    // pipa off-beats for groove
    if (beat % 4 === 3) {
      pipa(midi(scale[(beat+bar)%5]+12), time, 0.12);
    }
    // dizi lead phrase
    var dn = diziSeq[beat];
    if (dn >= 0) {
      dizi(midi(dn + (bar===3?12:0)), time, 0.34, 0.14 + tension*0.04);
    }
    // tension layer: faster low drum when health critical
    if (tension > 0 && beat % 2 === 0) {
      drum(time, 0.18*tension, true);
    }
  }

  function scheduler() {
    if (!ctx || !started) return;
    var ahead = 0.12;
    while (nextNoteTime < ctx.currentTime + ahead) {
      if (enabled) scheduleNote(nextNoteTime, step);
      nextNoteTime += 60/bpm/2; // eighth notes
      step++;
    }
    sched = setTimeout(scheduler, 40);
  }

  function startMusic() {
    if (!ensure() || started) return;
    started = true;
    nextNoteTime = ctx.currentTime + 0.1;
    step = 0;
    scheduler();
  }
  function stopMusic() {
    started = false;
    if (sched) { clearTimeout(sched); sched = null; }
  }
  function setTension(v) { tension = Math.max(0, Math.min(1, v)); bpm = 108 + tension*30; }

  // ---- SFX library: 2-layer (material + action) ----
  var now = function () { return ctx ? ctx.currentTime + 0.001 : 0; };
  var SFX = {
    sword: function (t) {
      slide(2600, 900, 'sine', t, 0.18, 0.3, sfxBus);          // ring
      noise(0.12, 'bandpass', 4200, t, 0.22, sfxBus, 3);       // swish
      tone(1760, 'sine', t+0.02, 0.35, 0.12, sfxBus);          // shimmer
    },
    heavy: function (t) {
      noise(0.02, 'highpass', 2000, t, 0.5, sfxBus);           // crack
      slide(320, 90, 'sine', t, 0.28, 0.6, sfxBus);            // body
      slide(80, 45, 'sine', t, 0.35, 0.35, sfxBus);            // sub
    },
    spear: function (t) {
      slide(1400, 500, 'sawtooth', t, 0.12, 0.25, sfxBus);
      noise(0.09, 'highpass', 3200, t, 0.2, sfxBus);
    },
    staff: function (t) {
      tone(520, 'triangle', t, 0.1, 0.3, sfxBus);
      tone(660, 'triangle', t+0.09, 0.1, 0.28, sfxBus);
      noise(0.06, 'bandpass', 1400, t, 0.15, sfxBus);
    },
    hammer: function (t) {
      noise(0.02, 'highpass', 1800, t, 0.6, sfxBus);
      slide(260, 55, 'sine', t, 0.4, 0.7, sfxBus);
      slide(70, 38, 'sine', t, 0.45, 0.4, sfxBus);
    },
    fan: function (t) {
      for (var i=0;i<4;i++) noise(0.03, 'highpass', 3000+i*400, t+i*0.04, 0.12, sfxBus);
      tone(1200, 'sine', t, 0.1, 0.1, sfxBus);
    },
    rod: function (t) {
      slide(900, 300, 'sine', t, 0.14, 0.25, sfxBus);
      noise(0.07, 'bandpass', 2200, t, 0.15, sfxBus);
    },
    abacus: function (t) {
      for (var i=0;i<6;i++) { tone(700+i*90, 'square', t+i*0.025, 0.05, 0.09, sfxBus); }
    },
    scallion: function (t) {
      for (var i=0;i<5;i++) {
        noise(0.03, 'lowpass', 900, t+i*0.06, 0.22, sfxBus);
        tone(240+i*30, 'triangle', t+i*0.06, 0.07, 0.14, sfxBus);
      }
    },
    bench: function (t) {
      tone(180, 'square', t, 0.18, 0.35, sfxBus);
      tone(360, 'triangle', t, 0.22, 0.2, sfxBus);
      noise(0.05, 'bandpass', 700, t, 0.25, sfxBus);
    },
    teapot: function (t) {
      tone(880, 'sine', t, 0.2, 0.2, sfxBus);
      slide(1400, 600, 'sine', t+0.03, 0.15, 0.15, sfxBus);
      noise(0.12, 'highpass', 3500, t, 0.1, sfxBus);
    },
    broom: function (t) {
      noise(0.18, 'bandpass', 1600, t, 0.25, sfxBus, 0.7);
      tone(300, 'triangle', t, 0.1, 0.1, sfxBus);
    },
    perfect: function (t) {
      // crisp sword ring + gold chime for perfect dodge
      tone(2093, 'sine', t, 0.5, 0.28, sfxBus);
      tone(3136, 'sine', t+0.02, 0.4, 0.16, sfxBus);
      slide(1200, 2400, 'sine', t, 0.12, 0.18, sfxBus);
    },
    counter: function (t, kind) {
      SFX[kind] ? SFX[kind](t) : SFX.sword(t);
      noise(0.02, 'highpass', 2500, t, 0.3, sfxBus); // impact crack
    },
    hurt: function (t) {
      slide(300, 120, 'sawtooth', t, 0.22, 0.3, sfxBus);
      noise(0.1, 'lowpass', 800, t, 0.25, sfxBus);
    },
    fail: function (t) {
      slide(400, 160, 'triangle', t, 0.3, 0.25, sfxBus);
      tone(220, 'sine', t+0.1, 0.3, 0.15, sfxBus);
    },
    win: function (t) {
      [0,4,7,12].forEach(function (n,i) { tone(midi(n+12), 'triangle', t+i*0.09, 0.4, 0.22, sfxBus); });
      noise(0.2, 'highpass', 3000, t, 0.15, sfxBus);
    },
    ultimate: function (t, kind) {
      slide(300, 1800, 'sawtooth', t, 0.35, 0.3, sfxBus);
      SFX[kind] ? SFX[kind](t+0.1) : SFX.sword(t+0.1);
      tone(messageFreq(), 'sine', t+0.15, 0.6, 0.2, sfxBus);
    },
    bell: function (t) {
      tone(440, 'sine', t, 0.40, 0.23, sfxBus);
      tone(1122, 'sine', t, 0.21, 0.13, sfxBus);
    },
    ui: function (t) { tone(660, 'sine', t, 0.08, 0.15, sfxBus); },
    heartbeat: function (t) {
      slide(90, 45, 'sine', t, 0.16, 0.5, sfxBus);
      slide(90, 45, 'sine', t+0.22, 0.16, 0.35, sfxBus);
    }
  };
  function messageFreq() { return 1568; }

  function play(name, arg) {
    if (!enabled) return;
    ensure(); if (!ctx) return;
    resume();
    var t = now();
    if (SFX[name]) {
      if (name === 'counter' || name === 'ultimate') SFX[name](t, arg);
      else SFX[name](t);
    }
  }

  function setEnabled(v) {
    enabled = v;
    if (master && ctx) master.gain.setTargetAtTime(v?1:0, ctx.currentTime, 0.02);
  }

  global.GAME_AUDIO = {
    ensure: ensure, resume: resume, startMusic: startMusic, stopMusic: stopMusic,
    setTension: setTension, play: play, setEnabled: setEnabled,
    isEnabled: function () { return enabled; }
  };
})(window);
