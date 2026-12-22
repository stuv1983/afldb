import 'server-only';

import type { Sql, TransactionSql } from 'postgres';

import sourceFamiliesRaw from '../../../data/reference/source-families.json';
import {
  parseSourceFamilyRegistry,
  type SourceFamilyRegistry,
} from '../acquisition/source-families';

/**
 * AFLDB-ISSUE-381: the two read-only name resolvers, moved verbatim out of
 * `src/lib/ingest/datasets.ts`, a V2 legacy runtime module
 * (docs/v2/legacy-disposition.md section 4). The offline first-kick-goal import
 * imports them from here, so it reaches no legacy runtime module. It stays
 * offline and unscheduled under L10. `datasets.ts` imports and re-exports them
 * unchanged.
 *
 * AFLDB-ISSUE-249: they accept a transaction handle as well as a pool, so the
 * first-kick-goal rehearsal can resolve inside the transaction it rolls back.
 * Type-only; the queries are unchanged.
 */
type ReadSql = Sql | TransactionSql;

/** Club by any recorded alias, resolved to the identity of the season. */
export async function resolveClub(
  sql: ReadSql,
  name: string | null,
  season: number | null,
): Promise<{ id: number; name: string } | null> {
  if (!name) return null;
  const [row] = await sql<{ id: number; name: string }[]>`
    WITH candidate AS (
      SELECT c.id, c.organization_id
        FROM clubs c
       WHERE afldb_normalise_name(c.name) = afldb_normalise_name(${name})
      UNION
      SELECT c.id, c.organization_id
        FROM club_aliases a JOIN clubs c ON c.id = a.club_id
       WHERE afldb_normalise_name(a.alias) = afldb_normalise_name(${name})
    )
    SELECT c.id, c.name
      FROM candidate cand
      JOIN clubs c ON c.organization_id = cand.organization_id
     WHERE (${season}::int IS NULL)
        OR (c.first_season <= ${season} AND (c.last_season IS NULL OR c.last_season >= ${season}))
     ORDER BY c.first_season DESC NULLS LAST
     LIMIT 1
  `;
  return row ?? null;
}

/**
 * Player by name, season and club — the honest version.
 *
 * unique    exactly one player of that name played that season, or only
 *           one of them played for that club
 * ambiguous more than one candidate survives every filter
 * unmatched nobody of that name played that season
 *
 * The caller records the verdict; nothing here guesses.
 */
export async function resolvePlayer(
  sql: ReadSql,
  name: string | null,
  season: number | null,
  clubId: number | null,
): Promise<{ status: 'unique' | 'ambiguous' | 'unmatched'; playerId: number | null; count: number }> {
  if (!name) return { status: 'unmatched', playerId: null, count: 0 };

  const candidates = await sql<{ id: number; forClub: boolean }[]>`
    SELECT p.id,
           EXISTS (
             SELECT 1 FROM player_clubs pc
              WHERE pc.player_id = p.id
                AND (${clubId}::int IS NULL OR pc.club_id = ${clubId})
                AND (${season}::int IS NULL
                     OR (pc.first_season <= ${season} AND pc.last_season >= ${season}))
           ) AS "forClub"
      FROM players p
     WHERE p.search_name = afldb_normalise_name(${name})
       AND (${season}::int IS NULL
            OR (p.debut_season <= ${season}
                AND COALESCE(p.final_season, 9999) >= ${season}))
  `;

  if (candidates.length === 0) return { status: 'unmatched', playerId: null, count: 0 };
  if (candidates.length === 1) {
    return { status: 'unique', playerId: candidates[0].id, count: 1 };
  }
  const forClub = candidates.filter((c) => c.forClub);
  if (forClub.length === 1) {
    return { status: 'unique', playerId: forClub[0].id, count: candidates.length };
  }
  return { status: 'ambiguous', playerId: null, count: candidates.length };
}

/**
 * The player's game in a given season and round: the first-kick-goal
 * `player_achievements.match_id` rule (migration 054's column comment).
 *
 * AFLDB-ISSUE-384: moved verbatim out of `tools/records/import-first-kick-goal.ts`
 * so `/admin/player-links` derives `match_id` by the same rule when it links a
 * first-kick-goal row. Before the move a link written there set `player_id`
 * only, and the row kept `match_id` NULL (or another player's game) until the
 * next reload.
 *
 * Rounds are numbered differently by the two sides for any season with an
 * Opening Round (2024 onward): AFLDB counts it as round 1, so the round
 * the source calls "R1" is AFLDB's round 2, and every later round is
 * likewise one higher. A non-numeric round ("SF") is matched exactly and
 * never offset.
 *
 * AFLDB-ISSUE-384: from {@link OPENING_ROUND_FIRST_SEASON}, in a season that
 * has an Opening Round, a numeric source round N is AFLDB round N+1 ONLY.
 * The rule used to try the exact round first, which matched the wrong game
 * whenever the player also played AFLDB round N: fkg-320 (Isaac Kako, 2025,
 * source round 1) landed on the postponed Gold Coast v Essendon Opening
 * Round game of 27 Aug 2025 instead of his 14 Mar debut, AFLDB round 2.
 * Before 2024 the rule is unchanged (exact first, then the shape-gated
 * offset): 1991 and 1992 also have a short round 1, and their rows
 * (fkg-111..114) are correct on the exact round.
 */
export const OPENING_ROUND_FIRST_SEASON = 2024;

/**
 * The shape of a season's early rounds, as loaded: non-final matches in round
 * `1`, in round `2`, and in any later home-and-away round.
 */
export type SeasonRoundShape = { round1: number; round2: number; later: number };

/**
 * AFLDB-ISSUE-384 follow-up A-01: whether a season from
 * {@link OPENING_ROUND_FIRST_SEASON} has an Opening Round, decided only when
 * the loaded rounds can tell.
 *
 * - `opening-round`: round 1 is shorter than round 2 (today's test, unchanged:
 *   four or five games against nine).
 * - `no-opening-round`: round 1 is not shorter than round 2 AND a later round
 *   has started, so round 2 is no longer loading and the comparison is real.
 * - `undecided`: nothing after round 2 is loaded yet. While round 2 is only
 *   partly loaded in a live season, a five-game Opening Round can outnumber it,
 *   and the old test then fell back to the exact round and linked the Opening
 *   Round game. The caller derives no match until a later round is loaded.
 *
 * Counts must be numbers: a count that reaches JavaScript as a string
 * (`int8` through postgres.js) would compare as text ('5' < '10' is false).
 */
export function openingRoundVerdict(shape: SeasonRoundShape): 'opening-round' | 'no-opening-round' | 'undecided' {
  for (const key of ['round1', 'round2', 'later'] as const) {
    const value = shape[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new TypeError(`openingRoundVerdict: ${key} must be a non-negative integer, got ${JSON.stringify(value)}`);
    }
  }
  if (shape.round1 > 0 && shape.round1 < shape.round2) return 'opening-round';
  if (shape.later > 0) return 'no-opening-round';
  return 'undecided';
}

/**
 * AFLDB-ISSUE-384 follow-up A-01 / B2-006: whether the season's DECLARED round
 * table says it has an Opening Round. The declaration is
 * `data/reference/source-families.json` `round_vocabularies.afl_api_<season>`,
 * the per-season table the AFL API settle already translates every round
 * through (`afl-api-rounds.ts`); it is fixed before the season is played, so
 * it does not depend on how much of round 2 is loaded.
 *
 * - `true`: a home-and-away row with API round 0 maps to AFLDB round 1 (the
 *   AFL numbers the Opening Round 0; AFLDB counts it as round 1): 2024-2026.
 * - `false`: API round 1 maps to AFLDB round 1 and there is no API round 0
 *   (2022, 2023, and 2027, declared from the first 2027 feed with no Opening
 *   Round).
 * - `null`: no declared table for the season, or one of neither shape. The
 *   caller then falls back to the loaded-shape verdict.
 */
export function declaredOpeningRound(registry: SourceFamilyRegistry, season: number): boolean | null {
  const vocabulary = registry.roundVocabularies.get(`afl_api_${season}`);
  if (!vocabulary || vocabulary.shape !== 'declared' || vocabulary.season !== season) return null;
  const homeAndAway = vocabulary.rounds.filter((row) => row.roundType === 'home_and_away');
  const canonicalOf = (apiRound: number) => homeAndAway.find((row) => row.apiRoundNumber === apiRound)?.canonicalRoundNumber;
  if (canonicalOf(0) === 1 && canonicalOf(1) === 2) return true;
  if (canonicalOf(0) === undefined && canonicalOf(1) === 1) return false;
  return null;
}

/**
 * Combines the declaration with the loaded-shape verdict. The declaration
 * decides whenever it exists; the loaded shape, once it can tell, must agree
 * with it, and a contradiction derives nothing (`undecided`) rather than pick
 * a game by either rule. With no declaration the loaded verdict stands, as
 * before.
 */
export function seasonOpeningRound(
  declared: boolean | null,
  loaded: ReturnType<typeof openingRoundVerdict>,
): ReturnType<typeof openingRoundVerdict> {
  if (declared === null) return loaded;
  const fromDeclaration = declared ? 'opening-round' : 'no-opening-round';
  if (loaded === 'undecided' || loaded === fromDeclaration) return fromDeclaration;
  return 'undecided';
}

let sourceFamilyRegistry: SourceFamilyRegistry | null = null;
/** Parsed once, on first use, fail-closed (`parseSourceFamilyRegistry`). */
function declaredRegistry(): SourceFamilyRegistry {
  sourceFamilyRegistry ??= parseSourceFamilyRegistry(sourceFamiliesRaw);
  return sourceFamilyRegistry;
}

export async function findMatchForRound(
  sql: ReadSql,
  playerId: number,
  season: number,
  roundRaw: string,
): Promise<{ matchId: number; viaOpeningRoundOffset: boolean } | null> {
  const round = roundRaw.trim();
  const numeric = /^\d+$/.test(round);

  const gameInRound = async (roundCode: string): Promise<number | null> => {
    const [row] = await sql<{ matchId: number }[]>`
      SELECT pms.match_id AS "matchId"
        FROM player_match_stats pms JOIN matches m ON m.id = pms.match_id
       WHERE pms.player_id = ${playerId} AND m.season = ${season}
         AND upper(btrim(m.round_code)) = ${roundCode}
       LIMIT 1
    `;
    return row ? row.matchId : null;
  };

  // An Opening Round is a short round 1 -- four or five games against a
  // full round 2 of nine. Strictly fewer, not "at most half": 2026's
  // five-game Opening Round is not half of nine and was missed by the
  // stricter test.
  const hasOpeningRound = async (): Promise<boolean> => {
    const [shape] = await sql<{ hasOpeningRound: boolean }[]>`
      SELECT COALESCE(
               count(*) FILTER (WHERE round_code = '1') > 0
               AND count(*) FILTER (WHERE round_code = '1')
                   < count(*) FILTER (WHERE round_code = '2'), false) AS "hasOpeningRound"
        FROM matches WHERE season = ${season} AND NOT is_final
    `;
    return shape?.hasOpeningRound ?? false;
  };

  const shifted = async () => {
    const matchId = await gameInRound(String(Number(round) + 1));
    return matchId === null ? null : { matchId, viaOpeningRoundOffset: true };
  };

  // From 2024 the season's shape decides (A-01): an Opening Round means N+1
  // only; no Opening Round means the exact round only. The declared round
  // table settles the shape before round 2 has loaded (B2-006); without one,
  // the loaded shape decides once it can tell. An undecided or contradicted
  // shape derives nothing rather than a wrong game.
  if (numeric && season >= OPENING_ROUND_FIRST_SEASON) {
    const [shape] = await sql<SeasonRoundShape[]>`
      SELECT count(*) FILTER (WHERE round_code = '1')::int AS "round1",
             count(*) FILTER (WHERE round_code = '2')::int AS "round2",
             count(*) FILTER (WHERE round_number > 2)::int AS "later"
        FROM matches WHERE season = ${season} AND NOT is_final
    `;
    const verdict = seasonOpeningRound(
      declaredOpeningRound(declaredRegistry(), season),
      openingRoundVerdict(shape ?? { round1: 0, round2: 0, later: 0 }),
    );
    if (verdict === 'opening-round') return shifted();
    if (verdict === 'undecided') return null;
    const exact = await gameInRound(round);
    return exact === null ? null : { matchId: exact, viaOpeningRoundOffset: false };
  }

  const exact = await gameInRound(round.toUpperCase());
  if (exact !== null) return { matchId: exact, viaOpeningRoundOffset: false };

  // Before 2024 the offset is only a fallback, tried when the exact round
  // finds nothing in a season with a short round 1 (unchanged by A-01).
  if (!numeric || !(await hasOpeningRound())) return null;
  return shifted();
}
