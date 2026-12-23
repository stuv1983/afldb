// lib | Pure club filter model for the public season fixture page
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { PublicFixtureRow } from '@/lib/fixtures/public';

/**
 * AFLDB-ISSUE-411 (owner decision A, 23 Dec 2026 evening): one club's whole season fixture on
 * `/seasons/[year]/fixtures?club=<slug>`.
 *
 * Pure (no SQL, no request read). The page hands it the season's non-void rows (already read once for the season) and
 * the raw `club` search parameter; it returns the clubs a reader can pick, the rows to show and what to say about the
 * selection. The rows keep their input order, so the page's round grouping and ordering (`groupFixtureRounds`) are the
 * same for one club as for all of them.
 *
 * - A club is offered when it is a real club on either side of at least one listed fixture: every participating club,
 *   once, by name. A provider label ("Winner of QF1") is never a club and is never offered.
 * - A selected club's fixtures are the rows naming it at home or away. A row whose other side is still a label is the
 *   club's real fixture with an unconfirmed opponent and is kept. Each row is one fixture, so nothing is listed twice.
 * - The parameter is matched only against the offered slugs. Anything else (an unknown slug, a club with no fixture in
 *   the season, a malformed value) selects nothing and shows an empty result with a way back; the raw value is never
 *   echoed. A known club is named from the database's own `clubs.name`, never from the parameter.
 */

export const CLUB_FILTER_PARAM = 'club';

/** Longest parameter considered at all (the longest `clubs.slug` is far shorter); anything longer is malformed. */
export const CLUB_PARAM_MAX_LENGTH = 64;

const SLUG_SHAPE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type FixtureClubOption = { id: number; slug: string; name: string };

export type ClubParam =
  | { kind: 'none' }
  | { kind: 'slug'; slug: string }
  | { kind: 'malformed' };

/**
 * The `club` parameter: absent or blank is no selection; otherwise the first value, trimmed and lower-cased, when it
 * has a slug's shape; anything else is malformed.
 */
export function parseClubParam(value: string | string[] | undefined): ClubParam {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined) return { kind: 'none' };
  const trimmed = first.trim();
  if (trimmed === '') return { kind: 'none' };
  if (trimmed.length > CLUB_PARAM_MAX_LENGTH) return { kind: 'malformed' };
  const slug = trimmed.toLowerCase();
  return SLUG_SHAPE.test(slug) ? { kind: 'slug', slug } : { kind: 'malformed' };
}

/** Every real club on either side of a listed fixture, once (by club id), ordered by name. */
export function fixtureClubOptions(rows: readonly PublicFixtureRow[]): FixtureClubOption[] {
  const byId = new Map<number, FixtureClubOption>();
  const add = (id: number | null, slug: string | null, name: string | null) => {
    if (id === null || slug === null || name === null || byId.has(id)) return;
    byId.set(id, { id, slug, name });
  };
  for (const row of rows) {
    add(row.homeClubId, row.homeClubSlug, row.homeClubName);
    add(row.awayClubId, row.awayClubSlug, row.awayClubName);
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'en-AU') || a.id - b.id);
}

export type FixtureClubSelection =
  | { kind: 'all' }
  | { kind: 'club'; club: FixtureClubOption; home: number; away: number }
  /** The parameter names no club in this season's fixture. `clubName` is the database's name for a known club. */
  | { kind: 'none-recorded'; clubName: string | null };

export type FixtureClubFilter = {
  options: FixtureClubOption[];
  selection: FixtureClubSelection;
  /** The rows to show, in input order: every row, the club's rows, or none. */
  rows: PublicFixtureRow[];
};

/**
 * Applies the `club` parameter to a season's rows. `knownClubName` names a club that exists but has no fixture this
 * season (from `clubs`; never the parameter itself); it is consulted only for a well-formed slug that no option has.
 */
export function filterFixturesByClub(
  rows: readonly PublicFixtureRow[],
  param: ClubParam,
  knownClubName: (slug: string) => string | null = () => null,
): FixtureClubFilter {
  const options = fixtureClubOptions(rows);
  if (param.kind === 'none') return { options, selection: { kind: 'all' }, rows: [...rows] };
  const club = param.kind === 'slug' ? options.find((o) => o.slug === param.slug) : undefined;
  if (!club) {
    const clubName = param.kind === 'slug' ? knownClubName(param.slug) : null;
    return { options, selection: { kind: 'none-recorded', clubName }, rows: [] };
  }
  const own = rows.filter((r) => r.homeClubId === club.id || r.awayClubId === club.id);
  const home = own.filter((r) => r.homeClubId === club.id).length;
  return { options, selection: { kind: 'club', club, home, away: own.length - home }, rows: own };
}

/** What the filter control and its status line print; the same for Classic and every design. */
export type FixtureClubFilterView = {
  /** The form's GET action: the season's fixture page. */
  action: string;
  param: typeof CLUB_FILTER_PARAM;
  options: { slug: string; name: string }[];
  /** The option to show as selected; null is "All clubs". */
  selectedSlug: string | null;
  /** "Richmond: 23 fixtures, 12 home and 11 away", or why nothing is listed; null for all clubs. */
  status: string | null;
  /** The unfiltered page, offered whenever a selection is applied. */
  resetHref: string | null;
};

function plural(count: number, word: string): string {
  return `${count.toLocaleString('en-AU')} ${count === 1 ? word : `${word}s`}`;
}

export function clubFilterStatus(selection: FixtureClubSelection, season: number): string | null {
  switch (selection.kind) {
    case 'all': return null;
    case 'club':
      return `${selection.club.name}: ${plural(selection.home + selection.away, 'fixture')}, `
        + `${selection.home.toLocaleString('en-AU')} home and ${selection.away.toLocaleString('en-AU')} away`;
    case 'none-recorded':
      return selection.clubName === null
        ? `No club in the ${season} fixture matches that selection.`
        : `No ${season} fixture is recorded for ${selection.clubName}.`;
  }
}

export function clubFilterView(filter: FixtureClubFilter, season: number, action: string): FixtureClubFilterView {
  const { selection } = filter;
  return {
    action,
    param: CLUB_FILTER_PARAM,
    options: filter.options.map(({ slug, name }) => ({ slug, name })),
    selectedSlug: selection.kind === 'club' ? selection.club.slug : null,
    status: clubFilterStatus(selection, season),
    resetHref: selection.kind === 'all' ? null : action,
  };
}
