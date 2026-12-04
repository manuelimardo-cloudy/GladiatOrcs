// Headless balance simulator, active only with ?sim=1 (driven by sim/run.mjs, see sim/README.md); the game
// never loads it. Runs bot-only arena matches through the real game code (upd), with no rendering and a
// virtual clock, faster than real time. Everything that reads performance.now (replay recorder, net
// throttles) uses the virtual clock, so replays play at fought speed. Matches are seeded (Math.random
// replaced per match) so a batch can be repeated; the same seed is similar, not bit-identical.
(() => {
  if (!/[?&]sim=1\b/.test(location.search)) {
    return;
  }
  let vnow = 0;
  performance.now = () => vnow;
  step = () => {}; // the real-time loop does nothing: this file owns the clock
  const SIM = (window.SIM = { rows: null, rp: null, info: null });
  // Telemetry goes to SIM.rows instead of Supabase; the replay goes to SIM.rp instead of IndexedDB.
  tmSend = (rows) => {
    SIM.rows = rows;
  };
  // Short matches count too (the game itself drops anything under TM_MIN seconds).
  tmEnd = (res, wt) => {
    if (!TM.on) {
      return;
    }
    TM.on = false;
    if (PL.length) {
      tmSend(PL.map((pl) => tmRow(pl, res, wt)));
    }
  };
  rsSave = async () => {
    if (!REC.frames) {
      return;
    }
    SIM.rp = recBlob(REC.segs, REC.chain)
      .then((b) => b.arrayBuffer())
      .then((b) => new Uint8Array(b));
  };
  const seedRand = (s) => {
    let a = s >>> 0;
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const yieldUi = () => new Promise((r) => setTimeout(r, 0));
  const b64 = (u) => {
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    }
    return btoa(s);
  };

  SIM.info = () => ({ classes: TB_WN.map((c) => c[1]), bal: tmBal(), build: tmBuild(), arenaCls: ARENA_CLS.slice() });

  // cfg (all optional except cls):
  //   cls: class per player; team: team per player (ignored in free-for-all)
  //   mode: 1 ffa / 2 teams; map: 0 classic / 1 fortress
  //   win: rounds to win; seed; hz: ticks per game second; sk: bot skill 0..1 (default the arena's)
  //   maxRoundS: a longer round is a draw; maxRounds: the match is cut as 'timeout' after this many rounds
  //   replay: return the .orcrep as base64; replayStall: return it only if a round stalled or the match timed out
  //   skills: false = bots only use basic attacks
  //   mult: {class index: factor} scales that class's ARENA_CLS for this match (test balance without editing code)
  SIM.match = async (cfg) => {
    const c = {
        mode: 2, // 1 ffa / 2 teams
        map: 0, // 0 classic / 1 fortress
        win: 3, // rounds to win
        seed: 1, // RNG seed
        hz: 60, // ticks per game second
        sk: null, // bot skill (null = arena default)
        maxRoundS: 120, // a longer round is a draw, s
        maxRounds: 9, // rounds before a 'timeout' cut
        replay: false, // return the replay
        ...cfg,
      },
      n = c.cls.length;
    seedRand(c.seed);
    const _bs = botSkills;
    if (c.skills === false) {
      botSkills = () => {};
    }
    const base = ARENA_CLS.slice();
    for (const k in c.mult || {}) {
      ARENA_CLS[k] = base[k] * c.mult[k];
    }
    try {
      Object.assign(NET, { role: 'solo', slot: 0, conn: null, started: false });
      SIM.rows = null;
      SIM.rp = null;
      ARENA.on = true;
      ARENA.mode = c.mode;
      ARENA.WIN = c.win;
      ARENA.map = c.map == 1 ? 1 : 0;
      reset(
        0,
        c.cls.map((w, i) => ({
          slot: i,
          w,
          fem: i % 2 == 1,
          name: TB_WN[w][1],
          bot: 1,
          team: c.mode == 1 ? i : c.team[i] | 0,
          local: i == 0,
        }))
      );
      if (c.sk != null) {
        for (const pl of PL) {
          pl.sk = c.sk;
        }
      }
      window.BX = c.bx || {};
      if (c.sks) {
        PL.forEach((pl, i) => {
          if (c.sks[i] != null) {
            pl.sk = c.sks[i];
          }
        });
      }
      paused = false;
      const dt = TS / c.hz,
        rounds = [];
      let ticks = 0,
        roundNo = ARENA.round,
        roundT0 = 0,
        roundLogged = false,
        stalls = 0,
        reason = null;
      const hpOf = () => PL.map((p) => [p.team | 0, p.w, +(p.down ? 0 : p.hp / p.max).toFixed(2)]);
      for (;;) {
        vnow += 1000 / c.hz;
        T += dt;
        upd(dt);
        ticks++;
        if (ARENA.round !== roundNo) {
          roundNo = ARENA.round;
          roundT0 = TM.dur;
          roundLogged = false;
        }
        // Round ended: log how long it lasted and who was left (and with how much health).
        if (!roundLogged && (ARENA.next > 0 || state == 'over')) {
          roundLogged = true;
          const alive = PL.filter((p) => !p.down && !p.gone),
            wt = alive.length && new Set(alive.map((p) => p.team)).size == 1 ? alive[0].team : -1;
          rounds.push({ r: roundNo, s: +(TM.dur - roundT0).toFixed(1), w: wt, hp: hpOf() });
        }
        if (state == 'over') {
          break;
        }
        // Stalemate (nobody can finish the other): end the round as a draw. Too many rounds: cut the match.
        if (ARENA.next <= 0 && ARENA.frz <= 0 && TM.dur - roundT0 > c.maxRoundS) {
          stalls++;
          rounds.push({ r: roundNo, s: +(TM.dur - roundT0).toFixed(1), w: -2, hp: hpOf() });
          roundLogged = true;
          if (roundNo >= c.maxRounds) {
            reason = 'timeout';
            break;
          }
          ARENA.next = 0.01;
        }
        if (ticks % 900 == 0) {
          await yieldUi();
        }
        if (ticks > c.hz * 60 * 40) {
          reason = 'timeout';
          break;
        }
      }
      if (reason) {
        tmEnd('quit');
      }
      // Let the recorder see the last seconds (it stops itself 3 s after the end), then close it.
      for (let i = 0; i < c.hz * 4 && REC.on; i++) {
        vnow += 1000 / c.hz;
        T += dt;
        upd(dt);
      }
      const score = ARENA.score.slice(0, c.mode == 1 ? n : 2),
        mx = Math.max(...score),
        top = score.map((s, i) => (s == mx ? i : -1)).filter((i) => i >= 0);
      const out = {
        seed: c.seed,
        mode: c.mode,
        map: c.map,
        win: c.win,
        hz: c.hz,
        cls: c.cls,
        team: PL.map((p) => p.team | 0),
        end: reason || 'win',
        winner: reason || top.length > 1 ? -1 : top[0],
        score,
        nRounds: rounds.length,
        stalls,
        durS: +TM.dur.toFixed(1),
        ticks,
        rounds,
        rows: SIM.rows || [],
      };
      recStop();
      if (c.replay || (c.replayStall && (stalls || reason))) {
        const u = await SIM.rp;
        if (u) {
          out.rp = b64(u);
        }
      }
      SIM.rp = null;
      return out;
    } finally {
      botSkills = _bs;
      ARENA_CLS.splice(0, base.length, ...base);
    }
  };
  // Co-op against the AI mobs, bots only (menu background clips). cfg: cls (class per bot), wave (first
  // wave), secs (clip length), sk (bot skill), seed, hz. Returns the .orcrep as base64 in rp; the clip is cut
  // after secs seconds of fighting.
  SIM.coop = async (cfg) => {
    const c = { cls: [0, 2], wave: 3, secs: 35, hz: 60, seed: 1, sk: 0.9, ...cfg };
    seedRand(c.seed);
    Object.assign(NET, { role: 'solo', slot: 0, conn: null, started: false });
    SIM.rows = null;
    SIM.rp = null;
    ARENA.on = false;
    reset(
      0,
      c.cls.map((w, i) => ({ slot: i, w, fem: i % 2 == 1, name: TB_WN[w][1], bot: 1, local: i == 0 }))
    );
    for (const pl of PL) {
      pl.sk = c.sk;
    }
    for (const e of E) {
      removeEnemy(e);
    }
    E = [];
    Q = [];
    wave = c.wave - 1;
    if (c.foe != null) {
      DIFF_FORCE = c.foe;
    }
    nextWave();
    DIFF_FORCE = null;
    paused = false;
    const dt = TS / c.hz;
    let t = 0,
      down = 0;
    while (t < c.secs) {
      vnow += 1000 / c.hz;
      T += dt;
      upd(dt);
      t += dt / TS;
      if (state == 'over') {
        break;
      }
      if (Math.round(t * c.hz) % 900 == 0) {
        await yieldUi();
      }
    }
    for (let i = 0; i < c.hz * 2 && REC.on; i++) {
      vnow += 1000 / c.hz;
      T += dt;
      upd(dt);
    }
    const alive = PL.filter((p) => !p.down && !p.gone).length;
    recStop();
    const u = await SIM.rp;
    SIM.rp = null;
    tmEnd('quit');
    return { cls: c.cls, wave: c.wave, secs: +t.toFixed(1), state, alive, kills, rp: u ? b64(u) : null };
  };

  document.title = 'sim ready';
  SIM.ready = true;
})();
