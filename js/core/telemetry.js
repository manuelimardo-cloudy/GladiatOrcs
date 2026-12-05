// Balance telemetry: per-player match counters, sent to Supabase as one row per player at match end.
// Only the host/solo sends (it simulates for everyone; guests and replays don't), so each match is sent once.
// Damage/healing is credited to the causer and a source: b basic attack, s0-s2 skills, p class passive, x items/other.
// TSRC/TOWN = source and owner of whatever is hitting now. skill() sets them; later effects (projectiles, zones, DoTs,
// channels, summons) carry their own src and restore it via tmRun/withPS. TSPLIT hands shares of a hit to other sources.
// url/key are the project URL and anon key (public by design; table is insert-only, see supabase/schema.sql).
// Never put the service_role key here.
const TM_CFG = {
  url: 'https://kjnrqejxnxqutqpvyzuq.supabase.co',
  key: 'sb_publishable_ExQXKWzH9v6ia5kQtLpsJQ_bYp1STPn',
  table: 'match_results',
};
// Game version of every row (version.json, `yarn version:bump`); `bal` below changes on its own with any balance number.
const tmBuild = () => (typeof window != 'undefined' && window.GAME_VERSION) || null;
const TM_MIN = 20; // min seconds of play for a match to be sent
// On localhost nothing is sent unless the URL has ?tm=1; those rows are marked test=true.
const TM_LOCAL = /^(localhost|127\.|\[::1\]|192\.168\.|10\.)/.test(location.hostname),
  TM_FORCE = /[?&]tm=1\b/.test(location.search);
let TSRC = null,
  TOWN = null,
  TSPLIT = null;
const TM = { on: false, id: '', dur: 0, dev: false };
const tmZ = () => ({ b: 0, s0: 0, s1: 0, s2: 0, p: 0, x: 0 });
const tmNew = () => ({
  dmg: tmZ(), // damage dealt by source
  heal: tmZ(), // healing done by source
  shd: tmZ(), // shield granted by source
  casts: [0, 0, 0], // casts per skill slot
  atk: 0, // basic attacks
  taken: 0, // health lost to damage
  abs: 0, // damage absorbed by shields
  healIn: 0, // healing received
  kills: 0,
  deaths: 0,
  revives: 0,
  alive: 0, // seconds alive
});
const tmOf = (pl) => pl.tm || (pl.tm = tmNew());
function tmRun(src, ow, fn) {
  const s = TSRC,
    o = TOWN;
  TSRC = src || null;
  TOWN = ow || null;
  try {
    return fn();
  } finally {
    TSRC = s;
    TOWN = o;
  }
}
function tmSplit(sp, fn) {
  const o = TSPLIT;
  TSPLIT = sp;
  try {
    return fn();
  } finally {
    TSPLIT = o;
  }
}
// withP that also tags the hits inside fn with src (as the player pl).
const withPS = (pl, src, fn) => withP(pl, () => tmRun(src, null, fn));

// Damage d actually dealt by the current hitter (TOWN, else P). TSPLIT entries are [src, share, owner?].
// An axe in War Trance owes the skill the extra share of each of its own hits.
function tmDmg(d) {
  if (!(d > 0) || !P) {
    return;
  }
  const ow = TOWN || P;
  let rest = d;
  if (TSPLIT) {
    for (const [s, f, o] of TSPLIT) {
      const a = d * f;
      tmOf(o || ow).dmg[s] += a;
      rest -= a;
    }
  }
  if (!TOWN && P.trT > 0 && P.trD > 0) {
    const a = (rest * P.trD) / (1 + P.trD);
    tmOf(P).dmg.s1 += a;
    rest -= a;
  }
  if (rest > 0) {
    tmOf(ow).dmg[TSRC || 'b'] += rest;
  }
}
const tmKill = () => {
  if (P) {
    tmOf(TOWN || P).kills++;
  }
};
// Heals pl by amount (after sustainMult, capped at max health) and credits what was really healed to giver's src.
function tmHeal(pl, amount, src, giver = pl) {
  const newHealth = Math.min(pl.max, pl.hp + amount * sustainMult(pl));
  const healed = newHealth - pl.hp;
  pl.hp = newHealth;
  tmHealed(pl, healed, src, giver);
  return healed;
}
function tmHealed(pl, a, src, giver = pl) {
  if (!(a > 0)) {
    return;
  }
  tmOf(giver || pl).heal[src] += a;
  tmOf(pl).healIn += a;
  healShow(pl, a);
}
function tmShield(giver, a, src) {
  if (a > 0 && giver) {
    tmOf(giver).shd[src] += a;
  }
}
// Poison pools (e.pa) mix sources and owners: tmPa keeps the shares, tmPaRun splits the hit by them.
function tmPa(e, ow, src, a) {
  if (!(a > 0) || !ow) {
    return;
  }
  const L = e.tpa || (e.tpa = []),
    o = L.find((q) => q[0] === ow && q[1] === src);
  if (o) {
    o[2] += a;
  } else {
    L.push([ow, src, a]);
  }
}
function tmPaRun(e, fn) {
  const L = e.tpa;
  e.tpa = null;
  if (!L || !L.length) {
    return fn();
  }
  let tot = 0,
    top = L[0];
  for (const q of L) {
    tot += q[2];
    if (q[2] > top[2]) {
      top = q;
    }
  }
  return tmSplit(
    L.map((q) => [q[1], q[2] / tot, q[0]]),
    () => tmRun(top[1], top[0], fn)
  );
}

// Called from upd(): play time and time alive per player; round countdowns and between-round time don't count.
function tmTick(dt) {
  if (!TM.on) {
    return;
  }
  const hasDevCheat = DEV.god || DEV.noCd || DEV.mana || DEV.spd != 1;
  const isDevOpen = typeof devOpen == 'function' && devOpen();
  if (hasDevCheat || isDevOpen || BAL_EDITS.size) {
    TM.dev = true;
  }
  if (state != 'play' || (ARENA.on && (ARENA.frz > 0 || ARENA.next > 0))) {
    return;
  }
  const s = dt / TS;
  TM.dur += s;
  for (const pl of PL) {
    if (!pl.down && !pl.gone) {
      tmOf(pl).alive += s;
    }
  }
}
const tmUid = () => {
  try {
    return crypto.randomUUID();
  } catch (e) {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
};
// Anonymous id of this browser (no names or personal data are sent).
function tmCid() {
  try {
    let c = localStorage.getItem('gcsTid');
    if (!c) {
      c = tmUid();
      localStorage.setItem('gcsTid', c);
    }
    return c;
  } catch (e) {
    return '';
  }
}
// Balance fingerprint: rows with different numbers never mix even if version.json isn't bumped.
// Hashes the balance tables with strings blanked (except damage types), so renaming/translating text doesn't split data.
// Tables below define a match's balance, in stable order.
const TM_BAL_SRC = () => [
  CHARACTER,
  CLASS_BALANCE,
  ...Object.values(BALANCE_TABLES).map((entry) => entry.table),
  ENEMIES,
  NPC_ABILITIES,
  WAVES,
  GENERAL,
  SHOP_SETTINGS,
  SHOP,
  TY,
];
function tmBal() {
  try {
    const isText = (v) => typeof v == 'string' && v !== 'AD' && v !== 'AP';
    const s = JSON.stringify(TM_BAL_SRC(), (k, v) => (isText(v) ? 0 : v));
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
  } catch (e) {
    return '';
  }
}

// Match start (end of reset). Host or solo only, never while watching a replay.
function tmStart() {
  TM.on = NET.role != 'guest' && !(typeof REPLAY != 'undefined' && REPLAY.on);
  TM.id = tmUid();
  TM.dur = 0;
  TM.dev = false;
  for (const pl of PL) {
    pl.tm = tmNew();
  }
}
// res: 'win' / 'lose' (co-op), 'end' (arena, wt = winning team) or 'quit' (left to the menu, restarted or closed the tab).
function tmEnd(res, wt) {
  if (!TM.on) {
    return;
  }
  TM.on = false;
  if (TM.dur < TM_MIN || !PL.length) {
    return;
  }
  tmSend(PL.map((pl) => tmRow(pl, res, wt)));
}
// Per-player result code: 'left', 'quit', 'win'/'lose' (arena: by winning team) or the co-op result as is.
function tmOutcome(pl, res, wt, isArena) {
  if (pl.gone) {
    return 'left';
  }
  if (res == 'quit') {
    return 'quit';
  }
  if (isArena) {
    return pl.team === wt ? 'win' : 'lose';
  }
  return res;
}
// Match mode label: 'coop', or 'ffa' / 'teams' in the arena.
function tmModeName(isArena) {
  if (!isArena) {
    return 'coop';
  }
  return ARENA.mode == 1 ? 'ffa' : 'teams';
}
// Whether the player won: true / false for win / lose, null otherwise.
function tmWon(outcome) {
  if (outcome == 'win') {
    return true;
  }
  if (outcome == 'lose') {
    return false;
  }
  return null;
}
function tmRow(pl, res, wt) {
  const t = tmOf(pl),
    ar = ARENA.on,
    r = (v) => Math.round(v),
    sum = (o) => Object.values(o).reduce((a, b) => a + b, 0),
    cut = (o) => {
      const q = {};
      for (const k in o) {
        if (o[k] >= 0.5) {
          q[k] = r(o[k]);
        }
      }
      return q;
    },
    out = tmOutcome(pl, res, wt, ar);
  return {
    match_id: TM.id,
    client_id: tmCid(),
    build: tmBuild(),
    bal: tmBal(),
    test: TM_LOCAL,
    mode: tmModeName(ar),
    map: ar ? ARENA.map : null,
    online: ONLINE(),
    n_humans: PL.filter((p) => !p.bot).length,
    n_bots: PL.filter((p) => p.bot).length,
    cls: pl.w, // class (weapon) index
    cls_name: (CLASSES[pl.w] || [])[0] || '',
    is_bot: !!pl.bot,
    is_host: pl === LP,
    team: pl.team | 0,
    lvl: pl.lvl,
    result: out,
    won: tmWon(out),
    wave: ar ? null : wave,
    rounds: ar ? ARENA.round : null,
    rounds_won: ar ? ARENA.score[pl.team] | 0 : null, // arena rounds won by the player's team
    dur_s: r(TM.dur),
    alive_s: r(t.alive), // seconds alive
    dmg: r(sum(t.dmg)),
    heal: r(sum(t.heal)),
    shield: r(sum(t.shd)), // shield granted
    taken: r(t.taken), // health lost to damage
    kills: t.kills,
    deaths: t.deaths,
    data: {
      dmg: cut(t.dmg),
      heal: cut(t.heal),
      shd: cut(t.shd),
      casts: t.casts, // casts per skill slot
      atk: t.atk, // basic attacks
      up: (pl.up || []).slice(), // skill levels
      items: inv(pl).slice(), // inventory
      abs: r(t.abs), // damage absorbed by shields
      heal_in: r(t.healIn), // healing received
      revives: t.revives,
    },
  };
}
function tmSend(rows) {
  if (TM.dev || !TM_CFG.url || !TM_CFG.key || (TM_LOCAL && !TM_FORCE)) {
    if (TM_LOCAL) {
      (console.info('[telemetry] not sent' + (TM.dev ? ' (match used dev tools)' : ''), rows),
        console.table(
          rows.map((o) => ({
            classKey: o.cls_name,
            bot: o.is_bot,
            res: o.result,
            dps: +(o.dmg / Math.max(1, o.alive_s)).toFixed(1),
            damage: o.dmg,
            heal: o.heal,
            shield: o.shield,
            received: o.taken,
            kills: o.kills,
            deaths: o.deaths,
            ...o.data.dmg,
          }))
        ));
    }
    return;
  }
  tmPost(TM_CFG.table, rows, true);
}
// Inserts rows into a Supabase table. keepalive lets the request outlive the page, but caps the body at 64 KB.
function tmPost(table, rows, keepalive) {
  try {
    fetch(TM_CFG.url.replace(/\/+$/, '') + '/rest/v1/' + table, {
      method: 'POST',
      keepalive,
      // sb_publishable_ keys go in apikey only; a legacy anon key (JWT, "eyJ…") is also sent as the bearer token.
      headers: {
        apikey: TM_CFG.key,
        ...(TM_CFG.key.startsWith('eyJ') ? { Authorization: 'Bearer ' + TM_CFG.key } : {}),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(rows),
    }).catch(() => {});
  } catch (e) {}
}
// Closing or reloading the tab mid-match still sends what was played (keepalive).
addEventListener('pagehide', () => tmEnd('quit'));
