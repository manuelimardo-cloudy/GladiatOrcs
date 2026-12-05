// Synthesized sound effects.
let AC, // AudioContext, created on the first user gesture
  mute = false; // muted (M key / menu)
// Master volume (0..1) from the pause-menu slider; every sound and the music route through OUT, one gain
// scales all.
const VOL_KEY = 'orcVolume'; // localStorage key
let masterVol = 1, // slider value 0..1
  OUT = null; // master gain node
try {
  const v = parseFloat(localStorage.getItem(VOL_KEY));
  if (v >= 0 && v <= 1) {
    masterVol = v;
  }
} catch (e) {}
// Squared so the slider feels even to the ear (loudness is roughly logarithmic).
const masterGain = () => masterVol * masterVol;
// Master gain node, created on first use.
const masterOut = () => {
  if (!OUT) {
    OUT = AC.createGain();
    OUT.gain.value = masterGain();
    OUT.connect(AC.destination);
  }
  return OUT;
};
// Per-sound mix: each sound plays through its own gain bus (trim in dB) into the master gain.
// SOUND_MIX holds the committed trims, localStorage the unexported edits made in the sound mix panel.
const MIX_KEY = 'orcSoundMix'; // localStorage key
const MIX_MIN_DB = -30; // lowest trim
const MIX_MAX_DB = 6; // highest trim
let mixKey = null; // sound being played right now: audioOut() routes to its bus
const mixBuses = {}; // sound id -> gain node
let mixEdits = {}; // sound id -> dB, only where it differs from SOUND_MIX
try {
  mixEdits = JSON.parse(localStorage.getItem(MIX_KEY)) || {};
} catch (e) {}
// Trim of a sound in dB: the panel edit, else the committed value, else 0.
const mixDb = (key) => mixEdits[key] ?? SOUND_MIX[key] ?? 0;
// Trim of a sound as a gain multiplier.
const mixGain = (key) => 10 ** (mixDb(key) / 20);
// Gain bus of a sound, created on first use.
const mixBus = (key) => {
  if (!mixBuses[key]) {
    mixBuses[key] = AC.createGain();
    mixBuses[key].gain.value = mixGain(key);
    mixBuses[key].connect(masterOut());
  }
  return mixBuses[key];
};
// Sets the trim of a sound (live), keeping only edits that differ from the committed value.
const setMixDb = (key, db) => {
  const clamped = Math.max(MIX_MIN_DB, Math.min(MIX_MAX_DB, db));
  if (clamped === (SOUND_MIX[key] ?? 0)) {
    delete mixEdits[key];
  } else {
    mixEdits[key] = clamped;
  }
  try {
    localStorage.setItem(MIX_KEY, JSON.stringify(mixEdits));
  } catch (e) {}
  if (mixBuses[key]) {
    mixBuses[key].gain.value = mixGain(key);
  }
};
// Drops every panel edit, back to the committed mix.
const resetMix = () => {
  mixEdits = {};
  try {
    localStorage.removeItem(MIX_KEY);
  } catch (e) {}
  for (const key of Object.keys(mixBuses)) {
    mixBuses[key].gain.value = mixGain(key);
  }
};
// Runs `play` with every node it creates routed to the bus of sound `key`.
const withMix = (key, play) => {
  const previous = mixKey;
  mixKey = key;
  try {
    play();
  } finally {
    mixKey = previous;
  }
};
// setTimeout that keeps the sound bus of the caller.
const mixLater = (play, delayMs) => {
  const key = mixKey;
  setTimeout(() => withMix(key, play), delayMs);
};
// Output node of the sound being played (its bus), or the master gain outside a sound.
const audioOut = () => (mixKey ? mixBus(mixKey) : masterOut());
const setVolume = (v) => {
  masterVol = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem(VOL_KEY, String(masterVol));
  } catch (e) {}
  if (OUT) {
    OUT.gain.setTargetAtTime(masterGain(), AC.currentTime, 0.02);
  }
};
// Recorded one-shots: SRECF maps name -> file, SREC[name] holds the decoded buffer once loaded.
// SAUD: plain <audio> elements, used when fetch() is blocked (opened via file://) so nothing can be decoded.
const SREC = {},
  SAUD = {},
  SRECF = {
    hammer: 'hammer_break.ogg',
    wlkboom: 'warlock_mark_explode.ogg',
    bone: 'necro_bone_shield.ogg',
    fear: 'warlock_fear_cast.ogg',
    cwave: 'cold_wave_slide.ogg',
    chit: 'cold_wave_hit.ogg',
    cube: 'ice_cube.ogg',
    knife: 'evil_knife_hit.ogg',
    fireboom: 'fireball_explosion.ogg',
    fireballcast: 'fireball_cast.ogg',
    firecast: 'fire_basic_whoosh.ogg',
    fireburn: 'fire_burn_stack.ogg',
    fireground: 'fire_ground_burn.ogg',
    firefizzle: 'fire_extinguish.ogg',
    conflagrate: 'fire_conflagrate.ogg',
    firewalk: 'fire_walk.ogg',
    thorn1: 'thorns_1.ogg',
    thorn2: 'thorns_2.ogg',
    thorn3: 'thorns_3.ogg',
    thorn4: 'thorns_4.ogg',
    lvlup: 'level_up.ogg',
    bowshot: 'bow_shot.ogg',
    bowdraw: 'bow_draw.ogg',
    bowpiercing: 'bow_piercing_shot.ogg',
    beartrap: 'bear_trap_snap.ogg',
    bowjump: 'bow_jump_whoosh.ogg',
    beartrapplace: 'bear_trap_place.ogg',
    beartraparmed: 'bear_trap_armed.ogg',
    arrowwhoosh: 'bow_arrow_whoosh.ogg',
    arrowmiss: 'bow_arrow_miss.ogg',
    arrowground: 'bow_arrow_ground.ogg',
  };
let WARB = null, // wave-start war drums (SFX.wave falls back to the synth until decoded)
  DASHB = null, // dash whoosh
  SHOUTB = null, // axe shout
  WHOOB = null, // axe spin whoosh
  SWGB = null, // axe basic swing
  GRRB = null, // axe growl (skill 1)
  warReq = false; // loading already requested
const warLoad = () => {
  if (warReq) {
    return;
  }
  warReq = true;
  const ld = (u, set) =>
    fetch(u)
      .then((r) => r.arrayBuffer())
      .then((b) => AC.decodeAudioData(b))
      .then(set)
      .catch(() => {});
  ld('audio/war_drums.ogg', (d) => (WARB = d));
  ld('audio/dash.ogg', (d) => (DASHB = d));
  ld('audio/axe_shout.ogg', (d) => (SHOUTB = d));
  ld('audio/whoosh.ogg', (d) => (WHOOB = d));
  ld('audio/swing.ogg', (d) => (SWGB = d));
  ld('audio/growl.ogg', (d) => (GRRB = d));
  THORN_B64.forEach((s, i) => {
    const bin = atob(s),
      u8 = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) {
      u8[j] = bin.charCodeAt(j);
    }
    AC.decodeAudioData(u8.buffer)
      .then((d) => (SREC['thorn' + (i + 1)] = d))
      .catch(() => {});
  });
  for (const [k, f] of Object.entries(SRECF)) {
    if (k.startsWith('thorn')) {
      continue;
    }
    const u = encodeURI('audio/' + f).replace(/#/g, '%23');
    const a = new Audio(u);
    a.preload = 'auto';
    SAUD[k] = a;
    fetch(u)
      .then((r) => {
        if (!r.ok) {
          throw new Error('HTTP ' + r.status);
        }
        return r.arrayBuffer();
      })
      .then((b) => AC.decodeAudioData(b))
      .then((d) => (SREC[k] = d))
      .catch(() => {});
  }
};
['pointerdown', 'keydown'].forEach((ev) =>
  addEventListener(ev, () => {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state == 'suspended') {
      AC.resume();
    }
    warLoad();
  })
);
const lastSnd = {}; // last play time per tone key (dedupe within 40 ms)
// Live voices (each sound is a few WebAudio nodes); past AV_MAX new sounds are dropped to spare the audio
// thread.
let AV = 0;
const AV_MAX = 32,
  voice = (n) => {
    AV++;
    n.onended = () => AV--;
  };
function snd(a, b, d, ty, v) {
  if (!AC || mute || AV >= AV_MAX) {
    return;
  }
  const t = AC.currentTime,
    key = ty + a;
  if (t - lastSnd[key] < 0.04) {
    return;
  }
  lastSnd[key] = t;
  const o = AC.createOscillator(),
    g = AC.createGain();
  o.type = ty;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g);
  g.connect(audioOut());
  voice(o);
  o.start(t);
  o.stop(t + d);
}
const SFX = {
  coin: () => snd(900, 1500, 0.08, 'square', 0.05),
  swing: () => snd(420, 120, 0.14, 'sawtooth', 0.05),
  hit: () => snd(180, 60, 0.1, 'square', 0.06),
  die: () => snd(140, 40, 0.25, 'sawtooth', 0.07),
  hurt: () => snd(110, 45, 0.22, 'sawtooth', 0.09),
  totem: () => snd(160, 320, 0.35, 'triangle', 0.12),
  skill: () => snd(250, 600, 0.25, 'sine', 0.1),
  shoot: () => snd(900, 500, 0.08, 'square', 0.03),
  // Arrow Rain: one recorded arrow hitting the ground per drop, silent until it is loaded.
  rain: () => {
    recSnd('arrowground', 0.7);
  },
  fire: () => snd(700, 200, 0.12, 'sawtooth', 0.04),
  // Fire mage basic attack: recorded fire whoosh, falls back to the synth blip until loaded.
  firecast: () => {
    if (!recSnd('firecast', 0.6)) {
      snd(700, 200, 0.12, 'sawtooth', 0.04);
    }
  },
  // Fire mage basic fireball dying on a wall or at the end of its range: recorded fire-extinguish sound.
  firefizzle: () => {
    recSnd('firefizzle', 0.7);
  },
  wave: () => {
    if (!AC || mute) {
      return;
    }
    if (WARB) {
      const b = AC.createBufferSource(),
        g = AC.createGain();
      b.buffer = WARB;
      g.gain.value = 0.375;
      b.connect(g);
      g.connect(audioOut());
      voice(b);
      b.start();
      return;
    }
    for (const [t, v] of [
      [0, 1.3],
      [0.3, 0.8],
      [0.48, 0.8],
      [0.78, 1.45],
    ]) {
      sTone(t, 72, 32, 0.6 * v, 'sine', 0.42 * v, 0.002);
      sTone(t, 130, 55, 0.32 * v, 'sine', 0.16 * v, 0.002);
      sTone(t, 95, 40, 0.45 * v, 'sawtooth', 0.1 * v, 0.004, 0, 380);
      sTone(t + 0.025, 88, 38, 0.3 * v, 'sine', 0.15 * v, 0.002);
      sNoise(t, 0.16, 3000, 250, 0.22 * v, 'lowpass', 0.9);
      sNoise(t, 0.55 * v, 700, 70, 0.17 * v, 'lowpass', 0.7);
    }
  },
  allPicked: () => {
    snd(660, 660, 0.1, 'sine', 0.06);
    mixLater(() => snd(880, 880, 0.18, 'sine', 0.06), 90);
  },
  lvl: () => {
    snd(440, 440, 0.12, 'triangle', 0.1);
    mixLater(() => snd(554, 554, 0.12, 'triangle', 0.1), 110);
    mixLater(() => snd(660, 660, 0.25, 'triangle', 0.1), 220);
  },
};
let NZB = null;
const nzBuf = () => {
  if (!NZB) {
    const n = AC.sampleRate;
    NZB = AC.createBuffer(1, n, n);
    const d = NZB.getChannelData(0);
    for (let i = 0; i < n; i++) {
      d[i] = Math.random() * 2 - 1;
    }
  }
  return NZB;
};
function sNoise(t0, d, f0, f1, v, ty = 'lowpass', q = 1) {
  if (AV >= AV_MAX) {
    return;
  }
  const t = AC.currentTime + t0,
    s = AC.createBufferSource(),
    fl = AC.createBiquadFilter(),
    g = AC.createGain();
  s.buffer = nzBuf();
  s.loop = true;
  fl.type = ty;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t);
  fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl);
  fl.connect(g);
  g.connect(audioOut());
  voice(s);
  s.start(t);
  s.stop(t + d + 0.05);
}
function sTone(t0, a, b, d, ty, v, att = 0.008, vib = 0, lp = 0) {
  if (AV >= AV_MAX) {
    return;
  }
  const t = AC.currentTime + t0,
    o = AC.createOscillator(),
    g = AC.createGain();
  let out = o;
  o.type = ty;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + d);
  if (lp) {
    const f = AC.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(lp, t);
    f.frequency.exponentialRampToValueAtTime(lp * 0.3, t + d);
    o.connect(f);
    out = f;
  }
  if (vib) {
    const l = AC.createOscillator(),
      lg = AC.createGain();
    l.frequency.value = vib;
    lg.gain.value = a * 0.07;
    l.connect(lg);
    lg.connect(o.frequency);
    l.start(t);
    l.stop(t + d + 0.05);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + att);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  out.connect(g);
  g.connect(audioOut());
  voice(o);
  o.start(t);
  o.stop(t + d + 0.05);
}
SFX.pdie = (v = 1) => {
  if (!AC || mute) {
    return;
  }
  sNoise(0, 0.16, 4000, 300, 0.32 * v);
  sTone(0, 95, 32, 0.55, 'sine', 0.4 * v);
  sTone(0.05, 230, 62, 1.15, 'sawtooth', 0.15 * v, 0.04, 7, 1500);
  sTone(0.05, 150, 44, 1.15, 'square', 0.06 * v, 0.04, 5.5, 650);
  sNoise(0.06, 0.95, 1000, 180, 0.09 * v, 'bandpass', 4);
};
SFX.thud = (v = 1) => {
  if (!AC || mute) {
    return;
  }
  sNoise(0, 0.32, 700, 60, 0.45 * v);
  sTone(0, 72, 28, 0.38, 'sine', 0.45 * v);
  sNoise(0.04, 0.55, 2200, 500, 0.05 * v, 'highpass');
};
// Level-up fanfare: rising arpeggio with a shimmer, distinct from the generic 'lvl' blip.
SFX.lvlUp = () => {
  if (!AC || mute) {
    return;
  }
  [523, 659, 784, 1047].forEach((f, i) => sTone(i * 0.09, f, f, 0.28, 'triangle', 0.13));
  sTone(0.36, 1568, 1568, 0.45, 'sine', 0.07, 0.01, 6);
};
// Recorded level-up of this client only (never sent to guests). useFallback: play the synth if not decoded.
function levelUpSound(gain, useFallback) {
  if (!AC || mute) {
    return;
  }
  let played = false;
  withMix('level_up', () => {
    played = recSnd('lvlup', gain);
  });
  if (!played && useFallback) {
    localOnly(() => SFX.lvlUp());
  }
}
// Shop closing soon: three double bell strikes, in step with the screen flashes (#shopflash).
SFX.shopWarn = () => {
  if (!AC || mute) {
    return;
  }
  for (let i = 0; i < 3; i++) {
    const t = i * 0.5;
    sTone(t, 988, 980, 0.3, 'triangle', 0.2);
    sTone(t + 0.14, 1319, 1308, 0.34, 'triangle', 0.18);
    sTone(t, 2637, 2610, 0.2, 'sine', 0.05);
  }
};
// UI button clicks: a bright two-note chime for primary (gold) buttons, a soft short tick for everything
// else. Not SFX entries: sync.js wraps every SFX to broadcast it, and a host's menu clicks must not play on
// guests. The menu background replay forces mute=true each tick; AMB.mw holds the player's real mute, so use
// that while it runs.
const uiMuted = () => (typeof REPLAY != 'undefined' && REPLAY.amb && window.AMB ? AMB.mw : mute);
const UISND = {
  primary: () => {
    if (!AC || uiMuted()) {
      return;
    }
    sTone(0, 520, 520, 0.1, 'triangle', 0.1, 0.004);
    sTone(0.06, 780, 780, 0.2, 'triangle', 0.1, 0.004);
    sTone(0.06, 1560, 1560, 0.12, 'sine', 0.03, 0.004);
  },
  secondary: () => {
    if (!AC || uiMuted()) {
      return;
    }
    sTone(0, 420, 300, 0.06, 'triangle', 0.07, 0.003);
    sNoise(0, 0.025, 3000, 1500, 0.03, 'highpass');
  },
};
// Same selector as the gold button style in css/style.css. Capture phase, so the check runs before any
// handler changes it.
const UI_PRIMARY_SEL =
  '#main button.primary,#lobby .startbtn:not(:disabled):not(.force),#lobby button.on:not(.rdy):not(.rd),#lobby button.lpri,.cls-modal button.on';
// Uses pointerdown (not click): many buttons act on pointerdown and stop propagation or re-render before a
// click. The AudioContext is created here too, since that propagation stop also starves the bubble-phase
// unlock listener above.
const uiClick = (e) => {
  const b = e.target.closest && e.target.closest('button');
  if (!b || b.disabled) {
    return;
  }
  AC = AC || new (window.AudioContext || window.webkitAudioContext)();
  warLoad();
  const play = b.matches(UI_PRIMARY_SEL) ? UISND.primary : UISND.secondary;
  // The context may still be suspended (autoplay policy): play once resume() settles instead of scheduling
  // into a stopped clock.
  if (AC.state == 'suspended') {
    AC.resume()
      .then(play)
      .catch(() => {});
  } else {
    play();
  }
};
addEventListener('pointerdown', uiClick, true);
SFX.chat = () => {
  if (!AC || mute) {
    return;
  }
  sTone(0, 880, 880, 0.09, 'sine', 0.09);
  sTone(0.08, 1320, 1320, 0.16, 'sine', 0.08);
};
SFX.beat = () => {
  if (!AC || mute) {
    return;
  }
  sTone(0, 62, 40, 0.13, 'sine', 0.28);
  sTone(0.2, 58, 38, 0.15, 'sine', 0.2);
};
SFX.rage = () => {
  if (!AC || mute) {
    return;
  }
  sTone(0, 90, 190, 0.5, 'sawtooth', 0.16, 0.05, 11, 900);
  sTone(0.04, 135, 70, 0.6, 'square', 0.07, 0.04, 8, 600);
  sNoise(0, 0.55, 500, 1400, 0.12, 'bandpass', 3);
  for (let i = 0; i < 6; i++) {
    sTone(0.1 + i * 0.07, 260 + i * 40, 620 + i * 60, 0.08, 'sine', 0.09);
  }
};
SFX.over = () => {
  if (!AC || mute) {
    return;
  }
  [
    [220, 0],
    [174.6, 0.5],
    [146.8, 1],
  ].forEach(([f, t]) => {
    sTone(0.7 + t, f, f * 0.985, 1.5, 'triangle', 0.1, 0.06);
    sTone(0.7 + t, f * 1.5, f * 1.48, 1.5, 'sine', 0.03, 0.06);
  });
  sTone(1.7, 73.4, 71, 3.2, 'sawtooth', 0.06, 0.5, 0, 450);
};

// Ability sounds. They are SFX entries so sync.js also sends them to guests.
// T = sTone(start,from,to,dur,wave,vol,attack,vibrato,lowpass), N = sNoise(start,dur,from,to,vol,filter,q).
const lastFx = {}; // last play time per effect (dedupe within 40 ms)
// Plays a recorded buffer; returns false while it isn't loaded so the caller can fall back to the synth.
const recSnd = (k, v) => {
  if (!mixKey) {
    let played = false;
    withMix(k, () => {
      played = recSnd(k, v);
    });
    return played;
  }
  const d = SREC[k];
  if (!d) {
    const a = SAUD[k];
    if (!a || a.error) {
      return false;
    }
    if (AV >= AV_MAX) {
      return true;
    }
    const c = a.cloneNode();
    c.volume = Math.min(1, v * masterGain() * (mixKey ? mixGain(mixKey) : 1));
    c.play().catch(() => {});
    return true;
  }
  if (AV >= AV_MAX) {
    return true;
  }
  const b = AC.createBufferSource(),
    g = AC.createGain();
  b.buffer = d;
  g.gain.value = v;
  b.connect(g);
  g.connect(audioOut());
  voice(b);
  b.start();
  return true;
};
// Plays recorded sound `key` and returns a handle to fade it; null while it isn't loaded or audio is off.
// options: delay (s before it starts), fadeIn (s from silence to `volume`), loop (repeat until stopped),
// overlap (s each repeat starts before the previous ends, so the clip's own fades crossfade).
// Handle: fadeTo(volume, startIn, duration) ramps the gain; stop(fadeSeconds) fades out and ends it.
const recVoice = (key, volume, options = {}) => {
  if (!AC || mute) {
    return null;
  }
  const buffer = SREC[key];
  if (!buffer) {
    return null;
  }
  const delay = options.delay || 0;
  const fadeIn = options.fadeIn || 0;
  const overlap = options.overlap || 0;
  const gainNode = AC.createGain();
  // Inside a sound that has its own mix row (e.g. a skill cast), that row's bus wins; otherwise the clip's own.
  if (mixKey) {
    gainNode.connect(audioOut());
  } else {
    withMix(key, () => gainNode.connect(audioOut()));
  }
  const startAt = AC.currentTime + delay;
  gainNode.gain.setValueAtTime(fadeIn > 0 ? 0 : volume, startAt);
  if (fadeIn > 0) {
    gainNode.gain.linearRampToValueAtTime(volume, startAt + fadeIn);
  }
  const sources = [];
  let stopped = false;
  // Starts one copy of the clip at audio time `at` and, when looping, books the next copy.
  const playCopy = (at) => {
    if (stopped) {
      return;
    }
    const source = AC.createBufferSource();
    source.buffer = buffer;
    source.connect(gainNode);
    voice(source);
    source.start(at);
    sources.push(source);
    source.addEventListener('ended', () => sources.splice(sources.indexOf(source), 1));
    if (!options.loop) {
      return;
    }
    const nextAt = at + buffer.duration - overlap;
    const bookAheadSeconds = 0.5;
    setTimeout(() => playCopy(nextAt), Math.max(0, nextAt - AC.currentTime - bookAheadSeconds) * 1000);
  };
  playCopy(startAt);
  // Ramps the gain to `target` over `duration` s, starting `startIn` s from now.
  const fadeTo = (target, startIn, duration) => {
    const rampStart = AC.currentTime + startIn;
    gainNode.gain.cancelScheduledValues(rampStart);
    gainNode.gain.setValueAtTime(gainNode.gain.value, rampStart);
    gainNode.gain.linearRampToValueAtTime(target, rampStart + duration);
  };
  // Fades out over `fadeSeconds` and ends every copy, booked ones included.
  const stop = (fadeSeconds) => {
    if (stopped) {
      return;
    }
    stopped = true;
    const now = AC.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
    gainNode.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    for (const source of sources) {
      source.stop(now + fadeSeconds);
    }
    setTimeout(() => gainNode.disconnect(), (fadeSeconds + 0.1) * 1000);
  };
  return { fadeTo, stop };
};
const addFx = (k, fn) => {
  SFX[k] = () => {
    if (!AC || mute) {
      return;
    }
    const t = AC.currentTime;
    if (t - lastFx[k] < 0.04) {
      return;
    }
    lastFx[k] = t;
    fn(sTone, sNoise);
  };
};
// Druid thorns: the 4 recordings layered at once; reversed (also at once) when the roots catch someone, built
// on first use.
const THK = ['thorn1', 'thorn2', 'thorn3', 'thorn4'],
  THREV = {};
const thornSnd = (rev) => {
  if (!THK.every((k) => SREC[k])) {
    if (rev || !THK.every((k) => SAUD[k] && !SAUD[k].error)) {
      return false;
    }
    if (AV < AV_MAX) {
      for (const k of THK) {
        recSnd(k, 0.5);
      }
    }
    return true;
  }
  if (AV >= AV_MAX) {
    return true;
  }
  for (const k of THK) {
    let d = SREC[k];
    if (rev) {
      if (!THREV[k]) {
        const r = AC.createBuffer(d.numberOfChannels, d.length, d.sampleRate);
        for (let c = 0; c < d.numberOfChannels; c++) {
          r.getChannelData(c).set(d.getChannelData(c).slice().reverse());
        }
        THREV[k] = r;
      }
      d = THREV[k];
    }
    const b = AC.createBufferSource(),
      g = AC.createGain();
    b.buffer = d;
    g.gain.value = 0.5;
    b.connect(g);
    g.connect(audioOut());
    voice(b);
    b.start();
  }
  return true;
};
Object.entries({
  // War axe: whirlwind, war trance, shout. 'whirl' is each spin.
  w0_0: (T, N) => {
    T(0, 150, 95, 0.22, 'sawtooth', 0.09, 0.02, 0, 900);
    N(0, 0.3, 500, 2600, 0.12, 'bandpass', 2);
  },
  w0_1: (T, N) => {
    if (GRRB && AV < AV_MAX) {
      const b = AC.createBufferSource(),
        g = AC.createGain();
      b.buffer = GRRB;
      g.gain.value = 0.7;
      b.connect(g);
      g.connect(audioOut());
      voice(b);
      b.start();
      return;
    }
    for (let i = 0; i < 3; i++) {
      T(i * 0.16, 85, 45, 0.14, 'sine', 0.35);
    }
    T(0.1, 130, 260, 0.6, 'sawtooth', 0.08, 0.15, 9, 900);
  },
  w0_2: (T, N) => {
    if (SHOUTB && AV < AV_MAX) {
      const b = AC.createBufferSource(),
        g = AC.createGain();
      b.buffer = SHOUTB;
      g.gain.value = 0.7;
      b.connect(g);
      g.connect(audioOut());
      voice(b);
      b.start();
      return;
    }
    T(0, 240, 150, 0.55, 'sawtooth', 0.16, 0.03, 14, 1800);
    T(0, 180, 110, 0.55, 'square', 0.07, 0.03, 11, 900);
    N(0, 0.5, 1600, 500, 0.14, 'bandpass', 2);
  },
  whirl: (T, N) => {
    N(0, 0.18, 700, 3000, 0.14, 'bandpass', 3);
    T(0, 260, 110, 0.14, 'sawtooth', 0.04);
  },
  // Axe spin: recorded whoosh, replayed on every spin hit so it covers the whole whirlwind.
  axewhirl: (T, N) => {
    if (!WHOOB || AV >= AV_MAX) {
      return;
    }
    const b = AC.createBufferSource(),
      g = AC.createGain();
    b.buffer = WHOOB;
    g.gain.value = 0.6;
    b.connect(g);
    g.connect(audioOut());
    voice(b);
    b.start();
  },
  // Axe basic attack: recorded sword whoosh, falls back to the synth swing until loaded.
  axeswing: (T, N) => {
    if (!SWGB) {
      T(0, 420, 120, 0.14, 'sawtooth', 0.05);
      return;
    }
    if (AV >= AV_MAX) {
      return;
    }
    const b = AC.createBufferSource(),
      g = AC.createGain();
    b.buffer = SWGB;
    g.gain.value = 0.6;
    b.connect(g);
    g.connect(audioOut());
    voice(b);
    b.start();
  },
  // Totems: fire, healing, stone claw.
  w1_0: (T, N) => {
    N(0, 0.6, 2400, 200, 0.28);
    T(0, 200, 55, 0.45, 'sawtooth', 0.12, 0.02, 0, 1200);
    T(0, 75, 35, 0.3, 'sine', 0.25);
  },
  w1_1: (T, N) => {
    [523, 659, 784, 1047].forEach((f, i) => T(i * 0.07, f, f, 0.4, 'sine', 0.07, 0.03, 5));
  },
  w1_2: (T, N) => {
    T(0, 95, 38, 0.35, 'sine', 0.35);
    N(0, 0.35, 900, 120, 0.25);
    N(0.08, 0.18, 2200, 700, 0.08, 'bandpass', 4);
  },
  // Empowered totems (Totemic fury): a shared war horn and drum, then fire roar / healing bells / breaking
  // rock.
  fury0: (T, N) => {
    T(0, 110, 108, 0.75, 'sawtooth', 0.12, 0.05, 6, 900);
    T(0, 165, 162, 0.75, 'sawtooth', 0.07, 0.05, 6, 900);
    T(0, 70, 30, 0.45, 'sine', 0.35);
    N(0.12, 0.9, 400, 2800, 0.2, 'bandpass', 1.5);
    N(0.2, 0.8, 3200, 250, 0.2);
    T(0.2, 70, 28, 0.7, 'sawtooth', 0.1, 0.02, 0, 800);
  },
  fury1: (T, N) => {
    T(0, 110, 108, 0.75, 'sawtooth', 0.12, 0.05, 6, 900);
    T(0, 165, 162, 0.75, 'sawtooth', 0.07, 0.05, 6, 900);
    T(0, 70, 30, 0.45, 'sine', 0.35);
    [784, 988, 1175, 1568, 1976].forEach((f, i) => T(0.14 + i * 0.08, f, f, 0.8, 'sine', 0.09, 0.01, 6));
    N(0.15, 0.8, 4000, 7000, 0.05, 'highpass');
  },
  fury2: (T, N) => {
    T(0, 110, 108, 0.75, 'sawtooth', 0.12, 0.05, 6, 900);
    T(0, 165, 162, 0.75, 'sawtooth', 0.07, 0.05, 6, 900);
    T(0, 70, 30, 0.45, 'sine', 0.35);
    N(0.12, 0.55, 600, 60, 0.45);
    T(0.12, 62, 24, 0.85, 'sine', 0.4);
    N(0.26, 0.35, 2600, 500, 0.12, 'bandpass', 5);
    N(0.4, 0.3, 1800, 350, 0.1, 'bandpass', 6);
  },
  // Bow basic attack: recorded bow shot, silent until it is loaded.
  bowshot: () => {
    recSnd('bowshot', 0.8);
  },
  // Piercing Arrow draw: recorded bow stretch, silent until it is loaded.
  bowdraw: () => {
    recSnd('bowdraw', 0.8);
  },
  // Piercing Arrow release: recorded arrow shot, silent until it is loaded.
  bowpiercing: () => {
    recSnd('bowpiercing', 0.8);
  },
  // Bow arrow missing or hitting a wall: recorded whoosh, silent until it is loaded.
  arrowmiss: () => {
    recSnd('arrowmiss', 0.8);
  },
  // Bear Trap snapping shut: recorded metal clap, silent until it is loaded.
  beartrap: () => {
    recSnd('beartrap', 0.9);
  },
  // Piercing Arrow recoil leap: recorded jump whoosh, silent until it is loaded.
  bowjump: () => {
    recSnd('bowjump', 0.8);
  },
  // Bear Trap being set on the ground: recorded assembly clicks, silent until it is loaded.
  beartrapplace: () => {
    recSnd('beartrapplace', 0.8);
  },
  // Bear Trap opening and getting ready: recorded steel clank, silent until it is loaded.
  beartraparmed: () => {
    recSnd('beartraparmed', 0.8);
  },
  // Bow: Arrow Rain cast. Piercing Arrow and Bear Trap use the recorded sounds above (no generic cast).
  // Arrow Rain: many recorded arrow whooshes layered at slightly staggered times (synth until loaded).
  w2_0: (T, N) => {
    const whooshCount = 10;
    const whooshSpread = 0.4;
    let loaded = false;
    for (let whooshIndex = 0; whooshIndex < whooshCount; whooshIndex++) {
      const delay = rnd(0, whooshSpread);
      const volume = rnd(0.3, 0.5);
      loaded = !!recVoice('arrowwhoosh', volume, { delay }) || loaded;
    }
    if (loaded) {
      return;
    }
    for (let i = 0; i < 5; i++) {
      N(i * 0.05, 0.12, 2000, 5200, 0.07, 'bandpass', 6);
    }
    T(0, 320, 140, 0.2, 'triangle', 0.1);
  },
  // Druid: roots, rejuvenate, stoneskin, and the stoneskin explosion.
  w3_0: (T, N) => {
    if (thornSnd(false)) {
      return;
    }
    T(0, 70, 130, 0.55, 'sawtooth', 0.14, 0.08, 18, 500);
    for (let i = 0; i < 5; i++) {
      N(0.05 + i * 0.08, 0.07, rnd(900, 1800), 300, 0.14, 'bandpass', 5);
    }
  },
  w3_1: (T, N) => {
    [392, 494, 587, 784, 988].forEach((f, i) => T(i * 0.09, f, f * 1.01, 0.45, 'triangle', 0.06, 0.05, 6));
    N(0, 0.6, 4000, 7000, 0.025, 'highpass');
  },
  w3_2: (T, N) => {
    N(0, 0.2, 1200, 250, 0.22, 'bandpass', 2);
    T(0, 160, 80, 0.2, 'square', 0.08, 0.008, 0, 700);
    T(0.1, 330, 326, 0.45, 'triangle', 0.08);
  },
  rootgrab: (T, N) => {
    thornSnd(true);
  },
  // Roots erupting when the cast ends: deep ground thump, dirt blast and cracking wood.
  rootburst: (T, N) => {
    T(0, 105, 30, 0.45, 'sine', 0.45);
    N(0, 0.4, 1400, 100, 0.32);
    T(0.02, 190, 60, 0.22, 'sawtooth', 0.1, 0.005, 24, 800);
    for (let i = 0; i < 5; i++) {
      N(0.03 + i * 0.045, 0.05, rnd(1800, 3400), 500, 0.14, 'bandpass', 6);
    }
  },
  // Stoneskin about to blow: dry stone tick + low knock, repeated faster as the time runs out.
  skinwarn: (T, N) => {
    T(0, 1500, 1100, 0.07, 'square', 0.07, 0.002, 0, 3000);
    T(0, 300, 180, 0.09, 'triangle', 0.12, 0.002);
    N(0, 0.03, 5000, 2000, 0.08, 'highpass');
  },
  skinboom: (T, N) => {
    N(0, 0.45, 1800, 90, 0.35);
    T(0, 110, 32, 0.4, 'sine', 0.35);
    for (let i = 0; i < 4; i++) {
      N(0.06 + i * 0.05, 0.06, rnd(1500, 3000), 600, 0.08, 'bandpass', 6);
    }
  },
  // Claws: bloodthirst, rend (and each swipe), piercing strike (charge, full charge, release).
  w4_0: (T, N) => {
    T(0, 120, 60, 0.5, 'sawtooth', 0.16, 0.06, 22, 700);
    T(0.05, 62, 40, 0.14, 'sine', 0.3);
    T(0.25, 58, 38, 0.16, 'sine', 0.25);
  },
  w4_1: (T, N) => {
    N(0, 0.2, 4500, 1200, 0.12, 'bandpass', 4);
    T(0, 200, 110, 0.25, 'sawtooth', 0.08, 0.02, 16, 900);
  },
  w4_2: (T, N) => {
    T(0, 110, 440, 0.42, 'sawtooth', 0.08, 0.2, 10, 1400);
    N(0, 0.42, 300, 2500, 0.07, 'bandpass', 3);
  },
  // Rend: deep, heavy tearing: descending metallic screech + three noise scratches + dull thud.
  rend: (T, N) => {
    N(0, 0.16, 7500, 1500, 0.3, 'bandpass', 5);
    N(0.025, 0.1, 6000, 2200, 0.22, 'highpass');
    N(0.05, 0.09, 5200, 1200, 0.2, 'bandpass', 6);
    T(0, 1500, 260, 0.17, 'sawtooth', 0.11, 0.004, 0, 5000);
    T(0, 2300, 700, 0.1, 'square', 0.04, 0.003, 0, 6000);
    T(0, 150, 48, 0.16, 'sine', 0.3, 0.004);
  },
  // Claws hit on torn tendons: sharp slice, a tight fiber snapping and a wet thud.
  tendon: (T, N) => {
    N(0, 0.07, 9000, 3000, 0.3, 'highpass');
    N(0.015, 0.13, 3800, 700, 0.22, 'bandpass', 5);
    T(0.05, 620, 140, 0.11, 'square', 0.09, 0.002, 0, 2600);
    T(0.05, 1240, 380, 0.07, 'triangle', 0.1, 0.002);
    N(0.07, 0.12, 700, 150, 0.2, 'bandpass', 3);
    T(0.06, 130, 55, 0.12, 'sine', 0.22, 0.004);
  },
  charged: (T, N) => {
    T(0, 880, 1320, 0.18, 'triangle', 0.12);
  },
  pierce: (T, N) => {
    N(0, 0.3, 6500, 500, 0.28, 'bandpass', 2);
    T(0, 420, 60, 0.28, 'sawtooth', 0.11, 0.008, 0, 2000);
  },
  // Guardian: shield bash warning (two rising metal clangs).
  bash_warn: (T, N) => {
    T(0, 1180, 1250, 0.07, 'square', 0.09, 0.003, 0, 5000);
    T(0.05, 1760, 1900, 0.1, 'square', 0.1, 0.003, 0, 6000);
    T(0.05, 2640, 2700, 0.14, 'triangle', 0.07, 0.003);
    N(0, 0.1, 2000, 6000, 0.12, 'bandpass', 4);
  },
  // Guardian: shield bash, defensive circle, defensive stance.
  w5_0: (T, N) => {
    T(0, 190, 70, 0.18, 'square', 0.1, 0.008, 0, 1200);
    T(0, 640, 610, 0.28, 'triangle', 0.1);
    T(0, 975, 950, 0.2, 'sine', 0.05);
    N(0, 0.12, 3000, 400, 0.2);
  },
  w5_1: (T, N) => {
    T(0, 220, 440, 0.5, 'sine', 0.14, 0.08);
    T(0, 330, 660, 0.5, 'triangle', 0.07, 0.08);
    N(0, 0.45, 600, 3500, 0.06, 'bandpass', 4);
  },
  w5_2: (T, N) => {
    [262, 330, 392].forEach((f) => T(0, f, f, 0.6, 'triangle', 0.08, 0.04));
    T(0, 90, 60, 0.2, 'sine', 0.25);
  },
  // Alchemy: healing, stun and war potions, plus the throw and the shattering flask.
  w7_0: (T, N) => {
    [523, 659, 880].forEach((f, i) => T(i * 0.07, f, f * 1.02, 0.3, 'sine', 0.08, 0.02, 6));
    N(0, 0.2, 1200, 3000, 0.06, 'bandpass', 3);
  },
  w7_1: (T, N) => {
    T(0, 900, 300, 0.25, 'square', 0.06, 0.008, 25);
    N(0, 0.2, 1500, 4000, 0.08, 'bandpass', 3);
  },
  w7_2: (T, N) => {
    T(0, 150, 300, 0.35, 'sawtooth', 0.1, 0.05, 9, 1200);
    T(0.05, 220, 440, 0.3, 'triangle', 0.08);
  },
  flask: (T, N) => {
    N(0, 0.18, 700, 2200, 0.09, 'bandpass', 3);
    T(0, 500, 800, 0.1, 'sine', 0.06);
  },
  shatter: (T, N) => {
    N(0, 0.14, 6000, 2500, 0.2, 'highpass');
    N(0.03, 0.3, 900, 200, 0.14);
    T(0, 2200, 1400, 0.08, 'triangle', 0.07);
  },
  // Alchemy passive refunding mana: fast rising bubbles and a sour dissonant chime.
  alcDot: (T, N) => {
    for (let bubbleIndex = 0; bubbleIndex < 6; bubbleIndex++) {
      const pitch = 260 + bubbleIndex * 110;
      T(bubbleIndex * 0.045, pitch, pitch * 2.1, 0.07, 'sine', 0.13, 0.004);
    }
    T(0.27, 1245, 1230, 0.55, 'triangle', 0.13, 0.004, 14);
    T(0.27, 1319, 1300, 0.5, 'triangle', 0.1, 0.004, 17);
    N(0.27, 0.35, 5200, 1800, 0.1, 'bandpass', 5);
  },
  // Two-handed hammer: electric stomp, mace blow, rupture.
  w8_0: (T, N) => {
    T(0, 90, 30, 0.45, 'sine', 0.4);
    N(0, 0.4, 6000, 900, 0.2, 'bandpass', 3);
    T(0, 1200, 200, 0.2, 'square', 0.07, 0.008, 40);
  },
  w8_1: (T, N) => {
    N(0, 0.2, 500, 2200, 0.14, 'bandpass', 2);
    T(0.08, 120, 35, 0.4, 'sine', 0.4);
    N(0.08, 0.3, 1400, 120, 0.28);
  },
  w8_2: (T, N) => {
    if (recSnd('hammer', 0.3)) {
      return;
    }
    N(0, 0.8, 1800, 70, 0.17);
    T(0, 80, 26, 0.7, 'sine', 0.17);
    for (let i = 0; i < 6; i++) {
      N(0.08 + i * 0.07, 0.08, rnd(900, 2200), 300, 0.05, 'bandpass', 5);
    }
  },
  // Hammer victim crashing into a wall: anvil clang, stone crunch, falling rubble and a wobbling "boing".
  wallslam: (T, N) => {
    N(0, 0.06, 7000, 2500, 0.5, 'highpass');
    T(0, 130, 28, 0.7, 'sine', 0.55);
    N(0, 0.45, 1100, 60, 0.5);
    [
      [523, 0.2],
      [1244, 0.13],
      [2093, 0.08],
      [3322, 0.04],
    ].forEach(([f, v]) => T(0, f, f * 0.985, 1.1, 'triangle', v, 0.003));
    for (let i = 0; i < 9; i++) {
      N(0.07 + i * 0.055, 0.05, rnd(700, 2600), 300, 0.2 * (1 - i / 11), 'bandpass', 6);
    }
    T(0.18, 420, 90, 0.7, 'sine', 0.16, 0.02, 13);
  },
  // Two-handed spear: arcane lance, multi thrust, heroic charge.
  w9_0: (T, N) => {
    N(0, 0.2, 900, 3500, 0.16, 'bandpass', 2);
    T(0, 220, 520, 0.18, 'sawtooth', 0.08);
  },
  w9_1: (T, N) => {
    for (let i = 0; i < 4; i++) {
      N(i * 0.07, 0.08, 2200, 4200, 0.1, 'bandpass', 4);
    }
  },
  w9_2: (T, N) => {
    T(0, 150, 330, 0.5, 'sawtooth', 0.14, 0.05, 12, 1400);
    N(0, 0.45, 400, 2600, 0.1, 'bandpass', 2);
  },
  // Ice mage staff: cold wave, blizzard, ice cube, plus the basic ice ball and its explosion.
  w10_0: (T, N) => {
    N(0, 0.7, 200, 900, 0.14, 'bandpass', 1.5);
    T(0, 180, 320, 0.6, 'sine', 0.07, 0.25, 6);
  },
  w10_1: (T, N) => {
    N(0, 1.4, 700, 3200, 0.06, 'bandpass', 2);
    N(0.1, 1.2, 5000, 7000, 0.02, 'highpass');
    T(0, 520, 300, 0.9, 'sine', 0.035, 0.2, 7);
  },
  w10_2: (T, N) => {
    if (recSnd('cube', 0.7)) {
      return;
    }
    [880, 1175, 1568].forEach((f, i) => T(i * 0.05, f, f * 0.99, 0.5, 'triangle', 0.08));
    N(0, 0.25, 6000, 2000, 0.14, 'highpass');
  },
  iceshot: (T, N) => {
    N(0, 0.16, 3000, 6000, 0.08, 'bandpass', 4);
    T(0, 900, 1400, 0.1, 'sine', 0.05);
  },
  iceboom: (T, N) => {
    N(0, 0.3, 7000, 1500, 0.18, 'highpass');
    T(0, 1800, 700, 0.18, 'triangle', 0.08);
    T(0, 120, 50, 0.22, 'sine', 0.22);
  },
  // Each cold wave: a gust of wind that swells and dies down, with a thin whistle. Its impact: a muffled rush
  // and frost crackling.
  coldwave: (T, N) => {
    if (recSnd('cwave', 0.6)) {
      return;
    }
    N(0, 0.75, 250, 1700, 0.3, 'bandpass', 1.4);
    N(0.12, 0.65, 1900, 350, 0.2, 'bandpass', 2.5);
    N(0, 0.7, 500, 150, 0.2);
    T(0.05, 620, 980, 0.55, 'sine', 0.035, 0.2, 9);
  },
  coldhit: (T, N) => {
    if (recSnd('chit', 0.7)) {
      return;
    }
    N(0, 0.55, 2400, 180, 0.3);
    for (let i = 0; i < 7; i++) {
      N(0.03 + i * 0.045, 0.03, rnd(3500, 6500), 2500, 0.11, 'bandpass', 9);
    }
    T(0, 90, 45, 0.3, 'sine', 0.2);
  },
  // Necromancer staff: bone shield, skeletons, spectral hook, plus the bone bolt and the hook's catch.
  w11_0: (T, N) => {
    if (recSnd('bone', 0.7)) {
      return;
    }
    for (let i = 0; i < 5; i++) {
      N(i * 0.05, 0.06, rnd(1200, 2600), 500, 0.16, 'bandpass', 6);
    }
    T(0, 180, 120, 0.4, 'triangle', 0.12);
  },
  w11_1: (T, N) => {
    T(0, 70, 160, 0.7, 'sawtooth', 0.12, 0.15, 7, 700);
    for (let i = 0; i < 7; i++) {
      N(0.1 + i * 0.07, 0.05, rnd(900, 2400), 600, 0.13, 'bandpass', 7);
    }
  },
  w11_2: (T, N) => {
    T(0, 700, 180, 0.45, 'sine', 0.12, 0.02, 14);
    N(0, 0.4, 500, 2600, 0.1, 'bandpass', 3);
  },
  boneshot: (T, N) => {
    N(0, 0.08, 2600, 1200, 0.09, 'bandpass', 5);
    T(0, 520, 260, 0.07, 'triangle', 0.05);
  },
  hookhit: (T, N) => {
    N(0, 0.2, 1800, 300, 0.22);
    T(0, 120, 50, 0.25, 'sine', 0.25);
    T(0.03, 900, 300, 0.25, 'sine', 0.07, 0.01, 18);
  },
  // Deadly touch (3rd hit): dark burst: sub-bass thump, sinking noise roar, cracking bones and a descending
  // dissonant wail.
  necropop: (T, N) => {
    N(0, 0.08, 6000, 1500, 0.4, 'highpass');
    T(0, 95, 24, 0.9, 'sine', 0.55, 0.003);
    T(0, 160, 45, 0.6, 'sawtooth', 0.18, 0.01, 0, 500);
    N(0, 0.7, 1400, 70, 0.45);
    T(0.03, 311, 196, 0.8, 'sawtooth', 0.07, 0.03, 6, 900);
    T(0.03, 330, 208, 0.8, 'sawtooth', 0.07, 0.03, 6, 900);
    for (let i = 0; i < 6; i++) {
      N(0.07 + i * 0.06, 0.05, rnd(900, 2400), 400, 0.16 * (1 - i / 9), 'bandpass', 6);
    }
  },
  // Dual daggers: malign blade (and its hit), stealth, stab & slash.
  w12_0: (T, N) => {
    N(0, 0.18, 4000, 900, 0.18, 'bandpass', 4);
    T(0, 700, 200, 0.2, 'sawtooth', 0.07);
  },
  w12_1: (T, N) => {
    N(0, 0.6, 1800, 200, 0.16, 'bandpass', 2);
    T(0, 300, 80, 0.5, 'sine', 0.1, 0.05, 8);
  },
  w12_2: (T, N) => {
    N(0, 0.1, 6000, 2000, 0.2, 'bandpass', 4);
    N(0.09, 0.12, 5000, 1200, 0.22, 'bandpass', 4);
    T(0.09, 260, 70, 0.18, 'sawtooth', 0.1);
  },
  // Illusion orb: soul twin, shooting star, magic nova, plus the delayed cut and the star's impact.
  w13_0: (T, N) => {
    T(0, 330, 990, 0.4, 'sine', 0.09, 0.05, 9);
    T(0.05, 495, 1320, 0.4, 'triangle', 0.05);
  },
  w13_1: (T, N) => {
    N(0, 0.45, 1500, 6000, 0.08, 'bandpass', 3);
    T(0, 1600, 500, 0.4, 'sine', 0.08);
  },
  w13_2: (T, N) => {
    [392, 523, 659, 880].forEach((f, i) => T(i * 0.06, f, f * 1.02, 0.7, 'sine', 0.06, 0.1, 5));
    N(0, 0.6, 400, 3000, 0.08, 'bandpass', 2);
  },
  illucast: (T, N) => {
    T(0, 700, 1100, 0.18, 'sine', 0.05, 0.02, 12);
  },
  illuhit: (T, N) => {
    N(0, 0.12, 6000, 2500, 0.12, 'bandpass', 4);
    T(0, 1200, 400, 0.12, 'triangle', 0.06);
  },
  starboom: (T, N) => {
    N(0, 0.35, 5000, 400, 0.2);
    T(0, 900, 200, 0.3, 'triangle', 0.1);
    [1318, 1760].forEach((f, i) => T(0.05 + i * 0.05, f, f, 0.3, 'sine', 0.05));
  },
  // Warlock: blood orb, detonation channel (1.5 s warning: quickening heartbeat, rising growl, chattering
  // teeth), dread leap.
  w14_0: (T, N) => {
    N(0, 0.35, 900, 200, 0.2);
    T(0, 260, 70, 0.4, 'sawtooth', 0.09, 0.02, 11, 900);
  },
  w14_1: (T, N) => {
    [0, 0.4, 0.72, 0.98, 1.18, 1.33].forEach((t) => {
      T(t, 85, 45, 0.12, 'sine', 0.4);
      N(t + 0.05, 0.04, 2600, 1400, 0.16, 'bandpass', 9);
    });
    T(0, 70, 520, 1.5, 'sawtooth', 0.11, 1.2, 14, 1800);
    N(0, 1.5, 200, 3200, 0.1, 'bandpass', 3);
  },
  w14_2: (T, N) => {
    N(0, 0.3, 500, 3000, 0.2, 'bandpass', 2);
    T(0, 200, 60, 0.3, 'sawtooth', 0.1);
  },
  wlkshot: (T, N) => {
    N(0, 0.09, 1100, 350, 0.09, 'bandpass', 3);
    T(0, 300, 110, 0.1, 'sine', 0.07);
  },
  wlkblast: (T, N) => {
    N(0, 0.5, 1600, 80, 0.35);
    T(0, 130, 35, 0.45, 'sine', 0.35);
    T(0.08, 900, 300, 0.7, 'sawtooth', 0.06, 0.05, 13, 1500);
  },
  // The jaws snapping shut, then the burst.
  wlkboom: (T, N) => {
    if (recSnd('wlkboom', 0.7)) {
      return;
    }
    N(0, 0.05, 6000, 2500, 0.4, 'bandpass', 6);
    T(0, 1400, 200, 0.07, 'square', 0.14);
    N(0.07, 0.6, 2800, 60, 0.45);
    T(0.07, 150, 30, 0.6, 'sine', 0.45);
    T(0.1, 700, 90, 0.5, 'sawtooth', 0.09, 0.02, 20);
  },
  wlkfear: (T, N) => {
    if (recSnd('fear', 0.7)) {
      return;
    }
    T(0, 500, 160, 0.4, 'sawtooth', 0.08, 0.02, 14, 1200);
    N(0, 0.4, 2500, 500, 0.1, 'bandpass', 3);
  },
  wlkhop: (T, N) => {
    N(0, 0.1, 500, 1800, 0.12, 'bandpass', 3);
    T(0, 180, 520, 0.14, 'sine', 0.16);
  },
  wlkland: (T, N) => {
    N(0, 0.09, 900, 200, 0.2);
    T(0, 160, 60, 0.16, 'sine', 0.3);
  },
  knifehit: (T, N) => {
    if (recSnd('knife', 0.8)) {
      return;
    }
    N(0, 0.15, 2500, 500, 0.2);
    T(0, 900, 150, 0.3, 'square', 0.07, 0.008, 20);
  },
  // Stealth: a soft puff of smoke with a rising-then-falling whistle.
  stealth: (T, N) => {
    N(0, 0.5, 2200, 300, 0.22, 'bandpass', 1.5);
    N(0.05, 0.7, 900, 150, 0.16);
    T(0, 500, 1900, 0.22, 'sine', 0.09, 0.03, 6);
    T(0.2, 1900, 700, 0.4, 'sine', 0.07, 0.01, 5);
  },
  // Blink behind the marked rival: sharp rising shriek, high trembling chime and a burst of smoke.
  dagblink: (T, N) => {
    T(0, 1800, 4200, 0.13, 'square', 0.11, 0.004, 0, 8000);
    T(0.09, 3600, 3300, 0.4, 'triangle', 0.2, 0.004, 26);
    T(0.09, 4800, 4400, 0.32, 'sine', 0.11, 0.004, 31);
    N(0, 0.2, 9000, 4000, 0.18, 'highpass');
    N(0.02, 0.45, 1600, 200, 0.26, 'bandpass', 1.4);
  },
  // Held cut landing on the marked rival: a fast blade swish with a metallic ring.
  dagslice: (T, N) => {
    N(0, 0.16, 7000, 1200, 0.3, 'bandpass', 3);
    T(0.02, 2600, 700, 0.14, 'sawtooth', 0.08);
    T(0.05, 3900, 3700, 0.22, 'triangle', 0.07);
    N(0.08, 0.14, 900, 200, 0.2);
  },
  // Windblade Master: dash with clone, wind cuts buff, leap; plus the flying cut and the landing.
  w15_0: (T, N) => {
    N(0, 0.3, 600, 5000, 0.2, 'bandpass', 3);
    T(0, 500, 1400, 0.2, 'sine', 0.06);
  },
  w15_1: (T, N) => {
    N(0, 0.8, 400, 2600, 0.14, 'bandpass', 2);
    T(0, 260, 780, 0.6, 'triangle', 0.07, 0.1, 9);
  },
  w15_2: (T, N) => {
    N(0, 0.7, 300, 3800, 0.18, 'bandpass', 2);
    T(0, 200, 700, 0.5, 'sine', 0.08);
  },
  // Third-hit warning (0.25 s): a sharp ping, then a fluttering whistle that climbs until the cut flies.
  windwarn: (T, N) => {
    T(0, 2350, 2300, 0.09, 'square', 0.08);
    T(0, 700, 2800, 0.27, 'triangle', 0.22, 0.2, 32);
    T(0, 1050, 4200, 0.27, 'sine', 0.09, 0.2, 32);
    N(0, 0.27, 900, 6500, 0.14, 'bandpass', 6);
  },
  windshot: (T, N) => {
    N(0, 0.28, 5000, 900, 0.22, 'bandpass', 4);
    T(0, 1300, 500, 0.2, 'sine', 0.05);
  },
  // Bard: plucked guitar strings (short triangle/saw notes) and the side drum (low sine thump plus a skin
  // slap). Priest: soft bells and choir-like sine chords.
  w17_0: (T, N) => {
    T(0, 330, 660, 0.7, 'sine', 0.1, 0.08, 6);
    T(0, 495, 990, 0.7, 'sine', 0.06, 0.1, 6);
  },
  w17_1: (T, N) => {
    T(0, 392, 784, 0.6, 'triangle', 0.09, 0.08, 5);
    N(0, 0.4, 2000, 6000, 0.04, 'highpass');
  },
  w17_2: (T, N) => {
    for (const f of [262, 330, 392, 523]) {
      T(0, f, f * 1.01, 0.55, 'sine', 0.08, 0.03, 5);
    }
  },
  // Mud Cultist: wet low thuds.
  w18_0: (T, N) => {
    T(0, 150, 60, 0.35, 'sine', 0.22, 0.01);
    N(0, 0.3, 700, 180, 0.14, 'bandpass', 1.2);
  },
  w18_1: (T, N) => {
    T(0, 130, 55, 0.35, 'sine', 0.22, 0.01);
    N(0, 0.3, 600, 160, 0.14, 'bandpass', 1.2);
  },
  w18_2: (T, N) => {
    T(0, 110, 45, 0.4, 'sine', 0.22, 0.01);
    N(0, 0.35, 500, 140, 0.14, 'bandpass', 1.2);
  },
  mudboom: (T, N) => {
    T(0, 80, 32, 0.6, 'sine', 0.34, 0.004);
    N(0, 0.45, 1200, 120, 0.24, 'lowpass');
    N(0.05, 0.35, 700, 200, 0.12, 'bandpass', 1.5);
  },
  mudroll: (T, N) => {
    T(0, 70, 120, 0.8, 'sine', 0.18, 0.08);
    N(0, 0.8, 300, 800, 0.14, 'bandpass', 1.6);
  },
  mudpunch: (T, N) => {
    T(0, 95, 45, 0.2, 'sine', 0.26, 0.003);
    N(0, 0.16, 900, 220, 0.17, 'bandpass', 1.4);
  },
  prshot: (T, N) => {
    T(0, 880, 1320, 0.16, 'sine', 0.08, 0.004);
    N(0, 0.08, 5000, 8000, 0.03, 'highpass');
  },
  prorb: (T, N) => {
    T(0, 220, 440, 0.5, 'sine', 0.18, 0.01);
    T(0, 880, 660, 0.45, 'triangle', 0.07, 0.01, 8);
    N(0, 0.35, 800, 4000, 0.1, 'bandpass', 2);
  },
  prshield: (T, N) => {
    for (const [i, f] of [523, 659, 784, 1047].entries()) {
      T(i * 0.05, f, f, 0.5, 'sine', 0.09, 0.02, 4);
    }
  },
  prslow: (T, N) => {
    T(0, 660, 330, 0.4, 'triangle', 0.12, 0.01);
    N(0, 0.4, 3000, 500, 0.12, 'bandpass', 1.5);
  },
  prsilence: (T, N) => {
    T(0, 440, 110, 0.5, 'sine', 0.18, 0.01, 12);
    N(0, 0.3, 1200, 200, 0.12, 'lowpass');
  },
  prheal: (T, N) => {
    for (const [i, f] of [587, 740, 880, 1175].entries()) {
      T(i * 0.06, f, f, 0.45, 'sine', 0.08, 0.02, 5);
    }
  },
  bardwave: (T, N) => {
    T(0, 392, 388, 0.22, 'triangle', 0.13, 0.004);
    T(0, 784, 776, 0.12, 'sawtooth', 0.03, 0.004, 0, 2400);
    N(0, 0.04, 3500, 1800, 0.06, 'bandpass', 3);
  },
  bardcone: (T, N) => {
    T(0, 150, 48, 0.28, 'sine', 0.34, 0.004);
    N(0, 0.12, 1400, 300, 0.24, 'bandpass', 1.4);
  },
  bardfinale: (T, N) => {
    for (const [i, f] of [196, 247, 294, 392].entries()) {
      T(i * 0.018, f, f * 0.985, 0.45, 'sawtooth', 0.06, 0.005, 6, 2000);
    }
    T(0, 98, 96, 0.4, 'triangle', 0.14, 0.005);
  },
  bardwar: (T, N) => {
    for (const f of [147, 220, 294, 440]) {
      T(0, f, f * 1.03, 0.6, 'sawtooth', 0.075, 0.01, 14, 2600);
    }
    N(0, 0.45, 500, 3800, 0.16, 'bandpass', 2);
  },
  bardheal: (T, N) => {
    for (const [i, f] of [392, 494, 587, 784].entries()) {
      T(i * 0.11, f, f, 0.5, 'triangle', 0.09, 0.02, 5);
    }
  },
  barddance: (T, N) => {
    for (const [i, f] of [523, 659, 587, 784, 880].entries()) {
      T(i * 0.075, f, f, 0.18, 'triangle', 0.1, 0.005);
    }
    N(0, 0.4, 5000, 8000, 0.04, 'highpass');
  },
  barddrum: (T, N) => {
    T(0, 120, 52, 0.2, 'sine', 0.32, 0.003);
    N(0, 0.07, 900, 250, 0.2, 'lowpass');
    T(0.09, 170, 80, 0.14, 'sine', 0.18, 0.003);
  },
  bardroll: (T, N) => {
    for (let i = 0; i < 5; i++) {
      T(i * 0.045, 140 + i * 12, 55, 0.16, 'sine', 0.2, 0.003);
      N(i * 0.045, 0.06, 1600, 400, 0.12, 'bandpass', 1.5);
    }
    T(0.26, 90, 36, 0.45, 'sine', 0.4, 0.004);
  },
  bardland: (T, N) => {
    T(0, 110, 34, 0.4, 'sine', 0.4, 0.004);
    N(0, 0.3, 2200, 200, 0.22, 'lowpass');
    for (const f of [220, 277, 330]) {
      T(0.03, f, f * 0.98, 0.4, 'sawtooth', 0.05, 0.01, 7, 1800);
    }
  },
  w16_0: (T, N) => {
    for (const [i, f] of [330, 415, 494].entries()) {
      T(i * 0.06, f, f, 0.3, 'triangle', 0.09, 0.004);
    }
  },
  w16_1: (T, N) => {
    T(0, 105, 60, 0.22, 'sine', 0.3, 0.003);
    N(0, 0.1, 1000, 300, 0.16, 'bandpass', 1.5);
  },
  w16_2: (T, N) => {
    T(0, 260, 880, 0.35, 'triangle', 0.12, 0.01, 10);
    N(0, 0.3, 500, 3000, 0.1, 'bandpass', 3);
  },
  windland: (T, N) => {
    N(0, 0.5, 2600, 150, 0.3);
    T(0, 120, 45, 0.35, 'sine', 0.3);
    N(0.02, 0.2, 6000, 2500, 0.15, 'bandpass', 3);
  },
  // Item actives.
  potion: (T, N) => {
    for (let i = 0; i < 3; i++) {
      T(i * 0.1, 300 + i * 60, 160 + i * 40, 0.09, 'sine', 0.18);
    }
    T(0.32, 600, 900, 0.18, 'triangle', 0.07);
  },
  regen: (T, N) => {
    [440, 554, 659].forEach((f, i) => T(i * 0.1, f, f * 1.02, 0.5, 'sine', 0.07, 0.1, 4));
  },
  charges: (T, N) => {
    [700, 900, 1150, 1500].forEach((f, i) => T(i * 0.05, f, f * 1.2, 0.1, 'triangle', 0.07));
  },
  heal: (T, N) => {
    [660, 880, 1320].forEach((f, i) => T(i * 0.08, f, f, 0.45, 'sine', 0.09, 0.03));
  },
  // Dash: recorded whoosh (audio/dash.ogg), silent until it has loaded.
  dash: (T, N) => {
    if (!DASHB || AV >= AV_MAX) {
      return;
    }
    const b = AC.createBufferSource(),
      g = AC.createGain();
    b.buffer = DASHB;
    g.gain.value = 0.5;
    b.connect(g);
    g.connect(audioOut());
    voice(b);
    b.start();
  },
  roll: (T, N) => {
    N(0, 0.3, 1400, 250, 0.18);
    N(0.18, 0.16, 900, 200, 0.12);
  },
  flash: (T, N) => {
    T(0, 200, 2400, 0.12, 'square', 0.05);
    T(0.1, 2400, 600, 0.18, 'sine', 0.1);
    N(0, 0.15, 7000, 2000, 0.1, 'highpass');
  },
  // Monster abilities: slime leap, bomb fuse and blast, specter, scorpion.
  leap: (T, N) => {
    T(0, 120, 420, 0.3, 'sine', 0.14, 0.05, 12);
  },
  splat: (T, N) => {
    N(0, 0.28, 1500, 120, 0.3);
    T(0, 220, 50, 0.25, 'sine', 0.2, 0.008, 20);
  },
  fuse: (T, N) => {
    N(0, 0.75, 5000, 7000, 0.07, 'highpass');
    for (let i = 0; i < 5; i++) {
      T(i * (0.18 - i * 0.015), 900 + i * 150, 900 + i * 150, 0.05, 'square', 0.05);
    }
  },
  boom: (T, N) => {
    N(0, 0.6, 3000, 60, 0.45);
    T(0, 100, 26, 0.55, 'sine', 0.45);
  },
  // Fire mage great fireball cast: recorded clip, falls back to a short synth whoosh until loaded.
  fireballcast: (T, N) => {
    if (recSnd('fireballcast', 0.7)) {
      return;
    }
    N(0, 0.25, 600, 3000, 0.12, 'bandpass', 2);
  },
  fireboom: (T, N) => {
    if (recSnd('fireboom', 0.7)) {
      return;
    }
    N(0, 0.6, 3000, 60, 0.45);
    T(0, 100, 26, 0.55, 'sine', 0.45);
  },
  // Fire mage Conflagrate: recorded explosion, falls back to the synth boom until loaded.
  conflagrate: (T, N) => {
    if (recSnd('conflagrate', 0.7)) {
      return;
    }
    N(0, 0.6, 3000, 60, 0.45);
    T(0, 100, 26, 0.55, 'sine', 0.45);
  },
  phase: (T, N) => {
    T(0, 300, 900, 0.6, 'sine', 0.09, 0.3, 8);
    T(0, 306, 880, 0.6, 'triangle', 0.05, 0.3, 6);
  },
  blink: (T, N) => {
    T(0, 1400, 180, 0.22, 'sine', 0.14, 0.008, 30);
    N(0, 0.2, 500, 4000, 0.08, 'bandpass', 4);
  },
  aim: (T, N) => {
    for (let i = 0; i < 8; i++) {
      N(i * 0.06, 0.035, 3000, 2200, 0.1, 'bandpass', 8);
    }
  },
  sting: (T, N) => {
    N(0, 0.2, 7000, 1800, 0.16, 'bandpass', 4);
    T(0, 900, 200, 0.16, 'sawtooth', 0.05);
  },
  shadowaim: (T, N) => {
    T(0, 110, 330, 0.58, 'sawtooth', 0.07, 0.2, 12, 900);
    N(0, 0.58, 300, 2400, 0.07, 'bandpass', 5);
  },
  shadowray: (T, N) => {
    N(0, 0.35, 3500, 250, 0.24, 'bandpass', 2);
    T(0, 520, 50, 0.35, 'sawtooth', 0.12, 0.008, 0, 1800);
  },
  shadoworb: (T, N) => {
    T(0, 330, 180, 0.22, 'sine', 0.09, 0.02, 9);
  },
  shadowboom: (T, N) => {
    N(0, 0.32, 1200, 100, 0.22);
    T(0, 140, 40, 0.3, 'sine', 0.25);
  },
}).forEach(([k, fn]) => addFx(k, fn));
// Routes every sound through its own mix bus (sync.js wraps these afterwards to broadcast them).
for (const key of Object.keys(SFX)) {
  const play = SFX[key];
  SFX[key] = (...args) => withMix(key, () => play(...args));
}
for (const key of Object.keys(UISND)) {
  const play = UISND[key];
  UISND[key] = () => withMix('ui_' + key, play);
}
// Ids of every sound the mix panel lists: effects, UI clicks, the recorded level-up and the music.
const mixKeys = () => [
  ...Object.keys(SFX),
  ...Object.keys(UISND).map((key) => 'ui_' + key),
  'level_up',
  'fireburn',
  'fireground',
  'firewalk',
  'music',
];
// Mix panel order of each class's own sounds, by class id: [sound id, slot]. Slots: 0 passive, 1 basic attack,
// 2-4 skills 1-3. Within a slot, the skill cast `w<wire>_<skill>` goes first, then this list's order.
const SOUND_SLOTS = {
  axe: [
    ['axeswing', 1],
    ['whirl', 2],
    ['axewhirl', 2],
  ],
  shaman: [
    ['fire', 2],
    ['fury0', 2],
    ['fury1', 3],
    ['fury2', 4],
  ],
  bow: [
    ['bowshot', 1],
    ['arrowmiss', 1],
    ['rain', 2],
    ['bowdraw', 3],
    ['bowpiercing', 3],
    ['bowjump', 3],
    ['beartrapplace', 4],
    ['beartraparmed', 4],
    ['beartrap', 4],
  ],
  druid: [
    ['rootgrab', 2],
    ['rootburst', 2],
    ['skinwarn', 4],
    ['skinboom', 4],
  ],
  claws: [
    ['tendon', 0],
    ['rend', 3],
    ['charged', 4],
    ['pierce', 4],
  ],
  guardian: [['bash_warn', 2]],
  fire: [
    ['fireburn', 0],
    ['firecast', 1],
    ['firefizzle', 1],
    ['fireballcast', 2],
    ['fireboom', 2],
    ['fireground', 2],
    ['conflagrate', 3],
    ['firewalk', 4],
  ],
  alchemy: [
    ['alcDot', 0],
    ['flask', 1],
    ['shatter', 1],
  ],
  hammer: [['wallslam', 3]],
  ice: [
    ['iceshot', 1],
    ['iceboom', 1],
    ['coldwave', 2],
    ['coldhit', 2],
  ],
  necro: [
    ['necropop', 0],
    ['boneshot', 1],
    ['hookhit', 4],
  ],
  daggers: [
    ['knifehit', 2],
    ['stealth', 3],
    ['dagblink', 4],
    ['dagslice', 4],
  ],
  illusion: [
    ['illucast', 1],
    ['illuhit', 1],
    ['starboom', 3],
  ],
  warlock: [
    ['wlkshot', 1],
    ['wlkboom', 3],
    ['wlkfear', 3],
    ['wlkhop', 4],
    ['wlkblast', 4],
    ['wlkland', 4],
  ],
  windblade: [
    ['windwarn', 1],
    ['windshot', 1],
    ['windland', 4],
  ],
  bard: [
    ['bardwave', 1],
    ['bardcone', 1],
    ['bardfinale', 1],
    ['bardwar', 2],
    ['bardheal', 2],
    ['barddance', 2],
    ['barddrum', 3],
    ['bardroll', 4],
    ['bardland', 4],
  ],
  priest: [
    ['prshot', 1],
    ['prorb', 2],
    ['prshield', 3],
    ['prslow', 4],
    ['prsilence', 4],
    ['prheal', 4],
  ],
  mud: [
    ['mudpunch', 1],
    ['mudboom', 2],
    ['mudroll', 3],
  ],
};
// Plays a sound by mix id on this client only, for the mix panel preview.
const mixPreview = (key) => {
  if (!AC) {
    return;
  }
  if (AC.state == 'suspended') {
    AC.resume();
  }
  if (key == 'level_up') {
    levelUpSound(LEVEL_UP_FX.ownGain, true);
  } else if (key == 'ui_primary' || key == 'ui_secondary') {
    UISND[key.slice(3)]();
  } else if (SFX[key]) {
    localOnly(() => SFX[key]());
  } else if (SRECF[key]) {
    recSnd(key, 1);
  }
};
// Volume slider pinned bottom-right of the pause overlay, next to the music button (outside #pmb: survives
// redraws).
{
  const box = document.getElementById('volbox'),
    sl = document.getElementById('volsl');
  if (box && sl) {
    const sync = () => {
      box.classList.toggle('mute', masterVol == 0);
      box.classList.toggle('lo', masterVol > 0 && masterVol < 0.5);
    };
    sl.value = Math.round(masterVol * 100);
    sync();
    sl.addEventListener('input', () => {
      setVolume(sl.value / 100);
      sync();
    });
    box.addEventListener('pointerdown', (e) => e.stopPropagation());
    // Hand focus back to the game so P / Escape keep working (input.js ignores keys typed into inputs).
    sl.addEventListener('change', () => sl.blur());
  }
}
