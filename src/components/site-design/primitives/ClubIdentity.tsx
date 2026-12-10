// components | Club identity by stable id server component primitive
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { getClubIdBySlugMap, getClubIdentityMap, type ClubIdentityFields } from '@/db/queries/clubs';
import { formatClubEra } from '@/lib/club-lineage';

export type ClubIdentityVariant = 'name' | 'abbrev' | 'name-era';

/** The text a `ClubIdentity` renders for a club. Pure, so it is testable without a database. */
export function formatClubIdentity(club: ClubIdentityFields, variant: ClubIdentityVariant = 'name'): string {
  if (variant === 'abbrev') return club.abbreviation;
  if (variant === 'name-era') {
    const era = formatClubEra(club.firstSeason, club.lastSeason);
    return era === null ? club.name : `${club.name} (${era})`;
  }
  return club.name;
}

function renderClub(club: ClubIdentityFields, variant: ClubIdentityVariant) {
  const text = formatClubIdentity(club, variant);
  return variant === 'abbrev' ? <abbr title={club.name}>{text}</abbr> : <span>{text}</span>;
}

/** By stable id, or by slug with the row's own text as the fallback (AFLDB-ISSUE-388 3.9, plan I-5). */
export type ClubIdentityProps = { variant?: ClubIdentityVariant } & (
  | { clubId: number; clubSlug?: undefined; fallback?: undefined }
  | { clubId?: undefined; clubSlug: string | null; fallback: string | null }
);

/**
 * A club named by its STABLE ID, never by a name (AFLDB-ISSUE-388 3.9): Brisbane
 * Bears and Brisbane Lions, Footscray and Western Bulldogs are distinct clubs
 * with distinct ids. Resolved through the one per-request cached map from
 * `listClubs()`. An id with no club renders nothing rather than a guessed name.
 *
 * The slug form is for rows that carry a `clubSlug` but no id (draft picks, player
 * seasons): the slug resolves to an id through the same cached read and then takes
 * the by-id path. A null or unknown slug renders `fallback`, the row's own Classic
 * text (the club as the row names it), or nothing when `fallback` is null or empty;
 * a name is never guessed.
 */
export async function ClubIdentity(props: ClubIdentityProps) {
  const variant = props.variant ?? 'name';
  if (props.clubId !== undefined) {
    const club = (await getClubIdentityMap()).get(props.clubId);
    return club === undefined ? null : renderClub(club, variant);
  }
  const id = props.clubSlug === null ? undefined : (await getClubIdBySlugMap()).get(props.clubSlug);
  const club = id === undefined ? undefined : (await getClubIdentityMap()).get(id);
  if (club !== undefined) return renderClub(club, variant);
  return props.fallback === null || props.fallback === '' ? null : <span>{props.fallback}</span>;
}
