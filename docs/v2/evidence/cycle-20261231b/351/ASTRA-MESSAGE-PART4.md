# The message for the owner to send to Astra, part 4

**Not sent.** Copy what is between the lines, with the full commit of the branch in place of [REV].

---

Subject: AFLDB production release review (C10, part 4: C8 r10, answers to your part 3)

Hi Astra,

Thank you for part 3. You ended it with FAIL on C8 r9 and asked for one narrow, undated revision with the same candidate. Here it is. Nothing has been released, installed, merged or approved, and production was not contacted.

Start here, at https://github.com/stuv1983/afldb.git, commit [REV], draft PR #203:

- Answers, finding by finding: docs/v2/evidence/cycle-20261231b/351/RESPONSE-PART3.md
- Which bytes ran, with what result: docs/v2/evidence/cycle-20261231b/351/EXECUTIONS.md
- File list with checksums: docs/v2/evidence/cycle-20261231b/351/ASTRA-FILES.tsv

What is under review:

- Release candidate, unchanged and frozen: 3439bb3f3c5ebb369deb05b47315a0f8be7c8310
- Release scripts (C8 r10, undated): e22ab23a22271c5f5aa77b7efa175f57e68f60c3
- Script manifest SHA-256: ce817782bf248218a571a8d8c493c607862388c72e6fd752e3606eb77fb8ba59
- Runbook, recovery procedure and test drivers: 3170caa92f2c2bfc1a56c8a8ffa4de76bb5ebfe4
- Volume tool and its test: 059c399cdcbaca0c677258b48825cc7b4f3ab8c7

What changed:

1. R9-01: the emergency form keeps the output of release.mjs in a private file and ends every outcome with the prohibition. Tested with the pinned tool itself; the whole transcript is searched.
2. R9-02: the form is settled first. The emergency form refuses whenever the database answers, also with an intact guard.
3. R9-03: the journal is read again after the last request, directly before the change and directly after it; the release's own record is compared too.
4. R9-04, R9-05: takeover and lift need the release that really serves. There is no form for an outage. A lift ends with its decision, checked in the transaction.
5. R9-06: repeating a completed way back proves the completed state and changes no copy, owner, unit or record.
6. R9-07: each marker is checked against its dump directly after each power cut, before anything is repeated.
7. R9-08: only the complete line, with times that exist and no last run in the future, closes the pause.

Please look hardest at r1-rollback.sh (rb_emergency, rb_show, rb_end), at wg_clear and wg_lift in r1-writer-guard.sh, and at finished() in pull-volume.sh. No second internal reader has read this revision.

Still open: the residual moment between PostgreSQL and systemd, the check in a fresh clone (not done), the real unit list of production and its way back, and all conditions that need production or a dated packet.

Still mine to decide, and not decided: the guard on production, each emergency lift, OD-12, the backup statements A to F, option 4 and the date.

For R9-01 to R9-08, and for the earlier findings that carry a FAIL or a condition, please reply with PASS, PASS WITH CONDITIONS or FAIL, any findings with severity, file and line, and the script revision you reviewed.

Thanks,
Stu

---

**Correction, 1 January 2027 (not part of the message):** point 4 says that a lift ends with its decision. Only the permission to lift does; the owner ends the lift with `set 119` ([answers to part 4](../../cycle-20270101/351/RESPONSE-PART4.md), R10-03).
