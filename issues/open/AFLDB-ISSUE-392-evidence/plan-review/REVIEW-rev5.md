# AFLDB-ISSUE-392 plan review (rev 5)

- **Date:** 10 Dec 2026
- **Reviewer:** `afldb-reviewer` (Duty A, plan review). Read-only: Read, Grep and Glob only. No shell, Git, SSH, SQL,
  node, npm, test, build or script command was run. No agent was spawned. No semble call was made (targeted reads sufficed).
- **Reviewed file:** `issues/open/AFLDB-ISSUE-392.md`, **rev 5**, read in full (uncommitted in `D:\dev\afldb-i379`, base
  `main` = `origin/main` `804da834`).
- **Earlier reviews read for closure:** `REVIEW-rev2.md` (findings table), `REVIEW-rev3.md` (findings and details),
  `REVIEW-rev3-fable.md` (in full).
- **Checked against (on disk, same checkout):** `deploy/release.mjs` (imports, main guard, `parseArgs`/`main`, `resolveNode`,
  `cmdBuild`, `cmdVerify`, `serviceRelease`, `systemctlUnit`, `collectHostState`, `evaluateHostGate`, `cmdPromote`,
  `everPassed`, `cmdRollback`, `auditActivation`, `cmdStatus`, `cmdHostGate`, `cmdAdopt`, `event`),
  `tools/build/env-in-standalone.mjs` (imports), `deploy/sync-dev-remote.sh` (`:1-130`, `:134-470`, `:636-1062`),
  `deploy/sync-dev.ps1` (`:180-570`), `deploy/afldb.service` (directives), `deploy/afldb.service.d/release-route.conf`,
  `deploy/server-cluster.mjs` (paths), `tests/sync-dev-static.test.ps1` (`:245-375`), `tests/sync-dev-remote.test.sh`
  (`:424-700`), `.gitignore`, `docs/deployment.md` (targeted lines), the ISSUE-388 P1a addendum (payload figures).

## Model statement (mandatory)

**This review was NOT produced on Fable.** At the start of the run the system prompt identified the model as
"Fable 5.2. The exact model ID is claude-fable-5-2." Immediately after the first tool call (reading lines 1-504 of the
runbook), a system notice stated, verbatim:

> **"You are powered by the model named Opus 5.5. The exact model ID is claude-opus-5-5."**

No later notice restored Fable. Under Fable, only that single runbook read was issued; no analysis, finding or text was
produced. Everything after it (the rest of the runbook, every code verification, every finding and this file) was produced
as **Opus 5.5 (`claude-opus-5-5`)**. This is the fourth consecutive review of ISSUE-392 substituted the same way; no review
of this plan has yet run on Fable. Record it as substituted (CLAUDE.md pinned directive on model substitution).

## Verdict: **PASS-WITH-MED**

| Grade | Count | IDs |
|---|---|---|
| CRIT | 0 | |
| HIGH | 0 | |
| MED | 4 | H-01, H-02, H-03, H-04 |
| LOW | 5 | H-05, H-06, H-07, H-08, H-09 |
| INFO | 1 | H-10 |

No CRIT or HIGH is open. Both earlier HIGHs are closed: REVIEW-rev2 F-01 (recovery unreachable) and REVIEW-rev3-fable
G-01 (the `if !`/`$?` idiom). Rev 5's design holds against the code. `release.mjs` runs correctly from a `git archive`
extraction (it imports only `node:` built-ins and `../tools/build/env-in-standalone.mjs`, which imports only `node:` modules;
everything else it reads comes from `--checkout`, `--root` or the cwd). The pre-392 classifier does reject the tripwire.
The four MEDs are gaps that would come up during implementation or rehearsal. None changes the design or reopens an owner decision.
- **H-01:** two existing ISSUE-339 revalidations are dropped.
- **H-02:** the e2e fixture still cannot pass a real `status --expect`.
- **H-03:** the promote-partial outcome and its test are mis-specified.
- **H-04:** the static assertions contradict text the payload must ship.

## Closure of earlier findings

Counts: **54 findings; 47 CLOSED, 7 PARTIALLY CLOSED, 0 OPEN.** Partial: REVIEW-rev2 F-02, F-16; REVIEW-rev3 G-02,
G-06; REVIEW-rev3-fable G-03, G-08, G-13. Every partial has a residual of at most MED, tracked by an H- finding.

### REVIEW-rev2 (F-01..F-19, I-1..I-6)

| ID | Was | Status | Evidence (runbook line; code) |
|---|---|---|---|
| F-01 | HIGH | CLOSED (residual MED: H-02) | Status-returning steps, `rc=0; f \|\| rc=$?` (l.145), whole-call-tree rule (l.150), payload-only exit (l.149), real stubbed failures with printed causes and bite proof (l.270). Recovery is reachable. The residual is the harness, which fails loudly, not falsely (H-02). |
| F-02 | MED | PARTIAL (H-04) | Location decided: blob at the pin (l.234). The sudo pairing (l.257-259) claims `:326` "stays true of the payload", but the gate message l.99 ships "owner sudo" in every payload. |
| F-03 | MED | CLOSED | Readonly snapshot after the gate (l.138), from `AFLDB_PF_LEDGER_SHA` (`sync-dev-remote.sh:953`); unreadable = applied (l.202). |
| F-04 | MED | CLOSED | Rollback moves `current` first (`release.mjs:2057-2058`); state-dependent 55 (l.213-216). Ordering of the printed commands: H-06 (LOW). |
| F-05 | MED | CLOSED | Four route outcomes (l.96-101), ordered current-verified (l.103-115). Remediation text gap: H-06 (LOW). |
| F-06 | MED | CLOSED | Identity from `release.json` (l.182); static assertion (l.269). |
| F-07 | MED | CLOSED | §5 52 row (l.297), R2 attempts (l.490), §9. |
| F-08 | MED | CLOSED | Validity limit and post-L3 order (l.349-358). |
| F-09 | MED | CLOSED | The wrapper refuses empty root/unit/url (l.155), PID guard (l.193), live watch adds links and `events.log` (l.446). |
| F-10 | MED | CLOSED | PID-mode confirm (l.165-171), URLs (l.427-428), ledger role (l.432, l.444). Rehearsal input gaps: H-07 (LOW). |
| F-11..F-15 | LOW | CLOSED | l.117, l.122-125, §6 L0, l.175/l.210, §4. |
| F-16 | LOW | PARTIAL (H-04) | The list is complete except `tests/sync-dev-static.test.ps1:356` (migration-only "must not contain: sudo"), which the gate message breaks. |
| F-17 | LOW | CLOSED | Unit/PID split (l.165-171); recovery confirmation (l.205). The skipped-restart case is unspecified: H-06 (LOW). |
| F-18 | LOW | CLOSED | Strip of the `UnsetEnvironment=` and `--setenv` names (l.398-399); pool 3 (l.448). |
| F-19 | LOW | CLOSED | The wrapper always adds `--unit` (l.154). |
| I-1..I-6 | INFO | CLOSED/recorded | §2.4; D-392-5; D-392-2; l.51-54 (re-verified: `server-cluster.mjs:95, 165, 226`); l.337; l.218. |

### REVIEW-rev3 (G-01..G-11; the earlier, substituted rev 3 run)

| ID | Was | Status | Evidence |
|---|---|---|---|
| G-01 | MED | CLOSED | Idiom, no `exit`, `${NAME:-}` hooks, payload-only exit, all-hooks-unset cases (l.142-156, l.269-270). |
| G-02 | MED | PARTIAL (H-02) | Real `release.mjs` and a multi-property stub are specified (l.270), but adopt, status and respawn cannot work in the described fixture. |
| G-03 | MED | CLOSED | Blob load (l.234), API marker (l.126-128), tracked-edit refusal (l.130). |
| G-04 | MED | CLOSED | Tracing required for building runs (l.124); L0 (l.318, l.321). |
| G-05 | MED | CLOSED | l.165-171, l.427-433, l.444. |
| G-06 | MED | PARTIAL (H-01) | Switch rules and moved lines stated (l.71-82, l.227-232). The payload exit drops the `:497` preserved-state step from building runs. |
| G-07..G-10 | LOW | CLOSED | l.96-115; l.205; l.354; l.129, l.193, l.185, l.138, l.243, l.125, §4. |
| G-11 | INFO | CLOSED/recorded | l.313, l.117, l.255. |

### REVIEW-rev3-fable (G-01..G-14, I-A..I-D)

| ID | Was | Status | Evidence |
|---|---|---|---|
| G-01 | **HIGH** | **CLOSED** | Idiom fixed (l.145); whole tree including `kill … \|\| return 25` (l.150); `-SkipBuild` capture `rc=0; afldb_rr_restart \|\| rc=$?; [ "$rc" -eq 0 ] \|\| exit "$rc"` (l.78) is correct under the payload's `set -E` ERR trap (`sync-dev.ps1:289-290`); cases 25/27/25 and bite proof (l.270). Reused helpers return explicit statuses (`sync-dev-remote.sh:251-302, 462-464, 1043-1050`). |
| G-02 | MED | CLOSED (LOW residual: H-05) | Extraction and wrapper (l.88-92, l.153-156); marker case (l.270). |
| G-03 | MED | PARTIAL (H-02) | The fixture is more concrete, but four gaps remain (H-02). |
| G-04 | MED | CLOSED | l.169-171; `release.mjs:2130, 2193-2197` confirmed. |
| G-05 | MED | CLOSED (LOW residual: H-07) | l.398-399, l.413. |
| G-06 | MED | CLOSED | l.433, l.444. |
| G-07 | MED | CLOSED | l.104-115; `release.mjs:2056, 2059, 2411-2412` confirmed. |
| G-08 | MED | PARTIAL (H-01, H-06) | The matrix is stated (l.71-82). The `-SkipBuild` restart path omits pre-restart revalidation (45), and its `status` failure has no exit code. |
| G-09 | MED | CLOSED (LOW residual: H-08) | l.132-136, l.343, l.353; pre-392 rejection confirmed (`sync-dev-remote.sh:36-41, 72-83`). |
| G-10 | MED | CLOSED (LOW residual: H-07) | l.153-156, l.239-251, l.446. |
| G-11 | LOW | CLOSED | l.190-192, l.270. |
| G-12 | LOW | CLOSED (LOW residual: H-06) | l.206-209; `afldb.service:15-16, 91-92` confirmed. |
| G-13 | LOW | PARTIAL (H-03) | Detection is right (l.187). The outcome under the cited fault and its test are wrong. |
| G-14 | LOW | CLOSED | l.353-354. |
| I-A..I-D | INFO | CLOSED | l.211; l.255; l.152; l.151. |

## New findings

### H-01 MED: two existing ISSUE-339 revalidations are dropped (45 on `-SkipBuild` restarts, 46 on building runs)

**Evidence.**
- Today the restart block starts with `afldb_pf_revalidate_before_restart` (45: approval window plus running jobs)
  (`sync-dev.ps1:428-429`). Rev 5 moves `:428-472` into the script (l.228-229). It specifies the `-SkipBuild` restart path as
  exactly `afldb_rr_restart`, then readiness, then `status --expect <current>` (l.77-79). Step 4 (l.183) belongs to the
  building flow only.
- The preserved-state check (46: local `main`, stashes, untracked set, `.env`) is the payload's last step
  (`sync-dev.ps1:497`). Rev 5 says the payload "runs `rc=0; afldb_rr_deploy || rc=$?; exit "$rc"`" (l.149). Nothing in
  §2.3, §2.4 or §3 calls `afldb_pf_verify_preserved` for a building run.

**Failure scenarios.**
1. A `-SkipBuild` run with a restart has a long migration that outlasts the approval window, or starts while a settle
   timer becomes due. The respawn fires anyway, where today the run stops at 45 with the service untouched.
2. A building run exits 0 without ever comparing the preserved state. `tests/sync-dev-remote.test.sh:653` asserts
   `PASS preserved state after deploy`, but that test is on the rewrite list (l.270, `:646-659`). The rewrite can drop the
   assertion silently.

**Plan fix.**
- §2.1: a `-SkipBuild` run with a restart calls `afldb_pf_revalidate_before_restart` (45) before `afldb_rr_restart`.
- §2.4: the payload runs `rc=0; afldb_rr_deploy || rc=$?`, then `afldb_pf_verify_preserved` when `rc` is 0 (exit 46 on
  failure), then `exit "$rc"`. On 54, run it as well and print the result, keeping 54 as the exit code.
- Static assertions:
  - a building payload has `afldb_pf_verify_preserved` after the `afldb_rr_deploy` call;
  - a `-SkipBuild` restart payload has `afldb_pf_revalidate_before_restart` before `afldb_rr_restart`.
- e2e:
  - the success case keeps `PASS preserved state after deploy`;
  - a `-SkipBuild` restart case with `AFLDB_PF_WINDOW_END` in the past ends 45, with the MainPID unchanged.

**Acceptance:** `tests\sync-dev-static.test.ps1` and `bash tests/sync-dev-remote.test.sh` show those assertions passing.

### H-02 MED: the e2e fixture as described cannot pass any real `status --expect` (so no 0 or 54 case)

Rev 5 made the harness more concrete (l.270), but four facts in `release.mjs` stop the described fixture from working.

1. **Seed:** real `adopt` reads `deploy/server-cluster.mjs` at the revision (`release.mjs:2386`). Real `build` copies it from
   the extracted source (`:1550`). The seed list (l.270) commits `release.mjs`, `env-in-standalone.mjs`, `afldb.service` and
   `sync-dev-release.sh`, but not `server-cluster.mjs`. Adopt therefore refuses (`git show … failed`).
2. **Fake standalone tree:** adopt needs `server.js` (`:2362`) and `.next/routes-manifest.json` with no HSTS header for
   `development` (`checkTransportFlag`, `:669-675`, called at `:2391` and `:1557`). Today the fixture has only
   `.next/standalone/.next/BUILD_ID` (`tests/sync-dev-remote.test.sh:458, 461`).
3. **The service model:**
   - `status` probes `/api/health` and `/_next/static/<BUILD_ID>/_buildManifest.js` with Node's own HTTP client
     (`release.mjs:2170-2183`), so the planned `curl` stub never answers it.
   - `status` also requires the MainPID's cwd to equal `realpath releases/<current>` (`:2165-2168`).
   - The `sleep 600` victim (`:476`) serves nothing. After `kill`, nothing starts a new process in the release `current`
     now names. A stateful `systemctl` stub that only returns PID and InvocationID sequences cannot make
     `status --expect <new id>` (R2-like success) or `status --expect <pre id>` (every 54) pass.
4. **Node pin:** `resolveNode` refuses the build if the seed unit's `ExecStart` interpreter exists on the host and differs
   from `AFLDB_RR_NODE` (`:1390-1394`). On the DEV host the repo unit's `/home/arm/.nvm/versions/node/v22.23.2/bin/node`
   may well exist. The stub's `ExecStart` answer is `$(command -v node)` (`tests/sync-dev-remote.test.sh:527`).

**Failure scenario.** The implementer follows l.270. The success case fails at step 7.3, and every intended 54 case ends 55.
To get green, the implementer stubs `status`, or passes `--no-live`. That reintroduces the "tests against a fiction" defect
that REVIEW-rev3 G-02 and REVIEW-rev3-fable G-03 were raised to prevent.

**Plan fix (§3 harness bullet).**
- Seed: also commit `deploy/server-cluster.mjs`. Give the seed `afldb.service` an `ExecStart` whose interpreter path does
  not exist on any host (`resolveNode` then logs and uses `process.execPath`, `:1397-1398`), or the stub's exact node.
- Fake tree: `server.js`, `.next/BUILD_ID`, and `.next/routes-manifest.json` with `{"headers":[]}`.
- Replace the `sleep 600` victim with a **fake service**: a small Node HTTP server started with
  `cwd=$(realpath "$ROOT/current")`. It:
  - reads its BUILD_ID from its cwd;
  - answers `/api/health` ok/ok, its own `_buildManifest.js` 200 and any other 404;
  - sets `x-afldb-build` and `x-afldb-worker`.
- The stateful `systemctl` stub emulates `Restart=always`: when the MainPID dies, it starts a new fake service in the
  **then-current** `current`, with a new InvocationID, unless the case scripts `failed` or `activating`.
- `curl` can then be the real one, against the fake service.
- In the all-hooks-unset cases, put a `pgrep` stub on PATH that finds nothing. Without `--host-state`, promote reads the
  real host's apt processes (`release.mjs:1723-1727`), so those cases would flake during DEV's apt runs.

**Acceptance:** the success case shows `STATUS PASS <new id>` from the real `release.mjs`. A 54 case shows
`ROLLED BACK to <pre id>` followed by `STATUS PASS <pre id>`. `readlink $ROOT/current` and `events.log` are asserted as
l.270 already requires.

### H-03 MED: promote-partial under the cited fault (ENOSPC) always ends 55, and the planned 54 test cannot be built with real `release.mjs`

**Evidence.**
- `event()` is a bare `appendFileSync` that throws (`release.mjs:484-486`). Promote moves the links and then appends
  (`:2001-2005`). That is why rev 5 adds re-reading `current` (l.187), which is correct.
- But recovery's `rollback` appends `rollback-start` **before** it moves any link (`:2056-2057`). A persistent append failure
  therefore makes the rollback fail with `current` still on the new release.
- §3 lists "promote exits non-zero **after** moving the link (event append fails), cause `promote-partial`" under
  **cases ending in 54** (l.270). The only ways to make the append fail with the real tool are an unwritable or replaced
  `events.log`, or a full disk. Both persist into the rollback.

**Failure scenarios.**
1. On DEV, at 86% full, ENOSPC hits at promote and the run ends 55.
   - State: `current` = the new, unverified release; MainPID still on PRE (the G-12 skip path, no restart); the activation
     window is open.
   - The printed "`rollback --attended --to <pre>`" fails until space is freed.
   - A crash or an unattended restart in that interval activates the unverified release.
2. In the e2e, the case can only reach 54 if something restores `events.log` between promote and rollback. That pushes the
   implementer towards a `release.mjs` shim.

**Plan fix.**
- §3: move the promote-partial case to **cases ending in 55**. Fault: `events.log` replaced by a directory, or made
  read-only (the harness runs as a non-root user). Assert:
  - `readlink current` = the new id;
  - MainPID unchanged (no restart);
  - the printed cause is `promote-partial`;
  - the printed commands come in the order **free space, then `rollback --attended --to <pre>`, then
    `status --expect <pre>`**, with a line saying: "do not restart before the rollback: `current` names an unverified release".
- §5 row l.304: "55 (54 only if the append failure was transient)".
- §2.3 l.187: if the re-read of `current` itself fails, treat it as moved (`promote-partial`), never as 53.

**Acceptance:** the e2e case above passes on the DEV host.

### H-04 MED: the payload static assertions contradict text the payload must now ship

**Evidence.**
- `sync-dev.ps1` ships the whole of `sync-dev-remote.sh` in every payload, with only comment lines stripped
  (`sync-dev.ps1:277-281, 291`). So the gate's messages are payload text.
- Rev 5's "no MainPID" gate message is "owner sudo `systemctl reset-failed afldb && systemctl start afldb` …" (l.99, §2.2
  item 1). That text breaks two assertions:
  - `tests/sync-dev-static.test.ps1:326`: a respawn payload "must not invoke or mention sudo". Rev 5 says this "stays true
    of the payload" and is "not weakened" (l.257).
  - `tests/sync-dev-static.test.ps1:356`: migration-only "must not contain: sudo". This assertion is not on the F-16
    rewrite list (l.269).
- l.232 requires "a building payload has no `afldb_wait_for_readiness` … or restart text outside the loaded script". Two
  problems:
  - `afldb_wait_for_readiness` is **defined** in the shipped helper (`sync-dev-remote.sh:251`), so a text search always
    finds it.
  - "restart" appears in the new gate messages themselves (l.98 "restart pending").

**Failure scenario.** §7.1 step 1 fails on the first run. The obvious fix is to weaken `:326`/`:356` to tolerate a
mention. That is exactly what l.257 forbids, and it erodes the F-02 invariant ("no sudo anywhere in a respawn payload").

**Plan fix.**
- Keep owner-sudo text out of the payload:
  - the gate prints "no MainPID: owner restart required (docs/deployment.md §3, 'no MainPID')";
  - the exact owner command is printed only by `sync-dev-release.sh` (blob) and documented in `docs/deployment.md`.
- Keep `:326` and `:356` verbatim, and add `:356` to the rewrite list as "unchanged; must still pass".
- Define the l.232 assertion on **call forms**:
  - `afldb_wait_for_readiness ` followed by an argument, at line start;
  - `site-design-check --url`;
  - `kill "`;
  - `systemctl restart`;
  - `--property Restart`.
  Do not define it on bare words.

**Acceptance:** `tests\sync-dev-static.test.ps1` passes with `:326` and `:356` byte-identical to today.

### H-05 LOW: an extracted `release.mjs` can no-op silently with exit 0, and every check reads exit status alone

**Evidence.**
- The CLI runs only when `import.meta.url === pathToFileURL(resolve(process.argv[1])).href` (`release.mjs:2486`).
- Node resolves the main module's URL through `realpath`. This is external behaviour that the repository cannot prove; the
  orchestrator should confirm it with context7. `server-cluster.mjs:165, 226` already relies on it.
- `argv[1]` is not resolved through symlinks.

**Failure scenario.** `mktemp -d` honours `TMPDIR`. If `AFLDB_RR_TOOLS` resolves through a symlink (a symlinked `/tmp` or
`TMPDIR`), every `afldb_rr_release` call exits 0 with no output:
- gate items 3-4 (`verify <current>`, `host-gate`) PASS without running;
- `status --expect` in a `-SkipBuild` run "passes";
- a building run ends 52 with no explanation, because `RELEASE READY` is missing.

Nothing is switched, but the gate fails open.

**Plan fix.**
- `AFLDB_RR_TOOLS="$(realpath -e "$(mktemp -d)")"`.
- Each caller also requires the tool's verdict line: `VERIFY PASS`, `HOST GATE PASS` (`:1651, 2296`), `PROMOTED`,
  `ROLLED BACK`, `STATUS PASS` (`:2006, 2061, 2233`) or `RELEASE READY`. Exit 0 without the line is a failure.
- e2e: one case with `TMPDIR` set to a symlinked directory.

### H-06 LOW: exit-code and printed-command gaps

1. **`-SkipBuild` status failure has no exit code.** In a `-SkipBuild` run, `status --expect <current>` failing exits 1
   through the ERR trap. 1 is not in §4 (l.277-289), and `sync-dev.ps1`'s meaning table has no entry for it. Assign a
   code, for example 58, "post-restart status failed (no build; nothing to roll back)".
2. **Order of the 55 commands.** The 55 command bullets (l.214-216) have no order. If the unit is `failed` and `current` is
   the failed release, running the owner `start` first re-activates the crash-looping release. Print in order: decide and
   switch the link, then start, then `status --expect`.
3. **Confirmation when the recovery restart is skipped.** When the G-12 refinement skips the recovery restart (l.207), there
   is no "recovery restart's own" InvocationID (l.205). Specify: pass no `--confirm-restart-invocation`. The rollback
   event's window then holds the same InvocationID, so `auditActivation` reports no restart (`release.mjs:2103-2107`).
   Never pass an empty value (`:2130`).
4. **Remediation for "no opening event" (l.108).** The message must not say "`status --expect <id>`" when no opening event
   exists. For example, an operator keeps a promote-partial release and its `status-pass` already exists. `promote` and
   `rollback` both refuse an id that is already current (`:1973, 2036`), so the printed fix loops forever. Print instead:
   "no promote/rollback/adopt event names `<id>`: `rollback --attended --to <verified id>`, restart, `status --expect`".

### H-07 LOW: input-contract and rehearsal input gaps

- **Recovery input missing from the contract.** The "complete input contract" (l.251) omits
  `AFLDB_RR_LEDGER_SHA_AT_GATE`, which recovery reads (l.202). Add it.
- **Rehearsal checkout not named.** §7.2's table (l.419-442) never sets `AFLDB_PF_PROJECT_DIR`, which step 2 uses as
  `--checkout` (l.177).
  - If it is copied from the payload's default, the rehearsal builds from the **live** checkout. It reads live `.env`,
    which includes the owner DSN (symlinked into the build workspace, `release.mjs:1463, 1523`), contrary to F-18.
  - Add `AFLDB_PF_PROJECT_DIR=$W/checkout`, and make the rehearsal script refuse the live path.
- **R0 environment proof incomplete.** R0 (l.413) checks `PORT`, `AFLDB_WORKERS` and `AFLDB_POOL_MAX` only. It should also
  check `AFLDB_TRACE_REQUESTS=on` and `NODE_ENV=production`. Without tracing, R2's readiness ends 21, and the run ends in
  recovery.
- **Hooks with arguments.** `AFLDB_RR_SYSTEMCTL='systemctl --user'` (l.422) works only if the hook is expanded unquoted
  (`${AFLDB_RR_SYSTEMCTL:-systemctl} show …`). State that, or require the hook to be a single executable path, for
  example a two-line wrapper script in `$W`. A quoted expansion makes the respawn's `Restart=` read fail, which gives 23.

### H-08 LOW: tripwire robustness and EXIT-trap chaining

- **The marker can be hidden by an ignore rule.** The tripwire works only while `.afldb-release-route` is **not ignored**:
  the classifier lists untracked files with `--untracked-files=normal` (`sync-dev-remote.sh:27`). The repo `.gitignore`
  does not match it. A DEV `.git/info/exclude`, a global `core.excludesFile`, or a future `.gitignore` entry added "to keep
  the tree clean" would silently disable it. Add three checks:
  - L0/L2: `git check-ignore -q .afldb-release-route` must fail, meaning the marker is not ignored;
  - a static assertion that `.gitignore` does not match the name;
  - the new gate FAILs if the marker is present but ignored.
- **The cleanup must not replace the existing EXIT trap.** "`AFLDB_RR_TOOLS` is removed when the payload exits" (l.237).
  The payload already owns `trap 'afldb_pf_finish $?' EXIT` (`sync-dev.ps1:336`). A second `trap … EXIT` replaces it and
  loses the `RESULT exit=` evidence line, which `tests/sync-dev-remote.test.sh:642` asserts. Do the removal inside
  `afldb_pf_finish`, or chain it into that trap; never a second `trap … EXIT`.

### H-09 LOW: payload-size statement and worst case

See the payload-size assessment below.
- l.255 says "the payload is now smaller than today". That is true at most for building payloads. Migration-only, assess and
  `-SkipBuild` payloads only grow, because all the gate additions ship in every payload.
- The static test's ≥300 headroom assertion is applied to one input set only, pinned + `-Issue107Gate` + accept + long
  inputs (`tests/sync-dev-static.test.ps1:253-275`). `-Issue107Gate` refuses `-SkipBuild` (`sync-dev.ps1:196`). So the new
  largest candidate, a `-SkipBuild` run with a restart (the full gate plus payload readiness and status), is never held to
  the 300 margin. It is checked only against 24,000 by the respawn/migration-only asserts, and not at all as
  `-SkipBuild` + restart.
- **Fix:** compute the worst case as the maximum over {building, `-SkipBuild` + restart, migration-only, assess} × the
  existing worst-case inputs, and assert ≥300 on that maximum. Name the fallback if the limit is breached (a plan amendment,
  not an improvisation): move the route-state/current-verified logic into a committed helper read from the pin with
  `git cat-file blob`. That is the same trust basis as G-02's extraction.

### H-10 INFO: verified facts and notes

- **`release.mjs` from an extraction.**
  - Imports: `node:` built-ins and `../tools/build/env-in-standalone.mjs` (`release.mjs:53-68`). That module imports only
    `node:fs/promises` and `node:path`.
  - There is no dynamic import and no `process.cwd()` use. Relative reads are `--env-file`/`.env` (cwd, `:1164`) and
    `--host-state` (cwd, `:1715`).
  - Git runs as `git -C <checkout>` (`:1410-1416, 1436`).
  - Nothing needs `node_modules` or a `.git` beside the tool. `--checkout` supplies `.env`, `deploy/afldb.service` and
    `deploy/server-cluster.mjs` at the revision.
  - No `.gitattributes` `export-ignore` affects the two extracted paths.
  - Loading needs Node ≥ 20.12, because of the static `parseEnv` import (`:66`). `AFLDB_RR_NODE` (the unit's node) meets
    that on DEV (`afldb.service:29`, v22).
- **Tripwire.** The pre-392 classifier treats any untracked path outside the allowlist as an unknown blocker
  (`sync-dev-remote.sh:36-41, 72-83`), giving gate FAIL 40 (`:822-828, 983-985`). Nothing else on DEV trips on the marker:
  - the state digest includes the untracked set, but the marker is constant (`:651`);
  - `release.mjs build` and `adopt` use `git archive`/`git show`, not the working tree;
  - the cluster supervisor runs in the release directory;
  - the other clean-tree checks (`tools/dev/preflight*.ts`, `tools/v2/**`) run on other checkouts.
- **Payload size limit, located.** The limit is `sync-dev.ps1:515-517`. A payload over 24,000 base64 characters throws on
  the workstation before SSH, so a breach fails closed.
- **ReadWritePaths.** The drop-in clears `ReadWritePaths=` and re-adds only `releases/` and `/var/www/afldb-soon`
  (`release-route.conf:21-23`). If L0 shows DEV needs another writable path, that contradicts "`[Service]` lines unchanged"
  (l.37). Stop and amend; do not edit the drop-in in place.
- **Retention.** Failed builds keep `builds/<workspace>` with source and logs (`release.mjs:1631-1637`). Under frequent 52s
  that adds up on an 86%-full disk. Include `builds/` in the item-10 INFO size line and in the D-392-5 manual rule.

## Internal-consistency notes

- **§4 against §5 against §2.3.**
  - 51, 52, 53, 56 and 57 match their steps (l.179, 181, 186, 235, 175) and their §5 rows.
  - The promote-partial row (l.304) overstates 54 (H-03).
  - In a `-SkipBuild` run, a status failure has no code (H-06.1).
  - 45 is missing from the `-SkipBuild` restart path, and 46 from building runs (H-01).
- **§2.1 against §3.** Every switch combination has a static case (l.269). The `-SkipBuild` restart path has e2e cases for
  25, 27 and 25, plus "no rollback" (l.270). With H-01 it also needs a 45 case.
- **§2.4 input contract against the steps.** `AFLDB_RR_LEDGER_SHA_AT_GATE` is missing (H-07). `AFLDB_PF_PROJECT_DIR`
  (`--checkout`) is covered by `AFLDB_PF_*` in the payload, but missing from the rehearsal table (H-07).
- **Wrapper scope.** "`release.mjs` invoked only inside `afldb_rr_release`, in the gate and the script" (l.156, l.269) is
  consistent with the ISSUE-388 `site-design-gate` payload step keeping its checkout invocation (`sync-dev.ps1:398`). The
  assertion must therefore exclude that one payload step by name.
- **Site-design check through the wrapper.** `site-design-check` (step 7.4) through the wrapper gets an extra `--root`.
  `parseArgs` accepts and ignores unknown options (`release.mjs:2449-2456`), so this is harmless. It still needs `--url "$AFLDB_SD_URL"`.

## Payload-size assessment

- **The limit.**
  - `sync-dev.ps1:515-517`: the gzip+base64 payload must be ≤ 24,000 characters, or the workstation throws before SSH.
  - `tests/sync-dev-static.test.ps1:245, 251, 274-275, 335, 370` assert ≤ 24,000. The ≥ 300 headroom check (`:275`) applies
    to the "largest" input set only.
- **The baseline.** The current true worst case is 20,468, with headroom 3,532
  (`issues/open/AFLDB-ISSUE-388-evidence/p1a/ADDENDUM-20261209-pr41-fixes.md:105`). History shows the margin is tight: the
  same inputs at `be718bad` gave 24,088.
- **Rev 5's additions to every payload, because the whole helper ships:**
  - 11 gate items, including events-order parsing and a `parseEnv` `node -e`;
  - the `git archive` extraction;
  - the wrapper;
  - a release-mode artifact branch;
  - script loading and the new single-quoted assignments.
  The removals (`sync-dev.ps1:412-496`) affect building payloads only.
- **Estimate.** Gzip compresses this kind of bash about 3×. Each added raw character therefore costs about 0.4-0.5 base64
  characters. 6-10 KB of new raw gate text adds about 2.5-4.5 K base64 characters. About 4.3 KB of removed raw text saves
  about 1.9 K in building payloads only.
  - Building payloads: plausibly 1-2.5 K of headroom left.
  - `-SkipBuild` + restart and migration-only payloads: plausibly under 1 K, and not covered by the ≥ 300 assertion (H-09).
- **Conclusion.** A breach is unlikely to be catastrophic, because it fails closed on the workstation, but it is not ruled
  out. The plan's "smaller than today" is wrong for non-building payloads. Only the static test, extended per H-09, decides
  it.

## Smallest acceptance for rev 6 (proposed; run by the user)

1. Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1`. It must show:
   - `:326` and `:356` unchanged and passing (H-04);
   - the H-01 ordering assertions;
   - the payload-size line with the maximum over all route combinations and headroom ≥ 300 (H-09).
2. DEV host, fresh disposable workspace: `bash tests/sync-dev-remote.test.sh`. It must show:
   - the success case with a real `STATUS PASS <new id>` and `PASS preserved state after deploy` (H-01, H-02);
   - a 54 case with a real `ROLLED BACK` and then `STATUS PASS <pre id>` (H-02);
   - the promote-partial case ending 55 with `current` = the new id (H-03);
   - the `-SkipBuild` window-expired case ending 45 (H-01);
   - the symlinked-`TMPDIR` case (H-05).
3. `npx vitest run tests/deploy-release.test.ts`.

Files written by this review: this file only.
