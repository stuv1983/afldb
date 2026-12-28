# Open-issue register, cycle 28 Dec 2026 (owner section 15)

27 open issues. Production was not contacted; shared DEV was only read. Nothing is proposed for closing. Application code was not changed.
"Stream" means another stream of this cycle owns the issue, and its record holds the state. Earlier detail: [last register](../../cycle-20261227/register/README.md).

| Issue | Sev | State | Remaining step | Who | Due |
|---|---|---|---|---|---|
| **367** Brownlow vote readers | High | No public reader showed unaccepted votes in the runtime look below. The last fix (PR #174) is on `main` and DEV, not in CAND-M | CAND-M sitting rows 3, 4, 11, 14; then a release with #174 | Owner; production | Before the 2027 count, Sept 2027 |
| **357** ISR cache limits | Med | Phase A window ended 20 Dec. Owner-host disk log, read 28 Dec: 531 of 531 hourly samples OK to 07:47Z, no new gap; 14,995 files, 942 MiB, 37.8 GiB free (same as the last reading). Kit passes `sha256sum -c` | One production journal read ([packet](../../cycle-20261223b/open-issues/357-PHASE-A-ASSESSMENT-PACKET.md)), then the Phase B decision | Owner | Overdue since 20 Dec; not blocking while the beta gate is on |
| **376** Award fan-out | Med | On `main` and in CAND-M; suites run again (below) | Row 10 check 4 and S9 of the sitting | Owner; production | With the CAND-M release |
| **419** Discrepancy admin path | Med | On `main` and DEV, no decision recorded yet | Two answers (birth-date stage on DEV; restore from that run's backup), then the [first use](../../cycle-20261227/data/419/FIRST-USE-DEV.md); then production | Owner | Before the first promotion |
| **428** DEV host reboots | Med | Policy decided, not installed | The attended [packet](../../cycle-20261224b/428/INSTALL-PACKET.md), then one gated reboot night | Owner | Any day, outside 02:30 to 07:30 |
| **429** Cross-round fixture links | Med | Rules on `main` and DEV match the owner's decision | A production release with #142, #145, #149, #151, #156, #157, #174 | Owner; production | Before the first 2027 fixture settle there |
| **432** Withdrawn or replaced fixture | Med | Local branch only (a migration numbered 121); deferred | Merge, renumber if needed, rehearse, release | Owner, then a stream | After the CAND-M release |
| **332, 351, 352, 430, 442** | Med | Stream | Stream | Stream | Stream |
| **362** Auth and log hygiene | Low | Prevention merged | D-362-4, D-362-5, evidence tiers B4 and B5; R5 disposal review | Owner | R5: not before 7 Jan 2027 |
| **383** Bears best-and-fairest label | Low | In CAND-M. The importer changed on `main` (439, 442); its suites pass (below) | The production step, reload and page check | Owner; production | After the CAND-M release (OD-9) |
| **384** First-kick-goal round link | Low | On `main` and DEV, not in CAND-M; the file is still the one rehearsed (`32af160b`) | That release, then the reload | Owner; production | 17 Mar 2027 |
| **405** Site-design activation | Low | Classic live, three designs ready | A1 per design; for Club Archive, first settle the computed light-mode contrast | Owner | None |
| **406** Keyboard focus | Low | Code done | NVDA with Firefox; Safari on a device | A person | None |
| **408** Historical corrections | Low | Packets ready, verify revision 2 | Run on production with a fresh backup | Owner; production | After the CAND-M release |
| **414** Rehearsal guard | Low | Qualified for Node 22 only | None until a move off Node 22 | Owner | None |
| **425** Narrow `afldb_app` reads | Low | Local branch only (its own migration 121) | OD-12; then commits remade for `identity:check`, merge | Owner | After the CAND-M release |
| **426** Birth-date rows | Low | Procedure merged; nothing left without a migration | Production count and export | Owner; production | Before the first promotion |
| **431** Void a replaced fixture | Low | Replaced by 432; its branch must never be merged | Closes with 432 | - | With 432 |
| **436** First VACUUM after a rebuild | Low | Steps merged | Option A (recommended), B or C | Owner | Before the first promotion |
| **443, 444, 445, 446** | Low | Stream | Stream | Stream | Stream |

**Why no more was done:** each row above waits on production, an owner decision, a date, a person with a device, or a deferred migration.

## ISSUE-367: does any public page show votes that are not accepted?

**No, in what was looked at.** Method, at `b2f7189a`, on disposable copies of a seeded database, one per site design:

1. Production build, signed-out reader, beta gate off. 1,305 public URLs fetched, always regenerated, with a fresh server per state.
2. All 207 home-and-away matches of 2026 were given synthetic 3/2/1 votes and finalised through the application's own writer, without publishing: 621 votes in the round and match tables.
   Then 369 synthetic season totals were added, still not accepted.
3. The same URLs again, comparing status, redirect, markup and the page data sent to the browser.

| Comparison | Classic | Stats Desk | Club Archive | Footy Record |
|---|---|---|---|---|
| Two runs without votes | 1,304 same, 1 different | not run | not run | not run |
| No votes / match votes, not accepted | 1,304 same, 1 different | not run | not run | not run |
| No votes / match votes and totals, not accepted | 1,304 same, 1 different | 1,304 same, 1 different | 1,304 same, 1 different | 1,304 same, 1 different |
| Control: no votes / published by the application's writer | **1,003 different** | not run | not run | not run |

The one difference is the home page, which picks random past matches; it differs between two runs without votes as well. In Classic, the new text there was scores and dates only.
Values that change on every request (nonce, UUID, timestamps, latency) were removed first.

- **Asked:** home, players (lists, sorts and filters on votes and medals), 110 of the 669 players of 2026 with match logs, all 2026 matches, 18 clubs, club comparisons, player comparisons, Brownlow, seasons, awards,
  records, venues, draft, 36 search questions, autocomplete, Grid Solver boards with every Brownlow criterion, AFLW indexes, sitemaps, `robots.txt`.
- **Not asked:** other players and club pairs, coach pages, signed-in pages, `/search/qualifying-matches` with a valid plan (read in the code: it accepts team totals only). 93 URLs answered 404, such as awards without a 2026 winner.
  2026 is a completed season in this database; a season in progress was not tried. The first pages of the three other designs were not compared with an accepted state.
- **Exports and AFLW:** the only CSV route is for administrators. AFLW detail pages were not asked; AFLW holds no Brownlow votes in these tables.
- **Noted, by design (D-365-1):** the coverage recompute treats stored season totals as an accepted season. By reading, the application stores totals only when it publishes; the settle jobs never do. A future tool that stores totals first would publish them at the next recompute.
- After `b2f7189a` the files changed under `src/` are administration, import and e-mail code; the look was not repeated.

[Scripts](scripts/look367.sh): they expect the private cluster of `docs/testing.md` section 4 and refuse any database but their own copy.

## Tests

Host `streamanator`, Node 22.23.2, revision `23d30c7e`, copies of a base built at `b2f7189a`; `fsync`, `synchronous_commit` and `full_page_writes` off.

| What | Passed / failed / skipped | Exit |
|---|---|---|
| `brownlow-pending-populated` with its switch on (not run last cycle) | 4 / 0 / 0 | 0 |
| `brownlow-pending-projection`, `awards-reload-links`, `admin-awards`, `club-comparison` | 243 / 0 / 0 | 0 |

The first attempt at these suites did not start (exit 127, a wrong path in the wrapper script).
