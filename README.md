# Court Brief

Ask a question about the 2023-24 NBA season in plain English. A model turns it into a query over one published stats
file, plain code computes the answer, and every number on the page shows the rows and the arithmetic behind it.

The model never states a number itself. That is the whole design.

## How a question becomes an answer

1. **The model writes a query, not an answer.** It receives the catalogue of columns and derived metrics and returns one
   JSON spec: a games floor, filters, a sort, a limit, the columns to show, and one line of intent.
2. **Code checks the spec against the catalogue and computes.** A metric the catalogue does not have is refused with a
   reason ("cannot sort by \"vibes\" - not in the catalogue"), and nothing is approximated. The executor returns the rows
   and, for every derived number, the arithmetic that produced it.
3. **The model writes one or two sentences about the rows it was given.** Then the number gate reads that sentence and
   checks every number in it against what the code computed. A rate written as 0.648 and the same rate written as
   "64.8 percent" are the same number, so the gate compares against the computed value, its percent form and its decimal
   form before it calls anything unsupported. A number that is in none of those is flagged, shown with the nearest
   computed value, and left visible in the sentence rather than quietly removed. The catalogue's own metric names are
   stripped before numbers are read, so the 36 in "per 36 minutes" is not mistaken for a claim.

## The catalogue

Every derived number the app can produce is defined in `metrics.js`, formula included:

| metric | formula |
| --- | --- |
| `pts_per36` | PTS * 36 / MP |
| `reb_per36` | TRB * 36 / MP |
| `ast_per36` | AST * 36 / MP |
| `ts_pct` | PTS / (2 * (FGA + 0.44 * FTA)) |
| `efg_pct` | (FG + 0.5 * 3P) / FGA |
| `ast_tov` | AST / TOV |
| `three_rate` | 3PA / FGA |
| `ft_rate` | FTA / FGA |

The model can name any of these and any raw column. It cannot write a formula, and there is no `eval` anywhere in this
repo.

## Why the games floor is not a nicety

Run points per 36 minutes with no games floor on this file and the top of the list is a player who appeared in a handful
of minutes. That is not a finding, it is an artefact. The spec requires a games floor for any rate question, the page
shows the floor in the trace (`733 players in the file`, `50 games floor -> 309 players`), and the recorded runs say
which floor was used. When a number is unstable, the app says what it was computed over instead of hiding it.

## What it scored, on real runs

Every run below is in `runs.json`, recorded as it came out, and every one of them replays identically from the file: the
same spec, re-run in code, returns the same rows. `recheck.mjs` re-applies the current gate to the stored narrations, so
the page never shows a verdict the gate would not give today.

| question | players kept | gate |
| --- | --- | --- |
| Which players take at least 40 percent of their shots from three and ... | 99 | passed |
| Among players who appeared in at least 60 games, who has the best ass... | 223 | passed |
| Which players score the most points per 36 minutes while shooting abo... | 94 | passed |
| Who gets to the free-throw line most often per field goal attempt amo... | 137 | passed |
| Which players score more than the league average points per 36 minute... | 49 | passed |

The gate has caught a real misread in the making: an earlier recorded run had the model write "64.8 percent from three"
where the column it was reading, the share of shots taken from three, was 0.648 - the same number written as a
percentage, attached to the wrong label. The number gate now treats those as equal, so that run passes it; what was
wrong there was the column name, not the value, and the page shows the column name next to the number so a reader can
see it. A number the model invents outright is still flagged, and the flag stays on the page.

## Limits

- One season, one file, 733 players. Per-game averages only: no shot locations, no lineup data, no minutes distribution,
  so nothing here can answer "is this player good in the clutch".
- `Tm` is `TOT` for players who appeared for more than one team. That is the combined line, and the app does not split it.
- The gate checks numbers, not meaning. A sentence can pass the gate and still be a bad reading of a good number, which
  is why the rows and the arithmetic are on the page next to it.
- The model can only ask questions the catalogue can answer. A question that needs something else gets refused, and the
  refusal is shown.

## Data

`players-2023-24.csv` - 733 player rows, 30 columns, 2023-24 regular season per-game table, fetched from a public
mirror of the Basketball-Reference table. Source URL, columns and provenance are in `SOURCE.md`. The app reads that
file only; it makes no network request for data and needs no key.

## Running it

Open `index.html` through any static server (GitHub Pages serves it as is). No build step, no dependencies, no key
required: the default endpoint is a free public one with a slow rate limit, so a live question takes about a minute.
Recorded runs work with no network at all.

## AI disclosure

The reading and the writing are model calls (an OpenAI-compatible endpoint, `openai` by default). The arithmetic, the
catalogue, the filters, the sort and the number gate are plain code in this repo. The dataset is published data, not
generated. Everything in `runs.json` is a real run against that file, recorded as it happened.
