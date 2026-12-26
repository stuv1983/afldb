import type { SiteDesign } from './design';
import type { E2eLane } from './lane';

/**
 * Deterministic E2E fixtures, defined by NATURAL keys rather than by one base's ids.
 *
 * The suite used to pin production ids (`scott-pendlebury-4182`, `bob-skilton-3702`, `haydn-bunton-1466`) and a
 * production count (117). A rebuild of the seeded base numbers players differently, so on it those ids are other
 * people (4182 is Eric Watson, 1466 Bill Henderson) and some tests passed against the wrong player. Each entity is
 * named here by facts that do not depend on numbering; `global-setup.ts` resolves them once per run:
 *
 *   seeded lane       from the database under test, through a read-only session (identities, oracle counts,
 *                     the in-progress season, the E2E seed);
 *   dev-smoke lane    from the public autocomplete API (identities only);
 *   prod-parity lane  from the autocomplete API too, and `production-parity.spec.ts` asserts the result equals
 *                     the pinned production values below, so the historic parity purpose is kept, in its own lane.
 *
 * Nothing here is regenerated from observed output: an oracle count is an independent SQL derivation, and a
 * production value is a historic pin that only an authorised parity run may contradict.
 */

export type PlayerKey = 'scottPendlebury' | 'bobSkilton' | 'haydnBunton';

/**
 * `slug` is the literal canonical slug: global setup refuses a resolved player whose slug differs, so the
 * canonical-URL tests still pin `scott-pendlebury` (only the numeric id varies by base).
 */
export const PLAYERS: Record<PlayerKey, { name: string; slug: string; debutSeason: number; productionId: number }> = {
  scottPendlebury: { name: 'Scott Pendlebury', slug: 'scott-pendlebury', debutSeason: 2006, productionId: 4182 },
  bobSkilton: { name: 'Bob Skilton', slug: 'bob-skilton', debutSeason: 1956, productionId: 3702 },
  // Haydn Bunton Sr (1931-1942); his son of the same name debuted in 1955.
  haydnBunton: { name: 'Haydn Bunton', slug: 'haydn-bunton', debutSeason: 1931, productionId: 1466 },
};

export type MatchKey = 'adelaideStKilda2026';

export const MATCHES: Record<MatchKey, { date: string; home: string; away: string; productionId: number }> = {
  // Adelaide 103, St Kilda 102: the home side won by a point.
  adelaideStKilda2026: { date: '2026-04-18', home: 'adelaide', away: 'st-kilda', productionId: 16887 },
};

export type CountKey = 'playersGames200to249Finals16';

export const COUNTS: Record<CountKey, { describe: string; production: number }> = {
  // The known player-search regression case (games 200-249, finals >= 16). 117 was the production value when the
  // case was written (Aug-Sep 2026); finals played since may move it. Only an authorised parity run may revise it.
  playersGames200to249Finals16: { describe: 'players with 200-249 games and at least 16 finals', production: 117 },
};

/**
 * Independent oracle for a count: derived from raw appearances (player_match_stats x matches), NOT from
 * player_career_stats or the players-list query the page runs, so a defect in either is visible.
 */
export const COUNT_ORACLES: Record<CountKey, string> = {
  playersGames200to249Finals16: `
    SELECT count(*)::int AS n FROM (
      SELECT pms.player_id, count(*) AS games, count(*) FILTER (WHERE m.is_finals_series) AS finals
        FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
       GROUP BY pms.player_id
    ) t
    WHERE t.games BETWEEN 200 AND 249 AND t.finals >= 16`,
};

/** The E2E seed (`npm run e2e:seed`): what the seeded lane needs that a rebuilt base does not carry. */
export const E2E_SEED_SETTINGS: Record<string, unknown> = {
  // DEV and production serve the Grid Solver publicly (an admin setting); a fresh base defaults to super_admin.
  'grid_solver.audience': 'public',
};

export type ResolvedPlayer = { id: number; slug: string; path: string };

export type ResolvedFixtures = {
  lane: E2eLane;
  /** The site design the server under test renders, read from its home page (support/design.ts). */
  design: SiteDesign;
  players: Partial<Record<PlayerKey, ResolvedPlayer>>;
  matches: Partial<Record<MatchKey, number>>;
  counts: Partial<Record<CountKey, number>>;
  /** The AFL season the data marks in progress (seeded lane), or null when none is. */
  inProgressSeason: number | null;
  /** The latest AFL season the data marks complete (seeded lane), or null. */
  completeSeason?: number | null;
};

export const FIXTURES_ENV = 'AFLDB_E2E_FIXTURES';

let cached: ResolvedFixtures | null = null;

/** The fixtures `global-setup.ts` resolved for this run. Throws, naming the cause, when there are none. */
export function fixtures(): ResolvedFixtures {
  if (cached) return cached;
  const raw = process.env[FIXTURES_ENV];
  if (!raw) {
    throw new Error(
      `${FIXTURES_ENV} is not set: run the suite through one of the lane configs (playwright.config.ts, `
      + 'playwright.dev-smoke.config.ts, playwright.prod-parity.config.ts), whose globalSetup resolves the fixtures.',
    );
  }
  cached = JSON.parse(raw) as ResolvedFixtures;
  return cached;
}

export function player(key: PlayerKey): ResolvedPlayer {
  const found = fixtures().players[key];
  if (!found) throw new Error(`Fixture player "${key}" (${PLAYERS[key].name}) was not resolved in the ${fixtures().lane} lane.`);
  return found;
}

export function matchId(key: MatchKey): number {
  const found = fixtures().matches[key];
  if (found === undefined) throw new Error(`Fixture match "${key}" was not resolved in the ${fixtures().lane} lane.`);
  return found;
}

export function count(key: CountKey): number {
  const found = fixtures().counts[key];
  if (found === undefined) {
    throw new Error(`Fixture count "${key}" has no oracle in the ${fixtures().lane} lane (tag the test ${'@seeded-only'}).`);
  }
  return found;
}

export function siteDesign(): SiteDesign {
  return fixtures().design;
}

export function inProgressSeason(): number {
  const year = fixtures().inProgressSeason;
  if (year === null) throw new Error(`The ${fixtures().lane} lane resolved no in-progress season.`);
  return year;
}

export function completeSeason(): number {
  const year = fixtures().completeSeason ?? null;
  if (year === null) throw new Error(`The ${fixtures().lane} lane resolved no complete season.`);
  return year;
}

/** "117" -> "117", "1234" -> "1,234": the page's own en-AU formatting of a count. */
export function formatCount(n: number): string {
  return n.toLocaleString('en-AU');
}
