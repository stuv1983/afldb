// components | club-archive AflwSeasons presentation: the register of AFLW seasons
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwSeasonsDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { aflwPremierPlaceholder } from '@/lib/aflw-season-premier';
import { aflwClubPath, aflwSeasonPath, formatDate, formatNumber } from '@/lib/format';

type SeasonRow = AflwSeasonsDesignProps['seasons'][number];

const COLUMNS: DsColumn<SeasonRow>[] = [
  textCol('season', 'Season', (s) => <Link href={aflwSeasonPath(s.seasonKey)}>{s.displayLabel}</Link>, { rowHeader: true }),
  statCol('ordinal', 'Season number', (s) => s.ordinal, { abbr: '#' }),
  textCol('played', 'Played', (s) => (
    <span className="ds-ca-nowrap">{formatDate(s.firstFixtureDate)} – {formatDate(s.lastFixtureDate)}</span>
  )),
  // The premier is Classic's text or Classic's own absence words, never a statistic: a season with no premier is a fact
  // about the season, so the cell is `text` and names why (no Grand Final yet, or none awarded).
  textCol('premier', 'Premier', (s) => (
    s.premierCode ? (
      <Link href={aflwClubPath(s.premierCode)}>{s.premierName}</Link>
    ) : (
      <span className="ds-ca-absent">{aflwPremierPlaceholder(s)}</span>
    )
  )),
  textCol('matches', 'Matches', (s) => (
    <>
      {formatNumber(s.playedCount)}
      {s.playedCount !== s.fixtureCount && <span className="ds-ca-muted"> / {s.fixtureCount}</span>}
    </>
  ), { align: 'end' }),
  statCol('clubs', 'Clubs', (s) => s.clubCount),
  statCol('players', 'Players', (s) => s.playerCount),
  textCol('status', 'Status', (s) => (
    s.status === 'complete'
      ? <span className="ds-ca-muted">Complete</span>
      : <span className="ds-ca-badge">In progress</span>
  )),
];

/**
 * `/aflw/seasons` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail here is a hand-written `nav`, so the root carries
 * `data-ds-shell-trail`. One section (`#seasons`, where the filter returns). The season is the pinned row identity; the
 * clubs, players and ordinal are typed counts, and the dates, premier, matches and status are Classic's own text.
 */
export function ClubArchiveAflwSeasons({ seasons, fields, values, described }: AflwSeasonsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-seasons" data-ds-shell-trail="">
      <CaPageHead
        kicker="AFLW · Register of seasons"
        title="AFLW Seasons"
        lede={`${seasons.length} seasons from 2017${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FilterErrors errors={values.errors} />

      <CaSection id="seasons" title="Seasons" note={`${seasons.length} matching`}>
        <div className="ds-ca-filters">
          <TableFilters action="/aflw/seasons" anchor="seasons" fields={fields} values={values} />
        </div>
        {seasons.length === 0 ? (
          <EmptyState title="No seasons match those filters">Try widening the year range or clearing the premier.</EmptyState>
        ) : (
          <P6Table
            id="seasons"
            ariaLabel="AFLW seasons"
            columns={COLUMNS}
            rows={seasons}
            rowKey={(s) => routeKey(s.seasonKey)}
            caption={
              'Season Six and Season Seven were both played in 2022, so the calendar '
              + 'year does not identify a season. 2020 was abandoned at the semi-finals '
              + 'and awarded no premiership.'
            }
          />
        )}
      </CaSection>
    </div>
  );
}
