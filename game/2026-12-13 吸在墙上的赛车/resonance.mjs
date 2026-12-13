// Ion transit • 150 BPM. The drums, lattice and high pulse run on the same
// transport. Speed and link count progressively bring the latter two into focus.
const RATE = 20000, STEP = 2000;
const noteHz = degree => 69.2956577 * 2 ** (degree / 12); // C#2
const norm = value => Math.max(0, Math.min(1, value || 0));

// Parabolic oscillator with a second polynomial for a smooth zero crossing.
// Frequencies throughout the synthesizer are in cycles, not radians.
function phaseWave(turn) {
  const w = turn - Math.floor(turn + .5);
  const p = w * (8 - 16 * Math.abs(w));
  return p * (.775 + .225 * Math.abs(p));
}

function forge(context) {
  let state = 113071;
  const scatter = () => {
    state = Math.imul(state, 48271);
    return state * 4.656612873077393e-10;
  };
  const clip = n => context.createBuffer(1, n, RATE);
  const current = context.createBuffer(2, RATE * 3, RATE);
  for (let c = 0; c < 2; c++) {
    const samples = current.getChannelData(c);
    let fog = 0, gust = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = scatter();
      fog += (x - fog) * .41;
      gust += (fog - gust) * .06;
      samples[i] = fog - gust;
    }
  }

  function sequence() {
    // Root and three upper chord tones, in semitones above the tuning pitch.
    const harmony = [
      [0, 15, 19, 26], [-4, 12, 19, 23], [3, 14, 19, 26], [-2, 14, 18, 21],
      [5, 12, 21, 28], [3, 15, 24, 26], [-4, 12, 19, 23], [-2, 14, 21, 26]
    ];
    const spans = 8 * 16 * STEP;
    const buffers = [clip(spans), clip(2 * spans), clip(spans)];
    const [floor, glass, tracer] = buffers.map(b => b.getChannelData(0));
    const anchor = [0, 0, 0, 12, 0, 0, 7, 0, 0, 0, 12, 7, 0, 0, 0, 12];
    const arc = [1, 2, 3, 2, 1, 3, 2, 3, 2, 3, 1, 2, 3, 2, 1, 2];
    const line = [
      [3, 2, 1, 2, 3], [2, 3, 2, 1, 0], [2, 3, 2, 3, 1], [3, 2, 1, 0, 2],
      [2, 1, 2, 3, 0], [2, 3, 2, 3, 2], [1, 3, 2, 0, 2], [3, 2, 3, 2, 1]
    ];
    const blip = new Float32Array(STEP * 2);
    let f = 0;
    for (let k = 0; k < blip.length; k++) {
      f += (50 + 157 * Math.exp(-k * .0048)) / RATE;
      blip[k] = phaseWave(f) * Math.exp(-k * .00127);
    }
    // Render the short synth notes once per pitch, then play them from RAM.
    const sub = new Map(), leads = new Map(), highs = new Map();
    function instrument(cache, hz) {
      if (!cache.has(hz)) {
        const phrase = new Float32Array(cache === leads ? STEP * 2 : STEP);
        for (let p = 0; p < phrase.length; p++) {
          const y = p * hz / RATE;
          const attack = Math.min(1, p / 60, (STEP - p) / 495);
          if (cache === leads) {
            const shape = Math.min(1, p * .012) * (1 - p / phrase.length);
            phrase[p] = .339 * shape * phaseWave(y + .138 * phaseWave(2 * y));
          } else if (cache === sub) {
            const bass = phaseWave(y + .108 * phaseWave(2 * y)) + .44 * phaseWave(y * 2);
            phrase[p] = .244 * bass * attack;
          } else {
            phrase[p] = attack * (phaseWave(y) + .26 * phaseWave(2.003 * y));
          }
        }
        cache.set(hz, phrase);
      }
      return cache.get(hz);
    }
    let cloud = 0, tap = 0;
    const empty = new Float32Array(STEP * 2);
    for (let part = 0; part < 16; part++) {
      const row = part % 8, chord = harmony[row];
      const run = part < 8 ? [0, 3, 6, 10, 12] : [1, 4, 6, 9, 14];
      let laser = empty;
      const freq = chord.map(noteHz);
      for (let j = 0; j < 16; j++) {
        const time = (part * 16 + j) * STEP;
        const hit = run.indexOf(j);
        if (hit >= 0) {
          const key = line[row][part < 8 ? hit : 4 - hit];
          laser = key ? instrument(leads, freq[key] * 2) : empty;
          for (let n = 0; n < laser.length; n++) glass[time + n] += laser[n];
        }
        if (part >= 8) continue;
        const low = instrument(sub, noteHz(chord[0] + anchor[j]));
        const ping = instrument(highs, freq[arc[j]] * (j % 4 === 1 ? 4 : 2));
        const crash = (j === 4 || j === 12 || row === 7 && j === 15);
        const accent = j % 4 === 2;
        const kick = row !== 7 || j < 8;
        let hat = accent ? .105 : .027, snap = crash ? .269 : 0;
        let arp = j % 4 ? .34 : .12;
        for (let k = 0; k < STEP; k++) {
          const i = time + k;
          const x = scatter();
          cloud += .49 * (x - cloud);
          const hatSample = (x - tap) * hat;
          tap = x;
          const q = (j & 3) * STEP + k;
          const pump = Math.min(1, q / 2900, (8000 - q) / 600);
          const clap = snap * (cloud + .39 * phaseWave(k * .0106));
          floor[i] = (kick && q < 4000 ? .527 * blip[q] : 0) + low[k] * pump + clap + hatSample;
          snap *= .9973;
          hat *= accent ? .9978 : .9952;
          const u = (j * STEP + k) / RATE;
          const cluster = phaseWave(freq[1] * u) + phaseWave(freq[2] * u * 1.004) + phaseWave(freq[3] * u);
          glass[i] += .076 * cluster * pump;
          glass[i + spans] = .076 * cluster * pump;
          tracer[i] = arp * ping[k];
          arp *= .9984;
        }
      }
    }
    // Dotted eighth echoes interleave the notes at the end of each phrase.
    for (let i = 0; i < glass.length; i++) {
      const earlier = i < 6000 ? glass.length + i - 6000 : i - 6000;
      glass[i] += .309 * glass[earlier];
    }
    return buffers;
  }

  // Each entry is delay, length, start Hz, end Hz, strength, FM depth,
  // and an independent stream of gated noise. All effects are synthesized locally.
  const voices = {
    launch:[[0,.64,93,890,.36,.19,.09],[.14,.4,185,1386,.17,.023,0],[.29,.45,121,46,.41,.045,.1]],
    count:[[0,.14,554,554,.398,.022,0],[.01,.088,1108,1108,.13,0,0]],
    flip:[[0,.235,170,1700,.269,.12,.102],[.079,.296,850,137,.17,.045,.072]],
    attach:[[0,.24,165,56,.62,.03,.074],[0,.137,1020,691,.192,.147,.091],[.034,.213,831,831,.142,0,0]],
    hit:[[0,.41,242,36,.55,.266,.44],[.013,.188,732,46,.291,.348,.153],[.121,.258,117,38,.263,.223,.199]],
    boost:[[0,.535,146,1225,.246,.124,.135],[.036,.62,52,302,.253,.249,.233],[.173,.522,308,2245,.121,.031,.123]],
    shield:[[0,.302,277,277,.229,.038,0],[.055,.34,415,415,.197,.012,0],[.113,.56,554,554,.261,.026,.033]],
    switch:[[0,.097,692,1038,.231,.043,.025],[.03,.181,1386,1386,.127,0,0],
      [.042,.364,197,1229,.213,.109,.176],[.088,.42,209,59,.277,.015,.132]],
    win:[0,7,12,15,19,24].flatMap((offset,i) => {
      const hz = noteHz(24 + offset);
      return [[i * .095, i === 5 ? 1.035 : .45, hz, hz, .32, .043, 0],
        [i * .095 + .068, .72, hz * .499, hz * .499, .126, .103, 0]];
    }),
    fail:[[0,.56,277,194,.289,.137,.018],[.17,.54,207,125,.258,.122,.024],[.35,.76,123,38,.423,.133,.068]]
  };
  const made = new Map();
  function action(name, chain) {
    const step = Math.max(0, chain - 1) % 8;
    const index = name === 'ring' ? 'ring' + step : name;
    if (made.has(index)) return made.get(index);
    let list = voices[name];
    if (name === 'ring') {
      const tone = noteHz(24 + [0,3,7,10,12,15,19,22][step]);
      list = [[0,.24,tone,tone,.392,.087,0],[.038,.226,tone*1.5,tone*1.5,.192,.012,0],[.065,.174,tone,tone,.151,.056,0]];
    }
    if (!Array.isArray(list)) return;
    const size = Math.ceil(RATE * Math.max(...list.map(([start, dur]) => start + dur)));
    const effect = clip(size);
    const data = effect.getChannelData(0);
    for (const [delay, dur, a, b, vol, depth, grit] of list) {
      const first = Math.round(delay * RATE), length = Math.floor(dur * RATE);
      const sweep = Math.pow(b / a, 1 / length);
      let cursor = 0, hz = a / RATE, last = 0;
      for (let j = 0; j < length; j++) {
        cursor += hz;
        hz *= sweep;
        const tail = 1 - j / length;
        const shape = Math.min(1, j / 87) * tail * tail;
        last += .68 * (scatter() - last);
        const mod = depth * tail * phaseWave(2.013 * cursor);
        data[first + j] += shape * (vol * phaseWave(cursor + mod) + grit * last);
      }
    }
    made.set(index, effect);
    return effect;
  }
  return {current, sequence, action};
}

export function resonance(quiet = false) {
  let ctx, synth, tracks, running = false, system = null;
  let elapsed = 0, links = 0, orientation = 0;
  const signals = new Set(), expiry = new Map();
  const limits = {flip:.105, attach:.083, hit:.199, ring:.046, shield:.235, boost:.202, win:1.2, fail:.58};

  // Each group has its own short output fade. Ending a run leaves the result
  // tones intact, while muting closes every group including those tones.
  function route(gainValue, pan = 0) {
    const output = new GainNode(ctx, {gain:gainValue});
    const space = new StereoPannerNode(ctx, {pan});
    space.connect(output).connect(ctx.destination);
    return {output, space, sources:[]};
  }
  function cut(group) {
    const now = ctx.currentTime;
    const level = group.output.gain;
    level.cancelScheduledValues(now);
    if (now === 0) level.value = 0;
    else {
      level.setValueAtTime(level.value, now);
      level.linearRampToValueAtTime(0, now + .008);
    }
    for (const src of group.sources) src.stop(now + .009);
  }

  function park() {
    if (system) {
      elapsed = (elapsed + ctx.currentTime - system.origin) % tracks[1].duration;
      cut(system);
      system = null;
    }
  }

  function engage() {
    if (!running || quiet || !ctx || ctx.state === 'closed' || system) return;
    tracks ??= synth.sequence();
    const rack = route(0);
    const origin = ctx.currentTime;
    rack.output.gain.setValueAtTime(0, origin);
    rack.output.gain.linearRampToValueAtTime(.62, origin + .026);
    const layer = (node, scale, target = rack.space, cursor = 0) => {
      const control = new GainNode(ctx, {gain:scale});
      node.connect(control).connect(target);
      if (node.buffer) node.start(origin, cursor % node.buffer.duration);
      else node.start(origin);
      rack.sources.push(node);
      return control.gain;
    };
    const loop = data => new AudioBufferSourceNode(ctx, {buffer:data, loop:true});
    layer(loop(tracks[0]), .579, rack.space, elapsed);
    const lattice = layer(loop(tracks[1]), .153, rack.space, elapsed);
    const beam = layer(loop(tracks[2]), 0, rack.space, elapsed);
    const tunnel = new BiquadFilterNode(ctx, {type:'bandpass',frequency:475,Q:.75});
    tunnel.connect(rack.space);
    const rush = layer(loop(synth.current), 0, tunnel);
    const vehicle = new StereoPannerNode(ctx);
    vehicle.connect(rack.space);
    // Two electromagnetic poles, beating slightly against the octave.
    const pole = new OscillatorNode(ctx, {type:'sine',frequency:74});
    const field = new OscillatorNode(ctx, {type:'sine',frequency:151});
    const carrier = layer(pole, .036, vehicle);
    const corona = layer(field, .018, vehicle);
    const motor = new OscillatorNode(ctx, {type:'triangle',frequency:11});
    const depth = layer(motor, 6, field.frequency);
    system = {...rack, origin, lattice, beam, tunnel, rush, pole, field, carrier, corona, vehicle, motor, depth};
  }

  function tick(speed, flip, boost, chain) {
    const velocity = norm(speed / 72), thrust = norm(boost);
    orientation = Math.max(-1, Math.min(1, flip || 0));
    links = Math.max(0, Math.floor(chain || 0));
    if (!system) return;
    const t = ctx.currentTime, rel = Math.abs(orientation), streak = norm(links / 7);
    if (rel > .012) {
      for (const sound of signals) if (sound.awaitingDirection) panFlip(sound);
    }
    function glide(control, value, inertia = .059) {
      control.setTargetAtTime(value, t, inertia);
    }
    const pitch = 72 * 2 ** (1.58 * velocity + .24 * thrust + .115 * rel);
    glide(system.pole.frequency, pitch);
    glide(system.field.frequency, 2.013 * pitch + 3.2 + 9 * thrust);
    glide(system.motor.frequency, 8 + 17 * velocity + 15 * thrust);
    glide(system.depth, 5 + 16 * rel + 33 * thrust);
    glide(system.carrier, .034 + velocity * .056);
    glide(system.corona, .012 + .018 * velocity + .027 * thrust);
    glide(system.vehicle.pan, .38 * orientation, .043);
    glide(system.tunnel.frequency, 352 + 1450 * velocity * velocity + 960 * thrust);
    glide(system.rush, .163 * velocity * velocity + .138 * thrust, .105);
    glide(system.lattice, .157 + .307 * velocity, .24);
    glide(system.beam, .047 + .417 * streak + .136 * thrust, .12);
  }

  // The input event can be delivered one frame before the first signed
  // flight sample. Keep that attack centred until its direction is known.
  function panFlip(sound) {
    const dir = Math.sign(orientation);
    const now = ctx.currentTime;
    const pan = sound.space.pan;
    pan.setValueAtTime(0, now);
    pan.linearRampToValueAtTime(.72 * dir, now + .074);
    pan.linearRampToValueAtTime(.17 * dir, now + .274);
    sound.awaitingDirection = false;
  }

  function fx(name) {
    if (!ctx || quiet || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    if (now < expiry.get(name)) return;
    const clip = synth.action(name, links);
    if (!clip) return;
    expiry.set(name, now + (limits[name] || .081));
    const effect = route(.56);
    if (name === 'flip') {
      if (Math.abs(orientation) > .012) panFlip(effect);
      else effect.awaitingDirection = true;
    }
    const sound = new AudioBufferSourceNode(ctx, {buffer:clip});
    effect.sources.push(sound);
    signals.add(effect);
    sound.onended = () => signals.delete(effect);
    sound.connect(effect.space);
    sound.start();
  }

  function init(optionalContext) {
    if (!ctx) {
      try {
        const Factory = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        ctx = optionalContext ?? new Factory();
        synth = forge(ctx);
      } catch { ctx = null; return; }
    }
    if (!quiet && ctx.state === 'suspended' && typeof ctx.startRendering !== 'function') {
      ctx.resume().catch(() => {});
    }
    engage();
  }
  function mute(value) {
    quiet = Boolean(value);
    if (quiet) {
      park();
      for (const effect of signals) cut(effect);
      signals.clear();
      expiry.clear();
    } else if (ctx) init();
  }
  function set(enabled) {
    running = !!enabled;
    if (running) engage();
    else park();
  }
  return {init, mute, set, tick, fx, get quiet() {return quiet;}};
}
