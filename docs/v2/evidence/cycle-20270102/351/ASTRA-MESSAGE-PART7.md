# The message for the owner to send for review, part 7

**Not sent, and not ready yet.** The revision is not on GitHub. After its publication the review commit is filled in below, the check in a fresh clone from GitHub is repeated, and then the owner sends what is between the lines.

---

Subject: AFLDB production release review (C10, part 7: C8 r13, answers to your part 6)

Hi Astra,

Thank you for part 6. You ended it with FAIL on C8 r12 and asked for one narrow, undated revision with the same candidate. Here it is. Nothing has been released, installed, dated, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit [REVIEW COMMIT], draft PR #203 (https://github.com/stuv1983/afldb/pull/203):

- Answers, finding by finding: docs/v2/evidence/cycle-20270102/351/RESPONSE-PART6.md
- Which bytes ran, with what result, failed runs included: docs/v2/evidence/cycle-20270102/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20270102/351/ASTRA-FILES.tsv

Please review exactly that commit.

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r13, undated), pull and volume tools, and test drivers: af36a720f94af68343f776b040023948710c4457
- Script manifest SHA-256: 44bc4679ed5dcd3e26aa9aa6cc2f53ef269c0e3ed0dfb8a7f7f89dfc1e02e628
- Runbook, recovery procedure and pins: 8a1d9461c99c1a28412b890da22cf41f2f40a5ed
- One correction of a test, no tool or script: d8ee6a79477763dc41af318dcdffcb2b2e21d367

What changed:

1. R12-01: the pull reads its own markers and notes in one checked way and compares the result with what the shell sees. If anything failed or is incomplete, it raises an alarm and neither transfers nor deletes. MAX_NEW is checked like the other limits. The test lets every outside command of these readings fail, at each call, in three ways, and two clean pulls follow each time.
2. R12-02: you were right, two looks prove nothing. The state is now UNRESOLVED, exit 4, however often it is read. The positive evidence is a later transaction that the database confirms: every set, clear and lift takes the same exclusive lock until its transaction ends, and the settling set gives the suspension a new marker. So a confirmed set means that the earlier transaction has ended, or will be refused when it arrives. Without that confirmation everything stays stopped. The rehearsal keeps the original transaction open beyond both looks, and then lets it arrive.
3. R12-03: with missing and differing copies together, every name of both kinds is printed, and the refusal stays.

Each new negative case ran on the unchanged r12 bytes first. Every affected suite then ran on the pinned r13 bytes; the results, and the runs that ended badly, are in EXECUTIONS.md. The first bounded-pull run on the pinned bytes ended 91 passed, 1 failed. The fault was in the test, which counted a leftover partial file as a delivered copy; it is corrected in the third commit, and the run on that test passed 92 of 92.

Three things you did not ask for, all in the same lines. Please say if you want them handled separately:

- A short read could also remove names from a hold that exists already. Same fault, same file, shown on r12 and corrected.
- --keep is checked like the limits; "--keep 030" used to mean 24.
- Two other texts of the guard said "run state in half a minute" after a lost answer of a set or a takeover. They now ask for the command to be repeated until it is confirmed.

Limits that I would like you to look at:

- If every marker is gone while dumps are there, the pull cannot tell that from a first run. It verifies everything anew and sets no hold.
- UNRESOLVED comes from the guard's history file, which only root can read. The migration, promotion and rollback scripts do not run as root: for them it is a rule for people.

Changed release script, one of sixteen:

- r1-writer-guard.sh: wg_write, wg_open, wg_ended, wg_set, wg_state, wg_clear, wg_takeover, wg_unsure, wg_lift

Changed tools: offhost-pull.sh (own_names, earlier_batch, hold_names, admit, the limits and the retention) and pull-volume.sh (finished), both in tools/maintenance/. Nobody but their author has read these changes.

Still mine to decide, and not decided: the guard on production, the lift's risk and each emergency lift, the interval between PostgreSQL and systemd, the earlier pull script, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date.

For R12-01 to R12-03, and for the earlier findings that carry a FAIL or a condition, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---
