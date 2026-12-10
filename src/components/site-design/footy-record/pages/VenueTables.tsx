// components | Footy Record venue page statistic tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { VenueDesignProps } from '@/components/site-design/pages/types';
import { DsBodyCell } from '@/components/site-design/primitives/DsStatTable';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenueClubRecordRow, VenueMatchBrief } from '@/db/queries/venues';
import {
  clubPath,
  formatAttendance,
  formatDate,
  formatNumber,
  formatPercentage,
  formatRoundShort,
  matchPath,
} from '@/lib/format';

import { FrTable } from './fr-p3-parts';
import { FR_GLYPH, FrClub, FrTableFrame } from './fr-parts';

const roundText = (m: VenueMatchBrief) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`;
const scoreText = (m: VenueMatchBrief) => `${m.homeScore}–${m.awayScore}`;

const CROWD: DsColumn<VenueMatchBrief> = { key: 'attendance', label: 'Crowd', kind: 'stat', value: (m) => m.attendance };

/**
 * First and most recent match: a hand-built pinned table, because either row may be the single "Not recorded"
 * cell (Classic's words) instead of a match. Both rows are always present, keyed by their label.
 */
export function FrFirstLatest({ overview, venueName }: { overview: VenueDesignProps['overview']; venueName: string }) {
  const rows: { label: string; match: VenueMatchBrief | null }[] = [
    { label: 'First match', match: overview.firstMatch },
    { label: 'Most recent', match: overview.latestMatch },
  ];
  return (
    <div className="ds-fr-fit">
      <FrTableFrame
        ariaLabel="First and most recent match"
        dataTable="venue-first-latest"
        pinFirstColumn
        caption={`First and most recent recorded match at ${venueName}`}
      >
        <thead>
          <tr>
            <th scope="col" data-ds-pin="" data-ds-head="match">Match</th>
            <th scope="col" data-ds-head="date">Date</th>
            <th scope="col" data-ds-head="round"><abbr title="Round">Rd</abbr></th>
            <th scope="col" data-ds-head="home">Home</th>
            <th scope="col" data-ds-head="score" data-ds-align="center">Score</th>
            <th scope="col" data-ds-head="away">Away</th>
            <th scope="col" data-ds-head="attendance" data-ds-align="end">Crowd</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, match }) => (
            <tr key={label} data-ds-row={label}>
              <th scope="row" data-ds-pin="">{label}</th>
              {match ? (
                <>
                  <td className="ds-fr-nowrap"><Link href={matchPath(match.id)}>{formatDate(match.matchDate)}</Link></td>
                  <td className="ds-fr-nowrap">{roundText(match)}</td>
                  <td><FrClub slug={match.homeSlug} fallback={match.homeName} /></td>
                  <td className="ds-fr-nowrap" data-ds-align="center">{scoreText(match)}</td>
                  <td><FrClub slug={match.awaySlug} fallback={match.awayName} /></td>
                  <DsBodyCell column={CROWD} row={match} glyph={FR_GLYPH} />
                </>
              ) : (
                <td colSpan={6} className="ds-fr-muted">Not recorded</td>
              )}
            </tr>
          ))}
        </tbody>
      </FrTableFrame>
    </div>
  );
}

type RecordLine = { label: string; figure: ReactNode; match: VenueMatchBrief };

/** The record board's lines in Classic's order; a line is present only when the query found it. */
function recordLines(records: VenueDesignProps['records']): RecordLine[] {
  const { highestAttendance, lowestAttendance, highestScore, biggestMargin } = records;
  const lines: RecordLine[] = [];
  if (highestAttendance) {
    lines.push({
      label: 'Highest attendance',
      figure: <strong>{formatAttendance(highestAttendance.attendance)}</strong>,
      match: highestAttendance,
    });
  }
  if (lowestAttendance) {
    lines.push({
      label: 'Lowest recorded attendance',
      figure: <strong>{formatAttendance(lowestAttendance.attendance)}</strong>,
      match: lowestAttendance,
    });
  }
  if (highestScore) {
    lines.push({
      label: 'Highest team score',
      figure: (
        <>
          <strong>{formatNumber(highestScore.score)}</strong>
          <span className="ds-fr-muted"> · <Link href={clubPath(highestScore.scoringClubSlug)}>{highestScore.scoringClubName}</Link></span>
        </>
      ),
      match: highestScore,
    });
  }
  if (biggestMargin) {
    lines.push({
      label: 'Biggest winning margin',
      figure: <strong>{formatNumber(biggestMargin.margin)} pts</strong>,
      match: biggestMargin,
    });
  }
  return lines;
}

/** True when the board has at least one line (Classic shows no section otherwise). */
export const hasVenueRecords = (records: VenueDesignProps['records']): boolean => recordLines(records).length > 0;

/**
 * The record board. Its figures are recorded by construction (the query picks recorded attendances only, and a
 * recorded 0 prints 0), so they are plain text with no statistic hook; rows are keyed by the record's label.
 */
export function FrVenueRecords({ records, venueName }: { records: VenueDesignProps['records']; venueName: string }) {
  const lines = recordLines(records);
  return (
    <div className="ds-fr-fit">
      <FrTableFrame
        ariaLabel="Venue records"
        dataTable="venue-records"
        pinFirstColumn
        caption={`${venueName} record board`}
      >
        <thead>
          <tr>
            <th scope="col" data-ds-pin="" data-ds-head="record">Record</th>
            <th scope="col" data-ds-head="figure">Figure</th>
            <th scope="col" data-ds-head="home">Home</th>
            <th scope="col" data-ds-head="score" data-ds-align="center">Score</th>
            <th scope="col" data-ds-head="away">Away</th>
            <th scope="col" data-ds-head="date">Date</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(({ label, figure, match }) => (
            <tr key={label} data-ds-row={label}>
              <th scope="row" data-ds-pin="">{label}</th>
              <td>{figure}</td>
              <td><FrClub slug={match.homeSlug} fallback={match.homeName} /></td>
              <td className="ds-fr-nowrap" data-ds-align="center">{scoreText(match)}</td>
              <td><FrClub slug={match.awaySlug} fallback={match.awayName} /></td>
              <td className="ds-fr-nowrap"><Link href={matchPath(match.id)}>{formatDate(match.matchDate)}</Link></td>
            </tr>
          ))}
        </tbody>
      </FrTableFrame>
    </div>
  );
}

const CLUB_COLUMNS: DsColumn<VenueClubRecordRow>[] = [
  { key: 'club', label: 'Club', kind: 'text', render: (c) => <FrClub slug={c.clubSlug} fallback={c.clubName} /> },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
  { key: 'wins', label: 'Wins', abbr: 'W', kind: 'stat', value: (c) => c.wins },
  { key: 'draws', label: 'Draws', abbr: 'D', kind: 'stat', value: (c) => c.draws },
  { key: 'losses', label: 'Losses', abbr: 'L', kind: 'stat', value: (c) => c.losses },
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (c) => c.winPct, format: formatPercentage },
];

/** Every club identity that has played at the ground, in the query's order (most games first); a `0.0` win percentage prints. */
export function FrVenueClubs({ rows, venueName }: { rows: VenueClubRecordRow[]; venueName: string }) {
  return (
    <FrTable
      id="venue-clubs"
      columns={CLUB_COLUMNS}
      rows={rows}
      rowKey={(c) => c.clubSlug}
      ariaLabel="Club records at this venue"
      caption={`Club win, draw and loss records at ${venueName}`}
    />
  );
}

const RECENT_COLUMNS: DsColumn<VenueMatchBrief>[] = [
  { key: 'date', label: 'Date', kind: 'text', render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link> },
  { key: 'round', label: 'Round', abbr: 'Rd', kind: 'text', render: roundText },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <FrClub slug={m.homeSlug} fallback={m.homeName} /> },
  { key: 'score', label: 'Score', kind: 'text', align: 'center', render: scoreText },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <FrClub slug={m.awaySlug} fallback={m.awayName} /> },
  CROWD,
];

/** The most recent matches, newest first as the page loaded them. */
export function FrVenueRecent({ rows, venueName }: { rows: VenueMatchBrief[]; venueName: string }) {
  return (
    <FrTable
      id="venue-recent"
      columns={RECENT_COLUMNS}
      rows={rows}
      rowKey={(m) => m.id}
      ariaLabel="Recent matches"
      caption={`Most recent ${rows.length} matches at ${venueName}`}
    />
  );
}
