import type { FixtureRoundType, PlayedState } from '@/db/queries/admin-fixtures';
import type { PlayedReason } from '@/lib/fixtures/played';

/**
 * Shared display strings for the fixture admin surface (AFLDB-ISSUE-162
 * Stage 2). Pure and presentation-only — the backend never renders a label,
 * only the enum/code values §9 defines.
 */

export const ROUND_TYPE_LABELS: Record<FixtureRoundType, string> = {
  home_and_away: 'Home and away',
  wildcard_final: 'Wildcard Final',
  elimination_final: 'Elimination Final',
  qualifying_final: 'Qualifying Final',
  semi_final: 'Semi Final',
  preliminary_final: 'Preliminary Final',
  grand_final: 'Grand Final',
};

/** One round's heading, from what a fixture row already carries. */
export function roundHeading(input: { roundType: FixtureRoundType; roundNumber: number | null }): string {
  if (input.roundType === 'home_and_away') return `Round ${input.roundNumber ?? '?'}`;
  return ROUND_TYPE_LABELS[input.roundType];
}

export const PLAYED_STATE_LABELS: Record<PlayedState, string> = {
  unplayed: 'Unplayed',
  played: 'Played',
  played_home_away_differs: 'Played (home/away reversed)',
  ambiguous: 'Ambiguous — unlinked',
};

/** The played state for a table cell or badge; an unplayed fixture with a reason is marked for checking (AFLDB-ISSUE-429). */
export function playedLabel(row: { playedState: PlayedState; playedReason?: PlayedReason | null }): { text: string; badge: string | undefined } {
  const check = row.playedState === 'unplayed' && row.playedReason != null;
  return {
    text: check ? 'Unplayed — check' : PLAYED_STATE_LABELS[row.playedState],
    badge: row.playedState === 'ambiguous' ? 'badge badge-danger'
      : check || row.playedState === 'played_home_away_differs' ? 'badge badge-warn' : undefined,
  };
}

/** Why a fixture is ambiguous or needs checking (AFLDB-ISSUE-429). Shared by the fixture page and the season diagnostics. */
export { PLAYED_REASON_TEXT } from '@/lib/fixtures/played';

export const FIXTURE_STATUS_LABELS = {
  scheduled: 'Scheduled',
  cancelled: 'Cancelled',
  void: 'Void',
} as const;

export const CONFIRMATION_LABELS = {
  confirmed: 'Confirmed',
  unconfirmed: 'Unconfirmed',
} as const;

/**
 * One participant of a fixture for display (ISSUE-229). A club is its name. A participant that is not yet a club is
 * shown as "TBC" with the provider's label beside it when there is one ("TBC (7th)"): the label is a description of
 * the slot, never a club, so it is never rendered as a team name.
 */
export function participantText(side: {
  clubName: string | null; placeholder: string | null;
}): { text: string; tbc: boolean } {
  if (side.clubName !== null) return { text: side.clubName, tbc: false };
  return { text: side.placeholder ? `TBC (${side.placeholder})` : 'TBC', tbc: true };
}
