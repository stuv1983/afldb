# S7 sweep viewer S05 (ISSUE-388 P6)

- Viewer: S05
- Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/fr-390/` (Footy Record, 390, build 53a7bc7d; Classic REF beside each tile)
- Sheets: fr-390-s069 .. fr-390-s084 (16 of 16)
- Sheets viewed: 16 (each opened with Read). Routes covered: records-father-son (dark, strips 3-13), records-first-kick-goal (L/D), records-index (L/D), search-none (L/D), season-1964 (L/D), seasons-index (L/D), venue-mcg (L/D), venue-mcg-p1 (L/D), venues-index (L/D).
- Native crops (scratch `C:/Users/stuar/AppData/Local/Temp/claude/s/111845478551/scratchpad/s7-S05/`): `season1964-s3.png`, `mcg-s4.png`, `fkg-s27.png`.

No page-level horizontal scroll, no clipped h1-h3, no overlapping text, no unreadable dark text, no wrong missing-data meaning (`n/r` and the hatched glyph used, zeros kept) found on any design tile. Findings are scroll-region affordance only.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S05-1 | LOW | fr | /seasons/1964 (SWEEP, one instance, no states) | 390 | L and D | fr-390-s076#89 [3/21]-[19/21]; s077#90 | Round/Final match tables (DATE, HOME, SCORE, AWAY) are wider than the viewport; the AWAY column is cut at the right edge ("South Me", "Collingwo") inside a scroll region with the first column pinned, no visible scroll cue. Crop: `.../s7-S05/season1964-s3.png` | unknown (Classic rounds are collapsed accordions at load; tables not shown) |
| F-S7V-S05-2 | LOW | fr | /venues/mcg and /venues/mcg/p1 (SWEEP) | 390 | L and D | fr-390-s080#93 [3/10]-[8/10]; s081#94; s082#95/#96 | Club win-draw-loss, record-board, player-leader and match-history tables scroll horizontally; last columns (D/L, FIGURE value, REC. GAMES, SCORE) are cut at the edge, pinned first column present. Crop: `.../s7-S05/mcg-s4.png` | yes (Classic REF tiles show the same cut columns) |
| F-S7V-S05-3 | LOW | fr | /records/first-kick-goal (SWEEP) | 390 | L and D | fr-390-s072#83 [27/31]; s074#84 [24/31] | By-club table header "MO..." (3rd/4th column) is cut at the right edge in a scroll region. Crop: `.../s7-S05/fkg-s27.png` | yes (Classic REF shows the same cut "MO" header) |
| F-S7V-S05-4 | INFO | fr (ref only) | /records | 390 | D | fr-390-s075#c86; s074 | Classic REF tiles show light cards with faint text on the dark page; FR tile is readable. Reference-side only, not a design defect | n/a (Classic behaviour) |

VIEWED: fr-390-s069, fr-390-s070, fr-390-s071, fr-390-s072, fr-390-s073, fr-390-s074, fr-390-s075, fr-390-s076, fr-390-s077, fr-390-s078, fr-390-s079, fr-390-s080, fr-390-s081, fr-390-s082, fr-390-s083, fr-390-s084
