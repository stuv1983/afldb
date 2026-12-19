# ISSUE-388 P6: disposition of the 220 findings of the S7b checkpoint (17 December 2026)

Source: `OWNER-CHECKPOINT-S7b-20261217.md`, section 4. Each finding has one outcome: **FIXED** in the three designs, **ACCEPTED** (harmless; nothing further), or **TRACKED** (substantive, outside this remediation; the issue is named).
Severity is the original one; none was lowered. Verification: Verified on the final builds of `11eabb7a` (loopback, 18 December 2026): browser tests Footy Record 37 of 37, Stats Desk 38 of 38, Club Archive 37 of 37, and the P6 set 14 of 14 in each design; placeholders 80, 64 and 64 of the same numbers; 22 search answers at 13 widths, light and dark, clean. The whole-site region audit (3,020 loads for each design) and the 588-cell sweep ran on `ecb77fa4`; the last commit changed search page rules only. Classic equals the base on 206 pages except for the declared stylesheet links. Frame by frame: `results/r8-coverage.md`.

| Design | MED fixed | LOW fixed | LOW accepted | LOW tracked | INFO accepted | INFO tracked | Total |
|---|---|---|---|---|---|---|---|
| Footy Record | 8 | 42 | 11 | 2 | 1 | 0 | 64 |
| Stats Desk | 26 | 17 | 12 | 3 | 0 | 0 | 58 |
| Club Archive | 9 | 43 | 25 | 2 | 2 | 0 | 81 |
| Every design | 0 | 1 | 2 | 6 | 1 | 7 | 17 |
| **All** | 43 | 103 | 50 | 13 | 4 | 7 | 220 |

## Root causes

| Group | Cause | Correction | Checked by | Findings |
|---|---|---|---|---|
| G1 | No sign that a table scrolls sideways | One background rule per design on every scrolling table region: a shade at the edge where columns are hidden, gone at that end | audit CUE-R/CUE-L, test R-3 | 96 |
| G2 | Row-header links look like plain text | Underline on links in row headers (Footy Record, Club Archive) | audit LINK, test R-5 | 16 |
| G3 | The name leaves the screen while a table scrolls, or its pinned edge is invisible | The naming cell (or date and home team) stays, with a drawn edge and an opaque background | audit IDENT, WINDOW, GAP, HEAD, COVER; tests R-4, R-6, R-7 | 16 |
| G4 | Coaching totals wider than their panel | Tighter cells and wrapping below 1000px, type size kept | audit LASTCOL and region fit, test R-2 | 2 |
| G5 | Venue record board cuts its figure | The label wraps so that the figure is whole | audit, frames | 1 |
| G6 | A value, label or heading is cut or overlaps | The element gets the room it needs, by width or wrapping | audit CUT, SPILL; frames | 14 |

G1 to G6 are in the block "P6 consolidated remediation, P1 to P6 pages" of each stylesheet. ISSUE-402 is a search fix in its own pull request (#73).

## Further faults of the same kinds, found by the whole-site audit and fixed

The owner approved new instances of the approved categories without a further round. None was in the 220 findings.

| ID | Where | Fault | Correction |
|---|---|---|---|
| N-01 | Match lists in every design (seasons, match search, venue history, AFLW seasons) | Many rows share one date, so the pinned date did not name the row | Date and home team both stay: to 999px in Footy Record and Club Archive, to 1599px in Stats Desk, whose side panels leave less room |
| N-02 | AFLW scoring progression | Every row of a quarter reads the same when scrolled | Quarter and clock both stay |
| N-03 | Premiership players; Footy Record award winners, award seasons and honour teams | The shared season or position stayed and the player left | The player stays; in Club Archive the former club name wraps |
| N-04 | "Every qualifying game" behind a search count, 760px and below | The club (the same in every row) stayed and the match left | The four short columns wrap, so the table fits and nothing scrolls |
| N-05 | Club comparison | Ranked lists kept the rank, not the player; long record names and captions were cut | The player stays; record names and captions wrap |
| N-06 | National honours, captains, season representative teams, AFLW players found, 760px and below | The shared year or position stayed, or nothing did | The two or three short columns wrap, so the table fits |
| N-07 | The winners of an award and premiership players, 760px and below | The season left, so a repeat winner's rows read the same | The short columns wrap, so the table fits |
| N-08 | Footy Record match lists at 360px (the 2026 season) | A long home team left 89px for the rest of the row | The home team wraps inside 7rem |
| N-09 | The answer to a search question in every design (Footy Record and Club Archive on a phone, and up to 1024px after the siren; Stats Desk above 760px) | The player, club or coach left while the figures scrolled. The site-wide audit had skipped these pages, because each load writes a search log row | The name stays at every width; on a phone it is in view before the table scrolls; Club Archive underlines it; "Players found" wraps. The audit now covers all 22 answers |

## Footy Record

| Finding | Severity | Where | Outcome |
|---|---|---|---|
| F-R3c-fr-02 | MED | /players/martin-leslie-9175 | FIXED G1 |
| F-R3c-fr-03 | MED | /draft/1986 | FIXED G1 |
| F-R3c-fr-04 | MED | /draft/1996 | FIXED G1 |
| F-R3c-fr-06 | MED | /honour-teams/afl-vfl-team-of-the-century | FIXED G1 |
| F-R3l-fr-01 | MED | /seasons | FIXED G2 |
| F-R3l-fr-09 | MED | /players | FIXED G2 |
| F-S7V-S02-1 | MED | /venues | FIXED G2 |
| F-S7V-S05-2b | MED | /venues/[slug], record board | FIXED G5 |
| F-R3c-fr-01 | LOW | /clubs/fitzroy | FIXED G1 |
| F-R3c-fr-05 | LOW | /awards/rising-star | FIXED G1 |
| F-R3v-fr-02 | LOW | /coaches/compare | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-fr-03 | LOW | /coaches/compare | FIXED G6 |
| F-R3v-fr-04 | LOW | /coaches/compare | FIXED G1 |
| F-R3v-fr-05 | LOW | /coaches/compare | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-x-04-fr | LOW | /hall-of-fame with a filter that finds nobody | TRACKED: ISSUE-403 |
| F-R3v-y-05 | LOW | /coaches | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-y-06 | LOW | /coaches, page footer | ACCEPTED: Cosmetic; all text is shown |
| F-R3l-fr-02 | LOW | /seasons/1964 | FIXED G2 |
| F-R3l-fr-03 | LOW | /clubs/fitzroy | FIXED G2 |
| F-R3l-fr-04 | LOW | /venues/melbourne-cricket-ground | FIXED G2 |
| F-R3l-fr-05 | LOW | /coaches/dan-minogue-20 | FIXED G2 |
| F-R3l-fr-06 | LOW | /players/martin-leslie-9175 | FIXED G2 |
| F-R3l-fr-07 | LOW | /players/martin-leslie-9175/matches | FIXED G2 |
| F-R3l-fr-08 | LOW | /players/jack-dyer-6244/matches | FIXED G2 |
| F-R3l-fr-10 | LOW | /matches/4866 | FIXED G2 |
| F-R3l-fr-11 | LOW | /venues/melbourne-cricket-ground/matches | FIXED G2 |
| F-R3l-fr-12 | LOW | /grid-solver | FIXED G2 |
| F-R3l-fr-13 | LOW | /search/qualifying-matches | FIXED G2 |
| F-S7V-S01-1 | LOW | /aflw/clubs | FIXED G1 |
| F-S7V-S01-2 | LOW | /aflw/venues | FIXED G1 |
| F-S7V-S02-2 | LOW | /matches/[id] | FIXED G6 |
| F-S7V-S03-2a | LOW | /clubs/compare, By decade table | FIXED G1 |
| F-S7V-S03-2b | LOW | /clubs/compare, Rivalry records table | FIXED G1 |
| F-S7V-S03-2c | LOW | /clubs/compare, Streaks table | FIXED G1 |
| F-S7V-S03-2d | LOW | /clubs/compare, By decade heading | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S03-3 | LOW | /brownlow/[year] | FIXED G1 |
| F-S7V-S03-4a | LOW | /clubs/[slug], Most games table | FIXED G1 |
| F-S7V-S03-4b | LOW | /clubs/[slug], Premiership players table | FIXED G1 |
| F-S7V-S03-4c | LOW | /clubs/[slug], Awards table | FIXED G1 |
| F-S7V-S03-4d | LOW | /clubs/[slug], Coaches table | FIXED G1 |
| F-S7V-S03-4e | LOW | /clubs/[slug], Club records table | FIXED G1 |
| F-S7V-S03-4f | LOW | /clubs/[slug], Record crowds table | FIXED G1 |
| F-S7V-S04-1 | LOW | /players/compare | FIXED G1 |
| F-S7V-S04-2 | LOW | /players/[slug] | FIXED G1 |
| F-S7V-S05-1 | LOW | /seasons/[year] | FIXED G1 |
| F-S7V-S05-2a | LOW | /venues/[slug], win-draw-loss table | FIXED G1 |
| F-S7V-S05-2c | LOW | /venues/[slug], player leaders | FIXED G6 |
| F-S7V-S05-2d | LOW | /venues/[slug]/matches | FIXED G1 |
| F-S7V-S05-3 | LOW | /records/first-kick-goal | FIXED G1 |
| F-S7V-S07-2 | LOW | /players/[slug]/matches | FIXED G1 |
| F-S7V-S07-3 | LOW | /grid-solver | TRACKED: ISSUE-403 |
| F-S7V-S07-4 | LOW | /matches/[id] | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S08-1a | LOW | /venues/[slug], Goals leaders | FIXED G6 |
| F-S7V-S08-1b | LOW | /venues/[slug], Marks leaders | FIXED G6 |
| F-S7V-S08-1c | LOW | /venues/[slug], Handballs leaders | FIXED G6 |
| F-S4v-fr-390-01 | LOW | aflw-players players-max/mid, PREM column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-fr-390-02 | LOW | aflw-home hero search, search placeholder | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-fr-360-v01-1 | LOW | aflw-season-* results-mid and max, pinned first cell | FIXED G3 |
| F-S4v-fr-76x-v12-1 | LOW | aflw-seasons-error dark and light, seasons-mid/max, pinned Season cell | ACCEPTED: Sub-pixel rounding of a row line under a pinned cell; nothing is hidden |
| F-S4v-fr-wide-v21-3 | LOW | aflw-clubs-error, aflw-clubs, aflw-clubs-filtered, PREM column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-fr-wide-v24-2 | LOW | header and page search placeholders, placeholder | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-fr-wide-v25-1 | LOW | aflw-players Gabrielle Biedenweg-Webster before shots, season-by-season and match log, trailing columns | FIXED G1 |
| ISSUE-397 | LOW | P2 to P4 pages with pinned columns | FIXED G3 |
| F-R3v-fr-07 | INFO | /draft/[year] | ACCEPTED: Cosmetic; all text is shown |

## Stats Desk

| Finding | Severity | Where | Outcome |
|---|---|---|---|
| F-R3c-sd-01 | MED | /seasons | FIXED G1 |
| F-R3c-sd-02 | MED | /seasons?from=1990 | FIXED G1 |
| F-R3c-sd-03 | MED | /seasons/1964 | FIXED G1 |
| F-R3c-sd-04 | MED | /clubs/fitzroy | FIXED G1 |
| F-R3c-sd-06 | MED | /venues/melbourne-cricket-ground | FIXED G1 |
| F-R3c-sd-07 | MED | /coaches/dan-minogue-20 | FIXED G1 |
| F-R3c-sd-08 | MED | /players/martin-leslie-9175 | FIXED G1 |
| F-R3c-sd-09 | MED | /players/martin-leslie-9175/matches | FIXED G1 |
| F-R3c-sd-10 | MED | /players/jack-dyer-6244/matches | FIXED G1 |
| F-R3c-sd-11 | MED | /draft/1986 | FIXED G1 |
| F-R3c-sd-12 | MED | /draft/1996 | FIXED G1 |
| F-R3c-sd-13 | MED | /records/most-goals | FIXED G1 |
| F-R3c-sd-14 | MED | /records/after-the-siren | FIXED G1 |
| F-R3c-sd-15 | MED | /records/coaches | FIXED G1 |
| F-R3c-sd-16 | MED | /records/family | FIXED G1 |
| F-R3c-sd-17 | MED | /records/father-son | FIXED G1 |
| F-R3c-sd-18 | MED | /records/first-kick-goal | FIXED G1 |
| F-R3c-sd-19 | MED | /awards/rising-star | FIXED G1 |
| F-R3c-sd-20 | MED | /awards/brownlow-medal | FIXED G1 |
| F-R3c-sd-21 | MED | /awards/rising-star/2013 | FIXED G1 |
| F-R3c-sd-22 | MED | /awards/brownlow-medal/2003 | FIXED G1 |
| F-R3c-sd-23 | MED | /brownlow | FIXED G1 |
| F-R3c-sd-24 | MED | /brownlow/2003 | FIXED G1 |
| F-R3c-sd-25 | MED | /hall-of-fame | FIXED G1 |
| F-R3c-sd-26 | MED | /honour-teams/afl-vfl-team-of-the-century | FIXED G1 |
| F-R3m-sd-01 | MED | /coaches/compare | FIXED G4 |
| F-R3c-sd-05 | LOW | /venues | FIXED G1 |
| F-R3v-sd-02 | LOW | /coaches/compare | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-sd-03 | LOW | /coaches/compare | FIXED G1 |
| F-R3v-sd-04 | LOW | /draft/[year] | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-sd-05 | LOW | /coaches/compare | FIXED G1 |
| F-R3v-x-04-sd | LOW | /hall-of-fame with a filter that finds nobody | TRACKED: ISSUE-403 |
| F-S7V-S09-1 | LOW | /aflw/venues | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S11-1 | LOW | /aflw/clubs/[code] | FIXED G1 |
| F-S7V-S11-2 | LOW | /clubs/compare | FIXED G1 |
| F-S7V-S12-1a | LOW | /records/after-the-siren, Most attempts | FIXED G6 |
| F-S7V-S12-1b | LOW | /records/after-the-siren, Most goals | FIXED G6 |
| F-S7V-S12-2 | LOW | /records/first-kick-goal | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S13-1 | LOW | /grid-solver | TRACKED: ISSUE-403 |
| F-S7-03-SD-a | LOW | /clubs/[slug], twelfth table | FIXED G3 |
| F-S7-03-SD-b | LOW | /players/[slug]/matches | FIXED G3 |
| S6X-01 | LOW | /aflw/players | FIXED G1 |
| F-S4v-e5-02 | LOW | /aflw/match-search | FIXED G1 |
| F-S4v-sd-360-01 | LOW | aflw-match-post-2021 dark and light, team-sheet heading | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-sd-360-02 | LOW | aflw-home main search, search field | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-sd-360-v03-2 | LOW | match-log, results, scoring-progression, season results mid/max, pinned first cell | FIXED G3 |
| F-S4v-sd-390-s014s033-v05-3 | LOW | aflw-players players-max (light, dark, filtered), PREM column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-sd-76x-v14-2 | LOW | aflw-ms-default 761 results-max; aflw-ms-results 760 results-max, results pinned date | FIXED G3 |
| F-S4v-sd-wide-v25-1 | LOW | aflw-club-mel and aflw-club-haw players-mid/max, Clubs column | FIXED G1 |
| F-S4v-sd-wide-v27-1 | LOW | aflw-season-2017, 2020, 2022 834 light, Season results Venue column | FIXED G1 |
| F-S4v-sd-wide-v28-1 | LOW | aflw-seasons 834 light and dark, seasons-error, seasons-2022, STATUS column | FIXED G1 |
| F-S4v-sd-wide-v28-2 | LOW | aflw-season-7 834 light; nav-open-rail dark, VENUE column | FIXED G1 |
| F-S4v-sd-wide-v29-3 | LOW | before__stats-desk aflw venues frames, venues table | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-gap01-sd-01 | LOW | sd aflw-seasons 760 light and dark, shell Compare tray | TRACKED: ISSUE-403 |
| F-S4v-sd-r1-v37-1 | LOW | /aflw/venues | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-sd-r1-v37-2 | LOW | /aflw/venues | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-sd-r1-v38-1 | LOW | /aflw/venues | ACCEPTED: Cosmetic; all text is shown |
| F-S4r-04 | LOW | /aflw/players | ACCEPTED: Cosmetic; all text is shown |

## Club Archive

| Finding | Severity | Where | Outcome |
|---|---|---|---|
| F-R3c-ca-01 | MED | /clubs/fitzroy | FIXED G1 |
| F-R3c-ca-02 | MED | /players/martin-leslie-9175 | FIXED G1 |
| F-R3c-ca-03 | MED | /players/martin-leslie-9175/matches | FIXED G1 |
| F-R3c-ca-04 | MED | /players/jack-dyer-6244/matches | FIXED G1 |
| F-R3c-ca-05 | MED | /draft/1986 | FIXED G1 |
| F-R3c-ca-06 | MED | /draft/1996 | FIXED G1 |
| F-R3v-ca-01 | MED | /venues/[slug] | FIXED G1 |
| F-R3v-x-01 | MED | /hall-of-fame | FIXED G1 |
| F-S7V-S19-2 | MED | /coaches/compare, Career | FIXED G4 |
| F-R3v-ca-03 | LOW | /venues/[slug] | FIXED G6 |
| F-R3v-ca-05 | LOW | / | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-ca-06 | LOW | /venues/[slug] | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-cah-01 | LOW | AFL pages, menu | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-x-03 | LOW | /venues/[slug] | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-x-04-ca | LOW | /hall-of-fame with a filter that finds nobody | TRACKED: ISSUE-403 |
| F-R3v-ca-04 | LOW | /hall-of-fame | FIXED G6 |
| F-R3v-w-01 | LOW | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-z-02 | LOW | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-z-03 | LOW | /hall-of-fame, light theme | FIXED G2 |
| F-R3v-y-01 | LOW | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-y-02 | LOW | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| F-R3v-y-03 | LOW | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S16-1 | LOW | /hall-of-fame, Legends table | ACCEPTED: Sub-pixel rounding of a row line under a pinned cell; nothing is hidden |
| F-S7V-S16-2a | LOW | /coaches | FIXED G1 |
| F-S7V-S16-2b | LOW | /records/father-son | FIXED G1 |
| F-S7V-S16-2c | LOW | /records/family | FIXED G1 |
| F-S7V-S16-2d | LOW | /matches/[id], quarter by quarter | FIXED G1 |
| F-S7V-S17-3 | LOW | /records/first-kick-goal | FIXED G1 |
| F-S7V-S17-4 | LOW | /venues/[slug]/matches | FIXED G1 |
| F-S7V-S18-1 | LOW | /clubs/[slug], season cards | FIXED G6 |
| F-S7V-S19-3 | LOW | /players/compare | FIXED G1 |
| F-S7V-S19-4a | LOW | /clubs/[slug], Premiership players | FIXED G1 |
| F-S7V-S19-4b | LOW | /clubs/[slug], Coaches | FIXED G1 |
| F-S7V-S19-4c | LOW | /clubs/[slug], Honours | FIXED G1 |
| F-S7V-S19-4d | LOW | /match-search | FIXED G1 |
| F-S7V-S19-4e | LOW | /coaches/[slug] | FIXED G1 |
| F-S7V-S20-2 | LOW | /records/after-the-siren | FIXED G1 |
| F-S7V-S20-3 | LOW | /records/family | FIXED G1 |
| F-S7V-S20-4a | LOW | /players | FIXED G1 |
| F-S7V-S20-4b | LOW | /records/coaches | FIXED G1 |
| F-S7V-S20-4c | LOW | /records/father-son | FIXED G1 |
| F-S7V-S20-4d | LOW | /records/[category] (most goals) | FIXED G1 |
| F-S7V-S20-4e | LOW | /venues/[slug], record board Match column | FIXED G1 |
| F-S7V-S20-4f | LOW | /search/qualifying-matches | FIXED G1 |
| F-S7V-S20-5 | LOW | /seasons | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S7V-S21-1 | LOW | /clubs/[slug], Players | ACCEPTED: Cosmetic; all text is shown |
| F-S7V-S22-1a | LOW | /coaches/compare, Biggest win and loss | FIXED G1 |
| F-S7V-S22-1b | LOW | /coaches/compare, Venue history | FIXED G1 |
| F-S7V-S23-1 | LOW | /venues/[slug], player leaders | FIXED G6 |
| F-S7-03-CA | LOW | /players/[slug]/matches | FIXED G3 |
| F-S4v-ca-360-01 | LOW | aflw-club-haw, aflw-club-mel(-empty), aflw-player-* rest, stat-tile grid | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-360-03 | LOW | aflw-ms-*, aflw-season-* results-max, results table pinned cell | FIXED G3 |
| F-S4v-ca-360-04 | LOW | aflw-match-* scoring-progression mid and max, pinned cell | FIXED G3 |
| F-S4v-ca-390-v06-3 | LOW | aflw-club-haw, aflw-club-mel* nav-open-tools, Tools drawer | ACCEPTED: Capture artefact, not a product fault |
| F-S4v-ca-390-v06-4 | LOW | aflw-match-2017-gf, negative-post-2021 scoring-progression, pinned cell | FIXED G3 |
| F-S4v-ca-390-v06-5 | LOW | aflw-club-* first stat tile, PREMIERSHIPS, stat tile | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-390-v07-1 | LOW | aflw-match-negative-post-2021 scoring-progression mid/max, pinned first cell | FIXED G3 |
| F-S4v-ca-390-v07-2 | LOW | aflw-ms-* results-mid, pinned date | FIXED G3 |
| F-S4v-ca-390-v07-3 | LOW | aflw-ms-error dark and light, validation message | FIXED G6 |
| F-S4v-ca-390-v08-3 | LOW | leaders-max and leaders-mid (players), pinned PLAYERS column | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-390-v08-4 | LOW | results-max and results-mid tiles, pinned cell | FIXED G3 |
| F-S4v-ca-390-v09-1 | LOW | aflw-seasons light and dark, seasons-mid, Premier cell, 2026 | TRACKED: ISSUE-403 |
| F-S4v-ca-390-v09-2 | LOW | aflw-venues light venues-max, Seasons column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-ca-76x-v16-1 | LOW | aflw-clubs, clubs-filtered, clubs-error max and mid, PREM column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-ca-76x-v16-2 | LOW | aflw-club-haw, aflw-club-mel, club-mel-empty, Premierships stat tile | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-76x-v17-1 | LOW | aflw-ms-default, ms-error, ms-grand-finals results-max, pinned Date | FIXED G3 |
| F-S4v-ca-76x-v18-1 | LOW | aflw-player-* light and dark, stat tiles | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-76x-v18-2 | LOW | aflw-players-error 760 dark, validation message | FIXED G6 |
| F-S4v-ca-76x-v19-1 | LOW | aflw-season-2026 leaders-max; aflw-players 761 max and mid, pinned first-column edge | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-wide-v31-2 | LOW | aflw-player-* 834 match-log-mid and max, pinned first cell | ACCEPTED: A match date is unique in one player's log, so it names the row |
| F-S4v-ca-wide-v31-cited | LOW | aflw-players 834 and 1440, PREM / finals column | ACCEPTED: The same display as Classic; missing and zero are not changed |
| F-S4v-ca-wide-v32-3 | LOW | seasons, cookies, results mid and max, pinned first cell | ACCEPTED: Cosmetic; all text is shown |
| F-S4v-ca-wide-v32-4 | LOW | aflw-seasons table, unscrolled, STATUS and VENUE columns | FIXED G1 |
| F-S4v-ca-wide-v34-1 | LOW | ph-ca before aflw_players, CLUBS cell | FIXED G1 |
| F-S4v-gap01-ca-01 | LOW | ca aflw-clubs versus ca aflw-club-mel, breadcrumb | ACCEPTED: Cosmetic; all text is shown |
| F-S4r-02 | LOW | /privacy | FIXED G1 |
| ISSUE-394-a | LOW | P3 and P4 pages with pinned columns | FIXED G3 |
| ISSUE-394-b | LOW | /matches/16726 (St Kilda squad) | FIXED G3 |
| F-R3l-ca-01 | LOW | /coaches | FIXED G2 |
| F-R3v-ca-07 | INFO | /hall-of-fame | ACCEPTED: Cosmetic; all text is shown |
| S6X-05 | INFO | /aflw | ACCEPTED: Cosmetic; all text is shown |

## Every design

| Finding | Severity | Where | Outcome |
|---|---|---|---|
| ISSUE-398-limit-a | LOW | error page of an /aflw route | TRACKED: ISSUE-401 |
| ISSUE-398-limit-b | LOW | /aflw/<address that does not exist> | ACCEPTED: Declared limit: the one page that an unknown /aflw address shows, only with JavaScript off |
| F-HE-01 | LOW | not reader-visible (admin health page) | ACCEPTED: Rows retained by owner decision (17 Dec) |
| ISSUE-395 | LOW | every page, footer | TRACKED: ISSUE-395 |
| ISSUE-399 | LOW | error boundary | TRACKED: ISSUE-399 |
| ISSUE-400 | LOW | /aflw/matches/[key] | TRACKED: ISSUE-400 |
| ISSUE-401-a | LOW | 404 pages of a missing record | TRACKED: ISSUE-401 |
| ISSUE-401-b | LOW | error boundary | TRACKED: ISSUE-401 |
| ISSUE-402 | LOW | AFLW search: /search with scope=aflw, the AFLW search boxes, the design header on AFLW pages | FIXED: PR #73 |
| F-R3v-x-05 | INFO | /hall-of-fame | TRACKED: ISSUE-404 (data question) |
| F-R3v-w-03 | INFO | /hall-of-fame | TRACKED: ISSUE-404 (data question) |
| F-R3v-w-05 | INFO | /hall-of-fame | TRACKED: ISSUE-404 (data question) |
| F-R3v-z-04 | INFO | /hall-of-fame | TRACKED: ISSUE-404 (data question) |
| F-R3v-y-04 | INFO | /coaches | TRACKED: ISSUE-404 (data question) |
| F-R3v-y-07 | INFO | /coaches | TRACKED: ISSUE-404 (data question) |
| S6X-02 | INFO | /aflw | TRACKED: ISSUE-403 |
| DECL-01 | INFO | every page (the shared layout script file) | ACCEPTED: Declared Classic difference, accepted by the owner (decision 5) |
