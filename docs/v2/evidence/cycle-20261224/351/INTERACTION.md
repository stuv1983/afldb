# ISSUE-351 C8: the four migration sets and how the release procedure tells them apart (24 Dec 2026, stream R)

Scope: work item 1 of the c24 stream R brief. Every reference is `file:line` at a named commit: CAND-M `3439bb3f` (frozen, read
from a read-only checkout), main `4930000b`, and the C8 packet revision (`SREV4` `659f92e3`, C8 r1; RUNBOOK at its tested commit, see
[README.md](README.md)). C8 r2 (`b924365b`, review RR) changes only `r1-m119-migrate.sh`'s trap, the place of `M_BRK=open` and
comments, so that member's line numbers after its header move by up to five lines; every statement here holds for r2. Paths under `PKT/` are `docs/v2/evidence/release-18a018d6-successor-20261201/`. Nothing here was read
from production.

## 1. The four sets

| Set | What it is | Where the procedure reads or pins it |
|---|---|---|
| **S**: serving-release migrations | `001..118`. The serving release `7d92042fd110-XWruOm_9nLCSMY8nGPqYU` (revision `7d92042f`) records `migrationHead` `118_fixtures_unconfirmed_participants.sql` in its `release.json` | P1 STOPs unless that field is exactly 118 (`PKT/scripts/r1-p1-precheck.sh`:164-165). The rollback reads it as the target head (`deploy/release.mjs`:2227 at CAND-M). It has never been read on production (RUNBOOK §5 item 12, review G-011, open) |
| **C**: candidate migrations | `001..119` at CAND-M (`src/db/migrations`). The one addition over S is `119_draftguru_gate_app_read.sql`, sha256 `506dc73e…` | P2's class rule: `7d92042f..CAND` has exactly five pinned class changes, 119 among them (`r1-p2-ff.sh`:28, :50). Row 5a: `m119_bytes` (the 119 bytes at CAND and in the checkout) and `r1_at_cand` (HEAD = CAND, clean). The m119 state block pins the ledger names digest of C (`e8692e64…`, `r1-m119-migrate.sh`:128-190, byte-identical in P4). P3b requires `release.json` `migrationHead` 119 and `migrationLedger` pending exactly 119. The GAP-029 wrapper profile **at CAND-M** pins `EXPECT_LEDGER_*` 119 / `e8692e64…`, base 118, pending `119` (`tools/v2/gap029-ops/profile.production.env`:25-31 at `3439bb3f`); rows 5w/5b pack and run the wrapper from CAND, so they use these values |
| **X**: on main, excluded from the candidate | `{120_data_issue_adjudications.sql}` = the `CAND..PREP` migration delta. On main since `85b96b41` (ISSUE-421); blob `db11d48d…`, sha256 `8b28942e…` at `4930000b`. Earlier contents exist at `b2677109` (blob `2c7ab702…`) and `15435116` (blob `c8abe4d3…`), both ancestors of main and not of CAND-M | **Before C8: nowhere.** No packet check read `CAND..PREP`'s migrations; P2 only requires CAND to be an ancestor of PREP and `origin/main` = PREP (`r1-p2-ff.sh`:58-60). **C8:** `r1_excluded` (`r1-m119-migrate.sh`:293-312, byte-identical in `r1-ready.sh`) requires `git diff-tree -r --no-renames --name-status CAND PREP -- src/db/migrations` to be exactly `A src/db/migrations/120_data_issue_adjudications.sql` and the blob and sha256 at PREP to be the pins; it runs at row 0 (input 8, `r1-ready.sh`:195-202) and at the start of every row 5a bracket (`r1-m119-migrate.sh`:343-367). Main's own wrapper profile pins `EXPECT_LEDGER_*` 120 / `3f4392a1…` and pending `119 120` (`profile.production.env`:25-31 at `4930000b`); the packet never uses main's profile |
| **L**: the actual database ledger | `afldb_meta.schema_migrations`: 118 rows (head 118) before row 5a, 119 after it | Read on the day only: P1 accepts exactly 118 or 119 (`r1-p1-precheck.sh`:224, :240-242); row 5a's `m119_classify` reads the full 118 or 119 state (count and head, names digest, the stored 119 checksum, the `app_readable_tables` registry, `afldb_app` SELECT; `r1-m119-migrate.sh`:158-190) and the runner's own `--status` pending set; rows 5w/5b's wrapper `ledger base|candidate`; P4 requires the 119 state before promoting (`r1-p4-gate-promote.sh`:228). **The rollback does not read L**: `r1-rollback.sh`:167 hard-codes `LEDGER=119_draftguru_gate_app_read.sql` and passes it as both `--ledger-head` and `--accept-schema-ahead` (:179); `checkRollbackLedger` compares names only (`deploy/release.mjs`:338-367, no database access) |

How the sets must relate on the day: S ⊂ C (C = S + 119); C ⊂ C ∪ X = PREP's set; L ∈ {S, C} (never C ∪ X: 120 must not be
applied by this release). The finding of cycle 23b (`../../cycle-20261223b/351/MIGRATION-120-VS-CANDM.md`) is that the runner
conflates "base" with "main": it compares the checkout (C) with `refs/remotes/origin/main`, and P2 leaves that at PREP (C ∪ X).

## 2. The runner's inventory (CAND-M, unchanged by C8)

* Base selection: `refs/remotes/origin/main` if it exists, else `refs/heads/main`, else `HEAD` (`tools/db/migration-safety.ts`:287-289).
* Relevant refs: every `refs/heads/*` and `refs/remotes/*` except `*/HEAD`; the base, `refs/heads/main`, `refs/remotes/origin/main`
  and the current branch always; any other ref only when it is **not** an ancestor of the base (`migration-safety.ts`:257-271).
  Each worktree's working directory is added (`:294-297`).
* Contents: a ref's files are every blob under `src/db/migrations` (`ls-tree -r`, basenames, no `.sql` filter; `:195-231`); a working
  tree's are its `*.sql` files (`:48-61`). Identity is sha256 of the content with CRLF made LF (`:44-46`).
* Findings: `invalid-name` (`:84-85`, regex `:37`), `duplicate-number` (`:109`), `duplicate-name` (different contents under one
  name, `:116-117`), and against the base `missing-base-migration` (`:135`) and, strict for production, `branch-local-migration`
  (`:141`).
* `tools/db/migrate.ts` runs the check before any connection in apply mode and refuses with `ERROR: migration collision across
  relevant refs/worktrees` (`:234`) or `ERROR: migration set is not safe to apply to target '…'` (`:244`); `--status` skips it;
  `--allow-branch-local` is DEV-only (`:74`, `:150`). There is no override for production.

At CAND-M with `origin/main` = PREP = main: the checkout lacks 120, which the base has, so `missing-base-migration` refuses
(reproduced on the real-database harness, [README.md](README.md) §2 section 1).

## 3. Fix A-prime: how C8 separates C, X and the refs

`r1-m119-migrate.sh` (C8) wraps row 5a's inventory and runner, and nothing else, in a ref bracket (`:314-388`):

1. **Repair** an interrupted bracket of an earlier run (hold present and `origin/main` = CAND: restore; hold present otherwise:
   delete the stale hold), STOP on any other ref under `refs/remotes/r1-hold/` (`:343-360`).
2. Require `origin/main` = PREP (the §0a value P2 verified) and `r1_excluded CAND PREP` (`:361-362`).
3. One atomic `git update-ref --stdin` transaction: `create refs/remotes/r1-hold/prep PREP` and `update refs/remotes/origin/main CAND PREP`
   (old value checked) (`:363-366`).
4. The runner's inventory and the runner run **unchanged**: base = CAND (= C, the checkout's set, so parity holds); PREP is a
   relevant ref (not an ancestor of CAND), so every name and number collision between C, C ∪ X and any other unmerged ref is still
   refused, by the packet's inventory call and by the runner itself.
5. Close: `origin/main` must be CAND or PREP (a fetch during the row) and the hold PREP; one transaction restores `origin/main` = PREP
   and deletes the hold; `m119_refs_assert` (`:337-341`) then prints `PASS refs:`. Only after that does a row print its RESULT line
   (`:275-290`), and `main()` asserts the refs again at the end of `backup` and `apply` (`:394-428`).
6. `main()` sets `trap 'm119_bracket_trap "$CHK"' EXIT` with HUP, INT and TERM turned into exits (`:411`, `:421`); the trap ignores
   SIGPIPE so a dead ssh session cannot kill it before the refs are restored (`:382-387`). SIGKILL is covered by step 1 of the next run.

So the four sets are now distinguished explicitly: S by P1 and the rollback target; C by P2's class rule, `r1_at_cand`, `m119_bytes`
and the state block; X by `r1_excluded` (exact name, blob, sha256; any other difference STOPs); L by P1, `m119_classify`, the
runner's status and P4. 120 cannot be applied by row 5a: it is not in the checkout (`r1_at_cand`; an untracked copy makes the tree
unclean), and if it were, the runner refuses `branch-local-migration` against base CAND (rehearsed, [README.md](README.md) §2 section 6c).

**Residual (RR3 MED-2), handled fail-safe.** With base CAND, refs that point into `CAND..PREP` (already merged into main, so ignored
before the bracket) become "unmerged". A ref at a commit whose 120 differs from PREP's (`b2677109`, `15435116`) then makes the
inventory and the runner STOP (`duplicate-name`), rehearsed. Row 0's input 8 (`r1_refscan`, `r1-ready.sh`:95-120) runs the same
collision rules over CAND, PREP and every `refs/remotes/origin/*` ref not merged into CAND, in the owner's clone, before the sitting
and before the tag move. Refs that exist only in the production checkout are not visible to it; the in-bracket inventory on the day
is the final guard, and it can only STOP. On 24 Dec 2026 the check passed against the 21 branches on GitHub (13 refs scanned).

## 4. Release staging and the operational wrapper checks

* §0 stages the scripts from `SREV4` by `git archive`; §0a reads PREP from the authority remote (main = the tag = the clone's
  `origin/main` and HEAD; `SREV4` and CAND ancestors; the committed `scripts/SHA256SUMS` = §0's manifest). PREP therefore contains
  120 whenever main does. Row 5a now takes PREP as an argument, gated by `: "${PREP:?}"` (RUNBOOK row 5a; printed-check).
* P2 (`r1-p2-ff.sh`): `git fetch origin` (`:58`), `origin/main` = PREP (`:59-60`), CAND an ancestor of PREP, the five class
  changes `7d92042f..CAND`, then `git merge --ff-only CAND` (`:106`). It leaves `origin/main` = PREP: that is what row 5a's
  bracket expects and restores.
* Rows 5w/5b (GAP-029 wrapper): `gap029-stage.ts pack --rev CAND` (run from the owner's clone at PREP; the file is identical at
  CAND-M and main), then `prod-stage.sh prep` and `ledger base|candidate` from the extracted CAND tree, with CAND's profile (base 118,
  expect 119). The wrapper reads the production checkout's HEAD and `git status` only (`prod-stage.sh`:66-67, :169-178), not its
  remote-tracking refs, and runs no migration inventory, so neither X nor the bracket affects it. Main's profile (expect 120)
  is not used by the packet. A GAP-029 stage from **main's** revision would refuse at ledger 119 (it expects 120): fail-closed, and
  consistent with D-R5.

## 5. Migration identity verification (name and sha256 pins)

| Pin | Value | Checked by |
|---|---|---|
| 119 file | sha256 `506dc73e…` (blob pinned in P2) | P2 `:50`; `m119_bytes` (CAND and checkout); P3b via `migrationLedger` |
| 119 ledger | the stored checksum, the 119 names digest `e8692e64…`, count and head | `m119_classify` / `m119_state` (row 5a, P4) |
| 118 ledger | names digest `e3ffb49e…`, count and head | `m119_classify` (the 118 state), P1 head |
| 120 (excluded, C8) | name `120_data_issue_adjudications.sql`, blob `db11d48da3a8aecf12cda86f2fc5fe796e320131`, sha256 `8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf` | `r1_excluded` at row 0 and row 5a (RR3 I-2: both blob and sha256). Blob identity is stricter than the runner's CRLF-normalised content id: a CRLF copy of 120 STOPs (rehearsed) |

## 6. Rollback with a schema-ahead database

After row 5a, L = 119 and the rollback target's head is 118. `r1-rollback.sh links` passes `--ledger-head 119…` and
`--accept-schema-ahead 119…` (`:167`, `:179`); `release.mjs rollback` accepts only "the database is 1 migration(s) ahead … accepted"
(`deploy/release.mjs`:338-367, :2212-2247) and `r1-rollback.sh` prints `ROLLBACK LEDGER PASS` only for exactly that line (`:186-189`);
the database is untouched (`afterSwitch` only logs, `:1832-1841`). D-R5 then forbids any GAP-029 stage while S's head (118) differs
from L (119) (`r1-rollback.sh`:200; RUNBOOK §5 item 11). C8 changes none of this; it is rehearsed on the real 119 database with
CAND-M's own `release.mjs` on a sandbox root ([README.md](README.md) §2 section 7).

**Finding (INFO, not changed in C8):** the rollback's ledger head is a packet literal, not read from the database (by design: the
rollback must work with the database down, `release.mjs`:339-346). Its correctness rests on rows 5a and 8 having proved L = the 119
state. If L were 120 (which this packet cannot cause: 120 is never in the checkout), `release.mjs` would refuse the packet's
acceptance (`2 migration(s) ahead … repeat with --accept-schema-ahead 120…`, rehearsed), so the literal fails closed rather than
hiding it.

## 7. Release-base pins, current and historical

| Revision | `EXPECT_LEDGER_*` | `RELEASE_BASE_LEDGER_*` | `RELEASE_PENDING_MIGRATIONS` |
|---|---|---|---|
| CAND-M `3439bb3f` (the release) | 119, `119_draftguru…`, `e8692e64…` | 118, `118_fixtures…`, `e3ffb49e…` | `119_draftguru_gate_app_read.sql` |
| main `4930000b` (PREP today) | 120, `120_data_issue_adjudications.sql`, `3f4392a1…` | 118 (unchanged) | `119_draftguru_gate_app_read.sql 120_data_issue_adjudications.sql` (`6ceea84c`) |

`release.mjs build` checks the revision's profile against its own tree (`deploy/release.mjs`:372-488): at CAND it prints
`release base 118/…, pending 119` (RUNBOOK §1). D-R4 (owner, 22 Dec): the base moves to 119 only after a successful release and
completed acceptance, by a records commit on main; on main that commit would leave pending = `120`. Nothing in C8 changes a profile.
