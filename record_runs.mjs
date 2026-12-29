// Records real runs into runs.json: model spec -> code execution -> model narration -> number gate.
//   node record_runs.mjs "which players take the most threes and still shoot well?"
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { parseCsv, normalise } = await import('./csv.js');
const { run } = await import('./query.js');
const { check } = await import('./gate.js');
const { specPrompt, narrationPrompt } = await import('./prompt.js');
const { chat, settings } = await import('./model.js');

const question = process.argv[2];
if (!question) { console.error('usage: node record_runs.mjs "<question>"'); process.exit(1); }

const rows = normalise(parseCsv(readFileSync('./players-2023-24.csv', 'utf8')));
const t0 = Date.now();

function jsonFrom(text) {
  const s = text.indexOf('{');
  const e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('no JSON object in the model reply');
  return JSON.parse(text.slice(s, e + 1));
}

const specReply = await chat(specPrompt(question));
const spec = jsonFrom(specReply);
const result = run(rows, spec);
if (!result.ok) {
  console.error('spec rejected:', result.errors);
  process.exit(2);
}
const narration = await chat(narrationPrompt(question, result));
const gate = check(narration, result);

const entry = {
  question,
  spec,
  dataset_rows: result.dataset_rows,
  pool: result.pool,
  kept: result.kept,
  shown: result.shown,
  columns: result.columns,
  table: result.table,
  work: result.work,
  narration: narration.trim(),
  gate,
  seconds: Math.round((Date.now() - t0) / 1000),
  recorded_at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' }) + ' IST',
  model: settings().model,
};

const path = './runs.json';
const runs = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : [];
const i = runs.findIndex(r => r.question === question);
if (i >= 0) runs[i] = entry; else runs.push(entry);
writeFileSync(path, JSON.stringify(runs, null, 2));
console.log(JSON.stringify({ question, kept: entry.kept, shown: entry.shown, gate_ok: gate.ok, unsupported: gate.unsupported, narration: entry.narration }));
