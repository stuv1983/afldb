// lib | Premier cell wording for an AFLW season without a premier
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * ISSUE-403 (unfinished seasons). What the Premier cell of `/aflw/seasons` says when a season has no premier.
 *
 * The signal is the season's own `status` (`aflw.seasons`, migration 027: 'in_progress' while any fixture of the
 * season is still scheduled, else 'complete'). It is never inferred from the calendar year.
 *
 * - no premier and the season is still being played: "Not yet decided" (the premiership has not been awarded YET);
 * - no premier, the season is complete, and it held a Grand Final that left no premier: "—" (unresolved);
 * - no premier, the season is complete, and no Grand Final was played: "No premiership awarded" (e.g. 2020).
 */
export const PREMIER_NOT_YET_DECIDED = 'Not yet decided';
export const PREMIER_NOT_AWARDED = 'No premiership awarded';

export function aflwPremierPlaceholder(season: { hasGrandFinal: boolean; status: string }): string {
  if (season.status === 'in_progress') return PREMIER_NOT_YET_DECIDED;
  return season.hasGrandFinal ? '—' : PREMIER_NOT_AWARDED;
}
