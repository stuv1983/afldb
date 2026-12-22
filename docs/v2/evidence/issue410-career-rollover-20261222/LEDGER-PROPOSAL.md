# AFLDB-ISSUE-410: proposed tracking text (for the main session to consolidate)

Stream 410 did not edit `issues.md`, `IssuesIndex.md` or `CHANGELOG.md` (owner instruction, 22 Dec 2026). The main
session applies the text below, adjusting the merge commit, PR and DEV build once they exist.

Recommendation: **keep ISSUE-410 open after merge until the DEV visual check in the evidence README §8 has been done**,
then resolve with section B. The Linux validation, integration case and Playwright capture on an isolated copy are in
the README; the DEV check confirms the live render on real data, which §5 asks for before resolution.

## A. `issues.md` status line and new bullets (on merge, before the DEV check)

Replace the status line (`issues.md`, the ISSUE-410 entry, line beginning `**Open · Low · Frontend / player data`) with:

```text
**Open (implemented 22 Dec 2026, awaiting DEV check) · Low · Frontend / player data · opened 21 December 2026 (ISSUE-350 preparation). Implemented on `claude/issue-410-career-rollover` (stream 410 of the 22 Dec cycle); record: [docs/v2/evidence/issue410-career-rollover-20261222/README.md](docs/v2/evidence/issue410-career-rollover-20261222/README.md).**
```

Append these bullets after **Next:** (and replace the **Next:** bullet):

```text
- **Owner display policy (22 Dec 2026, binding):** calendar rollover never implies retirement; an opened season without matches never ends careers; verified list membership may establish current status; previous-season players are not automatically active; recorded playing years are distinguished from confirmed playing status; unknown status uses neutral wording; history is preserved; no retirement or delisting dates are fabricated; gaps and multiple stints are preserved; no manually maintained exception list.
- **Implemented (22 Dec 2026):** one pure, clock-free rule, `playerCareerStatus` (`src/lib/player-career-status.ts`), used by the profile in all four designs (Classic `src/app/players/[slug]/page.tsx`; Footy Record, Stats Desk, Club Archive `src/components/site-design/*/pages/PlayerProfile.tsx` via the `careerStatus` prop that replaces `stillPlaying`). Recorded years are ALWAYS the closed span of seasons with a match ("2018–2026"); status is a separate phrase. Reference season R = `max(matches.season)` (never `max(seasons.year)`); open season = R+1 when R's `seasons.status` is `complete`, else R. First match wins: (1) a `season_list_members` row for a season >= the open season -> "Listed with <club> for <season>" (earliest such season); (2) R in progress and the player's final season is R -> "Played in R (season in progress)"; (3) final season = open-1 -> "<open> status not recorded"; (4) otherwise no status phrase. Zero-game notice: "This player is listed with <club> for <season> and has yet to make their senior VFL/AFL match debut." only with a membership, else "No senior VFL/AFL match is recorded for this player." (replaces the unsourced "currently listed or drafted"). Inputs: `getPlayerCareerStatusInputs` (`src/db/queries/players.ts`). The page no longer reads the clock. AFLW unchanged (`formatSpanLabel`, no clock, no status). Lede, meta and JSON-LD keep their closed span (no status claim).
- **Review:** one afldb-reviewer pass, PASS-WITH-FINDINGS: F-001 MED (a membership only in max(list season) let a later season's row hide the open season's) fixed in the same branch (per-season memberships); F-002 LOW (list mutations do not revalidate the profile) accepted as the 3600 s ISR bound and the admin actions comment corrected; F-003 LOW (conditional integration assertion, unproven app-role claim) fixed; F-004/F-005 INFO. Owner question recorded below.
- **Validation (22 Dec 2026):** see the record §6 (Linux Node 22 on streamanator, isolated PostgreSQL 16 cluster, seeded base): focused unit suites, `tests/integration/admin-season-lists.test.ts`, typecheck, lint gate, production `next build`, full DB-free suite; Windows iteration runs. Visual: Playwright capture of four designs at 1280x800 and 390x844 on an isolated copy (record §7).
- **Next:** after merge and the single DEV deploy, run the DEV checks in record §8; then resolve.
```

## B. `issues.md` resolution (after the DEV check passes)

Status line:

```text
**RESOLVED <date> · Low · Frontend / player data · opened 21 December 2026. Merged in PR #<n> (`<sha>`), DEV build `<build id>`. Record: [docs/v2/evidence/issue410-career-rollover-20261222/README.md](docs/v2/evidence/issue410-career-rollover-20261222/README.md).**
```

Add:

```text
- **Root cause:** `stillPlaying = finalSeason >= new Date().getUTCFullYear()` made a calendar date, not data, decide whether a career was shown as ongoing.
- **Fix:** see "Implemented" above; the status line is derived from data only and is byte-identical across 2026-12-31T12:59:59Z, 13:00Z (AEST/AEDT midnight), 23:59:59Z, 2027-01-01T00:00Z and 2027-02-15 for the same data.
- **Validation:** record §6-§8, plus the DEV check on <date> (<slugs checked>).
- **Follow-up:** none required. Optional, not tracked: per-player revalidation on season-list mutations (F-002).
```

## C. `IssuesIndex.md`

On merge (before the DEV check), replace the 410 row (line ~189) with:

```text
| 410 | **Implemented 22 Dec (Low, Frontend / player data), awaiting DEV check:** the profile's career years are now always the closed span of seasons played, with a separate data-derived status phrase (list membership, season in progress, or "<season> status not recorded"); no clock anywhere; all four designs; AFLW unchanged. **Next:** DEV checks in `docs/v2/evidence/issue410-career-rollover-20261222/README.md` §8, then resolve. |
```

and in the dated-checks line (~55) replace "410 before or soon after 1 Jan 2027 (the career-span flip at 2027-01-01T00:00Z)" with "410 DEV check after the merge (must be live before 2027-01-01T00:00Z to avoid the old flip)".

On resolution: remove the 410 row, the dated-checks mention and the Open Issues table row (`issues.md` line ~109).

`issues.md` Open Issues table row (line ~109), on merge:

```text
| AFLDB-ISSUE-410 | Player profile career span closes at the calendar-year rollover (AFL); no authoritative active/retired signal | Low | Frontend / player data | Implemented 22 Dec; awaiting DEV check | DEV checks per the record §8, then resolve |
```

## D. `CHANGELOG.md` (Unreleased)

```text
### Player profiles: career years from data, never the calendar (ISSUE-410) (22 December 2026)

- The AFL player profile no longer decides "still playing" from the wall clock. Previously every player whose last match
  was in 2026 switched from "2018–" to "2018–2026" at 2027-01-01T00:00Z (11:00 AEDT), in all four designs.
- Career years are now always the closed span of seasons with a recorded match. A separate status phrase comes only from
  data: "Listed with <club> for <season>" (verified `season_list_members`), "Played in <season> (season in progress)",
  or the neutral "<season> status not recorded". Nothing is ever labelled retired or delisted, and no date is invented.
- One shared, pure rule (`src/lib/player-career-status.ts`) serves Classic, Footy Record, Stats Desk and Club Archive.
  The zero-game notice now states only what the data records. AFLW profiles are unchanged.
```

## E. Owner question to record (not blocking)

A player listed for 2027 who retires during 2027 keeps "Listed with <club> for 2027" until an admin removes the
membership (removal is the existing audited DELETE). The rule treats a list row as a season-scoped statement of record.
Owner to confirm that this is acceptable, or ask for a follow-up (no data source for mid-season retirement exists).
