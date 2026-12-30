# After a rollback with the writer guard still set: what it costs, and what to decide

ISSUE-351, 30 December 2026. **A proposal for the owner. Nothing here is approved, and production was not read.** The rules behind it: [RECOVERY-DR5](../../release-18a018d6-successor-20261201/RECOVERY-DR5.md).

## The situation

The database is at 119, `7d92042f` serves again, and `afldb_import` cannot log in. The clear refuses, on purpose. It stays like that until a release that knows 119 serves and is accepted, or until the owner
decides otherwise in writing. Nothing ends it by time.

**Recommendation:** outside the season keep the guard and hold the next sitting within seven days. In the season decide at 24 hours at the latest. Do not lift the guard only because a job reports a failure.

## What happens to each part

| Part | While the guard is set | Lost, or only later? |
|---|---|---|
| Public site, search, sign-in | works, on `7d92042f` | nothing |
| Backups, off-host copy | work | nothing |
| AFL API import (nightly, about 05:00) | fails at the login, one failure a night | later: each run reads the whole season again. Lost is only a value the source itself overwrites in between |
| AFL Tables import | does nothing anyway; it is retired in both releases | nothing |
| Brownlow settle (every five minutes) | does nothing while its switch is off, which is normal; if it is on, 12 failures an hour | later, except the live order of the count on the night, which cannot be shown afterwards |
| E-mail receipt | works, every five minutes; files are stored | nothing |
| Checking of submitted files | files of results and of player statistics show an error about unreadable authority | validate them again after the clear |
| Promotion of submissions | refused | later, by hand, one by one |
| Admin edits of data | refused; the page shows an error, nothing is saved | the editor's work of that moment: type it again |

The backlog is therefore small and of two kinds: one import run that catches up by itself, and people's work that waits.

## After 6 hours, a day, two days, a week

| After | Outside the season (now until the first match of 2027) | In the season | Decide |
|---|---|---|---|
| **6 hours** | nothing visible. Editors cannot save | on a match day: no results or statistics can be entered by hand | whether the sitting can still be finished today. Written by 18:00 |
| **24 hours** | one failed AFL API run, with its report if that alarm is installed | last night's matches are missing on the site, and visitors see it | outside: date of the next sitting. In season: next sitting within a day, or the emergency lift |
| **48 hours** | two failed runs. A **different** fault of the import is now hard to see behind the expected one: read the reason each day | a round may be incomplete; tables and ladders are behind | in season: do not go past this point without a new written decision |
| **7 days** | about seven failed runs; files waiting for promotion; editors wait a week | a whole round and the next one's fixtures are missing. Not acceptable | a new decision in any case. If no sitting is possible in the next days: the emergency lift, with its end date |

These are consequences read from the timers and code of the two releases, not measurements. Which timers and which alarm are switched on at production has to be read there on the day.

## The three ways out

1. **Finish the release** (preferred). A new sitting starts at 119: row 5a says `ALREADY APPLIED`, rows 6 to 15 follow, then the normal clear. It takes a new date, a new access hold and the backup gate of that day.
   A new **build** of `3439bb3f` works with this packet. A new **candidate** does not: its own packet must first be able to take over this guard. That is not built.
2. **Keep the guard** and accept the table above, with a date.
3. **Emergency lift.** Jobs and editors work again; D-R5 is then a printed rule only. It is a separate written decision each time, and nothing in this paper gives it.

## Attended recovery checklist (copy into the sitting record)

**At once, after the rollback**
- [ ] row R ended with its result line, and the site answers. Time: ____
- [ ] `G state`: `SUSPENDED`, ledger 119, release head 118, `NOT PERMITTED`. Token: ____. Anything else: stop, table "When neither set nor clear works"
- [ ] row 5g's `writer refused` printed `M119 RESULT WRITER REFUSED`: ____
- [ ] the access hold is released; the paused system timer runs again (§4c)
- [ ] editors told: nothing can be saved, promoted or validated until: ____
- [ ] nobody starts a GAP-029 stage, above all not the label tool

**Before 18:00 of the same day**
- [ ] decision written: finish today / next sitting on ____ / keep until ____ / emergency lift, decision id ____
- [ ] reminder set for the end of that decision, on a second device

**Each day while it lasts**
- [ ] `G state` still `SUSPENDED`, same token
- [ ] the failed runs name `not permitted to log in` and nothing else. Another reason is a real fault: ____
- [ ] last night's backup and its off-host copy are there
- [ ] 24 hours (season) or 7 days (otherwise) reached: a new decision

**Recovery**
- [ ] new sitting: row 5a `ALREADY APPLIED`; rows 6 to 15; evidence made from this start; `G clear accepted`: `CLEARED`
- [ ] row 15w: `WRITER OPEN`
- [ ] the reconciliation list of RUNBOOK §4d, complete. The next import is left to its timer; its result: ____
- [ ] files validated during the guard are validated again, then promoted by hand. Number: ____
- [ ] editors told that they can work again
