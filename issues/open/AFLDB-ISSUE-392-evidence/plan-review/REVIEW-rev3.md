# AFLDB-ISSUE-392 plan review (rev 3)

- **Date:** 10 Dec 2026
- **Reviewer:** `afldb-reviewer` (plan re-review). Read-only: Read/Grep/Glob only. No command of any kind was run, and no agent was spawned.
- **Model:** the session started as Fable 5.2 (`claude-fable-5-2`). A system notice during the run identified the model as Opus 5.5 (`claude-opus-5-5`). Both are recorded because the owner asked for this.
- **Reviewed file:** `issues/open/AFLDB-ISSUE-392.md`, **rev 3**. It is uncommitted in `D:\dev\afldb-i379`, on base `main` = `origin/main` `804da834`.
- **Previous review:** `plan-review/REVIEW-rev2.md`, verdict BLOCKED.
- **Checked against the files on disk:**
  - `deploy/release.mjs`: `collectHostState`, `serviceRelease`, `cmdPromote`/`promoteUnderLinksLock`, `everPassed`, `cmdRollback`, `auditActivation`, `cmdStatus`, `cmdBuild`, `cmdAdopt`, `parseArgs`, `main`.
  - `deploy/sync-dev.ps1`: `:89-335`, `:356-579`.
  - `deploy/sync-dev-remote.sh`: `:1-130`, `:134-384`, `:440-519`, `:620-1062`.
  - `deploy/afldb.service`, `deploy/afldb.service.d/release-route.conf`, `deploy/server-cluster.mjs` (`:130-147`, `:180-210`).
  - `tests/sync-dev-static.test.ps1`: `:1-379`.
  - `tests/sync-dev-remote.test.sh`: the e2e harness `:419-700` and the test registry.
  - `tests/deploy-release.test.ts`: the drop-in assertions.

## Verdict: **PASS-WITH-MED**

No CRIT or HIGH finding is open. Rev 3 closes the rev 2 HIGH (F-01) in design:
- the post-switch steps now return a status;
- recovery is entered on real failures;
- the end-to-end cases are named.

The rest of the rev 2 findings are closed or reduced. Six new MED findings remain (G-01 to G-06). Each one has a small plan-level fix and an acceptance check. Implementation can start once the orchestrator has folded G-01 to G-06 into the plan as rev 4. That rev 4 needs no further reviewer pass unless it changes the design beyond these fixes. Two of the MEDs need particular care:
- **G-01.** The capture idiom rev 3 prescribes (taken from my own rev 2 fix) records the wrong status, and bash's `set -u` is not suppressed the way the plan assumes.
- **G-05.** As specified, the rehearsal still cannot pass R2 or R3b.

## Closure of the rev 2 findings

| ID | Rev 2 grade | Status | Reason (rev 3 section; evidence on disk) |
|---|---|---|---|
| F-01 | HIGH | **PARTIALLY CLOSED** (residual MED, G-01 and G-02) | §2.3 makes every step status-returning and §3 names real stubbed failures through the payload harness. Three gaps remain. The prescribed `if ! f; then rc=$?` records 0, not `f`'s status. `set -u` still exits inside `if !`. The harness model of `release.mjs` is not specified. |
| F-02 | MED | **PARTIALLY CLOSED** (G-03) | The location is decided (§2.4), and the sudo test change is an acceptable behavioural equivalent. But the stated guarantee is false: `afldb_pf_revalidate_checkout` checks only branch, HEAD, `main` and stashes (`sync-dev-remote.sh:997-1002`, `:647-656`), not tracked modifications. Also, the workstation helpers and the pinned script can come from different revisions. |
| F-03 | MED | **CLOSED** | The gate ledger hash is the right signal. `AFLDB_PF_LEDGER_SHA` is assigned only at `:953`, and reset only at the gate's start (`:792`). The ledger read is ordered (`:463`, `ORDER BY name COLLATE "C"`). A run with nothing pending, or a `-SkipMigrate` run, gives an equal hash, so an automatic rollback is correctly allowed. An unreadable ledger counts as applied, giving 55. The 55 test runs the real parity step. (The rehearsal input gap is G-05c.) |
| F-04 | MED | **CLOSED** | §2.3 8.2 moves the link first. `cmdRollback` moves `current` before `previous` (`release.mjs:2057-2058`), and its host gate never refuses (`:288-295`). The 55 commands in §2.3 8.3 depend on the state read at that moment, and a failed-unit test is planned. |
| F-05 | MED | **CLOSED** (residual LOW, G-07) | The route-state check is split, the current-verified check is added (it must check order, not `everPassed`'s order-free substring match, `:2013-2020`), and there is a §5 row and a D-392-2 residual. After an automatic 54, the next gate passes correctly: `rollback` id0, then `status-pass` id0 (`:2059`, `:2227`). |
| F-06 | MED | **CLOSED** | The identity comes from `release.json`, a static assertion forbids reading the checkout's `BUILD_ID`, and the docs lines are listed. |
| F-07 | MED | **CLOSED** | §5 covers the 52 row and the rerun rules, the migrations-first advice, R2 with up to 3 attempts, and §9. |
| F-08 | MED | **CLOSED** (residual LOW, G-09) | §6 L2 gives the validity limit and the post-L3 order. |
| F-09 | MED | **CLOSED** | The service name, the hooked call sites, the PID guard and the live watch are all specified. With `--pid`, `release.mjs` reads no system unit (`:1657`, `:1745`, `:2159`, `:2197`). |
| F-10 | MED | **PARTIALLY CLOSED** (G-05) | The preconditions are listed, but R2 and R3b still cannot pass as specified: confirm-invocation in PID mode, URL plumbing, and the ledger re-read with the stripped `.env`. |
| F-11 | LOW | **CLOSED** | `--window-min 120`, against promote's default of 90 (`:1909`). |
| F-12 | LOW | **CLOSED** | `parseEnv` semantics, as `release.mjs:1492` uses them. Note in G-10(f). |
| F-13 | LOW | **CLOSED** | The L0 facts are added. G-04 adds one more. |
| F-14 | LOW | **CLOSED** | The pre-run id is captured, and the plan warns about `previous` (`release.mjs:2058`). |
| F-15 | LOW | **CLOSED** | §4 is rewritten. Two unassigned codes are noted in G-10(g). |
| F-16 | LOW | **PARTIALLY CLOSED** | The rewrite list misses several assertions that will fail. In `tests/sync-dev-static.test.ps1`: `:228-236` (sudo and kill exactly once, the readiness bounds `120 2`/`90 3`), `:356-361` and `:368` (the `built BUILD_ID:` and `serving BUILD_ID (not rebuilt)` strings), and the helper-equivalence proof `:286-288` (it allows only `AFLDB_PF_*` top-level assignments). In `tests/sync-dev-remote.test.sh`, the e2e cases that assume the in-place build: `:646-659`, the 346 full-deploy case (`:1140`), and the 388 build, 49 and 51 cases (`:1149-1155`). |
| F-17 | LOW | **PARTIALLY CLOSED** (G-05a, G-08) | The forward path is closed in unit mode. In PID mode the flag can only FAIL. The recovery `status --expect <pre id>` has no confirmation. |
| F-18 | LOW | **CLOSED** (interaction in G-05c) | Pool 3, the `max_connections` check and the stripped `.env` copy. |
| F-19 | LOW | **CLOSED** | `--unit "$AFLDB_PF_SERVICE"` on every call that reads the unit. |
| I-1 | INFO | **CLOSED** | Decided in §2.4. Its consequences are G-03. |
| I-2 | INFO | **CLOSED** | The retention rule is in §8 D-392-5. |
| I-6 | INFO | **CLOSED** | The rationale is in §2.3. |

## New findings

| ID | Grade | Evidence (`file:line`) | Summary |
|---|---|---|---|
| G-01 | **MED** | plan §2.3 lines 101-103; `deploy/sync-dev.ps1:289-290` | Bash semantics of the prescribed pattern: `if ! f; then rc=$?` records 0; errexit and ERR are off for `f`'s whole extent; `set -u` is NOT suppressed; `afldb_rr_deploy`'s own body is under errexit. |
| G-02 | **MED** | `tests/sync-dev-remote.test.sh:441-443, 521-542`; `release.mjs:1691-1692, 2090-2092, 2464` | The e2e harness's model of `release.mjs` is unspecified. The existing stubs cannot drive the real `status`, `promote` or `rollback`, so a wholesale stub would let the 54 tests pass against a fiction. |
| G-03 | **MED** | `sync-dev-remote.sh:77-79, 121, 647-656, 995-1008`; `sync-dev.ps1:273-291` | Sourcing from the worktree is not guaranteed to run reviewed content, and nothing checks that the workstation payload matches the pinned script. A mismatch can kill the run after promote. |
| G-04 | **MED** | plan §2.3 7.1; `server-cluster.mjs:130-147, 206`; `sync-dev-remote.sh:155-159`; `sync-dev.ps1:20-23, 480` | Readiness now always expects the BUILD_ID, but the `x-afldb-build` header exists only with `AFLDB_TRACE_REQUESTS=on`. Without it, every building deploy ends 21, then 55. |
| G-05 | **MED** | `release.mjs:81, 2090-2096, 2193-2199, 2443`; `sync-dev-remote.sh:446-450`; `afldb.service:64`; plan §7.2 | As specified, the rehearsal still cannot pass R2 or R3b: confirm-invocation in PID mode, the status and health URLs defaulting to live DEV's 3100, and the ledger re-read against the stripped `.env`. |
| G-06 | **MED** | `sync-dev.ps1:196, 428-496`; plan §3 `sync-dev.ps1` row, §2.4 | The switch matrix and the payload steps left behind are unspecified. `-SkipRestart` with a build reopens the unattended window. Readiness and design-check lines left in the payload bypass recovery. `-SkipBuild` plus restart would roll back to `current`. |
| G-07 | LOW | `release.mjs:2056, 2411-2412`; plan §2.2 items 1-2 | The route-state check has no "no MainPID" outcome, so it gives a misleading L1-L2 message after a 55. The current-verified check must define the `adopt` case and ignore `rollback-start`. |
| G-08 | LOW | `release.mjs:2106-2113`; plan §2.3 8.2 | The recovery `status --expect <pre id>` passes no `--confirm-restart-invocation`, so an apt coincidence turns a good 54 into a 55. |
| G-09 | LOW | `sync-dev.ps1:480, 491`; `sync-dev-remote.sh:760-786`; plan §6 L2 | Post-L3 back-out step 2 (the pre-392 in-place deploy) restarts onto the route and fails 22 or 49. Its gate also needs an `-ArtifactArchive`. |
| G-10 | LOW | various (below) | Implementation traps the plan should state: `unit_node` is local; a realpath'd release root; an empty `--accept-site-design`; `readonly` inside the gate; `-ReleaseRoot` validation; a `parseEnv` error; two unassigned exit codes. |
| G-11 | INFO | plan §2.2 item 4; §6 | The 30-minute host-gate allowance may be shorter than a cold build (the outcome is a safe 53). The merged `sync-dev.ps1` blocks every DEV deploy until L1. Payload headroom is unknown until the static test runs. |

## Details

### G-01 MED: the status-returning pattern has four bash traps, and the planned checks see only some of them

**Evidence.** The payload runs under `set -Eeuo pipefail` with an ERR trap that ends in `exit $code` (`sync-dev.ps1:289-290`). Plan §2.3 prescribes `if ! afldb_rr_<step>; then rc=$?; …; fi`. This is the pattern my rev 2 F-01 fix proposed.

1. **`rc=$?` records 0.** In the `then` branch, `$?` is the status of the negated condition, which is 0. The step's own status (21-28, 49, 53, …) is lost. If any branch does `return "$rc"`, for example after a promote refusal, `afldb_rr_deploy` returns 0 and the run exits 0 with nothing promoted. Every cause printed for a 54 or 55 reads "0".
2. **errexit and the ERR trap are off for the whole dynamic extent of a function called in a condition.** Any fallible command in `sync-dev-release.sh` that relies on `set -e` stops being a check. Examples are a bare `node deploy/release.mjs status --expect …`, a `test -n …`, or a `local x="$(cmd)"`. The step then "passes".
3. **`set -u` is not suppressed.** An unbound expansion makes a non-interactive bash exit at once, inside `if !` too. The payload unsets every test-only hook (§2.2, §3). A bare `$AFLDB_RR_HOST_STATE` or `$AFLDB_RR_FAULT` after promote therefore kills a production run with exit 1: no post-switch checks, no recovery, and the release unverified. The e2e cases will normally **set** these hooks, `AFLDB_RR_HOST_STATE` especially, so they would not see it.
4. **`afldb_rr_deploy` itself is presumably called as a plain payload command,** so errexit is active in its own body. Any unguarded command between promote and the guarded post-switch call fires the ERR trap, and the run exits without recovery.

**Failure scenario.** The status step passes `${AFLDB_RR_HOST_STATE:+…}` correctly, but the recovery's rollback call is written `--host-state $AFLDB_RR_HOST_STATE` inside an `if [[ -n … ]]` built wrongly, or reads the bare variable. Every e2e case sets the hook, so they pass. On DEV the first real post-switch failure exits 1 from inside recovery: `current` is the failed release, and no 54/55 text is printed.

**Plan fix (add to §2.3 and §3).**
- Idiom: `rc=0; afldb_rr_step || rc=$?`, or `if afldb_rr_step; then :; else rc=$?; …; fi`. Never `if !` followed by `$?`.
- Rule: no command in `sync-dev-release.sh` relies on errexit. Every fallible command carries an explicit `|| return <code>`. `afldb_rr_deploy` calls each step only in a guarded form, and runs no unguarded command after promote.
- Rule: every hook reference is `${NAME:-…}` or `${NAME:+…}`.
- Static assertions:
  - every `AFLDB_RR_(SYSTEMCTL|JOURNALCTL|HOST_STATE|FAULT|SMOKE_PORT|PID_MODE)` reference in `deploy/sync-dev-release.sh` is a `${NAME:-` or `${NAME:+` form;
  - no `exit` appears in the file;
  - no `if !` is followed by `$?`.
- e2e: one success case and one 54 case run with the payload's own unset line **unmodified** (no hook set; the stubs reached only through `PATH`). Every 54 and 55 case asserts the **printed cause code**, not only the exit code.

**Acceptance.** `bash tests/sync-dev-remote.test.sh` on the DEV host shows the all-hooks-unset success and 54 cases, and the cause-code assertions, passing.

### G-02 MED: the e2e harness's model of `release.mjs` is unspecified

**Evidence.**
- The harness seed commits only `deploy/release.mjs` and `tools/build/env-in-standalone.mjs` (`tests/sync-dev-remote.test.sh:441-443`). The new script must also be committed at the pin, because it is sourced from the checkout.
- The `systemctl` stub answers only single-property forms (`:521-536`). `release.mjs`'s `systemctlUnit` (`release.mjs:1691-1692`) asks for five properties at once, gets back a bare PID line, and reads no InvocationID. So the real `status --confirm-restart-invocation` FAILs (`:2090-2092`).
- The `curl` stub emits no `x-afldb-build` (`:538-542`).
- `release.mjs` refuses every non-Linux run except the two site-design commands (`:2464`).
- A real `build` needs `npm ci` and `next build` in a fresh workspace (`:1522-1533`).

**Failure scenario.** The implementer replaces `release.mjs` wholesale with a shim that prints `PROMOTED`, `STATUS FAIL` and so on. Every F-01, F-03 and F-04 case passes, but nothing proves three things:
- that the real tool accepts `rollback --to <pre id> --unit …`;
- that the link actually moved;
- that `status` passes in the mode the script uses. The G-05a defect is exactly the kind a shim hides.

**Plan fix (§3 test row).**
- The seed commits `deploy/sync-dev-release.sh`.
- `verify`, `promote`, `rollback`, `status` and `host-gate` run the **real** `release.mjs` against a temporary `AFLDB_RR_ROOT`. That root is populated by the real `adopt` of a fake standalone tree (`server.js`, `.next/BUILD_ID`).
- `--host-state` is a fixture whose `units[<svc>].invocationId` equals the InvocationID the `systemctl` stub reports.
- The `systemctl` stub answers the multi-property `show`.
- Only `build` is modelled: either a stub `npm run build` that writes a minimal standalone tree, with a stub `server.js` that serves health, `_buildManifest.js` and CSS for the smoke; or a build-only shim. R1 and R2 remain the real-build proof.
- Each 54 case asserts that `readlink $ROOT/current` equals the pre id, and that `events.log` holds a `rollback` with that id.

**Acceptance.** The §7.1 step 2 output shows those cases passing, run on the DEV host.

### G-03 MED: sourcing the pinned script — the claimed guarantee, and workstation/pin skew

**Evidence.**
- §2.4 says `afldb_pf_revalidate_checkout` "guarantees the reviewed revision with no tracked modification". On disk, it compares the branch, HEAD, and `${state%% untracked=*}` (`sync-dev-remote.sh:1001-1002`). That is `main` and stashes only (`:647-656`); it does not cover the working tree.
- Tracked modifications are refused only by the gate's classifier (`:822-828`). `-AllowDirtyServer` bypasses it (`:77-79`). `git merge --ff-only` (`:121`) keeps local edits that do not conflict.
- The payload ships the **workstation's** `sync-dev-remote.sh` (`sync-dev.ps1:273-291`), while the script comes from the **pin**. Nothing checks that the two agree.
- §2.2 also says "all in the payload". But items 3 and 4 run the pre-move checkout's `deploy/release.mjs` during the gate, which the ISSUE-339 header (`:304-306`) said the gate never does.

**Failure scenarios.**
- (a) A `-AllowDirtyServer` run with a stale local edit to `deploy/sync-dev-release.sh` (a file the fast-forward does not touch) sources the edited file. That file now decides the restart and recovery.
- (b) The workstation is on `main` and deploys a feature-branch pin, as was done for ISSUE-388 P1b. If the pinned script expects a payload variable or helper the older payload lacks, a `set -u` exit or a missing function occurs after promote, and there is no recovery (G-01.3).

**Plan fix.**
- Source the committed blob, not the worktree file: `git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh" > "$tmp"`. Refuse before `npm ci` if the blob is absent or empty, or if `declare -F afldb_rr_deploy` fails.
- Interface marker: the script defines `AFLDB_RR_API=<n>`. The gate (assess and execute, **before** the checkout moves) reads it from the pin's blob, compares it with the payload's expected value, and FAILs 40 on a mismatch.
- Correct the §2.4 and §2.2 wording. Under `-AllowDirtyServer`, refuse any tracked modification of `deploy/release.mjs` and `tools/build/env-in-standalone.mjs`, because the gate and the switch now run them.
- Tests:
  - a `-AllowDirtyServer` case with a locally edited script, in which the committed version runs;
  - a marker-mismatch case giving 40 with the checkout unmoved.

### G-04 MED: the BUILD_ID-expected readiness needs request tracing, and nothing checks it

**Evidence.**
- §2.3 7.1 always waits for readiness "with the expected BUILD_ID". A probe with an expected build fails `build-missing` when there is no `x-afldb-build` header (`sync-dev-remote.sh:155-159`), and that maps to 21 on timeout (`:288`).
- The header is set only in the traced branch (`server-cluster.mjs:147, 206`), which is opt-in through `AFLDB_TRACE_REQUESTS=on`.
- Today only `-Issue107Gate` expects the BUILD_ID, and it documents tracing as a host precondition (`sync-dev.ps1:20-23, 480`).
- Neither L0 nor the gate checks tracing.

**Failure scenario.** DEV's `.env` lacks `AFLDB_TRACE_REQUESTS=on`. On every building deploy:
1. promote, then restart, then readiness waits the full 120 s and returns 21;
2. recovery rolls back, restarts, and readiness expects the pre-run BUILD_ID, which again returns 21;
3. the run exits 55.

The service is healthy, but every deploy is reported as unrecovered.

**Plan fix.**
- Gate, for a building run: FAIL unless `.env` sets `AFLDB_TRACE_REQUESTS=on`. The value is not secret; read it with `parseEnv`.
- Add it to L0.
- Alternatively, expect the BUILD_ID only when tracing is on, and let `status --expect` prove identity: it checks `cwd` and `_buildManifest.js` and needs no tracing (`release.mjs:2163-2178`).
- Also add to L0: `systemctl show afldb --timestamp=utc -p InvocationID` works. `systemctlUnit` depends on it (`:1691-1693`), and a null InvocationID makes every confirmed status FAIL (`:2090-2092`).
- Test: a gate case with tracing off.

### G-05 MED: the rehearsal still cannot pass R2 or R3b as specified

**a. Confirm-invocation in PID mode.**
- With `--pid`, `cmdStatus` reads no unit (`release.mjs:2197`), so `serviceNow` is null, and `auditActivation` returns "InvocationID cannot be read" (`:2090-2092`). The result is STATUS FAIL.
- With `--host-state`, `serviceNow` comes from the static fixture (`:2193-2196`). Its InvocationID cannot equal the live one, so the status also FAILs (`:2094-2096`).
- R2 therefore ends 54, and R3b ends 55.
- **Fix:** pass `--confirm-restart-invocation` only in unit mode. In PID mode the activation audit is skipped entirely (`:2099`, `:2103`), so F-17's risk cannot arise there.

**b. URL plumbing.**
- `status` defaults to `http://127.0.0.1:3100` (`:81`, `:2443`), and readiness takes its URL from the payload today (`sync-dev.ps1:481-482`). Port 3100 is **live DEV**.
- §2.4 lists no health URL, readiness bounds or status `--url` among what the payload sets, and §7.2 sets only `AFLDB_SD_URL`.
- Unplumbed, the rehearsal's readiness and status read live DEV. That is read-only, but it gives false verdicts: the id1 BUILD_ID mismatches live, and so on.
- **Fix:** name `AFLDB_RR_HEALTH_URL` (from `-HealthUrl`) and the readiness bounds. Pass `--url` on every `status`. In the rehearsal, set them to 3195.

**c. Ledger re-read.**
- Recovery re-reads the ledger through `afldb_pf_psql`, which reads `.env` in the current directory and `AFLDB_PF_DSN_NAME` (default: the owner DSN) (`sync-dev-remote.sh:446-450`; `sync-dev.ps1:123`).
- The §7.2 `.env` copy removes the owner DSN (`afldb.service:64`, F-18), so the read fails. Recovery counts that as "applied" and R3b gives **55**.
- **Fix:** the rehearsal sets `AFLDB_PF_DSN_NAME` to a non-owner role that is present in the stripped copy and can read `afldb_meta.schema_migrations` read-only. R0 proves that `afldb_pf_read_ledger`, run from `$W/checkout`, reproduces the recorded hash. If no such role exists, R3b is not runnable, and that must be recorded.
- Also add to the input list:
  - `AFLDB_PF_CONFLICT_MINUTES=45`. Unset, `afldb_pf_runtime_conflicts` (`:677`) never reports a due timer.
  - The unit-node variable (G-10a).

**Acceptance.** An R0 dry check prints the four values and a ledger hash equal to `AFLDB_RR_LEDGER_SHA_AT_GATE`.

### G-06 MED: the switch matrix and the payload lines left behind

**Evidence.**
- The §3 `sync-dev.ps1` row removes `:412-426` and `:428-472`. It leaves these lines in the payload:
  - `:473` (status);
  - `:474-476` (the `-Issue107Gate` worker and pool check);
  - `:479-483` (readiness);
  - `:484-495` (site-design-check, `exit 49`).
- Yet §2.3 7 moves readiness and the design check into the script.
- §2.4 lists no variable for `-SkipRestart`, `-SkipHealth`, `-HealthUrl`, the readiness bounds or `-Issue107Gate`.
- Today the workstation refuses only `-Issue107Gate` combined with skips (`:196`).

**Failure scenarios.**
- (i) Readiness or design-check lines left after `afldb_rr_deploy` exit 27 or 49 through the ERR trap or an explicit `exit`, with no recovery. That is the F-01 path again.
- (ii) `-SkipRestart` without `-SkipBuild` builds and promotes but does not restart. The activation window is then open and unattended. D-392-2 is justified precisely by "the same run restarts within seconds".
- (iii) `-SkipBuild` with a restart: if recovery is entered, `rollback --to <pre id>` hits "already current" (`release.mjs:2036`), giving 55.

**Plan fix (§2.3, §3, §4).**
- A building run requires restart and health: the workstation refuses `-SkipRestart` or `-SkipHealth` without `-SkipBuild`.
- Recovery is entered only after a promote **in this run**.
- `-SkipBuild` runs keep the payload's readiness and never roll back.
- The migration-only route is unchanged.
- List the payload lines that move: `:473-496`.
- Name the variables the payload sets.
- Static assertion: a building payload holds no `afldb_wait_for_readiness` and no `site-design-check` outside the sourced script.

### LOW and INFO

- **G-07 (LOW).** The route-state check needs a fourth outcome: "no MainPID (unit failed or stopped): owner sudo `reset-failed` and `start`, then `status --expect`". Without it, a run after a 55 that left the unit `failed` gets "not on the release route (L1–L2)". The current-verified check also needs two rules:
  - Treat the `adopt` event with `setCurrent: true` (`release.mjs:2411-2412`) as the opening event. L1 writes no promote or rollback event, so L3's gate is otherwise undefined.
  - Ignore `rollback-start` (`:2056`).
- **G-08 (LOW).** Recovery's `status --expect <pre id>` should pass `--confirm-restart-invocation <recovery restart's InvocationID>` in unit mode. Otherwise the apt coincidence (`:2106-2113`) turns a correct 54 into a 55.
- **G-09 (LOW).** In the post-L3 back-out, step 2 runs the pre-392 `sync-dev.ps1` while the drop-in still routes the service.
  - Its restart lands on `current`.
  - Then `-Issue107Gate` readiness (`sync-dev.ps1:480`) or the design check (`:491`) compares the new in-place BUILD_ID with the route's, which gives 22 or 49.
  - Its gate also needs an `-ArtifactArchive` (PREP, which stops execute with 41: `sync-dev-remote.sh:763-765`).
  - Fix: run step 2 with `-SkipRestart`, plus an artifact archive of the checkout's current bundle. Step 3 then restarts.
- **G-10 (LOW): implementation traps to state in the plan.**
  - (a) The gate's `unit_node` is `local` (`sync-dev-remote.sh:790, 912`). Name a global, for example `AFLDB_RR_NODE`, set by the gate and by the rehearsal.
  - (b) The PID guard and the route-state check must compare against `realpath "<root>/releases"`, because `/proc/<pid>/cwd` is fully resolved (`release.mjs:1660`).
  - (c) Pass `--accept-site-design` only when it is non-empty: an empty value is refused (`:1975-1976`), which would give 53 on every run.
  - (d) Make the gate snapshot `readonly` in the payload after the gate step, not inside `afldb_deploy_gate`, because the unit tests call the gate repeatedly. Keep `AFLDB_RR_*` out of `sync-dev-remote.sh`'s top level, or extend the equivalence proof (`tests/sync-dev-static.test.ps1:286-288`).
  - (e) Validate `-ReleaseRoot` as an absolute Linux path (`sync-dev.ps1:226-228`).
  - (f) The `util.parseEnv` check must FAIL on a node error. `parseEnv` needs Node 20.12 or later, but the floor is 20.9 (`:352`).
  - (g) Assign exit codes to "release script absent or incompatible" and to the step 1 refusal (MainPID not on `current`). §4 has neither.
- **G-11 (INFO).**
  - The host gate's 30-minute build allowance may be shorter than a cold build plus two `npm ci` runs. The outcome is a safe 53.
  - Between merge and L1, the merged `sync-dev.ps1` FAILs every gate, because `verify <current>` has no `current`. Hold L1–L3 in the sitting after the merge, or keep the pre-392 script for that interval.
  - The worst-case payload headroom is unknown until `tests/sync-dev-static.test.ps1` runs. The gate additions add text.
  - The user-unit properties remain an R0 check.

## Smallest acceptance for the amended plan (proposed; to be run by the user)

1. Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`. It covers G-01's static rules, G-06's payload assertions and the F-16 list in full.
2. DEV host, in a fresh disposable workspace: `bash tests/sync-dev-remote.test.sh`. The output must show:
   - the G-01 all-hooks-unset success and 54 cases;
   - the G-02 real-`release.mjs` assertions (`current` link, `rollback` event, cause code);
   - the G-03 marker-mismatch and dirty-script cases;
   - the G-04 tracing-off gate case.
3. `npx vitest run tests/deploy-release.test.ts`.
4. §7.2 R0 dry check, per G-05.

Files written by this review: this file only.
