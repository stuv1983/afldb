# CAND-M `3439bb3f` clean validation (Stream V, overnight 22-23 Dec 2026)

**Verdict: CAND-M passes its full documented validation on a correctly provisioned Linux environment. No assertion
failure is attributable to the candidate.** Every previous "environmental" failure (351 stream: 119 DB-free failures) is
gone once the prerequisites `docs/testing.md` lists at CAND-M are present; nothing was modified, waived or skipped to get
there. Two findings, neither a candidate defect: (1) the standalone Python ladder contract fails exactly as ISSUE-418
describes; (2) one wall-clock performance assertion in `club-comparison` (warm median < 250 ms) fails when the shared host
is busy (medians 262-292 ms under load avg 12-20 vs 194-232 ms when it passes), reproduced on both bases; it passed inside
the authoritative tier P run.

Headline: DB-free 14,624/0/22 (root) and 14,622/0/24 (no root); integration on tier P 3,828/0/87; every dedicated
profile and own-base suite VERIFIED; Phase B 11/11; release-gates 79/0/3; typecheck and lint gate exit 0; the 351
release/rollback lifecycle on a private restore of the verified 22 Dec production dump 45/45.

## 1. Revision and environment

| Item | Value |
|---|---|
| Revision | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310` (CAND-M), tree `2a75e8b5ef998239149ddfbec254c8faa2b287b6` (= tree of `f270a540`, the PR #94 head; CAND-M is its merge with an identical tree). `git status --porcelain` empty after staging and at the end of every lane |
| Source | `git bundle create … HEAD` in the read-only worktree `D:\dev\afldb-on-candm` (bundle sha256 `7f684fb6…679b`), cloned on streamanator to `/mnt/ssd/afldb-overnight-20261222/V/src`, detached at CAND-M; no `.env` |
| Host | streamanator, Linux, shared with other overnight streams (every heavy job through `heavy.sh`) |
| Node / npm | v22.23.2 / 10.9.8 (nvm, first on `PATH`); `npm ci` exit 0; `package-lock.json` sha256 `b00efd0c…d702d` |
| Python | 3.12.3 in-tree `.venv`, `pip --require-hashes` from `tools/rebuild/python-runtime.requirements.txt` (sha256 `8dca4ef0…c43c`); psycopg 3.3.4; `zoneinfo` `Australia/Melbourne` resolves (system tzdata) |
| PostgreSQL | 16.16, isolated cluster `V/pg` on 127.0.0.1:55630 (`tools/v2/isolated-pg.ts`); Phase B's own cluster 55631; lifecycle clusters 55632/55633, smokes 55634/55635. Every DSN supplied by `isolated-pg run` or mode-600 files; none in argv |
| Snapshots (testing.md §3), copied read-only by name with `cp -a` | see `evidence/setup.txt` for file counts and per-tree sha256: rosters-20260905 (16 files), club-lists-20260905 (43), c2-2026-final-core-v1 (132), c2-2026-final-ladder-v1 (130), coaches raw/ (387) + raw tar (`24685690…1e4a`), annual-html-20260826 (90), full-history-20260902 (131), person-html-20260826 (247, the complete copy), draftguru full-history-20260826 (42), first-kick-goal.csv (`8f234f3b…a036`). Sources: `/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data`, `/mnt/ssd/afldb-rem3-qual-20261114/cand`, `/mnt/ssd/afldb-close-20261108T061620Z`, `/mnt/ssd/afldb-backlog-20261122-dg/src` (all listed in testing.md §3; never written). Nothing under `data/sources/afl_api/fixtures`; the withheld 2025 inputs absent (preflight PASS) |
| ISSUE-413 source root | `/mnt/ssd/afldb-retained-sources/i413-afl-api-2025-20261222`, read-only, `SHA256SUMS` sha256 `2a3ce9eb…18f8` (= testing.md); preflight with the root: "every pinned 2025 rehearsal snapshot verifies" |
| Not touched | production, `afldb_dev`, shared `afldb_test`, DEV services, ISSUE-331/350 material, the refused Brownlow templates |

Bases (`evidence/dbchain.txt`): `afldb_v2_rb_vcm_test` rebuilt by `rebuild-test.ts --target isolated` in 530 s,
**`AFLDB-FINAL-VALIDATION PASSED: 91 checks`**; bridge child exported (sha256 `17971be2…e965`); bridged base
`afldb_v2_vcmbase_test` (`import_draftguru.py --label annual-html-20260826`, `ANALYZE`); tier P overlay
`afldb_v2_rb_vcmp_overlay_test` ("64 written and verified", "8 written", content fingerprint `5f05e1a3…7e6f`); schema-only
`afldb_v2_vcmschema_test`. Preflights on the copies: `--expect-base tier-p` READY (parity 119/119, overlay present),
`--expect-base seeded` READY (INFO: overlay absent, as designed).

## 2. Results (candidate-native: every command and test file is CAND-M's own)

"Exit" is the command's own exit code. Durations are the run itself (semaphore waits excluded).

| # | Run | Command | Passed | Failed | Skipped (declared) | Exit | Duration |
|---|---|---|---|---|---|---|---|
| 1 | Test preflight | `npm run test:preflight` | READY, 0 blockers (1 WARN: no test DB named) | 0 | | 0 | 1 s |
| 2 | Test preflight, source root | same + `AFLDB_BROWNLOW_REHEARSAL_SOURCE_ROOT` | READY, pins verify | 0 | | 0 | 3 s |
| 3 | Typecheck | `npm run typecheck` | clean | | | 0 | 139 s |
| 4 | Lint gate | `npm run lint:gate` | ratchet PASSED: 338 errors in 43 files = baseline 338/43 (existing debt) | | | 0 | 119 s |
| 5 | Ledger suites | vitest `gap029-ops`, `gap029-assembly`, `deploy-release`, `migration-checksum` | 235 (104 + 35 + 84 + 12) | 0 | 0 | 0 | 34 s |
| 6 | **DB-free, source root set** | `vitest run --exclude "tests/integration/**"` | **14,624** (220 files) | **0** | 22 | 0 | 791 s |
| 7 | **DB-free, no root** (`npm run test:unit`) | | **14,622** (220 files) | **0** | 24 (incl. 2 blocked B1, B2) | 0 | 798 s |
| 8 | **Integration, per-file, tier P copy** | testing.md §5 command on `afldb_v2_vcmintp_test` | **3,828** (104 files; incl. 2 expected-fail) | **0** | 87 | 1 (only the by-design `v2-coleman-publication` refusal, row 16) | 2,986 s |
| 9 | Integration, per-file, seeded copy | same on `afldb_v2_vcmints_test` | 3,824 (104 files) | 4 = G-a, G-b, N7 (by design without tier P) + 1 `club-comparison` wall-clock ceiling under host load (section 3) | 87 (identical titles to row 8) | 1 | 3,174 s |
| 9a | `club-comparison` alone, per-file, fresh seeded copies ×2 / fresh tier P copies ×2 (load avg 12-14) | same, one file | 69, 69 / 70, 69 | 1, 1 / 0, 1 (the same ceiling test) | 0 | 1, 1 / 0, 1 | ~26 s each |
| 10 | `release-gates` alone, shared, fresh seeded copy | | 79 | 0 | 3 (declared gaps) | 0 | 4 s |
| 11 | OD-5 | `run-dedicated-suite.sh <base> afldb_v2_rb_vcmod5_test --profile od5` | 74 | 0 | 0 | 0, VERIFIED | 46 s |
| 12 | Brownlow pending, populated | `AFLDB_POPULATED_REHEARSAL_STATE=1 … --profile brownlow-pending-populated` | 4 | 0 | 0 | 0, VERIFIED | 2 s |
| 13 | Gridley tier P | `<overlay> afldb_v2_vcmgc_test --profile gridley-tierp` | 1,223 (G-a, G-b, N7 passed) | 0 | 0 | 0, VERIFIED | 386 s |
| 14 | Brownlow policy, strict | root + `--profile brownlow-policy-2025` | 8 (S3, S5, S7) | 0 | 0 | 0, VERIFIED | 2,288 s |
| 15 | Brownlow eligibility, strict | root + `--profile brownlow-eligibility-2025` | 3 (T1, T3) | 0 | 0 | 0, VERIFIED | 156 s |
| 14n | Brownlow policy, no root | `--profile brownlow-policy` | 5 | 0 | 3 = exactly the declared ISSUE-413 blocked S3, S5, S7 | 0, VERIFIED | 1,170 s |
| 15n | Brownlow eligibility, no root | `--profile brownlow-eligibility` | 1 | 0 | 2 = exactly the declared ISSUE-413 blocked T1, T3 | 0, VERIFIED | 154 s |
| 16 | Coleman on its schema-only base | `<schema> afldb_v2_vcmcoleman_test --min-passed 28 -- v2-coleman-publication` | 28 | 0 | 0 | 0, VERIFIED | 9 s |
| 16n | Coleman on the populated base (negative control) | same on `afldb_v2_vcmbase_test` | 0 | 0 | 28 | 1, NOT VERIFIED (correct: by-design `beforeAll` refusal) | 7 s |
| 17 | `import-role-match-lock` | rb copy, `AFLDB_ISSUE274_IMPORT_LOCK=1`, DSN set in the child; `dedicated-suite-verify --min-passed 1` | 1 | 0 | 0 | 0, VERIFIED | 2 s |
| 18 | `db-promotion-receipts` | ISSUE-322 recipe; verify `--min-passed 7` | 7 | 0 | 0 | 0, VERIFIED | 4 s |
| 19 | `isolated-populated-lifecycle` | fresh migrated rb DB + `load_reference_data.py` (all groups); verify `--min-passed 17` | 17 | 0 | 0 | 0, VERIFIED | 24 s |
| 20 | ISSUE-265 Phase B | `run-issue265-phase-b.sh --workspace V/afldb-vcm-phaseb-20261222 --port 55631 --checkout V/src --remove` | 11 | 0 | 0 | 0; "PASS (11/11, cluster stopped, port free)"; evidence clean: retainedBatches 14/14, residue {}, fingerprintsEqual true, teardownProblems 0 | 346 s |
| 21 | Python ladder label contract (ISSUE-418 probe) | `.venv/bin/python tests/python/ladder_identity_contract.py` (witness staged) | 105 checks | **1** (ISSUE-418) | 0 | 1 | <1 s |

### Release/rollback lifecycle (351 harness) on a restore of the verified 22 Dec production dump

Harness: the 351 record's `scripts/candm-life.sh` (from origin/main `4c39faa9`, a records-only file) with only `W`, the four
ports (55632-55635) and two port greps changed (`evidence/scripts/m119-life.sh`, header states the diff); `run-all.sh` runs
the same phases minus `qual` (rows 3-7 above replace it on the same revision). Code under test is the candidate's own
(`prod-stage.sh`, `release.mjs`, migrations of CAND-M, plus R0 `7d92042f` and CAND5 `24a21815` exactly as in the record).
Dump: `/mnt/ssd/afldb-offhost-prod/afldb_prod-20261222-022645.dump`, `.verified-` marker present, sha256 `99270339…2e11`
(equal to the record), copied (never modified) into the workspace and restored into a PRIVATE cluster: `pg_restore` exit
0, 0 stderr lines, ledger 118 rows, names digest `e3ffb49e…`. Duration 15 min. All clusters stopped by the harness's `stop`
phase; no listener on 55632-55635.

**45 of 45 rows PASS** (`evidence/lifecycle/results.tsv`): R0 prep/preflight at 118; CAND-M prep `LEDGER TREE PASS`,
preflight 5 / ledger base 0 / candidate 5 at 118; prep against an R0 checkout STOP 3 (F-001); R0 build (legacy profile
line); CAND5 build REFUSED; migration 119 applied (registry 55/0 → 57/2, app SELECT false/false → true/true); at 119
candidate 0 / base 5 / CAND-M preflight OK / R0 preflight 5; **`release.mjs build --revision 3439bb3f … --afldb-env production`
exit 0, `RELEASE READY 3439bb3f3c5e-3yHXVY4qahV8noIaOIuDX`, site design classic (db), `migrationLedger.status ok`**; capture,
capture check (ledger 119) and restore assembly (ledger byte-identical); rollback refusals ×3 and exact-ack accept; R0
serves `/ /seasons /seasons/2027 /players /search` 200 on the 119 schema, 0 error lines; roll-forward; synthetic
120 / renamed 119 / removed 050 / digest-only rename each refused by preflight, ledger and direct capture, each ledger
restored byte-identical; scratch 120 refused by the unit test, `check-ledger-tree`, the release build and wrapper prep.
`resolve-site-design --check` on the restored data: `{"design":"classic","source":"db"}`, 0 stored design rows. Identical
verdicts to the 351 record's 45 non-`qual` rows.

## 3. Reconciliation of every failure and skip

**Failures.** No correctness assertion failed in any candidate suite. Exit codes ≠ 0 are:
- Rows 8 and 9: vitest exit 1 from the `v2-coleman-publication` file-level refusal on a populated base (by design:
  "refusing to run: 1 Coleman 2001 row(s) already exist that this suite did not create"; its 28 tests skipped, never
  counted as passing; its real result is row 16, 28/28 VERIFIED).
- Row 9, `gridley-corpus` G-a ("has no probed dataset gap"), G-b ("conforms to the bounded approved-deferral policy") and
  N7 ("writes the run report and has no failing cells beyond the accepted ISSUE-373 residual"): **declared by design** on a
  seeded base without tier P (testing.md §6 "3 failed (G-a, G-b, N7: tier P absent)"); G-a's message names the missing
  labels (`anzac-playedin-1`, …). All three pass on tier P (row 13, VERIFIED, and inside row 8).
- Row 9 / 9a, `club-comparison` "keeps every warm H2H query under the query ceiling for both rivalry scales": **environment
  (shared-host load), not a candidate defect.** It is a wall-clock assertion: the warm median of 5 runs must be < 250 ms
  (`tests/integration/club-comparison.test.ts:2860`, `:3893`). The failing timing is always `getClubBrownlowHistory`:
  seeded run 291.5 ms (load avg ~20, other streams' builds and rebuilds running); alone on fresh seeded copies 271.4 and
  268.7 ms; alone on fresh **tier P** copies (load avg 12-14) one pass and one fail at 262.2 ms, so the base is not the
  cause. The same query's medians are 194-217 ms on the cycle's quiet-host runs of the same code
  (`cycle-20261222-validation/output/integ*-tierp.txt`) and 200-232 ms inside this stream's passing row 8. The test is
  correct but has only ~35-55 ms of headroom on this host, so it fails whenever the host is busy (the same class as the
  cycle's run-1 `player-matching` statement timeouts). All other 69 tests of the file pass every time. No quiet window
  was available tonight (load avg ≥ 11 with no heavy slot of this stream in use). Proposed tracking: `LEDGER-PROPOSAL.md`.
- Row 16n (negative control, correctly NOT VERIFIED); row 21 (ISSUE-418, below).

**ISSUE-418 (recorded separately; not a CAND-M defect, not fixed here).** `tests/python/ladder_identity_contract.py`: 105
PASS, 1 FAIL: "the tracked label contract matches the acquired witness exactly — only-acquired=[('Adelaide', 2026),
('Brisbane Lions', 2026), ('Carlton', 2026)] only-tracked=[]". It still reports "regenerates exactly 1,622 (label, season)
pairs" PASS and `validate_ladder_witness.py passes offline` PASS. The script is not part of any vitest suite or
`package.json` script, and the rebuild's ladder-witness stage passed (row: 91 checks). Exactly the ledger's description.

**Skips, DB-free (row 7, 24; testing.md §9 DB-free table, all 5 lines matched by title):** `special-records-replay-parity`
19 and `fitzroy-core-import` alias 1 (DB-backed; ran in rows 8/9), `db-test-rebuild` 1 `[requires a non-22 Node …]`,
`external-grids-import` 1 `[requires AFLDB_LEGACY_SQLITE …]`, `v2-brownlow-production-correction` B1, B2 2 `[blocked: …
AFLDB-ISSUE-413]` (counted blocked; with the root they ran and passed, row 6 = 22 skips). Skip titles are identical, file by
file, to the cycle run's `unit-root`/`unit-noroot` summaries.

**Skips, integration tier P (row 8, 87; §9 integration table):** `v2-coleman-publication` 28 → row 16;
`isolated-populated-lifecycle` 17 → row 19; `db-promotion-receipts` 7 → row 18; `import-role-match-lock` 1 → row 17;
`brownlow-pending-populated` 4 → row 12; `settle-afl-api` OD-5 1 → row 11; `settle-promotion-deadlock` 11 → row 20;
`v2-brownlow-production-correction` 8 + `v2-brownlow-eligibility-2025-rehearsal` 3 → rows 14, 15; `release-gates` 3 (the two
`[tracked gap: …]` and one `[declared gap: …]`, never executed by design); `gridley-aa-oracle` 1, `gridley-height-oracle` 1
(opt-in reports); `special-records-lifecycle` 1 (complement case); `data-editor` 1 (D-257-9 runtime skip). Every skip title
equals the cycle's authoritative run 2, file by file (14 files, 0 differences). Every skip with a dedicated home passed
there.

**Never executed on Linux (by design, testing.md §9 last paragraph):** the 3 `release-gates` declared gaps, the complement
case, D-257-9, the two opt-in oracles and the real-archive variant.

## 4. Comparison with earlier records

**351 stream (record §3: 14,464 passed / 119 failed / 24 skipped = 14,607).** Fully reconciled:
14,464 + 119 + 39 = **14,622** passed here, 0 failed, 24 skipped (14,646 tests). The 119 were 99 missing psycopg + 20
missing snapshots; every one of those tests passes here. The 39 extra tests are `coach-reconciliation`, which in the 351 run
failed at collection (`(0 test)`, the missing coaches raw tar at `coach-reconciliation.test.ts:509`) and so registered no
tests. Its 12-file rerun (919 / 20 / 1 = 940) maps to 939 passed / 0 failed / 1 skipped (the DB-backed fitzroy alias) on
the same 940 tests here.

**22 Dec cycle validation (14,622/0/24 DB-free; 3,828/0/87 integration).** That run was on
`7b129a549fa63c2bf7a9b50faf13ae48f946d155`, not on CAND-M. `git diff 7b129a54 3439bb3f` touches 197 paths: 194 under
`docs/v2/evidence/cycle-20261222-validation/` and `CHANGELOG.md`, `IssuesIndex.md`, `issues.md`; no code, test, tool,
migration or package file. This run on CAND-M itself reproduces every figure exactly: DB-free 14,624/0/22 (root) and
14,622/0/24 (no root), integration tier P 3,828/0/87, OD-5 74, bpop 4, Gridley 1,223, policy 8, eligibility 3, Coleman 28,
match-lock 1, receipts 7, lifecycle 17. The cycle's run-1 `player-matching` timeouts did not recur (27/27 inside row 8).

**Seeded integration (row 9) against testing.md §6.** 3,824 passed + 4 failed = 3,828 executed, 87 skipped: exactly the
tier P figure minus the three by-design tier P cases (3,825 expected passes) and minus the one load-dependent timing case.
Skip titles are identical to row 8 (14 files, 0 differences). §6's seeded row (3,818 / 3 / 87) is an un-re-measured
estimate on an earlier branch; the +7 passes are the 410 stream's and the gates stream's additions as for tier P.

**testing.md §6 (measured on earlier branches).** DB-free 14,546/0/24 and 14,548/0/22 there; +76 here come from the 410
(+69) and 351 (+7) streams merged into CAND-M (cycle README §3 arithmetic). Integration tier P 3,828 here vs the estimated
3,827/0/87 (the extra one is the 410 stream's `admin-season-lists` case, per the same arithmetic). `release-gates` 79/0/3
and the dedicated rows match §6 exactly.

## 5. Notes (INFO)
- The tier P content fingerprint here (`5f05e1a3…`) differs from the cycle's (`f7a52d56…`); they were built from two
  independent rebuilds. testing.md promises equal digests only for two builds from ONE base. The preflight's overlay
  signature check (64 labels, 8 Rookie overrides) passed and G-a/G-b passed. Not investigated further.
- Concurrency: other streams shared the host and the two heavy slots throughout; no timeout or flake occurred.
- `isolated-populated-lifecycle` was run with the all-groups recipe directly (the cycle's attempt-1 `sources`-only recipe
  was not repeated).
