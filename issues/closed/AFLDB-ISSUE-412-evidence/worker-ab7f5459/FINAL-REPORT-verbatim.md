# afldb-worker ab7f5459649ea3803: Reconcile 92 failing tests: final reports (verbatim)

Recovered 2026-12-21 from the subagent transcript:
C:/Users/stuar/.claude/projects/D--dev-afldb-issue-388/3f76be17-4a98-424c-ae94-347bfa99bebc/subagents/agent-ab7f5459649ea3803.jsonl


## Handback 1

RECONCILIATION OF THE 92 + 1 AT b5974982 (ISSUE-388 P6). NO REGRESSION FOUND. Read-only on the repo: I edited no repo file and ran nothing in D:\dev\afldb-issue-388.

HOW I PROVED IT
- The existing logs name file classes only, with no per-file test counts. So I re-ran.
- I reproduced the baseline exactly: a fresh Windows clone of b5974982 at D:\tmp\afldb-i388-p6-winrun, no DB. Result: 113 files failed, 92 tests failed, 14,037 passed, 233 skipped, 1 error. This is the same as the record. Log: win-nodb-b5974982.clean.log:6484-6485.
- Linux, DEV host, no DB: 110 files failed, 86 tests failed, 14,225 passed, 52 skipped, 0 errors (clean-nodb-b5974982.log:5037-5038). Windows minus Linux is exactly 6 tests, 3 files and the 1 error, all Windows-only.

CLASSIFICATION (92 failed tests + 1 error)
| Group | Files | Failing tests | Proven cause | Class | Evidence |
|---|---|---|---|---|---|
| Python without psycopg | after-siren-normalisation 30, brownlow-season-artefact 15, father-son-reconciliation 11, sibling-reconciliation 12, height-reconciliation 10, reference-data 2, coach-reconciliation (file-level, 0 tests) | 80 | ModuleNotFoundError psycopg. All 7 files pass in a venv with psycopg 3.3.10, via AFLDB_PYTHON | Environment-specific (not a DB) | clean-py9-nodb.log; nodb-summary.txt |
| Gitignored local data absent (`/data/sources/*`) | draftguru-acquisition 2, fitzroy-core-import 4 | 6 | ENOENT or missing sample under data/sources/draftguru and fitzroy_core. Still fail with psycopg supplied. The P6 worktree lacks the same dirs | Missing local fixture or data | clean-py9-nodb.log |
| Windows-only bash and filesystem | b1a-successor-lib 2, prune-not-found 4 | 6 | EPERM symlink, chmod ENOENT, bash stub. Both files PASS on Linux | Environment-specific | win log; absent from the Linux failing list |
| Windows-only vitest source-map error | db-test-rebuild (1 unhandled error, 0 failed tests) | 0 (+1 error) | SyntaxError in convert-source-map; no error on Linux | Environment-specific | win log ~6470 |
| Integration, 101 files, 0 tests each | tests/integration | 0 (not run) | "AFLDB_TEST_DATABASE_URL must be set" (99), "DATABASE_URL is not set" (2) | Missing DB dependency | nodb-summary.txt |

Check: 80 + 6 + 6 = 92 failed tests, plus 1 error. Failing files: 7 + 2 + 2 + 1 + 101 = 113.

The 101 integration files split once a DB is supplied (see below): 25 pass, so they are proven "Missing database dependency". The other 76 still fail on missing seed data, so they are Missing local fixture or data. Of the 76, 69 fail in suite setup or hooks (no tests are counted as failed) and 7 fail in tests.

RERUN WITH A DATABASE
- Setup: isolated-pg cluster (PG16, 127.0.0.1:55671, DB afldb_v2_i388p6_test), migrations 1-119 and `db:privileges:test` applied. The DB is schema only, with no seed. A seeded DB needs `db:test:rebuild`, which needs data/sources (absent everywhere I looked).
- Full suite at b5974982: 79 files failed, 237 passed, 6 skipped. Tests: 489 failed, 16,513 passed, 1,087 skipped, 2 expected-fail (18,114 total). Log: clean-db-b5974982.log:60610-60611.
- Integration files: 26 of 102 pass (was 1). Integration tests: 2,151 passed, 473 failed, 1,099 skipped.
- The 79 failing files are 76 integration, draftguru-acquisition, fitzroy-core-import and special-records-replay-parity. special-records-replay-parity (9 tests) fails on a missing season FK, so it needs seed data.
- Cause of the 76: missing seed data. Examples: "club richmond is missing from afldb_test", "source 'afltables' must exist", "fixture needs two existing club identities", "Dedicated clone required" (v2-brownlow-*). Class: Missing local fixture or data.
- v2-coleman-publication reads AFLDB_TEST_PYTHON, not AFLDB_PYTHON. With it set, all of its tests pass (clean-coleman.log). Without it, 4 tests fail on psycopg.
- awards-reload-links: 5 fail on "source 'afltables' is missing" (seed data).

COMPARISON WITH 1d819a91 (pre-P6)
- I ran the same 79 files on a fresh schema-only DB. package-lock.json and package.json are identical, and src/db, packages and tools are unchanged between the two commits.
- Result: 79 files failed at both revisions, 490 tests failed at base against 489 at head.
- Only 2 differences, both DB-state order effects. In settle-afltables, 68 tests skipped at base and passed at head. In venue-records, 1 test failed at base and passed at head. Both turn on whether earlier files leaked club rows into the shared DB. Neither is a regression.
- Newly introduced regressions: none (cmp-full.txt).

UNRESOLVED
- With a real seed (afldb_test rebuilt from data/sources) the 76 integration files and 3 data files are not proven to pass. They are proven missing-data failures that are identical pre-P6. 69 of them fail in suite setup, so their individual tests did not run.

NOT VERIFIED
- No seeded DB was run.
- AFLDB_TEST_PYTHON was proven only for v2-coleman-publication.
- Windows was run once (no DB).
- No browser, build or e2e.
- The orchestrator's concurrent region-audit shared the host CPU during the runs (wall times are not comparable).

WORKSPACES
- Host workspace, left in place: /mnt/ssd/afldb-i388-p6-tests-20261217T0714Z. It holds src (b5974982), base (1d819a91), venv, pg, and JSON and log files. The cluster is stopped and port 55671 is released. No process of mine is left running.
- Windows clone: D:\tmp\afldb-i388-p6-winrun, plus logs next to it. Delete it when done.
- Logs: C:\Users\stuar\AppData\Local\Temp\claude\s\962392472703\scratchpad\tests-reconcile\. No DSN or secret in them, only the repo tests' own `u:pw@h` and `p%40ss` placeholders.

RERUN COMMANDS (no secrets; adjust the workspace path W; if the cluster is already initialised, skip `init` and the DB commands that already ran)
```
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-i388-p6-tests-20261217T0714Z; cd $W/src
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55671
export AFLDB_PYTHON=$W/venv/bin/python AFLDB_TEST_PYTHON=$W/venv/bin/python
npx tsx tools/v2/isolated-pg.ts init; npx tsx tools/v2/isolated-pg.ts start; npx tsx tools/v2/isolated-pg.ts roles
npx tsx tools/v2/isolated-pg.ts create-db afldb_v2_NEW_test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:migrate:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:privileges:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npx vitest run --maxWorkers=8 --reporter=default --reporter=json --outputFile.json=$W/db-NEW.json
npx tsx tools/v2/isolated-pg.ts stop
```
The venv setup is `python3 -m venv $W/venv; $W/venv/bin/pip install "psycopg[binary]"`.

## Handback 2 (2026-12-21T06:06:58.493Z)

REPEAT OF FINAL REPORT: Reconcile 92 failing tests (ISSUE-388 P6, merged main b5974982). No new work was done for this repeat.

(1) CONCLUSION
The 92 failed tests and 1 error are fully accounted for. I found no regression: the same 79 files fail at 1d819a91 as at b5974982 under the same conditions.

Baseline reproduced: a fresh Windows clone of b5974982, no DB, gave 113 files failed, 92 tests failed, 14,037 passed, 233 skipped, 1 error, matching the record.

Linux (DEV host), no DB, gave 110 files failed, 86 tests failed, 14,225 passed, 52 skipped, no errors. The difference to Windows is 6 tests, 3 files and the 1 error, all Windows-only.

| Group | Failing tests | Cause | Class |
|---|---|---|---|
| Python without psycopg: after-siren-normalisation 30, brownlow-season-artefact 15, father-son-reconciliation 11, sibling-reconciliation 12, height-reconciliation 10, reference-data 2, coach-reconciliation (file-level, 0 tests) | 80 | ModuleNotFoundError psycopg. All 7 files pass with a venv containing psycopg 3.3.10, via AFLDB_PYTHON | Environment-specific |
| draftguru-acquisition 2, fitzroy-core-import 4 | 6 | Gitignored data/sources files absent. Still fail with psycopg supplied. The P6 worktree lacks the same directories | Missing local fixture or data |
| b1a-successor-lib 2, prune-not-found 4 | 6 | Windows-only: EPERM symlink, chmod ENOENT, bash stub. Both pass on Linux | Environment-specific |
| db-test-rebuild | 0 failed tests, 1 error | Windows-only vitest source-map SyntaxError in convert-source-map. No error on Linux | Environment-specific |
| 101 integration files, 0 tests each | not run | "AFLDB_TEST_DATABASE_URL must be set" (99) or "DATABASE_URL is not set" (2) | Missing database dependency |

The totals add up: 80 + 6 + 6 = 92 failed tests, plus 1 error. Failing files: 7 + 2 + 2 + 1 + 101 = 113.

Rerun with a schema-only isolated DB (migrations 1-119 plus privileges):
- Full suite at b5974982: 79 files failed, 237 passed, 6 skipped. Tests: 489 failed, 16,513 passed, 1,087 skipped, 2 expected-fail (18,114 total).
- Integration files passing: 26 of 102 (was 1). So 25 of the 101 are proven "Missing database dependency".
- The 76 integration files still failing need a seeded afldb_test (clubs, sources 'afltables', players). Of these, 69 fail in suite setup, so their tests were not counted as failed. Class: Missing local fixture or data.
- The 79 failing files are the 76 integration files plus draftguru-acquisition, fitzroy-core-import and special-records-replay-parity. special-records-replay-parity (9 tests) fails on a missing season FK.
- v2-coleman-publication reads AFLDB_TEST_PYTHON, not AFLDB_PYTHON. With it set, all of its tests pass. awards-reload-links has 5 failures from the missing 'afltables' source row.

Comparison with 1d819a91:
- package.json and package-lock.json are identical, and src/db, packages and tools are unchanged between the commits.
- I ran the same 79 files on a fresh schema-only DB. 79 files failed at both revisions; 490 tests failed at base against 489 at head.
- Only 2 differences: 68 settle-afltables tests skipped at base and passed at head, and 1 venue-records test failed at base and passed at head. Both depend on earlier files leaving club rows in the shared DB, so they are order effects, not regressions.

Not proven: a seeded run. With a rebuilt afldb_test the 76 integration files and 3 data files are not shown to pass. They are proven missing-data failures that are identical pre-P6.

(2) REPOSITORY FILES CREATED OR EDITED
None. No file in D:\dev\afldb-issue-388 was touched. I created files only outside it:
- Scratchpad (C:\Users\stuar\AppData\Local\Temp\claude\s\962392472703\scratchpad\tests-reconcile\): the helper scripts summ.js, summ2.js and cmp.js, plus the copied logs and summaries.
- Windows clone at D:\tmp\afldb-i388-p6-winrun, with its npm-ci, nodb log and nodb JSON files next to it in D:\tmp.
- Host workspace /mnt/ssd/afldb-i388-p6-tests-20261217T0714Z (b5974982 in src, 1d819a91 in base, a psycopg venv, the isolated cluster, logs and JSON). It is left in place.

(3) COMMANDS RUN AND OUTCOME
- git clone to D:\tmp and `npm ci` on Windows, then a Windows no-DB `vitest run`. Outcome: 92 failed, as above.
- On the host: git clone of b5974982, `npm ci --include=dev`, and a second clone of 1d819a91 sharing node_modules.
- A no-DB `vitest run` on the host: 86 failed.
- isolated-pg init, start, roles and create-db for two DBs (afldb_v2_i388p6_test and afldb_v2_i388p6b_test), then `db:migrate:test` (119 applied) and `db:privileges:test` on both. All exited 0.
- Python venv with `pip install "psycopg[binary]"`. This succeeded.
- A 9-file run with AFLDB_PYTHON: 7 failed, all missing local data.
- A full with-DB `vitest run` at b5974982: 489 failed.
- A 79-file run at 1d819a91 with DB: 490 failed.
- A coleman and awards-reload-links rerun with AFLDB_TEST_PYTHON.
- `isolated-pg stop`. Outcome: server stopped, port 55671 no longer listening, no process of mine left.
- Log copying and a secret scan. Only the repo tests' own placeholders (`u:pw@h`, `p%40ss`) appear.
- The DEV service, its database and its timers were not touched.

(4) BACKGROUND SHELLS
All finished: the Windows no-DB run (EXIT 1), the Linux no-DB run (EXIT 1), the with-DB run (EXIT 1), the base run (EXIT 1) and my wait-loops. Nothing is left running.

(5) FINDINGS MED OR ABOVE
None. There is no regression and nothing above LOW.

Recommended next action: treat the baseline as "Environment-specific or missing data" and record it that way. If a clean with-database gate is wanted, provision afldb_test via `db:test:rebuild`, which needs data/sources, then rerun the commands below.

Rerun commands (workspace path W adjustable):
```
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-i388-p6-tests-20261217T0714Z; cd $W/src
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55671
export AFLDB_PYTHON=$W/venv/bin/python AFLDB_TEST_PYTHON=$W/venv/bin/python
npx tsx tools/v2/isolated-pg.ts init; npx tsx tools/v2/isolated-pg.ts start; npx tsx tools/v2/isolated-pg.ts roles
npx tsx tools/v2/isolated-pg.ts create-db afldb_v2_NEW_test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:migrate:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:privileges:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npx vitest run --maxWorkers=8 --reporter=default --reporter=json --outputFile.json=$W/db-NEW.json
npx tsx tools/v2/isolated-pg.ts stop
```
The venv setup is `python3 -m venv $W/venv; $W/venv/bin/pip install "psycopg[binary]"`.

Logs are in C:\Users\stuar\AppData\Local\Temp\claude\s\962392472703\scratchpad\tests-reconcile\ (clean-db-b5974982.log, clean-base-db-1d819a91.log, clean-nodb-b5974982.log, win-nodb-b5974982.clean.log, cmp-full.txt, db-summary.txt). The cmp-full.txt file holds the base-vs-head comparison.

## Handback 3

REPEAT OF FINAL REPORT: Reconcile 92 failing tests (ISSUE-388 P6, merged main b5974982). No new work was done for this repeat.

(1) CONCLUSION
The 92 failed tests and 1 error are fully accounted for. I found no regression: the same 79 files fail at 1d819a91 as at b5974982 under the same conditions.

Baseline reproduced: a fresh Windows clone of b5974982, no DB, gave 113 files failed, 92 tests failed, 14,037 passed, 233 skipped, 1 error, matching the record.

Linux (DEV host), no DB, gave 110 files failed, 86 tests failed, 14,225 passed, 52 skipped, no errors. The difference to Windows is 6 tests, 3 files and the 1 error, all Windows-only.

| Group | Failing tests | Cause | Class |
|---|---|---|---|
| Python without psycopg: after-siren-normalisation 30, brownlow-season-artefact 15, father-son-reconciliation 11, sibling-reconciliation 12, height-reconciliation 10, reference-data 2, coach-reconciliation (file-level, 0 tests) | 80 | ModuleNotFoundError psycopg. All 7 files pass with a venv containing psycopg 3.3.10, via AFLDB_PYTHON | Environment-specific |
| draftguru-acquisition 2, fitzroy-core-import 4 | 6 | Gitignored data/sources files absent. Still fail with psycopg supplied. The P6 worktree lacks the same directories | Missing local fixture or data |
| b1a-successor-lib 2, prune-not-found 4 | 6 | Windows-only: EPERM symlink, chmod ENOENT, bash stub. Both pass on Linux | Environment-specific |
| db-test-rebuild | 0 failed tests, 1 error | Windows-only vitest source-map SyntaxError in convert-source-map. No error on Linux | Environment-specific |
| 101 integration files, 0 tests each | not run | "AFLDB_TEST_DATABASE_URL must be set" (99) or "DATABASE_URL is not set" (2) | Missing database dependency |

The totals add up: 80 + 6 + 6 = 92 failed tests, plus 1 error. Failing files: 7 + 2 + 2 + 1 + 101 = 113.

Rerun with a schema-only isolated DB (migrations 1-119 plus privileges):
- Full suite at b5974982: 79 files failed, 237 passed, 6 skipped. Tests: 489 failed, 16,513 passed, 1,087 skipped, 2 expected-fail (18,114 total).
- Integration files passing: 26 of 102 (was 1). So 25 of the 101 are proven "Missing database dependency".
- The 76 integration files still failing need a seeded afldb_test (clubs, sources 'afltables', players). Of these, 69 fail in suite setup, so their tests were not counted as failed. Class: Missing local fixture or data.
- The 79 failing files are the 76 integration files plus draftguru-acquisition, fitzroy-core-import and special-records-replay-parity. special-records-replay-parity (9 tests) fails on a missing season FK.
- v2-coleman-publication reads AFLDB_TEST_PYTHON, not AFLDB_PYTHON. With it set, all of its tests pass. awards-reload-links has 5 failures from the missing 'afltables' source row.

Comparison with 1d819a91:
- package.json and package-lock.json are identical, and src/db, packages and tools are unchanged between the commits.
- I ran the same 79 files on a fresh schema-only DB. 79 files failed at both revisions; 490 tests failed at base against 489 at head.
- Only 2 differences: 68 settle-afltables tests skipped at base and passed at head, and 1 venue-records test failed at base and passed at head. Both depend on earlier files leaving club rows in the shared DB, so they are order effects, not regressions.

Not proven: a seeded run. With a rebuilt afldb_test the 76 integration files and 3 data files are not shown to pass. They are proven missing-data failures that are identical pre-P6.

(2) REPOSITORY FILES CREATED OR EDITED
None. No file in D:\dev\afldb-issue-388 was touched. I created files only outside it:
- Scratchpad (C:\Users\stuar\AppData\Local\Temp\claude\s\962392472703\scratchpad\tests-reconcile\): the helper scripts summ.js, summ2.js and cmp.js, plus the copied logs and summaries.
- Windows clone at D:\tmp\afldb-i388-p6-winrun, with its npm-ci, nodb log and nodb JSON files next to it in D:\tmp.
- Host workspace /mnt/ssd/afldb-i388-p6-tests-20261217T0714Z (b5974982 in src, 1d819a91 in base, a psycopg venv, the isolated cluster, logs and JSON). It is left in place.

(3) COMMANDS RUN AND OUTCOME
- git clone to D:\tmp and `npm ci` on Windows, then a Windows no-DB `vitest run`. Outcome: 92 failed, as above.
- On the host: git clone of b5974982, `npm ci --include=dev`, and a second clone of 1d819a91 sharing node_modules.
- A no-DB `vitest run` on the host: 86 failed.
- isolated-pg init, start, roles and create-db for two DBs (afldb_v2_i388p6_test and afldb_v2_i388p6b_test), then `db:migrate:test` (119 applied) and `db:privileges:test` on both. All exited 0.
- Python venv with `pip install "psycopg[binary]"`. This succeeded.
- A 9-file run with AFLDB_PYTHON: 7 failed, all missing local data.
- A full with-DB `vitest run` at b5974982: 489 failed.
- A 79-file run at 1d819a91 with DB: 490 failed.
- A coleman and awards-reload-links rerun with AFLDB_TEST_PYTHON.
- `isolated-pg stop`. Outcome: server stopped, port 55671 no longer listening, no process of mine left.
- Log copying and a secret scan. Only the repo tests' own placeholders (`u:pw@h`, `p%40ss`) appear.
- The DEV service, its database and its timers were not touched.

(4) BACKGROUND SHELLS
All finished: the Windows no-DB run (EXIT 1), the Linux no-DB run (EXIT 1), the with-DB run (EXIT 1), the base run (EXIT 1) and my wait-loops. Nothing is left running.

(5) FINDINGS MED OR ABOVE
None. There is no regression and nothing above LOW.

Recommended next action: treat the baseline as "Environment-specific or missing data" and record it that way. If a clean with-database gate is wanted, provision afldb_test via `db:test:rebuild`, which needs data/sources, then rerun the commands below.

Rerun commands (workspace path W adjustable):
```
export PATH=$HOME/.nvm/versions/node/v22.23.2/bin:$PATH
W=/mnt/ssd/afldb-i388-p6-tests-20261217T0714Z; cd $W/src
export AFLDB_V2_PG_ROOT=$W/pg AFLDB_V2_PG_BIN=/usr/lib/postgresql/16/bin AFLDB_V2_PG_PORT=55671
export AFLDB_PYTHON=$W/venv/bin/python AFLDB_TEST_PYTHON=$W/venv/bin/python
npx tsx tools/v2/isolated-pg.ts init; npx tsx tools/v2/isolated-pg.ts start; npx tsx tools/v2/isolated-pg.ts roles
npx tsx tools/v2/isolated-pg.ts create-db afldb_v2_NEW_test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:migrate:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npm run db:privileges:test
npx tsx tools/v2/isolated-pg.ts run afldb_v2_NEW_test -- npx vitest run --maxWorkers=8 --reporter=default --reporter=json --outputFile.json=$W/db-NEW.json
npx tsx tools/v2/isolated-pg.ts stop
```
The venv setup is `python3 -m venv $W/venv; $W/venv/bin/pip install "psycopg[binary]"`.

Logs are in C:\Users\stuar\AppData\Local\Temp\claude\s\962392472703\scratchpad\tests-reconcile\ (clean-db-b5974982.log, clean-base-db-1d819a91.log, clean-nodb-b5974982.log, win-nodb-b5974982.clean.log, cmp-full.txt, db-summary.txt). The cmp-full.txt file holds the base-vs-head comparison.
