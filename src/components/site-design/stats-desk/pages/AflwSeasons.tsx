// components | stats-desk AflwSeasons presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import {
  P6Filters, P6Section, P6Table, p6n, p6Subline, type P6Column, type P6SeasonSummary,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { aflwPremierPlaceholder } from '@/lib/aflw-season-premier';
import { aflwClubPath, aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';

const CAPTION = 'Season Six and Season Seven were both played in 2022, so the calendar year does not identify a season. 2020 was abandoned at the semi-finals and awarded no premiership.';

const COLUMNS: P6Column<P6SeasonSummary>[] = [
  {
    key: 'season', label: 'Season', kind: 'text', head: true,
    render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.displayLabel}</Link>,
  },
  { key: 'ordinal', label: '#', kind: 'stat', render: (s) => p6n(s.ordinal) },
  {
    key: 'played', label: 'Played', kind: 'text',
    render: (s) => `${formatDate(s.firstFixtureDate)} – ${formatDate(s.lastFixtureDate)}`,
  },
  {
    key: 'premier', label: 'Premier', kind: 'text',
    render: (s) => (s.premierCode
      ? <Link href={aflwClubPath(s.premierCode)}>{s.premierName}</Link>
      : <span className="ds-muted">{aflwPremierPlaceholder(s)}</span>),
  },
  {
    key: 'matches', label: 'Matches', kind: 'text', end: true,
    render: (s) => (
      <>
        {formatNumber(s.playedCount)}
        {s.playedCount !== s.fixtureCount && <span className="ds-muted"> / {s.fixtureCount}</span>}
      </>
    ),
  },
  { key: 'clubs', label: 'Clubs', kind: 'stat', render: (s) => p6n(s.clubCount) },
  { key: 'players', label: 'Players', kind: 'stat', render: (s) => p6n(s.playerCount) },
  {
    key: 'status', label: 'Status', kind: 'text',
    render: (s) => (s.status === 'complete'
      ? <span className="ds-muted">Complete</span>
      : <span className="ds-p6-badge">In progress</span>),
  },
];

/**
 * `/aflw/seasons` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1`, count line, filter panel and caption, then one
 * hooked table, newest season first as the query returns it. A season is named by its own label and keyed by its
 * `season_key`, never by calendar year (two seasons were played in 2022); a season with no Grand Final reads as Classic reads it.
 */
export function StatsDeskAflwSeasons({ seasons, fields, values, described }: AflwSeasonsDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-seasons">
      <SdHead title="AFLW Seasons" subline={p6Subline(`${seasons.length} seasons from 2017`, described)} />

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <P6Section
          panelId="seasons"
          title="Seasons"
          note={`${seasons.length} matching`}
          filters={<P6Filters action="/aflw/seasons" anchor="seasons" fields={fields} values={values} />}
        >
          {seasons.length === 0 ? (
            <SdEmpty title="No seasons match those filters">Try widening the year range or clearing the premier.</SdEmpty>
          ) : (
            <P6Table
              name="seasons"
              ariaLabel="AFLW seasons"
              caption={CAPTION}
              columns={COLUMNS}
              rows={seasons}
              rowKey={(s) => encodeURIComponent(s.seasonKey)}
            />
          )}
        </P6Section>
      </div>
    </div>
  );
}
