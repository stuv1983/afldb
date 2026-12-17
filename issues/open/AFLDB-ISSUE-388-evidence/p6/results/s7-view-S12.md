# S7 sweep viewer S12 (ISSUE-388 P6)

- Viewer: S12. Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/sd-390/` (Stats Desk, 390, light and dark).
- Sheets: sd-390-s041 .. sd-390-s078 (38). Viewed: 38 of 38, each opened with Read.
- Route span: grid-solved 390 light (tail) to venues-index 390 dark.
- Crops (native, scratch `s7-S12/`): `fk-bottom.png` (records-first-kick-goal light, bottom, confirms the "No recorded instance for University" note and By decade table are present), `siren-top.png` (records-after-siren light, top).
- All findings are labelled SWEEP (one instance, no states). No CRIT, HIGH or MED found.

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S12-1 | LOW | SD | /records/after-the-siren | 390 | L, D | s058 #75 [1/17]..[3/17], s059 #76 [2/17]; crop siren-top.png | SWEEP (one instance, no states). "Most attempts" (and "Most goals") board shows only PLAYER and ATTEMPTS (GOALS) at first view; Classic shows Attempts plus Goals columns (and "To win" in Most goals) in the same width. Whether the extra columns are reachable by horizontal scroll is not visible on a still frame. Player cell is wide because match-by-match detail lines wrap beside it. Needs a state check (scroll) outside this sweep. | no |
| F-S7V-S12-2 | LOW | SD | /records/first-kick-goal | 390 | L, D | s068 #83 [24/28]..[25/28], s070 #84 [24/28]..[25/28] | SWEEP. "By club" heading wraps to two lines ("By" / "club") because the hint "Counted by lineage, so Footscray rows count toward the Western Bulldogs" sits beside it; Classic keeps heading and hint on one row. Cosmetic only; table below is intact. | no |
| F-S7V-S12-3 | INFO | SD | /seasons | 390 | L, D | s073 #91 [1/11]..[10/11], s074 #92 | SWEEP. MATCHES column shows hatched `n/r` for every season except 2026 (218), i.e. not-recorded glyph, never 0; footnote present. Column is off-screen in Classic's first view. Meaning correct. | n/a (correct) |
| F-S7V-S12-4 | INFO | SD | /records, /grid-solved | 390 | D | s071 #86; s041 #52 | SWEEP. In dark, the Classic reference tiles show white record cards with near-invisible titles and white grid-solver inputs (Classic dark defect). SD tiles are correct (dark cards, readable text). Not an SD finding. | Classic-only defect |
| F-S7V-S12-5 | INFO | SD | all | 390 | L, D | many (e.g. s042, s055, s060) | Fixed bottom tab bar painted mid-page in full-page captures, as already known (capture artefact). | known |

Observed and judged correct (no finding): grid-solved results table and footer; hall-of-fame table (Removed badge, dash for no-year rows, pinned columns, same as Classic); home; honour-team; match-16726 (quarter table, player tables, n/r footnote); matches-jack-dyer (pinned # column, pager, footer); ms-filtered; player-jack-dyer (Disposals tile shows the not-recorded dash, `n/r` best game, Brownlow rows); players; privacy (cookie table scrolls); qm-rows-geelong; records-most-goals, records-coaches, records-family, records-father-son (unlinked-side dash kept), records-index, search-none, season-1964, venue-mcg, venue-mcg-p1, venues-index. No page-level sideways scroll, no clipped h1-h3, dark text readable on every SD tile.

VIEWED: sd-390-s041, s042, s043, s044, s045, s046, s047, s048, s049, s050, s051, s052, s053, s054, s055, s056, s057, s058, s059, s060, s061, s062, s063, s064, s065, s066, s067, s068, s069, s070, s071, s072, s073, s074, s075, s076, s077, s078 (38 sheets, .png, all viewed).
