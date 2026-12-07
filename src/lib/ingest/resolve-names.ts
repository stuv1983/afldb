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
