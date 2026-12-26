# AFL API 2027 season operations: the operating record for AFLDB-ISSUE-332 (opened 2026-11-02; consolidated 2026-11-04)

> **CURRENT, 26 Dec 2026.** The 2027 season has been open on production since 21 Dec 2026. **G0, G0b and G0c are met** (section 10). **G1 to G7 remain**, from Round 1 on 17 Mar 2027; the 2027 feed has no Opening Round, so "Opening Round" below means Round 1. **The debutant routine in section 3 cannot be completed as written: read the correction there first. It needs an owner decision before 17 Mar 2027.**

> Superseded header, kept as history (22 Nov 2026 after Sunday A2): R2 key, manual run, hourly cron, first scheduled :17 OK and owner-confirmed alarm email are complete. G0 (2027 opening) and G0c (first nightly without season_row_missing HALT) remain future obligations, as do G1-G7. R8 capture is 19 Feb; proposed opening 23 Feb 2027 11:00 AEDT needs refreshed execution approval. Earlier installation/proposal wording below is historical; no seasonal acceptance is implied.

**Status: OPEN, for future dated operating obligations.** Owner decisions of 2026-11-04 are recorded below (D-316-5, -8, -9, -10, the C7 criteria, the future opening of the Brownlow successor) and **supersede** the earlier "keep everything pending" position; what is still undecided or unaccepted is named as such (C9, the substantive Brownlow decision and count window, the C7 acceptance). This is the one place that names every seasonal obligation, its date, its state and what each choice costs. Detail lives in the documents it points to; it does not restate them. The ledger entry is `AFLDB-ISSUE-332` in `issues.md`; the close-out reasoning is [issue316-closeout-and-seasonal-obligations-2026-11-02.md](issue316-closeout-and-seasonal-obligations-2026-11-02.md) section 3 and the original recommendations are [post-release-closeout-2026-11-04.md](post-release-closeout-2026-11-04.md) sections 4, 7 and 9.

**Owner decisions (2026-11-04, a new instruction):** D-316-5, D-316-8, D-316-9 and D-316-10 accepted as in the register; C7 criteria 1 to 7 approved as written in section 4 and criterion 8 replaced (section 4); the future action to open the Brownlow successor in June 2027 approved (D-316-7, action only); C9 remains undecided; D-316-11 remains not pursued. **No acceptance, probe or cookie is authorised by this record.** The C7 acceptance remains the owner's future act after the first concluded round.

**Superseded position, preserved (2026-11-04, O4/O6, verbatim, earlier the same day):** "Keep the seasonal decisions dated and pending. Do not silently approve their recommendations or implement a new ownership policy." That instruction governed until the decisions above; it still governs everything not decided above (C9, the substantive Brownlow decision and count window, the C7 acceptance), and no ownership policy is implemented. ISSUE-316 is resolved ("cutover delivered", 2026-11-03); the first two scheduled nights succeeded (batches 78 and 82, empty, exit 0). Nothing below is unfinished rebuild work: each item is a future-dated obligation of the delivered cutover, and ISSUE-332 stays open to carry them (the debutant routine and its round-two review, the C7 acceptance, the C9 choice, the Brownlow successor and count window).

**Dates.** The first match is Round 1 on **Wednesday 17 March 2027, 19:30 AEDT (`2027-03-17T08:30Z`)** in the captured feed (daylight saving ends 2027-04-04, so AEDT applies). Every "before 2027-03-17" gate below uses the start of that UTC day, `2027-03-17T00:00Z` = 11:00 AEDT. *(Corrected 24 Dec 2026: this line gave 00:00Z as the match time.)* The nightly AFL API timer fires **05:00 to 05:15 AEDT**. For 2027 the feed's rounds 1 to 24 map to canonical rounds 1 to 24 with **no Opening Round offset** (2026 has one), 25 `WF` is `wildcard_final`, 26 `QE` is split by `finals_match_label` ([issue229-b2-2027-feed-check-2026-11-01.md](issue229-b2-2027-feed-check-2026-11-01.md)). Use the feed's own round code with `c7-observe --round`.

## 1. Decision and gate register

| # | Topic | Gate (date) | State (as of 2026-11-04) | Decision / recommendation | Consequence of the decision / of not deciding |
|---|---|---|---|---|---|
| 1 | **C6 / D-316-5 debutant handling** | Routine runs each round from 2027-03-17. **Review after round 2** (once round 2's matches have settled; the date follows the fixture, not a calendar day) | **DECIDED (owner, 2026-11-04): accepted** | Manual debutant registration and adjudication, with the existing whole-night refusal. Review after round 2. | A debutant not registered and adjudicated before the 05:00 run refuses that whole night's matches; nothing is lost or retained wrongly. **Correction 26 Dec 2026: a scheduled run cannot resume by itself, because the identity cannot be linked after a refused night; see the correction in section 3.** **Processing resumes on a scheduled run after the identity is resolved; that is not guaranteed to be the next night or to take only one night.** Per-unit refusal is a code change, not prepared and not approved; the round-two review decides whether to commission it. See section 3. |
| 2 | **D-316-8 attendance** | before 2027-03-17 | **DECIDED (owner, 2026-11-04): accepted** | NULL with `attendance_status = 'not_collected'` (NULL is not 0). No fabricated zeroes and no manual collection duty. | 2027 matches show attendance "not recorded" and are excluded from attendance records until a source exists. The existing Super Admin entry is not a duty. |
| 3 | **D-316-9 coaches** | before 2027-03-17 (review after round 2) | **DECIDED (owner, 2026-11-04): accepted** | Incomplete 2027 coach coverage at Opening Round is accepted; an optional audited back-fill (through `/admin/coaches` assignment overrides) may be done when wanted; review after round 2. The completed 2026 correction (ISSUE-333) is preserved. | 2027 coaching games lag until entered. 2026 coaches are untouched. |
| 4 | **C7 criteria** | approved 2026-11-04, before 2027-03-17 | **APPROVED (owner, 2026-11-04): criteria 1 to 7 as written in section 4; criterion 8 replaced** (section 4) | n/a | The first-round acceptance is measured against these and only these. |
| 5 | **D-316-10 revalidation vs ISR** | decided before the first concluded round (week of 2027-03-17) | **DECIDED (owner, 2026-11-04): accepted** | Existing ISR behaviour is accepted; **`AFLDB_REVALIDATE_SECRET` is not added to the nightly units**. No maximum delay is promised. | The lag is **unbounded by evidence** (section 5); the observed delay is reported at the first concluded round under criterion 8. No secret is added to an unattended unit. |
| 6 | **C7 acceptance** | after the first concluded round (March 2027) | FUTURE, **the owner's act**; no PASS exists; none authorised now | The owner's act against the approved criteria, using the observer (section 4) | Not claimed anywhere. No acceptance, probe or cookie is authorised by this record. |
| 7 | **C9 / D-316-6 ownership baseline** | choose **by 2027-06-30**; delivered and reviewed before the 2027 rollover (about October 2027) | **STILL UNDECIDED** until its June gate; no option chosen; no ownership policy implemented | Option C is a **recommendation only** (section 6); no implementation is approved | If undecided, the D-233-3 census and `rollover-season.ts` refuse the 2027 completion, by design. |
| 8 | **D-316-7 Brownlow successor / C8 count window** | open the successor in June 2027; substantive decision **before 2027-09-01**; the count window is the owner's act | **Action APPROVED (owner, 2026-11-04): open the successor in June 2027.** Its substantive decision and the count window remain separately governed and undecided. **No Brownlow activation authorised.** | Open "Brownlow season totals without AFL Tables profile paths" in June 2027 | Timer stays disabled and the environment gate absent until the owner opens the window (section 7). |
| 9 | D-316-11 on-demand Start | n/a | **Decided: not pursued** (2026-11-02; unchanged 2026-11-04) | n/a | No Start control and no polkit rule. |
| 10 | Nightly empty batches | to 2027-03-16 | Observed (nights 1 and 2); not among the 2026-11-04 decisions | Recommendation only: accept as is (about 130 empty rows); do not pause the timer | No cleanup policy is invented. |

## 2. Instruments that exist now (implemented, qualified, not an acceptance)

- **C7 observer** `tools/v2/c7-observe.ts` over `src/lib/acquisition/afl-api-c7-observation.ts`. Read-only: one `read only` transaction, SELECTs, rolled back; no provider request, no unit start; the DSN is read from a named environment variable and never printed. It never records an acceptance.

| Verdict | Exit | Meaning |
|---|---|---|
| `NO_BATCH` | 13 | No `settle-afl-api.ts` batch retained since the given instant: the run did not happen or refused and rolled back. The database cannot say which; read the unit result and journal. |
| `NO_CONCLUDED_MATCHES` | 10 | A completed batch exists; the feed shows no CONCLUDED match and no canonical `afl_api` match. Expected before the first round concludes; not a failure. |
| `INCOMPLETE_ACQUISITION` | 11 | Feed not proven complete, fewer canonical matches than CONCLUDED, or settled matches lack quarter rows or a side's statistics. |
| `FAILED_PROCESSING` | 12 | A non-completed batch, a refusal or failure counter, AFL Tables batches after the cutover, a failed unit, contradictory counts, or no derived recompute. |
| `MEASURED_CRITERIA_MET` | 0 | Every measurable criterion held. It always lists what it could not measure. The owner accepts. |

- Usage: `node --import tsx tools/v2/c7-observe.ts --season 2027 --since <ISO instant> [--round <code> --expected-concluded <n>] [--unit-result success --unit-exec-status 0] [--dsn-env DATABASE_URL] [--json]` (`--round` requires `--expected-concluded`).
- **First run against production 2026-11-04: `NO_CONCLUDED_MATCHES`, exit 10, the expected pre-season baseline** (2 completed settle batches, 0 CONCLUDED, 0 canonical `afl_api` matches): a baseline, not an acceptance. Qualification: classifier and parser unit tests; the reader's SQL on a real PostgreSQL 16 isolated cluster in a rolled-back transaction (3/3); a `read only` transaction refuses a write ([d31612-linux-qualification-2026-11-02.md](d31612-linux-qualification-2026-11-02.md)).
- **Process guard** `docs/v2/evidence/c5-prep-20261102/c5-proc-guard.sh` (table test 17/17; real-process test PASS on Linux).

## 3. C6 debutant routine and the round-two review (row 1)

> **Correction, 26 Dec 2026 (ISSUE-332): step 4 cannot be done after a refused night.** The adjudication page lists a player only when a pending `unresolved_identity` candidate exists, and the link is refused without one (`T5_no_evidence`). The nightly's `--require-complete-source` refusal rolls that candidate back with everything else. So the player never appears on the page, the link cannot be made, and **every later night refuses too**, for every match in the snapshot, not only the debutant's (matches settled on earlier nights stay). Registering the player beforehand does not help. The refusal log gives counts only; the snapshot on the host names the player. Production's current release behaves this way. Proof and options: [332-DEBUTANT-ROUTINE.md](evidence/cycle-20261226/register/332-DEBUTANT-ROUTINE.md). The recommended way out, one attended review-first run (`--apply` alone, which publishes nothing) before step 4, amends step 5 and **is not approved**. Until the owner decides, treat steps 4 and 5 as not workable.

Each round from Opening Round, owner-run:

1. After 05:15 AEDT, as `arm`: `systemctl show -p Result,ExecMainStatus,ExecMainExitTimestamp afldb-settle-afl-api.service`.
2. Read-only observation: `c7-observe.ts --season 2027 --since <ISO instant of the first night of the round> --json`.
3. If the unit failed, read the reason with the owner's `sudo journalctl -u afldb-settle-afl-api.service --since yesterday --no-pager` (`arm` is not in `adm` or `systemd-journal`).
4. For each unresolved player: a Super Admin creates the player in the Data Editor, then adjudicates the `CD_I` id at `/admin/player-links/afl-api`.
5. Never start a manual settle (there is no Start control by design); the first scheduled 05:00 run after the identity is resolved applies the correction.

Why a miss delays processing (D-316-5, accepted 2026-11-04): the settle runs `--apply --auto-apply --require-complete-source`; an unresolved player identity refuses the single settle transaction, so every match of that night waits and no row is retained. **Processing resumes on a scheduled run after the identity is resolved; this is not guaranteed to take only one night** (it depends on when the registration and adjudication are done). Acceptance of a night: exit 0 and `unresolvedIdentityPlayer` 0.

**Round-two review (the D-316-5 and D-316-9 review, decided 2026-11-04).** After round 2's matches have settled the owner reviews, from the retained batches: how many nights were delayed by an unregistered debutant, how long each delay lasted, how many players needed adjudication, the lead time available, and (D-316-9) how much 2027 coach coverage is missing. The choice then is to keep manual registration or to commission the per-unit-refusal code change. **To confirm read-only in Opening Round and not assume:** whether a debutant's `CD_I` id is visible in the retained snapshot before the match concludes (if it is, registration can happen before the night rather than after a failure). **Standing note:** 36 converged `canonical_apply_failed` warnings were resolved in ISSUE-333 (O2); any warning that remains in a "requires attention" list from 2027 is new and should be read as such.

## 4. C7 criteria and first-concluded-round acceptance (rows 4 and 6)

**Approved by the owner on 2026-11-04: criteria 1 to 7 exactly as written below; criterion 8 as replaced below.** (Earlier text in this record, and the close-out document section 3.2, called them proposed and "not approved"; that is superseded. Original criterion 8, preserved as history: "The ISSUE-274/275 code paths were exercised on `afl_api` rows, and public season pages show the round within the window chosen in D-316-10.") What the observer can measure ([issue316-closeout-and-seasonal-obligations-2026-11-02.md](issue316-closeout-and-seasonal-obligations-2026-11-02.md) section 3.2):

| # | Criterion | Observer |
|---|---|---|
| 1 | Each night of the first round's week the scheduled unit ended `Result=success`, `ExecMainStatus=0` | Only when `--unit-result` and `--unit-exec-status` are supplied (read from systemd by the owner) |
| 2 | Every CONCLUDED match in the round has exactly one canonical `matches` row owned by `afl_api`, count equal to the retained feed's CONCLUDED count | Measured (`--round`, `--expected-concluded`) |
| 3 | Period scores exist for each such match; no period-score refusal | Measured |
| 4 | Player statistics exist for both sides of each match | Measured |
| 5 | The derived-data recompute ran | Measured |
| 6 | `unresolvedIdentityPlayer` and `unresolvedIdentityMatch` are 0; no `settle-afl-api.ts` batch is left not completed | Measured |
| 7 | Zero AFL Tables requests: register `retired`, timer disabled, no new AFL Tables snapshot label, no AFL Tables unit run | Batches measured; the register, timer and snapshot label are host-side and returned as not measured |
| 8 (**replaced 2026-11-04**) | "The ISSUE-274/275 paths are exercised on actual afl_api rows, and public season and match responses show the settled round correctly. Record batch completion time, request timestamps and first observed fresh content. Report observed delay and measurement limits. No fixed latency guarantee or worker-by-worker attribution is required. Unobserved or incorrect public content does not pass." (owner's wording) | **Not measurable by a database read** (the observer supplies the batch completion time only); checked by the public reads in section 5 |

**Acceptance procedure (future; not performed; not authorised now).** After the first round concludes: run the observer with `--round` and `--expected-concluded`, supply the unit result for each night, record the host-side parts of 1 and 7 from systemd and the register, check 8 by the public reads in section 5 (an owner-authorised act at that time), and put all of it in front of the owner. `MEASURED_CRITERIA_MET` is evidence, not acceptance; acceptance is the owner's recorded act, after the first concluded round, against the criteria approved above. Any other verdict is a finding to investigate, not something to retry around. Criterion 8 passes only on observed, correct public content: unobserved or incorrect content does not pass, whatever the delay. No fixed latency and no worker attribution is required, but the observed delay and the measurement limits must be reported.

## 5. ISR and revalidation (row 5, and criterion 8)

- **Observed:** public pages answer `Cache-Control: s-maxage=3600, stale-while-revalidate=31532400` with `x-nextjs-cache` `HIT`/`STALE`/`MISS`; the ISSUE-333 correction was seen on the five public pages under the owner's amended criterion.
- **Unmeasured, and not to be claimed:** time to visibility for a changed row, regeneration timing, per-worker ISR cache behaviour (ISSUE-134: the caches are per worker) and stale-while-revalidate behaviour. The header is an observation, not a bound, so "accept ISR lag" accepts an **unmeasured, unbounded delay**, not "about an hour".
- **How the delay is observed at the first concluded round** (prepared, bounded, read-only; **nothing runs, and no probe or cookie is authorised, until the owner authorises it at that time**): production public pages are beta-gated, so a public read needs an owner-authorised, short-lived admission cookie. Use the bounded pattern of `docs/v2/evidence/issue333-o2-20261104/scripts/visibility-beta-probe-r2.mts` (read-only GETs, at most 10, at least 5 s apart, a 2-minute deadline, no forced revalidation, no secret printed or stored) against the round's season page and one match page, starting at the observer's `completed_at` for the batch that settled the round and repeated at the owner's chosen times. Record, for each read: start time, response `Date`, `x-nextjs-cache`, `age`, and whether the settled round is present and correct (first observed fresh content). Report the observed delay and the measurement limits. This record supports criterion 8 as replaced; it is not a latency bound, and public content that is unobserved or incorrect does not pass.
- **Decision (D-316-10, owner, 2026-11-04): accepted.** Existing ISR behaviour is accepted; `AFLDB_REVALIDATE_SECRET` is **not** added to the nightly units (it would put a secret in an unattended unit and, because revalidation reaches one worker's cache, would still not prove cluster-wide invalidation). **No maximum delay is promised.** Option (a), "accept the lag and record the measured window", is what criterion 8 now operationalises; option (b) is not taken.

## 6. Ownership baseline and rollover (row 7)

- **Why it binds:** two guards refuse by design once 2027 completes: the D-233-3 census (`src/lib/rollover/afl-api-ownership-census.ts`, `tools/db/afl-api-ownership-census.ts`, consumed by `tools/db/rebuild-test.ts`, `tools/db/promotion-check.ts`, `tools/db/rollover-season.ts`) refuses a rebuild, rollover or promotion check for a completed season holding `afl_api`-owned matches, with no override; and `tools/db/rollover-season.ts` refuses a rollover after AFL Tables is retired (`src/lib/rollover/afltables-network-retirement.ts`).
- **Status (owner, 2026-11-04): undecided until the June gate.** Option C is a recommendation only; no implementation is approved.
- **Options (proposals only; none chosen):** **A** replay retained AFL API snapshots as the baseline during rebuild and promotion (rebuild comes to depend on retained snapshots); **B** a one-time sealed-season ownership conversion with an audit trail (changes `source_id` values and loses AFL Tables provenance); **C** an explicit sealed `afl_api` ownership marker the census recognises (no data rewrite, reversible; recommended as smallest to build and rehearse).
- **Acceptance if approved:** the census no longer refuses a completed season whose ownership is the declared `afl_api` baseline; the 2027 rollover runs end to end on an isolated rehearsal; the existing refusals stay in force for undeclared ownership; tests. Out of scope: any production data change and any change to the retirement register.
- **Selection and rollover timing:** the owner chooses by **2027-06-30**, leaving time to build and rehearse; the work is delivered and reviewed before the 2027 rollover (about October 2027). **No baseline is selected and no ownership policy is implemented**; that needs an issue opened on the owner's approval of the proposal. Nothing is built before then.

## 7. Brownlow successor and the count-window gates (row 8)

- **Preserved state (last observed 2026-11-04):** the Brownlow timer is disabled and inactive; `AFLDB_AFL_API_BROWNLOW_ENABLED` is absent from `.env`; there is no Brownlow switch row (admin control Disabled, deployment gate Disabled). **No Brownlow activation is authorised.** The match switch is now enabled and the Brownlow chain's first two steps read it, so once the Brownlow timer is ever enabled only its own two gates stand between it and writing.
- **Successor (D-316-7):** "Brownlow season totals without AFL Tables profile paths" (successor of ISSUE-232). **The future action to open it in June 2027 is approved (owner, 2026-11-04).** Its substantive decision (before **2027-09-01**) and the count window remain separately governed and undecided; scope and acceptance are to be drafted from ISSUE-232 section 7 E when it is opened. Nothing is built before then, and the approval authorises no activation.
- **Count window (C8), the owner's act, in this order only:** open = (a) match switch on, (b) Brownlow admin switch on, (c) only then `AFLDB_AFL_API_BROWNLOW_ENABLED=true` in `.env` and the Brownlow timer enabled by the owner (sudo). Close = (a) remove or clear the environment gate first, (b) then switch the admin control off, then disable the timer. Never enable the timer with the environment gate set and the admin switch off: the chain would write and the unit would fail every 5 minutes.
- The first full-chain firing is the 2027 count, or a rehearsal the owner separately authorises (`blockers.md` R21).

## 8. Not authorised by this record

Any production mutation, provider request outside the enabled timer, manual settle, retry of an apply, Brownlow activation, cleanup of retained batches, deployment, grants, setting or timer change, restart, WSL access, any public probe or beta cookie, or acceptance of any criterion. The 2026-11-04 decisions approve policies and criteria; they authorise none of these actions. Reading the retained batches with the observer is the only routine action, and it is read-only.

## 9. Remaining dated obligations (as of 2026-11-04)

- **Before 2027-03-17 (Opening Round):** nothing further is owed as a decision; the routine in section 3 starts with round 1.
- **First concluded round (March 2027):** the owner's C7 acceptance against criteria 1 to 7 and the replaced criterion 8, with the observed delay and measurement limits reported.
- **After round 2:** the D-316-5 and D-316-9 reviews.
- **June 2027:** open the Brownlow successor (approved action); the C9 ownership-baseline choice (by 2027-06-30; undecided).
- **Before 2027-09-01:** the Brownlow successor's substantive decision; the count window is the owner's act.
- **About October 2027:** C9 delivered and reviewed before the 2027 rollover.

## 10. Dated gate register with owners and closing evidence (2026-11-08, open-issues closure run)

Preparation status on 2026-11-08: nothing further can be prepared before Opening Round.
- Every decision due before 2027-03-17 was taken on 2026-11-04 (section 1, rows 1–5).
- The instruments in section 2 exist and are qualified.
- This run made no live check, probe or production read. That is outside its authorisation.

ISSUE-332 stays **open** until every row below has occurred and its evidence is recorded in the ISSUE-332 ledger entry. "Owner" means the project owner. "Operator" means whoever the owner authorises to run the read-only routine.

| # | Date / trigger | Gate | Who acts | Evidence that closes the row |
|---|---|---|---|---|
| G1 | From 2027-03-17 (Opening Round), every round | C6 debutant routine (section 3): register and adjudicate debutants before the 05:00 run. **Not workable as written after a refused night; owner decision needed first (correction in section 3)** | Operator (registration and adjudication are admin acts under D-316-5) | A per-round note of any whole-night refusal and its resumption. Nothing is due if there are no debutants. |
| G2 | First concluded round, March 2027 | **C7 acceptance** against criteria 1–7 and the replaced criterion 8 (section 4), with the observed ISR delay and measurement limits reported (D-316-10) | **Owner** (acceptance is the owner's act), using the observer read by the operator | `tools/v2/c7-observe.ts` output for the round, plus the owner's written PASS or FAIL in the ledger |
| G3 | After round 2 has settled (follows the fixture) | D-316-5 and D-316-9 reviews: debutant handling, and 2027 coach coverage and back-fill | **Owner** | A review note in the ledger. Commissioning per-unit refusal or a back-fill is a separate approval. |
| G4 | June 2027 | Open the Brownlow successor, "Brownlow season totals without AFL Tables profile paths" (D-316-7 action, approved 2026-11-04) | Owner approves; any session records it | A new issue ID in `issues.md`, cross-referenced here |
| G5 | **By 2027-06-30** | **C9 / D-316-6** ownership-baseline option (Option C is a recommendation only) | **Owner** | The decision recorded in section 1, row 7 |
| G6 | **Before 2027-09-01** | Brownlow successor substantive decision; the C8 count window is the owner's act | **Owner** | Recorded on the successor issue. Activation stays separately unauthorised until then. |
| G7 | About October 2027, before the 2027 rollover | C9 delivered and reviewed; `rollover-season.ts` and the D-233-3 census pass for 2027 | Owner approves; implementation by a later session | The delivery and review record, and the census result |

Until then, the nightly empty batches (row 10) need no action. Section 8 still applies in full.

**Additions G0, G0b, G0c (proposed 2026-11-14; ADOPTED by the owner 2026-11-22, Q1, with D-332-1 amended to option A and D-350-1 = an attended opening between 2027-02-15 and 2027-03-03, date to be confirmed).** Original proposal text, kept as history: The 2026-11-08 statement "nothing further can be prepared" was wrong: the full review found that production has no 2027 `seasons` row (ISSUE-350). These rows take effect only when the owner adopts them after the remediation candidate is published; until then G1–G7 above are the register. Background: `docs/v2/evidence/remediation-20261114/rollover/README.md` sections 8 and 9.

| # | Date / trigger | Gate | Who acts | Evidence that closes the row |
|---|---|---|---|---|
| G0 **(MET 21 Dec 2026, [record](evidence/issue350-opening-20261221/README.md))** | **By 2027-03-10**, before Opening Round | The 2027 season is open in the production database (ISSUE-350, decision D-350-1) | **Owner** approves and runs the I350 ceremony | `node --import tsx tools/v2/season-opening-check.ts --dsn-env AFLDB_BACKUP_DATABASE_URL --expect-database afldb_prod --expect-oid 66668 --expect-sysid 7674454702926115004 --json` exits 0 (`OPEN`), or the accepted I350 outcome. Exit 10 (`NOT_OPEN`) on or after 2027-03-10 blocks G1/G2; exit 11 (`REFUSED`) is a stop. |
| G0b **(MET 21 Dec 2026, [record](evidence/issue350-final-readiness-20261221/README.md))** | Before Opening Round | A failed or missing nightly is delivered to the owner (D-332-1 as amended, option A) | **Owner** | The forced-command pull check runs hourly from the owner host (streamanator) and one deliberate test alarm has arrived (procedure 04 §4); or a written owner record that the per-round manual check (section 3) stands in for it. Superseded wording (2026-11-14): "The notifier template and drop-in installed with a transport configured". |
| G0c **(MET 22 Dec 2026, [record](evidence/issue350-g0c-20261222/README.md))** | The first nightly after G0 | The first nightly after the opening applies with no `season_row_missing` HALT | Operator reads, owner accepts | `c7-observe.ts` for that night, or the pull check's OK plus the unit `Result=success`, recorded in the ledger. |

## 11. 2027 rollover checklist items outside the ISSUE-332 gates (added 2026-11-27)

These items are not ISSUE-332 gates and do not keep it open. They are recorded here so that the 2027 rollover has one checklist.

| # | Trigger | Item | Who acts | Evidence |
|---|---|---|---|---|
| RC-AFLW-1 | Before the first AFLW staging replacement that is meant to include the 2027 AFLW season | Add `"2027"` to `EXPECTED_SEASON_KEYS` in `tools/aflw/load_staging.py`, which currently holds the eleven keys from `2017` to `2026`, including the league ordinal `7`. Make it a reviewed commit, and extend the staging contract in the same change. There is no command-line override. Until the edit lands, the loader refuses an extract that carries an unlisted season. This is by design, not a fault. | Implementation by a session; the owner approves the reviewed commit | The reviewed commit, the staging contract run, and the load record. Owner decision D1 of 2026-11-27 under ISSUE-368, which is resolved. |
