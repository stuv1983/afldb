# Stream E ledger proposal (coordinator integrates; allocate the ID)

No existing open issue covers the repo E2E suite on a seeded base. Searched `issues.md` and `IssuesIndex.md` for
`tests/e2e`, `E2E suite`, `playwright.config`, `e2e`, `browser`: the hits are AFLDB-ISSUE-088 (Playwright timeout
policy, Resolved 2026-08-27), ISSUE-144 Stage 10 (the suite "on the Linux dev host's matching dataset"), ISSUE-147 and
ISSUE-172 (the specs they touched). None is open and none tracks the data-pinned failures, so a NEW issue is proposed,
opened and resolved in this cycle (owner instruction 23 Dec 2026 (b) section 5 asks for one before resolving).

## issues.md (new entry)

```markdown
## AFLDB-ISSUE-<NEW-E> — Repo E2E suite pinned production identities and counts; no supported lane on a seeded base

- **Status:** Resolved
- **Severity:** Medium
- **Area:** Tests / Tooling (browser E2E)
- **Found:** 2026-12-23 (cycle 23 Dec validation, stream V: 163 / 24 / 3 on the candidate, 162 / 25 / 3 on the base)
- **Resolved:** 2026-12-23 (cycle 23 Dec (b), stream E)
- **Files:** `playwright.config.ts`, `playwright.dev-smoke.config.ts` (new), `playwright.prod-parity.config.ts` (new),
  `tests/e2e/support/{lane,fixtures,global-setup,seed,state,config,target,test}.ts` (new), `tests/e2e/production-parity.spec.ts`
  (new), `tests/e2e/{journeys,seo,responsive-nav,grid-solver}.spec.ts`, `tests/playwright-timeout-policy.test.ts`,
  `package.json` (scripts `test:e2e:dev-smoke`, `e2e:seed`), `docs/testing.md` section 10

### Symptom
On a production build served from a copy of the seeded base, `npx playwright test` failed 24 tests (12 titles x desktop
and mobile) on every revision, so the suite was not a usable gate. Several other tests passed against the wrong player.

### Root cause (per test)
| # | Spec:line (base) | Title | Category | Evidence | Fix |
|---|---|---|---|---|---|
| 1 | grid-solver:3 | Grid Solver Validation | Incorrect environment assumption, then hardcoded player identity | The h1 read "Administrator sign-in". `site_settings` is empty in a rebuilt base, so `grid_solver.audience` defaults to `super_admin`; DEV and production set it to `public`. Once that was seeded, the test picked "Archie Roberts" by suggestion order and got the 2024 Essendon player (id 738, "Sam Weideman 22 eligible") instead of the 1932 one (737) | `npm run e2e:seed` sets the audience on the disposable copy before the build. Global setup refuses to run without it. The suggestion is now chosen by career span (`· 1932–`) |
| 2 | journeys:7 | home → search → player | Hardcoded player identity | Landed on `scott-pendlebury-11797`; the test pinned `-4182` | Fixture resolved by (name, debut season); exact path match |
| 3 | journeys:71 | player search state is shareable via URL | Hardcoded data count | Page showed "120 players"; the pin was 117 (production, Aug-Sep 2026) | Independent oracle over raw appearances (120, equal to `player_career_stats`). Tagged `@seeded-only`. The 117 pin is kept in the parity lane |
| 4 | journeys:78 | the old advanced-search URL still resolves | Hardcoded data count | Same as #3 | Same as #3 |
| 5 | journeys:84 | records → category | Stale selector | Strict mode: "Most Games" matches 3 cards (the Family and Coach records cards were added later) | Select the card whose own heading is exactly "Most Games" |
| 6 | journeys:98 | stale slug redirects to the canonical URL | Hardcoded player identity | On this base `-4182` is Eric Watson | Fixture id |
| 7 | journeys:110 | a mid-century career shows authoritative Brownlow votes | Hardcoded player identity | `bob-skilton-3702` is Derek Shaw here (0 votes). Bob Skilton is id 1986, with 180 votes and 3 medals | Fixture, plus an h1 check |
| 8 | journeys:119 | an unfinished season is visibly provisional | Missing fixture data (stale data assumption) | The test pinned 2026, which is now `complete`. The seeded in-progress season is 2027 (opened, 0 matches) | In-progress season resolved from the database. Tagged `@seeded-only` |
| 9 | journeys:366 | a merged club is discoverable by outcome | Stale selector (stale contract) | `/clubs?succession=merged` ignores the filter because AFLDB-ISSUE-172 removed the clubs filters (approved 15 Sep 2026). University appears only because every club does | Rewritten to the current contract: index card → merger notice naming Brisbane Lions; University's own page shows no merger notice |
| 10 | responsive-nav:181 | a wide table scrolls inside its own region | Incorrect environment assumption | The fixed consent banner (y 290-512 of a 320x568 viewport) intercepts the Goals click. With consent declined the click lands (`logs/widetable-base.log`) | Every lane declines consent up front via storage state |
| 11 | seo:82 | Person and BreadcrumbList data | Hardcoded player identity | Person was "Eric Watson" | Fixture; the Person URL pathname must equal the fixture path |
| 12 | seo:216 | a stale player slug redirects once, permanently | Hardcoded player identity | Location was `eric-watson-4182` | Fixture. Every Location value must equal the canonical path (see the INFO item on duplicate headers) |

False passes fixed: haydn-bunton-1466 (Bill Henderson on a seeded base), scott-pendlebury-4182 (Eric Watson) in the
mobile overflow checks, /grid-solver overflow checks (admin sign-in page). Reconciled during validation: the pending
Brownlow journey is @seeded-only (DEV publishes Max Gawn's 2026 count); the era-explorer client navigation waits up to
15 s (timing on a loaded host).

### Fix
Three lanes (`tests/e2e/support/lane.ts`): **seeded** (the supported suite, `playwright.config.ts`), **DEV smoke**
(read-only, loopback, beta claim minted in-process, consent declined; excludes `@parity`, `@seeded-only`, `@writes`)
and **production parity** (refuses to load without `AFLDB_E2E_PRODUCTION_PARITY=read-only` and an https production
origin; not run). Entities are named by natural keys (`fixtures.ts`) and resolved once per run by global setup: from
the database under test through a read-only session in the seeded lane, from the autocomplete API otherwise. Counts use
an independent oracle over raw appearances. The pinned production values (4182, 3702, 1466, 16887, 117) moved to
`production-parity.spec.ts` (`@parity`). The E2E seed (`npm run e2e:seed`) sets `grid_solver.audience` to `public` on
the disposable copy, as DEV and production serve it; global setup refuses to run without it. Two stale contracts
updated: the records card locator (cards added later) and the merged-club journey (AFLDB-ISSUE-172 removed the clubs
filter). The Grid Solver test picks the 1932 Archie Roberts by career span (two players share the name).
Lane safety (review RE): the E2E seed and the seeded lane require the isolated-target proof on both halves (the
`tests/integration/guard.ts` standard) and refuse a `*base_test` database; the seeded lane refuses a server that
resolves the fixture players differently (another database), a zero oracle count and a non-canonical slug. Every spec
imports `test`/`expect` from `tests/e2e/support/test.ts`, whose auto fixture, in the DEV smoke and parity lanes, aborts
the client health beacon, any non-GET/HEAD request and any `/search?q=` answer and fails the test that attempted one
(unit-tested rule, plus a negative control against stream E's own server).

### Validation
streamanator, Linux, Node v22.23.2, Playwright 1.62.1:
- Baseline (79c755ae build, seeded base copy): 163 passed / 24 failed / 3 skipped, exit 1.
- Round 2 (after review RE): seeded lane at tests 4c0377fd (build fe508ff4, app code unchanged): **189 / 0 / 3,
  exit 0**; DEV smoke with the read-only guard: **175 / 0 / 3, exit 0**; DB-free at 63103f02: **14,805 / 0 / 22, exit
  0**. Guard negative control against stream E's own server: beacon, `/search?q=` and `request.post` blocked and
  failed, `app_health_events` and `nl_search_log` unchanged. Seed refused on the seeded base, outside isolated-pg and
  with a redirected DSN. A load-induced Grid Solver failure (the app's 5 s per-cell statement timeout on a cold server,
  plus a test that read the previous board) was diagnosed from the server log and the test now waits for the solved
  board. DEV writes: the coordinator verified 0 `app_health_events` rows on `afldb_dev` since 06:00Z on 23 Dec.
- Round 1: seeded lane, branch build fe508ff4 with tests 04b0acec: **187 / 0 / 3, exit 0** (3 by-design skips: two mobile-only
  checks on desktop, one pointer-free keyboard check on mobile).
- DEV smoke, read-only (DEV loopback 3100, beta claim in-process, consent declined, no writes, no admin): **175 / 0 / 3,
  exit 0** (tests 04b0acec).
- Mutations, each detected then reverted: M1 finals filter `(c.finals + 1)` -> count tests fail (146 vs oracle 120);
  M2 `permanentRedirect` -> `redirect` -> stale-slug test fails (307 vs 308); M3 one player's derived `finals` 16 -> 15
  on an own copy -> count tests fail (119 vs 120), proving the oracle is independent of the page query.
- Negative controls: global setup refuses a missing seed, a missing test DSN and a non-loopback URL; the parity config
  refuses without `AFLDB_E2E_PRODUCTION_PARITY=read-only` plus an https public origin (unit tests).
- DB-free on fe508ff4: 14,802 passed / 0 failed / 22 skipped, exit 0 (base 14,795 + 7 lane tests); typecheck 0; lint
  gate 338/43 unchanged.
- Evidence: `docs/v2/evidence/cycle-20261223b/e2e/`.

### Follow-up
- Production parity lane: run only with explicit owner authorisation (read-only). The 117 pin dates from Aug-Sep 2026
  and may have moved with the 2026 finals; a mismatch is a finding to adjudicate, never an automatic re-pin.
- An opened season with no matches (2027 on the seeded base) renders "current only as at —." in the in-progress
  notice (`src/app/seasons/[year]/page.tsx`). Product wording; route to ISSUE-350 or the site-design work.
- Next 16 sends a page-level `permanentRedirect` 308 with two identical `Location` headers when the page is not yet
  cached (one on a cache hit). Framework behaviour; the E2E test checks every value.
- The consent banner covers about 40% of a 320x568 viewport until answered (WCAG 2.2 SC 2.4.11 territory; relevant
  to stream A / ISSUE-406). The seeded lane keeps one first-visit case (banner shown, page fits, Decline uncovers the
  table).
- `src/db/queries/clubs.ts` keeps a `succession` filter the public clubs page no longer uses since ISSUE-172 (dead
  code on the public path).
```

## IssuesIndex.md
Nothing to add to the open list (opened and resolved in the cycle). Cycle summary line, if the coordinator keeps one:
"ISSUE-<NEW-E> RESOLVED: repo E2E suite lanes (seeded / DEV smoke / production parity), 24 data-pinned failures
reconciled, seeded 189/0/3, DEV smoke 175/0/3."

## CHANGELOG.md (Unreleased)
- **Tests:** the repo E2E suite runs in three lanes. `npm run test:e2e` (seeded: a loopback build on a disposable copy
  of the seeded base, E2E seed applied with `npm run e2e:seed`, identities and counts resolved from that database),
  `npm run test:e2e:dev-smoke` (read-only DEV smoke) and `playwright.prod-parity.config.ts` (production parity, refuses
  without an explicit flag and an https production origin). The 24 data-pinned failures on a seeded base are fixed;
  pinned production values moved to the parity lane (AFLDB-ISSUE-<NEW-E>).
