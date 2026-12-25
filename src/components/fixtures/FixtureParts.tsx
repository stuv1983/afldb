// components | The fixture cell contents every presentation shares (Classic and the three designs)
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import {
  DATE_TBC, TIME_TBC, VENUE_TBC, fixtureCountText, type FixtureSide, type FixtureView,
} from '@/lib/fixtures/public';

/**
 * AFLDB-ISSUE-411. The words and links of a fixture cell, stated once so Classic, Footy Record, Stats Desk and Club
 * Archive print the same facts: a design chooses only the muted class its own stylesheet styles (`muted`,
 * `ds-fr-muted`, `ds-muted`, `ds-ca-muted`) and the table or list around these. No query, no request read.
 *
 * Unknown values are words ("Date TBC", "TBC", "Venue TBC"), never a blank, a 0 or a midnight. A participant that is
 * not yet a club prints the provider's label verbatim, marked for assistive technology as not yet decided.
 */

/**
 * The label's wrapper is the containing block of its visually hidden note (`position: relative`). Without it the
 * absolutely positioned note is laid out against the page, outside the table's own scroll region, and a label in a
 * column beyond the viewport widened the whole page on a phone (AFLDB-ISSUE-411, cycle 23 Dec: 14 px of page scroll
 * at 360 px on the 2027 fixture, whose finals carry labels).
 */
const LABEL_STYLE = { position: 'relative' } as const;

export function FixtureSideName({ side, muted }: { side: FixtureSide; muted: string }) {
  if (side.kind === 'club') return <Link href={side.href}>{side.name}</Link>;
  return (
    <span className={muted} data-fx-label="" style={LABEL_STYLE}>
      <i>{side.label}</i>
      <span className="visually-hidden"> (not yet decided)</span>
    </span>
  );
}

/**
 * The date, or "Date TBC". `withTag` (lists with no status column: the club panel) adds the fixture's schedule tag,
 * "Postponed" or "Rescheduled" (AFLDB-ISSUE-411 D-411-5) or, for a past date, "No result yet" or "Check date" (AFLDB-ISSUE-438), so that indicator is shown wherever the fixture is listed.
 */
export function FixtureDate({
  view, muted, long = false, withTag = false,
}: { view: FixtureView; muted: string; long?: boolean; withTag?: boolean }) {
  const date = view.date === null
    ? <span className={muted}>{DATE_TBC}</span>
    : <time dateTime={view.date}>{long ? view.dateTextLong : view.dateText}</time>;
  if (!withTag || view.scheduleTag === null) return date;
  return (
    <>
      {date} <span data-fx-schedule-tag={view.state}>· {view.scheduleTag}</span>
    </>
  );
}

/** "7:40 pm local time" / "7:40 pm AEDT"; "TBC" with no time. The zone words are never dropped. */
export function FixtureTime({ view, muted }: { view: FixtureView; muted: string }) {
  if (view.zoneText === null) return <span className={muted}>{TIME_TBC}</span>;
  return (
    <>
      {view.timeText} <span className={muted}>{view.zoneText}</span>
    </>
  );
}

export function FixtureVenue({ view, muted }: { view: FixtureView; muted: string }) {
  if (view.venue === null) return <span className={muted}>{VENUE_TBC}</span>;
  return view.venue.href ? <Link href={view.venue.href}>{view.venue.name}</Link> : <>{view.venue.name}</>;
}

/**
 * The fixture's state in words, then its link: a played fixture links to its match; a result recorded but not bound
 * to this fixture links to the season's results. A cancellation is the generic word only ("Cancelled", "Abandoned"):
 * no reason is public (owner decision B, 23 Dec 2026 evening).
 */
export function FixtureStatus({ view }: { view: FixtureView; muted: string }) {
  return (
    <span data-fx-state={view.state}>
      {view.resultHref ? (
        <>
          {view.statusText}: <Link href={view.resultHref}>{view.resultLabel}</Link>
        </>
      ) : (
        view.statusText
      )}
    </span>
  );
}

/** "Home v Away" in one line, each side linked or labelled. */
export function FixtureMatchup({ view, muted }: { view: FixtureView; muted: string }) {
  return (
    <>
      <FixtureSideName side={view.home} muted={muted} /> v <FixtureSideName side={view.away} muted={muted} />
    </>
  );
}

/**
 * `/seasons` (owner decision D, 23 Dec 2026 evening): a season with a recorded fixture but no `seasons` row has no
 * season page to carry its fixture link (D-411-6), so the seasons index links it, one line per such season, in every
 * design. Nothing renders when every fixture season has its season page (production since ISSUE-350).
 */
export function FixtureSeasonsWithoutSummary({
  seasons, className,
}: { seasons: readonly { season: number; href: string; count: number }[]; className: string }) {
  if (seasons.length === 0) return null;
  return (
    <>
      {seasons.map((s) => (
        <p key={s.season} className={className} data-fx-upcoming-season={s.season}>
          <Link href={s.href}>{s.season} fixture</Link>
          {' '}· {fixtureCountText(s.count)} by round, with dates, venue-local times and venues. AFLDB has no {s.season}
          {' '}season summary yet.
        </p>
      ))}
    </>
  );
}
