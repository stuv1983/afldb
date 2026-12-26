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
| Privileges of the containers that run it | ordinary: no `--privileged`, **no added capability**, AppArmor unchanged, no device, no docker socket. The emulator runs as uid 1000 with `--network none` and memory and CPU limits. One short helper builds the disk image as root of its own container, with docker's default rights |
| Changes to the host | none to packages, docker settings, services or kernel. Files only in this cycle's workspace; the image and workspaces are removed at the end |
| Who is root where | the systems under test are root of the emulated PC only. That gives the harness what it needs without any right on the host |
| What stays the same | the scenario files, the scripts under test and their expected results are the committed bytes. The committed differences are only how the systems start, names, limits, and longer timers for a slow machine |

## 2. Results

### 2.1 `d4p4` in ordinary containers, without the added capability

DEV host, 26 December 21:04 to 21:13Z: **17 of 22 scenarios passed, 5 failed**; harness result FAIL. Of the single checks 431 passed and 17 failed. No container or image was left.
Failed: `promote-hold-eof`, `promote-hold-term`, `promote-hold-kill9`, `promote-after-check-eof`, `lease-squatter`. Cause: without `SYS_PTRACE`, root in the container cannot see another user's open files, so the tool cannot name the process that holds the lease. That is the known need of the harness and not a fault found in the release scripts, **but these five are not proved by this run.** All 22 last passed on 22 December at `1f0d044f`.
[Summary](rehearsals/c1227-d4p4-caps-summary.txt), [checks](rehearsals/c1227-d4p4-caps-checks.txt), [difference from the committed harness](rehearsals/c1227-d4p4-caps-derived.diff).

### 2.2 Emulated machine

| Run | State | How |
|---|---|---|
| Trial of the machine, first way (one scenario, then power off) | **works**: started and ended in 13 s, exit code passed through | [shakeout.sh](rehearsals/vm/shakeout.sh) |
| Trial, second way (systemd, long-lived) | first try **failed**: systemd came up, but the harness could not log in, likely because the guest had no working network setup. Corrected in the start options; the repeat is **queued** | same |
| `d4p4`, all 22 scenarios | **queued** on the DEV host's shared queue | `python d4p4-derived.py <REV> <RID> vm` |
| `qbs-run` | **queued** | `bash qbs-hold.sh <REV> <RID>` |

Results will be added in a later commit. **Until then nothing is claimed for `qbs-run`, nor for the five failed scenarios.** If the emulated route fails, the outstanding procedure is the committed one: `d4p4-run.sh <REV> <RID>` needs `--cap-add SYS_PTRACE`; `qbs-run.sh <REV> <RID>` needs `SYS_ADMIN`, `DAC_READ_SEARCH`, `SYS_PTRACE` and AppArmor off for its two containers. The owner has not authorised that, and it would have to be asked for by name.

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
