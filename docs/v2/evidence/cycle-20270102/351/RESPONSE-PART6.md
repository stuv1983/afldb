# Answers to part 6 of the external review

ISSUE-351 and ISSUE-352, C8 r13, 2 January 2027. The review ended with **FAIL** for C8 r12. This is the one narrow, undated revision it asked for. **It is not accepted by anybody yet, nothing in it is approved, nothing was installed, and production was not contacted.** The candidate `3439bb3f`, migration 119 and the release architecture are unchanged.

Each new negative case ran on the unchanged r12 bytes first. Which bytes ran, with what result, the failed runs included: [EXECUTIONS.md](EXECUTIONS.md).

## The findings

| Finding | On r12 | Correction | Shown by, on r13 | What remains |
|---|---|---|---|---|
| **R12-01 HIGH** a failed or incomplete reading counted as "none" | with `sort` or `ls` failing once, the pull ended **with exit 0 and deleted a genuine copy**; a short read lost names of the batch. A damaged note was taken as it was. `AFLDB_OFFHOST_MAX_NEW` was never checked | the names of markers and notes come from one checked reading, compared with what the shell itself sees, before anything is transferred, before the count and before retention. The batch note must be complete, line by line. Not known: alarm, exit 1, nothing deleted; before the transfer, nothing transferred either. The limit is checked with the others, exit 2 | every outside command of these readings fails in turn, at each call, in three ways (nothing and an error; half and an error; half and no error). Each time the faulted pull and **two clean pulls after it** keep the genuine copies, and the hold names the whole batch. Five kinds of damaged note. Eight invalid limits, and two valid ones as controls | one case, below |
| **R12-02 HIGH** two looks were taken for an end | the original transaction stayed open for 90 seconds. `state` said SUSPENDED, exit 0, twice, half a minute apart; `set 119` in between said RESULT SET. Then the lift arrived and the role was open. The same after a clear | the state is `UNRESOLVED`, exit 4, however often it is read. **The evidence of the end is a later transaction that the database confirms:** `set` takes a lock that every set, clear and lift keeps until its transaction is over, and gives the suspension a new marker. While the earlier one is open it cannot be confirmed; one that comes later was made for the old marker and is refused. Without that confirmation everything stays stopped. Until then clear, lift and takeover refuse | the same 90 seconds: UNRESOLVED at both looks, `set` in between not settled, another lift and a clear refused, then the arrival is seen. Also: the original ends without a commit; it reaches the server only after the settling set and is refused; the settling set loses its own answer, before and after its commit, or is late itself; all of it for a clear as well; a history that is gone or unreadable | the three limits below. **The owner has not accepted the risk of a lift: none on production** |
| **R12-03 LOW** a differing copy hid the missing names | with both kinds present: no missing name was printed, and at most 20 differing ones | all missing and all differing names, with both numbers, and then the same refusal, exit 1 | more than 40 missing names and changed copies together, each name compared with the image; then the copies put back: `UNVERIFIED`, exit 3, as before | the comparison with the pull's log is the owner's |

## Limits, in plain words

**R12-01.** If *every* marker is gone while dumps are there, the pull cannot tell that from a first run. It then verifies every dump anew and sets no hold. And a damaged batch note stops every pull until a person has looked; `bounded-pull.md` says what to do.

**R12-02.**
1. The state `UNRESOLVED` comes from the guard's history file, which only root can read. The migration, promotion and rollback scripts run without root: for them it is a rule for people. Row Rg sets the guard before a rollback, and that settles it.
2. Nothing here ends a session. A transaction that never ends keeps the procedure stopped for as long as it lasts.
3. The lock is now the one that excludes itself (`SHARE ROW EXCLUSIVE`, before `SHARE`). Readers go on; the migrator was shut out before too.

## Beyond the three points, in the same lines

Please say if you want any of these handled separately.

- **The list of an existing hold** was read without a check when another dump joined it, so a short read removed names from it. Shown on r12, corrected with R12-01: it is the same fault in the same file.
- **`--keep`** is checked like the limits. `--keep 030` used to mean 24.
- **Two other texts** said "run state in half a minute": for a set and for a takeover whose answer was lost. Neither can open the role. They now say to repeat the command until it is confirmed.

## Kept from r12

R11-03 and R11-05 passed and are untouched. So are the quotes around the four question marks and the corrected unit fixtures.

## The tests themselves

No case was left out. **One expectation changed:** after a clear that was killed before its write, `state` used to say SUSPENDED, exit 0; it now says `UNRESOLVED`, exit 4, because nothing shows that the clear was never sent. In the guard suite a set settles it there, and after two earlier lost answers; in the combined suite once. The cases after them go on with the new token.

**One comparison was wrong and is corrected** in `d8ee6a79477763dc41af318dcdffcb2b2e21d367`, after the scripts and the packet were pinned. The bounded-pull case "too many files at the start" counted a partial file, which an earlier cut pull had left and the next one removes, as a delivered copy. The first run on the pinned bytes failed there, 91 to 1, although the pull had refused and transferred nothing. The case now always has such a file and compares delivered copies only. No tool or script changed in that commit. [EXECUTIONS.md](EXECUTIONS.md) has both runs.

## Findings of the earlier parts

| Finding | Now |
|---|---|
| A18, R10-01 (FAIL) | answered by R12-01 above; installation is the owner's |
| A11, R10-03 (FAIL) | answered by R12-02 above; both stay open until the owner accepts or refuses the risk of a lift |
| A14, R8-04, R10-02 (conditions) | R12-03 above |
| A02, A04, A08, A09, A10, A13, A15, A16, A17, A19, A21, R8-01, R8-02, R8-03, R8-05, R9-03, R9-05, R9-06, R9-07 | conditions unchanged and open. They need production, a dated packet or the owner |

## Internal review

None by a second reader.

## Not decided

The guard on production, the acceptance of the lift's risk and each lift, the interval between PostgreSQL and systemd, the earlier pull script, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date are the owner's.
