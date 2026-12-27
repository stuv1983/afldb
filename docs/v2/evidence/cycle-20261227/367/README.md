# ISSUE-367: a public reader that was missed (stream register, c1227)

**Defect.** The club comparison (`/clubs/compare`, "Head-to-head Brownlow") reads votes match by match. It was gated only by the
season's match-vote coverage, and `recomputeBrownlowCoverage` sets that to `partial` as soon as **one** vote is stored. So a season
whose count is not accepted would have shown its votes there. Every other public reader checks `brownlowAcceptedSql`. The reader
dates from 6 September 2026 (`2102b514`) and is in `main` and in CAND-M `3439bb3f`.

**Is anything exposed now?** On shared DEV, no: read-only query, 26 Dec 2026 20:50Z, every season with stored match votes is accepted.
The raw output is in [dev367-output.txt](dev367-output.txt); its exit status was not recorded. For production the last record is P1 of 24 Nov 2026, `UNACCEPTED_YEARS none`; it was not read now. The next season at risk is 2027,
from its first stored vote until the count is accepted.

| Seasons on DEV | Match-vote coverage | Accepted | Rows with votes |
|---|---|---|---|
| 31 (1897 to 1945) | not applicable | no | 0 |
| 43 (1984 to 2026) | complete | yes | 22,860 |
| 4 (1931 to 1934) | partial | yes | 1,247 |
| 52 (1924 to 1983) | not collected | yes | 0 |

**Fix.** `getHeadToHeadBrownlow` treats a season that is not accepted as one with no votes recorded. Accepted seasons are unchanged.

**So that it does not happen a third time.** The year page was missed first, then this. `tests/catalogue-lookups.test.ts` now lists
the files outside administration and settle code that name raw votes, with the number of places and of calls of the gate. Another number fails
the test. Each was shown red once: a new file with a bare `brownlow_votes`, one with the alias `pss`, and the club comparison as it was at `b5fcd051`.
**It does not catch** `SELECT *`, a column name built at run time, or an ungated read that replaces another one in the same file. The sweep found no other ungated public reader. The query builder reads raw votes, and only super
administrators can open it.

**What this means for the release.** CAND-M does not have this fix and stays frozen. The fix needs a later production release, before the 2027
count (September 2027). It does not change rows 3, 4, 11 and 14 of the CAND-M sitting: they check the season, match, player and year pages.
