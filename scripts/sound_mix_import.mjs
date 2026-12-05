// `yarn sounds:import <file>`: replaces the mix in constants/sound_mix.js with the one of a sound mix export.
// Flag: --dry-run (show the changes without writing).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIX_FILE = path.join(ROOT, 'constants', 'sound_mix.js');
const FORMAT = 'gladiatorcs-sound-mix';
const VERSION = 1;
const MIN_DB = -30;
const MAX_DB = 6;

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const exportPath = args.find((arg) => !arg.startsWith('--'));
if (!exportPath) {
  console.log('usage: yarn sounds:import <sound_mix.json> [--dry-run]');
  process.exit(1);
}

const exported = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
if (exported.format !== FORMAT || exported.version !== VERSION) {
  throw Error('not a ' + FORMAT + ' v' + VERSION + ' export file');
}

// Mix currently committed in constants/sound_mix.js.
function readCurrentMix() {
  const source = fs.readFileSync(MIX_FILE, 'utf8');
  return new Function(source + '; return SOUND_MIX;')();
}

const current = readCurrentMix();
const next = {};
for (const key of Object.keys(exported.mix).sort()) {
  const decibels = exported.mix[key];
  if (!/^[A-Za-z0-9_]+$/.test(key) || !Number.isFinite(decibels) || decibels < MIN_DB || decibels > MAX_DB) {
    throw Error('invalid entry: ' + key + ' = ' + decibels);
  }
  if (decibels !== 0) {
    next[key] = decibels;
  }
}

for (const key of new Set([...Object.keys(current), ...Object.keys(next)])) {
  const before = current[key] ?? 0;
  const after = next[key] ?? 0;
  if (before !== after) {
    console.log(key + ': ' + before + ' dB → ' + after + ' dB');
  }
}

const lines = Object.entries(next).map(([key, decibels]) => '  ' + key + ': ' + decibels + ',');
const output =
  '// Per-sound trim in dB (0 = unchanged), keyed by sound id. Written by `yarn sounds:import <export.json>`.\n' +
  'const SOUND_MIX = {\n' +
  lines.map((line) => line + '\n').join('') +
  '};\n';
if (isDryRun) {
  console.log('dry run: nothing written');
} else {
  fs.writeFileSync(MIX_FILE, output);
  console.log('wrote ' + path.relative(ROOT, MIX_FILE) + ' (' + lines.length + ' sounds)');
}
