# The rehearsals, 27 December 2026

All runs are rehearsals: disposable data, no contact with production. T is `cb4b74038612663b8381bb18f95894c18f19ef5b`: the RUNBOOK gained one sentence in section 4c. The release scripts are those of `SREV4` `f60ee471`, unchanged.

## 1. What each rehearsal needs, and what the owner authorised

The owner authorised "isolated, non-privileged Docker rehearsals" and forbade privileged containers. The harnesses were read before anything ran:

| Rehearsal | Needs, in its committed form | Covered? |
|---|---|---|
| `d4p4` (access hold and use lease) | containers with one added capability, `SYS_PTRACE`: a check reads other users' open files, and without it reports "no lease" when it cannot see | **no.** An added capability is more than an ordinary container, so it was not used |
| `qbs-run` (the G0 gate end to end) | three added capabilities (`SYS_ADMIN`, `DAC_READ_SEARCH`, `SYS_PTRACE`) and AppArmor switched off, because it boots systemd | **no** |
| `rehearse-d4` | a user service; no docker | not repeated: its inputs (`scripts/`, its two harness files, the old packet it compares with) are unchanged since 541 of 541 on 26 December |

**Route used instead: an emulated machine inside an ordinary container.** The program is QEMU 8.2.2, `qemu-system-x86_64`, in pure software emulation (`-accel tcg`; no `/dev/kvm`).

| Question | Answer |
|---|---|
| Is QEMU installed on the DEV host? | **No, and it was not installed there.** It exists only in a container image built for this cycle, `c1227-351-qemu:1` ([Dockerfile](rehearsals/vm/Dockerfile)). The build downloaded it, and an Ubuntu kernel file, from Ubuntu's archive |
| Privileges of the containers that run it | ordinary: no `--privileged`, **no added capability**, AppArmor unchanged, no device, no docker socket. The emulator runs as uid 1000 with `--network none` and memory and CPU limits. One short helper builds the disk image as root of its own container, with docker's default rights and no network. In the first emulated `d4p4` run it had a memory limit but no CPU or process limit, and the container used to export the image had a random name and no cycle label (it is never started); both are corrected for later runs |
| Changes to the host | none to packages, docker settings, services or kernel. Files only in this cycle's workspace; the image and workspaces are removed at the end |
| Who is root where | the systems under test are root of the emulated PC only. That gives the harness what it needs without any right on the host |
| What stays the same | the scenario files, the scripts under test and their expected results are the committed bytes. The committed differences: how the systems start, names, labels, limits, workspace paths, and longer timers for a slow machine; `docker exec` and `docker cp` of `qbs-run` go through an SSH channel into the emulated PC; and **the drivers' own check that they equal the committed bytes is switched off**, because they are changed. The `.diff` files show every changed line |

## 2. Results

### 2.1 `d4p4` in ordinary containers, without the added capability

DEV host, 26 December 21:04 to 21:13Z: **17 of 22 scenarios passed, 5 failed**; harness result FAIL. Of the single checks 431 passed and 17 failed. No container or image of the run was left. The summary's `workspaces=1` was the workspace of the emulated run, already waiting in the queue; this run's own was removed.
Failed: `promote-hold-eof`, `promote-hold-term`, `promote-hold-kill9`, `promote-after-check-eof`, `lease-squatter`. Cause: without `SYS_PTRACE`, root in the container cannot see another user's open files, so the tool cannot name the process that holds the lease. That is the known need of the harness and not a fault found in the release scripts, **but these five are not proved by this run.** All 22 last passed on 22 December at `1f0d044f`.
[Summary](rehearsals/c1227-d4p4-caps-summary.txt), [checks](rehearsals/c1227-d4p4-caps-checks.txt), [difference from the committed harness](rehearsals/c1227-d4p4-caps-derived.diff).

### 2.2 `d4p4` in emulated machines

DEV host, 26 December 22:07 to 23:08Z (61 minutes): **21 of 22 scenarios passed, 1 failed**; harness result FAIL. Of the single checks 447 passed and 1 failed. Nothing was left behind.

* **The five scenarios that failed in 2.1 all passed here.**
* `promote-checks` failed on one single check: ending the hold is expected to wait 0 seconds, and it waited 1. Nobody held the lease, and DRAINED and RELEASED came in the right order. The same scenario passed in 2.1. Likely the one-second counter on a slow emulated machine, **not proven**. The expected result was not changed and the run was not repeated to get a better one.

So each of the 22 scenarios passed in at least one of the two runs, **but no single run passed them all, and neither is a pass of the committed form.** The last of those is 22 December.
The scripts in `rehearsals/` were corrected afterwards (names, limits, network, start outside the queue); the difference file shows what ran.
[Summary](rehearsals/c1227-d4p4-vm-summary.txt), [checks](rehearsals/c1227-d4p4-vm-checks.txt), [difference from the committed harness](rehearsals/c1227-d4p4-vm-derived.diff).

### 2.3 `qbs-run` in emulated machines

| Run | Result |
|---|---|
| Trial of the long-lived machine | failed twice: systemd came up, but the harness could not log in. **Cause: Ubuntu's kernel ignores the start option that should have set the network address.** The guest now sets it itself. Third trial 26 December 23:12Z: reachable after 18 s, as expected |
| `qbs-run`, first try, 22:44 to 23:12Z | **failed in the set-up**, for the same reason, before any gate check ran. It says nothing about the gate |
| `qbs-run`, second try, 23:13 to 23:49Z (36 minutes) | **PASS: 7 of 7 scenarios** (`c1` to `c4`, `r1` to `r3`), on a day that is no sitting day. Nothing was left behind |

[Output](rehearsals/c1227qbs2-run.txt), [difference from the committed harness](rehearsals/c1227qbs2-derived.diff). The harness printed its PASS line and its clean-up line; the exit code of the outer driver was not captured, because the session was stopped then. **This is a pass in emulated machines, not of the committed form**, whose last pass is 4 December at `d2515d58`. The scripts compared and run are those of `b5fcd051`. In this run the two emulators had low priority (`nice 15`) and a time limit, outside the shared queue.

The committed form of both stays outstanding: `d4p4-run.sh <REV> <RID>` needs `--cap-add SYS_PTRACE`; `qbs-run.sh <REV> <RID>` needs `SYS_ADMIN`, `DAC_READ_SEARCH`, `SYS_PTRACE` and AppArmor off for its two containers. The owner has not authorised that, and it would have to be asked for by name.

**Neither run can prove the dated revision**, which does not exist yet. Both are repeated there.

## 3. The other harnesses at T

| Check | Where | Result | Exit |
|---|---|---|---|
| [printed-check](../../release-18a018d6-successor-20261201/evidence/printed/c1227-t1-run.txt) | workstation | **82 passed, 0 failed** | 0 |
| [succ4-block-test](../../release-18a018d6-successor-20261201/evidence/succ4/c1227-t1-run.txt) | workstation | **13 of 13** | 0 |
| [reboot-check-test](../../release-18a018d6-successor-20261201/evidence/reboot-check/c1227-t1-run.txt) (B22) | DEV host, simulated | **195 passed, 0 failed** | 0 |
| `m119` | – | not repeated: `scripts/` and its harness are unchanged since 180 of 180 at `8a70d8b2` | – |
| `qbs-wrapper-test`, unchanged, on the unmerged proposal's copy of the wrapper | workstation and DEV host | 89 passed, 0 failed, on each | 0, 0 |
| `qbs-redate-export-test`, `zone-rule-check` | – | not repeated: inputs unchanged since 26 December (15 of 15; 1,826 days) | – |
