// Main-menu background: short bot fights (1v1, 2v2, free-for-all, co-op vs mobs) from showcase/*.orcrep,
// looped through the replay player (replay.js) under the title. Scenery only: no HUD, sound, input, recording
// or telemetry. Clips are made by `yarn showcase`. Runs only while the main menu is on screen.
(() => {
  const preOff = () => document.body.classList.remove('amb-pre');
  if (/[?&]sim=1\b/.test(location.search) || !recOk || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return preOff();
  }
  window.ambReady = 1;
  // AMB: tok = run token (stale loops stop), list = clips, q = shuffled queue, next = preloading clip,
  // fading = clip nearly over, mw = the player's real mute, last = last clip index.
  const AMB = (window.AMB = { tok: 0, list: null, q: [], next: null, fading: false, mw: false, last: -1 }),
    fade = document.createElement('div');
  fade.id = 'amb-fade';
  document.body.appendChild(fade);
  const main = $('main'),
    CUT_ARENA = 1800, // ms trimmed from the end of arena clips (default 800)
    MAX_MS = 40e3, // max clip length, ms
    FADE_MS = 600; // fade in/out, ms
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // While a clip plays the replay player has NET.role='guest' and state 'play'; otherwise we need the idle
  // solo menu.
  const ok = () =>
    !main.classList.contains('h') && (REPLAY.amb || (NET.role == 'solo' && state == 'menu' && !REPLAY.on));

  // Shuffled queue, never repeating the same kind twice in a row when it can avoid it.
  function pick() {
    if (!AMB.q.length) {
      AMB.q = AMB.list.map((_, i) => i).sort(() => Math.random() - 0.5);
      if (AMB.list[AMB.q[0]].f === AMB.last) {
        AMB.q.push(AMB.q.shift());
      }
    }
    const i = AMB.q.findIndex((k) => AMB.list[k].kind !== (AMB.list[AMB.last] || {}).kind);
    const k = AMB.q.splice(i < 0 ? 0 : i, 1)[0];
    AMB.last = k;
    return AMB.list[k];
  }
  async function load(c) {
    const r = await fetch('showcase/' + c.f);
    if (!r.ok) {
      throw Error(r.status);
    }
    const p = await rpParse(await r.blob());
    // Clips from older game versions still play (scenery only): no version check.
    return { p, skip: Math.max(0, Math.min(c.skip | 0, p.ts[p.ts.length - 1] - p.ts[0] - 8000)) };
  }
  // Next playable clip (a broken or stale one is skipped); null only if several in a row fail.
  const nextClip = async () => {
    for (let n = 0; n < 4; n++) {
      try {
        return await load(pick());
      } catch (e) {
        console.warn('showcase', e);
      }
    }
    return null;
  };

  function play({ hd, lines, ts }, skip) {
    const arena = (hd.mode | 0) > 0,
      t0 = ts[0];
    if (!AMB.mw && !REPLAY.amb) {
      AMB.mw = mute;
    }
    Object.assign(REPLAY, {
      on: true,
      amb: true,
      hd,
      lines,
      ts,
      i: 0,
      clock: t0,
      now: t0,
      dur: Math.min(ts[ts.length - 1] - (arena ? CUT_ARENA : 800), t0 + skip + MAX_MS),
      spd: 1,
      pause: false,
      fol: null,
      marks: [],
      cz: 1,
    });
    NET.role = 'guest';
    NET.slot = hd.rec | 0;
    NET.conn = null;
    mute = true;
    beginOnline(
      hd.roster.map((r) => ({
        slot: r.slot | 0,
        w: r.w | 0,
        fem: !!r.fem,
        name: String(r.name || '').slice(0, 16),
        bot: 1,
        team: r.team | 0,
      })),
      hd.mode | 0,
      hd.win || 3,
      hd.map | 0
    );
    REPLAY.fol = LP;
    if (document.body.classList.contains('amb-pre')) {
      fade.classList.add('pre');
      fade.style.opacity = 1;
      fade.style.transitionDuration = '1.4s';
    } // first clip: fades in from the boot backdrop
    document.body.classList.add('rp', 'amb');
    preOff();
    AMB.fading = false;
    rpSeek(t0 + skip);
    camF.copy(ambFocus());
    dirty = true;
  }

  async function run() {
    const tok = ++AMB.tok;
    // Until the first clip is on screen the menu sits on black with no HUD (not on the idle market room /
    // leftover match).
    if (!document.body.classList.contains('amb-pre')) {
      document.body.classList.add('amb-boot');
      fade.style.opacity = 1;
    }
    try {
      if (!AMB.list) {
        const r = await fetch('showcase/index.json');
        if (!r.ok) {
          return;
        }
        AMB.list = await r.json();
      }
      if (!AMB.list.length) {
        return;
      }
      let clip = await nextClip(),
        good = clip;
      while (tok === AMB.tok) {
        if (!clip) {
          clip = good;
        } // nothing new could be loaded: repeat the last clip rather than going black
        if (!clip || !ok()) {
          return;
        }
        play(clip.p, clip.skip);
        AMB.next = nextClip();
        await sleep(120);
        if (tok !== AMB.tok) {
          return;
        }
        fade.style.opacity = 0;
        while (tok === AMB.tok && !AMB.fading) {
          await sleep(100);
        } // ambTick raises the flag shortly before the clip ends
        if (tok !== AMB.tok) {
          return;
        }
        fade.classList.remove('pre');
        fade.style.transitionDuration = '';
        fade.style.opacity = 1;
        await sleep(FADE_MS);
        if (tok !== AMB.tok) {
          return;
        }
        clip = await AMB.next;
        if (clip) {
          good = clip;
        }
      }
    } catch (e) {
      console.warn('showcase', e);
      if (tok === AMB.tok) {
        ambStop();
      }
    } finally {
      if (tok === AMB.tok) {
        if (REPLAY.amb) {
          fade.style.opacity = 0;
        } else {
          document.body.classList.remove('amb-boot');
          preOff();
        }
      }
    }
  } // never leave the black veil up

  // Leaves the world as the menu expects it (same as boot): fresh solo state, frozen.
  function ambStop() {
    if (!REPLAY.amb) {
      return;
    }
    AMB.tok++;
    AMB.next = null;
    fade.style.opacity = 1;
    rpClear();
    $('killfeed').replaceChildren();
    Object.assign(REPLAY, { on: false, amb: false, lines: null, ts: null });
    document.body.classList.remove('rp', 'amb', 'amb-boot', 'amb-pre');
    Object.assign(NET, { role: 'solo', slot: 0, conn: null, started: false });
    ARENA.on = false;
    ARENA.mode = 0;
    reset();
    state = 'menu';
    REC.pending = false;
    dirty = true;
    SPEC = null;
    R.domElement.style.filter = '';
    DVG.style.opacity = 0;
    $('msg').style.opacity = 0;
    mute = AMB.mw;
  }
  window.ambStop = ambStop;

  // The camera frames the fighters still standing: their centre, zoomed out as they spread and shifted so the
  // action sits above the title.
  const cp = { x: 0, y: 0, z: 0 };
  window.ambFocus = function () {
    SPEC = null;
    SPL.style.display = 'none';
    R.domElement.style.filter = '';
    DVG.style.opacity = 0;
    let al = PL.filter((p) => !p.down && !p.gone);
    if (!al.length) {
      al = PL.filter((p) => !p.gone);
    }
    if (!al.length) {
      return LP.p;
    }
    let x = 0,
      z = 0;
    for (const p of al) {
      x += p.p.x;
      z += p.p.z;
    }
    x /= al.length;
    z /= al.length;
    let sp = 0;
    for (const p of al) {
      sp = Math.max(sp, Math.hypot(p.p.x - x, p.p.z - z));
    }
    const cz = (REPLAY.cz = Math.min(1.7, Math.max(0.9, 0.8 + sp * 0.055)));
    cp.x = x;
    cp.z = z + 5.5 * cz; // looking a bit south puts the fight above the title/buttons
    return cp;
  };
  {
    const _t = replayTick;
    replayTick = function (g, r) {
      _t(g, r);
      if (!REPLAY.amb) {
        return;
      }
      mute = true;
      if (REPLAY.clock >= REPLAY.dur - FADE_MS - 100) {
        AMB.fading = true;
      }
    };
  }

  // Keys do nothing to the scenery (typing in the name / code boxes still works).
  for (const t of ['keydown', 'keyup']) {
    addEventListener(
      t,
      (e) => {
        if (REPLAY.amb && !/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) {
          e.stopImmediatePropagation();
        }
      },
      true
    );
  }

  // Start when the main menu is shown, stop when it closes (lobby, solo, replay list...).
  new MutationObserver(() => {
    if (main.classList.contains('h')) {
      ambStop();
      preOff();
    } else if (ok() && !REPLAY.amb) {
      run();
    }
  }).observe(main, { attributes: true, attributeFilter: ['class'] });
  if (ok()) {
    run();
  } else {
    preOff();
  } // right away: the menu never shows the idle world
})();
