# The rehearsals, 28 December 2026

Disposable data, no contact with production. **Tested commit T: `e7de7cfd397b89ee3a280f394fd4df4841ef77e4`.** Release scripts: `SREV4` `f60ee471`, unchanged. Containers as on 27 December ([what they may do](../../cycle-20261227/351/REHEARSALS.md), section 1): no `--privileged`, no added
capability, no device, no docker socket, no network. The drivers are last cycle's, with this cycle's names and queue ([run.py](rehearsals/run.py)); every line that differs from the committed harness is in the `-derived.diff` files.

**About `a484ce82` in the evidence files.** The `d4p4` runs, the first `qbs` run and the reproduction were made at that commit. It was only ever local and cannot be fetched: it held a private address, so the work was published again in new commits. Nothing tested was lost: `d4p4` takes only its own harness, the packet's scripts and pinned
older commits, and those are the same bytes at T (`d4p4-scen.sh` is blob `cfdd0a1b46f73aa78401b5e74ebc8f875e3d8a72` in both). `main` at the time was `59b22cdb`; only the stand-in for "the reviewed `main`" in the test repository would differ. In the two check listings the account's group list was removed from line 2.

## 1. Why `d4p4` gave 21 of 22 on 26 December

**Proved: a fault of the harness, not of `afldb-phase4.sh`. Nothing had been waited for.**

* The scenario `promote-checks` ends an access hold that nobody else uses and expects `waited-s=0`. The tool calculates that number from bash's `$SECONDS`, which counts whole seconds of the clock. It rises by 1 whenever a whole second passes, even 5 ms later.
* The raw log of 26 December has no `RELEASING` line for that hold. The tool always prints one when something holds the lease. So the lease was free at once.
* [Reproduction](rehearsals/waited-s-repro.sh) with the unchanged tool, 8 rounds per row, nobody holding the lease ([output](rehearsals/waited-s-repro.txt)):

| `release` typed at | Ordinary container (the step takes 8 to 13 ms) | Emulated machine (it takes about 0.4 to 1.2 s) |
|---|---|---|
| 20 to 500 ms after a whole second | always 0 | always 0 |
| 750 to 980 ms | always 0 | **always 1** |
| 990 ms | always 0 | 1 in 7 of 8 |
| 997 ms | **always 1** | always 0: the tool only starts counting after the whole second |

So the cause is where in the second the release falls. The slow machine only makes a hit likely, close to one time in two instead of about 1 in 100. The committed harness could fail this way on any machine.

**Correction, harness only** (`d4p4-scen.sh`, header item 10): the scenario types that release 20 to 100 ms after a whole second. `waited-s=0` is still asserted, unchanged. A stricter check is added: no `RELEASING` line at all. The old check alone let a real wait of
about 0.15 s pass (row `held`, ordinary container: 8 of 8 printed 0, and 8 of 8 had the line). The `held` row of the emulated machine shows nothing: the lease had ended before the tool looked. An emulated machine that needs more than 0.9 s for the step would still fail: at least 2 of the 72 emulated rounds took that long (0.91 and 1.23 s).

**What the corrected scenario does not catch:** a delay that is not a wait for the lease, prints nothing and is shorter than about 0.9 s. In the review a silent delay of 0.3 s passed 6 of 6, one of 1.2 s failed 6 of 6, and a held lease failed every time. The old timing caught a short silent delay only by chance.

**`afldb-phase4.sh` needs no change.** `waited-s` can read up to 1 s too high; it is information for the owner and no script uses it. Changing it would cost a new pin and a review.

## 2. Results

| Set | Where | Time, 28 Dec (UTC) | Result | Exit |
|---|---|---|---|---|
| **`d4p4`** | **emulated machines** | 05:41 to 06:34, 53 min | **PASS, 22 of 22 scenarios in one run**; checks 449 passed, 0 failed | 0 |
| `d4p4` | ordinary containers (native), without the added capability | 05:30 to 05:39, 8 min | **harness result FAIL: 17 of 22 passed, 5 failed**; checks 432 passed, 17 failed. As expected: the five need the right to see another user's processes (section 3). All five pass in the emulated run | 1 |
| `qbs`, first run | emulated machines | 06:34 to 07:11, 37 min | PASS, 7 of 7 (`c1` to `c4`, `r1` to `r3`), on a day that is no sitting day | 0 |
| **`qbs`, second run, at T** | **emulated machines** | 17:45 to 18:20, 36 min | **PASS, 7 of 7**, same scenarios | 0 |

`qbs` was run twice because it sends the current `deploy/release.mjs`, which changed on `main` during the day (start check, PR #183). No input of the other sets changed.

Nothing was left behind by any run. Evidence: [emulated `d4p4`](rehearsals/c1228-d4p4-vm-summary.txt) ([checks](rehearsals/c1228-d4p4-vm-checks.txt), [difference](rehearsals/c1228-d4p4-vm-derived.diff)), [container `d4p4`](rehearsals/c1228-d4p4-caps-summary.txt) ([checks](rehearsals/c1228-d4p4-caps-checks.txt), [difference](rehearsals/c1228-d4p4-caps-derived.diff)), `qbs` [first](rehearsals/c1228qbs1-run.txt) ([difference](rehearsals/c1228qbs1-derived.diff)) and [second run](rehearsals/c1228qbs2-run.txt) ([difference](rehearsals/c1228qbs2-derived.diff)).

**Both sets have now passed completely, but in the derived form, not the committed one**: the committed drivers ask for rights that are not authorised.

## 3. Native or emulated: what each result needs

| Set | Natively possible without special rights? | Reason |
|---|---|---|
| `d4p4`, 17 scenarios | **yes** | no process of another user has to be inspected |
| `d4p4`, 5 scenarios: `promote-hold-eof`, `promote-hold-term`, `promote-hold-kill9`, `promote-after-check-eof`, `lease-squatter` | **no: emulated only** | root must read another user's open files. In a container that takes the added capability `SYS_PTRACE`, which is not authorised. Last native pass 22 December, at `1f0d044f`, with it |
| `qbs`, all 7 scenarios | **no: emulated only** | the two hosts boot systemd, which in a container takes three added capabilities and AppArmor off. Last pass of that form 4 December at `d2515d58`. The client side is native: the workstation's own Windows SSH client |

**No result needs native execution to be valid.** These checks are about rights, locks, signals and refusals. The emulated machine runs a real Ubuntu kernel of the same version as the DEV host, with a real root. What emulation cannot show is speed, and nothing here claims a duration.
What neither form shows: production's real accounts, firewall, network path and load.

The hardware emulation device exists on the DEV host but is not open to the account used, and no right was added to reach it.

## 4. The other harnesses

Not repeated, because RUNBOOK, scripts and these harnesses are byte-identical to `cb4b7403`: `printed-check` 82 / 0, `succ4-block-test` 13 of 13, `reboot-check-test` 195 / 0 (all 27 December), `rehearse-d4` 541 / 0, `qbs-redate-export-test` 15 of 15, `zone-rule-check` (26 December), `m119` 180 / 0 (24 December). `d4p4-scen.sh` is used by `d4p4` only.

**None of this proves the dated revision**, which does not exist yet. All of it is repeated there.
