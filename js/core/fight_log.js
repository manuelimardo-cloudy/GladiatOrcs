// PvP fight log: samples what each human does per situation in arena fights, so PvP bots can learn from it.
// Host/solo, arena only, humans only. Positions are relative: f = player→opponent, s = f turned 90° left.
// Each finished round goes to Supabase as one row (fight_rounds) with its winner; rounds cut short are dropped.
// Same send rules as telemetry.js. sim/fight_logs.mjs downloads and decodes the rows.
const FL_VER = 2;
const FL_HZ = 10; // samples per second
const FL_MAX_S = 180; // max seconds logged per round
const FL_TABLE = 'fight_rounds';
// One sample = one array in this order (o* = nearest standing opponent).
const FL_COLS = [
  't', // seconds since round start
  'p', // player index in PL
  'o', // opponent index in PL
  'd', // distance to the opponent
  'hp', // health / max health
  'sh', // shield / max health
  'mp', // mana / max mana
  'st', // dash charges
  'c0', // skill 1 cooldown left (s, -1 = not learned)
  'c1', // skill 2 cooldown left (s, -1 = not learned)
  'c2', // skill 3 cooldown left (s, -1 = not learned)
  'cc', // status bits: 1 stunned, 2 rooted, 4 feared, 8 stealthed, 16 casting/channelling
  'wl', // distance to the arena wall
  'ohp', // opponent health / max health
  'osh', // opponent shield / max health
  'ost', // opponent dash charges
  'oc0', // opponent skill 1 cooldown left
  'oc1', // opponent skill 2 cooldown left
  'oc2', // opponent skill 3 cooldown left
  'occ', // opponent status bits (as cc)
  'owl', // opponent distance to the wall
  'oa', // opponent action bits: 1 swinging, 2 casting, 4 dashing, 8 channel/spin
  'ovf', // opponent velocity, f component
  'ovs', // opponent velocity, s component
  'ne', // other enemies within 8 of the player
  'na', // allies within 8 of the player
  'mf', // mean move input since last sample, f
  'ms', // mean move input since last sample, s
  'at', // attacks started since last sample
  'sk', // skills cast since last sample (bits 1, 2, 4)
  'df', // dash direction, f (0,0 = no dash)
  'ds', // dash direction, s
  'af', // cursor relative to the opponent, f
  'as', // cursor relative to the opponent, s
];
// bots: also log bots (off in the game; for testing the logger).
const FL = { id: '', round: -1, t: 0, acc: 0, last: 0, rows: [], st: new Map(), roster: null, bots: false };
const flR = (v, k = 100) => Math.round(v * k) / k;
const flOn = () => TM.on && ARENA.on && PL.some((p) => FL.bots || !p.bot);
function flCc(pl) {
  const e = pl.pvpE || {};
  return (
    (e._st > 0 ? 1 : 0) |
    (e._rt > 0 ? 2 : 0) |
    (e._fear > 0 ? 4 : 0) |
    (pl.stl > 0 ? 8 : 0) |
    (pl.cast || pl.chan ? 16 : 0)
  );
}
const flCd = (pl) => [0, 1, 2].map((i) => (pl.up && pl.up[i] ? flR(Math.max(0, pl.cd[i] || 0) / TS, 10) : -1));
const flWall = (pl) => flR(ARENA.R - Math.hypot(pl.p.x, pl.p.z), 10);
// Nearest standing opponent of pl.
function flOpp(pl) {
  let b = null,
    bd = 1e9;
  for (const o of PL) {
    if (o === pl || o.team === pl.team || o.down || o.gone) {
      continue;
    }
    const d = dist(o.p, pl.p);
    if (d < bd) {
      bd = d;
      b = o;
    }
  }
  return b;
}

function flNewRound() {
  FL.id = TM.id;
  FL.round = ARENA.round;
  FL.t = 0;
  FL.acc = 0;
  FL.last = 0;
  FL.rows = [];
  FL.st.clear();
  FL.roster = PL.map((p) => ({
    cls: p.w,
    team: p.team | 0,
    bot: p.bot ? 1 : 0,
    lvl: p.lvl | 0,
    up: (p.up || []).slice(),
  }));
}

// Per frame (from upd): tracks action edges; takes a sample FL_HZ times a second.
function flTick(dt) {
  if (!flOn()) {
    return;
  }
  if (FL.id !== TM.id || FL.round !== ARENA.round) {
    flNewRound();
  }
  if (state != 'play' || ARENA.frz > 0 || ARENA.next > 0 || FL.t > FL_MAX_S) {
    return;
  }
  const s = dt / TS;
  FL.t += s;
  FL.acc += s;
  for (const pl of PL) {
    if ((pl.bot && !FL.bots) || pl.gone) {
      continue;
    }
    let q = FL.st.get(pl);
    if (!q) {
      const t = tmOf(pl);
      q = { mx: 0, mz: 0, n: 0, atk: t.atk, casts: t.casts.slice(), dashing: false, dv: null, op: null, ox: 0, oz: 0 };
      FL.st.set(pl, q);
    }
    q.mx += pl.inp.mv.x;
    q.mz += pl.inp.mv.z;
    q.n++;
    if (pl.dash > 0 && !q.dashing && pl.dashV) {
      q.dv = { x: pl.dashV.x, z: pl.dashV.z };
    }
    q.dashing = pl.dash > 0;
  }
  if (FL.acc < 1 / FL_HZ) {
    return;
  }
  const span = FL.t - FL.last;
  FL.last = FL.t;
  FL.acc = Math.min(FL.acc - 1 / FL_HZ, 1 / FL_HZ);
  for (const pl of PL) {
    const q = FL.st.get(pl);
    if (!q) {
      continue;
    }
    const tm = tmOf(pl),
      at = tm.atk - q.atk;
    let sk = 0;
    for (let i = 0; i < 3; i++) {
      if (tm.casts[i] > q.casts[i]) {
        sk |= 1 << i;
      }
    }
    const mx = q.n ? q.mx / q.n : 0,
      mz = q.n ? q.mz / q.n : 0,
      dv = q.dv;
    q.atk = tm.atk;
    q.casts = tm.casts.slice();
    q.mx = q.mz = 0;
    q.n = 0;
    q.dv = null;
    const o = flOpp(pl);
    if (pl.down || pl.gone || !o) {
      q.op = null;
      continue;
    }
    const dx = o.p.x - pl.p.x,
      dz = o.p.z - pl.p.z,
      d = Math.hypot(dx, dz) || 0.01,
      fx = dx / d,
      fz = dz / d,
      F = (x, z) => flR(x * fx + z * fz),
      S = (x, z) => flR(x * -fz + z * fx);
    let vx = 0,
      vz = 0;
    if (q.op === o) {
      vx = (o.p.x - q.ox) / span;
      vz = (o.p.z - q.oz) / span;
    }
    q.op = o;
    q.ox = o.p.x;
    q.oz = o.p.z;
    const dl = dv ? Math.hypot(dv.x, dv.z) || 1 : 1,
      ax = pl.cur.x - o.p.x,
      az = pl.cur.z - o.p.z,
      near = (f, r = 8) =>
        PL.filter((x) => x !== pl && x !== o && !x.down && !x.gone && f(x) && dist(x.p, pl.p) < r).length;
    const oa = (o.sw > 0 ? 1 : 0) | (o.cast ? 2 : 0) | (o.dash > 0 ? 4 : 0) | (o.chan || o.spin > 0 ? 8 : 0);
    FL.rows.push([
      flR(FL.t, 10),
      PL.indexOf(pl),
      PL.indexOf(o),
      flR(d),
      flR(pl.hp / pl.max),
      flR(shieldOf(pl) / pl.max),
      flR(pl.mmp ? pl.mp / pl.mmp : 0),
      pl.st | 0,
      ...flCd(pl),
      flCc(pl),
      flWall(pl),
      flR(o.hp / o.max),
      flR(shieldOf(o) / o.max),
      o.st | 0,
      ...flCd(o),
      flCc(o),
      flWall(o),
      oa,
      F(vx, vz),
      S(vx, vz),
      near((x) => x.team !== pl.team),
      near((x) => x.team === pl.team),
      F(mx, mz),
      S(mx, mz),
      at,
      sk,
      dv ? F(dv.x / dl, dv.z / dl) : 0,
      dv ? S(dv.x / dl, dv.z / dl) : 0,
      F(ax, az),
      S(ax, az),
    ]);
  }
}

// Sends the finished round (w = winning team, -1 = draw). Called from arenaDown() before arenaEnd().
// Sampling stops until the next round (ARENA.next / state over).
function flRound(w) {
  if (!flOn() || FL.id !== TM.id || FL.round !== ARENA.round || !FL.rows.length) {
    FL.rows = [];
    return;
  }
  const rows = FL.rows,
    dur = FL.t;
  FL.rows = [];
  if (TM.dev || typeof CompressionStream != 'function' || !TM_CFG.url || !TM_CFG.key || (TM_LOCAL && !TM_FORCE)) {
    if (TM_LOCAL) {
      console.info('[fight log] not sent' + (TM.dev ? ' (match used dev tools)' : ''), {
        round: ARENA.round,
        winner: w,
        samples: rows.length,
        cols: FL_COLS,
        rows,
      });
    }
    return;
  }
  const head = {
    match_id: TM.id,
    round: ARENA.round,
    client_id: tmCid(),
    build: tmBuild(),
    bal: tmBal(),
    test: TM_LOCAL,
    mode: ARENA.mode == 1 ? 'ffa' : 'teams',
    map: ARENA.map | 0,
    online: ONLINE(),
    n_humans: PL.filter((p) => !p.bot).length,
    n_bots: PL.filter((p) => p.bot).length,
    winner_team: w,
    dur_s: Math.round(dur),
    n_samples: rows.length,
    // Level and skill points as the round ends (humans may spend their points during it). v1 rows took them at the start.
    roster: FL.roster.map((r, i) => (PL[i] ? { ...r, lvl: PL[i].lvl | 0, up: (PL[i].up || []).slice() } : r)),
  };
  const b64 = (u) => {
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    }
    return btoa(s);
  };
  new Response(
    new Blob([JSON.stringify({ v: FL_VER, hz: FL_HZ, cols: FL_COLS, rows })])
      .stream()
      .pipeThrough(new CompressionStream('gzip'))
  )
    .arrayBuffer()
    .then((b) => tmPost(FL_TABLE, [{ ...head, log: b64(new Uint8Array(b)) }], false))
    .catch(() => {});
}
