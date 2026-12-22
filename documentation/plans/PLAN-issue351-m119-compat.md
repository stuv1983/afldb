<!-- DOC | Execution plan for the ISSUE-351 migration 119 ledger compatibility corrections and lifecycle rehearsal -->
<!-- DOC DISCIPLINE | Soft ceiling: 500 lines. One topic per file; structure under ## headings.
     The DOC line above feeds `phaneslight doc-index`, keep it accurate; it is this file's line in _index.md.
     If this file exceeds the ceiling: split it into a same-named folder of focused topic files;
     carry both header lines into every part; update every inbound reference in the same change set;
     finish by running `phaneslight doc-index`.
     Consumers: NEVER bulk-read documentation folders, read _index.md first, load only what you need.
     Audit: `phaneslight doc-check`. -->

# PLAN: AFLDB-ISSUE-351 migration 119 ledger compatibility (stream 351, 22 Dec 2026)

Tier T3 (tools/v2 GAP-029 wrapper, deploy/release.mjs, tests, docs). Branch `claude/issue-351-m119-compat` from
`origin/main` `57cbbc35` in `D:\dev\afldb-issue-351`. Source defect: `docs/v2/evidence/issue350-early-opening-20261221/ISSUE-351-M119-LEDGER-MISMATCH.md`
(F1-F9, R1.1-R1.7). No production contact, no DEV write, no push/PR/merge, no ledger-file edits (proposal file instead).

## 1. Definitions (one contract, three enforcers)

- **Tree ledger** of a revision: basenames of `src/db/migrations/*.sql`, sorted by UTF-16 code unit (= `COLLATE "C"` for these
  ASCII names, = the runner's `files.sort()`). Each name must match `^\d{3}_[a-z0-9_]+\.sql$`; prefixes unique and exactly
  `001..N` (so rows = N).
- **Names digest** `D(list)` = sha256 of `list.map(n => n + "\n").join("")` (UTF-8). SQL form:
  `encode(sha256(convert_to(string_agg(name, E'\n' ORDER BY name COLLATE "C") || E'\n', 'UTF8')), 'hex')`;
  bash form: `cut -f1 ledger.tsv | sha256sum`. The digest detects identity, order, missing, extra and renamed names; rows
  and last name are kept beside it so a refusal is legible.

## 2. Profile contract (`tools/v2/gap029-ops/profile.production.env`, all values exact, all reviewed)

| Key | Value at this revision | Meaning |
|---|---|---|
| `EXPECT_LEDGER_ROWS` / `_LAST` (existing) | `119` / `119_draftguru_gate_app_read.sql` | the ledger every GAP-029 stage at this revision requires (= tree) |
| `EXPECT_LEDGER_SHA256` (new) | `D(tree)` | same, as the exact ordered name list |
| `RELEASE_BASE_LEDGER_ROWS` / `_LAST` / `_SHA256` (new) | `118` / `118_fixtures_unconfirmed_participants.sql` / `D(001..118)` | production's recorded ledger before this revision's release (records: 21 Dec off-host dump, 7 Dec dump) |
| `RELEASE_PENDING_MIGRATIONS` (new) | `119_draftguru_gate_app_read.sql` | the exact ordered set the release applies (space-separated; may be empty) |

Invariants (I1-I5), enforced identically by the unit test, the wrapper belt and the release build:
I1 tree well-formed (grammar, unique, contiguous). I2 `EXPECT_*` = (len, last, D) of the tree. I3 pending names are distinct,
in tree order, and are exactly the tree's LAST k names (the runner applies in name order). I4 `RELEASE_BASE_*` = (len, last, D)
of tree minus pending. I5 k = 0 is allowed (then base = expect). No tolerance, no `>=`, no environment override, and the live
expectation is never derived from the tree at run time: the tree is only checked AGAINST the reviewed pin.

**Lifecycle of the pin.** A commit adding migration N+1 must, in the same commit, move `EXPECT_*` to N+1 and add it to
`RELEASE_PENDING_MIGRATIONS` (base unchanged while production is behind). After a release migrates production, a follow-up
commit moves `RELEASE_BASE_*` up and empties the pending list. A commit that does neither fails I2 or I4 in the unit test and is
refused by the wrapper at `prep`/every phase and by `release.mjs build --afldb-env production`.

## 3. Enforcement points

| # | Where | Check | Refusal |
|---|---|---|---|
| E1 | `deploy/release.mjs` new pure `candidateLedgerProblems(profileText, treeNames)` + `ledgerNamesSha256` (single implementation; `gap029-ops-lib.ts` imports it) | I1-I5 | - |
| E2 | `release.mjs build`, right after `checkRevision` (before any lock or npm) | E1 on `git show <rev>:profile` and `git ls-tree <rev> src/db/migrations`. Production: any problem refuses. A legacy profile (no new keys, e.g. `7d92042f`) is checked for rows+last = tree exactly and reported `legacy`; CAND5 `24a21815` (118 vs 119) is refused. Development: logged only. `release.json` records `migrationLedger {rows,last,namesSha256,status}` | `REFUSED: candidate/profile ledger incompatibility: ...` |
| E3 | `prod-stage.sh` `prep` and `need_checkout` (every phase) | `OPSCLI check-ledger-tree --profile` (E1 on the pinned checkout's own directory) | STOP 3 |
| E4 | `prod-stage.sh preflight` | the one identity statement gains the SQL names digest; live rows, last AND digest = `EXPECT_*` | STOP 5 (unchanged) |
| E5 | `prod-stage.sh ledger R base|candidate` (new, read-only) | identity as preflight; live name list piped to `OPSCLI ledger-check --want`: exact (rows, last, D) against `RELEASE_BASE_*` or `EXPECT_*`; diagnostics list missing / unexpected names against tree (candidate) or tree minus pending (base). Prints `LEDGER_OK want=...` | STOP 5 |
| E6 | `capture-prod-stage.sh` | names digest of `ledger-before` = `EXPECT_LEDGER_SHA256` (beside rows/last) | STOP 5 |
| E7 | `captureProblems` (`check-capture`) | names digest; sidecar `observed_ledger` names+checksums equal `ledger-before.tsv` rows (was: length only) | CAPTURE CHECK FAIL |
| E8 | `restore-assemble-host.sh` | the `LEDGER_PREFIX` environment override and the 3-digit prefix test are REMOVED; new `ledger-probe.mjs` writes the restored ledger TSV, which must be byte-identical to the capture's `ledger-before.tsv` and match `EXPECT_*`; also `check-ledger-tree` on the restore checkout. Regenerate `restore-assemble-vs-reviewed.diff` and `capture-vs-reviewed.diff` | STOP 5 |
| E9 | `sim/sim-env.mjs` | the SIMULATION profile copies the six ledger keys from the checkout's production profile (the reviewed pin) instead of deriving them from the live simulated database; the live ledger is printed for information | - |
| E10 | `release.mjs checkRollbackLedger` | names must match the grammar; same number, different name -> `name-mismatch` REFUSED (no acknowledgement); database behind the target -> `schema-behind` REFUSED (no acknowledgement; was acceptable); database ahead -> unchanged, only `--accept-schema-ahead <exact ledger head>` passes | REFUSED |

## 4. Rollback rule (docs/deployment.md §3a and §11; successor packet)

Application rollback from the candidate to `7d92042f` with ledger 119:
`release.mjs rollback --to <7d92042f id> --attended --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql`.
Runs: the 118-built app on the 119 schema (119 = two additive `grant_app_read` calls). Refuses: no acknowledgement, a wrong name,
a same-number different name. After it, every GAP-029 stage at R = `7d92042f` refuses at preflight (exit 5, by design); a stage at
R = candidate would pass the ledger checks, so the documented rule is: no GAP-029 stage runs while the serving release's migration
head differs from the live ledger head, until a roll-forward (`rollback --to <candidate id>`) or a new reviewed release, or an
explicit owner decision. No down-migration, no profile edit on the host, no override.

## 5. Tests (extend existing suites only)

`tests/gap029-ops.test.ts`: literal pins 119 (R1.2); the R1.3 test extended to I1-I5 on the real tree; a synthetic scratch tree
with `120_*` added and the profile unmoved fails (step 10); `ledgerCheck` base/candidate with missing, extra, renamed, reordered
lists; capture names digest; structural checks that E3-E6/E8 exist and `LEDGER_PREFIX` is gone.
`tests/deploy-release.test.ts`: `checkRollbackLedger` new statuses; `candidateLedgerProblems` cases; the build harness fixture
commits carry a consistent profile, plus one inconsistent revision refused before npm; the rollback harness case for
`name-mismatch` and `schema-behind`.

## 6. Isolated lifecycle (streamanator, `/mnt/ssd/afldb-c1222-351-*`, ports 55520-55529, Node 22.23.2)

Inputs: a copy of the newest verified off-host production dump (ledger 118) from `/mnt/ssd/afldb-offhost-prod` (copied, never
modified); clones of `7d92042f` and the branch head N from a git bundle; own `npm ci` and own venv in the workspace. A simulated
production host (own cluster, own system identifier, database `afldb_simprod`, SIMULATION profile) driven by the real
`prod-stage.sh`, `capture-prod-stage.sh`, `restore-assemble-host.sh` and `release.mjs` (disposable release root).
1 R0=`7d92042f`: prep + preflight PASS at 118; 7d92042f release build + boot smoke at 118 (if memory admission allows).
2 R=N before migration: prep PASS (belt), preflight REFUSED exit 5, `ledger N base` OK, `ledger N candidate` REFUSED.
3 `tools/db/migrate.ts` (owner role, sim DB): status exactly 1 pending `119_…`; apply; 0 pending.
4 R=N: `ledger N candidate` OK, preflight OK; N release build + boot smoke at 119.
5 R=N: `capture I350` -> capture check -> `restore-assemble-host.sh` (restore port 55521): restored ledger = captured, ASSEMBLY_COMPLETE.
6 `release.mjs rollback` N -> 7d92042f at 119: refused bare, refused wrong name, accepted exact; 7d92042f app boots on 119; R0 preflight REFUSED exit 5.
7 Unexpected migration: a synthetic `120_x` row inserted into the sim ledger -> preflight, `ledger candidate`, capture REFUSED; removed.
8 Wrong name: `119_…` row renamed in the sim ledger -> REFUSED (rows and last-number unchanged); restored.
9 Missing: a mid-ledger row (e.g. `050_…`) removed -> REFUSED; restored.
10 Scratch tree with `120_*` added, profile unmoved: unit test RED, `check-ledger-tree` STOP, `release.mjs build` REFUSED.
Then: focused suites (`gap029-ops`, `gap029-assembly`, `deploy-release`) on Linux Node 22, `npm run typecheck`, lint gate.
Clusters stopped and workspaces deleted after evidence is copied to `docs/v2/evidence/issue351-m119-compat-20261222/`.

## 7. Release preparation (records only)

`docs/v2/evidence/issue351-m119-compat-20261222/SUCCESSOR-RELEASE-DRAFT.md`: invalidated pins (CAND5 `24a21815`, SREV4
`0da4fe66`/manifest `64592b33…`, tested T `09e12366`, `successor-repin-20261208/`, packet scripts P1-P6/m119/rollback,
completion-20261210c §1.2 re-pin prompt), what the CAND6 re-pin must re-derive, harnesses to rerun (incl. `tests/gap029-ops.test.ts`),
the post-migration wrapper rows (`prep` + `ledger CAND base` before row 5a, `ledger CAND candidate` + `preflight CAND I350` after),
the rollback section, owner decisions (D-R1b execution, D-R2, D-R3, new D-R4: the pin-advance commit after the release).
`LEDGER-PROPOSAL.md` for issues.md / IssuesIndex.md / CHANGELOG.md. ISSUE-351 stays OPEN.

## 8. Amendments after the launch review (PLAN-issue351-m119-compat-REVIEW.md, PASS-WITH-MED)

- **F-001:** keys are digit-free: `EXPECT_LEDGER_NAMES_DIGEST`, `RELEASE_BASE_LEDGER_ROWS`, `RELEASE_BASE_LEDGER_LAST`,
  `RELEASE_BASE_LEDGER_NAMES_DIGEST`, `RELEASE_PENDING_MIGRATIONS` (seven ledger keys in all with the two existing). The profile
  grammar regex is unchanged; the five keys are added to the three shell allowlists and `PROFILE_KEYS`; a test asserts all four
  key lists agree.
- **F-002:** the lifecycle uses its own driver (`scripts/m119-life.sh` in the evidence folder), not `sim-setup.sh`: sim cluster 55520,
  restore cluster 55521, release smokes 55522-55523; own venv and `npm ci`. Two SIMULATION profiles: `profile.sim-r0.env` made ONCE by
  7d92042f's own `sim-env.mjs` at 118 and never regenerated; `profile.sim-n.env` made by N's `sim-env.mjs`. Every refusal records exit
  code and STOP line. Release root disposable, `--skip-host-gate` with a reason, `--no-live` where the tool offers it.
- **F-003:** `adopt` gets the same candidate ledger check and record as `build`.
- **F-004:** added digest-only step (a mid-ledger rename: rows and last unchanged); step 7 also runs `capture-prod-stage.sh` directly;
  N's `release.mjs build` of `7d92042f` must print `legacy`, of CAND5 `24a21815` must refuse before lock/npm; step 6 is three exact
  invocations (head without ack, wrong ack, exact ack) plus a roll-forward `match`; mutated rows saved first and the ledger TSV shown
  byte-identical afterwards; an unbuilt 7d92042f boot is reported `ROLLBACK BOOT: UNVERIFIED`, never claimed.
- **F-005:** `legacy` only when none of the five new keys is present AND the tree has at most 118 migrations; partial keys, a missing
  profile, or 119+ without the full contract refuse in production.
- **F-006:** script header provenance text is updated to list the new substitutions; acceptance: committed diffs byte-identical to a fresh
  `diff -u` of the gap029-hardening originals on Linux.
- **LOW:** fixture names from the real tree (F-007); generator comments updated (F-008); rollback docs say the printed ledger status must
  be asserted (F-009); migrate run as `tools/db/migrate.ts --target prod` with `AFLDB_PROD_DATABASE_URL` in the environment of the
  isolated owner role on the sim DB, from a full clone (F-010); I1 refuses (never filters) a non-grammar `*.sql` (F-011).
