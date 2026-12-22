// lib | The read-time played resolution of a fixture, shared by the admin and public readers
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { FixtureStatus } from '@/lib/fixtures/spec';

/**
 * AFLDB-ISSUE-162 §18 (D-6) played resolution, moved here verbatim from `src/db/queries/admin-fixtures.ts` by
 * AFLDB-ISSUE-411 so the public fixture reader (`src/db/queries/fixtures.ts`) and the admin contract decide "played"
 * with ONE definition. `admin-fixtures.ts` re-exports every name below, so its consumers are unchanged.
 *
 * No `server-only` here and nothing that would want it: a pure decision over four counts and the constant text of
 * the read-only SQL fragment that produces them. Neither opens a connection.
 */

export type PlayedState = 'unplayed' | 'played' | 'played_home_away_differs' | 'ambiguous';

export type PlayedCandidates = {
  status: FixtureStatus;
  exactCount: number;
  exactMatchId: number | null;
  swappedCount: number;
  swappedMatchId: number | null;
};

export type PlayedResolution = {
  state: PlayedState;
  /** The played `matches.id`, at READ TIME only. Never stored on the fixture. */
  matchId: number | null;
};

/**
 * THE played-resolution decision, as a pure function over counts the SQL
 * fragment below produces. Every read and the write-time `played_locked` check
 * go through it, so they cannot disagree.
 *
 * Deterministic and fail-closed (D-6): the only inputs are counts over EXACT
 * season, EXACT `round_code` and EXACT club ids. Nothing is guessed from names,
 * dates or venues — those are the facts a reschedule changes, so a resolution
 * that used them would stop resolving at the moment it was most needed — and
 * nothing is ever written by the resolution.
 *
 * The whole truth table, and there is no other arm:
 *
 *     exact 1, swapped 0  ->  played                     (exactMatchId)
 *     exact 0, swapped 1  ->  played_home_away_differs   (swappedMatchId)
 *     exact 0, swapped 0  ->  unplayed
 *     anything else       ->  ambiguous, linked to NOTHING
 *
 * ONE exact candidate is not enough on its own. A competing swapped candidate
 * means two different `matches` rows could each be this fixture, and preferring
 * the exact one because it is "the better match" is precisely the guess D-6
 * forbids: it would lock the fixture against edits, claim a result, and compare
 * the schedule against a row chosen by a tie-break rather than by identity.
 * Every ambiguous shape is surfaced as a hard diagnostic instead, to be fixed
 * by correcting the round or the clubs on one of the rows.
 *
 * A `void` fixture resolves to `unplayed`: a row entered in error is not a
 * record of anything, so it must not claim a real result.
 */
export function resolvePlayed(input: PlayedCandidates): PlayedResolution {
  if (input.status === 'void') return { state: 'unplayed', matchId: null };
  if (input.exactCount === 1 && input.swappedCount === 0) {
    return { state: 'played', matchId: input.exactMatchId };
  }
  if (input.exactCount === 0 && input.swappedCount === 1) {
    return { state: 'played_home_away_differs', matchId: input.swappedMatchId };
  }
  if (input.exactCount === 0 && input.swappedCount === 0) {
    return { state: 'unplayed', matchId: null };
  }
  // Any other combination — two exact rows, an exact and a swapped, two swapped
  // — is ambiguous and surfaced as a hard diagnostic, NEVER merged or guessed
  // at (the match-rekey.ts rule-4 discipline).
  return { state: 'ambiguous', matchId: null };
}

/** True when a resolution has bound the fixture to a real played match. */
export function isPlayedState(state: PlayedState): boolean {
  return state === 'played' || state === 'played_home_away_differs';
}

/**
 * The SQL half of §18, as a LATERAL that yields the four counts
 * {@link resolvePlayed} decides from. `f` must be the `fixtures` alias in the
 * enclosing query.
 *
 * Read-only by construction — it is a SELECT — and it touches `matches` on
 * nothing but `season`, `round_code` and the two club ids. `ix_matches_season_round`
 * already covers the leading columns.
 */
export const PLAYED_RESOLUTION_LATERAL = `
  LEFT JOIN LATERAL (
    SELECT
      (count(*) FILTER (WHERE m.home_club_id = f.home_club_id))::int AS "exactCount",
      (min(m.id) FILTER (WHERE m.home_club_id = f.home_club_id))::int AS "exactMatchId",
      (count(*) FILTER (WHERE m.home_club_id = f.away_club_id))::int AS "swappedCount",
      (min(m.id) FILTER (WHERE m.home_club_id = f.away_club_id))::int AS "swappedMatchId"
      FROM matches m
     WHERE m.season = f.season
       AND m.round_code = f.round_code
       AND ((m.home_club_id = f.home_club_id AND m.away_club_id = f.away_club_id)
         OR (m.home_club_id = f.away_club_id AND m.away_club_id = f.home_club_id))
  ) pl ON true`;
