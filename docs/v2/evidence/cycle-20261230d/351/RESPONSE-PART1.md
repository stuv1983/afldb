# Response to the external review, part 1 (ISSUE-351, ISSUE-352; 30 December 2026)

All corrections are on one local branch. **Nothing is approved, dated, merged, installed or run on production.** CAND-M `3439bb3f` is unchanged. No owner decision or risk acceptance is recorded here.

| | |
|---|---|
| Scripts (`SREV4`) | `0fc12741f7556f5d6dbb166b546184d968211c50` (C8 r7), undated |
| Manifest | `07099aba9d6db73dce4778bcd2ed7e1073741d9b578ba6b566d13d3cc11ae88c`, 16 members |
| Base | the first commit of the branch holds the undated C8 r5 scripts unchanged (`06fcb8f0`), so every later commit shows corrections only |
| Changed members | `r1-rollback.sh`, `r1-m119-migrate.sh`, `r1-reboot-check.sh`, `r1-ready.sh`, `r1-next-morning.sh`; for A11 the new `r1-writer-guard.sh`, and again `r1-m119-migrate.sh`, `r1-p4-gate-promote.sh` and one text in `r1-rollback.sh` |
| Changed outside the packet | `tools/maintenance/pull-volume.sh`, `offhost-pull.sh` and their two tests; the RUNBOOK; the pins |

The review read the scripts of `f60ee471`. C8 r5 had already changed some of the points; that is said where it applies.

## Finding by finding

| Finding | Status | What changed |
|---|---|---|
| **A01** rollback may hide a needed restart | corrected | `current` is read after every attempt, whatever the tool's exit code. As soon as it names the old release, `LINKS SWITCHED … OWNER NOW: RESTART` is printed first, and exit 4 names what did not complete. The same command run again moves nothing and says whether a restart is owed. If `current` names neither release it says: do not restart |
| **A02** self-pin is not served-build equivalence | already so | the pin is described as identity only, and DEV evidence for the bundle stays an open precondition. No text claims more |
| **A03** repair trusts an unverified value | corrected | repaired only if the hold is the verified PREP, that commit passes the exclusion check, and `origin/main` is CAND or PREP. All of it is proved first; then one conditional transaction. Anything else: `STOP unexplained refs`, both refs kept |
| **A04** no exclusive ownership | corrected | one lock from before the first look to the end of the process and its children. A killed parent with a living child still holds it |
| **A05** manual repair can destroy a newer ref | corrected | one printed block, one transaction, only from the one interrupted state. It changes nothing otherwise |
| **A06** result and text claim too much | corrected | the result line is the last line, after every check. The RUNBOOK no longer says that a stop before `Applied` proves the database unchanged; after any lost output the ledger is read |
| **A07** not-found unit passes | corrected | a timer without a next run is judged only if its unit is loaded and its state is one of the known ones; otherwise UNKNOWN, a STOP |
| **A08** gaps in the reboot check | corrected (part in r5) | a due or running timer, or a cron file, that the RUNBOOK tables do not name is now a DECISION, not only a record. The owner's privileged checks ask for exit codes |
| **A09** forgotten timer restart | corrected, one owner step left | a record on the workstation is opened **before** the pause and closed only by the timer's own line with a future run. Row N and any later row 0 refuse while it is open. **Left:** reading the installed unit on production, which needs the owner |
| **A10** the freeze was not enforced | corrected | the branches are listed at the remote at that moment and must equal the clone's; no branch may hold a migration above 120; every unreadable answer is a STOP. Run at the freeze, before the tag moves, at row 0 and before row N. One correction: a failing `ls-tree` already stopped before |
| **A11** D-R5 has no mechanical guard | **built and rehearsed; not approved for production** | option 1 of the [design](DR5-GUARD-DESIGN.md): PostgreSQL refuses the login of `afldb_import` from before the migration until the new release is accepted. Details below |
| **A12** supplied ledger head | corrected | the output says that the head was supplied and the live database not read. The rollback still works without a database. Recovery is complete only after the live ledger was read |
| **A13** staged files can change | corrected | every row that runs on production sends its script through a helper that reads the file once, compares those bytes with the verified manifest and sends exactly them |
| **A14** activation and rollback of the volume | corrected | later mounts are removed, and that is proved, before the directory is uncovered; a transition marker blocks the pull until the same command has finished |
| **A15** wrong image | corrected | a record names the image and its filesystem; a rollback with another file, or with the right name on another file, refuses before any change |
| **A16** another small filesystem passes | corrected | the pull requires the recorded filesystem on that mount point |
| **A17** paths that others can change | corrected | canonical paths, no links, parents owned by root; an ordinary account is accepted only if the operator names it for that command |
| **A18** markers beside other bytes | corrected | conflicts are searched before anything is written; markers are copied last, after a full comparison |
| **A19** later checks | corrected in the procedure | confirmed failure, failed test and missing observation are separate, with a disposition and a proposed limit of 30 minutes. A missing observation is not an acceptance |
| **A20** linked temporary directory | done in r5, kept | checked on the day, as the same account, by rows 0r and 7r, and inside the tool preparation |
| **A21** what the rehearsal of 26 December proves | accepted | it proves function, not that the committed driver ran unchanged. This time the **committed driver ran unchanged** (it compares itself with the revision). The dated revision needs its own run |

**ISSUE-446:** the remaining risk, also at a rollback and at later restarts, is written into the acceptance table; the correction goes into the next release.
**Plain copy if row N is still open on the sitting + 3 days:** a proposed rule is in RUNBOOK §5a: the gate stays closed, an incident is opened, and the copy is kept only if no other proved copy exists.

## A11: the writer guard

`r1-writer-guard.sh`, RUNBOOK rows 5g, 15c, 15w and Rg, §4d; [what happens when it lasts longer](../../release-18a018d6-successor-20261201/RECOVERY-DR5.md).

- **Set** checks the database, the cluster, the ledger and the running release, refuses while a session of the role is open, and changes the role in one transaction together with a marker. It ends no session.
- **State** only reads. It names the state, whether the release may go on and which clear is permitted.
- **Clear** works in two states: nothing was migrated, or the new release serves and was accepted. It never enables a role that this procedure did not suspend. Rows 5a and 8 refuse without the guard.
- **The clear trusts the owner's transcripts.** The host itself checks only the ledger, the running release, its age of at least 30 minutes and the status pass of row 10.
- **The nine GAP-029 tools were not started under the guard.** That they are covered rests on reading them (all open the write connection before the first write) and on PostgreSQL refusing the role's
  own, correct login in the rehearsal. One, `apply-gap029-match-events-production.ts`, does not check who its writer is: started with the owner's connection it would still write. The administrator is not stopped either.
- **The cost:** imports, promotion of submissions and most admin edits are refused as long as the guard is set; in a normal sitting an estimated 75 to 100 minutes, after a rollback until the next release is accepted.
- **Not exercised:** the `runuser` call over the local socket, a complete row 5a with the guard as one run, and the present state of the role on production.

**Independent review** (one reviewer, read-only, 30 December): nothing critical or high; four medium, nine low, one note. The four medium: the clear proved less than the text said; old transcripts could pass;
three states had no written way out; the repair of A03 needs the guard. Corrected, except the two last points of "not exercised". A second look at the corrections found three more low points, corrected and
tested; those last corrections were not read again. The reviewer also read A01, A03 to A06, A10, A12, A13 and A19 in the present files and found them intact. Verdict: fit for the external review, not for production.

## Files and evidence for each finding

| Findings | Files | Evidence | Limitation | Owner decision |
|---|---|---|---|---|
| A01, A12 | `r1-rollback.sh`, RUNBOOK row R | part1-test, rehearse-d4 | not on production | none |
| A03 to A06 | `r1-m119-migrate.sh`, RUNBOOK §4a | part1-test, m119 | synthetic database | none |
| A07, A08 | `r1-reboot-check.sh` | reboot-check-test | the real timers are unread | none |
| A09 | `r1-ready.sh`, `r1-next-morning.sh`, RUNBOOK §4c | part1-test, rows-test | the installed unit is unread | approve the [read-only look](DROPLET-AGENT-CHECK.md) |
| A10 | `r1-ready.sh`, RUNBOOK | part1-test | local repositories, not the real remote | none |
| A11 | `r1-writer-guard.sh`, `r1-m119-migrate.sh`, `r1-p4-gate-promote.sh`, RECOVERY-DR5.md | wg-guard, wg-safety-test | above | use on production; the emergency lift, each time |
| A13 | RUNBOOK §0 and every row that sends a script | r4-test, printed-check | none known | none |
| A14 to A18 | `pull-volume.sh`, `offhost-pull.sh` | test-pull-volume, test-bounded-pull | emulated disk | statements A to F |
| A02, A19 to A21 | RUNBOOK text | read | none | A19: the proposed limit of 30 minutes |

## Tests

On 30 December 2026. "Before" is the C8 r5 version, "after" the corrected one. Linux means a disposable folder on the DEV host; no shared database and no service was touched.

| Suite | Findings | Where | Before | After |
|---|---|---|---|---|
| `rehearsal/part1/part1-test.sh` (new) | A01, A03 to A06, A09, A10, A12 | Linux | 10 of 80 | **80 of 80** |
| `rehearsal/part1/r4-test.sh` (new) | A13 | Git Bash | no such helper | **11 of 11** |
| `reboot-check-test.sh` | A07, A08 | Linux | 223 of 244 | **244 of 244** |
| `test-pull-volume.sh` | A14 to A18 | Linux, **emulated machine**, three starts | 52 of 82 | **82 of 82** |
| `test-bounded-pull.sh` | A16, limits | Linux | 39 of 47 | **47 of 47** |
| `rehearse-d4` (committed driver) | the whole release, functional | Linux | not repeated | **546 of 546** |
| `m119` on a synthetic database | A03, A06, the migration row | Linux, PostgreSQL 16 | not repeated | **181 of 181** |
| `rows-test.sh`; its negative controls | rows 0, 1 and N | Linux | not repeated | **125 of 125**; 30 of 30 caught |
| `rows-test.sh` | the same, on the owner's platform | Git Bash | not repeated | passed; the terminal cases C08 to C13 are skipped there |
| `printed-check.sh`, `succ4-block-test.sh` | the commands as printed | Git Bash | not repeated | **82 of 82**, **13 of 13** |
| `writer-guard/wg-guard.sh` (new) | A11 | Linux, PostgreSQL 16, synthetic | no such guard | **195 of 195** |
| `writer-guard/wg-safety-test.sh` (new) | the rehearsal's own limits on what it may delete, end or change | Linux | no such test | **33 of 33** |

The rollback of the volume was killed before each of its 21 outside calls in turn. Each time no later start would mount it, no marker stood beside a missing dump, the pull stayed blocked, and the repeated command finished.
Every suite ended with exit code 0. **Repeated at the final scripts of C8 r7:** part1-test, r4-test, rehearse-d4 (two old counts in the harnesses were corrected first), m119, printed-check, succ4-block-test and the two guard suites.
**Not repeated, because their scripts did not change:** reboot-check-test, rows-test and its controls, and the two tests of the volume.

## Found on the way

- **A defect of the correction itself:** the pull script built the name of the volume's lock wrongly when its directory was given with a slash at the end. Every pull would have refused, with an alarm. The emulated machine found it, the small test had not; it now has that case.
- **A bare error on a full disk:** the way back stopped safely, but did not say what to do. It now does.
- Test faults of my own, corrected: a simulated sender that stayed behind, a killed run whose lock was not awaited, a hidden origin that the fixture still borrowed objects from, and one expected text that named the old repair message.
- Of the cases that fail on the old scripts, some fail because the function or mode did not exist there. They show that it was missing, not a wrong answer.

## What this does not show

- Production was not contacted. The installed update unit of the droplet agent and the real timers there are unread.
- The migration row ran on a **synthetic** database. No production data was used.
- The volume was tested in an emulated machine, not on the pull machine's disk.
- The new row that asks the remote for its branches ran against local repositories, not against the real remote.

## Open before a release

1. **A11:** the owner's written approval of the suspension on production, after part 2 of the review, and one read-only look at the role there first. The emergency lift is a decision of its own each time.
2. OD-12 (the rights of migration 119), statements A to F, option 4, and the sitting date: all open.
3. The owner reads the installed droplet-agent unit on production: [prepared, not run](DROPLET-AGENT-CHECK.md).
4. Part 2 of the review, on these scripts. The review above was internal and does not replace it.
