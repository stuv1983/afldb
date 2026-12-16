// components | stats-desk AflwMatchSearch presentation for the P6 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import { FilterErrors } from '@/components/FilterErrors';
import type { AflwMatchSearchDesignProps } from '@/components/site-design/pages/types-p6';
import { SdEmpty, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { P5Block, P5HookedList } from '@/components/site-design/stats-desk/pages/sd-p5-parts';
import {
  P6Filters, P6Pager, P6Section, P6Table, p6MatchColumns,
} from '@/components/site-design/stats-desk/pages/sd-p6-parts';
import { formatNumber } from '@/lib/format';

const EXAMPLES = [
  { href: '/aflw/match-search?margin_max=6&sort=margin_asc', title: 'Decided by a goal or less, closest first' },
  { href: '/aflw/match-search?match_type=grand_final&sort=date_desc', title: 'Every Grand Final' },
  { href: '/aflw/match-search?outcome=draw&sort=date_desc', title: 'Drawn matches' },
  { href: '/aflw/match-search?high_score_min=100&sort=high_score_desc', title: 'Games where a team passed 100 points' },
];

/**
 * `/aflw/match-search` in Stats Desk (AFLDB-ISSUE-388 P6): Classic's `h1` and subtitle, the filter panel (open, with its
 * sort control and every field name, id and default unchanged), the described filters, the results as one hooked table in
 * the query's order with Classic's `Pagination`, then the example searches. A drawn match reads `Draw`; a club name the
 * source lacks prints as Classic prints it.
 */
export function StatsDeskAflwMatchSearch({
  rows, total, page, pageSize, sort, sortOptions, fields, values, groups, described, linkParams,
}: AflwMatchSearchDesignProps): ReactElement {
  return (
    <div className="ds-page" data-ds-page="aflw-match-search">
      <SdHead
        title="AFLW Match Search"
        subline={(
          <>
            Find AFLW games by scoreline, club, season and venue. Every result set is a shareable URL. Looking for career
            statistics? <Link href="/aflw/players">Search players</Link>.
          </>
        )}
      />

      <div className="ds-board">
        <FilterErrors errors={values.errors} />

        <P6Section
          panelId="matches"
          title="Matches"
          note={`${formatNumber(total)} matching`}
          intro={described.length > 0 ? described.join(' · ') : undefined}
          filters={(
            <P6Filters
              action="/aflw/match-search"
              anchor="matches"
              fields={fields}
              values={values}
              groups={groups}
              sort={{ name: 'sort', label: 'Sort by', value: sort, options: sortOptions }}
              submitLabel="Search matches"
              defaultOpen
            />
          )}
        >
          {rows.length === 0 ? (
            <SdEmpty title="No matches meet those criteria">Try increasing a maximum or removing a filter.</SdEmpty>
          ) : (
            <>
              <P6Table
                name="results"
                ariaLabel="AFLW match search results"
                columns={p6MatchColumns(true)}
                rows={rows}
                rowKey={(m) => encodeURIComponent(m.matchKey)}
              />
              <P6Pager basePath="/aflw/match-search" params={linkParams} page={page} pageSize={pageSize} total={total} />
            </>
          )}
        </P6Section>

        <P5Block title="Example searches">
          <P5HookedList table="examples" items={EXAMPLES} />
        </P5Block>
      </div>
    </div>
  );
}
