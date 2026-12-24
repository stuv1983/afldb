# Cycle c24b, stream 351: production release preparation (24 Dec 2026)

Release-preparation record for AFLDB-ISSUE-351. **Nothing here is production release approval.** Production was not contacted, CAND-M `3439bb3f` is unchanged, nothing was bought and no provider was contacted.

| File | What it is |
|---|---|
| [RELEASE-READINESS.md](RELEASE-READINESS.md) | **Start here.** What remains, the schedule with worked examples, owner decisions, B21. Supersedes the c24 readiness document for planning |
| [ASTRA-C10-PACKET.md](ASTRA-C10-PACKET.md) | Entry document for Astra's review, part 1 |
| [ASTRA-HANDOFF-MESSAGE.md](ASTRA-HANDOFF-MESSAGE.md) | The message for the owner to send. Not sent |
| [ASTRA-FILES.tsv](ASTRA-FILES.tsv), [verify-astra-files.sh](verify-astra-files.sh) | 81 files by revision and SHA-256, and the check that proves them |
| [ENDPOINT-CHECKLIST.md](ENDPOINT-CHECKLIST.md) | The owner's checklist for the backup endpoint |
| [OD-11-RECORD.md](OD-11-RECORD.md) | The owner's ISSUE-410 deferral, quoted, with its limits |
| [OD-12-RECONCILIATION.md](OD-12-RECONCILIATION.md) | Migration 119's grant and ISSUE-425: **pending owner decision** |
| [C8-R3-CHANGE-RECORD.md](C8-R3-CHANGE-RECORD.md), [C8-r4.diff](C8-r4.diff) | The reboot pre-check (B22), C8 r3 and r4: change, validation, limits |
| [B21-ref-check.txt](B21-ref-check.txt) | Output of row 0's ref check after the branch deletions |

**Stale notes found, left as they are:** OWNER-PROCEDURE:3 and QUALIFY-OFFHOST:76 say "NOT REVIEWED BY ASTRA". They were written before Astra's PASS at `7918ef7b` on 4 Dec
([record](../../qualify-before-sitting-20261204/README.md) §10). Correct them at the re-dating, when those files change anyway.

`SHA256SUMS` lists the files in this directory; check it with `sha256sum -c`.
