// lib | Pure clock-free player career span and playing-status rule for the profile
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { formatSpan } from '@/lib/format';

/**
 * The AFL player profile's career span and playing status (AFLDB-ISSUE-410).
 *
 * The profile used to decide "still playing" with the wall clock
 * (`finalSeason >= new Date().getUTCFullYear()`), so every 2026 player's span
 * closed at 2027-01-01T00:00Z although nothing in the data had changed. This
 * module is the one rule every design uses instead. It is PURE: it never reads
 * a clock, and the caller passes the data the rule needs.
 *
 * Two different facts, presented separately (owner display policy, 22 Dec 2026):
 *
 *   * RECORDED PLAYING YEARS: the first and last season with a senior match on
 *     record, always a closed span ("2006–2026"). It is a fact about the match
 *     record, never a claim that a career ended. Gaps and multiple stints stay
 *     in the season table; nothing here collapses or hides them.
 *   * PLAYING STATUS: said only when the data supports it, otherwise neutral.
 *     AFLDB holds no retirement or delisting record, so no wording here ever
 *     says "retired" or "delisted", and no date is invented.
 *
 * The reference season is the latest AFL season with at least one match on
 * record (`matches` holds completed matches only), NEVER `max(seasons.year)`,
 * which an empty next-season row (2027, opened in December) would move early.
 * Whether that season is complete is `seasons.status` of that row (complete once
 * a Grand Final has been decided; `rebuild_derived.py`, `recomputeSeasonMetadata`).
 * The open season is the reference season while it is in progress, otherwise
 * the one after it: the season whose playing status is the live question.
 *
 * Decision table (first matching row wins):
 *
 *   1. listed      the player holds a `season_list_members` row in the current
 *                  list season (`max(season)`, `currentListSeason()`), and that
 *                  season is at or after the open season -> "Listed with <club>
 *                  for <season>". Verified list membership is the only source
 *                  of a current status (ISSUE-161 §8).
 *   2. in-season   the reference season is in progress and the player has a
 *                  match in it -> "Played in <season> (season in progress)": a
 *                  fact about the record, worded so it stays true if the player
 *                  stops mid-season.
 *   3. unknown     the player's last recorded season is the one before the open
 *                  season (the latest completed season, or last season while the
 *                  current one is in progress) -> "<open season> status not
 *                  recorded". Neither active nor retired: AFLDB does not know.
 *   4. none        everyone else (an earlier last season, or no matches): the
 *                  recorded years only, as every historical profile always read.
 *
 * Absence from an incomplete list is never read as "not listed": rule 3 or 4
 * applies, both neutral. No rule reads a manually maintained exception list.
 */

/** The data the rule needs, read by `getPlayerCareerStatusInputs` (`src/db/queries/players.ts`). */
export type CareerStatusInputs = {
  /** The latest AFL season with at least one match on record; null on an empty database. */
  referenceSeason: number | null;
  /** `seasons.status = 'complete'` for the reference season. */
  referenceSeasonComplete: boolean;
  /** `max(season_list_members.season)`; null until the first membership exists. */
  listSeason: number | null;
  /** The player's club in `listSeason`, or null when they hold no membership there. */
  listedClub: { clubName: string; clubSlug: string } | null;
};

export type PlayerCareerStatusKind = 'listed' | 'in-season' | 'unknown';

export type PlayerCareerStatus = {
  /** Recorded playing years: always closed, `—` with no match on record. */
  years: string;
  /** The playing status, or null when the profile makes no status statement at all (rule 4). */
  status: { kind: PlayerCareerStatusKind; text: string } | null;
  /** For a player with no senior match only: the notice the profile shows instead of a playing record. */
  debutNote: string | null;
};

export type PlayerCareerFacts = {
  games: number;
  debutSeason: number | null;
  finalSeason: number | null;
};

/** The season whose playing status is the live question; null with no match on record anywhere. */
export function openSeason(inputs: Pick<CareerStatusInputs, 'referenceSeason' | 'referenceSeasonComplete'>): number | null {
  if (inputs.referenceSeason === null) return null;
  return inputs.referenceSeasonComplete ? inputs.referenceSeason + 1 : inputs.referenceSeason;
}

/** The one profile career rule (see the module comment). Pure: the same inputs give the same output at any time. */
export function playerCareerStatus(player: PlayerCareerFacts, inputs: CareerStatusInputs): PlayerCareerStatus {
  const years = formatSpan(player.debutSeason, player.finalSeason);
  const open = openSeason(inputs);

  const listed = open !== null && inputs.listSeason !== null && inputs.listedClub !== null
    && inputs.listSeason >= open
    ? { club: inputs.listedClub.clubName, season: inputs.listSeason }
    : null;

  let status: PlayerCareerStatus['status'] = null;
  if (listed) {
    status = { kind: 'listed', text: `Listed with ${listed.club} for ${listed.season}` };
  } else if (open !== null && player.finalSeason !== null) {
    if (!inputs.referenceSeasonComplete && player.finalSeason === inputs.referenceSeason) {
      status = { kind: 'in-season', text: `Played in ${player.finalSeason} (season in progress)` };
    } else if (player.finalSeason === open - 1) {
      status = { kind: 'unknown', text: `${open} status not recorded` };
    }
  }

  const debutNote = player.games > 0
    ? null
    : listed
      ? `This player is listed with ${listed.club} for ${listed.season} and has yet to make their senior VFL/AFL match debut.`
      : 'No senior VFL/AFL match is recorded for this player.';

  return { years, status, debutNote };
}
