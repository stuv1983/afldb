# CAND5 re-pin of the successor packet (8 December 2026): CAND 24a21815, UNDATED

**Status: PREPARED; NOT REVIEWED; NOT APPROVED; NOT RUN ON PRODUCTION; UNDATED.** Owner decision D-R1 (8 Dec 2026, verbatim in
`docs/v2/evidence/successor-repin-20261208/`): "use 24a21815 as the successor release candidate … Keep the release pinned to 24a21815
unless I explicitly change it." Push, merge and production release execution are held by the owner.

| Item | Value |
|---|---|
| CAND | `24a21815706dbff29991bb2bdd32cab253f498db` (release ids `24a21815706d-<BUILD_ID>`); replaces `a21eeb05c18f9885bb7fc7605e056a92201f23de` |
| Prepared from | `main` `9b4931ddf6b6972f1c24450eeda14db9684b51f6`, branch `claude/successor-repin-20261208` |
| `SREV4` (the scripts) | `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e`. Superseded within this re-pin: `b533c461e11be1f78bccf81a803eb7913e32fcb5` / `c7c3f1b6…`, the same member bytes with `SHA256SUMS` written in Git Bash's binary form (`*name`), which the D4 rehearsal fixture could not read (run `cand5-reh-1`, below) |
| Manifest pin (`scripts/SHA256SUMS`) | `71bac8c48c6d13ae8cef99ac7f67800e01e1f35cac3644d057f5b5ccb6d74392` (14 members, 15 entries; text form, two spaces, as every earlier manifest) |
| Predecessor | the dated `SREV4` `3ba4f3eac1373cfbc518ba3af644bb8da317d19f` / `3549d933…`; [REPIN.diff](REPIN.diff) = `git diff 3ba4f3ea 95cb6bb4 -- scripts/` (14 files, +533 −135) |
| Plan review | `afldb-reviewer`, before any edit: no CRIT/HIGH; MED F-001…F-006 and LOW F-007, F-008, each resolved below |

## Design decisions, each with its reason

1. **P2 allows exactly one class change: the added migration 119, with pinned bytes.** The previous P2 refused any migration change
   (`17822b29..a21eeb05` had none). `7d92042f..24a21815` adds `src/db/migrations/119_draftguru_gate_app_read.sql`, so P2 now requires the
   migration/dependency/Next config/unit/drop-in name-status to be **exactly** `A<TAB>src/db/migrations/119_draftguru_gate_app_read.sql`
   and its blob sha256 to be `506dc73e…`. Reason: the release must not silently carry any other schema, dependency or unit change, and
   the one it carries must be the bytes rehearsed.
2. **P2 pins CAND5's state rather than proving it from a review.** `DELTA` and `DELTA_EXEC` (serving to CAND), `NEW_DELTA`
   (`a21eeb05..CAND`, 69 paths) and `TREE_APP_DEV` (CAND = DEV5 `0fed73d1` minus the two ISSUE-387 paths) are pins; the ancestry chain
   TESTED ⊂ OLD ⊂ `a21eeb05` ⊂ DEV5 ⊂ CAND ⊂ PREP is checked. Reason: Astra's PASS covers `a21eeb05`; what was added since is pinned so
   that nothing else can slip in, and the code DEV runs is the code released.
3. **The 69 paths are printed by P2 as "NOT independently reviewed" and named as a precondition (RUNBOOK §1, §5 item 8).** Reason: the
   owner asked that new code since `a21eeb05` be stated as needing independent review; it is a precondition, not a clause in the §6
   sentence, so the approval text stays a fixed parseable statement.
4. **Migration 119 is its own row (5a), in its own script, after P2 and before P3, inside the same access hold.** Reason: after P2 the
   checkout is a clean CAND, so the runner and the migration are CAND's bytes; before P3 so that a failed migration leaves no build;
   inside the hold so the backup and the write are covered by the use lease (the apply re-checks the lease immediately before the
   runner writes, `afldb_lease_check $HOLD_ID before-migrate`).
5. **Backup first, by the checkout's own `tools/maintenance/backup.sh`, into a NEW directory with `--keep 1000`.** STOP unless the
   database is exactly the 118 state first; the apply refuses a backup older than 60 minutes or taken at another ledger digest. Reason:
   a fresh, verified, restorable dump of the exact pre-migration state, and no pruning of existing backups.
6. **Apply through the repository runner, as `afldb_owner`, with the DSN only in the runner's environment.** `migrate.ts --target prod
   --status` must name the identity-checked target and exactly 119 pending, then `migrate.ts --target prod`, then `0 pending.`, then the
   119 state. Reason: one transaction, the ledger's own checksum, the runner's own ref inventory; no DSN on a command line or in output.
7. **The runner's ref inventory is run read-only before the dump and before the apply (reviewer F-001).** `--status` skips the
   runner's safety check, so `m119_inventory` calls the same `collectMigrationSources`, `findMigrationConflicts` and
   `compareMigrationSets(…, true)` the apply will, and STOPs on any finding. Reason: discover a refusal before writing a backup.
8. **A re-sit after 119 is applied is a normal path (F-002).** P1 accepts ledger 118 or 119; row 5a's backup mode at the 119 state prints
   `M119 RESULT ALREADY APPLIED` and the RUNBOOK continues at P3; apply at 119 refuses. Reason: 119 has no down path and stays applied
   after any later refusal or rollback, so a second sitting must not be blocked by it.
9. **P4 refuses to promote unless the 119 state holds (F-004).** One read-only transaction as `afldb_backup`, after the lease and
   before the cutoff check and the host gate; the state block is byte-identical in `r1-m119-migrate.sh` and P4. Reason: CAND is built
   at migration head 119 and must never serve a 118 database.
10. **The rollback passes `--ledger-head 119_draftguru_gate_app_read.sql --accept-schema-ahead 119_draftguru_gate_app_read.sql` and
    leaves 119 applied.** `7d92042f`'s release records `migrationHead` 118, so `checkRollbackLedger` refuses a 119 ledger without the
    accept flag (rehearsed both ways). Reason: 119 only adds two registry rows and a `SELECT` grant on tables 7d92042f does not read.
11. **`tools/db/privileges.ts` is not run (F-006).** 119's `afldb_meta.grant_app_read()` grants directly; the rehearsal shows the 119
    state, including `afldb_app` `SELECT` on both tables, with no other step. Reason: fewer production writes; nothing else needed.
12. **P1 requires `AFLDB_OWNER_DATABASE_URL` exactly once in `.env` (count only, F-007).** Reason: row 5a would otherwise fail mid-sitting;
    presence on production was last evidenced by Block M (2 Nov, `block-m-a-20261102/m1-migrate-readback.txt`:44).
13. **Seven literals PENDING; the G0 verify packet untouched.** Reason: the owner gave no sitting date; dating, and the verify packet
    whose release rule must accept the sitting date, are separate owner decisions (RUNBOOK §2, §5 item 2).
14. **P3's `TC_EVIDENCE` names the 8 Dec DEV run** (`../../../successor-repin-20261208/cand5-check.out`: clean `git archive` of CAND, fresh
    `npm ci`, `npm run typecheck` exit 0, `vitest tests/deploy-release.test.ts` 64/64). `deploy/release.mjs` (blob `7b192a9a`) is the
    same at `a21eeb05` and CAND, so the requirement it states (`:1017`) is unchanged.
15. **The §6 statement adds "including migration 119_draftguru_gate_app_read.sql." and ends "Production release only; R6, the reboot
    and the 383/384 data steps are not approved."** `r1-ready.sh` accepts only that text; the `a21eeb05`-era sentence is refused
    (rehearse-d4 section R).

## Defect found by the rehearsal and fixed before commit A

`m119_backup` checked the dump with `pg_restore --list "$dump" | grep -q …`. Under `set -o pipefail` (the script's `main`), `grep -q`
exits at its match and `pg_restore` dies of SIGPIPE, so the check failed on a good dump (m119 dry run 1, workspace `repin-cand5-m119-dry-20261208T040351Z`). The TOC is
now captured first and then searched. Dry run 2 passed 29/29 on the fixed bytes.

## Runs

Recorded in the sections below as they are made, each against committed bytes; nothing here is claimed before its log exists.

### Commits (branch `claude/successor-repin-20261208`, local, not pushed)

| Commit | What |
|---|---|
| `b533c461e11be1f78bccf81a803eb7913e32fcb5` | scripts and harnesses (manifest in binary form; superseded as `SREV4`) |
| `0578161a106055f130afed4dbddcf742dfe05696` | RUNBOOK, PINS, this README, REPIN.diff (naming `b533c461`) |
| `e0662d7ae9e715979157053971d87061b603699a` | printed-check reads row 5a's `, A2:` (harness fix after `cand5-printed-1`) |
| `95cb6bb4980220eac8acb96ddd3c1df6d6e04a6e` | `scripts/SHA256SUMS` in text form: **`SREV4`** |
| `d78cd80f166cb0ab4cdb057407e482d00aa510c5` | records re-pinned to `95cb6bb4` / `71bac8c4`: **the tested revision T** |

### Runs at T = `d78cd80f` (every byte from git objects of T; DEV host streamanator for the last three)

| Harness | Run | Result |
|---|---|---|
| `rehearsal/succ4-block-test.sh` (workstation) | `evidence/succ4/cand5-succ4-2-run.txt` | **SUCC4 HARNESS RESULT PASS (13 of 13)**, fourteen `OK` lines on the valid block |
| `rehearsal/printed-check.sh` (workstation) | `evidence/printed/cand5-printed-3-run.txt` | **PRINTED CHECK RESULT PASS: 72 passed, 0 failed** (68 before; +4 for row 5a A1/A2 as printed and without `SUCC4`); row 0 on the staged bytes: `READY RESULT STOP: 5 input(s) pending (sitting-date window approval endpoint g0-date)` |
| `rehearsal/rehearse-d4-run.sh` | `evidence/rehearsal/cand5-reh-2-run.txt` | **D4 REHEARSAL RESULT PASS: 473 passed, 0 failed, 0 skipped**; residue none; NMHOST `package-lock.json` = `984b4422…` |
| `rehearsal/phase4/d4p4-run.sh` | `evidence/phase4/cand5-p4-1-run.txt`, `-summary.txt` | **D4 PHASE4 HARNESS RESULT PASS (22 of 22 scenarios)**; residue 0; `lease-preamble` checks five leased scripts including `r1-m119-migrate.sh` |
| `rehearsal/m119/m119-run.sh` | `evidence/m119/cand5-m119-2-run.txt` | **M119REH RESULT PASS (29 passed, 0 failed)** on an isolated PostgreSQL 16.16 cluster restored from the 7 Dec production dump (`8f2743d7…`) |

Earlier runs, kept as records: `cand5-printed-1` at `0578161a` (70/2: the harness's A2 extraction, fixed in `e0662d7a`);
`cand5-printed-2` at `e0662d7a` (72/0) and `cand5-succ4-1` at `0578161a` (13/13), both on the binary-form manifest; `cand5-reh-1` at
`e0662d7a` (421/52: every failure in section R, whose fixture reads member names from `SHA256SUMS` with `awk $2` and got `*name`;
fixed by `95cb6bb4`, no script byte changed); `cand5-m119-1` at `e0662d7a` (29/0, the same member bytes). Two m119 dry runs from the
working tree before commit `b533c461` (not committed evidence): dry run 1 found the `pg_restore --list | grep -q` SIGPIPE defect, dry
run 2 passed 29/29 on the fixed bytes.

What the m119 rehearsal shows (`cand5-m119-2`): the restored production state is EXACTLY the 118 state (ledger 118, `checksum119`
none, `app_readable_tables` 55 without the two tables, `afldb_app` SELECT false on both), read by `afldb_backup` in a read-only
transaction; P4's `m119_state 119` STOPs at it; the shipped `M_DB` refuses another database's DSN; an unmerged ref carrying a different
119, and an `origin/main` carrying a migration the checkout lacks, each make `m119_inventory` STOP **and** make the runner itself refuse,
the ledger staying 118 (F-001); apply without this row's backup refuses; backup mode writes one verified dump with the ledger digest
and a free-space line; apply with a refusing hook stops after the status read and before the write; apply prints the owner target
`afldb_owner@127.0.0.1:55819/afldb_v2_m119_test`, exactly 119 pending, `Applied 1 migration(s).`, `0 pending.` and the 119 state
(registry 57 with both tables, `afldb_app` SELECT on both, stored checksum = `M119_SHA`) **without `tools/db/privileges.ts`** (F-006);
P4's check then passes; a re-sit's backup mode prints `ALREADY APPLIED` and makes no directory; apply at 119 refuses. The rollback's
accept flag is rehearsed in `cand5-reh-2` section H (refused without `--accept-schema-ahead`, accepted with it, links unchanged on the
refusal).

### Workspaces left on streamanator

`/mnt/ssd/afldb/workspaces/repin-cand5-m119-20261208T042825Z` (`cand5-m119-2`), `…-20261208T041823Z` (`cand5-m119-1`),
`…-dry-20261208T040532Z` and `…-dry-20261208T040351Z` (the dry runs). Each holds `co/` (a private clone at CAND whose `.env` holds the
isolated database's two DSNs, mode 0600), `pgt/`, `pg/` (the stopped cluster, its data and its generated role secrets) and `bk/` (the
row's backup dump of the restored production data). **They contain a copy of production data: the owner decides their disposal.**
The D4 rehearsal and phase4 harnesses remove their own temporary directories (none left, checked). The retained
`cand5-check-20261208` workspace was only read (its `node_modules`, by symlink).

### Not run, and why

- Anything on production, DEV services, DEV's database or `.env`: out of scope (owner hold).
- The DATED branches of the harnesses: the packet is UNDATED. Before a dated run, phase4 `op-p4-clock` needs a 119-state fixture for its
  permitted instants (P4 now reads the database after its lease); not done here.
- P1's ledger and owner-DSN checks against a real database (read in code and exercised only by the harness fixtures).
- The G0 verify bundle and OWNER-PROCEDURE: untouched (owner instruction).
- `afldb-closure`: not dispatched (agent count kept small); the harnesses above re-derive the pins from git objects.
