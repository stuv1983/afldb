// lib | Pure club lineage steps from club rows for the lineage strip
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { ClubSummary } from '@/db/queries/clubs';

/**
 * The club rows the lineage is built from: the fields `listClubs()` already
 * returns (AFLDB-ISSUE-388 3.9, plan 12.2). Nothing here reads a database.
 */
export type LineageClub = Pick<
  ClubSummary,
  | 'id'
  | 'slug'
  | 'name'
  | 'succession'
  | 'firstSeason'
  | 'lastSeason'
  | 'currentIdentityId'
  | 'successorRelation'
  | 'successorSlug'
>;

/**
 * How a step relates to the lineage, said in words by the strip (never by an arrow alone):
 * - `rename`    another name of the same organisation (Footscray, then Western Bulldogs)
 * - `relocation` the same organisation in another city (South Melbourne, then Sydney)
 * - `merger`    a separate organisation that merged into the lineage (Fitzroy, Brisbane Bears)
 * - `interim`   a name whose span lies inside the current identity's (Kangaroos, inside North Melbourne)
 * - `current`   the identity the lineage resolves to, always last
 * - `defunct`   the last identity of an organisation that folded (University)
 */
export type ClubLineageKind = 'rename' | 'relocation' | 'merger' | 'interim' | 'current' | 'defunct';

export const CLUB_LINEAGE_KIND_LABEL: Record<ClubLineageKind, string> = {
  rename: 'renamed',
  relocation: 'relocated',
  merger: 'merged',
  interim: 'interim name',
  current: 'current',
  defunct: 'folded',
};

export type ClubLineageStep = {
  /** Stable club id: Bears and Lions, Footscray and Western Bulldogs are distinct ids. */
  clubId: number;
  clubSlug: string;
  name: string;
  /** Null years stay null: a missing year renders nothing, never 0. */
  firstSeason: number | null;
  lastSeason: number | null;
  kind: ClubLineageKind;
  /** True only for the lineage's current identity (kind `current`). */
  current: boolean;
  /** True for the club the lineage was asked about. */
  subject: boolean;
};

/**
 * A club's era as text from its first and last season, or null when neither is
 * recorded. A null year is never shown as 0 or "null": a known first season
 * alone reads "from 1997", a known last season alone reads "to 1996".
 */
export function formatClubEra(firstSeason: number | null, lastSeason: number | null): string | null {
  if (firstSeason !== null && lastSeason !== null) {
    return firstSeason === lastSeason ? `${firstSeason}` : `${firstSeason}–${lastSeason}`;
  }
  if (firstSeason !== null) return `from ${firstSeason}`;
  if (lastSeason !== null) return `to ${lastSeason}`;
  return null;
}

/** An interim name: both ends known and the whole span inside the current identity's (an open end is unbounded). */
function isInterim(club: LineageClub, current: LineageClub): boolean {
  if (club.firstSeason === null || club.lastSeason === null || current.firstSeason === null) return false;
  return (
    club.firstSeason >= current.firstSeason &&
    (current.lastSeason === null || club.lastSeason <= current.lastSeason)
  );
}

function sameOrganisationKind(club: LineageClub, current: LineageClub): ClubLineageKind {
  if (isInterim(club, current)) return 'interim';
  return club.succession === 'relocated' ? 'relocation' : 'rename';
}

/** The kind of the identity a lineage ends on (its last step). */
function terminalKind(club: LineageClub): ClubLineageKind {
  switch (club.succession) {
    case 'defunct':
      return 'defunct';
    case 'merged':
      return 'merger';
    case 'relocated':
      return 'relocation';
    case 'renamed':
      return 'rename';
    default:
      return 'current';
  }
}

function byFirstSeason(a: ClubLineageStep, b: ClubLineageStep): number {
  if (a.firstSeason === null && b.firstSeason !== null) return 1;
  if (a.firstSeason !== null && b.firstSeason === null) return -1;
  if (a.firstSeason !== null && b.firstSeason !== null && a.firstSeason !== b.firstSeason) {
    return a.firstSeason - b.firstSeason;
  }
  return a.clubId - b.clubId;
}

/**
 * The ordered lineage of one club (AFLDB-ISSUE-388 3.9, plan 12.2), or `[]` when
 * the club is not in `clubs`. The same list comes back for every member of it.
 *
 * - The lineage ends on a CURRENT identity: the subject's own current identity
 *   (`currentIdentityId`) or, when that organisation merged or moved on, the
 *   organisation that took it over. At most one successor is followed, the one
 *   `listClubs()` returns.
 * - `successorSlug` is an ORGANISATION slug. It is matched to the club that is
 *   its own current identity with that slug; with no such club the link is
 *   omitted rather than guessed.
 * - Other names of the final organisation come first, oldest first: a rename or
 *   relocation, or an interim name when its span lies inside the current
 *   identity's (Kangaroos, 1999-2007, inside North Melbourne) - never a successor.
 * - Organisations that merged into the final one (Bears and Fitzroy into Lions)
 *   are further `merger` steps; each brings its own earlier names too. Records do
 *   not combine across a merger: the strip only names them.
 */
export function buildClubLineage(clubs: readonly LineageClub[], clubId: number): ClubLineageStep[] {
  const byId = new Map(clubs.map((club) => [club.id, club] as const));
  const subject = byId.get(clubId);
  if (subject === undefined) return [];

  const ownCurrent = byId.get(subject.currentIdentityId) ?? subject;
  const successor =
    ownCurrent.successorSlug === null
      ? undefined
      : clubs.find(
          (club) =>
            club.id !== ownCurrent.id &&
            club.currentIdentityId === club.id &&
            club.slug === ownCurrent.successorSlug,
        );
  const tip = successor ?? ownCurrent;

  const step = (club: LineageClub, kind: ClubLineageKind): ClubLineageStep => ({
    clubId: club.id,
    clubSlug: club.slug,
    name: club.name,
    firstSeason: club.firstSeason,
    lastSeason: club.lastSeason,
    kind,
    current: kind === 'current',
    subject: club.id === subject.id,
  });

  const earlier = new Map<number, ClubLineageStep>();
  // Other names of the final organisation.
  for (const club of clubs) {
    if (club.id !== tip.id && club.currentIdentityId === tip.id) {
      earlier.set(club.id, step(club, sameOrganisationKind(club, tip)));
    }
  }
  // Organisations that merged into it, with their own earlier names.
  for (const club of clubs) {
    if (
      club.id === tip.id ||
      club.currentIdentityId !== club.id ||
      club.successorSlug === null ||
      club.successorSlug !== tip.slug
    ) {
      continue;
    }
    earlier.set(club.id, step(club, club.successorRelation === 'relocated_to' ? 'relocation' : 'merger'));
    for (const other of clubs) {
      if (other.id !== club.id && other.currentIdentityId === club.id) {
        earlier.set(other.id, step(other, sameOrganisationKind(other, club)));
      }
    }
  }

  return [...earlier.values()].sort(byFirstSeason).concat(step(tip, terminalKind(tip)));
}

/** True when the lineage has more than the club itself: a predecessor or a successor to show. */
export function hasClubLineage(steps: readonly ClubLineageStep[]): boolean {
  return steps.length > 1;
}
