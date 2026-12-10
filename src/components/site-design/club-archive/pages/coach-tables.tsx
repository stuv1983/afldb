// components | Club Archive coach page tables: club-by-club record and venue history
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { ClubLink } from '@/components/site-design/club-archive/pages/club-link';
import { HookedTable, openingOrder } from '@/components/site-design/club-archive/pages/p3-parts';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import type { CoachingClubStint, CoachVenueRecord } from '@/db/queries/coaches';
import { formatDate, formatPercentage, formatSpan, venuePath } from '@/lib/format';

const wld = (r: { wins: number; losses: number; draws: number }) => `${r.wins}–${r.losses}–${r.draws}`;

const clubColumns: DsColumn<CoachingClubStint>[] = [
  { key: 'club', label: 'Club', kind: 'text', rowHeader: true, render: (c) => <ClubLink slug={c.clubSlug} name={c.clubName} /> },
  { key: 'seasons', label: 'Seasons', kind: 'text', render: (c) => formatSpan(c.firstSeason, c.lastSeason) },
  { key: 'games', label: 'Games', kind: 'stat', value: (c) => c.games },
  { key: 'wld', label: 'Won, lost, drawn', abbr: 'W–L–D', kind: 'text', align: 'end', render: wld },
  // `winPct` is `number | null` (no games means no percentage): tested on the source, then Classic's formatter.
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (c) => c.winPct, format: formatPercentage },
  { key: 'finals', label: 'Finals', kind: 'stat', value: (c) => c.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', kind: 'stat', value: (c) => c.grandFinals },
  { key: 'premierships', label: 'Premierships', abbr: 'Prem', kind: 'stat', value: (c) => c.premierships },
];

/** The club-by-club coaching record, earliest club first (Classic's opening sort). */
export function CoachClubsTable({ clubs }: { clubs: CoachingClubStint[] }) {
  return (
    <HookedTable
      id="coach-clubs"
      columns={clubColumns}
      rows={openingOrder(clubs, (c) => c.firstSeason, 'number', 'asc')}
      rowKey={(c) => c.clubSlug}
      ariaLabel="Club-by-club coaching record"
    />
  );
}

const venueColumns: DsColumn<CoachVenueRecord>[] = [
  { key: 'venue', label: 'Venue', kind: 'text', rowHeader: true, render: (v) => <Link href={venuePath(v.venueSlug)}>{v.venueName}</Link> },
  { key: 'games', label: 'Games', kind: 'stat', value: (v) => v.games },
  { key: 'wld', label: 'Won, lost, drawn', abbr: 'W–L–D', kind: 'text', align: 'end', render: wld },
  { key: 'winPct', label: 'Win percentage', abbr: 'Win %', kind: 'stat', source: (v) => v.winPct, format: formatPercentage },
  { key: 'finals', label: 'Finals', kind: 'stat', value: (v) => v.finals },
  { key: 'grandFinals', label: 'Grand Finals', abbr: 'GF', kind: 'stat', value: (v) => v.grandFinals },
  { key: 'first', label: 'First', kind: 'text', render: (v) => formatDate(v.firstMatchDate) },
  { key: 'last', label: 'Most recent', kind: 'text', render: (v) => formatDate(v.lastMatchDate) },
];

/** Per-venue history, most games first (Classic's opening sort); no venue is Classic's own sentence. */
export function CoachVenuesTable({ venues }: { venues: CoachVenueRecord[] }) {
  if (venues.length === 0) return <p className="ds-ca-muted">No canonical venue history on record.</p>;
  return (
    <HookedTable
      id="coach-venues"
      columns={venueColumns}
      rows={openingOrder(venues, (v) => v.games, 'number', 'desc')}
      rowKey={(v) => v.venueSlug}
      ariaLabel="Venue history"
    />
  );
}
