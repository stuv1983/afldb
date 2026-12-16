// components | stats-desk AflwClubs presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import type { AflwClubsDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Section, P6Table, P6Text, p6n, p6Subline, type P6ClubRow, type P6Column,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwClubPath, formatPercentage } from '@/lib/format';

const CAPTION = 'Club names are the current ones. The source applies them to every season it publishes, so a 2017 match already reads Kuwarna rather than Adelaide; no AFLW rename history exists in this data.';

const columns = (labels: Map<number, string>): P6Column<P6ClubRow>[] => [
  {
    key: 'club', label: 'Club', kind: 'group', head: true,
    render: (c) => (
      <>
        <P6Text col="club"><Link href={aflwClubPath(c.code)}>{c.name}</Link></P6Text>
        <P6Text col="span" className="ds-p6-sub">
          {labels.get(c.firstSeasonOrdinal)}
          {c.firstSeasonOrdinal !== c.lastSeasonOrdinal && `–${labels.get(c.lastSeasonOrdinal)}`}
        </P6Text>
      </>
    ),
  },
  { key: 'seasons', label: 'Seasons', kind: 'stat', render: (c) => p6n(c.seasonsContested) },
  { key: 'played', label: 'Played', kind: 'stat', render: (c) => p6n(c.matches) },
  { key: 'wdl', label: 'W–D–L', kind: 'text', end: true, render: (c) => `${c.wins}–${c.draws}–${c.losses}` },
  {
    key: 'winPct', label: 'Win %', kind: 'text', end: true,
    render: (c) => (c.matches > 0 ? formatPercentage((c.wins / c.matches) * 100) : '—'),
  },
  { key: 'finals', label: 'Finals', kind: 'stat', render: (c) => p6n(c.finals) },
  { key: 'prem', label: 'Prem', kind: 'text', end: true, render: (c) => (c.premierships > 0 ? <strong>{c.premierships}</strong> : '—') },
  { key: 'for', label: 'For', kind: 'stat', render: (c) => p6n(c.pointsFor) },
  { key: 'against', label: 'Against', kind: 'stat', render: (c) => p6n(c.pointsAgainst) },
];

/**
 * `/aflw/clubs` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1`, count line and filter panel (`TableFilters`,
 * `FilterErrors` reused whole), then one hooked table in the query's order, each club over the seasons it contested.
 * Wins, draws and losses print as Classic prints them; a club with no matches shows Classic's dash for its win rate.
 */
export function StatsDeskAflwClubs({ clubs, seasonLabels, fields, values, described }: AflwClubsDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-clubs">
      <SdHead title="AFLW Clubs" subline={p6Subline(`${clubs.length} clubs`, described)} />

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <P6Section
          panelId="club-records"
          title="Club records"
          note={`${clubs.length} matching`}
          filters={<P6Filters action="/aflw/clubs" anchor="club-records" fields={fields} values={values} />}
        >
          {clubs.length === 0 ? (
            <SdEmpty title="No clubs match those filters">Try widening a range or clearing the name.</SdEmpty>
          ) : (
            <P6Table
              name="clubs"
              ariaLabel="AFLW club records"
              caption={CAPTION}
              columns={columns(seasonLabels)}
              rows={clubs}
              rowKey={(c) => encodeURIComponent(c.code)}
            />
          )}
        </P6Section>
      </div>
    </div>
  );
}
