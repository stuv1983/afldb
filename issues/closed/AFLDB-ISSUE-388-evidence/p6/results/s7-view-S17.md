# S7 sweep viewer S17 (ISSUE-388 P6), Club Archive 360

- Viewer: S17. Folder: `ca-360` (`D:/dev/afldb-issue-388/reports/ui-evidence/2026-12-16-issue388-p6-s7/review/ca-360/`).
- Sheets: ca-360-s079 .. ca-360-s097. Count viewed: 19 of 19.
- Routes covered: records-father-son 360 dark (tail), records-first-kick-goal L+D, records-index L+D, search-none L+D, season-1964 L+D, seasons-index L+D, venue-mcg L+D, venue-mcg-p1 L+D, venues-index L+D.
- Native crops (scratch `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S17/`): `venue-ca.png`, `venue-c.png`, `venue-c2.png`, `fk-ca.png`, `vi-ca.png`, `vi-ca1440.png`, `c1440.png`, `d1440.png`.
- All P1-P5 routes: findings are labelled SWEEP (one instance, no states).

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S17-1 | MED | ca | venue-mcg (SWEEP, one instance, no states) | 360 | L and D | s079..s094 `#93 [3/11]`, `#94 [3/11]` | Venue records board, row "Highest team score": value `216 — Hawthorn` is cut at the panel's right edge to `216 — Hawt` (club name partly lost, no scroll cue). Classic fits the full word `Hawthorn` flush to the edge. Crop: `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S17/venue-ca.png` (Classic: `venue-c2.png`) | no (CA worse; Classic also tight) |
| F-S7V-S17-2 | LOW | ca | venues-index (SWEEP) | 360 | L and D | `#97 [2/6]`, `#98 [2/6]` | Table shows only VENUE and SEASONS; the MATCHES column exists (visible at 1440, crop `vi-ca1440.png`) but is off-screen with no sliver or shadow to signal horizontal scroll. Classic at 360 shows a clipped "3," sliver as a cue. Crop `vi-ca.png` | partial (Classic also clips Matches; CA gives no cue) |
| F-S7V-S17-3 | LOW | ca | records-first-kick-goal (SWEEP) | 360 | L and D | `#83 [30/34]`, `#84 [30/34]` | "By club" table: FIRST column is clipped at the right edge (years touch the border), further columns, if any, hidden. Crop `fk-ca.png` | yes (Classic shows `PLAYERS FIRS`) |
| F-S7V-S17-4 | LOW | ca | venue-mcg-p1 (SWEEP) | 360 | L and D | `#95 [2/11]`, `#96 [2/11]` | Match history table: HOME column text cut ("Western Bulld"), AWAY column off-screen; date and round columns pinned. | yes |
| F-S7V-S17-5 | INFO | ca | seasons-index (SWEEP) | 360 | L and D | `#91 [2/81]`..`#92 [80/81]` | Matches and Clubs show `not rec.` for every season except 2026 (218/18), as Classic shows an em dash for 2025 and earlier (verified at 1440: crops `c1440.png`, `d1440.png`). Meaning preserved, no `0`. 81 cards at 360 is long but laid out cleanly. | yes |
| F-S7V-S17-6 | INFO | classic ref | records-index (SWEEP) | 360 | D | `REF #c86` | Classic reference in dark mode shows white cards with near-invisible text (Classic defect; design tile `#86` renders correctly). | n/a (Classic only) |

No page-level horizontal scroll, no overlapping text, no unreadable dark text and no wrong not-recorded meaning seen on the other tiles: records-father-son dark tail (table scrolls, first column pinned), records-first-kick-goal list and counts, records-index, search-none (placeholder fully visible, header search and page search both fit), season-1964 (collapsed rounds, ladder, leaders, Brownlow table with `not rec.` legend), venue-mcg stats and club tables, venues-index list.

Process note: before reading the brief limits closely I ran one Bash `ls` of the sweep folder and one `mkdir` of my scratch folder (read-only plus scratch); all other Bash calls were the native-crop `node` sharp one-liner.

VIEWED: ca-360-s079.png, ca-360-s080.png, ca-360-s081.png, ca-360-s082.png, ca-360-s083.png, ca-360-s084.png, ca-360-s085.png, ca-360-s086.png, ca-360-s087.png, ca-360-s088.png, ca-360-s089.png, ca-360-s090.png, ca-360-s091.png, ca-360-s092.png, ca-360-s093.png, ca-360-s094.png, ca-360-s095.png, ca-360-s096.png, ca-360-s097.png
