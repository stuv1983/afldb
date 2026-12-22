import 'server-only';

import { sql } from '@/db/client';
import { PLAYED_RESOLUTION_LATERAL } from '@/lib/fixtures/played';
import type { PublicFixtureRow } from '@/lib/fixtures/public';

/**
 * AFLDB-ISSUE-411: the PUBLIC fixture reader. Read-only, AFL only, and separate from the admin contract
 * (`admin-fixtures.ts` is the mutation module and is never imported by a public page).
 *
 * `fixtures` is a schedule table and nothing here derives a statistic from it: no ladder, club or player figure,
 * Brownlow count or Grid Solver answer reads this module (they all read `matches`). "Played" is the AFLDB-ISSUE-162
 * §18 read-time resolution, shared with the admin readers through `@/lib/fixtures/played`. AFLW fixtures live in
 * `staging_aflw` and are never read here.
 *
 * `void` rows are excluded in SQL: a row entered in error was never part of the schedule.
 */

const PUBLIC_FIXTURE_COLUMNS = `
  f.fixture_key AS "fixtureKey", f.season::int AS season,
  f.round_code AS "roundCode", f.round_number::int AS "roundNumber", f.round_type::text AS "roundType",
  f.match_date::text AS "matchDate", f.match_time AS "matchTime",
  v.slug AS "venueSlug", COALESCE(v.canonical_name, f.venue_raw) AS "venueName",
  v.state AS "venueState", v.country AS "venueCountry",
  f.home_club_id AS "homeClubId", hc.slug AS "homeClubSlug", hc.name AS "homeClubName",
  f.home_placeholder AS "homePlaceholder",
  f.away_club_id AS "awayClubId", ac.slug AS "awayClubSlug", ac.name AS "awayClubName",
  f.away_placeholder AS "awayPlaceholder",
  f.status AS status, f.status_reason AS "statusReason", f.confirmation AS confirmation,
  pl."exactCount", pl."exactMatchId", pl."swappedCount", pl."swappedMatchId",
  rr."roundResultCount"`;

const PUBLIC_FIXTURE_FROM = `
  FROM fixtures f
  LEFT JOIN clubs hc ON hc.id = f.home_club_id
  LEFT JOIN clubs ac ON ac.id = f.away_club_id
  LEFT JOIN venues v ON v.id = f.venue_id
  ${PLAYED_RESOLUTION_LATERAL}
  LEFT JOIN LATERAL (
    SELECT count(*)::int AS "roundResultCount"
      FROM matches m
     WHERE m.season = f.season AND m.round_code = f.round_code
  ) rr ON true`;

const PUBLIC_FIXTURE_ORDER = `
  ORDER BY f.season, f.round_number NULLS LAST, f.round_code,
           f.match_date NULLS LAST, f.match_time NULLS LAST, f.id`;

export type SeasonFixtures = {
  rows: PublicFixtureRow[];
  /**
   * The UTC calendar date (`YYYY-MM-DD`) of the latest stored change to any listed fixture
   * (`max(fixtures.updated_at)`), or null with no fixtures. The "as recorded" date; never a claim about the source.
   */
  recordedOn: string | null;
};

/** Every non-void fixture of one season with its played resolution. */
export async function getSeasonFixtures(season: number): Promise<SeasonFixtures> {
  const rows = await sql.unsafe(
    `SELECT ${PUBLIC_FIXTURE_COLUMNS}
     ${PUBLIC_FIXTURE_FROM}
      WHERE f.season = $1::smallint AND f.status <> 'void'
     ${PUBLIC_FIXTURE_ORDER}`,
    [season],
  ) as unknown as PublicFixtureRow[];
  const [stamp] = await sql<{ recordedOn: string | null }[]>`
    SELECT to_char(max(updated_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "recordedOn"
      FROM fixtures
     WHERE season = ${season}::smallint AND status <> 'void'
  `;
  return { rows, recordedOn: stamp?.recordedOn ?? null };
}

/** The number of non-void fixtures recorded for a season (the season page shows its link only when there are any). */
export async function getSeasonFixtureCount(season: number): Promise<number> {
  const [row] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM fixtures WHERE season = ${season}::smallint AND status <> 'void'
  `;
  return row?.count ?? 0;
}

/** Seasons with at least one non-void fixture (prerendered fixture pages). */
export async function listFixtureSeasons(): Promise<number[]> {
  const rows = await sql<{ season: number }[]>`
    SELECT DISTINCT season::int AS season FROM fixtures WHERE status <> 'void' ORDER BY season
  `;
  return rows.map((r) => r.season);
}

/**
 * The non-void fixtures naming one club in `fromSeason` or later, with their played resolution. The upcoming filter
 * (state, date, order, limit) is the pure `clubUpcomingPanel` in `@/lib/fixtures/public`, so it is unit-tested.
 */
export async function getClubFixtures(clubId: number, fromSeason: number): Promise<PublicFixtureRow[]> {
  return await sql.unsafe(
    `SELECT ${PUBLIC_FIXTURE_COLUMNS}
     ${PUBLIC_FIXTURE_FROM}
      WHERE (f.home_club_id = $1 OR f.away_club_id = $1)
        AND f.season >= $2::smallint
        AND f.status <> 'void'
     ${PUBLIC_FIXTURE_ORDER}`,
    [clubId, fromSeason],
  ) as unknown as PublicFixtureRow[];
}
