# The message for the owner to send to Astra, part 5

**Not sent.** Copy what is between the lines. The revision under review is `036c0380270cc87b8f0407a6a91a0a066f455fac`. This file was completed in a later commit of the branch, which changes records only.

---

Subject: AFLDB production release review (C10, part 5: C8 r11, answers to your part 4)

Hi Astra,

Thank you for part 4. You ended it with FAIL on C8 r10 and asked for one further narrow, undated revision with the same candidate. Here it is. Nothing has been released, installed, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit 036c0380270cc87b8f0407a6a91a0a066f455fac, draft PR #203 (https://github.com/stuv1983/afldb/pull/203):

- Answers, finding by finding: docs/v2/evidence/cycle-20270101/351/RESPONSE-PART4.md
- Which bytes ran, with what result, failed runs included: docs/v2/evidence/cycle-20270101/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20270101/351/ASTRA-FILES.tsv

Please review exactly that commit. The head of the PR is one commit further. That commit changes only records: this message, a section in EXECUTIONS.md on the check from GitHub, and the issue lists. No script, tool, test, runbook or pin differs: git diff --stat 036c0380270cc87b8f0407a6a91a0a066f455fac origin/claude/c8r8-part2 shows it.

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r11, undated), pull and volume tools, and test drivers: 3c8d2fd1f11cadca4a787c11f4717cf945ae8e69
- The volume test only, corrected after its first two full runs: cbc7d1b23ed8008c9621c537293500922ec87958
- Script manifest SHA-256: 6aa47ad4c51c61c0be4e2fb07496e5ec4834576396a451f02d94a59804fbeea5
- Runbook, recovery procedure and pins: 98b9ff926fd0e8a1f17666ef60e0799f1f13bf62

What changed:

1. R10-01: the marker is withdrawn, and that is on the disk, before the dump is deleted. The next pull finishes an interrupted removal, and sets an orphaned marker aside with an alarm.
2. R10-02: a missing copy is UNVERIFIED with exit 3 and its name. Nothing is called complete.
3. R10-03: the end is checked again directly before the commit. The design is manual restoration: nothing ends a lift by itself. I have not accepted that risk yet, so lifts stay banned on production.
4. R10-04: AEST or AEDT must be right for the date, and instants are compared, also in the repeated hour.
5. Your conditions: the prohibition ends every refusal of the emergency form too; the tool's output reaches its file while it runs; a repeated takeover says whether the service runs; the marker check compares each marker with its own dump.
6. One finding of our own: a source could send verification markers itself. Corrected. It also affects the pull script last recorded as installed.

Each defect was shown on the unchanged r10 bytes first.

Checked in a fresh clone from GitHub at that commit: the script manifest (16 of 16), the file list (120 of 120 rows), the printed commands (82 of 82) and the staging block (13 of 13).

The volume test failed twice on the r11 tools before it passed, and neither time did the tools change:

- First run: 122 passed, 3 failed. Two checks still asked for the words of r10, although the tool had refused correctly with its new UNVERIFIED result. The third was the test's own limit of 100 minutes, reached in start 3; it is now four hours.
- Second run: 134 passed, 4 failed, stopped by hand. A new step of the test left copies whose names the power cuts use again with other bytes. The tool refused two different dumps of one name; the other three failures followed from that. The test now takes those copies away again.
- Complete rerun with the corrected test: 482 of 482, over 63 starts.

What I need from this review above all: please read the actual r11 release scripts, not only the destructive parts of the tests. Our one internal second reader read only those: what the volume and pull tests format, mount, delete or cut. Nobody but their author has read the release scripts of r11, so a passing test run is the only other evidence for them. They are in docs/v2/evidence/release-18a018d6-successor-20261201/scripts/ at 3c8d2fd1f11cadca4a787c11f4717cf945ae8e69. Three of the sixteen changed since r10:

- r1-rollback.sh, SHA-256 4b45b95e075fbd670115f5184483b63d2e2bd3573b440d1d44bfbc29ea5eed04: rb_emergency, rb_show, rb_end
- r1-writer-guard.sh, SHA-256 d52f68190cd6374246cf7587305786311ef10364ec723e57d966e4dfdd1f6ea7: wg_lift, wg_write (the second expiry check is in its transaction) and wg_takeover
- r1-next-morning.sh, SHA-256 d5c567ce96fbbcc4c571a33dbd2557bb9371eed1e7dbdf4eede75274677ccdd9: inst() and the comparison of instants

Please read these three whole, and the other thirteen where they meet them. Then the two tools in tools/maintenance/: the retention and the orphan handling in offhost-pull.sh, and finished() in pull-volume.sh.

Still open: the residual moment between PostgreSQL and systemd, the real unit list of production and its way back, and all conditions that need production or a dated packet.

Still mine to decide, and not decided: the guard on production, the lift's risk and each emergency lift, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date.

For R10-01 to R10-04, and for the earlier findings that carry a FAIL or a condition, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed. Please also say which release scripts you read, and how far, so that the record shows what this review covers.

Thanks,
Stu

---
