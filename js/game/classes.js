// Builds the class tables the game uses from the numbers in constants/orc_stats.js. Edit that file, not this file.
// Balance files are in seconds; WPN.cd and CDM_BASE are game time units (seconds x TS).
const round4 = (v) => Math.round(v * 1e4) / 1e4;

// --- Skill levels ---
// Any skill number may be a per-level list: it moves to block._lv and the block keeps the level-1 value.
// nv()/lvAt() give the block at a skill level.
const SK_MAX = CHARACTER.levelMaxAbility;
const lvCheck = (v, name) => {
  if (v.length !== SK_MAX || v.some((x) => typeof x != 'number' || !isFinite(x))) {
    throw Error('constants/orc_stats.js: ' + name + ' must be a list of ' + SK_MAX + ' numbers (one per level)');
  }
};
function lvInit(o, name) {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (k == '_lv') {
      continue;
    }
    if (Array.isArray(v)) {
      lvCheck(v, name + '.' + k);
      (o._lv || (o._lv = {}))[k] = v;
      o[k] = v[0];
    } else if (v && typeof v == 'object') {
      lvInit(v, name + '.' + k);
    }
  }
}
// Turns the per-level lists of every defBalance table into skill levels.
for (const [name, { table, levelledKeys }] of Object.entries(BALANCE_TABLES)) {
  if (!levelledKeys) {
    lvInit(table, name);
    continue;
  }
  for (const key of levelledKeys) {
    lvInit(table[key], name + '.' + key);
  }
}
const lvClamp = (n) => Math.min(SK_MAX, Math.max(1, n | 0));
// Block o (and its nested blocks) with the values of level n.
const LV_CACHE = new Map();
function lvAt(o, n) {
  n = lvClamp(n);
  if (n == 1 || !o || typeof o != 'object') {
    return o;
  }
  let c = LV_CACHE.get(o);
  if (!c) {
    LV_CACHE.set(o, (c = []));
  }
  if (!c[n]) {
    const r = (c[n] = { ...o });
    for (const k in r) {
      if (k != '_lv' && r[k] && typeof r[k] == 'object') {
        r[k] = lvAt(r[k], n);
      }
    }
    if (o._lv) {
      for (const k in o._lv) {
        r[k] = o._lv[k][n - 1];
      }
    }
  }
  return c[n];
}
// Level of pl's skill i (unlearned reads as 1, for previews and tooltips).
const skLv = (i, pl = P) => lvClamp(pl && pl.up ? pl.up[i] : 1);
const nv = (o, i, pl = P) => lvAt(o, skLv(i, pl));

// Class tables by weapon number: defClassBalance blocks are keyed by id and built in wire order, so the engine indexes by P.w.
// Class ids ordered by wire number; throws on repeated or missing wire numbers.
function classIdsByWire() {
  const ids = [];
  for (const [id, block] of Object.entries(CLASS_BALANCE)) {
    if (ids[block.wire] !== undefined) {
      throw Error(
        'constants/orc_stats.js: classes "' + ids[block.wire] + '" and "' + id + '" share wire number ' + block.wire
      );
    }
    ids[block.wire] = id;
  }
  for (let wire = 0; wire < ids.length; wire++) {
    if (ids[wire] === undefined) {
      throw Error(
        'constants/orc_stats.js: no class has wire number ' +
          wire +
          ' (wire numbers must be 0..' +
          (ids.length - 1) +
          ' without gaps)'
      );
    }
  }
  return ids;
}
const CLASS_IDS = classIdsByWire();
// Weapon number of a class id (inverse of CLASS_IDS).
const classWire = (id) => CLASS_BALANCE[id].wire;
const CLASSES = CLASS_IDS.map((id) => CLASS_BALANCE[id].stats);
const CLASS_DIFFICULTY = CLASS_IDS.map((id) => CLASS_BALANCE[id].difficulty);
const ABILITIES = CLASS_IDS.flatMap((id) => CLASS_BALANCE[id].abilities);
const WPN_KIND = CLASS_IDS.map((id) => CLASS_BALANCE[id].kind);
// Weapon row the engine reads, built from the stats row of class w.
function weaponRowOf(stats, w) {
  const [, hitsPerSecond, arc, rng, ms, as, sm] = stats;
  const atkSlow = stats[24];
  return { arc, rng, cd: TS / hitsPerSecond, ms, as, sm, atkSlow, ...WPN_KIND[w] };
}
const WPN = CLASSES.map(weaponRowOf);
// Movement speed multiplier of class w while it is attacking, from its speed reduction stat.
const attackMoveMult = (w) => Math.max(0, 1 - WPN[w].atkSlow);
const DIFFICULTY_IDS = ['easy', 'normal', 'hard', 'expert'];
if (CLASS_DIFFICULTY.length !== CLASSES.length || CLASS_DIFFICULTY.some((d) => !DIFFICULTY_IDS.includes(d))) {
  throw Error(
    'constants/orc_stats.js: CLASS_DIFFICULTY must have one of ' +
      DIFFICULTY_IDS.join(', ') +
      ' for each of the ' +
      CLASSES.length +
      ' classes'
  );
}
const byClass = (fn) => CLASSES.map((_, w) => ABILITIES.slice(w * 3, w * 3 + 3).map(fn));
// Cooldown and mana per level: CD_LV[class][skill][level-1].
const lvList = (v, name) => {
  if (!Array.isArray(v)) {
    return Array(SK_MAX).fill(v);
  }
  lvCheck(v, name);
  return v;
};
const CD_LV = byClass((h) => lvList(h[1], h[0] + ' (cooldown)')),
  MC_LV = byClass((h) => lvList(h[2], h[0] + ' (mana)'));
const CDM_BASE = CD_LV.map((c) => c.map((l) => round4(l[0] * TS)));
// Health, mana, damage and regeneration of a class, built from its stats row.
function classBaseOf(stats) {
  return {
    hp: stats[7],
    mp: stats[8],
    hpLv: stats[9],
    mpLv: stats[10],
    dmgLv: stats[11],
    dmg: stats[12],
    hpR: stats[13],
    mpR: stats[14],
    hpRLv: stats[15],
    mpRLv: stats[16],
    armor: stats[17],
    mr: stats[18],
    ap: stats[19],
    apLv: stats[20],
    crit: stats[21],
    armorLv: stats[22],
    mrLv: stats[23],
  };
}
const CLASS_BASE = CLASSES.map(classBaseOf);
// Raises base regeneration by one level (HP/s and mana/s per class level).
const regenLv = (pl) => {
  const b = CLASS_BASE[pl.w];
  pl.hpR = Math.round(((pl.hpR || 0) + b.hpRLv) * 1e4) / 1e4;
  pl.mpBase = Math.round(((pl.mpBase || 0) + b.mpRLv) * 1e4) / 1e4;
};
// Raises armor and magic resist by one class level.
const resistLv = (pl) => {
  const classBase = CLASS_BASE[pl.w];
  pl.armor = round4((pl.armor || 0) + classBase.armorLv);
  pl.mr = round4((pl.mr || 0) + classBase.mrLv);
};
const {
  levelsExtra: ARENA_LV,
  points: ARENA_PTS,
  levelsPerRound: ARENA_LV_ROUND,
  positionDefensive: ARENA_STANCE,
  potionWarReduction: ARENA_WARCUT,
} = ARENA_SETTINGS;
// Ring radius for a match with n players (bots included).
const arenaRadius = (n) => (n >= ARENA_SETTINGS.bigPlayers ? ARENA_SETTINGS.bigRadius : ARENA_SETTINGS.radius);
