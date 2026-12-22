# ISSUE-351 migration-119 compatibility: implementation and isolated lifecycle (22 Dec 2026)

Stream 351 of the 22 Dec coordinated cycle. Branch `claude/issue-351-m119-compat` from `main` `57cbbc35`. The
implementation commit is `a073cdd9612bd4a042b8b1ec065ab3742997f8b7` (the revision N that every lifecycle row ran). No production
contact. No DEV deployment, DEV service change or `afldb_dev` write. The shared `afldb_test` was not touched. ISSUE-351
**stays open**.

Contents: `SUCCESSOR-RELEASE-DRAFT.md` (the invalidated pins, the re-pin work, the packet rows, rollback and owner decisions),
`LEDGER-PROPOSAL.md` (text for `issues.md`, `IssuesIndex.md`, `CHANGELOG.md`), `scripts/m119-life.sh` (the lifecycle
driver), `lifecycle/logs/` (every command's log, `results.tsv`, `commands.log`) and `lifecycle/artefacts/` (the two
simulation profiles, the capture's and the restore's ledger TSVs, and both builds' `release.json`). The design and its review
are in `documentation/plans/PLAN-issue351-m119-compat.md` and `-REVIEW.md` (launch review PASS-WITH-MED, no CRIT/HIGH).

## 1. Design: the ledger contract

`tools/v2/gap029-ops/profile.production.env` pins **reviewed values**. Nothing derives them from the tree or the database
at run time.

| Key | Value at N | Meaning |
|---|---|---|
| `EXPECT_LEDGER_ROWS` / `_LAST` | `119` / `119_draftguru_gate_app_read.sql` | the candidate ledger: what this revision ships |
| `EXPECT_LEDGER_NAMES_DIGEST` | `e8692e64e5224fef1d191fd6a4551b303f0387cbf05627f53fd1cd72816003cf` | sha256 of the names, `COLLATE "C"` order, one per line plus `\n` |
| `RELEASE_BASE_LEDGER_ROWS` / `_LAST` / `_NAMES_DIGEST` | `118` / `118_fixtures_unconfirmed_participants.sql` / `e3ffb49e…a0b` | production's ledger before this revision's release |
| `RELEASE_PENDING_MIGRATIONS` | `119_draftguru_gate_app_read.sql` | the exact, ordered set the release applies |

Invariants, checked by one shared implementation (`deploy/release.mjs`: `candidateLedgerProblems`, `liveLedgerProblems`,
`ledgerNamesDigest`):
- **I1:** every `*.sql` is `NNN_lower_snake.sql`, numbered 001..N. A stray file is refused, never filtered out.
- **I2:** `EXPECT_*` equals the tree.
- **I3:** the pending set is exactly the tree's last k names.
- **I4:** `RELEASE_BASE_*` equals the tree minus the pending set.
- **I5:** k = 0 is allowed after the pin advance.

A profile without the five new keys is accepted only for a tree of at most 118 migrations, with rows and last name checked
exactly (`legacy`, a closed set). No tolerance, no `>=`, no environment override.

What each check compares, before and after the migration:

| Enforcement point | Before migration (production at 118) | After migration (119) |
|---|---|---|
| `tests/gap029-ops.test.ts` | tree == profile (I1-I5); a scratch `120_*` with the profile unmoved fails | same |
| `release.mjs build`/`adopt` (`--afldb-env production`) | tree at the revision == profile at the revision, from Git, before lock/npm; refusal exit 1; `release.json` `migrationLedger` | same |
| `prod-stage.sh prep` and every phase (`check-ledger-tree`) | pinned checkout tree == profile, STOP 3 | same |
| `prod-stage.sh ledger R base` (new, read-only) | live names == tree minus pending: rows, last name, names digest vs `RELEASE_BASE_*` (PASS) | refuses (exit 5) |
| `prod-stage.sh ledger R candidate` (new, read-only) | refuses, listing the missing 119 | live names == tree: vs `EXPECT_*` (PASS) |
| `prod-stage.sh preflight` | refuses (exit 5) | live rows, last name and names digest (SQL `string_agg … COLLATE "C"`) == `EXPECT_*` |
| `capture-prod-stage.sh` P4 | refuses (exit 5) before any dump | rows, last name and names digest == `EXPECT_*`; name+checksum per row recorded |
| `check-capture` | — | sidecar ledger == `ledger-before.tsv` row by row (name and checksum); names digest == pin |
| `restore-assemble-host.sh` | — | the restored ledger (name+checksum, read by `ledger-probe.mjs`) byte-identical to the capture's `ledger-before.tsv` and == pin. The 3-digit prefix test and `LEDGER_PREFIX` are removed |
| `release.mjs rollback --ledger-head` | — | names are compared, not only numbers. `name-mismatch` and `schema-behind` are refused with any acknowledgement. The database being ahead needs `--accept-schema-ahead <exactly the head>` |

**Rollback rule.** Application rollback with 119 applied:
`release.mjs rollback --to <7d92042f id> --attended --ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql`.
119 stays applied (no down path). Then no GAP-029 production stage runs while the serving release's migration head differs
from the live ledger head. That lasts until a roll-forward, a new reviewed release or an owner decision (proposed D-R5). The
wrapper at `7d92042f` refuses by design.

## 2. Isolated lifecycle (streamanator, Node 22.23.2, PostgreSQL 16)

Source data: a copy of the verified off-host dump `afldb_prod-20261222-022645.dump`
(sha256 `99270339b21767023a571d6b71e429c2d325cc51236c885351ebe19920a92e11`, `.verified-` marker present), restored into
`afldb_simprod` on an isolated cluster (port 55520, own system identifier). The restore host was on 55521 and the release
smokes and boots on 55522-55523. The workspace was `/mnt/ssd/afldb-c1222-351-life` (mode 700); it was **deleted** after the
evidence was copied (13:12 AEDT). Restored ledger: 118 rows, last `118_fixtures_unconfirmed_participants.sql`, names digest
`e3ffb49e…a0b`, **equal to the pinned `RELEASE_BASE_LEDGER_NAMES_DIGEST`** (`logs/phase-cluster.out`).

Production-equivalent application R0 = `7d92042f` (serving production). Its wrapper ran with its own simulation profile
(`profile.sim-r0.env`, generated once by R0's own `sim-env.mjs` at 118 and never regenerated). N's wrapper ran with
`profile.sim-n.env`: the seven ledger keys were copied verbatim from N's production profile. Simulation only: a `pgrep`
shim restricted the wrapper's process checks to the driver's own session, because other streams ran `pg_restore` on the same
host.

| Step | Command (abridged; exact in `logs/commands.log`) | Exit (want) | Result / refusing message |
|---|---|---|---|
| 1 | R0 `prod-stage.sh prep`, then `preflight R0 I350` at 118 | 0 (0), 0 (0) | `PREFLIGHT_OK stage=I350 class=SIMULATION` |
| 1 | N's `release.mjs build --revision 7d92042f --afldb-env production` (boot smoke at 118) | 0 (0) | `migration ledger: 118 … (legacy profile: rows and last checked exactly …)`; `RELEASE READY 7d92042fd110-lZzWlR49…`; smoke `/ /seasons /seasons/2026 /players` 200 |
| 2 | N `prep` | 0 (0) | `LEDGER TREE PASS candidate 119/119_… digest e8692e64e5224fef; release base 118/118_…; pending 119_…` |
| 2 | N `preflight N I350` at 118 | 5 (5) | `STOP: live identity, ledger or extensions differ from the expected production state (for the ledger, 'ledger <N> candidate' lists missing and unexpected migrations)` |
| 2 | N `ledger N base` / `ledger N candidate` at 118 | 0 (0) / 5 (5) | `LEDGER_OK want=base`. Candidate: `missing from the live ledger: 119_draftguru_gate_app_read.sql`, `the live ledger is the profile's base ledger` |
| 2 | N's `release.mjs build --revision 24a21815` (CAND5) | 1 (1) | `REFUSED: candidate/profile ledger incompatibility at 24a21815706d: … the revision ships 119 migrations but its profile predates the ledger contract …`; build workspaces 1/1 (none created) |
| 3 | `migrate.ts --target prod --status`, apply, `--status` (DSN in srcN `.env`, `afldb_owner` on `afldb_simprod`) | 0, 0, 0 | `1 pending.` → `Applied 1 migration(s).` → `0 pending.`; registry 55/0 → 57/2; `afldb_app` SELECT false/false → true/true |
| 4 | N `ledger N candidate` / `ledger N base` at 119 | 0 (0) / 5 (5) | `LEDGER_OK want=candidate`; base refused |
| 4 | N `preflight N I350` / R0 `preflight R0 I350` at 119 | 0 (0) / 5 (5) | `PREFLIGHT_OK`; R0 refuses (its profile pins 118) |
| 4 | N's `release.mjs build --revision <N>` (smoke at 119) | 0 (0) | `migration ledger: 119 … release base 118/…, pending 119_…`; `RELEASE READY a073cdd9612b-fZSiN3cz…` |
| 5 | N `capture N I350`; `check-capture`; `restore-assemble-host.sh` (port 55521) | 0, 0, 0 | `CAPTURE_COMPLETE`; `CAPTURE CHECK PASS … ledger 119`; `restored ledger = the capture's ledger-before.tsv: 119 rows … names digest e8692e64e5224fef`; `ASSEMBLY_COMPLETE`; `cmp` byte-identical |
| 6 | `promote` R0 then N (simulated root, `--no-live`, clear host-state fixture) | 0, 0 | — |
| 6 | `rollback --to <R0> --ledger-head 119_…` (no ack) | 1 (1) | `REFUSED: rollback: the database is 1 migration(s) ahead of the target (…); confirm the older application tolerates this schema …, then repeat with --accept-schema-ahead 119_draftguru_gate_app_read.sql` |
| 6 | same with `--accept-schema-ahead 118_fixtures_…` (wrong) | 1 (1) | same refusal |
| 6 | `--ledger-head 118_other.sql --accept-schema-ahead 118_other.sql` | 1 (1) | `… share number 118 but not the name: the database and the target diverged; no acknowledgement accepts this` |
| 6 | exact ack `119_draftguru_gate_app_read.sql` | 0 (0) | `ledger: the database is 1 migration(s) ahead of the target …; accepted with --accept-schema-ahead 119_…`; `current` = R0 release |
| 6 | R0 standalone server on the 119 schema | — | boot ok; `/ /seasons /seasons/2027 /players /search` all 200; 0 error lines |
| 6 | R0 `preflight R0 I350` after rollback | 5 (5) | `STOP: live identity, ledger or extensions differ …` (the procedural rule's mechanism) |
| 6b | roll-forward `rollback --to <N id> --ledger-head 119_…` | 0 (0) | `ledger: target migration head 119_… equals the ledger head` |
| 7 | synthetic `120_unexpected_synthetic.sql` row: preflight / `ledger candidate` / `capture-prod-stage.sh` direct | 5 / 5 / 5 | `unexpected in the live ledger: 120_unexpected_synthetic.sql`; capture P4: `STOP: ledger differs from the reviewed 119 state (…, names digest e8692e64e5224fef): review before any capture`. Ledger restored byte-identical (4 columns) |
| 8 | 119 row renamed `119_wrong_name.sql` | 5 / 5 / 5 | `missing … 119_draftguru_gate_app_read.sql`, `unexpected … 119_wrong_name.sql`; capture P4 refused; restored byte-identical |
| 9 | `050_nl_search_fk_indexes.sql` row removed (rows 118, last unchanged) | 5 / 5 / 5 | `missing from the live ledger: 050_nl_search_fk_indexes.sql`; restored byte-identical |
| 9b | digest only: `050_…` renamed `050_renamed_synthetic.sql` (rows 119 and last name unchanged) | 5 / 5 / 5 | only the names digest differs (`81eb7486…`): `missing … 050_nl_search_fk_indexes.sql`, `unexpected … 050_renamed_synthetic.sql`; restored byte-identical |
| 10 | scratch clone of N + `120_future_synthetic.sql` committed (`658a7db7`), profile unmoved: `vitest -t 'production profile'` | 1 (1) | 4 failed / 4 passed / 96 skipped: `expected 119 to be 120` (tree == profile test RED) |
| 10 | `gap029-ops.ts check-ledger-tree` | 1 (1) | `LEDGER TREE FAIL: …` (rows, last, digest, pending, base) |
| 10 | `release.mjs build --revision 658a7db7 --afldb-env production` | 1 (1) | `REFUSED: candidate/profile ledger incompatibility at 658a7db74192: profile EXPECT_LEDGER_ROWS is 119, but the revision's migration count is 120; …` |
| 10 | wrapper `prep` of the scratch revision | 3 (3) | `STOP: the pinned checkout's migrations are not the profile's pinned ledger (candidate/profile incompatibility): nothing was run` |
| end | `ledger N candidate` after every mutation was undone | 0 | `LEDGER_OK want=candidate` |

`logs/attempt1-s3s4/` keeps a first attempt at steps 3-4 that never migrated. A driver defect wrote the DSN file to the
wrong path, so `migrate.ts` refused with `AFLDB_PROD_DATABASE_URL is not set`. The misplaced file (a simulation credential, in
`/home/arm`) was deleted at once. The registry query also used a wrong column name. Both were fixed in the driver and steps
3-4 reran. Every step-4 refusal in attempt 1 was the correct verdict for an unmigrated 118 database.

## 3. Tests (Linux, streamanator, Node v22.23.2, kernel 6.8.0-155, HEAD `a073cdd9`, own `npm ci` from lock `984b4422`)

| Command | Passed / failed / skipped | Exit |
|---|---|---|
| `npx vitest run tests/gap029-ops.test.ts tests/gap029-assembly.test.ts tests/deploy-release.test.ts` | 223 / 0 / 0 (gap029-ops 104, gap029-assembly 35, deploy-release 84) | 0 |
| `npm run typecheck` | — | 0 |
| `npm run lint:gate` | ratchet: 338 errors in 43 files, baseline 338/43 (existing debt) | 0 |
| Workstation, Windows Node 26 (not authoritative): same three files | 170 / 0 / 53 (Linux-only cases skipped) | 0 |

The reviewed diffs `tools/v2/gap029-ops/{capture,restore-assemble}-vs-reviewed.diff`: after the two mtime header lines, each
body is byte-identical to a fresh `diff -u` on Linux.
