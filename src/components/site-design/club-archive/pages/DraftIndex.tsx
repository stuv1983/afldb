// components | Club Archive draft index presentation: one catalogue card per draft year
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Kicker } from '@/components/site-design/club-archive/pages/parts';
import type { DraftIndexDesignProps } from '@/components/site-design/pages/types';
import { DRAFT_CATEGORIES, FATHER_SON_LABEL } from '@/lib/draft-categories';
import { formatNumber } from '@/lib/format';

/**
 * `/draft` in the Club Archive design (AFLDB-ISSUE-388 P2): the Classic `h1` ("Draft"), the
 * settings intro or the page's own sentence, and one card per draft year (newest first), each a
 * Classic `h3` "<year> AFL Draft" with the per-category counts. Classic emits no `h2`, no trail
 * and no JSON-LD on this page and neither does this.
 */
export function ClubArchiveDraftIndex({ intro, years }: DraftIndexDesignProps) {
  return (
    <div className="ds-page" data-ds-page="draft-index">
      <header className="ds-ca-head">
        <Kicker>Drafts · National, Rookie, Pre-Season and Mid-Season</Kicker>
        <h1>Draft</h1>
        {intro ? (
          <p className="ds-ca-lede ds-ca-prewrap">{intro}</p>
        ) : (
          <p className="ds-ca-lede">
            AFL draft and trade-period history from 1981. Each year separates the National,
            Rookie, Pre-Season and Mid-Season drafts from trades and other acquisitions, and
            numbers every pick within its own draft.
          </p>
        )}
      </header>

      <div className="ds-ca-cards ds-ca-cards-wide">
        {years.map((y) => (
          <Link key={y.year} href={`/draft/${y.year}`} className="ds-ca-card">
            <span className="ds-ca-card-label">Draft year</span>
            <h3 className="ds-ca-card-title">{y.year} AFL Draft</h3>
            <span className="ds-ca-card-meta">
              {DRAFT_CATEGORIES.filter((c) => (y.byKind.get(c.kind) ?? 0) > 0)
                .map((c) => `${c.short} ${formatNumber(y.byKind.get(c.kind) ?? 0)}`)
                .join(' · ')}
              {y.fatherSon > 0 ? ` · ${FATHER_SON_LABEL} ${formatNumber(y.fatherSon)}` : ''}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
