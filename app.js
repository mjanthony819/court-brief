// The page. It loads the bundled file, asks the model for a query spec, runs the spec in
// code, asks the model for a sentence about the computed rows, and gates that sentence.
import { parseCsv, normalise } from './csv.js';
import { run } from './query.js';
import { check } from './gate.js';
import { specPrompt, narrationPrompt } from './prompt.js';
import { chat, settings } from './model.js';

const $ = id => document.getElementById(id);
let rows = [];
const EXAMPLES = [
  'Among players who appeared in at least 60 games, who has the best assist-to-turnover ratio?',
  'Which players score the most points per 36 minutes while shooting above 0.60 true shooting, with at least 55 games played?',
  'Who gets to the free-throw line most often per field goal attempt among players with at least 70 games?',
  'Which players take at least 40 percent of their shots from three and still post a true shooting number above the league average, among players who appeared in 50 games or more?',
];

function jsonFrom(text) {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('the model did not return a JSON object');
  return JSON.parse(text.slice(s, e + 1));
}

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}

function renderTrace(result) {
  const t = $('trace');
  t.replaceChildren();
  const chips = [
    `${result.dataset_rows} players in the file`,
    `${result.spec.min_games ?? 0} games floor -> ${result.pool} players`,
    `${(result.spec.filters || []).length} filter(s) -> ${result.kept} kept`,
    `showing ${result.shown}`,
  ];
  for (const c of chips) t.append(el('span', { text: c }));
}

function renderTable(result) {
  const table = $('table');
  table.replaceChildren();
  const thead = el('thead');
  const hr = el('tr');
  for (const c of result.columns) hr.append(el('th', { text: c }));
  thead.append(hr);
  table.append(thead);
  const tbody = el('tbody');
  for (const row of result.table) {
    const tr = el('tr');
    row.forEach((cell, i) => {
      const c = result.columns[i];
      const isNum = c !== 'Player' && c !== 'Tm' && c !== 'Pos';
      tr.append(el('td', { class: isNum ? 'num' : '', text: String(cell) }));
    });
    tbody.append(tr);
  }
  table.append(tbody);
  $('rowcount').textContent = `${result.shown} row(s) of ${result.kept} that matched`;
}

function renderWork(result) {
  const w = $('work');
  w.replaceChildren();
  if (!result.work.length) {
    $('work-panel').hidden = true;
    return;
  }
  $('work-panel').hidden = false;
  for (const entry of result.work) {
    const block = el('div');
    block.append(el('span', { class: 'who', text: entry.Player }));
    for (const line of entry.lines) block.append(el('div', { text: line }));
    w.append(block);
  }
}

function renderGate(narration, gate) {
  const badge = $('gate-badge');
  const detail = $('gate-detail');
  $('narration').textContent = narration;
  detail.replaceChildren();
  if (gate.ok) {
    badge.className = 'badge ok';
    badge.textContent = `every number checked (${gate.numbers.length})`;
    detail.append(el('p', { text: 'Each number in the sentence above was found in what the code computed. The gate checks numbers, not meaning: read the rows yourself.' }));
    return;
  }
  badge.className = 'badge bad';
  badge.textContent = `${gate.unsupported.length} number(s) not in the results`;
  detail.append(el('p', { text: 'These numbers appear in the sentence but in nothing the code computed. The sentence is shown as the model wrote it, so the mistake stays visible:' }));
  const ul = el('ul');
  for (const h of gate.hints) {
    const li = el('li');
    li.append(el('code', { text: String(h.wrote) }));
    li.append(document.createTextNode(' is not a computed value. The nearest computed value is '));
    li.append(el('code', { text: h.nearest === null ? 'none' : String(Number(h.nearest.toFixed(4))) }));
    li.append(document.createTextNode(` (${h.gap} away).`));
    ul.append(li);
  }
  detail.append(ul);
}

function render(result, narration, gate) {
  $('output').hidden = false;
  $('intent').textContent = result.spec.intent || '';
  $('spec').textContent = JSON.stringify(result.spec, null, 2);
  renderTrace(result);
  renderTable(result);
  renderWork(result);
  renderGate(narration, gate);
}

async function ask() {
  const q = $('question').value.trim();
  if (!q) return;
  $('ask').disabled = true;
  $('status').textContent = 'asking the model for a query spec...';
  try {
    const spec = jsonFrom(await chat(specPrompt(q)));
    const result = run(rows, spec);
    if (!result.ok) {
      $('status').textContent = 'the spec was refused: ' + result.errors.join('; ');
      $('output').hidden = false;
      $('intent').textContent = spec.intent || '';
      $('spec').textContent = JSON.stringify(spec, null, 2);
      $('trace').replaceChildren(el('span', { text: 'the model asked for something the catalogue does not have - nothing was computed' }));
      $('table').replaceChildren();
      $('rowcount').textContent = '';
      $('work').replaceChildren();
      $('narration').textContent = '';
      $('gate-badge').className = 'badge bad';
      $('gate-badge').textContent = 'refused';
      $('gate-detail').replaceChildren(el('p', { text: 'A query outside the catalogue is not approximated. Fix the question and ask again.' }));
      return;
    }
    $('status').textContent = 'computing done, asking for the summary...';
    const narration = await chat(narrationPrompt(q, result));
    render(result, narration.trim(), check(narration, result));
    $('status').textContent = '';
  } catch (e) {
    $('status').textContent = 'error: ' + e.message;
  } finally {
    $('ask').disabled = false;
  }
}

function renderRecorded(runs) {
  const list = $('recorded-list');
  list.replaceChildren();
  for (const r of runs) {
    const b = el('button', { text: r.question.length > 96 ? r.question.slice(0, 93) + '...' : r.question });
    b.addEventListener('click', () => {
      $('question').value = r.question;
      render({ ...r, spec: r.spec, work: r.work }, r.narration, r.gate);
      $('status').textContent = `recorded ${r.recorded_at}, ${r.seconds}s`;
      window.scrollTo({ top: $('output').offsetTop - 20, behavior: 'smooth' });
    });
    list.append(b);
  }
}

function wireSettings() {
  const s = settings();
  $('endpoint').value = s.endpoint || '';
  $('model').value = s.model || '';
  $('key').value = s.key || '';
  $('save-settings').addEventListener('click', () => {
    localStorage.setItem('tract.settings', JSON.stringify({
      endpoint: $('endpoint').value.trim() || undefined,
      model: $('model').value.trim() || undefined,
      key: $('key').value.trim() || undefined,
    }));
    $('status').textContent = 'settings saved';
  });
}

async function main() {
  const res = await fetch('players-2023-24.csv');
  rows = normalise(parseCsv(await res.text()));
  $('provenance').textContent = `players-2023-24.csv - ${rows.length} player rows, 2023-24 regular season`;
  const ex = $('examples');
  for (const q of EXAMPLES) {
    const b = el('button', { text: q });
    b.addEventListener('click', () => { $('question').value = q; });
    ex.append(b);
  }
  wireSettings();
  $('ask').addEventListener('click', ask);
  try {
    const runs = await (await fetch('runs.json')).json();
    renderRecorded(runs);
  } catch { /* no recorded runs yet */ }
}

main();
