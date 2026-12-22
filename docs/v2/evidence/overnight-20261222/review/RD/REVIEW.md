# RD: independent review of `claude/on-411` (AFLDB-ISSUE-411, public AFL fixtures)

- **Subject:** branch `claude/on-411`, head `5f682e2be5fe9b5cd4e6b3489e6467d54d1d54fd`, worktree `D:\dev\afldb-on-411`,
  diff against merge-base `4c39faa9` (6 commits, 299 files, 51 non-screenshot files).
- **Merge with origin/main `921feecd`:** clean. `git merge-tree --write-tree HEAD origin/main` wrote tree `5f32b622` with
  no conflict, and the two sides touch no file in common (main changed admin settings, rebuild tooling, tests and the
  ledger; none of the 411 files).
- **Method:** read-only. Source read at head; Next 16 `revalidatePath` doc read from
  `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md`; six screenshots viewed
  (Classic 360 dark, Classic 1440 light, Stats Desk 1440 dark, Club Archive 360 light, Footy Record 360 dark, Classic
  club panel 1440 light). No test, build, DEV or production contact by me. The author's test counts are not re-run.

## Verdict: MERGE-WITH-FIXES

| Grade | Count |
|---|---|
| CRIT | 0 |
| HIGH | 0 |
| MED | 3 |
| LOW | 5 |
| INFO | 6 |

Nothing blocks the merge on security or crash grounds. The three MED findings should be settled before this reaches
production: M-1 needs a small code change, M-2 and M-3 need a declaration, a doc correction and one owner answer.

---

## MED

### M-1 The public page prints `fixtures.status_reason` verbatim, and the provider writer's reason is an internal provenance string

- **Where:** `src/lib/fixtures/public.ts:327` (`statusDetail: state === 'cancelled' ? row.statusReason…`),
  rendered at `src/components/fixtures/FixtureParts.tsx:60`; the value is written by
  `src/lib/acquisition/afl-api-fixture-writer.ts:143-144`.
- **Failure scenario:** the first provider CANCELLED or ABANDONED transition is settled. The writer stores
  `AFL API status CANCELLED (provider match CD_M2027014xxxx)` or `abandoned: AFL API status ABANDONED (provider match …)`.
  The public status cell in all four designs then reads
  "Cancelled (AFL API status CANCELLED (provider match CD_M2027014xxxx))". That publishes the provider name and a
  provider record id, in wording written for an audit trail. An admin-typed reason (`cancelFixtureAction`) is also
  free text that was entered before any public reader existed.
- **Why the evidence does not show it:** the synthetic seed uses a clean reason
  (`docs/v2/evidence/overnight-20261222/411/scripts/seed.mjs`, "Venue unavailable (synthetic test row)"), and the unit
  test uses a clean reason too. The provider string is never rendered in any test or screenshot. The issue record says
  no such transition has been observed yet, so this is latent, not live.
- **Fix:** in `toFixtureView`, do not print a reason that the provider writer generated. Either
  (a) print the reason only for rows that are not provider-managed (select `source_id`/`sources.key` in
  `PUBLIC_FIXTURE_COLUMNS` and gate on it), and print "Cancelled" or "Abandoned" alone for provider rows; or
  (b) drop any reason matching `/AFL API status|provider match/` and map a leading `abandoned:` to the word
  "Abandoned". Add a unit case with the real writer strings. Ask the owner whether admin-typed reasons are public text.

### M-2 The fixture settle now calls `revalidateSeason()` automatically, against owner decision D-232-3, and this is not declared

- **Where:** `tools/current-season/settle-afl-api-fixture-schedule.ts:183-203` and `:258`.
- **Context:** D-232-3 (operator, 2026-09-26, `issues/closed/AFLDB-ISSUE-232.md:47`) is "KEEP. No automatic
  `revalidateSeason()`" for the AFL API settle. It is restated in `docs/deployment.md:1589-1590` ("The nightly AFL API
  settle still posts nothing (D-232-3)") and `:1697` ("Automatic `revalidateSeason()` is not wired (D-232-3)"), in
  `CHANGELOG.md:716`, and pinned by `tests/afl-api-ingestion-safety.test.ts:2142` and
  `tests/settle-season-revalidation.test.ts:1474`.
- **What still holds:** no systemd unit runs `settle-afl-api-fixture-schedule.ts` (it is `npm run
  settle:afl-api-fixture-schedule`, attended only), so the letter of "the nightly invalidates nothing" is intact and
  both contract tests still pass.
- **Failure scenarios:**
  1. An owner decision about AFL API settles is reversed for one AFL API settle CLI without being named.
     `DECISIONS.md` D-411-7 describes the new post but never mentions D-232-3.
  2. If this CLI is later scheduled under an AFL API unit, both units strip `AFLDB_REVALIDATE_SECRET`
     (`deploy/afldb-settle-afl-api.service:57`, `…-brownlow.service:62`) while `AFLDB_REVALIDATE_URL` stays. On a host
     that has both variables, `readRevalidateConfig` then throws on the half-configuration, and every applied run logs
     "ISR INVALIDATION FAILED for season …" and revalidates nothing.
  3. `docs/deployment.md:1575` still says the secret authorises "a season's two pages". After this change it also
     expires the fixture page and every club page. The author's brief point "matches the deploy docs" is not met: no
     doc was changed on the branch.
- **Fix:** add a D-411 decision that names D-232-3 and asks the owner to confirm the exception for the attended fixture
  settle (or remove lines 183-203 and 258 and rely on the 1 h ISR window plus `tools/maintenance/revalidate-season.ts`).
  Update `docs/deployment.md` §"What the secret authorises" (three season paths plus the `/clubs/[slug]` pattern;
  fixture settle and `/admin/fixtures/revalidate` as callers) and line 1697. Add the Caddy reload step to the deploy
  doc, since both Caddyfiles changed.

### M-3 "A results settle expires every club page" is true only for the AFL Tables settle; the club panel can list a played match as upcoming for a day

- **Where:** `src/app/clubs/[slug]/page.tsx:63` (`revalidate = 86400`), `:128` and `:155-158` (panel computed at render
  time); claim in `DECISIONS.md` D-411-2 and RETURN §1.
- **Facts:** the only results settle that posts the season fan-out is `tools/current-season/settle-afltables.ts:309-311`.
  The AFL API results settle posts nothing (D-232-3). `CHANGELOG.md:717` records that production has neither
  `AFLDB_REVALIDATE_URL` nor `AFLDB_REVALIDATE_SECRET`; I could not re-check that (no production contact).
- **Failure scenario:** on a host where the fan-out is not configured, or where results arrive through the AFL API
  settle, a club page rendered on Thursday morning keeps listing Thursday night's match under "Upcoming fixtures"
  until its 24 h window lapses and the next visitor triggers a re-render (that visitor still gets the stale copy).
  The fixture page itself is bounded at 1 h. The author declared "up to a day" but tied the remedy to a settle
  revalidation that is not wired on the path production uses.
- **Fix (one of):** state the real bound in the ledger text and D-411-2 ("up to 24 h on a host without the season
  fan-out; the AFL API results settle posts nothing"); or give the club page a shorter window; or have the owner
  decide whether D-232-3 should be revisited now that fixtures are public. No code change is required to merge if the
  wording is corrected and the owner accepts the bound.

---

## LOW

### L-1 "Result recorded" can be shown for an unplayed fixture, and it outranks "Cancelled"

- **Where:** `src/lib/fixtures/public.ts:288-291`.
- **Scenario:** two fixtures share a finals `round_code` (two SFs). SF1 is played. SF2 still carries a provider label
  because no refresh ran. `hasLabel && roundResultCount > 0` makes SF2 read "Result recorded: Season results" before it
  is played, and drops it from the club panel. A cancelled label fixture in such a round also reads "Result recorded",
  because the cancelled check is two lines later. The module's own rule says a fixture is never presented as played on
  other evidence.
- **Fix:** move the `cancelled` check above the label rule, and require `roundResultCount` to cover the round (for
  example `roundResultCount >= non-void fixtures in that round_code`) before a label row is called recorded. D-411-5
  already asks the owner about the wording.

### L-2 The settle revalidation test is a source-string match

- **Where:** `tests/public-fixtures.test.ts:508-511`.
- **Scenario:** it asserts one line of source text. It would still pass if `revalidateAfterApply` threw, ran before
  commit, or ran on a dry run through another branch. `FixtureScheduleCliDeps.revalidate` and `.env` were added as test
  seams and no test uses them.
- **Fix:** in `tests/v2-fixture-contract.test.ts` (it already drives `runFixtureScheduleCli`), add: applied → the
  injected `revalidate` is called once with the season; dry run, refused and validate-only → not called; an injected
  `revalidate` that throws → the CLI still resolves with `outcome.status === 'applied'`.

### L-3 An undated fixture that never gets a date stays "upcoming" for the whole season

- **Where:** `src/lib/fixtures/public.ts:422`.
- **Scenario:** the writer has no absence sweep. An unconfirmed, undated row the provider later drops or replaces stays
  `scheduled` with a NULL date, so the club panel keeps it (season ≥ current year) and can show a phantom opponent
  until the year ends.
- **Fix:** none needed for merge. Record it against the refresh-cadence owner question; a refresh timer removes most of it.

### L-4 Known cosmetic limits (confirmed from the screenshots)

- **Clipped status cell:** `stats-desk__round-4__1440__dark.png` shows "Cancelled (Venue unavailable (s" cut at the
  table edge on a 1440 px desktop; the rest is reachable only by scrolling the table region. With M-1's longer
  provider string this would be worse. Same in Club Archive per the README.
- **Phone date wrap:** `club-archive__club-panel__360__light.png` shows the date on four lines ("Thu / 18 / Mar /
  2027") and the Time and Venue columns off-screen.
- **Classic at 360:** `classic__round-4__360__dark.png` shows Date, Time and Home only; Away, Venue and Status need a
  horizontal scroll of the table wrapper. This matches other Classic tables but hides the status column on a phone.
- **Fix:** shorter date on the panel below 430 px (`dateText`, the year is in the season link), and let the status
  cell wrap in Stats Desk and Club Archive. Follow-up, not a merge blocker.

### L-5 The season fan-out now expires every club page for every caller

- **Where:** `src/app/api/internal/revalidate-season/route.ts:230`.
- **Scenario:** the Brownlow publish action, `/admin/awards/revalidate` (up to three seasons per request) and the AFL
  Tables settle all post this route, and each post now marks every `/clubs/[slug]` page stale on every worker, for
  changes that touch no fixture. Per the Next 16 doc, a route-handler `revalidatePath` only marks pages; each is
  re-rendered on its next visit, so this is not a storm. The cost is one extra 19-query render per club page per
  worker after each event. Declared in D-411-7 with an owner question; I agree it is acceptable.
- **Fix:** none required. If the owner declines, pass the two club slugs from the admin route instead of the pattern.

---

## INFO

- **I-1 Security of `/admin/fixtures/revalidate` is sound.** `await requireCapability('data.fixtures.edit')` is the
  first statement (`route.ts:22`), POST only, same shape as the coaches and awards routes (session cookie
  `sameSite: 'lax'`, no separate origin check anywhere in this family). The allowlist is one anchored regex
  (`revalidate-paths.ts:11`); JavaScript `$` without the `m` flag does not match before a trailing newline, so
  traversal, encoded characters, query strings, hosts and patterns are all refused, and the test covers them. `\d{4}`
  admits years 0000-9999 for the local `revalidatePath` (harmless: no such page), while the cross-worker fan-out is
  bounded by `isPlausibleSeason` and capped at two seasons. The club pattern is a literal. The shared
  `applyRevalidateRequest` has no cap on the number of paths (pre-existing; Super Admin only). No unauthenticated
  cache-busting route was added; `/api/internal/revalidate-season` keeps its loopback and secret gates.
- **I-2 Public SQL is parameterised and exposes nothing admin-only.** `src/db/queries/fixtures.ts` uses `$1`/`$2`
  with `sql.unsafe` and tagged templates; void rows are excluded in SQL in all four readers; `notes`, source ids and
  batch ids are not selected. Grants: `fixtures` has `afldb_meta.grant_app_read` at `097_fixtures.sql:345` and
  migration 118 changes no grant; `matches`, `clubs`, `venues` and `seasons` are base tables kept readable by
  `039_app_read_is_fail_closed.sql`. Production is at ledger 118 (`coord/PROD-LEDGER.md` on origin/main), so the
  migration-118 columns the reader selects exist there. No migration is added by this branch.
- **I-3 Caddy.** Both files change one line, identically: `(/fixtures)?` inserted after the year alternation. It
  admits exactly `/seasons/<1897-2100>/fixtures` with an optional query; a trailing slash, any other child and any
  deeper path still get 404. No other matcher, proxy target, header or gate changed. New ISR entries are bounded at
  204 paths. A cached 404 for a fixture page sits one directory deeper than `prune-not-found.sh` looks
  (`-maxdepth 1`, line 98 onward), so it is never pruned; with a 204-entry ceiling that does not matter.
  **Operational: Caddy must be reloaded on DEV and on production, or the route returns Caddy's 404.**
- **I-4 Data presentation checks that passed.** `match_time` is free-text venue-local `HH:MM` proven by the acquisition
  contract (`fixture-contract.ts:409-428`), unconfirmed rows carry NULL, so "12:00 am" cannot arise from a TBC. A time
  needs a date (`public.ts:306`, and the table CHECK). The zone abbreviation appears only for an Australian venue with
  a known state; otherwise "local time"; DST is read from the IANA zone at the stored instant. A season with fixtures
  and no `seasons` row renders without a season link; neither → `notFound()`; a year outside 1897-2100 → `notFound()`
  via `parseSeason`. Round order is home-and-away by number (0 sorts first), then WF, QF, EF, SF, PF, GF.
  `revalidatePath('/clubs/[slug]', 'page')` matches a tag club pages really carry (`_N_T_/clubs/[slug]/page`, read
  from a built `.meta` in `D:\dev\afldb\.next`).
- **I-5 Designs and Classic.** All four designs are covered and `SITE_DESIGN_COVERAGE` gains one entry with all three
  designs. `SITE_DESIGN_READINESS` is unchanged (no `src/lib/site-design*.ts` file other than the coverage map is in
  the diff). `globals.css` is unchanged; Classic uses existing classes. **Existing Classic pages whose rendering
  changes (both declared in RETURN §1):**
  1. `/seasons/[year]`: one new line, "<year> fixture · N fixtures by round, …", above the adjacent-seasons nav, only
     when the season has a non-void fixture.
  2. `/clubs/[slug]`: a new "Upcoming fixtures" section between the leadership block and the reorderable sections,
     only for a continuing current club with at least one upcoming fixture.
  Both pages also run one extra query on every render. The same two pages change in the other three designs. The new
  route is not added to `src/app/sitemap.ts`.
- **I-6 Changes to existing production behaviour, all declared except M-2:** the season fan-out's wider blast radius
  (L-5); admin fixture actions now trigger a browser follow-up POST; the Caddy allow-list; the two Classic pages above.
  CAND-M (`3439bb3f`) is not touched by this branch; this lands after it.

## Screenshot evidence against the claims

The six images I viewed match the README: "local time" on every timed row, "TBC", "Date TBC", "Venue TBC", the
unmapped venue as plain text, the cancelled reason, "To be confirmed", round index with finals after Round 5, no void
row, no "12:00 am", and no page-level horizontal scroll at 360 or 1440 in light or dark. The two declared limits are
real and are graded in L-4. I did not view the other 242 images.
