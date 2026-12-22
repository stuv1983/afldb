import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import {
  FixtureDate, FixtureSideName, FixtureStatus, FixtureTime, FixtureVenue,
} from '@/components/fixtures/FixtureParts';
import { SeasonFixturesDesign } from '@/components/site-design/pages/SeasonFixturesDesign';
import { getSeasonFixtures, listFixtureSeasons } from '@/db/queries/fixtures';
import { getSeason } from '@/db/queries/seasons';
import {
  FIXTURE_NOTE, fixtureCountText, fixturesPath, formatRecordedDate, groupFixtureRounds,
} from '@/lib/fixtures/public';
import { seasonPath } from '@/lib/format';
import { parseSeason } from '@/lib/params';
import { notFoundMetadata, pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';

/**
 * AFLDB-ISSUE-411: a season's AFL fixture, from the stored `fixtures` table. ISR like the season page (1 h). An AFL
 * Tables results settle or an admin fixture amendment revalidates it on every worker where `AFLDB_REVALIDATE_*` is
 * configured (`/api/internal/revalidate-season`, `/admin/fixtures/revalidate`); the AFL API settles, the fixture
 * settle included, post nothing (D-232-3), so their changes appear within the ISR window.
 * Round navigation is by anchor (`#round-1`, `#round-gf`), so the page reads no search parameter and stays cacheable.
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
  const parsed = parseSeason(year);
  const season = parsed ? await fixtureSeason(parsed) : null;
  if (!season) return notFoundMetadata('Season');
  const { rows } = season;
  return pageMetadata({
    title: `${season.year} ${season.league} Fixture — Rounds, Dates, Times & Venues`,
    description:
      `The ${season.year} ${season.league} fixture as recorded in AFLDB: every scheduled match by round, `
      + 'with its date, venue-local time and venue, and a link to the result once played.',
    path: fixturesPath(season.year),
    noindex: rows.length === 0,
  });
}

/**
 * The season a fixture page is for. A fixture is intent about a season the register may not have reached yet
 * (AFLDB-ISSUE-162 D-3: no `seasons` row is needed, or created, for a fixture), so a season with fixtures but no
 * `seasons` row still has a fixture page (league AFL: the public `fixtures` table is AFL only), without a link to a
 * season page that does not exist. A season with neither is not found.
 */
async function fixtureSeason(year: number) {
  const [season, fixtures] = await Promise.all([getSeason(year), getSeasonFixtures(year)]);
  if (!season && fixtures.rows.length === 0) return null;
  return {
    year,
    league: season?.league ?? 'AFL',
    seasonHref: season ? seasonPath(year) : null,
    ...fixtures,
  };
}

export default async function SeasonFixturesPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { year } = await params;
  const parsed = parseSeason(year);
  if (!parsed) notFound();

  const season = await fixtureSeason(parsed);
  if (!season) notFound();

  const { rows, recordedOn, seasonHref } = season;
  const rounds = groupFixtureRounds(rows);
  const recorded = formatRecordedDate(recordedOn);

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <SeasonFixturesDesign
      design={design}
      season={{ year: season.year, league: season.league }}
      rounds={rounds}
      total={rows.length}
      recorded={recorded}
      seasonHref={seasonHref}
      breadcrumbs={[
        { label: 'Seasons', href: '/seasons' },
        { label: `${season.year} ${season.league}`, href: seasonHref ?? undefined },
        { label: 'Fixture' },
      ]}
    />
  );

  return (
    <>
      <Breadcrumbs items={[
        { label: 'Seasons', href: '/seasons' },
        { label: `${season.year} ${season.league}`, href: seasonHref ?? undefined },
        { label: 'Fixture' },
      ]} />

      <div className="page-header">
        <h1>{season.year} {season.league} Fixture</h1>
        <p className="subtitle">
          {fixtureCountText(rows.length)} · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
          {recorded && <> · Fixture as recorded {recorded}</>}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <h2>No fixture recorded</h2>
          <p>
            AFLDB holds no scheduled matches for {season.year}.{' '}
            {seasonHref && <Link href={seasonHref}>Back to the {season.year} season</Link>}
          </p>
        </div>
      ) : (
        <>
          <p className="notice">{FIXTURE_NOTE}</p>

          <nav className="draft-year-nav" aria-label="Rounds">
            {rounds.map((round) => (
              <a key={round.anchor} className="chip" href={`#${round.anchor}`}>{round.label}</a>
            ))}
          </nav>

          {rounds.map((round) => (
            <section key={round.anchor} className="section" id={round.anchor} aria-labelledby={`${round.anchor}-title`}>
              <h2 id={`${round.anchor}-title`}>{round.label}</h2>
              <p className="section-note">{fixtureCountText(round.fixtures.length)}</p>
              <div className="table-wrap">
                <table data-fixture-table={round.anchor}>
                  <caption className="visually-hidden">{season.year} {round.label} fixture</caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Time</th>
                      <th scope="col">Home</th>
                      <th scope="col">Away</th>
                      <th scope="col">Venue</th>
                      <th scope="col">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {round.fixtures.map((f) => (
                      <tr key={f.key} data-fixture={f.key}>
                        <td data-fx-col="date"><FixtureDate view={f} muted="muted" /></td>
                        <td data-fx-col="time"><FixtureTime view={f} muted="muted" /></td>
                        <td data-fx-col="home"><FixtureSideName side={f.home} muted="muted" /></td>
                        <td data-fx-col="away"><FixtureSideName side={f.away} muted="muted" /></td>
                        <td data-fx-col="venue"><FixtureVenue view={f} muted="muted" /></td>
                        <td data-fx-col="status"><FixtureStatus view={f} muted="muted" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </>
      )}

      {seasonHref && (
        <nav className="season-nav" aria-label="Season">
          <Link className="btn btn-secondary" href={seasonHref}>← {season.year} season</Link>
        </nav>
      )}
    </>
  );
}
