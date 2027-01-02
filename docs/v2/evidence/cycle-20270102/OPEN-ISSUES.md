# The open issues, one by one (2 January 2027)

**Corrected after the [independent review](REVIEW-PART6.md) of the same day.** Each blocker was questioned: is it real, and does it stop engineering or only the last step? **Class:** the one thing that stops it now. "Eng." = engineering that could go on without any decision.

| Issue | Class | What exactly stops it | Eng. | What moves it |
|---|---|---|---|---|
| 351 production release | **engineering**, then review, then owner approval | part 6 of the review ended with FAIL on C8 r12: one more revision (C8 r13) and its review | **yes** | C8 r13, prepared the same day; it needs an independent review |
| 352 backups | **engineering**, then review, then deployment | R12-01 and R12-03 in the pull and volume tools; then statement A. The installed pull runs daily meanwhile, without the new protections | **yes** | the same revision, [decision](OWNER-DECISIONS.md) |
| 428 DEV maintenance policy | implementation complete, installation | the owner's `sudo`, 10 minutes | none | [decision](OWNER-DECISIONS.md) |
| 430 proxy log rules | implementation complete, installation | the owner's `sudo`, 5 minutes. Live file checked today: still the expected one | none | [decision](OWNER-DECISIONS.md) |
| 357 page store without bound | awaiting access | one read of production's journal, due since 20 December | none | the owner's sign-in |
| 367 unaccepted Brownlow votes | awaiting release | in CAND-M | none | 351 |
| 376 award corrections on player pages | awaiting release | in CAND-M | none | 351 |
| 383 1990 medal name | awaiting release | a data step after 351 | none | 351, then a go |
| 408 old data corrections | awaiting release | a data step after 351 | none | 351, then a go |
| 384 first-goal rounds 2026 | awaiting the **second** release | not in CAND-M, which alone does not close it: the release after it, then a reload | none | 351, then that release |
| 429 moved fixtures | awaiting the **second** release | not in CAND-M, which alone does not close it: the release after it, **before the first 2027 fixture import** | none | 351, then that release |
| 332 AFL API linking 2027 | awaiting owner approval | the rule is not accepted | none | **31 January** |
| 425 two readable tables | awaiting owner approval | OD-12; the withdrawal is rehearsed and may not be on GitHub yet | none | **15 January** |
| 362 old exposure | awaiting owner approval | four checks only the owner can do | none | 20 minutes |
| 419 player differences | awaiting owner approval | two answers | none | two answers |
| 436 statistics after a restore | awaiting owner approval | a choice of wording | none | A, B or C |
| 405 other designs | awaiting owner approval | authorisation of one switch | none | optional |
| 447 used wrong link | awaiting owner approval | optional: changes rule O-2 of ISSUE-238 | none | [amendment](447-RULE-AMENDMENT.md) |
| **454 promotion refuses links to registered people (new)** | awaiting owner approval | changes gate G2 of ISSUE-237. A defect of its own, separate from 447; linked **and** corrected entries | none | [its own statement](OWNER-DECISIONS.md) |
| 452 account deletion | implementation complete, merge not permitted | owner approval after row N of 351. Draft PR #206, for review only. **Done:** the recorded tests on the final revision. **Still owed:** acceptance on DEV, locks and grants of the migration there, a screen reader | none | 351, then a go |
| 432 withdrawn fixtures | implementation complete, merge not permitted | no second migration above 120 on GitHub; must follow 452 with one changed word | rebase on 452, once 452 is approved | 351 |
| 431 void a replaced fixture | replaced by 432 | closes with it | none | 432 |
| 426 birth date conflicts | awaiting access | a count on production before the first promotion. The migration is not wanted by the owner | none | the owner's sign-in |
| 406 keyboard focus | awaiting equipment | a person with NVDA and with Safari, 30 minutes | none | that person |
| 451 page that stopped drawing | monitoring for recurrence | cause unknown; a failure now leaves evidence | none | the next failure |
| 414 Node 24 | monitoring | nothing is wrong on Node 22 | none | the day Node 22 is left |
| 453 test session lifetime | **resolved today** | PR #205 merged as `f91e0be68`; full run of 11 profiles passed with it | none | – |

**Blockers challenged today**

- **447** was listed as waiting for a decision only. Read again: the reason behind O-2 is partly gone (rebuilds keep registered people since ISSUE-245), and the promotion obstacle exists without any correction. So the decision is smaller than it looked, and one step is needed before a promotion whatever is decided (ISSUE-454).
- **332** has a consequence nobody had written down: links to people registered in AFLDB make a later promotion refuse. Recorded with the decision.
- **352:** last night's copy is there. That proves this copy, not that the installed transfer is safe: it has none of the new protections.
- **432** could be rebased on 452 now. Not done: the number and the order are proposals, and 452 itself is not approved. The change is one word in the migration and the places listed in its entry.
- **425, 428, 430, 419:** nothing is left to build or to test. Only a person is missing.
