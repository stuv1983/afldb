import type { Metadata } from 'next';

import { listFixtureSeasons } from '@/db/queries/fixtures';

import { SeasonFixturesView, seasonFixturesMetadata } from './season-fixtures';

/**
 * AFLDB-ISSUE-411: a season's AFL fixture, from the stored `fixtures` table. ISR like the season page (1 h). An AFL
 * Tables results settle or an admin fixture amendment revalidates it on every worker where `AFLDB_REVALIDATE_*` is
 * configured (`/api/internal/revalidate-season`, `/admin/fixtures/revalidate`); the AFL API settles, the fixture
 * settle included, post nothing (D-232-3), so their changes appear within the ISR window.
 * Round navigation is by anchor (`#round-1`, `#round-gf`), so the page reads no search parameter and stays cacheable.
 * One club's season (`?club=<slug>`, owner decision A) never reaches this route: `next.config.ts` rewrites it to the
 * force-dynamic `by-club` child (see `./season-fixtures.tsx`), so this cached page is the same for every visitor.
 */
export const revalidate = 3600;

/** Only the seasons that have a fixture are prerendered; any other season renders on demand (and states it has none). */
export async function generateStaticParams() {
  const seasons = await listFixtureSeasons();
  return seasons.map((season) => ({ year: String(season) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const { year } = await params;
  return seasonFixturesMetadata(year, undefined);
}

export default async function SeasonFixturesPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { year } = await params;
  return <SeasonFixturesView yearParam={year} clubQuery={undefined} />;
}
