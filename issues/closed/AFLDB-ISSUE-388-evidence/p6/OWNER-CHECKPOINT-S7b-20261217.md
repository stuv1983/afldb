<!-- DOC: ISSUE-388 P6 second owner checkpoint after the approved remediation -->
<!-- UPDATED: 2026-12-17 -->
# ISSUE-388 P6: second owner checkpoint (S7b), 17 December 2026

Prepared by orchestrator 9 from your decisions of 17 December (`OWNER-DECISIONS-20261217.md`).
All ten approved items are fixed. ISSUE-398 is resolved. DEV runs the new code with Classic as the live design.
Nothing was switched to ready or live. `/beta` is Classic. Production was not touched.
The work found more faults of the kind that you approved here. They are old, not caused by this change. They are outside your approval, so they were not changed. See section 1.2 and decision 1.

Paths in the evidence columns start at `issues/open/AFLDB-ISSUE-388-evidence/p6/` unless they name another file.

## 1. Results

### 1.1 The ten approved items

"Free space" is the space left beside the search prompt. It must be at least 4 px. A negative number means that the prompt was cut. Light and dark give the same numbers. Evidence: `results/r3-remed-{fr,sd,ca}.txt` (after), `results/r3-remed-base-{fr,sd,ca}.txt` (before).

| Item | Design | Page | Before | After | Result |
|---|---|---|---|---|---|
| F-S7-01 | Footy Record | `/draft/[year]` | Free space at 360, 390, 760, 761, 834, 1440: 37, 67, -40, -40, -17, 2 px | 52, 82, 207, 207, 253, 291 px | Fixed |
| F-S7-01 | Stats Desk | `/draft/[year]` | 49, 79, -24, -29, -5, 23 px | 63, 93, 227, 217, 265, 320 px | Fixed |
| F-S7-01 | Club Archive | `/draft/[year]` | 10, 40, -68, -68, -45, -26 px | 25, 55, 179, 180, 225, 264 px | Fixed |
| F-S7V-S03-1 | Footy Record | `/coaches/compare`, Career | At 360: 4 of 12 values per coach past the edge, by 69 px. At 390: 3 of 12 | 0 of 12 at every width. The table fits its window | Fixed |
| F-S7V-S07-1 | Footy Record | `/coaches` | 0 of 386 coach names underlined | 386 of 386 underlined; contrast 15 to 1 | Fixed |
| F-S7V-S17-1 | Club Archive | `/venues/[slug]`, record board | At 360 the value "216 — Hawthorn" was cut by 29 px | Every value is whole at 360 and 390; a fade shows that more columns exist | Fixed |
| F-S7V-S19-1 | Club Archive | `/hall-of-fame`, All inductees | At 360 and 390, Category was past the edge and the REMOVED badge was cut | Status, badge and Category are whole; the name stays in place; a fade shows that more columns exist | Fixed |
| F-S7V-S20-1 | Club Archive | `/venues` | At 360 and 390, Matches was cut by 56 and 26 px | All three columns fit | Fixed |
| F-S7-02 | Footy Record | `/` at 360 | Free space -8 px | 8 px | Fixed |
| F-S7-02 | Stats Desk | `/` at 360 | Free space -21 px | 22 px | Fixed |

The draft page was also measured at 559, 560 and 561 px, where its layout changes. All three designs pass (`results/r3-breakpoint-*`).

By-product fix: the Matches column on Club Archive `/venues` at 360 px (F-S7V-S17-2) now fits too.

### 1.2 New findings outside your approval

They exist in the code that was on DEV before this change. The independent reviewer ruled that your approval does not cover them, that each one must come back to you, and that they do not stop this merge. He graded most of them MED. They stand against readiness.

| Group | Footy Record | Stats Desk | Club Archive | Proposed fix |
|---|---|---|---|---|
| Tables that scroll sideways without a sign that more columns exist (Classic shows a fade on every one) | 4 MED, 2 LOW | 25 MED, 1 LOW | 8 MED | One CSS rule per design: the fade that Club Archive now uses on All inductees |
| Career values on `/coaches/compare` past the edge | fixed here | 1 MED | 1 MED | The rule that you approved for Footy Record |
| Links that look like plain text | 3 MED, 11 LOW | none | none | One CSS rule, as on `/coaches` |
| Record board value past the edge | 1 MED | none | fixed here | The rule that you approved for Club Archive |

Each case has its own row in section 4. In addition, tables with a pinned first column but no fade were not counted as faults: the pinned column is the accepted design cue (routes: Footy Record 47, Stats Desk 23, Club Archive 42). The fade rule would cover them too.

## 2. ISSUE-398: header search on AFLW pages

| Point | Result |
|---|---|
| What was there | Classic `/aflw` already sends `scope=aflw`. That search returns AFLW players and clubs only: no AFL rows and no written answer. It was reused as it is |
| What changed | On `/aflw` and every page under it, the header search of each design sends `scope=aflw` and its label names AFLW players and clubs. On an AFLW result page it stays AFLW |
| Files | The three design headers and one new file, `src/components/site-design/header-search-scope.tsx`. No change in search, parser, database or any page |
| AFL pages | The search form is unchanged |
| Checked per design | 288 header frames and all search flows: 0 failing. The flows: submit from every kind of AFLW page, a second search, no result, a name that exists in both competitions, AFL pages, moving between AFL and AFLW pages, without JavaScript |
| Suggestions | The design headers have none. The two AFLW search boxes on the pages suggest AFLW names only |
| Fault found and fixed on the way | F-R2-01 (MED): on long AFLW result pages, readers without JavaScript got the AFL search. Fixed; all builds and checks were made again |
| Two limits | Rows ISSUE-398-limit-a and -b in 4.4. In both, the label names the search that runs, so no AFL result is shown as AFLW |
| State | Resolved. The exact merged code was checked in each design on private builds. DEV serves Classic, so a design header has not been seen on DEV itself; that check belongs to a live switch |

## 3. State, tests and frames

| Item | Value |
|---|---|
| Code head | `1c01a541` |
| Merge | PR #72, one guarded merge: `origin/main` = `b5974982589ebeef5e72e52f26d0fd4ddff2c1e7` |
| DEV release | `b5974982589e-bHhy41Bshk_qeWvnxDhz3`, live since 17 December 04:58Z (15:58 in Melbourne) |
| Live design on DEV | Classic, on all four workers |
| Backup | Made before the deploy and verified by a test restore. Copy: `/home/arm/backups/afldb-i388-p6-dev-20261217T042928Z/`, 11 files, hashes equal |
| Rollback | Ready. The previous release `220a585910d1-rUAFDM_qa3-SONpt-XGhN` is in place and passes its check. No rollback was run |
| Four workers | All four run the new release and serve Classic (checked with two player pages that nobody had opened) |
| Application health | Good on all four workers. 70 health rows before and after; no new one |
| Search rows of this run | 681 deleted in one verified transaction; 0 left; the other 2,294 rows unchanged |
| Site-design tests | 441 of 441 |
| All tests without a database | 14,037 passed, 92 failed, 1 error. The failing files are the known ones that need a database or local data |
| Typecheck; lint gate | Clean; 338 known errors in 43 files, no new one |
| Page sweep | 588 loads in each of 4 builds: 26 results went from fail to pass, none from pass to fail |
| P6 pages | 14 of 14 and 2 of 2 in each design |
| P5 suite | Footy Record 37 of 37, Stats Desk 38 of 38, Club Archive 35 of 37 (the two are ISSUE-394) |
| Classic | Pages, styles and fonts equal to before. One declared difference: row DECL-01 in 4.4 |
| Frames | 10,749: current 1,243; retained 8,203 (4,947 whole, 3,256 page body); superseded 1,303; missing 0 |
| Frames viewed | Every new frame, by the orchestrator or a viewer (`results/r3-frame-views.md`) |
| Reviews | Closure: FLAG, both MED points answered. End-gate review: PASS-WITH-MED, no code change required |

Full list of checks: `results/r3-summary.md`.

## 4. Readiness packets

Rules for these lists. Every remaining exception has its own row. Nothing is accepted by default. "Recommended" is advice, not a decision. Severity comes from the viewers and the independent reviewer; four rows were raised from LOW to MED and none was lowered to pass.
"Widths" are in pixels. In the rows from the P6 frame review, `aflw-ms` is `/aflw/match-search`, `aflw-club-*` is `/aflw/clubs/[code]`, `aflw-match-*` is `/aflw/matches/[key]`, `aflw-player-*` is `/aflw/players/[slug]`, `aflw-season-*` is `/aflw/seasons/[key]`, `aflw-home` is `/aflw`. "Not compared" means that Classic was not checked for that row.

| Design | MED | LOW | INFO | Rows |
|---|---|---|---|---|
| Footy Record | 8 | 55 | 1 | 64 |
| Stats Desk | 26 | 32 | 0 | 58 |
| Club Archive | 9 | 70 | 2 | 81 |
| Common to all three | 0 | 9 | 8 | 17 |

### 4.1 Footy Record

| Item | Value |
|---|---|
| Ready now | No (`SITE_DESIGN_READINESS['footy-record']` is `false`, `src/lib/site-design-names.ts:37`) |
| Route coverage | 50 of 50 routes |
| P6 acceptance at `1c01a541` | Counted pass 14 of 14, consent 2 of 2, prompts pass, P5 suite 37 of 37, four workers serve the design, header search 0 failing |
| Approved items | F-S7-01, F-S7-02, F-S7V-S03-1, F-S7V-S07-1: fixed |
| Exceptions | **MED 8, LOW 55, INFO 1**, and the 17 common rows in 4.4 |
| Result against the readiness rule | **NOT PASS WITHOUT EXCEPTIONS** |
| Recommendation | Approve one more small fix run for the MED rows, then decide on readiness |

| ID | Severity | Route | Widths | What a reader sees | Classic has it too | Evidence | Recommended |
|---|---|---|---|---|---|---|---|
| F-R3c-fr-02 | MED | /players/martin-leslie-9175 | 360, 390, 760, 834 | "Draft and recruitment": up to 501 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-fr-03 | MED | /draft/1986 | 360, 390, 760, 834 | "1986 draft selections": up to 895 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-fr-04 | MED | /draft/1996 | 360, 390, 760, 834 | "1996 draft selections": up to 1052 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-fr-06 | MED | /honour-teams/afl-vfl-team-of-the-century | 360, 390 | "AFL/VFL Team of the Century: selections": up to 246 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3l-fr-01 | MED | /seasons | all | Links that look like plain bold text: the season years. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix before readiness (same one-line rule as /coaches) |
| F-R3l-fr-09 | MED | /players | all | Links that look like plain bold text: the player names. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix before readiness (same one-line rule as /coaches) |
| F-S7V-S02-1 | MED | /venues | all | Venue names are links but look like plain bold text | no | results/s7-view-S02.md; results/r3-row-links-fr.txt | Fix before readiness (same one-line rule as /coaches) |
| F-S7V-S05-2b | MED | /venues/[slug], record board | 390 | The Figure value is cut until scrolled (the Club Archive twin was fixed as F-S7V-S17-1) | yes | results/s7-view-S05.md | Fix before readiness (the rule used for Club Archive) |
| F-R3c-fr-01 | LOW | /clubs/fitzroy | 360 | "National honours": up to 5 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Accept, or fix with the same scroll-fade rule |
| F-R3c-fr-05 | LOW | /awards/rising-star | 360 | "Nominations by season": up to 5 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-fr.json | Accept, or fix with the same scroll-fade rule |
| F-R3v-fr-02 | LOW | /coaches/compare | 360-761 | The Record value in the Career card wraps over two lines ("406W - 305L" / "7D"); all of it is shown | not compared | results/r3-view-133.md | Accept, or fix later |
| F-R3v-fr-03 | LOW | /coaches/compare | 760-761 | The first coach menu hides the last digit of the years behind its arrow | not compared | results/r3-view-133.md | Accept, or fix later |
| F-R3v-fr-04 | LOW | /coaches/compare | 360-834, dark | The fade that shows a table scrolls is very faint in dark mode | not compared | results/r3-view-133.md | Accept, or fix later |
| F-R3v-fr-05 | LOW | /coaches/compare | 760-1440 | Two section headings touch the border of the block above | not compared | results/r3-view-133.md | Accept, or fix later |
| F-R3v-x-04-fr | LOW | /hall-of-fame with a filter that finds nobody | all | Both tables show only their headings; no message says that nobody matches | yes, the same | results/r3-view-138.md; p4 to p6 hall-of-fame-empty frames | Accept, or fix later |
| F-R3v-y-05 | LOW | /coaches | 360-1440 | The note below the table explains an n/r mark that no cell on the page uses; the mark is faint in dark mode | no | results/r3-view-143.md | Accept, or fix later |
| F-R3v-y-06 | LOW | /coaches, page footer | 360 | Two short texts leave one character alone on the last line | not compared | results/r3-view-143.md | Accept, or fix later |
| F-R3l-fr-02 | LOW | /seasons/1964 | all | Links that look like plain bold text: the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-03 | LOW | /clubs/fitzroy | all | Links that look like plain bold text: player, coach and season names in the club tables. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-04 | LOW | /venues/melbourne-cricket-ground | all | Links that look like plain bold text: the club names and the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-05 | LOW | /coaches/dan-minogue-20 | all | Links that look like plain bold text: the club and venue names. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-06 | LOW | /players/martin-leslie-9175 | all | Links that look like plain bold text: the season years and the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-07 | LOW | /players/martin-leslie-9175/matches | all | Links that look like plain bold text: the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-08 | LOW | /players/jack-dyer-6244/matches | all | Links that look like plain bold text: the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-10 | LOW | /matches/4866 | all | Links that look like plain bold text: the club and player names. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-11 | LOW | /venues/melbourne-cricket-ground/matches | all | Links that look like plain bold text: the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-12 | LOW | /grid-solver | all | Links that look like plain bold text: the player names in the answer tables. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-R3l-fr-13 | LOW | /search/qualifying-matches | all | Links that look like plain bold text: the match dates. They work; only the pointer or keyboard focus shows that they are links | no (Classic colours its links) | results/r3-row-links-fr.txt | Fix later (same one-line rule as /coaches) |
| F-S7V-S01-1 | LOW | /aflw/clubs | 360 | An extra Span column pushes Seasons and Played past the edge; the reader scrolls the table | no | results/s7-view-S01.md | Accept, or fix later (P6 page) |
| F-S7V-S01-2 | LOW | /aflw/venues | 360 | The Seasons range is cut at the table edge until scrolled | yes | results/s7-view-S01.md | Accept |
| F-S7V-S02-2 | LOW | /matches/[id] | 360 | The last breadcrumb is cut at the right edge without an ellipsis | yes | results/s7-view-S02.md | Accept |
| F-S7V-S03-2a | LOW | /clubs/compare, By decade table | 390 | The second club's wins column is off screen until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-2b | LOW | /clubs/compare, Rivalry records table | 390 | The Measure column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-2c | LOW | /clubs/compare, Streaks table | 390 | The Matches and Last columns are cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-2d | LOW | /clubs/compare, By decade heading | 390 | The heading sits tight against the table above it | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-3 | LOW | /brownlow/[year] | 390 | The Status column, which Classic does not show here, is cut until scrolled | no | results/s7-view-S03.md | Accept |
| F-S7V-S03-4a | LOW | /clubs/[slug], Most games table | 390 | The Goals column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-4b | LOW | /clubs/[slug], Premiership players table | 390 | The Finals column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-4c | LOW | /clubs/[slug], Awards table | 390 | The Votes column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-4d | LOW | /clubs/[slug], Coaches table | 390 | The win and loss columns are cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-4e | LOW | /clubs/[slug], Club records table | 390 | The Opponent column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S03-4f | LOW | /clubs/[slug], Record crowds table | 390 | The Score column is cut until scrolled | yes | results/s7-view-S03.md | Accept |
| F-S7V-S04-1 | LOW | /players/compare | 390 | The second player's column is mostly off screen until scrolled | yes | results/s7-view-S04.md | Accept, or fix later |
| F-S7V-S04-2 | LOW | /players/[slug] | 390 | The Scoring group header is cut until scrolled | yes | results/s7-view-S04.md | Accept |
| F-S7V-S05-1 | LOW | /seasons/[year] | 390 | The Away team is cut in round tables until scrolled | unknown (Classic collapses these tables) | results/s7-view-S05.md | Fix later |
| F-S7V-S05-2a | LOW | /venues/[slug], win-draw-loss table | 390 | The last columns are cut until scrolled | yes | results/s7-view-S05.md | Accept |
| F-S7V-S05-2c | LOW | /venues/[slug], player leaders | 390 | The recorded-games column is cut until scrolled | yes | results/s7-view-S05.md | Accept |
| F-S7V-S05-2d | LOW | /venues/[slug]/matches | 390 | The Score column is cut until scrolled | yes | results/s7-view-S05.md | Accept |
| F-S7V-S05-3 | LOW | /records/first-kick-goal | 390 | The By club table's third column is cut until scrolled | yes | results/s7-view-S05.md | Accept |
| F-S7V-S07-2 | LOW | /players/[slug]/matches | 1440 | The last statistics columns sit behind a table scroll on desktop | no | results/s7-view-S07.md | Accept, or fix later |
| F-S7V-S07-3 | LOW | /grid-solver | 1440 | Two field labels touch their number inputs | no | results/s7-view-S07.md | Fix later (super-admin tool on DEV) |
| F-S7V-S07-4 | LOW | /matches/[id] | 1440 | The rule under the second fact row stops half way across | no | results/s7-view-S07.md | Fix later |
| F-S7V-S08-1a | LOW | /venues/[slug], Goals leaders | 1440 | The recorded-games column is cut at the card edge; the card scrolls | yes | results/s7-view-S08.md | Accept |
| F-S7V-S08-1b | LOW | /venues/[slug], Marks leaders | 1440 | The recorded-games column is cut at the card edge; the card scrolls | yes | results/s7-view-S08.md | Accept |
| F-S7V-S08-1c | LOW | /venues/[slug], Handballs leaders | 1440 | The recorded-games column is cut at the card edge; the card scrolls | yes | results/s7-view-S08.md | Accept |
| F-S4v-fr-390-01 | LOW | aflw-players players-max/mid, PREM column | 390 | Zero premierships print as a dash, which can read as not recorded | yes | results/s4v-fr-390.md | Accept (the same as Classic) |
| F-S4v-fr-390-02 | LOW | aflw-home hero search, search placeholder | 390 | The page search prompt is smaller and paler than the header prompt; it stays readable | not compared | results/s4v-fr-390.md | Accept |
| F-S4v-fr-360-v01-1 | LOW | aflw-season-* results-mid and max, pinned first cell | 360 | While scrolled, result rows are named by date only | unknown | results/s4v-v01.md | Accept, or fix later |
| F-S4v-fr-76x-v12-1 | LOW | aflw-seasons-error dark and light, seasons-mid/max, pinned Season cell | 760, 761 | Row rules are missing or doubled in the pinned season cell | unknown | results/s4v-v12.md | Fix later |
| F-S4v-fr-wide-v21-3 | LOW | aflw-clubs-error, aflw-clubs, aflw-clubs-filtered, PREM column | 834, 1440 | Zero premierships print as a dash, which can read as not recorded | yes | results/s4v-v21.md | Accept (the same as Classic) |
| F-S4v-fr-wide-v24-2 | LOW | header and page search placeholders, placeholder | 360 to 1440, dark | The search prompt is paler on the dark field; it is readable | unknown | results/s4v-v24.md | Accept |
| F-S4v-fr-wide-v25-1 | LOW | aflw-players Gabrielle Biedenweg-Webster before shots, season-by-season and match log, trailing columns | 834 (and 390) | The last match-log columns are cut with no sign that the table scrolls | unknown | results/s4v-v25.md | Fix later (a scroll cue) |
| ISSUE-397 | LOW | P2 to P4 pages with pinned columns | below 900 | The edge of the pinned column may be faint (read from the source, never confirmed on screen) | no (Classic has no pinned column) | issues.md ISSUE-397 | Keep tracked (outside P6) |
| F-R3v-fr-07 | INFO | /draft/[year] | 760-834 | The filter boxes leave an empty place in the last row; nothing is cut | not compared | results/r3-view-133.md | Accept |

### 4.2 Stats Desk

| Item | Value |
|---|---|
| Ready now | No (`SITE_DESIGN_READINESS['stats-desk']` is `false`, `src/lib/site-design-names.ts:38`) |
| Route coverage | 50 of 50 routes |
| P6 acceptance at `1c01a541` | Counted pass 14 of 14, consent 2 of 2, prompts pass, P5 suite 38 of 38, four workers serve the design, header search 0 failing |
| Approved items | F-S7-01, F-S7-02: fixed |
| Exceptions | **MED 26, LOW 32, INFO 0**, and the 17 common rows in 4.4 |
| Result against the readiness rule | **NOT PASS WITHOUT EXCEPTIONS** |
| Recommendation | Approve one more small fix run for the MED rows (one shared CSS rule closes 25 of the 26), then decide on readiness |

| ID | Severity | Route | Widths | What a reader sees | Classic has it too | Evidence | Recommended |
|---|---|---|---|---|---|---|---|
| F-R3c-sd-01 | MED | /seasons | 360, 390 | "Seasons": up to 163 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-02 | MED | /seasons?from=1990 | 360, 390 | "Seasons": up to 163 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-03 | MED | /seasons/1964 | 360, 390 | 31 tables, for example "Round 1 matches": up to 381 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-04 | MED | /clubs/fitzroy | 360, 390, 760 | 9 tables, for example "Fitzroy premierships": up to 578 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-06 | MED | /venues/melbourne-cricket-ground | 360, 390 | 4 tables, for example "First and most recent recorded match at Melbourne Cricket Ground": up to 335 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-07 | MED | /coaches/dan-minogue-20 | 360, 390 | "Club-by-club coaching record", "Venue history": up to 397 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-08 | MED | /players/martin-leslie-9175 | 360, 390, 760, 834 | "Draft and recruitment", "Most recent matches": up to 511 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-09 | MED | /players/martin-leslie-9175/matches | 360, 390, 760, 834, 1440 | "Match log": up to 682 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-10 | MED | /players/jack-dyer-6244/matches | 360, 390, 760, 834, 1440 | "Match log": up to 657 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-11 | MED | /draft/1986 | 360, 390, 760 | "1986 draft selections": up to 693 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-12 | MED | /draft/1996 | 360, 390, 760 | "1996 draft selections": up to 835 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-13 | MED | /records/most-goals | 360, 390, 760 | "Most Goals: career leaders": up to 449 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-14 | MED | /records/after-the-siren | 360, 390 | "Most after-the-siren attempts", "Most after-the-siren goals": up to 238 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-15 | MED | /records/coaches | 360, 390 | "Most games coached", "Best win percentage": up to 319 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-16 | MED | /records/family | 360, 390 | "Family leaderboard": up to 130 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-17 | MED | /records/father-son | 360, 390 | "Father–son selections": up to 311 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-18 | MED | /records/first-kick-goal | 360, 390, 760 | "Every recognised player", "First-kick goals by club": up to 760 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-19 | MED | /awards/rising-star | 360, 390 | "Nominations by club", "Every winner": up to 72 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-20 | MED | /awards/brownlow-medal | 360, 390 | "Career Brownlow vote leaders", "Brownlow winners by season", "Players with more than one Brownlow Medal": up to 104 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-21 | MED | /awards/rising-star/2013 | 360, 390, 760 | "Round-by-round nominations": up to 577 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-22 | MED | /awards/brownlow-medal/2003 | 360, 390 | "Full vote count": up to 110 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-23 | MED | /brownlow | 360, 390 | "Career Brownlow vote leaders", "Brownlow winners by season", "Players with more than one Brownlow Medal": up to 104 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-24 | MED | /brownlow/2003 | 360, 390 | "Full vote count": up to 110 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-25 | MED | /hall-of-fame | 360, 390, 760 | "Legends", "All inductees": up to 849 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-sd-26 | MED | /honour-teams/afl-vfl-team-of-the-century | 360, 390 | "Selections": up to 220 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3m-sd-01 | MED | /coaches/compare | 360-834 | The Career card is 428 px wide in a 328-386 px window: one value per row is past the edge until the reader scrolls (the same fault that you approved for Footy Record) | yes (Classic cuts the same values) | results/r3-remed-sd.txt | Fix before readiness (the rule approved for Footy Record) |
| F-R3c-sd-05 | LOW | /venues | 360 | "Venues": up to 31 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-sd.json | Accept, or fix with the same scroll-fade rule |
| F-R3v-sd-02 | LOW | /coaches/compare | all | Large empty gaps between the sections at the top | not compared | results/r3-view-135.md | Accept, or fix later |
| F-R3v-sd-03 | LOW | /coaches/compare | 360-390 | Head-to-head, biggest win and venue tables are cut at the edge; a fade shows that they scroll | not compared | results/r3-view-135.md | Accept, or fix later |
| F-R3v-sd-04 | LOW | /draft/[year] | 761-1440 | The "no selections" message touches the filter box above it | not compared | results/r3-view-135.md | Accept, or fix later |
| F-R3v-sd-05 | LOW | /coaches/compare | 834-1440 | The Coaches column of the biggest win table is cut; a faint fade shows that it scrolls | not compared | results/r3-view-135.md | Accept, or fix later |
| F-R3v-x-04-sd | LOW | /hall-of-fame with a filter that finds nobody | all | Both tables show only their headings; no message says that nobody matches | yes, the same | results/r3-view-138.md; p4 to p6 hall-of-fame-empty frames | Accept, or fix later |
| F-S7V-S09-1 | LOW | /aflw/venues | 360 | The Seasons text wraps over two or three lines | yes | results/s7-view-S09.md | Accept |
| F-S7V-S11-1 | LOW | /aflw/clubs/[code] | 390 | The players table's Clubs text is cut until scrolled | yes | results/s7-view-S11.md | Accept |
| F-S7V-S11-2 | LOW | /clubs/compare | 390 | The Rivalry records value is cut until scrolled | yes | results/s7-view-S11.md | Accept |
| F-S7V-S12-1a | LOW | /records/after-the-siren, Most attempts | 390 | Only Player and Attempts show first; the Goals column needs a scroll | no | results/s7-view-S12.md | Accept, or fix later |
| F-S7V-S12-1b | LOW | /records/after-the-siren, Most goals | 390 | Only Player and Goals show first; Attempts and To win need a scroll | no | results/s7-view-S12.md | Accept, or fix later |
| F-S7V-S12-2 | LOW | /records/first-kick-goal | 390 | The By club heading wraps onto two lines beside its hint | no | results/s7-view-S12.md | Accept |
| F-S7V-S13-1 | LOW | /grid-solver | 1440 | Two field labels touch their number inputs | no | results/s7-view-S13.md | Fix later (super-admin tool on DEV) |
| F-S7-03-SD-a | LOW | /clubs/[slug], twelfth table | 1440 | The pinned name scrolls out of the region at the middle and the end | Classic has no pin | results/s7-sweep-summary.md | Fix later |
| F-S7-03-SD-b | LOW | /players/[slug]/matches | 1440 | The pinned # cell scrolls out of the region at the end | Classic has no pin | results/s7-sweep-summary.md | Accept |
| S6X-01 | LOW | /aflw/players | 1440 | Tackles and Prem are off screen with no sign that the table scrolls | no | results/s6x-sd1440-regions.md | Fix later (a scroll cue) |
| F-S4v-e5-02 | LOW | /aflw/match-search | 1440 | The Venue name is cut at the table edge until scrolled | no | results/s4v-e5-classic-compare.md | Fix later (a scroll cue) |
| F-S4v-sd-360-01 | LOW | aflw-match-post-2021 dark and light, team-sheet heading | 360 | The team-sheet heading and its count wrap onto two lines | unknown | results/s4v-sd-360.md | Accept |
| F-S4v-sd-360-02 | LOW | aflw-home main search, search field | 360 | The search field is a little wider than the text column; the prompt is 12 px | unknown | results/s4v-sd-360.md | Accept |
| F-S4v-sd-360-v03-2 | LOW | match-log, results, scoring-progression, season results mid/max, pinned first cell | 360 | While scrolled, rows are named by date or quarter only; rows of one date look alike | unknown | results/s4v-v03.md | Accept, or fix later |
| F-S4v-sd-390-s014s033-v05-3 | LOW | aflw-players players-max (light, dark, filtered), PREM column | 390 | Zero premierships print as a dash, which can read as not recorded | yes | results/s4v-v05.md | Accept (the same as Classic) |
| F-S4v-sd-76x-v14-2 | LOW | aflw-ms-default 761 results-max; aflw-ms-results 760 results-max, results pinned date | 760, 761 | At the end of the scroll only the date names the row | unknown | results/s4v-v14.md | Accept, or fix later |
| F-S4v-sd-wide-v25-1 | LOW | aflw-club-mel and aflw-club-haw players-mid/max, Clubs column | 834 | The Clubs column is cut until scrolled by a few pixels | unknown | results/s4v-v25.md | Accept |
| F-S4v-sd-wide-v27-1 | LOW | aflw-season-2017, 2020, 2022 834 light, Season results Venue column | 834 | The Venue column is cut until scrolled | no (SD better than Classic) | results/s4v-v27.md | Accept |
| F-S4v-sd-wide-v28-1 | LOW | aflw-seasons 834 light and dark, seasons-error, seasons-2022, STATUS column | 834 | The Status column is cut until scrolled | unknown | results/s4v-v28.md | Accept, or fix later |
| F-S4v-sd-wide-v28-2 | LOW | aflw-season-7 834 light; nav-open-rail dark, VENUE column | 834 | The Venue column is cut until scrolled | unknown | results/s4v-v28.md | Accept |
| F-S4v-sd-wide-v29-3 | LOW | before__stats-desk aflw venues frames, venues table | 1440, 834 | A wide gap lies between a venue and its counts, with no row rule to follow | unknown | results/s4v-v29.md | Fix later |
| F-S4v-gap01-sd-01 | LOW | sd aflw-seasons 760 light and dark, shell Compare tray | 760 | The men's Compare tray also shows on AFLW pages, where nothing can be added to it | no (Classic has no tray) | results/s4v-gap01-first-paint.md | Fix later |
| F-S4v-sd-r1-v37-1 | LOW | /aflw/venues | 360 | A Seasons label can break inside "2022 (Season 6)"; it stays readable | unknown | results/s4v-r1-v3*.md | Accept |
| F-S4v-sd-r1-v37-2 | LOW | /aflw/venues | 360 | When scrolled fully right, the first letter touches the pinned column edge | no (Classic has no pinned column) | results/s4v-r1-v3*.md | Accept |
| F-S4v-sd-r1-v38-1 | LOW | /aflw/venues | 390 | The same season label break as above, at 390 | unknown | results/s4v-r1-v3*.md | Accept |
| F-S4r-04 | LOW | /aflw/players | 761 | The pinned name column leaves a 552 px window for the other columns; the longest real name fits | no (Classic has no pinned column) | AFLDB-ISSUE-388.md 7k (row P6-S4a final head) | Accept |

### 4.3 Club Archive

| Item | Value |
|---|---|
| Ready now | No (`SITE_DESIGN_READINESS['club-archive']` is `false`, `src/lib/site-design-names.ts:39`) |
| Route coverage | 50 of 50 routes |
| P6 acceptance at `1c01a541` | Counted pass 14 of 14, consent 2 of 2, prompts pass, P5 suite 35 of 37 (ISSUE-394), four workers serve the design, header search 0 failing |
| Approved items | F-S7-01, F-S7V-S17-1, F-S7V-S19-1, F-S7V-S20-1: fixed |
| Exceptions | **MED 9, LOW 70, INFO 2**, and the 17 common rows in 4.4 |
| Result against the readiness rule | **NOT PASS WITHOUT EXCEPTIONS** |
| Recommendation | Approve one more small fix run for the MED rows, then decide on readiness |

| ID | Severity | Route | Widths | What a reader sees | Classic has it too | Evidence | Recommended |
|---|---|---|---|---|---|---|---|
| F-R3c-ca-01 | MED | /clubs/fitzroy | 360, 390 | "Brownlow Medallists", "National honours": up to 87 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-ca-02 | MED | /players/martin-leslie-9175 | 360, 390, 760, 834 | "Draft and recruitment", "Match log": up to 570 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-ca-03 | MED | /players/martin-leslie-9175/matches | 360, 390, 760, 834 | "Match log": up to 777 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-ca-04 | MED | /players/jack-dyer-6244/matches | 360, 390, 760, 834, 1440 | "Match log": up to 1048 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-ca-05 | MED | /draft/1986 | 360, 390, 760, 834 | "Draft selections": up to 911 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3c-ca-06 | MED | /draft/1996 | 360, 390, 760, 834 | "Draft selections": up to 1079 px of columns sit past the edge with no fade or pinned column to show it; the table does scroll by touch and keyboard | no (Classic shows a fade) | results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-R3v-ca-01 | MED | /venues/[slug] | 360-390 | Three tables (club results, first and latest match, recent matches) are cut at the edge; the first column stays in place but no fade shows that more columns exist | no (Classic shows a fade) | results/r3-view-136.md | Fix before readiness (one scroll-fade rule per design) |
| F-R3v-x-01 | MED | /hall-of-fame | 360-390 | Legends table: the Club column is cut at the edge; the first column stays in place but no fade shows that more columns exist (the All inductees table below has the fade) | no (Classic shows a fade) | results/r3-view-138.md; results/r3-region-cue-ca.json | Fix before readiness (one scroll-fade rule per design) |
| F-S7V-S19-2 | MED | /coaches/compare, Career | 360-900 | Win %, Finals and Premierships values are past the edge until scrolled (same fault as the Footy Record item fixed here) | yes | results/s7-view-S19.md; results/r3-remed-base-ca.txt; results/r3-remed-ca.txt | Fix before readiness (the rule approved for Footy Record) |
| F-R3v-ca-03 | LOW | /venues/[slug] | 360-1440 | Long captions over the player leader tables are cut at the end | not compared | results/r3-view-136.md | Accept, or fix later |
| F-R3v-ca-05 | LOW | / | 360-390 | "From the vault" places the score in the middle on some cards and at the right on others | not compared | results/r3-view-136.md | Accept, or fix later |
| F-R3v-ca-06 | LOW | /venues/[slug] | 760 | Values in the record board touch the column edge; they are whole | not compared | results/r3-view-136.md | Accept, or fix later |
| F-R3v-cah-01 | LOW | AFL pages, menu | 761 | The AFL menu wraps onto a second line, so the header is about 43 px taller than on AFLW pages | no | results/r3-view-136.md | Accept, or fix later |
| F-R3v-x-03 | LOW | /venues/[slug] | 360-1440 | The explanation of the player leader tables stands above their heading, so it reads as part of the section before it | not compared | results/r3-view-138.md | Accept, or fix later |
| F-R3v-x-04-ca | LOW | /hall-of-fame with a filter that finds nobody | all | Both tables show only their headings; no message says that nobody matches | yes, the same | results/r3-view-138.md; p4 to p6 hall-of-fame-empty frames | Accept, or fix later |
| F-R3v-ca-04 | LOW | /hall-of-fame | 761-834 | All inductees: the Name and Status columns are wide and the Club and Career columns narrow, so club names and year ranges break over 3 to 12 lines; all of it is shown | not compared | results/r3-view-136.md, -141, -142 | Accept, or fix later |
| F-R3v-w-01 | LOW | /hall-of-fame | 834 | A thin vertical line runs between Name and Status in every row but not in the heading row | not compared | results/r3-view-142.md | Accept, or fix later |
| F-R3v-z-02 | LOW | /hall-of-fame | 760 | All inductees is tight: the word Administrator ends about 4 px from the next column, and some long names end 3 to 5 px from the line beside them; nothing is cut | not compared | results/r3-view-141.md | Accept, or fix later |
| F-R3v-z-03 | LOW | /hall-of-fame, light theme | all | Names that are links (dark blue) and names that are not (near black) look almost the same and neither is underlined | not compared | results/r3-view-141.md, r3-view-142.md | Accept, or fix later |
| F-R3v-y-01 | LOW | /hall-of-fame | 360-390 | All inductees: long names end against the column line beside them; nothing is cut | not compared | results/r3-view-143.md | Accept, or fix later |
| F-R3v-y-02 | LOW | /hall-of-fame | 360-390 | All inductees: some rows are twice as tall as others and look empty, because a column past the edge wraps | not compared | results/r3-view-143.md | Accept, or fix later |
| F-R3v-y-03 | LOW | /hall-of-fame | 360-390 | The word Administrator ends at the fade on the right edge; every letter is readable | not compared | results/r3-view-143.md | Accept, or fix later |
| F-S7V-S16-1 | LOW | /hall-of-fame, Legends table | 360 | Row rules are missing under some pinned cells | no | results/s7-view-S16.md | Fix later |
| F-S7V-S16-2a | LOW | /coaches | 360 | The Games column needs a scroll | yes | results/s7-view-S16.md | Accept |
| F-S7V-S16-2b | LOW | /records/father-son | 360 | The Son column needs a scroll | yes | results/s7-view-S16.md | Accept |
| F-S7V-S16-2c | LOW | /records/family | 360 | The members column needs a scroll | yes | results/s7-view-S16.md | Accept |
| F-S7V-S16-2d | LOW | /matches/[id], quarter by quarter | 360 | Later quarters need a scroll | yes | results/s7-view-S16.md | Accept |
| F-S7V-S17-3 | LOW | /records/first-kick-goal | 360 | The By club table's First column is cut until scrolled | yes | results/s7-view-S17.md | Accept |
| F-S7V-S17-4 | LOW | /venues/[slug]/matches | 360 | The Home name is cut and Away is off screen until scrolled | yes | results/s7-view-S17.md | Accept |
| F-S7V-S18-1 | LOW | /clubs/[slug], season cards | 390 | The word Premiers runs 3 px past its card border; it stays readable | no | results/s7-view-S18.md | Fix later |
| F-S7V-S19-3 | LOW | /players/compare | 390 | The second player's column is cut until scrolled | yes | results/s7-view-S19.md | Accept, or fix later |
| F-S7V-S19-4a | LOW | /clubs/[slug], Premiership players | 390 | The Finals column is cut until scrolled | yes | results/s7-view-S19.md | Accept |
| F-S7V-S19-4b | LOW | /clubs/[slug], Coaches | 390 | The Games and win-loss columns are cut until scrolled | yes | results/s7-view-S19.md | Accept |
| F-S7V-S19-4c | LOW | /clubs/[slug], Honours | 390 | The last column is cut until scrolled | yes | results/s7-view-S19.md | Accept |
| F-S7V-S19-4d | LOW | /match-search | 390 | Away and Score are cut until scrolled | yes | results/s7-view-S19.md | Accept |
| F-S7V-S19-4e | LOW | /coaches/[slug] | 390 | The last column is cut until scrolled | yes | results/s7-view-S19.md | Accept |
| F-S7V-S20-2 | LOW | /records/after-the-siren | 390 | The Attempts and Goals counts are off screen until scrolled | no | results/s7-view-S20.md | Fix later |
| F-S7V-S20-3 | LOW | /records/family | 390 | The family total is a sliver at the edge until scrolled | no | results/s7-view-S20.md | Fix later |
| F-S7V-S20-4a | LOW | /players | 390 | The Clubs text is cut until scrolled | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-4b | LOW | /records/coaches | 390 | The last column is cut until scrolled | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-4c | LOW | /records/father-son | 390 | The Son column is cut until scrolled | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-4d | LOW | /records/[category] (most goals) | 390 | The last column is cut until scrolled | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-4e | LOW | /venues/[slug], record board Match column | 390 | The Match column needs a scroll; the Figure is now whole | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-4f | LOW | /search/qualifying-matches | 390 | The last column is cut until scrolled | yes | results/s7-view-S20.md | Accept |
| F-S7V-S20-5 | LOW | /seasons | 390 | 129 of 130 season cards read "not rec." for Matches and Clubs, because the source has no value | yes in meaning | results/s7-view-S20.md | Accept |
| F-S7V-S21-1 | LOW | /clubs/[slug], Players | 1440 | The full player list (1,157 rows for Fitzroy) is open, so the page is about three times longer | no | results/s7-view-S21.md | Accept, or fix later |
| F-S7V-S22-1a | LOW | /coaches/compare, Biggest win and loss | 1440 | The last columns need a scroll inside a half-width table | no | results/s7-view-S22.md | Accept, or fix later |
| F-S7V-S22-1b | LOW | /coaches/compare, Venue history | 1440 | The last columns need a scroll inside a half-width table | no | results/s7-view-S22.md | Accept, or fix later |
| F-S7V-S23-1 | LOW | /venues/[slug], player leaders | 1440 | Four of five cards cut the recorded-games column; the cards scroll | yes in kind | results/s7-view-S23.md | Accept |
| F-S7-03-CA | LOW | /players/[slug]/matches | 1440 | The pinned # cell scrolls out of the region at the end | Classic has no pin | results/s7-sweep-summary.md | Accept |
| F-S4v-ca-360-01 | LOW | aflw-club-haw, aflw-club-mel(-empty), aflw-player-* rest, stat-tile grid | 360 | The fifth statistic tile shares a row with an empty block | no (design only) | results/s4v-ca-360.md | Accept, or fix later |
| F-S4v-ca-360-03 | LOW | aflw-ms-*, aflw-season-* results-max, results table pinned cell | 360 | At the end of the scroll only the date names the row; the teams have scrolled away | unknown (Classic first column same) | results/s4v-ca-360.md | Accept, or fix later |
| F-S4v-ca-360-04 | LOW | aflw-match-* scoring-progression mid and max, pinned cell | 360 | At the end of the scroll only the quarter names the row; the scorer has scrolled away | unknown | results/s4v-ca-360.md | Accept, or fix later |
| F-S4v-ca-390-v06-3 | LOW | aflw-club-haw, aflw-club-mel* nav-open-tools, Tools drawer | 390 | None: the open Tools drawer in those frames is a capture artefact | n/a | results/s4v-v06.md | Close (not a product fault) |
| F-S4v-ca-390-v06-4 | LOW | aflw-match-2017-gf, negative-post-2021 scoring-progression, pinned cell | 390 | While scrolled, scoring rows are named by a repeated quarter label | unknown | results/s4v-v06.md | Accept, or fix later |
| F-S4v-ca-390-v06-5 | LOW | aflw-club-* first stat tile, PREMIERSHIPS, stat tile | 390 | The Premierships tile is a single wide tile | unknown | results/s4v-v06.md | Accept, or fix later |
| F-S4v-ca-390-v07-1 | LOW | aflw-match-negative-post-2021 scoring-progression mid/max, pinned first cell | 390 | While scrolled, scoring rows are named by quarter and the Team column is half hidden | unknown | results/s4v-v07.md | Accept, or fix later |
| F-S4v-ca-390-v07-2 | LOW | aflw-ms-* results-mid, pinned date | 390 | Half way through the scroll only the date and part of the score show | unknown | results/s4v-v07.md | Accept, or fix later |
| F-S4v-ca-390-v07-3 | LOW | aflw-ms-error dark and light, validation message | 390 | The filter error message is small and dim; it is readable | unknown | results/s4v-v07.md | Fix later |
| F-S4v-ca-390-v08-3 | LOW | leaders-max and leaders-mid (players), pinned PLAYERS column | 390 | The pinned player column takes about half of the table | unknown | results/s4v-v08.md | Accept |
| F-S4v-ca-390-v08-4 | LOW | results-max and results-mid tiles, pinned cell | 390 | At the end of the scroll the opponents are out of view | unknown | results/s4v-v08.md | Accept, or fix later |
| F-S4v-ca-390-v09-1 | LOW | aflw-seasons light and dark, seasons-mid, Premier cell, 2026 | 390 | The season in progress reads "No premiership awarded" | yes | results/s4v-v09.md | Track with Classic (shared logic) |
| F-S4v-ca-390-v09-2 | LOW | aflw-venues light venues-max, Seasons column | 390 | At the end of the scroll the start of the season range sits under the pinned venue | yes | results/s4v-v09.md | Accept (the same as Classic) |
| F-S4v-ca-76x-v16-1 | LOW | aflw-clubs, clubs-filtered, clubs-error max and mid, PREM column | 760, 761 | Zero premierships print as a dash, which can read as not recorded | yes | results/s4v-v16.md | Accept (the same as Classic) |
| F-S4v-ca-76x-v16-2 | LOW | aflw-club-haw, aflw-club-mel, club-mel-empty, Premierships stat tile | 760, 761 | The Premierships tile is one wide tile beside an empty block | unknown | results/s4v-v16.md | Accept, or fix later |
| F-S4v-ca-76x-v17-1 | LOW | aflw-ms-default, ms-error, ms-grand-finals results-max, pinned Date | 760, 761 | At the end of the scroll only the date names the row | unknown | results/s4v-v17.md | Accept, or fix later |
| F-S4v-ca-76x-v18-1 | LOW | aflw-player-* light and dark, stat tiles | 760, 761 | The Premierships tile stands alone on a second row | unknown | results/s4v-v18.md | Accept, or fix later |
| F-S4v-ca-76x-v18-2 | LOW | aflw-players-error 760 dark, validation message | 760 | The filter error message is muted on the dark panel; it is readable | unknown | results/s4v-v18.md | Fix later |
| F-S4v-ca-76x-v19-1 | LOW | aflw-season-2026 leaders-max; aflw-players 761 max and mid, pinned first-column edge | 760, 761 | While scrolled, the first letters of the next column are clipped at the pinned edge | unknown | results/s4v-v19.md | Accept |
| F-S4v-ca-wide-v31-2 | LOW | aflw-player-* 834 match-log-mid and max, pinned first cell | 834 | While scrolled, match-log rows are named by date only | unknown | results/s4v-v31.md | Accept, or fix later |
| F-S4v-ca-wide-v31-cited | LOW | aflw-players 834 and 1440, PREM / finals column | 834, 1440 | Zero finals or premierships print as a dash, which can read as not recorded | yes | results/s4v-v31.md | Accept (the same as Classic) |
| F-S4v-ca-wide-v32-3 | LOW | seasons, cookies, results mid and max, pinned first cell | 834, 1440 | The edge of the pinned column is a thin line | unknown | results/s4v-v32.md | Accept |
| F-S4v-ca-wide-v32-4 | LOW | aflw-seasons table, unscrolled, STATUS and VENUE columns | 834 | The Status and Venue columns are cut until scrolled | unknown | results/s4v-v32.md | Accept, or fix later |
| F-S4v-ca-wide-v34-1 | LOW | ph-ca before aflw_players, CLUBS cell | 360, 390 | A long club list is cut at the edge with no sign that the table scrolls | unknown | results/s4v-v34.md | Fix later (a scroll cue) |
| F-S4v-gap01-ca-01 | LOW | ca aflw-clubs versus ca aflw-club-mel, breadcrumb | 360 to 760 | The AFLW index and detail pages use two breadcrumb styles | unknown | results/s4v-gap01-first-paint.md | Accept, or fix later |
| F-S4r-02 | LOW | /privacy | 761-1440 | The cookie table is 703 px wide in a 670 px area; the reader scrolls the table a little | unknown | AFLDB-ISSUE-388.md 7k (row P6-S4a final head) | Accept |
| ISSUE-394-a | LOW | P3 and P4 pages with pinned columns | below 900 | The edge of the pinned column is faint outside the P5 and P6 pages | no (Classic has no pinned column) | issues.md ISSUE-394 | Keep tracked; needs your approval to change |
| ISSUE-394-b | LOW | /matches/16726 (St Kilda squad) | 360 | The scrolling window is 119.4 px against our 120 px rule; two browser tests fail because of it and are not counted as passes | no | issues.md ISSUE-394; results/r3-e11-ca.txt | Keep tracked; needs your approval to change |
| F-R3l-ca-01 | LOW | /coaches | all | Coach names are links marked by a blue colour only, without an underline; in the light theme the blue is close to the black text beside it | not compared | results/r3-remed-ca.txt | Accept, or fix later |
| F-R3v-ca-07 | INFO | /hall-of-fame | 360-390 | The REMOVED badge text is small (about 10 px) but whole | not compared | results/r3-view-136.md | Accept |
| S6X-05 | INFO | /aflw | 360 | In "From the vault", a long club pairing pushes the score onto its own line | unknown | documentation/plans/REVIEW-issue388-p6-S6a-end-gate.md; documentation/plans/REVIEW-issue388-p6-S6x-downgrades.md | Accept |

### 4.4 Common to all three designs

| ID | Severity | Route | Widths | What a reader sees | Classic has it too | Evidence | Recommended |
|---|---|---|---|---|---|---|---|
| ISSUE-398-limit-a | LOW | error page of an /aflw route | all | The menu shows the AFL list while the header search stays an AFLW search | no (Classic has no header search) | plan section 16.2; issues.md ISSUE-401 | Accept, or fix with ISSUE-401 |
| ISSUE-398-limit-b | LOW | /aflw/<address that does not exist> | all | With JavaScript off, the header search on this one page is an AFL search | no (Classic has no header search) | plan section 16.2; results/r3-scope-*.txt | Accept |
| F-HE-01 | LOW | not reader-visible (admin health page) | - | Six health events written by a test run stay in the DEV health table | - | results/s6x-health-events-63-68.md | Keep (your decision of 17 Dec) |
| ISSUE-395 | LOW | every page, footer | all | The footer says a dash means not recorded; the design marks it n/r | no (Classic uses the dash) | IssuesIndex.md row 395 | Keep tracked; your wording decision |
| ISSUE-399 | LOW | error boundary | all | Try again draws the page again without asking the server; only a reload recovers | yes | results/s4b-fault-compare-*.txt | Keep tracked (outside P6) |
| ISSUE-400 | LOW | /aflw/matches/[key] | all | A missing AFLW club name would print "null"; no current row has one | yes | AFLDB-ISSUE-388.md 7k (F-S1b-02) | Keep tracked (outside P6) |
| ISSUE-401-a | LOW | 404 pages of a missing record | all | A reader with the dark theme sees a light 404 page | yes | results/s4v-findings-index.md (F-E1e-02) | Keep tracked (outside P6) |
| ISSUE-401-b | LOW | error boundary | all | A reader with the dark theme sees a light error page | yes | results/s4b-fault-pilot-*.txt | Keep tracked (outside P6) |
| ISSUE-402 | LOW | AFLW search: /search with scope=aflw, the AFLW search boxes, the design header on AFLW pages | all | The AFLW club search knows the current club names only. "Adelaide" or "St Kilda" finds no club, and "Melbourne" finds North Melbourne, because the source names them Kuwarna, Euro-Yroke and Narrm | yes | issues.md ISSUE-402 | Your decision in ISSUE-402; it needs a search change outside this approval |
| F-R3v-x-05 | INFO | /hall-of-fame | all | Stored data, not design: some playing careers list their year ranges out of order (Peter Hudson) | yes, the same data | results/r3-view-138.md | Accept for the design; data question for a later issue |
| F-R3v-w-03 | INFO | /hall-of-fame | all | Stored data, not design: two inductees (Debbie Lee, Erin Phillips) show their clubs without a separator | yes, the same data | results/r3-view-142.md | Accept for the design; data question for a later issue |
| F-R3v-w-05 | INFO | /hall-of-fame | all | Stored data, not design: two careers carry short source notes, such as "2017-2022 (S6) 2022 (S7)-2023" | yes, the same data | results/r3-view-142.md | Accept for the design; data question for a later issue |
| F-R3v-z-04 | INFO | /hall-of-fame | all | Stored data, not design: Haydn Bunton Sr., John Kennedy Sr. and Graham Farmer are each listed twice, once as an inductee and once as a Legend without a year | yes, the same data | results/r3-view-141.md | Accept for the design; data question for a later issue |
| F-R3v-y-04 | INFO | /coaches | all | Stored data, not design: three coaches (Jim Adamson, Josh Carr, Josh Fraser) show 0 games in a list described as people who have coached a match | yes, the same data | results/r3-view-143.md | Accept for the design; data question for a later issue |
| F-R3v-y-07 | INFO | /coaches | all | Stored data, not design: four surnames have no apostrophe (OBrien, ODonohue, ONeil, ODonnell) | yes, the same data | results/r3-view-143.md | Accept for the design; data question for a later issue |
| S6X-02 | INFO | /aflw | all | The typing animation in the search prompt ignores the reduced-motion setting | yes (shared component) | OWNER-CHECKPOINT-S7-20261216.md 4.0 | Track for a later change |
| DECL-01 | INFO | every page (the shared layout script file) | all | Declared Classic difference: the layout script file that Classic also loads now holds the new code of the three design headers and the new module header-search-scope. Classic HTML, styles, fonts and behaviour are equal | yes, this is in Classic | results/r3-chunk-gate.txt; results/r3-e1-html-all.txt | Accept (decision 5) |

### 4.5 What a readiness switch does (for information; nothing is asked now)

| Point | Answer |
|---|---|
| Change | One constant per design from `false` to `true`, two test files, a pull request, a DEV deploy with Classic still live |
| Effect | The design can be chosen in `/admin/settings`. It is not shown to readers |
| Rollback | Revert that commit and deploy. A design that is not ready cannot be saved as the live design |
| Workers | All four keep Classic |
| `/beta` | Stays Classic |
| Still needed first | The signed-in test (E8), section 5 |

## 5. Admin 21: your action

**State now:** **enabled.** You reactivated it on 16 December at 20:39Z (17 December 07:39 in Melbourne). It has no active session and has not signed in since. Earlier notes of this run said "disabled"; that was wrong. Nobody in this run signed in, reset or changed it.

The signed-in test is prepared and has not run. Full steps: `S6C-E8-PREPARED-20261217.md`.

| Step | Who | Action |
|---|---|---|
| 1 | You | Open `/admin/admins` on DEV and **reload the page** (a tab from before the deploy fails) |
| 2 | You | Make sure that admin 21 is active, and say so here |
| 3 | Agent | Census, guarded reset, test, sign out every session, destroy the secrets: about 75 minutes, most of it the one-hour cache wait |
| 4 | You | Deactivate admin 21 and say so here |
| 5 | Agent | Read-only check that it is disabled |



## 6. Ownership and cleanup

| Item | State |
|---|---|
| Active orchestrator | Orchestrator 9, claimed 17 December 07:46 in Melbourne. Released at the end of this run, in `OWNERSHIP.md` and on the DEV host |
| Overlap check of 16 December | No conflicting edit, no duplicated run, no stale evidence (`OWNER-DECISIONS-20261217.md`, main-session notes) |
| DEV processes | No server, browser or test process of this work is running. An old polling loop from P5 (pid 2285284) is still there; it only sleeps. You may stop it |
| DEV workspaces | 18 old workspaces and the deploy workspace archived or copied, then deleted; 100 GB freed. Kept: the tool kit, the Classic base build and the four current builds |
| Health rows 63 to 68 | Kept. Not touched |
| Health rows 69 and 70 | New since the last checkpoint, not from this work: an admin page tab that was open since before the deploy of 16 December. Not touched |
| P5 and P6 backups | Both kept |
| `.codex/` files | Not touched |

Two more facts:

- **The first deploy attempt stopped itself.** A small scheduled job (`afldb-settle-afl-api-brownlow`, every 5 minutes, about one second long) was running at the moment of the safety check. Nothing was built or restarted. The second attempt passed with the same checks. The deploy script does not know this job, so this can happen again; it is safe. A later change could add the job to the script's list.
- **One wrong comment stays in the code** (`src/styles/designs/footy-record.css:3031`, LOW, no effect for readers). It will be corrected with the next code change.

## 7. Decisions asked (please answer each one separately)

| No. | Decision | Options | Recommended |
|---|---|---|---|
| 1 | New MED findings (section 1.2) | (a) one more scoped fix run, per design; (b) accept them as recorded; (c) fix them after readiness | (a), for all three designs |
| 2 | Footy Record readiness | Approve, or withhold | Withhold until decision 1 is done and E8 has passed |
| 3 | Stats Desk readiness | Approve, or withhold | Withhold until decision 1 is done and E8 has passed |
| 4 | Club Archive readiness | Approve, or withhold | Withhold until decision 1 is done and E8 has passed |
| 5 | **Declared Classic layout-chunk difference** (DECL-01): the shared layout script file holds the new header code; Classic output is equal | Accept, or reject | Accept |
| 6 | **Carry-forward rule replacement** (plan 16.4): the proof by page comparison replaced the rule that a change to a header makes all earlier evidence of that design invalid. 206 pages per design were compared; only AFLW pages, the AFLW search and one random home block differ | Accept, or ask for a full new capture | Accept |
| 7 | Admin 21 (section 5). It is enabled now | (a) deactivate it now and open a window after decision 1; (b) leave it enabled and let the signed-in test run now | (a): the account is not left open, and one test covers the final code |
| 8 | The LOW and INFO rows in section 4 | Accept by ID, or ask for a fix by ID. No answer means that they stay open | Answer by ID, or give one ruling per "Recommended" group |

ISSUE-399 stays open, as you decided. No question is asked about live switches or production.
