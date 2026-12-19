# S7 sweep viewer S03b (ISSUE-388 P6, brief 126)

- Viewer: S03b. Folder: `fr-390` (Footy Record, 390 px, build 53a7bc7d, Classic REF = cand 3081a45c).
- Sheets: fr-390-s001 .. fr-390-s017 (17). Viewed: 17 of 17. Routes covered: about, aflw-club-mel, aflw-clubs, aflw-home, aflw-match-2017-gf, aflw-ms-results, aflw-player-long-career, aflw-players, aflw-season-2017, aflw-seasons, aflw-venues, award-rising-star, award-season-rising-star-2013, awards-index, brownlow-2003 (strips 1-17 of 21 light; sheet s017 ends mid brownlow-2003 light, remainder is S03/other viewer range).
- Method: every sheet viewed with Read at 0.45x; no tile raised a doubt needing a native crop, so no crops were made (scratch folder unused).
- Cross-checks against known items: dark `about`/AFLW tiles render dark correctly (no ISSUE-401 frames on these routes); no page-level sideways scroll seen at 390 on any tile; no men's AFL label in an AFLW page body (the AFLW home "AFL: The men's record, from 1897" browse card is Classic navigation, classic-equal INFO).

| id | grade | design | route | width | scheme | sheet#tile | what | classic-equal? |
|---|---|---|---|---|---|---|---|---|
| F-S7V-S03b-1 | INFO | fr | /aflw/matches-search (aflw-ms-results), /aflw/venues, /aflw/clubs/[slug] Season-by-season, /aflw/clubs | 390 | L+D | s005-s006 #11/#12; s010-s011 #21/#22; s001-s002 #3/#4; s003 #5/#6 | SWEEP (one instance, no states): wide tables (results Home column, venues Matches column, club ladder Played column, clubs Seasons/Played) extend past the 390 viewport inside their own scroll region with the pinned first column visible; no page-level overflow. Same layout as Classic. | yes (classic-equal) |
| F-S7V-S03b-2 | INFO | classic (REF only, not under review) | /awards | 390 | D | s014-s016 #c28 | SWEEP: Classic dark awards-index renders white cards with pale text (low contrast) while the FR tile renders dark cards with readable text. Reference-side observation only; FR is better than Classic here. | n/a (Classic defect, FR clean) |

No CRIT, HIGH, MED or LOW findings on the 15 routes/30 design tiles viewed.

VIEWED: fr-390-s001.png, fr-390-s002.png, fr-390-s003.png, fr-390-s004.png, fr-390-s005.png, fr-390-s006.png, fr-390-s007.png, fr-390-s008.png, fr-390-s009.png, fr-390-s010.png, fr-390-s011.png, fr-390-s012.png, fr-390-s013.png, fr-390-s014.png, fr-390-s015.png, fr-390-s016.png, fr-390-s017.png
