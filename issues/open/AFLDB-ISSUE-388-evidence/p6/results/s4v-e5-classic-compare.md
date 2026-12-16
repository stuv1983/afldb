# S4v cross-design Classic E5 visual comparison (brief 33), ISSUE-388 P6

Reviewer: afldb-worker (Sonnet), 16 Dec 2026. No code, CSS or test edited. Frames: `reports/ui-evidence/2026-12-16-issue388-p6-s4v/raw/`
(Classic `classic/p6/out/pw-classic-cand/images/`, designs `out/pw-live-p6-{fr,sd,ca}/images/p6/...`). Sheets and crops:
`reports/ui-evidence/2026-12-16-issue388-p6-s4v/review/e5-classic/`. Method limit: a 1440 page in a 4-up 1500 px sheet is scaled
0.26, so a sheet proves structure (sections, notices, row counts, dash versus 0 per column, labels) but not small text; text-level
doubts were cut to native crops. 41 `aflw-*` instances exist in Classic; `aflw-results-clubs` and `aflw-results-players`
(header search result pages, P5 routes) have no design frames, so they are not comparable.

## Coverage (1440 light unless stated; E = equal at the stated level, F = finding, - = sheet built, not viewed, N = not covered)

| Instance | 1440 FR | 1440 SD | 1440 CA | Note |
|---|---|---|---|---|
| aflw-home | E | E | E | h1 "Since 2017", 960/710/11/29,878 strip, vault 7 rows, leaders, browse cards incl. AFL card (Classic-equal), notice incl. "2026 ... still being played" present in all |
| aflw-clubs | E | E | E | 18 clubs, PREM `—` for zero positions equal (F-S4v-fr-390-01 known), caption present |
| aflw-club-mel (Narrm) | E | E | E | strip 103/73/70.9/13/1; season rows 2026..2020: conference `—` and `B` (2020), ladder, played, W-D-L, %, Premier on 2022 (Season 7) only; Season Six/Seven labels equal (native crop `c-1440-clubmel-sbs.png`) |
| aflw-club-haw | E | E | E | 5 seasons, premierships `0` stays 0 on strip in all four |
| aflw-match-2017-gf | E | E | E | subtitle, notice (no attendance/umpire/award cell), 2 team sheets, scoring panel collapsed with `24 scores`; native crop `c-1440-m2017-head.png` |
| aflw-match-post-2021 | E | E | E | `17 scores` collapsed, no scorer column visible, notice present, `0` counts stay 0 |
| aflw-match-negative-post-2021 | E | E | E | negative metres rows (-3, -2, -15) present in all (not natively cropped) |
| aflw-ms-results | E | F (01) | E | |
| aflw-players | E | F (02) | E | PREM `—`/`–` for zero equal where visible |
| aflw-seasons, aflw-seasons-2022-both | E | E | E | `No premiership awarded` 2026 and 2020, `In progress` badge, `75 / 77`, Season Six and Season Seven labels equal |
| aflw-season-2020 | E | E | E | two conference ladders A and B (7 clubs each), abandoned notice, subtitle `7 Feb 2020 - 22 Mar 2020 - 46 matches - 14 clubs` equal |
| aflw-venues | E | E | E | 62 grounds, season spans `2022 (Season 6)-2025` style equal |
| aflw-club-mel-empty, aflw-clubs-empty, aflw-clubs-filtered, aflw-clubs-error, aflw-club-haw, aflw-ms-default, aflw-ms-empty, aflw-ms-grand-finals, aflw-ms-error | - | - | - | sheets built (`1440-*.png`), NOT viewed |
| aflw-match-negative-scorers, aflw-player-* (6), aflw-players-filtered/-empty/-error, aflw-season-2017, -2022-season-six, -7-season-seven, -2025-empty/-filtered, -2026, aflw-seasons-empty/-error, aflw-venues-empty, aflw-club-mel (lower half) | - | - | - | sheets built, NOT viewed |
| aflw-results-clubs, aflw-results-players | N | N | N | no design frames |

834 light: N for every route (no sheet built). 390 light: only two views, below.

| 390 view | Result |
|---|---|
| `390-player-long-career` (y560 strip, 4-up) | Career totals values equal across Classic/FR/SD/CA (kicks 1,257, handballs 951, disposals 2,208, contested 1,059, metres 24,673 where visible, hitouts 1 / 0.0, goals 16, fantasy 8,661 / 80.2); playing record Debut `5 Feb 2017`, most recent `29 Nov 2025`, `76-2-30`, finals 19, premierships 2 equal. Design frames show the known open nav (navSwap, F-S4v-fr-360-01) at the top of the strip. |
| `390-m2017-scoring` (design-only scoring-progression-mid, 2017 final) | Classic has no equivalent frame (its scoring panel is collapsed at rest). FR shows `n/r` hatched cells for the blank 2017 scorer on rushed behinds; SD hatched cell; CA `not recorded` chip. Named scorers keep their names. Not-recorded is not shown as 0 in any design. |

## Findings

| ID | Grade | Frames | Field | Classic vs design |
|---|---|---|---|---|
| F-S4v-e5-01 | MED | SD `aflw-players__1440x900__light.png` (and `aflw-players-filtered`, same table; crop `c-1440-players-sd-right.png`) | Players table TACKLES and PREM columns | Classic prints all columns to PREM. SD at 1440 shows the table in a region narrowed by the Compare tray; the table is cut hard at the TACKLES column (header `TACKL`, cells `5`, `1,0`) with no visible scroll cue, so the PREM column (the nullable `—` for 0 premierships) is not visible at rest. Reachable only if the inner region scrolls (not proven from rest frames). Not a meaning change. |
| F-S4v-e5-02 | MED | SD `aflw-ms-results__1440x900__light.png` (and `aflw-ms-default`; crop `c-1440-ms-sd-right.png`) | Match-search VENUE column | Classic shows the full venue name. SD cuts it at the table edge (`Coffs Harb`, `Alberton O`), same Compare-tray mechanism, no scroll cue. |

Both are layout clips, not data-meaning defects. No CRIT or HIGH was found in the viewed set. No men's label, invented attendance/umpire/award cell, scorer column on post-2021, not-recorded shown as 0, wrong season label or missing notice was seen in any viewed frame.

INFO: (a) Classic collapses `Scoring progression` at rest, so the scorer not-recorded cells cannot be compared against a Classic rest frame; the automated E5 (41 routes) is the Classic comparison for it. (b) The `/aflw` AFL browse card is Classic-equal. (c) Premier column and PREM `—` behaviours are those already recorded (F-S1b-01, F-S4v-fr-390-01).

## Not covered (exact)

- 834 light: every instance. 390 light: every instance except the two views above.
- 1440: all instances marked `-` or `N` in the table; native crops of negative metres rows (`-7`, `-3`, `-2`, `-15`) were not made.
- Collapsed panels (scoring progression) at 1440 and any dash cell inside them.
- Null-field rows from the parity table (club 2026 null ladder/played, season 2020 null club name/percentage, player sparse debut/last match dates, venue null spans) were not located in any rendered frame I viewed; they are proved only by the automated E5.

## Sheets viewed

`1440-home-1`, `1440-match-post-2021-a`, `1440-match-2017-gf-a`, `1440-match-negpost-a`, `1440-club-mel-a`, `1440-club-haw-a`, `1440-seasons-pair`, `1440-season-2020-a`, `1440-players-a`, `1440-venues-a`, `1440-clubs-a`, `1440-ms-results-a`, `390-m2017-scoring`, `390-player-long-a`; crops `c-1440-m2017-head`, `c-1440-clubmel-sbs`, `c-1440-players-sd-right`, `c-1440-ms-sd-right`. (A scratch probe `t1.png` in the scratch folder was also viewed.)

---

# Continuation 2 (brief 36), 16 Dec 2026

Reviewer: afldb-worker (Sonnet). No code, CSS or test edited. Continuation 1's text above is unchanged.

## Orchestrator rulings recorded (not re-raised)

F-S4v-e5-01 and F-S4v-e5-02 are re-graded **LOW**: the SD players and match-search tables at 1440 sit in a focusable scroll region beside the Compare tray with identity pinned, and the counted run captured `players-mid/-max` and `results-mid/-max` at 1440, so the columns are reachable. Plan E9 standard: "reachable and clickable = pass, over-wide recorded LOW". Meaning unchanged. (Continuation 2 confirmed the same clip on `aflw-players-filtered` and `aflw-ms-default`, `aflw-ms-error`: same mechanism, same grade.)

## Method

Scratch: `C:/Users/stuar/AppData/Local/Temp/claude/s/139365383216/scratchpad/s4v-e5c2/` (node + sharp). Sheets in `reports/ui-evidence/2026-12-16-issue388-p6-s4v/review/e5-classic/`: 1440 sheets were the already-built ones; new 390/834 sheets are named `c2-*`. At 390 and 834 the data tables sit in a pinned-identity scroll region in all four renderings (Classic included, whose rest frame clips columns too), so each sheet is Classic's rest strip next to the three designs' scroll-region `-max` frame (far-right columns). Classic has no scroll frames; its hidden columns are therefore compared against the 1440 Classic sheets viewed in continuation 1. Width of a Classic 390 rest frame also carries the fixed bottom tab bar mid-page (a full-page capture artifact, all pages, not a design difference).

## Coverage added

| Instance | Width | FR | SD | CA | Note |
|---|---|---|---|---|---|
| aflw-club-mel-empty, aflw-clubs-empty | 1440 | E | E | E | empty-state sentence `No players match those filters` / `No clubs match those filters` and the hint line present; club strip 103/73/70.9/13/1 and 11 seasons equal |
| aflw-club-mel lower half | 1440 | E | E | E | player list rows, last rows (Mia Austin etc.) and footer equal |
| aflw-clubs-filtered, aflw-clubs-error | 1440 | E | E | E | 5 clubs for Premierships >= 1, error sentence `Matches minimum (100) is above maximum (50)` present in all; PREM `—` for zero in the error 18-club table equal |
| aflw-match-negative-scorers | 1440 | E | E | E | notice `Attendance and umpires are not published by this source, as they are absent rather than recorded as zero`, no attendance/umpire/award cell, negative metres (-27, -9, -4) keep the minus, scoring panel collapsed `24 scores` |
| aflw-ms-default, aflw-ms-error | 1440 | E | F (known LOW 02) | E | 750 matching, same columns, error sentence present; SD venue clip is F-S4v-e5-02 |
| aflw-ms-grand-finals, aflw-ms-empty | 1440 | E | E | E | 9 grand finals `Match type: Grand Finals`; empty `No matches meet those criteria`, `Margin >= 300`, example searches present |
| aflw-player-long-career (incl. lower, p1 of 5), aflw-player-matches-page-2 | 1440 | E | E | E | career totals, playing record `76-2-30`, season-by-season `2022 (Season 6)` / `(Season 7)` labels, match log pager `1-25 of 108` and `26-50 of 108`, shared-slug notice equal |
| aflw-player-longest-name | 1440 | E | E | E | `Gabrielle Biedenweg-Webster`, `Gold Coast, Walyalup`, finals `3`, premierships `0` stays 0 |
| aflw-player-shared-name | 1440 | E | E | E | `Ella Smith`, Finals `0`, Premierships `0`, hitouts `0` stay 0 |
| aflw-player-encoded-slug | 1440 | E | E | E | `Aasta O'Connor`, same career totals and season rows across all four (structure level) |
| aflw-players-filtered, -empty, -error | 1440 | E | F (known LOW 01) | E | 36 players `Club: Narrm, Games >= 50`; PREM `—` where 0 in Classic equal; empty sentence; error sentence |
| aflw-season-2017 | 1440 | E | E | E | 8 clubs, `Kuwarna - Premier`, 29 matches, Grand Final row, leaders collapsed |
| aflw-season-2020 lower half | 1440 | E | E | E | last rows (SF) and leaders collapsed equal |
| aflw-season-2025-empty/-filtered | 1440 | E | E | E | 18-club ladder, `North Melbourne - Premier`, filter strip `Margin >= 300` and `Finals` |
| aflw-season-2026 | 1440 | E | E | E | notice `This season is still being played: 2 of 108 fixtures have been completed and no premiership has been awarded`, 4 clubs, 2 matches, ladder equal |
| aflw-season-2022-season-six / season-7-season-seven (a and b) | 1440 | E | E | E | `2022 (Season 6)` and `(Season 7)` labels in h1, breadcrumb, ladder and results; Kuwarna Premier (Six), Narrm Premier (Seven); 75 / 99 matches |
| aflw-seasons-empty, aflw-seasons-error | 1440 | E | E | E | `No seasons match those filters`, error sentence; 11-row table, `No premiership awarded` 2026 and 2020, `2 / 108`, `75 / 77`, In progress badge |
| aflw-venues-empty | 1440 | E | E | E | `No venues match those filters` |
| aflw-players | 390 | E | E | E | PREM `—` for zero (Jaimee Lambert, Breann Moody) at max scroll in all three, same as Classic's list rule; Marks/Tackles values equal |
| aflw-clubs | 390 | E | E | E | PREM `3,2,2,1,1` then `—` equal at max frame; FOR/AGAINST equal to Classic 1440 |
| aflw-seasons | 390 | E | E | E | Season / # / Played kept in Classic's visible columns; `seasons-mid`: Premier column `No premiership awarded` (2026, 2020) and names, matches `2 / 108`, `75 / 77`; STATUS `In progress` (2026) |
| aflw-venues | 390 | E | E | E | span text `2017-2026` etc. kept; the `2022 (Season 6)-2025` text is clipped by the pinned venue column at max scroll in all four (as in Classic), the full text is in the scroll region |
| aflw-ms-results | 390 | E | E | E | margin/venue columns reachable at `-max`; venue names equal; `1 pts`, `3 pts` margins as Classic |
| aflw-club-mel | 390 | E | E | E | season-by-season max: W-D-L, `%`, Premier on `2022 (Season 7)` only (blank elsewhere, as Classic); Classic rest shows conference `—` and `B` |
| aflw-season-2020 | 390 | E | E | E | Ladder A at max: 7 rows, `%` values `227.2 ... 35.7`, PTS `20 ... 0` (0 stays 0); Classic shows Conference A and B ladders |
| aflw-match-2017-gf | 390 | E | E | E | team sheet at max: HO `0` stays 0, METRES, FP present; Classic rest matches first columns |
| aflw-players | 834 | E | E | E | Classic clips at GAMES (same scroll mechanism); designs' `-max` show SPAN, GAMES, GOALS, DISPOSALS, MARKS, TACKLES, PREM with values equal to 1440 Classic (`2,208`, `1,026`, PREM `2`/`3`/`4`) |

E = equal at the stated level.

## Findings

No new finding at MED or above. F-S4v-e5-01 and -02 re-graded LOW (see rulings). One observation, not graded as a finding:

- INFO (a): at 390 the FR and CA rest frames show the open navigation menu at the top of the page (the known navSwap capture-order issue, F-S4v-fr-360-01 and the orchestrator's capture-order ruling). Data regions are unaffected.
- INFO (b): at 390, hidden-by-scroll columns in all four renderings (Classic included) are the same set of identity-first columns; no column that hides changes a field's meaning, and the nullable ones (PREM, Premier, margin, venue span) are reachable and equal at `-max`/`-mid`.

Not located in a rendered frame even now: club 2026 null ladder/played, season 2020 null club name/percentage, player sparse debut/last match date, venue null spans, negative metres `-7`; the parity table says these are proved only by the automated E5.

## Not covered (exact)

- 834 light: every instance except `aflw-players`. Specifically not viewed: home, clubs, club-mel, seasons, season-2020, match-2017-gf, match-post-2021, player-long-career, ms-results, venues (no 834 sheet built).
- 390 light: home, match-post-2021, player-long-career (season-by-season/match log at `-max`), club-mel players table at `-max`, season-2020 ladder B / results at `-max`, match-2017-gf scoring-progression `-max`, clubs / players `-mid` frames (identity and mid columns), and all non-primary instances (empty, filtered, error, venues-empty, player sparse). 390 `-mid` frames were viewed only for `aflw-seasons`.
- 1440: nothing remains unviewed from the built sheets; `aflw-results-clubs` / `aflw-results-players` have no design frames.
- Collapsed panels (scoring progression) at 1440 and native crops of negative-metres rows `-7`, `-3`, `-2`, `-15`.

## Sheets viewed (continuation 2)

1440: `1440-club-empty-pair`, `1440-club-mel-b`, `1440-clubs-filt-err`, `1440-match-negscorers-a`, `1440-ms-default-a`, `1440-ms-error-a`, `1440-ms-gf-empty`, `1440-player-long-a`, `1440-player-long-b`, `1440-player-name-a`, `1440-player-p2-a`, `1440-player-shared-a`, `1440-player-slug-a`, `1440-players-empty-err`, `1440-players-filt-a`, `1440-season-2017-a`, `1440-season-2020-b`, `1440-season-2025-pair`, `1440-season-2026-a`, `1440-season-seven-a`, `1440-season-seven-b`, `1440-season-six-a`, `1440-season-six-b`, `1440-seasons-empty-err`, `1440-venues-empty-a`. 390/834: `ov-390-a` (layout overview), `c2-390-players`, `c2-390-clubs`, `c2-390-seasons`, `c2-390-seasons-mid`, `c2-390-venues`, `c2-390-msresults`, `c2-390-clubmel-sbs`, `c2-390-s2020-ladderA`, `c2-390-m2017-ts`, `c2-834-players`.


---

# Continuation 3 (brief 38), 16 Dec 2026

Reviewer: afldb-worker (Sonnet). No code, CSS or test edited. Continuations 1 and 2 are unchanged above.

## Method

Scratch: `C:/Users/stuar/AppData/Local/Temp/claude/s/139365383216/scratchpad/s4v-e5c3/` (node + sharp). Sheets are in `reports/ui-evidence/2026-12-16-issue388-p6-s4v/review/e5-classic/`, prefix `c3-`. 834 sheets are 4-up strips (Classic | FR | SD | CA) at about 0.45 scale, so they prove structure, labels, counts, dash versus 0 per column, notices and column values at the legibility of the thumbnails; where text mattered (vault score, negative metres, post-2021 team sheet columns) a native crop was cut. At 834 Classic's rest frame clips its wide tables at the same scroll boundary the designs use, so hidden columns were compared with the Classic 1440 frames already viewed (or fresh native Classic 1440 crops). At 390, design `-mid`/`-max` element frames (scroll-region captures) were set against a native Classic 1440 crop of the same table, because Classic has no scroll frames. Classic's `Scoring progression` is `defaultOpen={false}` (`src/app/aflw/matches/[key]/page.tsx:178-181`), so it is collapsed in every Classic rest frame; the Classic rendering used for comparison is the source and the parity table (scorer column only when `namesScorers`, `.not-recorded` dash otherwise, caption `:176-182`).

## Coverage added (E = equal at the stated level, F = finding)

| Instance | Width | FR | SD | CA | Note |
|---|---|---|---|---|---|
| aflw-home | 834 | E | E | E | h1 `Since 2017`, tiles 960/710/11/29,878, vault 6 rows, record of the week 108/107/106/105/103, 6 browse cards incl. the AFL card (Classic-equal), 2022 notice with `2 of 108 fixtures` present, footer. Vault matches are a random draw per capture (the first row `Hawthorn v Narrm 11-70` is the same in Classic, FR and CA); `Carlton v Euro-Yroke 48-2` in CA looked truncated, native crop `c3-crop-834-home-ca-vault.png`, checked against Classic Season Six results (`19 Feb 2022 R7 Carlton 7.6 (48) - 0.2 (2) Euro-Yroke`): a real score, not a clip |
| aflw-clubs | 834 | E | E | E | 18 clubs, PREM `3,2,2,1,1` then `—` for zero in FR/SD/CA (Classic clips before PREM at rest, same scroll mechanism; 1440 Classic viewed in continuation 1), FOR/AGAINST equal, caption present |
| aflw-club-mel | 834 | E | E | E | strip 103/73/70.9/13/1; 11 season rows 2026..2017, conference `—` and `B` (2020), ladder, played, W-D-L, `%`, Premier on `2022 (Season 7)` only; players table Libby Birch 106/1/1,134/290/217 down to Mia Austin 31/26/172/51/96, goals `0` stays 0 (Charlotte Wilson, Gabrielle Colvin, Ashleigh Guest) in all four |
| aflw-seasons | 834 | E | E | E | 11 seasons, `No premiership awarded` 2026 and 2020, `2 / 108`, `75 / 77`, Season Six and Seven labels; STATUS `In progress` (2026) / `Complete` at `-max` in FR, SD, CA |
| aflw-season-2020 | 834 | E | E | E | abandoned notice, Conference A and B ladders (7 each, same clubs, order, `%`, PTS `20..0` and `24..4`, Richmond PTS `0`, D `0` stays 0), results with margin `N pts` and `Draw` (22 Feb 2020 Gold Coast v Brisbane), SF rows, leaders collapsed |
| aflw-match-2017-gf | 834 | E | E | E | subtitle, notice (`absent rather than recorded as zero`), 2 x 22-player sheets, `-7` metres (Anne Hatchard, FP 12) present in FR/SD/CA and equal to Classic 1440 (native crop `c3-crop-1440-m2017-negmetres.png`: `-7`, `12`; Rhiannon Metcalfe HO `15`, metres `90`, FP `27`), no attendance/umpire/award cell, scoring panel collapsed `24 scores` |
| aflw-match-post-2021 | 834 | E | E | E | `9.2 (56)` v `2.4 (16)`, margin 40, notice, 2 x 21-player sheets, `17 scores` collapsed, no scorer column visible |
| aflw-player-long-career | 834 | E | E | E | totals 108/16/2,208/20.4/2; career totals with hitouts `1` / `0.0`, metres 24,673 / 228.5, fantasy 8,661 / 80.2; playing record `5 Feb 2017`, `29 Nov 2025`, `76-2-30`, 19, 2, 2, 43; season-by-season 10 rows incl. `(Season 6)`/`(Season 7)`; match log first 25 rows, pager `1-25 of 108`, shared-slug notice |
| aflw-ms-results | 834 | E | E | E | `114 matching`, `Margin <= 5 - Result: Decided` filter line, form fields (Margin min/`5`, Season, Venue, Club list, Result `Decided`, Sort), results columns and `N pts` margins equal; FR/CA scroll the right columns as in Classic |
| aflw-venues | 834 | E | E | E | 62 grounds, seasons spans (`2022 (Season 6)-2025`, `2020`, `2017-2026`), match counts equal row by row |
| aflw-home | 390 | E | E | E | tiles, vault (random draw), record of the week, 6 browse cards, notice, footer; FR and CA rest frames carry the known open nav at the top (navSwap, F-S4v-fr-360-01 and the capture-order ruling), Classic and SD carry the full-page fixed tab bar mid-page (capture artifact) |
| aflw-match-post-2021 | 390 | E | E | E | `kan` (North Melbourne) team sheet at `-max` (FR shows HO/METRES/FP only, SD and CA also M and T): T/HO/METRES/FP equal to the Classic 1440 native crop (tackles 3,11,3,3,1,5,0,3,3,2,4,6,2; HO `0` all; metres 441, 377, 366, 127, 294, 391, 221, 150, 139, 160, 166, 95, 119; Kim Rennie HO `14`, metres 28, FP 57); scoring progression at `-max`: columns Quarter, Score, Progressive and no scorer column in FR, SD, CA; no `—`/`n/r` cell invented |
| aflw-match-2017-gf scoring progression | 390 | E | E | E | `-max` frames: scorer column present, named scorers keep names; the blank 2017 scorer shows the design's not-recorded marker (FR hatched `n/r`, SD hatched `n/r`, CA hatched chip, partly scrolled) on the same four rows in all three (events `2.0-2.4`, `2.0-2.6`, `2.1-2.7`, `2.1-3.8`); never `0`. Classic's panel is collapsed at rest, so it is compared to the source (`:204-208`: `—` span in the scorer cell for a blank name), not a frame |
| aflw-player-long-career | 390 | E | E | E | season-by-season `-mid` (W-D-L, goals `0` for 2017 and 2020, disposals) and `-max` (marks, tackles, finals `0` for 2019) equal to the Classic 1440 native crop; match log `-mid`/`-max` first 15 rows: result, G/B/K/H/D/M/T/METRES equal to Classic 1440 |
| aflw-club-mel players table | 390 | E | E | E | `players-max` (disposals, marks, tackles) and `players-mid` (games, goals incl. `0` for Charlotte Wilson, Gabrielle Colvin, Ashleigh Guest) equal to Classic 1440 |
| aflw-season-2020 ladder B, results | 390 | E | E | E | ladder B at `-max` and `-mid`: Walyalup 24, Carlton 20, Narrm 16, Collingwood 16, Euro-Yroke 8, Western Bulldogs 4, Waalitj Marawar 4; D `0` stays 0, `%` 154.7 ... 32.1; results `-mid`/`-max`: score, `N pts` margin, `Draw`, venue equal; SD `-mid`/`-max` element frames show the design's fixed bottom tab bar over the table (capture overlay, not table content) |
| aflw-clubs | 390 | E | E | E | `clubs-mid`: PLAYED, W-D-L, WIN % equal (107, 74-1-32, 69.2 ... ); FINALS and PREM at `-max` already covered in continuation 2 |
| aflw-players | 390 | E | E | E | `players-mid`: SPAN, GAMES, GOALS equal to Classic 1440 (Ally Anderson 108/16, Libby Birch 106/1, Sarah Allan 95/`0`, Kate Hore 94/106); CA's goals column is half clipped in the mid frame by the scroll position (reachable at `-max`, continuation 2) |

## Findings

No new finding. F-S4v-e5-01 and -02 remain LOW per the orchestrator ruling. No CRIT, HIGH or MED in this continuation.

INFO (a): at 390 the vault, home and record rows come from a random draw (the page itself says so), so vault rows differ between captures and between Classic and the designs; not a data difference. (b) The SD `-mid`/`-max` element frames at 390 for the season-2020 results, player match log and ladders show the design's fixed bottom tab bar drawn over the lower part of the table capture (the same artifact seen in Classic's full-page frames); it overlays rows, it does not alter any cell. (c) At 834, hidden-by-scroll columns in all four renderings (Classic included) are again identity-first columns only, and every nullable column checked (PREM, Premier, W-D-L, ladder `%`, margin, venue span, metres incl. `-7`, goals `0`) is equal at `-max`/`-mid`. (d) Negative metres `-7` (2017 final) is now located in every rendering and equal to Classic; it was previously proved only by the automated E5.

## Sheets viewed (continuation 3)

834: `c3-834-home-0`, `c3-834-home-1650`, `c3-834-clubs-0`, `c3-834-clubs-900`, `c3-834-clubmel-0`, `c3-834-clubmel-1700`, `c3-834-seasons-0`, `c3-834-seasons-max`, `c3-834-s2020-250`, `c3-834-s2020-1500`, `c3-834-m2017-0`, `c3-834-m2017-1500`, `c3-834-mpost-0`, `c3-834-mpost-1500`, `c3-834-plc-150`, `c3-834-plc-1500`, `c3-834-msr-300`, `c3-834-venues-300`; crops `c3-crop-834-home-ca-vault`, `c3-crop-1440-mpost-nm`, `c3-crop-1440-m2017-negmetres`. 390: `c3-390-home-450`, `c3-390-home-b`, `c3-390-home-c`, `c3-390-mpost-scoring`, `c3-390-mpost-ts`, `c3-390-m2017-scoring-max`, `c3-390-plc-sbs`, `c3-390-plc-ml`, `c3-390-plc-mid`, `c3-390-clm-players-max`, `c3-390-clm-players-mid`, `c3-390-s2020-ladderB`, `c3-390-s2020-results`, `c3-390-clubs-mid`, `c3-390-players-mid`. Built but not viewed: `c3-834-s2020-2700`, `c3-834-plc-2700`, `c3-834-msr-1700`, `c3-834-venues-1500`. Scratch probes viewed: `t-six.png`, `t-plc1440.png`, `t-clm1440.png`.

## Not covered (exact)

- 834 lower strips of season-2020 (y2700, tail of results/leaders), player-long-career (y2700, match-log tail and pager), ms-results (y1700) and venues (y1500, tail rows after the first 40) were built, not viewed; the first 40 to 50 rows of each table and every notice were. Venue null spans (`aflw-venues` rows with no span) are not located.
- 390: `match-post-2021` Brisbane (`brl`) team sheet and both post-2021 team sheets' `-mid` frames (only `kan-max` viewed); `club-mel` season-by-season `-mid`; the `scoring-progression-mid` frames (the `-max` frames show the same rows); `ladder-B` and `results` `-mid` beyond the first 30 rows; `leaders-*` frames; every non-primary instance at 834 and 390 (empty, filtered, error, player sparse); dark mode.
- Still not located in any rendered frame: club 2026 null ladder/played, season 2020 null club name/percentage, player sparse debut/last match dates, venue null spans, negative metres `-3`, `-2`, `-15` (`aflw-match-negative-post-2021`, no 834/390 sheet). They are proved only by the automated E5.
- Classic's `Scoring progression` scorer cell was compared with the source and parity table, not a Classic frame, because Classic's panel is collapsed at rest.
