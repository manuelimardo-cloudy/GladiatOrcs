// `yarn stats:import <file>`: applies the edits of a /class-stats export to constants/class_stats/*.js.
// Only the edited literals are rewritten, so the layout of the balance files is kept.
// Flags: --dry-run (show the changes without writing), --force (overwrite values that changed after the export).
// By default a real import is also a release: it needs a clean git tree (nothing to commit), pulls the latest, commits the
// import together with a version bump (patch; --minor / --major to change it), tags vX.Y.Z and pushes.
// Release flags: --no-release (only write the files), --no-push (commit and tag locally).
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
import { bumpKindFromArgs, nextVersion, readVersion, releaseWithChanges } from './release_git.mjs';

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

// Plans every class of the export against the current files.
function planAll(exported, force) {
  return Object.entries(exported.classes).map(([classId, data]) => {
    return planClass(classId, data, exported.base?.[classId], force);
  });
}

// Prints the changes, skipped conflicts and errors of a set of plans.
function reportPlans(plans, isDryRun) {
  report(isDryRun ? 'Changes (dry run)' : 'Changes', plans.flatMap((plan) => plan.changes));
  report('Skipped: the source changed after the export, use --force to overwrite', plans.flatMap((plan) => plan.conflicts));
  report('Errors', plans.flatMap((plan) => plan.errors));
}

// Writes the new source of every plan that has changes and returns the repo-relative paths written.
function writePlans(plans) {
  const written = [];
  for (const plan of plans) {
    if (plan.filePath) {
      fs.writeFileSync(plan.filePath, plan.source);
      written.push(path.relative(ROOT, plan.filePath));
    }
  }
  return written;
}

// Plans every class first and writes only when no field is invalid.
function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const shouldRelease = !args.includes('--no-release');
  const shouldPush = !args.includes('--no-push');
  const bumpKind = bumpKindFromArgs(args);
  const fileArg = args.find((arg) => !arg.startsWith('--'));
  if (!fileArg) {
    console.error('Usage: yarn import:stats <file.json> [--dry-run] [--force] [--minor|--major] [--no-release] [--no-push]');
    process.exit(1);
  }
  const exported = readExport(path.resolve(process.env.INIT_CWD || process.cwd(), fileArg));
  const plans = planAll(exported, force);
  const hasChanges = plans.some((plan) => plan.changes.length);
  const hasErrors = plans.some((plan) => plan.errors.length);
  const hasConflicts = plans.some((plan) => plan.conflicts.length);
  if (shouldRelease && !isDryRun) {
    runRelease(exported, force, bumpKind, shouldPush);
    return;
  }
  reportPlans(plans, isDryRun);
  if (hasErrors) {
    console.error('\nNothing was written.');
    process.exit(1);
  }
  if (!hasChanges) {
    console.log('\nNo changes to apply.');
  }
  if (isDryRun && hasChanges && shouldRelease) {
    const current = readVersion();
    console.log('\nWould release v' + nextVersion(current, bumpKind) + ' (from ' + current + ')' + (shouldPush ? ' and push it.' : '.'));
  }
  if (!isDryRun && hasChanges) {
    writePlans(plans);
  }
  if (hasConflicts) {
    process.exitCode = 2;
  }
}

// Applies the import on a clean tree inside the release flow (clean tree, pull, commit, bump, tag, push).
function runRelease(exported, force, bumpKind, shouldPush) {
  const applyChanges = () => {
    const plans = planAll(exported, force);
    reportPlans(plans, false);
    if (plans.some((plan) => plan.errors.length)) {
      throw Error('the import is not valid on the committed files; nothing was written');
    }
    const files = writePlans(plans);
    if (plans.some((plan) => plan.conflicts.length)) {
      process.exitCode = 2;
    }
    return { files, summary: plans.flatMap((plan) => plan.changes) };
  };
  const release = releaseWithChanges({
    applyChanges,
    bumpKind,
    shouldPush,
    commitTitle: 'balance: import class stats',
  });
  if (!release) {
    console.log('\nNo changes to apply.');
    return;
  }
  console.log('\nReleased ' + release.tagName + (release.pushed ? ' (commit and tag pushed).' : ' locally (not pushed).'));
}

try {
  main();
} catch (error) {
  console.error('import:stats failed: ' + error.message);
  process.exit(1);
}
