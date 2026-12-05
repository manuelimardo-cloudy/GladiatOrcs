// Live class balance: the host overrides class numbers while a room is open. Edits are applied in place to the
// balance tables and to everything derived from them, mirrored to guests, and dropped when the room is left.
// Loads before classes.js so the source values are copied before the per-level lists are unpacked.
// A field path is ['stats', column], ['abilities', skillIndex, column] or ['tables', tableName, ...keys].
// The pseudo id BAL_MONSTERS owns the monster and resistance tables and has no stats or abilities.
const BAL_ABILITY_COOLDOWN = 1; // column of an abilities entry
const BAL_ABILITY_MANA = 2; // column of an abilities entry
const BAL_STAT_HITS = 1; // stats column that must stay above 0
const BAL_MONSTERS = 'monsters';
const BAL_DAMAGE_KINDS = ['AD', 'AP', 'TRUE']; // the only text values that can be edited ('TRUE' only makes sense as a type)

// Pristine copy of every class as written in constants/class_stats.
const BAL_SOURCE = (() => {
  const source = { [BAL_MONSTERS]: { block: null, tables: {} } };
  for (const [id, block] of Object.entries(CLASS_BALANCE)) {
    source[id] = { block: structuredClone(block), tables: {} };
  }
  for (const [name, { table, levelledKeys, owner }] of Object.entries(BALANCE_TABLES)) {
    if (owner) {
      source[owner].tables[name] = { table: structuredClone(table), levelledKeys };
    }
  }
  return source;
})();

const BAL_EDITS = new Map(); // field key -> { id, path, value }

const balanceKey = (id, path) => JSON.stringify([id, ...path]);

const isLevelValues = (value) => Array.isArray(value) && value.length === SK_MAX && value.every(Number.isFinite);

// Value of a field as written in the source files; undefined when the field does not exist or cannot be edited.
function balanceSourceValue(id, path) {
  if (!Object.hasOwn(BAL_SOURCE, id) || !Array.isArray(path)) {
    return undefined;
  }
  const { block, tables } = BAL_SOURCE[id];
  const [section, ...keys] = path;
  let value;
  if (section !== 'tables' && !block) {
    return undefined;
  }
  if (section === 'stats' && keys.length === 1) {
    value = block.stats;
  } else if (section === 'abilities' && keys.length === 2) {
    if (keys[1] !== BAL_ABILITY_COOLDOWN && keys[1] !== BAL_ABILITY_MANA) {
      return undefined;
    }
    value = block.abilities;
  } else if (section === 'tables' && keys.length > 1 && Object.hasOwn(tables, keys[0])) {
    value = tables[keys.shift()].table;
  } else {
    return undefined;
  }
  for (const key of keys) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) {
      return undefined;
    }
    value = value[key];
  }
  const isScalar = typeof value === 'number' || typeof value === 'boolean' || BAL_DAMAGE_KINDS.includes(value);
  const isEditable = isScalar || isLevelValues(value);
  return isEditable ? value : undefined;
}

// Current value of a field: the live edit, or the source value.
function balanceValue(id, path) {
  const edit = BAL_EDITS.get(balanceKey(id, path));
  return edit ? edit.value : balanceSourceValue(id, path);
}

// True when `value` can replace the field at `path`.
function balanceAccepts(id, path, value) {
  const source = balanceSourceValue(id, path);
  if (source === undefined) {
    return false;
  }
  if (path[0] === 'abilities') {
    return Number.isFinite(value) ? value >= 0 : isLevelValues(value) && value.every((item) => item >= 0);
  }
  if (Array.isArray(source)) {
    return isLevelValues(value);
  }
  if (typeof value !== typeof source) {
    return false;
  }
  if (typeof value === 'string') {
    return BAL_DAMAGE_KINDS.includes(value);
  }
  if (typeof value === 'number') {
    const isHitRate = path[0] === 'stats' && path[1] === BAL_STAT_HITS;
    return Number.isFinite(value) && (!isHitRate || value > 0);
  }
  return true;
}

// Writes a number or per-level list into a live balance table.
function balanceWriteTable(tableName, keys, value) {
  let parent = BALANCE_TABLES[tableName].table;
  for (const key of keys.slice(0, -1)) {
    parent = parent[key];
  }
  const key = keys[keys.length - 1];
  if (parent._lv && Object.hasOwn(parent._lv, key)) {
    parent._lv[key] = [...value];
    parent[key] = value[0];
  } else {
    parent[key] = value;
  }
  LV_CACHE.clear();
}

// Writes a cooldown or mana value and rebuilds the per-level lists the engine reads.
function balanceWriteAbility(w, skillIndex, column, value) {
  const ability = CLASS_BALANCE[CLASS_IDS[w]].abilities[skillIndex];
  ability[column] = Array.isArray(value) ? [...value] : value;
  const levels = lvList(ability[column], ability[0]);
  if (column === BAL_ABILITY_MANA) {
    MC_LV[w][skillIndex] = levels;
    return;
  }
  CD_LV[w][skillIndex] = levels;
  CDM_BASE[w][skillIndex] = round4(levels[0] * TS);
  for (const pl of PL) {
    if (pl.w === w) {
      pl.CDM[skillIndex] = CDM_BASE[w][skillIndex];
    }
  }
}

// Moves a living player from the old class base stats to the new ones, keeping items and other bonuses.
function balanceShiftPlayer(pl, before, after, dashDelta) {
  const levelGains = classLevelGains(pl);
  const shifted = (current, base, perLevel) => {
    const delta = after[base] - before[base] + (perLevel ? levelGains * (after[perLevel] - before[perLevel]) : 0);
    return round4(current + delta);
  };
  const healthShare = pl.max > 0 ? pl.hp / pl.max : 0;
  const manaShare = pl.mmp > 0 ? pl.mp / pl.mmp : 0;
  pl.max = Math.max(1, shifted(pl.max, 'hp', 'hpLv'));
  pl.mmp = Math.max(0, shifted(pl.mmp, 'mp', 'mpLv'));
  pl.dmg = shifted(pl.dmg, 'dmg', 'dmgLv');
  pl.hpR = shifted(pl.hpR || 0, 'hpR', 'hpRLv');
  pl.mpBase = shifted(pl.mpBase || 0, 'mpR', 'mpRLv');
  pl.armor = shifted(pl.armor || 0, 'armor', 'armorLv');
  pl.mr = shifted(pl.mr || 0, 'mr', 'mrLv');
  pl.ap = shifted(pl.ap || 0, 'ap', 'apLv');
  pl.crit = shifted(pl.crit || 0, 'crit');
  pl.hp = pl.max * healthShare;
  pl.mp = pl.mmp * manaShare;
  pl.sm = Math.max(0, pl.sm + dashDelta);
  pl.st = Math.max(0, Math.min(pl.sm, pl.st + Math.max(0, dashDelta)));
}

// Writes one stats column and rebuilds the weapon and class base tables of that class.
function balanceWriteStat(w, column, value) {
  const stats = CLASSES[w];
  stats[column] = value;
  const baseBefore = { ...CLASS_BASE[w] };
  const dashesBefore = WPN[w].sm;
  Object.assign(WPN[w], weaponRowOf(stats, w));
  Object.assign(CLASS_BASE[w], classBaseOf(stats));
  // Guests receive every player's stats from the host.
  if (NET.role === 'guest') {
    return;
  }
  for (const pl of PL) {
    if (pl.w === w) {
      balanceShiftPlayer(pl, baseBefore, CLASS_BASE[w], WPN[w].sm - dashesBefore);
    }
  }
}

// Applies a value (already validated) to the live game and records or clears the edit.
function balanceWrite(id, path, value) {
  const w = id === BAL_MONSTERS ? null : classWire(id);
  const [section, ...keys] = path;
  if (section === 'stats') {
    balanceWriteStat(w, keys[0], value);
  } else if (section === 'abilities') {
    balanceWriteAbility(w, keys[0], keys[1], value);
  } else {
    balanceWriteTable(keys[0], keys.slice(1), value);
  }
  const key = balanceKey(id, path);
  if (JSON.stringify(value) === JSON.stringify(balanceSourceValue(id, path))) {
    BAL_EDITS.delete(key);
  } else {
    BAL_EDITS.set(key, { id, path, value });
    TM.dev = true;
  }
  if (state !== 'menu' && LP && LP.w === w) {
    skillButtons(shownKit, shownAlt);
  }
}

// Player-facing name of a field, as an lk spec so every client reads it in its own language.
function balanceFieldName(id, path) {
  const [section, ...keys] = path;
  if (id === BAL_MONSTERS) {
    return lk('balance.field', [lk('balance.monsters'), keys.join('.')]);
  }
  const w = classWire(id);
  const className = CLASSES[w][0];
  if (section === 'stats') {
    return lk('balance.field', [className, lk('balance.stat_' + keys[0])]);
  }
  if (section === 'abilities') {
    const column = keys[1] === BAL_ABILITY_COOLDOWN ? 'balance.cooldown' : 'balance.mana';
    return lk('balance.field', [className, lk('balance.ability', [lk('skill_short.' + SK_KEYS[w][keys[0]]), lk(column)])]);
  }
  return lk('balance.field', [className, keys.join('.')]);
}

// Tells the local player what changed.
function balanceAnnounce(hostName, id, path, before, after) {
  const name = String(hostName || '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .slice(0, 16);
  const change = lk('balance.changed', [
    name || lk('dev.player'),
    balanceFieldName(id, path),
    before,
    after,
  ]);
  devAnnounce(lkTxt(change));
}

const balanceMessage = (id, path, value, isQuiet) => ({
  t: 'bal',
  id, // class id
  p: path, // field path
  v: value, // new value
  n: String((LP && LP.name) || '').slice(0, 16), // host name
  q: isQuiet ? 1 : 0, // 1 = room sync, not announced
});

// Host or solo: changes one field for the whole room. Returns false when refused.
function balanceSet(id, path, value) {
  if (NET.role === 'guest' || !balanceAccepts(id, path, value)) {
    return false;
  }
  const before = balanceValue(id, path);
  if (JSON.stringify(before) === JSON.stringify(value)) {
    return true;
  }
  balanceWrite(id, path, value);
  balanceAnnounce(LP && LP.name, id, path, before, value);
  if (NET.role === 'host') {
    netBroadcast(balanceMessage(id, path, value, false));
  }
  return true;
}

// Host or solo: returns every edited field to its source value.
function balanceResetAll() {
  for (const { id, path } of [...BAL_EDITS.values()]) {
    balanceSet(id, path, balanceSourceValue(id, path));
  }
}

// Host: sends the current edits to a guest that just joined.
function balanceSyncTo(connection) {
  for (const { id, path, value } of BAL_EDITS.values()) {
    netSend(connection, balanceMessage(id, path, value, true));
  }
}

// Guest: applies a change sent by the host.
function balanceReceive(message) {
  const { id, p: path, v: value } = message;
  if (!balanceAccepts(id, path, value)) {
    return;
  }
  const before = balanceValue(id, path);
  balanceWrite(id, path, value);
  if (!message.q) {
    balanceAnnounce(message.n, id, path, before, value);
  }
}

// Leaving the room: restores every source value without announcing.
function balanceDiscard() {
  balanceClose();
  for (const { id, path } of [...BAL_EDITS.values()]) {
    balanceWrite(id, path, balanceSourceValue(id, path));
  }
}
