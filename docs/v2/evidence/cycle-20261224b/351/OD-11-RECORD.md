# OD-11: temporary deferral of the ISSUE-410 production correction (decision MADE by the owner, 24 Dec 2026)

> **Superseded as the current record on 27 December 2026** by [the owner's decision of that day](../../cycle-20261227/351/OD-11-RECORD.md). Kept unchanged below as history.

Owner instruction of 24 December 2026, section 4, verbatim:

> "I accept a temporary deferral of the ISSUE-410 production display correction if the release cannot safely occur before
> 1 January 2027 at 11:00 AEDT.
>
> Record this as temporary acceptance of the known display limitation only.
>
> It does not waive any backup, recovery, migration, release verification or security requirement.
>
> The correction remains required in the next production release."

| | |
|---|---|
| Accepted | from 11:00 AEDT 1 Jan 2027 until the next production release, production (`7d92042f`) shows the career span of AFL players whose last season is 2026 as closed ("2018–2026" instead of "2018–"). Display only; no data is written or lost |
| Condition | the release cannot safely occur before that time ([RELEASE-READINESS.md](RELEASE-READINESS.md) §4: it cannot) |
| Not accepted or waived | any backup, recovery, migration, release-verification or security requirement. Every blocker in RELEASE-READINESS §2 stands |
| Still required | the ISSUE-410 correction (in CAND-M `3439bb3f`) in the **next** production release, and its production check after that release |
| Ends | when a release carrying the correction serves and the check passes. It is not a standing acceptance |
