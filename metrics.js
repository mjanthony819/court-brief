// The catalogue. Every derived number the app can produce is defined here, in code,
// with the formula written out. The model may only name a metric from this list; it
// never computes one and never writes a formula of its own.

export const METRICS = {
  pts_per36: {
    label: 'points per 36 minutes',
    formula: 'PTS * 36 / MP',
    inputs: ['PTS', 'MP'],
    decimals: 1,
    compute: r => (r.MP ? (r.PTS * 36) / r.MP : null),
    arithmetic: r => `PTS ${r.PTS} * 36 / MP ${r.MP}`,
  },
  reb_per36: {
    label: 'rebounds per 36 minutes',
    formula: 'TRB * 36 / MP',
    inputs: ['TRB', 'MP'],
    decimals: 1,
    compute: r => (r.MP ? (r.TRB * 36) / r.MP : null),
    arithmetic: r => `TRB ${r.TRB} * 36 / MP ${r.MP}`,
  },
  ast_per36: {
    label: 'assists per 36 minutes',
    formula: 'AST * 36 / MP',
    inputs: ['AST', 'MP'],
    decimals: 1,
    compute: r => (r.MP ? (r.AST * 36) / r.MP : null),
    arithmetic: r => `AST ${r.AST} * 36 / MP ${r.MP}`,
  },
  ts_pct: {
    label: 'true shooting percentage',
    formula: 'PTS / (2 * (FGA + 0.44 * FTA))',
    inputs: ['PTS', 'FGA', 'FTA'],
    decimals: 3,
    compute: r => {
      const d = 2 * ((r.FGA || 0) + 0.44 * (r.FTA || 0));
      return d ? r.PTS / d : null;
    },
    arithmetic: r => `PTS ${r.PTS} / (2 * (FGA ${r.FGA} + 0.44 * FTA ${r.FTA}))`,
  },
  efg_pct: {
    label: 'effective field goal percentage',
    formula: '(FG + 0.5 * 3P) / FGA',
    inputs: ['FG', '3P', 'FGA'],
    decimals: 3,
    compute: r => (r.FGA ? (r.FG + 0.5 * r['3P']) / r.FGA : null),
    arithmetic: r => `(FG ${r.FG} + 0.5 * 3P ${r['3P']}) / FGA ${r.FGA}`,
  },
  ast_tov: {
    label: 'assist to turnover ratio',
    formula: 'AST / TOV',
    inputs: ['AST', 'TOV'],
    decimals: 2,
    compute: r => (r.TOV ? r.AST / r.TOV : null),
    arithmetic: r => `AST ${r.AST} / TOV ${r.TOV}`,
  },
  three_rate: {
    label: 'share of shots taken from three',
    formula: '3PA / FGA',
    inputs: ['3PA', 'FGA'],
    decimals: 3,
    compute: r => (r.FGA ? r['3PA'] / r.FGA : null),
    arithmetic: r => `3PA ${r['3PA']} / FGA ${r.FGA}`,
  },
  ft_rate: {
    label: 'free throws attempted per field goal attempted',
    formula: 'FTA / FGA',
    inputs: ['FTA', 'FGA'],
    decimals: 3,
    compute: r => (r.FGA ? r.FTA / r.FGA : null),
    arithmetic: r => `FTA ${r.FTA} / FGA ${r.FGA}`,
  },
};

export const METRIC_KEYS = Object.keys(METRICS);

// Raw columns the model may sort or filter on directly, without a derived metric.
export const RAW_SORTABLE = ['PTS', 'AST', 'TRB', 'STL', 'BLK', 'TOV', 'G', 'MP', 'Age', 'FG%', '3P%', 'FT%', 'eFG%'];

export function valueOf(row, key) {
  if (METRICS[key]) return METRICS[key].compute(row);
  return typeof row[key] === 'number' ? row[key] : null;
}

export function format(key, v) {
  if (v === null || v === undefined || Number.isNaN(v)) return '';
  const d = METRICS[key] ? METRICS[key].decimals : 3;
  return Number(v).toFixed(d);
}
