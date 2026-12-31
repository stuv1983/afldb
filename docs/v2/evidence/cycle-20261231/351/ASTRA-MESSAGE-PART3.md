# The message for the owner to send to Astra, part 3

**Not sent.** Copy what is between the lines, with the full commit of the branch in place of [REV]. The pull request's own page names it.

---

Subject: AFLDB production release review (C10, part 3: C8 r9, answers to your part 2)

Hi Astra,

Thank you for part 2. You ended it with FAIL at 7245b1bc5cc0cd7dda0ccb105919fd78fcc0dc79 and asked for one more undated engineering revision. Here it is. Please review it again. Nothing has been released, installed, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit [REV], draft PR #203:

- Answers, finding by finding: docs/v2/evidence/cycle-20261231/351/RESPONSE-PART2.md
- Which bytes ran, with what result: docs/v2/evidence/cycle-20261231/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20261231/351/ASTRA-FILES.tsv

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r9, undated): e8ca2ffbe902f9483216c92ee69874948bf8906c
- Script manifest SHA-256: aba223f675eb9d5779099bdd31a16e339a86f8f1f392701404ddefc408c04b2d
- Runbook, recovery procedure and test drivers: 14507ee4e68fa21e9c30478dcbc39fb8b989e6cf

What changed for your blocking findings:

1. R8-01: the pause closes only with a next run in the future and no failed update. A failure is recorded and stays outstanding; closing after a second failure needs a decision id.
2. R8-02: the rollback takes a lock and requires the guard before it moves a link. If the database gives no answer at all there is a separate emergency form. It says NOT GUARDED, refuses while a unit of AFLDB runs or is enabled, and forbids the restart.
3. R8-03: one lock for promotion, rollback, clear and lift; evidence bound to one suspension; the part the host can see is read twice, the last look directly before the login change; a clear that was killed is recognised. PostgreSQL and systemd share no transaction. A small gap stays, and the record says so.
4. R8-04: the tool needs no helper to clean up. Your two findings showed again on the r8 bytes: the restored old pull filled the directory below after a restart, and ran during an unfinished way back.
5. R8-05: decide-by prints the earliest of the three limits, or DECIDE NOW.

Also new: a later candidate can take the guard over without enabling the role; the emergency lift is one bound operation that needs my own file each time; m119-refs takes the lock of row 5a; the label tool of this candidate is prohibited in every mode, by a rule for people, and the rookie and ISSUE-336 tools are excluded until qualified.

Please look hardest at:

- r1-writer-guard.sh: takeover, lift, and the two looks of the clear.
- r1-rollback.sh: the order, and the emergency form.
- pull-volume.sh: rollback and activate after a cut at any step.
- RUNBOOK.md section 4a, "A rollback without a database".

Corrections to my earlier records are at the end of the answers. Two matter: the r8 answer to A09 claimed too much, and the r8 test for A14 cleaned up after the tool, so I withdraw that result. My r8 message asked for a check in a fresh clone; no such run is on record.

Not shown, because only production or the dated packet can show it: root's own call to the database, the present state of the import role, other logins that can write, the production application (Classic bundle), timers, cron and provider notices, the installed droplet agent, capacity and the real mount, real durations, the dated timing rehearsal and the dated rerun. The dated packet comes to you separately.

Still mine to decide, and not decided: the guard on production, each emergency lift, OD-12, the backup statements A to F, option 4 and the date. I take your words on option 4 as engineering conditions only.

An internal reviewer read the revision and its corrections. That reviewer ran none of the suites, and it is no substitute for yours.

For each finding A01 to A21, for R8-01 to R8-05 and for the six points of part 2, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---

Checks of the list and of the text, for whoever publishes:

```bash
bash docs/v2/evidence/cycle-20261231/351/verify-astra-files.sh    # ASTRA FILES PASS n
node tools/dev/publication.mjs 70bbb14527136515fae122b8c655794ed6b50a3b [REV] <file with the title and text of the pull request>    # Publication checks passed
```
