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

// One labelled field: a single input, or one per skill level.
function balanceRow(id, path, label) {
  const takesLevels = path[0] === 'abilities' || Array.isArray(balanceSourceValue(id, path));
  const inputs = Array.from({ length: takesLevels ? SK_MAX : 1 }, () => balanceNode('input'));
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
const BAL_STAT_ORDER = [1, 2, 3, 4, 5, 6, 7, 9, 8, 10, 13, 15, 14, 16, 12, 11, 19, 21, 17, 18, 20];

// Position of a stat column in the balance panel (unknown columns go last).
function balanceStatRank(column) {
  const rank = BAL_STAT_ORDER.indexOf(column);
  return rank < 0 ? BAL_STAT_ORDER.length + column : rank;
}

// Rows of the three sections of the selected class.
function balanceSections(id) {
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
  const values = Object.entries(BAL_SOURCE[id].tables).flatMap(([tableName, { table }]) => {
    return balancePaths(id, ['tables', tableName], table).map((path) => balanceRow(id, path, path.slice(1).join('.')));
  });
  const title = (key) => balanceNode('h5', { textContent: tl(key) });
  return [
    title('balance.stats'),
    ...stats,
    title('balance.abilities'),
    ...abilities,
    title('balance.values'),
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
      base[id] = model.classData(BAL_SOURCE[id]).data;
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
  const select = balanceNode(
    'select',
    { ariaLabel: tl('balance.class') },
    CLASS_IDS.map((id, w) => balanceNode('option', { value: id, textContent: CLASSES[w][0] }))
  );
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
