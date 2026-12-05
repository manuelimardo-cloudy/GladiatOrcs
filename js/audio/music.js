// Background music: experimental war drums composed on the fly, so it never loops the same way twice. A
// section is a few bars in one groove, written as hits scheduled shortly before they sound. Toggled from the
// pause menu; M mutes it.
const MUSIC = (() => {
  const BPM = 92, // tempo
    STEP = 60 / BPM / 4, // one 16th note, s
    VOL = 0.3, // master volume
    KEY = 'orcMusic', // localStorage key (on/off)
    AHEAD = 1.5; // scheduling lookahead, s
  let on = true, // music enabled
    kit = null, // rendered instruments (name -> {buf, pan})
    loading = false, // kit is being rendered
    gain = null, // master gain node
    buses = null, // per-instrument panner nodes
    events = [], // scheduled hits [time, instrument, volume, speed]
    next = 0, // start time of the next section, s
    count = 0, // sections composed so far
    recent = []; // last two groove names
  const live = new Set(); // currently playing sources
  try {
    on = localStorage.getItem(KEY) != '0';
  } catch (e) {}
  const rand = (a, b) => a + Math.random() * (b - a),
    pickOne = (a) => a[(Math.random() * a.length) | 0],
    ACC = { X: 1, x: 0.65, o: 0.32 }; // groove characters -> volume

  // Each instrument is synthesized once as a single hit.
  function hit(rate, dur, build) {
    const c = new OfflineAudioContext(1, Math.round(dur * rate), rate),
      nz = c.createBuffer(1, rate, rate),
      nd = nz.getChannelData(0);
    for (let i = 0; i < rate; i++) {
      nd[i] = Math.random() * 2 - 1;
    }
    const env = (d, v, att) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, 0);
      g.gain.exponentialRampToValueAtTime(v, att);
      g.gain.exponentialRampToValueAtTime(0.0001, d);
      g.connect(c.destination);
      return g;
    };
    const tone = (a, b, d, v, ty = 'sine', att = 0.003) => {
      const o = c.createOscillator();
      o.type = ty;
      o.frequency.setValueAtTime(a, 0);
      o.frequency.exponentialRampToValueAtTime(b, d * 0.6);
      o.connect(env(d, v, att));
      o.start();
    };
    const noise = (d, f0, f1, v, ty = 'lowpass', q = 0.8, att = 0.004) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter();
      s.buffer = nz;
      s.loop = true;
      f.type = ty;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, 0);
      f.frequency.exponentialRampToValueAtTime(f1, d);
      s.connect(f);
      f.connect(env(d, v, att));
      s.start();
    };
    build(tone, noise);
    return c.startRendering().then((b) => b.getChannelData(0));
  }
  // name: [length in s, stereo position (-1..1), synth(T = tone, N = noise)]
  const KIT = {
    big: [
      0.9, // length, s
      0, // stereo position
      (T, N) => {
        T(92, 42, 0.9, 0.8);
        T(140, 68, 0.35, 0.25, 'triangle');
        N(0.12, 2400, 200, 0.4);
        N(0.8, 320, 60, 0.3);
      },
    ],
    tom: [
      0.4, // length, s
      -0.35, // stereo position
      (T, N) => {
        T(165, 88, 0.4, 0.4);
        T(240, 130, 0.15, 0.1, 'triangle');
        N(0.1, 3000, 400, 0.22);
      },
    ],
    stick: [0.06, 0.45, (T, N) => N(0.06, 2200, 1500, 0.22, 'bandpass', 5)],
    wood: [
      0.14, // length, s
      0.6, // stereo position
      (T) => {
        T(620, 560, 0.12, 0.22, 'triangle');
        T(930, 870, 0.07, 0.1);
      },
    ],
    anvil: [
      1.1, // length, s
      -0.55, // stereo position
      (T, N) => {
        [523, 1187, 1721, 2593].forEach((f, i) => T(f, f * 0.995, 1.1 - i * 0.2, 0.07 - i * 0.012, 'triangle'));
        N(0.03, 7000, 4000, 0.2, 'highpass');
      },
    ],
    // Talking drum: the pitch bends upwards.
    talk: [
      0.45, // length, s
      0.35, // stereo position
      (T, N) => {
        T(95, 210, 0.45, 0.38, 'sine', 0.01);
        N(0.08, 1400, 500, 0.14, 'bandpass', 2);
      },
    ],
    chain: [0.16, -0.7, (T, N) => N(0.16, 6500, 4500, 0.12, 'highpass', 1, 0.03)],
    gong: [
      2.5, // length, s
      0, // stereo position
      (T, N) => {
        [55, 82.7, 113, 151].forEach((f, i) => T(f, f * 0.98, 2.5 - i * 0.3, 0.22 - i * 0.04, 'sine', 0.03));
        N(2.4, 1200, 150, 0.1, 'bandpass', 1, 0.05);
      },
    ],
    // Rising skin rumble that leads into the next section.
    swell: [1.3, 0, (T, N) => N(1.3, 150, 2600, 0.3, 'lowpass', 2, 1.25)],
  };
  const load = (rate) =>
    Promise.all(
      Object.entries(KIT).map(([k, [d, pan, fn]]) =>
        hit(rate, d, fn).then((data) => {
          const buf = AC.createBuffer(1, data.length, rate);
          buf.copyToChannel(data, 0);
          return [k, { buf, pan }];
        })
      )
    ).then(Object.fromEntries);

  // Grooves: bars per section, len = 16th notes per bar, p = lines per instrument (one per bar, cycled). One
  // character per 16th note: X = accent, x = normal, o = soft, . = rest. Lines of different length phase
  // against each other.
  const GROOVES = {
    march: {
      bars: 4,
      len: 16,
      p: {
        big: ['X.......X.....x.', 'X.....x.X.....x.'],
        tom: ['....x..x....x...', '....x..x....x.xx'],
        stick: ['..o...o...o...oo', 'o.o.o.o.o.o.o.oo'],
      },
    },
    gallop: {
      bars: 4,
      len: 16,
      p: {
        big: ['X.xxX.xxX.xxX.xx', 'X.xxX.xxX...X.X.'],
        tom: ['....X.......X...', '....X.....x.X.xx'],
        chain: ['x.o.x.o.x.o.x.o.'],
      },
    },
    // 7/8: a limping, off-balance march.
    seven: {
      bars: 4,
      len: 14,
      p: {
        big: ['X.....x.X.....', 'X...X...x.X...'],
        tom: ['....x.....x.x.', '..x...x...x.xx'],
        wood: ['x..x..x..x.x..'],
        anvil: ['..........X...', '..............'],
      },
    },
    // Triplet war dance.
    dance: {
      bars: 4,
      len: 12,
      p: {
        big: ['X.....X.....', 'X..x..X.....'],
        talk: ['...x....x.x.', '..x..x...x.x'],
        stick: ['x.ox.ox.ox.o'],
        tom: ['.........xxx', '......x..x..'],
      },
    },
    // Three against four.
    clash: {
      bars: 4,
      len: 16,
      p: {
        big: ['X.......x.......'],
        wood: ['x..'],
        tom: ['o...x'],
        talk: ['......x.......x.', '.............x..'],
        chain: ['..x...x...x...x.'],
      },
    },
    // Breakdown: space, forge hits and heartbeat.
    forge: {
      bars: 2,
      len: 16,
      p: {
        big: ['X..x............'],
        anvil: ['........X.......', '....X.......X...'],
        chain: ['..o.......o...o.'],
        wood: ['.............o.o', '................'],
      },
    },
    // Call and answer between the two drum lines.
    call: {
      bars: 4,
      len: 16,
      p: {
        big: ['X.x.X...........', '................'],
        talk: ['................', 'x.x.x..x........'],
        tom: ['................', '........X.XxX...'],
        stick: ['........o.o.o.o.', 'o...............'],
      },
    },
    charge: {
      bars: 2,
      len: 16,
      p: {
        big: ['X...X...X...X...', 'X...X...X.X.X.X.'],
        tom: ['xoxoXoxoxoxoXoxx'],
        stick: ['..x...x...x...x.'],
        anvil: ['X...............', '................'],
      },
    },
  };
  // Tom fills (last 8 steps used).
  const FILLS = ['..x.x.xxooxxxxXX', 'X..X..X.X.X.XXXX', 'oooxxxXX....X.X.', 'x.xx.x.xx.x.XX..'];

  // Writes one section: its hits [time from section start, instrument, volume, speed] and its length in s.
  function compose(name) {
    const g = GROOVES[name],
      dur = g.bars * g.len * STEP,
      list = [],
      mix = (k, t, v, speed = 1) => list.push([Math.max(0, t), k, v, speed]);
    // Every section gets its own tuning, and sometimes loses one line so the same groove sounds different
    // next time.
    const tune = rand(0.86, 1.14),
      names = Object.keys(g.p),
      mute1 = Math.random() < 0.35 ? pickOne(names.filter((k) => k != 'big')) : null;
    const play = (k, i, ch, swing) => {
      const t = i * STEP + swing + rand(0, 0.008),
        v = ACC[ch] * rand(0.85, 1.1),
        sp = k == 'tom' || k == 'talk' || k == 'wood' ? tune * pickOne([1, 1, 1, 0.8, 1.25]) : rand(0.97, 1.03);
      mix(k, t, v, sp);
      if (ch == 'X' && k != 'anvil') {
        mix(k, t + 0.022, v * 0.35, sp);
      }
    };
    const fillAt = g.bars * g.len - 8,
      fill = Math.random() < 0.7 ? pickOne(FILLS).slice(-8) : null;
    for (const k of names) {
      if (k == mute1) {
        continue;
      }
      const lines = g.p[k],
        seq = Array.from({ length: g.bars }, (_, b) => lines[b % lines.length]);
      // Short lines (polyrhythms) repeat across bar lines.
      const short = lines[0].length < g.len,
        flat = short ? null : seq.join('');
      for (let i = 0; i < g.bars * g.len; i++) {
        if (fill && k == 'tom' && i >= fillAt) {
          continue;
        }
        const ch = short ? lines[0][i % lines[0].length] : flat[i];
        if (ch == '.') {
          if ((k == 'stick' || k == 'tom') && Math.random() < 0.03) {
            play(k, i, 'o', 0);
          }
          continue;
        }
        if (ch == 'o' && Math.random() < 0.15) {
          continue;
        }
        play(k, i, ch, i % 2 ? STEP * 0.08 : 0);
      }
    }
    if (fill) {
      [...fill].forEach((ch, i) => {
        if (ch != '.') {
          play('tom', fillAt + i, ch, 0);
        }
      });
    }
    if (count == 0 || Math.random() < 0.25) {
      mix('gong', 0, 0.8);
    }
    if (Math.random() < 0.35) {
      mix('swell', dur - 1.3, 0.6);
    }
    return { list: list.sort((a, b) => a[0] - b[0]), dur };
  }
  // Never repeats either of the last two grooves; starts on the march.
  function choose() {
    const name = count ? pickOne(Object.keys(GROOVES).filter((k) => !recent.includes(k))) : 'march';
    recent = [name, ...recent].slice(0, 2);
    return name;
  }
  // One stereo position per instrument, into a soft clipper so stacked hits never crack, into the volume.
  function wire() {
    const pre = AC.createGain(),
      clip = AC.createWaveShaper(),
      curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
      curve[i] = Math.tanh((i / 511.5 - 1) * 2);
    }
    pre.gain.value = 0.4;
    clip.curve = curve;
    pre.connect(clip);
    clip.connect(gain);
    buses = {};
    for (const k in kit) {
      const p = AC.createStereoPanner();
      p.pan.value = kit[k].pan;
      p.connect(pre);
      buses[k] = p;
    }
  }
  function queue() {
    const now = AC.currentTime;
    // After a stall, start over from the present instead of firing everything that was missed at once.
    if (next < now) {
      next = now + 0.05;
      events = [];
    }
    while (next < now + AHEAD) {
      const { list, dur } = compose(choose());
      for (const [t, ...e] of list) {
        events.push([next + t, ...e]);
      }
      next += dur;
      count++;
      events.sort((a, b) => a[0] - b[0]);
    }
    while (events.length && events[0][0] < now + AHEAD) {
      const [t, k, v, speed] = events.shift(),
        s = AC.createBufferSource(),
        g = AC.createGain();
      s.buffer = kit[k].buf;
      s.playbackRate.value = speed;
      g.gain.value = v;
      s.connect(g);
      g.connect(buses[k]);
      s.onended = () => {
        live.delete(s);
        g.disconnect();
      };
      live.add(s);
      s.start(Math.max(now, t));
    }
  }
  function start() {
    if (!kit) {
      if (!loading) {
        loading = true;
        load(AC.sampleRate)
          .then((k) => {
            kit = k;
            update();
          })
          .catch(() => {});
      }
      return;
    }
    const t = AC.currentTime;
    gain = AC.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(VOL, t + 0.4);
    gain.connect(mixBus('music'));
    wire();
    next = count = 0;
    events = [];
    recent = [];
  }
  function stop() {
    const t = AC.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.25);
    live.forEach((s) => s.stop(t + 0.3));
    live.clear();
    gain = null;
  }
  // Plays during a match (also while paused or in the market), not in the menus or after the game ends.
  function update() {
    if (!AC) {
      return;
    }
    const want = on && !mute && state != 'menu' && state != 'over';
    if (want && !gain) {
      start();
    } else if (!want && gain) {
      stop();
    }
    if (gain) {
      queue();
    }
  }
  setInterval(update, 250);
  // Speaker icon pinned bottom-right of the pause overlay (outside #pmb so it survives menu redraws); slashed
  // when off.
  const mb = document.getElementById('musbtn'),
    sync = () => {
      if (!mb) {
        return;
      }
      mb.classList.toggle('off', !on);
      mb.title = on ? tl('ui.music_on') : tl('ui.music_off');
      mb.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
  const toggle = () => {
    on = !on;
    try {
      localStorage.setItem(KEY, on ? '1' : '0');
    } catch (e) {}
    sync();
    update();
  };
  if (mb) {
    mb.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      toggle();
    });
    sync();
  }
  return { btn: () => '', toggle };
})();
