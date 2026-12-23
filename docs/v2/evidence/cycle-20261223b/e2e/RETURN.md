# Stream E return: repo E2E suite (24 failures) and reproducible browser-testing workflow

Status: **COMPLETE** (23 Dec 2026 20:20 AEDT). Branch `claude/c23b-e2e` pushed. Head and evidence commit: see section 3.
Seeded lane on the branch build: **187 passed / 0 failed / 3 skipped (by design), exit 0.** DEV smoke (read-only):
**175 / 0 / 3, exit 0.** DB-free: **14,802 / 0 / 22, exit 0.** Three deliberate mutations were each detected and reverted.
Production was not contacted. The parity lane was not run.

## 1. Findings

**Baseline.** On a production build of `79c755ae` served from a disposable copy of the seeded base, the run gave
**163 passed / 24 failed / 3 skipped, exit 1.** These are the same 24 titles as stream V's run: 12 tests, each failing
on desktop and mobile. None is an application defect. Every one is a test that pinned production data or a stale
contract.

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

**False passes** (tests whose pinned id pointed at someone else and still passed; now fixed through the fixtures):
- `haydn-bunton-1466` is Bill Henderson (1909-1911) on this base, in "unrecorded statistics render as an em dash".
- `scott-pendlebury-4182` is Eric Watson (1 game), in the two mobile overflow checks.
- `/grid-solver` in the 320/375 overflow checks rendered the admin sign-in page.

**Found while validating on the branch, and reconciled:**
- **DEV smoke dev1 (tests `4b8f264a`): 175 / 2 / 3.** "a pending Brownlow reads by season state" failed on both
  projects. DEV publishes Max Gawn's 2026 Brownlow count: his row reads 28 votes (`logs/devprobe-gawn.log`, a
  read-only probe), so the pending state does not exist there. Category: hardcoded data (environment). The test is now
  `@seeded-only`, and every assertion is unchanged. DEV smoke dev2 (tests `04b0acec`) gave 175 / 0 / 3.
- **Mutation run, the era explorer (desktop) failed `toHaveURL(/era=1990/)` at the 5 s default.** The click is a client
  navigation whose URL updates only after the server payload arrives (every rivalry section is re-queried). The host was
  under 3-slot contention, and the test is unrelated to the mutations. Category: timing/navigation. The navigation now
  waits up to 15 s (`ERA_NAVIGATION_MS`); the assertions are unchanged. Stream V also saw this test flake on 23 Dec.

**INFO for the coordinator (none is a stream E defect):**
- Next 16 sends a page-level `permanentRedirect` 308 with two identical `Location` headers on an ISR miss, and one on a
  hit (verified with curl). This is framework behaviour and browsers accept identical duplicates. The test now checks
  every value.
- An opened season with no matches (2027 on the seeded base) reads "current only as at —." in the in-progress notice.
  This is product wording, possibly ISSUE-350 or stream territory.
- The consent banner covers about 40% of a 320x568 viewport until it is answered (stream A or ISSUE-406 territory, if
  it matters).
- The shared heavy semaphore was heavily contended. A first branch build (`4b8f264a`) failed `next build` type-checking
  on my own unit test, because Next's `ProcessEnv` requires `NODE_ENV`; this is fixed in `fe508ff4`. My chain script
  then ran E2E against no server, giving 0 / 187 / 3. That run is VOID, its files were renamed `*-VOID-no-server` and
  are not committed, and `ui.sh` now fails on a failed build or start.

## 2. Changes (files, all in `D:\dev\afldb-c23b-e2e`)

**New:**
- `playwright.dev-smoke.config.ts`
- `playwright.prod-parity.config.ts`
- `tests/e2e/support/lane.ts`
- `tests/e2e/support/fixtures.ts`
- `tests/e2e/support/global-setup.ts`
- `tests/e2e/support/seed.ts`
- `tests/e2e/support/state.ts`
- `tests/e2e/support/config.ts`
- `tests/e2e/production-parity.spec.ts`
- `docs/v2/evidence/cycle-20261223b/e2e/**` (evidence)

**Modified:**
- `playwright.config.ts`: now the seeded lane through `e2eConfig`, with the same timeouts.
- `tests/e2e/journeys.spec.ts`
- `tests/e2e/seo.spec.ts`
- `tests/e2e/responsive-nav.spec.ts`
- `tests/e2e/grid-solver.spec.ts`
- `tests/playwright-timeout-policy.test.ts`: 7 new lane tests.
- `package.json`: two scripts only, `test:e2e:dev-smoke` and `e2e:seed`. No dependency change.
- `docs/testing.md`: new section 10, "Browser E2E lanes".

**Integration notes for the coordinator:**
- Stream A (consent banner, dependencies): `package.json` scripts only.
- Stream F (site designs): if F touches `tests/e2e/*` or `playwright.config.ts`, the config is now
  `e2eConfig(seededLane(process.env))`. New specs should resolve identities through `player()`, `matchId()` and
  `count()`, never pin ids.
- The `grid_solver.audience` seed is required. Any other stream running this suite on a rebuilt base must run
  `npm run e2e:seed` on its copy before the build.

**Not committed (outside the repo):**
- `D:\tmp\cycle-20261223b\returns\E\scripts\*`, which is also copied to the evidence `scripts/` directory.
- The mutation clone `app3` (deleted).

## 3. Commits and branch

Branch `claude/c23b-e2e` (base `79c755ae`), pushed to origin. No PR (no `gh`), no merge.

| SHA | Subject |
|---|---|
| `e133f327bce0cd5c46a0bc3f3e3436b65ff3e6eb` | seeded, DEV smoke and production parity lanes with natural-key fixtures |
| `c1ccc334c282b81524f82bea21d6978f16da6955` | exact stale-slug Location check; testing.md section 10 |
| `4b8f264a5fa30cfeda1b74c493f0cfb908fa981b` | Grid Solver picks the 1932 Archie Roberts by career span |
| `fe508ff4be5056f51cd8d430c02f6c6268d8b71e` | lane functions take a plain env record (`next build` type-checks tests) |
| `d9cb08eb2bd324a47f20876f2971766ec905a54c` | the pending-Brownlow journey is `@seeded-only` |
| `04b0acec9d1b5e72747cd6493ff0632de351d364` | bound the era-explorer client navigation at 15 s |
| EVIDENCE_SHA | evidence + testing.md expected totals (docs only) |

## 4. Tests

Host: streamanator, Linux, Node v22.23.2, Playwright 1.62.1 (chromium-1234). Cluster 127.0.0.1:55840.

| Run | Command (summary) | Revision | Passed | Failed | Skipped | Exit |
|---|---|---|---|---|---|---|
| Baseline | `npx playwright test` against a 79c755ae standalone build on 3730, copy `afldb_v2_e23bapp_test` (unseeded) | 79c755ae | 163 | 24 | 3 | 1 |
| it1 (iteration) | branch tests against the 79c755ae build, seeded copy | tests c1ccc334 | 185 | 2 | 3 | 1 (Grid Solver #1, fixed) |
| **br1 (formal)** | `IR run afldb_v2_e23bapp2_test -- … AFLDB_E2E_BASE_URL=http://127.0.0.1:3731 npx playwright test` | build fe508ff4 (BUILD_ID `2eguhBjCRUTlITvN7Cc-i`), tests 04b0acec | **187** | **0** | **3** | **0** |
| dev1 (DEV smoke) | `AFLDB_E2E_BASE_URL=http://127.0.0.1:3100 AFLDB_E2E_BETA_ENV_FILE=/home/arm/projects/afldb/.env npx playwright test --config playwright.dev-smoke.config.ts --workers=2` | tests 4b8f264a | 175 | 2 | 3 | 1 (pending Brownlow, reconciled) |
| **dev2 (DEV smoke)** | same | tests 04b0acec | **175** | **0** | **3** | **0** |
| M1+M2 (mutations) | full seeded suite on the `app3` clone build at fe508ff4 + 2 mutations, port 3732 | fe508ff4+diff | 180 | 7 | 3 | 1 (expected) |
| M3 (data mutation) | `-g "player search state\|old advanced-search URL"` on copy `afldb_v2_e23bmut_test`, port 3733 | build fe508ff4 | 0 | 4 | 0 | 1 (expected) |
| Negative controls | seed missing / no `AFLDB_TEST_DATABASE_URL` / non-loopback URL / parity without flag | fe508ff4 | refused, all 4 | | | 1 each |
| **DB-free** | `scripts/nodb.sh`: preflight, focused, typecheck, lint:gate, `vitest` full (ROOT413) | fe508ff4 | **14,802** (13/13 focused) | **0** | **22** | **0** (all steps) |

**The three skips** are by design. Two mobile-only checks skip on desktop: "statistical tables stay usable on mobile"
and "the comparison stays inside the viewport on mobile". One pointer-free keyboard check skips on mobile: "the
comparison controls are labelled and keyboard-operable". The same three skips appear at the base revision.

**DB-free:** 14,802 = the expected 14,795 at base + my 7 new lane tests. The lint gate held at 338 errors in 43 files,
unchanged (the ratchet). `d9cb08eb` and `04b0acec` touch only `tests/e2e/journeys.spec.ts`, which vitest does not run.
`tsc --noEmit` and eslint were re-run on it on Windows: rc 0 and clean.

**Mutations, each detected and then reverted:**
- **M1:** `PLAYER_FILTER_COLUMNS.finals` and the sort changed to `(c.finals + 1)` (`src/db/queries/players.ts`). The
  page showed 146 players against the oracle's 120, and the two count tests failed on both projects. One of the M1
  failures was the era-explorer timing failure above; it is unrelated, and the 15 s bound fixes it.
- **M2:** `permanentRedirect` changed to `redirect` (`src/app/players/[slug]/page.tsx`). "a stale player slug
  redirects once, permanently" failed on both projects (307, not 308).
- **M3:** one player's `player_career_stats.finals` was changed from 16 to 15 on an own copy only, with raw
  appearances untouched. The page showed 119 against the oracle's 120, and the 4 count tests failed. This proves the
  oracle is independent of the page's query.
- **Revert:** `app3` was a separate clone, its mutations were never committed (`logs/mutations.diff`), and the clone
  was deleted. `afldb_v2_e23bmut_test` was dropped.

**Parity config checks:** checked on Windows without running the suite and without network access. `--list` with a
dummy flag and `https://afldb.example.org` lists 194 tests in 5 files at the head (196 before `d9cb08eb`). The flag value `1` is refused, and the unit
tests cover the remaining refusals.

**DEV writes:** none by design. The DEV smoke lane excludes `@writes`, so there are no `/search` answers (which log to
`nl_search_log`) and no admin sign-in. Autocomplete does not log. I did not query DEV tables for this.

## 5. Blockers and owner decisions

None blocking.
- **Production parity:** run it only on explicit owner authorisation (read-only). The 117 pin dates from Aug-Sep 2026
  and may have moved with the 2026 finals. A mismatch is a finding to adjudicate, never an automatic re-pin.
- **No owner decision is recorded as made.**

## 6. Evidence locations

- **Repo** (committed, `git add -f`): `docs/v2/evidence/cycle-20261223b/e2e/`.
  - Run records: `ui-*.txt`, `dev-smoke.txt`, `mutate.txt`, `mutdb.txt`, `nodb.txt`, `dbchain.txt`, `setup.txt`.
  - `logs/`: per-step logs, `e2e-*.log`, `mutations.diff`, `devprobe-gawn.log`, `neg-*.log`, `widetable-base.log`,
    `unit-root.log`.
  - `reports/`: `*.summary.txt` for every run, plus JSON for base, br1 and dev2.
  - `scripts/`: the exact scripts used.
  - Copies of this RETURN and the ledger proposal.
- **Host:** `/mnt/ssd/afldb-cycle-20261223b/E/evidence/` (full set, including the large JSON, the unit report and the
  VOID run).
- **Return directory:** `D:\tmp\cycle-20261223b\returns\E\` (`RETURN.md`, `LEDGER-PROPOSAL.md`, `scripts/`,
  `evidence-e2e.tgz`).

## 7. Resources created and their state

| Resource | State |
|---|---|
| `/mnt/ssd/afldb-cycle-20261223b/E/` (src, app, app2, pg, bridge, capture-root, pw-browsers, evidence, scripts, `*.out`, `evidence-e2e.tgz`, `session.secret` 0600; 13 GiB) | retained, idle; deletable by the coordinator (all stream E) |
| Isolated cluster `E/pg` on 127.0.0.1:55840: `afldb_v2_rb_e23b_test`, `afldb_v2_e23bbase_test` (seeded base), `afldb_v2_e23bapp_test`, `afldb_v2_e23bapp2_test` | **STOPPED** (data retained) |
| `afldb_v2_e23bmut_test` | dropped |
| `E/app3` (mutation clone) | deleted |
| App servers 3730, 3731, 3732, 3733 | **STOPPED** (0 listeners) |
| `app2/.playwright/e2e-state/dev-smoke.json` (beta claim) | removed after each DEV run; `seeded.json` (consent cookie only) remains in the git-ignored dir |
| `D:\dev\afldb-c23b-e2e\node_modules` (npm ci) | present |
| `D:\tmp\cycle-20261223b\returns\E\` | files |

No stray files from the Read hook were observed. Nothing outside stream E's paths was created or deleted.

## 8. LEDGER-PROPOSAL.md

`D:\tmp\cycle-20261223b\returns\E\LEDGER-PROPOSAL.md` proposes a NEW issue, opened and resolved this cycle, Medium.
Existing issues were searched first and none is open.
