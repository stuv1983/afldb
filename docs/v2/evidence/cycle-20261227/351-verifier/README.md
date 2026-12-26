# PROPOSAL, NOT IN FORCE: the release-gate amendment for a self-hosted backup policy (ISSUE-351)

> **NEVER MERGE THIS BRANCH, OR APPLY THESE PATCHES TO THE LIVE PACKET, WITHOUT THE OWNER'S EXPLICIT WRITTEN APPROVAL.**
> The change weakens backup independence and alters the production acceptance contract. The owner's second instruction of 27 December 2026 (section 12) keeps such a change "separately reviewed and unmerged until I approve the revised policy", and says "I have not yet accepted additional backup risk".
> D-R2, OD-1 and G0 are open. Nothing here satisfies them.

The owner will buy nothing and wants to use streamanator's existing disks. OD-1 is therefore no longer "buy an endpoint" but "which backup policy does the owner adopt". This branch shows exactly what options 2, 3 and 4 of the decision paper would change in the gate, so that the choice is made on real code and wording.
Option 1 (keep every requirement) needs none of it. **This branch does not recommend an option; the paper does.**

## What is here

| File | What it is |
|---|---|
| [AMENDMENT.md](AMENDMENT.md) | the amendment: rules kept and set aside, what is lost, the owner's wording, the policy file |
| `wrapper.patch` | proposed change to `afldb-verify-call.sh` |
| `checker.patch` | proposed change to `afldb-gate-accept.sh` |
| `test-proposal.sh`, `wrapper-cases.sh` | the tests. They patch a scratch copy; no live file changes, no host is contacted |
| `evidence/` | output of the last run |

**The live scripts on this branch are byte-identical to `main`.** The branch adds this directory only. No migration, no pin change, no effect on row 0's branch check (B21).

The first version (commit `d22bfac5`) covered one accepted sitting and ended by itself on 31 January 2027. That fixed date is gone: the owner now sets an expiry of at most a year, and still commits one file per sitting. New: the option, the second disk, `arm`'s status and the date of the last full restore.

## What the patches do

| Without a policy file | nothing changes: streamanator is refused, and the whole 4 December suite gives the same results |
|---|---|
| Its label | `qualification=self-hosted-not-independent`, in every line. Never `pinned`. The scope line says "NOT INDEPENDENT" and that Q1 to Q5 are not met |
| Acceptance | the checker also needs `--self-hosted-policy <sha256>`; its result ends `offhost-independence=NOT-ESTABLISHED` |
| Every earlier control | still stops the gate with a valid policy file present: tests W05 and W36 to W44 |
| Refused | both files at once; any other host or address; `independent=yes`; a qualification key or format; an expired policy; a restore older than 35 days; the R6 gate |
| `DENY_RE` | kept. streamanator can still never be qualified |

## What it cannot do

It cannot make the receipt trustworthy: see AMENDMENT section 2. It limits by date, not by counting calls. It cannot see which physical disk holds a copy, whether `arm` is root-equivalent, or whether a restore really ran; it prints those as the owner's record.

## Test results

27 December 2026, Windows workstation (Git Bash) and the Linux DEV host, stand-in for SSH, **simulated** evidence. `bash test-proposal.sh`: exit 0 on both.

| Part | Result |
|---|---|
| 1. unchanged 4 December wrapper suite on the patched wrapper, no policy file | 89 passed, 0 failed |
| 2. new wrapper cases, options 2, 3 and 4 | 44 of 44 |
| 3. new checker cases, two of them on today's checker | 12 of 12 |

Not yet reviewed by anyone but its author.

## Still missing before it could ever be used

1. The owner's signed decision (AMENDMENT section 3).
2. Changes to row 0 (`r1-ready.sh`), row N (`r1-next-morning.sh`), `ws-v7` and `ws-accept`, which look for a qualified pin only and would STOP. They mean a new, reviewed `SREV4`. **Not written: they touch the frozen release scripts, and are only needed if option 2, 3 or 4 is chosen.**
3. New pins for the verify packet and the checker, and their harnesses. The production path of the checker cannot be exercised before a real policy file is committed.
4. Independent review, and Astra's, as a change to the acceptance rules.
5. streamanator itself: the r10 pull scripts; the verifier role, installed by an administrator who does not come from `arm`; production Phases 0 to 4; a genuine 03:10 night; a full restore of a pulled copy.
6. For options 3 and 4: the copy job to the second disk, installed, rehearsed and checked (stream backup-tool).
