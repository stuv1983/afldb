# Answers to part 3 of the external review

ISSUE-351, C8 r10, 31 December 2026. The review ended with **FAIL** at `31ad730b`. This is the one narrow, undated revision it asked for. **It is not accepted by anybody yet, nothing in it is approved, nothing was installed, and production was not contacted.** The candidate `3439bb3f` is unchanged.

Each defect was first shown on the unchanged r9 bytes ([wg-r9-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r9-defects.sh); for the volume, the new test with the r9 tool). Which bytes ran, and with what result: [EXECUTIONS.md](EXECUTIONS.md).

## The findings

| Finding | On r9 | Correction | Shown by, on r10 | What remains |
|---|---|---|---|---|
| **R9-01 HIGH** the emergency form ordered a restart after forbidding it | with the candidate's own `release.mjs`: `do NOT restart`, and after it `systemctl restart afldb` | in the emergency form nothing `release.mjs` prints reaches the operator directly. Its whole output goes to a private file (mode 600) under the heading EVIDENCE ONLY; the transcript shows only its ledger, result, refusal and error lines, and names the file and its checksum. The last line of every outcome is the prohibition, also when nothing moved | the pinned tool itself (`06d79995…`), database stopped: both links and the events written, the **whole transcript** searched for any instruction to restart, start or enable; repeated; a damaged target; errors and kills injected at each point of the tool. Control: the ordinary, guarded form still shows its instruction | a run killed from outside prints no last line. The runbook says so: without that line nothing is restarted, and the command may be repeated. The private file does hold the tool's instruction, marked as evidence |
| **R9-02 HIGH** with an intact guard the emergency form ran as an ordinary rollback | links switched, `OWNER NOW: RESTART`, exit 0; a word that is no mode did the same | the arguments are settled before anything is read. The emergency form then has its own path: it never reads the guard, refuses whenever the server answers or that cannot be told, and names rows Rg and R. It looks at the server again directly before the move | recovered database with the guard intact, units enabled, disabled and running; missing, malformed and surplus arguments; the database coming back between the two looks; a wrong password, a broken setting, a starting server | none known |
| **R9-03 HIGH** an error during the last requests was not seen | role enabled; also with an error at the commit, and with a changed migration head in the release's own record | the journal is read before **and after** the requests, once more as the last read before the change, and again directly after it; then the same run suspends the role. The release's own record (`release.json`) is compared at the last look and after the change | an error at the 12th request, before the write, at the commit; a changed record at the last look and at the commit; a **real systemd service** that writes the error while it answers, without a new start | PostgreSQL and systemd share no transaction: an error or a restart between the last read and the commit lets the role log in for moments. Contained, not closed, as you accepted |
| **R9-04 MEDIUM** takeover without a serving release | done while the service had failed | the active service must run from the linked release; otherwise it is refused, and the role stays suspended. If the service changes during the takeover, it ends HELD | stopped, failed, running from another directory, restarting; a change at the commit | a takeover for an outage does not exist, by choice |
| **R9-05 MEDIUM** lift without a serving release, future file, late use | all three lifted | the same serving rule; a decision file dated in the future is refused; the end of the decision is checked inside the transaction by the server's clock, and once more after it (then the role is suspended again) | the four outage forms; a file from the future; expiry before the write and at the commit | a lift for an outage is **not built**. It would be another form with its own decision. **The lift itself is not approved** |
| **R9-06 MEDIUM** repeating a completed way back failed | the r9 tool in the new test: see [EXECUTIONS.md](EXECUTIONS.md) | without the active record the tool looks for the archived one and proves the completed state again: image identity, no mount, unit or transition, owner and mode, every copy compared. It changes no copy, owner, unit or record, removes only the mount place that a killed command of its own left, and says `ROLLED BACK already` | repeated after every kill and every power cut, also when the last rename was made; states that are **not** complete are refused, each with a case of its own | installation and the real mount are not shown |
| **R9-07 MEDIUM** markers were checked after the repair | the test repeated the command first | after each power cut, the first thing the test does is to check each marker below against its dump, and it keeps the result; then it resumes | the check at every power cut of `rollback` and `activate`; control: a marker without its dump is found | the emulated disk, not the real one |
| **R9-08 LOW** the pause accepted incomplete lines | closed without `ran=`, with a last run in the future, and with 30 February | only the complete line counts; every time must exist in that zone's calendar, weekday included; a last run in the future is refused | each of these, for both kinds of line; control: the complete line closes | the installed timer on production was not read |

## Section 6 and the combined suite

- RUNBOOK section 4a now matches what the script does, with its complete output. The five steps around it are still the owner's, and they are rehearsed with a stand-in for the unit list. **The dated packet has to record production's real unit list and the way back for each unit.**
- The combined suite is kept, has a case with the candidate's own `release.mjs`, and ran on the corrected bytes.

## Findings of the earlier parts

| Finding | Now |
|---|---|
| A01, A03, A05, A06, A07, A12, A20 | behaviour kept; their cases ran again |
| A11, A14 (FAIL in part 3) | R9-01 to R9-06 above |
| R8-01, R8-05 | R9-08 above; the deadline is unchanged and ran again |
| A18 | the check that was missing is R9-07 above |
| A02, A08, A09, A10, A13, A15, A16, A17, A19, A21 | conditions unchanged and open. They need production, a dated packet or the owner |

## Corrections to earlier records

- [RESPONSE-PART2.md](../../cycle-20261231/351/RESPONSE-PART2.md), row A18, said that after each cut the new dump was compared wherever its marker stood. The kill loop did that. The power-cut cases compared only after the command had been repeated, which could have repaired the fault. The row is marked.
- `bounded-pull.md` said that the way back can be repeated after any interruption. After its last rename the repeat stopped with an error, although the work was complete. Tool and text are corrected.
- The clone check in a fresh environment is **still not done**, and is not claimed.

## Internal review

None by a second reader. The author read the changes again after the runs. For r9 there were four such rounds, so this revision depends more on yours.

## Not decided

The guard on production, each emergency lift, OD-12, the backup statements A to F, option 4 and the date are the owner's.

## Correction, 1 January 2027 (C8 r11)

Row R9-05: only the permission to lift ends with the decision. A lift that was made does not end by itself; the owner ends it with `set 119` ([answers to part 4](../../cycle-20270101/351/RESPONSE-PART4.md), R10-03).
