// components | club-archive AflwPlayers presentation: the register of AFLW players
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { P6Pager, P6SortRow, P6Table, routeKey } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, Dash, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { statCol, textCol } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwPlayersDesignProps } from '@/components/site-design/pages/types-p6';
import type { DsColumn } from '@/components/site-design/primitives/table-model';
import { aflwPlayerPath, formatNumber, formatSpanLabel } from '@/lib/format';

type PlayerRow = AflwPlayersDesignProps['rows'][number];

const COLUMNS: DsColumn<PlayerRow>[] = [
  textCol('player', 'Player', (p) => <Link href={aflwPlayerPath(p.slug)}>{p.displayName}</Link>, { rowHeader: true }),
  textCol('clubs', 'Clubs', (p) => p.clubNames ?? <Dash />),
  textCol('span', 'Span', (p) => (
    <span className="ds-ca-nowrap">{formatSpanLabel(p.debutSeasonLabel, p.finalSeasonLabel)}</span>
  ), { align: 'end' }),
  statCol('games', 'Games', (p) => p.games),
  statCol('goals', 'Goals', (p) => p.goals),
  statCol('disposals', 'Disposals', (p) => p.disposals),
  statCol('marks', 'Marks', (p) => p.marks),
  statCol('tackles', 'Tackles', (p) => p.tackles),
  textCol('prem', 'Premierships', (p) => (p.premierships > 0 ? p.premierships : <Dash />), { abbr: 'Prem', align: 'end' }),
];

/**
 * `/aflw/players` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail here is a hand-written `nav`, so the root carries
 * `data-ds-shell-trail`. The "Sort by" row of links (Classic's `sortHrefs`, the current one `aria-current`) sits above the
 * one section (`#players`, where the filter returns); the table is followed by Classic's own pager. The player is the
 * pinned row identity. Career counts are typed numbers; a player with no premiership prints Classic's dash, which is an
 * absent value and never a statistic.
 */
export function ClubArchiveAflwPlayers({
  rows,
  total,
  page,
  pageSize,
  sort,
  sortOptions,
  fields,
  values,
  groups,
  described,
  linkParams,
  sortHrefs,
}: AflwPlayersDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-players" data-ds-shell-trail="">
      <CaPageHead
        kicker="AFLW · Register of players"
        title="AFLW Players"
        lede={`${formatNumber(total)} players${described.length > 0 ? ` · ${described.join(' · ')}` : ''}`}
      />

      <FilterErrors errors={values.errors} />

      <P6SortRow label="Sort players" options={sortOptions} hrefs={sortHrefs} current={sort} />

      <CaSection id="players" title="Players" note={`${formatNumber(total)} matching`}>
        <div className="ds-ca-filters">
          <TableFilters action="/aflw/players" anchor="players" fields={fields} values={values} groups={groups} hidden={{ sort }} />
        </div>
        {rows.length === 0 ? (
          <EmptyState title="No players match those filters">Try widening a range or clearing the club and season.</EmptyState>
        ) : (
          <>
            <P6Table
              id="players"
              ariaLabel="AFLW players"
              columns={COLUMNS}
              rows={rows}
              rowKey={(p) => routeKey(p.slug)}
              caption={
                'Career totals across every AFLW season. A player who did not score '
                + 'in a match is recorded as nought, which is what the source means by '
                + 'an empty scoring cell.'
              }
            />
            <P6Pager basePath="/aflw/players" params={linkParams} page={page} pageSize={pageSize} total={total} />
          </>
        )}
      </CaSection>
    </div>
  );
}
