# The rehearsals, 27 December 2026

All runs are rehearsals: disposable data, no contact with production. T is `cb4b74038612663b8381bb18f95894c18f19ef5b`: the RUNBOOK gained one sentence in section 4c. The release scripts are those of `SREV4` `f60ee471`, unchanged.

## 1. What each rehearsal needs, and what the owner authorised

The owner authorised "isolated, non-privileged Docker rehearsals" and forbade privileged containers. The harnesses were read before anything ran:

| Rehearsal | Needs, in its committed form | Covered? |
|---|---|---|
| `d4p4` (access hold and use lease) | containers with one added capability, `SYS_PTRACE`: a check reads other users' open files, and without it reports "no lease" when it cannot see | **no.** An added capability is more than an ordinary container, so it was not used |
| `qbs-run` (the G0 gate end to end) | three added capabilities (`SYS_ADMIN`, `DAC_READ_SEARCH`, `SYS_PTRACE`) and AppArmor switched off, because it boots systemd | **no** |
| `rehearse-d4` | a user service; no docker | not repeated: its inputs (`scripts/`, its two harness files, the old packet it compares with) are unchanged since 541 of 541 on 26 December |

**Route tried instead: an emulated machine inside an ordinary container.** The container has the default capabilities only, no network, no device, and memory, CPU and process limits. Inside it QEMU emulates a whole PC in software. The systems under test run as
root of that emulated PC, which is not root of the host. No setting of the host or of docker changes. The images the harnesses build are used unchanged as the disks.

## 2. Results of the emulated runs

_In progress when this was written: waiting for a slot on the shared DEV host. Nothing is claimed yet._

## 3. The other harnesses at T

| Check | Where | Result | Exit |
|---|---|---|---|
| [printed-check](../../release-18a018d6-successor-20261201/evidence/printed/c1227-t1-run.txt) | workstation | **82 passed, 0 failed** | 0 |
| [succ4-block-test](../../release-18a018d6-successor-20261201/evidence/succ4/c1227-t1-run.txt) | workstation | **13 of 13** | 0 |
| [reboot-check-test](../../release-18a018d6-successor-20261201/evidence/reboot-check/c1227-t1-run.txt) (B22) | DEV host, simulated | **195 passed, 0 failed** | 0 |
| `m119` | – | not repeated: `scripts/` and its harness are unchanged since 180 of 180 at `8a70d8b2` | – |
| `qbs-wrapper-test`, unchanged, on the unmerged proposal's copy of the wrapper | workstation and DEV host | 89 passed, 0 failed, on each | 0, 0 |
| `qbs-redate-export-test`, `zone-rule-check` | – | not repeated: inputs unchanged since 26 December (15 of 15; 1,826 days) | – |
