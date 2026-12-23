// components | The fixture table columns the three designs share (AFLDB-ISSUE-411)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  FixtureDate, FixtureSideName, FixtureStatus, FixtureTime, FixtureVenue,
} from '@/components/fixtures/FixtureParts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { fixtureCountText, type ClubUpcomingFixture, type FixtureRoundGroup, type FixtureView } from '@/lib/fixtures/public';

/**
 * Classic's six fixture columns (Date, Time, Home, Away, Venue, Status) as text columns: a fixture holds no statistic,
 * so no cell is ever `stat` and no "not recorded" glyph appears (a TBC value is a word). `muted` is the design's own
 * muted class. The cell keys are the parity keys Classic carries as `data-fx-col`.
 */
export function fixtureColumns(muted: string): DsColumn<FixtureView>[] {
  return [
    { key: 'date', label: 'Date', kind: 'text', render: (f) => <FixtureDate view={f} muted={muted} /> },
    { key: 'time', label: 'Time', kind: 'text', render: (f) => <FixtureTime view={f} muted={muted} /> },
    { key: 'home', label: 'Home', kind: 'text', render: (f) => <FixtureSideName side={f.home} muted={muted} /> },
    { key: 'away', label: 'Away', kind: 'text', render: (f) => <FixtureSideName side={f.away} muted={muted} /> },
    { key: 'venue', label: 'Venue', kind: 'text', render: (f) => <FixtureVenue view={f} muted={muted} /> },
    { key: 'status', label: 'Status', kind: 'text', render: (f) => <FixtureStatus view={f} muted={muted} /> },
  ];
}

/** The club panel's columns: Date (with year), Round, Opponent, Home/Away, Time, Venue. */
export function clubFixtureColumns(muted: string): DsColumn<ClubUpcomingFixture>[] {
  return [
    { key: 'date', label: 'Date', kind: 'text', render: (f) => <FixtureDate view={f} muted={muted} long withTag /> },
    { key: 'round', label: 'Round', kind: 'text', render: (f) => f.roundLabel },
    { key: 'opponent', label: 'Opponent', kind: 'text', render: (f) => <FixtureSideName side={f.opponent} muted={muted} /> },
    { key: 'homeOrAway', label: 'Home/Away', abbr: 'H/A', kind: 'text', render: (f) => f.homeOrAway },
    { key: 'time', label: 'Time', kind: 'text', render: (f) => <FixtureTime view={f} muted={muted} /> },
    { key: 'venue', label: 'Venue', kind: 'text', render: (f) => <FixtureVenue view={f} muted={muted} /> },
  ];
}

/**
 * The round jump list: one in-page link per round, in order, inside a labelled `nav`. Plain anchors, no script; the
 * design styles `className`.
 */
export function FixtureRoundNav({ rounds, className }: { rounds: readonly FixtureRoundGroup[]; className: string }) {
  return (
    <nav aria-label="Rounds" className={className} data-fx-rounds="">
      <ul>
        {rounds.map((round) => (
          <li key={round.anchor}>
            <a href={`#${round.anchor}`} aria-label={round.label}>{round.short}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The links under the club panel, one pair per season the upcoming fixtures belong to: the club's complete season
 * fixture (the fixture page filtered to the club, owner decision A, 23 Dec 2026 evening) and the full fixture of every
 * club.
 *
 * The club view is a plain `<a>` (a document navigation), never `next/link`: it shares its pathname with the cached
 * all-clubs page and differs only by `?club=`, which `next.config.ts` rewrites on the server. Once the client router
 * holds the all-clubs page for that pathname (the "All clubs" link beside it is prefetched as soon as it scrolls into
 * view), a client navigation to `?club=` rendered the all-clubs page under the club URL (isolated build, 23 Dec 2026).
 * A document request always reaches the rewrite, and nothing is prefetched for it.
 */
export function ClubFixtureSeasonLinks({
  seasons, clubName,
}: { seasons: readonly { season: number; href: string; clubHref: string | null }[]; clubName: string }) {
  return (
    <>
      {seasons.map((s, i) => (
        <span key={s.season} data-fx-season-links={s.season}>
          {i > 0 ? ' · ' : null}
          {s.clubHref ? (
            <>
              <a href={s.clubHref}>{clubName}’s full {s.season} fixture</a>
              {' · '}
              <Link href={s.href}>All clubs</Link>
            </>
          ) : (
            <Link href={s.href}>Full {s.season} fixture</Link>
          )}
        </span>
      ))}
    </>
  );
}

/** The season page's link to its fixture (AFLDB-ISSUE-411), worded as Classic words it. */
export function SeasonFixtureLink({ year, fixtures }: { year: number; fixtures: { href: string; count: number } }) {
  return (
    <p className="ds-fx-back" data-fx-season-link="">
      <Link href={fixtures.href}>{year} fixture</Link>
      {' '}· {fixtureCountText(fixtures.count)} by round, with dates, venue-local times and venues
    </p>
  );
}
