// `yarn stats:import <file>`: applies the edits of a /class-stats export to constants/class_stats/*.js.
// Only the edited literals are rewritten, so the layout of the balance files is kept.
// Flags: --dry-run (show the changes without writing), --force (overwrite values that changed after the export).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'vite';
import {
  ABILITY_COLUMNS,
  EXPORT_FORMAT,
  EXPORT_VERSION,
  STAT_COLUMNS,
  classData,
  isSameValue,
  listFields,
  monsterData,
  readClassSource,
  readMonsterSource,
  valueAt,
  valueError,
} from './class_stats_model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATS_DIR = path.join(ROOT, 'constants', 'class_stats');
const MONSTER_ID = 'monsters'; // export entry of the tables in constants/mob_stats.js
const MONSTER_FILE = path.join(ROOT, 'constants', 'mob_stats.js');

// Editable data held by the source file of an export entry.
function entryData(entryId, source) {
  if (entryId === MONSTER_ID) {
    return monsterData(readMonsterSource(source));
  }
  return classData(readClassSource(source));
}

// Reads and checks the export file.
function readExport(filePath) {
  const exported = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (exported.format !== EXPORT_FORMAT || exported.version !== EXPORT_VERSION) {
    throw Error('not a ' + EXPORT_FORMAT + ' v' + EXPORT_VERSION + ' export file');
  }
  return exported;
}

// Property value of an object literal node, by key.
function propertyNode(objectNode, key) {
  const property = objectNode.properties.find((item) => (item.key.name ?? String(item.key.value)) === String(key));
  return property?.value;
}

// Object literals of the class block and of each `const NAME = {...}` table in a balance file.
function rootNodes(source) {
  let blockNode = null;
  const tableNodes = {};
  for (const statement of parseAst(source).body) {
    if (statement.type === 'VariableDeclaration') {
      for (const declaration of statement.declarations) {
        tableNodes[declaration.id.name] = declaration.init;
      }
    } else if (statement.expression?.callee?.name === 'defClassBalance') {
      blockNode = statement.expression.arguments[1];
    }
  }
  return { blockNode, tableNodes };
}

// Source node that holds the field at `fieldPath` (a path inside class data).
function fieldNode({ blockNode, tableNodes }, fieldPath) {
  const [section, ...rest] = fieldPath;
  if (section === 'difficulty') {
    return propertyNode(blockNode, 'difficulty');
  }
  if (section === 'stats') {
    return propertyNode(blockNode, 'stats').elements[STAT_COLUMNS.indexOf(rest[0])];
  }
  if (section === 'abilities') {
    const [abilityIndex, column] = rest;
    return propertyNode(blockNode, 'abilities').elements[abilityIndex].elements[ABILITY_COLUMNS.indexOf(column)];
  }
  const [tableName, ...keys] = rest;
  let node = tableNodes[tableName];
  for (const key of keys) {
    node = node.type === 'ArrayExpression' ? node.elements[key] : propertyNode(node, key);
  }
  return node;
}

// JavaScript literal for a new value; strings keep the quote style of the literal they replace.
function literal(value, previousText) {
  if (Array.isArray(value)) {
    return '[' + value.join(', ') + ']';
  }
  if (typeof value !== 'string') {
    return String(value);
  }
  if (previousText.startsWith("'") && !value.includes("'")) {
    return "'" + value.replaceAll('\\', '\\\\') + "'";
  }
  return JSON.stringify(value);
}

// Text replacements that write `value` into `node`; lists are rewritten item by item to keep their spacing.
function replacements(source, node, value) {
  if (Array.isArray(value) && node.type === 'ArrayExpression') {
    return node.elements.flatMap((element, index) => replacements(source, element, value[index]));
  }
  const previousText = source.slice(node.start, node.end);
  const text = literal(value, previousText);
  if (text === previousText) {
    return [];
  }
  return [{ start: node.start, end: node.end, text }];
}

// Applies the replacements from the end of the file backwards so earlier positions stay valid.
function applyReplacements(source, edits) {
  let result = source;
  for (const edit of [...edits].sort((first, second) => second.start - first.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  return result;
}

// Plans the new source of one class: returns { filePath, source, changes, conflicts, errors }.
function planClass(classId, exportedData, baseData, force) {
  const result = { filePath: null, source: null, changes: [], conflicts: [], errors: [] };
  const filePath = classId === MONSTER_ID ? MONSTER_FILE : path.join(STATS_DIR, classId + '.js');
  if (!/^[a-z0-9_]+$/.test(classId) || !fs.existsSync(filePath)) {
    result.errors.push(classId + ': there is no constants/class_stats file for this class');
    return result;
  }
  const source = fs.readFileSync(filePath, 'utf8');
  const { data: currentData, levelledKeys } = entryData(classId, source);
  const currentFields = new Map(listFields(currentData, levelledKeys).map((field) => [field.path.join('.'), field]));
  const nodes = rootNodes(source);
  const edits = [];
  const wanted = [];
  for (const field of listFields(exportedData, levelledKeys)) {
    const label = classId + '.' + field.path.join('.');
    const baseValue = baseData ? valueAt(baseData, field.path) : undefined;
    const isUntouched = baseValue !== undefined && isSameValue(field.value, baseValue);
    if (isUntouched) {
      continue;
    }
    const current = currentFields.get(field.path.join('.'));
    if (!current) {
      result.errors.push(label + ': this field does not exist in the source file');
      continue;
    }
    if (isSameValue(field.value, current.value)) {
      continue;
    }
    const error = valueError(field.path, current.value, field.value);
    if (error) {
      result.errors.push(label + ': ' + error);
      continue;
    }
    const change = label + ': ' + JSON.stringify(current.value) + ' -> ' + JSON.stringify(field.value);
    const changedSinceExport = baseValue !== undefined && !isSameValue(baseValue, current.value);
    if (changedSinceExport && !force) {
      result.conflicts.push(change + ' (it was ' + JSON.stringify(baseValue) + ' when exported)');
      continue;
    }
    result.changes.push(change);
    edits.push(...replacements(source, fieldNode(nodes, field.path), field.value));
    wanted.push(field);
  }
  if (edits.length) {
    result.filePath = filePath;
    result.source = applyReplacements(source, edits);
    verify(classId, result.source, wanted);
  }
  return result;
}

// Re-reads the new source and throws if any edited field did not end up with the wanted value.
function verify(classId, source, wanted) {
  const { data } = entryData(classId, source);
  for (const field of wanted) {
    if (!isSameValue(valueAt(data, field.path), field.value)) {
      throw Error(classId + '.' + field.path.join('.') + ': the rewritten file does not hold the new value');
    }
  }
}

// Prints a titled list when it has entries.
function report(title, lines) {
  if (!lines.length) {
    return;
  }
  console.log('\n' + title + ' (' + lines.length + ')');
  for (const line of lines) {
    console.log('  ' + line);
  }
}

// Plans every class first and writes only when no field is invalid.
function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const fileArg = args.find((arg) => !arg.startsWith('--'));
  if (!fileArg) {
    console.error('Usage: yarn stats:import <file.json> [--dry-run] [--force]');
    process.exit(1);
  }
  const exported = readExport(path.resolve(process.env.INIT_CWD || process.cwd(), fileArg));
  const plans = Object.entries(exported.classes).map(([classId, data]) => {
    return planClass(classId, data, exported.base?.[classId], force);
  });
  const changes = plans.flatMap((plan) => plan.changes);
  const conflicts = plans.flatMap((plan) => plan.conflicts);
  const errors = plans.flatMap((plan) => plan.errors);
  report(isDryRun ? 'Changes (dry run)' : 'Changes', changes);
  report('Skipped: the source changed after the export, use --force to overwrite', conflicts);
  report('Errors', errors);
  if (errors.length) {
    console.error('\nNothing was written.');
    process.exit(1);
  }
  if (!isDryRun) {
    for (const plan of plans) {
      if (plan.filePath) {
        fs.writeFileSync(plan.filePath, plan.source);
      }
    }
  }
  if (!changes.length) {
    console.log('\nNo changes to apply.');
  }
  if (conflicts.length) {
    process.exitCode = 2;
  }
}

try {
  main();
} catch (error) {
  console.error('stats:import failed: ' + error.message);
  process.exit(1);
}
