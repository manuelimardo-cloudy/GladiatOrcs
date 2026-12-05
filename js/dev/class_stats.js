// Page logic of /class-stats: loads the class balance files, shows them as sortable tables, edits them and exports JSON.
import {
  DIFFICULTIES,
  EXPORT_FORMAT,
  EXPORT_VERSION,
  SKILL_LEVELS,
  STAT_COLUMNS,
  acceptsLevels,
  classData,
  isSameValue,
  listFields,
  DAMAGE_KINDS,
  readClassSource,
  setValueAt,
  valueAt,
  valueError,
} from '../../scripts/class_stats_model.mjs';

const DRAFT_KEY = 'gcsClassStatsDraft';
const LEVELS = Array.from({ length: SKILL_LEVELS }, (_, index) => index);

const STAT_LABELS = {
  name: 'Arma',
  hits: 'Golpes/s',
  arc: 'Arco',
  range: 'Alcance',
  moveSpeed: 'Vel. mov. extra',
  attackSpeed: 'Vel. ataque extra',
  dashes: 'Dashes',
  hp: 'HP',
  mana: 'Maná',
  hpPerLevel: 'HP/nivel',
  manaPerLevel: 'Maná/nivel',
  adPerLevel: 'AD/nivel',
  ad: 'AD (daño base)',
  hpRegen: 'HP/s',
  manaRegen: 'Maná/s',
  hpRegenPerLevel: 'HP/s por nivel',
  manaRegenPerLevel: 'Maná/s por nivel',
  armor: 'Armadura',
  magicResist: 'Resist. mágica',
  abilityPower: 'Poder de habilidad',
  apPerLevel: 'AP/nivel',
  crit: 'Prob. crítico',
  armorPerLevel: 'Armadura/nivel',
  magicResistPerLevel: 'Resist. mágica/nivel',
  attackMoveSlow: 'Reducción vel. mov. al atacar',
};

const KIND_LABELS = {
  damage: 'Daño base',
  scaling: 'Escalado',
  other: 'Otros',
};

const classes = {}; // id -> { data, levelledKeys } as read from the source files
let draft = readDraft(); // field key -> { value, base }: unexported or unapplied edits
let activeTab = 'stats';
const sortByTab = {}; // tab -> { column, direction }

const element = (id) => document.getElementById(id);

// Creates a DOM node with the given properties and children.
function node(tag, properties = {}, children = []) {
  const created = Object.assign(document.createElement(tag), properties);
  created.append(...children);
  return created;
}

// Edits saved in this browser, so a page reload does not lose them.
function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY)) || {};
  } catch {
    return {};
  }
}

function saveDraft() {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

const fieldKey = (classId, path) => JSON.stringify([classId, ...path]);

// Reads every balance file from the server, bypassing the cache.
async function loadClasses() {
  const entries = CLASS_MANIFEST.map(async ({ id }) => {
    const response = await fetch('constants/class_stats/' + id + '.js', { cache: 'no-store' });
    if (!response.ok) {
      throw Error('no se pudo leer ' + id + '.js (' + response.status + ')');
    }
    return [id, classData(readClassSource(await response.text()))];
  });
  for (const [id, loaded] of await Promise.all(entries)) {
    classes[id] = loaded;
  }
  pruneDraft();
}

// Drops edits that the source files already contain or whose field no longer exists.
function pruneDraft() {
  for (const [key, edit] of Object.entries(draft)) {
    const [classId, ...path] = JSON.parse(key);
    const current = classes[classId] && valueAt(classes[classId].data, path);
    if (current === undefined || isSameValue(current, edit.value)) {
      delete draft[key];
    }
  }
  saveDraft();
}

// Current state of one field: shown value, source value, and whether it is edited or conflicting.
function fieldState(classId, path) {
  const source = valueAt(classes[classId].data, path);
  const edit = draft[fieldKey(classId, path)];
  if (!edit) {
    return { value: source, source, isEdited: false, isConflict: false };
  }
  return { value: edit.value, source, isEdited: true, isConflict: !isSameValue(edit.base, source) };
}

// Stores a new value for a field; going back to the source value removes the edit.
function setField(classId, path, value) {
  const key = fieldKey(classId, path);
  const source = valueAt(classes[classId].data, path);
  if (isSameValue(source, value)) {
    delete draft[key];
  } else {
    const base = draft[key] ? draft[key].base : source;
    draft[key] = { value, base };
  }
  saveDraft();
  updateStatus();
}

// Parses typed text into the type of the source value; returns undefined when it is not valid.
function parseInput(text, sample) {
  if (DAMAGE_KINDS.includes(sample)) {
    const kind = text.trim().toUpperCase();
    return DAMAGE_KINDS.includes(kind) ? kind : undefined;
  }
  if (typeof sample === 'string') {
    return text.trim() === '' ? undefined : text;
  }
  if (typeof sample === 'boolean') {
    const lower = text.trim().toLowerCase();
    if (lower !== 'true' && lower !== 'false') {
      return undefined;
    }
    return lower === 'true';
  }
  const trimmed = text.trim().replace(',', '.');
  const number = Number(trimmed);
  if (trimmed === '' || !Number.isFinite(number)) {
    return undefined;
  }
  return number;
}

// New field value after typing `typed` in the cell of skill level `level` (null for single-value cells).
function withTypedValue(current, level, typed) {
  if (level === null) {
    return typed;
  }
  if (!Array.isArray(current) && typed === current) {
    return current;
  }
  const list = Array.isArray(current) ? [...current] : Array(SKILL_LEVELS).fill(current);
  list[level] = typed;
  return list;
}

// Value shown in the cell of one level.
function levelValue(value, level) {
  if (level === null || !Array.isArray(value)) {
    return value;
  }
  return value[level];
}

// Paints the edited / conflict marks of an input from the field state.
function markInput(input, classId, path, level) {
  const state = fieldState(classId, path);
  const shown = levelValue(state.value, level);
  const original = levelValue(state.source, level);
  const isEdited = state.isEdited && !isSameValue(shown, original);
  input.classList.toggle('edited', isEdited && !state.isConflict);
  input.classList.toggle('conflict', isEdited && state.isConflict);
  input.title = classId + '.' + path.join('.');
  if (isEdited) {
    input.title += '\nActual en el código: ' + original;
  }
  if (isEdited && state.isConflict) {
    input.title += '\nEl código cambió después de tu edición';
  }
  if (input.revertButton) {
    input.revertButton.disabled = !isEdited;
  }
}

// Input plus a button that puts this field (or level) back to the value in the code; the button is always visible.
function withRevertButton(input, classId, path, level, onReverted) {
  const button = node('button', { type: 'button', className: 'revert', textContent: '↺', title: 'Volver al valor del código' });
  button.addEventListener('click', () => {
    const state = fieldState(classId, path);
    const sourceValue = levelValue(state.source, level);
    setField(classId, path, withTypedValue(state.value, level, sourceValue));
    onReverted();
  });
  input.revertButton = button;
  markInput(input, classId, path, level);
  return node('span', { className: 'cell' }, [input, button]);
}

// Editable cell for a field, or for one level of it.
function editorCell(classId, path, level = null) {
  const state = fieldState(classId, path);
  const shown = levelValue(state.value, level);
  if (path[0] === 'difficulty') {
    const select = node('select', {}, DIFFICULTIES.map((id) => node('option', { value: id, textContent: id })));
    select.value = shown;
    select.addEventListener('change', () => {
      setField(classId, path, select.value);
      markInput(select, classId, path, level);
    });
    const revertSelect = () => {
      select.value = levelValue(fieldState(classId, path).value, level);
      markInput(select, classId, path, level);
    };
    const selectCell = withRevertButton(select, classId, path, level, revertSelect);
    return { content: selectCell, sortValue: DIFFICULTIES.indexOf(shown) };
  }
  const input = node('input', { value: String(shown) });
  if (typeof shown === 'string') {
    input.className = 'text';
  }
  input.addEventListener('change', () => {
    const current = fieldState(classId, path).value;
    const typed = parseInput(input.value, levelValue(current, level));
    const next = typed === undefined ? undefined : withTypedValue(current, level, typed);
    const isInvalid = next === undefined || valueError(path, state.source, next) !== null;
    input.classList.toggle('invalid', isInvalid);
    if (isInvalid) {
      return;
    }
    setField(classId, path, next);
    refreshRowInputs(input.closest('tr'));
  });
  input.refresh = () => {
    input.value = String(levelValue(fieldState(classId, path).value, level));
    input.classList.remove('invalid');
    markInput(input, classId, path, level);
  };
  const inputCell = withRevertButton(input, classId, path, level, () => refreshRowInputs(input.closest('tr')));
  return { content: inputCell, sortValue: shown };
}

// Re-reads every input of a row (editing one level can turn a single value into a list).
function refreshRowInputs(row) {
  for (const input of row.querySelectorAll('input')) {
    if (input.refresh && !input.classList.contains('invalid')) {
      input.refresh();
    }
  }
}

const textCell = (text) => ({ content: text, sortValue: text });

// Cells for levels 1 to 5 of a field; single values that cannot take levels only fill the first one.
function levelCells(classId, path) {
  const isLevelled = Array.isArray(fieldState(classId, path).value);
  if (isLevelled || acceptsLevels(path)) {
    return LEVELS.map((level) => editorCell(classId, path, level));
  }
  const first = editorCell(classId, path);
  const rest = LEVELS.slice(1).map(() => {
    return { content: node('input', { value: '=', disabled: true }), sortValue: first.sortValue };
  });
  return [first, ...rest];
}

// Keys that mention damage but hold a duration.
const DURATION_KEYS = ['damageDur', 'sinDamage'];

// Whether a table value is base damage, scaling, or something else, judged by its key.
function valueKind(path) {
  const key = [...path].reverse().find((part) => typeof part === 'string');
  if (/^ap($|[A-Z0-9])|Ap($|[A-Z0-9])|^dm$/.test(key)) {
    return 'scaling';
  }
  if (/damage/i.test(key) && !DURATION_KEYS.includes(key)) {
    return 'damage';
  }
  return 'other';
}

const levelColumns = LEVELS.map((level) => 'Nv ' + (level + 1));

const TABS = {
  stats: {
    label: 'Stats base',
    columns: () => ['Clase', 'Dificultad', ...STAT_COLUMNS.map((column) => STAT_LABELS[column])],
    rows: () => Object.keys(classes).map((classId) => ({
      classId,
      cells: () => [
        textCell(classId),
        editorCell(classId, ['difficulty']),
        ...STAT_COLUMNS.map((column) => editorCell(classId, ['stats', column])),
      ],
      text: classId + ' ' + classes[classId].data.stats.name,
    })),
  },
  abilities: {
    label: 'Habilidades (CD y maná)',
    columns: () => [
      'Clase',
      'Slot',
      'Habilidad',
      ...levelColumns.map((label) => 'CD ' + label),
      ...levelColumns.map((label) => 'Maná ' + label),
    ],
    rows: () => Object.entries(classes).flatMap(([classId, { data }]) => data.abilities.map((ability, index) => ({
      classId,
      cells: () => [
        textCell(classId),
        { content: String(index + 1), sortValue: index + 1 },
        editorCell(classId, ['abilities', index, 'name']),
        ...levelCells(classId, ['abilities', index, 'cooldown']),
        ...levelCells(classId, ['abilities', index, 'mana']),
      ],
      text: classId + ' ' + ability.name,
    }))),
  },
  values: {
    label: 'Daños, escalados y valores',
    columns: () => ['Clase', 'Bloque', 'Parámetro', 'Tipo', ...levelColumns],
    rows: () => Object.entries(classes).flatMap(([classId, { data, levelledKeys }]) => {
      const fields = listFields(data, levelledKeys).filter((field) => field.path[0] === 'tables');
      return fields.map(({ path }) => {
        const keys = path.slice(1);
        const block = keys.slice(0, -1).join('.');
        const parameter = String(keys[keys.length - 1]);
        const kind = valueKind(path);
        return {
          classId,
          kind,
          cells: () => [
            textCell(classId),
            textCell(block),
            textCell(parameter),
            textCell(KIND_LABELS[kind]),
            ...levelCells(classId, path),
          ],
          text: classId + ' ' + keys.join('.'),
        };
      });
    }),
  },
};

// Rows of the active tab after the class, kind and search filters.
function visibleRows() {
  const classId = element('class_filter').value;
  const kind = element('kind_filter').value;
  const search = element('search').value.trim().toLowerCase();
  return TABS[activeTab].rows().filter((row) => {
    if (classId && row.classId !== classId) {
      return false;
    }
    if (activeTab === 'values' && kind && row.kind !== kind) {
      return false;
    }
    return row.text.toLowerCase().includes(search);
  });
}

// Orders two cell values: numbers by size, everything else alphabetically.
function compareValues(first, second) {
  if (typeof first === 'number' && typeof second === 'number') {
    return first - second;
  }
  return String(first).localeCompare(String(second), undefined, { numeric: true });
}

function toggleSort(column) {
  const sort = sortByTab[activeTab];
  const direction = sort && sort.column === column ? -sort.direction : 1;
  sortByTab[activeTab] = { column, direction };
  render();
}

// Rebuilds the table of the active tab.
function render() {
  const sort = sortByTab[activeTab];
  const rows = visibleRows().map((row) => row.cells());
  if (sort) {
    rows.sort((first, second) => {
      return sort.direction * compareValues(first[sort.column].sortValue, second[sort.column].sortValue);
    });
  }
  const headers = TABS[activeTab].columns().map((label, column) => {
    let arrow = '';
    if (sort && sort.column === column) {
      arrow = sort.direction > 0 ? ' ▲' : ' ▼';
    }
    return node('th', { textContent: label + arrow, onclick: () => toggleSort(column) });
  });
  const bodyRows = rows.map((cells) => node('tr', {}, cells.map((cell) => node('td', {}, [cell.content]))));
  const table = node('table', {}, [node('thead', {}, [node('tr', {}, headers)]), node('tbody', {}, bodyRows)]);
  element('table_box').replaceChildren(table);
  for (const button of element('tabs').children) {
    button.classList.toggle('active', button.dataset.tab === activeTab);
  }
  element('kind_filter').hidden = activeTab !== 'values';
  updateStatus();
}

function updateStatus() {
  const edits = Object.keys(draft);
  const conflicts = edits.filter((key) => {
    const [classId, ...path] = JSON.parse(key);
    return fieldState(classId, path).isConflict;
  });
  let message = edits.length + ' campos editados';
  if (conflicts.length) {
    message += ' · ' + conflicts.length + ' en conflicto';
  }
  element('status').textContent = message;
  element('discard').disabled = edits.length === 0;
}

// Export file: `classes` holds the edited data and `base` the values each edit started from.
function buildExport() {
  const edited = {};
  const base = {};
  for (const [classId, { data }] of Object.entries(classes)) {
    edited[classId] = structuredClone(data);
    base[classId] = structuredClone(data);
  }
  for (const [key, edit] of Object.entries(draft)) {
    const [classId, ...path] = JSON.parse(key);
    setValueAt(edited[classId], path, edit.value);
    setValueAt(base[classId], path, edit.base);
  }
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    classes: edited,
    base,
  };
}

function downloadExport() {
  const blob = new Blob([JSON.stringify(buildExport(), null, 2) + '\n'], { type: 'application/json' });
  const link = node('a', { href: URL.createObjectURL(blob), download: 'class_stats.json' });
  link.click();
  URL.revokeObjectURL(link.href);
}

// Reloads the source files and redraws, reporting read errors in the status bar.
async function refresh() {
  try {
    await loadClasses();
    render();
  } catch (error) {
    element('status').textContent = 'Error: ' + error.message;
  }
}

function setup() {
  for (const [tab, { label }] of Object.entries(TABS)) {
    const button = node('button', { type: 'button', textContent: label });
    button.dataset.tab = tab;
    button.addEventListener('click', () => {
      activeTab = tab;
      render();
    });
    element('tabs').append(button);
  }
  element('class_filter').append(node('option', { value: '', textContent: 'Todas las clases' }));
  for (const { id } of CLASS_MANIFEST) {
    element('class_filter').append(node('option', { value: id, textContent: id }));
  }
  element('kind_filter').append(node('option', { value: '', textContent: 'Todos los tipos' }));
  for (const [kind, label] of Object.entries(KIND_LABELS)) {
    element('kind_filter').append(node('option', { value: kind, textContent: label }));
  }
  element('class_filter').addEventListener('change', render);
  element('kind_filter').addEventListener('change', render);
  element('search').addEventListener('input', render);
  element('export').addEventListener('click', downloadExport);
  element('reload').addEventListener('click', refresh);
  element('discard').addEventListener('click', () => {
    if (!confirm('¿Descartar todos los cambios sin aplicar?')) {
      return;
    }
    draft = {};
    saveDraft();
    render();
  });
  refresh();
}

setup();
