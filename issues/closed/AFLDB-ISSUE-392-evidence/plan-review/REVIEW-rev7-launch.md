# AFLDB-ISSUE-392 launch plan review (rev 7)

- **Date:** 10 Dec 2026 (2026-12-10)
- **Reviewer:** `afldb-reviewer` (Duty A, CLAUDE.md §15 launch plan review), spawned by `afldb-orchestrator`.
- **Read-only statement:** native Read, Grep and Glob only. No shell, Git, SSH, SQL, node, npm, test, build, `wsl` or script
  command was run. No agent was spawned. No semble call was made. No code file was touched; this file is the only write.
- **Reviewed:** `issues/open/AFLDB-ISSUE-392.md`, **rev 7**, read in full (711 lines; branch
  `claude/issue-392-dev-release-route`). Runbook lines are cited as `l.N`.
- **Read for closure:** `plan-review/REVIEW-rev6.md` (in full; J-01 to J-13).
- **Checked against (on disk, `D:\dev\afldb-i379`):** `deploy/release.mjs` (`:60-108`, `:268-320`, `:480-486`, `:655-776`,
  `:780-908`, `:1150-1187`, `:1339-1450`, `:1453-1527`, `:1626-1636`, `:1647-1749`, `:1860-2064`, `:2084-2235`,
  `:2300-2497`), `deploy/sync-dev.ps1` (`:270-498`), `deploy/sync-dev-remote.sh` (`:667-684`, `:927-935`, `:990-1061`),
  `tests/sync-dev-remote.test.sh` (`:425-664`), `tests/sync-dev-static.test.ps1` (`:140-145`, every `sudo` line).
- **Scope:** a launch gate, as instructed: closure of J-01..J-13, and new CRIT/HIGH/MED that rev 7 introduces or that make
  the implementation impossible as specified. The F-, G- and H- series were not re-litigated; none was found regressed.
- **State of the branch:** `deploy/sync-dev-release.sh` does not exist and no `AFLDB_RR_*` name appears in
  `deploy/sync-dev.ps1` or `deploy/sync-dev-remote.sh`. Nothing of rev 7 is implemented yet; l.21's "is implemented on
  branch" reads as forward-looking.

## Model statement (mandatory)

**This review was produced on Fable.** The system prompt for this run identified the model as "Fable 5.2. The exact model
ID is claude-fable-5-2." No system notice naming another model appeared at any point in the run: not after the first tool
call (where all five earlier ISSUE-392 reviews were switched), and not later. Every read, every finding (K-01 to K-07), the
closure table and this file were produced as **Fable 5.2 (`claude-fable-5-2`)**. No part was produced by another model.
This is the first ISSUE-392 review to run fully on Fable.

## Verdict: **PASS-WITH-MED**

| Grade | Count | IDs |
|---|---|---|
| CRIT | 0 | |
| HIGH | 0 | |
| MED | 2 | K-01, K-02 |
| LOW | 4 | K-03, K-04, K-05, K-06 |
| INFO | 1 | K-07 |

No CRIT or HIGH: the run does not stop. Both MEDs are in the **e2e test specification** (§3, `tests/sync-dev-remote.test.sh`
row), not in the deploy design, the production payload or any owner decision. Each is a short runbook amendment the
orchestrator makes before implementing. Neither is a material change: **no further standalone plan review is needed.**

The J-01 option B hook itself is sound, and the real `release.mjs adopt` can publish a candidate that the real `verify`,
`promote`, `status` and `rollback` accept (checked below). What rev 7 missed is that choosing option B invalidates three
test cases that rev 6's other fixes had written on the assumption that a real `build` runs.

## Closure of REVIEW-rev6 (J-01..J-13)

| ID | Was | Status | Evidence (runbook; code) |
|---|---|---|---|
| J-01 | MED | **PARTIAL** (K-02 MED, K-03 LOW) | Hook at step 2 (l.203), in the hook list (l.302), unset before the gate with every other hook (l.148-149), statically asserted (l.304, last rev 7 bullet), shim and opening `status-pass` in the harness (l.305). Inert unless set: the only reference is `${AFLDB_RR_BUILD_SHIM:-}`. Adopt feasibility confirmed (next section). **But** the all-hooks-unset success and 54 cases (l.305) cannot pass under option B (K-02). |
| J-02 | MED | **CLOSED** (K-04, K-05 LOW) | Rule on usage (l.217): one command-position line inside the `auto` branch, every other `sudo` in one single-quoted `printf` literal. Owner command built from `$AFLDB_PF_SERVICE`, PID mode prints the `systemctl --user` form (l.241). Static bullet (l.304). Consistent with the 55 output (l.238-242), with "no `sudo` in any payload" (l.105, l.292) and with `tests/sync-dev-static.test.ps1:326, :356` staying byte-identical. The literal holds two `sudo` words on one line, which the rule allows. |
| J-03 | LOW | **CLOSED** | Call forms, `MemoryCurrent`, `list-timers` = `[]`, `setsid` detach (l.305). Confirmed against `release.mjs:1658, 1691-1692, 1720-1729, 2160`. An empty timer list and a pending reboot are warnings only (`:298-308`), so no host read can refuse the unhooked promote. Its acceptance case depends on K-02. |
| J-04 | LOW | **PARTIAL** (K-01 MED) | No release-root fault in the script (l.302); injection on promote's `show -p MainPID --value` (l.305). **The arming condition "`events.log` already contains `build-pass`" is never true under option B** (K-01). |
| J-05 | LOW | **PARTIAL** (K-01 MED) | Conflict after the gate (l.305). **As written the case ends 43, not 45**, unless it also skips migrations (K-01). |
| J-06 | LOW | **CLOSED** | Exact payload text (l.168); `||` lists are exempt from the ERR trap (`sync-dev.ps1:289-290`). 54 + changed-state case (l.305). |
| J-07 | LOW | **CLOSED** | `SITE DESIGN CHECK PASS` added (l.171); anchored patterns (l.172) match `release.mjs:481, 1159, 1627, 1651, 2006, 2061, 2233, 2296`. See K-03 for what the anchor requires of the shim's line. |
| J-08 | LOW | **CLOSED** | No `trap` in the script (l.169, l.302); guarded cleanup (l.267); `AFLDB_RR_TOOLS=''` before the gate (l.151); temp file removed on 56 (l.263). |
| J-09 | LOW | **CLOSED** | Any `check-ignore` exit other than 1 is FAIL; tracked marker is FAIL at the pin and in the checkout (l.144); static and e2e cases (l.304, l.305). |
| J-10 | LOW | **CLOSED** | Per-kind inputs without refused switches, both restart methods, each figure printed (l.289). |
| J-11 | LOW | **CLOSED** (K-06 LOW) | One rule from `current/release.json` (l.80); assertion over every payload kind (l.304). The "before L1" clause meets l.351 (K-06). |
| J-12 | LOW | **CLOSED** | Unset and table assignments before the gate, statically ordered (l.148-153); docs "no MainPID" paragraph (l.306); one fixed literal (l.244). |
| J-13 | INFO | **CLOSED** | §3a note (l.306); short readiness bounds (l.305); guarded load idiom (l.263); citation note (l.710; the table at l.304 still says `:366`, K-07). |

**Counts:** 13 findings: 9 CLOSED (J-02, J-03, J-06 to J-13), 3 PARTIAL with a MED residual (J-01, J-04, J-05), 0 OPEN.

### J-01 option B: can the shim's real `adopt` publish a candidate the real tool accepts? Yes.

Checked against `cmdAdopt` (`release.mjs:2351-2417`) for the mid-run state (checkout at the pin, `current` = id0):

| Precondition | Code | Result in the §3 fixture |
|---|---|---|
| Root outside the checkout | `:1401-1406` | Holds (temporary `AFLDB_RR_ROOT`). |
| Revision | `:1408-1412` | Only "a 40-hex commit that exists". **No cleanliness check and no HEAD check**: the untracked `.afldb-release-route` marker and the ignored `.next/` do not matter. |
| Site-design record | `:869-889` | The work checkout has no `site-design.build.json` (the seed ignores it, `test.sh:438`, and nothing builds in place any more), so adopt records `--site-design` or `classic`, source `adopted`. Default cases pass step 3 and promote's design verdict (`:1977-1985`). See K-03 for non-classic cases. |
| `server.js`, BUILD_ID | `:2362, 2364, 662-666` | The shim writes both. |
| `--expect-build-id` | `:2365` | Optional; the plan's command omits it. |
| `server-cluster.mjs` at the revision | `:2386` | In the seed (l.305). |
| Env files, links, transport flag | `:2389-2391, 669-675` | Fake tree has none; `routes-manifest.json` = `{"headers":[]}` with `development`. |
| Publish | `:1368-1374` | Refuses an existing id (K-03: ids must be unique per run). |
| Event | `:2410-2412` | `current` exists, so it is not moved and the event has `setCurrent: false`: not an opening event for gate item 2 (l.113). |

Then: `verify` needs `server.js`, `deploy/server-cluster.mjs`, a matching BUILD_ID and the manifest (`:721-737`), all
written by adopt. `promote` re-verifies, compares designs, reads the MainPID cwd and runs the host gate (`:1968-2006`);
nothing requires a `build-pass` event or `createdBy: build`. `status` needs the MainPID cwd, health, the release's own
`_buildManifest.js` 200 and the previous one 404 (`:2156-2183`), which the fake service gives; with a matching
`--confirm-restart-invocation` the apt-coincidence check cannot fail (`:2100, 2109`). `rollback` needs only `verify`
(`:2037`). **No blocker.**

## New findings

### K-01 MED: two rev 7 e2e injection points do not fire as written (promote-partial never arms; the 45 case ends 43)

**(a) Promote-partial (J-04 against J-01 option B).** l.305 arms the stub's fault "only when `events.log` already contains
`build-pass`". `build-pass` is written only by `cmdBuild` (`release.mjs:1626`). Under option B the shim runs `adopt`, whose
only event is `adopt` (`:2412`). So `build-pass` never appears, the fault never arms, promote succeeds and the case ends 0
(or 54/55 for another reason), never 55 with cause `promote-partial`. The REVIEW-rev6 J-04 fix was written for a real build.

**(b) The `-SkipBuild` 45 case (J-05).** l.305: "the stub `npm ci` touches a flag file and the `systemctl list-units` stub
then reports a running `afldb-settle-afl-api.service`". The payload runs `npm ci` (`sync-dev.ps1:378`) and then, unless
`-SkipMigrate`, `afldb_pf_revalidate_before_migration` (`:382`), which calls the same `afldb_pf_runtime_conflicts` and
returns **43** on a running job (`sync-dev-remote.sh:1020-1023`). The run ends 43 before it reaches the 45 check
(`:1045-1048`).

**Failure scenario.** The implementer follows l.305; both cases fail every time. The contract (CLAUDE.md §5) says to stop
on a contradiction, or the implementer improvises a fault in the production script, which l.302 forbids.

**Plan fix (l.305, two clauses).**
- (a) Arm when `events.log` contains an `adopt` event with `"setCurrent":false` (only the shim's adopt writes one; setup's
  adopt of id0 has `true`), and the one-shot flag file is absent. Equivalent: the shim touches a flag file after its adopt.
- (b) Arm the flag from the stub `npm run db:migrate` (it runs after the 43 check), or generate the case with
  `-SkipMigrate`. State which.

**Acceptance:** `bash tests/sync-dev-remote.test.sh`: promote-partial shows `release: RELEASE READY`, no
`release: PROMOTED`, `readlink current` = the new id, cause `promote-partial`, exit 55; the conflict case shows
`FAIL pre-restart revalidation`, exit 45, MainPID unchanged, no `kill`.

### K-02 MED: the all-hooks-unset success and 54 cases cannot pass under option B (the real `build` runs and ends 52)

**Evidence.**
- l.305: "**All hooks unset (G-01):** one success case and one 54 case, with the payload's own unset line unmodified
  (stubs reached only through `PATH`)". REVIEW-rev6 J-03's acceptance uses the same success case.
- With the unset line unmodified, `AFLDB_RR_BUILD_SHIM` is unset, so step 2 runs `afldb_rr_release build` (l.200, l.203).
- The real `cmdBuild` admits on the real host's memory and disk (`release.mjs:1472-1483`), then runs `npm ci` and
  `npm run build` with `PATH = dirname(process.execPath):…` (`:1379-1380, 1496, 1524-1525`). `AFLDB_RR_NODE` is the real
  node the stub's `ExecStart` answer names (`test.sh:527, 614, 618-623`), so the real `npm` beside it runs `npm ci` in an
  extracted seed that has no `package.json`. Even a reached stub `npm` (`test.sh:492-520`) produces no tree that passes
  V1-V7 and the boot smoke. This is REVIEW-rev6 J-01's own evidence; option A was the way around it and was not chosen.

**Failure scenario.** Both cases end **52** at step 2. To get green the implementer either sets the shim in them (so the
unset line is no longer unmodified and the case no longer says what l.305 claims), or drops them, losing the G-01 proof
(REVIEW-rev3-fable G-01, HIGH) that the post-promote path is `set -u`-safe with hooks unset.

**Plan fix (l.305, the "All hooks unset" bullet; l.304 gains one assertion).**
- Redefine the success case and the 54 case as "**every hook unset except `AFLDB_RR_BUILD_SHIM`**": the harness replaces
  the payload's hook-unset line with the same line minus that one name, plus `AFLDB_RR_BUILD_SHIM='<shim>'`. No
  `AFLDB_RR_SYSTEMCTL`, `_JOURNALCTL`, `_HOST_STATE`, `_FAULT`, `_SMOKE_PORT` or `_PID_MODE`; stubs through `PATH` only.
- Add (or designate the existing "build fails → 52, with no promote call" case as) **one case with the unset line fully
  unmodified**, expected **52**: `events.log` has `build-start` and no `promote`, or the output has the real tool's
  admission refusal; `current` = id0; MainPID unchanged. This exercises the `${AFLDB_RR_BUILD_SHIM:-}` reference unset and
  the real `build` call path.
- Say in the plan that, together, every hook reference is then exercised in its unset state at least once, and that the
  first run with no hook at all that reaches promote is L3 (rehearsal R2 sets hooks too, l.462-483).

**Risk of the fix:** none to the product; it narrows one test claim and states it. No owner decision: the hook stays
within D-392-8 and the production payload is unchanged.

**Acceptance:** the all-but-shim success case shows `release: HOST GATE PASS`, `release: PROMOTED` and
`release: STATUS PASS <new id>` with no `--host-state` in the calls log; the unmodified case ends 52 with no `promote` event.

### K-03 LOW: shim contract details the plan leaves to the implementer

- **Verdict line shape.** l.172 anchors `^release: RELEASE READY <id> ` (trailing space; the real line continues
  ` (N files, …`, `release.mjs:1627`). A shim that prints exactly `release: RELEASE READY <id>` (l.203) never matches: 52
  in every building case. The shim must print trailing text.
- **Root.** `afldb_rr_release` adds `--root` itself (l.176), so "the same build arguments" (l.203) carry none, and
  `AFLDB_RR_ROOT` is a plain payload assignment (l.269-273), not exported like `AFLDB_RR_NODE`/`AFLDB_RR_TOOLS` (l.95,
  l.135). The harness must bake the root into the shim, or the script passes `--root "$AFLDB_RR_ROOT"` to it.
- **Design.** The plan's adopt command has no `--site-design`, so every candidate is `classic (adopted)`
  (`release.mjs:874`). The ISSUE-388 cases with another gated design (`test.sh:1149-1155`) then end 51 at step 3. The shim
  should pass `--site-design "$AFLDB_SITE_DESIGN"` (and model `STUB_SD_BAKES`); if it writes a record instead, the record
  must not be newer than the BUILD_ID it writes (`:883`).
- **Unique ids.** `publish` refuses an existing `releases/<id>` (`:1371`); a case that deploys twice at one pin needs a
  distinct BUILD_ID per shim call.

### K-04 LOW: the superseded "`sudo` exactly once" bullet is still in §3

l.304 keeps "`sudo` exactly once, as `sudo -n systemctl restart`, inside the `auto` branch … (G-11)" beside the rev 7
bullet that replaces it (l.217 says "replacing"). Implemented literally, the old one fails on the owner-command literal.
Delete it or mark it superseded.

### K-05 LOW: text moved into the script mentions `sudo` outside the two permitted places

The restart block that moves (`sync-dev.ps1:428-472`) carries the word in two `echo` messages (`:465`, `:467`) and in
comments (`:430`, `:460`). Under l.217 every occurrence other than the one invocation line must sit inside the owner-command
literal. Reword the two messages and keep `sudo` out of the script's comments (or scope the assertion to non-comment lines
and say so). Do not weaken the assertion.

### K-06 LOW: gate item 2 and the migration-only run before L1

l.80 (J-11) gives a migration-only run a "before L1 (no `current`)" INFO branch; l.351 says the merged script "fails every
DEV gate until L1 exists". Items 1, 3 and 4 are explicitly skipped for migration-only (l.87, l.108); item 2 (l.109-121)
and item 11 are not stated. Either reading is safe. One sentence settles it; the natural one is "a migration-only run
skips item 2 as well", which makes l.80's branch reachable and narrows l.351 to building and restarting runs.

### K-07 INFO: notes (no work)

- Put the hook unset **beside** `sync-dev.ps1:331`, as its own line, not on it: `tests/sync-dev-static.test.ps1:144` and
  the harness `sed` at `tests/sync-dev-remote.test.sh:612` both match that exact line.
- l.304's rewrite list still cites `:366` for the migration-only content; l.710 records the correction (`:340-363`).
- l.21 says rev 7 "is implemented on branch"; nothing is on disk yet.

## Acceptance for implementation

1. **Before any code:** the orchestrator amends `issues/open/AFLDB-ISSUE-392.md` for K-01 and K-02 (l.305, and one
   assertion at l.304), with a changelog line. K-03 to K-06 are optional one-line clarifications in the same edit.
2. `deploy/release.mjs` stays unchanged (l.35-40). If implementation shows otherwise, stop and amend.
3. Workstation: `powershell -NoProfile -ExecutionPolicy Bypass -File tests\sync-dev-static.test.ps1` shows the single
   `sudo` invocation line, the single owner-command literal, `:326`/`:356` byte-identical, `AFLDB_RR_BUILD_SHIM` unset by
   every payload kind, and the per-kind payload sizes with at least 300 spare on the maximum.
4. DEV host, fresh disposable workspace: `bash tests/sync-dev-remote.test.sh` shows the K-01 and K-02 acceptance lines
   above, plus the success case's `release: ADOPTED … current stays <id0>` (the real adopt, from the shim), then
   `release: PROMOTED`, then `release: STATUS PASS <new id>`. No case stubs `status` or passes `--no-live`.
5. `npx vitest run tests/deploy-release.test.ts` (the real `build`; unchanged).
6. The real `build` on the route is proven only by rehearsal R1/R2 (l.203). The rehearsal, merge and §6 each still need
   their own owner approval (l.578).

All commands above are proposals for the user to run (CLAUDE.md §9).

Files written by this review: this file only.
