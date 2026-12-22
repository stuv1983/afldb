# Stream D: AFLDB-ISSUE-411 public AFL fixtures: product decisions taken without the owner

Branch `claude/on-411`. Each decision is conservative, recorded with the smallest remaining owner question.
Nothing here is deployed or activated anywhere shared.

**Revised 23 Dec after review RD (MERGE-WITH-FIXES):** D-411-2 (club panel freshness), D-411-5 (states, reasons),
D-411-7 (no settle fan-out) and D-411-8 (deploy doc) are corrected in place; D-411-10..12 are new owner questions.

## D-411-1 Time zone: venue-local time, zone named only when stored data establishes it

- **Decision.** The stored `fixtures.match_time` is printed as the venue-local wall-clock time on a 12-hour clock.
  It is never converted: not to Melbourne time and not to the viewer's zone.
  - **Zone known:** where `venues.state` names an Australian state or territory (country Australia), the zone
    abbreviation for that date is added (AEST/AEDT, ACST/ACDT, AWST). It comes from the IANA zone through
    `Intl.DateTimeFormat`, so daylight saving is derived from the date, never assumed.
  - **Zone not known:** otherwise the time carries the words "local time". This covers a NULL state, an
    overseas venue, and an unknown state.
  - **No time:** a NULL time prints "TBC", with no zone.
- **Evidence.**
  - No importer writes `venues.state`: `tools/migration/import_fitzroy_core.py` `import_venues` sets only slug, name,
    legacy name and seasons.
  - A read-only DEV check (22 Dec) found 52 venues, all with state NULL.
  - So today every time renders as "7:40 pm local time". The zone mapping is forward-compatible and unit-tested.
- **No migration.**
- **Owner question.** Should AFLDB record venue zones? There are two options:
  - (a) persist the provider's venue time zone (the AFL API carries one) in a migration;
  - (b) curate `venues.state` for the current venues.

  Either makes the abbreviation appear with no code change in the case of (b).

## D-411-2 Placement

- **The fixture page:** `/seasons/[year]/fixtures`, ISR (`revalidate = 3600`). It is prerendered for every season
  that has a fixture.
- **The season page link:** `/seasons/[year]` shows a single "<year> fixture" link line, only when the season has
  fixtures. It sits before the adjacent-seasons navigation in Classic, Stats Desk and Club Archive, and after the
  header in Footy Record.
- **The club panel:** `/clubs/[slug]` shows an "Upcoming fixtures" panel after the leadership block, only for a
  current club with at least one upcoming fixture.
  - **What counts as upcoming:** scheduled or unconfirmed, not played, and either dated today (UTC calendar date)
    or later, or undated in the current or a later season.
  - **Size and order:** at most 6 rows, soonest first, undated last, with "Next 6 of N fixtures" and a link to each
    season's full fixture.
- **Club panel freshness (corrected after review M-3).** The club page keeps its existing ISR window (86400 s), and
  the panel is computed when the page renders. Only the season fan-out (`/api/internal/revalidate-season`) expires
  every club page sooner, and only where `AFLDB_REVALIDATE_URL` and `AFLDB_REVALIDATE_SECRET` are configured. Two
  callers post it for fixtures: the AFL Tables results settle (`settle-afltables.ts`) and an admin fixture edit (on
  every worker; without the configuration only the worker that answered). **The AFL API settles, results and fixture
  schedule alike, post nothing (D-232-3).** So the panel can be **up to 24 h stale**: a played match can stay listed
  as upcoming, and a moved or cancelled fixture can keep its old line, wherever the result or change arrives through
  an AFL API settle, or the fan-out is not configured (production reportedly has no `AFLDB_REVALIDATE_*`,
  `CHANGELOG.md:717`; not re-checked: no production contact). A visitor who triggers the re-render still receives
  the stale copy. The fixture page itself is bounded at 1 h. See D-411-11.
- **No new header or site-wide navigation entry.** No existing pattern puts season sub-pages in the global nav.
- **Owner question.** Do you want:
  - a nav entry, or a fixtures link on `/seasons` (the index)?
  - a different panel size than 6?

## D-411-3 Round navigation by anchor, not `?round=`

- **Decision.** Each round section has a stable id (`round-1` … `round-23`, `round-qf`, `round-ef`, `round-sf`,
  `round-pf`, `round-gf`), and a "Rounds" nav of in-page links precedes them.
- **Why:**
  - the page reads no search parameters, so one ISR copy serves every visitor;
  - this is also a site-design rule: design pages may not read request state;
  - anchors are keyboard-reachable and work without JavaScript.
- **Owner question.** None unless a per-round URL with its own metadata is wanted.

## D-411-4 Freshness: "Fixture as recorded <date>"

- **Decision.** The page header shows "Fixture as recorded 1 Dec 2026".
  - The date is the UTC calendar date of `max(fixtures.updated_at)` over the season's non-void rows.
  - That is a stored timestamp of AFLDB's own last change; it makes no claim about the provider.
  - With no fixtures nothing is shown.
- **Refresh cadence is unchanged.**
- **Owner question.** None.

## D-411-5 States and wording

- **The status column shows exactly one of these:**
  - "Scheduled";
  - "To be confirmed": the provider's unconfirmed flag;
  - "Cancelled (reason)" where an administrator wrote the reason (see D-411-12), otherwise "Cancelled", or
    "Abandoned" for the AFL API writer's abandoned marker;
  - "Played: Match result": links `/matches/[id]`, resolved by the AFLDB-ISSUE-162 section 18 rule (exact season,
    round code and club pair, either orientation);
  - "Result recorded: Season results": links `/seasons/[year]`. Used only when THIS fixture's own season, round and
    club pair has more than one result (an ambiguous section 18 resolution). Results elsewhere in the round never
    make a fixture "recorded" (review L-1: the earlier label-in-a-round-with-results rule is removed; such a label
    fixture reads "To be confirmed").
- **Precedence (review L-1):** played (its own single result) > cancelled > result recorded > to be confirmed >
  scheduled. A cancelled fixture whose own game was later played links its match: the result is the authority.
- **No result in the fixture view.** A played fixture is never shown as upcoming, and it never shows a score in the
  fixture view: the result lives on the match page.
- **Labels.** A placeholder label (for example "Winner of QF1" or "1st") is printed verbatim in italics, with a
  visually hidden "(not yet decided)".
- **Missing values.**
  - **NULL values:** "Date TBC", "TBC" for the time, and "Venue TBC".
  - **Typed venues:** a typed venue that is not in `venues` is printed as text without a link.
- **Hidden rows.** Void rows are excluded in SQL.
- **Postponed fixtures.** A postponed fixture is a scheduled row with a NULL date, so it renders as "Date TBC".
- **Owner question.** Is "Result recorded" acceptable wording for the ambiguous case?

## D-411-6 A season with fixtures but no `seasons` row

- **Decision.** The fixture page still renders.
  - **League:** AFL, because the public `fixtures` table is AFL only.
  - **No season links:** there is no breadcrumb link and no back link to the missing season page.
  - **Not found:** a season with neither a `seasons` row nor a fixture is notFound.
- **Why:** AFLDB-ISSUE-162 D-3 says a fixture is intent about a season the register has not reached. DEV today holds
  2027 fixtures and no 2027 `seasons` row.
- **Owner question.** None.

## D-411-7 Revalidation tied to fixture writes

- **Season fan-out.** `/api/internal/revalidate-season` (the cross-worker fan-out) now also expires:
  - `/seasons/<yyyy>/fixtures`;
  - the `/clubs/[slug]` pages, as a route pattern, so their upcoming panels refresh.

  It still expires the season and Brownlow pages it did before.
- **Fixture settle: no automatic post (corrected after review M-2).** The AFL API fixture settle
  (`tools/current-season/settle-afl-api-fixture-schedule.ts`) posts nothing, as owner decision D-232-3 requires for AFL
  API settles ("no automatic `revalidateSeason()`"). The first branch head made it post the fan-out after an applied
  run; that call is removed, and a test pins its absence. A settled schedule change reaches the fixture page within its
  1 h ISR window and the club panels within 24 h, or at once when an operator runs
  `npx tsx tools/maintenance/revalidate-season.ts --season <yyyy>` (attended). See D-411-10.
- **Admin fixture actions.** These now return their season's fixture path, except notes and previews. The browser
  posts it to the reserved `/admin/fixtures/revalidate` route, which:
  - requires `data.fixtures.edit`;
  - admits only the shape `/seasons/<yyyy>/fixtures`;
  - expires it and the club pages, then fans the season out to every worker.
- **Owner question.** Is expiring every club page on a fixture write acceptable? These are ISR pages, regenerated
  lazily on the next visit. The alternative is per-club paths, which the season fan-out cannot name.

## D-411-8 Proxy allow-list (deployment needed)

- **Finding.** The ISSUE-357 Caddy path-shape deny returned 404 for any child path of `/seasons/<yyyy>`, which
  includes the new route.
- **Change.** Both `deploy/Caddyfile` and `deploy/Caddyfile.production` now admit exactly `/fixtures` as a child path.
  A test pins the shape: `/seasons/2027/fixtures` is admitted; `/seasons/2027/fixture`, `/seasons/2027/fixtures/x`
  and `/seasons/2027/matches` are refused.
- **Deployment.** Caddy must be reloaded on DEV and production (an operator task) before the route is reachable
  behind the proxy. `docs/deployment.md` ("Deploying the fixture route") now carries the install, validate and reload
  commands and a curl check.
- **Correction (23 Dec 2026).** The DEV half of "Deployment" above is wrong. The live DEV `/etc/caddy/Caddyfile`
  (sha256 `bff32c85854903372a5b12ea3e1e708503f7ac0e4e851e8dd999cabaf5c9e702`, read-only inspection 23 Dec 2026) has no
  `@afldb_bad_season` matcher and no path matcher, so DEV needs no Caddyfile install and no reload for this route. The
  repository `deploy/Caddyfile` must not be installed on DEV for ISSUE-411, because it also carries the ISSUE-357/362
  layers. The install and reload apply to production only. `docs/deployment.md` now says so; see
  `docs/v2/evidence/cycle-20261223/411/DEV-CADDY-STEP.md`. This records a fact; no owner decision is recorded.
- **Owner question.** None; this is an operator step in the release.

## D-411-9 Design coverage

- **Decision.** The route is added to `SITE_DESIGN_COVERAGE` with all three non-Classic designs in the same change,
  so no ready design gains an uncovered route.
  - Each design renders the page with its own primitives (Footy Record `FrP5Table`/`FrP5Section`, Stats Desk
    `SdTable`/`P5Block`, Club Archive `HookedTable`/`CaSection`).
  - The only new CSS is a `ds-fx-` block per design stylesheet: the round index and the back link.
- **Owner question.** None.

## D-411-10 Owner question: may the attended fixture settle post the season fan-out (exception to D-232-3)?

- **Current state (after review M-2).** It does not. D-232-3 stands unchanged for every AFL API settle.
- **The question.** Should `settle-afl-api-fixture-schedule.ts`, an attended CLI that no systemd unit runs, post the
  season fan-out after an applied (committed) run, as the AFL Tables results settle does?
- **Recommendation: yes, as a narrow, named exception, implemented as an opt-in flag** (for example `--revalidate`),
  not by default.
  - For: an attended operator is present to read the outcome; the change it makes (dates, times, venues,
    cancellations) is exactly what the fixture page and club panels show; the alternative is a separate manual
    `revalidate-season.ts` run that is easy to forget.
  - Against a default-on post: review M-2 scenario 2. If this CLI were ever scheduled under an AFL API unit, those
    units strip `AFLDB_REVALIDATE_SECRET` but keep `AFLDB_REVALIDATE_URL`, so every run would log a half-configuration
    failure. An opt-in flag cannot be triggered by a unit that does not pass it.
  - Until the owner answers: the operator runs `tools/maintenance/revalidate-season.ts` after a fixture settle when the
    change must show at once.

## D-411-11 Owner question: is the 24 h club-panel bound acceptable?

- **The bound (review M-3).** The "Upcoming fixtures" panel can be up to 24 h stale (a played match still listed, a
  moved fixture on its old date) wherever results or schedule changes arrive through an AFL API settle (they post
  nothing, D-232-3) or the season fan-out is not configured. It never shows a fixture as played without a result,
  and the fixture page is bounded at 1 h.
- **Options.** (a) accept the bound and state it (the current branch); (b) a shorter club-page window (for example
  3600 s, which re-renders every club page hourly per worker on visit); (c) configure `AFLDB_REVALIDATE_*` on
  production and adopt D-411-10, which shortens it only for the paths that post.
- **Recommendation: (a) now, (c) when production gains the revalidation secret.** (b) changes the cost of every club
  page for a panel of at most six rows.

## D-411-12 Cancellation reasons: only an administrator's reason is public (review M-1)

- **Decision.** A cancellation reason is printed only when the row's writer is `manual_admin_edit` (an
  administrator's fixture, `sources.key` joined in the public reader) and the reason carries no provider provenance
  wording (`AFL API status`, `provider match`) and no `abandoned:` marker. Any other cancelled row reads
  "Cancelled", or "Abandoned" where the reason starts with the AFL API writer's `abandoned:` marker.
  - The AFL API writer (`afl-api-fixture-writer.ts` `transitionReason`, now exported for the tests) stores
    "AFL API status CANCELLED (provider match CD_M…)" and "abandoned: AFL API status ABANDONED (provider match …)":
    audit strings, never public text. Unit and integration tests use those exact strings.
  - Void rows are never shown, so their reasons are never public.
- **Owner question.** Are administrator-typed cancellation reasons public text? The admin cancel action
  (`cancelFixtureAction`) accepted free text before any public reader existed. If not, the rule becomes "never print
  a reason" (one line in `publicStatusReason`), and the admin form should say the reason is public if they are.
