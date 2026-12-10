// components | Club identity by stable id server component primitive
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { getClubIdentityMap, type ClubIdentityFields } from '@/db/queries/clubs';

export type ClubIdentityVariant = 'name' | 'abbrev' | 'name-era';

/**
 * A club's era as text from its first and last season, or null when neither is
 * recorded. A null year is never shown as 0 or "null": a known first season
 * alone reads "from 1897", a known last season alone reads "to 1996".
 */
function eraText(firstSeason: number | null, lastSeason: number | null): string | null {
  if (firstSeason !== null && lastSeason !== null) {
    return firstSeason === lastSeason ? `${firstSeason}` : `${firstSeason}–${lastSeason}`;
  }
  if (firstSeason !== null) return `from ${firstSeason}`;
  if (lastSeason !== null) return `to ${lastSeason}`;
  return null;
}

/** The text a `ClubIdentity` renders for a club. Pure, so it is testable without a database. */
export function formatClubIdentity(club: ClubIdentityFields, variant: ClubIdentityVariant = 'name'): string {
  if (variant === 'abbrev') return club.abbreviation;
  if (variant === 'name-era') {
    const era = eraText(club.firstSeason, club.lastSeason);
    return era === null ? club.name : `${club.name} (${era})`;
  }
  return club.name;
}

/**
 * A club named by its STABLE ID, never by a name (AFLDB-ISSUE-388 3.9): Brisbane
 * Bears and Brisbane Lions, Footscray and Western Bulldogs are distinct clubs
 * with distinct ids. Resolved through the one per-request cached map from
 * `listClubs()`. An id with no club renders nothing rather than a guessed name.
 */
export async function ClubIdentity({
  clubId,
  variant = 'name',
}: {
  clubId: number;
  variant?: ClubIdentityVariant;
}) {
  const club = (await getClubIdentityMap()).get(clubId);
  if (club === undefined) return null;
  const text = formatClubIdentity(club, variant);
  return variant === 'abbrev' ? <abbr title={club.name}>{text}</abbr> : <span>{text}</span>;
}
