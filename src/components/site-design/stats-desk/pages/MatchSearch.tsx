// components | stats-desk MatchSearch presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';
import type { ReactElement } from 'react';

import type { MatchSearchDesignProps } from '@/components/site-design/pages/types-p5';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { MatchSearchForm, MatchSearchOutcome } from '@/components/site-design/stats-desk/pages/sd-p5-match-search';

/**
 * `/match-search` in Stats Desk (AFLDB-ISSUE-388 P5): Classic's `h1` and subtitle, the filter form with every field name,
 * id, hidden `search=1`, the club multi-select and each default kept, then the error or notice, the results table (one
 * hooked table in Classic's row order, all cells text, `Pagination` reused) or the examples.
 */
export const StatsDeskMatchSearch: (props: MatchSearchDesignProps) => ReactElement = ({
  query, errors, notices, hasSearch, results, clubs, selectedClubs, descriptions, paginationParams,
}) => (
  <div className="ds-page" data-ds-page="match-search">
    <SdHead
      title="Match Search"
      subline={(
        <>
          Find games by scoreline, season, club and match type. Every result set is a shareable URL. Looking for career
          statistics? <Link href="/players">Search players</Link>.
        </>
      )}
    />
    <div className="ds-board">
      <MatchSearchForm query={query} clubs={clubs} />
      <MatchSearchOutcome
        query={query}
        errors={errors}
        notices={notices}
        hasSearch={hasSearch}
        results={results}
        selectedClubs={selectedClubs}
        descriptions={descriptions}
        paginationParams={paginationParams}
      />
    </div>
  </div>
);
