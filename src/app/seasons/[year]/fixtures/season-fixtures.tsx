// app | Shared renderer and metadata for the season fixture page and its club view
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { Breadcrumbs, type Crumb } from '@/components/Breadcrumbs';
import { FixtureClubFilter, isFilteredEmpty } from '@/components/fixtures/FixtureClubFilter';
import {
  FixtureDate, FixtureSideName, FixtureStatus, FixtureTime, FixtureVenue,
} from '@/components/fixtures/FixtureParts';
import { SeasonFixturesDesign } from '@/components/site-design/pages/SeasonFixturesDesign';
import { getClub } from '@/db/queries/clubs';
import { getSeasonFixtures } from '@/db/queries/fixtures';
import { getSeason } from '@/db/queries/seasons';
import {
  clubFilterView, filterFixturesByClub, fixtureClubOptions, parseClubParam, type FixtureClubFilterView,
} from '@/lib/fixtures/club-filter';
import {
  FIXTURE_NOTE, fixtureCountText, fixturesPath, formatRecordedDate, groupFixtureRounds,
} from '@/lib/fixtures/public';
import { seasonPath } from '@/lib/format';
import { parseSeason } from '@/lib/params';
import { isFilteredView, notFoundMetadata, pageMetadata } from '@/lib/seo';
import { getEffectiveSiteDesign } from '@/lib/site-design';

/**
 * AFLDB-ISSUE-411: `/seasons/[year]/fixtures`, for both of its routes.
 *
 * - `page.tsx` (ISR, 1 h, prerendered per fixture season) renders every club and reads no search parameter.
 * - `by-club/page.tsx` (force-dynamic) renders `?club=<slug>`: `next.config.ts` rewrites a request for the fixture page
 *   that carries a non-empty `club` parameter to it before the filesystem, so the public URL stays
 *   `/seasons/<year>/fixtures?club=<slug>` (shareable; the Caddy path shape already admits the query) and the cached
 *   page is untouched. Being dynamic, the club view persists no ISR entry for any parameter value (AFLDB-ISSUE-357) and
 *   is never stale (D-411-7 and D-411-11 do not apply to it). It is `noindex, follow` with the unfiltered page as its
 *   canonical, like every other filtered view (`isFilteredView`).
 *
 * Both read the season's rows once and filter them in memory (`@/lib/fixtures/club-filter`), so a club's view shows
 * exactly the rows of the full page that name it, in the same order.
 */

type ClubQuery = string | string[] | undefined;

/**
 * The season a fixture page is for. A fixture is intent about a season the register may not have reached yet
 * (AFLDB-ISSUE-162 D-3: no `seasons` row is needed, or created, for a fixture), so a season with fixtures but no
 * `seasons` row still has a fixture page (league AFL: the public `fixtures` table is AFL only), without a link to a
 * season page that does not exist. A season with neither is not found. Memoised per request (metadata and page).
 */
const fixtureSeason = cache(async (year: number) => {
  const [season, fixtures] = await Promise.all([getSeason(year), getSeasonFixtures(year)]);
  if (!season && fixtures.rows.length === 0) return null;
  return {
    year,
    league: season?.league ?? 'AFL',
    seasonHref: season ? seasonPath(year) : null,
    ...fixtures,
  };
});

/** The season, the rows to show and the filter's view; null when the season is not found. */
async function resolveSeasonFixtures(yearParam: string, clubQuery: ClubQuery) {
  const parsed = parseSeason(yearParam);
  if (!parsed) return null;
  const season = await fixtureSeason(parsed);
  if (!season) return null;
  // A season with no fixture has nothing to filter: its page is the empty state, whatever the parameter says.
  const param = season.rows.length === 0 ? { kind: 'none' as const } : parseClubParam(clubQuery);
  let knownName: string | null = null;
  if (param.kind === 'slug' && !fixtureClubOptions(season.rows).some((o) => o.slug === param.slug)) {
    // Named from `clubs` (parameterised lookup), never from the parameter: "No 2027 fixture is recorded for Fitzroy."
    knownName = (await getClub(param.slug))?.name ?? null;
  }
  const filter = filterFixturesByClub(season.rows, param, () => knownName);
  const view: FixtureClubFilterView | null = season.rows.length === 0
    ? null
    : clubFilterView(filter, season.year, fixturesPath(season.year));
  const club = filter.selection.kind === 'club' ? filter.selection.club : null;
  return { season, rows: filter.rows, view, club };
}

export async function seasonFixturesMetadata(yearParam: string, clubQuery: ClubQuery): Promise<Metadata> {
  const resolved = await resolveSeasonFixtures(yearParam, clubQuery);
  if (!resolved) return notFoundMetadata('Season');
  const { season, club } = resolved;
  const filtered = isFilteredView({ club: clubQuery });
  const subject = club ? `${season.year} ${season.league} Fixture: ${club.name}` : `${season.year} ${season.league} Fixture`;
  return pageMetadata({
    title: `${subject} — Rounds, Dates, Times & Venues`,
    description: club
      ? `${club.name}'s ${season.year} ${season.league} fixture as recorded in AFLDB: every scheduled match, home and away, `
        + 'by round, with its date, venue-local time and venue, and a link to the result once played.'
      : `The ${season.year} ${season.league} fixture as recorded in AFLDB: every scheduled match by round, `
        + 'with its date, venue-local time and venue, and a link to the result once played.',
    // The unfiltered page is the canonical of every club view.
    path: fixturesPath(season.year),
    noindex: season.rows.length === 0 || filtered,
  });
}

export async function SeasonFixturesView({ yearParam, clubQuery }: { yearParam: string; clubQuery: ClubQuery }) {
  const resolved = await resolveSeasonFixtures(yearParam, clubQuery);
  if (!resolved) notFound();

  const { season, rows, view, club } = resolved;
  const { recordedOn, seasonHref } = season;
  const rounds = groupFixtureRounds(rows);
  const recorded = formatRecordedDate(recordedOn);
  const title = club ? `${season.year} ${season.league} Fixture: ${club.name}` : `${season.year} ${season.league} Fixture`;
  const breadcrumbs: Crumb[] = [
    { label: 'Seasons', href: '/seasons' },
    { label: `${season.year} ${season.league}`, href: seasonHref ?? undefined },
    ...(view?.resetHref ? [{ label: 'Fixture', href: view.resetHref }, { label: club ? club.name : 'Club' }] : [{ label: 'Fixture' }]),
  ];

  const design = await getEffectiveSiteDesign();
  if (design !== 'classic') return (
    <SeasonFixturesDesign
      design={design}
      season={{ year: season.year, league: season.league }}
      title={title}
      rounds={rounds}
      total={rows.length}
      recorded={recorded}
      seasonHref={seasonHref}
      clubFilter={view}
      breadcrumbs={breadcrumbs}
    />
  );

  return (
    <>
      <Breadcrumbs items={breadcrumbs} />

      <div className="page-header">
        <h1>{title}</h1>
        <p className="subtitle">
          {fixtureCountText(rows.length)} · {rounds.length} {rounds.length === 1 ? 'round' : 'rounds'}
          {recorded && <> · Fixture as recorded {recorded}</>}
        </p>
      </div>

      {view && <FixtureClubFilter view={view} className="fx-club-filter" />}

      {isFilteredEmpty(view, rows.length) ? (
        <div className="empty">
          <h2>No fixtures to show</h2>
          <p>
            {view.status}{' '}
            <Link href={view.action}>Show every club’s {season.year} fixture</Link>
          </p>
        </div>
      ) : rows.length === 0 ? (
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
