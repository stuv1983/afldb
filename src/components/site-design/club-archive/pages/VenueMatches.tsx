// components | club-archive VenueMatches presentation: a ground's complete match history
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Pagination } from '@/components/Pagination';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState, HookedTable } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { VenueMatchesDesignProps } from '@/components/site-design/pages/types-p5';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenueMatchRow } from '@/db/queries/venues';
import { clubPath, formatDate, formatNumber, formatRoundShort, matchPath } from '@/lib/format';

/** The crowd is a statistic: never recorded is "not rec.", a recorded 0 prints 0. */
const COLUMNS: DsColumn<VenueMatchRow>[] = [
  textCol('date', 'Date', (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>, { rowHeader: true }),
  textCol('round', 'Rd', (m) => <span className="ds-ca-nowrap">{m.season} {formatRoundShort(m.roundType, m.roundNumber)}</span>),
  textCol('home', 'Home', (m) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link>),
  textCol('score', 'Score', (m) => <span className="ds-ca-score">{m.homeScore}–{m.awayScore}</span>, { align: 'end' }),
  textCol('away', 'Away', (m) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link>),
  statCol('crowd', 'Crowd', (m) => m.attendance),
];

/**
 * `/venues/[slug]/matches` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders `Breadcrumbs` here, so the root
 * carries no `data-ds-shell-trail`. The head is Classic's `h1` and count; with no matches Classic's empty block and its
 * link back to the venue; otherwise the history table (Classic's caption, newest first as given) and Classic's
 * `Pagination` for `${venuePagePath}/matches`.
 */
export function ClubArchiveVenueMatches({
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
    <div className="ds-page" data-ds-page="venue-matches">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker="Ground · Complete match history"
        title={`${venue.canonicalName} — Match History`}
        lede={`${formatNumber(total)} matches`}
      />

      {total === 0 ? (
        <EmptyState title="No matches found">
          <Link href={venuePagePath}>Back to {venue.canonicalName}</Link>
        </EmptyState>
      ) : (
        <CaSection id="match-history" title="Match history">
          <HookedTable
            id="match-history"
            ariaLabel={`${venue.canonicalName} match history`}
            columns={COLUMNS}
            rows={matches}
            rowKey={(m) => m.id}
            caption={(
              <>
                {venue.canonicalName} — matches {from.toLocaleString('en-AU')}–{to.toLocaleString('en-AU')}{' '}
                of {total.toLocaleString('en-AU')}, newest first
              </>
            )}
          />
          <div className="ds-ca-pager">
            <Pagination basePath={`${venuePagePath}/matches`} params={{}} page={page} pageSize={pageSize} total={total} />
          </div>
        </CaSection>
      )}
    </div>
  );
}
