// app | Force-dynamic club view of the season fixture reached by rewrite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { CLUB_FILTER_PARAM, parseClubParam } from '@/lib/fixtures/club-filter';
import { fixturesPath } from '@/lib/fixtures/public';
import { parseSeason } from '@/lib/params';

import { SeasonFixturesView, seasonFixturesMetadata } from '../season-fixtures';

/**
 * AFLDB-ISSUE-411 (owner decision A, 23 Dec 2026 evening): `/seasons/<year>/fixtures?club=<slug>`.
 *
 * Reached only through the `beforeFiles` rewrite in `next.config.ts` (a fixture page request carrying a non-empty
 * `club` parameter); the browser's URL stays the fixture page's. Production Caddy admits only the public shape
 * `/seasons/<yyyy>/fixtures[?…]` (`@afldb_bad_season`), so this internal path is not reachable there directly; where it
 * is (DEV), it renders the same page, `noindex`, with the public page as canonical.
 *
 * Force-dynamic on purpose: the club parameter is request state, and a dynamic render writes no ISR entry, so no value
 * (valid, unknown or malicious) can grow the cache (AFLDB-ISSUE-357). The page reads one season's rows (one indexed
 * query) and filters them in memory.
 *
 * A parameter that selects no club (`?club=%20`, `?club=&club=`, or this path with no `club` at all) redirects (307) to
 * the cached public page (review RF L-4/L-5, 23 Dec 2026): it would otherwise render the whole all-clubs page uncached,
 * and, where the proxy admits this path, as a second copy of the public page. A malformed or unknown value is a
 * selection and keeps its filtered empty state. An invalid year is left to the page's own 404.
 */
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ year: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** The cached public page, when the parameter selects no club and the year is a season; otherwise null. */
function allClubsPath(yearParam: string, clubQuery: string | string[] | undefined): string | null {
  const season = parseSeason(yearParam);
  return season !== undefined && parseClubParam(clubQuery).kind === 'none' ? fixturesPath(season) : null;
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ year }, query] = await Promise.all([params, searchParams]);
  const target = allClubsPath(year, query[CLUB_FILTER_PARAM]);
  if (target) redirect(target);
  return seasonFixturesMetadata(year, query[CLUB_FILTER_PARAM]);
}

export default async function SeasonFixturesClubPage({ params, searchParams }: Props) {
  const [{ year }, query] = await Promise.all([params, searchParams]);
  const target = allClubsPath(year, query[CLUB_FILTER_PARAM]);
  if (target) redirect(target);
  return <SeasonFixturesView yearParam={year} clubQuery={query[CLUB_FILTER_PARAM]} />;
}
