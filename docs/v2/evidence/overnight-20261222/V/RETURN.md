# Stream V return: clean CAND-M `3439bb3f` validation (COMPLETE)

Updated 23 Dec 2026 02:50 AEDT. Full detail: `VALIDATION.md`. Proposed records: `LEDGER-PROPOSAL.md`.

## 1. Findings
- **CAND-M passes its full documented validation on a correctly provisioned Linux environment. No CAND-M defect.**
  The 351 stream's 119 DB-free failures were all environmental: all 119 pass here, plus 39 `coach-reconciliation` tests
  that had not been collected there (14,464 + 119 + 39 = 14,622).
- Identity: CAND-M `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`, tree `2a75e8b5ef998239149ddfbec254c8faa2b287b6`. That tree
  is the tree of commit `f270a540` (the PR #94 head). The brief called `f270a540` the tree, but it is the commit.
- The 22 Dec cycle validation ran on `7b129a54`, not on CAND-M. The diff to CAND-M is records only: 194 evidence files plus
  `CHANGELOG.md`, `IssuesIndex.md` and `issues.md`. This run on CAND-M reproduces every one of its figures exactly.
- ISSUE-418 shows up again on CAND-M: `ladder_identity_contract.py` gives 105 PASS / 1 FAIL, with only-acquired 2026 pairs. I did not fix it here.
- New (Low, testing): one wall-clock assertion in `club-comparison` fails on a busy shared host. It needs a
  `getClubBrownlowHistory` warm median under 250 ms. The median was 262-292 ms at load average 12-20, against 194-232 ms
  when the test passes. I reproduced this on fresh seeded and fresh tier P copies, so the base is not the cause, and it
  passed inside the authoritative tier P run. Proposed issue text is in LEDGER-PROPOSAL §3.

## 2. Changes made
None to any repository or branch. `D:\dev\afldb-on-candm` was only read: one `git fetch` and two `git bundle create` to my
scratchpad (both bundles now deleted). The worktree is still clean at `3439bb3f`.

## 3. Commits
None.

## 4. Tests executed
Every run used host streamanator, Node v22.23.2, npm 10.9.8, Python 3.12.3 with psycopg 3.3.4, PostgreSQL 16.16 and
revision 3439bb3f. All commands and test files are CAND-M's own. The lifecycle harness is a records script from origin/main
`4c39faa9`, changed only in its paths and ports.

| Run | Passed / failed / skipped | Exit |
|---|---|---|
| test:preflight; with the ISSUE-413 root; `--expect-base tier-p`; `--expect-base seeded` | READY ×4 | 0 |
| typecheck / lint:gate (ratchet 338/43 = baseline) | clean / PASSED | 0 / 0 |
| ledger suites (gap029-ops, gap029-assembly, deploy-release, migration-checksum) | 235 / 0 / 0 | 0 |
| DB-free, root set | 14,624 / 0 / 22 (220 files) | 0 |
| DB-free, no root (`npm run test:unit`) | 14,622 / 0 / 24 (2 of them blocked: B1, B2) | 0 |
| Integration, per-file, tier P copy | 3,828 / 0 / 87 (104 files) | 1 (by-design Coleman refusal only) |
| Integration, per-file, seeded copy | 3,824 / 4 / 87 (G-a, G-b, N7 by design; plus the club-comparison ceiling) | 1 |
| club-comparison alone ×4 (2 seeded, 2 tier P copies) | 69/1, 69/1, 70/0, 69/1 | 1, 1, 0, 1 |
| release-gates alone | 79 / 0 / 3 | 0 |
| OD-5; bpop; gridley-tierp | 74; 4; 1,223 | 0, VERIFIED each |
| brownlow-policy-2025 / -eligibility-2025 (root) | 8 / 3 | 0, VERIFIED |
| brownlow-policy / -eligibility (no root) | 5 + 3 declared blocked / 1 + 2 declared blocked | 0, VERIFIED |
| Coleman schema-only; Coleman populated (negative control) | 28; 0/0/28 | 0 VERIFIED; 1 NOT VERIFIED (correct) |
| import-role-match-lock; db-promotion-receipts; isolated-populated-lifecycle | 1; 7; 17 | 0, VERIFIED each |
| ISSUE-265 Phase B | 11/11, evidence clean | 0 |
| 351 lifecycle on a private restore of the verified 22 Dec dump | 45 / 45 rows PASS | 0 |
| `tests/python/ladder_identity_contract.py` | 105 / 1 (ISSUE-418) | 1 |

Run durations are in VALIDATION.md. Wall clock for the whole stream was 22:27 to 02:45 AEDT, shared with other streams through the semaphore.

## 5. Blockers and owner decisions
- No blocker for CAND-M.
- Owner decision (optional, Low): how to handle the load-sensitive `club-comparison` performance ceiling. The options are
  in LEDGER-PROPOSAL §3. Recommended: (a) a `docs/testing.md` note that wall-clock ceilings are authoritative only on a
  quiet host, and must be re-run alone on that host before any failure is read as a regression.

## 6. Evidence locations
- Return dir: `VALIDATION.md`, `LEDGER-PROPOSAL.md`, and `evidence/`. That folder holds the step logs (`setup.txt` with
  prerequisite hashes, `dbchain.txt`, `nodb.txt`, `main.txt`, `recheck.txt`), the vitest summaries and small reports, the
  dedicated, Phase B and club-comparison logs, `lifecycle/` (`results.tsv`, `run-all.out`, `commands.log`,
  `release-n.json`) and every host script (`scripts/`).
- Raw logs and the full vitest JSON are on streamanator under `/mnt/ssd/afldb-overnight-20261222/V/evidence/` (about
  16 MB). The lifecycle logs are in `V/life/logs/`, and the Phase B logs are in `V/afldb-vcm-phaseb-20261222/logs/`.

## 7. Resources created
| Resource | State | Needed? |
|---|---|---|
| `/mnt/ssd/afldb-overnight-20261222/V/` (21 GB): `src` (CAND-M clone + staged snapshot copies + `.venv` + node_modules), `pg` (cluster data; databases `afldb_v2_rb_vcm_test`, `afldb_v2_vcmbase_test`, `afldb_v2_rb_vcmp_overlay_test`, `afldb_v2_vcmschema_test`, the `i322` set, `afldb_v2_rb_vcmlc_test`), `life/` (lifecycle workspace incl. the copied dump, restored simulated production DB data, release builds, `srcN/.env` mode 600 for the SIMULATED cluster), `life.drv/`, `in/candm.bundle`, `afldb-vcm-phaseb-20261222/` (runner removed its cluster; logs/JSON remain), `bridge/`, `tierp/`, `capture-root/`, `lc-capture/`, `scripts/`, `evidence/` | **kept, as instructed**. Note: `life/` holds a copy of the production dump and a restored copy of production data; it should be removed by literal path when the coordinator no longer needs it | coordinator decides |
| Isolated cluster `V/pg`, port 55630 | **STOPPED** (`pg_ctl stop` done; nothing listens on 55630-55649) | no |
| Phase B cluster, port 55631 | stopped and removed by its runner (port free) | no |
| Lifecycle clusters 55632 (sim) / 55633 (restore); smoke ports 55634/55635 | stopped by the harness `stop` phase; no listener | no |
| Processes | none left running (all lanes finished) | no |
| Workstation scratch bundles | deleted | no |

## 8. LEDGER-PROPOSAL.md
Present. It holds: the ISSUE-351 evidence paragraph, the ISSUE-418 re-observation and one proposed new Low issue (no ID
allocated). No CHANGELOG entry.
