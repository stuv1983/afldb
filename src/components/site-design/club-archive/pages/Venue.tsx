// components | Club Archive venue profile presentation: a ground's catalogue record
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { VenuePlayerLeaders } from '@/components/VenuePlayerLeaders';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Figure } from '@/components/site-design/club-archive/pages/p3-parts';
import {
  FirstLatestTable,
  RecentMatchesTable,
  RecordBoard,
  VenueClubsTable,
} from '@/components/site-design/club-archive/pages/venue-tables';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import type { VenueDesignProps } from '@/components/site-design/pages/types';
import { formatNumber, formatSpan } from '@/lib/format';

/**
 * `/venues/[slug]` in the Club Archive design (AFLDB-ISSUE-388 P3): the Classic trail and `h1`, the span and the
 * former name, a figures strip (matches, average crowd, record crowd), then Classic's sections in Classic's order:
 * First & most recent match (with the "N of M matches have no recorded attendance" sentence), Venue records,
 * Club records, Player leaders, Recent matches.
 *
 * Statistics are `StatValue` cells (a crowd never recorded prints `not rec.`, a recorded 0 prints 0). The record
 * board's figure is text from Classic's formatters. The player leaders are Classic's own component, reused (every
 * figure is a sum over recorded matches only). Classic has no JSON-LD here and neither does this.
 * Dropped (declared): the collapsible headers.
 */
export function ClubArchiveVenue({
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
  const hasRecords = records.highestAttendance !== null || records.lowestAttendance !== null
    || records.highestScore !== null || records.biggestMargin !== null;
  const hasLeaders = Object.values(leaders).some((rows) => rows.length > 0);

  return (
    <div className="ds-page" data-ds-page="venue">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <CaPageHead
        kicker={`Ground · ${formatSpan(venue.firstSeason, venue.lastSeason)}`}
        title={name}
      >
        <p className="ds-ca-clubline">
          {formatSpan(venue.firstSeason, venue.lastSeason)}
          {venue.legacyName && venue.legacyName !== venue.canonicalName && (
            <> · also recorded as “{venue.legacyName}”</>
          )}
        </p>
      </CaPageHead>

      <div data-ds-table="venue-overview">
        <dl data-ds-row="overview" className="ds-ca-figures" aria-label={`${name} totals`}>
          <Figure label="Matches" col="matches"><StatValue value={overview.matches} glyph="not-rec" /></Figure>
          <Figure label="Average crowd" col="avgAttendance"><StatValue value={overview.avgAttendance} glyph="not-rec" /></Figure>
          <Figure label="Record crowd" col="recordCrowd">
            <StatValue value={records.highestAttendance?.attendance ?? null} glyph="not-rec" />
          </Figure>
        </dl>
        <NotRecordedKey glyph="not-rec" />
      </div>

      {(overview.firstMatch || overview.latestMatch) && (
        <CaSection id="ca-first-latest" title="First & most recent match">
          {overview.matchesWithAttendance < overview.matches && (
            <p className="ds-ca-lede-small">
              {formatNumber(overview.matches - overview.matchesWithAttendance)} of{' '}
              {formatNumber(overview.matches)} matches have no recorded attendance.
            </p>
          )}
          <FirstLatestTable venueName={name} first={overview.firstMatch} latest={overview.latestMatch} />
        </CaSection>
      )}

      {hasRecords && (
        <CaSection id="ca-venue-records" title="Venue records">
          <p className="ds-ca-lede-small">
            {name}’s headline records, from every recorded VFL/AFL match at the ground. A match with no recorded
            attendance is never counted as a small crowd.
          </p>
          <RecordBoard records={records} venueName={name} />
        </CaSection>
      )}

      {clubRecords.length > 0 && (
        <CaSection id="ca-club-records" title="Club records">
          <p className="ds-ca-lede-small">
            Every club to have played at {name}, by matches played there. Each historical club identity is listed
            separately. Win % is wins ÷ games; a draw is not half a win.
          </p>
          <VenueClubsTable rows={clubRecords} venueName={name} />
        </CaSection>
      )}

      {hasLeaders && (
        <div className="ds-ca-classic">
          <VenuePlayerLeaders leaders={leaders} venueName={name} />
        </div>
      )}

      <CaSection id="ca-recent-matches" title="Recent matches">
        <p className="ds-ca-lede-small">
          The {Math.min(previewMatches, preview.total)} most recent matches at this venue.{' '}
          {preview.total > previewMatches && (
            <Link href={matchesPath}>Complete match history ({formatNumber(preview.total)}) →</Link>
          )}
        </p>
        <RecentMatchesTable rows={preview.rows} venueName={name} />
      </CaSection>
    </div>
  );
}
