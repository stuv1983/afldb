# Cycle c1226, stream 351: production release preparation (26 Dec 2026)

Release-preparation record for AFLDB-ISSUE-351 and ISSUE-352. **Nothing here is production release approval.** Production was not contacted, CAND-M `3439bb3f` is unchanged, nothing was bought, and neither Astra nor a provider was contacted.

| File | What it is |
|---|---|
| [RELEASE-READINESS.md](RELEASE-READINESS.md) | **Start here.** Every blocker, outdated assumptions, B21 and B22, schedule, owner decisions |
| [REHEARSALS.md](REHEARSALS.md) | `rehearse-d4`, `d4p4`, `g0date`: what each needs, what ran, what stays unproved; the other checks; the ISSUE-352 R7 query |
| [ASTRA-C10-PACKET.md](ASTRA-C10-PACKET.md) | Entry document for Astra's review, part 1. Replaces the 24 December one |
| [ASTRA-HANDOFF-MESSAGE.md](ASTRA-HANDOFF-MESSAGE.md) | The message for the owner to send. **Not sent** |
| [ASTRA-FILES.tsv](ASTRA-FILES.tsv), [verify-astra-files.sh](verify-astra-files.sh) | The files Astra needs, by revision and SHA-256, and the check that proves them |
| [b21-check.sh](b21-check.sh), [B21-ref-check.txt](B21-ref-check.txt) | Row 0's branch check, repeatable, and its output |
| `rehearsals/`, `issue352/` | Scripts and output |

Still valid from the last cycle, unchanged: [endpoint checklist](../../cycle-20261224b/351/ENDPOINT-CHECKLIST.md), [OD-11](../../cycle-20261224b/351/OD-11-RECORD.md), [OD-12](../../cycle-20261224b/351/OD-12-RECONCILIATION.md),
[C8 r3 and r4 record](../../cycle-20261224b/351/C8-R3-CHANGE-RECORD.md).

`SHA256SUMS` lists the files in this directory; check it with `sha256sum -c`.
