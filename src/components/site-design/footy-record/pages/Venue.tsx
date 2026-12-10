// components | Footy Record venue presentation: a ground's record board and recent matches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { VenuePlayerLeaders } from '@/components/VenuePlayerLeaders';
import type { VenueDesignProps } from '@/components/site-design/pages/types';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { formatNumber, formatSpan } from '@/lib/format';

import { FrFigures, FrFold } from './fr-p3-parts';
import { FR_GLYPH } from './fr-parts';
import {
  FrFirstLatest,
  FrVenueClubs,
  FrVenueRecent,
  FrVenueRecords,
  hasVenueRecords,
} from './VenueTables';

/**
 * `/venues/[slug]` in Footy Record (AFLDB-ISSUE-388 P3). Classic's section order: the figures, First & most recent
 * match, Venue records, Club records, Player leaders (Classic's own boards, reused: their totals sum only matches
 * where the statistic was recorded) and Recent matches. A crowd that was never recorded prints `n/r`; a recorded 0
 * prints 0; the "N of M matches have no recorded attendance" sentence is Classic's.
 */
export function FootyRecordVenue({
  venue,
  overview,
  clubRecords,
  records,
  leaders,
  preview,
  previewMatches,
  matchesPath,
  breadcrumbs,
}: VenueDesignProps) {
  const name = venue.canonicalName;
  return (
    <div className="ds-page ds-fr-venue" data-ds-page="venue">
      <Breadcrumbs items={breadcrumbs} />

      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">{formatSpan(venue.firstSeason, venue.lastSeason)}</p>
        <h1>{venue.canonicalName}</h1>
        {venue.legacyName && venue.legacyName !== venue.canonicalName && (
          <p className="ds-fr-lede">Also recorded as “{venue.legacyName}”</p>
        )}
      </header>

      <FrFigures
        table="venue-overview"
        row="overview"
        ariaLabel="Venue figures"
        items={[
          { label: 'Matches', col: 'matches', node: <StatValue value={overview.matches} glyph={FR_GLYPH} /> },
          { label: 'Average crowd', col: 'avgAttendance', node: <StatValue value={overview.avgAttendance} glyph={FR_GLYPH} /> },
          {
            label: 'Record crowd',
            col: 'recordCrowd',
            node: <StatValue value={records.highestAttendance?.attendance ?? null} glyph={FR_GLYPH} />,
          },
        ]}
      />

      {(overview.firstMatch || overview.latestMatch) && (
        <div className="ds-fr-section">
          <FrFold title="First & most recent match">
            {overview.matchesWithAttendance < overview.matches && (
              <p className="ds-fr-section-note">
                {formatNumber(overview.matches - overview.matchesWithAttendance)} of{' '}
                {formatNumber(overview.matches)} matches have no recorded attendance.
              </p>
            )}
            <FrFirstLatest overview={overview} venueName={name} />
          </FrFold>
        </div>
      )}

      {hasVenueRecords(records) && (
        <div className="ds-fr-section">
          <FrFold title="Venue records">
            <p className="ds-fr-section-note">
              {name}&rsquo;s headline records, from every recorded VFL/AFL match at the ground. A match with no
              recorded attendance is never counted as a small crowd.
            </p>
            <FrVenueRecords records={records} venueName={name} />
          </FrFold>
        </div>
      )}

      {clubRecords.length > 0 && (
        <div className="ds-fr-section">
          <FrFold title="Club records">
            <p className="ds-fr-section-note">
              Every club to have played at {name}, by matches played there. Each historical club identity is
              listed separately. Win % is wins ÷ games; a draw is not half a win.
            </p>
            <FrVenueClubs rows={clubRecords} venueName={name} />
          </FrFold>
        </div>
      )}

      <div className="ds-fr-embed">
        <VenuePlayerLeaders leaders={leaders} venueName={name} />
      </div>

      <div className="ds-fr-section">
        <FrFold title="Recent matches" count={`${formatNumber(preview.total)} in all`}>
          <p className="ds-fr-section-note">
            The {Math.min(previewMatches, preview.total)} most recent matches at this venue.{' '}
            {preview.total > previewMatches && (
              <Link href={matchesPath}>Complete match history ({formatNumber(preview.total)}) →</Link>
            )}
          </p>
          <FrVenueRecent rows={preview.rows} venueName={name} />
        </FrFold>
      </div>
    </div>
  );
}
