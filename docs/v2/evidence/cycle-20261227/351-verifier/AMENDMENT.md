# Proposed release-gate amendment, options 2 to 4 (ISSUE-351). DRAFT, NOT ACCEPTED

Written 27 December 2026 for the owner's decision paper (`docs/v2/evidence/cycle-20261227/backup-zero/OWNER-DECISION-PAPER.md`, stream backup-arch), whose options are: 1 keep every independence requirement; 2 streamanator as it is, improved; 3 streamanator with copies on several of its physical disks; 4 the strongest combination of what already exists.
**The owner has accepted none of them.** Option 1 needs no amendment.

## 1. What is amended, and what is not

| Rule today | Under option 2, 3 or 4 |
|---|---|
| Owner decision of 5 December: the G0 endpoint must meet Q1 to Q5 | set aside for streamanator only, for the sittings the owner names, until the policy expires |
| The verifier refuses streamanator by name, address and host key | still refuses to call it **qualified**. It accepts it only through a separate policy file, and labels every result `self-hosted-not-independent` |
| The gate checker needs a committed qualification | needs the committed policy file **and** its SHA-256 on the command line; its GO ends `offhost-independence=NOT-ESTABLISHED` |
| Q6 (verifier installed by the endpoint's administrator, not from `arm`), Q7 (one genuine scheduled 03:10 night with receipts) | **kept** |
| Dispatch by cron at 03:10, receipt, completion, a fresh hash equal to production's, production Phases 0 to 4, the owner checks | **kept, every one** |
| Any other endpoint | unchanged: QUALIFY-OFFHOST.md in full |

## 2. What is lost, whichever of the three is chosen

1. **The receipt can be forged.** Whoever controls the `arm` account on streamanator, or root there, can write the schedule record, the receipt and the verifier's answer, and can change or delete the copies on every disk connected to it. A PASS is then worth only as much as streamanator itself.
2. **One compromise can reach both sides.** `arm` can also log in to production. The gate no longer shows that a copy exists which such an intruder could not touch.
3. More disks in the same machine protect against a failed disk. They do not protect against 1 or 2, nor against fire, theft or an electrical fault at the house.

What stays: production's own local copies; protection against losing production by accident, a bad migration or a failed disk; and proof, by hash, that the copy equals production's when streamanator is honest.

## 3. Owner decision wording (proposed; one paragraph, fill in the brackets)

> **ISSUE-351, D-R2 and OD-1: I adopt backup policy option [2 / 3 / 4]** of the decision paper of 27 December 2026 (SHA-256 [digest of the paper]). For production release sittings I name, I set aside my decision of 5 December 2026 that the off-host endpoint must meet Q1 to Q5, and I accept streamanator as the endpoint.
> I understand that streamanator is not independent: anyone who controls its `arm` account or root can forge the backup receipt and alter or delete every copy connected to it, and that account can also log in to production. If streamanator and production are lost or compromised together, there may be no good copy. I accept that risk until [date, at most one year from today].
> I will commit one policy file per sitting; it covers that sitting and the next morning. All other checks stay. The results must say "not independent". This approves no release, date, tag or purchase.

Add for each option:

| Option | Extra sentence |
|---|---|
| 2 | "Copies are held on one physical disk of streamanator." |
| 3 | "Copies are held on at least two physical disks of streamanator; the second is [plain label, no serial number], and a copy on it was verified before the sitting." |
| 4 | "As option 3, and also [the measures the paper lists for option 4], each installed and checked before the sitting." |

And in every case one of: "I have removed `arm` from `sudo`, `docker` and `lxd`" or "`arm` stays equivalent to root on streamanator, and I accept that."

## 4. The policy file

`docs/v2/evidence/backlog-20261121/r6-20261125/review-fixes-r9-20261128/offhost/SELF-HOSTED-ENDPOINT`, one per sitting, committed by a reviewed merge. **It must not exist before the owner signs.**

| Key | Value | Checked by the wrapper |
|---|---|---|
| `format` | `afldb-self-hosted-policy-v1` | exact |
| `host`, `address`, `hostkey` | streamanator, 10.0.40.100, its host key | exact; the key must also be in the owner's known_hosts |
| `independent` | `no` | exact |
| `record-file`, `record-sha256` | the signed decision and its digest | the digest |
| `accepted-on`, `policy-expires` | dates | expiry at most 366 days after acceptance, and not before the morning after the sitting |
| `sitting` | date | the gate runs for that date and the next only; the file then expires by the clock |
| `policy-option` | 2, 3 or 4 | allowed values |
| `second-disk` | `none` for option 2; a plain label for 3 and 4 | **form only.** The wrapper cannot see which disk is which |
| `arm-root-equivalent` | `yes` or `no` | **form only** |
| `restore-verified-on` | date of the last full restore of a copy taken from streamanator | within 35 days before the sitting; **that it happened is by record** |

The rows marked "form only" or "by record" are printed with the result as the owner's record. A second reader confirms them, as for a qualification.
