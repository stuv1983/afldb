# AFLDB-ISSUE-392 — DEV on the release route (plan)

**Status: APPROVED FOR IMPLEMENTATION, rev 7.2, 10 Dec 2026.** Owner decisions D-392-1 to D-392-8 were APPROVED as recommended (§8). Owner, 10 Dec: "Amend the runbook to rev 7. Resolve J-01 using option B, consistent with D-392-8. Resolve J-02 and all actionable LOW and INFO findings. Proceed directly to implementation, using the existing orchestrator launch review."

**Rev 7** applies the rev 6 plan review (`plan-review/REVIEW-rev6.md`, PASS-WITH-MED: 0 CRIT, 0 HIGH, 2 MED, 10 LOW, 1 INFO). J-01 is resolved with the reviewer's option B (a named test-only build hook under D-392-8); J-02 redefines the script's `sudo` rule on invocation forms. No design change and no new owner decision. Mapping in §11. Rev 7 is the implementation contract; its launch review is `plan-review/REVIEW-rev7-launch.md`.

**Rev 6** applies the rev 5 plan review (`plan-review/REVIEW-rev5.md`, PASS-WITH-MED: 0 CRIT, 0 HIGH, 4 MED, 5 LOW, 1 INFO). That review was launched on Fable and switched to Opus 5.5 after its first tool call, as all four ISSUE-392 reviews have been. Rev 6 does not change the design and adds no owner decision. Mapping in §11.

**Rev 5** folds in the points from the second rev 3 review (`plan-review/REVIEW-rev3-fable.md`) that rev 4 did not cover. That review was requested on Fable, but a system notice switched it to Opus 5.5 after its first tool call. Its verdict was BLOCKED, with G-01 graded HIGH. Rev 5 does not change the design. Mapping in §11.

Reviews so far:
- **Rev 2:** BLOCKED (`plan-review/REVIEW-rev2.md`).
- **Rev 3:** PASS-WITH-MED, with no CRIT or HIGH open (`plan-review/REVIEW-rev3.md`).
  - The reviewer started on Fable and a notice partway through identified Opus.
  - It found 6 MED (G-01 to G-06), 4 LOW and 1 INFO.
  - It reported partial closure for F-01, F-02, F-10, F-16 and F-17.
  - Its view: rev 4 needs no further reviewer pass unless it changes the design beyond those fixes.

Rev 4 applied all of them (mapping in §11) without changing the design. The owner asked for the review to run on Fable. The Fable-only re-run was again switched to Opus mid-run; rev 5 takes in what it found that rev 4 did not cover. No review has yet run fully on Fable.

Rev 6 and earlier were planning only. Rev 7 is implemented on branch `claude/issue-392-dev-release-route` (in progress at the launch review); no live DEV or production change is part of the implementation (§6 needs the merged revision and owner sudo).

Base: `main` = `origin/main` `804da834`. The authoritative issue entry is AFLDB-ISSUE-392 in `issues.md`. ISSUE-391 and the remaining ISSUE-388 items stay on hold.

## 0. Goal and contract

The contract:
- **Build:** a DEV deploy builds its candidate **outside** the serving tree.
- **Switch:** DEV moves to the candidate **only after** the build and the candidate checks pass.
- **Failed, interrupted or refused build:** the serving build, its static assets and its ability to restart workers stay exactly as they were.
- **Failure after the switch:** DEV returns to the release that was serving before the run, whenever that is safe (no migration in this run). Otherwise the run stops and prints recovery commands that match the actual state.

The smallest change is to reuse ISSUE-329's production release route:

- **`deploy/release.mjs` is not changed.** It already accepts:
  - `build --afldb-env development` (`release.mjs:1457-1458`);
  - `--root`, `--url`, `--unit`, `--pid`, `--host-state`, `--smoke-port`, `--window-min`, `--to` and `--confirm-restart-invocation`;
  - the site-design recording and checks (ISSUE-388).

  If implementation shows it must change, stop and amend this plan, because production uses it.
- **`deploy/afldb.service.d/release-route.conf`** keeps its `[Service]` lines. Only its header comment changes.
- **Where each part runs:**
  - The ISSUE-339 deploy gate stays in the SSH payload and gains route checks.
  - The build, promote, restart, post-switch checks and recovery run from a new committed script, `deploy/sync-dev-release.sh`. It is read as the **committed blob at the pinned revision** (§2.4).
  - The pinned checkout, the migration binding, the ISSUE-388 site-design gate and the respawn restart are reused.

## 1. Evidence carried forward (not repeated)

- **Mechanism:** `next build` cleans `.next`, except `cache`, `dev`, `lock` and `trace`, before it compiles (`node_modules/next/dist/build/index.js:623-624`). Today `sync-dev.ps1:415` runs `npm run build` in the live checkout.
- **Reproduction** (10 Dec, owner-authorised, DEV loopback; evidence in `issues/closed/AFLDB-ISSUE-392-evidence/rehearsal-20261210/`):
  - all 220 `/_next/static` assets went from 200 to 500;
  - a worker killed with SIGKILL could not restart (`ERR_MODULE_NOT_FOUND …/.next/standalone/server.js`);
  - health stayed 200 throughout.
- **Production design and proof:** `issues/closed/AFLDB-ISSUE-329.md`; `docs/deployment.md` §3a, §3b and §11.
- **Restart semantics, verified (review I-4):**
  - every start re-resolves `WorkingDirectory=…/current`;
  - workers re-fork from paths relative to the release they started in (`server-cluster.mjs:165, 226`);
  - a worker stopped with SIGTERM is not re-forked (`:95`).
- **Build isolation:** a release build writes only under `<root>/builds/` until one final `rename(2)` into `<root>/releases/` (`release.mjs:1485-1625`).

## 2. Proposed DEV deploy flow

### 2.1 Unchanged prefix, and the allowed switch combinations

The run starts as today:
1. fetch;
2. the deploy gate (with §2.2);
3. switch to the branch and fast-forward to the pin;
4. revalidate the checkout (42);
5. `npm ci` in the checkout (migrations, settle timers and the resolver still run from the checkout);
6. migrate, then check parity (44);
7. the site-design gate (48);
8. the pinned-resolution proof (50).

**Switch rules (G-06)**, enforced on the workstation before anything is sent:

- **A building run** (no `-SkipBuild`) refuses `-SkipRestart` and `-SkipHealth`. A promote must always be followed, in the same run, by a restart and every check. D-392-2 depends on that.
- **A `-SkipBuild` run** never promotes and never rolls back:
  - with a restart, it keeps the payload's own readiness (and the `-Issue107Gate` worker check);
  - its reported build identity is `current`'s `release.json` `buildId`. **One rule for every `-SkipBuild` run, migration-only included** (rev 7, J-11): the payload reads `"$AFLDB_RR_ROOT/current/release.json"` `buildId` with `node -e` and never reads the checkout's `.next`. Before L1 (no `current`), it prints an INFO line instead. The `serving BUILD_ID (not rebuilt):` string is kept.
- **A `-SkipBuild` run with a restart** (rev 5, review G-08/G-01):
  - The payload first calls `afldb_pf_revalidate_before_restart` (**45**: approval window and running jobs), as `sync-dev.ps1:428-429` does today (rev 6, H-01).
  - Then it calls `rc=0; afldb_rr_restart || rc=$?; [ "$rc" -eq 0 ] || exit "$rc"`, then the payload's readiness (21–28 stay the exit code), then `status --expect <current>`.
  - A failed `status` there exits **58**, "post-restart status failed (no build; nothing to roll back)" (rev 6, H-06).
  - No recovery runs: `AFLDB_RR_PROMOTED` is never set.
- **The ISSUE-346 migration-only route** (`-SkipBuild -SkipRestart`) is unchanged.
- **Host gate and `verify <current>`** (§2.2 items 3 and 4) run only in runs that build or restart. A migration-only run skips them, so an apt window cannot block a run that never restarts (rev 5, G-08).
- **`-Issue107Gate`** keeps its existing refusal of skips (`sync-dev.ps1:196`). In a building run, its worker/pool check moves into the script and runs after readiness.

### 2.2 Deploy gate additions (assess and execute; read-only)

These run in the payload, before the checkout moves.

**Release tooling from the commit object, not the working tree** (rev 5, review G-02):
- After the fetch, the gate extracts `git archive "$AFLDB_PF_TARGET_REV" deploy/release.mjs tools/build/env-in-standalone.mjs` into a private `mktemp -d` directory (`AFLDB_RR_TOOLS`, exported). `release.mjs` imports the second file.
- **Every** `release.mjs` call made by the gate or the script runs from that copy, through the `afldb_rr_release` wrapper (§2.3).
- So the gate executes no working-tree code, which keeps the ISSUE-339 principle (`sync-dev-remote.sh:305-306`). Only the existing ISSUE-388 `site-design-gate` step, which runs after the move, keeps its current invocation.
- If extraction fails, the gate FAILs with 40.

Item 9 stays as a second line of defence.

1. **Route state.** Read the MainPID and its `/proc/<pid>/cwd`. Compare against `realpath "<root>/releases"` and `realpath "<root>/current"` (G-10b). Four outcomes:
   - **cwd equals `current`:** PASS.
   - **cwd is under `releases/` but is not `current`:** FAIL, "restart pending: `release.mjs status`, then respawn and `status --expect`, or `rollback --attended`".
   - **no MainPID** (the unit is failed or stopped): FAIL, "no MainPID: owner restart required (docs/deployment.md §3, 'no MainPID')" (G-07). **The payload never contains the word `sudo`** (rev 6, H-04): `sync-dev.ps1` ships the whole helper (`:277-281, 291`), and `tests/sync-dev-static.test.ps1:326` and `:356` must stay byte-identical. The exact owner command is printed only by `sync-dev-release.sh` and documented in `docs/deployment.md` §3.
   - **cwd is not under `releases/`:** FAIL, "DEV is not on the release route (runbook §6 L1–L2)".

   A migration-only run skips this item (F-05, D-392-4).
2. **Current was verified.** Read `<root>/events.log` in order:
   - Take the last *opening* event for the id `current` names. Opening events are:
     - `promote`;
     - `"op":"rollback"`, matched exactly so that `rollback-start` never matches (G-07);
     - `adopt` with `setCurrent: true` (`release.mjs:2411-2412`); L1 writes no other event.
   - **No opening event at all: FAIL** (rev 5), with the message "no promote/rollback/adopt event names `<id>`: `rollback --attended --to <verified id>`, restart, `status --expect`" (rev 6, H-06). Never suggest `status --expect <id>` here: `promote` and `rollback` both refuse an id that is already current (`release.mjs:1973, 2036`), so that advice would loop.
   - A `status-pass` for that id must come **after** the opening event. Order is checked, not substring presence, unlike `everPassed` (`release.mjs:2013-2020`).
   - Opening event present but no later `status-pass`: FAIL, "current was never verified; `status --expect <id>`".
   - Tests:
     - `adopt` followed by `status-pass`: PASS.
     - `adopt` alone: FAIL.
     - `promote` without `status-pass`: FAIL.
     - `rollback-start` followed by `status-pass`: does not count as an opening event.
3. **Recoverable artifact.** `release.mjs verify <current>` replaces the `-ArtifactArchive` tar check (`sync-dev-remote.sh:760-786`). `-ArtifactArchive` is then ignored, with an INFO line.
4. **Release host gate.** `release.mjs host-gate --mode promote --window-min 120 --unit "$AFLDB_PF_SERVICE"` (F-11, F-19). The extra allowance over promote's own 90 minutes may still be shorter than a slow cold build. Such a case refuses safely at promote (53) (G-11).
5. **Build admission:**
   - free space on the release root's filesystem of at least `-MinFreeGiB`;
   - for a building run, MemAvailable of at least 3,300 MiB (release admission is 3,200 MB, `release.mjs:77`);
   - migration-only runs keep 2,100 MiB.
6. **Names `.env` must not define, and tracing it must set.** One `node -e` check using `util.parseEnv`, which counts a name with an empty value as defined (as `release.mjs:1492` does).
   - `.env` must not define `AFLDB_SITE_DESIGN`, `AFLDB_SITE_DESIGN_ALLOW_UNREADY` or `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` (F-12).
   - For a building run, `AFLDB_TRACE_REQUESTS` must equal `on` (G-04). Without it, readiness cannot see `x-afldb-build` and would always fail with 21.
   - `parseEnv` needs Node 20.12, but the gate's floor is 20.9. Any node error is a FAIL, never a pass (G-10f).
7. **Release script at the pin (G-03).**
   - Read `git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh"`.
   - FAIL if the blob is absent or empty, or if its `AFLDB_RR_API=<n>` line differs from the payload's expected API number. Exit 40, with the checkout unmoved.
8. **Node for the release tool (G-10a).** The gate exports the unit's `ExecStart` interpreter as the global `AFLDB_RR_NODE`. Today `unit_node` is `local`, at `sync-dev-remote.sh:790, 912`.
9. **Tracked edits to the switch's own files (G-03).** Even under `-AllowDirtyServer`, FAIL on any tracked modification of `deploy/release.mjs`, `tools/build/env-in-standalone.mjs` or `deploy/sync-dev-release.sh`. The gate and the switch now run them.
10. **Retained releases.** INFO line with their count and total size, **plus the size of `builds/`** (rev 6, H-10): failed builds keep their workspace with source and logs (`release.mjs:1631-1637`) (D-392-5).
11. **Route tripwire** (rev 5, review G-09). After L2, the checkout holds an untracked marker, `.afldb-release-route`.
    - The new allowlist (`afldb_is_known_operational_artifact`, `sync-dev-remote.sh:4-17`) accepts it.
    - The **pre-392** classifier blocks it as an unknown untracked path (`:19-84`). So a stale pre-392 `sync-dev.ps1` FAILs its gate instead of building in place and exiting 0 on the old `current`.
    - The new gate FAILs a building or restarting run if the marker is **absent** while MainPID runs under `<root>/releases/`.
    - `-AllowDirtyServer` would bypass the old classifier. That residual is documented, and the switch is never used for routine deploys.
    - **The marker must never be ignored by Git** (rev 6, H-08). The classifier lists untracked files with `--untracked-files=normal` (`sync-dev-remote.sh:27`), so an ignore rule (`.git/info/exclude`, a global `core.excludesFile`, a future `.gitignore` entry) would silently disable the tripwire. The new gate FAILs if the marker is present but `git check-ignore -q .afldb-release-route` succeeds. L0 and L2 run the same check, and a static assertion proves the repository `.gitignore` does not match the name.
    - **Rev 7 (J-09):** any `check-ignore` exit other than 1 (0 = ignored, 128 = error) is a FAIL, never a pass. The gate also FAILs if the marker is tracked: `git cat-file -e "$AFLDB_PF_TARGET_REV:.afldb-release-route"` must fail, and `git ls-files --error-unmatch .afldb-release-route` must fail in the checkout. A static assertion checks that the repository does not track the name.

After the gate step, the payload (not the gate function) sets `AFLDB_RR_LEDGER_SHA_AT_GATE="$AFLDB_PF_LEDGER_SHA"` and marks it `readonly`. `AFLDB_PF_LEDGER_SHA` is assigned only at `sync-dev-remote.sh:953`, and the unit tests call the gate repeatedly, so the snapshot cannot live inside the gate function (F-03, G-10d).

**Ordering before the gate (rev 7, J-12, J-08).** The gate itself reads hooks (the wrapper's `--host-state`, `afldb_service_state`) and calls `afldb_rr_release`, which returns 2 on an empty input. So, **before** the gate step, the payload:
- unsets every test-only hook (§3) and `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`, on or beside the existing clock-hook unset line (`sync-dev.ps1:331`), which the e2e harness rewrites to inject hooks;
- assigns the §2.4 table values (`AFLDB_RR_ROOT`, `AFLDB_RR_HEALTH_BASE`, …);
- assigns `AFLDB_RR_TOOLS=''`, so the EXIT handler never meets an unset name.

A static assertion checks that order.

### 2.3 Build, switch, check and recover (`deploy/sync-dev-release.sh`)

**Bash rules (G-01). Every one is enforced by a static test.**

- **No `exit` anywhere in the file.** Every function returns a status.
- **Capture idiom:** `rc=0; afldb_rr_<step> || rc=$?`, or `if afldb_rr_<step>; then :; else rc=$?; …; fi`. Never `if !` followed by `$?`: that `$?` is 0.
- **No reliance on errexit.** Errexit and the ERR trap are off inside a function called in a condition. So every fallible command carries an explicit `|| return <code>`, including `local x; x="$(cmd)" || return …`.
- **No unguarded command after promote.** `afldb_rr_deploy` calls each step only in the guarded form.
- **Hook references** are always `${NAME:-…}` or `${NAME:+…}`. `set -u` is **not** suppressed inside conditions, and real runs have every hook unset.
- **Only the payload exits.** It runs `rc=0; afldb_rr_deploy || rc=$?`, then the preserved-state check, then `exit "$rc"` (rev 6, H-01):
  - when `rc` is 0, `afldb_pf_verify_preserved` must pass, otherwise the exit is **46**, as `sync-dev.ps1:497` does today;
  - when `rc` is 54, it runs as well and prints its result, but 54 stays the exit code.
  - **Exact payload text** (rev 7, J-06), so the payload's ERR trap cannot turn the 54 path into 46, asserted statically:
    `if [ "$rc" -eq 0 ]; then afldb_pf_verify_preserved || rc=$?; elif [ "$rc" -eq 54 ]; then afldb_pf_verify_preserved || echo "[deploy] preserved-state check failed after the automatic rollback; exit stays 54" >&2; fi; exit "$rc"`
- **No `trap` anywhere in the script** (rev 7, J-08). It is sourced into the payload, so any `trap … EXIT` would replace the payload's `afldb_pf_finish` handler. A static assertion enforces this.
- **Hooks are single executables** (rev 6, H-07). `AFLDB_RR_SYSTEMCTL` and `AFLDB_RR_JOURNALCTL` name one executable path, never a command with arguments. The rehearsal uses two-line wrapper scripts in `$W` (for example `exec systemctl --user "$@"`). That keeps every hook expansion quoted (`"${AFLDB_RR_SYSTEMCTL:-systemctl}" show …`); a quoted multi-word value would make the respawn's `Restart=` read fail with 23.
- **Every `afldb_rr_release` caller requires the tool's verdict line, not just exit 0** (rev 6, H-05): `VERIFY PASS`, `HOST GATE PASS` (`release.mjs:1651, 2296`), `RELEASE READY`, `PROMOTED`, `ROLLED BACK`, `STATUS PASS` (`:2006, 2061, 2233`), and `SITE DESIGN CHECK PASS <design>` (`:1159`, printed at `:1185`; rev 7, J-07). Exit 0 without the line is a failure.
  - **Rev 7 (J-07):** each verdict is matched as a whole-line prefix anchored to its id: `^release: STATUS PASS <id>$`, `^release: PROMOTED <id>;`, `^release: ROLLED BACK to <id> `, `^release: VERIFY PASS <id> `, `^release: RELEASE READY <id> ` (the id is parsed from that line), `^release: HOST GATE PASS$`, `^release: SITE DESIGN CHECK PASS <design>`. The captured output is echoed, so the operator still sees `release: FAIL …` lines. The CLI runs only when its own URL equals `argv[1]` (`:2486`), so a path through a symlink could otherwise make every call a silent no-op that "passes". `AFLDB_RR_TOOLS` is created as `"$(realpath -e "$(mktemp -d)")"` for the same reason.
- **The rules cover the whole call tree** (rev 5, review G-01). Errexit and the ERR trap are inert for every function reached from `if`/`||`, so every command in the `afldb_rr_*` call tree is checked explicitly. That includes the moved respawn's `kill "$pid" || return 25`. No `local x="$(…)"` masking.
- **No `cd`** anywhere in the script (rev 5, review I-D). `afldb_pf_env_value` and `afldb_pf_read_ledger` read `.env` relative to the cwd (`sync-dev-remote.sh:378, 448`), so a directory change would make the recovery ledger read fail and count as "applied" (55). A static assertion enforces this.
- **A write immediately before promote** (rev 5, review I-C). The script prints `[deploy] promoting <id>` just before step 5. With no pty (`sync-dev.ps1:557`), a session lost during the build ends the run with SIGPIPE at that write, **before** the link moves. The build's output is captured with `node … | tee` under `pipefail`, so a dead `tee` already turns the build into 52.
- **One wrapper for `release.mjs`** (rev 5, review G-10): `afldb_rr_release <command> …` runs `"$AFLDB_RR_NODE" "$AFLDB_RR_TOOLS/deploy/release.mjs" <command> --root "$AFLDB_RR_ROOT" …`.
  - It adds `--unit "$AFLDB_PF_SERVICE"` and `--url "$AFLDB_RR_HEALTH_BASE"` to the commands that read them: `promote`, `rollback`, `status`, `host-gate`.
  - It returns 2 if any of `AFLDB_RR_NODE`, `AFLDB_RR_TOOLS`, `AFLDB_RR_ROOT`, `AFLDB_PF_SERVICE` or `AFLDB_RR_HEALTH_BASE` is empty. `release.mjs`'s defaults name live DEV (`release.mjs:70, 81-82`), so a call that silently fell back to them is never possible.
  - It is defined in `deploy/sync-dev-remote.sh`, because the gate uses it too. A static assertion checks that `release.mjs` is invoked nowhere else in the gate or the script.

Every `release.mjs` call:
- goes through `afldb_rr_release`, which runs `"$AFLDB_RR_NODE" "$AFLDB_RR_TOOLS/deploy/release.mjs" …` (`resolveNode`, `release.mjs:1388-1399`);
- passes `--unit "$AFLDB_PF_SERVICE"` and `--root "$AFLDB_RR_ROOT"`;
- passes `--url "$AFLDB_RR_HEALTH_BASE"` on every `status` (G-05b).

Every `systemctl` and `journalctl` call goes through `${AFLDB_RR_SYSTEMCTL:-systemctl}` and `${AFLDB_RR_JOURNALCTL:-journalctl}`.

`--pid` and `--confirm-restart-invocation` are exclusive (G-05a):
- **Unit mode** (real DEV): pass `--confirm-restart-invocation`, never `--pid`.
- **PID mode** (`AFLDB_RR_PID_MODE` set; rehearsal only): pass `--pid <MainPID>`, never the confirmation. In PID mode `cmdStatus` reads no unit and skips the activation audit (`release.mjs:2099, 2103, 2197`), so the F-17 risk cannot arise there.
- **Both modes** (rev 5, review G-04):
  - Never pass `--host-state` to `status`. It replaces the live unit with the fixture's static InvocationID (`release.mjs:2193-2196`), which can only fail. `AFLDB_RR_HOST_STATE` goes only to `promote` and `host-gate`.
  - Re-read MainPID immediately before every `--pid` call.
  - In unit mode, an empty InvocationID after a restart is a restart failure (**25**). `--confirm-restart-invocation ''` is refused (`release.mjs:2130`).

**Steps:**

1. **Capture the pre-run release.** `AFLDB_RR_PRE_ID` = the id `current` names. The MainPID's cwd must equal `realpath` of that release. Otherwise the result is **57**, nothing is built, and the cause is printed (G-10g, F-14).
2. **Build the candidate.**
   - Command, through the wrapper: `AFLDB_SITE_DESIGN=<gated> afldb_rr_release build --checkout <ProjectDir> --revision <AFLDB_PF_TARGET_REV> --afldb-env development ${AFLDB_RR_SMOKE_PORT:+--smoke-port "$AFLDB_RR_SMOKE_PORT"}`.
   - The release id comes from the stdout line `release: RELEASE READY <id>`.
   - A non-zero exit, or no such line, gives **52**. Nothing is switched.
   - **Test-only build hook** (rev 7, J-01 option B; D-392-8). When `AFLDB_RR_BUILD_SHIM` is set (one executable path), the script runs `"${AFLDB_RR_BUILD_SHIM:-}" <the same build arguments>` instead of `afldb_rr_release build`, with the same output parsing, verdict rule and 52. It is inert unless set and is unset by every payload. The e2e shim (rev 7.1 K-03: it receives `--root` from the script, passes `--site-design "$AFLDB_SITE_DESIGN"` to `adopt`, uses a BUILD_ID unique per call because `publish` refuses an existing id, and its `RELEASE READY` line carries trailing text) writes the NEWBUILD tree into the checkout's ignored `.next/standalone`, runs the **real** `release.mjs adopt --checkout … --revision <pin> --afldb-env development` (which publishes without moving `current`: its event has `setCurrent: false`, so it is not an opening event, `release.mjs:2408-2413`), and prints `release: RELEASE READY <id>`. Everything after step 2 (verify, promote, restart, status, rollback) is the real tool. The real `release.mjs build` (V1–V7, boot smoke, admission) is proven by `tests/deploy-release.test.ts` and by rehearsal R1/R2, not by the e2e harness.
3. **Candidate checks.**
   - `release.json` `siteDesign.design` must equal the gated design, and `release.mjs verify <id>` must pass. Otherwise **51**, and nothing is switched.
   - `AFLDB_BUILT_BUILD_ID` is that `release.json`'s `buildId`. Nothing reads the checkout's `.next` (F-06).
4. **Pre-restart revalidation.** The existing `afldb_pf_revalidate_before_restart` (45), called in the guarded form.
5. **Promote.**
   - Command: `release.mjs promote <id> --attended --unit …`, with `--accept-site-design "$AFLDB_SD_ACCEPT"` **only when it is non-empty**. An empty value is refused at `release.mjs:1975-1976` (G-10c).
   - A refusal gives **53**, and nothing is switched.
   - **On any non-zero promote, re-read `current`** (rev 5, review G-13). Promote switches the links and **then** appends the event (`release.mjs:2001-2005`). An append failure, such as ENOSPC on DEV's 86%-full disk, exits non-zero with `current` already moved. If `current` ≠ `AFLDB_RR_PRE_ID`, **or the re-read itself fails**, set `AFLDB_RR_PROMOTED=1` and enter recovery with cause `promote-partial` (rev 6, H-03). Only a successful re-read showing the pre-run id gives 53.
   - **Expected outcome of `promote-partial`: 55, not 54** (rev 6, H-03). Recovery's `rollback` appends `rollback-start` **before** moving any link (`release.mjs:2056-2057`), and `event()` is a bare `appendFileSync` that throws (`:484-486`). So a persistent append failure (full disk, unwritable `events.log`) also fails the rollback, leaving `current` on the new, unverified release and MainPID still on the pre-run release (no restart happened). 54 is possible only if the append failure was transient.
   - From here on `AFLDB_RR_PROMOTED=1`. Recovery is entered **only** when that flag is set (G-06).
6. **Restart** (`afldb_rr_restart`).
   - Method: `AFLDB_RR_RESTART_METHOD`, either `respawn` or `auto`. `auto` tries `sudo -n systemctl restart` and falls back to respawn.
     - An empty or unknown method is refused with **25**, never defaulted (rev 5, G-11).
     - **`sudo` rule, defined on usage** (rev 7, J-02, replacing the rev 5 "exactly once" text): exactly **one** line in the script has `sudo` in command position, `sudo -n systemctl restart "$AFLDB_PF_SERVICE"`, inside the branch guarded by `[[ "$AFLDB_RR_RESTART_METHOD" == auto ]]`; never `/usr/bin/sudo`. Every other occurrence of `sudo` lies inside **one** single-quoted `printf` format literal, the owner-command line of §2.3 8.3 item 3, asserted by exact text. A static assertion enforces both; the failing `sudo` stub in every e2e respawn case remains the behavioural proof.
   - Before any `kill`, refuse to signal a PID whose cwd is not under `realpath "<root>/releases"` (F-09, G-10b).
   - Record the new `InvocationID` (unit mode) or MainPID.
   - Failure codes 23, 24 and 25 are returned as values, not exited on.
7. **Post-switch checks.** All are guarded, in this order:
   1. `afldb_wait_for_readiness` against `$AFLDB_RR_HEALTH_URL`, with `$AFLDB_RR_READY_TIMEOUT`, `$AFLDB_RR_READY_INTERVAL` and the expected BUILD_ID (returns 21, 22, 26, 27 or 28). The gate guarantees tracing.
   2. With `-Issue107Gate`, the worker/pool check moved from `sync-dev.ps1:474-476`.
   3. `status --expect <id>`, with the unit-mode confirmation (F-17).
   4. `site-design-check --expect-build` (49), when `-SiteDesignPlayer` was given, as today. Through the wrapper it also carries `--url "$AFLDB_SD_URL"`; the extra `--root` is accepted and ignored (`release.mjs:2449-2456`).
8. **Recovery** (`afldb_rr_recover <cause>`). It runs only if `AFLDB_RR_PROMOTED=1` and a step in 6–7 failed.
   1. **Did a migration run?** Re-read the ledger with `afldb_pf_read_ledger` and compare its hash with `AFLDB_RR_LEDGER_SHA_AT_GATE`. If the read fails, treat it as "applied" (F-03).
   2. **No migration:**
      - First, `rollback --attended --to "$AFLDB_RR_PRE_ID"`. That moves `current` before `previous` (`release.mjs:2057-2058`), and its host gate never refuses (F-04).
      - Then restart (step 6), readiness against the pre-run BUILD_ID, and `status --expect "$AFLDB_RR_PRE_ID"`, with the recovery restart's own confirmation in unit mode (G-08).
      - **Rev 5 refinements** (review G-12), which avoid turning a recoverable state into 55:
        - Skip the recovery restart when MainPID's cwd is already `realpath` of the pre-run release. That happens after a 23, an `after-switch` fault, or a partial promote that never restarted. Go straight to readiness and `status`. **In that case pass no `--confirm-restart-invocation`** (rev 6, H-06): there is no recovery restart, the rollback event's window holds the same InvocationID, and `auditActivation` then reports no restart (`release.mjs:2103-2107`). Never pass an empty value (`:2130`).
        - When MainPID is 0 and ActiveState is `activating` (systemd's own auto-restart, `RestartSec=5`, `afldb.service:91-92`), wait up to 30 s for a MainPID, instead of exiting 24 as `sync-dev.ps1:442` does today.
        - A release that crash-loops usually reaches `StartLimitBurst=5` within 120 s (`afldb.service:15-16`) before readiness times out. 55 with the owner-sudo line is therefore the **expected** outcome for that case, and §5 says so.
      - If all pass: **54**. The output prints the cause code, names `previous` as the failed release, and warns that a bare `rollback` would go to it (F-14).
        - When the cause is 49, the output also says that the failed release has a `status-pass` in `events.log` (written at step 7.3, before the design check), so `everPassed` is true for it (rev 5, review I-A).
      - Any failure here gives **55**.
   3. **Migration applied, or recovery failed: 55.** The printed commands depend on the state at that moment (F-04), and are **numbered and printed in this order** (rev 6, H-06, H-03):
      1. if the cause is `promote-partial`: free disk space (or repair `events.log`) first;
      2. if `current` ≠ the pre-run id: decide the target and switch the link, `rollback --attended --to <pre id> [--ledger-head <name>]`, with the ISSUE-257/§11 caveat when a migration ran;
      3. if the unit is `failed` or inactive: **owner** `sudo systemctl reset-failed <service> && sudo systemctl start <service>` (printed by this script only, never in the payload; H-04). Rev 7 (J-02): the command is built from `$AFLDB_PF_SERVICE` through the single owner-command `printf` literal, never a hardcoded `afldb`. In PID mode (rehearsal) the script prints the `systemctl --user reset-failed <service> && systemctl --user start <service>` form instead, which needs no owner;
      4. otherwise, when MainPID is running but not in the pre-run release (rev 7.2, rehearsal R3b finding F-001): once `current` names the release that should serve, respawn the service on it, `kill <MainPID>` (systemd `Restart=always` starts it in `current`), and wait for a new MainPID. Without it, step 5 fails, because the service still runs the failed release after the link rollback;
      5. in every case: `status --expect <the id that should serve>`.

      Whenever `current` names an unverified release, the output also says, as one fixed literal (rev 7, J-12): `[deploy] do not restart before the rollback: current names an unverified release`. Starting the unit first would activate the failed or crash-looping release. The static and e2e tests assert this exact string.

   **Rationale for no `--ledger-head` when no migration ran (I-6):** the target is exactly the release that served this schema before the run (`release.mjs:343-346`).

### 2.4 Where the code lives, and how it is loaded (F-02, I-1, G-03, G-06)

**The payload.** It is built from `deploy/sync-dev.ps1` plus `deploy/sync-dev-remote.sh`. It holds:
- the gate and its additions (§2.2), the checkout, install, migration, site-design gate and pin proof (as today);
- the switch rules (§2.1);
- in a `-SkipBuild` run with a restart: the 45 check, the call to the script's `afldb_rr_restart` (the script is loaded in these runs too), its own readiness and the `status` (58);
- the preserved-state check (46) after the script returns (H-01).

**Lines that leave `sync-dev.ps1` (G-06):**
- the in-place build and identity capture, `:412-426` (D-392-4);
- the restart block, `:428-472`;
- the status, `-Issue107Gate` check, readiness and site-design-check lines, `:473-496`, when the run builds.

A static assertion proves that a building payload has none of these **call forms** outside the loaded script (rev 6, H-04): `afldb_wait_for_readiness` followed by an argument at line start, `site-design-check --url`, `kill "`, `systemctl restart`, `--property Restart`. It is never defined on bare words: `afldb_wait_for_readiness` is defined in the shipped helper (`sync-dev-remote.sh:251`), and the gate's own messages say "restart".

**Loading the script (G-03).** After `afldb_pf_revalidate_checkout`, the payload runs, each step guarded (rev 7, J-13): `f="$(mktemp)" || exit 56; git cat-file blob "$AFLDB_PF_TARGET_REV:deploy/sync-dev-release.sh" > "$f" || { rm -f -- "$f"; exit 56; }; . "$f" || { rm -f -- "$f"; exit 56; }; rm -f -- "$f"`. The worktree copy is never used. The temp file is removed on the 56 path too (J-08).
- If the file cannot be read or sourced, or if `declare -F afldb_rr_deploy` fails, the run gives **56**. Nothing is built.
- The gate's API check (§2.2 item 7) has already ruled out a pin and workstation mismatch.
- `release.mjs` runs from the `git archive` copy in `AFLDB_RR_TOOLS` (rev 5, G-02). The resolver, migrations and the ISSUE-388 site-design gate keep running from the checkout, which is protected by §2.2 item 9. The "`release.mjs` only inside `afldb_rr_release`" static assertion therefore excludes that one payload step by name (`sync-dev.ps1:398`) (rev 6, H-10).
- `AFLDB_RR_TOOLS` is removed inside the existing `afldb_pf_finish` EXIT handler (`sync-dev.ps1:336`). **Never a second `trap … EXIT`** (rev 6, H-08): it would replace that handler and lose the `RESULT exit=` line that `tests/sync-dev-remote.test.sh:642` asserts. A static assertion counts exactly one `trap … EXIT` in the payload. **Rev 7 (J-08):** the cleanup line in `afldb_pf_finish`, after the `RESULT` printf, is `[[ -n "${AFLDB_RR_TOOLS:-}" && -d "$AFLDB_RR_TOOLS" ]] && rm -rf -- "$AFLDB_RR_TOOLS" || true`, so a migration-only run or an early gate failure (no extraction) never aborts the handler under `set -u`.

**Values the payload sets for the script.** All are single-quoted assignments in the payload (G-06, G-05b):

| Variable | Source |
|---|---|
| `AFLDB_RR_ROOT` | `-ReleaseRoot` (default `/home/arm/afldb-releases`; validated as an absolute Linux path, G-10e) |
| `AFLDB_RR_RESTART_METHOD` | `-RestartMethod` |
| `AFLDB_RR_HEALTH_URL` | `-HealthUrl` |
| `AFLDB_RR_HEALTH_BASE` | that URL without `/api/health` |
| `AFLDB_RR_READY_TIMEOUT`, `AFLDB_RR_READY_INTERVAL` | the readiness bounds |
| `AFLDB_RR_ISSUE107` | `-Issue107Gate` |
| `AFLDB_RR_API` | the expected API number |

These existing values are reused: `AFLDB_PF_*` (including the service name, the target revision and the branch), `AFLDB_SD_*`, the gate's exported `AFLDB_RR_NODE` and `AFLDB_RR_TOOLS`, and the payload's `readonly` `AFLDB_RR_LEDGER_SHA_AT_GATE`, which recovery reads (rev 6, H-07). This table plus those names is the script's **complete input contract** (rev 5, G-10); the script reads no other variable apart from the test hooks in §3.

**Keeping `sync-dev-remote.sh` clean.** No `AFLDB_RR_*` assignment is added at its top level. Otherwise the equivalence proof at `tests/sync-dev-static.test.ps1:286-288` would have to be extended (G-10d).

**Payload size** (rev 6, H-09). The limit is enforced at `sync-dev.ps1:515-517`: an oversize payload throws on the workstation before SSH, so a breach fails closed.
- Only **building** payloads may shrink, because they lose `:412-496`. Migration-only, assess and `-SkipBuild` payloads only grow, because the whole helper, with every gate addition, ships in every payload.
- Today's worst case is 20,468 characters (headroom 3,532; `issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-pr41-fixes.md:105`). The review estimates rev 6 leaves about 1,000–2,500 for building payloads and under 1,000 for the others.
- The static test computes the worst case as the **maximum** over {building, `-SkipBuild` + restart, migration-only, assess} × the existing worst-case inputs (`tests/sync-dev-static.test.ps1:253-275`), and asserts at most 24,000 with at least 300 spare on that maximum.
  - **Rev 7 (J-10):** per kind, the inputs are the worst case minus the switches the workstation refuses for that kind (no `-Issue107Gate` with `-SkipBuild`, `sync-dev.ps1:196`). The `-SkipBuild` + restart kind is generated for both `-RestartMethod` values. The test prints each kind's figure.
- **If the limit is breached, this is the fallback, and it needs a plan amendment, not improvisation:** move the route-state and current-verified logic into a committed helper read from the pin with `git cat-file blob`, the same trust basis as the release script.

**The `sudo` test, unchanged and not weakened (F-02, H-04).** `tests/sync-dev-static.test.ps1:326` ("a respawn deploy must not invoke or mention sudo") and `:356` (migration-only "must not contain: sudo") stay **byte-identical** and must pass. No payload text contains `sudo` (§2.2 item 1). Two checks back it:
- an end-to-end respawn case with a `sudo` stub on PATH that fails the test if it is ever called;
- a static check that a respawn payload sets `AFLDB_RR_RESTART_METHOD='respawn'`.

## 3. Proposed files

| File | Change |
|---|---|
| `deploy/sync-dev.ps1` | **Moved out:** the lines in §2.4, `:412-496` (building runs only). **Added:** load and call the script as in §2.4, and set the variables in its table; `-ReleaseRoot`, validated; the switch rules in §2.1; the building-run memory default; unset the test hooks and `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`. **Updated:** the exit-code table and header help (§4). |
| `deploy/sync-dev-remote.sh` | **Gate:** the additions in §2.2 (route state with 4 outcomes, the current-verified order rule, `verify`, `host-gate`, admission, `parseEnv`/tracing, the API marker, the tracked-edit refusal, the route tripwire, the exported `AFLDB_RR_NODE`). **Rev 5:** the `git archive` extraction into `AFLDB_RR_TOOLS` (G-02); the `afldb_rr_release` wrapper (G-10); `.afldb-release-route` added to `afldb_is_known_operational_artifact` (G-09). **Artifact check:** a release-mode branch in `afldb_pf_artifact_check`. **Hooks:** `afldb_service_state` and `afldb_readiness_diagnostics` (`:216-249`) use `${AFLDB_RR_SYSTEMCTL:-systemctl}` / `${AFLDB_RR_JOURNALCTL:-journalctl}`. No new top-level `AFLDB_RR_*` assignment. |
| `deploy/sync-dev-release.sh` (new; create it with `node .phaneslight/scripts/cli.js new-file`, per §15) | **Contents:** `AFLDB_RR_API=1`; `afldb_rr_deploy`; the guarded steps and recovery of §2.3; functions only, no `exit`. **Hooks** (inert unless set, all unset by every payload): `AFLDB_RR_SYSTEMCTL`, `AFLDB_RR_JOURNALCTL`, `AFLDB_RR_HOST_STATE` (passed as `--host-state`), `AFLDB_RR_FAULT` (`after-switch` or `after-restart`), `AFLDB_RR_SMOKE_PORT`, `AFLDB_RR_PID_MODE`, and **`AFLDB_RR_BUILD_SHIM`** (rev 7, J-01 option B: one executable run in place of `release.mjs build`, §2.3 step 2). **No fault that writes to the release root is added to the script** (J-04); promote-partial is injected by the e2e `systemctl` stub. **No `trap`** (J-08). |
| `deploy/afldb.service.d/release-route.conf` | Header comment only: "production **and DEV**", and remove "DEV … must not get this file". |
| `tests/sync-dev-static.test.ps1` | **New assertions:** <br>• gate additions present; <br>• no `npm run build` step; <br>• no checkout `.next/standalone/.next/BUILD_ID` read in any generated payload (F-06); <br>• the script is loaded with `git cat-file blob` only after `afldb_pf_revalidate_checkout`; <br>• a building payload has no readiness, site-design-check or restart text outside the script (G-06); <br>• the respawn payload sets `AFLDB_RR_RESTART_METHOD='respawn'`; <br>• the workstation refuses a building run with `-SkipRestart` or `-SkipHealth`; <br>• hooks are unset; <br>• worst-case payload at most 24,000 characters with at least 300 spare, taken as the **maximum** over building, `-SkipBuild` + restart, migration-only and assess payloads (H-09). <br>**Over `deploy/sync-dev-release.sh` (G-01):** <br>• every hook reference is a `${NAME:-` or `${NAME:+` form; <br>• no `exit`; <br>• no `if !` followed by `$?`; <br>• `AFLDB_RR_API=` present; <br>• no `cd` (I-D); <br>• `sudo` on usage (G-11, as redefined by rev 7 J-02 below); <br>• `release.mjs` invoked only inside `afldb_rr_release`, in both the gate and the script (G-10); <br>• `--host-state` never passed to `status` (G-04); <br>• `[deploy] promoting` printed before the promote call (I-C); <br>• **rev 6:** a building payload has `afldb_pf_verify_preserved` after the `afldb_rr_deploy` call (H-01); <br>• a `-SkipBuild` restart payload has `afldb_pf_revalidate_before_restart` before `afldb_rr_restart` (H-01); <br>• no payload contains `sudo`, and `:326` and `:356` are byte-identical to today (H-04); <br>• the call-form assertion of §2.4, never bare words (H-04); <br>• exactly one `trap … EXIT` in the payload (H-08); <br>• the repository `.gitignore` does not match `.afldb-release-route` (H-08); <br>• the "only inside the wrapper" assertion excludes the ISSUE-388 `site-design-gate` step by name (H-10); <br>• each `afldb_rr_release` caller checks for its verdict line (H-05); <br>• hook expansions are quoted single executables (H-07). <br>**Rev 7:** <br>• `sudo` on usage: exactly one command-position line `sudo -n systemctl restart "$AFLDB_PF_SERVICE"` inside the `auto` branch, every other `sudo` inside the single owner-command `printf` literal, asserted by exact text and printed by the test (J-02); <br>• no `trap` in the script (J-08); <br>• `afldb_pf_finish`'s `AFLDB_RR_TOOLS` cleanup in its guarded form, and `AFLDB_RR_TOOLS=''` before the gate (J-08); <br>• the exact J-06 preserved-state payload text; <br>• the repository does not track `.afldb-release-route`, and the gate's `check-ignore` treats any exit other than 1 as FAIL (J-09); <br>• the hook unset and the §2.4 table assignments precede the gate call (J-12); <br>• the fixed "do not restart" literal (J-12); <br>• the "no checkout `.next/standalone/.next/BUILD_ID` read" assertion covers every payload kind (J-11); <br>• `AFLDB_RR_BUILD_SHIM` is referenced only in its `${NAME:-}` form, is unset by every payload, and is the only alternative to the `build` call (J-01). <br>**Workstation switch rules (G-08):** one static case per combination in §2.1 (building + `-SkipRestart` refused; building + `-SkipHealth` refused; `-SkipBuild` + restart has no recovery path; migration-only skips host gate and `verify`). <br>**Rewrite (F-16):** <br>• `:134-202` (in-place build and design steps); <br>• `:228-236` (sudo and kill exactly once; the readiness bounds `120 2`/`90 3`, which now land in `AFLDB_RR_READY_*`); <br>• `:321-335` (respawn and sudo, see §2.4); <br>• `:356-361` and `:368` (the `built BUILD_ID:` and `serving BUILD_ID (not rebuilt)` strings); <br>• `:366` (migration-only payload content); <br>• `:356` (migration-only "must not contain: sudo"): **unchanged; must still pass** (H-04); <br>• `:286-288` (the helper-equivalence proof). |
| `tests/sync-dev-remote.test.sh` | **Harness (G-02; fixture made concrete in rev 5, corrected in rev 6 per H-02 so a real `status --expect` can pass):** <br>• the seed commits `deploy/sync-dev-release.sh` with `deploy/release.mjs`, `tools/build/env-in-standalone.mjs`, `deploy/afldb.service` (`resolveNode` reads it at the revision, `release.mjs:1468`) **and `deploy/server-cluster.mjs`** (`adopt` reads it at the revision, `:2386`; `build` copies it, `:1550`); <br>• the seed `afldb.service` has an `ExecStart` interpreter path that exists on no host, so `resolveNode` logs and uses `process.execPath` (`:1397-1398`) instead of refusing when the DEV host's pinned node differs (`:1390-1394`); <br>• the fake standalone tree holds `server.js` (`:2362`), `.next/BUILD_ID` and `.next/routes-manifest.json` = `{"headers":[]}` (no HSTS for `development`, `checkTransportFlag` `:669-675`); <br>• **a fake service replaces the `sleep 600` victim (`:476`):** a small Node HTTP server started with `cwd=$(realpath "$ROOT/current")`. It reads its BUILD_ID from its cwd, answers `/api/health` ok/ok and its own `_buildManifest.js` with 200 and anything else with 404, and sets `x-afldb-build` and `x-afldb-worker`. `status` probes with Node's own HTTP client (`:2170-2183`) and requires the MainPID's cwd to equal `realpath releases/<current>` (`:2165-2168`); this satisfies both; <br>• **the stateful `systemctl` stub emulates `Restart=always`:** when the MainPID dies, it starts a new fake service in the **then-current** `current`, with a new InvocationID, unless the case scripts `failed` or `activating`. It replaces the always-`active` stub (`:521-537`) and answers the multi-property `show`; <br>• `curl` is the real one, against the fake service; `journalctl` is stubbed; a **failing** `sudo` stub is on PATH; <br>• in the all-hooks-unset cases, a `pgrep` stub that finds nothing: without `--host-state`, promote reads the real host's apt processes (`:1723-1727`), which would flake during DEV's apt runs; <br>• the checkout fixture carries the `.afldb-release-route` marker; <br>• `verify`, `promote`, `rollback`, `status` and `host-gate` run the **real** `release.mjs` against a temporary `AFLDB_RR_ROOT`, populated by the real `adopt` of the fake tree; <br>• `--host-state` (promote and host-gate only) is a fixture whose `units[<svc>].invocationId` equals the stub's; <br>• only `build` is modelled, **by the `AFLDB_RR_BUILD_SHIM` hook** (rev 7, J-01 option B): a shim script that writes the NEWBUILD tree into the checkout's ignored `.next/standalone`, runs the real `release.mjs adopt` and prints `release: RELEASE READY <id>`; <br>• **setup** (rev 7, J-01): after the real `adopt` of id0, the harness starts the fake service in `current` and runs a real `status --expect <id0>`, so the opening `status-pass` exists for gate item 2; <br>• **`systemctl` stub call forms** (rev 7, J-03): `is-active` answers per unit (the apt units `inactive`, the service unit scripted); both `show --property X --value` and `show -p X --value` syntaxes, plus the multi-property `show`; `MemoryCurrent`; `list-timers … -o json` answers `[]`. It starts the fake service with `setsid` and `</dev/null >"$E2E/svc.log" 2>&1`, so no command substitution holds its pipe; <br>• **short readiness bounds** for the e2e payload (J-13), so timeout cases do not take 120 s. <br>**Acceptance (H-02):** the success case shows `STATUS PASS <new id>` from the real `release.mjs`; a 54 case shows `ROLLED BACK` to the pre id followed by `STATUS PASS <pre id>`. No case stubs `status` or passes `--no-live`. <br>**Cases ending in 54** (real stubbed failures, F-01). Each asserts `readlink $ROOT/current` equals the pre id, a `rollback` event with that id in `events.log`, and the **printed cause code**: <br>• MainPID never changes (25); <br>• unit `failed` during the respawn wait (25); <br>• readiness timeout (27); <br>• BUILD_ID mismatch (22); <br>• `status --expect` FAIL; <br>• `site-design-check` FAIL (49); <br>• the `after-switch` and `after-restart` hooks; <br>• `after-switch` fault: recovery skips the restart because MainPID already runs the pre-run release (G-12); <br>• MainPID 0 with ActiveState `activating` during recovery: bounded wait, then 54 (G-12). <br>**Cases ending in 55:** <br>• the same failure with the **real parity step** after a migration, and no rollback (F-03); <br>• unit `failed` after the link rollback, printing the owner `sudo` command from the script, with its commands in the §2.3 8.3 order (F-04, H-06); <br>• the release crash-loops to `StartLimitBurst` during recovery (G-12); <br>• **promote-partial (moved from the 54 list in rev 6, H-03):** `events.log` replaced by a directory or made read-only (the harness is non-root), so promote moves the link and then fails. Assert `readlink current` = the new id, MainPID unchanged (no restart), printed cause `promote-partial`, and the printed commands in the order free space, `rollback --attended --to <pre>`, `status --expect <pre>`, with the "do not restart before the rollback" line. **Injection point (rev 7, J-04):** the e2e `systemctl` stub arms the fault on promote's own live read (`show -p MainPID --value`, `release.mjs:1988` → `:1658`), once, only when the shim's flag file exists (the shim touches it after its `adopt`; option B writes no `build-pass`, rev 7.1 K-01a) and a one-shot flag file is absent. `release: RELEASE READY` appears and `release: PROMOTED` does not. <br>**`-SkipBuild` restart cases (rev 5, G-01 HIGH example; extended in rev 6):** <br>• the respawn's MainPID never changes → exit **25**; <br>• readiness times out → exit **27**; <br>• empty InvocationID after the restart (unit mode) → **25** (G-04); <br>• a conflict that appears after the gate → **45**, MainPID unchanged, no `kill` (H-01; rev 7, J-05: the window-in-the-past form ends 40 at the gate, so instead the stub `npm run db:migrate` touches a flag file, after `afldb_pf_revalidate_before_migration` has passed, and the `systemctl list-units` stub then reports a running `afldb-settle-afl-api.service`; rev 7.1 K-01b: a flag from `npm ci` would end 43); <br>• `status --expect <current>` fails → **58** (H-06). <br>**Preserved state (H-01):** the success case still asserts `PASS preserved state after deploy`; a building case with a changed stash list ends **46**; a 54 case with a changed stash list still ends **54** and prints the preserved-state line (rev 7, J-06). <br>**Silent no-op (H-05):** one case with `TMPDIR` pointing to a symlinked directory: the gate and every `afldb_rr_release` call still produce their verdict lines, or the run fails; it never passes silently. <br>**Tripwire ignored (H-08):** the marker present but listed in `.git/info/exclude` → gate FAIL. <br>**Tripwire tracked (rev 7, J-09):** the marker committed at the pin → gate FAIL. <br>Proof that these bite: in a scratch copy, reintroduce `if ! f; then rc=$?`; both cases must then fail. <br>**Every respawn case** (including 54 and 55) has the failing `sudo` stub on PATH, so the recovery restart is covered too (G-11). <br>**All hooks unset except the build shim (G-01; rev 7.1 K-02):** one success case and one 54 case with every hook unset except `AFLDB_RR_BUILD_SHIM` (the harness rewrites the payload's unset line minus that one name; stubs reached only through `PATH`, no `--host-state`). **Fully unhooked (K-02):** one case with the payload's unset line unmodified expects **52** (the real `release.mjs build` cannot build the seed), with `build-start` and no `promote` in `events.log` and `current` = id0. Together every hook reference runs unset at least once; the first fully unhooked run to reach promote is L3. <br>**Other outcomes:** <br>• build fails → 52, with no promote call; <br>• design mismatch → 51; <br>• promote refuses → 53; <br>• step-1 refusal → 57; <br>• a respawn case with a failing `sudo` stub (F-02); <br>• the PID guard refuses outside `releases/` (F-09); <br>• a `-SkipBuild` run with a failing restart → no rollback (G-06). <br>**Gate cases:** <br>• the 4 route-state outcomes; <br>• current-verified after `adopt`, after `promote` without `status-pass`, and with `rollback-start` present (G-07); <br>• `.env` defining each forbidden name, including empty values (F-12); <br>• tracing off in a building run (G-04); <br>• API-marker mismatch → 40 with the checkout unmoved (G-03); <br>• `-AllowDirtyServer` with a locally edited `deploy/sync-dev-release.sh` → FAIL; <br>• `AFLDB_PF_ALLOW_DIRTY=1` with a tracked edit to `deploy/release.mjs` that writes a marker file: the gate FAILs, and the marker is **absent** (the edited copy never ran; G-02); <br>• the route tripwire absent while MainPID runs under `releases/` → FAIL (G-09); <br>• adopt + `status-pass` → PASS; adopt alone → FAIL; no opening event → FAIL (G-07); <br>• migration-only run exempt from the route check, the host gate and `verify` (G-08). <br>**Rewrite (F-16 and the second review's G-03):** every e2e case that assumes the in-place build or must now get past the route gate: <br>• the `npm run build` assertions `:650-651` and `:646-659`, **keeping `:653`'s `PASS preserved state after deploy`** (H-01); <br>• the `RESULT exit=` assertion `:642` stays and must pass (H-08); <br>• `e2e_untouched`'s `.next/standalone` BUILD_ID, `:631`; <br>• `PREP recoverable application artifact`, `:689`; <br>• every case expected to reach 44, 48 or 50 (it now needs the release-root fixture, or it stops at 40); <br>• the ISSUE-346 full deploy, `:1140`, and the other ISSUE-346 cases; <br>• the ISSUE-388 build, 49 and 51 cases, `:1149-1155`. |
| `docs/deployment.md` | **§3** (DEV routine deploy): the new flow, the switch rules, exit codes, the rerun after 52 (§5), "apply migrations first" (F-07), and replace `:65-73` and `:172-174` (F-06). **Rev 7 (J-12):** a "no MainPID" paragraph, the target of the gate message, with the owner command. **ISSUE-390:** never redirect `sync-dev.ps1` streams in PowerShell (the native `ssh` call is now guarded, but the rule stays). <br>**§3a:** "production and DEV"; the DEV `--attended` exception and its residual (D-392-2, F-05), **and that in unit mode the script passes `--confirm-restart-invocation` for the restart it made itself** (rev 7, J-13); the retention rule (D-392-5, I-2). <br>**§3b** DEV paragraph `:405-422`: no in-place replacement; 51 redefined; tracing required for building runs (G-04). <br>**Rev 5:** the `.afldb-release-route` tripwire, its creation at L2 and removal in the back-out, and the `-AllowDirtyServer` residual (G-09); crash-loop recovery ends 55 by design (G-12). <br>**§11:** DEV rollback with `release.mjs`, and `previous` after a 54 (F-14). |
| `issues/closed/AFLDB-ISSUE-392-evidence/rehearsal-route-<date>/` | The rehearsal script, logs and `SHA256SUMS` (§7.2). |
| `issues.md`, `IssuesIndex.md`, `CHANGELOG.md` | State and validation. Add the CHANGELOG entry only once DEV is on the route. |

**Not changed:** `deploy/release.mjs`, `deploy/afldb.service`, `deploy/server-cluster.mjs`, `tests/deploy-release.test.ts` (re-run it, because it reads the drop-in; F-16), and the production procedure.

## 4. Exit codes after the change (F-15, G-10g)

- **40–48 and 50:** unchanged. 40 also covers the new gate FAILs, including the API-marker mismatch.
- **49 and 21–28:** in a building run these are no longer the run's exit code. They are printed as the *cause* of a 54 or 55. In a `-SkipBuild` run they keep their meaning.
- **51:** the candidate does not bake the gated design, or fails `verify`. Not promoted; serving unchanged.
- **52:** the release build failed, was refused (admission, lock or node) or was interrupted. Nothing switched; serving unchanged. The checkout and migrations have advanced.
- **53:** promote refused, and `current` is still the pre-run release. Nothing switched. A promote that fails after moving the link is not 53: it enters recovery with cause `promote-partial` and ends 54 or 55 (rev 5, G-13).
- **54:** a post-switch step failed; DEV was rolled back to the pre-run release, and `status --expect` passed on it. The cause is printed.
- **55:** a post-switch step failed and DEV was not fully rolled back. State-dependent commands are printed.
- **56:** the pinned release script could not be loaded, or lacks `afldb_rr_deploy`. Nothing built.
- **57:** at step 1, the MainPID was not running the release `current` names. Nothing built.
- **58** (rev 6, H-06): a `-SkipBuild` run restarted, but `status --expect <current>` failed afterwards. No build, nothing to roll back. Added to `sync-dev.ps1`'s exit-meaning table.
- **45 and 46** keep their meaning and now also apply to the new paths: 45 before a `-SkipBuild` restart, 46 after a building run (H-01).

The old 51 wording ("mixed state; rebuild or restore") disappears.

## 5. Failure and recovery matrix

| Failure | Serving build | What the operator does |
|---|---|---|
| Gate 40/41, checkout 42–44, design 48/50 | unchanged | as today |
| Gate FAIL "restart pending", "no MainPID" or "current never verified" (an earlier run died after promote, or ended 55) | the old release, an unverified new one, or none | follow the printed line: `status`; respawn or owner sudo `reset-failed` + `start`; `status --expect`, or `rollback --attended --to <verified id>` and restart. Then rerun. |
| Build fails or is interrupted (ISSUE-391, a type error, the OOM guard, SIGHUP) — **52** | unchanged; assets 200; workers restart on it | Rerun execute. If this run applied migrations N→M: **omit** `-ExpectedLedgerBefore/After` (or pass M/M), and take a **fresh verified backup** (`sync-dev-remote.sh:726`). Better: apply migrations first through the ISSUE-346 migration-only run (F-07). |
| Candidate design or verify fails — **51** | unchanged | inspect `<root>/releases/<id>`; rerun |
| Promote refused (host gate, service not on `current`, design without accept) — **53** | unchanged | wait or fix; rerun |
| Script not loadable — **56**; serving moved under the run — **57** | unchanged | investigate; rerun |
| Post-switch failure, no migration this run — **54** | the pre-run release, verified | investigate the retained failed release; never run a bare `rollback` (`previous` is the failed release) |
| Same, but a migration ran, or the unit is `failed`/stopped, or recovery failed — **55** | new, old or none | the printed state-dependent commands (§2.3 8.3) |
| The new release crash-loops and hits `StartLimitBurst=5` within 120 s (`afldb.service:15-16`) — **55** is the expected outcome (rev 5, G-12) | none (unit `failed`); `current` already rolled back if no migration ran | owner sudo `systemctl reset-failed afldb && systemctl start afldb`, then `status --expect <pre id>` |
| Promote failed after moving the link (e.g. ENOSPC on the event append) — **55**, cause `promote-partial`; 54 only if the append failure was transient (G-13, H-03) | MainPID still on the pre-run release, but `current` names the new, unverified release, and the activation window is open | **do not restart.** In order: free space, `rollback --attended --to <pre id>`, `status --expect <pre id>` |
| `-SkipBuild` restart: status failed after the restart — **58** | `current`, restarted but not verified | investigate; `status --expect <current>` again, or roll back within the route |
| A stale pre-392 `sync-dev.ps1` run after L2 | unchanged | its gate FAILs on the unknown `.afldb-release-route` marker (G-09); use the merged script |
| SSH session or workstation lost after promote, before `status` (ISSUE-390, a dropped link) | old release with `current` moved, or new and unverified | the next gate stops on route state or current-verified; follow that row |
| Crash between promote's two renames | `current` moves last, so it is unchanged | `status` shows it; rerun |

## 6. One-time DEV installation

This happens after review, merge and owner approval. Each step is read back before the next.

**Schedule L1–L3 in the same sitting as, or straight after, the merge (G-11).** The merged `sync-dev.ps1` fails every DEV gate until L1 exists, because there is no `current`. Until then, deploy DEV only with the pre-392 script.

### L0: read-only host facts

- **`systemctl cat afldb`:** the installed path, drop-ins and `ReadWritePaths=` (the drop-in clears that list). Compare its `ExecStart` interpreter and `UnsetEnvironment=` with the repo unit's (F-13). The drop-in re-adds only `releases/` and `/var/www/afldb-soon` (`release-route.conf:21-23`). **If DEV needs any other writable path, stop and amend this plan** (§0 keeps the drop-in's `[Service]` lines unchanged); never edit the drop-in in place (rev 6, H-10).
- **Tripwire not ignorable:** `git -C /home/arm/projects/afldb check-ignore -q .afldb-release-route` must fail (exit 1) before L2 creates the marker (rev 6, H-08).
- **`systemctl show afldb --timestamp=utc -p InvocationID`** returns a value (G-04). `systemctlUnit` depends on it (`release.mjs:1691-1693`).
- **`.env` values:**
  - `AFLDB_ENV` must equal `development` (V4).
  - `AFLDB_TRACE_REQUESTS` must equal `on` (G-04).
- **`.env` key names only:** keys whose values point into the checkout.
- **Disk:** `findmnt -T /home/arm`, `df -h /home/arm`, and `du -sh` of the in-place `.next/standalone` and of `.next/cache`.
- **Release root:** `/home/arm/afldb-releases` must be absent or empty.
- **Node:** `readlink -f` of the nvm default node.
- **Ports and timers:** port 3199 is free; `systemctl list-timers apt-daily-upgrade.timer`.
- **ISR prune:** whether `afldb-isr-prune` is installed.
- **For §7.2:**
  - `systemctl --user` works for arm;
  - PostgreSQL `max_connections` and current use;
  - which non-owner role in `.env` can read `afldb_meta.schema_migrations` (G-05c).
- **Serving BUILD_ID:** the live `x-afldb-build` on every worker must equal the checkout's BUILD_ID. That value becomes L1's `--expect-build-id`.

### L1: adopt (as arm, no restart)

- Run `node deploy/release.mjs adopt --checkout /home/arm/projects/afldb --revision <serving 40-hex> --afldb-env development --expect-build-id <L0 value>`, then `verify <id>`.
- There is no manifest, so this is a `cp -a` of the whole tree (D-392-6). Run it at a quiet moment: `verify` cannot detect a torn ISR file (I-5).
- **Back-out:** delete `/home/arm/afldb-releases`.

### L2: drop-in (owner sudo)

- Install the drop-in, then `daemon-reload` and restart.
- As arm, create the route tripwire: `touch /home/arm/projects/afldb/.afldb-release-route` (rev 5, G-09). From here a pre-392 `sync-dev.ps1` FAILs its gate.
- Then `git -C /home/arm/projects/afldb check-ignore -q .afldb-release-route` must **fail** (exit 1): the marker is not ignored, so the tripwire works (rev 6, H-08).
- Then, as arm:
  - `status --expect <adopted id>`;
  - `site-design-check --expect <the design in the adopted release.json>`;
  - a `/_next/static` sample.

**Back-out, valid only until L3's promote (F-08):** delete the `.afldb-release-route` marker, remove the drop-in, `daemon-reload`, restart.

**After L3, back out in this order:**
1. Roll back within the route, or revert the change.
2. Delete the `.afldb-release-route` marker, or the pre-392 gate refuses step 3 (rev 5, G-09/G-14).
3. Run the pre-392 `sync-dev.ps1` in-place deploy at the current pin **with `-SkipRestart -SkipHealth` and an `-ArtifactArchive`** of the checkout's stale bundle (rev 4 G-09, rev 5 G-14). This only rebuilds the checkout's bundle. Without `-SkipHealth`, its readiness and design check would compare the new in-place BUILD_ID against the release still serving (22 or 49, or a misleading pass); without the archive, the gate gives 41 (`sync-dev-remote.sh:763-765`).
4. Remove the drop-in, `daemon-reload` and restart.
5. Check that the live `x-afldb-build` equals the checkout's BUILD_ID. This is the identity proof.

Never serve the L1-era bundle against a newer schema.

### L3: first deploy through the gate

- Run `sync-dev.ps1 -Phase assess`, then `-Phase execute`, pinned to the merged revision. Do not redirect its output in PowerShell (ISSUE-390).
- If migrations are pending, apply them first through the migration-only run.
- Expect:
  - the new gate lines PASS (the current-verified check opens on the L1 `adopt` plus the L2 `status-pass`);
  - `RELEASE READY`, `PROMOTED`, a new MainPID, `STATUS PASS <id>`;
  - when given, `SITE DESIGN CHECK PASS`;
  - `previous` = the adopted release.

### L4: records

Update the issue, the index and the changelog. Close the issue if L3 passes.

## 7. Verification

### 7.1 Static and unit tests (smallest first)

1. **Workstation:** `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`. It prints the payload sizes and covers G-01's static rules, G-06's payload assertions and the full F-16 list.
2. **DEV host,** in a fresh disposable workspace (`git archive` of the branch head, no sudo; CLAUDE.md §11): `bash tests/sync-dev-remote.test.sh`. The output must show every case named in §3 passing, including:
   - the G-01 all-hooks-unset cases;
   - the G-02 real-`release.mjs` assertions;
   - the G-03 marker and dirty-script cases;
   - the G-04 tracing case;
   - the G-07 route and verification cases.
3. `npx vitest run tests/deploy-release.test.ts` (F-16).

### 7.2 Disposable loopback rehearsal on the DEV host

The rehearsal's scope is approved under D-392-7. The run itself needs the owner's go-ahead when the code is ready.

**Layout and isolation**

- **Workspace and root:** `W=/mnt/ssd/afldb-i392-rehearsal-<UTC stamp>` and `RR=$W/root`. The script refuses if `RR` is `/home/arm/afldb-releases` or inside the live checkout.
- **Checkout:** `$W/checkout`, cloned from GitHub through the deploy key at the reviewed branch head `C`.
- **What is copied from the live checkout** (read-only there):
  - with `cp -a`, so mtimes are kept for `adopt`'s record check (`release.mjs:883`): `.next/standalone`, `.next/BUILD_ID` and `site-design.build.json`;
  - `.env`, mode 600, saved as `$W/checkout/.env`, with these names removed:
    - every `UnsetEnvironment=` name, the owner DSN included (F-18);
    - every name the rehearsal unit sets with `--setenv`: `PORT`, `HOSTNAME`, `AFLDB_WORKERS`, `AFLDB_POOL_MAX`, `AFLDB_TRACE_REQUESTS`, `NODE_ENV` (rev 5, G-05). Under systemd's documented precedence, `EnvironmentFile=` overrides `Environment=`, so otherwise the unit would take live DEV's port 3100, 4 workers and pool 10 (`.env.example:44, 330-331`). The repository cannot confirm that precedence, and the comment in `deploy/afldb.service` claims the opposite. The strip is harmless either way; R0 proves the result.

  Both copies are deleted at the end.
- **Service:** a user unit:

  ```
  systemd-run --user --unit=afldb-i392-rh -p WorkingDirectory=$RR/current -p Restart=always -p RestartSec=2 \
    -p KillMode=mixed -p EnvironmentFile=$W/checkout/.env --setenv=PORT=3195 --setenv=HOSTNAME=127.0.0.1 \
    --setenv=AFLDB_WORKERS=2 --setenv=AFLDB_POOL_MAX=3 --setenv=AFLDB_TRACE_REQUESTS=on \
    --setenv=NODE_ENV=production <unit node> deploy/server-cluster.mjs
  ```

  R0 checks that every property is accepted. If not, use a bash supervisor loop with the same stripped `.env` and the same explicit variables, and record the deviation.

  **R0 environment proof (rev 5, G-05; rev 6, H-07):** `/proc/<MainPID>/environ` shows `PORT=3195`, `AFLDB_WORKERS=2`, `AFLDB_POOL_MAX=3`, `AFLDB_TRACE_REQUESTS=on` and `NODE_ENV=production` (without tracing, R2's readiness would end 21), and the `:3100` listener still belongs to live DEV's `afldb` MainPID. Otherwise stop the rehearsal unit at once.

**Inputs (F-09, F-10, G-05)**

The rehearsal script sources `$W/checkout/deploy/sync-dev-remote.sh`. It loads `sync-dev-release.sh` the same way the payload does: from the blob at `C`. It sets and records:

| Variable | Value |
|---|---|
| `AFLDB_PF_SERVICE` | `afldb-i392-rh` (R0 checks that no system unit has this name) |
| `AFLDB_RR_SYSTEMCTL`, `AFLDB_RR_JOURNALCTL` | two-line wrapper scripts in `$W` that run `exec systemctl --user "$@"` and `exec journalctl --user "$@"`; single executable paths, never a command with arguments (rev 6, H-07) |
| `AFLDB_PF_PROJECT_DIR` | `$W/checkout` (rev 6, H-07). Step 2 passes it as `--checkout`; the payload default would build from the **live** checkout and its `.env`, owner DSN included (`release.mjs:1463, 1523`). The rehearsal script refuses the live path. |
| `AFLDB_RR_PID_MODE` | `1` (so no `--confirm-restart-invocation`, G-05a) |
| `AFLDB_RR_RESTART_METHOD` | `respawn` (no `sudo`) |
| `AFLDB_RR_ROOT` | `$RR` |
| `AFLDB_RR_SMOKE_PORT` | `3196` |
| `AFLDB_RR_HEALTH_URL` | `http://127.0.0.1:3195/api/health` |
| `AFLDB_RR_HEALTH_BASE`, `AFLDB_SD_URL` | `http://127.0.0.1:3195` (G-05b) |
| `AFLDB_RR_READY_TIMEOUT`, `AFLDB_RR_READY_INTERVAL` | `120`, `2` |
| `AFLDB_RR_NODE` | the unit node |
| `AFLDB_RR_API` | as at `C` |
| `AFLDB_PF_DSN_NAME` | the non-owner read role found at L0 (G-05c) |
| `AFLDB_PF_EXPECTED_DATABASE` | live DEV's database name, as the payload sets it (rev 5, G-06) |
| `AFLDB_RR_TOOLS` | the `git archive` extraction at `C` (§2.2) |
| `AFLDB_PF_WINDOW_START`, `AFLDB_PF_WINDOW_END` | explicit, covering the session |
| `AFLDB_PF_CONFLICT_TIMERS` | the live list |
| `AFLDB_PF_CONFLICT_MINUTES` | `45`; the run is scheduled outside those windows |
| `AFLDB_PF_TARGET_REV` | `C` |
| `AFLDB_PF_TARGET_BRANCH_RESOLVED` | as resolved |
| `AFLDB_RR_LEDGER_SHA_AT_GATE` | from that role's ledger read |
| `AFLDB_SD_*` | the gated design values |
| `AFLDB_RR_HOST_STATE` | a recorded **clear** fixture for R2 and R3b |

**R0 dry check (G-05):** print the URLs, the DSN name (never its value), the node and the PID mode, and show that `afldb_pf_read_ledger` from `$W/checkout` reproduces `AFLDB_RR_LEDGER_SHA_AT_GATE`. If no role left in the stripped `.env` can read `afldb_meta.schema_migrations`, R3b's expected result becomes **55** (the unreadable ledger counts as "applied"), and 54 is shown only by the §7.1 e2e cases (rev 5, G-06). Record which applies before R1.

**Live-DEV watch (F-09).** After every step, read live DEV's `afldb` MainPID, BUILD_ID and health, **and**, once L1 exists, live `current`, `previous` and the size of `/home/arm/afldb-releases/events.log` (rev 5, G-10). A link switch does not change MainPID or BUILD_ID until a restart, so only the link and event reads would see one. Abort on any change. The PID guard refuses anything outside `realpath "$RR/releases"`.

**Database (F-18).** Use only the service's read roles. The pool is 3. R0 records `max_connections` and current use; do not run if fewer than 20 connections are spare.

**Asset probe A(id)** (all must hold):
- every file under `$RR/releases/<id>/.next/standalone/.next/static`, requested as `/_next/static/…`, answers 200 with a body whose sha256 equals the file's;
- `/_next/static/<BUILD_ID>/_buildManifest.js` answers 200;
- `/api/health` is ok/ok;
- `x-afldb-worker` covers workers 1..2, with `x-afldb-build` = BUILD_ID;
- `release.mjs status --expect <id> --root $RR --pid <MainPID> --url http://127.0.0.1:3195` passes.

**R0 — baseline**

1. Read live DEV's serving revision and BUILD_ID.
2. `adopt` into `$RR` with `--expect-build-id`. This rehearses L1.
3. `verify`, start the user unit, then `status --expect id0` with the URL above. This gives the opening `status-pass` that the current-verified check needs.
4. Run A(id0).

**R1 — forced build failure (required)**

1. Export `NEXT_FONT_GOOGLE_MOCKED_RESPONSES=<committed rehearsal-20261210/font-mock.cjs>`, then run `afldb_rr_deploy` for `C`.
2. **Pass when:**
   - the exit is **52**;
   - the ISSUE-391 signature is in `builds/*/build.log`;
   - there is no new release;
   - `current` is still id0;
   - `events.log` has `build-fail` and no `promote`;
   - A(id0) gives identical results. This proves the original BUILD_ID and the static asset responses.
3. **Worker restart:** SIGKILL worker 1. A new worker appears, and A(id0) passes.
4. **Service restart:** SIGTERM the MainPID. The unit respawns with a new MainPID whose cwd is `releases/id0`, and A(id0) passes.

*R1b (optional):* SIGHUP a second forced build midway. Same expectations; this also tests the non-tty SIGHUP claim in §9.

**R2 — successful promotion**

Unset the mock, then run the deploy for `C`. Pass when:
- the exit is 0;
- the log shows `RELEASE READY id1` and `PROMOTED id1; previous id0`;
- `release.json` holds the gated design;
- a new MainPID runs with cwd `releases/id1`;
- A(id1) passes;
- id0's `_buildManifest.js` answers 404;
- a worker killed with SIGKILL re-forks on id1.

Up to **3** attempts are allowed. Record every ISSUE-391 failure as R1 data (F-07).

**R3a — promote refused before the switch**

Run with `AFLDB_RR_HOST_STATE=<fixture: apt-daily-upgrade.service active>`. Pass when:
- id2 is published;
- the exit is **53**;
- `current` = id1;
- the MainPID is unchanged;
- A(id1) passes.

**R3b — failure after the switch, then automatic recovery**

Run with `AFLDB_RR_FAULT=after-restart`. Pass when:
- id3 was promoted and respawned;
- after the fault, `rollback --to id1` set `current` = id1;
- a new MainPID runs with cwd `releases/id1`;
- `status --expect id1` passes;
- the exit is **54**, the cause code is printed, and the output says `previous` = id3;
- A(id1) passes;
- id3 is retained.

The real-failure cases and the 55 cases are covered by §7.1.

**R4 — cleanup and live check**

- Stop the user unit. Ports 3195 and 3196 must be free, with no process left.
- Delete the `.env` copy.
- Live DEV must be unchanged since R0.
- Keep `W` for the owner.
- **Evidence:** secret-free logs, `events.log`, the status and probe outputs, and the script, in `issues/closed/AFLDB-ISSUE-392-evidence/rehearsal-route-<date>/` with `SHA256SUMS`.

### 7.3 Live DEV

§6 L0–L3, each read back. **Resolution criteria:** §7.1 passes, R1, R2, R3a and R3b pass, and L3 passes through the gate.

## 8. Owner decisions

**Recorded 10 Dec 2026. Owner, verbatim: "Approve all recommended decisions D-392-1 to D-392-8".** Each decision is the recommendation in the table below.

What the approval covers:
- **D-392-2 = (a):** the DEV-only exception. Production is unchanged.
- **D-392-3 = (a):** automatic rollback only when no migration ran in this run.
- **D-392-4:** the in-place build is removed.
- **D-392-5 = (a):** manual retention.
- **D-392-7:** approves the rehearsal scope only. The rehearsal itself needs a go-ahead when the code is ready.

Nothing else is implied. Each of these needs its own approval: implementation, push/PR, merge, the rehearsal run, and every §6 step.

**Rev 3 and rev 4 add no new owner decision:**
- The code location and the blob loading are design choices the reviews asked for.
- Requiring tracing (G-04) matches DEV's existing ISSUE-388 requirement (`docs/deployment.md:421-422`). L0 confirms it.
- The test changes are behaviour-preserving.
- Deleting the checkout's stale `.next` after L3 (I-2) is a later, separate decision.

| ID | Decision | Recommendation (approved) |
|---|---|---|
| **D-392-1** | Reverse ISSUE-329's recorded "production only; DEV keeps `sync-dev.ps1`" scope (`issues/closed/AFLDB-ISSUE-329.md:31-32`, `release-route.conf:4-5`). | Approve. |
| **D-392-2** | `docs/deployment.md:248-249` says no scripted caller may pass `--attended`. On DEV the script would pass it to `promote` and `rollback`. Option (a) is a DEV-only documented exception: the operator's `-Phase execute` run is the attended sitting; the approval window is enforced before promote (45, `sync-dev-remote.sh:1043-1049`); a building run must restart and check in the same run (§2.1); and the restart follows within seconds. Option (b) splits it into two operator runs. **Residual (F-05):** if the session dies between promote and `status`, the window stays open and unattended. The next run's gate stops on route state or current-verified until that is resolved. | (a). Production is unchanged. |
| **D-392-3** | After a post-switch failure: (a) roll back automatically when this run applied no migration, otherwise stop with commands (54/55); or (b) never roll back automatically. | (a). |
| **D-392-4** | Remove the in-place build from `sync-dev.ps1`, or keep it behind a switch. | Remove. Back-out and its limit: §6 L2. |
| **D-392-5** | Release retention on DEV (about 0.8 GB each): (a) manual, with the gate's disk floor and an INFO size line; or (b) automatic pruning. Manual rule (I-2): never delete `current`, `previous`, or the release the MainPID's cwd names. | (a). |
| **D-392-6** | L1 adopts the live build without a recorded manifest (`cp -a`, including ISR output), guarded by `--expect-build-id` and `verify`. | Accept. Do it at a quiet moment. |
| **D-392-7** | The §7.2 rehearsal scope. | Approve when the code is ready, not now. |
| **D-392-8** | Test-only hooks (§3): inert unless set, unset by every payload, and asserted by the static test. | Accept. |

## 9. Risks and facts still to confirm

- **Installed unit drift.** The installed DEV unit may differ from `deploy/afldb.service` (`ReadWritePaths=`, `ExecStart`, `UnsetEnvironment=`). L0 decides.
- **Disk.** The DEV root filesystem was at 86% after the 5 Nov cleanup. Each release is about 0.8 GB, plus a transient build workspace. Admission needs 6 GB.
- **Cold builds (F-07, G-11).**
  - Every release build is cold: a fresh workspace, a second `npm ci`, and no `.next/cache`. Deploys take longer.
  - ISSUE-391 failures (52) will be more frequent than with in-place builds.
  - A long build can outlast the host-gate allowance, which gives a safe 53.
  - A 52 is cheap, because serving is untouched. A rerun costs time, plus a fresh backup if migrations ran.
- **Non-tty SIGHUP.** It is unproven that a dropped non-tty session stops the build through SIGHUP (R1b tests it). The outcome is safe either way: `release.mjs` ignores EPIPE (`:2466-2468`), and no promote follows a failed build.
- **Payload size** (G-11, H-09). Enforced by the static test over the maximum of all payload kinds; a breach fails closed on the workstation before SSH. The review estimates under 1,000 characters spare for non-building payloads. The named fallback (§2.4) needs a plan amendment.
- **Node main-module resolution** (H-05). `release.mjs`'s CLI guard (`:2486`) compares its own URL with `argv[1]`. Whether Node resolves the main module through `realpath` was not confirmed from the repository. Rev 6 makes it irrelevant: `AFLDB_RR_TOOLS` is `realpath -e`'d, and every caller requires the tool's verdict line.
- **Failed-build workspaces** (H-10). `builds/` keeps each failed build's workspace (`release.mjs:1631-1637`). Under frequent 52s this grows on an 86%-full disk. The gate's INFO line reports it; the D-392-5 manual retention covers `builds/` too (delete failed workspaces once their logs are inspected).
- **Restart message on DEV.** `release.mjs` prints production's ADM-ROOT restart instruction (`release.mjs:1668-1674`). The script prints the DEV action after it.
- **User units.** The user-unit properties in §7.2 are unconfirmed. R0 tries them; the supervisor loop is the fallback.
- **Rehearsal ledger role.** The R3b ledger re-read depends on a non-owner role that can read `afldb_meta.schema_migrations` (L0, G-05c). Without one, R3b expects 55 (§7.2).
- **systemd environment precedence** (rev 5, G-05). Whether `EnvironmentFile=` or `--setenv` wins is external behaviour the repository cannot confirm. The rehearsal strips the overlapping names and R0 checks `/proc/<pid>/environ`, so either answer is safe.
- **Tripwire bypass** (rev 5, G-09). A pre-392 run with `-AllowDirtyServer` skips the classifier and would get past the marker. That switch is not for routine deploys; the residual is documented in `docs/deployment.md` §3.

## 10. Execution model (for the later implementation run; not started)

1. The operator runs `npm run worktree:bootstrap -- --issue 392 --branch claude/issue-392-dev-release-route`, then `npm run preflight -- --mode implementation --issue 392`.
2. Tier T2 (§15): `afldb-orchestrator`, whose first act is the `afldb-reviewer` plan review. That pass can confirm rev 4's fold-in of the rev 3 findings.
3. Then implementation, §7.1, and a code review.
4. Then, each approved separately: the §7.2 rehearsal, the merge, and §6 L0–L3 in one sitting.

## 11. Changelog

- **rev 1** (10 Dec 2026): first proposal, from `804da834`. Planning only.
- **rev 2** (10 Dec 2026): owner approved D-392-1 to D-392-8 as recommended. No design change.
- **rev 3** (10 Dec 2026): applied every rev 2 review finding (F-01 to F-19, I-1 to I-6). Rev 2 had been BLOCKED. Mapping in rev 3's changelog:
  - F-01: status-returning steps and real-failure tests;
  - F-02, I-1: code in the new committed script;
  - F-03: gate ledger hash;
  - F-04: link moved first, state-dependent 55;
  - F-05: route state and current-verified checks;
  - F-06: identity from `release.json`;
  - F-07: rerun rules;
  - F-08: back-out limit;
  - F-09, F-10: rehearsal guards and inputs;
  - F-11 to F-19: LOW fixes;
  - I-2, I-6: recorded.
- **rev 4** (10 Dec 2026): applies the rev 3 review (PASS-WITH-MED, `plan-review/REVIEW-rev3.md`). No design change. Each fix is listed below.

  **MED fixes**
  - **G-01:** bash rules (capture idiom, no `exit`, no reliance on errexit, `${NAME:-}` hook references, a payload-only exit) plus static and all-hooks-unset tests (§2.3, §3).
  - **G-02:** harness with the real `release.mjs`, only `build` modelled, a multi-property `systemctl` stub, an InvocationID fixture, and link and event assertions (§3).
  - **G-03:**
    - the script is loaded from the committed blob at the pin;
    - an `AFLDB_RR_API` marker is checked at the gate;
    - tracked edits to the switch files are refused even under `-AllowDirtyServer`;
    - the wording is corrected (§2.2 items 7 and 9, §2.4).
  - **G-04:** the gate requires `AFLDB_TRACE_REQUESTS=on` for building runs; InvocationID is added to L0 (§2.2 item 6, §6).
  - **G-05:** confirmation in unit mode only, never with `--pid`; health and status URLs plumbed through; a non-owner ledger role; `AFLDB_PF_CONFLICT_MINUTES`; an R0 dry check (§2.3, §7.2).
  - **G-06:** the switch rules; recovery only after a promote in this run; the moved lines `:412-496`; the variables the payload sets; a static assertion (§2.1, §2.4).

  **LOW fixes**
  - **G-07:** a fourth route-state outcome; `adopt` counts as an opening event; `rollback-start` is ignored.
  - **G-08:** recovery status confirmation.
  - **G-09:** back-out step 2 uses `-SkipRestart` and an artifact archive.
  - **G-10:**
    - (a) `AFLDB_RR_NODE`;
    - (b) `realpath` comparisons;
    - (c) `--accept-site-design` only when non-empty;
    - (d) a `readonly` snapshot in the payload, with no top-level `AFLDB_RR_*` in the helper;
    - (e) `-ReleaseRoot` validation;
    - (f) a `parseEnv` error fails the run;
    - (g) exits 56 and 57.

  **INFO and the rest**
  - **G-11:** the L1–L3 sitting and the pre-392 script until then; cold-build allowance; headroom.
  - **F-16 rewrite list completed:** static `:228-236`, `:286-288`, `:356-361`, `:368`; e2e `:646-659`, `:1140`, `:1149-1155`.
  - **F-17:** split between unit and PID mode.
- **rev 5** (10 Dec 2026): folds in the points from the second rev 3 review (`plan-review/REVIEW-rev3-fable.md`; requested on Fable, switched to Opus 5.5 mid-run; BLOCKED, G-01 HIGH) that rev 4 did not cover. No design change, no new owner decision. IDs below are that review's.
  - **G-01 (HIGH):** whole-call-tree rule (explicit checks, `kill … || return 25`); the payload-side `-SkipBuild` restart capture; `-SkipBuild` e2e cases expecting 25 and 27, with the proof that they bite (§2.1, §2.3, §3).
  - **G-02:** `release.mjs` runs from a `git archive` extraction at the pin (`AFLDB_RR_TOOLS`), never the working tree; a tracked-edit marker case (§2.2, §2.4, §3).
  - **G-03:** the e2e fixture made concrete (`afldb.service` in the seed, victim cwd under `releases/`, stateful stubs) and the full list of existing cases to rewrite (§3).
  - **G-04:** never `--host-state` on `status`; MainPID re-read before each `--pid` call; empty InvocationID = 25 (§2.3).
  - **G-05:** the rehearsal `.env` also loses every `--setenv` name; R0 proves the environment and live DEV's `:3100` ownership (§7.2, §9).
  - **G-06:** `AFLDB_PF_EXPECTED_DATABASE` named; R3b expects 55 if no stripped-`.env` role can read the ledger (§7.2).
  - **G-07:** no opening event = FAIL; `"op":"rollback"` matched exactly; tests (§2.2).
  - **G-08:** `-SkipBuild` + restart path stated; host gate and `verify` only for runs that build or restart; static tests per combination (§2.1, §3).
  - **G-09:** the `.afldb-release-route` tripwire: created at L2, allowlisted by the new classifier, refused by the old one, removed first in any back-out (§2.2 item 11, §5, §6, §9).
  - **G-10:** the `afldb_rr_release` wrapper always passes `--root`, `--unit` and `--url`; the script's complete input contract; the live watch reads `current`, `previous` and `events.log` (§2.3, §2.4, §7.2).
  - **G-11:** failing `sudo` stub in every respawn case; single guarded `sudo`; unknown restart method refused (§2.3, §3).
  - **G-12:** recovery skips a needless restart, waits for systemd's own restart, and treats a crash loop to `StartLimitBurst` as an expected 55 (§2.3, §5).
  - **G-13:** a non-zero promote re-reads `current`; a moved link enters recovery (`promote-partial`), not 53 (§2.3, §4, §5).
  - **G-14:** back-out removes the tripwire first and rebuilds with `-SkipRestart -SkipHealth` (§6).
  - **I-A:** the 54 output notes `everPassed` after a cause-49 failure. **I-B:** headroom is still decided by the static test. **I-C:** a write right before promote, and `tee` under `pipefail`. **I-D:** no `cd` in the script.
- **rev 6** (10 Dec 2026): applies every finding of the rev 5 plan review (`plan-review/REVIEW-rev5.md`; PASS-WITH-MED; launched on Fable, produced on Opus 5.5). No design change, no new owner decision.
  - **H-01 (MED):** `-SkipBuild` restarts call `afldb_pf_revalidate_before_restart` (45) first; the payload runs `afldb_pf_verify_preserved` (46) after the script, also on 54; static and e2e cases, keeping `:653` (§2.1, §2.3, §2.4, §3, §4).
  - **H-02 (MED):** the e2e fixture corrected so a real `status --expect` can pass: `server-cluster.mjs` in the seed, a non-existent `ExecStart` node, `server.js` and `routes-manifest.json` in the fake tree, a fake HTTP service restarted by a `Restart=always`-emulating `systemctl` stub, real `curl`, a `pgrep` stub (§3).
  - **H-03 (MED):** promote-partial expects 55 (rollback's `rollback-start` append fails too); a failed re-read counts as moved; ordered 55 commands with "do not restart"; the test moved to the 55 list (§2.3, §3, §5).
  - **H-04 (MED):** no `sudo` in any payload text (the gate says "owner restart required"; the command is printed only by the script); `:326` and `:356` byte-identical; the building-payload assertion uses call forms (§2.2, §2.3, §2.4, §3).
  - **H-05 (LOW):** `AFLDB_RR_TOOLS` via `realpath -e`; every caller requires the tool's verdict line; a symlinked-`TMPDIR` case (§2.3, §3, §9).
  - **H-06 (LOW):** exit 58 for a `-SkipBuild` status failure; numbered 55 commands; no confirmation when the recovery restart is skipped; a non-looping "no opening event" message (§2.1, §2.2, §2.3, §4, §5).
  - **H-07 (LOW):** `AFLDB_RR_LEDGER_SHA_AT_GATE` in the input contract; `AFLDB_PF_PROJECT_DIR=$W/checkout` in the rehearsal; R0 also checks tracing and `NODE_ENV`; hooks are single executables (§2.3, §2.4, §7.2).
  - **H-08 (LOW):** the gate FAILs an ignored marker; `check-ignore` at L0 and L2; `.gitignore` assertion; `AFLDB_RR_TOOLS` cleanup inside `afldb_pf_finish`, one `trap … EXIT` only (§2.2, §2.4, §3, §6).
  - **H-09 (LOW):** payload-size wording corrected; the ≥300 assertion over the maximum of all payload kinds; a named fallback (§2.4, §3, §9).
  - **H-10 (INFO):** `builds/` in the INFO size line and retention; the `ReadWritePaths` stop-and-amend point at L0; the wrapper assertion excludes the `site-design-gate` step; `site-design-check` carries `--url "$AFLDB_SD_URL"` (§2.2, §2.3, §2.4, §6, §9).
- **rev 7.2** (10 Dec 2026, implementation run): the §7.2 rehearsal's R3b (the 55 fallback: the service's read role cannot read the ledger) showed that §2.3 8.3 printed no restart when the service is running the failed release after the link rollback, so the printed `status --expect` would fail. 8.3 gains item 4 (respawn with `kill <MainPID>` when MainPID is not in the pre-run release; no `sudo`). Finding F-001 (MED), handled by the orchestrator; the 55 e2e cases assert it. No design change.
- **rev 7.1** (10 Dec 2026): applies the launch review (`plan-review/REVIEW-rev7-launch.md`, PASS-WITH-MED, produced fully on Fable 5.2): K-01 (promote-partial arms on a shim flag; the 45 case arms from the stub `db:migrate`), K-02 (all-hooks-unset cases keep only the shim; one fully unhooked case expects 52), K-03 shim contract, K-04 superseded `sudo` bullet removed, K-07 wording. K-05 (no `sudo` wording in the moved restart text) is an implementation note; K-06: gate item 2 does not apply to migration-only runs. No design change.
- **rev 7** (10 Dec 2026): applies every finding of the rev 6 plan review (`plan-review/REVIEW-rev6.md`; PASS-WITH-MED; launched on Fable, produced on Opus 5.5). Owner-directed: J-01 by option B. No design change, no new owner decision. Status: approved for implementation.
  - **J-01 (MED), option B:** a named test-only build hook `AFLDB_RR_BUILD_SHIM` under D-392-8 (inert unless set, unset by every payload, statically asserted); the e2e shim runs the real `adopt` and prints `RELEASE READY`; setup writes the opening `status-pass`; real `build` proven by `tests/deploy-release.test.ts` and R1/R2 (§2.3 step 2, §3).
  - **J-02 (MED):** the script's `sudo` rule is defined on usage: one command-position line inside the `auto` branch, plus one owner-command `printf` literal built from `$AFLDB_PF_SERVICE`; PID mode prints the `systemctl --user` form (§2.3, §3).
  - **J-03:** `systemctl` stub call forms (`is-active` per unit, both `show` syntaxes, `MemoryCurrent`, `list-timers`), detached with `setsid` (§3).
  - **J-04:** promote-partial injected by the stub on promote's own `show -p MainPID --value`, once, after `build-pass`; no release-root fault in the script (§3).
  - **J-05:** the `-SkipBuild` 45 case uses a conflict that appears after the gate (§3).
  - **J-06:** exact guarded preserved-state payload text; a 54 + changed-state case (§2.3, §3).
  - **J-07:** `SITE DESIGN CHECK PASS` added; verdicts matched as whole-line prefixes anchored to the id; output echoed (§2.3).
  - **J-08:** `${AFLDB_RR_TOOLS:-}` guard in `afldb_pf_finish`; `AFLDB_RR_TOOLS=''` before the gate; no `trap` in the script; temp file removed on 56 (§2.2, §2.3, §2.4, §3).
  - **J-09:** `check-ignore` exit other than 1 is FAIL; a tracked marker is FAIL (§2.2 item 11, §3).
  - **J-10:** per-kind payload inputs without refused switches; both restart methods (§2.4).
  - **J-11:** one `-SkipBuild` build-identity rule from `current/release.json`, migration-only included (§2.1, §3).
  - **J-12:** hook unset and table assignments before the gate; "no MainPID" docs paragraph; one fixed "do not restart" literal (§2.2, §2.3, §3).
  - **J-13:** `--confirm-restart-invocation` recorded in the §3a DEV exception; short e2e readiness bounds; the guarded load idiom. Citation note: the migration-only content assertions are `tests/sync-dev-static.test.ps1:340-363`, not `:366` (§2.4, §3).
