# The message for Astra, part 6, ready to send (2 January 2027)

**Done with: the review of this revision arrived on 2 January 2027 ([outcome](REVIEW-PART6.md)). Kept as a record; do not send it again.** It was prepared for the owner to send. It is the message prepared on PR #203 with one paragraph added ("Since that commit"). The revision under review and that branch were not touched.

---

Subject: AFLDB production release review (C10, part 6: C8 r12, answers to your part 5)

Hi Astra,

Thank you for part 5, and for reading the three changed release scripts in full. You ended it with FAIL on C8 r11 and asked for one narrow, undated revision with the same candidate. Here it is. Nothing has been released, installed, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit 2e8dc1dbd0960d1f901cfc60b74363b6e9f1628a, draft PR #203 (https://github.com/stuv1983/afldb/pull/203):

- Answers, finding by finding: docs/v2/evidence/cycle-20270101b/351/RESPONSE-PART5.md
- Which bytes ran, with what result, failed runs included: docs/v2/evidence/cycle-20270101b/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20270101b/351/ASTRA-FILES.tsv

Please review exactly that commit. The head of the PR is one commit further and changes only records: this message, a section in EXECUTIONS.md on the check from GitHub, and the issue lists.

Since that commit, two things on GitHub have changed. They are not part of the review, but you will see them:

- main has moved on by records and test changes only (PRs #204 and #205). The candidate is the same.
- Draft PR #206 holds a migration 121 (permanent deletion of administrator accounts). I allowed that one branch on GitHub for review, and nothing more. So input 8 of r1-ready.sh now answers STOP with "frozen-number 121_auth_actors.sql": that is the check working. The branch will be deleted from origin before the migration freeze, and the check must pass then. The check was not changed.

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r12, undated), pull and volume tools, and test drivers: ced657014b98c963dbdd5fac35d33c511ca85f9a
- Script manifest SHA-256: 5cb72dbbde7864b5571b6ab437a693d173f2d26eb22b91a9cfd29e211e8faf27
- Runbook, recovery procedure and pins: 26478f2255a51d821d6873e76daaf441aab18d6a

What changed:

1. R11-01: new dumps are counted from the last pull that ended in order, and the hold is on the disk before the first marker above the limit. A failed or interrupted pull cannot hide the batch any more. Only an operator ends the hold.
2. R11-02: a lift whose answer was lost ends WG UNKNOWN, exit 4, with the steps of reconciliation. WG STOP is only a refusal. The interval between the last look at the end of a decision and the completion of the commit is now described as it is. I have not accepted the risk of manual restoration, so lifts stay banned on production.
3. R11-03: the prohibition no longer depends on the clean-up, the result of the rollback is kept, and failures of clean-up and recording are named. A failed recording before the move stops the run.
4. R11-04: every missing copy is named.
5. R11-05: one check compares a marker with its own dump, in all three places of the volume test.
6. Your section 7: whether the earlier pull script may ever run again is written down as a decision of mine that is open. Until I make it, a failed installation or a way back leaves the schedule suspended. The script installed in November is untouched and still runs every night.

Each new negative case ran on the unchanged r11 bytes first. Every affected suite then passed on the pinned r12 bytes, among them the complete volume test (489 of 489, 63 starts). In a fresh clone from GitHub at the commit above, all checksums match, the 136 rows of the file list, the 82 printed commands and the 13 checks of the staging block pass.

Two things you did not ask for:

- An unquoted ? in four comparisons of r1-writer-guard.sh. Started in a folder with one-character names, the guard could refuse set 119 or skip the check that the serving release is known. Only the quotes changed. It is outside your five points: please say if you want it handled separately.
- Three unit tests of the nightly pull had been failing on Linux since the answers to your part 1, and no record said so. Their fixtures lacked the lock and the record that the pull now asks for. Only the test file changed.

Changed release scripts, two of sixteen:

- r1-rollback.sh, SHA-256 ed9deec24a6cf08fec7b28d72e00437d85cabf027adfce949cbc97eb38cb4270: rb_exit, rb_tool, rb_recorded, rb_show
- r1-writer-guard.sh, SHA-256 3606e82533d38e99ee0ad614156bd40dd05aa4f8845f80f01f58605561ed8241: wg_lift, wg_unsure, and the four quotes

Changed tools: offhost-pull.sh (admit, put_note, hold_names and the end of the retention) and pull-volume.sh (finished, merge_notes), both in tools/maintenance/. Nobody but their author has read these changes.

Still mine to decide, and not decided: the guard on production, the lift's risk and each emergency lift, the interval between PostgreSQL and systemd, the earlier pull script, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date.

For R11-01 to R11-05, and for the earlier findings that carry a FAIL or a condition, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---
