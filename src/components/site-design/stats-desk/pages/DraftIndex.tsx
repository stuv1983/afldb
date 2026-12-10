// components | Stats Desk draft index presentation: one compact card per draft year
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { DraftIndexDesignProps } from '@/components/site-design/pages/types';
import { DRAFT_CATEGORIES, FATHER_SON_LABEL } from '@/lib/draft-categories';
import { formatNumber } from '@/lib/format';

/**
 * Stats Desk draft index (AFLDB-ISSUE-388 P2): the `h1`, the page's intro (the admin's text, else Classic's
 * sentence), and one bordered card per draft year, newest first, with the same per-category counts as Classic.
 * The board's filter strip and lineage note have no data on this route and are not drawn.
 */
export function StatsDeskDraftIndex({ intro, years }: DraftIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="draft-index">
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>Draft</h1>
          {intro ? (
            <p className="ds-subline ds-preline">{intro}</p>
          ) : (
            <p className="ds-subline">
              AFL draft and trade-period history from 1981. Each year separates the National,
              Rookie, Pre-Season and Mid-Season drafts from trades and other acquisitions, and
              numbers every pick within its own draft.
            </p>
          )}
        </div>
      </header>

      <div className="ds-year-grid">
        {years.map((y) => (
          <Link key={y.year} href={`/draft/${y.year}`} className="ds-year-card">
            <h3>{y.year} AFL Draft</h3>
            <p className="ds-year-counts">
              {DRAFT_CATEGORIES.filter((c) => (y.byKind.get(c.kind) ?? 0) > 0)
                .map((c) => `${c.short} ${formatNumber(y.byKind.get(c.kind) ?? 0)}`)
                .join(' · ')}
              {y.fatherSon > 0 ? ` · ${FATHER_SON_LABEL} ${formatNumber(y.fatherSon)}` : ''}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
