// components | Footy Record draft index presentation: years by decade
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import type { DraftIndexDesignProps, DraftYearSummary } from '@/components/site-design/pages/types';
import { DRAFT_CATEGORIES, FATHER_SON_LABEL } from '@/lib/draft-categories';
import { formatNumber } from '@/lib/format';

/** Years grouped by decade, newest decade first; years keep the page's newest-first order within it. */
function byDecade(years: DraftYearSummary[]): { decade: number; years: DraftYearSummary[] }[] {
  const groups: { decade: number; years: DraftYearSummary[] }[] = [];
  for (const y of years) {
    const decade = Math.floor(y.year / 10) * 10;
    const last = groups[groups.length - 1];
    if (last && last.decade === decade) last.years.push(y);
    else groups.push({ decade, years: [y] });
  }
  return groups;
}

/**
 * The Footy Record draft index (AFLDB-ISSUE-388 P2). Every year the page was given, as Classic lists
 * it (the year, its per-category counts and the Father-Son subset), grouped under decade headings for
 * scanning. The intro is the admin's text when set, else Classic's sentence.
 */
export function FootyRecordDraftIndex({ intro, years }: DraftIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-draft-index" data-ds-page="draft-index">
      <header className="ds-fr-masthead ds-fr-masthead-compact">
        <p className="ds-fr-kicker">Draft history</p>
        <h1>Draft</h1>
        {intro ? (
          <p className="ds-fr-lede ds-fr-prewrap">{intro}</p>
        ) : (
          <p className="ds-fr-lede">
            AFL draft and trade-period history from 1981. Each year separates the National,
            Rookie, Pre-Season and Mid-Season drafts from trades and other acquisitions, and
            numbers every pick within its own draft.
          </p>
        )}
      </header>

      {byDecade(years).map(({ decade, years: inDecade }) => (
        <section className="ds-fr-section" key={decade} aria-labelledby={`ds-fr-decade-${decade}`}>
          <h2 id={`ds-fr-decade-${decade}`}>{decade}s</h2>
          <ul className="ds-fr-years">
            {inDecade.map((y) => (
              <li key={y.year}>
                <Link className="ds-fr-year-link" href={`/draft/${y.year}`}>
                  <h3>{y.year} AFL Draft</h3>
                  <p className="ds-fr-year-counts">
                    {DRAFT_CATEGORIES.filter((c) => (y.byKind.get(c.kind) ?? 0) > 0)
                      .map((c) => `${c.short} ${formatNumber(y.byKind.get(c.kind) ?? 0)}`)
                      .join(' · ')}
                    {y.fatherSon > 0 ? ` · ${FATHER_SON_LABEL} ${formatNumber(y.fatherSon)}` : ''}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
