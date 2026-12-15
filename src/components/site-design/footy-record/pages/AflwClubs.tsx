// components | footy-record AflwClubs presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AflwClubsDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwClubPath, formatNumber, formatPercentage } from '@/lib/format';

import { FrP5Section } from './fr-p5-parts';
import { describedTail, FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Club = AflwClubsDesignProps['clubs'][number];

/**
 * `/aflw/clubs` in Footy Record (AFLDB-ISSUE-388 P6): the club records as one ruled table in Classic's order, the club pinned.
 * The span is the first and last season LABELS from `seasonLabels` (never a year); a club with no match, or none won, prints
 * Classic's dash in the percentage and premiership columns (absent, never marked not recorded).
 */
export function FootyRecordAflwClubs({ clubs, seasonLabels, fields, values, described }: AflwClubsDesignProps) {
  const columns: FrP6Column<Club>[] = [
    { key: 'club', label: 'Club', kind: 'text', render: (c) => <Link href={aflwClubPath(c.code)}>{c.name}</Link> },
    {
      key: 'span',
      label: 'Span',
      kind: 'text',
      render: (c) => (
        <span className="ds-fr-muted">
          {seasonLabels.get(c.firstSeasonOrdinal)}
          {c.firstSeasonOrdinal !== c.lastSeasonOrdinal && `–${seasonLabels.get(c.lastSeasonOrdinal)}`}
        </span>
      ),
    },
    { key: 'seasons', label: 'Seasons', kind: 'stat', render: (c) => c.seasonsContested },
    { key: 'played', label: 'Played', kind: 'stat', render: (c) => formatNumber(c.matches) },
    { key: 'wdl', label: 'W–D–L', kind: 'text', align: 'end', render: (c) => `${c.wins}–${c.draws}–${c.losses}` },
    {
      key: 'winPct',
      label: 'Win %',
      kind: 'text',
      align: 'end',
      render: (c) => (c.matches > 0 ? formatPercentage((c.wins / c.matches) * 100) : '—'),
    },
    { key: 'finals', label: 'Finals', kind: 'stat', render: (c) => formatNumber(c.finals) },
    {
      key: 'prem',
      label: 'Premierships',
      abbr: 'Prem',
      kind: 'text',
      align: 'end',
      render: (c) => (c.premierships > 0 ? <strong>{c.premierships}</strong> : '—'),
    },
    { key: 'for', label: 'For', kind: 'stat', render: (c) => formatNumber(c.pointsFor) },
    { key: 'against', label: 'Against', kind: 'stat', render: (c) => formatNumber(c.pointsAgainst) },
  ];

  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-clubs">
      <FrP6Masthead kicker={<Link href="/aflw">AFLW</Link>} title="AFLW Clubs">
        <p className="ds-fr-lede">
          {clubs.length} clubs
          {describedTail(described)}
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <FrP5Section id="club-records" title="Club records" count={`${clubs.length} matching`}>
        <FrP6Filters>
          <TableFilters action="/aflw/clubs" anchor="club-records" fields={fields} values={values} />
        </FrP6Filters>

        {clubs.length === 0 ? (
          <FrP6Empty title="No clubs match those filters">Try widening a range or clearing the name.</FrP6Empty>
        ) : (
          <FrP6Table
            id="clubs"
            columns={columns}
            rows={clubs}
            rowKey={(c) => encodeURIComponent(c.code)}
            ariaLabel="Club records"
            caption="Club names are the current ones. The source applies them to every season it publishes, so a 2017 match already reads Kuwarna rather than Adelaide; no AFLW rename history exists in this data."
          />
        )}
      </FrP5Section>
    </div>
  );
}
