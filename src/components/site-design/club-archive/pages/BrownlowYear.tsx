// components | club-archive BrownlowYear presentation: one season's full vote count
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import { VoteCountTable } from '@/components/site-design/club-archive/pages/brownlow-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import type { BrownlowYearDesignProps } from '@/components/site-design/pages/types-p4';
import { playerPath, seasonPath } from '@/lib/format';

/**
 * `/brownlow/[year]` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, the `ItemList` (always) and `h1`; one line
 * naming the winner or winners (`Won by` / `Shared by`, each linked, with the winning votes and the season link,
 * Classic's wording); the recorded-eligibility paragraph verbatim; and the full vote count. Vote ranks and vote totals
 * are Classic's text (a missing rank is Classic's dash; never "not rec."); the games count is a statistic (null is
 * "not rec.", 0 is 0). Declared difference: the collapsible header is a catalogue section head.
 */
export function ClubArchiveBrownlowYear({ year, rows, winners, itemList, breadcrumbs }: BrownlowYearDesignProps) {
  return (
    <div className="ds-page" data-ds-page="brownlow-year">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <JsonLd data={itemList} />
      <CaPageHead kicker="Awards · Brownlow Medal · Season count" title={`${year} Brownlow Medal`}>
        <div data-ds-table="subtitle">
          <p className="ds-ca-lede" data-ds-row="winners">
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
      </CaPageHead>

      <CaSection id="vote-count" title="Full vote count">
        <p className="ds-ca-lede-small" data-brownlow-recorded-eligibility="true">
          Vote ranks include every player, regardless of eligibility. Eligibility labels show recorded
          flags, which may be preserved while conflicting or missing evidence awaits review; they do
          not represent a new eligibility determination.
        </p>
        <VoteCountTable rows={rows} />
      </CaSection>
    </div>
  );
}
