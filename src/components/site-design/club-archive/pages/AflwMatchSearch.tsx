// components | club-archive AflwMatchSearch presentation: the AFLW match finder
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import { TableFilters } from '@/components/TableFilters';
import { matchColumns, matchKeyOf } from '@/components/site-design/club-archive/pages/p6-match-parts';
import { P6ExampleList, P6Pager, P6Table } from '@/components/site-design/club-archive/pages/p6-parts';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import { Line } from '@/components/site-design/club-archive/pages/p5-parts';
import type { AflwMatchSearchDesignProps } from '@/components/site-design/pages/types-p6';
import { formatNumber } from '@/lib/format';

const EXAMPLES = [
  { href: '/aflw/match-search?margin_max=6&sort=margin_asc', label: 'Decided by a goal or less, closest first' },
  { href: '/aflw/match-search?match_type=grand_final&sort=date_desc', label: 'Every Grand Final' },
  { href: '/aflw/match-search?outcome=draw&sort=date_desc', label: 'Drawn matches' },
  { href: '/aflw/match-search?high_score_min=100&sort=high_score_desc', label: 'Games where a team passed 100 points' },
] as const;

/**
 * `/aflw/match-search` in Club Archive (AFLDB-ISSUE-388 P6). Classic's trail here is a hand-written `nav`, so the root
 * carries `data-ds-shell-trail`. The head is Classic's one subtitle sentence (with its link to the player search), then
 * the "Matches" section (`#matches`, where the filter returns): Classic's `TableFilters` with the sort control, the active
 * filters, and the table with its pager, or the empty block. "Example searches" closes the page. The date is the pinned
 * row identity; every cell of this table is Classic's own text (dates, club names, scorelines, margins, ground).
 */
export function ClubArchiveAflwMatchSearch({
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
}: AflwMatchSearchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="aflw-match-search" data-ds-shell-trail="">
      <CaPageHead
        kicker="AFLW · Match finder"
        title="AFLW Match Search"
        lede={(
          <>
            Find AFLW games by scoreline, club, season and venue. Every result set is a
            shareable URL. Looking for career statistics?{' '}
            <Link href="/aflw/players">Search players</Link>.
          </>
        )}
      />

      <FilterErrors errors={values.errors} />

      <CaSection id="matches" title="Matches" note={`${formatNumber(total)} matching`}>
        <div className="ds-ca-filters">
          <TableFilters
            action="/aflw/match-search"
            anchor="matches"
            fields={fields}
            values={values}
            groups={groups}
            sort={{ name: 'sort', label: 'Sort by', value: sort, options: sortOptions }}
            submitLabel="Search matches"
            defaultOpen
          />
        </div>
        {described.length > 0 && <Line>{described.join(' · ')}</Line>}
        {rows.length === 0 ? (
          <EmptyState title="No matches meet those criteria">Try increasing a maximum or removing a filter.</EmptyState>
        ) : (
          <>
            <P6Table id="results" ariaLabel="AFLW match results" columns={matchColumns(true)} rows={rows} rowKey={matchKeyOf} />
            <P6Pager basePath="/aflw/match-search" params={linkParams} page={page} pageSize={pageSize} total={total} />
          </>
        )}
      </CaSection>

      <CaSection id="example-searches" title="Example searches">
        <P6ExampleList id="examples" links={EXAMPLES} />
      </CaSection>
    </div>
  );
}
