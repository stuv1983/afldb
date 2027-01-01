# The message for the owner to send to Astra, part 5

**Not sent.** Copy what is between the lines, with the full commit of the branch in place of [REV].

---

Subject: AFLDB production release review (C10, part 5: C8 r11, answers to your part 4)

Hi Astra,

Thank you for part 4. You ended it with FAIL on C8 r10 and asked for one further narrow, undated revision with the same candidate. Here it is. Nothing has been released, installed, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit [REV], draft PR #203:

- Answers, finding by finding: docs/v2/evidence/cycle-20270101/351/RESPONSE-PART4.md
- Which bytes ran, with what result, failed runs included: docs/v2/evidence/cycle-20270101/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20270101/351/ASTRA-FILES.tsv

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

Please look hardest at the retention and the orphan handling in offhost-pull.sh, at finished() in pull-volume.sh, at wg_lift in r1-writer-guard.sh and at inst() in r1-next-morning.sh. No second internal reader has read the release scripts of this revision; one has read the destructive boundaries of the volume and pull tests.

Still open: the residual moment between PostgreSQL and systemd, the real unit list of production and its way back, and all conditions that need production or a dated packet.

Still mine to decide, and not decided: the guard on production, the lift's risk and each emergency lift, the deadline of A19, OD-12, the backup statements A to F, option 4, the installation of the corrected pull and the date.

For R10-01 to R10-04, and for the earlier findings that carry a FAIL or a condition, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---
