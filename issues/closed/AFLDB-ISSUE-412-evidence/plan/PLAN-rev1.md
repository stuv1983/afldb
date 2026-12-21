# Plan: AFLDB-ISSUE-412 test infrastructure and regression reliability (rev 1, 2026-12-21)

Contract: `D:\tmp\test-infra-20261221\OWNER-REQUEST.md` (12 sections, verbatim owner request; section 2 is the
per-task CLAUDE.md section 9/12 authorisation). Not ISSUE-388; does not reopen it.

## 0. Facts established before planning (orchestrator, read-only, 21 Dec 17:30-17:45 AEDT)

- origin/main = `faef8899` (PR #89). `D:\dev\afldb-main` fast-forwarded to it (clean). Highest issue id in `issues.md` is 411, so
  the new id is **AFLDB-ISSUE-412**.
- Matching prior issues: **ISSUE-363** (resolved 22 Nov: `tests/python-interpreter.ts` `resolveTestPython` honours `AFLDB_PYTHON`,
  then `PYTHON`, then `<root>/.venv`, then `python3`; opt-in per-file disposable databases `AFLDB_TEST_PER_FILE_DB`; leaked-fixture
  guard; tier S/P isolated rebuild); ISSUE-358 (Linux unit suite red at main, resolved); ISSUE-374/278 (DB identity guards);
  ISSUE-093/108/146 (rebuild contract). 412 builds on 363; it does not reopen it.
- The 80 psycopg failures: the six suites use `resolveTestPython`; the worker's no-DB run set no `AFLDB_PYTHON` and had no
  in-tree `.venv`, so they fell back to system `python3` (3.12.3, no psycopg). `tests/integration/v2-coleman-publication.test.ts:778`
  alone reads `AFLDB_TEST_PYTHON` (not `AFLDB_PYTHON`), the inconsistency. No requirements file declares psycopg for tests; the only
  declaration is `tools/rebuild/python-runtime.requirements.txt` (hash-pinned pip/psycopg/psycopg-binary 3.3.4/typing-extensions,
  cp312 manylinux x86_64; ISSUE-316). No documented command creates the test `.venv`.
- The worker's host workspace `/mnt/ssd/afldb-i388-p6-tests-20261217T0714Z` (and any `-pg`) is **already absent**; port 55671
  not listening; `arm` owns 0 postgres processes; the only long-running `node` (pid 4010875, cwd
  `/home/arm/afldb-releases/releases/3d3b89fbe0e7-...`) is the DEV app (unrelated, untouched). `D:\tmp\afldb-i388-p6-winrun` is
  absent (main session).
- **The source data the worker called absent everywhere is retained on the host**, hash-verified in earlier runs:
  `/mnt/ssd/afldb-rem3-rebuild-20261114/cand/data/sources/` (fitzRoy `c2-2026-final-core-v1`, ladder `c2-2026-final-ladder-v1`,
  AFL API rosters `rosters-20260905`, club lists `club-lists-20260905`, coaches `coaches-20260905` incl. raw tar, DraftGuru
  `annual-html-20260826`) plus `data/records/first-kick-goal.csv`; and `/mnt/ssd/afldb-rem3-qual-20261114/cand/data/sources/`
  (fitzRoy `full-history-20260902`, DraftGuru `person-html-20260826` incl. `sample.json`). Provenance: `docs/v2/isolated-rebuild.md`
  section 6 (RB-1) and `docs/v2/evidence/remediation-20261114/run3/rebuild/inputs.tsv`.
- Existing approved seed tooling: `tools/db/rebuild-test.ts --target isolated` (tier S, 30 stages, 91 checks) inside
  `tools/v2/isolated-pg.ts run`, name `afldb_v2_rb_*_test`; tier P overlay `tools/v2/rebuild-tier-p.ts`.
- Host: streamanator, 24 cores, 31 GiB RAM, `/mnt/ssd` 453 GiB free, `/` 62 GiB free, PG16 at `/usr/lib/postgresql/16/bin`,
  python3 3.12.3, node v22.23.2 via nvm.
- The two order effects are confounded in the worker's evidence: "head" was a full-suite run and "base" a 79-file run, so earlier
  passing files leaked club rows into the shared schema-only database in one run and not the other.

## 1. Protected (never read-write, start, stop, move, delete)

Production; the DEV app, its database, timers and checkout `/home/arm/projects/afldb` (not even read: sources come from the rem3
copies); every shared `afldb_test`; ISSUE-350 (`/mnt/ssd/afldb-i350-*`, `D:\dev\afldb-issue-350`, its G0c on Tue 22 Dec from 07:30
AEDT, its evidence); RB-1 `/mnt/ssd/afldb/workspaces/afldb-i316-rb-I-20261023T0905Z` and its symlink; all `/mnt/ssd/afldb-rem3-*`
workspaces (read-only source copies only); `D:\dev\afldb-issue-388` and its `.codex/`; `D:\tmp\afldb-v2-pg16`; `D:\afldb-retained\`;
no `wsl`, no `lxc`. No DSN with a password in argv; no `pgrep -af`/`ps aux`.

## 2. Steps

| Id | Step | Output | Verification |
|---|---|---|---|
| S0 | `afldb-reviewer` plan review (this file) | review return | CRIT/HIGH stops the run |
| S1 | `npm run worktree:bootstrap -- --issue 412 --branch claude/issue-412` from `D:\dev\afldb-main`; `npm run preflight -- --mode implementation --issue 412`. Open ISSUE-412 in `issues.md`, Open Issues table and `IssuesIndex.md`; runbook `issues/open/AFLDB-ISSUE-412.md` (this plan); evidence `issues/open/AFLDB-ISSUE-412-evidence/` with the verbatim worker report, its summaries (`nodb-summary.txt`, `db-summary.txt`, `cmp-full.txt`), helper scripts, short log extracts with line refs, and a sha256/size manifest of all 17 raw worker logs (raw logs >100 KB not committed; they stay in `D:\tmp\test-infra-20261221\worker-logs\`) | committed records | preflight PASS; files listed in the manifest hash-match |
| S2 | Fresh host workspace `W=/mnt/ssd/afldb-i412-tests-<UTCstamp>` (`$W/src` clone of the pushed branch head, `$W-pg` own isolated-pg cluster on a verified-free port 557xx). `npm ci`. In-tree `.venv` from the hashed requirements file with python3.12 (no global pip). Stage `data/sources` + `data/records/first-kick-goal.csv` by read-only copy from the rem3 copies, `chmod a-w`, verified against the tracked manifests/pins (existing verifiers; the rebuild preflight re-verifies). Record inputs.tsv | workspace | hashes equal; `.venv/bin/python -c 'import psycopg'` rc 0 |
| S3 | Linux baseline at `faef8899` (unchanged code), DB-free: (a) no venv, no sources (expect the worker's 86); (b) venv only; (c) venv + sources. JSON reporter per run | before table | counts reconcile with the worker's |
| S4 | Python: make `v2-coleman-publication` use `resolveTestPython` (one documented resolution order; `AFLDB_TEST_PYTHON` retired with a compatibility read or documented removal, reviewer to rule); document and script the test venv bootstrap using the existing hashed requirements convention; preflight checks the resolved interpreter imports psycopg. Verify all seven Python-backed suites (after-siren-normalisation, brownlow-season-artefact, father-son-reconciliation, sibling-reconciliation, height-reconciliation, reference-data, coach-reconciliation) plus v2-coleman-publication | code + doc | 7 suites green on Linux via `.venv` auto-resolution with no env var |
| S5 | Missing sources: read draftguru-acquisition and fitzroy-core-import tests; record exact files, labels, manifests and provenance. Expected classification: real-snapshot contract tests (assert frozen counts over accepted snapshots), so synthetic data would weaken them; keep them, make absence fail with an explicit message naming the label, path and staging command (never skip); add a small synthetic fixture test only where the logic is separable and adds coverage | code + doc | red without sources with the new message; green with sources |
| S6 | Windows/Linux: reproduce on the workstation (Node v26.13.1 now present; note version mismatch) b1a-successor-lib, prune-not-found, db-test-rebuild. Confirm symlink EPERM / chmod / bash causes; root-cause the convert-source-map runner error. Make harnesses portable where practical without weakening; otherwise declare Linux-only requirement explicitly (visible, reason-carrying, counted and documented; mechanism for reviewer to rule). No production code change for Windows | code + doc | Linux unchanged green; Windows outcome recorded |
| S7 | Seeded integration DB: tier S `rebuild-test.ts --target isolated --acknowledge-destroy afldb_v2_rb_i412_test` at the branch head (migrations through 119) with the staged inputs, inside `isolated-pg run`, launched detached with a monitored log; DraftGuru bridge child per `docs/v2/isolated-rebuild.md` section 5 if the suites need it. That database is the template, never written by tests; integration runs use `AFLDB_TEST_PER_FILE_DB=all` copies or `create-db --template` copies. Determine the minimum seed classes from schema-only failure texts (clubs/identities, organisations, sources, seasons, players, matches/stats, draft and award reference) and record them; conclusion expected: the tier S rebuild is the minimum legitimate seed, no synthetic substitute. DB identity safeguards: audit existing guards (`tests/setup.ts`, `tests/integration/guard.ts`, `packages/testing/src/dsn-policy.ts`, per-file policy, isolated-pg marker, rebuild-test refusals); add a seed-sentinel check (schema-only DB detected) to the preflight | template DB + findings | rebuild 91 checks PASS (or exact stage failure recorded) |
| S8 | Isolation: on a fresh schema-only copy and a fresh seeded copy, run settle-afltables and venue-records alone, forward, reverse and shuffled (`--sequence.shuffle` with recorded seed), shared and per-file; use the existing per-file residue audit / whole-DB fingerprint to find which file leaves club rows; check env-var restoration, sequence-id dependence, mutable shared fixtures. Fix confirmed defects without weakening assertions | code | deterministic across orders; red/green proof |
| S9 | Preflight `npm run test:preflight` (new `tools/dev/test-preflight.ts`, pure checks unit-tested DB-free): Node major, `node_modules`, resolved Python + psycopg, required source labels present, platform notes, DB URL set, `_test` suffix, live `current_database()` equals the URL, migration ledger head, seed sentinels; exit non-zero with exact remediation. Add `test:unit` (excludes `tests/integration`) and `test:integration` (only `tests/integration`) scripts; `npm test` unchanged | code + tests | unit tests pass; preflight PASS in W, FAIL with named causes in a bare clone |
| S10 | Final validation in W at the final head: full DB-free suite (venv + sources); full integration suite per-file mode on the seeded template; integration shared mode on one fresh seeded copy (isolation evidence); typecheck + lint gate; one Windows DB-free run. Report passed/failed/skipped/runner errors/unexecuted suites/missing prerequisites/genuine regressions/remaining infra defects, DB-free and integration separately | after table | zero unexplained failures, zero runner errors on Linux |
| S11 | Docs: new `docs/testing.md` (runtimes, Python deps, bootstrap, sources + provenance, DB creation/seeding, safety checks, exact commands, expected results, cleanup); link from README "Testing" and `docs/deployment.md` section 8; CHANGELOG Unreleased; issues.md/IssuesIndex | docs | links resolve |
| S12 | Cleanup: worker resources (Windows clone and host workspace already absent: record; verify the `D:\tmp\test-infra-20261221\worker-logs\` copies by sha256 against the scratchpad originals and the three `D:\tmp\afldb-i388-p6-winrun-*` files, then delete exactly those originals and the `tests-reconcile` dir). Own: stop the cluster (`isolated-pg stop`, wait on postmaster), confirm no process, remove W and W-pg after evidence is committed | cleanup record | sizes reclaimed; nothing listening |
| S13 | `afldb-closure` on the final diff; `afldb-reviewer` independent review of the test infrastructure and DB safety controls (owner section 11); resolve material findings; commit, push, PR, merge (owner-authorised), no deployment | PR + merge SHA | closure PASS; review findings resolved |

## 3. Decisions requested from the reviewer

D1 Linux-only test declaration mechanism on Windows (explicit reason-carrying skip vs keep failing with an explicit "requires Linux" error).
D2 `AFLDB_TEST_PYTHON`: retire in favour of `resolveTestPython`, or keep as a first-priority alias.
D3 Seed-sentinel: preflight-only, or also a fail-fast in the integration guard (would break the ~25 suites that pass on a schema-only
database, e.g. under a schema-only per-file base).
D4 Whether a schema-only database should remain a supported integration base at all.
