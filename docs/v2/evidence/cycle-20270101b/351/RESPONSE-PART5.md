# Answers to part 5 of the external review

ISSUE-351 and ISSUE-352, C8 r12, 1 January 2027. The review ended with **FAIL** for C8 r11. This is the one narrow, undated revision it asked for. **It is not accepted by anybody yet, nothing in it is approved, nothing was installed, and production was not contacted.** The candidate `3439bb3f`, migration 119 and the release architecture are unchanged.

Each new negative case ran on the unchanged r11 bytes first. Which bytes ran, with what result, the failed runs included: [EXECUTIONS.md](EXECUTIONS.md).

## The findings

| Finding | On r11 | Correction | Shown by, on r12 | What remains |
|---|---|---|---|---|
| **R11-01 HIGH** an excessive batch in a failed or cut run left no hold | five new dumps beside an orphaned marker, a pending sidecar or a failed verification: no hold, and the next clean pull deleted genuine copies. The same after several failed runs that were above the limit only together, and after a cut | new dumps are counted **from the last pull that ended in order**, in `.retention-batch`. The hold is on the disk **before the first marker above the limit**. If it cannot be written, that marker is not made. Under a hold every further dump joins its list. Only the operator ends it. The way back of the volume carries both notes along | each of the three combinations, several failed runs, a cut before each outside step of an excessive run, a hold that cannot be written; each time the next clean pulls keep the genuine copies and the hold. Controls: three new dumps over a failed and a good run need no hold; the first pull may verify many | two consequences, below |
| **R11-02 MEDIUM** a lost answer looked like a refusal | `WG STOP`, exit 1, and seconds later the change arrived and the role was open. A decision that ended between the last look and the commit did not stop the change | `WG STOP` only when the script or the database itself refused. Otherwise `WG UNKNOWN`, exit 4, with the steps of reconciliation; `RECOVERY-DR5.md` has them as a section of its own. The interval is described as it is: after the last look, directly before `COMMIT`, nothing closes it | answer lost before the commit, commit arriving late, answer lost after it, database gone; the end passing inside the interval: the change is made, and the same run suspends the role again. Killed there, the role stays open and `state` says `OVERDUE` | **the owner has not accepted manual restoration. No lift on production until that is written.** No service that ends a lift was built |
| **R11-03 MEDIUM** the prohibition depended on the clean-up | a tool directory that could not be removed: no last line at all. A private file that could no longer be written: nothing said so | one exit routine: it keeps the result, tries the clean-up for at most 30 seconds, names a failure, and prints the prohibition last. The recorder's own exit code is read, and the file is checked: the one that was made, with its first line, holding all output. Before the move a failed recording stops the run; after the move the result stands | clean-up failing after a move, a refusal and a failed tool, and in the ordinary form; recording failing before and during the move, with the file unwritable, gone, or the recorder alone reporting an error; all three failing together. The exit code is each time the one without the failure | SIGKILL, a power cut or a lost connection leave no last line. The runbook keeps its rule for a missing one |
| **R11-04 LOW** only 40 missing names | names after the fortieth were not printed | every name, each on its own line; exit 3, no word of completion | more than 40 missing names, compared one by one with the image | the comparison with the pull's log is the owner's |
| **R11-05 LOW** two checks of the volume test used `sha256sum -c` | a sidecar naming another dump would have passed there: `sha256sum -c` accepts it, as a premise in the test shows | one function compares a marker with its own dump, for all three uses, also before the repeat | both negative controls: a sidecar that names another dump, and other bytes under the right name | the emulated disk, not the real one |

**Two consequences of R11-01.** If no pull ends in order for four days or more, a hold is to be expected, also when every dump is genuine. And if the very first pull into an empty directory is cut off, the next one sets a hold. Both err on the side of keeping copies; `bounded-pull.md` says what to do.

## The earlier pull script (section 7)

`bounded-pull.md`, "The earlier script: a decision that is open", now says that restoring `a3775aea…` is **the owner's decision and has not been made**. Until it is written down, the schedule stays suspended after a failed installation or a way back. It lists three choices (suspend; restore for attended pulls only; restore with its schedule, risk accepted in writing with an end date) and the conditions under which the schedule stays suspended whatever is chosen.

## Found while doing this, not by the review

**An unquoted `?` in four comparisons of `r1-writer-guard.sh`.** The shell replaces it with one-character names of the directory the script is started in. With two such names, `set 119` was refused for no reason of its own. With exactly one, the check that the serving release is a known one did nothing. One of the four is in C8 r8 already, two more came with r9 and one with r11. Both effects are shown on r11; the correction is the quotes alone. It is outside the five points of the request: please say so if you want it handled separately.

## The tests themselves

No assertion was weakened and no case left out. What failed on the way, and why, is in [EXECUTIONS.md](EXECUTIONS.md).

## Findings of the earlier parts

| Finding | Now |
|---|---|
| A18, R9-01, R10-02, R10-03 (FAIL in part 5) and A11, A14, R8-04 | answered by R11-01 to R11-04 above; A11 and R10-03 stay open until the owner accepts or refuses the risk of a lift |
| R10-01 (conditions) | R11-01 and R11-05 above; installation is the owner's |
| A02, A04, A08, A09, A10, A13, A15, A16, A17, A19, A21, R8-01, R8-02, R8-03, R8-05, R9-03, R9-05, R9-06, R9-07 | conditions unchanged and open. They need production, a dated packet or the owner |

## Internal review

None by a second reader.

## Not decided

The guard on production, the acceptance of the lift's risk and each lift, the interval between PostgreSQL and systemd, the earlier pull script, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date are the owner's.
