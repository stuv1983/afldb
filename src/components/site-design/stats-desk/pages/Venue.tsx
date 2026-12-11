// components | Stats Desk venue presentation: ground overview, first and latest match, records, clubs, recent matches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { VenuePlayerLeaders } from '@/components/VenuePlayerLeaders';
import type { VenueDesignProps } from '@/components/site-design/pages/types';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdStrip } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdCrumbs } from '@/components/site-design/stats-desk/pages/sd-parts';
import {
  VenueClubTable,
  VenueFirstLatest,
  VenueRecent,
  VenueRecordBoard,
} from '@/components/site-design/stats-desk/pages/sd-venue-coach-parts';
import { formatSpan } from '@/lib/format';

/**
 * `/venues/[slug]` in Stats Desk (AFLDB-ISSUE-388 P3). Classic's order is kept: the three-figure overview strip, the
 * first and most recent match, the record board, club records, the player leaders and the recent matches. Crowds are
 * statistics (`n/r` for a match with no recorded attendance, 0 for a recorded zero); the five leader boards are Classic's
 * own component under a `ds-` wrapper, because every figure in them is a sum over recorded matches only.
 */
export function StatsDeskVenue({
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
  return (
    <div className="ds-page" data-ds-page="venue">
      <SdCrumbs items={breadcrumbs} />

      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{venue.canonicalName}</h1>
          <p className="ds-subline">
            {formatSpan(venue.firstSeason, venue.lastSeason)}
            {venue.legacyName && venue.legacyName !== venue.canonicalName && (
              <> · also recorded as “{venue.legacyName}”</>
            )}
          </p>
        </div>
      </header>

      <SdStrip
        table="venue-overview"
        row="overview"
        items={[
          { label: 'Matches', col: 'matches', content: <StatValue value={overview.matches} glyph="nr" /> },
          { label: 'Average crowd', col: 'avgAttendance', content: <StatValue value={overview.avgAttendance} glyph="nr" /> },
          {
            label: 'Record crowd',
            col: 'recordCrowd',
            content: <StatValue value={records.highestAttendance?.attendance ?? null} glyph="nr" />,
          },
        ]}
      />

      <div className="ds-board">
        {(overview.firstMatch || overview.latestMatch) && (
          <VenueFirstLatest
            venueName={venue.canonicalName}
            firstMatch={overview.firstMatch}
            latestMatch={overview.latestMatch}
            noteCount={{
              missing: overview.matches - overview.matchesWithAttendance,
              total: overview.matches,
            }}
          />
        )}
        <VenueRecordBoard records={records} venueName={venue.canonicalName} />
        {clubRecords.length > 0 && <VenueClubTable clubs={clubRecords} venueName={venue.canonicalName} />}
        <div className="ds-reused">
          <VenuePlayerLeaders leaders={leaders} venueName={venue.canonicalName} />
        </div>
        <VenueRecent venue={venue} preview={preview} previewMatches={previewMatches} matchesPath={matchesPath} />
      </div>
    </div>
  );
}
