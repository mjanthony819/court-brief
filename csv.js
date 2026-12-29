// Parse a CSV with quoted fields into objects keyed by the header row.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(field); field = ''; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    if (c === '\r') continue;
    field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = (rows.shift() || []).map(h => h.trim());
  const out = [];
  for (const r of rows) {
    if (!r.length || (r.length === 1 && !r[0].trim())) continue;
    const o = {};
    header.forEach((h, i) => { o[h] = (r[i] ?? '').trim(); });
    out.push(o);
  }
  return out;
}

// Columns the file stores as text, and the ones it stores as numbers.
export const TEXT_COLUMNS = ['Player', 'Pos', 'Tm'];
export const NUMBER_COLUMNS = ['Rk', 'Age', 'G', 'GS', 'MP', 'FG', 'FGA', 'FG%', '3P', '3PA', '3P%', '2P', '2PA',
  '2P%', 'eFG%', 'FT', 'FTA', 'FT%', 'ORB', 'DRB', 'TRB', 'AST', 'STL', 'BLK', 'TOV', 'PF', 'PTS'];

export function toNumber(v) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// One row per player, numbers parsed, blanks left as null.
export function normalise(rows) {
  return rows.map(r => {
    const o = { ...r };
    for (const c of NUMBER_COLUMNS) o[c] = toNumber(r[c]);
    return o;
  });
}
