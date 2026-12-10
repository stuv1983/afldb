# AFLDB-ISSUE-392 plan review (rev 6)

- **Date:** 10 Dec 2026 (2026-12-10)
- **Reviewer:** `afldb-reviewer` (Duty A, plan review), spawned by `afldb-orchestrator`. Read-only: native Read, Grep and Glob
  only. No shell, Git, SSH, SQL, node, npm, test, build, `wsl` or script command was run. No agent was spawned. No semble
  call was made (targeted reads sufficed).
- **Reviewed file:** `issues/open/AFLDB-ISSUE-392.md`, **rev 6**, read in full (681 lines; uncommitted in `D:\dev\afldb-i379`,
  base `main` = `origin/main` `804da834`). Runbook lines are cited as `l.N`.
- **Earlier reviews read for closure:** `REVIEW-rev5.md` (in full). Earlier series (F-, G-, I-) were checked through
  REVIEW-rev5's closure tables and against rev 6's changed text.
- **Checked against (on disk, same checkout):** `deploy/release.mjs` (`:50-108`, `:160-212`, `:290-350`, `:419-510`,
  `:606-776`, `:849-881`, `:1150-1660`, `:1656-2300`, `:2300-2494`), `deploy/sync-dev.ps1` (`:180-579`),
  `deploy/sync-dev-remote.sh` (`:1-130`, `:130-470`, `:636-1062`), `deploy/afldb.service` and
  `deploy/afldb.service.d/release-route.conf` (directives), `deploy/server-cluster.mjs` (`:150-227`),
  `tests/sync-dev-static.test.ps1` (`:120-379`), `tests/sync-dev-remote.test.sh` (`:420-709`), `docs/deployment.md`
  (`:165`, `:225-253`, `:351`, `:401-422`, `:1816`).

## Model statement (mandatory)

**This review was NOT produced on Fable.** At the start of the run the system prompt identified the model as
"Fable 5.2. The exact model ID is claude-fable-5-2." Immediately after the first tool call (reading lines 1-433 of the
runbook), a system notice stated, verbatim:

> **"You are powered by the model named Opus 5.5. The exact model ID is claude-opus-5-5. Assistant knowledge cutoff is June 2026."**

No later notice restored Fable. Under Fable only that single runbook read was issued; no analysis, finding or text was
produced. Everything after it (the rest of the runbook, every code verification, **every finding J-01 to J-13**, the
closure table and this file) was produced as **Opus 5.5 (`claude-opus-5-5`)**. This is the fifth consecutive ISSUE-392
review substituted the same way, immediately after the first tool call. No review of this plan has yet run on Fable.
Record it as substituted (CLAUDE.md pinned directive on model substitution).

## Verdict: **PASS-WITH-MED**

| Grade | Count | IDs |
|---|---|---|
| CRIT | 0 | |
| HIGH | 0 | |
| MED | 2 | J-01, J-02 |
| LOW | 10 | J-03 to J-12 |
| INFO | 1 | J-13 (five notes) |

No CRIT or HIGH is open. Rev 6 does not change the design, and none of the findings below changes it or reopens an owner
decision. The production-facing behaviour (gate additions, build, promote, restart, recovery, 54/55 decisions, the ledger
rule) holds against the code. Both MEDs are in the acceptance evidence and static tests:
- **J-01:** the e2e `build` model cannot produce a release with the real `release.mjs`, so the success case and every
  54/55 case end at 52 or 40. This is the residual of H-02.
- **J-02:** the script's "`sudo` exactly once" static rule contradicts the owner `sudo` command that H-04 moved into the
  same script.

Every verdict string the plan cites exists in `release.mjs` exactly as quoted (below). One verdict string is missing (J-07).

## Closure of REVIEW-rev5 (H-01..H-10)

| ID | Was | Status | Evidence (runbook; code) |
|---|---|---|---|
| H-01 | MED | **CLOSED** (LOW residuals: J-05, J-06) | 45 before a `-SkipBuild` restart (l.80), matching today's `sync-dev.ps1:428-429`. Payload 46 after the script, also on 54 (l.154-156, l.239). Static assertions (l.288), e2e 45 and 46 cases, `:653` kept (l.289). Residuals: the planned 45 e2e case ends 40 as written (J-05), and the guarded form on the 54 path is unspecified (J-06). |
| H-02 | MED | **PARTIAL** (J-01 MED, J-03 LOW) | `server-cluster.mjs` in the seed, non-existent `ExecStart` node, `server.js` + `routes-manifest.json`, fake service, `Restart=always` stub, real curl, `pgrep` stub (l.289). Correct for adopt, verify, promote, rollback and status: `release.mjs:2362, 2386, 2391, 669-675, 2165-2183, 1397-1398`. **But the `build` model is not workable** (J-01), and the stub misses three call forms the real tool uses (J-03). |
| H-03 | MED | **CLOSED** (LOW residual: J-04) | 55 expected (l.197), with `release.mjs:2056-2057` and `:484-486` confirmed. A failed re-read counts as moved (l.196). Ordered commands (l.223-229). §5 row (l.325). Test moved to the 55 list (l.289). Residual: no injection point is specified, and any pre-run fault fails the build first (J-04). |
| H-04 | MED | **PARTIAL** (J-02 MED) | Payload side closed: the gate message has no `sudo` (l.103). `:326`/`:356` stay byte-identical (l.276). Call-form assertion (l.246). Grep confirms `sync-dev-remote.sh` contains no `sudo`, `kill `, `systemctl restart`, `--property Restart`, `site-design-check` or `trap ` today. **Script side regressed:** the owner command now printed by the script (l.226) breaks the script's own "`sudo` exactly once" rule (l.202, l.288). |
| H-05 | LOW | **CLOSED** (LOW residual: J-07) | `realpath -e` (l.158), verdict lines required (l.158), symlinked-`TMPDIR` case (l.289), §9 note (l.592). Strings verified below. `SITE DESIGN CHECK PASS` is missing from the list (J-07). |
| H-06 | LOW | **CLOSED** | 58 (l.82, l.307, l.326); numbered 55 commands (l.223-229); no confirmation when the restart is skipped (l.217), consistent with `release.mjs:2100-2107, 2130`; non-looping message (l.112), consistent with `:1973, 2036`. |
| H-07 | LOW | **CLOSED** | `AFLDB_RR_LEDGER_SHA_AT_GATE` in the contract (l.266). `AFLDB_PF_PROJECT_DIR=$W/checkout`, with the live path refused (l.447); `release.mjs:1463, 1523` confirmed. R0 checks `AFLDB_TRACE_REQUESTS` and `NODE_ENV` (l.437). Single-executable hooks (l.157, l.446). |
| H-08 | LOW | **CLOSED** (LOW residuals: J-08, J-09) | Gate FAILs on an ignored marker; `check-ignore` at L0 and L2; `.gitignore` assertion (l.141, l.340, l.367); cleanup in `afldb_pf_finish`, one EXIT trap (l.252). Residuals: `set -u` in the handler, the sourced script's own traps (J-08); `check-ignore`'s error exit, and a tracked marker (J-09). |
| H-09 | LOW | **CLOSED** (LOW residual: J-10) | Wording corrected (l.270-274); maximum over four kinds with ≥300 headroom (l.273, l.288); fallback named (l.274). As written, the matrix cannot be generated for two kinds (J-10). |
| H-10 | INFO | **CLOSED** | `builds/` in the INFO line and retention (l.135, l.593); `ReadWritePaths` stop-and-amend (l.339); wrapper assertion excludes `:398` (l.251, l.288); `site-design-check --url "$AFLDB_SD_URL"` (l.210). |

**Counts:** 10 findings, with 0 OPEN:
- 3 CLOSED outright: H-06, H-07, H-10;
- 5 CLOSED with LOW residuals: H-01, H-03, H-05, H-08, H-09;
- 2 PARTIAL: H-02 and H-04, each with a MED residual.

**Earlier series (F-, G-, I-).** Nothing previously closed was reopened by rev 6, with one interaction to record:
- REVIEW-rev3-fable **G-11** ("`sudo` appears exactly once … a static assertion enforces this") still stands as written
  (l.202). It is the rule that H-04's relocation of the owner command now contradicts. Tracked as J-02 and not counted as
  a reopening: the respawn path still never invokes `sudo`.
- The partials REVIEW-rev5 carried (rev2 F-02, F-16; rev3 G-02, G-06; rev3-fable G-03, G-08, G-13) now close, except for
  the residuals mapped to J-01/J-03 (G-02, G-03) and J-02 (F-02).

### Verdict strings (H-05): quoted from `deploy/release.mjs`

Every `log()` line is printed as `release: <message>` on stdout (`:480-481`).

| Plan cites | Source line |
|---|---|
| `RELEASE READY` | `:1627` `` log(`RELEASE READY ${id} (${record.manifest.files} files, manifest …) at ${target}; ` `` |
| `VERIFY PASS` | `:1651` `` log(`VERIFY PASS ${id} (revision ${info.revision}, BUILD_ID ${info.buildId}, …)`) `` |
| `PROMOTED` | `:2006` `` log(`PROMOTED ${id}; previous ${current ?? '(none)'}. The running service is unchanged until it restarts.`) `` |
| `ROLLED BACK` | `:2061` `` log(`ROLLED BACK to ${target} (no rebuild); previous is now ${current ?? '(none)'}.`) `` |
| `STATUS PASS` | `:2233` `` log(`STATUS PASS ${cur.id}`) `` (failure: `:2222` `log('STATUS FAIL')`) |
| `HOST GATE PASS` | `:2296` `log(ok ? 'HOST GATE PASS' : 'HOST GATE REFUSED')` |
| *(not cited)* | `:1159` `` lines.push(`SITE DESIGN CHECK ${ok ? 'PASS' : 'FAIL'} ${expect}`) ``, logged at `:1185` (J-07) |

The step-2 parse of `release: RELEASE READY <id>` (l.187) matches `:481` + `:1627`.

## Findings

### J-01 MED: the e2e `build` model cannot produce a candidate with the real `release.mjs`, so the success case and every 54/55 case end 52 (or 40)

**Evidence.**
- l.289: "only `build` is modelled, either by a stub `npm run build` writing the fake tree, or by a build-only shim".
- **The stub `npm` is never reached.** `cmdBuild` runs `npm` through `runGuarded`, which spawns `/bin/sh -c 'exec "$0" "$@"' npm …`
  with `env.PATH = childPath()` (`release.mjs:1496, 1505-1507, 613-616`). `childPath()` puts
  `dirname(process.execPath)` **first** (`:1379-1380`).
  - `process.execPath` is `AFLDB_RR_NODE`, which the gate takes from the stub's `ExecStart` answer: `$(command -v node)`
    (`tests/sync-dev-remote.test.sh:527`), chosen from `e2e_node_dir`, which prefers `~/.nvm/versions/node/*/bin`
    (`:618-623`).
  - nvm installs `npm` beside `node`, so the **real** `npm ci` runs in the extracted seed source, which has no
    `package.json` or lockfile (`:436-450`), and fails. The build refuses, and the run ends **52**.
- **Even a reached stub is not enough.** After `npm run build`, the real `cmdBuild` requires all of these:
  - `src/.next/BUILD_ID` equal to the bundle's (`:1542-1545`);
  - `server.js` (`:1552`);
  - `sameTree` of `.next/static` and `public` between the build output and the bundle (`:1553-1554`, `:711-718`);
  - `routes-manifest.json` (`:1557`);
  - then a **boot smoke** of the real `deploy/server-cluster.mjs` from the candidate on the smoke port (`:1576-1587`,
    `:1223-1337`). The smoke needs `/api/health` ok/ok, the candidate's own `_buildManifest.js` 200, **a CSS asset** under
    `.next/static` answered as `text/css` (`:1280-1285`), `/` as `text/html` 200 or a 307 to `/beta` (`:1291-1302`), and a
    log free of errors (`:1325-1326`).
  - The fake tree in l.289 (`server.js`, `.next/BUILD_ID`, `routes-manifest.json`) has no CSS and no `src/.next/BUILD_ID`.
    The fake `server.js` is never said to be a working server under `server-cluster.mjs`, which imports it as the worker
    (`server-cluster.mjs:226`).
- **Admission reads the real host.** `cmdBuild` admits on real MemAvailable ≥ 3,200 MB and ≥ 6 GB free on the temp root's
  filesystem (`release.mjs:1472-1483`, defaults `:77-78`). The wrapper passes no override, and no hook exists for one. On
  DEV (86% disk, live workers) the outcome depends on the host.
- **The "build-only shim" has no entry point.** Every call runs `"$AFLDB_RR_NODE" "$AFLDB_RR_TOOLS/deploy/release.mjs"`,
  extracted from the pin (l.93, l.162), and §3 lists no build hook (l.286).
- **The gate's item 2 needs an opening `status-pass`.** Setup does only "the real `adopt` of the fake tree" (l.289). Without
  a real `status --expect <id0>` against the running fake service after adopt, every case that reaches gate item 2 FAILs
  40 ("current was never verified", l.114).

**Failure scenario.** The implementer follows l.289. The success case, all the 54 cases, and the promote-partial and
crash-loop 55 cases end **52** (`npm ci` failure or admission), or **40** at item 2. To get green, the implementer stubs
`build`, or worse, `status`. That reopens the "tests against a fiction" defect that H-02, REVIEW-rev3 G-02 and
REVIEW-rev3-fable G-03 were raised to prevent.

**Plan fix (§3 harness bullet; choose one, and name it in the plan).**
- **Option A (preferred; no new hook, real V1–V7 and smoke):**
  - Copy the selected `node` into an npm-free `$E2E/nodebin/`.
  - Make that path the stub's `ExecStart` answer, and so `AFLDB_RR_NODE`. `process.execPath` is then the copy, and
    `childPath()` resolves `$E2E/stubs/npm`.
  - The stub `npm run build` writes a complete tree:
    - `.next/BUILD_ID` = `.next/standalone/.next/BUILD_ID`;
    - `.next/static/<BUILD_ID>/_buildManifest.js` and `.next/static/css/x.css`, mirrored byte-identical under
      `.next/standalone/.next/static`;
    - no `public` on either side;
    - `routes-manifest.json` = `{"headers":[]}`;
    - `site-design.build.json`;
    - a **functional** `.next/standalone/server.js`: an HTTP server on `PORT`/`HOSTNAME` that answers `/api/health`
      ok/ok, its own `_buildManifest.js` and the CSS (`text/css`), `/` as `text/html` 200, and 404 otherwise.
  - Use that same `server.js` under the **real** `server-cluster.mjs` as the fake service (with `AFLDB_TRACE_REQUESTS=on`,
    `server-cluster.mjs` sets `x-afldb-build` and `x-afldb-worker` itself, `:203-206`).
  - Set `AFLDB_RR_SMOKE_PORT`. Gate admission stays 0 (as `e2e_run` does today), and the host must have the release
    admission headroom. Otherwise add a test-only admission hook to §3's hook list under D-392-8.
- **Option B:** add a named build hook to §3 (D-392-8 terms: inert unless set, unset by every payload, statically asserted),
  for example `AFLDB_RR_BUILD_SHIM` (a single executable).
  - The e2e shim writes the NEWBUILD tree into the checkout's ignored `.next/standalone`.
  - It runs the **real** `release.mjs adopt --checkout … --revision <pin> --afldb-env development`, which publishes without
    moving `current` (`:2408-2413`, event `setCurrent: false`, not an opening event).
  - It prints `release: RELEASE READY <id>`.
  - Real V1–V7 and smoke are then proven only by `tests/deploy-release.test.ts` and R1/R2; say so.
- **Either option:** setup starts the fake service and runs a real `status --expect <id0>` after adopt, so the opening
  `status-pass` exists.

**Acceptance:** `bash tests/sync-dev-remote.test.sh` on the DEV host. The success case's output contains
`release: RELEASE READY <pin12>-NEWBUILD` (from the real tool under option A, or the shim line plus the real `ADOPTED`
line under option B), then `release: PROMOTED`, then `release: STATUS PASS <new id>`. Under option A it also contains
`passed V1-V5; boot smoke`.

### J-02 MED: the script's "`sudo` exactly once" static rule contradicts the owner `sudo` command that H-04 moved into the same script

**Evidence.**
- l.202 and l.288: "`sudo` appears exactly once in the script, as `sudo -n systemctl restart`, inside a branch guarded by
  … `auto` … A static assertion enforces this."
- l.226 (§2.3 8.3 item 3): the script prints "**owner** `sudo systemctl reset-failed afldb && sudo systemctl start afldb`
  (printed by this script only, never in the payload; H-04)".
- l.103: "The exact owner command is printed only by `sync-dev-release.sh`". l.289 (55 cases): "printing the owner `sudo`
  command from the script".
- That is at least three occurrences of `sudo` in `deploy/sync-dev-release.sh` against an assertion of exactly one.
- The owner command also hardcodes `afldb`. The rehearsal's unit is the user unit `afldb-i392-rh` (l.445), so the printed
  command would be wrong there.

**Failure scenario.** §7.1 step 1 fails on the first run, on the script static rule. The obvious fixes are both wrong:
- weaken the rule to "at least once" or delete it, which loses REVIEW-rev3-fable G-11's guarantee that `sudo` appears
  only in the guarded `auto` branch;
- or drop the owner command from the script, which reopens H-04's question of where the exact command is printed.

**Plan fix.**
- Redefine the script assertion on **invocation forms**:
  - exactly one line has `sudo` in command position, `sudo -n systemctl restart "$AFLDB_PF_SERVICE"`, inside the
    `[[ "$AFLDB_RR_RESTART_METHOD" == auto ]]` branch; never `/usr/bin/sudo`;
  - every other occurrence lies inside **one** single-quoted printf format literal, the owner-command line, asserted by
    exact text.
- Build the owner command from `$AFLDB_PF_SERVICE`. In PID/rehearsal mode, print the `systemctl --user` form, or say that
  no owner command applies.
- The existing e2e failing-`sudo` stub in every respawn case (l.289) remains the behavioural proof.

**Acceptance:** `tests\sync-dev-static.test.ps1` passes, with these assertions printed:
- the script's single `sudo` invocation line;
- the single owner-command literal;
- `:326` and `:356` byte-identical.

### J-03 LOW: the stateful `systemctl` stub must answer three more call forms, and must not hold a command-substitution pipe

**Evidence.** The real tool calls bare `systemctl` from PATH in forms the plan does not list. "Answers the multi-property
`show`" (l.289) covers only `release.mjs:1691-1692`.
1. **`is-active apt-daily.service` / `apt-daily-upgrade.service`** (`release.mjs:1720-1722`). Today's stub answers
   `active` to every `is-active` (`tests/sync-dev-remote.test.sh:534`). Without `--host-state`, that is an apt-running
   refusal in promote mode (`release.mjs:296`). In the **all-hooks-unset** cases (l.289), gate item 4's `host-gate` FAILs
   (40) and promote refuses (53). The planned `pgrep` stub does not cover this.
2. **`show -p MainPID --value <unit>`** (`:1658`, promote's live check and `status`), and `show -p MemoryCurrent --value`
   (`:2160`). These are single-property forms, unlike the payload's `--property MainPID` (`sync-dev.ps1:441`).
3. **`list-timers apt-daily-upgrade.timer … -o json`** (`:1729`). Empty output is tolerated (a warning), but a non-JSON
   answer from a catch-all branch is also only a warning. Fine, if intended.
4. **Detach.** "When the MainPID dies, it starts a new fake service." The stub runs inside `$(systemctl show …)` command
   substitutions, for example in the respawn loop (`sync-dev.ps1:447`). A child that inherits the stub's stdout keeps the
   pipe open, and the substitution blocks until the fake service exits: the run hangs.

**Plan fix.** In l.289, name the per-unit `is-active` answers (apt units `inactive`; the service unit scripted), both
`show` syntaxes, and `MemoryCurrent`. The stub starts the fake service with `setsid` and `</dev/null >"$E2E/svc.log" 2>&1`.

**Acceptance:** the all-hooks-unset success case reaches `release: HOST GATE PASS` and `release: PROMOTED` with no
`--host-state`.

### J-04 LOW: the promote-partial case has no injection point; any pre-run fault fails the build first (52)

**Evidence.**
- l.289: "`events.log` replaced by a directory or made read-only …, so promote moves the link and then fails".
- `cmdBuild` appends `build-start` **before** its `try` (`release.mjs:1519`), and `build-pass` after publishing (`:1626`).
  A fault armed before the run therefore fails `build` (52), never promote.
- Between build and promote the script runs only `verify` (no event, `:1647-1653`) and `afldb_pf_revalidate_before_restart`.
- §3's fault hook offers only `after-switch` and `after-restart` (l.286).

**Failure scenario.** The case ends 52 every time. The implementer is pushed to add a destructive `before-promote` fault
(chmod or replace `events.log`) to the production script.

**Plan fix.** Arm the fault in the e2e `systemctl` stub, on promote's own live read. Under unit mode with `--host-state`,
promote's only `systemctl` call is `show -p MainPID --value` (`:1988` → `:1658`). Arm it once: only when `events.log`
already contains `build-pass` and a one-shot flag file is absent. State explicitly that no fault that writes to the release
root is added to `sync-dev-release.sh`.

**Acceptance:** in the promote-partial case:
- `release: RELEASE READY` appears;
- `release: PROMOTED` does **not** appear: the event append at `:2003` throws after the switch at `:2002`, before the log
  line at `:2006`;
- `readlink current` is the new id, and the printed cause is `promote-partial`;
- the ordered commands are printed;
- the exit is 55.

### J-05 LOW: the `-SkipBuild` "`AFLDB_PF_WINDOW_END` in the past → 45" case ends 40 at the gate

**Evidence.** The gate runs `afldb_pf_window_check`: `now > end` records FAIL "approval window … ended"
(`sync-dev-remote.sh:691-692`, called at `:935`), so the run ends 40 (`:983-985`) before any checkout move. `e2e_run`
assigns `AFLDB_PF_WINDOW_END` once, at the top of the payload (`tests/sync-dev-remote.test.sh:599, 607`). The clock hook
`AFLDB_PF_NOW` is shared by the gate and the revalidation (`sync-dev-remote.sh:325`).

**Failure scenario.** The H-01 acceptance case (l.289) asserts 45 and gets 40. The 45 path stays untested, or the
implementer adds a clock hook to the gate.

**Plan fix.** Make the conflict appear after the gate. The stub `npm ci` touches a flag file, and the `systemctl
list-units` stub reports a running `afldb-settle-afl-api.service` only once the flag exists. `afldb_pf_revalidate_before_restart`
then returns 45 (`:1045-1048`). Assert: exit 45, MainPID unchanged, no `kill` in the calls log.

### J-06 LOW: the 54-path preserved-state call needs an exact guarded form under the payload's ERR trap

**Evidence.**
- The payload runs `set -Eeuo pipefail` with an ERR trap that exits (`sync-dev.ps1:289-290`).
- `afldb_pf_verify_preserved` returns 46 (`sync-dev-remote.sh:1056-1058`).
- l.156: "when `rc` is 54, it runs as well and prints its result, but 54 stays the exit code". The plan's bash rules (l.147-165)
  govern the script, not the payload.

**Failure scenario.** A bare `afldb_pf_verify_preserved; exit "$rc"` on the 54 path triggers the ERR trap and exits 46.
`sync-dev.ps1:567` then reports "preserved-state check failed", and the rollback the run performed is never mentioned.

**Plan fix.** Specify the payload text:
`if [ "$rc" -eq 0 ]; then afldb_pf_verify_preserved || rc=$?; elif [ "$rc" -eq 54 ]; then afldb_pf_verify_preserved || echo "[deploy] preserved-state check failed after the automatic rollback; exit stays 54" >&2; fi; exit "$rc"`.
Add a static assertion for it. The e2e 46 case (l.289) also needs a 54 + changed-state variant asserting exit 54.

### J-07 LOW: the verdict-line list omits `site-design-check`, and verdicts should be anchored to the id

**Evidence.**
- Step 7.4 calls `site-design-check` through the wrapper (l.210).
- The rule says "every `afldb_rr_release` caller requires the tool's verdict line" (l.158), but the list there has no
  `SITE DESIGN CHECK PASS` (`release.mjs:1159`, printed at `:1185`).
- `PROMOTED`, `ROLLED BACK` and `STATUS PASS` carry ids (`:2006, 2061, 2233`).

**Fix.**
- Add `SITE DESIGN CHECK PASS <design>`.
- Match each verdict as a whole line prefix with its id: `^release: STATUS PASS <id>$`, `^release: PROMOTED <id>;`,
  `^release: ROLLED BACK to <id> `, `^release: VERIFY PASS <id> `, `^release: RELEASE READY <id> `.
- Echo the captured output, so the operator still sees the `release: FAIL …` stderr lines (`:2221`).

### J-08 LOW: EXIT-handler hygiene: `set -u` in `afldb_pf_finish`, and traps in the sourced script

**Evidence.**
- `afldb_pf_finish` (`sync-dev-remote.sh:364-372`) runs as the EXIT trap (`sync-dev.ps1:336`) under `set -u`
  (`sync-dev.ps1:289`).
- `AFLDB_RR_TOOLS` is unset in migration-only runs (items 3–4 skipped) and whenever the gate fails before extraction.
- The "exactly one `trap … EXIT` in the payload" assertion (l.252, l.288) does not see `deploy/sync-dev-release.sh`, which
  is sourced from a blob, not shipped. A `trap … EXIT` (or `RETURN` with `set -T`) in the script replaces the payload's
  handler at source time.

**Failure scenario.**
- An unguarded `rm -rf "$AFLDB_RR_TOOLS"` aborts the handler with "unbound variable". Anything after it is lost, and bash
  can return a different status than the run's. The e2e checks `rc` and `^RESULT exit=` (`tests/sync-dev-remote.test.sh:641-642`).
- A cleanup trap in the script silently drops the `RESULT` line on every building run.

**Fix.**
- In `afldb_pf_finish`, after the `RESULT` printf:
  `[[ -n "${AFLDB_RR_TOOLS:-}" && -d "$AFLDB_RR_TOOLS" ]] && rm -rf -- "$AFLDB_RR_TOOLS" || true`.
- The payload assigns `AFLDB_RR_TOOLS=''` before the gate. That is a payload line, not a helper top-level line, so `:286-288`
  is unaffected.
- Add a static assertion: no `trap` in `sync-dev-release.sh`.
- The loaded-script temp file is removed on the 56 path too.

### J-09 LOW: tripwire edge cases: `check-ignore` errors, and a tracked marker

**Evidence.**
- l.141: the gate FAILs "if the marker is present but `git check-ignore -q` succeeds". `git check-ignore` exits 0 when
  ignored, 1 when not, and 128 on error. "Succeeds" leaves 128 treated as not ignored: the check fails open.
- The tripwire works only because the classifier sees the marker as **untracked** (`sync-dev-remote.sh:27, 36-41`). A commit
  that tracks `.afldb-release-route` makes it invisible to the pre-392 classifier, so a stale script builds in place again.
  It also leaves the marker "present" for the new gate.

**Fix.**
- Treat any exit other than 1 as FAIL.
- Add a gate and static check that `git cat-file -e "$AFLDB_PF_TARGET_REV:.afldb-release-route"` fails, and that
  `git ls-files --error-unmatch .afldb-release-route` fails in the checkout.

### J-10 LOW: the payload-size matrix cannot be generated as written for two of the four kinds

**Evidence.** l.273: the maximum over {building, `-SkipBuild` + restart, migration-only, assess} "× the existing
worst-case inputs (`tests/sync-dev-static.test.ps1:253-275`)". Those inputs include `Issue107Gate = $true` (`:262`), and
`sync-dev.ps1:196` throws on `-Issue107Gate` with `-SkipBuild`.

**Failure scenario.** The `-SkipBuild` + restart and migration-only generations throw. The implementer quietly drops the
kinds, which leaves exactly the H-09 gap.

**Fix.**
- Per kind, use the worst-case inputs minus the switches the workstation refuses for that kind (no `-Issue107Gate` with
  `-SkipBuild`).
- For `-SkipBuild` + restart, generate both `-RestartMethod` values.
- Print each kind's figure and assert ≥300 headroom on the maximum.

### J-11 LOW: the `-SkipBuild` build identity is stated three ways; the migration-only route reports the stale in-place bundle

**Evidence.**
- l.78: every `-SkipBuild` run's "reported build identity is `current`'s `release.json` `buildId`".
- l.84: "The ISSUE-346 migration-only route … is unchanged".
- l.242: `:412-426` leaves `sync-dev.ps1`. That range includes the `-SkipBuild` capture at `:425`, which reads the
  **checkout's** `.next/standalone/.next/BUILD_ID`.
- After L1/L3, that file is the stale pre-route bundle, not the serving build. If the stale `.next` is later deleted (I-2,
  l.568), `test -s` there fails under the ERR trap **after** migrations were applied.

**Failure scenario.**
- After L3, a migration-only run prints "serving BUILD_ID (not rebuilt): <L1-era id>", which is false evidence.
- After the I-2 cleanup, the run exits 1 following an applied migration, with readiness never run.

**Fix.**
- State one rule: every `-SkipBuild` run, migration-only included, reads `"$AFLDB_RR_ROOT/current/release.json"` `buildId`
  via `node -e`, and never reads the checkout's `.next`. Before L1 (no `current`), print an INFO line instead.
- Keep `:359`'s string.
- Extend the "no checkout `.next/standalone/.next/BUILD_ID` read" assertion (l.288) to every payload kind.

### J-12 LOW: ordering and cross-reference gaps that fail loudly but are unstated

1. **Hook unset position.** l.143 puts "unsets every test-only hook" in the "After the gate step" paragraph. The gate itself
   reads hooks: the wrapper's `--host-state` (l.178), and `afldb_service_state` (l.285). The unset must sit on or beside
   `sync-dev.ps1:331`, before the gate, as `:144` already asserts for the clock hooks. Note that `e2e_run` rewrites that
   exact line (`tests/sync-dev-remote.test.sh:612`) and is how cases inject hooks.
2. **Wrapper inputs before the gate.** Gate items 3–4 call `afldb_rr_release`, which returns 2 on an empty `AFLDB_RR_ROOT`
   or `AFLDB_RR_HEALTH_BASE` (l.164). The table's assignments (l.254-264) must therefore precede the gate step, or every
   building or restarting run FAILs 40. State it, and assert the order statically.
3. **Docs target of the gate message.** The gate prints "owner restart required (docs/deployment.md §3, 'no MainPID')"
   (l.103), but the §3 docs row (l.290) does not list that paragraph, and `docs/deployment.md` has no "no MainPID" text today
   (grep). Add it to the row.
4. **Wording.** §2.3 says "do not restart before step 2: `current` names an unverified release" (l.229); §3 asserts "the 'do
   not restart before the rollback' line" (l.289). Fix one literal string and assert it.

### J-13 INFO: notes (no work required)

- **`--confirm-restart-invocation` from a script.**
  - The script attests its own restart in unit mode (l.175, l.209, l.215).
  - D-392-2's text names only `--attended` (l.573). `docs/deployment.md:351` says nothing else counts as an attestation.
  - This is semantically right: it is the restart the script itself made. But record it in the §3a DEV-exception paragraph
    beside `--attended`, so the documented exception matches the behaviour.
- **Rewrite-list citation.** l.288 cites "`:366` (migration-only payload content)". `tests/sync-dev-static.test.ps1:366` is
  the respawn planned-steps assertion; the migration-only content assertions are `:340-363`.
- **Test time.** The 27 cases inherit the generated readiness bounds (`120 2` by default, `sync-dev.ps1:481-482`). Export a
  short-bounds generated payload for them.
- **`--unit` wording.** l.169 ("every `release.mjs` call … passes `--unit`") differs from l.163 (four commands only). Harmless:
  `parseArgs` accepts and ignores unknown options (`release.mjs:2449-2456`).
- **Load idiom.** l.248's `git cat-file blob … > "$(mktemp)"` loses the file name. The intent is
  `f="$(mktemp)" && git cat-file blob … > "$f" && . "$f"`, each guarded `|| exit 56`. Under `set -e`, an unguarded failure
  exits with git's status, not 56.

## Internal-consistency notes

- **§4 against §5 against §2.1/§2.3.**
  - 51, 52, 53, 56, 57 and 58 match their steps (l.188-190, l.195, l.249, l.184, l.82) and their §5 rows (l.318-326).
  - Promote-partial is consistently 55, with 54 only if transient (l.197, l.302, l.325).
  - 45 and 46 are stated for the new paths (l.308). §5 has no row for 45 or 46, which are covered by "as today"; acceptable.
  - **Gap:** none for codes. The ordering gaps are J-06 and J-12.
- **§2.1 against §3.**
  - Every switch combination has a static case (l.288).
  - The `-SkipBuild` restart path has 25, 27, 25, 45 and 58 e2e cases (l.289). The 45 case is unbuildable as written (J-05).
- **§2.3/§2.4 against the hooks and the contract.**
  - The contract (l.266) is complete for the script's reads, including `AFLDB_RR_LEDGER_SHA_AT_GATE`, `AFLDB_PF_*` (with
    `AFLDB_PF_FAILS`/`PREPS` used by the reused revalidation) and `AFLDB_SD_*`.
  - The hook list (l.286) lacks any build or admission hook, which J-01 option A or B must settle.
- **§2.2 item 1 and §2.3 8.3 against the static rules.** The gate's sudo-free message and the payload rules agree. The script
  rule does not (J-02).
- **§2.4 cleanup against the trap assertion.** Consistent for the payload; the sourced script is uncovered (J-08).
- **§6 against §2.2 item 11.** L0, L2 and the gate agree on `check-ignore`. The exit-code semantics and the tracked case are
  open (J-09).
- **Rehearsal (§7.2) against the script.**
  - The table covers every contract input.
  - PID mode keeps `release.mjs` off the system manager for promote and status: `--pid` short-circuits
    `release.mjs:1657-1658` and `:2159`, and skips the unit audit at `:2197`.
  - Rollback's host gate reads the system manager for a unit that does not exist there. That is harmless: rollback only
    warns (`:295`).

## Smallest acceptance for rev 7 (proposed; run by the user)

1. Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`. It must show:
   - the script's single `sudo` invocation line and the single owner-command literal, with `:326`/`:356` byte-identical (J-02);
   - the per-kind payload sizes and the maximum's headroom ≥300 (J-10);
   - no `trap` in the script (J-08).
2. DEV host, fresh disposable workspace: `bash tests/sync-dev-remote.test.sh`. It must show:
   - the success case with `release: RELEASE READY`, `release: PROMOTED` and `release: STATUS PASS <new id>`, all from the
     real tool (J-01);
   - the all-hooks-unset success case with `release: HOST GATE PASS` and no `--host-state` (J-03);
   - promote-partial ending 55 with `current` = the new id (J-04);
   - the `-SkipBuild` conflict case ending 45 (J-05);
   - a 54 + changed-state case ending 54 (J-06).
3. `npx vitest run tests/deploy-release.test.ts`.

Files written by this review: this file only.
