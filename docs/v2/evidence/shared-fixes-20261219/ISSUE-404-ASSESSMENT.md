# ISSUE-404 read-only data assessment and owner decision table

Assessment date: 19 December 2026. Author: afldb-worker D1 (read-only). Scope: AFLDB-ISSUE-404 (`issues.md`, "Stored Hall of Fame and coach data that reads wrongly on the page"). Findings F-R3v-x-05, F-R3v-w-03, F-R3v-w-05, F-R3v-z-04, F-R3v-y-04, F-R3v-y-07 (observed text and route: `issues/closed/AFLDB-ISSUE-388-evidence/p6/results/r3-view-138.md`, `r3-view-141.md`, `r3-view-142.md`, `r3-view-143.md`; dispositions `DISPOSITIONS-20261217.md:274-279`).

No data, code, issue ledger or service was changed. External sources were NOT checked (no web access): every external check below is PENDING (main session).

## 1. Method

- Read-only SELECTs on `afldb_dev` as the app role (`afldb_app`) over SSH to the DEV host. First statement of the session `SET default_transaction_read_only = on`, and the session option `default_transaction_read_only=on` was also set at connect time. The connection was verified read-only before any query (`current_setting('default_transaction_read_only') = on`). Credentials were read inside the host script and never printed. A throwaway wrapper lived in a scratch directory on the host, since removed.
- All exploratory queries were filtered by known ids or names and returned small result sets; aggregates were used for blast-radius counts. int8 counts were cast `::int`.
- Repository reads (worktree `afldb-shared-fixes-20261219`): render path, query, importer, the checked-in Hall of Fame source CSV, the AFL Tables coaches snapshot manifest and parsed CSV.
- Queries run (descriptions, not credentials): HoF rows by name/id; HoF rows sharing a `player_id`; unordered-range scan by regexp on `playing_career`; parenthetical/letter scan on `playing_career` and `club_name_raw`; run-together club scan; HoF linked-name vs `players.display_name` comparison; `aflw.players` name join count; coaches with no `match_coaches` row; `coaches.source_games_coached` vs counted `match_coaches`; unassigned match sides by season; North Melbourne 1940 per-match coach rows; `players`/`coaches` surname scan for `^O[A-Z]`, `^D[A-Z]`, any apostrophe; alias apostrophe scan; `data_overrides` count for coaches.
- Environment caveat: DEV is not evidence for production semantics (DEV differs from PROD for 2026 coach assignments, see section 6). Production was not accessed.

## 2. Where each finding renders and where the data came from

Hall of Fame (all four HoF findings):
- Page: `src/app/hall-of-fame/page.tsx` (query call lines 60-64; Legends table 98-155, Career cell line 146; All inductees table 157-224, Legend tag line 204, Club cell 213, Career cell 217). The Classic page is a pass-through: it prints `clubNameRaw` and `playingCareer` verbatim; the three site designs do the same (`footy-record/pages/HallOfFame.tsx:34-35`, `club-archive/pages/hof-tables.tsx:160-166`, `stats-desk/pages/sd-p4-awards.tsx:313-314`).
- Query: `src/db/queries/awards.ts:350-383` `listHallOfFame` (reads `hall_of_fame` where `status = 'active'`; no transformation of club or career text). The AFLW link is a name-only join `awards.ts:366, 375-379` (see X-3).
- Club formatter: `src/lib/format.ts:330-341` `formatHallOfFameClub` (returns the raw text; appends " (AFLW)" only when an AFLW slug matches and the text lacks it).
- Importer: `tools/migration/import_awards.py:2275-2339` `import_hall_of_fame` reads ONLY the checked-in manifest `data/awards/hall-of-fame.csv` via `tools/migration/hall_of_fame.py:163-353` and writes `club`, `playing_career`, `note` verbatim (`import_awards.py:2294-2302`). Natural reload key `(name, inducted_year)` (`hall_of_fame.py:319`, `import_awards.py:2314-2329`). The importer therefore does NOT transform these strings: the stored value equals the CSV value (verified for hof:10, 48, 51, 64, 87, 263, 286, 287, 313, 317, 327). The CSV is a bootstrap extract of the legacy `afldb_dev.hall_of_fame` (343 rows, provenance `wikipedia`; `hall_of_fame.py:8-13, 58-65`), so any defect predates the repository importer.
- Documentation of the intended shape: `docs/data-dictionary.md:207-209` ("Australian Football Hall of Fame; 34 Legends").

Coaches:
- Page: `src/app/coaches/page.tsx:36-38` ("N people have coached a VFL/AFL match."), metadata line 18-20; the three designs repeat the sentence (`club-archive/pages/CoachesIndex.tsx:40`, `footy-record/pages/CoachesIndex.tsx:37`, `stats-desk/pages/CoachesIndex.tsx:37`).
- Query: `src/db/queries/coaches.ts:725-745` `listCoaches`: `coaches LEFT JOIN match_coaches`, `count(mc.match_id)::int AS games`, so a coach with no assignment row shows `0`, not a missing value.
- Importers: `tools/migration/import_match_coaches.py:9-50` (every coach index page is upserted "whether or not the column names them yet", lines 43-45; games per coach are always derived from `match_coaches`; the page's own Games Coached is kept as `coaches.source_games_coached` cross-check evidence, line 47-49); `tools/migration/add_match_coaches_2026.py:1-25` (ISSUE-333 narrowly additive 2026 writer: 436 sides). Names come from the AFL Tables coaches snapshot `docs/rebuild-manifests/afltables_coaches/coaches-20260905.json` and `data/sources/afltables/coaches/coaches-20260905/parsed/`.

## 3. Hall of Fame findings

### F-R3v-x-05 Peter Hudson (and others) career ranges out of order

Record: `hall_of_fame.id = 87`, `name = 'Peter Hudson'`, `category = 'player'`, `inducted_year = 1996`, `is_legend = true`, `legend_year = 1999`, `player_id = 10545` (`link_status_value = unique`), `club_name_raw = 'Hawthorn | New Norfolk | Glenorchy'`, `state = 'Victoria'`, `playing_career = '1967-1974, 1963-1966, 1975-1976, 1978-1979, 1981'`, `import_batch_id = 21`, CSV `hof:87` (identical).

Evidence and mechanism: the range groups follow the CLUB order in `club_name_raw` and the games(goals) triplets in `notes`, not chronology. Barry Cable (id 10): clubs `Perth | North Melbourne | East Perth`, notes `225 (325), 115 (133), 43 (50)` (one triplet per club), career `1962-1969, 1971-1973, 1970, 1974-1977, 1978-1979`. The Hall of Fame source table is club-ordered; the extract flattened each club's seasons into one comma list with no club label, so the list reads out of order and cannot be matched to a club. Observation outside the finding: `players.final_season` for player 10545 is 1977 while no range in the string covers 1977 (the string stops `1975-1976, 1978-1979, 1981`); this needs the source check, it is not asserted as an error.

Classification: source data (verbatim from the Wikipedia-derived extract) combined with a presentation gap (the page prints club-ordered ranges under a bare "Career" heading with no club tie). Not an importer transformation.

Genuine defect or legitimate exception: legitimate source ordering that reads as a defect. Not wrong data; ambiguous presentation.

Blast radius (read-only): 46 of 278 active HoF rows that carry a career string have ranges whose start years are not ascending (ids 10, 28, 39, 44, 48, 51, 52, 66, 72, 73, 79, 87, 98, 104, 106, 109, 124, 133, 152, 155, 156, 174, 175, 176, 178, 181, 194, 195, 204, 207, 210, 213, 218, 225, 229, 231, 234, 235, 251, 252, 257, 265, 269, 276, 290, 296). Related format irregularities in the same column: three rows abbreviate end years to two digits (ids 95 Roy Cazaly, 265 Robert Wiley, 276 Mark Williams); id 109 Wels Eicke has overlapping ranges (`1909-1924, 1926, 1925-1926`); no range has end before start.

Recommended correction (owner chooses one):
- A (recommended, no data change): add a column caption or footnote on the HoF career column in the four renderers: "career spans are listed in the order of the clubs shown". Presentation-only, reversible, preserves source fidelity.
- B (data): rewrite `playing_career` of the 46 rows into chronological order. UPDATE described only: for each id, re-sort the comma list by start year and keep the same multiset of ranges. Loses the club-order relationship that currently ties ranges to `club_name_raw` and `notes`, and diverges from the source table.
- C (structural, not recommended now): store per-club spans in a table. New schema, out of scope for a data-question issue.

Validation needed: A: render check on `/hall-of-fame` in Classic and the three designs (Visual Evidence Mandate applies, a UI copy change). B: before/after diff of the 46 rows asserting the multiset of ranges is unchanged and no other column changed; no test change expected; HoF CSV and DB must stay in sync (see section 7).

### F-R3v-w-03 Debbie Lee and Erin Phillips clubs without a separator

Records:
- `hall_of_fame.id = 263` Debbie Lee, `inducted_year = 2021`, `category = player`, `link_status_value = unmatched` (`notes = 'no player with this name · 302'`), `club_name_raw = 'East Brunswick Scorpions (VWFL) St Albans Spurs (VWFL)'`, `playing_career = '1991-2014'`, CSV `hof:263`.
- `hall_of_fame.id = 287` Erin Phillips, `inducted_year = 2025`, `category = player`, `unmatched`, `club_name_raw = 'Adelaide (AFLW) Port Adelaide (AFLW)'`, `playing_career = '2017-2022 (S6) 2022 (S7)-2023'`, CSV `hof:287`.

Evidence: every other multi-club row uses ` | ` (141 active rows contain ` | `). A scan for `\) +[A-Z]` (a parenthetical tag followed by a space and a capital) finds exactly these two rows. The importer and renderer add no separator; the stored text is the CSV text.

Classification: imported data (legacy extraction lost the separator where each club name ends in a parenthetical tag); stored value is verbatim to the CSV, so a data correction not a render fix.

Genuine defect: yes (low). A reader can take each as one club name.

Blast radius: 2 rows of 318 non-null club strings (25 rows have no club; 177 are single-club). 19 rows carry a parenthetical tag in the club or career text; only these two are run together.

Recommended correction: UPDATE (described, not executed) id 263 `club_name_raw` to `East Brunswick Scorpions (VWFL) | St Albans Spurs (VWFL)` and id 287 to `Adelaide (AFLW) | Port Adelaide (AFLW)`. Preferred route: edit the CSV rows `hof:263` and `hof:287` and reload, because `(name, inducted_year)` is unchanged so the reload updates in place and no key changes; alternative: admin Hall of Fame correction (replayed by `replay_admin_overrides(pg, "hall_of_fame")`, `import_awards.py:2332`, `common.py:3339-3560`). A render-side split on `) ` is brittle and not recommended. Which club each season belongs to must come from the source (see decision table).

Validation: after change, scan again for `\) +[A-Z]` (expect 0 rows); both rows still carry `(AFLW)` so `formatHallOfFameClub` output is unchanged for id 287; `hall_of_fame.py` validator and row count unchanged (343); visual check of the two rows.

### F-R3v-w-05 Two careers carry short source notes

Records: id 286 Daisy Pearce `playing_career = '2017-2022 (season 7)'`, `club_name_raw = 'Melbourne (AFLW)'`, CSV `hof:286`; id 287 Erin Phillips `playing_career = '2017-2022 (S6) 2022 (S7)-2023'`, CSV `hof:287`.

Evidence: these are the only two careers (of 278) that contain letters or parentheses. The tokens read as AFLW season numbers (the AFLW has two seasons labelled in 2022); the extract kept the source annotation inline. Phillips' club order (Adelaide, then Port Adelaide) matches the ranges (`2017-2022 (S6)` then `2022 (S7)-2023`). Both rows are AFLW players unmatched to a VFL/AFL player (`notes = 'no player with this name'`); the page links them to the AFLW profile by name only (X-3).

Classification: source data (verbatim source notation), cryptic to a reader. Not an importer defect.

Genuine defect or legitimate exception: legitimate source notation, poor readability. The meaning ("S6/S7" = AFLW season 6/season 7) is inferred and PENDING external confirmation.

Blast radius: 2 rows.

Recommended correction (owner chooses): leave as is (accept), or normalise `playing_career` to `2017-2022` for Pearce and `2017-2022, 2022-2023` for Phillips and move the season-number detail to `notes`, or add a short footnote that "(S6)" means AFLW season 6. Do not delete the season detail without owner approval: it is the only record of which AFLW season the career ended in.

Validation: confirm the AFLW season numbers and the clubs against the external sources before any rewrite; re-render the two rows.

### F-R3v-z-04 Haydn Bunton Sr., John Kennedy Sr., Graham Farmer listed twice

Records (all `status = active`, `import_batch_id = 21`):

| Person | Inductee row | Legend-only row |
|---|---|---|
| Graham Farmer | id 42 `Graham 'Polly' Farmer`, player, inducted 1996, `is_legend = false`, player_id 5335 (`resolved`), club `East Perth | Geelong | West Perth` | id 313 `Graham Farmer`, `category = legend`, `inducted_year = NULL`, `is_legend = true`, `legend_year = 1996`, player_id 5335 (`unique`), CSV `hof:313` |
| Haydn Bunton Sr. | id 48 `Haydn Bunton Sr`, player, inducted 1996, `is_legend = false`, player_id 5744 | id 317 `Haydn Bunton Sr.`, legend, `inducted_year = NULL`, `legend_year = 1996`, player_id 5744, CSV `hof:317` |
| John Kennedy Sr. | id 64 `John Kennedy Sr`, coach, inducted 1996, `is_legend = false`, player_id 7600 (`resolved`) | id 327 `John Kennedy Sr.`, legend, `inducted_year = NULL`, `legend_year = 2020`, player_id 7600, CSV `hof:327` |

Evidence: the model is one row per person with `is_legend` and `legend_year` on the inductee row. 31 inductee rows carry the flag (legend_year is never earlier than inducted_year; 10 equal, 21 later). Exactly three Legend rows are separate rows with a NULL induction year, and they are exactly the three people whose Legend-list spelling differs from the inductee spelling (`Graham Farmer` vs `Graham 'Polly' Farmer`; `Sr.` vs `Sr`; `Sr.` vs `Sr`). `docs/data-dictionary.md:207-209` says 34 Legends; the flagged rows count 34 (31 on inductee rows plus these three), so the three Legend-only rows are the unmerged remainder of a name-matching step in the legacy extract. The "Legend without a year" the page shows is the `Inducted` column printing `—` because `inducted_year` is NULL on those rows (`hall-of-fame/page.tsx:187`); the Legends table prints `legendYear` correctly (line 140).

Classification: imported data / identity mapping (the legacy extract failed to join the Legend list to the inductee rows on name; the `hall_of_fame_active_name_uq` key is `(name, inducted_year)` so the differing spellings never collided). The Legend elevation itself is a real, separate honour with its own year (Kennedy Sr. 2020 vs inducted 1996): that data must be KEPT.

Genuine defect or legitimate exception: genuine defect in modelling (same person twice in All inductees, 343 listed vs 340 distinct people), not a legitimate two-honour listing, because the other 31 Legends are modelled on the inductee row. The legitimate part (different Legend year) is preserved by the correction.

Blast radius: 3 people, 3 duplicate rows. A `player_id` shared by more than one active HoF row occurs in exactly three groups (5744: ids 47, 48, 317; 5335: ids 42, 313; 7600: ids 64, 327). The Haydn Bunton group contains a further problem, X-1. No other pair matches by normalised name (ignoring dots and apostrophes).

Recommended correction (UPDATE described, not executed): (1) set `is_legend = true`, `legend_year` = 1996 on id 42, 1996 on id 48, 2020 on id 64; (2) void the three Legend-only rows (313, 317, 327) with `status_reason` via the admin lifecycle (`src/app/admin/awards/LifecyclePanel.tsx`), which keeps the audit trail; or remove them from `data/awards/hall-of-fame.csv` (renumber the `hof:<n>` sequence, `EXPECTED_TOTAL` 343 to 340 and `EXPECTED_NULL_INDUCTED_YEAR` 45 to 42 in `hall_of_fame.py:62-63`, and accept the importer's "old key gone" stop for decided rows, `import_awards.py:2304-2307`). Preferred: admin route plus a matching CSV edit so a later reload agrees.

Validation: after the change active rows 343 to 340 (or 343 with 3 void), legend-flagged rows stay 34 (Legends table unchanged: same names, same years), no active `player_id` appears twice except through X-1, `/hall-of-fame` Legends and All inductees tables, and the player pages for ids 5335, 5744 and 7600 (honours list) before and after.

## 4. Additional findings (outside the six ids, found while assessing)

### X-1 Haydn Bunton Jr (id 47) is linked to the player record of Haydn Bunton Sr.

`hall_of_fame.id = 47`, `name = 'Haydn Bunton Jr'`, `category = coach`, `inducted_year = 1996`, `player_id = 5744`, `link_status_value = unique`, `club_name_raw = 'Norwood | Launceston | Swan Districts | Subiaco | South Adelaide | Sturt'` (no VFL/AFL club), CSV `hof:47`. `players.id = 5744` is `Haydn Bunton`, born 1911, seasons 1931-1942 (this is the Sr. record; rows 48 and 317 link to the same id). There is no separate Jr row in `players` (only one player matches `%bunton%`). Classification: identity mapping defect (a different person linked by name to the Sr. record). Public effect: the Jr row's name links to the Sr player page on `/hall-of-fame`, and the Sr. honours list may include the Jr row. The other 10 name-mismatched linked rows are nickname or suffix variants (Albert/Bert Chadwick, Carji/Edward Greeves, Polly Farmer, Gary Ablett Sr/Jr, Austin Robertson Jr, Kennedy Sr) and are not mislinks. Whether Jr ever played VFL/AFL is PENDING external check; if not, the correct state is `unmatched` with `player_id` NULL. Correct through the player-link admin decision workflow (not a raw UPDATE, to keep the link-review audit trail). Grade MED (identity of a public link wrong).

### X-2 Apostrophe loss is database-wide, not four coaches (previously noted)

See section 5, F-R3v-y-07. Already recorded in `issues.md:4337-4339` (ISSUE-075: "AFLDB stores many surnames without their apostrophe ... deserve a separate data fix").

### X-3 AFLW link on the HoF page is name-only

`src/db/queries/awards.ts:366, 375-379` joins `aflw.players` on `lower(trim(display_name)) = lower(trim(h.name))` and takes the first slug by sort order for a HoF row with no `player_id`. Today it matches exactly two rows (Daisy Pearce, Erin Phillips), each with one same-named AFLW player (`n_same_name = 1`), so the current output is correct. It is a latent name-only identity link (against "never names alone") that would mislink on a future same-name AFLW player. Grade LOW; no action in this issue.

## 5. Coach findings

### F-R3v-y-04 Jim Adamson, Josh Carr, Josh Fraser show 0 games

Records (`coaches` table, snapshot label `coaches-20260905`, `import_batch_id = 11`, `source_id = 10`):

| id | display_name | player_id | source_games_coached | counted `match_coaches` rows |
|---|---|---|---|---|
| 243 | Josh Carr | 7855 (unique) | 23 | 0 |
| 293 | Josh Fraser | 7868 (unique) | 15 | 0 |
| 315 | Jim Adamson | 6962 (unique) | 11 | 0 |

Evidence, Carr and Fraser: DEV holds 218 matches for 2026 and 0 `match_coaches` rows for season 2026 (436 sides missing). `add_match_coaches_2026.py:19-20` is the reviewed 436-assignment writer; `CHANGELOG.md:935` records it was applied on PRODUCTION on 2026-11-04 ("`match_coaches` 32,034 to 32,470; 2026 sides without a coach 436 to 0 ... Josh Carr shows 23 games and Josh Fraser 16 (both were 0)"; `CHANGELOG.md:948`; `blockers.md:111` records the production row "Josh Carr, 2026, 23 games"). DEV has not had that write. 17 coaches on DEV show a gap of 15-24 games between `source_games_coached` and counted games, all 2026-sized. The DEV zero for Carr and Fraser is therefore an environment divergence, not a defect in production data.

Evidence, Adamson: the AFL Tables coach page records Adamson at North Melbourne, 1940, 11 games, 2 wins 9 losses (`data/sources/afltables/coaches/coaches-20260905/parsed/coach_pages.csv:316`, `coaches_index.csv:316`; manifest `coaches-20260905.json:3548-3555`). In the DB the North Melbourne 1940 sides for rounds 8-18 (match ids 3815, 3818, 3828, 3830, 3840, 3843, 3851, 3854, 3862, 3870, 3876; 15 June to 31 August 1940) have no `match_coaches` row, while rounds 1-7 are assigned to Len Thomas (7 games, equal to his source count). So the 11 missing sides equal Adamson's 11 games exactly. The per-match source (fitzRoy `Coach` column) evidently does not name him for those sides (raw fitzRoy tar is not in the worktree, so the source side is inferred, not read); the importer fails closed on an unmapped string and never invents an assignment. This is a pre-existing gap also acknowledged in code: `src/db/queries/grid-solver.ts:1027-1031` ("`coaches.player_id` alone ... returns 368 people, 3 of whom never coached a match").

Classification: Carr and Fraser: imported data absent on DEV (environment divergence; PROD fixed by ISSUE-333). Adamson: genuine imported-data gap (assignment rows not present), and for all three a presentation issue: `listCoaches` (`coaches.ts:736`) turns "no assignment rows" into `0` ("not recorded" shown as zero, against the NULL rule) under a sentence that claims everyone listed coached a match (`page.tsx:37`).

Genuine defect or legitimate exception: Adamson genuine data gap (11 sides); Carr/Fraser an artefact of DEV state (not defect on PROD, PROD value PENDING read-only confirmation by main session); the 0 display is a genuine presentation defect for any coach with source games but no assignments.

Blast radius: 3 of 386 coaches have 0 assignments (383 have at least one). 22 coaches differ between `source_games_coached` and counted games: 17 are 2026-sized gaps (Beveridge, McRae, King, Clarkson, Lyon, Scott, Hardwick, Fagan, Longmuir, Nicks, Mitchell, Kingsley, Yze, McQualter, Cox, Carr, Fraser) and the rest (Solomon 12, B. Scott 11, W. Carter 11, Adamson 11, Voss 9) are partly 2026 and partly early-era sides without recorded coaches. Unassigned sides outside 2026: seasons 1897-1905 (all or most sides), 1906-1912, 1914, 1915, 1917-1919, 1921, 1922 and 1940 (11 sides, North Melbourne only); only the 1940 gap maps to a coach with source games.

Recommended correction:
- Carr and Fraser: no code change. Apply the already-reviewed ISSUE-333 2026 coach assignments to DEV through the same approved route, or accept DEV as lagging PROD. Confirm PROD shows 23 and 16 (PENDING).
- Adamson: after confirming the 11 sides externally, add 11 `match_coaches` rows (match ids above, North Melbourne club id, coach id 315) through a narrowly additive writer in the style of `add_match_coaches_2026.py` (or the admin match-coach override path, `095_coach_admin_overrides.sql` and `data_overrides` entity `match_coaches`). INSERT described only; needs owner approval and a source that names Adamson per match (AFL Tables match pages).
- Presentation (independent of the data): show "not recorded" (or hide the games figure) when a coach has `source_games_coached > 0` and no assignments, and reword the index sentence to "people on the AFL Tables coaches index" or filter to coaches with at least one assignment; either change touches `coaches.ts:732-745`, `coaches/page.tsx:37` and the three design copies. Owner decides which.

Validation: re-run the zero-assignment and `source_games_coached` vs counted queries (expect Adamson counted 11 equal to source 11; Thomas unchanged at 7); North Melbourne 1940 per-match view; coach page for id 315; index sentence render in Classic and the three designs; `tests/` suites that cover `listCoaches` and the grid-solver `has_coached` filter (the 368-person comment in `grid-solver.ts:1030` would change to 369 if Adamson gains rows).

### F-R3v-y-07 OBrien, ODonohue, ONeil, ODonnell have no apostrophe

Records (`coaches`):

| id | display_name | name_key | afltables_coach_path | player_id | source_games_coached |
|---|---|---|---|---|---|
| 350 | Paddy OBrien | OBrien, Paddy | coaches/Paddy_OBrien.html | 10180 | 2 |
| 368 | Gary ODonnell | ODonnell, Gary | coaches/Gary_ODonnell.html | 4738 | 1 |
| 270 | Peter ODonohue | ODonohue, Peter | coaches/Peter_ODonohue.html | 10597 | 18 |
| 363 | John ONeil | ONeil, John | coaches/John_ONeil.html | 7673 | 1 |

Evidence: the AFL Tables coaches snapshot itself spells these `OBrien, Paddy` (`coaches-20260905.json:3934`), `ODonohue, Peter` (:3054), `ONeil, John` (:4077) and `ODonnell, Gary` (:4132), so the importer copies the source spelling (`coaches.display_name`, `name_key`). Note id 363: the coach name is `John ONeil` (one L) while the linked player (7673) is `John ONeill` (two Ls; profile path `players/J/John_ONeill.html`), so for this person the problem is a spelling difference as well as the apostrophe.

Database-wide pattern, not four coaches: `players` has 0 display names containing an apostrophe and 202 display names with an `O[A-Z][a-z]+` word over 42 distinct `^O[A-Z]` surnames (OBrien 48, OConnor 14, OHalloran 13, ODonnell 12, OConnell 10, ONeill 9, OSullivan 9, OKeefe 8, OKeeffe 8, and so on) plus 2 `D` names (John DArcy, Massimo DAmbrosio); `player_name_aliases` has 0 aliases with `O'` (13,273 aliases in total); all four coaches are the only coaches matching `^O[A-Z]` and no coach name contains an apostrophe. `HoF` names show no such pattern. `issues.md:4244` and `issues.md:4337-4339` (ISSUE-075) already state the convention: matching ignores apostrophes (normalisation strips them) but "those display names are wrong on public pages and deserve a separate data fix".

Classification: source data convention (AFL Tables omits the apostrophe) carried through a name-preserving importer; not an importer defect. Matching is unaffected (normalisation strips the apostrophe from both sides).

Genuine defect or legitimate exception: a genuine display-name defect, with a policy dimension (project-wide: players, coaches, aliases and slugs).

Blast radius: 4 coaches; 202 players across 42 surnames (plus 2 `D`, plus possibly other apostrophe-bearing surnames such as `Dell'Olio` that a pattern cannot find). `coachSlug` (`src/lib/slugs.ts:34-40`) is derived from `display_name` at read time, so adding an apostrophe changes the coach slug to `paddy-o-brien`; the id in the URL stays authoritative, but cached or inbound URLs with the old slug must still resolve (check the `/coaches/[slug]` handler). Player slugs are stored and stay stable through a display-name correction (`slugs.ts:27-33`).

Recommended correction: decide the policy first (see decision table). If approved for coaches only: UPDATE `coaches.display_name`, `given_name`/`surname` (and `name_key` only if the importer's identity key is allowed to change; it must NOT, since `name_key` and `afltables_coach_path` are source identity) for ids 350, 368, 270, 363 through the admin coach identity override (`data_overrides`, `field_group = identity`, `095_coach_admin_overrides.sql`), which replays after a reload and keeps the source key untouched. Proposed displays (PENDING external check): `Paddy O'Brien`, `Gary O'Donnell`, `Peter O'Donohue`, and for id 363 `John O'Neill` (two Ls) only if the external check confirms the spelling. For players, a separate, larger data correction under ISSUE-075's note.

Validation: coach index and coach profile render for the four ids; slug and canonical URL behaviour; search for `o'brien`, `obrien` (NL and coach/player search both normalise); grid-solver and NL tests that name these people; `docs/rebuild-manifests` must not need to change (override only).

## 6. DEV versus PROD note

Carr and Fraser rows differ because the 2026 coach assignment write (ISSUE-333) is applied on PROD and not on DEV. Everything else in this document was measured on DEV and, because the Hall of Fame and coach import sources are checked-in manifests, is expected to match PROD; that equality is not verified (production not accessed).

## 7. Cross-cutting correction notes

- The Hall of Fame is reloaded from `data/awards/hall-of-fame.csv` with natural key `(name, inducted_year)`; any DB-only change that the CSV does not match is replayed only if made through the admin override framework (`replay_admin_overrides`, `common.py:3339-3560`). Keep CSV and DB in sync, or use the admin route and record it.
- No migration is needed for any recommendation (all are row-level data or presentation changes).
- Never delete a Legend elevation year, a career span or a club without a source check: these are historical facts, and "not recorded" must stay NULL.
- `hall_of_fame` has no `void` rows today (343 active); the lifecycle exists (`status`, `status_reason`, migration 101) for exactly the duplicate case.

## 8. DECISION TABLE

URL note: AFL Tables URLs under `/afl/stats/coaches/` are taken from the tracked snapshot manifest (`coaches-20260905.json`). The AFL Tables player, season and all Wikipedia/afl.com.au URLs are candidate addresses written without web access; they may need adjusting when the main session verifies them. Wikipedia is a secondary source only.

Classification key: SRC = source data; IMP = imported data (extract or importer transformation); IDM = identity mapping; PRES = presentation (render or query logic); ENV = environment divergence.

| id | finding | records | classification | genuine defect or legitimate exception | recommended correction | validation | external source URL(s) | external check status | owner decision needed |
|---|---|---|---|---|---|---|---|---|---|
| F-R3v-x-05 | Peter Hudson (and 45 more) career ranges not chronological | hall_of_fame 87 (hof:87) plus 45 more (ids listed in section 3); 46 of 278 careers | SRC + PRES (club-ordered ranges, no club tie) | Legitimate source ordering that reads as a defect (ambiguous presentation) | A: caption "listed in club order" (no data change, preferred); B: re-sort 46 `playing_career` strings; C: per-club structure (not now) | A: visual check in 4 designs; B: before/after multiset equality for 46 rows | https://en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame ; https://www.afl.com.au/hall-of-fame ; https://afltables.com/afl/stats/players/P/Peter_Hudson.html | PENDING (main session) | Choose A, B or C; also whether Hudson's missing 1977 needs a source fix |
| F-R3v-w-03 | Debbie Lee, Erin Phillips clubs without separator | hall_of_fame 263 (hof:263), 287 (hof:287) | IMP (separator lost in legacy extract; stored = CSV) | Genuine defect (low) | UPDATE `club_name_raw` to `East Brunswick Scorpions (VWFL) \| St Albans Spurs (VWFL)` and `Adelaide (AFLW) \| Port Adelaide (AFLW)`; CSV edit + reload preferred (key unchanged) | Re-scan `\) +[A-Z]` expect 0; row count stays 343; visual check | https://en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame ; https://www.afl.com.au/hall-of-fame ; https://en.wikipedia.org/wiki/Debbie_Lee_(footballer) ; https://en.wikipedia.org/wiki/Erin_Phillips_(footballer) | PENDING (main session) | Approve the two UPDATEs after the source confirms the club split and order |
| F-R3v-w-05 | Two careers carry short source notes "(season 7)", "(S6) ... (S7)" | hall_of_fame 286 (hof:286), 287 (hof:287) | SRC (AFLW season-number notation) | Legitimate source notation, cryptic | Leave; or normalise to year ranges and move season detail to `notes`; or footnote "(S6) = AFLW season 6" | Confirm AFLW season numbers and clubs externally before any rewrite; re-render 2 rows | https://en.wikipedia.org/wiki/Daisy_Pearce ; https://en.wikipedia.org/wiki/Erin_Phillips_(footballer) ; https://www.afl.com.au/aflw ; https://en.wikipedia.org/wiki/2022_AFL_Women%27s_season_seven | PENDING (main session) | Leave, normalise or footnote |
| F-R3v-z-04 | Bunton Sr., Kennedy Sr., Farmer each listed twice | Farmer 42 + 313; Bunton Sr 48 + 317; Kennedy Sr 64 + 327 (CSV hof:313, 317, 327 are the Legend-only rows) | IMP + IDM (Legend list not joined to inductee rows; spellings differ) | Genuine defect (same person twice; 343 rows vs 340 people); the Legend years themselves are real and must be kept | Set `is_legend`/`legend_year` on 42 (1996), 48 (1996), 64 (2020); void Legend-only rows 313, 317, 327 via admin lifecycle (or drop from CSV, renumber, EXPECTED_TOTAL 340) | Active rows 340 (or 343 with 3 void); legend-flagged rows stay 34; Legends table identical; no duplicate `player_id` except X-1; player pages 5335, 5744, 7600 | https://www.afl.com.au/hall-of-fame ; https://en.wikipedia.org/wiki/Australian_Football_Hall_of_Fame ; https://en.wikipedia.org/wiki/Polly_Farmer ; https://en.wikipedia.org/wiki/Haydn_Bunton_Sr. ; https://en.wikipedia.org/wiki/John_Kennedy_Sr._(Australian_footballer) | PENDING (main session) | Approve the merge and route (admin lifecycle vs CSV); confirm Legend years 1996, 1996, 2020 |
| F-R3v-y-04a | Josh Carr, Josh Fraser 0 games | coaches 243 (source 23), 293 (source 15); 2026 sides: 0 of 436 on DEV | ENV (2026 coach assignments applied on PROD by ISSUE-333, not on DEV) | Not a defect on PROD (per CHANGELOG.md:935); DEV lag | None in code; apply the reviewed 2026 assignments to DEV or accept the lag | Re-run zero-assignment query on DEV after apply; PROD read-only probe shows Carr 23, Fraser 16 | https://afltables.com/afl/stats/coaches/Josh_Carr.html ; https://afltables.com/afl/stats/coaches/Josh_Fraser.html ; https://afltables.com/afl/stats/coaches/coaches_idx.html | PENDING (main session; PROD confirmation also main session) | Apply to DEV or accept |
| F-R3v-y-04b | Jim Adamson 0 games | coaches 315 (source 11); North Melbourne 1940 matches 3815, 3818, 3828, 3830, 3840, 3843, 3851, 3854, 3862, 3870, 3876 have no match_coaches row | IMP (per-match assignment absent) + PRES (zero shown for "not recorded"; sentence overstates) | Genuine data gap (11 sides) and genuine presentation defect | Add 11 `match_coaches` rows (coach 315) via a narrowly additive writer or admin override, after external confirmation; and show "not recorded" instead of 0, or reword/filter the "people have coached a match" sentence | Zero-assignment query returns 0 coaches; Adamson counted 11 equals source 11; Thomas stays 7; coach page 315; Classic + 3 designs index sentence; grid-solver `has_coached` count | https://afltables.com/afl/stats/coaches/Jim_Adamson.html ; https://afltables.com/afl/seas/1940.html ; https://en.wikipedia.org/wiki/Jim_Adamson | PENDING (main session) | Approve data insert; choose presentation rule (not recorded vs filter vs reword) |
| F-R3v-y-07 | OBrien, ODonohue, ONeil, ODonnell lack apostrophe | coaches 350, 270, 363, 368 (players 10180, 10597, 7673, 4738); database-wide: 202 players, 42 surnames | SRC (AFL Tables spelling) carried through a name-preserving importer | Genuine display defect (project-wide convention; matching unaffected) | Policy decision first. Coaches only: identity override of `display_name`/names for 4 ids (not `name_key`); proposed `Paddy O'Brien`, `Gary O'Donnell`, `Peter O'Donohue`, `John O'Neill` (id 363 spelling needs confirming: stored `ONeil`, linked player `ONeill`); players handled under ISSUE-075's note | Render 4 coach pages; slug change (`coachSlug` derives from name) and canonical URL; search normalisation for `o'brien`/`obrien`; tests naming these people | https://afltables.com/afl/stats/coaches/Paddy_OBrien.html ; https://afltables.com/afl/stats/coaches/Peter_ODonohue.html ; https://afltables.com/afl/stats/coaches/John_ONeil.html ; https://afltables.com/afl/stats/coaches/Gary_ODonnell.html ; https://afltables.com/afl/stats/players/J/John_ONeill.html ; https://en.wikipedia.org/wiki/Paddy_O%27Brien_(footballer) | PENDING (main session) | Decide: coaches only or all names; approve exact spellings; accept coach slug change |
| X-1 | Haydn Bunton Jr (row 47) linked to Sr.'s player record | hall_of_fame 47 (hof:47, coach, player_id 5744, `unique`); players 5744 Haydn Bunton b.1911, 1931-1942 | IDM (wrong player linked by name) | Genuine defect (MED: wrong identity on a public link) | Via player-link admin decision: unlink to `unmatched`, `player_id` NULL, if Jr never played VFL/AFL | Link count change: id 5744 shared by 2 rows after merge of F-R3v-z-04; Jr row no longer links to /players/haydn-bunton; audit row written | https://www.afl.com.au/hall-of-fame ; https://en.wikipedia.org/wiki/Haydn_Bunton_Jr. ; https://en.wikipedia.org/wiki/Haydn_Bunton_Sr. | PENDING (main session) | Approve unlink after external check |
| X-3 | AFLW HoF link joins on name only (`awards.ts:366, 375-379`) | 2 rows affected today (286, 287), both single-name matches | PRES/IDM (latent) | Latent risk, no current error | None now; record as a hardening note | n/a | n/a | n/a | None (LOW) |

## 9. Blast-radius counts (read-only)

| Query | Count |
|---|---|
| HoF active / void rows | 343 / 0 |
| HoF rows with a career string | 278 |
| HoF careers with non-ascending range starts | 46 |
| HoF careers with letters or parentheses | 2 |
| HoF club strings run together (`\) +[A-Z]`) | 2 |
| HoF rows with ` \| ` clubs / single or unseparated / no club | 141 / 177 / 25 |
| HoF rows with a parenthetical tag in club or career | 19 |
| HoF careers with two-digit end years | 3 |
| HoF Legend-flagged rows (on inductee rows / Legend-only) | 34 (31 / 3) |
| HoF Legend year before induction year | 0 |
| `player_id` shared by more than one active HoF row | 3 players, 7 rows |
| HoF linked rows whose name differs from the player name | 11 (1 mislink: id 47) |
| Coaches total / with at least one assignment / with zero | 386 / 383 / 3 |
| Coaches where `source_games_coached` differs from counted | 22 (17 are 2026-sized) |
| 2026 matches / 2026 `match_coaches` rows on DEV | 218 / 0 |
| Coaches matching `^O[A-Z]` / any apostrophe | 4 / 0 |
| Players with `O[A-Z][a-z]+` display words / distinct `^O[A-Z]` surnames / `D` names / apostrophe names | 202 / 42 / 2 / 0 |
| `player_name_aliases` with `O'` / total | 0 / 13,273 |
| `data_overrides` for entity `coaches` | 2 (inactive ISSUE-159 test rows, unrelated) |

## 10. Edits and artefacts

- This file is the only repository file written. `node .phaneslight/scripts/cli.js new-file docs docs/v2/evidence/shared-fixes-20261219/ISSUE-404-ASSESSMENT.md ...` was refused by the script (a `docs` module target must live under `documentation/`), so the file was created at the brief's exact path with the Write tool.
- `issues.md`, source, tests, migrations and data files were not touched.
- A scratch directory on the DEV host held a read-only query wrapper and no data; it was removed at the end.
