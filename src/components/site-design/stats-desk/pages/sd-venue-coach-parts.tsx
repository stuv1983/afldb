// components | Stats Desk venue and coach tables: first and latest match, records, clubs, recent matches, career
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { VenueDesignProps } from '@/components/site-design/pages/types';
import {
  SdSection,
  SdTable,
  sdFormatted,
  sdStat,
  sdText,
  sortedBy,
  type SdColumn,
} from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import type { CoachingClubStint, CoachVenueRecord } from '@/db/queries/coaches';
import type { VenueClubRecordRow, VenueMatchBrief } from '@/db/queries/venues';
import {
  clubPath,
  formatAttendance,
  formatDate,
  formatNumber,
  formatRoundShort,
  formatSpan,
  matchPath,
  venuePath,
} from '@/lib/format';

const homeCell = (m: VenueMatchBrief) => <Link href={clubPath(m.homeSlug)}>{m.homeName}</Link>;
const awayCell = (m: VenueMatchBrief) => <Link href={clubPath(m.awaySlug)}>{m.awayName}</Link>;
const scoreCell = (m: VenueMatchBrief) => `${m.homeScore}–${m.awayScore}`;
const roundCell = (m: VenueMatchBrief) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`;
const dateLink = (m: VenueMatchBrief) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link>;

// ---- venue -----------------------------------------------------------------------------------------------------

type FirstLatest = { label: string; match: VenueMatchBrief | null };

/** A first or latest row with no match shows Classic's words ("Not recorded") across the match columns. */
const FIRST_LATEST_COLUMNS: SdColumn<FirstLatest>[] = [
  sdText('label', 'Match', (r: FirstLatest) => r.label, { rowHeader: true }),
  sdText('date', 'Date', (r: FirstLatest) => r.match && dateLink(r.match)),
  sdText('round', 'Rd', (r: FirstLatest) => r.match && roundCell(r.match)),
  sdText('home', 'Home', (r: FirstLatest) => r.match && homeCell(r.match)),
  sdText('score', 'Score', (r: FirstLatest) => r.match && scoreCell(r.match), { align: 'end' }),
  sdText('away', 'Away', (r: FirstLatest) => r.match && awayCell(r.match)),
  sdStat('attendance', 'Crowd', undefined, (r: FirstLatest) => r.match?.attendance),
];

export function VenueFirstLatest({
  venueName,
  firstMatch,
  latestMatch,
  noteCount,
}: {
  venueName: string;
  firstMatch: VenueMatchBrief | null;
  latestMatch: VenueMatchBrief | null;
  /** The matches with no recorded attendance, and the matches in all; the sentence is shown only when some are missing. */
  noteCount: { missing: number; total: number };
}) {
  return (
    <SdSection
      title="First & most recent match"
      intro={noteCount.missing > 0
        ? `${formatNumber(noteCount.missing)} of ${formatNumber(noteCount.total)} matches have no recorded attendance.`
        : undefined}
    >
      <SdTable
        tableName="venue-first-latest"
        columns={FIRST_LATEST_COLUMNS}
        rows={[
          { label: 'First match', match: firstMatch },
          { label: 'Most recent', match: latestMatch },
        ]}
        rowKey={(r) => r.label}
        ariaLabel={`First and most recent recorded match at ${venueName}`}
        caption={`First and most recent recorded match at ${venueName}`}
        emptyRow={(r) => (r.match === null ? 'Not recorded' : null)}
      />
    </SdSection>
  );
}

type RecordRow = {
  key: string;
  label: string;
  figure: ReactNode;
  match: VenueMatchBrief;
};

/** The record board: the figure is a text column outside the statistic set (a recorded 0 prints 0; the margin prints "N pts"). */
const RECORD_COLUMNS: SdColumn<RecordRow>[] = [
  sdText('record', 'Record', (r: RecordRow) => r.label, { rowHeader: true }),
  sdText('figure', 'Figure', (r: RecordRow) => r.figure, { align: 'end', hook: false }),
  sdText('home', 'Home', (r: RecordRow) => homeCell(r.match)),
  sdText('score', 'Score', (r: RecordRow) => scoreCell(r.match), { align: 'end' }),
  sdText('away', 'Away', (r: RecordRow) => awayCell(r.match)),
  sdText('date', 'Date', (r: RecordRow) => dateLink(r.match)),
];

export function VenueRecordBoard({
  records,
  venueName,
}: {
  records: VenueDesignProps['records'];
  venueName: string;
}) {
  const { highestAttendance, lowestAttendance, highestScore, biggestMargin } = records;
  const rows: RecordRow[] = [];
  if (highestAttendance) {
    rows.push({
      key: 'highest-attendance',
      label: 'Highest attendance',
      figure: <strong>{formatAttendance(highestAttendance.attendance)}</strong>,
      match: highestAttendance,
    });
  }
  if (lowestAttendance) {
    rows.push({
      key: 'lowest-attendance',
      label: 'Lowest recorded attendance',
      figure: <strong>{formatAttendance(lowestAttendance.attendance)}</strong>,
      match: lowestAttendance,
    });
  }
  if (highestScore) {
    rows.push({
      key: 'highest-score',
      label: 'Highest team score',
      figure: (
        <>
          <strong>{formatNumber(highestScore.score)}</strong>
          <span className="ds-muted ds-figure-club"> <Link href={clubPath(highestScore.scoringClubSlug)}>{highestScore.scoringClubName}</Link></span>
        </>
      ),
      match: highestScore,
    });
  }
  if (biggestMargin) {
    rows.push({
      key: 'biggest-margin',
      label: 'Biggest winning margin',
      figure: <strong>{formatNumber(biggestMargin.margin)} pts</strong>,
      match: biggestMargin,
    });
  }
  if (rows.length === 0) return null;

  return (
    <SdSection
      title="Venue records"
      intro={`${venueName}’s headline records, from every recorded VFL/AFL match at the ground. A match with no recorded attendance is never counted as a small crowd.`}
    >
      <SdTable
        tableName="venue-records"
        columns={RECORD_COLUMNS}
        rows={rows}
        rowKey={(r) => r.label}
        ariaLabel={`${venueName} record board`}
        caption={`${venueName} record board`}
      />
    </SdSection>
  );
}

const CLUB_RECORD_COLUMNS: SdColumn<VenueClubRecordRow>[] = [
  sdText('club', 'Club', (c: VenueClubRecordRow) => <Link href={clubPath(c.clubSlug)}>{c.clubName}</Link>, { rowHeader: true }),
  sdStat('games', 'Games', undefined, (c: VenueClubRecordRow) => c.games),
  sdStat('wins', 'Wins', 'W', (c: VenueClubRecordRow) => c.wins),
  sdStat('draws', 'Draws', 'D', (c: VenueClubRecordRow) => c.draws),
  sdStat('losses', 'Losses', 'L', (c: VenueClubRecordRow) => c.losses),
  sdFormatted('winPct', 'Win percentage: wins divided by games', 'Win %', (c: VenueClubRecordRow) => c.winPct),
];

export function VenueClubTable({ clubs, venueName }: { clubs: VenueClubRecordRow[]; venueName: string }) {
  return (
    <SdSection
      title="Club records"
      intro={`Every club to have played at ${venueName}, by matches played there. Each historical club identity is listed separately. Win % is wins ÷ games; a draw is not half a win.`}
    >
      <SdTable
        tableName="venue-clubs"
        columns={CLUB_RECORD_COLUMNS}
        rows={clubs}
        rowKey={(c) => c.clubSlug}
        ariaLabel={`Club records at ${venueName}`}
        caption={`Club win, draw and loss records at ${venueName}`}
      />
    </SdSection>
  );
}

const RECENT_COLUMNS: SdColumn<VenueMatchBrief>[] = [
  sdText('date', 'Date', dateLink, { rowHeader: true }),
  sdText('round', 'Rd', roundCell),
  sdText('home', 'Home', homeCell),
  sdText('score', 'Score', scoreCell, { align: 'end' }),
  sdText('away', 'Away', awayCell),
  sdStat('attendance', 'Crowd', undefined, (m: VenueMatchBrief) => m.attendance),
];

export function VenueRecent({
  venue,
  preview,
  previewMatches,
  matchesPath,
}: Pick<VenueDesignProps, 'preview' | 'previewMatches' | 'matchesPath'> & { venue: VenueDesignProps['venue'] }) {
  return (
    <SdSection
      title="Recent matches"
      intro={
        <>
          The {Math.min(previewMatches, preview.total)} most recent matches at this venue.{' '}
          {preview.total > previewMatches && (
            <Link href={matchesPath}>Complete match history ({formatNumber(preview.total)}) →</Link>
          )}
        </>
      }
    >
      <SdTable
        tableName="venue-recent"
        columns={RECENT_COLUMNS}
        rows={preview.rows}
        rowKey={(m) => m.id}
        ariaLabel={`Most recent ${preview.rows.length} matches at ${venue.canonicalName}`}
        caption={`Most recent ${preview.rows.length} matches at ${venue.canonicalName}`}
      />
    </SdSection>
  );
}

// ---- coach -----------------------------------------------------------------------------------------------------

const wld = (r: { wins: number; losses: number; draws: number }) => `${r.wins}–${r.losses}–${r.draws}`;

const COACH_CLUB_COLUMNS: SdColumn<CoachingClubStint>[] = [
  sdText('club', 'Club', (c: CoachingClubStint) => <Link href={clubPath(c.clubSlug)}>{c.clubName}</Link>, { rowHeader: true }),
  sdText('seasons', 'Seasons', (c: CoachingClubStint) => formatSpan(c.firstSeason, c.lastSeason)),
  sdStat('games', 'Games', undefined, (c: CoachingClubStint) => c.games),
  sdText('wld', 'Wins, losses and draws', wld, { abbr: 'W–L–D', align: 'end' }),
  sdFormatted('winPct', 'Win percentage: a draw counts as half a win', 'Win %', (c: CoachingClubStint) => c.winPct),
  sdStat('finals', 'Finals', undefined, (c: CoachingClubStint) => c.finals),
  sdStat('grandFinals', 'Grand Finals', 'GF', (c: CoachingClubStint) => c.grandFinals),
  sdStat('premierships', 'Premierships', 'Prem', (c: CoachingClubStint) => c.premierships),
];

/** The club-by-club coaching record, earliest first season first (Classic's default order, on a copy). */
export function CoachClubTable({ clubs }: { clubs: CoachingClubStint[] }) {
  return (
    <SdTable
      tableName="coach-clubs"
      columns={COACH_CLUB_COLUMNS}
      rows={sortedBy(clubs, (c) => c.firstSeason, 'number', 'asc')}
      rowKey={(c) => c.clubSlug}
      ariaLabel="Club-by-club coaching record"
    />
  );
}

const COACH_VENUE_COLUMNS: SdColumn<CoachVenueRecord>[] = [
  sdText('venue', 'Venue', (v: CoachVenueRecord) => <Link href={venuePath(v.venueSlug)}>{v.venueName}</Link>, { rowHeader: true }),
  sdStat('games', 'Games', undefined, (v: CoachVenueRecord) => v.games),
  sdText('wld', 'Wins, losses and draws', wld, { abbr: 'W–L–D', align: 'end' }),
  sdFormatted('winPct', 'Win percentage: a draw counts as half a win', 'Win %', (v: CoachVenueRecord) => v.winPct),
  sdStat('finals', 'Finals', undefined, (v: CoachVenueRecord) => v.finals),
  sdStat('grandFinals', 'Grand Finals', 'GF', (v: CoachVenueRecord) => v.grandFinals),
  sdText('first', 'First match', (v: CoachVenueRecord) => formatDate(v.firstMatchDate), { abbr: 'First', align: 'end' }),
  sdText('last', 'Most recent match', (v: CoachVenueRecord) => formatDate(v.lastMatchDate), { abbr: 'Most recent', align: 'end' }),
];

/** Venue history, most games first (Classic's default order, on a copy). */
export function CoachVenueTable({ venues }: { venues: CoachVenueRecord[] }) {
  return (
    <SdTable
      tableName="coach-venues"
      columns={COACH_VENUE_COLUMNS}
      rows={sortedBy(venues, (v) => v.games, 'number', 'desc')}
      rowKey={(v) => v.venueSlug}
      ariaLabel="Venue history"
    />
  );
}
