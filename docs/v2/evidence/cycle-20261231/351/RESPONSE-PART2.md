# Answers to part 2 of the external review

ISSUE-351, C8 r9, 31 December 2026. The review ended with **FAIL** at `7245b1bc`. This is one new, undated engineering revision. **It is not accepted by anybody yet, nothing in it is approved, nothing was installed, and production was not contacted.** The candidate `3439bb3f` is unchanged.

Every defect below was first shown on the unchanged r8 files where that was practical ([wg-r8-defects.sh](../../release-18a018d6-successor-20261201/rehearsal/writer-guard/wg-r8-defects.sh)). Which bytes ran, and with what result: [EXECUTIONS.md](EXECUTIONS.md).

## The findings that blocked

| Finding | Correction | Shown by | What remains |
|---|---|---|---|
| **R8-01 HIGH (A09)** a failed update closed the pause | `od16-state` prints two facts, the next run and the last run. `pause-close` closes only with a next run in the future and no failed update. A failure is written down and stays outstanding. After a second, later failure `pause-close-failed <DECISION>` can close it. Row 0 and row N refuse until then. Closing is one rename | on r8 a failed update closed the pause and row N could start. r9: first and repeated failure, no next run, next run in the past, a run that was not yet due, malformed lines, resumption, a kill before the rename, another session of the account | the installed timer and service on production were not read. Another workstation does not see the file |
| **R8-02 HIGH (A11)** rollback after a clear left writers open | `r1-rollback.sh links` takes the serving lock and requires the guard, with no session left, **before** it moves a link, also when the site is down. `verify` reads it again. Other ways to write do not stop the suspension at 119; it then ends HELD and the rollback waits. When the server gives no answer at all there is a separate form with the owner's decision id: it refuses while any unit of AFLDB runs or would start with the host; then it moves the links, says NOT GUARDED, forbids the restart and ends with exit 6 | on r8 the links moved with writers open and a job connected, and the restart was offered. r9: a failed application, an open writer session, a kill at each boundary, the restart from the half finished state, a stopped database, a wrong password, a broken setting | the rehearsal replaces `release.mjs` by a stand-in at this place; part 1 and the full release rehearsal use the real one. For the emergency form the list of enabled units is a stand-in too; the owner's five steps around it are written, not rehearsed on production's units |
| **R8-03 HIGH (A11)** the clear could pass over a change | one serving lock for promotion, rollback, clear and lift. The evidence names the suspension's token and must be younger than it. The part of the acceptance that the host can see is read twice; after the second reading the release, its start, the role and the ledger are read once more and nothing but the write follows. After the commit the same run looks again, and suspends the role if anything differs. A clear that was killed is recognised by `state` (exit 4). The ticks must span 1800 seconds; there is no tolerance | on r8: an old acceptance cleared a new suspension; a restart at the commit left the role open; 29 minutes counted; a rollback ran in the middle of a clear. r9: each of these, a restart during the second look, a real restart of a systemd service at the commit, a kill directly after it | **PostgreSQL and systemd share no transaction.** A restart between the last look and the commit lets the role log in for moments; if the run is killed there too, until somebody runs `state`. This is contained, not closed |
| **R8-04 HIGH (A14)** the volume's way back needed the harness | the tool mounts only at one place of its own and clears exactly that, after checking the file behind it. The directory below the mount is closed while a volume exists, so a pull script that knows nothing of volumes is refused without the mount, also after a restart. New files appear complete or not at all. The harness unmounts nothing for the tool | a kill before each of the wrapped state-changing calls of `rollback` and `activate` (systemctl, mount, umount, rsync, rm, mv, rmdir, sync, mktemp, mkdir, chown, chmod), and then a power cut before each of them; wherever an unfinished rollback leaves the directory closed, the new and the restored old pull are both run, and neither writes anything below; while the volume is still mounted, the old pull may write into it; no mount and no loop device is left; an unrelated temporary mount stays | installation, the real image, the real mount and the real schedule are not shown. If the volume is still mounted, an old pull can add copies to it; the repeat carries them over |
| **R8-05 MEDIUM (A19)** deadline | `decide-by` prints the earliest of 30 minutes after the failure, 15 minutes before the window ends, and a hard deadline; if it has passed it says DECIDE NOW (exit 3) and the runbook orders the rollback | each of the three being first, the exact boundary, a failure in the last minutes, malformed times. A missing line counts from the time it was due | the dated timing rehearsal with missing observations, a failed browser run, an unreadable journal and repeats belongs to the dated packet |

## The six points

| Point | State |
|---|---|
| 1. The guard's clear | see R8-03. The raw head, the ticks, the public answers and the browser stay the owner's statement; the evidence ties them to one release, start and suspension |
| 2. The label tool | [RECOVERY-DR5.md](../../release-18a018d6-successor-20261201/RECOVERY-DR5.md#the-label-tool): every invocation of `apply-gap029-match-events-production.ts` of this candidate is prohibited, in every mode, by hand or automated, from before the guard until a corrected and independently verified release serves. No owner or superuser connection in its place. The 64 labels stay. In the candidate no unit, timer or wrapper starts it (read from the source). **It is a rule for people; no program enforces it.** Units and cron lines on production were not read |
| 3. Tools covered in part | rookie selections and the pre-draft selections of ISSUE-336 are excluded from use, like the label tool, until they are qualified or one named operation is reviewed |
| 4. After a rollback; emergency lift | the guard stays. `lift` replaces the hand-written block: it needs the owner's own one-line file for exactly this suspension, release, ledger, serving release and decision, not older than an hour, and uses it up. The role then carries the decision and its end. The times of 6 hours to 7 days are times to decide again and permit nothing. **Not approved** |
| 5. Migration row and guard together | repeated with the new scripts and longer |
| 6. A later candidate | `takeover`: the later packet names one predecessor. The first token and time stay; cluster, database, role, ledger and both releases are checked under the lock; only the marker changes, so the role is never enabled. Rehearsed: cut before and after, wrong releases, wrong or damaged marker, role drift, restart of the database, a successor that does not start, repetition, and a clear only after the successor's own acceptance. **This packet names no predecessor and refuses it** |

What the guard guarantees: `afldb_import` cannot log in. It says nothing about the administrator, `afldb_owner`, or a login created later; `state` and `set` report other logins that can write `matches`.

## All findings A01 to A21

| Finding | Verdict in part 2 | Now |
|---|---|---|
| A01, A03, A05, A06, A07, A12, A20 | PASS | behaviour kept; their cases ran again. The text of the D-R5 line in A01's block changed |
| A02 | conditions | open: a built Classic bundle is still needed before release |
| A04 | conditions | the manual block `m119-refs` takes the lock of row 5a itself; refused while a row or its child is alive (on r8 it changed the refs) |
| A08 | conditions | open: timers, privileged cron and provider notices on production |
| A09, A11, A14, A19 | FAIL | above |
| A10 | conditions | open for the sitting: the remote checks at the freeze boundaries and through row N |
| A13 | conditions | unchanged and run again; the dated packet needs the same |
| A15, A16 | conditions | tool changed under A14, whole test repeated; open: the real image, mount and refusals at installation |
| A17 | conditions | unchanged: parents owned by root are the default. Naming an ordinary account needs the owner's explicit decision; none was made |
| A18 | conditions | the interruption evidence under A14; each marker follows its own dump, after each cut the new dump was compared wherever its marker stood, and the whole pair after the repeated rollback. **Corrected on 31 December (r10): true for the kill loop only. After the power cuts the comparison came after the repeat; [R9-07](../../cycle-20261231b/351/RESPONSE-PART3.md)** |
| A21 | conditions | [EXECUTIONS.md](EXECUTIONS.md) binds each driver's bytes to the revision and the result. The dated rerun is open |
| O58 | narrower claim accepted | no register entry claims a separate test of the key's format, so none was added |

## Internal review

One independent reviewer read the complete revision and then its corrections, four rounds in all. The reviewer ran no suite, only syntax and checksum checks and two small experiments:

| Round | Found | State |
|---|---|---|
| complete revision | 1 HIGH, 5 MEDIUM, 7 LOW | corrected |
| the corrections | 2 MEDIUM (the older release could start by itself after an emergency; a hand-lifted guard was put back with an open moment), 3 LOW | corrected |
| those corrections | 2 LOW (a `chmod` by root that follows a link; "at once" is not always possible at 118), and five sentences of this record that said too much | corrected |
| the last corrections, the volume test, this record | no finding in the code; four sentences here that said too much | corrected; these sentences, and a later change of one line that names the dumps in the volume test, were not read again |

The changes of behaviour have a case in the suites, with these exceptions: the text after a failed ledger reading in the emergency form, `verify` when the site is down and the guard is missing too, the two reserved file names of the volume tool, and a cut between making and naming the lock file. Changes of wording have none. This is no substitute for the external review.

## Only production or a dated packet can show

Root's own call to the database; the present state of the import role; every other login that can write; the production application (Classic bundle); the timers, root's and other users' cron, `atq` and provider notices; the droplet agent's installed unit and script; capacity and the real mount for the volume; real durations. The dated packet changes bytes again and comes for review separately.

## Not decided

The guard on production, each emergency lift, OD-12, the backup statements A to F, option 4 and the date are the owner's. The external review accepted engineering conditions for option 4 only, neither option 4 nor the statements.

## Corrections to earlier records

- [RESPONSE-PART1.md](../../cycle-20261230d/351/RESPONSE-PART1.md), the row for A09, said that the pause closes only with a next run in the future. That was not true for the line `service=failed`.
- `bounded-pull.md` said that the transition file keeps the pull away. The old script does not know that file.
- [ROLLBACK-DECISION-PAPER.md](../../cycle-20261230e/351/ROLLBACK-DECISION-PAPER.md) said that taking over the guard for a new candidate is not built. It is now (`takeover`); its recommendation and its times are unchanged and still a proposal.
- The r8 rehearsal of the interrupted way back removed leftover mounts itself, and its look "below the mount" showed the volume, not the directory below it. Its result for A14 is withdrawn.
- The r8 message to the reviewer asked for a check in a fresh clone. No such run is on record, and none is claimed now.
