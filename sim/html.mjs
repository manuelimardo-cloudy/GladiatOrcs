// Helpers to turn the markdown reports into a self-contained HTML page and open it in the browser.
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';

export const NAME = ['Hacha', 'Mazo chamán', 'Arco', 'Druida', 'Garras', 'Guardián', 'Fuego', 'Alquimia', 'Martillo', 'Lanza', 'Hielo', 'Nigromante'];

// Escapes the characters that are special in HTML.
function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Escapes a markdown line and applies its inline code, bold and italic marks.
function renderInline(text) {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])_([^_]+)_(?=[\s).,]|$)/g, '$1<i>$2</i>');
}

// Heat color for a win% (0-100): red = dominates, blue = loses, neutral around 50.
function heat(winPercent) {
  const deviation = Math.max(-1, Math.min(1, (winPercent - 50) / 35));
  if (deviation >= 0) {
    return `rgba(239,68,68,${(deviation * .7).toFixed(2)})`;
  }
  return `rgba(59,130,246,${(-deviation * .7).toFixed(2)})`;
}

// Splits a markdown table row into its trimmed cells.
function tableCells(row) {
  return row.replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
}

// CSS class of a verdict cell ("fuerte", "algo débil"...), or '' when the cell is not a verdict.
function verdictClass(cell) {
  const isSlight = /algo/.test(cell);
  if (/fuerte/.test(cell)) {
    return isSlight ? ' v-sf' : ' v-f';
  }
  if (/débil/.test(cell)) {
    return isSlight ? ' v-sd' : ' v-d';
  }
  if (/parejo/.test(cell)) {
    return ' v-ok';
  }
  return '';
}

// Renders one table cell; matchup-matrix cells get a heat background.
function renderTableCell(cell, columnIndex, row, header, isMatrix) {
  if (isMatrix && columnIndex > 0) {
    const winMatch = cell.match(/^(\d+)[▲▼]?$/);
    if (winMatch) {
      const rowName = escapeHtml(row[0].replace(/\*/g, ''));
      return `<td style="background:${heat(+winMatch[1])}" title="${rowName} vs ${escapeHtml(header[columnIndex])}">${renderInline(cell)}</td>`;
    }
  }
  const verdict = verdictClass(cell);
  return `<td class="${verdict.trim()}">${renderInline(cell)}</td>`;
}

// Renders a markdown table (header row, separator row, body rows) as an HTML table.
function renderTable(tableLines) {
  const header = tableCells(tableLines[0]);
  const body = tableLines.slice(2).map(tableCells);
  const isMatrix = header[0] === '';
  const headerHtml = header.map((cell) => `<th>${renderInline(cell)}</th>`).join('');
  const bodyHtml = body.map((row) => {
    const cellsHtml = row.map((cell, columnIndex) => renderTableCell(cell, columnIndex, row, header, isMatrix)).join('');
    return '<tr>' + cellsHtml + '</tr>';
  }).join('');
  return `<div class="tw"><table${isMatrix ? ' class="matrix"' : ''}><thead><tr>${headerHtml}</tr></thead><tbody>` + bodyHtml + '</tbody></table></div>';
}

// Minimal markdown subset used by analyze.mjs: #/##, tables, bullet lists, paragraphs.
export function mdToHtml(markdown) {
  const lines = markdown.split('\n');
  const html = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (/^# /.test(line)) {
      html.push(`<h1>${renderInline(line.slice(2))}</h1>`);
      index++;
    } else if (/^## /.test(line)) {
      html.push(`<h2>${renderInline(line.slice(3))}</h2>`);
      index++;
    } else if (line.startsWith('|')) {
      const tableLines = [];
      while (index < lines.length && lines[index].startsWith('|')) {
        tableLines.push(lines[index++]);
      }
      html.push(renderTable(tableLines));
    } else if (/^- /.test(line)) {
      html.push('<ul>');
      while (index < lines.length && /^- /.test(lines[index])) {
        html.push(`<li>${renderInline(lines[index++].slice(2))}</li>`);
      }
      html.push('</ul>');
    } else if (line.trim()) {
      html.push(`<p>${renderInline(line)}</p>`);
      index++;
    } else {
      index++;
    }
  }
  return html.join('\n');
}

const CSS = `:root{--bg:#0f1115;--fg:#e6e8ee;--mut:#8b93a7;--card:#171a21;--line:#2a2f3a;--acc:#f5b942}
@media(prefers-color-scheme:light){:root{--bg:#f6f7f9;--fg:#1b1e25;--mut:#5d667a;--card:#fff;--line:#dde1e8}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:1200px;margin:0 auto;padding:24px}h1{font-size:24px;margin:0 0 4px}h2{font-size:17px;margin:32px 0 10px;padding-bottom:6px;border-bottom:1px solid var(--line)}
p,li{color:var(--fg)}p em,i{color:var(--mut)}code{background:var(--card);border:1px solid var(--line);border-radius:4px;padding:0 4px;font-size:12px}
.tw{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:8px;margin:8px 0}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{padding:6px 10px;text-align:left;white-space:nowrap;border-bottom:1px solid var(--line)}
th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);position:sticky;top:0;background:var(--card)}tr:last-child td{border-bottom:0}tbody tr:hover{background:rgba(127,127,127,.08)}
table.matrix td,table.matrix th{text-align:center;padding:8px 6px}table.matrix td:first-child,table.matrix th:first-child{text-align:left}
.v-f{color:#ef4444;font-weight:600}.v-sf{color:#f59e0b}.v-d{color:#3b82f6;font-weight:600}.v-sd{color:#60a5fa}.v-ok{color:#22c55e}
nav{position:sticky;top:0;z-index:5;background:var(--bg);display:flex;gap:6px;padding:10px 24px;border-bottom:1px solid var(--line)}
nav button{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:6px 14px;cursor:pointer;font:inherit}nav button.on{background:var(--acc);color:#111;border-color:var(--acc);font-weight:600}
section.tab{display:none}section.tab.on{display:block}.pos{color:#22c55e}.neg{color:#ef4444}`;

// Client-side tab switcher embedded in every page.
const TAB_SCRIPT = `
const buttons = [...document.querySelectorAll('nav button')];
const sections = [...document.querySelectorAll('section.tab')];
function show(tabIndex) {
  buttons.forEach((button, i) => button.classList.toggle('on', i == tabIndex));
  sections.forEach((section, i) => section.classList.toggle('on', i == tabIndex));
  history.replaceState(null, '', '#' + tabIndex);
}
buttons.forEach((button, i) => {
  button.onclick = () => show(i);
});
show(+location.hash.slice(1) || 0);
`;

// Wraps a body (and optional tab names) in a full HTML page.
export function page(title, body, tabs) {
  let nav = '';
  if (tabs) {
    const buttonsHtml = tabs.map((tab, index) => `<button data-t="${index}"${index ? '' : ' class="on"'}>${escapeHtml(tab)}</button>`).join('');
    nav = `<nav>${buttonsHtml}</nav>`;
  }
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${CSS}</style></head><body>${nav}<main>${body}</main>
<script>${TAB_SCRIPT}</script></body></html>`;
}

// Writes report.html next to the markdown report and returns its path.
export function writeReportHtml(dir, markdown) {
  const file = path.join(dir, 'report.html');
  fs.writeFileSync(file, page('Reporte de balance', mdToHtml(markdown)));
  return file;
}

// Win rate per class (duel, no mirrors) of a run folder; null for classes without matches.
export function winRates(dir) {
  const matches = fs.readFileSync(path.join(dir, 'results.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const wins = NAME.map(() => 0);
  const games = NAME.map(() => 0);
  for (const match of matches) {
    const isDuel = match.mode == 2 && match.cls.length == 2;
    if (!isDuel || match.cls[0] === match.cls[1]) {
      continue;
    }
    const [classA, classB] = match.cls;
    let scoreA = 0;
    if (match.winner < 0) {
      scoreA = .5;
    } else if (match.team[0] == match.winner) {
      scoreA = 1;
    }
    games[classA]++;
    games[classB]++;
    wins[classA] += scoreA;
    wins[classB] += 1 - scoreA;
  }
  return wins.map((won, index) => (games[index] ? won / games[index] : null));
}

// Builds the before/after win% table of two run folders (labels name the two columns).
export function compareHtml(dirBefore, dirAfter, labelBefore, labelAfter) {
  const before = winRates(dirBefore);
  const after = winRates(dirAfter);
  const rows = NAME
    .map((name, index) => ({name, before: before[index], after: after[index]}))
    .filter((row) => row.before != null && row.after != null)
    .sort((x, y) => y.after - x.after);
  const percent = (value) => (value * 100).toFixed(1) + '%';
  const intro = `<h1>Comparación</h1><p><i>Win% de cada clase: ${escapeHtml(labelBefore)} vs ${escapeHtml(labelAfter)}</i></p><div class="tw"><table><thead><tr><th>Clase</th><th>${escapeHtml(labelBefore)}</th><th>${escapeHtml(labelAfter)}</th><th>Cambio</th></tr></thead><tbody>`;
  const rowsHtml = rows.map((row) => {
    const change = (row.after - row.before) * 100;
    const changeClass = change >= 0 ? 'pos' : 'neg';
    const sign = change >= 0 ? '+' : '';
    return `<tr><td><b>${row.name}</b></td><td style="background:${heat(row.before * 100)}">${percent(row.before)}</td><td style="background:${heat(row.after * 100)}">${percent(row.after)}</td><td class="${changeClass}">${sign}${change.toFixed(1)} pts</td></tr>`;
  }).join('');
  return intro + rowsHtml + '</tbody></table></div>';
}

// Opens a file in the default browser (macOS, Windows or xdg-open); failures are ignored.
export function openInBrowser(file) {
  let command = 'xdg-open';
  let commandArgs = [file];
  if (process.platform == 'darwin') {
    command = 'open';
  } else if (process.platform == 'win32') {
    command = 'cmd';
    commandArgs = ['/c', 'start', '', file];
  }
  try {
    spawn(command, commandArgs, {stdio: 'ignore', detached: true}).on('error', () => {}).unref();
  } catch {}
}
