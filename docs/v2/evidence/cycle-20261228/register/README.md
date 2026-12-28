# Open-issue register, cycle 28 Dec 2026 (owner section 15)

27 open issues (331, 350, 388 and 409 are closed, so they are not listed). Production was not contacted; shared DEV was only read. Nothing is proposed for closing. Application code was not changed.
"Stream" means another stream of this cycle owns the issue, and its record holds the state. Earlier detail: [last register](../../cycle-20261227/register/README.md).

| Issue | Sev | State | Remaining step | Who | Due |
|---|---|---|---|---|---|
| **367** Brownlow vote readers | High | No public reader showed unaccepted votes in the runtime look below. The last fix (PR #174) is on `main` and DEV, not in CAND-M | CAND-M sitting rows 3, 4, 11, 14; then a release with #174 | Owner; production | Before the 2027 count, Sept 2027 |
| **357** ISR cache limits | Med | Phase A window ended 20 Dec. Owner-host disk log, read 28 Dec: 531 of 531 hourly samples OK to 07:47Z, no new gap; 14,995 files, 942 MiB, 37.8 GiB free (same as the last reading). Kit passes `sha256sum -c` | One production journal read ([packet](../../cycle-20261223b/open-issues/357-PHASE-A-ASSESSMENT-PACKET.md)), then the Phase B decision | Owner; production | Overdue since 20 Dec; not blocking while the beta gate is on |
| **376** Award fan-out | Med | On `main` and in CAND-M; suites run again (below) | Row 10 check 4 and S9 of the sitting | Owner; production | With the CAND-M release |
| **419** Discrepancy admin path | Med | On `main` and DEV, no decision recorded yet | Two answers (birth-date stage on DEV; restore from that run's backup), then the [first use](../../cycle-20261227/data/419/FIRST-USE-DEV.md); then production. Accept nothing on production before migration 120 is deployed there | Owner | Before the first promotion |
| **428** DEV host reboots | Med | Policy decided, not installed | The attended [packet](../../cycle-20261224b/428/INSTALL-PACKET.md), then one gated reboot night | Owner | Any day, outside 02:30 to 07:30 Melbourne time |
| **429** Cross-round fixture links | Med | Rules on `main` and DEV match the owner's decision | A production release with #142, #145, #149, #151, #156, #157, #174 | Owner; production | Before the first 2027 fixture settle there |
| **432** Withdrawn or replaced fixture | Med | Local branch only (a migration numbered 121); deferred | Merge, renumber if needed, rehearse, release | Owner, then a stream | After the CAND-M release |
| **332, 351, 352, 430, 442** | Med | Stream | Stream | Stream | Stream |
| **362** Auth and log hygiene | Low | Prevention merged; the hooks are not installed in the owner's clone | `npm run hooks:install` and the Git and GitHub e-mail settings (`docs/development/WORKFLOW.md`, Commit identity); then D-362-4, D-362-5, evidence tiers B4 and B5; the R5 disposal (approved 8 Dec 2026), then its record | Owner; production | Hooks and settings: today. R5: not before 7 Jan 2027 |
| **383** Bears best-and-fairest label | Low | In CAND-M. The importer changed on `main` (439, 442); its suites pass (below) | The production step, reload and page check | Owner; production | After the CAND-M release (OD-9) |
| **384** First-kick-goal round link | Low | On `main` and DEV, not in CAND-M; the file is still the one rehearsed (`32af160b`) | A production release that contains `94a16c48`, live before the date, then the reload (OD-9) | Owner; production | 17 Mar 2027 |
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

## Owner actions, most urgent first

| When | Issue | Action |
|---|---|---|
| Overdue since 20 Dec | 357 | Read the production prune journal once, with the packet; then decide Phase B |
| Any day | 362 | `npm run hooks:install`; the Git and GitHub e-mail settings |
| Any day, outside 02:30 to 07:30 Melbourne time | 428 | The attended installation |
| Any day | 419 | The two answers, then the first use on DEV |
| From 7 Jan 2027 | 362 | The R5 log disposal, at the first attended sitting on or after that date. The owner approved it on 8 Dec 2026 (option 1): only the retained pre-fix log directory, no encrypted archive. No further decision is needed. The owner runs the listing and checksum check, then the removal, by the first paragraph of the ISSUE-362 entry in `issues.md`, and records the date |
| Before the first promotion | 436, 426, 419 | Option A, B or C; the production count and export; migration 120 on production before any decision there |
| Before 17 Mar 2027 | 384 | A production release with `94a16c48`, then the reload |
| Before the first 2027 fixture settle on production | 429 | A production release with the seven PRs named above |
| Before the 2027 count, Sept 2027 | 367 | The CAND-M sitting, then a production release with PR #174 |
| With or after the CAND-M release | 376, 383, 408, 425, 432 | As in the table |
| No date | 406, 405 | NVDA and Safari checks; A1 per design |

The dates of the "Stream" issues are in their own records.

## ISSUE-367: does any public page show votes that are not accepted?

**No page did, in two runs.** Review found that run 1 tested nothing on pages that read only the career and season tables, because no recompute followed the planted totals. Run 2 closes that gap.

**Method.** Disposable copies of a seeded database; production build; signed-out reader; beta gate off; a fresh copy of the build and a fresh server for each state; every page regenerated on request.
All 207 home-and-away matches of 2026 got synthetic 3/2/1 votes and were finalised through the application's own writer, without publishing (621 votes); then 369 synthetic season totals were added with plain SQL.
Status, redirect, markup and the page data sent to the browser were compared, after removing values that change on every request (nonce, UUID, timestamps, latency).

### Run 2: with the application's recomputes (`28ed8828`, Classic)

After planting, two recomputes ran, each followed by its own crawl: the one of a settle (`recomputePlayerDerivedStats`, then `recomputeSeasonBrownlowStatus`, for all 669 players of 2026) and the one of an import (`rebuild_derived.py`, whole).

**Proof that they ran and read the season.** Before each recompute, wrong vote numbers were written into the season and career rows of all 669 players; afterwards none was left.
With the votes not accepted, both recomputes gave exactly the values of the database without votes (0 season rows with votes, 79,113 career votes, same digests of both tables).
With the season accepted, the same two recomputes gave 369 season rows with votes and 80,355 career votes: the 1,242 planted votes more.

| 2,002 URLs, compared with no votes | Different | What differs |
|---|---|---|
| Second run without votes | 1 | home page |
| Not accepted, settle recompute | 2 | home page, `/seasons/2025` |
| Not accepted, import recompute | 2 | the same two |
| Not accepted, settle recompute, season in progress | 1 | home page |
| Control: accepted, settle recompute | **1,598** | |
| Control: accepted, settle recompute, season in progress | **1,598** | |

- The home page picks random past matches. On `/seasons/2025`, two players tied on 454 changed places in a list; no value differs.
- **Pages fed by the career and season tables:** acceptance alone, before the recompute, changed 1,468 URLs; the recompute after it changed 813. Of those 813, only the two above differed while the votes were not accepted.
- By page type, changed in the control: `/players` and its lists, sorts and filters 64 of 64; `/records/most-brownlow-votes` 8 of 8; `/brownlow` lists 24 of 24; player profiles 669 of 669; match logs 439 of 440; player comparisons 36 of 49; club comparisons 125 of 126; matches 207 of 207; Grid Solver boards 8 of 8.
  `/advanced-search` only redirects to `/players`; its 12 filter and sort links gave the same redirect in every state, and the target pages were asked.
- **Search questions, asked again.** The application allows 30 searches a minute, so 63 of the 93 questions were refused in every state of run 2, and in run 1 the ones above that limit too. They were asked again, paced, with no refusal:
  control 52 of 93 changed; not accepted, import recompute 0; settle recompute 2 ("fewest" and "least brownlow votes in a career"), where two players named Aaron Black, both on 0 votes, changed places. The other 41 questions did not react to accepted votes, so they prove nothing.
- **API and export routes for a signed-out reader:** autocomplete (34 questions) and the coach opponent record (5) did not change in the control either: they show no votes. The only CSV route and the query builder are for administrators.

Output: [look367b-output.txt](look367b-output.txt). Per-URL digests, lists of differing URLs and the pages themselves are kept outside the repository, with the stream's return.

### Run 1: without a recompute (`b2f7189a`, all four designs)

1,305 URLs per design. It covers pages that read the stored votes directly: matches, match logs, comparisons, `/brownlow/2026`, the season page, Grid Solver finish and medal criteria, sitemap. **For `/players` lists, the most-votes record, profiles' career and season totals, and career or season questions it proves nothing.**

| Compared with no votes | Classic | Stats Desk | Club Archive | Footy Record |
|---|---|---|---|---|
| Match votes, not accepted | 1 different | not run | not run | not run |
| Match votes and season totals, not accepted | 1 different | 1 different | 1 different | 1 different |
| Control: published by the application's writer | 1,003 different | not run | not run | not run |

The one difference is the home page. The first comparison of Classic also counted 18 search pages (19 to 20 different, control 1,010) because of a random form id and a latency value; these are now removed, and the states were compared again.
That second Classic output was not kept, so 1 and 1,003 cannot be checked; for Classic, run 2 replaces them. **Only Classic had a control:** for the other three designs, "no difference" was not shown to be a sensitive test there.
The four designs share the page queries; the design components read only club names from the database themselves.

### Not tested

- Recomputed totals in Stats Desk, Club Archive and Footy Record at runtime.
- Match logs, sorts and comparisons of the other 559 players of 2026, players without 2026 games, most club pairs, coach pages, AFLW detail pages, signed-in pages.
- `/search/qualifying-matches` with a valid plan (by reading, it accepts team totals only). 93 URLs answered 404, such as awards without a 2026 winner.
- The import recompute on a season in progress.
- **By design (D-365-1):** the coverage recompute treats stored season totals as an accepted season. By reading, the application stores totals only when it publishes; the settle jobs never do. A future tool that stores totals first would publish them at the next coverage recompute. That recompute was not run on the planted totals.

[Scripts](scripts/look367b.sh): they expect the private cluster of `docs/testing.md` section 4 and refuse any database but their own copy.

## Tests

Host `streamanator`, Node 22.23.2, revision `23d30c7e`, copies of a base built at `b2f7189a`; `fsync`, `synchronous_commit` and `full_page_writes` off.

| What | Passed / failed / skipped | Exit |
|---|---|---|
| `brownlow-pending-populated` with its switch on (not run last cycle) | 4 / 0 / 0 | 0 |
| `brownlow-pending-projection`, `awards-reload-links`, `admin-awards`, `club-comparison` | 243 / 0 / 0 | 0 |

The first attempt at these suites did not start (exit 127, a wrong path in the wrapper script).
