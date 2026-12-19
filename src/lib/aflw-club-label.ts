// lib | Contextual fallback label for missing AFLW club names
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.

/**
 * ISSUE-400. `aflw.matches` carries `home_club_name` / `away_club_name` as nullable text (and a
 * scoring event's `club_name` likewise), so a team can reach the AFLW match page with a team CODE
 * but no club NAME. A template literal then printed the literal word "null" and a JSX text node
 * rendered an empty link or heading.
 *
 * This returns the trimmed name when there is one, else a contextual label that names only the
 * SIDE ("Home team" / "Away team"). It never guesses a club: identity stays with the team code,
 * which every link keeps using, and no stored data changes.
 */
export type AflwMatchSide = 'home' | 'away';

export const AFLW_SIDE_FALLBACK: Readonly<Record<AflwMatchSide, string>> = {
  home: 'Home team',
  away: 'Away team',
};

/** The generic label for a scoring event whose club matches neither side of the match (never expected). */
export const AFLW_CLUB_FALLBACK = 'Club';

function trimmedName(name: string | null | undefined): string {
  return typeof name === 'string' ? name.trim() : '';
}

export function aflwClubLabel(name: string | null | undefined, side: AflwMatchSide): string {
  const trimmed = trimmedName(name);
  return trimmed !== '' ? trimmed : AFLW_SIDE_FALLBACK[side];
}

/**
 * A scoring event's club: its own name when present, else the contextual label of the side its
 * team code belongs to (resolved by CODE, never by name), else the generic "Club".
 */
export function aflwEventClubLabel(
  name: string | null | undefined,
  teamCode: string,
  homeTeamCode: string,
  awayTeamCode: string,
): string {
  const trimmed = trimmedName(name);
  if (trimmed !== '') return trimmed;
  if (teamCode === homeTeamCode) return AFLW_SIDE_FALLBACK.home;
  if (teamCode === awayTeamCode) return AFLW_SIDE_FALLBACK.away;
  return AFLW_CLUB_FALLBACK;
}

/** "<home> v <away>" with each side resolved by `aflwClubLabel`. */
export function aflwMatchTitle(match: {
  homeClubName: string | null | undefined;
  awayClubName: string | null | undefined;
}): string {
  return `${aflwClubLabel(match.homeClubName, 'home')} v ${aflwClubLabel(match.awayClubName, 'away')}`;
}
