# Open-issue register review, cycle 24 Dec 2026 (b) (owner section 11)

Base `main` `5ef8bff7`; 19 open issues. State as at the start of the cycle for the issues other streams own ("stream" column):
their own records supersede this row. Production was not contacted; shared DEV was not written. "Independent work" is what could
be done without the owner, production or a date.

| Issue | Sev | Remaining acceptance requirement | Implementation status | Evidence | Independent work this cycle | Production dependency | Owner decision | Date restriction |
|---|---|---|---|---|---|---|---|---|
| **367** Brownlow year page publishes unaccepted votes | High | Acceptance rows 3, 4, 11 and 14 at the release sitting | Fixed; in CAND-M | [card](../../cycle-20261224/open-issues/367-376-POST-RELEASE-VERIFICATION.md); DEV 17/17 | None. Nothing left to build | Yes: the CAND-M release | Release go (351) | The sitting |
| **332** 2027 AFL API season operations | Med | G1-G7 seasonal reviews | G0, G0b, G0c met | [operating record](../../../afl-api-2027-season-operations-successor-2026-11-02.md) | **Corrected** the record's first-match time (below) | Yes | None due now; C9 by 30 Jun 2027 | **From 17 Mar 2027** |
| **351** Release readiness | Med | Endpoint, dated C8, reviews, sitting | CAND-M frozen | stream | Stream 351 | Yes | OD-1/D-R2 and the readiness list | ISSUE-410: 11:00 AEDT 1 Jan 2027 |
| **352** Backup, restore proof, off-host copy | Med | D-HO-7 at R7; kit adopted on the endpoint | Scheduled copy and weekly restore proof running | stream | Stream 351 | Yes | Adopt the kit; second relay credential | R7 on or after 7 Jan 2027 |
| **357** ISR cache limits | Med | Phase A assessed; then a cache bound (Phase B prune) before the beta gate may come off | Phase A (dry run) on production since 6 Dec; the 14-day window ended 20 Dec | Owner-host disk log to 24 Dec 06:47Z: 434 status samples, all `rc=0 ... OK`; 14,428 files, 915 MiB, 37.8 GiB free, unchanged since 23 Dec. The only other lines are the two deliberate install tests of 6 Dec | Host half re-read (this row) | Yes | Run the [assessment packet](../../cycle-20261223b/open-issues/357-PHASE-A-ASSESSMENT-PACKET.md) (journal read); then Phase B; then the gate | None: can run now |
| **376** Award fan-out omits cached profiles | Med | Row 10, P5 check 4 and S9 at the sitting | Fixed; in CAND-M | the 367 card; DEV 156/156 | None | Yes | Release go (351) | The sitting |
| **419** Discrepancy admin path | Med | First DEV acceptance of each kind; production obligations | On `main` and DEV (ledger 120) | stream | Stream data | Later | O-419-DEV-1, O-419-DEV-2, rollback precondition | None |
| **428** Unattended DEV reboots | Med | Host change installed and one pending-reboot night observed | Prepared, not installed | stream | Stream 428 | No | OD-H1 | None |
| **429** Cross-round fixture binding | Med | Correct binding, no duplicate | Open at base | stream | Stream 429 | Yes, later | As the stream returns | Before the first 2027 fixture settle on production |
| **362** Auth and log hygiene | Low | Remediation decisions carried out | Prevention merged | stream | Stream 362 | Partly | D-362-1 to D-362-5 | None |
| **383** Bears best-and-fairest label | Low | Data step on production, then page and Grid Solver check | Code in CAND-M; step rehearsed on the 23 Dec production dump | [rehearsal](../../cycle-20261223b/open-issues/RELEASE-DATA-REHEARSAL-CANDM.md) | None | Yes | OD-9 (step and window) | After the release |
| **384** First-kick-goal round link | Low | Fix live on production, then the reload | `bcc49760` on `main` and DEV, not in CAND-M | below | **Option A recorded; date and one-file delta re-verified** | Yes | **Made: Option A.** Still open: approval of that release and of the reload (OD-9) | **Live before Round 1, Wed 17 Mar 2027** |
| **405** Site-design activation | Low | A1-A8 under separate authorisation | READY code live on DEV, Classic the only LIVE design | [operator card](../../cycle-20261224/open-issues/405-A1-DEV-OPERATOR-CARD.md) | None: preparation only (owner, section 11), and the preparation is complete | Later | Whether and when to authorise A1 | None |
| **406** Keyboard focus and accessibility | Low | Owner residuals | [this cycle](../406/README.md) | [this cycle](../406/README.md) | **Done** | Carried by a later release | The residual table there | None |
| **408** ISSUE-404 production corrections | Low | Packets 00, 01, 02 on production | Rehearsed on a stand-in copy | stream | Stream 362 (digest output, D-362-3) | Yes | Approval and window | After the release |
| **409** DEV coach assignments | Low | DEV holds the 436 assignments, or the difference is accepted | Rehearsed on a private copy | stream | Stream data | No | (a), (b) or (c) | None |
| **414** Rehearsal guard is Node 22 only | Low | Requalify before any move off Node 22 | Guard hardened; Node 22 the only qualified major | issue entry | None: stays on Node 22 (owner, section 11) | No | None now | None |
| **425** Narrow `afldb_app` reads from migration 119 | Low | (a) DEV gate login and (c) migration 121 | (b) merged; (a) and (c) on the unmerged `claude/c24-425` (`f8290d19`) | `git merge-tree` of that branch onto `5ef8bff7` is still clean | Re-verified mergeable; must not merge before the release (B21) | Yes | OD-12; later the DEV approval | After the release |
| **426** Birth-date rows cannot survive a rebuild | Low | The type's future decided | Read-only adjudication merged | stream | Stream data | A read-only count | O-426-2, O-426-3 | Count before the first promotion |

## ISSUE-384: owner decision and check

Owner instruction 24 Dec 2026 (b), section 11: "For ISSUE-384, retain Option A: release the correction before Round 1 on 17 March
2027." That chooses the option. It does not approve a release, a sitting or the production reload.

- **Date confirmed.** The committed AFL API 2027 season feed (`tests/fixtures/afl_api/seasons/01-season-matches-2027.raw.json`,
  218 matches, captured by 1 Nov 2026) starts with Round 1, Sydney v Geelong, `2027-03-17T08:30Z` = **Wednesday 17 March 2027,
  19:30 AEDT**. The feed has no Opening Round for 2027. Fixture times can still change; nothing newer was fetched.
- **Delta still one source file.** `src/lib/ingest/resolve-names.ts` in CAND-M equals `94a16c48^` (blob `051c68bb`); `94a16c48`
  brings it to `32af160b`, the blob on `main`. `git merge-tree` onto `3439bb3f` is clean, and both new imports are
  byte-identical in CAND-M and `main`. CAND-M itself is untouched: this needs a release after it.

## ISSUE-332: record corrected

The operating record called `2027-03-17T00:00Z` (11:00 AEDT) the first match. The feed's first match is `08:30Z` (19:30 AEDT);
`00:00Z` is the start of that UTC day, which the C4b and C5 refusals use. The deadline is therefore earlier than the match and
stays safe. No obligation moves.

## Kept as owner decisions

- Review RF L-1 (ISSUE-411, cycle c24): a time-only change to a fixture. Unfiled; the owner decides whether it is wanted.
- D-411-1 (zone source) and D-411-7, D-411-10, D-411-11 (refresh cadence).
- ISSUE-384 review RF B-1: a short 2027 Round 1 (one game postponed) would leave that season's first-kick-goal links empty with
  no signal to the admin. Fail-closed; recorded in the issue as an owner follow-up.
