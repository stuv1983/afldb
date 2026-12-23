# AFLDB-ISSUE-411, cycle 23 Dec 2026 (b): owner decisions A-D, validation evidence (Stream F)

Branch `claude/c23b-411` (base `79c755ae`). Production was not contacted; DEV was read once, read-only (time-zone
probe, `TIMEZONE.md`); nothing was written to any shared database, service or design setting.

| File | What it is |
|---|---|
| `DECISION-TABLE.md` | D-411-1..12 reconciled with the owner's 23 Dec (b) text; decided rows and the exact outstanding choices; owner requirement A checklist |
| `TIMEZONE.md` | decision C: the provider's `venue.timezone`, where it exists, coverage on stored DEV data, adoption path |
| `screens/` | screenshots, 4 designs; the review notes below say what each proves |
| `results/` | browser-check JSON per design, test-run summaries, the DEV probe output, the client-navigation defect trace |
| `scripts/` | everything that produced the above (seeding, builds, checks, sheets, probes) |

## Environment

- Host `streamanator`, Node `v22.23.2`, private PostgreSQL 16 cluster under `/mnt/ssd/afldb-cycle-20261223b/F/pg`
  (port 55830). Tier S seeded base rebuilt from the tracked snapshots (`AFLDB-FINAL-VALIDATION PASSED: 91 checks`),
  DraftGuru bridge and import, `ANALYZE` (docs/testing.md §4).
- App database `afldb_v2_f411app_test` = base + `scripts/seed-synthetic.sql` (no network acquisition):
  - **2026**: one fixture per real 2026 match (218), so every 2026 fixture resolves to its played match.
  - **2027** (the base has a 2027 `seasons` row, as production has): the 2026 home-and-away rounds shifted 364 days
    with **home and away swapped** (synthetic: e.g. "Richmond v West Coast at Perth Stadium" is an artefact of the
    swap, not a claim), finals week 1 with ladder-position labels on both sides, Richmond's and West Coast's round-1
    game against "Opponent to be confirmed" (a legitimate unconfirmed opponent), an admin cancellation whose reason
    holds a marker string (`SECRET-REASON-F411`), and a provider cancellation and abandonment with the writer's exact
    strings. 216 listed fixtures.
  - **2028**: 14 fixtures with **no 2028 `seasons` row** (decision D's case).
  - The seed's venue-TBC and void rows were not inserted (the bye-pair query found three pairs, not five); void
    exclusion and venue TBC are covered by the unit and integration suites, and venue TBC shows on the unconfirmed
    rows here.
- Design selected **only in that disposable database** (`site_settings.site.frontend_design`), production build per
  design (`npm run build`, resolver source `db`), standalone server on `127.0.0.1:3720`. The build's statement timeout
  is raised to 60 s (prerender only) because the shared host was running other streams' builds; the first Classic
  build hit the 5 s serving default on an unrelated player page.

## Browser checks (`results/<design>-checks.json`, `scripts/shots.mjs`)

Final revision `d49d41a5`: **Classic 77/77, Footy Record 76/76, Stats Desk 76/76, Club Archive 76/76, 0 failed,
screenshot runs rc 0** (the one extra Classic check reads Classic's row keys to prove no fixture is listed twice; the
other designs carry no row key, and duplicate suppression is covered for every design by the unit and integration
suites). Each design is checked for: status codes; robots
(`noindex, follow` and canonical to the unfiltered page on every club view; the unfiltered page adds nothing to the
site default); ISR (`x-nextjs-cache: HIT` on the cached page and on `?club=` (empty); no cache header on any club
view); no cancellation reason in the HTML of the fixture pages, the season page, six club pages and `/seasons`
(the RSC payload embedded in that HTML included; see the correction below for the separate RSC requests); hostile, 5000-character and repeated `club` values (200, never markup; the value appears only inside
Next's own escaped router state, see `contexts` in the JSON); filter options (All clubs + 18 clubs); a JavaScript
submit, the count against the rows shown, each row naming the club, the unconfirmed opponent kept, home + away =
total; Back, Forward and the reset link; the form without JavaScript; three interstate clubs' counts; finals labels;
2026 completed fixtures each linking to their match, and one link opened; Fitzroy (known club, no fixture) and an
unknown value; round navigation on a phone, including a round jump inside a club view; keyboard order and visible
focus; the `/seasons` fixture-only line and its link; the club panel's link, clicked from a scrolled page.

**Correction (review RF L-1):** in the r3 runs the separate `RSC: 1` requests were made without following
redirects, and Next 16 answers them with 307 to the `_rsc`-keyed URL, so their bodies were empty (`"rsc": 307` in
every r3 checks JSON). The r3 "HTML and RSC payload" checks therefore prove the HTML only. `shots.mjs` now follows the
redirect and requires a 200 `text/x-component` body; the post-review Classic run (r4, below) checks the RSC payloads
that way. The reviewer's own redirect-following fetches also found no reason in them.

### Post-review run (r4, Classic, after review RF and the merge of `origin/main` `af29c653`)

Revision `940fc465` (merge of `origin/main` `af29c653` plus the review fixes), Classic production build, checks without
screenshots: **84 checks, 0 failed** (`results/classic-checks-r4-940fc465.json`). It contains the r3 checks plus:
- the RSC payloads, fetched with the redirect followed: every one a 200 `text/x-component` body (17 KB to 968 KB;
  the club view 61 KB, naming Richmond), with no reason in any of them;
- a club parameter that selects no club (`?club=%20`, `?club=&club=`, `?club=%20&club=richmond`, which takes the
  first value) and the internal `/seasons/2027/fixtures/by-club` all answer 307 to `/seasons/2027/fixtures`;
- `?club=richmond`, an unknown value and the hostile value are not redirected (200, their own views).

### Defects the builds found (fixed on the branch)

1. **Select kept the previous club after a client navigation** (`4cf11cbf`): after "Show all clubs" (or Back into a
   client-rendered view) the select still read Richmond, because `defaultValue` applies only at mount. The select is
   now keyed by the selection.
2. **Club panel link rendered the all-clubs page under the club URL** (`d49d41a5`): once the panel's "All clubs" link
   scrolled into view, the client router had prefetched the cached all-clubs page for the same pathname, and a
   `next/link` navigation to `?club=` made no request and rendered it
   (`results/client-nav-prefetch-defect-stats-desk-4cf11cbf.txt`: URL `?club=richmond`, heading "2027 AFL Fixture",
   216 rows; a reload showed Richmond). The link into a club view is now a plain `<a>`; a source test pins it.

Back after a form submission returns the all-clubs **document**; the browser restores the select's unsubmitted value
(Richmond) with it, as it does for any GET form. The check asserts the page (URL, heading, no club status, all 216
rows) and records the restored value.

## Screenshots

Names are `<design>-<state>-<width>-<scheme>.png`; widths 1440 (desktop) and 390 (phone). Every image was reviewed;
what each proves:

| State (file stem) | Proves |
|---|---|
| `all-clubs-1440-light`, `-390-light`, `-1440-dark` | default "All clubs"; the form above the note; no reset or status line when unfiltered; 216 fixtures · 27 rounds; round index unchanged |
| `richmond-1440-light`, `-1440-dark`, `-390-light`, `-390-dark` | heading and breadcrumb name Richmond; select on Richmond; reset "Show all clubs"; "Richmond: 24 fixtures, 13 home and 11 away"; the round index lists only Richmond's rounds (no round 14: bye); round 1 is Richmond v "Opponent to be confirmed" |
| `richmond-rows-…` | Richmond's rows, home and away, one per round, venue-local times labelled "local time" |
| `unconfirmed-opponent-richmond-1440-light` | the unconfirmed opponent kept in the club view (italic label, TBC time, Venue TBC, "To be confirmed") |
| `west-coast-1440-light`, `west-coast-times-1440-light` | an interstate club's whole season (24 fixtures, 12 home, 12 away; its own unconfirmed opponent); Perth Stadium times stay venue-local "local time" (no zone guessed) |
| `unconfirmed-finals-1440-light`, `-390-dark` | finals with ladder-position labels both sides, Date known, time TBC, Venue TBC, "To be confirmed" (at 390 the status column is scrolled off to the right in some designs, e.g. Club Archive dark; the 1440 captures show it) |
| `completed-richmond-2026-…` (and `-rows-`) | 2026 club view: "Richmond: 23 fixtures, 11 home and 12 away"; every row "Played: Match result" linking to `/matches/<id>` |
| `empty-fitzroy-1440-light`, `-390-dark` | a known club with no fixture: "No 2027 fixture is recorded for Fitzroy.", "No fixtures to show", a link back to every club; breadcrumb "Club" |
| `empty-unknown-1440-light` | a hostile value: the generic "No club in the 2027 fixture matches that selection."; nothing echoed; no script ran |
| `mobile-rounds-all-390-light`, `mobile-rounds-richmond-390-light`, `mobile-round-jump-richmond-390-light` | phone round navigation, unfiltered and in a club view; a round link jumps within the club view |
| `keyboard-focus-select-1440-light` | the select with its visible focus ring after Tab |
| `seasons-index-fixture-only-1440-light`, `fixture-only-2028-1440-light` | decision D: `/seasons` leads to the 2028 fixture although 2028 has no season row, and the fixture page renders |
| `club-panel-richmond-1440-light`, `club-panel-west-coast-390-dark` | the club panel's "<Club>'s full <year> fixture · All clubs" links |

Design-specific notes from the review are under "Review notes" below.

## Review notes

All 120 images (30 per design) were reviewed, through per-design contact sheets made by `scripts/sheet.mjs`.

- **All designs**: the filter sits between the summary and the note, in each design's own type and colours (Stats Desk
  boxed panel, Footy Record cream card with condensed capitals, Club Archive serif card, Classic notice box); light and
  dark are both legible; the reset and status appear only in a club view; home and away counts add up to the total in
  every capture (Richmond 2027 24 = 13 + 11, Richmond 2026 23 = 11 + 12, West Coast 2027 24 = 12 + 12). Empty states
  keep the form, name the club or say nothing about the value, and link back to every club. The fixture-only 2028 line
  on `/seasons` and the 2028 page render in all four.
- **Phone (390)**: round chips wrap into a grid; tables scroll sideways within their frame (the scroll edge shadow
  shows), as the unfiltered page already did; the completed-row captures scroll the frame to the status column so the
  match link is in view. Stats Desk keeps its bottom tab bar over the page, unchanged.
- **Keyboard**: every design shows a visible focus ring on the select (captured), the submit and the reset (asserted by
  `keyboard: every filter control shows a visible focus indicator`).
- **Times**: every time is "local time"; no zone is shown, because no venue in the database carries one (decision C,
  `TIMEZONE.md`).
- **Synthetic artefacts, not defects**: 2027 sides are swapped from 2026 (so Richmond is "home" at Perth Stadium in
  round 4); the club panel says "Next 6 of 25 fixtures" for Richmond because the panel counts 2027 and 2028 fixtures
  together (Richmond has 24 in 2027 and 1 in the synthetic 2028 rounds), which is the existing panel behaviour.
- A highlighted round chip or table row in some captures is the pointer's hover position at capture time.

## Tests

See RETURN.md §4 for every command, count and exit code.
