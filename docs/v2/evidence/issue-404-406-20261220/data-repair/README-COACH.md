# AFLDB-ISSUE-404: coach data repair (D Jim Adamson, G apostrophes) and presentation (P)

(Archived 21 Dec 2026: the PNG images and `.tgz` raw results of this run are not in the repository; they are in `D:\afldb-retained\issue404-406-20261221\ui-evidence-part1-20261221.tgz`, listed with per-file SHA-256 in `ui-evidence-part1-files.sha256`, see `../README.md` section 5. The extracted text and JSON stay here.)

Owner decisions of 20-21 Dec 2026 (OWNER-BRIEF §4 D, G; §5 presentation: "approved, show "not recorded" instead of 0"; actor: Option 1).
**Nothing in this packet has been run on `afldb_dev` or production.** Everything was rehearsed on disposable databases in a private cluster on the
DEV host (`02-coach-REHEARSAL.md`, transcript `02-coach-REHEARSAL-transcript.txt`).

## What changes

| Part | Rows | Change | Route |
|---|---|---|---|
| D | `match_coaches`: 11 new rows, coach 315 Jim Adamson, club 16 North Melbourne, matches 3815 3818 3828 3830 3840 3843 3851 3854 3862 3870 3876 (1940 R8-R18) | source `manual_admin_edit`, `source_record_id` = `<match_key>\|north-melbourne`, `import_batch_id` NULL | `data_overrides` `match_coaches` / `assignment` (11), replayed by the importer after every `import_match_coaches` run; the same shape `setCoachAssignment` writes |
| G | `coaches` 270 / 350 / 363 / 368 | `display_name` only: `Peter ODonohue` -> `Peter O'Donohue`, `Paddy OBrien` -> `Paddy O'Brien`, `John ONeil` -> `John O'Neill`, `Gary ODonnell` -> `Gary O'Donnell` | `data_overrides` `coaches` / `identity` (4), replayed by the importer |
| G (S0-08) | `players` 10597 / 10180 / 7673 / 4738 (the linked players) | `display_name` only: `Peter O'Donohue`, `Paddy O'Brien`, `John O'Neill` (was `John ONeill`), `Gary O'Donnell`; `search_name` and `sort_name` recomputed (identical values) | `data_overrides` `players` / `name` (4), replayed by the importer |
| audit | `data_edits` | 11 `matches`/`coach_assignment`, 4 `coaches`/`identity`, 4 `players`/`name`, each with the issue id, the reason and the source | the shapes `setCoachAssignment`, `saveCoachMetadata` and `applyPlayerEdit` write |
| actor | `auth_users` | none here; the attribution-only actor is created by W-HOF's `00-actor-apply.sql` and **looked up** by email; this packet STOPs if it is absent or not exactly disabled/credential-less | |

Totals per run: 11 `match_coaches` + 19 `data_overrides` + 19 `data_edits` inserts, 4 `coaches` and 4 `players` updates (display_name). Nothing else is written; the packet
proves it in the same transaction (md5 fingerprints of every other row of `match_coaches`, `coaches`, `players`, `data_overrides`, `data_edits`, `auth_users`).
DEV effect: Adamson 0 -> 11 games (first/last season 1940), Len Thomas stays 25 (1939-1940; 7 North Melbourne 1940 rows), coaches with no match row 3 -> 2 (Carr, Fraser, untouched).

## D: proof per match

AFL Tables coach page `https://afltables.com/afl/stats/coaches/Jim_Adamson.html` (Jim Adamson, born 1-Aug-1905, "Player Stats" link present) lists **11 games, North Melbourne, VFL 1940 R8-R18, 2 W 9 L**.
Each game was compared with the DB match row: round, date (from the AFL Tables game URL), opponent, North Melbourne score against the opposing score, venue, crowd. **11 of 11 match on every field.**

| # | match id | R | date | home v away (DB) | NM score v opp (DB) | AFL Tables NM v opp | venue DB / AT | crowd DB / AT |
|---|---|---|---|---|---|---|---|---|
| 1 | 3815 | 8 | 1940-06-15 | North Melbourne v Geelong | 63-98 | 63-98 Geelong (L) | Arden St / Arden St | 5000 / 5000 |
| 2 | 3818 | 9 | 1940-06-22 | Carlton v North Melbourne | 120-116 | 120-116 Carlton (W) | Princes Park / Princes Park | 13000 / 13000 |
| 3 | 3828 | 10 | 1940-06-29 | North Melbourne v Richmond | 89-118 | 89-118 Richmond (L) | Arden St / Arden St | 11000 / 11000 |
| 4 | 3830 | 11 | 1940-07-06 | Essendon v North Melbourne | 105-128 | 105-128 Essendon (L) | Windy Hill / Windy Hill | 11000 / 11000 |
| 5 | 3840 | 12 | 1940-07-13 | North Melbourne v Hawthorn | 77-70 | 77-70 Hawthorn (W) | Arden St / Arden St | 3000 / 3000 |
| 6 | 3843 | 13 | 1940-07-20 | Fitzroy v North Melbourne | 67-113 | 67-113 Fitzroy (L) | Brunswick St / Brunswick St | 10000 / 10000 |
| 7 | 3851 | 14 | 1940-07-27 | North Melbourne v St Kilda | 47-84 | 47-84 St Kilda (L) | Arden St / Arden St | 4500 / 4500 |
| 8 | 3854 | 15 | 1940-08-10 | Collingwood v North Melbourne | 53-93 | 53-93 Collingwood (L) | Victoria Park / Victoria Park | 6500 / 6500 |
| 9 | 3862 | 16 | 1940-08-17 | Footscray v North Melbourne | 61-124 | 61-124 Footscray (L) | Western Oval / Western Oval | 8000 / 8000 |
| 10 | 3870 | 17 | 1940-08-24 | North Melbourne v South Melbourne | 53-119 | 53-119 South Melbourne (L) | Arden St / Arden St | 5000 / 5000 |
| 11 | 3876 | 18 | 1940-08-31 | Melbourne v North Melbourne | 81-129 | 81-129 Melbourne (L) | M.C.G. / M.C.G. | 5500 / 5500 |

(Scores are NM first, as the table header says; the DB column order for home/away rows follows the "home v away" column.) The nine losses and two wins equal the coach page's own summary.
All 11 are `home_and_away`, not finals, season 1940. North Melbourne is `clubs.id` 16, slug `north-melbourne` (club 14 `kangaroos` is a different club). The packet re-asserts all of this per row (match key, round, date, both scores, club, season) and STOPs on any difference.

**Boundary check.** Len Thomas (coach 236, `coaches/Len_Thomas.html`) coached R1-R7 1940 (AFL Tables games 19-25 of his page), exactly the 7 rows the DB holds (3773, 3780, 3787, 3791, 3798, 3805, 3809). The repair neither adds to nor removes from them; the packet asserts 7 before and after.

### Why the importer never produced them (mechanism, not guess)
`import_match_coaches.py` derives assignments only from the fitzRoy per-match `Coach` column. In `full-history-20260902/player_stats_1940.csv` that column is **blank for every North Melbourne side R8-R18** (R1-R7 read `Thomas, Len`); the string "Adamson, Jim" appears in no fitzRoy `player_stats` file. The string is absent, not unmapped, so there is **no mapping fix** to make (`tools/migration/` is untouched). The AFL Tables match pages carry no coach text. The only durable route is the `data_overrides` `match_coaches` override, which `import_match_coaches.py` replays (`replay_admin_overrides(pg, "match_coaches")`) after the assignment upsert, and which the stale-delete step does not touch (it removes only `afltables`-sourced rows absent from its input).
The opposing sides in the same 11 games already carry their coaches; only North Melbourne's is missing. The 11-vs-0 gap is the whole of the coach page's "Games Coached" mismatch for Adamson (`source_games_coached` 11).

### Survival (rehearsed; `02-coach-REHEARSAL.md` section 5)
Applied the packet, re-ran `import_match_coaches.py --label coaches-20260905 --fitzroy-label full-history-20260902` (the baseline-only input reproduces DEV's 32,034 assignments exactly), and compared with a control copy that ran the same importer **without** the repair: Adamson holds 11 `manual_admin_edit` rows (unchanged), Len Thomas 7 (25 total), the four corrected names persist, and the "excluding the target rows" fingerprints of `match_coaches` (`9012371b...`) and `coaches` (`24f103fd...`) are **equal** to the control's. The importer's own run touches only its batch id / timestamps.

## G: spellings (verified individually; source convention recorded)

AFL Tables (and so the stored data) never carries apostrophes in these names. Each person was verified separately; the verdict is the conventional spelling the person is known by.

| Coach | Linked player (DEV) | Evidence | Verdict |
|---|---|---|---|
| 350 Paddy OBrien (`coaches/Paddy_OBrien.html`; Carlton R1-R2 1925, 2 games) | 10180, `players/P/Paddy_OBrien.html`, born 16-Apr-1893, Carlton/Footscray 1913-26, 182 games | Wikipedia "Paddy O'Brien (Australian rules footballer)" (Patrick Joseph O'Brien, 16 Apr 1893 - 25 Mar 1964; Carlton playing coach 1925, two games); Trove 20 Mar 1920 "Footballers' Pastime" prints "Paddy O'Brien (Carlton)". Secondary plus contemporary press; the Blueseum and australianfootball.com pages could not be fetched (404/504) | **Paddy O'Brien** |
| 270 Peter ODonohue (`coaches/Peter_ODonohue.html`; Hawthorn 1966 R1-R18, 18 games) | 10597, `players/P/Peter_ODonohue.html`, born 14-Jun-1923, Hawthorn 1942-52, 109 games | Hawthorn Football Club "Vale Peter O'Donohue" (hawthornfc.com.au/news/762575); Wikipedia "Peter O'Donohue" | **Peter O'Donohue** |
| 363 John ONeil (`coaches/John_ONeil.html`; Geelong R4 1968, 1 game) | 7673, `players/J/John_ONeill.html`, born 30-Aug-1935, Geelong 1954-62, 136 games | The coach page spells **ONeil** (one L) but its own "Player Stats" link `players/J/John_ONeil.html` returns **404**; the AFL Tables player page is `John_ONeill.html` ("John ONeill", same birth date). Geelong Football Club "Vale John O'Neill" (1958 Carji Greeves Medal); Wikipedia "John O'Neill (Australian rules footballer)". **"ONeil" is a source typo on the coach page only.** | **John O'Neill** (double L). The display override changes letters as well as the apostrophe, which is why the owner decision (S0-08) matters here |
| 368 Gary ODonnell (`coaches/Gary_ODonnell.html`; Essendon R16 2006, 1 game, a draw v Carlton) | 4738, `players/G/Gary_ODonnell.html`, born 12-May-1965, Essendon 1987-98, 243 games | Essendon Football Club "2014 Hall of Fame - Gary O'Donnell"; AFL.com.au "In a HOT seat for a day: Gary O'Donnell's rare insight as Sheeds' stand-in" (the 2006 R16 game); Wikipedia "Gary O'Donnell (Australian footballer)" | **Gary O'Donnell** |

### What is preserved, and the S0-08 decision
* **Preserved** on the coach rows: `name_key` (`OBrien, Paddy`, ...), `afltables_coach_path`, `given_name`, `surname`, `dob`, ids. The override is `display_name` only (`override_values` = `{"display_name": ...}`); the replay applies it by COALESCE and leaves `given_name`/`surname` alone because their keys are absent.
* **S0-08 (also override the linked players' display names?): yes, recorded here as the worker's decision, reversible by the rollback.** Reason: the coach page and the player page for one person otherwise disagree ("Gary O'Donnell" the coach, "Gary ODonnell" the player), and `coachPath` links the two. Only `display_name` moves; the stored `slug` (`gary-odonnell`), `search_name`, `sort_name`, `given_name`, `surname`, the source alias row and every URL are unchanged. The owner can decline: remove the `_nm` player block from the packet (the 4 `players` updates, 4 overrides, 4 audit rows) and the rest stands.
* **Search with and without the apostrophe.** `afldb_normalise_name` removes apostrophes (migration 009), so "Paddy O'Brien" and "Paddy OBrien" normalise to `paddy obrien`; `players.search_name` is unchanged (`paddy obrien`) and `searchPlayers` matches both forms. All four target coaches are linked to a player, so `searchCoaches` (which returns coach-only people) correctly never lists them; they appear as Player results. For John the coach's normalised name changes (`john oneil` -> `john oneill`, a spelling correction) and the player's does not.
* **URLs.** Players keep their stored slug. The **coach** slug is derived from `display_name` (`coachSlug`), so it becomes `paddy-o-brien` (was `paddy-obrien`); the coach page redirects an old `/coaches/paddy-obrien-350` to `/coaches/paddy-o-brien-350` by id with `permanentRedirect` (`src/app/coaches/[slug]/page.tsx` ~119-121). Pinned in `tests/coach-slug.test.ts` (four old URLs, id parsed, new slug, redirect branch). Finding **LOW**: making `coachSlug` drop apostrophes (`paddy-obrien`) would avoid even the redirect, but `src/lib/slugs.ts` is outside this worker's scope and `tests/coach-slug.test.ts` pins `Pat O'Brien-Smith` -> `pat-o-brien-smith`; not done.

## P: presentation of a coach with no recorded match

Rule: a coach with no `match_coaches` row has `games = NULL` ("not recorded"), never 0; counted totals are unchanged.
* `listCoaches`: `NULLIF(count(mc.match_id), 0)::int AS games`; `CoachIndexRow.games` is `number | null`.
* Classic `/coaches`: the games cell prints the words "not recorded" (orchestrator change after the captures, following the owner's wording; the Classic parity classifier accepts the words as the null cell); the seasons cell keeps the site dash; sort puts it last in both directions. The 02-coach-ui-evidence Classic captures predate this change and show the dash (S6-01): Classic is recaptured after the DEV deploy.
* Footy Record, Stats Desk, Club Archive: the games column is `kind: 'stat'`, so a null renders through `StatValue` as the design's glyph plus the visually hidden words "not recorded", with the design's own not-recorded key. (The designs' parity harness forbids dash wording in prose, so the summary sentence below never names the glyph.)
* Summary sentence (`src/lib/coach-index.ts`, `coachIndexSummary`): unchanged when every coach has a recorded match ("N people have coached a VFL/AFL match."); otherwise "384 people have coached a VFL/AFL match. 2 more are listed with no match recorded." The count is the recorded coaches, not the listed ones, so it no longer says 386 people coached when two did not.
* Metadata description no longer claims "N people have coached": "Every coach on record in the VFL/AFL: seasons coached and games coached, including coaches who never played at senior level."
* **Interpretation (settled):** the owner wrote "show "not recorded""; Classic now prints those words; the designs show their established not-recorded glyph plus "not recorded" for assistive technology and the on-page key.
* The Grid Solver comment in `src/db/queries/grid-solver.ts` (~1027-1036) no longer says 3 of the 368 never coached on DEV: it records the DEV snapshot of 20 Dec 2026 (Carr, Fraser, Adamson) and that the repair gives Adamson his 11 (2 left).

Visual evidence: `02-coach-ui-evidence/` (before/after /coaches, four designs, 390 and 1440 px light, 390 px dark); see `02-coach-REHEARSAL.md` section 7 for what was and was not captured.

## Files in this folder

| File | Purpose |
|---|---|
| `02-coach-apply.sql` | DEV / rehearsal: one transaction; guards; idempotent; writes the 11 + 19 + 19 rows and the 8 display names; proves nothing else changed |
| `02-coach-rollback.sql` | exact restore; removes what apply added; idempotent; STOPs on a mixed state |
| `02-coach-verify.sql` | read-only after the temp tables (`SET TRANSACTION READ ONLY`, ends in ROLLBACK); the 11 sides, coach games, the four people, eleven md5 fingerprints |
| `02-coach-PROD-apply.sql` / `-rollback.sql` / `-verify.sql`, `02-coach-PROD-PACKET.md` | production packet, **NOT EXECUTED** |
| `02-coach-REHEARSAL.md`, `02-coach-REHEARSAL-transcript.txt` | what was run, where, results (including the negative tests) |
| `02-coach-ui-evidence/` | screenshots and the extracted text of the /coaches rows |

The SQL files are generated from one specification so DEV and production logic cannot drift (the generator is a scratch tool, not committed).

## DEV operator procedure (the owner or an authorised operator; workers may not write `afldb_dev`)

Preconditions: DEV deployed; a fresh restore-verified DEV backup; `00-actor-apply.sql` applied (W-HOF) and the actor present and disabled. Run as `afldb_owner` (the rollback deletes audit rows, which the import role cannot).
1. `psql -f 02-coach-verify.sql`: record the eleven fingerprints (the before-state).
2. `psql -f 02-coach-apply.sql`: expect `D APPLIED: 11 ...`, `G APPLIED: 4 ...`, `COACH REPAIR VERIFIED IN TRANSACTION: match_coaches 32034 -> 32045, data_overrides N -> N+19, data_edits N -> N+19`. Any `STOP:` means nothing was written; report the line.
3. `psql -f 02-coach-verify.sql`: every "excluding the target rows" fingerprint unchanged; Adamson 11 / 1940-1940; Len Thomas 25; "coaches without a match row" 3 -> 2.
4. Re-run step 2: expect `ALREADY APPLIED, 0 writes`.
5. Public check: `/coaches/jim-adamson-315` shows 11 games and 1940; `/coaches/paddy-obrien-350` redirects to `/coaches/paddy-o-brien-350`; a name search for "Gary O'Donnell" and "Gary ODonnell" both lead to the player.
6. Rollback if needed: `02-coach-rollback.sql` (the "excluding" and "full" fingerprints return to the step-1 values, apart from `auth_users`, which this packet never touches).

Use `PG*` environment variables or a 0600 service file; never a DSN with a password on argv.

## What was not done / limits
* Not run on `afldb_dev` or production (not authorised). Production state could not be read; the production packet asserts every before-state by natural key and STOPs on any difference (`02-coach-PROD-PACKET.md`).
* Josh Carr (243) and Josh Fraser (293) were not touched; they remain with no match row (shown "not recorded").
* `tools/migration/` unchanged (no mapping fix applies). `coachSlug` unchanged (outside scope, LOW).
* Integration tests were run on the DEV host against two disposable copies (repaired and unrepaired); see the rehearsal document for the counts.


**Sealed season 1940 (S6-05).** The 11 Adamson `match_coaches` rows are fact rows of sealed season 1940, written by the audited direct-SQL packet (not the application editor, whose seal guard does not cover it). Each write has a same-transaction `data_edits` row with a human note inside the 20-2000 character bound, attributed to the corrections actor. Any later historical-manifest comparison will show `match_coaches` 1940 +11 for this reason; the actor id and the 11 `data_edits` ids are recorded with the DEV application evidence.