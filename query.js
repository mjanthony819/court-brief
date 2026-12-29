// The executor. The model hands over a spec; this file validates it against the
// catalogue and computes the answer. Anything the spec asks for that is not in the
// catalogue is refused with a reason, not approximated.
import { METRICS, METRIC_KEYS, RAW_SORTABLE, valueOf, format } from './metrics.js';

const OPS = ['>=', '<=', '>', '<', '=='];

// The model sometimes pads an operator or a metric name with spaces; trim before checking.
function clean(spec) {
  if (!spec || typeof spec !== 'object') return spec;
  const s = { ...spec };
  if (Array.isArray(s.filters)) {
    s.filters = s.filters.map(f => ({
      ...f,
      metric: typeof f.metric === 'string' ? f.metric.trim() : f.metric,
      column: typeof f.column === 'string' ? f.column.trim() : f.column,
      op: typeof f.op === 'string' ? f.op.trim() : f.op,
    }));
  }
  if (s.sort && typeof s.sort.by === 'string') s.sort = { ...s.sort, by: s.sort.by.trim() };
  if (Array.isArray(s.columns)) s.columns = s.columns.map(c => (typeof c === 'string' ? c.trim() : c));
  return s;
}

export function validate(input) {
  const spec = clean(input);
  const errors = [];
  if (!spec || typeof spec !== 'object') return ['the spec is not an object'];
  if (spec.min_games !== undefined) {
    if (!Number.isFinite(spec.min_games) || spec.min_games < 0) errors.push('min_games must be a number >= 0');
  }
  for (const f of spec.filters || []) {
    const key = f.metric || f.column;
    if (!METRICS[key] && !RAW_SORTABLE.includes(key)) errors.push(`unknown metric or column "${key}" - not in the catalogue`);
    if (!OPS.includes(f.op)) errors.push(`unknown operator "${f.op}"`);
    if (!Number.isFinite(f.value)) errors.push(`filter value for ${key} is not a number`);
  }
  if (spec.sort) {
    const key = spec.sort.by;
    if (!METRICS[key] && !RAW_SORTABLE.includes(key)) errors.push(`cannot sort by "${key}" - not in the catalogue`);
    if (!['asc', 'desc'].includes(spec.sort.dir)) errors.push('sort.dir must be asc or desc');
  }
  for (const c of spec.columns || []) {
    if (!METRICS[c] && !RAW_SORTABLE.includes(c) && !['Player', 'Pos', 'Tm'].includes(c)) {
      errors.push(`cannot show column "${c}" - not in the catalogue`);
    }
  }
  if (spec.limit !== undefined && (!Number.isInteger(spec.limit) || spec.limit < 1 || spec.limit > 25)) {
    errors.push('limit must be a whole number from 1 to 25');
  }
  return errors;
}

function passes(row, f) {
  const v = valueOf(row, f.metric || f.column);
  if (v === null || v === undefined) return false;
  switch (f.op) {
    case '>=': return v >= f.value;
    case '<=': return v <= f.value;
    case '>': return v > f.value;
    case '<': return v < f.value;
    case '==': return v === f.value;
    default: return false;
  }
}

export function run(rows, inputSpec) {
  const spec = clean(inputSpec);
  const errors = validate(spec);
  if (errors.length) return { ok: false, errors };
  const minGames = spec.min_games ?? 0;
  const pool = rows.filter(r => (r.G ?? 0) >= minGames);
  const kept = pool.filter(r => (spec.filters || []).every(f => passes(r, f)));
  const by = spec.sort?.by;
  const dir = spec.sort?.dir === 'asc' ? 1 : -1;
  const sorted = by
    ? kept.slice().sort((a, b) => {
        const av = valueOf(a, by), bv = valueOf(b, by);
        if (av === null && bv === null) return 0;
        if (av === null) return 1;
        if (bv === null) return -1;
        return (av - bv) * dir;
      })
    : kept;
  const limit = spec.limit ?? 10;
  const out = sorted.slice(0, limit);
  const columns = spec.columns && spec.columns.length
    ? spec.columns
    : ['Player', 'Tm', 'G', ...(by ? [by] : [])];
  const table = out.map(r => columns.map(c => {
    if (METRICS[c]) return format(c, valueOf(r, c));
    if (RAW_SORTABLE.includes(c)) return format(c, r[c]);
    return r[c] ?? '';
  }));
  // The arithmetic behind every derived cell, so a reader can redo any number by hand.
  const work = out.map(r => ({
    Player: r.Player,
    lines: columns.filter(c => METRICS[c]).map(c => `${METRICS[c].label}: ${METRICS[c].formula} = ${METRICS[c].arithmetic(r)} = ${format(c, valueOf(r, c))}`),
  })).filter(w => w.lines.length);
  return {
    ok: true,
    spec,
    dataset_rows: rows.length,
    pool: pool.length,
    kept: kept.length,
    shown: out.length,
    columns,
    table,
    work,
    // Every computed cell, plus each row's games played: the model may mention how many
    // games a player appeared in even when that column is not shown, and the gate should
    // read that from the data rather than flag it.
    values: out.flatMap(r => [...columns.map(c => valueOf(r, c)), r.G]).filter(v => v !== null && v !== undefined),
  };
}
