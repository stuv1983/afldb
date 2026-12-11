// components | club-archive CoachRecords presentation: games and win percentage boards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { Prose } from '@/components/site-design/club-archive/pages/p4-parts';
import { CoachGamesTable, CoachWinPctTable } from '@/components/site-design/club-archive/pages/records-boards';
import type { CoachRecordsDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * `/records/coaches` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` and definition, the two boards under
 * Classic's anchors (`most-games`, `best-win-pct`) and the "About this record" note. Win percentage is Classic's
 * `formatPercentage` over the nullable source: no percentage is "not rec."; `0.0` is a recorded value. Every name
 * links to the coach page. Declared differences: catalogue section heads for the collapsible headers; no client
 * sort headers (Classic's opening order, `rank` ascending).
 */
export function ClubArchiveCoachRecords({ title, definition, minGames, byGames, byWinPct, breadcrumbs }: CoachRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-coaches">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Records · Coaches" title={title} lede={definition} />

      <CaSection id="most-games" title="Most games coached" note={`${byGames.length} shown`}>
        <CoachGamesTable rows={byGames} />
      </CaSection>

      <CaSection
        id="best-win-pct"
        title="Best win percentage"
        note={`Minimum ${minGames} games coached · ${byWinPct.length} shown`}
      >
        <CoachWinPctTable rows={byWinPct} />
      </CaSection>

      <CaSection id="about" title="About this record">
        <Prose>
          Games, results and finals are counted from the canonical per-match coaching
          assignment (<code>match_coaches</code>), not from the AFL Tables coach index&rsquo;s
          own stored total, which is evidence only. A coach who also played at senior level
          links to their player profile rather than a separate coach-only page. The {minGames}-game
          minimum for the win-percentage board is this page&rsquo;s own choice — AFLDB has no
          existing percentage-record convention to follow.
        </Prose>
        <Prose muted>
          Browse every coach, including those below the games/win-percentage thresholds, on the{' '}
          <Link href="/coaches">Coaches</Link> index.
        </Prose>
      </CaSection>
    </div>
  );
}
