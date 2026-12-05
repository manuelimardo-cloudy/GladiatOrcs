// yarn balance:test [--games 40] [--replays 2|all|none] [--mode duel|ffa|teams] [--only basic|skills] [other run.mjs options]
// Runs the full simulation twice (basic attacks only, and with skills), saves replays and data for each
// and generates one report per variant, all in sim/out/balance-<date>/.
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {ROOT} from './lib.mjs';
import {mdToHtml, page, compareHtml, openInBrowser} from './html.mjs';

const argv = process.argv.slice(2);

// Removes "--<key> <value>" from argv and returns the value (null when the option is absent).
function pickOption(key) {
  const index = argv.indexOf('--' + key);
  if (index < 0) {
    return null;
  }
  return argv.splice(index, 2)[1];
}

const skipOpen = argv.includes('--no-open');
if (skipOpen) {
  argv.splice(argv.indexOf('--no-open'), 1);
}
const only = pickOption('only');
const tag = pickOption('tag');
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
const base = path.join(ROOT, 'sim/out', `balance-${stamp}${tag ? '-' + tag : ''}`);
// Each variant is [name, value of run.mjs --skills].
const variants = [['basic', 'off'], ['skills', 'on']].filter((variant) => !only || variant[0] == only);
if (!variants.length) {
  console.error('--only debe ser basic o skills');
  process.exit(1);
}
if (!argv.includes('--games')) {
  argv.push('--games', '30');
}

for (const [name, skillsFlag] of variants) {
  const outDir = path.join(base, name);
  console.log(`\n=== ${name.toUpperCase()} ===`);
  const simulation = spawnSync('node', [path.join(ROOT, 'sim/run.mjs'), ...argv, '--skills', skillsFlag, '--out', outDir], {stdio: 'inherit'});
  if (simulation.status) {
    process.exit(simulation.status);
  }
  const logFile = fs.openSync(path.join(base, name + '.log'), 'w');
  const analysis = spawnSync('node', [path.join(ROOT, 'sim/analyze.mjs'), outDir], {stdio: ['ignore', logFile, 'inherit']});
  if (analysis.status) {
    process.exit(analysis.status);
  }
}

const sections = variants.map(([name]) => `<section class="tab">${mdToHtml(fs.readFileSync(path.join(base, name, 'report.md'), 'utf8'))}</section>`);
const tabs = variants.map(([name]) => name[0].toUpperCase() + name.slice(1));
if (variants.length > 1) {
  const comparison = compareHtml(path.join(base, 'basic'), path.join(base, 'skills'), 'Básicos', 'Poderes');
  sections.push(`<section class="tab">${comparison}</section>`);
  tabs.push('Comparación');
}
const indexFile = path.join(base, 'index.html');
fs.writeFileSync(indexFile, page('Balance ' + stamp, sections.join('\n'), tabs));
if (!skipOpen) {
  openInBrowser(indexFile);
}

const reportLines = variants.map(([name]) => `  ${name}: ${path.join(base, name, 'report.md')}  (replays en ${path.join(base, name, 'replays')})`).join('\n');
let compareHint = '';
if (variants.length > 1) {
  compareHint = `\nPara ver la diferencia: node sim/compare.mjs ${path.join(base, 'basic')} ${path.join(base, 'skills')}`;
}
console.log(`\nListo. Todo en ${base}\n` + reportLines + `\n  HTML: ${indexFile}` + compareHint);
