# Evidence: release-gate restoration (ISSUE-108 successor) and ISSUE-414 runtime, 22 Dec 2026

Stream "gates" of the 22 Dec 2026 cycle. Branch `claude/release-gates-runtime-20261222` from origin/main `57cbbc35`.
Commits: `b0a75ff6` + `658daecf` (ISSUE-414), `09cbdf49` (gates #1-#5), `af6c0c46` (gates #6-#7, droppable), and the
evidence commit. Owner decisions: `OWNER-DECISIONS.md`. Proposed ledger text: `LEDGER-PROPOSAL.md`. Plan and review
dispositions: `documentation/plans/PLAN-release-gates-runtime-20261222.md`.

Environment: streamanator, Node v22.23.2 / npm 10.9.8 (nvm), Python 3.12 venv with psycopg 3.3.4, disposable workspace
`/mnt/ssd/afldb-c1222-gates-20261222T0135Z` (deleted at the end), isolated PostgreSQL 16 on 127.0.0.1:55530. Every DSN
was supplied by `isolated-pg run`; none was on a command line. No production, DEV, `afldb_test`, ISSUE-331 or ISSUE-350
resource was touched. Raw vitest JSON reports and logs are in `runs/`.

## 1. Bases

| Database | How | Result |
|---|---|---|
| `afldb_v2_rb_c1222g_test` | `rebuild-test.ts --target isolated` from the six staged snapshots | `AFLDB-FINAL-VALIDATION PASSED: 91 checks` |
| `afldb_v2_c1222gbase_test` | `--template` copy; bridge child exported from the v3 parent; `import_draftguru.py --label annual-html-20260826 --bridge child.json`; `ANALYZE` | 5,057 persons, 6,810 picks, 6 ledger decisions, 3,562 bridge entries, 1,493 unmatched |

Read-only measurement of the bridged base (`runs/measurement.json`): linked 3,564 (= the derived set exactly: 0 missing,
0 unexpected), backlog 0, never played 1,493, unflagged played 0, open `unlinked_player_with_games` 0; `dob_disputed` 0,
birth-date issues 0, players whose evidence disagrees with the stored date 2 (6356 Jack Hayes, 11113 Roan Steele; both
hold their own fitzRoy evidence date), stored date ≠ own evidence 0; seasons with matches 130, as-at violations 0, one
season in progress (2027, matchless), 2026 complete through 2026-09-26 (GF); `staging.team_seasons` 0 rows.

## 2. The seven former skips

Each was an unconditional `it.skip` (no environment ran it). "Expectation source" is where the new expectation comes
from; none is taken from observed output.

| # | Test (purpose) | Historical value | Current data | Why unreachable | Requirement still valid? | Equivalent coverage | Remaining defect | Disposition | Negative control |
|---|---|---|---|---|---|---|---|---|---|
| 1 | resolves identity once per person (each DraftGuru person resolved once, to the right player) | 5,057 people, 3,459 linked (legacy matcher) | 5,057 / 3,564 | the pin is the legacy matcher's count; the bridge links 3,562 + 2 ledger links | yes | `draft-linkage.test.ts` (partition from child + ledger) | none | **armed**: linked SET = bridge v3 parent ∪ ledger `linked` \ `confirmed_unlinked`; people = Stage A manifest. BASELINE-PINNED (bridged base) | rolled back: unlink a bridged person, link an unreviewed one: FAIL with named cause; committed `unlink`, `extralink`: FAIL; clean: PASS |
| 2 | separates genuine non-players from a real matching backlog | 1,498 never played / 100 backlog | 1,493 / 0 | legacy split; with the bridge every played person is linked | yes (the separation, not the size) | `draft-linkage` soundness half (`:774`) | none | **armed**: backlog ⇔ unlinked ∧ reported games (both ways), partition, never played + backlog = 1,493 (derived) | rolled back: unflagged player, flagged-but-unreviewed: FAIL; committed `unlink`, `backlog`, `extralink`: FAIL |
| 3 | records the backlog as open data issues | 100 | 0 issues, 0 backlog | no canonical writer (ISSUE-090 §27.5) | yes, unmet | none | **no writer** (OD-G1) | **armed** count equality (red at the first backlog person) + `[tracked gap]` skip keeping the original | rolled back: backlog without issue, stray issue: FAIL; committed `backlog`: FAIL; gap run un-skipped: FAIL "expected 0 to be greater than 0" |
| 4 | retains the existing date wherever a source disagrees | 2 disputed players | 0 disputed; 2 disagreeing players, dates retained | canonical rebuild never sets `dob_disputed` | yes | `dob-enrichment-issues` (writer mechanics) | none | **armed**: evidence oracle (stored = earliest-observed date and own evidence) + every open `dob_conflict` names an assertion, stored ≠ asserted, stored = `existing_at_detection`. Non-vacuous on the seeded base | rolled back: replaced, adopted, drifted: FAIL; committed `dobreplace`: FAIL "player 6356 holds 1996-03-06, not the existing 1997-03-06" |
| 5 | opens a data issue for every disputed date | 2 open `dob_conflict` | 0 issues; 2 unrecorded disagreements | the canonical stage reports but files no issue | yes, unmet | `dob-enrichment-issues` | **no issue filed** for 6356, 11113 (OD-G2) | **armed** flag ⇒ issue, issue ⇒ flag (BASELINE-PINNED) + `[tracked gap]` skip keeping the original | rolled back: flag only, issue only, unrecorded: FAIL; committed `dobflag`, `dobissue`: FAIL; gap run un-skipped: FAIL naming both players |
| 6 | marks the season in progress with an explicit as-at date | 2026 in progress through 2026-08-09 | 2026 complete through 2026-09-26 | snapshot pin of the ISSUE-099 import | yes, generalised | the 2065 fixture (363-G) | none | **armed** over every season with matches (separate commit; OD-G3) | rolled back: stale date, NULL round, missing completion, open season claiming completion: FAIL; 2065 fixture: PASS; committed `seasonthrough`, `seasoncompleted`: FAIL |
| 7 | preserves the raw ladder untouched in staging | one 2026 spoon | 0 rows | no writer since the legacy importer retired; ladder derived from matches (ISSUE-095) | protection yes, table no | hash-pinned ladder witness, rebuild `ladder-witness` stage, `db-test-rebuild` "ladder witness cross-check (AFLDB-ISSUE-095 D7)" | none | **declared gap** skip; retire or relocate (OD-G4) | gap run un-skipped: FAIL "expected +0 to be 1" |

The in-test controls assume a clean base: on a committed corruption they turn red with the primary gate (they add a
failure, never mask one).

## 3. Runs (all on streamanator, Linux, unless stated)

| Run | Command (from the workspace `src`) | Node | Result | Exit |
|---|---|---|---|---|
| release-gates, shared, fresh copy of the base | `isolated-pg run <copy> -- env AFLDB_DRAFTGURU_BRIDGE=… node node_modules/vitest/vitest.mjs run tests/integration/release-gates.test.ts` | 22.23.2 | 79 passed, 0 failed, 3 skipped (82) | 0 |
| the same at commit `09cbdf49` (gates #1-#5 only) | same | 22.23.2 | 77 passed, 0 failed, 4 skipped (81) | 0 |
| committed corruptions, one fresh copy each (`runs/neg-summary.txt`) | `corrupt.mjs <scenario>` then release-gates | 22.23.2 | clean 79/0/3; `unlink` 4 failed; `backlog` 5; `extralink` 4; `dobreplace` 1; `dobflag` 2; `dobissue` 1; `seasonthrough` 2; `seasoncompleted` 2 | 0 clean, 1 each corruption |
| declared gaps run un-skipped (a host-only copy of the file with `it.skip('[` → `it('[`) | release-gates copy | 22.23.2 | 79 passed, 3 failed (exactly the three gaps) | 1 |
| shared mode: 9 committed-fixture suites, then release-gates, one copy | `draftguru-import`, `admin-draft`, `draft-linkage`, `dob-enrichment-issues`, `awards-reload-links`, `match-admin-create`, `match-admin-delete`, `match-results-promotion`, `settle-afltables`; then release-gates | 22.23.2 | fixtures 386 passed, 0 failed, 0 skipped; release-gates 79 passed, 0 failed, 3 skipped | 0, 0 |
| `tests/db-test-rebuild.test.ts` | `node node_modules/vitest/vitest.mjs run tests/db-test-rebuild.test.ts` | 22.23.2 | 1,177 passed, 0 failed, 1 skipped (`[requires a non-22 Node]`) | 0 |
| the same | workspace-local 26.13.1 | | 1,162 passed, 0 failed, 16 skipped (`[requires Node 22]` guard-spawning cases) | 0 |
| the same | workspace-local 24.24.0 | | 1,162 passed, 0 failed, 16 skipped | 0 |
| `tests/workflow-preflight.test.ts` | vitest | 22.23.2 / 26.13.1 / 24.24.0 | 92 passed, 0 failed, 0 skipped on each | 0 |
| `npm run typecheck` | | 22.23.2 | clean | 0 |
| `npm run lint:gate` | | 22.23.2 | "338 error(s) in 43 file(s) now; the ratchet baseline allows 338 in 43"; PASSED (ratchet) | 0 |
| `npm run test:preflight`, `AFLDB_TEST_DATABASE_URL` empty | | 22.23.2 | first line `PASS Node v22.23.2 (major 22, as the hosts run)` | 0 |
| `node --import tsx tools/dev/preflight.ts --mode test` | | 26.13.1 | `FAIL Node v26.13.1 is not the supported major 22: refused before the run`; `BLOCKED (1 blocker(s), 1 warning(s))` | 1 |
| the same `--allow-unsupported-node` | | 26.13.1 | `WARN Node v26.13.1 is not major 22 (allowed by --allow-unsupported-node: NOT authoritative)` | 0 |
| `node --import tsx tools/dev/preflight.ts --mode test` | | 24.24.0 | `FAIL Node v24.24.0 is not the supported major 22: refused before the run`; BLOCKED | 1 |
| the same `--allow-unsupported-node` | | 24.24.0 | `WARN Node v24.24.0 is not major 22 (… NOT authoritative)` | 0 |
| launcher CLI, missing launch spec | `node tools/v2/rehearsal-package.mjs --launch-spec <missing> --launch-spec-sha256 a×64` | 22.23.2 | `Rehearsal launcher refused; no successful provenance result` (reached verification) | 2 |
| the same | | 26.13.1 | `Rehearsal runtime refused: Node 26.13.1 is not a qualified major (22)` (before the spec is read) | 2 |
| the same | | 24.24.0 | `Rehearsal runtime refused: Node 24.24.0 is not a qualified major (22)` | 2 |
| guard, `await installResolutionGuard({})` | `node --input-type=module -e …` | 26.13.1 / 24.24.0 | `Rehearsal runtime refused: Node X is not a qualified major (22)` (probe exit 3 by design) | 3 |
| `npm install --package-lock-only --ignore-scripts` on the committed `package.json` | | 22.23.2 (npm 10.9.8) | lockfile byte-identical | 0 |
| `npm ci --ignore-scripts` on a fresh clone of `af6c0c46` | | 22.23.2 (npm 10.9.8) | added 427 packages | 0 |
| release-gates, per-file mode (`AFLDB_TEST_PER_FILE_DB=all`) on a fresh copy | as `docs/testing.md` section 6 | 22.23.2 | 79 passed, 0 failed, 3 skipped | 0 |
| DB-free suite (`vitest run --exclude 'tests/integration/**'`, source root unset) | | 22.23.2 | 220 files (219 passed, 1 skipped), 14,546 passed, 0 failed, 24 skipped | 0 |
| Windows workstation (non-authoritative) | `node tools/v2/rehearsal-package.mjs …`; `node --import tsx tools/dev/preflight.ts --mode test` | 26.13.1 | `Rehearsal runtime refused …` exit 2; first line FAIL "refused before the run" | 2 / not recorded |

The Node 24.24.0 and 26.13.1 runtimes were the official linux-x64 tarballs unpacked inside the workspace
(`$W/runtimes`), sha256 checked against nodejs.org `SHASUMS256.txt` (not GPG-verified), never installed globally, and
deleted with the workspace. A first guard probe called the async `installResolutionGuard` without `await` and printed a
misleading "NOT REFUSED" before the rejection surfaced (exit 1, the same refusal message); it is superseded by the awaited
probe in the table.

A first shared-mode attempt was invalid: a second copy was started on the same database name while the first, wrongly
believed dead, was still running, so the two interfered (8 failures in `draft-linkage` / `draftguru-import`). Both were
stopped by PID (own processes only) and the run above was repeated alone. Its logs are kept in `runs/superseded/` for
completeness; they are not evidence of a defect.

## 4. Files in `runs/`

Vitest JSON reports: `rg-final.json` (shared, final), `rg-1to5.json` (shared, gates #1-#5 only), `rg-perfile.json`,
`neg-<scenario>.json` (one per committed corruption, `neg-clean.json` the clean control), `gap-probe.json`,
`shared-fixtures.json`, `shared-rg.json`, `dtr-<node>.json`, `wp-<node>.json`. Summaries: `neg-summary.txt`,
`focused.out` (the focused Node 22/24/26 runs in order, with exit codes), `unit-summary.json` (the DB-free run; the
full report is not kept), `measurement.json`. Helpers used: `measure.mjs` (read-only), `corrupt.mjs` (refuses any
database but an `afldb_v2_c1222g_neg_*_test` copy), `neg.sh`. `superseded/`: the invalid first shared-mode attempt
(section 3), ANSI codes stripped and renamed `.txt` because `*.log` is ignored. `focused.out` records the first,
un-awaited guard probe ("NOT REFUSED" followed by the refusal); the awaited probe is in section 3.
