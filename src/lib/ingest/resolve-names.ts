import 'server-only';

import type { Sql, TransactionSql } from 'postgres';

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

  if (numeric && season >= OPENING_ROUND_FIRST_SEASON && await hasOpeningRound()) {
    return shifted();
  }

  const exact = await gameInRound(round.toUpperCase());
  if (exact !== null) return { matchId: exact, viaOpeningRoundOffset: false };

  // Before 2024 the offset is only a fallback, tried when the exact round
  // finds nothing in a season with a short round 1.
  if (!numeric || !(await hasOpeningRound())) return null;
  return shifted();
}
