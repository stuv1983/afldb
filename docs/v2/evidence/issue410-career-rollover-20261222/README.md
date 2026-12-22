# AFLDB-ISSUE-410: player career years and status from data, never the calendar (22 Dec 2026)

Stream 410 of the 22 Dec 2026 development cycle. Branch `claude/issue-410-career-rollover` from origin/main `57cbbc35`
(worktree `D:\dev\afldb-issue-410`). Nothing was pushed, merged or deployed by this stream; `afldb_dev` was read once,
read-only; production was not touched. Tracking text for the main session: [LEDGER-PROPOSAL.md](LEDGER-PROPOSAL.md).

## 1. Defect

`src/app/players/[slug]/page.tsx` (at `57cbbc35`) decided "still playing" with
`finalSeason >= new Date().getUTCFullYear()`. `formatSpan(from, to, ongoing)` then printed "2018–" (ongoing) or
"2018–2026". At 2027-01-01T00:00Z (11:00 AEDT) every player whose last match was in 2026 flipped to a closed span in
all four designs, once the page's ISR window (3600 s) expired. Players who retired or were delisted during 2026 showed
"2018–" until then. The zero-game notice claimed "currently listed or drafted" without a source.

## 2. Evidence inventory: what the database can and cannot say

Read from source and migrations, with shapes confirmed by one read-only `afldb_dev` query (role `afldb_app`,
`default_transaction_read_only=on`, `BEGIN READ ONLY ... ROLLBACK`, 22 Dec 2026).

| Question | Authoritative evidence | Where | Notes |
|---|---|---|---|
| Most recent senior appearance | Yes: matches played | `matches` (completed matches only: scores and result NOT NULL), `player_career_stats.final_season`, `player_club_season_stats` | Derived from matches; a season, not a date, is what the profile uses. |
| Current list membership | Yes from 2027 only, manual | `season_list_members` (migration 096): `UNIQUE (season, player_id)`, `FIRST_LIST_SEASON = 2027`, app-readable via `grant_app_read` | Admin-written. DEV: 4 rows, season 2027, one club (Adelaide) of 18, so lists are incomplete. |
| Retirement | **None** | — | 096 has no status column by design; "retired" is the absence of a membership, which incomplete lists cannot prove. |
| Delisting | **None** | — | Same as retirement; a removal is an audited DELETE with no reason or date. |
| Club transfers | Yes, as played history and, from 2027, as list membership | `player_clubs`, `player_club_season_stats`; `season_list_members.origin = 'transferred'` | The profile's club cards already show played-for history. |
| Missed an entire season | Yes, derivable | `player_club_season_stats` seasons vs the debut–final span | Gaps are kept: years stay the outer span; the seasons table shows the gap. |
| Listed, not yet debuted | Only with a membership | 0 games + `season_list_members` row | DEV: 2 players with 0 games (2025 draftees), neither listed. |
| Returning player | Only with a membership | a membership for the open season after a gap | Otherwise indistinguishable from retired. |
| Unknown status | The default | — | Neutral wording, never "retired", "delisted" or "active". |

`afldb_dev` shape, 22 Dec 2026: max match season 2026 (`complete`, completed 2026-09-26); `max(seasons.year)` 2026
(DEV has no 2027 row); 13,365 players; 669 with final season 2026; 113 with final season 2025.
`staging_aflw.seasons`: 2026 (ordinal 11) has 2 matches played and no Grand Final; 2025 complete.

## 3. The rule (single, shared, pure, clock-free)

`playerCareerStatus(player, inputs)` in `src/lib/player-career-status.ts`. Inputs come from
`getPlayerCareerStatusInputs(playerId)` in `src/db/queries/players.ts`:

- reference season R = `max(matches.season)`, never `max(seasons.year)` (an opened, empty 2027 row never moves it);
- `referenceSeasonComplete` = R's `seasons.status = 'complete'` (maintained by `rebuild_derived.py` and
  `recomputeSeasonMetadata`: complete once a decisive Grand Final exists);
- `memberships` = the player's own `season_list_members` rows for seasons >= R, each with its club.

Open season O = R+1 when R is complete, else R. **Years** = `formatSpan(debut, final)`, always closed ("—" with no
match). **Status**, first match wins:

| # | Condition | Kind | Text |
|---|---|---|---|
| 1 | a membership for a season >= O (the earliest is named) | `listed` | Listed with {club} for {season} |
| 2 | R in progress and final season = R | `in-season` | Played in {R} (season in progress) |
| 3 | final season = O-1 | `unknown` | {O} status not recorded |
| 4 | otherwise | none | (no status phrase; recorded years only) |

Zero-game notice (games = 0): rule 1 holds -> "This player is listed with {club} for {season} and has yet to make their
senior VFL/AFL match debut."; otherwise "No senior VFL/AFL match is recorded for this player." The 0-game lede reads
"{name} has no senior VFL/AFL match on record."

Policy mapping: years never imply an ongoing career and status never implies retirement (no "retired", "delisted",
"former", "ended" or "inactive" wording anywhere, tested); an opened season without matches changes nothing (R comes
from `matches`); only verified list membership establishes current status; a previous-season player is "status not
recorded", never active; no dates; gaps and stints are untouched (outer span plus the seasons table); no exception list.

### Decision table per design

The rule is computed once in the page (`careerStatus`) and passed to every design, so the table is identical in all
four. Where each design renders it:

| Design | Years | Status | Zero-game notice |
|---|---|---|---|
| Classic | subtitle `<span data-career-years>` (`page.tsx`) | ` · <span data-career-status={kind}>` | `debutNote` paragraph |
| Footy Record | kicker `data-career-years` | kicker `data-career-status` | `debutNote` notice |
| Stats Desk | subline `data-career-years` | subline `data-career-status` | `debutNote` notice |
| Club Archive | kicker "Person · Player · {years}" and clubline `data-career-years` | clubline `data-career-status` | `debutNote` notice |

AFL cases (identical in all four designs; R = 2026 complete unless stated):

| Case | Years | Status |
|---|---|---|
| 2026 player, no lists | 2018–2026 | 2027 status not recorded |
| 2026 player listed for 2027 | 2018–2026 | Listed with Adelaide for 2027 |
| 2026 player missing from incomplete 2027 lists | 2018–2026 | 2027 status not recorded |
| club transfer, 2027 membership at the new club | 2008–2026 | Listed with Geelong for 2027 |
| returning (last played 2024), listed for 2027 | 2015–2024 | Listed with Carlton for 2027 |
| missed 2026 (last played 2025), unlisted | 2007–2025 | none |
| historical | 1965–1983 | none |
| listed for 2027 and 2028 | 2018–2026 | Listed with Adelaide for 2027 |
| 0 games, listed for 2027 | — | Listed with {club} for 2027, plus the listed debut notice |
| 0 games, unlisted | — | none, plus "No senior VFL/AFL match is recorded for this player." |
| R = 2027 in progress, played in 2027 | 2018–2027 | Played in 2027 (season in progress) |
| R = 2027 in progress, 2026 player not yet played, unlisted | 2018–2026 | 2027 status not recorded |
| R = 2027 in progress, listed, not yet played | 2018–2026 | Listed with Adelaide for 2027 |
| R = 2027 complete, only 2027 lists | 2018–2027 | 2028 status not recorded |
| R = 2026 in progress (before its Grand Final) | 2018–2026 | Played in 2026 (season in progress) |

AFLW: unchanged. `formatSpanLabel` has no clock and no status; a 2026 AFLW player renders "2017–2026" with no status
wording, identical from 2026-12-31T12:59:59Z to 2027-07-31; the dual 2022 seasons render as season labels ("Season
Six–Season Seven"). AFLW profiles never call the AFL rule.

## 4. Before and after

| Moment (same data) | Before (`57cbbc35`) | After |
|---|---|---|
| 31 Dec 2026, 2026 player | "2018–" (implies still playing) | "2018–2026 · 2027 status not recorded" |
| 1 Jan 2027 00:00Z on (11:00 AEDT, after ISR) | "2018–2026" (implies finished) | unchanged: "2018–2026 · 2027 status not recorded" |
| pre-season, 2027 seasons row with 0 matches | as the calendar dictates | unchanged (R stays 2026) |
| player listed for 2027 (e.g. DEV Adelaide rows) | as the calendar dictates | "2018–2026 · Listed with Adelaide for 2027" |
| first 2027 match loaded, player played | "2018–" | "2018–2027 · Played in 2027 (season in progress)" |
| first 2027 match loaded, 2026 player yet to play | "2018–2026" | "2018–2026 · 2027 status not recorded" (or "Listed with …") |
| player retired mid-2026 | "2018–" until 1 Jan | "2018–2026 · 2027 status not recorded" (no false "ongoing") |
| 0-game 2025 draftee | "currently listed or drafted" (unsourced) | "No senior VFL/AFL match is recorded for this player." (or the listed notice) |

## 5. Files changed

Code (`a7b75aeb`, `234d4d9b`, and the comment in the evidence commit):
`src/lib/player-career-status.ts` (new), `src/db/queries/players.ts`, `src/app/players/[slug]/page.tsx`,
`src/components/site-design/pages/types.ts`, `src/components/site-design/{club-archive,footy-record,stats-desk}/pages/PlayerProfile.tsx`,
`src/app/admin/season-lists/actions.ts` (comment only, review F-002).

Tests (`71ab5dca`, `234d4d9b`): `tests/format.test.ts`, `tests/site-design-parity.test.ts`,
`tests/site-design-parity/career-status-cases.ts` (new), `tests/site-design-parity/state.ts`,
`tests/site-design-parity/fixtures-player.ts`, `tests/coach-profile-route.test.ts`,
`tests/integration/admin-season-lists.test.ts`.

Regression coverage: the 18-case decision table, closed spans, wording bans, `openSeason`, a no-clock source guard
(`tests/format.test.ts`); per design, eight profile cases read through the `data-career-*` hooks, and byte-identical
page HTML at 2026-12-31T12:59:59Z, 13:00:00Z (AEST/AEDT midnight), 23:59:59Z, 2027-01-01T00:00:00Z and 2027-02-15 with
a fake clock; AFLW 2026 player across Jan–Jul 2027 and the dual 2022 seasons (`tests/site-design-parity/career-status-cases.ts`);
the DB-backed inputs on the seeded base (`tests/integration/admin-season-lists.test.ts`).

## 6. Validation

**Authoritative: Linux, Node v22.23.2**, streamanator, disposable workspace
`/mnt/ssd/afldb-c1222-410-20261222T013014Z` (shallow fetch of `57cbbc35`, then the branch commits by git bundle;
`git status --porcelain` empty; head `234d4d9b`), `npm ci` exit 0, `.venv` from `python-runtime.requirements.txt`
(psycopg 3.3.4), snapshots copied by name per docs/testing.md (no withheld inputs). Isolated PostgreSQL 16 cluster
`afldb_v2_isolated` on 127.0.0.1:55510 (root `<workspace>-pg`). Seeded base `afldb_v2_c410base_test`:
`tools/db/rebuild-test.ts --target isolated` (exit 0, "Rebuild complete."), the DraftGuru bridge (3,559 bridge,
1,493 unmatched) and ANALYZE, 01:33–01:43Z. Every DB command ran through `tools/v2/isolated-pg.ts run`, which supplies
the DSNs by environment (none on a command line).

| # | Command | Environment | Result | Exit |
|---|---|---|---|---|
| 1 | `npm run test:preflight` | Linux, no DB | READY | 0 |
| 2 | `node node_modules/vitest/vitest.mjs run tests/format.test.ts tests/site-design-parity.test.ts tests/coach-profile-route.test.ts tests/seo.test.ts tests/site-design.test.ts` | Linux, no DB | 5 files; **2040 passed**, 0 failed, 0 skipped (47 s) | 0 |
| 3 | `npm run typecheck` | Linux | passed (148 s) | 0 |
| 4 | `npm run lint:gate` | Linux | PASSED: 338 errors in 43 files = ratchet baseline (existing debt; no new) | 0 |
| 5 | `isolated-pg run afldb_v2_c410it_test -- npm run test:preflight -- --expect-base seeded` (copy of the seeded base) | Linux, isolated cluster | READY (0 blockers, 0 warnings) | 0 |
| 6 | `isolated-pg run afldb_v2_c410it_test -- node node_modules/vitest/vitest.mjs run tests/integration/admin-season-lists.test.ts` | Linux, isolated cluster, seeded copy | 1 file; **43 passed**, 0 failed, 0 skipped (includes the ISSUE-410 case) | 0 |
| 7 | `isolated-pg run afldb_v2_c410build_test -- env AFLDB_BASE_URL=http://127.0.0.1:3410 npm run build` (production `next build`, design `classic` from the default, app role reads during prerender) | Linux, isolated cluster | compiled; 1519/1519 static pages; standalone bundle ready (266 s) | 0 |
| 8 | `npm run test:unit` (full DB-free suite) | Linux, no DB | 219 files passed, 1 skipped; **14,610 passed, 0 failed, 24 skipped** (796 s) | 0 |

The 24 skips and the one skipped file are the suite's standing DB-free skips (ISSUE-412 baseline: 14,528 passed /
0 failed / 24 skipped at `faef8899`; the difference is tests added since, including this change's).

Windows (Node 26, iteration only, not authoritative), at `234d4d9b`: the same five focused files 2040/2040 passed
(exit 0); `npm run typecheck` exit 0; `npm run lint:gate` PASSED, 338 in 43 (exit 0).

The comment-only change to `src/app/admin/season-lists/actions.ts` (review F-002) landed after these runs, in the
evidence commit; it changes no code.

## 7. Visual evidence

**Captured (Playwright, `playwright-core` 1.62.1, bundled Chromium, headless) on streamanator at `234d4d9b`, 22 Dec
2026 02:14–02:17Z.** One `next dev` per design (`AFLDB_SITE_DESIGN=<design>`, non-build phase, so no readiness flag or
stored selection was read or changed), bound to 127.0.0.1:3410, against a disposable copy `afldb_v2_c410vis_test` of the
seeded base. Two 2027 memberships were inserted **in that copy only** (`visual/prep.sql`, source `manual_admin_edit`,
the player's last played club, else Adelaide); the copy was dropped afterwards. Seeded base state: reference season
2026 `complete`, `max(seasons.year)` 2027 with 0 matches (the pre-season state). Viewports 1280×800 (desktop) and
390×844 (mobile). 48 screenshots plus the rendered `data-career-*` text per page: `visual/<design>.json`,
`visual/<design>-<viewport>-<category>.png`.

| Category (seeded-base slug) | All four designs, both viewports: years · status | HTTP |
|---|---|---|
| listed (`scott-pendlebury-11797`, 2027 row inserted) | 2006–2026 · Listed with Collingwood for 2027 | 200 |
| unknown (`patrick-dangerfield-10311`, transfer Adelaide→Geelong) | 2008–2026 · 2027 status not recorded | 200 |
| missed 2026 (`travis-boak-12889`) | 2007–2025 · (none) | 200 |
| historical (`kevin-bartlett-8230`) | 1965–1983 · (none) | 200 |
| 0 games, listed (`riley-onley-13365`, 2027 row inserted) | — · Listed with Adelaide for 2027, plus the listed debut notice | 200 |
| 0 games, unlisted (`fred-rodriguez-13364`) | — · (none), plus "No senior VFL/AFL match is recorded for this player." | 200 |

Checklist, every page: exactly one years element; status kind and text as the decision table; no open span; no
"retired", "delisted" or "currently listed or drafted" anywhere in `<main>` (`forbidden: false` in all 48 records);
header layout intact at both widths (inspected: Classic desktop listed, Footy Record desktop unknown, Club Archive
mobile 0-game listed, Stats Desk mobile 0-game unlisted). The in-season state ("Played in 2027 (season in progress)")
was not captured (it needs a 2027 match in progress); it is covered by the parity renders of the real page in all four
designs.

Pre-existing, not changed by this issue: Club Archive's clubline starts with " · " when a player has no club (0-game
players), as it did at `57cbbc35`; visible in `club-archive-*-zero-game-*.png`. Recorded as a finding (INFO), not fixed.

**VISUAL: VERIFIED on the isolated copy** for the six states above. The live DEV render on real data remains for §8.

## 8. DEV checks for the main session (after the single DEV deploy)

DEV on 22 Dec 2026 (read-only query): 2026 is the reference season and `complete`; there is no 2027 `seasons` row;
four 2027 memberships exist, all Adelaide. After the merge and the single DEV deploy, open each `/players/<slug>` on
DEV at desktop and mobile width. Classic is the live design; check the other three only through the existing owner
preview, if the owner chooses (this stream enabled no admin account and changed no readiness flag or design
selection). Expect, in every design:

| Category | Slugs (DEV) | Years | Status |
|---|---|---|---|
| listed for 2027 | `jordan-dawson-7826`, `rory-laird-11386`, `izak-rankine-6113`, `jake-soligo-6693` | their closed span ending 2026 | Listed with Adelaide for 2027 |
| 2026 player, unlisted (long career) | `scott-pendlebury-11724`, `steele-sidebottom-11982` | e.g. 2006–2026 | 2027 status not recorded |
| club transfer, unlisted | `patrick-dangerfield-10244`, `jack-darling-6219` | closed span ending 2026 | 2027 status not recorded |
| gaps / multiple stints | `corey-wagner-3064`, `lincoln-mccarthy-8817`, `flynn-perez-4284` | outer span (gap seasons absent from the seasons table) | per final season (2026 -> not recorded) |
| debut 2026, single season | `jagga-smith-13290`, `michael-sellwood-13354` | 2026 | 2027 status not recorded |
| missed 2026 (final 2025) | `travis-boak-12808`, `todd-goldstein-12457` | closed span ending 2025 | none |
| historical | `kevin-bartlett-8193` | 1965–1983 | none |
| 0 games, unlisted (2025 draftees) | `fred-rodriguez-13364`, `riley-onley-13365` | — | none; notice "No senior VFL/AFL match is recorded for this player." |

Fail if any profile shows an open span ("2018–" with nothing after the dash), "retired", "delisted" or "currently listed
or drafted". After 2027-01-01T00:00Z the same pages must read identically (no deploy needed to prove it; the parity
suite proves byte-identity with a fake clock). An AFLW profile (any `/aflw/players/<slug>` for a 2026 player) must be
unchanged from before the deploy.

## 9. Review

One afldb-reviewer pass on `57cbbc35..71ab5dca`: **PASS-WITH-FINDINGS**, no CRIT or HIGH. Condensed return:
[REVIEW-RETURN.md](REVIEW-RETURN.md) (also in the gitignored `.phaneslight/returns/c1222-410/`). Per the owner's "one
reviewer pass per distinct artefact", the F-001 fix was not re-reviewed; the main session's combined review covers the
final diff.

| ID | Grade | Finding | Disposition |
|---|---|---|---|
| F-001 | MED | Membership read only at `max(season_list_members.season)`: one row for a later administrable season (2028) turned every 2027 member to "2027 status not recorded" | Fixed in `234d4d9b`: per-season memberships, earliest >= open season; unit and integration cases added |
| F-002 | LOW | List mutations return `revalidatePaths: []`; profile status stale up to 3600 s after add/remove/transfer | Accepted as the ISR bound; the false "no public consumer" comment corrected |
| F-003 | LOW | Integration assertion conditional; "app role" claim unproven | Fixed: precondition asserted; claim reworded (the app grant is exercised by the production build's prerender) |
| F-004 | INFO | Lede/meta/JSON-LD keep the closed span; no status claim | No action |
| F-005 | INFO | "matches holds completed matches only" asserted, not enforced; `clubSlug` unused | No action (degrades neutrally) |

Owner question (not blocking): a player listed for 2027 who retires mid-2027 keeps "Listed with {club} for 2027" until
an admin removes the row. Recorded in LEDGER-PROPOSAL §E.

## 10. Procedure notes

- The Visual Evidence declaration (§15) was made after the UI edit, not before: viewports 1280×800 and 390×844; the
  player profile header in Classic, Footy Record, Stats Desk and Club Archive; states listed, unknown, none
  (historical, missed season), zero-game listed and zero-game unlisted; reference design: the current design pages.
- No `afldb-closure` pass was dispatched: the owner limited this stream to one review pass, and the main session runs
  the consolidated validation and combined review. The Linux runs in §6 were re-run independently of the Windows loop.
- Scripts used on streamanator are in [scripts/](scripts/) (`c410-validate.sh`, `c410-vis.sh`, `c410-capture.mjs`).
  Two visual attempts failed before the third succeeded (psql without PG* variables under `isolated-pg run`; then
  player URLs missing the `-<id>` suffix, so every page was 404); neither reached a page render.
- A quoting mistake in an early SSH command created an empty directory named " " in `/home/arm`; it was removed
  (`rmdir`, empty, created by this stream).
