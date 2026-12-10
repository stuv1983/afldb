# AFLDB-ISSUE-392 plan re-review (rev 3)

- **Date:** 10 Dec 2026
- **Reviewer:** `afldb-reviewer` (Duty A, plan re-review). Read-only: Read, Grep, Glob and one semble search. No shell, Git,
  SSH, SQL, npm, test or script command was run. No agent was spawned.
- **Reviewed file:** `issues/open/AFLDB-ISSUE-392.md`, **rev 3** (uncommitted in `D:\dev\afldb-i379`, base `main` =
  `origin/main` `804da834`), read in full. Prior review: `plan-review/REVIEW-rev2.md`.
- **Independence:** `plan-review/REVIEW-rev3.md` (the earlier, substituted rev 3 run) was **not read**.
- **Checked against (on disk, same checkout):** `deploy/release.mjs`, `deploy/sync-dev.ps1`, `deploy/sync-dev-remote.sh`,
  `deploy/afldb.service`, `deploy/afldb.service.d/release-route.conf`, `deploy/server-cluster.mjs`, `docs/deployment.md`
  §3a, `.env.example`, `tests/sync-dev-static.test.ps1`, `tests/sync-dev-remote.test.sh`, `tests/deploy-release.test.ts`.

## Model statement (mandatory)

**This review was NOT run entirely on Fable.** At the start of the run the system prompt identified the model as
"Fable 5.2. The exact model ID is claude-fable-5-2." After the first tool call (reading the runbook), a system notice
stated, verbatim: **"You are powered by the model named Opus 5.5. The exact model ID is claude-opus-5-5."** No later
notice restored Fable. Everything after the runbook read (all code verification, every finding and this artifact) was
therefore produced as **Opus 5.5 (claude-opus-5-5)**. The owner asked for a Fable review; this one is substituted and
must be recorded as such (CLAUDE.md pinned directive on model substitution).

## Verdict: **BLOCKED** (1 HIGH)

Rev 3 closes most of the rev 2 findings properly against the code: the gate-time ledger hash (F-03), the split route
gate and its `events.log` read (F-05), link-first recovery and `previous` handling (F-04, F-14), build identity from
`release.json` (F-06), and `--unit`, `--window-min 120`, `parseEnv`, L0 and the L2 validity limit. One HIGH blocks it.
The status-capture idiom that rev 3 prescribes for every step (`if ! afldb_rr_<step>; then rc=$?; …`) always captures
**0**, because `$?` there is the status of the negated condition. It was copied from REVIEW-rev2's own F-01 suggestion,
so the defect originates in the previous review. Every planned test still passes with it present. Separately, the
§7.2 rehearsal **still cannot pass as specified** (G-04, G-05, G-06). One of those causes (G-05) points the rehearsal
unit at live DEV's port. All findings are fixable at plan level. None needs `release.mjs` changed or an owner decision
reopened.

## Closure of the rev 2 findings

| ID | Rev 2 grade | Status | Rev 3 section | One-line reason (checked on disk) |
|---|---|---|---|---|
| F-01 | HIGH | **PARTIALLY CLOSED** | §2.3 l.101-103, §3 test row | Status-returning design is right, and errexit/ERR are inert under `if !`. But the prescribed `rc=$?` captures 0 (G-01, HIGH). The e2e harness cannot run the cases as written (G-03). |
| F-02 | MED | **PARTIALLY CLOSED** | §2.4 | Location decided and test pairing stated. The stated safety basis is false: `afldb_pf_revalidate_checkout` does not check tracked modifications (`sync-dev-remote.sh:1001-1002`). See G-02; equivalence gaps in G-11. |
| F-03 | MED | CLOSED | §2.2 item 7, §2.3 step 8.1 | `AFLDB_PF_LEDGER_SHA` (`:953`) hashes `name, checksum` `ORDER BY name COLLATE "C"` (`:463`). It is unchanged when nothing is pending or under `-SkipMigrate` (pending + SkipMigrate is a gate FAIL, `:969-970`), and any applied row changes it. Unreadable ledger = applied is fail-safe. (Rehearsal DSN problem: G-06.) |
| F-04 | MED | CLOSED | §2.3 step 8.2-8.3 | `cmdRollback` moves `current` first (`release.mjs:2057-2058`) and only warns on host state (`:295`). The 55 commands are state-dependent. Robustness refinements: G-12 (LOW). |
| F-05 | MED | **PARTIALLY CLOSED** | §2.2 items 1-2, §5 | The route split and the "followed by status-pass" read are correct, including after an automatic 54 (rollback event, then status-pass). Undefined after L1: adopt writes op `adopt` (`release.mjs:2412`), not promote/rollback (G-07). |
| F-06 | MED | CLOSED | §2.3 step 3, §3 | Identity from `release.json` in both modes. Static no-checkout-BUILD_ID assertion and docs lines listed. |
| F-07 | MED | CLOSED | §5 52 row, §6 L3, §7.2 R2, §9 | Rerun arguments (`:963-968`), fresh backup (`:726`), migrations first, 3 attempts and cold-build risk are all stated. |
| F-08 | MED | CLOSED | §6 L2 | Validity limit and post-L3 order stated. The order's step 2 is itself defective (G-14, LOW; the text came from REVIEW-rev2). |
| F-09 | MED | CLOSED | §2.3 step 6, §3, §7.2 | Service name, hooked call sites, PID guard and live watch are present. A related, new live-safety gap is in G-10. |
| F-10 | MED | **PARTIALLY CLOSED** | §7.2 | Window, timers, hooks, respawn, `cp -a` and host-state fixture are added. R2 still cannot exit 0 (G-04), R3b cannot reach 54 (G-06), and the unit inherits live DEV's PORT (G-05). |
| F-11 | LOW | CLOSED | §2.2 item 4 | `--window-min 120` at the gate against promote's default 90 (`release.mjs:1909`). |
| F-12 | LOW | CLOSED | §2.2 item 6 | `util.parseEnv` name check, matching `release.mjs:1492-1495`. |
| F-13 | LOW | CLOSED | §6 L0-L2 | All listed facts added, plus the L1 back-out. |
| F-14 | LOW | CLOSED | §2.3 steps 1, 8.2; §5 | Pre-run id captured; `previous` warning after a 54. |
| F-15 | LOW | CLOSED | §4 | 21-28 and 49 become causes of 54/55 in a building run. (The cause value is lost by G-01.) |
| F-16 | LOW | CLOSED | §3, §7.1 | `deploy-release.test.ts` re-run; it asserts lines, not the header comment (`:210-224`). Static rewrites listed. Remote-test rewrites are missing (G-03). |
| F-17 | LOW | CLOSED (real mode) | §2.3 step 7.2 | Correct with the unit. Incompatible with `--pid` in the rehearsal (G-04); not applied to the recovery status (G-12). |
| F-18 | LOW | **PARTIALLY CLOSED** | §7.2 | Pool 3, `max_connections` and the stripped `.env` are specified, but `EnvironmentFile=` overrides `--setenv`, so the pool and port settings do not take effect (G-05). |
| F-19 | LOW | CLOSED | §2.3 | `--unit "$AFLDB_PF_SERVICE"` on every unit-reading call. |
| I-1 | INFO | CLOSED | §2.4 | Decision made; gate additions stay in the payload. Trust boundary: G-02. |
| I-2 | INFO | CLOSED | D-392-5 | Manual retention rule recorded. |
| I-6 | INFO | CLOSED | §2.3 l.153-154 | Rationale recorded; matches `checkRollbackLedger` (`release.mjs:343-346`). |

## New findings

| ID | Grade | Evidence (`file:line`) | Summary |
|---|---|---|---|
| G-01 | **HIGH** | plan l.101-103, l.195-196; `sync-dev-remote.sh:251-302` | `if ! f; then rc=$?` always gives rc=0. Causes print as 0, and a `-SkipBuild` restart or readiness failure can exit 0. No planned test sees it. |
| G-02 | MED | `sync-dev-remote.sh:995-1008, 647-657, 77-80, 305-306`; plan l.77-80, 162-164 | Checkout revalidation does not cover tracked modifications. Gate items 3-4 run the **pre-move** checkout's `release.mjs`, contrary to ISSUE-339. |
| G-03 | MED | `tests/sync-dev-remote.test.sh:441-443, 476, 521-537, 631, 650-651, 689`; `release.mjs:1468, 1576, 1987-1994` | The e2e harness cannot run the planned cases (real `build`, `sleep` victim outside `releases/`). Existing e2e cases break, and the plan lists none of them. |
| G-04 | MED | `release.mjs:2089-2093, 2130, 2193-2199`; plan l.133-134, 309, 316 | With `--pid` (rehearsal), `--confirm-restart-invocation` always FAILs status, so R2 cannot exit 0. An empty InvocationID is a refusal. |
| G-05 | MED | `.env.example:44, 330-331`; `afldb.service:33, 66-88`; plan l.292-301 | `EnvironmentFile=` overrides `--setenv`. The rehearsal unit gets PORT=3100 (live DEV's port), 4 workers and pool 10. |
| G-06 | MED | `sync-dev.ps1:123`; `sync-dev-remote.sh:446-449`; `afldb.service:64`; plan l.292-293, 305-317 | The recovery ledger re-read uses the owner DSN, which the rehearsal strips. Unreadable means "applied", so R3b gives 55, not 54. |
| G-07 | MED | `release.mjs:2412`; plan l.74-76, 242-252 | After L1 the opening event is `adopt`. The "current was verified" rule is undefined, so it either blocks L3 or passes vacuously. |
| G-08 | MED | `sync-dev.ps1:428, 479, 484`; `release.mjs:2001-2008, 1679-1682`; plan §2-§4 | `-SkipRestart`/`-SkipHealth`/`-SkipBuild` semantics are undefined for the new flow. A building `-SkipRestart` run would promote and leave the window open unattended. |
| G-09 | MED | `sync-dev.ps1:480, 488-491`; `sync-dev-remote.sh:760-786`; plan §2.4, §6 | Version skew. A pre-392 `sync-dev.ps1` against routed DEV migrates, then restarts onto the old `current`, and exits 0. A post-392 payload with a pre-392 pin fails only after migrating. |
| G-10 | MED | `release.mjs:70, 81-82`; `sync-dev.ps1:481-482`; plan l.106-108, 165-166, 319-321 | `release.mjs` defaults (`--root`, `--url`, `--unit`) all name **live DEV**. The plan mandates only `--unit`, and the live watch cannot see a live link switch. The script's input contract is not enumerated. |
| G-11 | LOW | `tests/sync-dev-static.test.ps1:326`; plan l.170-173 | The "no sudo" pairing is weaker than the old invariant: absolute-path `sudo`, the untested recovery restart, and a default method. |
| G-12 | LOW | `sync-dev.ps1:441-442`; `afldb.service:15-16, 91-92`; plan l.140-145 | Recovery restarts even when the process never left PRE, exits 24 during systemd's own auto-restart, and omits the confirm flag. Each gives an avoidable 55. |
| G-13 | LOW | `release.mjs:2001-2006`; plan l.123-124, 200 | A promote that fails after its renames (e.g. ENOSPC on the `events.log` append) is reported as 53 "nothing switched". |
| G-14 | LOW | `sync-dev.ps1:428-496, 763-765`; plan l.254-261 | Post-L3 back-out step 2 runs the pre-392 restart and readiness against the routed service: 22/49, or a misleading pass. |
| I-A | INFO | `release.mjs:2013-2020, 2226-2232`; plan l.131-135 | A failed release that passed step 7.2 has a status-pass, so `everPassed` treats it as known-good. |
| I-B | INFO | `issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-pr41-fixes.md:105` | "Payload smaller than today" is unproven; headroom now 3,532. The test enforces the limit either way. |
| I-C | INFO | `release.mjs:2466-2468`; `sync-dev.ps1:557` | Dropped session: write a line to stdout immediately before promote, so a dead session ends bash before the link moves. |
| I-D | INFO | `sync-dev-remote.sh:378, 446-449` | `afldb_pf_psql` reads `.env` from the cwd, so the script must never `cd` before the recovery ledger re-read. |

## Details

### G-01 HIGH: the prescribed capture idiom loses every failure code

**Evidence.** Plan §2.3 (l.101-103): "Each is called as `if ! afldb_rr_<step>; then rc=$?; …; fi`". In bash, `$?` in a
`then` branch is the status of the condition, here the pipeline `! afldb_rr_<step>`, which is **0** whenever the step
failed. The step's own code (23/24/25 restart, 21/22/26/27/28 readiness at `sync-dev-remote.sh:261-291`, 49, the
status failure) is therefore never seen. Plan §4 (l.195-196) requires these codes to be "printed as the *cause* of 54 or
55", and "in a `-SkipBuild` run nothing changes", meaning they stay the exit code. The restart now lives in the script
for every run (§3 removes `sync-dev.ps1:428-472`).

**Failure scenario.** A `-SkipBuild` restart-only run. The respawn's MainPID never changes, so `afldb_rr_restart`
returns 25. `afldb_rr_deploy` runs `if ! afldb_rr_restart; then rc=$?; return "$rc"; fi`, which is `return 0`. The ERR
trap (`sync-dev.ps1:290`) never fires, `afldb_pf_verify_preserved` passes, and the run **exits 0 with the service
down**. In building runs, recovery hard-codes 54/55, so every §3 test (which asserts only 54/55) still passes, while
every printed cause reads 0.

**Second-order rule the plan must state.** Errexit and the ERR trap are inert for the *entire call tree* of a function
called from `if`/`||`. Any command in `sync-dev-release.sh` (or in a helper it calls) that today relies on errexit is
silently ignored there. Example: the moved respawn's bare `kill "$AFLDB_OLD_PID"` (`sync-dev.ps1:443`).

**Plan fix.**
1. Replace the idiom in §2.3: `rc=0; afldb_rr_<step> || rc=$?` (or `if afldb_rr_<step>; then :; else rc=$?; fi`).
2. Add a rule: every command in the `afldb_rr_*` call tree is explicitly checked (`|| return N`). There is no `exit`
   anywhere in `sync-dev-release.sh`. No `local x="$(…)"` masking.
3. Static assertions on `sync-dev-release.sh`: no `if ! …; then rc=$?`, and no `exit`.
4. Tests:
   - Every 54/55 case also asserts the printed cause, e.g. `cause 27`.
   - Add `-SkipBuild` e2e cases where the respawn fails (exit **25**) and where readiness times out (exit **27**).

**Acceptance:** `bash tests/sync-dev-remote.test.sh` shows those cases passing. Proof that the cases bite: temporarily
reintroduce the `if !`/`rc=$?` form in a scratch copy, and the `-SkipBuild` cases must fail.

### G-02 MED: the trusted-code boundary is weaker than the plan states, before and after the move

**After the move.** §2.4 (l.162-164) claims that `afldb_pf_revalidate_checkout` "guarantees the reviewed revision with
no tracked modification". It compares only branch, HEAD and the `main=`/`stashes=` part of the state digest
(`sync-dev-remote.sh:1001-1002`; the digest itself, `:647-657`, has no tracked-file component). Tracked modifications
are checked once, at the gate, by `afldb_classify_worktree` (`:822`), which `-AllowDirtyServer` bypasses (`:77-80`).
`git merge --ff-only` carries a tracked edit to any file the fast-forward does not touch.

Scenario: a debugging edit to `deploy/sync-dev-release.sh` on the host, plus an `-AllowDirtyServer` run. The edited
script is sourced and runs promote, `--attended` and rollback. Untracked shadowing is **not** a path: a tracked path
cannot be untracked after the move; an untracked file at that path before the move makes the fast-forward refuse (36)
and is a gate blocker; and the allowlist (`:4-17`) cannot match `deploy/…`.

**Before the move.** Gate items 3 and 4 (`release.mjs verify <current>`, `release.mjs host-gate`, l.77-80) can only run
`deploy/release.mjs` from the server checkout at its **pre-move** HEAD. That contradicts the ISSUE-339 principle the
plan cites (`:305-306`: "from the reviewed workstation payload (never the server checkout's own copy)"). Today the gate
executes no checkout code. These calls also run in **assess**, and with a dirty tree, because the gate collects all
blockers rather than stopping at the first.

**Plan fix.** Run committed tooling from commit objects, never from the working tree:
- Gate items 3-4 run `release.mjs` from `git archive "$AFLDB_PF_TARGET_REV" deploy/release.mjs
  tools/build/env-in-standalone.mjs` (release.mjs imports the latter), extracted into a private `mktemp -d`.
- The payload sources `sync-dev-release.sh` the same way, via `git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh"`
  into a private temp file. Alternatively, after revalidation, refuse unless
  `git diff --quiet HEAD -- deploy/ tools/build/` passes.
- Correct the §2.4 sentence.

**Acceptance:** an e2e case with a tracked edit to `deploy/sync-dev-release.sh` and `AFLDB_PF_ALLOW_DIRTY=1` must not
execute the edit (the edit writes a marker file, and the case asserts the marker is absent).

### G-03 MED: the planned e2e cases cannot run in the existing harness, and the existing cases break

The harness seed copies the **real** `release.mjs` (`tests/sync-dev-remote.test.sh:441-443`). The "service" is a
`sleep 600` victim (`:476`), and the `systemctl` stub always reports `active` (`:521-537`). Against that:
- `release.mjs build` cannot complete in the harness. `resolveNode` needs `deploy/afldb.service` at the revision
  (`release.mjs:1468`, which the seed lacks), and the smoke boots the candidate's server (`:1576-1587`).
- `promote` refuses a service whose cwd is not `releases/<current>` (`:1987-1994`), and the plan's PID guard refuses
  the victim.
- The seed has no `deploy/sync-dev-release.sh`.
- Existing cases change meaning: `npm run build` assertions (`:650-651`), `e2e_untouched`'s `.next/standalone` BUILD_ID
  (`:631`), and `PREP recoverable application artifact` (`:689`). Every case expected to get past the gate (44, 48, 50,
  the ISSUE-346 cases) would now stop at the route-state FAIL (40).

The plan's §3 row describes the cases but not the fixture. That gap invites the variable-injected fakes F-01 warned
against.

**Plan fix.** Specify the fixture in §3:
1. A release root populated by real `release.mjs adopt` from a fake standalone. Add `deploy/afldb.service` and
   `deploy/sync-dev-release.sh` to the seed.
2. Start the victim with its cwd set to `releases/<id>`.
3. Keep real `release.mjs` for `verify`/`promote`/`rollback`/`status`. Replace only `build`, with a seed-side wrapper
   that publishes a fake build through real `adopt` and prints `release: RELEASE READY <id>`.
4. Add stateful `systemctl` stubs (MainPID, ActiveState and InvocationID sequences), and `curl`, `journalctl` and
   `sudo` stubs.
5. List every existing e2e case to rewrite, as was done for the static test.

### G-04 MED: R2 cannot exit 0, because `--confirm-restart-invocation` cannot pass with `--pid`

With `--pid` and no `--host-state`, `cmdStatus` never reads the unit (`release.mjs:2197`), so `serviceNow` is null.
`auditActivation` then records the problem "InvocationID cannot be read" (`:2089-2093`), and `status --expect` FAILs.
Passing `AFLDB_RR_HOST_STATE` to `status` instead makes `serviceNow` the fixture's static unit (`:2193-2196`), whose
InvocationID cannot equal the real one. Either way, R2 step 7.2 fails, the script rolls back, and R2 gives 54, not the
required 0 (l.355-366). Also, if the InvocationID read returns empty, `--confirm-restart-invocation ''` is a
`Refusal` (`:2130`), which turns every run into 54.

**Plan fix.**
- In PID mode, omit `--confirm-restart-invocation`. The activation audit is skipped with `--pid` anyway, so F-17's
  apt-coincidence problem cannot arise.
- Never pass `--host-state` to `status`.
- An empty InvocationID after a restart is a restart failure (25).
- Re-read MainPID before every `--pid` call.

### G-05 MED: the rehearsal unit inherits live DEV's PORT, worker count and pool

Under systemd's documented precedence (systemd.exec(5)), settings read from `EnvironmentFile=` override `Environment=`,
and `systemd-run --setenv` sets `Environment=`. This is external behaviour I cannot confirm from the repository; R0
should confirm it. `.env.example` defines `PORT=3100`, `AFLDB_WORKERS=4` and `AFLDB_POOL_MAX=10`
(`:44, 330-331`). The unit sets no PORT (`afldb.service:66-67`), so DEV's 3100 comes from `.env`. The plan strips only
the `UnsetEnvironment=` names (l.292-293).

**Failure scenarios.**
- The rehearsal unit binds 127.0.0.1:3100, gets EADDRINUSE and crash-loops, so R0 fails. If live DEV is momentarily
  down (a crash restart), the rehearsal unit **takes live DEV's port**, Caddy serves the rehearsal build, and live DEV's
  next start fails.
- Even when it binds, the unit runs 4 workers with pool 10, which defeats F-18's bound.

**Plan fix.**
- Also strip every name the rehearsal sets with `--setenv` from the `.env` copy: PORT, HOSTNAME, AFLDB_WORKERS,
  AFLDB_POOL_MAX, AFLDB_TRACE_REQUESTS and NODE_ENV.
- R0 asserts from `/proc/<MainPID>/environ` that PORT=3195, AFLDB_WORKERS=2 and AFLDB_POOL_MAX=3, and that the :3100
  listener is still live DEV's MainPID.
- The supervisor-loop fallback gets the same treatment.

If R0 shows the opposite precedence, the strip is still harmless.

### G-06 MED: R3b reaches 55, not 54, because the stripped `.env` cannot read the ledger

The recovery re-read (§2.3 step 8.1) uses `afldb_pf_read_ledger`. That reads `$AFLDB_PF_DSN_NAME` from `.env` in the
cwd (`sync-dev-remote.sh:446-449, 462-464`). The default is `AFLDB_OWNER_DATABASE_URL` (`sync-dev.ps1:123`), which the
unit's `UnsetEnvironment=` lists (`afldb.service:64`), so the rehearsal strips it. `AFLDB_PF_DSN_NAME` is also absent
from §7.2's input list (l.305-317). Result: an unreadable ledger counts as "applied", so R3b ends 55 (or fails under
`set -u`).

**Plan fix.**
- §7.2 names `AFLDB_PF_DSN_NAME` and `AFLDB_PF_EXPECTED_DATABASE`.
- R0 proves that `afldb_pf_read_ledger`, from the rehearsal's cwd with that name, returns the same hash it records as
  `AFLDB_RR_LEDGER_SHA_AT_GATE`.
- If no role left in the stripped `.env` can read `afldb_meta.schema_migrations`, R3b's expected result becomes 55,
  and 54 is shown only by the e2e test.

### G-07 MED: "current was verified" is undefined for the adopted release

L1's `adopt` writes `{"op":"adopt", …, "setCurrent":true}` (`release.mjs:2412`). No promote or rollback names the
adopted id, so at L3 (and at the L3 migration-only run) there is no "last promote or rollback event that names
`current`" (plan l.74-76). An implementation that requires one blocks L3 with "never verified", even though L2's
`status --expect` wrote a status-pass. An implementation that skips the check passes vacuously.

**Plan fix.**
- The opening events are `promote`, `rollback`, and `adopt` with `setCurrent:true`. Match `"op":"rollback"` exactly,
  never `rollback-start`.
- No opening event: FAIL.
- Test cases: adopt plus status-pass gives PASS; adopt alone gives FAIL.

### G-08 MED: the switch matrix is undefined for the new flow

No workstation validation ties `-SkipRestart`, `-SkipHealth` and `-SkipBuild` together (`sync-dev.ps1:428, 479, 484`).
The plan defines only the ISSUE-346 pair.

**Failure scenario.** A building run with `-SkipRestart` promotes, and nothing restarts. That leaves exactly the open,
unattended activation window D-392-2 accepts only as a residual (`release.mjs:2001-2008, 1679-1682`). Also undefined:
- `-SkipHealth` in a building run: are the post-switch checks skippable?
- `-SkipBuild` with a restart: recovery must not run, and the codes stay 21-28 (see G-01).
- Gate items 3-4 on a migration-only run, where an apt-window 40 blocks a run that never restarts.

**Plan fix.** State the matrix:
- Refuse `-SkipRestart` without `-SkipBuild`, or define it as build plus `verify` with no promote.
- Refuse `-SkipHealth` in building runs.
- `-SkipBuild` with a restart: restart, readiness, `status --expect <current>`, and no recovery.
- Host gate and `verify <current>` only for runs that build or restart.
- Add static tests for each.

### G-09 MED: payload/script version skew in both directions

**Old tool, new host.** After L2, a pre-392 `sync-dev.ps1` (any stale worktree):
1. Its gate passes with the old `-ArtifactArchive`, which still matches the untouched checkout bundle
   (`sync-dev-remote.sh:776-780`).
2. It migrates and builds in place.
3. It SIGTERMs MainPID, so systemd restarts onto `current`: the **old** release.
4. Readiness without `-Issue107Gate` checks health only (`sync-dev.ps1:480`), and the design check runs only with
   `-SiteDesignPlayer` (`:488-491`).

Exit 0, with old code against the new schema.

**New tool, old pin.** A pin without `sync-dev-release.sh` fails at `source`, but only after the checkout moved and
migrations ran.

**Plan fix.**
- At L2, add a host tripwire that the pre-392 gate rejects. Example: an untracked marker in the checkout, which the old
  classifier blocks as unknown (`:19-84`), added to the new allowlist (`:4-17`). Document removing it in the back-out.
- In the gate, for building runs: `git cat-file -e "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh"` must succeed,
  else FAIL.
- After sourcing, check an interface version (e.g. `AFLDB_RR_INTERFACE=1`).

### G-10 MED: `release.mjs` defaults name live DEV, and the live watch cannot see a link switch

`DEFAULT_ROOT` is `/home/arm/afldb-releases`, `url` is `127.0.0.1:3100` and `unit` is `afldb` (`release.mjs:70,
81-82`). The plan mandates `--unit` everywhere but never `--root` or `--url`. In the rehearsal after L1 (for example, a
future re-run), one call without `--root` promotes on **live DEV's root**. MainPID, BUILD_ID and health (the watch,
l.319-321) do not change until a restart, so a live activation window opens undetected. The health URL, readiness
timeout and interval, the ISSUE-107 flag and the status URL are baked into payload text today
(`sync-dev.ps1:481-482`), but §2.4 lists none of them as script inputs.

**Plan fix.**
- One wrapper `afldb_rr_release` always passes `--root "$AFLDB_RR_ROOT" --unit "$AFLDB_PF_SERVICE" --url "$AFLDB_RR_URL"`,
  and refuses if any of them is unset.
- A static assertion that `release.mjs` is invoked only inside the wrapper.
- §2.4 enumerates the script's complete input contract.
- The live watch also records live `current`/`previous` and the `events.log` size.

### LOW

- **G-11.** The pairing replacing `sync-dev-static.test.ps1:326` covers only the exercised path.
  - Put the failing `sudo` stub on PATH in **every** respawn e2e case, including the 54/55 ones, so the recovery restart
    is covered.
  - Statically assert that `sync-dev-release.sh` contains `sudo` exactly once, as `sudo -n systemctl restart`, inside a
    branch guarded by `[[ "$AFLDB_RR_RESTART_METHOD" == auto ]]`, with no absolute `/usr/bin/sudo`.
  - The script refuses an empty or unknown method instead of defaulting.
- **G-12.** Recovery (l.140-145) should:
  - skip the restart when MainPID's cwd is already PRE (a 23, or an `after-switch` fault);
  - wait, bounded, for systemd's own restart when MainPID=0 and ActiveState is `activating`/`auto-restart`
    (`RestartSec=5`, `afldb.service:91-92`), instead of exiting 24 (`sync-dev.ps1:442`);
  - pass the recovery restart's InvocationID to its `status --expect` (F-17 parity).

  Each currently turns a recoverable state into 55. Note: a crash-looping release usually reaches `StartLimitBurst=5` in
  120 s (`:15-16`) before readiness times out, so 55 with owner sudo is the expected outcome there. §5 should say so.
- **G-13.** Promote switches the links and then appends the event (`release.mjs:2001-2005`). An append failure
  (ENOSPC on an 86% disk) exits non-zero with `current` moved, and the script would report 53 "nothing switched". On
  any promote failure, re-read `current`: if it is not PRE, enter recovery.
- **G-14.** In the post-L3 back-out, step 2 (l.257) runs the full pre-392 flow while the drop-in is installed. Its
  restart lands on `current`, and readiness/49 compare the new in-place BUILD_ID with the release's: 22/49, or a
  misleading pass. It also needs an `-ArtifactArchive` of the stale bundle (41 otherwise, `sync-dev-remote.sh:763-765`).
  Specify `-SkipRestart -SkipHealth` (build only) for step 2, keep step 4 as the identity proof, and remove G-09's
  tripwire first. This order came from REVIEW-rev2's F-08 suggestion.

### INFO

- **I-A.** The step 7.2 status-pass is written before site-design-check, so after a 54 caused by 49, `everPassed(id)` is
  true for the failed release (`release.mjs:2013-2020, 2226-2232`). The 54 output should say so.
- **I-B.** The current worst-case payload is 20,468 characters, with headroom 3,532. The gate additions may exceed the
  text removed; the ≥300 assertion decides.
- **I-C.** With no pty (`sync-dev.ps1:557`) and `release.mjs` ignoring EPIPE (`:2466-2468`), a session lost during the
  build is caught when bash's next write gets SIGPIPE. Make that write happen immediately before promote, so a dead
  session ends the run before the link moves. With a `node … | tee` capture under `pipefail`, the dead `tee` already
  turns the build into 52.
- **I-D.** `afldb_pf_env_value` reads `.env` relative to the cwd (`sync-dev-remote.sh:378, 448`). If the script changes
  directory, the recovery's ledger read silently becomes "unreadable" (55).

## Answers to the brief's specific questions

- **F-01 bash semantics.** Errexit and the ERR trap are suppressed inside `if !` and the whole call tree beneath it, as
  the plan relies on. The defects are the `$?` capture (G-01) and the unstated explicit-check rule. The planned tests do
  not yet exercise real failures through the payload (G-03).
- **F-02/I-1.** Sourcing at the pin is acceptable only from the commit object. Revalidation does not guarantee an
  unmodified file, and gate items 3-4 break the ISSUE-339 boundary (G-02). Untracked shadowing and the allowlist are not
  paths. The sudo pairing is close to equivalent with G-11's additions.
- **F-03.** Correct, including the nothing-pending, `-SkipMigrate` and ordering cases.
- **F-04/F-14.** Ordering and resulting links are correct: after a 54, `current`=PRE and `previous`=failed.
- **F-05.** Correct against `events.log`, including the automatic-54 sequence, except for the adopt case (G-07).
- **F-09/F-10.** Not yet live-safe: G-05 (port), G-10 (`--root`). Not passable: G-04, G-05, G-06.
- **`--pid` vs `--unit`.** Real mode: every read is system-scope with `--unit`, correct. Rehearsal: `--pid` skips unit
  reads in `collectHostState` (`:1745`) and in status (`:2159, 2197`), which is compatible with everything except the
  confirm flag (G-04).

## Smallest acceptance for rev 4 (proposed; run by the user)

- Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`.
- DEV host, fresh workspace: `bash tests/sync-dev-remote.test.sh`. It must show:
  - the G-01 `-SkipBuild` cases (25, 27) and the printed causes;
  - the G-02 dirty-tree case;
  - the G-07 adopt cases;
  - the F-01, F-03, F-04, F-05, F-09 and F-12 cases already named.
- `npx vitest run tests/deploy-release.test.ts`.
- §7.2 R0, with the G-05 environ assertions and the G-06 ledger-hash proof, before R1.

Files written by this review: this file only.
