# Answers to part 4 of the external review

ISSUE-351 and ISSUE-352, C8 r11, 1 January 2027. The review ended with **FAIL** at `859ee543`. This is the one narrow, undated revision it asked for. **It is not accepted by anybody yet, nothing in it is approved, nothing was installed, and production was not contacted.** The candidate `3439bb3f` is unchanged.

Each defect was first shown on the unchanged r10 bytes. Which bytes ran, with what result, the failed runs included: [EXECUTIONS.md](EXECUTIONS.md).

## The findings

| Finding | On r10 | Correction | Shown by, on r11 | What remains |
|---|---|---|---|---|
| **R10-01 HIGH** a marker can outlive its dump | retention killed at each of its three steps; an orphaned marker followed by a false dump of that name, which then counted as verified; `create` and the way back carried such markers along | the pull renames `.verified-X` to `.removing-X`, syncs that, and only then deletes the dump, its sidecar and the note. The next pull finishes an unfinished removal before it transfers anything. An orphaned marker goes to quarantine with an alarm (exit 1), and the dump is verified anew. `create` stops at a marker that proves nothing; the way back leaves it out and names it | a kill at each step, and a power cut before each step in the emulated machine; false and true replacement dumps; a retention hold (deletes nothing, keeps the note); a copy verified again meanwhile stays; genuine copies stay | the emulated disk, not the real one. Not installed |
| **R10-02 MEDIUM** the completed way back accepted unexplained missing copies | an unrelated whole copy removed after a later pull: `ROLLED BACK already`, exit 0 | if a copy that the volume held is missing, the repeat says `UNVERIFIED`, names each one, does not call anything complete and ends with exit 3. The image still holds them. No record of retention was added: the owner compares with the pull's log | your negative case; the same after a true later pull with its own retention, also `UNVERIFIED`; with every copy present the completed result, exit 0 | the comparison with the log is the owner's |
| **R10-03 MEDIUM** the end of a lift is an operator's duty | the decision expired between the check and the commit, and the run was killed: the role was open | the end is checked a second time directly before the commit. **Manual restoration is stated as the design**: nothing ends a lift by itself. Script, runbook and recovery paper say so, and why no automatic end was built | expiry between change and commit, with the run killed: the role was never opened; a lift left past its end: the role is still open, nothing sets it, `state` says `OVERDUE`, and `set 119` ends it | **the owner has not accepted the continuing risk. Until that acceptance is written, no lift may be used on production.** After a commit, a killed run cannot close the role |
| **R10-04 LOW** the timezone label was ignored | a January time labelled AEST closed the pause; in the repeated hour a run 15 minutes before the failure counted as later | the label gives the offset; the instant written again in Melbourne's zone must be the same text; instants are compared | wrong season in six forms, the repeated hour in four, a recorded failure without its zone (outstanding) | the installed timer was not read |

## The conditions of section 4

| Finding | Now | What remains |
|---|---|---|
| **R9-01** last line and output | the prohibition is armed before anything else, so a usage error, an early refusal and a failed read of `current` end with it too, and it says whether the tool was asked to move anything. The tool's output reaches the private file while it runs; the file is named before the move | SIGKILL, a power cut or a lost connection leave no last line. The runbook gives a missing line the same meaning. What the tool had not yet printed is not in the file |
| **R9-03** PostgreSQL and systemd | unchanged | the interval, and the owner's acceptance of it and of the reconciliation |
| **R9-04** repeated takeover | says `WG SERVING` with the release only if the service is shown to run; otherwise `WG HELD TAKEOVER ALREADY … NOT shown to run`, exit 3. The suspension stays in both | - |
| **R9-07** the test's marker check | name and hash are compared with the marker's own dump; a sidecar that names another existing dump is found | the emulated disk |

## Found while doing this

**A source could send verification markers itself.** The transfer took dot files along, so `.verified-X` arriving beside a false dump made it count as verified. Not in your review; shown on r10, corrected (dot files of the source are never taken). Every pull script from `e905915a9` to `d9849d293` has this fault and R10-01, **also the one last recorded as installed on the recovery host (`a3775aea…`)**. Replacing it is an installation, and so the owner's decision. The source is our own production host; nothing suggests that it ever sent one.

## The tests themselves

The volume test now cuts the power from outside: the emulated machine asks over a serial line, and the container kills its own emulator. Everything that formats, mounts, deletes or cuts first proves that it is inside that one machine or container, and refuses elsewhere (shown on the DEV host in containers without rights). A second reader looked at these boundaries only, found three medium and some low points, and all are corrected. No assertion was weakened, and no case left out. Two checks had kept the words of r10 and failed in the first full run although the tool refused as intended; they now ask for the new result. A second full run stopped because the test itself made two dumps of one name; that is corrected too.

## Findings of the earlier parts

| Finding | Now |
|---|---|
| A09, R8-01 (FAIL in part 4) | R10-04 above |
| A11 | R10-03 above; open until the owner accepts or refuses the risk |
| A14, R8-04 | R10-02 above |
| A18 | R10-01 above |
| A21 | the clone check is done, see [EXECUTIONS.md](EXECUTIONS.md); the dated reruns are not |
| A02, A04, A08, A10, A13, A15, A16, A17, A19, R8-02, R8-03, R8-05 | conditions unchanged and open. They need production, a dated packet or the owner |

## Correction to an earlier record

The answers to part 3 and the message for part 4 said that a lift ends with its decision. It does not: only the permission to lift ends. Both files are marked.

## Internal review

Of the release scripts: none by a second reader. Of the destructive boundaries of the tests: one, as said above.

## Not decided

The guard on production, the acceptance of the lift's risk and each lift, the residual of R9-03, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date are the owner's.
