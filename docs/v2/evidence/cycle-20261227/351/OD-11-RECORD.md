# OD-11: temporary acceptance of the ISSUE-410 display limitation (decided by the owner, 27 December 2026, Melbourne)

**Replaces, as the current record, [the one of 24 December](../../cycle-20261224b/351/OD-11-RECORD.md)**, which stays as history.

Owner instruction of 27 December 2026, section 9, verbatim:

> "I accept the temporary production display behaviour from 1 January 2027 until a safely qualified production release containing ISSUE-410 is deployed.
>
> Record this as OD-11 with the actual decision date.
>
> This is a temporary acceptance of the known display limitation.
>
> It does not:
>
> - Reopen the completed engineering work.
> - Remove the outstanding production deployment obligation.
> - Authorise incorrect retirement or delisting information.
> - Weaken production release requirements.
> - Authorise a production deployment.
>
> Ensure the production follow-up remains visible and tracked."

| | |
|---|---|
| Decision date | **27 December 2026** (Melbourne) |
| What is accepted | from 1 January 2027 (the season changes over at 11:00 AEDT that day), production `7d92042f` shows the career span of AFL players whose last season is 2026 as closed, "2018–2026" instead of "2018–". Display only: nothing is written or lost |
| Difference from 24 December | the earlier text deferred the correction only "if the release cannot safely occur before 1 January 2027 at 11:00 AEDT" and to "the next production release". This one has no such condition and names its end: a safely qualified release that contains ISSUE-410 |
| Engineering | ISSUE-410 stays resolved in the repository. CAND-M `3439bb3f` contains the correction |

## Limits, and what each means in practice

| The decision does not | So |
|---|---|
| reopen the completed engineering work | no new ISSUE-410 code is needed |
| remove the outstanding production deployment obligation | the follow-up below stays open until it is done |
| authorise incorrect retirement or delisting information | a page that states a player **retired or was delisted** when no source says so is a defect, not covered here. Report it at once |
| weaken production release requirements | every blocker in [RELEASE-READINESS](RELEASE-READINESS.md) section 2 stands, G0 included. OD-11 is no reason to hurry one |
| authorise a production deployment | no sitting, date or production access follows from it |

## Tracked follow-up (open)

**OD-11-F1: deploy ISSUE-410 to production and check it there.**

- **Owner of the step:** the release under ISSUE-351, row 18 of the readiness table. The register should show it on ISSUE-351's open entry (proposed in this stream's ledger proposal).
- **Done when all three hold:** a qualified release containing ISSUE-410 serves; the production check after row N shows an open span for a listed player whose last season is 2026; the result is recorded here.
- **Until then** the acceptance is in force. It ends by itself when the follow-up closes. It is not a standing acceptance.
