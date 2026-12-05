// Compares the class win rates of two runs of the same mode (before / after a balance change).
//   node sim/compare.mjs sim/out/<before> sim/out/<after>
import fs from 'node:fs';
import path from 'node:path';
import {NAME, winRates} from './html.mjs';

const [dirBefore, dirAfter] = process.argv.slice(2).map((dir) => dir && path.resolve(dir));
if (!dirBefore || !dirAfter) {
  console.error('Uso: node sim/compare.mjs <carpeta antes> <carpeta después>');
  process.exit(1);
}

// Reads a run folder: its run.json and the win rate of every class.
function load(dir) {
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8'));
  return {run, winRate: winRates(dir)};
}

const before = load(dirBefore);
const after = load(dirAfter);

// Formats a win rate as a right-aligned percentage ('–' when the class has no matches).
function formatPercent(value) {
  if (value == null) {
    return '  – ';
  }
  return (value * 100).toFixed(1).padStart(5) + '%';
}

// Describes the --mult multipliers of a run ("Hacha ×0.9, ...") or "(sin cambios)".
function describeMultipliers(run) {
  if (!run.mult || Object.keys(run.mult).length == 0) {
    return '(sin cambios)';
  }
  return Object.entries(run.mult).map(([classIndex, factor]) => NAME[classIndex] + ' ×' + factor).join(', ');
}

console.log(`Antes:   ${path.basename(dirBefore)}  ${describeMultipliers(before.run)}  balance ${before.run.bal}\nDespués: ${path.basename(dirAfter)}  ${describeMultipliers(after.run)}  balance ${after.run.bal}\n`);
console.log('Clase          antes   después   cambio');
const rows = NAME
  .map((name, index) => ({name, before: before.winRate[index], after: after.winRate[index]}))
  .filter((row) => row.before != null && row.after != null)
  .sort((x, y) => y.after - x.after);
for (const row of rows) {
  const change = (row.after - row.before) * 100;
  const sign = change >= 0 ? '+' : '';
  console.log(row.name.padEnd(14), formatPercent(row.before), ' ', formatPercent(row.after), '  ', sign + change.toFixed(1) + ' pts');
}

// Root mean square distance of the win rates from 50%, in points.
function spread(side) {
  const sumOfSquares = rows.reduce((sum, row) => sum + (row[side] - .5) ** 2, 0);
  return Math.sqrt(sumOfSquares / rows.length) * 100;
}
console.log(`\nDesvío respecto de 50% (menor = más parejo): antes ${spread('before').toFixed(1)} pts → después ${spread('after').toFixed(1)} pts`);
