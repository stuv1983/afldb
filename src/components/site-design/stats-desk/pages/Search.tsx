// components | stats-desk Search presentation for the P5 route
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { SearchBox } from '@/components/SearchBox';
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';
import { SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { SearchPanels } from '@/components/site-design/stats-desk/pages/sd-p5-search';

/**
 * `/search` in Stats Desk (AFLDB-ISSUE-388 P5): the one `h1`, Classic's `SearchBox` kept whole (its `q` field, default
 * value and `scope` input), the other-scope link, then ONE panel for the state the page is in. The NL answer is
 * Classic's `NlAnswerSection`, unchanged, inside a plain wrapper. No query, rate limit or session is read here: the page
 * hands over what it already loaded.
 */
export function StatsDeskSearch({
  query, scope, hasQuery, placeholders, intervalSeconds, animation, aflwResults, rateLimited, results, otherScopeHref,
}: SearchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search">
      <SdHead title={scope === 'aflw' ? 'Search AFLW' : 'Search'} />

      <div className="ds-board">
        <div className="ds-p5-searchbox">
          <SearchBox
            initialQuery={query}
            autoFocus={!query}
            scope={scope}
            placeholders={placeholders}
            intervalSeconds={intervalSeconds}
            animation={animation}
          />
          {hasQuery && (
            <p className="ds-p5-scope-link">
              {scope === 'aflw' ? (
                <Link href={otherScopeHref}>Search all AFL history instead →</Link>
              ) : (
                <Link href={otherScopeHref}>Search AFLW only →</Link>
              )}
            </p>
          )}
        </div>

        <SearchPanels
          query={query}
          scope={scope}
          hasQuery={hasQuery}
          aflwResults={aflwResults}
          rateLimited={rateLimited}
          results={results}
        />
      </div>
    </div>
  );
}
