// components | Stats Desk coach records presentation: most games coached and best win percentage
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { CoachRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdAbout, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { CoachGamesTable, CoachWinPctTable } from '@/components/site-design/stats-desk/pages/sd-p4-records';

/**
 * `/records/coaches` in Stats Desk (AFLDB-ISSUE-388 P4): two hooked boards. Games, finals, grand finals and
 * premierships are statistics (`StatValue`); the win percentage prints through Classic's `formatPercentage` and only a
 * null source is not recorded (`0.0` is the value). Every coach name links to the coach page. The best-win-percentage
 * note keeps the page's own minimum-games floor.
 */
export function StatsDeskCoachRecords({ title, definition, minGames, byGames, byWinPct, breadcrumbs }: CoachRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-coaches">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={title} subline={definition} />

      <div className="ds-board">
        <SdSection id="most-games" title="Most games coached" note={`${byGames.length} shown`}>
          <CoachGamesTable rows={byGames} />
        </SdSection>

        <SdSection
          id="best-win-pct"
          title="Best win percentage"
          note={`Minimum ${minGames} games coached · ${byWinPct.length} shown`}
        >
          <CoachWinPctTable rows={byWinPct} />
        </SdSection>

        <SdAbout>
          <p>
            Games, results and finals are counted from the canonical per-match coaching assignment (
            <code>match_coaches</code>), not from the AFL Tables coach index’s own stored total, which is evidence only.
            A coach who also played at senior level links to their player profile rather than a separate coach-only
            page. The {minGames}-game minimum for the win-percentage board is this page’s own choice — AFLDB has no
            existing percentage-record convention to follow.
          </p>
          <p className="ds-muted">
            Browse every coach, including those below the games/win-percentage thresholds, on the{' '}
            <Link href="/coaches">Coaches</Link> index.
          </p>
        </SdAbout>
      </div>
    </div>
  );
}
