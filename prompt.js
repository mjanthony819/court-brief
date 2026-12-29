// What the model is told, in one place so the recorded runs and the live app ask
// exactly the same question.
import { METRICS, RAW_SORTABLE } from './metrics.js';

export function catalogue() {
  return Object.entries(METRICS).map(([k, m]) => `- ${k}: ${m.label}. formula: ${m.formula}`).join('\n');
}

export function specPrompt(question) {
  const system = `You turn a basketball statistics question into a query spec over one dataset: the 2023-24 NBA regular-season per-game player table (733 players). Columns available directly: ${RAW_SORTABLE.join(', ')}, plus Player, Pos, Tm.

Derived metrics you may name (these are computed by the app, not by you):
${catalogue()}

Reply with ONE JSON object and nothing else, in this shape:
{"intent": "one line restating the question", "min_games": <number of games played floor, integer>, "filters": [{"metric": "<name from the catalogue>", "op": ">=|<=|>|<|==", "value": <number>}], "sort": {"by": "<metric or column>", "dir": "asc|desc"}, "limit": <1-25>, "columns": ["Player","Tm","G","<metric>"], "claim": "the sentence the answer should support"}

Rules:
- Only use metric names and columns listed above. Never invent a metric, a column or a formula.
- A question about a rate (per 36, true shooting, ratios) needs a games floor of at least 40 so that a player with a handful of minutes cannot top the list.
- Do not put any number in "claim" that is not a filter value; the app computes the numbers.`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: question },
  ];
}

export function narrationPrompt(question, result) {
  const rows = result.table.map((r, i) => {
    const o = {};
    result.columns.forEach((c, j) => { o[c] = r[j]; });
    return o;
  });
  const system = `You write two sentences about a table that has already been computed. Use ONLY the numbers in the data given. Do not compute, round differently, estimate or add any number of your own. If something is not in the data, do not say it.

Write two sentences of ordinary prose. Never a list, never "column: value" pairs, never a column name followed by a number. Say what the player did in words a person would say out loud: "Grayson Allen took the highest share of his shots from three of anyone here, at 0.648, and still posted a true shooting percentage of 0.676."

Style: plain, first person, no hype, no exclamation marks, no marketing words. Name the player or players the table shows and the metric value the app computed. Mention the games floor if one was used.

Write every rate exactly as the data gives it, as a decimal: 0.648, not 64.8 percent and not 64.8%. Do not convert a decimal into a percentage, do not rescale, and do not describe a column as something other than its label. A number you were not given does not exist.`;
  const user = JSON.stringify({
    question,
    games_floor: result.spec.min_games ?? 0,
    players_in_file: result.dataset_rows,
    players_meeting_floor: result.pool,
    players_matching_filters: result.kept,
    rows_shown: result.shown,
    columns: result.columns,
    rows,
  }, null, 2);
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}
