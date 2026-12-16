# S7 sweep viewer S13 (ISSUE-388 P6, code head 53a7bc7d)

- Viewer: S13 (afldb-worker)
- Folder: `reports/ui-evidence/2026-12-16-issue388-p6-s7/review/sd-1440/`
- Sheets: sd-1440-s001 .. sd-1440-s038 (about 1440 light .. grid-solved 1440 dark, strip 1/3)
- Count viewed: 38 of 38 (each opened with Read)
- Native crops made (scratch `s7-S13/`): `gs-dark.png` (SD grid-solved dark, top 1000 px), `fz-dark.png` (SD club-fitzroy dark, top 1000 px)
- Sheet scale is 0.22x, so findings are layout-level only. Routes covered: about, aflw-club-mel, aflw-clubs, aflw-home, aflw-match-2017-gf, aflw-ms-results, aflw-player-long-career, aflw-players, aflw-season-2017, aflw-seasons, aflw-venues, award-rising-star, award-season-rising-star-2013, awards-index, brownlow-2003, brownlow-index, club-compare-compared, club-fitzroy, clubs-index, coach-compare-compared, coach-dan-minogue, coaches-index, compare-modern, draft, draft-1986, grid-solved (light and dark, first strip of dark).

Result: no page-level horizontal scroll, no clipped heading/control/placeholder, no overlap, no dark-mode unreadable text, no empty region versus Classic, no `0` for not-recorded (n/r and dash cells match Classic; the `n/r` legend is present on club-fitzroy) and no men's AFL label in an AFLW page body (the `AFL` browse card on `/aflw` is Classic navigation). Known items cited, not re-raised: F-S7-03 (SD `/clubs/[slug]` region 12, seen as the pinned block on club-fitzroy 1440 L/D), fixed bottom bars absent at 1440, ISSUE-401 (dark 404/error, not on these sheets).

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S13-1 | LOW | sd | /grid-solved | 1440 | L and D | s038#51, #52 (crop gs-dark.png) | Filter field labels "Decade start (e.g. 1990)" and "Games" butt directly against their number input with no gap, so label and value read as one run (e.g. "Games50"). Readable, spacing only. | no (Classic labels sit above or with a gap; style/spacing only) |
| F-S7V-S13-2 | INFO | sd | /awards-index, /draft, /clubs-index, /aflw-home | 1440 | D | s013-s014#28, s037#48, s028#38, s003#8 | SD dark renders the browse cards/tiles dark and readable; the paired Classic dark tiles are white cards with faint grey text (Classic dark-mode defect). Observation only, SD is better than the reference. | SD better than Classic |
| F-S7V-S13-3 | INFO | sd | /aflw-ms-results, /grid-solved | 1440 | D | s005#12, s038#52 | Classic dark leaves form inputs and selects white; SD themes them. Observation only. | SD better than Classic |
| F-S7V-S13-4 | INFO | sd | all long-table routes (brownlow-2003, coaches-index, club-fitzroy, aflw-venues) | 1440 | L and D | s014-s034 | SD holds content in a centred column about 870 px wide between the left rail and the Compare tray rail; at 0.22x this leaves wide empty margins beside long tables. Design choice, nothing clipped, tables fully inside the column. | n/a (layout differs by design) |

VIEWED: sd-1440-s001.png, sd-1440-s002.png, sd-1440-s003.png, sd-1440-s004.png, sd-1440-s005.png, sd-1440-s006.png, sd-1440-s007.png, sd-1440-s008.png, sd-1440-s009.png, sd-1440-s010.png, sd-1440-s011.png, sd-1440-s012.png, sd-1440-s013.png, sd-1440-s014.png, sd-1440-s015.png, sd-1440-s016.png, sd-1440-s017.png, sd-1440-s018.png, sd-1440-s019.png, sd-1440-s020.png, sd-1440-s021.png, sd-1440-s022.png, sd-1440-s023.png, sd-1440-s024.png, sd-1440-s025.png, sd-1440-s026.png, sd-1440-s027.png, sd-1440-s028.png, sd-1440-s029.png, sd-1440-s030.png, sd-1440-s031.png, sd-1440-s032.png, sd-1440-s033.png, sd-1440-s034.png, sd-1440-s035.png, sd-1440-s036.png, sd-1440-s037.png, sd-1440-s038.png

Unviewed: none. Limitation: strips at 0.22x cannot show per-cell text; sign and n/r checks were made at layout level only, plus the two native crops above.
