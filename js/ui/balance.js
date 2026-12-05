// Balance panel (dev menu, host or solo): edits the numbers of one class while the room is open and exports them
// in the format `yarn stats:import` reads. The editing itself lives in js/game/balance_live.js.
let balancePanel = null;
let balanceClassId = null;

// Creates a DOM element with the given properties and children.
function balanceNode(tag, properties = {}, children = []) {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}

// Paths of every editable field under `value`; a per-level list counts as one field.
function balancePaths(id, path, value) {
  if (balanceSourceValue(id, path) !== undefined) {
    return [path];
  }
  if (value === null || typeof value !== 'object') {
    return [];
  }
  return Object.keys(value).flatMap((key) => {
    const childKey = Array.isArray(value) ? Number(key) : key;
    return balancePaths(id, [...path, childKey], value[key]);
  });
}

// Typed text as the type of `sample`; undefined when it is not valid.
function balanceParse(text, sample) {
  if (BAL_DAMAGE_KINDS.includes(sample)) {
    return BAL_DAMAGE_KINDS.includes(text) ? text : undefined;
  }
  const trimmed = text.trim().toLowerCase();
  if (typeof sample === 'boolean') {
    if (trimmed !== 'true' && trimmed !== 'false') {
      return undefined;
    }
    return trimmed === 'true';
  }
  const number = Number(trimmed.replace(',', '.'));
  if (trimmed === '' || !Number.isFinite(number)) {
    return undefined;
  }
  return number;
}

// New field value from the texts of its inputs; undefined when one is not valid.
function balanceFromInputs(id, path, inputs) {
  const source = balanceSourceValue(id, path);
  const sample = Array.isArray(source) ? source[0] : source;
  const values = inputs.map((input) => balanceParse(input.value, sample));
  if (values.includes(undefined)) {
    return undefined;
  }
  if (values.length === 1) {
    return values[0];
  }
  const isSingleNumber = !Array.isArray(source) && values.every((value) => value === values[0]);
  return isSingleNumber ? values[0] : values;
}

// Shows the current value of a field in its inputs and marks the edited ones.
function balanceFill(id, path, inputs) {
  const value = balanceValue(id, path);
  const source = balanceSourceValue(id, path);
  inputs.forEach((input, level) => {
    const shown = Array.isArray(value) ? value[level] : value;
    const original = Array.isArray(source) ? source[level] : source;
    input.value = String(shown);
    input.classList.toggle('edited', shown !== original);
    input.classList.remove('invalid');
    input.title = 'source: ' + original;
  });
  const isEdited = JSON.stringify(value) !== JSON.stringify(source);
  if (inputs[0].revertButton) {
    inputs[0].revertButton.disabled = !isEdited;
  }
}

// Control of one value: an AD/AP dropdown for damage kinds, a text input otherwise.
function balanceControl(sample) {
  if (!BAL_DAMAGE_KINDS.includes(sample)) {
    return balanceNode('input');
  }
  const options = BAL_DAMAGE_KINDS.map((kind) => balanceNode('option', { value: kind, textContent: kind }));
  return balanceNode('select', {}, options);
}

// One labelled field: a single control, or one per skill level.
function balanceRow(id, path, label) {
  const source = balanceSourceValue(id, path);
  const takesLevels = path[0] === 'abilities' || Array.isArray(source);
  const inputs = Array.from({ length: takesLevels ? SK_MAX : 1 }, () => balanceControl(source));
  for (const input of inputs) {
    input.addEventListener('change', () => {
      const value = balanceFromInputs(id, path, inputs);
      if (value === undefined || !balanceSet(id, path, value)) {
        input.classList.add('invalid');
        return;
      }
      balanceFill(id, path, inputs);
      balanceStatus();
    });
  }
  const revert = balanceNode('button', { className: 'bal-revert', textContent: '↺', title: tl('balance.revert') });
  revert.addEventListener('click', () => {
    balanceSet(id, path, balanceSourceValue(id, path));
    balanceFill(id, path, inputs);
    balanceStatus();
  });
  inputs[0].revertButton = revert;
  balanceFill(id, path, inputs);
  return balanceNode('div', { className: 'bal-row' }, [balanceNode('span', { textContent: label }), ...inputs, revert]);
}

// Display order of the stat columns: each stat is followed by its per-level column.
const BAL_STAT_ORDER = [1, 2, 3, 4, 24, 5, 6, 7, 9, 8, 10, 13, 15, 14, 16, 12, 11, 19, 20, 17, 22, 18, 23, 21];

// Position of a stat column in the balance panel (unknown columns go last).
function balanceStatRank(column) {
  const rank = BAL_STAT_ORDER.indexOf(column);
  return rank < 0 ? BAL_STAT_ORDER.length + column : rank;
}

// Section heading.
const balanceTitle = (key) => balanceNode('h5', { textContent: tl(key) });

// Balance table holding the damage style of a class.
const isDamageStyleTable = (tableName) => tableName.endsWith('_DAMAGE');

// Player-facing name of a damage source ('b', 's0'..'s2', 'p') of class w.
function balanceSourceName(w, source) {
  if (source === 'b') {
    return tl('balance.basic_attack');
  }
  if (source === 'p') {
    return tl('balance.passive');
  }
  return SS[w][Number(source[1])];
}

// Rows of the damage style of a class: type, scaling stat and AP ratio of each source.
function balanceDamageRows(id) {
  const labels = {
    type: 'balance.damage_type',
    scaling: 'balance.damage_scaling',
    supportScaling: 'balance.support_scaling',
    apRatio: 'balance.ap_ratio',
  };
  const w = classWire(id);
  const tables = Object.entries(BAL_SOURCE[id].tables).filter(([tableName]) => isDamageStyleTable(tableName));
  return tables.flatMap(([tableName, { table }]) => {
    return balancePaths(id, ['tables', tableName], table).map((path) => {
      const [, , source, field] = path;
      const label = tl('balance.field', [balanceSourceName(w, source), tl(labels[field])]);
      return balanceRow(id, path, label);
    });
  });
}

// Sections of the monster entry: defenses per monster, ability damage types and the resistance formula.
function balanceMonsterSections() {
  const labels = {
    armor: 'balance.armor',
    magicResist: 'balance.magic_resist',
    attack: 'balance.attack_type',
    perPoint: 'balance.per_point',
    cap: 'balance.cap',
  };
  const rows = (tableName, labelOf) => {
    const { table } = BAL_SOURCE[BAL_MONSTERS].tables[tableName];
    return balancePaths(BAL_MONSTERS, ['tables', tableName], table).map((path) => {
      return balanceRow(BAL_MONSTERS, path, labelOf(path.slice(2)));
    });
  };
  const defenseLabel = ([monster, field]) => tl('balance.field', [mobName({ n: monster }), tl(labels[field])]);
  const abilityLabel = ([ability]) => tl('balance.field', [tl('balance.ability_' + ability), tl('balance.damage_type')]);
  return [
    balanceTitle('balance.resistance'),
    ...rows('RESISTANCE', ([field]) => tl(labels[field])),
    balanceTitle('balance.monsters'),
    ...rows('MONSTER_DEFENSE', defenseLabel),
    balanceTitle('balance.monster_abilities'),
    ...rows('MONSTER_ABILITY_TYPES', abilityLabel),
  ];
}

// Rows of the sections of the selected entry (a class or the monsters).
function balanceSections(id) {
  if (id === BAL_MONSTERS) {
    return balanceMonsterSections();
  }
  const w = classWire(id);
  const stats = CLASSES[w]
    .map((_, column) => column)
    .sort((a, b) => balanceStatRank(a) - balanceStatRank(b))
    .map((column) => ['stats', column])
    .filter((path) => balanceSourceValue(id, path) !== undefined)
    .map((path) => balanceRow(id, path, tl('balance.stat_' + path[1])));
  const columns = [
    [BAL_ABILITY_COOLDOWN, 'balance.cooldown'],
    [BAL_ABILITY_MANA, 'balance.mana'],
  ];
  const abilities = SS[w].flatMap((skillName, skillIndex) => {
    return columns.map(([column, key]) => {
      return balanceRow(id, ['abilities', skillIndex, column], tl('balance.ability', [skillName, tl(key)]));
    });
  });
  const valueTables = Object.entries(BAL_SOURCE[id].tables).filter(([tableName]) => !isDamageStyleTable(tableName));
  const values = valueTables.flatMap(([tableName, { table }]) => {
    return balancePaths(id, ['tables', tableName], table).map((path) => balanceRow(id, path, path.slice(1).join('.')));
  });
  return [
    balanceTitle('balance.damage_style'),
    ...balanceDamageRows(id),
    balanceTitle('balance.stats'),
    ...stats,
    balanceTitle('balance.abilities'),
    ...abilities,
    balanceTitle('balance.values'),
    ...values,
  ];
}

function balanceStatus() {
  const status = balancePanel.querySelector('p');
  status.textContent = tl('balance.edited', [BAL_EDITS.size]);
}

// Downloads the edits as a class stats export: `classes` holds the new values and `base` the source ones.
async function balanceExport() {
  let model;
  try {
    model = await import('../../scripts/class_stats_model.mjs');
  } catch (error) {
    devNote(tl('balance.export_failed'));
    return;
  }
  const classes = {};
  const base = {};
  for (const { id, path, value } of BAL_EDITS.values()) {
    if (!classes[id]) {
      const toData = id === BAL_MONSTERS ? model.monsterData : model.classData;
      base[id] = toData(BAL_SOURCE[id]).data;
      classes[id] = structuredClone(base[id]);
    }
    const [section, ...keys] = path;
    if (section === 'stats') {
      keys[0] = model.STAT_COLUMNS[keys[0]];
    } else if (section === 'abilities') {
      keys[1] = model.ABILITY_COLUMNS[keys[1]];
    }
    model.setValueAt(classes[id], [section, ...keys], value);
  }
  const exported = {
    format: model.EXPORT_FORMAT,
    version: model.EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    classes,
    base,
  };
  const blob = new Blob([JSON.stringify(exported, null, 2) + '\n'], { type: 'application/json' });
  const link = balanceNode('a', { href: URL.createObjectURL(blob), download: 'class_stats.json' });
  link.click();
  URL.revokeObjectURL(link.href);
}

// Redraws the whole panel for the selected class.
function balanceRender() {
  const options = CLASS_IDS.map((id, w) => balanceNode('option', { value: id, textContent: CLASSES[w][0] }));
  options.push(balanceNode('option', { value: BAL_MONSTERS, textContent: tl('balance.monsters') }));
  const select = balanceNode('select', { ariaLabel: tl('balance.class') }, options);
  select.value = balanceClassId;
  select.addEventListener('change', () => {
    balanceClassId = select.value;
    balanceRender();
  });
  const button = (text, onClick) => balanceNode('button', { textContent: text, onclick: onClick });
  const header = balanceNode('h4', {}, [devTabsBar('balance'), button('✕', balanceClose)]);
  const bar = balanceNode('div', { className: 'bal-bar' }, [
    select,
    button(tl('balance.export'), balanceExport),
    button(tl('balance.reset'), () => {
      balanceResetAll();
      balanceRender();
    }),
  ]);
  const scroll = balancePanel.scrollTop;
  balancePanel.replaceChildren(header, bar, balanceNode('p'), ...balanceSections(balanceClassId));
  balancePanel.scrollTop = scroll;
  balanceStatus();
}

const balanceOpen = () => !!balancePanel && balancePanel.style.display === 'block';

function balanceClose() {
  if (balancePanel) {
    balancePanel.style.display = 'none';
  }
}

// Dev menu button: closes the panel, or opens it as the active dev tab.
function balanceToggle() {
  if (balanceOpen()) {
    balanceClose();
    return;
  }
  devTabOpen('balance');
}

// Shows the panel (on the local player's class the first time). Returns false for guests, who cannot edit balance.
function balanceShow() {
  if (NET.role === 'guest') {
    devNote(tl('balance.host_only'));
    return false;
  }
  if (!balancePanel) {
    balancePanel = balanceNode('div', { id: 'bal' });
    // Keeps clicks and the wheel away from the game underneath.
    for (const type of ['pointerdown', 'wheel', 'touchstart', 'touchmove']) {
      balancePanel.addEventListener(type, (event) => event.stopPropagation());
    }
    document.body.appendChild(balancePanel);
    balanceClassId = CLASS_IDS[LP ? LP.w : 0];
  }
  balancePanel.style.display = 'block';
  balanceRender();
  return true;
}
