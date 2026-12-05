// Shape of the class balance data, shared by the /class-stats page (browser) and `yarn stats:import` (node).

export const EXPORT_FORMAT = 'gladiatorcs/class-stats';
export const EXPORT_VERSION = 1;
export const SKILL_LEVELS = 5; // must match CHARACTER.levelMaxAbility
export const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert'];
export const DAMAGE_KINDS = ['AD', 'AP', 'TRUE']; // 'TRUE' ignores armor and magic resist

// Columns of the `stats` array, in file order.
export const STAT_COLUMNS = [
  'name', // weapon name
  'hits', // basic hits per second
  'arc', // melee hit angle
  'range', // reach
  'moveSpeed', // extra movement speed
  'attackSpeed', // extra attack speed
  'dashes', // dash bars
  'hp', // initial health
  'mana', // initial mana
  'hpPerLevel', // health per level
  'manaPerLevel', // mana per level
  'adPerLevel', // attack damage per level
  'ad', // attack damage at level 1
  'hpRegen', // health per second
  'manaRegen', // mana per second
  'hpRegenPerLevel', // health regen per level
  'manaRegenPerLevel', // mana regen per level
  'armor', // starting armor (physical damage reduction)
  'magicResist', // starting magic resist
  'abilityPower', // starting ability power
  'apPerLevel', // ability power per level
  'crit', // starting crit chance (0.1 = 10 %)
  'armorPerLevel', // armor per level
  'magicResistPerLevel', // magic resist per level
  'attackMoveSlow', // movement speed reduction while attacking (0.5 = 50 % slower)
];

// Columns of one `abilities` entry, in file order.
export const ABILITY_COLUMNS = ['name', 'cooldown', 'mana'];

// Runs the source of one constants/class_stats/<id>.js file and returns what it registers.
export function readClassSource(source) {
  let id = null;
  let block = null;
  const tables = {};
  const defClassBalance = (classId, classBlock) => {
    id = classId;
    block = classBlock;
  };
  const defBalance = (tableName, table, levelledKeys) => {
    tables[tableName] = { table, levelledKeys };
  };
  new Function('defClassBalance', 'defBalance', source)(defClassBalance, defBalance);
  if (!block) {
    throw Error('the file does not call defClassBalance');
  }
  return { id, block, tables };
}

// Turns what readClassSource returns into the editable data of one class (the shape stored in the export file).
export function classData({ block, tables }) {
  const stats = {};
  STAT_COLUMNS.forEach((column, index) => {
    stats[column] = block.stats[index];
  });
  const abilities = block.abilities.map((entry) => {
    const ability = {};
    ABILITY_COLUMNS.forEach((column, index) => {
      ability[column] = entry[index];
    });
    return ability;
  });
  const tableValues = {};
  const levelledKeys = {};
  for (const [tableName, definition] of Object.entries(tables)) {
    tableValues[tableName] = definition.table;
    levelledKeys[tableName] = definition.levelledKeys || null;
  }
  const data = { difficulty: block.difficulty, stats, abilities, tables: tableValues };
  return { data: structuredClone(data), levelledKeys };
}

// Runs the source of constants/mob_stats.js and returns the balance tables it registers (the `monsters` export entry).
export function readMonsterSource(source) {
  const tables = {};
  const defBalance = (tableName, table, levelledKeys) => {
    tables[tableName] = { table, levelledKeys };
  };
  new Function('defBalance', 'balanceOwner', source)(defBalance, null);
  return { tables };
}

// Turns what readMonsterSource returns into the editable data of the monster tables.
export function monsterData({ tables }) {
  const tableValues = {};
  const levelledKeys = {};
  for (const [tableName, definition] of Object.entries(tables)) {
    tableValues[tableName] = definition.table;
    levelledKeys[tableName] = definition.levelledKeys || null;
  }
  return { data: structuredClone({ tables: tableValues }), levelledKeys };
}

// True when the array at `path` holds one value per skill level (and is therefore edited as a single field).
function isLevelList(path, value, levelledKeys) {
  if (value.length !== SKILL_LEVELS || !value.every((item) => typeof item === 'number')) {
    return false;
  }
  if (path[0] === 'abilities') {
    return true;
  }
  const [, tableName, blockKey] = path;
  const keys = levelledKeys[tableName];
  return !keys || keys.includes(blockKey);
}

// True when the field at `path` takes skill levels: a single number there may also be written as a per-level list.
export function acceptsLevels(path) {
  return path[0] === 'abilities' && path[2] !== 'name';
}

// Flattens class data into editable fields: { path, value, isLevelled }.
export function listFields(data, levelledKeys) {
  const fields = [];
  const visit = (value, path) => {
    if (Array.isArray(value) && isLevelList(path, value, levelledKeys)) {
      fields.push({ path, value, isLevelled: true });
      return;
    }
    if (value !== null && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        const childKey = Array.isArray(value) ? Number(key) : key;
        visit(child, [...path, childKey]);
      }
      return;
    }
    fields.push({ path, value, isLevelled: false });
  };
  // The monster entry has tables only.
  if (data.abilities) {
    visit(data.difficulty, ['difficulty']);
    visit(data.stats, ['stats']);
  }
  (data.abilities || []).forEach((ability, index) => {
    for (const column of ABILITY_COLUMNS) {
      const value = ability[column];
      const isLevelled = Array.isArray(value);
      fields.push({ path: ['abilities', index, column], value, isLevelled });
    }
  });
  for (const [tableName, table] of Object.entries(data.tables)) {
    visit(table, ['tables', tableName]);
  }
  return fields;
}

// Value at `path` inside class data, or undefined when the path does not exist.
export function valueAt(data, path) {
  let value = data;
  for (const key of path) {
    value = value?.[key];
  }
  return value;
}

// Replaces the value at `path` inside class data.
export function setValueAt(data, path, value) {
  const parent = valueAt(data, path.slice(0, -1));
  parent[path[path.length - 1]] = value;
}

// Compares two field values (scalars or per-level lists).
export function isSameValue(first, second) {
  return JSON.stringify(first) === JSON.stringify(second);
}

// Returns why `value` cannot replace `current` at `path`, or null when it can.
export function valueError(path, current, value) {
  if (path[0] === 'difficulty') {
    return DIFFICULTIES.includes(value) ? null : 'must be one of ' + DIFFICULTIES.join(', ');
  }
  if (DAMAGE_KINDS.includes(current)) {
    return DAMAGE_KINDS.includes(value) ? null : 'must be one of ' + DAMAGE_KINDS.join(', ');
  }
  const isList = Array.isArray(value);
  if (isList !== Array.isArray(current) && !acceptsLevels(path)) {
    return 'cannot switch between a single value and a per-level list';
  }
  const expectedType = Array.isArray(current) ? 'number' : typeof current;
  const items = isList ? value : [value];
  if (isList && value.length !== SKILL_LEVELS) {
    return 'a per-level list needs ' + SKILL_LEVELS + ' values';
  }
  if (!items.every((item) => typeof item === expectedType)) {
    return 'must be of type ' + expectedType;
  }
  if (expectedType === 'number' && !items.every(Number.isFinite)) {
    return 'must be a finite number';
  }
  if (expectedType === 'string' && value.trim() === '') {
    return 'cannot be empty';
  }
  return null;
}
