// The number gate. The model writes the sentence; this checks that every number in it
// can be found in what the code computed. A number with no source in the results is
// reported as unsupported - it is not silently rounded away or accepted.

import { METRICS } from './metrics.js';

const NUM = /-?\d+(?:\.\d+)?/g;

// "points per 36 minutes" and "true shooting percentage" are names, not claims. Strip the
// catalogue's own labels before reading numbers out of the sentence, so the 36 in "per 36
// minutes" is not mistaken for a number the model made up.
function stripLabels(text) {
  let t = String(text || '');
  const labels = Object.values(METRICS).map(m => m.label).sort((a, b) => b.length - a.length);
  for (const l of labels) t = t.split(l).join(' ');
  t = t.replace(/per[- ]36/gi, ' ').replace(/\b36 minutes\b/gi, ' ');
  return t;
}

// A rate written as 0.648 and the same rate written as "64.8 percent" are the same number.
// Compare against the computed value, its percent form and its decimal form, each at the
// precision the sentence uses, and only then call it unsupported.
function matches(n, v) {
  if (!Number.isFinite(v)) return false;
  const forms = [v, v * 100, v / 100];
  for (const f of forms) {
    if (!Number.isFinite(f)) continue;
    for (let d = 0; d <= 3; d++) {
      const scale = Math.pow(10, d);
      if (Math.abs(Math.round(f * scale) / scale - n) < 1e-9) return true;
    }
    if (Math.abs(f - n) < 0.005) return true;
  }
  return false;
}

export function check(narration, result) {
  const allowed = [
    result.dataset_rows, result.pool, result.kept, result.shown, result.spec?.limit, result.spec?.min_games,
    ...(result.spec?.filters || []).map(f => f.value),
    ...(result.values || []),
  ].filter(v => typeof v === 'number');
  const numbers = (stripLabels(narration).match(NUM) || []).map(Number);
  const unsupported = [];
  for (const n of numbers) {
    if (!allowed.some(v => matches(n, v))) unsupported.push(n);
  }
  // For each unsupported number, name the closest computed value so the reader can see
  // what the sentence probably meant - a hint, not a correction.
  const hints = unsupported.map(n => {
    let best = null, bestGap = Infinity;
    for (const v of allowed) {
      const gap = Math.min(Math.abs(v - n), Math.abs(v * 100 - n), Math.abs(v / 100 - n));
      if (gap < bestGap) { bestGap = gap; best = v; }
    }
    return { wrote: n, nearest: best, gap: Number(bestGap.toFixed(4)) };
  });
  return { ok: unsupported.length === 0, numbers, unsupported, hints };
}
