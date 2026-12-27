# Cycle c1227, stream 351: production release preparation (27 Dec 2026)

Release-preparation record for AFLDB-ISSUE-351. **Nothing here is production release approval.** Production was not contacted, CAND-M `3439bb3f` is unchanged, nothing was bought, and neither Astra nor a provider was contacted.
**D-R2, OD-1 and G0 are open.** The owner will buy nothing and wants to use streamanator's existing disks. That is a direction, not an acceptance of the risk, and no backup policy has been chosen.

| File | What it is |
|---|---|
| [RELEASE-READINESS.md](RELEASE-READINESS.md) | **Start here.** Every blocker, why no disk on streamanator opens the gate as the rules stand, the options and their release consequences, conditional dates per option, owner decisions |
| [OD-11-RECORD.md](OD-11-RECORD.md) | The owner's decision of 27 December on ISSUE-410, its five limits, and the open production follow-up OD-11-F1 |
| [REHEARSALS.md](REHEARSALS.md) | What ran, how, and what stays unproved |
| [ASTRA-C10-PACKET.md](ASTRA-C10-PACKET.md) | Entry document for Astra's review, part 1. Replaces the 26 December one |
| [ASTRA-HANDOFF-MESSAGE.md](ASTRA-HANDOFF-MESSAGE.md) | The message for the owner to send. **Not sent** |
| [ASTRA-FILES.tsv](ASTRA-FILES.tsv), [verify-astra-files.sh](verify-astra-files.sh) | The files Astra needs, by revision and SHA-256, and the check that proves them |
| [b21-check.sh](b21-check.sh), [B21-ref-check.txt](B21-ref-check.txt) | Row 0's branch check, repeatable, and its output |
| `rehearsals/` | Scripts, differences and output |

The gate amendment that options 2 to 4 would need is on branch `claude/c1227-351-verifier-proposal`, for review only. **Never merge it without the owner's explicit approval.**

`SHA256SUMS` lists the files in this directory; check it with `sha256sum -c`.
