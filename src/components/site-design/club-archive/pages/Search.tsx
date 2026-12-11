// components | club-archive Search presentation: the enquiry desk with Classic's NL answer reused
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { SearchBox } from '@/components/SearchBox';
import { SearchBody } from '@/components/site-design/club-archive/pages/p5-search-sections';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import type { SearchDesignProps } from '@/components/site-design/pages/types-p5';

/**
 * `/search` in Club Archive (AFLDB-ISSUE-388 P5). Classic renders no `Breadcrumbs` here, so the root carries
 * `data-ds-shell-trail` (R7-388-11) and the shell's trail stays. The one page form is Classic's `SearchBox`, unchanged,
 * set in an "enquiry" frame (the header's own search is the shell's, outside `main`). Every state Classic prints keeps
 * Classic's words and its exclusive order: the scope link, then one of the minimum-length line, the AFLW sections, the
 * rate-limited panel (only when `rateLimited`), the empty block or the result sections. The NL answer is
 * `NlAnswerSection` itself, unchanged. Declared difference: the sections are catalogue sections (ink rule, `h2`) and
 * the ruled lists are catalogue entries; the collapsible table headers are always open.
 */
export function ClubArchiveSearch({
  query,
  scope,
  hasQuery,
  placeholders,
  intervalSeconds,
  animation,
  aflwResults,
  rateLimited,
  results,
  otherScopeHref,
}: SearchDesignProps) {
  return (
    <div className="ds-page" data-ds-page="search" data-ds-shell-trail="">
      <CaPageHead
        kicker={scope === 'aflw' ? 'Enquiry · AFLW only' : 'Enquiry · The whole archive'}
        title={scope === 'aflw' ? 'Search AFLW' : 'Search'}
      />

      <div className="ds-ca-enquiry">
        <SearchBox
          initialQuery={query}
          autoFocus={!query}
          scope={scope}
          placeholders={placeholders}
          intervalSeconds={intervalSeconds}
          animation={animation}
        />
      </div>

      {hasQuery && (
        <p className="ds-ca-scope-link">
          {scope === 'aflw' ? (
            <Link href={otherScopeHref}>Search all AFL history instead →</Link>
          ) : (
            <Link href={otherScopeHref}>Search AFLW only →</Link>
          )}
        </p>
      )}

      <SearchBody
        scope={scope}
        query={query}
        hasQuery={hasQuery}
        aflwResults={aflwResults}
        rateLimited={rateLimited}
        results={results}
      />
    </div>
  );
}
