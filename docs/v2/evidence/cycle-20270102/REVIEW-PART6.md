# The independent review of 2 January 2027: what it says, and what follows

Three reviews in one answer: part 6 of the release review (C8 r12), the eight owner decisions, and the handover with the migration order. **It authorises nothing:** no installation, date, migration, change of the candidate, merge or owner decision. Its owner part consists of recommendations. Where this folder repeats one, no approval is recorded.

| Review | Verdict |
|---|---|
| Part 6, C8 r12 (`2e8dc1dbd`, scripts `ced657014`) | **FAIL**, one more narrow, undated revision (C8 r13) |
| Owner decisions | recommendations, below |
| Handover and migration order | PASS WITH CONDITIONS |
| Production release | NO-GO |
| Candidate `3439bb3f` | keep unchanged |

The reviewer read code and retained results, and ran nothing.

## Part 6: three findings

| Finding | Severity | In short |
|---|---|---|
| R12-01 | HIGH | the nightly pull could undercount a batch when reading its own notes or markers failed, and then delete copies |
| R12-02 | HIGH | two "suspended" answers were taken as proof that a lost change of the writer guard cannot arrive any more |
| R12-03 | LOW | when copies were both missing and different, the missing names were not printed |

R11-03 and R11-05 passed. The answers belong to draft PR #203, not to this page.

## Owner decisions: what the review recommends

| Issue | Review | Differs from this folder? |
|---|---|---|
| 425 (OD-12) | accept for this release, with conditions | adds: an attended read-only look at both tables for sensitive content **before** the release approval; anything material reopens the decision; a missed 17 March needs a new decision |
| 332 | option A, both parts | same; adds: ISSUE-454 scheduled before the first affected promotion |
| 362 | the four checks now, no history rewrite | same; the issue stays open until the results are recorded |
| 447 | allow development, with four more conditions | [listed there](447-RULE-AMENDMENT.md) |
| 454 | a task of its own, also if 447 is declined | adds: the path for corrected entries |
| 419 | yes to both, attended | adds conditions, in [the decision](OWNER-DECISIONS.md) |
| 436 | **option C, always `ANALYZE`** | **yes:** this folder had recommended A |
| 405 | defer | same |

Installations: 430 first, then 428 with its longest delays accepted in so many words. 352 waits for C8 r13 and its review. The earlier pull script after a way back: attended pulls only. The writer guard on production: withhold. Emergency lifts: prohibited. Release date: not set.

## The handover: five corrections, and where they were made

| Issue | Correction | Where |
|---|---|---|
| 351, 352 | engineering remained: "only decisions and access are left" was wrong | [OPEN-ISSUES.md](OPEN-ISSUES.md) |
| 447, 454 | the promotion defect is separate from the optional amendment, and corrected entries take a path of their own | [447-RULE-AMENDMENT.md](447-RULE-AMENDMENT.md), `issues.md` |
| 452 | recorded tests are one thing, acceptance on the shared environment another | OPEN-ISSUES.md, `issues.md` |
| 384, 429 | both need the release **after** CAND-M; CAND-M alone closes neither | OPEN-ISSUES.md |
| 352 | a nightly copy proves that copy, not that the installed transfer has the new protections | OWNER-DECISIONS.md, OPEN-ISSUES.md |

The 26 open issues reconcile. The three qualifications of the migration order are in [MIGRATION-ORDER.md](MIGRATION-ORDER.md).
