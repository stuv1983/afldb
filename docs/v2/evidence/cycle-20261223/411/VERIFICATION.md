# AFLDB-ISSUE-411 product verification on isolated production builds (cycle 23 Dec 2026, Stream X)

Every result below comes from a production build (`next build`, then the standalone `server.js` with
`NODE_ENV=production`) served on 127.0.0.1:3650 on streamanator (Linux, Node v22.23.2), against a disposable
PostgreSQL 16 database in a private cluster (port 55730). No shared database, service or proxy was touched. The design
was selected only in the disposable database (`site_settings.site.frontend_design`, build resolver source `db`).

Scripts: `scripts/` beside this file. Screenshots and their checklist: `screens/README.md`.

## 1. Data

| Layer | Source | Real or synthetic |
|---|---|---|
| History to 2026 | Tier S rebuild of the pinned public snapshots (`AFLDB-FINAL-VALIDATION PASSED: 91 checks`), DraftGuru bridge and import, ANALYZE | Real |
| `seasons` 2027 row | Already in the seeded base (as on production since ISSUE-350) | Real |
| 2027 fixture (218 rows) | Fresh public AFL API acquisition, `acquire-afl-api.ts --season 2027 --fixtures-only` (label `afl-api-2027-2026-12-22-203518`), then `settle-afl-api-fixture-schedule.ts` `--validate-only`, `--dry-run`, `--apply` (all rc 0; import batch 29, created 218) | Real |
| 2027 edge rows (6: five shown, one void) | `scripts/seed-synthetic.sql`, in bye slots: a dated row with no time and a typed venue not in `venues` (R13); a venue-TBC row and an administrator cancellation with a reason (R11); a provider cancellation and a provider abandonment in the writer's own wording (R12); a void row (R14) | **Synthetic** |
| 2026 fixture (220 rows) | One fixture per real 2026 match (218), rounds 3 and SF stored home/away swapped; a postponed never-played row (NULL date) between two bye clubs; a void row | **Synthetic** (built from real matches) |
| Venue states (section 4 only) | `venues.state` set from the feed's own venue time zone, then reverted | **Synthetic**, temporary |
| One 2027 match (section 5 only) | A result for Carlton's round 1 fixture, then deleted | **Synthetic**, temporary |

The real 2027 draw: 218 matches, 135 SCHEDULED and 83 PLACEHOLDER (unconfirmed; 11 with a provider-label participant,
10 with a placeholder venue). Rounds 1 to 16 are dated, timed and venued; rounds 17 to 24 have venues but no dates or
times (the floating rounds); finals carry provider labels ("1st", "Lowest-ranked WF Winner"), no date and, except the
Grand Final, no venue.

Integrity after seeding (`scripts/v1.sql`): duplicate club pairs per season and round 0, a club booked twice in one
round 0, 2026 non-void fixtures 219 vs matches 218 (the extra row is the postponed one), 2027 non-void fixtures 223 vs
matches 0.

## 2. Fixtures do not affect statistics

`scripts/digest.mts` hashes every public base table (57) and the output of 111 of the application's own statistics
readers (ladders and round ladders, goalkickers, top statistics and Brownlow for 2024 to 2026; every club's totals,
seasons, leaders, goalkickers and records; player seasons for the top 60 players of 2026). Read-only.

| Comparison | Table changes | Application reader changes |
|---|---|---|
| Before any fixture vs after the 2027 settle and both synthetic seeds | `fixtures` 0 to 444 rows; `import_batches` 27 to 28 (the settle's batch); `site_settings` 0 to 1 (the ingestion enable the acquisition needs) | **none** |
| After fixtures vs after every demo of sections 4 and 5 was reverted | `site_settings` 1 to 2 rows only (the design selection `site.frontend_design` each build step writes, now `classic`); `matches` and `venues` hash as before | **none** |

Files: `results/digest-before.json`, `results/digest-after-fixtures.json`, `results/digest-after-demos.json`
(`scripts/ddiff.cjs` compares two).

## 3. Requirement checks (`scripts/checks.mjs`, 32 per design)

| Design | Build | Checks | Screenshots | Page-level horizontal scroll |
|---|---|---|---|---|
| Classic (baseline) | `8aaf8be0` (origin/main) | 32 of 32 | 16 | **`fx27-top` at 360 px (fixed, section 7)** |
| Classic | `bf9240e7` (final code; first run at `47161352`, also 32 of 32) | 32 of 32 | 18 | none |
| Footy Record | `bf9240e7` (final code; first run at `47161352`, also 32 of 32) | 32 of 32 | 18 | none |
| Stats Desk | `bf9240e7` (final code; first run at `47161352`, also 32 of 32) | 32 of 32 | 18 | none |
| Club Archive | `bf9240e7` (final code; first run at `47161352`, also 32 of 32) | 32 of 32 | 18 | none |

Outputs: `results/<design>-checks.json`, `screens/<design>__shots.json`, `results/run-rx.log` (final code, with the
tightened checks below), `results/run-final2.log` (the run at `47161352`). Footy Record's
first run (at `f4c7166d`) failed one check, "2025 empty state", because the checker read `innerText` and that design
sets the heading in capitals; the checker now reads the HTML. The page was right
(`screens/footy-record__fx25-empty__390__light.png`).

The checks cover: every round present with its non-void count (30 rounds, 223 rows for 2027; 220 for 2026); the round
index; the recorded date; "local time" labels; no "12:00 am", "undefined", "null" or "NaN"; no provider audit text in
the page, the HTML or the RSC payload; void rows absent; an administrator's reason shown and a provider's withheld (row-scoped: exactly one status cell reads "Cancelled" and
one "Abandoned", and no status cell carries provider wording);
"Date TBC", "TBC" and "Venue TBC"; a typed venue printed without a link; provider labels in italics with the hidden
"(not yet decided)" (every `[data-fx-label]`, 22 on the page, has an italic label and that exact hidden note); no played link and no "Result recorded" in 2027; 2026 played links equal to the 218 matches, each
exactly once, including the swapped rounds; the postponed row stays "Scheduled" with "Date TBC" (row-scoped: the one 2026 row whose date cell reads "Date TBC" is
in round 13, has no match link and reads "Scheduled"); the 2025 empty state;
2099 is 404; the 2027 and 2026 season pages link their fixture and 2024's does not; the Carlton panel (at most 6 rows,
the count line "Next 6 of 23 fixtures", the full-fixture link); a former club (Fitzroy) has no panel; the AFLW landing and seasons index carry
no fixture link; an anonymous POST to `/admin/fixtures/revalidate` is refused. Review RX (LOW-4) found four of these
weaker than their names at `47161352` (labels counted the italics only; postponed, cancellation and count line
matched anywhere on the page); they were tightened as written above and pass in all four designs at `bf9240e7`.
The 2027 "Date TBC", "TBC" and "Venue TBC" check remains page-level; the unit and integration suites pin each case
per row.

## 4. Dates, times and time zones against the provider feed (`scripts/accuracy.mjs`)

The checker recomputes each SCHEDULED match's local date and time from the raw feed (`utcStartTime` and
`venue.timezone`, through `Intl`), independently of AFLDB's writer, and compares the Classic page's cells.

| Run | Matched | Mismatches | Zones covered |
|---|---|---|---|
| Default (no venue states; every time "local time") | 135 of 135 | 0 | Melbourne 61, Adelaide 23, Perth 17, Brisbane 14, Sydney 12, Canberra 3, Hobart 3, Darwin 2 |
| Zone demo (synthetic `venues.state` on the 18 venues the draw uses; expected label = the feed zone's own abbreviation) | 135 of 135 | 0 | Melbourne AEDT 13 / AEST 48; Adelaide ACDT 3 / ACST 20; Perth AWST 17; Brisbane AEST 14; Sydney AEDT 2 / AEST 10; Canberra AEDT 1 / AEST 2; Hobart AEST 3; Darwin ACST 2 |
| After reverting the states | 135 of 135 | 0 | every time "local time" again |

The zone run shows the daylight-saving change on the right dates (AEDT and ACDT to Sunday 4 April 2027, AEST and ACST
after; Queensland, Western Australia and the Northern Territory never in daylight time). Images:
`screens/demos/classic__zones-*.png`. Files: `results/accuracy.json` (final build), `results/accuracy-zones.json`,
`results/accuracy-after-zone-revert.json`, `results/zones-set.jsonl` (the 18 venues and the state each was given).

Revert note: the script's own revert step parsed its input wrongly and changed nothing (`results/demos.log` shows the
next accuracy run failing 135 of 135, as expected with states still set). The states were then reset by one statement
(`update venues set state = null where id in (<the 18 ids>) and state is not null`, 18 rows), venues with a state
counted 0 of 52 again, and the accuracy and digest runs above were taken after that.

## 5. A fixture becomes a match record (synthetic result, then deleted)

A synthetic match (`match_key` `x411-synthetic-transition`, scores 80-70) was inserted for Carlton's 2027 round 1
fixture (Richmond v Carlton, 20 Mar, MCG; `results/transition-insert.jsonl`), the season revalidated through
`tools/maintenance/revalidate-season.ts` (1 of 1 worker reached), then deleted and revalidated again.

| | Links to the match | Status cells on the page | Carlton panel |
|---|---|---|---|
| With the match | 1 | 223 (unchanged: the fixture row turns "Played: Match result", no second row) | "Next 6 of 22 fixtures", round 1 gone |
| After deleting it | 0 | 223 | "Next 6 of 23 fixtures" |

The match page answered 200. Images: `screens/demos/classic__transition-r1__1440__light.png`,
`screens/demos/classic__transition-club__1440__light.png` (taken while the zone states were still set, so times carry
zone labels). 2026 shows the same at scale: 218 played fixtures, each linking its own match exactly once, including the
rounds stored home/away swapped (section 3).

## 6. Visibility and authorisation

Classic production build, anonymous requests (`results/demos.log`):

| Request | Gate off | Gate on (`AFLDB_BETA_GATE=on`) |
|---|---|---|
| `GET /seasons/2027/fixtures`, `/seasons/2026/fixtures`, `/seasons/2027`, `/clubs/carlton` | 200 | 307 to `/beta?from=<path>` |
| `GET /admin`, `/admin/fixtures`, `/admin/settings` | 307 to `/admin/login` | `/admin/fixtures` 307 to `/admin/login` |
| `POST /admin/fixtures/revalidate` | 307 (refused, to login) | |
| `POST /api/internal/revalidate-season` without the secret | 401 | |
| Fixture page with forged `afldb_design_preview` and `__prerender_bypass` cookies | the build's design only (Classic cells 1,338, design cells 0) | |
| `GET /beta` | | 200 |

AFLW separation: the AFLW landing and seasons index carry no fixture link (section 3, every design); the fixture reader
is AFL only (`tests/integration/public-fixtures.test.ts`). Design selection was made only in the disposable database.

## 6a. Test runs (streamanator, Linux, Node v22.23.2)

At `bf9240e7` (final code, after review RX):

| Command | Passed | Failed | Skipped | Exit |
|---|---|---|---|---|
| `npm run test:unit` (full DB-free suite) | 14,773 tests, 220 files | 0 | 24 tests, 1 file (no Brownlow root, as on every fresh workspace) | 0 |
| `npm run typecheck` | | | | 0 |
| `npm run lint:gate` | ratchet PASSED, 338 errors in 43 files = baseline | | | 0 |
| `npx vitest run tests/public-fixtures.test.ts tests/site-design.test.ts tests/site-design-parity.test.ts` (focused) | 1,887 tests, 3 files | 0 | 0 | 0 |

At `47161352` (the first final code; the RX commits change only Club Archive CSS, a unit test file and docs, none of
which the integration suites read):

| Command | Passed | Failed | Skipped | Exit |
|---|---|---|---|---|
| `npm run test:unit` (full DB-free suite) | 14,770 tests, 220 files | 0 | 24 tests, 1 file | 0 |
| focused, as above | 1,884 tests, 3 files (no log kept) | 0 | 0 | 0 |
| `vitest run` the four ISSUE-411 integration suites (`public-fixtures`, `admin-fixtures`, `settle-afl-api-fixtures`, `v2-fixture-writer`) on a fresh copy of the seeded tier S base | 99 tests, 4 files | 0 | 0 | 0 |

Logs (`bf9240e7`): `results/unit-run.log`, `results/tc-run.log`, `results/focused-run.log` (script
`scripts/focused.sh`). Log (`47161352`): `results/integ-run.log`; the `47161352` unit and typecheck logs are in this
directory's git history.

## 7. Findings fixed on this branch

1. **Classic, all designs: a provider label widened the page at 360 px.** The visually hidden "(not yet decided)" note
   (`position: absolute`) had no containing block inside the table's scroll region, so it was laid out against the
   page: 14 px of page-level horizontal scroll on the 2027 fixture at 360 px (`scrollWidth` 374 against 360, measured;
   the viewport image cannot show it: `results/overflow-classic-fx27-top.json`). Fixed in
   `FixtureSideName` (the label wrapper is `position: relative`); unit test added.
2. **Stats Desk, Footy Record, Club Archive: scrolled status cells passed under a pinned Home (review L-4).** Each
   design's match-list rule pins Home at 5rem beside a date it pins on the other match lists; the fixture page's date
   was not pinned. On the fixture round tables nothing is pinned now (Stats Desk's O-1 contract admits a sticky rule
   only in its own rungs), the date keeps one line, and the status cell wraps where
   its column is narrower than the text (Stats Desk and Club Archive at 390 px;
   `screens/*__fx27-r11-status-scrolled__390__light.png`). Unit test added after review RX (LOW-1).
3. **Stats Desk and Club Archive club panels: the date stood on four lines at 390 px** ("Sat / 20 / Mar / 2027"):
   the ISSUE-394 phone rule wraps a pinned first cell between words. The panel's date keeps one line.
4. **Club Archive: the unpinned Home cell kept the pin's opaque background (review RX LOW-2).** Below 1000 px a hovered
   row was shaded on every cell but Home. The unpinned cell's background is transparent (`ba18ef28`); unit test added
   with the L-4 block assertions (review RX LOW-1). Image: `screens/club-archive__fx27-r11-edges__390__light.png`.

## 8. Improvements reported, not implemented

See `RETURN.md` of Stream X and `DECISION-TABLE.md`: the per-club whole-season view (owner), the UTC "recorded" date,
the Classic table's narrow-width column visibility (Classic pattern, LIVE), the season-page link's position.
