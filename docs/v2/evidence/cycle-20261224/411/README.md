# AFLDB-ISSUE-411 D-411-5, cycle 24 Dec 2026: postponed, cancelled and rescheduled fixtures (Stream F)

Branch `claude/c24-411` (base `4930000b`). Production was not contacted. DEV was read once, read-only, by the
`afldb_app` role with `default_transaction_read_only`; only counts were taken. Nothing was written to any shared
database, service or design setting. The one public AFL API GET (the 2025 season feed) is recorded in
`results/rescheduled-2025-evidence.txt`; the raw feed stays on the host and is not committed.

| Path | What it is |
|---|---|
| `results/dev-status-probe-ro.txt` | read-only DEV probe, counts only: provider statuses on stored match payloads, lifecycle words in payload text, fixture rows, AFLW staging statuses |
| `results/dev-feed-census-90-snapshots.json` | DEV's 90 retained 2026/2027 season feeds, counts only: statuses, `prematch_label` values, start/venue/round changes between snapshots |
| `results/public-2025-feed-census.json`, `results/rescheduled-2025-evidence.txt` | the public 2025 feed: the two "Rescheduled Match" records (the only reschedule evidence the provider carries) |
| `results/<design>-checks.json` | browser and HTTP checks per design (`scripts/shots-c24.mjs`) |
| `results/test-runs.txt` | DB-free suite, typecheck, lint gate and focused integration: counts and exit codes |
| `results/stage-writer.txt` | the real writer runs that produced the controlled fixtures (counts and the five Richmond rows) |
| `screens/` | screenshots: 4 designs × {1280, 390} × {light, dark}; mapping below |
| `scripts/` | everything that produced the above |

## Environment

- **Host and base.** Host `streamanator`, Node `v22.23.2`, private PostgreSQL 16 cluster `F/pg` (port 55935). The
  tier S seeded base was rebuilt from the tracked snapshots (`scripts/rebuild.sh`; `AFLDB-FINAL-VALIDATION PASSED: 91
  checks`), then DraftGuru bridge and import, then `ANALYZE` (docs/testing.md §4).
- **App database `afldb_v2_f411c24app_test`.** A copy of the base, built by `scripts/stage.sh`:
  - **2027 = the REAL writer on REAL data plus controlled changes.** `scripts/f411-stage.ts` runs
    `settleAflApiFixtureStage` on the committed authentic 2027 season feed
    (`tests/fixtures/afl_api/seasons/01-season-matches-2027.raw.json`). That gives 218 fixtures: 135 confirmed, 83 to be
    confirmed. Two SYNTHETIC follow-up feeds then change five Richmond fixtures, with POSTPONED and CANCELLED
    acknowledged for the run as D-229-3 requires:
    - R2 Gold Coast v Richmond: POSTPONED. Stays scheduled with date and time NULL and gets the `postponed:` marker.
    - R3 Geelong v Richmond: `utcStartTime` moved by one day, so `rescheduled: AFL API start changed`.
    - R4 Richmond v West Coast: `prematch_label` "Rescheduled Match", so `rescheduled: AFL API label …`.
    - R5 Richmond v North Melbourne: CANCELLED.
    - R6 Melbourne v Richmond: POSTPONED, then dated again 7 days later, so
      `rescheduled: AFL API dated again after postponement`.
    - A replay of the final feed changes nothing (`no_changes`).
    - Result: 1 postponed, 3 rescheduled, 1 cancelled, 83 unconfirmed.
  - **2026 = completed transitions (`scripts/seed-2026.sql`, SYNTHETIC).** One fixture per real 2026 match (218), so
    every fixture resolves to its played match. Richmond's R5 fixture carries the `rescheduled:` marker (rescheduled,
    then played). Richmond's R6 fixture carries the `postponed:` marker with its date cleared (postponed, then played in
    its round). Both must read "Played" with the match link.
- **Builds.** The design is selected **only in that disposable database** (`site_settings.site.frontend_design`). Each
  design gets a production build (`npm run build` through the cycle semaphore), served by the standalone server on
  `127.0.0.1:3800`. The build's statement timeout is 60 s (prerender only, shared host).

## Browser checks (`results/<design>-checks.json`, `scripts/shots-c24.mjs`)

**Classic 34/34, Footy Record 34/34, Stats Desk 34/34, Club Archive 34/34, 0 failed; every screenshot run rc 0.**
All four sets have the same check names. Classic, Footy Record and Stats Desk are the r2 runs and Club Archive is r1,
all with the final script. The r1 runs of the first three are superseded; their only failures were harness issues:

- Classic r1 hit a 30 s navigation timeout on the loaded host, and its panel expectation was wrong.
- Footy Record r1 hit a back/forward timing race. `scripts/history-probe.mjs` on the same build showed back and
  forward correct under both wait strategies, with the forward entry kept.

The script now waits for `load` and then a bounded network idle.

Each design is checked for:

- **No public reason or marker text.** HTML and the RSC payload of `/seasons/2027/fixtures` (all clubs and
  `?club=richmond`), `/seasons/2026/fixtures` (both), `/clubs/richmond` and `/seasons` contain none of `postponed:`,
  `rescheduled:`, "AFL API status/label/start/dated", "provider match", the synthetic seed's words or provider ids.
- **Entire competition, counted from the visible status cells at 1280.** 218 fixtures: Postponed 1, Rescheduled 3,
  Cancelled 1, To be confirmed 83, 130 scheduled. Round anchors 1–24 and the finals are present, and the Round 5 link
  moves to `#round-5`.
- **Richmond's season (preserved club filter).** The count line "Richmond: 23 fixtures, 12 home and 11 away" equals
  the rows shown, and home + away = total. The five controlled rows read Postponed 1, Rescheduled 3, Cancelled 1, and
  the postponed row shows "Date TBC" with no time. Richmond's 8 rounds whose date and time the provider has not
  confirmed read "To be confirmed", never "Postponed" (that check's name says "finals"; the 8 rows are later home and
  away rounds).
- **Completed transitions (2026).** All 23 Richmond fixtures read Played, including the rescheduled-then-played and
  postponed-then-played ones. None is upcoming. 23 distinct match links, a sample of 5 answers 200.
- **Club panel.** `/clubs/richmond` marks its 3 rescheduled fixtures "· Rescheduled" beside the date and lists no
  cancelled fixture. The undated postponed fixture sorts after the dated six, so it is not in this panel; the postponed
  tag in every design's panel is pinned by the unit render test.
- **URLs and history.** The form submit gives the shareable `?club=richmond` URL, back returns to all clubs, and
  forward returns to Richmond with its indicators. The shared URL opened fresh shows the same rows. An unknown club
  gives the empty state (200), and a blank selection redirects (307) to the cached page.
- **Layout.** There is no page-level horizontal scroll at 1280 or 390, light or dark. At 390 the round tables scroll
  sideways (existing behaviour, review L-4). The un-scrolled Status cell lies past the right edge: the check named "the
  Postponed status is rendered and inside the viewport width" only asserts a non-zero box, and its recorded x is 382
  at 390. The check "scrolled sideways, the Postponed status is inside the viewport" asserts it fully in view, and the
  `-status-390-*` images show it.

The fixtures feed nothing derived, at the database level: `results/derived-unchanged.txt` compares the seeded base with
the staged app database. Counts and row-hash sums are identical for matches, player_match_stats, club_seasons,
brownlow_round_votes, brownlow_season_votes and seasons; only `fixtures` differs (0 vs 436). Ladders are computed from
matches and club_seasons.

## Screenshot mapping

File names are `screens/<design>-<view>-<width>-<scheme>.png`. Designs: `classic`, `footy-record`, `stats-desk`,
`club-archive`. Each width × scheme is one of 1280-light, 1280-dark, 390-light, 390-dark.

| View | Page and position | What it shows |
|---|---|---|
| `richmond-2027-top` | `/seasons/2027/fixtures?club=richmond`, the filter | the preserved club filter, the count line "Richmond: 23 fixtures, 12 home and 11 away" and the first rounds |
| `richmond-2027-controlled` | same page, scrolled to the postponed row | R2 **Postponed** (Date TBC, TBC); R3, R4 **Rescheduled** at the new confirmed date and time; R5 **Cancelled**; R6 **Rescheduled** (dated again) |
| `richmond-2027-controlled-status` (390 only) | same, every round table scrolled to its end | the Status column of those rows on a phone |
| `richmond-2027-floating` | same page, round 20 | later rounds whose date and time the provider has not confirmed: "Date TBC", "TBC", "To be confirmed", never "Postponed" |
| `club-panel-richmond` | `/clubs/richmond`, Upcoming fixtures | "· Rescheduled" beside the date of the rescheduled fixtures; the cancelled one is not listed; the undated postponed one sorts after the dated six (unchanged ordering), and its tag is pinned per design by the unit render test |
| `richmond-2026-completed` | `/seasons/2026/fixtures?club=richmond`, round 5 | the rescheduled-then-played and postponed-then-played fixtures read **Played** with the match link |
| `richmond-2026-completed-status` (390 only) | same, tables scrolled to their end | "Played: Match result" on a phone |
| `all-clubs-2027-rescheduled` | `/seasons/2027/fixtures`, first rescheduled row | the whole competition, with the indicator in its round |
| `empty-selection` (1280-light, 390-light, 390-dark) | `/seasons/2027/fixtures?club=not-a-club` | the empty selection state with the way back to every club |
