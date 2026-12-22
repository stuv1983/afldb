# Cycle 22 Dec 2026: combined review and consolidated validation of the release candidate

Final stage of the 22 Dec 2026 development cycle. Candidate branch `claude/cycle-20261222-candidate`, validated at
`7b129a549fa63c2bf7a9b50faf13ae48f946d155` (base origin/main `8a618e4a`). It merges three streams, each validated alone
first (their evidence: `../issue410-career-rollover-20261222/`, `../issue351-m119-compat-20261222/`,
`../release-gates-runtime-20261222/`); this folder does not repeat their isolated lifecycle or negative-control work. It
records one combined independent review (`REVIEW.md`) and the consolidated suites on the merged tree.

No code changed in this stage: the review found no CRIT, HIGH or MED (section 1), and no suite failure was a candidate
defect (section 3). The only commit is this evidence folder. No production, DEV, `afldb_dev`, shared `afldb_test`,
ISSUE-331, ISSUE-350 or refused-Brownlow-template resource was touched; no readiness flag or stored design selection was
read or changed (the builds take the design from `AFLDB_SITE_DESIGN`, the `env` source, which does not read the database).

## 1. Combined review

One `afldb-reviewer` pass over the code diff `8a618e4a..7b129a54` (3,271 lines; `docs/v2/evidence/**`, `documentation/**`
and generated indexes excluded so the read was not anchored on the streams' conclusions). Verdict PASS-WITH-FINDINGS:
**0 CRIT, 0 HIGH, 0 MED**, 5 LOW, 4 INFO. LOW and INFO create no work (CLAUDE.md section 15), so no fix commit was made.
Verbatim return and dispositions: `REVIEW.md`.

| ID | Grade | Where | Summary | Disposition |
|---|---|---|---|---|
| R-001 | LOW | `tests/workflow-preflight.test.ts:506` | an empty `AFLDB_TEST_DATABASE_URL` falls back to `.env` (`tools/dev/preflight.ts:107`) | no work; this run had no `.env` |
| R-002 | LOW | `tests/integration/release-gates.test.ts:1261` (also 1265, 1272, 860) | four restored gates do not assert a non-empty population | no work; corruption controls and declared skips cover it |
| R-003 | LOW | `tests/integration/release-gates.test.ts:713` | the linked set reads only `draftguru` rows | no work; the table is DraftGuru-only |
| R-004 | LOW | `src/app/admin/season-lists/actions.ts:22` | a removed membership shows "Listed with …" until the 3,600 s ISR window lapses | no work; documented bound |
| R-005 | LOW | `tests/integration/admin-season-lists.test.ts:908` | the app-role read of `season_list_members` is untested | no work; grant at `096_season_list_members.sql:249`; the production-mode renders below read it as the app role |
| R-006 | INFO | `src/db/queries/players.ts:653` | `seasons.status` defaults to `complete` | season-opening runbook note |
| R-007 | INFO | `src/lib/player-career-status.ts:96` | `copied_list` memberships count as listed | consistent with the owner policy |
| R-008 | INFO | `deploy/release.mjs:347` | `targetHead` not grammar-checked | unreachable with tool-written `release.json` |
| R-009 | INFO | `tests/gap029-ops.test.ts:52` | digest literals are pins checked against the tree | acceptable |

The reviewer's two unverified items are closed here: `gap029-ops` (104/104) and `deploy-release` (84/84) passed in the
DB-free suite at this head, and `reports/release-ledger-status.json` computes the ledger status `release.mjs` records for
this revision (section 6).

## 2. Environment and procedure

- Host streamanator, Linux; Node v22.23.2 and npm 10.9.8 (nvm, first on `PATH`); Python 3.12.3 venv with psycopg 3.3.4
  from `tools/rebuild/python-runtime.requirements.txt` (hash-pinned); PostgreSQL 16 isolated cluster on 127.0.0.1:55540
  (`tools/v2/isolated-pg.ts`), Phase B's own private cluster on 55541. Every DSN was supplied by `isolated-pg run` (or,
  for one read-only `pg_stat_activity` look, a superuser password passed in the environment, never on a command line).
- Fresh workspace `/mnt/ssd/afldb-c1222-final-20261222T0318Z` (Phase B: `…-final-phaseb-20261222T0318Z`); the candidate
  arrived as a `git bundle` of the branch; `npm ci` in the checkout; no `.env`. Source snapshots were copied read-only by
  name from the locations `docs/testing.md` section 3 lists (nothing under `data/sources/afl_api/fixtures`); the
  ISSUE-413 source root `/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222` was used read-only.
  `git status --porcelain` was empty after staging, after every run and at the end.
- Procedure: `docs/testing.md` at this head. Host scripts: `scripts/` (`dbchain.sh` bases, `nodb.sh` DB-free gates,
  `integ.sh` integration, `dedicated.sh` dedicated steps, `phaseb.sh`, `rerun-pm.sh`, `lc2.sh`, `vis.sh` builds and
  captures, `sumrep.mjs` report summariser, `ledger-probe-dev.mjs`).

Bases (`dbchain.txt`): `afldb_v2_rb_c1222f_test` rebuilt with `rebuild-test.ts --target isolated` (592 s,
`AFLDB-FINAL-VALIDATION PASSED: 91 checks`); bridge child exported from the v3 parent; `afldb_v2_c1222fbase_test` copy,
`import_draftguru.py --label annual-html-20260826` (5,057 persons, 6,810 picks; authority ledger 6, bridge 3,559,
unmatched 1,493) and `ANALYZE`; tier P overlay `afldb_v2_rb_c1222fp_overlay_test` (`rebuild-tier-p.ts --apply`, content
fingerprint `f7a52d566525e78775d9e7810eee72be70d3f1c603145f5219954818457551bb`); schema-only `afldb_v2_c1222fschema_test`
(`migrate.ts` + `privileges.ts --target test`). `npm run test:preflight -- --expect-base tier-p` on the integration copy:
READY, migration parity 119/119, tier P overlay present (64 labels, 8 Rookie overrides).

## 3. Results, suite by suite

"Exit" is the command's own exit code. A dedicated step counts only when `tools/dev/dedicated-suite-verify.ts` says
VERIFIED.

| # | Suite | Command | Passed | Failed | Skipped | Blocked | Failed files | Runner errors | Exit |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Test preflight | `npm run test:preflight` | READY; first line `PASS Node v22.23.2 (major 22, as the hosts run)` | 0 blockers | | | | | 0 |
| 2 | Test preflight, source root set | same with `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` | READY; every pinned 2025 rehearsal snapshot verifies | 0 | | | | | 0 |
| 3 | Typecheck | `npm run typecheck` | clean | | | | | | 0 |
| 4 | Lint gate | `npm run lint:gate` | "338 error(s) in 43 file(s) now; the ratchet baseline allows 338 in 43"; PASSED (ratchet; existing debt) | | | | | | 0 |
| 5 | DB-free, source root set | `vitest run --exclude "tests/integration/**"` | 14,624 | 0 | 22 | 0 | 0 (220 files: 219 passed, 1 skipped) | 0 | 0 |
| 6 | DB-free, no source root | same | 14,622 | 0 | 22 + **2 blocked** | 2 (B1, B2) | 0 | 0 | 0 |
| 7 | Integration, per-file, tier P copy, run 1 (host loaded) | `docs/testing.md` section 5 | 3,825 (incl. 2 expected-fail) | **3** | 87 | 0 | 2: `player-matching` (3 statement timeouts), `v2-coleman-publication` (by-design refusal) | 0 | 1 |
| 7a | `player-matching` alone, per-file, fresh tier P copy, twice | same, one file | 27, 27 | 0, 0 | 0 | | 0 | 0 | 0, 0 |
| 8 | **Integration, per-file, tier P copy, run 2 (quiet host): the authoritative run** | same as 7, fresh copy `afldb_v2_c1222fintq_test` | 3,828 (3,826 + 2 expected-fail) | **0** | 87 | 0 | 1: `v2-coleman-publication` (by-design refusal, section 4) | 0 | 1 (only that refusal; 2,979 s) |
| 9 | OD-5 | `run-dedicated-suite.sh <base> afldb_v2_rb_c1222fod5_test --profile od5` | 74 | 0 | 0 | | | | 0, VERIFIED |
| 10 | Brownlow pending, populated | `AFLDB_POPULATED_REHEARSAL_STATE=1 … --profile brownlow-pending-populated` | 4 | 0 | 0 | | | | 0, VERIFIED |
| 11 | Brownlow policy, strict | `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT=<root> … afldb_v2_brownlow_policy_final_test --profile brownlow-policy-2025` | 8 (S3, S5, S7 passed) | 0 | 0 | 0 | | | 0, VERIFIED (2,259 s) |
| 12 | Brownlow eligibility, strict | same root, `afldb_v2_brownlow_tristate_twelve_test --profile brownlow-eligibility-2025` | 3 (T1, T3 passed) | 0 | 0 | 0 | | | 0, VERIFIED |
| 13 | Gridley tier P | `… <overlay> afldb_v2_c1222fgc_test --profile gridley-tierp` | 1,223 (G-a, G-b, N7 passed) | 0 | 0 | | | | 0, VERIFIED |
| 14 | Coleman, schema-only (its required base) | `… afldb_v2_c1222fschema_test afldb_v2_c1222fcoleman_test --min-passed 28 -- tests/integration/v2-coleman-publication.test.ts` | 28 | 0 | 0 | | | | 0, VERIFIED |
| 14n | Coleman on the populated base (negative control) | same on `afldb_v2_c1222fbase_test` | 0 | 0 | 28 | | 1 (beforeAll refusal) | | 1, NOT VERIFIED (correct) |
| 15 | `import-role-match-lock` | rb copy of the seeded base; `AFLDB_ISSUE274_IMPORT_LOCK=1`, the import DSN set inside the child; then `dedicated-suite-verify.ts verify --min-passed 1` | 1 | 0 | 0 | | | | 0, VERIFIED |
| 16 | `db-promotion-receipts` | ISSUE-322 recipe (`afldb_v2_i322_base_test` migrated + the three template copies); verify `--min-passed 7` | 7 | 0 | 0 | | | | 0, VERIFIED |
| 17 | `isolated-populated-lifecycle`, attempt 1 (wrong recipe) | fresh migrated rb database + reference group `sources` only | 3 | 14 | 0 | | 1 | | 1, NOT VERIFIED |
| 17a | `isolated-populated-lifecycle`, attempt 2 | fresh migrated rb database + `load_reference_data.py` (all groups); verify `--min-passed 17` | 17 | 0 | 0 | | | | 0, VERIFIED |
| 18 | ISSUE-265 Phase B | `tools/dev/run-issue265-phase-b.sh --workspace … --port 55541 --checkout … --remove` | 11 | 0 | 0 | | | | 0; "PASS (11/11, cluster stopped, port free)", evidence clean (14/14 batches, no residue, fingerprints equal) |
| 19 | Production build × 4 designs | `AFLDB_SITE_DESIGN=<d> npm run build` (section 5) | 4 of 4 built | 0 | | | | | 0 each |
| 20 | Browser checks | Playwright (repository `playwright-core`), section 5 | 64 captures, all HTTP 200 | 0 | | 1 (AFLW profile: no AFLW data in the base) | | | 0 each |

### Failures and their cause

- **Run 1 `player-matching` (3 tests): environment, proven.** Each failed with `PostgresError: canceling statement due to
  statement timeout` in `fetchCandidateEvidence` (`src/db/queries/player-match-candidates.ts:412`, the app client's 5 s
  `statement_timeout`), at about 5,000 ms. Run 1 deliberately shared the host with the 38-minute Brownlow policy suite
  (heavy whole-table hashing queries on the same cluster), both DB-free suites, four production builds and Phase B.
  Alone on a fresh copy of the same overlay, the file passed 27/27 twice (the three cases in about 500, 60 and 450 ms;
  `reports/rerun-player-matching-{1,2}.json`). Neither the file nor the query is touched by the candidate diff. Run 2
  repeated the whole list on a quiet host (row 8): 0 failed, `player-matching` 27/27, skips identical to run 1 by file and
  title.
- **`v2-coleman-publication` in the integration list: by design, not a pass.** On the populated base it refuses in
  `beforeAll` ("refusing to run: 1 Coleman 2001 row(s) already exist that this suite did not create"), so vitest counts a
  failed file and 28 skips and exits 1. It is never counted as passing there; its result is row 14 (28/28 on its
  schema-only base through the verified runner), and row 14n shows the verified runner refuses to accept the populated run.
- **Lifecycle attempt 1: my recipe, not the candidate.** Seeding failed on `promotion_candidates_season_fkey`: I loaded
  only the `sources` reference group (the Phase B recipe), so `seasons` was empty. The suite's recipe (ISSUE-412 section
  7: a fresh migrated rb database plus `load_reference_data.py`, ISSUE-316 L7) loads all groups; with it, 17/17 VERIFIED.
  The attempt-1 database (`afldb_v2_rb_c1222flc_test`, left unmarked by the suite's own reset) went with the cluster.

### Skip reconciliation (`docs/testing.md` section 9)

DB-free, no root, 24: `special-records-replay-parity` 19 and `fitzroy-core-import` 1 (DB-backed, run in the integration
list), `db-test-rebuild` 1 (`[requires a non-22 Node …]`), `external-grids-import` 1 (`[requires AFLDB_LEGACY_SQLITE …]`),
`v2-brownlow-production-correction` B1, B2 2 (`[blocked: … AFLDB-ISSUE-413]`, counted blocked). With the root: the same
22 without B1, B2, which ran and passed. Exactly section 9.

Integration, tier P copy, 87 (run 1 and run 2 identical by file): `v2-coleman-publication` 28 (row 14),
`isolated-populated-lifecycle` 17 (row 17a), `db-promotion-receipts` 7 (row 16), `import-role-match-lock` 1 (row 15),
`brownlow-pending-populated` 4 (row 10), `settle-afl-api` OD-5 1 (row 9), `settle-promotion-deadlock` 11 (row 18),
`v2-brownlow-production-correction` 8 + `v2-brownlow-eligibility-2025-rehearsal` 3 (rows 11, 12), `release-gates` 3,
`gridley-aa-oracle` 1, `gridley-height-oracle` 1, `special-records-lifecycle` 1 (complement case), `data-editor` 1
(D-257-9). Every one is listed in section 9 and every one with a dedicated home passed there. The three `release-gates`
skips are the declared gaps, visible by title in every run: `[tracked gap: no canonical writer files
unlinked_player_with_games issues (AFLDB-ISSUE-090 §27.5) …]`, `[tracked gap: the canonical birth-date stage reports a
source disagreement but files no data issue …]`, `[declared gap: no writer of staging.team_seasons since the legacy
importer retired …]`. Never executing on Linux: those three, the complement case, D-257-9, the two opt-in oracles and the
real-archive variant, as section 9 states.

### Totals against `docs/testing.md` section 6

Section 6 was measured on the gates stream's branch (14,548 / 0 / 22 with the root, 14,546 / 0 / 24 without; tier P
integration estimated 3,827 / 0 / 87). The candidate adds the other two streams' tests: the 410 stream measured 14,610
without the root on its branch, 69 above the ISSUE-412 follow-up baseline of 14,541 that both branches share; the gates
stream added 5; the remaining 7 are the 351 stream's (`gap029-ops`, `deploy-release`): 14,541 + 69 + 5 + 7 = 14,622.
Integration: the 412 follow-up's tier P run (3,816 / 0 / 91) plus the gates stream's 11 runnable gates and net 4 fewer
skips (7 `it.skip` removed, 3 declared gaps added) plus the 410 stream's one `admin-season-lists` case gives 3,828 passed
(vitest JSON count, which includes the 2 expected-fail cases), 87 skipped, 3,915 tests. Run 2 matches exactly; run 1:
3,825 + 3 timeouts = 3,828.

## 4. Coleman

`v2-coleman-publication` runs only on a schema-only database (its file refuses any Coleman 2001 row it did not create).
It was validated there through the verified runner, 28/28 VERIFIED (row 14). On the populated base it is a by-design
refusal: in the integration list it is one failed file plus 28 skips (exit 1), and run through the verified runner on the
populated base it is NOT VERIFIED (row 14n). It is never represented as passing on an incompatible database.

## 5. Production builds and browser checks

Separate clone `$W/build` of the same bundle (`npm ci`), against a disposable copy `afldb_v2_c1222fvis_test` of the
seeded base (dropped afterwards). Base state: reference season 2026 `complete`, `max(seasons.year)` 2027 with 0 matches
(pre-season). In that copy only, two 2027 `season_list_members` rows were inserted (`visual/prep.out`; source
`manual_admin_edit`): Scott Pendlebury (Collingwood) and Riley Onley (Adelaide, 0 games). For each design:
`isolated-pg run <copy> -- env AFLDB_SITE_DESIGN=<design> npm run build` (resolver source `env`, the readiness rule applies;
`site-design.build.json` recorded `{"design":"<design>","source":"env"}`), then the standalone server
(`NODE_ENV=production node .next/standalone/server.js`, 127.0.0.1:3412, run as the app role) and Playwright
(`playwright-core` from the checkout, headless Chromium) at 1280×800 and 390×844.

Builds: classic 269 s, footy-record 295 s, stats-desk 275 s, club-archive 255 s; each exit 0, 1,519 static pages,
`prepare-standalone` complete. The only build warning is Next's own Edge-runtime notice for
`node_modules/next/dist/esm/server/app-render/dynamic-rendering.js`, not candidate code.

Captures (`visual/<design>-<viewport>-<page>.png`, rendered text in `visual/<design>.json`): every page HTTP 200, no page
errors, no "retired", "delisted" or "currently listed or drafted" anywhere. Identical in all four designs and both
viewports:

| Page | Path | Years | Status (`data-career-status`) | Notice |
|---|---|---|---|---|
| listed | `/players/scott-pendlebury-11797` | 2006–2026 | `listed`: Listed with Collingwood for 2027 | |
| status not recorded | `/players/patrick-dangerfield-10311` | 2008–2026 | `unknown`: 2027 status not recorded | |
| missed season | `/players/travis-boak-12889` | 2007–2025 | none | |
| historical | `/players/kevin-bartlett-8230` | 1965–1983 | none | |
| zero games, listed | `/players/riley-onley-13365` | — | `listed`: Listed with Adelaide for 2027 | "This player is listed with Adelaide for 2027 …" |
| zero games, unlisted | `/players/fred-rodriguez-13364` | — | none | "No senior VFL/AFL match is recorded for this player." |
| home | `/` | | | renders, 200 |
| season | `/seasons/2026` | | | renders, 200 |

The design shell is confirmed per capture (`data-site-design` = footy-record, stats-desk, club-archive; Classic has no
design shell). **AFLW profile: BLOCKED, not captured.** The seeded base holds no AFLW data (`aflw.players` is a view over
`staging_aflw`, which the canonical rebuild does not load: 0 rows), so no AFLW profile renders there. The diff does not
touch the AFLW route; the AFLW cases (no status wording, the dual 2022 seasons) are covered by the DB-free
`site-design-parity` career-status cases, which passed (1,340/1,340). Check one `/aflw/players/<slug>` on DEV after the
deploy. INFO, not caused by the candidate: on the seeded base the season page subtitle reads "— matches · clubs" in all
designs (`season.matchCount`/`clubCount` are NULL there; `src/app/seasons/[year]/page.tsx:817`, unchanged).

**VISUAL: VERIFIED** on the isolated copy for the six player states plus home and season, all four designs, both
viewports. AFLW: UNVERIFIED (no data).

## 6. DEV deployment readiness (`deploy/sync-dev.ps1` → `release.mjs` on the DEV host, ledger 119)

- `deploy/release.mjs` `checkCandidateLedger` (`:2089-2111`) refuses only when `--afldb-env production`; development logs
  a WARNING. At this revision the status is **`ok`** anyway (`reports/release-ledger-status.json`, computed with
  `release.mjs`'s own exported `migrationNamesFromPaths` and `candidateLedgerProblems` over `git ls-tree` and
  `git show <rev>:tools/v2/gap029-ops/profile.production.env`): 119 tree migrations, last
  `119_draftguru_gate_app_read.sql`, profile rows 119, base 118, pending `119_draftguru_gate_app_read.sql`, no problems.
  The evidence commit changes no migration or profile, so the pushed head gives the same status.
- No new profile key, environment variable or flag is needed on DEV. `deploy/sync-dev.ps1` and the `sync-dev-*.sh`
  scripts are not changed by the candidate; the build call is still `release.mjs build … --afldb-env development`
  (`deploy/sync-dev-release.sh:307-309`). No migration is pending against a ledger-119 database (`afldb_pf_compare_ledger`
  prefix check unchanged), so `-ExpectedLedgerBefore 119 -ExpectedLedgerAfter 119` is the expectation if those are
  passed.
- The DEV host runs the `deploy/afldb.service` interpreter v22.23.2, which `engines` 22.x and the new refusals accept;
  `engines` is advisory (no `engine-strict`, no `.npmrc`), and the refusals live only in the test preflight and the
  rehearsal launcher.
- Rollback: the automatic recovery calls `rollback --attended --to <pre-id>` without `--ledger-head` (status
  `not-checked`, proceeds). A manual rollback with `--ledger-head 119_draftguru_gate_app_read.sql` to a release built at
  119 is `match`. The candidate adds no schema.
- After the deploy (review R-005, owner or operator under CLAUDE.md section 9): open a 2026 player's profile that is not
  prebuilt; expect "2027 status not recorded" or "Listed with <club> for 2027", never a 500 and never "Played in 2026
  (season in progress)".

## 7. Files

`REVIEW.md` (the review, verbatim); `dbchain.txt`, `nodb.txt`, `integ.txt`, `integ2.txt`, `dedicated.txt`,
`lifecycle2.txt`, `rerun-pm.txt`, `phaseb.txt`, `vis.txt` (step logs with exit codes and durations); `reports/`: vitest
JSON for the integration runs, the player-matching reruns, match-lock, receipts, lifecycle (both attempts), Phase B
(report and evidence), summaries for every vitest run (`*-summary.json`: totals, failed files and tests, skips by file
with titles), `release-ledger-status.json`; the two full DB-free JSON reports (5.8 MB each) are not kept, their summaries
are. `output/`: every command's output, ANSI codes stripped, renamed `.txt` (`*.log` is ignored). `visual/`: 64 PNGs, one
JSON per design, `pages.json`, `prep.out`, capture outputs. `scripts/`: the host scripts above.

## 8. Resources

Cluster on 55540 stopped and its port verified free; Phase B's cluster on 55541 stopped by its runner (port free);
workspaces `/mnt/ssd/afldb-c1222-final-20261222T0318Z`, its `-pg` root and `…-final-phaseb-20261222T0318Z` deleted by
literal path after the evidence was copied (the snapshot copies kept their read-only modes from `cp -a`, so the workspace
was made owner-writable first, inside the workspace only; the source locations are unchanged). No process had a working
directory in them; ports 55540-55549 and 3412 free afterwards. The Windows worktree's `node_modules` junction is the only
local addition (untracked, ignored). Nothing else remains.

`dbchain.txt` repeats the rebuild's 91 `AFLDB-FINAL-VALIDATION` lines (a grep that matched more than the PASSED line);
`output/preflight-tierp.txt` is run 2's copy (both runs wrote the same name; run 1's `integ.txt` records its rc 0).
