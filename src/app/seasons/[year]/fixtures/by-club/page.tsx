// app | Force-dynamic club view of the season fixture reached by rewrite
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Metadata } from 'next';

import { CLUB_FILTER_PARAM } from '@/lib/fixtures/club-filter';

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
 */
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ year: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ year }, query] = await Promise.all([params, searchParams]);
  return seasonFixturesMetadata(year, query[CLUB_FILTER_PARAM]);
}

export default async function SeasonFixturesClubPage({ params, searchParams }: Props) {
  const [{ year }, query] = await Promise.all([params, searchParams]);
  return <SeasonFixturesView yearParam={year} clubQuery={query[CLUB_FILTER_PARAM]} />;
}
