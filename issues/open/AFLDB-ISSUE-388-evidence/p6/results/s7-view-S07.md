# S7 sweep viewer S07 (ISSUE-388 P6, brief 126)

- Viewer: S07
- Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/fr-1440/` (Footy Record, 1440, beside Classic REF)
- Sheets: `fr-1440-s035.png` .. `fr-1440-s066.png` (row S07 of 126a)
- Sheets viewed: 32 of 32 (every sheet opened with Read). Routes covered: coaches-index, compare-modern, draft, draft-1986,
  grid-solved, hall-of-fame, home, honour-team-afl-vfl-century, match-16726-bv-full, matches-jack-dyer, ms-filtered,
  player-jack-dyer, players-default, privacy, qm-rows-geelong, record-most-goals, records-after-siren, records-coaches,
  records-family, records-father-son (light start only), each light and dark.
- Method: sheets are 0.22x, so layout, region emptiness, dark-mode legibility, data meaning and Classic parity were judged from the
  sheets; every doubt was checked with a native-resolution crop (8 crops, scratch folder `s7-S07/`). Fine text was not
  proof-read at sheet scale. No page-level horizontal scroll, no overlap, no unreadable dark text, no not-recorded-as-zero,
  and no empty region where Classic has content was seen on any tile.
- All findings are SWEEP (one instance, no states). None are P6 routes.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S07-1 | MED | fr | /coaches (coaches-index) | 1440 | L and D | s035#43 [11/15 to 15/15], s035#44 [1/15], s036#44 [2/15 to 7/15] (crop `s7-S07/c1.png`) | Coach names render as plain bold black (light) / white (dark) text with no underline or link colour; Classic shows every name as a blue link. Elsewhere FR styles links (red hall-of-fame names, underlined opponents), so this reads as unlinked names: a reader sees no way into a coach page. Could be a link styled as strong text (cannot be told from a raster): the orchestrator should confirm in the DOM. | no |
| F-S7V-S07-2 | LOW | fr | /players/[slug]/matches (matches-jack-dyer) | 1440 | L and D | s051#61 [1/5], s052#62 [1/5] (crop `s7-S07/c3.png`, `c8.png`) | The match-log table is wider than its 1116 px region: the header `B` after `HO` is cut at the right edge and the trailing columns (BV etc.) sit behind an in-table scroll. Date column is pinned and `n/r` hatching is correct. Classic shows all columns at 1440. Contained scroll, not page-level. | no |
| F-S7V-S07-3 | LOW | fr | /grid (grid-solved) | 1440 | D (L same layout) | s042#52 [1/3], s042#51 [1/3] (crop `s7-S07/c7.png`) | Inline field labels ("DECADE START (E.G. 1990)", "GAMES") touch the left border of their number input; no gap. Legible, cosmetic. | no |
| F-S7V-S07-4 | LOW | fr | /matches/[id] (match-16726-bv-full) | 1440 | L (D same) | s050#59 [1/4], s051#60 [1/4] (crop `s7-S07/c2.png`) | Second stat row (28 margin, 6,721 crowd) fills only the left half; its bottom rule stops at 720 px while the score row above and the row's top rule run full width, so the strip looks unfinished. Data meaning is the same as Classic (28 St Kilda by, crowd 6,721, quarter scores match). | no |
| F-S7V-S07-5 | INFO | fr | / (home) | 1440 | L and D | s049#55 [3/3], s049#56 [3/3] | Strip 3/3 of the home frame is empty (label only): a sheet artefact of the strip cut, the page content ends in strip 2/3 with its footer. | n/a |

Checked and clean against Classic (no finding): draft landing and 1986 filter chips (crop `c6.png`), hall-of-fame (Legends then
All inductees, same rows), honour team of the century, match-16726 player tables, matches-jack-dyer and player-jack-dyer
`n/r` hatching versus Classic dashes (not-recorded never 0; `0` goals preserved, crops `c3.png`, `c4.png`), ms-filtered form
and results (crop `c5.png`), players-default, privacy (known F-S4r-02/ISSUE-389 not re-raised), qm-rows-geelong, record-most-goals,
records-after-siren (both Most attempts and Most goals blocks present), records-coaches, records-family, records-father-son.

Not re-raised (known): fixed bottom bars (none visible at 1440), dark 404/error (ISSUE-401, no such frames in my range),
F-S7-01/-02/-03 (not on my routes/width).

VIEWED: fr-1440-s035.png, fr-1440-s036.png, fr-1440-s037.png, fr-1440-s038.png, fr-1440-s039.png, fr-1440-s040.png,
fr-1440-s041.png, fr-1440-s042.png, fr-1440-s043.png, fr-1440-s044.png, fr-1440-s045.png, fr-1440-s046.png, fr-1440-s047.png,
fr-1440-s048.png, fr-1440-s049.png, fr-1440-s050.png, fr-1440-s051.png, fr-1440-s052.png, fr-1440-s053.png, fr-1440-s054.png,
fr-1440-s055.png, fr-1440-s056.png, fr-1440-s057.png, fr-1440-s058.png, fr-1440-s059.png, fr-1440-s060.png, fr-1440-s061.png,
fr-1440-s062.png, fr-1440-s063.png, fr-1440-s064.png, fr-1440-s065.png, fr-1440-s066.png

Unviewed: none.

Crops (all under `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S07/`): c1 coaches-index L top; c2 match-16726 L top;
c3 matches-jack-dyer L top; c4 player-jack-dyer D top; c5 ms-filtered D form; c6 draft-1986 D top; c7 grid-solved D form;
c8 matches-jack-dyer D table header.
