// components | Footy Record coach page club and venue tables
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { CoachingClubStint, CoachVenueRecord } from '@/db/queries/coaches';
import { formatDate, formatPercentage, formatSpan, venuePath } from '@/lib/format';

import { FrTable, sortedBy } from './fr-p3-parts';
import { FrClub } from './fr-parts';

const FINALS = 'Finals';

const wld = (r: { wins: number; losses: number; draws: number }) => `${r.wins}–${r.losses}–${r.draws}`;

const CLUB_COLUMNS: DsColumn<CoachingClubStint>[] = [
  { key: 'club', label: 'Club', kind: 'text', render: (c) => <FrClub slug={c.clubSlug} fallback={c.clubName} /> },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (c) => formatSpan(c.firstSeason, c.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
  { key: 'wld', label: 'Wins, losses, draws', abbr: 'W–L–D', kind: 'text', align: 'end', render: wld },
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (c) => c.winPct, format: formatPercentage },
  { key: 'finals', label: 'Finals played', abbr: 'Finals', group: FINALS, kind: 'stat', value: (c) => c.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', group: FINALS, kind: 'stat', value: (c) => c.grandFinals },
  { key: 'premierships', label: 'Premierships', abbr: 'Prem', group: FINALS, kind: 'stat', value: (c) => c.premierships },
];

/**
 * The club-by-club coaching record, earliest first (Classic's default sort). A coach with no decided games has a null win
 * percentage, which prints `n/r` and never 0.0; the win-loss-draw column is a plain count text.
 */
export function FrCoachClubs({ clubs }: { clubs: CoachingClubStint[] }) {
  return (
    <FrTable
      id="coach-clubs"
      columns={CLUB_COLUMNS}
      rows={sortedBy(clubs, (c) => c.firstSeason, 'number', 'asc')}
      rowKey={(c) => c.clubSlug}
      ariaLabel="Club-by-club coaching record"
    />
  );
}

const VENUE_COLUMNS: DsColumn<CoachVenueRecord>[] = [
  { key: 'venue', label: 'Venue', kind: 'text', render: (v) => <Link href={venuePath(v.venueSlug)}>{v.venueName}</Link> },
  { key: 'games', label: 'Games', kind: 'stat', value: (v) => v.games },
  { key: 'wld', label: 'Wins, losses, draws', abbr: 'W–L–D', kind: 'text', align: 'end', render: wld },
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (v) => v.winPct, format: formatPercentage },
  { key: 'finals', label: 'Finals played', abbr: 'Finals', group: FINALS, kind: 'stat', value: (v) => v.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', group: FINALS, kind: 'stat', value: (v) => v.grandFinals },
  { key: 'firstMatch', label: 'First match', abbr: 'First', kind: 'text', render: (v) => formatDate(v.firstMatchDate) },
  { key: 'lastMatch', label: 'Most recent match', abbr: 'Most recent', kind: 'text', render: (v) => formatDate(v.lastMatchDate) },
];

/** The per-venue history, most games first (Classic's default sort). */
export function FrCoachVenues({ venues }: { venues: CoachVenueRecord[] }) {
  return (
    <FrTable
      id="coach-venues"
      columns={VENUE_COLUMNS}
      rows={sortedBy(venues, (v) => v.games, 'number', 'desc')}
      rowKey={(v) => v.venueSlug}
      ariaLabel="Venue history"
    />
  );
}
