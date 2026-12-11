// components | Stats Desk Brownlow year presentation: the full vote count of one season
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { BrownlowYearDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { VoteCountTable } from '@/components/site-design/stats-desk/pages/sd-p4-brownlow';
import { playerPath, seasonPath } from '@/lib/format';

/**
 * `/brownlow/[year]` in Stats Desk (AFLDB-ISSUE-388 P4): the trail, the breadcrumb and `ItemList` JSON-LD, the head with
 * the winner line (Won by / Shared by, linking each winner and the season, one hooked row), Classic's recorded-eligibility
 * paragraph verbatim, and the full vote count in vote-rank order (null rank last, a copy). Vote ranks and votes are
 * Brownlow text exactly as Classic prints them; games is a statistic, so a missing count is `n/r` and 0 is a zero.
 */
export function StatsDeskBrownlowYear({ year, rows, winners, itemList, breadcrumbs }: BrownlowYearDesignProps) {
  return (
    <div className="ds-page" data-ds-page="brownlow-year">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={itemList} />
      <header className="ds-page-head">
        <div className="ds-page-title">
          <h1>{year} Brownlow Medal</h1>
          <div data-ds-table="subtitle">
            <p className="ds-subline" data-ds-row="winners">
              {winners.length > 0 ? (
                <>
                  {winners.length > 1 ? 'Shared by ' : 'Won by '}
                  {winners.map((w, i) => (
                    <span key={w.playerId}>
                      <Link href={playerPath(w.slug, w.playerId)}>{w.displayName}</Link>
                      {i < winners.length - 2 ? ', ' : i === winners.length - 2 ? ' and ' : ''}
                    </span>
                  ))}
                  {' '}with {winners[0].votes} votes ·{' '}
                </>
              ) : null}
              <Link href={seasonPath(year)}>{year} season</Link>
            </p>
          </div>
        </div>
      </header>

      <div className="ds-board">
        <SdSection title="Full vote count">
          <p className="ds-section-note" data-brownlow-recorded-eligibility="true">
            Vote ranks include every player, regardless of eligibility. Eligibility labels show recorded flags, which may
            be preserved while conflicting or missing evidence awaits review; they do not represent a new eligibility
            determination.
          </p>
          <VoteCountTable rows={rows} />
        </SdSection>
      </div>
    </div>
  );
}
