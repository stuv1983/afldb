# ISSUE-350 early opening: owner decisions, G0b statement and 23 Dec readiness (21 Dec 2026)

Records only. Branch `claude/issue-350-early-opening` from `origin/main` `004192e3`. Production was not contacted. Nothing was
written to any database. No service, schedule or deployment changed. Two read-only checks ran on streamanator (§5).
The runbook is [issues/open/AFLDB-ISSUE-350.md](../../../../issues/open/AFLDB-ISSUE-350.md) (revision 2, 23 Dec sitting). Related:
[ISSUE-351 migration 119 record](ISSUE-351-M119-LEDGER-MISMATCH.md).

## 1. Owner decisions recorded (21 Dec 2026)

Owner, verbatim (excerpt from the 21 Dec instruction):

> I select Option A, targeting Wednesday 23 December 2026 at 11:00 AEDT for the attended production season opening.
> Amend D-350-1 accordingly.
> I supersede my 8 December direction against opening the season early. The reason for this decision is operational readiness,
> removing the dependency on future production releases and providing additional recovery time before Round 1.
> I accept the temporary presentation of an empty 2027 season to beta users, subject to the findings remaining accurate.
> Retain D-350-R and all existing operational safeguards.
> I acknowledge O-350-T: The binding capture, backup verification, restore rehearsal, plan generation, execution approval and
> application must occur during the same attended opening sitting, within the applicable 24-hour validity requirements.
> This is scheduling and preparation approval only. It is NOT authorisation to execute the production opening. O-11 remains
> outstanding until I review the actual plan digest, revision, database state and proposed write set.

Recorded as:

| ID | Decision | Effect |
|---|---|---|
| **D-350-1 (amended 21 Dec)** | Window was 15 Feb – 3 Mar 2027 (Q3, 22 Nov). **Amended: an attended opening on Wed 23 Dec 2026 from 11:00 AEDT** (`2026-12-23T00:00:00Z`). G0 is still due before Opening Round. The original deadline (10 Mar 2027) stands as the latest date | The 8 Dec confirmation (capture Fri 19 Feb, opening Tue 23 Feb) is superseded. The 19 Feb preview is no longer needed |
| **8 Dec direction superseded** | "Do not open 2027 early" (8 Dec, `successor-repin-20261208/README.md:16-18`) is lifted for ISSUE-350 only. The other 8 Dec timing gates (357, 352/362, 332) stand | Reason (owner): operational readiness, no dependency on future production releases, more recovery time before Round 1 |
| **Presentation accepted** | An empty 2027 season is shown to beta users from 23 Dec to the first match (17 Mar 2027), as described in packet §9, on condition that the findings stay accurate | Checked: ISSUE-410 (career span) is calendar-driven and unaffected by the opening (§4) |
| **D-350-R retained** | R = the revision production serves when the capture starts, with every pin re-derived | Expected `7d92042f`; no release before the apply |
| **O-350-T acknowledged** | Capture, backup verification, restore rehearsal, plan, approval and apply run in one attended sitting, inside the 24 h limits | No preview run. Everything binding happens on 23 Dec |
| **O-11 outstanding** | Execution approval only after the owner reviews the actual plan digest, revision, database state and write set at the sitting | Nothing here authorises execution |

## 2. ISSUE-332 G0b: statement for the owner's signature (refreshed 21 Dec)

The historical statements stay unchanged and unsigned: [owner packet 8 Dec §4](../owner-packet-20261208/README.md) (380 of 384 to
8 Dec) and [O-10, 10 Dec](../completion-20261210c/OWNER-DECISIONS.md) §3. This refresh changes only the monitoring figures and the
timing of G0.

**Monitoring figures, verified read-only 21 Dec** (`/home/arm/afldb-ops/state/settle-check.log` on streamanator). Scheduled runs
from the first, `2026-11-22T04:17:01Z`, to `2026-12-21T00:17:02Z`: **689 present of 693 expected**, every present run
`rc=0 AFLDB_SETTLE_STATUS OK`. In that window no line is anything other than a `:17` `rc=0 OK` run. The only gap is four runs,
7 Dec 16:17Z–19:17Z (8 Dec 03:17–06:17 AEDT): the streamanator outage, ISSUE-387 (resolved 10 Dec). The log's two earlier lines (the
21 Nov channel test, `rc=255`, and the manual 03:58Z run on 22 Nov) are not scheduled runs and are not counted. A later run
(01:17Z, OK) exists. The statement uses 689/693 as the owner directed. The fresh reading at G0 supersedes both.

> ISSUE-332 G0b: I record G0b as met by the automated route. The forced-command check has run hourly from streamanator since
> 22 Nov 2026 (cron `17 * * * *`, first scheduled run 15:17 AEDT, rc=0). The deliberate test alarm raised from the cron environment
> at 14:58:17 AEDT on 22 Nov reached my inbox. On 21 Dec 2026 (to 00:17 UTC), 689 of 693 expected hourly runs were present and all
> OK; the only gap was four runs during the 8 Dec streamanator outage, tracked and resolved in ISSUE-387. Since 10 Dec 2026 the check
> also alarms when its own hourly runs were missed (ISSUE-387), and that alarm's deliberate test reached my inbox on 10 Dec. I accept
> the recorded limits: no real FAILED or UNKNOWN status was induced, and the procedure 04 §8 blind spots stand. A fresh liveness
> reading is taken with G0 at the 2027 opening. G0, G0c and G1–G7 remain open.
> Signed: ________ Date: ________

Not signed and not waived on the owner's behalf. If the owner does not sign it, the alternative recorded in packet §0 still applies:
a written R8 §3 row 1 decision to open with G0b only partly met.

## 3. 23 Dec readiness

Verdict, runbook, owner checklist and blockers: packet §0, §3, §4 and §14. In short:

- The same tooling, contract and expected writes as the 21 Dec rehearsals. Nothing in code binds the February dates: no window date
  appears in the wrapper, the I350 tool, the check or the library (`grep`). The approval statement must name `D-350-1`, which it
  still does.
- Risks specific to 23 Dec:
  - The runner host. The workstation has no Node, and streamanator has no `afldb` SSH alias, so use the production-host route
    (procedure 01 §5).
  - The streamanator restore workspace at R must be prepared before the sitting (this task was read-only on DEV; see the packet).
  - The owner's presence for the whole sitting and for G0c on Thu 24 Dec.
  - Unread live production state: no value here is current production evidence.

## 4. New issues (details in `issues.md`)

- **ISSUE-410** (Low): the AFL player profile closes current players' career spans ("2018–" → "2018–2026") at
  2027-01-01T00:00Z (11:00 AEDT 1 Jan). The cause is a wall-clock rule (`src/app/players/[slug]/page.tsx:226-227`). The empty 2027
  row does not change it: the rule never reads `seasons`, so the §9 findings stay accurate. AFLW has no clock rule. There is no
  authoritative retired/delisted signal; `season_list_members` (from 2027) is manual and has no public consumer.
- **ISSUE-411** (Low, enhancement): public AFL fixture experience over the stored `fixtures` data. Scope and acceptance criteria are
  proposed; nothing is implemented. DEV holds 3 test fixtures for 2027, not production's 218 (read-only query, §5).

## 5. Checks run (read-only)

| Check | Result |
|---|---|
| streamanator `settle-check.log` counts (awk/grep) | 691 lines to 00:17Z incl. 2 non-scheduled; 689 scheduled OK; gap 7 Dec 16:17–19:17Z only |
| streamanator `df`, PostgreSQL, node, ssh config | `/mnt/ssd` 456 G free; PostgreSQL 16 present; system node v18.19.1; no `Host afldb` entry |
| `afldb_dev` fixtures by season (`afldb_backup`, read-only transaction, PG* environment) | 2027: 3 rows (2 NULL date, 1 NULL venue, 2 not `scheduled`); no other season |
| Source and Git inspection | as cited in the packet and the ISSUE-351 record |
