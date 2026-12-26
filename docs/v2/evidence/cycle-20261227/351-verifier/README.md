# PROPOSAL, NOT IN FORCE: a verifier class for a non-independent endpoint (ISSUE-351, option CC-2)

> **NEVER MERGE THIS BRANCH, OR APPLY THESE PATCHES TO THE LIVE PACKET, WITHOUT THE OWNER'S EXPLICIT WRITTEN APPROVAL.**
> The change weakens backup independence and alters the production acceptance contract. The owner instruction of 27 December 2026 forbids merging such a change without that approval, and says the account compromise risk is **not accepted**.
> D-R2, OD-1 and G0 are open. Nothing here satisfies them.

**Not recommended.** It exists so that the owner can see exactly what accepting streamanator would mean, and so that nobody is tempted to edit the refusal away instead. The recommended path, a second computer the owner owns, needs no change to the verifier. A disk on streamanator does not change this assessment.
The other contract change that was considered, a locked bucket object as the receipt (CC-1), has no code here: it cannot be tested without a provider account.
See the readiness document on branch `claude/c1227-351`, `docs/v2/evidence/cycle-20261227/351/RELEASE-READINESS.md`, sections 3 and 4.

## What is here

| File | What it is |
|---|---|
| `wrapper.patch` | proposed change to `afldb-verify-call.sh` |
| `checker.patch` | proposed change to `afldb-gate-accept.sh` |
| `test-proposal.sh`, `wrapper-cases.sh` | the tests. They patch a scratch copy; no live file changes, no host is contacted |
| `evidence/` | output of the run of 27 December 2026 |

**The live scripts on this branch are byte-identical to `main`.** The branch adds this directory only. No migration, no pin change, no effect on row 0's branch check (B21).

## What the patches do

| Without an acceptance file | nothing changes: streamanator is refused, and the whole 4 December suite gives the same results |
|---|---|
| The acceptance | a separate file, `RISK-ACCEPTED-ENDPOINT`, with its own format, a hashed owner record and `independent=no`. It can name streamanator only |
| Its life | one sitting date and the next day, never after 31 January 2027, then it expires by the clock. A later sitting needs a new one |
| Its label | `qualification=risk-accepted-not-independent`, in every line. Never `pinned`. The scope line says "NOT INDEPENDENT" and that Q1 to Q5 are not met |
| Acceptance | the checker also needs `--risk-acceptance <sha256>`; its result ends `offhost-independence=NOT-ESTABLISHED` |
| Everything else | all other evidence is still required: the 03:10 dispatch, receipt, completion, fresh hash, host key, production's Phase 4 checks |
| Refused | both files at once; any other host or address; `independent=yes`; a qualification key or format; the R6 gate |
| `DENY_RE` | kept. streamanator can still never be qualified |

## What it cannot do

It cannot make the receipt trustworthy. Whoever controls `arm` on streamanator can forge the schedule record, the receipt and the verifier itself. **A PASS under this class means only that the owner chose to accept that.** The limit of one sitting is enforced by date, not by counting calls.

## Test results

27 December 2026, Windows workstation (Git Bash) and the Linux DEV host, stand-in for SSH, simulated evidence. `bash test-proposal.sh`: exit 0 on both.

| Part | Result |
|---|---|
| 1. unchanged 4 December wrapper suite on the patched wrapper | 89 passed, 0 failed |
| 2. new wrapper cases | 21 of 21 |
| 3. new checker cases, two of them on today's checker | 12 of 12 |

The first run gave 0 failures in parts 1 and 2 but failures in part 3, because it used checker inputs from 28 November that lack two fields added later. The inputs were replaced by the current ones (29 November); no expectation was relaxed, and eight became stricter.

## Still missing before it could ever be used

1. The owner's signed decision, which must set aside the decision of 5 December. Text: `docs/v2/evidence/overnight-20261222/351/D-R2-OPTIONS.md` section 8, "Option 3A". Its conditions come first: remove `arm` from `sudo`, `docker`, `lxd` and `adm`; keep an unplugged copy of the sitting day's dump; two gate uses; nothing after 31 January 2027. The scripts check only the dates; the rest is by record.
2. Changes to row 0 (`r1-ready.sh`), row N (`r1-next-morning.sh`), `ws-v7` and `ws-accept`, which today look for a qualified pin only and would STOP. They mean a new, reviewed `SREV4`.
3. New pins for the verify packet and the checker, and their harnesses. The production path of the checker cannot be exercised before a real acceptance is committed.
4. Astra's review, as a change to the acceptance rules.
5. streamanator itself: the r10 pull scripts, the verifier role installed by an administrator who does not come from `arm`, production Phases 0 to 4, and a genuine 03:10 night.
