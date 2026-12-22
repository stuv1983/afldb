# B1 review: CAND-M release delta, coverage matrix, tooling / deploy / database / data / dependencies / tests

Reviewer B1 (independent, read-only), 22 Dec 2026 (overnight cycle 22-23 Dec). No repository file was edited, nothing was committed, no host
other than the workstation was contacted (no production, no DEV, no streamanator).

## 1. Reviewed revisions

| Item | Value |
|---|---|
| Serving production revision (base) | `7d92042f` |
| Candidate (CAND-M, frozen) | `3439bb3f3c5ebb369deb05b47315a0f8be7c8310`, read from the detached worktree `D:\dev\afldb-on-candm` (clean) |
| Authoritative delta | `7d92042f..3439bb3f`: **8,191 files** (7,924 added, 267 modified, 0 deleted, 0 renamed), +4,231,682 / -1,570 lines |
| Outside `docs/`, `issues/`, `documentation/` | **729** files |
| Lifecycle evidence read | `origin/main` `4c39faa9`: `docs/v2/evidence/issue351-candm-repin-20261222/` (this folder is NOT in CAND-M; it was committed after it) |

Top level: docs 4,061; issues 3,336; src 481; tests 159; documentation 65; tools 57; deploy 14; data 6; one each of
`legacy`, `package.json`, `package-lock.json`, `next.config.ts`, `playwright.admin-nav.config.ts`, `.gitignore`,
`.gitattributes`, `issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, `README.md`, `blockers.md`.

### 1.1 The "692 files" reconciliation: CONFIRMED

- `git diff --name-only a21eeb05 3439bb3f`, excluding `docs/`, `issues/`, `documentation/`: **697**.
- Minus the five root tracking files (`issues.md`, `IssuesIndex.md`, `CHANGELOG.md`, `README.md`, `blockers.md`, all five
  present in that list): **692**.
- So "692" is the code-side count measured from the never-deployed candidate `a21eeb05`, not from what production
  serves. Measured from production (`7d92042f`) the same count is 729 - 5 = **724**. The 32-file difference is the
  `7d92042f..a21eeb05` part of the release, which is inside this review's delta and matrix.

## 2. Scope

The full matrix for all 8,191 files, deterministic validation of evidence and generated content, and review of
`src/db/migrations/**`, `tools/**`, `deploy/**`, `data/**`, `legacy/**`, `package.json`, `package-lock.json`,
`next.config.ts`, `.gitignore`, `.gitattributes`, the Playwright config and `tests/**`, plus the lifecycle 48/49
reconciliation. There is no `scripts/` directory in the delta. Application code (`src/app`, `src/lib`, `src/db/queries`,
`src/search`, `src/components`, `src/styles`) belongs to B2 and B3: B1 ran only the deterministic scans over it.

## 3. Coverage statement (counts are rows of `MATRIX.csv`)

| Disposition | Files | What it means here |
|---|---|---|
| deep-read | 33 | The file, or its whole diff against `7d92042f`, was read line by line |
| deep-read (partial) | 1 | `deploy/release.mjs` (+928/-22): the ledger contract, rollback ledger check, site-design record, gates and witness (diff lines 1-520) and the build path were read in full; the per-worker check, access hold, promotion deadline and host-gate additions were outlined by function and refusal message only |
| swept | 210 | Pattern sweep, not a line-by-line read (see 3.2) |
| deterministic-check | 7,947 | Machine checks only (see 3.1). Includes all B2/B3 application files, which B1 did not review as code |
| not inspected | 0 | Every one of the 8,191 blobs was read by the scanner |

Deep-read list: migration 119; `tools/build/resolve-site-design.ts`; `tools/db/target-identity.ts`; the diffs of
`tools/db/migrate.ts`, `privileges.ts`, `promotion-check.ts`; `deploy/afldb-isr-prune.sh` with its service, timer and
Phase B drop-in; `deploy/afldb-disk-check.sh`; the diffs of `server-cluster.mjs`, `post-install-check.sh`,
`release-route.conf`; `next.config.ts`; `package.json`; `package-lock.json`; `.gitignore`; `.gitattributes`;
`playwright.admin-nav.config.ts`; `tools/v2/gap029-ops/profile.production.env` and the `prod-stage.sh` diff; the diffs of
`backup.sh`, `scheduled-backup.sh`, `revalidate-season.ts`, `common.py`, `player_identity.py`,
`afl-api-fixture-window.ts`, `brownlow-production-correction.ts`; the four `data/awards/*.csv` diffs.

### 3.1 Deterministic checks (all 8,191 blobs, read from Git objects, not from the Windows checkout)

Tools and raw outputs are in this directory (`tools/*.mjs`, `scan-facts.tsv`, `scan-hits.tsv`, `sums-result.tsv`,
`sums-summary.txt`).

| Check | Result |
|---|---|
| Checksum manifests | 220 manifest-like files in the tree, 80 of them in the delta; 54,575 entries parsed. Of the 80: 23 verify completely; the rest mostly list artefacts that are deliberately not in Git (PNG captures, dumps, host files), reported NOT-IN-TREE, which is not a failure. **16 entries in 5 delta manifests do not match their committed file**: findings B1-001 and B1-002 |
| Font pins | All 60 files under `src/lib/fonts/{site-design,classic}/*/` have their SHA-256 in the README pin table of their folder (36 + 24) |
| Migration ledger digests | Recomputed from Git names: 119 names -> `e8692e64...6003cf`; first 118 -> `e3ffb49e...3d8a0b`; `7d92042f`'s tree -> the same 118 digest. All equal to `profile.production.env`. Names are contiguous 001..119 and match the grammar. No existing migration file was modified; exactly one was added |
| Secrets | Patterns: private keys, PostgreSQL DSNs with a password, `PGPASSWORD`, cloud/GitHub/Slack/Brevo/`sk-` tokens, JWTs, bearer tokens, cookies, signed `afldb_*` cookies, named application secrets, password hashes. **No credential found.** 215 DSN-with-password hits are all fixtures or placeholders (`pw`, `p`, `fake*`, `s3cret*`, `hunter2`, `$PW`, `${SECRET}`, loopback or `.invalid`/`.example` hosts); 11 `PGPASSWORD` hits are test fixtures or code; 7 cookie hits are templated code; no private key; SSH hits are public keys only |
| Personal and host identifiers | The production address `209.38.87.252`, one operator Gmail address, one dashboard Gmail address and two SSH public keys appear in evidence and in two `deploy/` wrappers. All were already in the repository at `7d92042f` (B1-010, INFO) |
| Binary content | 199 binary blobs: 128 PNG, 49 WOFF2, 21 gzip, 1 text file with a single NUL (B1-013). Every extension agrees with its magic bytes. No ELF, PE, zip, PDF, JPEG or PostgreSQL custom dump. Largest binary 629 KB |
| Archives | All 21 gzip/tgz files were decompressed in scratch (since deleted) and scanned: JSON, text and log members plus four small `run*.sh` in one tgz; DSN hits are test fixtures only |
| Large files | Largest blob in the delta is `issues.md` (5.7 MB); largest evidence file 3.7 MB. Delta total 232 MB uncompressed; the tree grows from 423 MB / 10,280 files to 638 MB / 18,204 files (B1-005) |
| Executable content in evidence | 759 script-like files (`.sh` 437, `.cjs` 262, `.sql` 24, `.mjs` 14, `.py` 10, `.js` 7, `.pl` 4, `.ps1` 1) under `docs/v2/evidence` and `issues/`. Three carry mode 100755 (`review-fixes-r11-20261129/printed/pc-*.{pl,sh}`). None is reachable from the build, typecheck, test or lint paths: `tsconfig.json` excludes `docs/v2/evidence` and no `.ts` exists under evidence, `vitest.config.mts` includes only `tests/**/*.test.ts`, `eslint.config.mjs` ignores `issues/**` and `docs/**/evidence/**`, and Next bundles only what `src` imports (B1-012, INFO) |
| PNG content | Checked by magic bytes and file name only (public profile, season and home captures; no admin, login or settings names). **Not visually inspected** |

### 3.2 What "swept" covered

- `tests/**` (159 files, +31,382/-603): the whole diff was searched for added `skip`, `only`, `todo`, `fixme`, `skipIf`
  and Python skip markers, and the removed lines of `tests/integration/release-gates.test.ts` were read. Individual test
  files were not read line by line.
- `tools/**` and the DEV deploy scripts (48 files): every added line was searched for destructive SQL, string-built
  SQL, `unsafe`, `eval`, shell execution, `rm -rf`, disabled host-key checking and pipe-to-shell; headers and guard
  logic of the three new data-operation tools were read. Not read line by line: `tools/dev/*` (new), `tools/aflw/*`,
  `tools/records/*`, `tools/v2/rebuild-tier-p.ts`, `gap029-ops-lib.ts`, `gap029-ops.ts`, the capture and restore
  scripts, `tools/db/rebuild-test.ts`, `import_awards.py`, `club_best_and_fairest.py`, `import_draftguru.py`,
  `parse_draft_snapshot.py`, `bridge_import_gate.py`, `offhost-pull.sh`, `deploy/sync-dev*`, `afldb-disk-status.sh`,
  `afldb-settle-check.sh`.
- `data/reference/*.json`: the two 20,268-line bridge files were compared with each other (they differ only in
  `$comment` and `target`), not validated row by row.

## 4. Findings

No CRIT, HIGH or MED. **6 LOW, 7 INFO.** None blocks CAND-M; none needs a replacement candidate.

### LOW

**B1-001 (LOW) stale checksum pins in a committed evidence manifest.**
`docs/v2/evidence/backlog-20261121/sunday-review-20261122/SHA256SUMS`: 9 of 14 entries no longer match the committed
file (`r6-pre-verify.sh`, `r6-post-verify.sh`, `r6-offhost-verify.sh`, `a2-cron-observe.sh`, `a2-cron-install.sh`,
`kits/afldb-offhost-pull-daily.sh`, `kits/scheduled-pull-evidence.sh`, `tools/maintenance/offhost-pull.sh`,
`dry-tests-20261122g/t-sunday-review.sh`). Each target was revised by later commits (23-28 Nov), so the manifest is a
point-in-time pin that was never refreshed. Failure scenario: someone re-verifying that folder gets nine failures and
cannot tell tampering from supersession. Production today: the folder is not in `7d92042f`; introduced by the delta as
records only. Blocks the release: no. Replacement candidate: no. Fix (records branch): add a line to that folder's
README stating the pin date and that the listed scripts were superseded, or regenerate with a dated note.

**B1-002 (LOW) seven ISSUE-388 evidence files do not match their own SHA256SUMS.**
At CAND-M: `p1b/README.md` (p1b manifest); `p3/results/s4a-builds.txt`; `p5/results/dev-execute-console.txt`;
`p6/results/s6a-r5-build-{ca,cand,fr,sd}.txt`. The other 3,093 resolvable entries in the nine ISSUE-388 manifests
verify. The closeout commit `fed411d0` states "pure renames; every SHA256SUMS result identical", so these mismatches
most likely pre-date the move. `.gitattributes` documents the same mechanism for six p1b build logs (CR progress bytes
removed by `text=auto eol=lf` at commit) and fixes it with `-text`; these six logs have no such rule, and a README that
lists its own hash cannot stay matching once edited. I did not prove the cause: whole-file CRLF and LF re-encoding
does not reproduce the pinned hashes. Failure scenario: an audit of the ISSUE-388 visual evidence reports seven
integrity failures with no recorded explanation. Production today: not present; introduced as records. Blocks: no.
Replacement candidate: no. Fix: record the seven in the phase READMEs as known non-matching with the cause once
confirmed from the original host files, or add `-text` rules and recommit the original bytes.

**B1-003 (LOW) migration 119 widens the public web role in production for a DEV-only tool.**
`src/db/migrations/119_draftguru_gate_app_read.sql:33-34`. Assessment of the migration itself:
- Content: two calls to `afldb_meta.grant_app_read()` (039:97-116), for `player_link_resolutions` and `data_overrides`.
  Each call inserts a registry row `ON CONFLICT DO NOTHING` and runs `GRANT SELECT ... TO afldb_app`.
- Idempotent: yes. Re-running changes nothing.
- Locks: `GRANT` on a table takes no table-level lock that blocks readers or writers; the registry insert is a
  two-row write. The runner applies it in one transaction (`tools/db/migrate.ts`), after the ISSUE-375 unknown-applied
  check and the read-before-bootstrap change. Negligible lock exposure.
- Fail-closed model: consistent. `tools/maintenance/privileges.sql` rebuilds `afldb_app` SELECT from the registry, so
  the grant survives a restore. Rehearsed on a restored production dump: registry 55 -> 57, `afldb_app` SELECT
  false/false -> true/true (`issue351-candm-repin-20261222/lifecycle/logs/results.tsv`).
- Reversibility: forward-only, no down migration. Manual reversal is `REVOKE SELECT` on the two tables plus deleting the
  two registry rows. The older application on the 119 schema was booted in the lifecycle (five routes 200), and
  `release.mjs rollback` accepts it only with `--accept-schema-ahead 119_draftguru_gate_app_read.sql`.
- The defect: the stated need is `bridge_import_gate.py --target dev`, which connects as `afldb_app` on `afldb_dev`.
  The migration also runs on production, where nothing reads these tables as `afldb_app` (all readers are admin
  queries on other pools). After the release the role every public page runs as can read curator decisions:
  `player_link_resolutions.note` (free text up to 2,000 characters), `admin_user_id`, and `data_overrides.override_values`.
  No credential or e-mail is exposed, and the header documents the reversal of 056's "neither table is app-readable"
  as deliberate. Failure scenario: any future read-injection defect in a public page now reaches curator notes and
  override payloads that were previously unreachable from that role.
- Production today: not present (ledger 118). Introduced by the delta. Blocks: no (owner-visible, deliberate, rehearsed).
  Replacement candidate: no. Recommended: record an explicit owner acceptance of the wider production grant in the
  release record, or plan a later migration that gives the gate its own read path. Coverage note: no test asserts the
  two grants by name; the proof is the lifecycle row above and the registry-driven privilege tests.

**B1-004 (LOW) lifecycle 48/49: the unmatched row is a real non-zero exit, correctly attributed but loosely worded.**
See section 5. The row is `q-unit` (wanted exit 0, got 1). All 119 failures trace to missing test prerequisites on that
host, not to CAND-M. Residual weaknesses: the record says the 20 remaining failures are all "Required git-ignored
source snapshot is missing"; 17 carry that text and 3 fail on the same missing files with other messages. The
zero-failure proof is from `7b129a54`, not from the CAND-M commit itself, and only a summary (no per-test report) was
kept for it. Blocks: no. Replacement candidate: no. Fix: Stream V's clean CAND-M run should stage the snapshots and
keep the per-test JSON report for the DB-free suite.

**B1-005 (LOW) the production build workspace and checkout grow by about half.**
`deploy/release.mjs:1590` extracts the revision with `git archive` and the repository has no `export-ignore`, so every
build materialises the whole tree: 638 MB and 18,204 files at CAND-M against 423 MB and 10,280 at `7d92042f`
(+215 MB, +7,924 files, nearly all evidence). The production checkout and its object store grow similarly on fetch.
Failure scenario: on a host whose disk margin is already monitored (ISSUE-357), the build or `npm ci` stops for lack
of space part-way through the attended window. The build removes its source tree before the smoke, and the lifecycle
build succeeded on streamanator, which has far more disk than production. Production today: smaller tree. Blocks: no.
Replacement candidate: no. Condition: read free disk on the production release root before the build step. Longer
term: `export-ignore` for `docs/v2/evidence/**` and `issues/**/*-evidence/**` (a code change, separate branch).

**B1-006 (LOW) Python steps under the settle units stop re-reading `.env`; a wrapper comment now says the opposite.**
`tools/migration/common.py:45` makes `load_env()` return early when `AFLDB_SKIP_DOTENV=1`. The three production settle
wrappers already export that flag under systemd (`deploy/afldb-settle-afltables.sh:115`, unchanged since `7d92042f`),
and `deploy/afldb-settle-afltables.sh:112` still says "the R and Python steps do not read this flag". Effect after the
release: Python children of a settle run see only the unit's narrowed environment, which is the intent (ISSUE-381). I
checked the eleven names the afltables unit strips against the settle-reachable Python tools (`common.py`,
`import_fitzroy_core.py`, `acquire_coaches.py`, `import_draftguru.py`): none reads a stripped name; they read
`AFLDB_IMPORT_DATABASE_URL`, which the unit keeps. Failure scenario (not found, stated for completeness): a Python
stage that relied on `.env` restoring a stripped variable would fail on the first production settle after release.
Production today: Python steps re-read `.env`. Introduced by the delta. Blocks: no. Replacement candidate: no.
Condition: watch the first scheduled settle after the release. Fix later: correct the comment at line 112.

### INFO

- **B1-007** CAND-M does not contain the ISSUE-416 round 2 work that is on `origin/main` (`3439bb3f..4c39faa9`: 16
  non-record files, including 13 lines in `src/db/queries/player-links.ts`, importer writers and `release-gates`). The
  changelog on `origin/main` says so ("not part of CAND-M; no migration"). Release notes should not claim it.
- **B1-008 (facts for B2)** `src/lib/site-design-names.ts:36-41`: all four designs are READY at CAND-M, so readiness
  does not keep a release Classic. What does: `resolve-site-design.ts` takes `AFLDB_SITE_DESIGN` if set (database not
  read), otherwise the stored `site.frontend_design`, and an absent row resolves `classic`; any read error, unknown
  value or unready design refuses and writes nothing; `next.config.ts` throws in the production-build phase when
  `site-design.build.json` is missing or invalid; `release.mjs build` logs `site design baked: <d> (source <s>)`,
  refuses an `env-unready` record and writes `siteDesign` into `release.json`; `promote` refuses a design change
  without `--accept-site-design <design>`, and a serving release with no `siteDesign` reads as classic. The rehearsal
  on the restored 22 Dec production dump found no stored row and baked `classic (source db)`. Conditions for the
  sitting: confirm that line and `release.json`, and that the production env file sets no `AFLDB_SITE_DESIGN`.
- **B1-009** `data/awards/*.csv` are ahead of production data (ISSUE-383 Bears re-key, 1987-1996 moved to
  `bf-brisbane-bears`; ISSUE-381 five profile URLs and the Icke correction; ISSUE-404 Hall of Fame rows). Nothing
  scheduled reloads them (no reference in `deploy/`, `tools/current-season`, `tools/maintenance`), so the release alone
  changes no award data; the re-key (`rekey_brisbane_bears_bf.py`, owner DSN, `--expect-database`, one transaction,
  dry run and rollback) must precede any club B&F reload, as its header states.
- **B1-010** Host address, two Gmail addresses and SSH public keys in evidence and in `deploy/afldb-disk-check.sh:14`
  / `afldb-settle-check.sh`: all present in the repository before this delta. No private key anywhere in the tree.
- **B1-011 Dependencies: no package added, removed or changed.** `package.json` and `package-lock.json` differ only by
  `"engines": { "node": "22.x" }`. There is no `.npmrc`, so `engine-strict` is off and npm only warns. Production runs
  Node v22.23.2 (`deploy/afldb.service:29`). Script changes: `build` now runs `tsx tools/build/resolve-site-design.ts`
  first; new `test:preflight`, `test:unit`, `test:integration`, `db:issue404:ensure-corrections-actor`.
- **B1-012** 759 retained scripts and three executable-bit files under evidence are inert (section 3.1).
- **B1-013** `tests/draftguru-acquisition.test.ts:1298` holds one literal NUL byte used as a key separator in a
  template string, so Git treats the 179 KB test file as binary in diffs. Harmless; `\0` would read better.

## 5. Lifecycle 48/49 reconciliation

Source: `origin/main:docs/v2/evidence/issue351-candm-repin-20261222/lifecycle/logs/results.tsv` (copy of the logs I
analysed: `life/`). The table has **49 result rows** (`name, exit, wanted exit, PASS|FAIL, last line`); 48 are PASS.

**The one row that did not match is `q-unit`: `npm run test:unit` exited 1, wanted 0.**

| Step | Evidence | Count |
|---|---|---|
| First run, CAND-M clone, Node v22.23.2 | `q-unit.log` | 14,464 passed / **119 failed** / 24 skipped; 12 of 220 files failed |
| Cause 1: no test Python on that host | failures carry Python tracebacks or "python3 cannot import psycopg" | 99 |
| Rerun of the same 12 files with a venv from `tools/rebuild/python-runtime.requirements.txt` | `q-unit-rerun.log`, exit 1 | 919 passed / **20 failed** / 1 skipped |
| Cause 2: git-ignored source snapshots not staged | I read all 20 failure blocks | 20 |

The 20, by file: `draftguru-acquisition` 10, `draftguru-import` 5, `fitzroy-core-import` 4, `coach-reconciliation` 1.
Seventeen fail with the ISSUE-412 sentinel "Required git-ignored source snapshot is missing: <path>" (coaches raw
bundle; DraftGuru `full-history-20260826`, `annual-html-20260826/parsed/rows.jsonl`, `annual-html-20260826/raw/years`,
one raw person page; fitzRoy `player_stats_1909.csv` and `player_stats_2025.csv`). Two fail on the missing
`data/sources/draftguru/person-html-20260826/sample.json` (one assertion, one `ENOENT`). One is the bridge gate
self-test, whose only failing sub-check is 9.6, with "snapshot directory not found". Every one is a missing input
file under `data/sources/`, which `.gitignore` keeps out of Git, so a plain clone cannot have them.

Is that "environmental"? Supported by evidence, with one caveat:
- The same code passes when the inputs exist. `7b129a54` differs from CAND-M only in `issues.md`, `IssuesIndex.md` and
  `CHANGELOG.md` (I diffed it), and no unit test reads those three files. At `7b129a54`, on the same host and Node,
  with snapshots staged, the DB-free suite recorded **14,624 passed / 0 failed / 22 skipped**
  (`docs/v2/evidence/cycle-20261222-validation/reports/unit-root-summary.json`, in CAND-M). Its 22 skips are named
  there and none is one of the 20.
- Caveat: that proof is one commit before CAND-M, and the retained report is a summary, so the 20 tests are shown
  passing by count and by absence from the failed and skipped lists, not by name.

Conclusion: no CAND-M defect is indicated by the 49th row. It is a prerequisite gap of that lifecycle run, recorded
rather than waived. It should be closed by Stream V's clean CAND-M run (B1-004).

## 6. Previously known findings confirmed addressed

- ISSUE-374 (migrate or grant on the wrong database): `target-identity.ts` name check before connecting, and
  `current_database()` asserted on the working connection and inside every write transaction (`migrate.ts`), and as the
  first `-c` in the same `psql` session (`privileges.ts`).
- ISSUE-375 (database newer than the checkout): `migrate.ts` refuses an applied name the checkout lacks before applying
  anything, and no longer creates the ledger before that decision.
- ISSUE-351 migration 119 ledger mismatch (F1-F9): profile pins 119 with names digests and the 118 release base;
  `release.mjs` refuses a candidate whose tree and profile disagree; rollback distinguishes `name-mismatch` and
  `schema-behind` (both refused) from schema-ahead (exact acknowledgement). Lifecycle rows s2 to s10 show each refusal.
- ISSUE-352 review (22 Nov): `backup.sh` percent-decodes the DSN password once for `PGPASSWORD` and refuses anything it
  cannot decode exactly; `scheduled-backup.sh` fails the run when a state record cannot be written.
- ISSUE-362: the cluster trace line logs a route class instead of the URL, so paths and query strings stay out of the
  journal.
- ISSUE-108 / 412: 43 skip markers were removed from the test diff. Added skips are Playwright capture-pass selectors
  and platform or Node-major conditions. `release-gates` lost previously skipped tests, replaced by restored gates. I
  found no weakened or deleted assertion in what I swept (section 3.2 limits that statement).
- ISSUE-357 pin: `tools/maintenance/prune-not-found.sh` at CAND-M hashes to `f4ebfb73...1540eb`, the value
  `afldb-isr-prune.sh` requires.

## 7. Accepted limitations with owner references

- Migrations are forward-only; rollback to `7d92042f` on ledger 119 needs the exact acknowledgement, and no GAP-029
  stage runs while the serving head differs from the live head (D-R5; `PLAN-issue351-m119-compat.md` section 4).
- ISR prune: the documented residual in the pinned prune script (a real directory swapped into the path mid-run) is
  recorded in `afldb-isr-prune.sh` step 1; Phase B delete is prepared, not installed (ISSUE-357 P7).
- Lint gate is a ratchet at 338 errors in 43 files (existing debt).
- ISSUE-416 round 2 is outside CAND-M by decision (B1-007).

## 8. Release blockers

None from this partition.

## 9. Verdict for the B1 partition: READY-WITH-CONDITIONS

Reasons: no CRIT, HIGH or MED; the only schema change is additive, idempotent, rehearsed on a restored production dump
and survivable by the serving release; no dependency changed; no secret, unexpected binary or reachable executable was
found in 8,191 files; the ledger pins verify from Git.

Conditions, none of which needs a new candidate:
1. At the sitting, confirm `site design baked: classic (source db)`, `release.json` `siteDesign.design = classic`, and no
   `AFLDB_SITE_DESIGN` in the production env file (B1-008).
2. Read free disk on the production release root before the build (B1-005).
3. Record the owner's acceptance of the production `afldb_app` grant on the two curator tables (B1-003).
4. Stream V's clean CAND-M validation closes the unit-suite gap with snapshots staged and a per-test report (B1-004).
5. Watch the first scheduled settle after the release (B1-006).

Limits of this verdict: 210 files were swept, not read; `release.mjs` was read in part; application code was not
reviewed here; PNGs were not viewed; nothing was executed against a database or a Linux host by B1.
