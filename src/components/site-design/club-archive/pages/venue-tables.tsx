// components | Club Archive venue page tables: first and latest match, record board, club records, recent matches
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { PlainTable } from '@/components/site-design/club-archive/pages/parts';
import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import { HookedTable, Score } from '@/components/site-design/club-archive/pages/p3-parts';
import { NotRecordedKey } from '@/components/site-design/primitives/NotRecordedKey';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { DS_LEADING_ROW_HEADER, type DsColumn } from '@/components/site-design/primitives/table-model';
import type { VenueClubRecordRow, VenueMatchBrief, VenueRecords } from '@/db/queries/venues';
import { clubPath, formatAttendance, formatDate, formatNumber, formatPercentage, formatRoundShort, matchPath } from '@/lib/format';

const roundText = (m: VenueMatchBrief) => `${m.season} ${formatRoundShort(m.roundType, m.roundNumber)}`;

/**
 * "First & most recent match": one row per label, keyed by the label. A venue with no such match prints Classic's
 * words ("Not recorded") across the row, with no statistic cell. The crowd is a `StatValue` (`attendance`).
 */
export function FirstLatestTable({ venueName, first, latest }: { venueName: string; first: VenueMatchBrief | null; latest: VenueMatchBrief | null }) {
  const rows: { label: string; match: VenueMatchBrief | null }[] = [
    { label: 'First match', match: first },
    { label: 'Most recent', match: latest },
  ];
  return (
    <div data-ds-table="venue-first-latest">
      <PlainTable
        ariaLabel="First and most recent match"
        marks={DS_LEADING_ROW_HEADER}
        caption={`First and most recent recorded match at ${venueName}`}
        head={(
          <tr>
            <th scope="col"><span className="visually-hidden">Match</span></th>
            <th scope="col">Date</th>
            <th scope="col">Round</th>
            <th scope="col">Home</th>
            <th scope="col">Score</th>
            <th scope="col">Away</th>
            <th scope="col">Crowd</th>
          </tr>
        )}
      >
        {rows.map(({ label, match }) => (
          <tr key={label} data-ds-row={label}>
            <th scope="row">{label}</th>
            {match ? (
              <>
                <td><Link href={matchPath(match.id)}>{formatDate(match.matchDate)}</Link></td>
                <td>{roundText(match)}</td>
                <td><ClubLink slug={match.homeSlug} name={match.homeName} /></td>
                <td className="ds-ca-num"><Score a={match.homeScore} b={match.awayScore} /></td>
                <td><ClubLink slug={match.awaySlug} name={match.awayName} /></td>
                <td className="ds-ca-num" data-ds-col="attendance" data-ds-kind="stat">
                  <StatValue value={match.attendance} glyph="not-rec" />
                </td>
              </>
            ) : (
              <td colSpan={6} className="ds-ca-muted">Not recorded</td>
            )}
          </tr>
        ))}
      </PlainTable>
      <NotRecordedKey glyph="not-rec" />
    </div>
  );
}

/**
 * The record board: highest and lowest recorded attendance, highest team score, biggest margin. The figure is
 * TEXT built by Classic's formatters (a recorded 0 prints `0`, the margin prints `N pts`); the table has no
 * statistic cell, so it carries hooks on its rows only and no key.
 */
export function RecordBoard({ records, venueName }: { records: VenueRecords; venueName: string }) {
  const { highestAttendance, lowestAttendance, highestScore, biggestMargin } = records;
  type Line = {
    key: string;
    label: string;
    figure: React.ReactNode;
    match: VenueMatchBrief;
  };
  const lines: Line[] = [];
  if (highestAttendance) lines.push({ key: 'highest-attendance', label: 'Highest attendance', figure: <strong>{formatAttendance(highestAttendance.attendance)}</strong>, match: highestAttendance });
  if (lowestAttendance) lines.push({ key: 'lowest-attendance', label: 'Lowest recorded attendance', figure: <strong>{formatAttendance(lowestAttendance.attendance)}</strong>, match: lowestAttendance });
  if (highestScore) {
    lines.push({
      key: 'highest-score',
      label: 'Highest team score',
      figure: (
        <>
          <strong>{formatNumber(highestScore.score)}</strong>
          <span className="ds-ca-muted"> — <Link href={clubPath(highestScore.scoringClubSlug)}>{highestScore.scoringClubName}</Link></span>
        </>
      ),
      match: highestScore,
    });
  }
  if (biggestMargin) lines.push({ key: 'biggest-margin', label: 'Biggest winning margin', figure: <strong>{formatNumber(biggestMargin.margin)} pts</strong>, match: biggestMargin });

  return (
    <div data-ds-table="venue-records">
      <PlainTable
        ariaLabel="Venue records"
        marks={DS_LEADING_ROW_HEADER}
        caption={`${venueName} record board`}
        head={(
          <tr>
            <th scope="col">Record</th>
            <th scope="col">Figure</th>
            <th scope="col">Home</th>
            <th scope="col">Score</th>
            <th scope="col">Away</th>
            <th scope="col">Date</th>
          </tr>
        )}
      >
        {lines.map(({ key, label, figure, match }) => (
          <tr key={key} data-ds-row={label}>
            <th scope="row">{label}</th>
            <td>{figure}</td>
            <td><ClubLink slug={match.homeSlug} name={match.homeName} /></td>
            <td className="ds-ca-num"><Score a={match.homeScore} b={match.awayScore} /></td>
            <td><ClubLink slug={match.awaySlug} name={match.awayName} /></td>
            <td><Link href={matchPath(match.id)}>{formatDate(match.matchDate)}</Link></td>
          </tr>
        ))}
      </PlainTable>
    </div>
  );
}

const clubColumns: DsColumn<VenueClubRecordRow>[] = [
  { key: 'club', label: 'Club', kind: 'text', rowHeader: true, render: (c) => <ClubLink slug={c.clubSlug} name={c.clubName} /> },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
  { key: 'wins', label: 'Won', abbr: 'W', kind: 'stat', value: (c) => c.wins },
  { key: 'draws', label: 'Drawn', abbr: 'D', kind: 'stat', value: (c) => c.draws },
  { key: 'losses', label: 'Lost', abbr: 'L', kind: 'stat', value: (c) => c.losses },
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (c) => c.winPct, format: formatPercentage },
];

/** Win-draw-loss of every club identity that has played at the venue, most games first (the query's order). */
export function VenueClubsTable({ rows, venueName }: { rows: VenueClubRecordRow[]; venueName: string }) {
  return (
    <HookedTable
      id="venue-clubs"
      columns={clubColumns}
      rows={rows}
      rowKey={(c) => c.clubSlug}
      ariaLabel="Club records at this venue"
      caption={`Club win–draw–loss records at ${venueName}`}
    />
  );
}

const recentColumns: DsColumn<VenueMatchBrief>[] = [
  { key: 'date', label: 'Date', kind: 'text', rowHeader: true, render: (m) => <Link href={matchPath(m.id)}>{formatDate(m.matchDate)}</Link> },
  { key: 'round', label: 'Round', abbr: 'Rd', kind: 'text', render: roundText },
  { key: 'home', label: 'Home', kind: 'text', render: (m) => <ClubLink slug={m.homeSlug} name={m.homeName} /> },
  { key: 'score', label: 'Score', kind: 'text', align: 'end', render: (m) => <Score a={m.homeScore} b={m.awayScore} /> },
  { key: 'away', label: 'Away', kind: 'text', render: (m) => <ClubLink slug={m.awaySlug} name={m.awayName} /> },
  { key: 'attendance', label: 'Crowd', kind: 'stat', value: (m) => m.attendance },
];

/** The most recent matches at the venue, in the query's order (newest first). */
export function RecentMatchesTable({ rows, venueName }: { rows: VenueMatchBrief[]; venueName: string }) {
  return (
    <HookedTable
      id="venue-recent"
      columns={recentColumns}
      rows={rows}
      rowKey={(m) => m.id}
      ariaLabel="Recent matches"
      caption={`Most recent ${rows.length} matches at ${venueName}`}
    />
  );
}
