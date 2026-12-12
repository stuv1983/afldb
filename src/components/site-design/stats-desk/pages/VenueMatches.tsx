// components | stats-desk VenueMatches presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Pagination } from '@/components/Pagination';
import type { VenueMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import { sdStat, sdText, SdTable, type SdColumn } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Section } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import type { VenueMatchRow } from '@/db/queries/venues';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

const COLUMNS: SdColumn<VenueMatchRow>[] = [
  sdText('date', 'Date', (m: VenueMatchRow) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
  sdText('round', 'Round', (m: VenueMatchRow) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`, { abbr: 'Rd' }),
  sdText('home', 'Home', (m: VenueMatchRow) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link>),
  sdText('score', 'Score', (m: VenueMatchRow) => `${m.homeScore}–${m.awayScore}`, { align: 'end' }),
  sdText('away', 'Away', (m: VenueMatchRow) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link>),
  sdStat('crowd', 'Crowd', undefined, (m: VenueMatchRow) => m.attendance),
];

/**
 * `/venues/[slug]/matches` in Stats Desk (AFLDB-ISSUE-388 P5): Classic's trail, `h1` and match count, then the paged
 * match history as one hooked table, newest first as the query returns it, with the page range in the caption and
 * `Pagination` reused. The crowd is a statistic (a match with no recorded attendance is not recorded, a recorded zero
 * is 0). An empty history keeps the `h1` and Classic's block with its way back to the ground.
 */
export function StatsDeskVenueMatches({
  venue, matches, total, page, pageSize, from, to, venuePagePath, breadcrumbs,
}: VenueMatchesDesignProps) {
  return (
    <div className="ds-page" data-ds-page="venue-matches">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={`${venue.canonicalName} — Match History`} subline={`${formatNumber(total)} matches`} />

      <div className="ds-board">
        {total === 0 ? (
          <div className="ds-empty">
            <h2>No matches found</h2>
            <p><Link href={venuePagePath}>Back to {venue.canonicalName}</Link></p>
          </div>
        ) : (
          <>
            <P5Section title="Match history">
              <SdTable
                columns={COLUMNS}
                rows={matches}
                rowKey={(m) => String(m.id)}
                ariaLabel={`${venue.canonicalName} match history`}
                tableName="match-history"
                caption={`${venue.canonicalName} — matches ${from.toLocaleString('en-AU')}–${to.toLocaleString('en-AU')} of ${total.toLocaleString('en-AU')}, newest first`}
              />
            </P5Section>
            <div className="ds-pagination">
              <Pagination basePath={`${venuePagePath}/matches`} params={{}} page={page} pageSize={pageSize} total={total} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
