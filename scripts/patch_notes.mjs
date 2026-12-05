// `yarn patchnotes`: writes patchnotes/patch_<version>.html with the balance changes between the previous version and
// the current one, and opens it in the browser.
// Flags: --from <version|git rev> (default: the version before the current one), --to <version|git rev> (default: the working tree),
// --no-open (only write the file).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SKILL_LEVELS,
  classData,
  isSameValue,
  listFields,
  monsterData,
  readClassSource,
  readMonsterSource,
} from './class_stats_model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATS_DIR = 'constants/class_stats';
const MONSTER_FILE = 'constants/mob_stats.js';
const OUTPUT_DIR = path.join(ROOT, 'patchnotes');

const BUFF = 'buff';
const NERF = 'nerf';
const ADJUSTED = 'adjusted';
const SECTIONS = [
  { kind: NERF, title: 'Nerfs', symbol: '▼' },
  { kind: BUFF, title: 'Buffs', symbol: '▲' },
  { kind: ADJUSTED, title: 'Adjusted', symbol: '↻' },
];

// Readable names of the `stats` columns.
const STAT_LABELS = {
  difficulty: 'Difficulty',
  hits: 'Basic attacks per second',
  arc: 'Melee arc',
  range: 'Range',
  moveSpeed: 'Movement speed',
  attackSpeed: 'Attack speed',
  dashes: 'Dash charges',
  hp: 'Health',
  mana: 'Mana',
  hpPerLevel: 'Health per level',
  manaPerLevel: 'Mana per level',
  adPerLevel: 'Attack damage per level',
  ad: 'Attack damage',
  hpRegen: 'Health regen',
  manaRegen: 'Mana regen',
  hpRegenPerLevel: 'Health regen per level',
  manaRegenPerLevel: 'Mana regen per level',
  armor: 'Armor',
  magicResist: 'Magic resist',
  abilityPower: 'Ability power',
  apPerLevel: 'Ability power per level',
  crit: 'Crit chance',
  armorPerLevel: 'Armor per level',
  magicResistPerLevel: 'Magic resist per level',
  attackMoveSlow: 'Movement slow while attacking',
};

// Stat or ability columns where a lower number is better for the player.
const LOWER_IS_BETTER = new Set(['attackMoveSlow', 'cooldown', 'mana:ability']);
// Words in a table key that mark a number as better when lower (costs, delays) or higher (power, reach).
const LOWER_WORDS = /cooldown|cost|delay|channel|cd$/i;
const HIGHER_WORDS = /damage|heal|shield|dur|radius|range|ap$|speed|stun|fear|slow|boost|dm$|vel|width|length|charges|max/i;

// Runs git in the repo root and returns stdout, or null when the command fails.
function gitOrNull(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

// Contents of a repo file at a git revision, or null when it did not exist there.
function fileAtRevision(revision, filePath) {
  return gitOrNull(['show', revision + ':' + filePath]);
}

// Current version string stored in version.json.
function currentVersion() {
  return JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version;
}

// Commits that changed version.json, newest first, each with the version it set.
function versionCommits() {
  const hashes = (gitOrNull(['log', '--format=%h', '--', 'version.json']) ?? '').split('\n').filter(Boolean);
  const commits = [];
  for (const hash of hashes) {
    const content = fileAtRevision(hash, 'version.json');
    if (content) {
      commits.push({ hash, version: JSON.parse(content).version });
    }
  }
  return commits;
}

// Git revision that a --from / --to value points to: a version number (0.0.4, v0.0.4) or any git rev.
function resolveRevision(value, commits) {
  const version = value.replace(/^v/, '');
  const commit = commits.find((entry) => entry.version === version);
  return commit ? commit.hash : value;
}

// Revision of the version released before `current`, or null when there is none.
function previousRevision(current, commits) {
  const previous = commits.find((entry) => entry.version !== current);
  return previous ? previous.hash : null;
}

// Value of a command-line flag that takes an argument, or null.
function flagValue(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : process.argv[index + 1];
}

// Source of a balance file at a revision (null revision = the working tree), or null when it is missing.
function readSource(revision, filePath) {
  if (revision === null) {
    const fullPath = path.join(ROOT, filePath);
    return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : null;
  }
  return fileAtRevision(revision, filePath);
}

// Ids of every class that has a balance file in the working tree.
function classIds() {
  return fs
    .readdirSync(path.join(ROOT, STATS_DIR))
    .filter((name) => name.endsWith('.js'))
    .map((name) => name.replace(/\.js$/, ''));
}

// Editable fields of one balance file as { 'a.b.c': { path, value } }, or null when the file is missing at that revision.
function fieldMap(source, readSourceFile, toData) {
  if (source === null) {
    return null;
  }
  const { data, levelledKeys } = toData(readSourceFile(source));
  const map = {};
  for (const field of listFields(data, levelledKeys)) {
    map[field.path.join('.')] = field;
  }
  return { fields: map, data };
}

// Mean of a number or a per-level list, to tell which way a change goes.
function average(value) {
  if (Array.isArray(value)) {
    return value.reduce((sum, item) => sum + item, 0) / value.length;
  }
  return value;
}

// BUFF, NERF or ADJUSTED for one changed field.
function changeKind(field, before, after) {
  if (typeof before !== 'number' && !Array.isArray(before)) {
    return ADJUSTED;
  }
  const rose = average(after) > average(before);
  const [area, , column] = field.path;
  let lowerIsBetter = null;
  if (area === 'stats') {
    lowerIsBetter = LOWER_IS_BETTER.has(field.path[1]);
  } else if (area === 'abilities') {
    lowerIsBetter = LOWER_IS_BETTER.has(column === 'mana' ? 'mana:ability' : column);
  } else {
    const key = field.path[field.path.length - 1];
    if (LOWER_WORDS.test(key)) {
      lowerIsBetter = true;
    } else if (HIGHER_WORDS.test(key)) {
      lowerIsBetter = false;
    }
  }
  if (lowerIsBetter === null) {
    return ADJUSTED;
  }
  return rose === lowerIsBetter ? NERF : BUFF;
}

// "camelCase" -> "Camel case".
function humanize(word) {
  const spaced = String(word).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

// Skill the changed field belongs to ("Whirlwind", "Stats", or the table block name) and its readable label.
function describeField(field, afterData) {
  const [area, second, third] = field.path;
  if (area === 'difficulty') {
    return { group: 'Stats', label: STAT_LABELS.difficulty };
  }
  if (area === 'stats') {
    return { group: 'Stats', label: STAT_LABELS[second] ?? humanize(second) };
  }
  if (area === 'abilities') {
    const abilityName = afterData.abilities[second]?.name ?? 'Skill ' + (second + 1);
    return { group: abilityName, label: third === 'mana' ? 'Mana cost' : 'Cooldown' };
  }
  const [, tableName, blockKey, ...rest] = field.path;
  const isBlock = rest.length > 0;
  const label = (isBlock ? rest : [blockKey]).map(humanize).join(' · ');
  return { group: isBlock ? humanize(blockKey) : humanize(tableName), label };
}

// Text of one value: numbers as they are, per-level lists joined with " / ".
function formatValue(value) {
  if (Array.isArray(value)) {
    return value.join(' / ');
  }
  return String(value);
}

// All changes of one balance file: [{ group, label, before, after, kind }].
function diffEntry(before, after) {
  if (!before || !after) {
    return [];
  }
  const changes = [];
  for (const [key, field] of Object.entries(after.fields)) {
    const previous = before.fields[key];
    const isNew = previous === undefined;
    if (isNew || isSameValue(previous.value, field.value)) {
      continue;
    }
    const { group, label } = describeField(field, after.data);
    changes.push({ group, label, before: previous.value, after: field.value, kind: changeKind(field, previous.value, field.value) });
  }
  return changes;
}

// Overall kind of an entry: buff or nerf when every directional change agrees, otherwise adjusted.
function overallKind(changes) {
  const kinds = new Set(changes.map((change) => change.kind));
  if (kinds.size === 1) {
    return [...kinds][0];
  }
  return ADJUSTED;
}

// Escapes text for HTML.
function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
}

// Two-letter emblem for an entry name ("Warrior Axe" -> "WA").
function initials(name) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
}

// Collects every entry with changes: classes first, then monsters.
function collectEntries(fromRevision, toRevision) {
  const entries = [];
  for (const id of classIds()) {
    const filePath = STATS_DIR + '/' + id + '.js';
    const read = (source) => classData(readClassSource(source));
    const before = fieldMap(readSource(fromRevision, filePath), (source) => source, read);
    const after = fieldMap(readSource(toRevision, filePath), (source) => source, read);
    const changes = diffEntry(before, after);
    if (changes.length) {
      entries.push({ id, name: after.data.stats.name, changes });
    }
  }
  const readMonsters = (source) => monsterData(readMonsterSource(source));
  const monstersBefore = fieldMap(readSource(fromRevision, MONSTER_FILE), (source) => source, readMonsters);
  const monstersAfter = fieldMap(readSource(toRevision, MONSTER_FILE), (source) => source, readMonsters);
  const monsterChanges = diffEntry(monstersBefore, monstersAfter);
  if (monsterChanges.length) {
    entries.push({ id: 'monsters', name: 'Monsters', changes: monsterChanges });
  }
  return entries;
}

// HTML of the emblem circle of an entry.
function emblemHtml(entry) {
  return '<span class="emblem">' + escapeHtml(initials(entry.name)) + '</span>';
}

// HTML of the "highlights" block: every entry under its Nerfs / Buffs / Adjusted heading.
function highlightsHtml(entries) {
  return SECTIONS.map((section) => {
    const members = entries.filter((entry) => overallKind(entry.changes) === section.kind);
    if (!members.length) {
      return '';
    }
    const emblems = members
      .map((entry) => '<a class="hl" href="#' + entry.id + '">' + emblemHtml(entry) + '<b>' + escapeHtml(entry.name) + '</b></a>')
      .join('');
    return (
      '<section class="hl-section ' + section.kind + '"><h2><i>' + section.symbol + '</i>' + section.title + '</h2>' +
      '<div class="hl-row">' + emblems + '</div></section>'
    );
  }).join('');
}

// HTML of the change list of one entry, grouped by skill.
function entryHtml(entry) {
  const groups = [];
  for (const change of entry.changes) {
    let group = groups.find((item) => item.name === change.group);
    if (!group) {
      group = { name: change.group, changes: [] };
      groups.push(group);
    }
    group.changes.push(change);
  }
  const groupsHtml = groups
    .map((group) => {
      const rows = group.changes
        .map(
          (change) =>
            '<li><b>' + escapeHtml(change.label) + '</b>: ' + escapeHtml(formatValue(change.before)) +
            ' <span class="arrow">⇒</span> <strong>' + escapeHtml(formatValue(change.after)) + '</strong></li>',
        )
        .join('');
      return '<h4>' + escapeHtml(group.name) + '</h4><ul>' + rows + '</ul>';
    })
    .join('');
  return '<article id="' + entry.id + '"><header>' + emblemHtml(entry) + '<h3>' + escapeHtml(entry.name) + '</h3></header>' + groupsHtml + '</article>';
}

const STYLE = `
:root{--bg:#14110f;--panel:#1d1813;--gold:#f5d58a;--gold-dim:#a8864a;--fg:#f2e8d5;--muted:#a79b86;--nerf:#e0524a;--buff:#6cc070;--adjusted:#e8b93c;
--fb:'Grenze',Georgia,serif;--fd:'Grenze Gotisch','Grenze',Georgia,serif}
*{box-sizing:border-box}
html{background:var(--bg);color-scheme:dark;overscroll-behavior:none}
body{margin:0;background:radial-gradient(1200px 600px at 50% 0,#3a2a1a,transparent) no-repeat,var(--bg);color:var(--fg);font-family:var(--fb);font-size:18px;min-height:100vh}
main{max-width:900px;margin:0 auto;padding:48px 24px 80px}
h1{font-family:var(--fd);color:var(--gold);font-size:56px;letter-spacing:2px;margin:0;text-shadow:0 3px 12px #000}
h1 small{display:block;font-size:16px;letter-spacing:6px;color:var(--gold-dim);text-transform:uppercase;font-family:var(--fb)}
.highlights{margin-top:32px;padding:8px 32px 36px;border:2px solid var(--gold-dim);border-radius:14px;background:linear-gradient(180deg,rgba(245,213,138,.06),rgba(0,0,0,.35));box-shadow:0 0 0 4px #000,0 12px 32px rgba(0,0,0,.6),inset 0 0 40px rgba(0,0,0,.45)}
.hl-section{margin-top:28px}
.hl-section h2{font-family:var(--fd);font-size:30px;margin:0 0 14px;padding-bottom:8px;border-bottom:1px solid #4a3d2c;letter-spacing:2px;text-transform:uppercase}
.hl-section h2 i{font-style:normal;margin-right:10px}
.hl-section.nerf h2 i{color:var(--nerf)}.hl-section.buff h2 i{color:var(--buff)}.hl-section.adjusted h2 i{color:var(--adjusted)}
.hl-row{display:flex;flex-wrap:wrap;gap:18px 22px}
.hl{display:flex;flex-direction:column;align-items:center;gap:6px;width:92px;text-decoration:none;color:var(--fg);text-align:center;font-size:12px;letter-spacing:1px;text-transform:uppercase}
.emblem{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;border:3px solid var(--gold-dim);background:radial-gradient(circle at 35% 30%,#4a3a26,#1a140e);color:var(--gold);font-family:var(--fd);font-size:24px;box-shadow:0 0 0 2px #000,0 4px 10px #000}
.hl:hover .emblem{border-color:var(--gold)}
.changes{margin-top:48px}
article{margin-top:40px;padding-top:28px;border-top:1px solid #4a3d2c}
article header{display:flex;align-items:center;gap:18px}
article h3{font-family:var(--fd);font-size:40px;margin:0;color:var(--gold)}
article h4{font-family:var(--fd);font-size:24px;margin:26px 0 4px;display:flex;align-items:center;gap:12px}
article ul{margin:0;padding:0 0 0 22px}
article li{margin:6px 0;color:var(--fg)}
.arrow{color:var(--gold-dim)}
strong{color:#fff}
.empty{margin-top:48px;color:var(--muted);font-size:20px}
`;

// Whole HTML page for the patch.
function pageHtml(version, entries) {
  const body = entries.length
    ? '<div class="highlights">' + highlightsHtml(entries) + '</div><div class="changes">' + entries.map(entryHtml).join('') + '</div>'
    : '<p class="empty">No balance changes since the previous version.</p>';
  return (
    '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Gladiatorcs · Patch ' + escapeHtml(version) + '</title>' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' +
    '<link href="https://fonts.googleapis.com/css2?family=Grenze:wght@400;700&family=Grenze+Gotisch:wght@700&display=swap" rel="stylesheet">' +
    '<style>' + STYLE + '</style></head><body><main>' +
    '<h1><small>Patch notes</small>' + escapeHtml(version) + '</h1>' + body + '</main></body></html>\n'
  );
}

// Opens a file with the default application of the operating system.
function openFile(filePath) {
  const commands = { darwin: ['open', [filePath]], win32: ['cmd', ['/c', 'start', '', filePath]] };
  const [command, args] = commands[process.platform] ?? ['xdg-open', [filePath]];
  spawn(command, args, { detached: true, stdio: 'ignore' }).unref();
}

// Entry point: resolve both versions, diff the balance files, write and open the page.
function main() {
  const version = currentVersion();
  const commits = versionCommits();
  const fromValue = flagValue('--from');
  const toValue = flagValue('--to');
  const fromRevision = fromValue ? resolveRevision(fromValue, commits) : previousRevision(version, commits);
  const toRevision = toValue ? resolveRevision(toValue, commits) : null;
  if (!fromRevision) {
    throw Error('there is no previous version to compare with; use --from <version|git rev>');
  }
  const entries = collectEntries(fromRevision, toRevision);
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const outputPath = path.join(OUTPUT_DIR, 'patch_' + version.replace(/\./g, '_') + '.html');
  fs.writeFileSync(outputPath, pageHtml(version, entries));
  console.log('Patch ' + version + ' (vs ' + fromRevision + '): ' + entries.length + ' entries with changes -> ' + path.relative(ROOT, outputPath));
  if (!process.argv.includes('--no-open')) {
    openFile(outputPath);
  }
}

main();
