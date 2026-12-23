# Migration 120 on `main` and the migration-119 CAND-M release

Stream R, cycle 23 Dec 2026 (b), evening. DB-free and read-only. CAND-M `3439bb3f` is unchanged; nothing here changes the
packet. `main` = `79c755ae` (migration 120 arrived with the PR #115 merge `85b96b41`, 23 Dec 17:19 AEDT). Packet paths are under
`docs/v2/evidence/release-18a018d6-successor-20261201/` (`scripts/` tree `7eacd2bc`, identical at `SREV4` `bb6bcb24` and at
`main`).

## 1. Finding (HIGH, release blocker): row 5a STOPs at the sitting, by design, because `main` now carries 120

**Mechanism.**
1. At the sitting, P2 runs `git fetch origin` on the production checkout and requires `refs/remotes/origin/main` = PREP, where
   PREP is `main` on the day and must descend from CAND (`scripts/r1-p2-ff.sh`:58-62). From now on every possible PREP descends
   from `85b96b41`, so it contains `120_data_issue_adjudications.sql` (blob `db11d48d`, sha256 `8b28942e…`). The checkout is
   fast-forwarded to CAND, which has 119 migrations.
2. Row 5a's A1 (`backup`) and A2 (`apply`) both call `m119_inventory` first (`scripts/r1-m119-migrate.sh`:262-273, dispatcher
   :289-303). It runs the runner's own inventory and requires base `refs/remotes/origin/main` with **zero findings**
   (:195-207).
3. CAND-M's inventory compares the checkout with the base and reports every base migration the checkout lacks as
   `missing-base-migration` (`tools/db/migration-safety.ts`:124-146; base selection :285-309). CAND-M's runner refuses any such
   "stale" finding in apply mode on a shared target, with no override (`tools/db/migrate.ts`:205-257; only `branch-local` has an
   acknowledgement, and only for DEV).

**So A1 prints `STOP the migration inventory has findings …` and the runner would refuse too.** Migration 119 cannot be applied
and row 8 refuses to promote without the 119 state (`scripts/r1-p4-gate-promote.sh`:228): the sitting is NO-GO at row 5a.
Nothing is changed by the STOP, but P2 will already have moved the checkout to CAND (its documented side effect, `r1-p2-ff.sh`:18-19).

**This is the F-001 safeguard working.** The CAND5 re-pin rehearsal proved that "an `origin/main` carrying a migration the
checkout lacks" makes both `m119_inventory` and the runner refuse (`evidence/repin-cand5-20261208/README.md`:105; RUNBOOK:190).
What changed is that `main` now does carry one. No record before tonight connected the two (CYCLE-REPORT §4.7 and RP INFO-1
covered only the GAP-029 profile, §3 below).

**Reproduced tonight** (streamanator, Node 22.23.2, git 2.43.0; DB-free: the DSN points at port 1 with no password, so a run
that passes the safety check ends in `ECONNREFUSED`). A clone shaped like the production checkout after P2 (branch `main` at
CAND, `origin/main` = `79c755ae`, clean tree, CAND-M's own `npm ci`); the packet's `m119_inventory` sourced unchanged from `main`'s
`r1-m119-migrate.sh` (sha256 `0b7a3aea…` = its `scripts/SHA256SUMS` entry); CAND-M's `migrate.ts`. Full output: `repro/repro.out`.

| Case | `m119_inventory` | CAND-M runner, apply mode |
|---|---|---|
| T1 sitting shape (`origin/main` = `79c755ae`) | **exit 1**: `missing-base-migration … is missing 120_data_issue_adjudications.sql from ref:refs/remotes/origin/main`, then `STOP the migration inventory has findings` | **exit 1**: `ERROR: migration set is not safe to apply to target 'prod'` (before any connection). `--status` skips the check (it only reads) |
| T2 control (`origin/main` = CAND, as when the packet was rehearsed) | exit 0, `PASS migration inventory …` | passes the check (`ECONNREFUSED`) |
| T4 `origin/main` deleted for the row | exit 1 (base is `refs/heads/main`, not `origin/main`) | passes the check |
| T5 fix A: `origin/main` → CAND only | exit 0, **but PREP's migrations leave the inventory**: a different `120_*` on another branch is not reported | — |
| T6 fix A′: `origin/main` → CAND **and** PREP kept as `refs/remotes/r1-hold/prep` | exit 0, `PASS` | passes the check |
| T6 + unmerged branch with a different `120_*` | exit 1, `duplicate-number … 120` | exit 1, `migration collision across relevant refs/worktrees` |
| T6 + unmerged branch with a different `119_*` | exit 1, `duplicate-number … 119` | exit 1, collision |
| T7 sitting shape + a different `120_*` | exit 1, both the collision and the missing 120 | — |

After every case the clone was back at the sitting shape (HEAD CAND, `origin/main` `79c755ae`, porcelain empty; `repro/repro.out`
"END").

## 2. The fix: a packet change in the dated revision (C8), not a CAND-M change

The dated revision C8 already makes a new `SREV4`, manifest and `P_VERIFY` and goes to Astra (C10). The fix belongs there.

**Recommended (fix A′):** in `r1-m119-migrate.sh`, around `m119_inventory` and the runner in both `backup` and `apply`:
1. Require `refs/remotes/origin/main` to descend from CAND, and `git diff --name-status CAND origin/main -- src/db/migrations` to
   be **exactly** the pinned set the release deliberately does not ship. Today that is `A src/db/migrations/120_data_issue_adjudications.sql`
   with blob `db11d48da3a8aecf12cda86f2fc5fe796e320131` and sha256 `8b28942ea99337c9a753de7f8bf551ef4dd8ce39779619b8129fb207021b4ccf`
   (the packet's convention is sha256; pin both, review RR3 I-2). Any other difference STOPs. For example, a 121 merged after C8
   needs a re-pin, so **no migration ≥ 121 may merge to `main` between C8 and row N** (RR3 I-4; none is on any head today).
2. Under an EXIT trap: `git update-ref refs/remotes/r1-hold/prep <origin/main> ""`, then
   `git update-ref refs/remotes/origin/main <CAND> <origin/main>` (both with old-value checks). A bash EXIT trap also runs on
   SIGHUP/SIGTERM, so an ssh drop restores the refs. SIGKILL or a power loss does not, which step 4's repair covers (RR3 I-1).
3. Run `m119_inventory` and the runner unchanged. The base is CAND. PREP's migrations stay in the inventory as an unmerged ref,
   so collisions with PREP (T6) or any other branch are still refused. Reword `m119_inventory`'s PASS line
   (`r1-m119-migrate.sh`:207, "the checkout's set = origin/main's"): inside the bracket the base is CAND (RR3 I-3).
4. Restore, tolerating a fetch made during the row (RR3 LOW-1):
   - accept `origin/main` in {CAND, PREP}, set it to PREP, and delete `r1-hold/prep`. An old-value-checked restore from CAND alone
     exits 128 when `origin/main` is already back at PREP;
   - end by asserting `origin/main` = PREP and that no `refs/remotes/r1-hold/*` ref exists, and print both;
   - repeat that assertion in `apply`'s final check or in P4, because no later packet script reads `origin/main`, so an
     unrepaired bracket would otherwise go unnoticed;
   - a re-run first repairs a bracket left by an interrupted run (`origin/main` = CAND and `r1-hold/prep` present) before doing
     anything else.

**What the bracket widens (review RR3 MED-2).** With base PREP, a ref already merged into `main` is ignored. With base CAND, every
ref pointing into `CAND..PREP` counts as unmerged and enters the collision check. `main`'s own history between CAND and `79c755ae`
holds **three** different contents of `120_data_issue_adjudications.sql`:
- `2c7ab702` at `b2677109` (1 commit);
- `c8abe4d3` (9 commits, from `15435116`);
- the final `db11d48d` (11 commits).

A remote head left at, say, `b2677109` is harmless today. Inside the bracket, though, it makes both the packet and the runner
STOP with `duplicate-name … has different contents` (reproduced by RR3, `returns/RR3/rr3-run.out` X1). That is a further way for
the sitting to go NO-GO after P2. It fails safe, and no head on `origin` triggers it today: all heads read about 18:30 AEDT on
23 Dec give one blob per migration name under a CAND base, consistent with this stream's scan of every unmerged ref (§1). Two
consequences for C8:
- **a read-only pre-freeze ref check**, run before the tag move (C11) and again in §0a on the day: no head on `origin` may point at a
  commit in `CAND..PREP` whose `src/db/migrations` differs from PREP's. Remedy before the sitting: delete or advance such a branch;
- **a third harness case** (below).

It changes only two refs in the production checkout's `.git` for the duration of the row. It never touches the working tree,
HEAD, the database or the remote. The harness reruns of C8 need **three** new cases:
- the m119 rehearsal with an `origin/main` carrying 120: expect `PASS` with the bracket and the original STOP without it;
- an interrupted bracket, plus a restore after a mid-row fetch: expect repair and the final ref assertion;
- the A′ bracket plus a ref at `b2677109`: expect STOP, `duplicate-name`.

**Rejected alternatives:**
- **Fix A** (move `origin/main` only; T5) loses PREP's migrations from the collision check.
- **Deleting `origin/main`** (T4) needs a change to the packet's base rule as well, and the same loss.
- **Running row 5a from the W1 `pack` tree** (no refs at all) loses every collision check and needs `.env` and `node_modules`
  plumbing.
- **Reverting 120 on `main`** is not possible: DEV is being moved to ledger 120 this cycle, the test databases carry it, and
  rewriting `main` is prohibited.
- **A new candidate from `main`** brings 120 and ISSUE-419/421 into the release. That needs re-pin, requalification and
  review, and leaves no release before 1 Jan.

**Owner/coordinator choice needed (new, OD-R1 in `RELEASE-BLOCKERS-20261223b.md`):** approve fix A′ (with the pre-freeze ref check)
as part of C8 and Astra's C10 scope. It is new packet logic, not only re-dated literals, so Astra's review takes longer.

## 3. Everything else checked: unaffected (or affected only after the release)

| Item | Effect of 120 on `main` | Evidence |
|---|---|---|
| Packet identity | none: `scripts/` tree `7eacd2bc` and manifest `f8a32c8b7419…` at `SREV4` `bb6bcb24` and `main` `79c755ae`; verify packet tree `c6a60b9e`, `P_VERIFY` `f0b2da80e48a…` at CAND-M, `SREV4` and `main` | `git rev-parse <rev>:<path>`; `git show <rev>:…/SHA256SUMS \| sha256sum` |
| §0a PREP block | none: requires CAND and `SREV4` to be ancestors of PREP, and tag = `main` | RUNBOOK:118 |
| P1 | none: reads `origin/main` by `ls-remote` only; ledger 118/119 is the live database's | `r1-p1-precheck.sh`:183 |
| P2 class rule | none: it compares `7d92042f..CAND`, not PREP | RUNBOOK:264 |
| 5w/5b wrapper (`prod-stage.sh prep`, `ledger base/candidate`), GAP-029 profile pins at CAND-M | none: W1 `pack` is a Git-only export of CAND (`tools/v2/gap029-stage.ts`:79-97 at `main`), and `prep`/`ledger` run CAND's own `prod-stage.sh` against CAND's profile (119/118/pending 119) | profile at CAND-M :25-31 |
| P3/P3b `release.mjs build`, `release.json` `migrationLedger` | none: tree-at-revision vs profile-at-revision, from Git, for CAND | RUNBOOK:152-154, :269 |
| m119 ledger-digest pins | none: production never receives 120 from CAND-M; the 119 names digest `e8692e64…` holds | `r1-m119-migrate.sh`:129-131 |
| P4 119-state gate | none | `r1-p4-gate-promote.sh`:228 |
| Rollback (row R) and D-R5 | none: CAND-M's `release.mjs rollback --ledger-head 119_… --accept-schema-ahead 119_…`; the live ledger stays 119 | RUNBOOK:279 |
| q-vc / q-enrol / q-candidate (`candidate-version`, `candidate-g0`) and G0/G0b | none: the G0 cores contain no ledger read (`g0-core.sh`, `g0b-core.sh`: 0 `schema_migrations`) | verify packet `bundle/` |
| `deploy-preflight` / `tools/dev/preflight.ts` | not run on production by the packet; on `main` it sees 120 as expected | `git grep` of the packet |
| GAP-029 profile on `main` (**after** the release) | **affected, already known (RP INFO-1):** `main`'s profile says base 118 and pending `119_… 120_…` (`profile.production.env`:25-31 at `main`). After CAND-M ships, production is 119, so D-R4's post-release records commit must move the base to 119 **and** the pending list to `120_data_issue_adjudications.sql` only | RUNBOOK item 11 (D-R4) |
| Production checkout after the release | `migrate.ts` apply from it refuses while `origin/main` has 120 (intended: nothing applies 120 to production without a release) | §1 |
| R6 A-2 (`bundle/a2-core.sh`:303 pins `ledger 118`) | not 120-related; any re-use of A-2 after the release would print `ledger differs` (it is a historical R6 check, PINS:178) | INFO |
