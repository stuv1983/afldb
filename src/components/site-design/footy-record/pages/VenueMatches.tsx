// components | footy-record VenueMatches presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Pagination } from '@/components/Pagination';
import type { VenueMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenueMatchRow } from '@/db/queries/venues';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

import { FrEmpty, FrP4Masthead } from './fr-p4-parts';
import { FrP5Section, FrP5Table } from './fr-p5-parts';

/** Classic's six columns. The crowd is a statistic: null prints `n/r`, a recorded zero prints `0`. */
const COLUMNS: DsColumn<VenueMatchRow>[] = [
  { key: 'date', label: 'Date', kind: 'text', render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link> },
  { key: 'round', label: 'Round', abbr: 'Rd', kind: 'text', render: (m) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}` },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link> },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => `${m.homeScore}–${m.awayScore}` },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link> },
  { key: 'crowd', label: 'Crowd', kind: 'stat', value: (m) => m.attendance },
];

/**
 * `/venues/[slug]/matches` in Footy Record (AFLDB-ISSUE-388 P5): the venue's whole match history, newest first, one
 * page of a hundred, as a ruled table with the date pinned. Classic's trail, `h1` and subtitle count come first; the
 * empty state keeps the `h1` and offers the way back; `Pagination` is Classic's. The range is stated in the note above
 * the table, outside its scroll region.
 */
export function FootyRecordVenueMatches({
  venue,
  matches,
  total,
  page,
  pageSize,
  from,
  to,
  venuePagePath,
  breadcrumbs,
}: VenueMatchesDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page" data-ds-page="venue-matches">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Every match played here" title={`${venue.canonicalName} — Match History`}>
        <p className="ds-fr-lede">{formatNumber(total)} matches</p>
      </FrP4Masthead>

      {total === 0 ? (
        <FrEmpty title="No matches found">
          <Link href={venuePagePath}>Back to {venue.canonicalName}</Link>
        </FrEmpty>
      ) : (
        <FrP5Section title="Match history">
          <FrP5Table
            id="match-history"
            ariaLabel={`${venue.canonicalName} match history`}
            caption={`${venue.canonicalName} — matches ${from.toLocaleString('en-AU')}–${to.toLocaleString('en-AU')} of ${total.toLocaleString('en-AU')}, newest first`}
            columns={COLUMNS}
            rows={matches}
            rowKey={(m) => m.id}
            pin={1}
          />
          <Pagination basePath={`${venuePagePath}/matches`} params={{}} page={page} pageSize={pageSize} total={total} />
        </FrP5Section>
      )}
    </div>
  );
}
