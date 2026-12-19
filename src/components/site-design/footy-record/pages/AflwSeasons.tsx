// components | footy-record AflwSeasons presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';
import { aflwPremierPlaceholder } from '@/lib/aflw-season-premier';
import { aflwClubPath, aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';

import { FrP5Section } from './fr-p5-parts';
import { describedTail, FrP6Empty, FrP6Filters, FrP6Masthead, FrP6Table, type FrP6Column } from './fr-p6-parts';

type Season = AflwSeasonsDesignProps['seasons'][number];

const COLUMNS: FrP6Column<Season>[] = [
  {
    key: 'season',
    label: 'Season',
    kind: 'text',
    render: (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.displayLabel}</Link>,
  },
  { key: 'ordinal', label: '#', kind: 'stat', render: (s) => s.ordinal },
  {
    key: 'played',
    label: 'Played',
    kind: 'text',
    render: (s) => (
      <span className="ds-fr-muted">
        {formatDate(s.firstFixtureDate)} – {formatDate(s.lastFixtureDate)}
      </span>
    ),
  },
  {
    // The premier is not a statistic: a missing one is Classic's own text (a dash, "Not yet decided" or "No premiership awarded"), absent and
    // never marked not recorded (F-S1b-01).
    key: 'premier',
    label: 'Premier',
    kind: 'text',
    render: (s) => (s.premierCode ? (
      <Link href={aflwClubPath(s.premierCode)}>{s.premierName}</Link>
    ) : (
      <span className="ds-fr-muted">{aflwPremierPlaceholder(s)}</span>
    )),
  },
  {
    key: 'matches',
    label: 'Matches',
    kind: 'text',
    align: 'end',
    render: (s) => (
      <>
        {formatNumber(s.playedCount)}
        {s.playedCount !== s.fixtureCount && <span className="ds-fr-muted"> / {s.fixtureCount}</span>}
      </>
    ),
  },
  { key: 'clubs', label: 'Clubs', kind: 'stat', render: (s) => formatNumber(s.clubCount) },
  { key: 'players', label: 'Players', kind: 'stat', render: (s) => formatNumber(s.playerCount) },
  {
    key: 'status',
    label: 'Status',
    kind: 'text',
    render: (s) => (s.status === 'complete' ? (
      <span className="ds-fr-muted">Complete</span>
    ) : (
      <span className="ds-fr-flag ds-fr-flag-warn">In progress</span>
    )),
  },
];

/**
 * `/aflw/seasons` in Footy Record (AFLDB-ISSUE-388 P6): every season in Classic's order (newest first), identified by its own
 * `displayLabel` from `season_key` (two seasons fall in calendar 2022, so a year never labels a season). The played range
 * and premier keep Classic's text; `88 / 90` marks a season with unplayed fixtures (an unplayed fixture is not a draw).
 */
export function FootyRecordAflwSeasons({ seasons, fields, values, described }: AflwSeasonsDesignProps) {
  return (
    <div className="ds-page ds-fr-p5-page ds-p6-page" data-ds-page="aflw-seasons">
      <FrP6Masthead kicker={<Link href="/aflw">AFLW</Link>} title="AFLW Seasons">
        <p className="ds-fr-lede">
          {seasons.length} seasons from 2017
          {describedTail(described)}
        </p>
      </FrP6Masthead>

      <FilterErrors errors={values.errors} />

      <FrP5Section id="seasons" title="Seasons" count={`${seasons.length} matching`}>
        <FrP6Filters>
          <TableFilters action="/aflw/seasons" anchor="seasons" fields={fields} values={values} />
        </FrP6Filters>

        {seasons.length === 0 ? (
          <FrP6Empty title="No seasons match those filters">Try widening the year range or clearing the premier.</FrP6Empty>
        ) : (
          <FrP6Table
            id="seasons"
            columns={COLUMNS}
            rows={seasons}
            rowKey={(s) => encodeURIComponent(s.seasonKey)}
            ariaLabel="Seasons"
            caption="Season Six and Season Seven were both played in 2022, so the calendar year does not identify a season. 2020 was abandoned at the semi-finals and awarded no premiership."
          />
        )}
      </FrP5Section>
    </div>
  );
}
