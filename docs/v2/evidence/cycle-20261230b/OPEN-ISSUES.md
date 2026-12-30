# The 24 open issues (30 December 2026)

What changed this cycle is in **bold**. Full history: `issues.md`. "Prod." = needs access to production. No issue was closed.

| Deadline | Groups |
|---|---|
| now | security: the private guide; backup readiness: 352 |
| before the CAND-M sitting | 351, 352, 357 (read), 367, 376, 383, 408, 425 (OD-12), 428 |
| **before the first 2027 fixtures are imported on production** | 429. CAND-M does not contain it, so **that import must wait for the release after CAND-M** |
| before Round 1, 17 March 2027 | that second release with 332, 384, 429, 447 and 425's withdrawal; 332's decision by the end of January |

| Issue | Severity | What blocks it now | Next action | Your decision | Prod. | Deadline |
|---|---|---|---|---|---|---|
| 351 production release | Medium | backup policy, installation, Astra, about 15 working days of steps | [checklist](351/RELEASE-CHECKLIST.md), first open row | yes, several | yes | CAND-M or a new one: mid-January |
| 352 backups | Medium | nothing installed. **The hard limit on space is built and tested** | statement A | [A to F](backup/APPROVALS.md) | for the key | before 351 |
| 332 AFL API 2027 | Medium | rule not accepted; not on production | second release | **[ready to sign](332/DECISION.md)** | yes | 31 January; live 17 March |
| 447 wrong link used by the 05:00 run | Medium | correction never done on a real case | rehearse one correction on a copy; you choose what happens for a person without a page | yes | second release | 17 March |
| 429 moved fixtures | Medium | not on production | second release | approve that release | yes | first 2027 fixture import |
| 384 first-goal rounds, 2026 | Low | not on production | second release, then the reload | OD-9 | yes | 17 March |
| 425 two readable tables | Low | CAND-M must be finished first | OD-12, then the second release | **[ready to sign](351/OD-12.md)** | yes | 15 January; withdrawal 17 March |
| 430 link addresses in logs | Medium | not installed. **Checked again on DEV's file of today** | the DEV packet, then production's | **[ready to sign](430/APPROVAL.md)** | second packet | before the beta gate opens |
| 428 unattended restarts of DEV | Medium | not installed | install packet of 24 December | when | no | before a DEV rehearsal or sitting |
| 357 page store without bound | Medium | your read of production's journal, due since 20 December | run the assessment packet | a time | yes | before the beta gate opens |
| 367 unaccepted Brownlow votes | High | in CAND-M, not live | the sitting | – | yes | September 2027 count |
| 376 award corrections on player pages | Medium | in CAND-M, not live | the sitting | – | yes | with CAND-M |
| 383 1990 medal name | Low | CAND-M first | the step after the sitting | OD-9 | yes | none |
| 408 old data corrections | Low | CAND-M first | packet r2 after the sitting | approve then | yes | none |
| 451 page that sometimes stops drawing | Medium | cause unknown; **failures now leave the evidence to tell which part stopped** | wait for a recurrence, read `stall-evidence.json` | **needed again for every DEV release** | no | next DEV release |
| 362 sign-in and log hygiene | Low | hooks not installed; Git address of the machine | one command and two settings | yes | no | now, 5 minutes |
| 405 other site designs | Low | not authorised | step A1 | yes | no | none |
| 406 keyboard focus | Low | nobody has tested with NVDA and Safari | 30 minutes by a person | – | no | none |
| 419 player discrepancies | Medium | two answers | first use on DEV | two answers | later | before the first promotion |
| 426 birth date conflicts | Low | nobody has counted production's rows | count and export before a promotion | approve then | yes | before the first promotion |
| 436 vacuum after a restore | Low | a choice | runbook option A recommended | A, B or C | no | before the first promotion |
| 432 withdrawn fixtures | Medium | needs migration 121, held until 351 is finished | remake and test then | – | later | none |
| 431 void a replaced fixture | Low | replaced by 432 | closes with it | – | no | none |
| 414 Node 24 | Low | nothing planned | none until Node 22 is left | – | no | none |
