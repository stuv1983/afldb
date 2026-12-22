# AFLDB-ISSUE-411 public AFL fixtures: visual and layout evidence (overnight 22-23 Dec 2026, Stream D)

**SYNTHETIC DATA.** Every fixture in these screenshots is a synthetic test row. The rows were written only to a private
isolated PostgreSQL copy on streamanator (`afldb_v2_d411app_test`, port 55660). That copy was a seeded tier S rebuild
(`AFLDB-FINAL-VALIDATION PASSED: 91 checks`) plus a synthetic 2027 seed, and nothing shared was touched.
- **Clubs and venues are real reference rows.** The pairings, dates and times are a generated round robin, not the 2027
  AFL draw.
- **Edge cases, all marked "(synthetic …)" where text is shown.** One cancelled row with a reason, one unmapped typed
  venue, one venue TBC, one time TBC, an unconfirmed undated row, an all-undated round, one void row (must not
  appear), labelled finals, and one played result (the first Round 1 fixture links its match).
- No production or DEV fixture record was read for this evidence.

## How it was produced

Each design was rendered from its own isolated production build:
- **Build.** `AFLDB_SITE_DESIGN=<design> npm run build`, through the build-time design resolver
  (`tools/build/resolve-site-design.ts`, source `env`), run under `isolated-pg run` against the private copy and the
  overnight `heavy.sh` semaphore.
- **Serving.** The standalone server listened on 127.0.0.1:3610 only.
- **Capture.** Chromium (Playwright 1.62) took viewport screenshots (not full page) at widths 360, 390, 430, 768,
  1024 and 1440. The height was 800 below 768 px and 900 from 768 px.
- **Colour scheme.** Light and dark come from `prefers-color-scheme`, with no stored theme.
- **Motion and consent.** `reducedMotion: 'reduce'` was set, and the consent banner was declined before capture.

File names are `<design>__<view>__<width>__<scheme>.png`. The views are:

| View | URL | What it shows |
|---|---|---|
| `fixtures` | `/seasons/2027/fixtures` | header, "Fixture as recorded", note, round index, first round |
| `round-4` | `/seasons/2027/fixtures#round-4` | anchor navigation to the round with the TBC, cancelled and unconfirmed rows |
| `club-panel` | `/clubs/adelaide` scrolled to "Upcoming fixtures" | the club panel |
| `empty` | `/seasons/2026/fixtures` | the empty state (season row, no fixtures) |
| `season-link` | `/seasons/2027` scrolled to the fixture link | the season page's link to the fixture |
| `keyboard-round-4` (1440 light) | after Tab to the "R4"/"Round 4" link and Enter | focus and anchor navigation by keyboard |

`<design>__checks.json` records, per screenshot:
- the HTTP status;
- `scrollWidth`/`clientWidth` for the document and body (`noHorizontalScroll`);
- the rendered design;
- the keyboard pass: Tabs needed to reach the round-4 link, its computed focus outline, the hash after Enter, and the
  target's top offset;
- content facts: TBC wording, the cancelled reason, the void row absent, no "12:00 am", the label present, played
  links, and the round links and tables.

## Scripts

`scripts/` holds the exact scripts that ran on streamanator. They need Node 22, an isolated-pg root and the overnight
`heavy.sh`; their paths are the overnight workspace's.
- `db.sh` builds the private cluster, the seeded base and its copies.
- `seed.mjs` is the synthetic seed; it refuses any database not named `afldb_v2_d411*_test`.
- `integ.sh` and `checks.sh` are the integration and DB-free checks.
- `build-shots.sh` and `shots.mjs` are the builds and captures; `seed-review.mts`, `build-shots-review.sh` and
  `shots-review.mjs` are the review RD recapture (below).

## Results

Builds: Classic, Footy Record and Stats Desk at `bbbee253`, Club Archive at `05604523`. `05604523` only changes the Club
Archive fixture tables (no "not rec." key); nothing in the other designs differs.

| Design | Screenshots | Horizontal page scroll | Non-200 | Keyboard: Tabs to "Round 4" link | Focus outline | Hash after Enter | Round 4 top after jump |
|---|---|---|---|---|---|---|---|
| Classic | 60 + 1 | 0 of 60 | 0 | 19 | solid 2px | `#round-4` | 80 px |
| Footy Record | 60 + 1 | 0 of 60 | 0 | 20 | solid 3px | `#round-4` | 80 px |
| Stats Desk | 60 + 1 | 0 of 60 | 0 | 25 | solid 3px | `#round-4` | 80 px |
| Club Archive | 60 + 1 | 0 of 60 | 0 | 21 | solid 3px | `#round-4` | 80 px |

The `round-4` view is a same-document (hash) navigation and is recorded as `same-document`, not as an HTTP status.

**Content facts.** Every design shows the same content facts at 1440 px:
- h1 "2027 AFL Fixture" (uppercase by CSS in Footy Record);
- "Fixture as recorded 1 Dec 2026";
- the "local time" label (no venue in the seeded base has a state);
- "Date TBC", "Venue TBC", and "Cancelled (Venue unavailable …)";
- the label "Winner of PF1";
- one played link, 10 round links and 10 tables.

The void row is absent and there is no "12:00 am". The cell-by-cell parity of the four designs is proven by
`tests/public-fixtures.test.ts`, not by these images.

Loopback HTTP status per build:
- `/seasons/2027/fixtures`, `/seasons/2026/fixtures` (empty state), `/seasons/2027`, `/clubs/adelaide` and
  `/seasons/1990/fixtures` (empty state) returned 200;
- `/seasons/2099/fixtures` (no season, no fixtures) returned 404.

**Known cosmetic limits (LOW, not fixed).**
- **Clipped status cells.** In Stats Desk and Club Archive the fixture table is wider than the design's content column
  at desktop widths. The long cancelled-with-reason status cell is reachable by the table's own focusable scroll
  region, never by page scroll.
- **Club panel dates.** The club panel's long date wraps to several lines in a narrow column on phones in Stats Desk
  and Club Archive.
- **Synthetic season row.** The synthetic `seasons` row for 2027 carries no match metadata, so `/seasons/2027` reads
  "— matches". That is seed data, not this change.


## Review RD recapture (23 Dec 2026): provider cancellations and the status cell

After review RD (M-1 provider reasons never public; L-1 status precedence) only the views those fixes change were
recaptured, in `screens-review/` (32 PNG + 4 `<design>__review-checks.json`). Same private database, plus
`scripts/seed-review.mts`: round 4's 7th and 8th rows became **provider** cancellations (`sources.key` `afl_api`)
carrying the AFL API writer's own strings from `transitionReason()`:
"AFL API status CANCELLED (provider match CD_M20270140406)" and
"abandoned: AFL API status ABANDONED (provider match CD_M20270140407)". The administrator's cancellation (row 4,
"Venue unavailable (synthetic test row)") is unchanged. Builds at `bad69f7a` (code as at `2e3695f9`), one per design,
through `heavy.sh` (`scripts/build-shots-review.sh`, `scripts/shots-review.mjs`).

- **Views:** `<design>__review-round-4__<390|1440>__<light|dark>.png` (the viewport at round 4) and
  `<design>__review-round-4-status__…png` (the round-4 section with its table scrolled to the right edge, so the
  Status column is in view).
- **Result, all four designs, 4/4 builds rc 0, 16/16 views HTTP 200, 0 horizontal page scroll:**
  - the administrator's row reads "Cancelled (Venue unavailable (synthetic test row))";
  - the provider rows read "Cancelled" and "Abandoned" alone;
  - neither the page text nor the served HTML (including the RSC payload) contains "AFL API status", "provider match"
    or the provider id;
  - no "Result recorded" anywhere on the page.
- **Seen in these captures (LOW, recorded as review L-4, not fixed):** at 390 px the Classic table shows Date, Time and
  Home only (Away, Venue and Status behind the table scroll). In Footy Record, Stats Desk and Club Archive the
  design's existing pinned Home column (the generic "date first, home pinned" match-table rule) stays in place when the
  table is scrolled to its end, so it covers the start of a long status cell at 390 px; the cell is readable at
  intermediate scroll positions.
