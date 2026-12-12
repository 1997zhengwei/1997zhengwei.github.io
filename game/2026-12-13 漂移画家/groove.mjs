// The gallery's tape deck. All clips are written sample by sample at half CD rate.
const HZ = 22050, TAU = 2 * Math.PI;
const beat = 60 / 84;
const pitch = key => 440 * 2 ** ((key - 69) / 12);
const limit = x => Math.min(1, Math.max(0, x || 0));

function printTape(audio) {
  const wave = Float32Array.from({length: 16384}, (_, i) => Math.sin(i * TAU / 16384));
  const sine = angle => wave[(angle * (16384 / TAU)) & 16383];
  let seed = 0x4217;
  function dust() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }

  function record(seconds, sample) {
    const pcm = new Float32Array(Math.round(seconds * HZ));
    for (let i = 0; i < pcm.length; i++) pcm[i] = sample(i / HZ, i);
    return pcm;
  }

  function toBuffer(pcm) {
    const b = audio.createBuffer(1, pcm.length, HZ);
    b.getChannelData(0).set(pcm);
    return b;
  }

  // Overdub into a circular tape, including the tails of the last chord.
  function dub(dst, time, sound, level) {
    let w = (Math.round(time * HZ) + dst.length) % dst.length;
    for (let i = 0; i < sound.length; i++) {
      dst[w] += sound[i] * level;
      if (++w === dst.length) w = 0;
    }
  }

  const library = new Map();
  function keySample(key, part) {
    const id = part + key;
    if (library.has(id)) return library.get(id);
    const hz = pitch(key), bass = part === 'bass', bright = part === 'glass';
    const seconds = bass ? 0.57 : bright ? 0.74 : 1.42;
    let angle = 0, amp = 1, metal = 1;
    const fade = Math.exp(-(bright ? 9 : bass ? 6.5 : 3.1) / HZ);
    const keyFade = Math.exp(-25 / HZ);
    const pcm = new Float32Array(Math.round(seconds * HZ));
    const step = TAU * hz / HZ;
    for (let j = 0; j < pcm.length; ++j) {
      amp *= fade;
      metal *= keyFade;
      angle += step * (1 + (bass ? .064 : .007) * metal);
      const skin = Math.min(1, j * (200 / HZ), (pcm.length - j) * (25 / HZ));
      if (bass) {
        pcm[j] = skin * amp * (.72 * sine(angle) + .28 * sine(2 * angle) +
          .14 * metal * sine(3 * angle));
        continue;
      }
      // A moving tine and a slightly detuned pickup.
      const bend = (bright ? .82 : .34) * metal * sine(2.006 * angle);
      pcm[j] = skin * amp * (.69 * sine(angle + bend) + .21 * sine(1.003 * angle) +
        (bright ? .24 : .10) * sine(2.012 * angle) * amp + .045 * metal * dust());
    }
    library.set(id, pcm);
    return pcm;
  }

  let last = 0, sponge = 0;
  const kick = record(.36, t => Math.min(1, t * 880) * Math.exp(-15 * t) *
    (Math.sin(TAU * (52 * t + 2.6 * (1 - Math.exp(-43 * t)))) + .2 * dust() * Math.exp(-400 * t)));
  const snare = record(.235, t => {
    const air = dust();
    sponge += .42 * (air - sponge);
    const slap = Math.max(0, t - .013);
    return Math.min(1, t * 1100) * (.42 * Math.sin(TAU * 197 * t) * Math.exp(-42 * t) +
      (air - sponge * .55) * (.63 * Math.exp(-32 * t) +
        .33 * Math.exp(-37 * slap) * Math.min(1, slap * 950)));
  });
  function brush(seconds) {
    return record(seconds, t => {
      const grain = dust(), edge = grain - last;
      last = grain;
      return edge * .56 * Math.exp(-7 * t / seconds) * Math.min(1, t * 1700);
    });
  }
  const hat = brush(.09), open = brush(.29);

  function song() {
    // Bb minor, Eb13, Abmaj9, Db6/9, G half-dim, C7b9, Fm9, F7b9.
    // Each row is a bass root, a pickup and four notes played by the right hand.
    const changes = [
      [34, 41, 53, 56, 60, 61], [39, 38, 55, 61, 65, 72],
      [32, 39, 55, 58, 60, 63], [37, 36, 53, 56, 58, 63],
      [31, 37, 53, 58, 61, 65], [36, 40, 52, 58, 61, 67],
      [29, 36, 51, 55, 56, 60], [29, 33, 51, 57, 60, 66]
    ];
    const melody = [
      [[2,72],[3,73],[5,77]], [[1,75],[2,72],[6,70]],
      [[0,67],[3,70],[4,72]], [[5,68],[7,65]],
      [[2,70],[3,73],[5,77]], [[1,76],[4,73],[5,70]],
      [[0,68],[2,67],[3,65]], [[5,66],[6,69],[7,72]],
      [[1,77],[4,80],[5,77]], [[0,79],[3,75],[4,72]],
      [[2,70],[5,75],[7,72]], [[1,68],[3,65]],
      [[0,65],[3,70],[4,73]], [[1,72],[3,70],[5,67],[6,64]],
      [[0,65],[4,67],[5,68]], [[1,69],[3,72],[5,66],[7,65]]
    ];
    const tape = new Float32Array(Math.round(16 * 4 * beat * HZ));
    for (let bar = 0; bar < 16; bar++) {
      const [root, next, ...voicing] = changes[bar % 8];
      const at = eighth => (bar * 4 + eighth * .5 + (eighth % 2 ? .064 : 0)) * beat;
      const drum = (n, sample, vol, push = 0) => dub(tape, at(n) + push, sample, vol);
      drum(0, kick, .31);
      drum(bar % 2 ? 5 : 3, kick, .235);
      if (bar % 4 === 2 || bar % 4 === 3) drum(4, kick, .195);
      drum(2, snare, .202, .017);
      drum(6, snare, .223, .022);
      if (bar % 4 === 3) drum(7, snare, .079, .038);
      for (let n = 0; n < 8; n++) {
        drum(n, n === 7 && bar % 2 ? open : hat, n % 2 ? .047 : .076, dust() * .007);
      }
      drum(0, keySample(root, 'bass'), .234, .013);
      drum(3, keySample(root + 12, 'bass'), .134, -.019);
      drum(bar % 2 ? 5 : 4, keySample(root, 'bass'), .179, .012);
      drum(7, keySample(next, 'bass'), .128, -.012);
      for (let n = 0; n < 4; n++) {
        const note = keySample(voicing[n], 'keys');
        drum(bar % 2 ? 1 : 0, note, .092 - .005 * n, .023 + n * .009);
        drum(bar % 2 ? 4 : 5, note, .059, -.011 + (3 - n) * .012);
      }
      for (const [n, key] of melody[bar]) {
        const tone = keySample(key, 'glass');
        drum(n, tone, .107 + dust() * .012, .014);
        drum(n + 1.5, tone, .021, .014);
      }
    }
    // Rounded tape peaks and one shared, very gentle wow on the whole mix.
    let soft = 0;
    const played = new Float32Array(tape.length);
    const wow = TAU * 17 / tape.length;
    for (let i = 0; i < tape.length; ++i) {
      const offset = i + 4 * sine(wow * i);
      const k = Math.floor(offset);
      const level = tape[k] + (tape[k + 1 === tape.length ? 0 : k + 1] - tape[k]) * (offset - k);
      soft += .74 * (level - soft);
      played[i] = soft / (1 + .59 * Math.abs(soft));
    }
    library.clear();
    return toBuffer(played);
  }

  function noises() {
    let tire = 0, hiss = 0;
    const rubber = record(2, t => {
      tire += .24 * (dust() - tire);
      const squeal = Math.sin(TAU * 866 * t + 2 * Math.sin(TAU * 6 * t));
      return (.49 * tire + .086 * squeal) * Math.min(1, t * 80, (2 - t) * 80);
    });
    const spray = record(1.5, t => {
      const tap = dust();
      hiss += .62 * (tap - hiss);
      return (tap - hiss) * (.82 + .13 * Math.sin(TAU * 14 * t)) *
        Math.min(1, t * 80, (1.5 - t) * 80);
    });
    return [toBuffer(rubber), toBuffer(spray)];
  }

  const effects = new Map();
  function fx(name) {
    if (effects.has(name)) return effects.get(name);
    const size = { approach:.46, ready:.46, start:.87, drop:.18, swap:.34, brush:.19, bonk:.23,
      streak:.63, stamp:.48, timeout:.79, masterpiece:1.87 }[name];
    if (!Number.isFinite(size)) return null;
    const result = new Float32Array(Math.round(size * HZ));
    function chime(list, gap, strength, delay = 0) {
      list.forEach((note, index) => {
        const start = delay + index * gap;
        const tone = keySample(note, 'glass');
        const len = Math.min(tone.length, Math.floor((size - start) * HZ));
        for (let n = 0; n < len; n++) {
          result[Math.round(start * HZ) + n] += tone[n] * strength * Math.min(1, (len - n) / 600);
        }
      });
    }
    function blip(from, to, amp, duration) {
      const sound = record(duration, t => {
        const phase = TAU * (from * t + (to - from) * t * t / (2 * duration));
        return amp * Math.sin(phase) * Math.min(1, t * 580) * (1 - t / duration) ** 2;
      });
      dub(result, 0, sound, 1);
    }
    switch (name) {
      case 'approach': chime([72,76],.136,.17); break;
      case 'ready': chime([84,91],.038,.23); break;
      case 'start': chime([65, 68, 72, 79], .102, .23); break;
      case 'drop': blip(410, 1270, .19, .11); break;
      case 'swap': blip(530, 260, .18, .08); chime([73, 80], .053, .17, .048); break;
      case 'brush': dub(result, 0, brush(.18), .127); blip(680, 910, .061, .08); break;
      case 'bonk': blip(197, 51, .352, .217); dub(result, 0, snare.subarray(0, 4200), .19); break;
      case 'streak': chime([72, 77, 80, 84], .055, .18); break;
      case 'stamp': dub(result, 0, kick, .37); dub(result, .015, snare, .24);
        chime([68, 75], .038, .163, .078); break;
      case 'timeout': chime([68, 65, 60, 53], .129, .206); break;
      case 'masterpiece':
        dub(result, 0, open, .136);
        chime([53, 60, 63, 67, 68, 72, 77, 80], .078, .176);
        chime([68, 72, 79, 84], .031, .167, .89);
        dub(result, .887, kick, .266);
        break;
    }
    const rendered = toBuffer(result);
    effects.set(name, rendered);
    return rendered;
  }
  return {song, noises, fx};
}

export function groove(quiet = false) {
  let audio, deck, tape, texture;
  let on = false, cursor = 0, live = null;
  const active = new Set(), recent = new Map();
  const cooldown = new Map([['drop', .087], ['swap', .09], ['brush', .14],
    ['bonk', .18], ['streak', .23], ['stamp', .21], ['masterpiece', .8]]);
  function voice(buffer, gain, repeat = false, offset = 0) {
    const node = audio.createBufferSource(), trim = audio.createGain();
    node.buffer = buffer;
    node.loop = repeat;
    trim.gain.value = gain;
    node.connect(trim);
    trim.connect(audio.destination);
    const slot = {node, trim};
    active.add(slot);
    node.onended = () => {
      active.delete(slot);
      node.disconnect();
      trim.disconnect();
    };
    node.start(audio.currentTime, offset);
    return slot;
  }

  function fade(slot) {
    if (!active.delete(slot)) return;
    const now = audio.currentTime;
    slot.trim.gain.setTargetAtTime(0, now, .004);
    slot.node.stop(now + .023);
  }

  function wake() {
    if (audio && !quiet && !audio.startRendering && audio.state === 'suspended') {
      audio.resume().catch(() => {});
    }
  }

  function sync() {
    if (!audio || audio.state === 'closed') return;
    if (on && !quiet) {
      if (live) return;
      tape ??= deck.song();
      texture ??= deck.noises();
      const start = audio.currentTime;
      const bed = voice(tape, 0, true, cursor);
      bed.trim.gain.setTargetAtTime(.72, start, .016);
      const motor=audio.createOscillator(),volume=audio.createGain(),low=audio.createBiquadFilter()
      motor.type='triangle'
      motor.frequency.value=67
      low.frequency.value=370
      volume.gain.value=.016
      motor.connect(low).connect(volume).connect(audio.destination)
      motor.start()
      live = {start, bed, motor, volume, rubber:voice(texture[0], 0, true), paint:voice(texture[1], 0, true)};
    } else if (live) {
      cursor = (cursor + audio.currentTime - live.start) % tape.duration;
      live.volume.gain.setTargetAtTime(0,audio.currentTime,.009)
      live.motor.stop(audio.currentTime+.045)
      fade(live.bed);
      fade(live.rubber);
      fade(live.paint);
      live = null;
    }
  }

  function init(ctx) {
    if (!audio) {
      const Type = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!ctx && !Type) return;
      try { audio = ctx || new Type(); } catch { return; }
      deck = printTape(audio);
    }
    wake();
    sync();
  }

  function mute(flag) {
    quiet = Boolean(flag);
    sync();
    if (quiet) {
      active.forEach(fade);
      recent.clear();
    } else wake();
  }

  function set(flag) {
    on = Boolean(flag);
    sync();
  }

  function tick(speed, slip, painting, combo, charge=0) {
    if (!live) return;
    const v = limit(speed / 16), a = limit((Math.abs(slip) - .055) / 1.445);
    const pressure = painting ? Math.sqrt(v) * (.62 + .31 * a + .07 * limit(combo / 12)) : 0;
    const at = audio.currentTime;
    live.motor.frequency.setTargetAtTime(48+v*115+charge*76,at,.075)
    live.volume.gain.setTargetAtTime(.036*v,at,.065)
    live.rubber.trim.gain.setTargetAtTime(.086 * v * Math.sqrt(a), at, .048);
    live.rubber.node.playbackRate.setTargetAtTime(.56 + .48 * v + .16 * a + charge*.52, at, .068);
    live.paint.trim.gain.setTargetAtTime(.043 * pressure, at, .029);
    live.paint.node.playbackRate.setTargetAtTime(.72 + .31 * v + .18 * a, at, .044);
  }

  function fx(name) {
    if (quiet || !audio || audio.state === 'closed') return;
    const now = audio.currentTime;
    if (now - (recent.get(name) ?? -1) < (cooldown.get(name) ?? .15)) return;
    const sound = deck.fx(name);
    if (!sound) return;
    recent.set(name, now);
    voice(sound, .79);
  }
  return {init, mute, set, tick, fx, get quiet() {return quiet;}};
}
