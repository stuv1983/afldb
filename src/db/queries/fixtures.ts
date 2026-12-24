import 'server-only';

import { sql } from '@/db/client';
import {
  MATCH_IDENTITY_SELECT, PLAYED_RESOLUTION_LATERAL, PROVIDER_MATCH_SOURCE_KEY, fixtureIdentityEvidence,
  type MatchIdentityFact,
} from '@/lib/fixtures/played';
import type { PublicFixtureRow } from '@/lib/fixtures/public';

/**
 * AFLDB-ISSUE-411: the PUBLIC fixture reader. Read-only, AFL only, and separate from the admin contract
 * (`admin-fixtures.ts` is the mutation module and is never imported by a public page).
 *
 * AFLDB-ISSUE-429: a fixture binds to its result by provider match id first. The season's results are read ONCE as
 * identity facts and matched in memory; the provider ids are dropped before a row leaves this module, so none reaches a
 * public page or its RSC payload.
 *
 * `fixtures` is a schedule table and nothing here derives a statistic from it: no ladder, club or player figure,
 * Brownlow count or Grid Solver answer reads this module (they all read `matches`). "Played" is the AFLDB-ISSUE-162
 * §18 read-time resolution, shared with the admin readers through `@/lib/fixtures/played`. AFLW fixtures live in
 * `staging_aflw` and are never read here.
 *
 * `void` rows are excluded in SQL: a row entered in error was never part of the schedule.
 *
 * `fixtures.status_reason` is never selected (owner decision B, 23 Dec 2026 evening: no free-text cancellation reason is
 * public). Only booleans leave the database, so a reason cannot reach a public page, its RSC payload or its metadata
 * by any later presentation change:
 * - `abandoned`: the AFL API writer's `abandoned:` marker on a cancelled row;
 * - `postponed` / `rescheduled` (AFLDB-ISSUE-411 D-411-5, owner 24 Dec 2026): the writer's `postponed:` and
 *   `rescheduled:` markers on a SCHEDULED row. Only the AFL API fixture writer stores a reason on a scheduled row (the
 *   admin contract writes one only on cancel and void, and reinstating clears it), so neither is ever inferred from a
 *   missing date, time, venue or participant.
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
  f.status AS status, f.confirmation AS confirmation,
  (f.status = 'cancelled' AND COALESCE(f.status_reason ~* '^[[:space:]]*abandoned:', false)) AS abandoned,
  (f.status = 'scheduled' AND COALESCE(f.status_reason ~* '^[[:space:]]*postponed:', false)) AS postponed,
  (f.status = 'scheduled' AND f.match_date IS NOT NULL
     AND COALESCE(f.status_reason ~* '^[[:space:]]*rescheduled:', false)) AS rescheduled,
  pl."exactCount", pl."exactMatchId", pl."swappedCount", pl."swappedMatchId",
  CASE WHEN f.source_id = (SELECT id FROM sources WHERE key = '${PROVIDER_MATCH_SOURCE_KEY}') THEN f.source_record_id END AS "providerMatchId"`;

const PUBLIC_FIXTURE_FROM = `
  FROM fixtures f
  LEFT JOIN clubs hc ON hc.id = f.home_club_id
  LEFT JOIN clubs ac ON ac.id = f.away_club_id
  LEFT JOIN venues v ON v.id = f.venue_id
  ${PLAYED_RESOLUTION_LATERAL}`;

const PUBLIC_FIXTURE_ORDER = `
  ORDER BY f.season, f.round_number NULLS LAST, f.round_code,
           f.match_date NULLS LAST, f.match_time NULLS LAST, f.id`;

type RawPublicFixtureRow = PublicFixtureRow & { providerMatchId: string | null };

/**
 * Attaches the provider-match-id evidence (`@/lib/fixtures/played`) and drops the provider id itself. `rows` must hold
 * every non-void fixture of each pair and season it names, which both readers below guarantee.
 */
function withIdentity(rows: readonly RawPublicFixtureRow[], matches: readonly MatchIdentityFact[]): PublicFixtureRow[] {
  const evidence = fixtureIdentityEvidence(rows, matches);
  return rows.map((raw) => {
    const row: PublicFixtureRow & { providerMatchId?: string | null } = { ...raw, identity: evidence.get(raw.fixtureKey) ?? null };
    delete row.providerMatchId;
    return row;
  });
}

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
  ) as unknown as RawPublicFixtureRow[];
  const matches = rows.length === 0 ? [] : await sql.unsafe(
    `${MATCH_IDENTITY_SELECT} WHERE m.season = $1::smallint ORDER BY m.id`, [season],
  ) as unknown as MatchIdentityFact[];
  const [stamp] = await sql<{ recordedOn: string | null }[]>`
    SELECT to_char(max(updated_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "recordedOn"
      FROM fixtures
     WHERE season = ${season}::smallint AND status <> 'void'
  `;
  return { rows: withIdentity(rows, matches), recordedOn: stamp?.recordedOn ?? null };
}

/** The number of non-void fixtures recorded for a season (the season page shows its link only when there are any). */
export async function getSeasonFixtureCount(season: number): Promise<number> {
  const [row] = await sql<{ count: number }[]>`
    SELECT count(*)::int AS count FROM fixtures WHERE season = ${season}::smallint AND status <> 'void'
  `;
  return row?.count ?? 0;
}

/**
 * Seasons with a recorded (non-void) fixture but no `seasons` row yet, with their fixture count, ascending. Such a season
 * has a fixture page but no season page to link it (D-411-6), so `/seasons` links it instead (owner decision D,
 * 23 Dec 2026 evening: the fixture is discoverable from navigation before the season summary exists).
 */
export async function listFixtureSeasonsWithoutSummary(): Promise<{ season: number; count: number }[]> {
  return await sql<{ season: number; count: number }[]>`
    SELECT f.season::int AS season, count(*)::int AS count
      FROM fixtures f
     WHERE f.status <> 'void'
       AND NOT EXISTS (SELECT 1 FROM seasons s WHERE s.year = f.season)
     GROUP BY f.season
     ORDER BY f.season
  `;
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
  const rows = await sql.unsafe(
    `SELECT ${PUBLIC_FIXTURE_COLUMNS}
     ${PUBLIC_FIXTURE_FROM}
      WHERE (f.home_club_id = $1 OR f.away_club_id = $1)
        AND f.season >= $2::smallint
        AND f.status <> 'void'
     ${PUBLIC_FIXTURE_ORDER}`,
    [clubId, fromSeason],
  ) as unknown as RawPublicFixtureRow[];
  // Every result of those seasons, not only the club's: an id held by other clubs' result is evidence too.
  const matches = rows.length === 0 ? [] : await sql.unsafe(
    `${MATCH_IDENTITY_SELECT} WHERE m.season >= $1::smallint ORDER BY m.id`, [fromSeason],
  ) as unknown as MatchIdentityFact[];
  return withIdentity(rows, matches);
}
