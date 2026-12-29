# Data

`players-2023-24.csv` - 2023-24 NBA regular-season per-game player totals, 733 player rows, 30 columns
(Rk, Player, Pos, Age, Tm, G, GS, MP, FG, FGA, FG%, 3P, 3PA, 3P%, 2P, 2PA, 2P%, eFG%, FT, FTA, FT%, ORB, DRB, TRB,
AST, STL, BLK, TOV, PF, PTS).

Fetched 29 December 2026 from a public GitHub mirror of the Basketball-Reference 2023-24 per-game table:

https://github.com/KristWangCY/CourtVision-Predicting-All-Star-Players-and-Salary-Trends-in-the-NBA
(raw path: `2023-2024 NBA Player Stats - Regular.csv` on `main`)

The numbers are Basketball-Reference's published per-game table. The app reads this file only; it makes no network
request for data and needs no API key. `Tm` is `TOT` for a player who appeared for more than one team (their combined
line), which is the row this app uses.

No values are edited, imputed or filled in. A field the file leaves blank stays blank and the metric that needs it is
not computed for that player.
