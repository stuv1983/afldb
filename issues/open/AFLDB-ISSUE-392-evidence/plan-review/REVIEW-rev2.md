# AFLDB-ISSUE-392 plan review (rev 2)

- **Date:** 10 Dec 2026
- **Reviewer:** `afldb-reviewer` (Duty A, plan review at launch). Read-only: Read/Grep/Glob only; no command of any kind was run.
- **Reviewed file:** `issues/open/AFLDB-ISSUE-392.md`, **rev 2** (uncommitted in the `D:\dev\afldb-i379` checkout, base `main` = `origin/main` `804da834`).
- **Checked against (on disk, same checkout):** `deploy/release.mjs`, `deploy/sync-dev.ps1`, `deploy/sync-dev-remote.sh`, `deploy/sync-dev-transport.sh`, `deploy/afldb.service`, `deploy/afldb.service.d/release-route.conf`, `deploy/server-cluster.mjs`, `deploy/afldb-isr-prune.sh`, `deploy/afldb-disk-status.sh`, `docs/deployment.md` §3, §3a, §3b, §11, `issues/closed/AFLDB-ISSUE-329.md` §2, §9, `issues.md` (ISSUE-390/391/392 entries only), the 10 Dec rehearsal evidence, `tests/sync-dev-static.test.ps1`, `tests/sync-dev-remote.test.sh` (structure), `tests/deploy-release.test.ts` (drop-in assertions).

## Verdict: **BLOCKED** (1 HIGH)

The plan's main idea is sound and the repository supports it. The build goes outside the serving tree, and the switch happens only after the build and its checks pass. `release.mjs` needs no change for DEV. Restart semantics hold. The site-design chain (50, then the `release.json` check, then promote's design comparison, then 49) does guarantee the gated design. One HIGH stops the run: as written, the automatic post-switch recovery (D-392-3, exits 54/55) cannot be reached for real restart or readiness failures, and the planned acceptance checks would pass with that defect in place. Every finding below is fixable at plan level. No finding requires changing `release.mjs` or re-opening an owner decision.

## Findings

| ID | Grade | Evidence (`file:line`) | Summary |
|---|---|---|---|
| F-01 | **HIGH** | `deploy/sync-dev.ps1:289-290, 438-457`; `deploy/sync-dev-remote.sh:251-302`; plan §2 step 5, §3 test row | The restart block is reused "unchanged", but it ends the payload with `exit 23/24/25`, and readiness failures exit through the ERR trap. So step 7's rollback never runs for a real post-switch failure. The tests inject only synthetic faults, so they would still pass. |
| F-02 | MED | `tests/sync-dev-static.test.ps1:321-335`; `deploy/sync-dev.ps1:459-469`; plan §3, §7.2 | The plan does not say where the restart code will live. That choice collides with the `-RestartMethod respawn` "no sudo anywhere" contract, and with the rehearsal running the helper file on its own. |
| F-03 | MED | `deploy/sync-dev-remote.sh:488-507, 953, 1027-1041`; plan §2 step 7 | "No migration applied in this run" is not specified. The obvious variables are overwritten by the parity step, so a naive check always reads "none", and DEV would roll back automatically after a migration. |
| F-04 | MED | `deploy/afldb.service:15-16, 91-92`; `deploy/sync-dev.ps1:442`; `deploy/release.mjs:2036`; `docs/deployment.md:187-191`; plan §5 | If the unit is `failed` or stopped, it cannot be respawned without sudo. The printed exit-55 commands are wrong for that state, and for the state after a partial rollback. |
| F-05 | MED | `deploy/sync-dev.ps1:557`; `deploy/sync-dev-transport.sh:1`; `deploy/release.mjs:1980-2008`; plan §2 gate, §5, D-392-2, §9 | If the payload dies between promote and status, the activation window is left open with nobody attending. The §5 matrix has no row for this, and the gate message would be misleading. A respawn that already fired leaves a release that was never verified. |
| F-06 | MED | `deploy/sync-dev.ps1:421-426, 475, 480`; `docs/deployment.md:65-73, 172-174` | Build identity is still read from the checkout's in-place `.next`, which is stale and no longer served after L2. This affects `-SkipBuild`, `-Issue107Gate` and the manual §3 block. |
| F-07 | MED | `deploy/sync-dev-remote.sh:726, 963-968`; `deploy/release.mjs:1485, 1522`; `issues.md:56894`; plan §5, §7.2 R2 | The rerun after a 52 is understated. Re-passing the original ledger arguments FAILs, and the backup turns stale. Every release build is a cold build, so 52 will be a frequent path. |
| F-08 | MED | `issues/closed/AFLDB-ISSUE-329.md:367-369`; plan §6 L2, D-392-4 | The L2 back-out ("remove the drop-in") has no validity limit. After L3, it would serve the stale L1-era bundle against a newer schema without any check. |
| F-09 | MED | `deploy/sync-dev.ps1:93, 439-448`; `deploy/sync-dev-remote.sh:216-220, 232-234`; plan §7.2 | Rehearsal live-safety. Any `systemctl` call that bypasses `AFLDB_RR_SYSTEMCTL`, combined with the default service name `afldb`, would SIGTERM **live** DEV's MainPID. There is no guard against that. |
| F-10 | MED | `deploy/sync-dev-remote.sh:278-284, 684-697, 1043-1049`; `deploy/sync-dev.ps1:464`; `deploy/release.mjs:883, 1909`; plan §7.2 | As specified, the rehearsal cannot pass R2/R3. Step 3 returns 45 without a window. Readiness sees a user unit as `inactive/dead` (26). "auto" restart invokes `sudo -n`. The live host gate can refuse. A plain copy trips the site-design mtime check. |
| F-11 | LOW | `deploy/release.mjs:290-304, 1909` | The host-gate window is checked with the same 90 minutes at the gate and at promote, at least 10 minutes later. A timer due at T+91 to T+100 passes the gate, then refuses promote (53) after a full build. |
| F-12 | LOW | `deploy/release.mjs:1492-1495`; `deploy/sync-dev-remote.sh:375-377` | The `.env`-defines-`AFLDB_SITE_DESIGN` check must use `parseEnv` semantics (name present, even if the value is empty), not `afldb_pf_env_has`. The 51 check backstops it. |
| F-13 | LOW | `deploy/release.mjs:669-676, 1227, 1388-1399, 1468, 2381-2391`; `deploy/sync-dev-remote.sh:910-924`; `rehearsal-20261210/rehearsal.sh:33` | L0 is missing several read-only facts: the `AFLDB_ENV` value, the repo unit's `ExecStart`/`UnsetEnvironment` against the installed unit, `.env` paths inside the checkout, the adopt size, the source of the serving BUILD_ID, the current design, and the L1 back-out. |
| F-14 | LOW | `deploy/release.mjs:2057-2061`; plan §2 step 7, §5 | After an automatic rollback, `previous` names the **failed** release. The helper must expect the id it captured before promote. The docs must warn that a bare `rollback` would then go to the failed release. |
| F-15 | LOW | plan §4; `deploy/sync-dev.ps1:440-455, 491`; `deploy/sync-dev-remote.sh:261-291` | §4 says "40–50 unchanged", but 49 and the readiness/respawn codes 21–28 now fold into 54/55 in a building run. |
| F-16 | LOW | `tests/deploy-release.test.ts:87, 210-221`; `tests/sync-dev-static.test.ps1:134-202, 321-335, 366`; plan §7.1 step 3 | `deploy-release.test.ts` asserts the drop-in that the plan edits, so re-run it. The existing static assertions that must be rewritten are not listed. |
| F-17 | LOW | `deploy/release.mjs:270-274, 2084-2113, 2128-2131` | `status --expect`'s apt-coincidence audit can FAIL the helper's own respawn near an apt run, which triggers a pointless rollback and then 55. |
| F-18 | LOW | `deploy/afldb.service:80-88`; plan §7.2 | Rehearsal database load: concurrent connections from live DEV, the rehearsal unit, the smoke and the build prerender. Also, the `.env` copy carries the owner DSN into the build, which contradicts "only the service's read roles". |
| F-19 | LOW | `deploy/release.mjs:82, 1658, 2160, 2444` | Pass `--unit "$AFLDB_PF_SERVICE"` to `promote`/`rollback`/`status`/`host-gate`, otherwise `-ServiceName` is silently ignored. |
| I-1 | INFO | `deploy/sync-dev-remote.sh:305-306`; `tests/sync-dev-static.test.ps1:255-276` | Payload headroom: decide before implementation which file holds build/promote/rollback. The gate checks must stay in the payload. |
| I-2 | INFO | `docs/deployment.md:319-320` | Retention: give a manual-deletion rule. |
| I-3 | INFO | `deploy/sync-dev-remote.sh:799-803, 1043-1049`; `docs/deployment.md:245-257` | D-392-2 is sound for DEV and contained; the residual is in F-05. |
| I-4 | INFO | `deploy/server-cluster.mjs:90-117, 165, 226`; `release-route.conf:7-11` | Restart semantics verified as claimed. |
| I-5 | INFO | `deploy/release.mjs:2380-2392` | D-392-6: `verify` cannot detect a torn ISR file captured by `cp -a`. This is accepted, and noted here for the record. |
| I-6 | INFO | `deploy/release.mjs:343-346`; `docs/deployment.md:259-264` | An automatic rollback without `--ledger-head` restores the pre-run state, even when `previous` is older than the ledger. Record that rationale. |

## Details

### F-01 HIGH: real post-switch failures bypass the automatic recovery, and the acceptance checks cannot see it

**Evidence.** The payload runs under `set -Eeuo pipefail` with `trap '…; exit $code' ERR` (`sync-dev.ps1:289-290`). The restart block that the plan reuses "unchanged" (§2 step 5) contains `exit 23` (`:440`), `exit 24` (`:442`), and `exit 25` (`:452`, `:455`). `exit` terminates the payload wherever it runs, inside a function or not. `afldb_wait_for_readiness` returns 21/22/26/27/28 (`sync-dev-remote.sh:261-291`). Called as a plain command, that return fires the ERR trap, which exits. Step 7 ("Recovery on any post-switch failure (steps 5–6)") is therefore unreachable for every real restart or readiness failure. Only the synthetic `AFLDB_RR_FAULT` points can reach it. Those points are the only post-switch cases in the §3 test row and in R3b.

**Failure scenario.** The candidate passes the smoke. Then the respawn onto the new release never produces a healthy `/api/health`, for example because the database answer differs under the real unit's sandbox and environment, or a worker count of 4 against 1 in the smoke. Readiness returns 27 and the ERR trap exits 27. `current` names the failed release, nothing rolls back, no exit-55 instructions are printed, and the operator sees the old meaning of 27. DEV stays on a broken release. That is the outcome ISSUE-392 exists to prevent. Every planned check passes with this defect present (static test, remote test cases, R3b).

**Plan fix.**
1. Amend §2 step 5. The restart, readiness, `status --expect` and `site-design-check` are run as status-returning functions: `return`, never `exit`, and called as `if ! afldb_rr_… ; then rc=$?; afldb_rr_recover …; fi`, so neither errexit nor the ERR trap fires inside them.
2. Amend the §3 test row. Run these through the existing end-to-end payload harness (`tests/sync-dev-remote.test.sh:600-700`, which executes the generated payload with stubs). Use **real** stubbed failures, each expected to give rollback then **54**:
   - stubbed `systemctl` with MainPID never changing (25);
   - unit `failed` during the respawn wait (25);
   - readiness timeout (27);
   - BUILD_ID mismatch (22);
   - `status --expect` FAIL;
   - `site-design-check` FAIL (49).

   Also cover a migration-applied run with the same failure, which must give **55** and no rollback.
3. **Acceptance:** `bash tests/sync-dev-remote.test.sh` on a fresh DEV-host workspace shows those named cases passing.

### F-02 MED: the restart code's location is undecided, and two contracts depend on it

The §3 row for `sync-dev.ps1` moves restart "into one call to the new remote helper". The helper is always shipped verbatim (`sync-dev.ps1:277-291`). If the helper holds the `sudo -n systemctl restart` branch (`:464`), then every `-RestartMethod respawn` payload contains `sudo`. That fails `tests/sync-dev-static.test.ps1:326` ("a respawn deploy must not invoke or mention sudo"), and CLAUDE.md §10 forbids weakening that assertion merely to pass. If the restart stays generated by PowerShell, §7.2 cannot exercise it, because the rehearsal sources only `$W/checkout/deploy/sync-dev-remote.sh`.

**Plan fix.** Decide and state it. One workable option: the helper's restart takes `AFLDB_RR_RESTART_METHOD` from the payload, and the sudo branch stays in the helper. Then replace assertion `:326` with an **equivalent behavioural** invariant: an e2e respawn case with a `sudo` stub on PATH that fails the test if it is ever invoked, plus a static check that the payload sets `AFLDB_RR_RESTART_METHOD='respawn'`. Record this in the plan as an intentional test change, not a removal.

### F-03 MED: the "no migration applied in this run" signal is unspecified, and the natural one is overwritten

`afldb_pf_compare_ledger` resets `AFLDB_PF_APPLIED_N` and `AFLDB_PF_PENDING` on every call (`sync-dev-remote.sh:503-505`). `afldb_pf_migration_parity` calls it after the migration (`:1033`). By step 7, `AFLDB_PF_PENDING` is always empty.

**Failure scenario.** An approved run applies migration N+1. Then the post-switch check fails. Recovery tests "pending empty, so no migration" and rolls back **automatically** to a release built at N. Old code then runs against the new schema without any check. That is exactly what D-392-3 forbids.

**Plan fix.** Name the mechanism in §2 step 7: snapshot `AFLDB_PF_PENDING` at the end of `afldb_deploy_gate` into a read-only `AFLDB_RR_PENDING_AT_GATE`. Equivalently, re-read the ledger at recovery time and compare its hash with `AFLDB_PF_LEDGER_SHA`, which is set at `:953` and never overwritten. In the re-read variant, an unreadable ledger counts as "applied", giving 55. The 55 test case must run the **real** parity step between the gate and the helper, not set variables directly.

### F-04 MED: a unit that cannot be respawned, and state-blind exit-55 commands

The respawn needs a live MainPID: `sync-dev.ps1:442` exits 24 ("a privileged start is required"). DEV sudo needs a password (`docs/deployment.md:187-191`). The unit allows 5 starts in 120 s (`afldb.service:15-16`, `RestartSec=5`). The deploy restart, a crash-looping primary and the rollback respawn can reach that limit, which leaves the unit `failed`. Automatic recovery then moves the link but cannot bring DEV up. The §5 row for 55 prints "`rollback --attended …`, respawn, `status --expect`". If `current` was already rolled back, `rollback` refuses ("already current", `release.mjs:2036`), and the respawn cannot start a failed unit.

**Plan fix.**
- Recovery moves the link **first**, immediately on detection. While systemd is still in `activating (auto-restart)`, its own next start then picks the old release.
- The exit-55 output is state-dependent:
  - `current` ≠ the pre-run id: run `rollback --attended`.
  - Unit `failed` or inactive: **owner sudo**, `systemctl reset-failed afldb && systemctl start afldb`.
  - Then `status --expect <pre-run id>`.
- Add a test: stubbed unit `failed` after the link rollback must give 55 with the owner-sudo line printed.

### F-05 MED: payload loss after promote, and how the next run handles it

Promote moves `current`, and the old process keeps serving (`release.mjs:2001-2008`, which also prints the "activation window is OPEN" line). `ssh $SshTarget $transportCommand` (`sync-dev.ps1:557`) has no pty. On a dropped connection, or a workstation-side abort (ISSUE-390), the remote bash dies on its next write. That can happen after promote and before the respawn (window left open, unattended), or after the `kill` and before `status` (the new release is live and was never verified).

Two consequences follow, and the plan covers neither:
- The proposed gate check "MainPID cwd = realpath(current)" FAILs in the first state with a message pointing at L1–L2. That message is wrong: the host is on the route, with a restart pending.
- In the second state the gate PASSes on a release that never had `status --expect`.

D-392-2's "no open activation window" holds only when the payload runs to completion. Also, §9's "a dropped SSH session … stops the build safely (SIGHUP)" is not shown for a non-tty session. The build outcome is still safe, because `release.mjs` ignores EPIPE (`:2466-2468`) and no promote follows, but the stated mechanism is unproven.

**Plan fix.**
- Add a §5 row for this state.
- Split the gate check:
  - cwd under `<root>/releases/` but ≠ `current`: FAIL "restart pending: `status`, then respawn and `status --expect`, or `rollback --attended`".
  - cwd not under `<root>/releases/`: FAIL naming L1–L2.
- Add a gate check: the last `promote`/`rollback` event naming `current` in `events.log` must be followed by a `status-pass` for it (the same read pattern as `everPassed`, `release.mjs:2013-2020`), else FAIL "current was never verified".
- Record this residual under D-392-2.

### F-06 MED: build identity still comes from the checkout's `.next`

`AFLDB_BUILT_BUILD_ID` is read from the checkout at `sync-dev.ps1:422` (built) and `:425` (`-SkipBuild`, labelled "serving BUILD_ID"). It feeds `-Issue107Gate` readiness (`:480`) and the design check (`:491`). After L2 that tree is a stale bundle that nothing serves. The plan replaces `:412-426` but never says what defines the variable on the `-SkipBuild` route, or for `-Issue107Gate`. The ISSUE-346 migration-only run would print a stale BUILD_ID as "serving". `docs/deployment.md:65-73` (the manual in-place block) and `:172-174` (`-Issue107Gate` compares the checkout's BUILD_ID) become false on DEV.

**Plan fix.**
- In a building run, the BUILD_ID is the `buildId` from the `RELEASE READY` id's `release.json`.
- In a `-SkipBuild` run, it is `current`'s `release.json` `buildId`.
- Add a static assertion that no checkout `.next/standalone/.next/BUILD_ID` read remains in any generated payload.
- Add `docs/deployment.md` §3 lines 65-73 and 172-174 to the docs row.

### F-07 MED: the rerun after a 52 needs more than the matrix says, and 52 will be common

If the failed run applied migrations N→M:
- Re-passing `-ExpectedLedgerBefore N` FAILs (`sync-dev-remote.sh:963-964`). The rerun must omit both arguments, since nothing is pending (`:967`), or pass `M/M`.
- The backup check FAILs because the backup's ledger ≠ the live ledger (`:726`). A **new verified backup** is required before the rerun.

Every `release.mjs build` is a fresh workspace (`release.mjs:1485, 1522`), so there is no warm `.next/cache`. The ISSUE-391 failures were measured on cold builds (`issues.md:56894`: "the candidate needed 3 cold attempts"). Whether next/font's download cache sits under `.next/cache` is still to be confirmed, but the measured cold-build rate already makes 52 a routine outcome. R2's "rerun once" can therefore fail through bad luck alone.

**Plan fix.**
- Rewrite the §5 52 row and the docs: no ledger arguments, or `M/M`, plus a fresh verified backup if migrations ran.
- Recommend applying migrations through the ISSUE-346 migration-only run first, so that a build failure needs no new backup.
- In R2, allow up to 3 attempts and record each ISSUE-391 signature as R1 data.
- Add the cold-build effect to §9.

### F-08 MED: the L2 back-out has no validity limit

ISSUE-329 recorded the limit for production: the drop-in back-out "is valid only until an in-place build runs there again. After the first promotion, roll back with `rollback` instead" (`issues/closed/AFLDB-ISSUE-329.md:367-369`). The plan's L2 back-out and D-392-4 ("remove the drop-in + revert the commit") state no limit.

**Failure scenario.** After L3 (or any later deploy that applied a migration), the drop-in is removed. DEV restarts on the L1-era in-place bundle in the checkout, which is older code, against a newer schema, without any gate or identity check.

**Plan fix.** The L2 back-out is valid only until L3's promote. After that, the back-out runs in this order:
1. Use `rollback` within the route, or revert the commit.
2. Run an in-place deploy at the current pin, which rebuilds the checkout's bundle.
3. Only then remove the drop-in, daemon-reload and restart.
4. Check that the live `x-afldb-build` equals the checkout's BUILD_ID.

### F-09 MED: rehearsal live-safety, an unguarded `kill` of a PID read through `systemctl`

The respawn reads MainPID with `systemctl show --property MainPID --value <service>` and then runs `kill "$AFLDB_OLD_PID"` (`sync-dev.ps1:441-443`). `afldb_service_state` and the diagnostics use bare `systemctl` and `journalctl` (`sync-dev-remote.sh:218-219, 232-234`). `-ServiceName` defaults to `afldb` (`sync-dev.ps1:93`). If any of these calls is not routed through `AFLDB_RR_SYSTEMCTL`, and the service variable is left at `afldb`, then a rehearsal step SIGTERMs **live** DEV's MainPID. That would be an unapproved live restart, against §7.2's own "no system unit" and D-392-7.

**Plan fix.**
- §7.2 sets `AFLDB_PF_SERVICE=afldb-i392-rh`. That name must not exist as a system unit; R0 checks this.
- §3 lists every `systemctl`/`journalctl` call site that honours the hook.
- The helper's restart refuses to signal a PID whose `/proc/<pid>/cwd` is not under the configured release root's `releases/`. That guard also holds on live DEV after L2.
- The rehearsal script re-reads live DEV's MainPID after every step and aborts on any change.

### F-10 MED: the rehearsal harness preconditions are missing, so R2/R3 fail as written

`afldb_rr_build_promote` reuses steps that read gate state and system scope:
- Step 3 `afldb_pf_revalidate_before_restart` returns **45** when `AFLDB_PF_WINDOW_START`/`END` are unset (PREP, `sync-dev-remote.sh:684-688, 1047-1048`). It also FAILs if a live DEV writer timer is due within 45 minutes (`:674-680`).
- Readiness falls back to `afldb_service_state`, which in system scope reports `inactive/dead` for a user unit. That returns **26** at the first not-ready probe (`:278-284`).
- `-RestartMethod auto` runs `sudo -n` (`sync-dev.ps1:464`), which contradicts "no sudo".
- `promote`'s live host gate can refuse R2/R3b near apt-daily-upgrade (`release.mjs:1909`).
- R0's copies of `.next/standalone` and `site-design.build.json` must keep their mtimes, or `adopt` refuses the "newer" record (`release.mjs:883`).

**Plan fix.** Add a precondition list to §7.2:
- an explicit approval-window pair;
- `AFLDB_PF_CONFLICT_TIMERS` (kept as live, with the run scheduled outside their windows);
- the hook applied to `afldb_service_state` and the diagnostics;
- the respawn restart method;
- `cp -a` (preserved mtimes);
- every `AFLDB_PF_*`, `AFLDB_SD_*` and `AFLDB_RR_*` input the helper reads, with its value;
- the host-gate timing (or a "clear" `AFLDB_RR_HOST_STATE` fixture for R2/R3b, recorded as such).

### LOW findings

- **F-11:** Have the deploy gate run `host-gate --mode promote --window-min 120` (90 plus a build allowance), so a timer that passes the gate cannot refuse promote after the build.
- **F-12:**
  - Check with `node -e` and `util.parseEnv(.env)` for the name, exactly as `release.mjs:1492` does. `AFLDB_SITE_DESIGN=` (empty) passes `afldb_pf_env_has` but still makes `release.mjs` drop the shell pin. The outcome is safe (exit 51), but it costs a wasted build.
  - The same applies to `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` and `AFLDB_SITE_DESIGN_ALLOW_UNREADY`: the payload's `unset` cannot override a name that `.env` defines.
- **F-13:** Add to L0:
  - The `AFLDB_ENV` value in DEV's `.env` (non-secret). The plan hard-codes `--afldb-env development`. V4 refuses at adopt and at build if it differs (`release.mjs:669-676, 2391`).
  - The **repo** unit's `ExecStart` path against the installed one. `resolveNode` reads the repo unit at the revision (`:1468`), while the gate reads the installed unit (`sync-dev-remote.sh:910`). A mismatch gives 52 on every build.
  - The installed `UnsetEnvironment=` against the repo unit's. The smoke uses the repo's (`release.mjs:1227`).
  - The names of `.env` keys whose value points into the checkout (`rehearsal.sh:33` printed them). The drop-in makes those paths read-only.
  - `du -sh` of the in-place `.next/standalone`, including `.next/cache`, which `cp -a` copies.
  - `--expect-build-id` taken from the live `x-afldb-build` on every worker, which must equal the checkout's BUILD_ID.
  - The L2 `--expect` design read from the adopted `release.json`, not assumed to be `classic`.
  - The L1 back-out: delete `/home/arm/afldb-releases`, which nothing references before L2.
- **F-14:** Capture the pre-promote `current` id before step 4 and use it for `status --expect`. Document that after a 54, `previous` is the failed release.
- **F-15:** Rewrite §4: in a building run, 49 and 21–28 become causes of 54/55.
- **F-16:** Change §7.1 step 3 to re-run `tests/deploy-release.test.ts`, since it reads the edited drop-in. List the static assertions to rewrite (`sync-dev-static.test.ps1:134-202, 321-335, 366`).
- **F-17:** Pass `--confirm-restart-invocation <the InvocationID the helper's own respawn produced>` (`release.mjs:2128-2131`), which is consistent with D-392-2. Otherwise an apt run that ended within 5 minutes fails `status` (`:270-274`).
- **F-18:** Rehearsal unit `--setenv=AFLDB_POOL_MAX=3`. Record `max_connections` and current use at R0. Strip the unit's `UnsetEnvironment=` DSNs from the `.env` copy, so that the build and the smoke really use only the service's roles.
- **F-19:** Pass `--unit "$AFLDB_PF_SERVICE"` on every `release.mjs` call that reads the unit.

### INFO

- **I-1:** Decide up front whether build/promote/rollback live in the payload or in a committed script at the pin, because the tests and the rehearsal depend on it. The gate additions must stay in the payload, since they run before the checkout moves (`sync-dev-remote.sh:305-306`).
- **I-2:** Retention rule for the manual deletion D-392-5 relies on: never delete `current`, `previous` or the release the MainPID's cwd names. The checkout's stale `.next` can be removed after L3, as a separate owner decision.
- **I-3:** D-392-2 is sound for DEV:
  - The attended sitting is the owner's approval window. Step 3 (45) enforces it **before** promote (`sync-dev-remote.sh:1043-1049`).
  - The payload runs only on `ExpectedHost` (`:799-803`).
  - Production's rule (`docs/deployment.md:248-249`) and `release.mjs` are untouched.

  The residual risk is F-05.
- **I-4:** Restart semantics verified:
  - Every `Restart=always` start, and `sudo -n systemctl restart`, re-execs with `WorkingDirectory=…/current`, so `current` is resolved at each start (`release-route.conf:7-11`, `ISSUE-329.md:54-56`).
  - Workers re-fork from `import.meta.url`-relative paths inside the started release (`server-cluster.mjs:165, 226`).
  - SIGTERMed workers are not re-forked (`:95`).
  - The primary exits only after more than 10 restarts in 60 s (`:101-107`).
- **I-5:** With `cp -a` (`release.mjs:2381-2383`), the copied ISR files become the manifest baseline, so `verify` cannot detect a torn page. D-392-6's "quiet moment" is the only mitigation.
- **I-6:** An automatic rollback without `--ledger-head` gives "not-checked" (`release.mjs:344`) and proceeds. When this run applied no migration, the target is exactly the release that was serving against this schema before the run, including after a 52 or an ISSUE-346 run. State that rationale in the plan.

## Answers to the brief's checklist

1. **Is "`release.mjs` unchanged" true for DEV?** Yes, with conditions:
   - `--afldb-env development` fits V4 only if DEV's `.env` says `development` (F-13).
   - The smoke handles the beta gate with a minted claim (`release.mjs:790-798, 1287-1302`).
   - `resolveNode` compares against the **repo** unit's interpreter, not the installed one (F-13).
   - The smoke port is set by `--smoke-port`/`AFLDB_RR_SMOKE_PORT`, and admission is 3,200 MiB in-build (`:77`).
   - With `--pid`, the unit reads and the activation audit are skipped (`:1745, 2159, 2197`), and `--host-state` replaces host reads (`:1714-1716`).
   - promote/rollback/status default to unit `afldb` (F-19).
2. **Does site-design pinning guarantee the gated design?** Yes:
   - 50, then the `release.json` design check (51, before any switch), then promote's design comparison (`:1974-1985`), then 49 after restart. A gap is impossible as long as `.env` does not define the name.
   - The gate check is right in intent but must use `parseEnv` semantics (F-12).
3. **Restart semantics:** correct (I-4). The `sudo -n` path is equivalent. The gaps are in error handling, not semantics (F-01, F-04).
4. **Automatic rollback:**
   - Detectable only through a gate-time snapshot (F-03).
   - Link order (`:2057-2058`) leaves `previous` = the failed release (F-14).
   - The 54/55 split is sound once F-01 and F-04 are fixed.
5. **Gate additions:**
   - Correct in assess and execute, with the F-05 split and F-11 window.
   - The ISSUE-346 exemption is right, but the identity source needs fixing (F-06).
   - Replacing `-ArtifactArchive` with `verify <current>` is sound, given the route check.
   - Payload size: see I-1. The static test enforces it.
6. **D-392-2:** sound and contained (I-3), apart from the F-05 residual.
7. **Rehearsal:**
   - R1, R2 and R3a/b prove what they claim **after** F-09 and F-10.
   - The worker SIGKILL re-fork and the unit respawn on id0 are the right proofs.
   - Live-safety needs F-09's guards.
   - `.env` handling needs F-18.
   - Whether `systemd-run --user` accepts `-p UnsetEnvironment=` as a transient property cannot be confirmed from the repository. R0 must try it before relying on it; the plan already gives the supervisor-loop fallback.
8. **L0–L3:** the ordering is right (L2's `ReadWritePaths=…/releases` needs L1 to have created it). The back-out limit is missing (F-08), and so are several facts (F-13). The adopt risk is accepted (I-5).
9. **What the plan misses:**
   - The stale `.next` consumers (F-06).
   - ISSUE-390 and dropped sessions after promote (F-05).
   - The ISSUE-391 cold-build rate and the rerun argument and backup rules (F-07).
   - Test and docs files (F-16, F-06).
   - No contradiction with CLAUDE.md §9–§12: every command is user-run, and each step has its own approval.

## Smallest acceptance for the amended plan (proposed; to be run by the user)

- Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`.
- DEV host, fresh workspace: `bash tests/sync-dev-remote.test.sh`, including the F-01, F-03 and F-04 cases by name.
- `npx vitest run tests/deploy-release.test.ts` (F-16).
- Then §7.2 with the F-09/F-10 preconditions.

Files written by this review: this file only.
