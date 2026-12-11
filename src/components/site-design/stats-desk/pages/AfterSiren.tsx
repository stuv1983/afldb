// components | Stats Desk after-the-siren records presentation: most attempts and most goals
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { AfterSirenDesignProps } from '@/components/site-design/pages/types-p4';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdAbout, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { SirenAttemptsTable, SirenGoalsTable } from '@/components/site-design/stats-desk/pages/sd-p4-records';

/**
 * `/records/after-the-siren` in Stats Desk (AFLDB-ISSUE-388 P4): two hooked boards (most attempts, most goals) in
 * Classic's order, each player row carrying its first and latest occurrence beneath the name. Occurrence rounds are the
 * source's own text and link to the match where it resolved; no AFLDB Round aside appears on this page. Attempts and
 * goals stay unfiltered, so the `most-attempts` and `most-goals` anchors sit on the sections. Classic's two sorts are
 * the page's own; each board is re-ordered on a copy only.
 */
export function StatsDeskAfterSiren({ title, definition, byAttempts, byGoals, breadcrumbs }: AfterSirenDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-after-siren">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={title} subline={definition} />

      <div className="ds-board">
        <SdSection id="most-attempts" title="Most attempts" note={`${byAttempts.length} shown`}>
          <SirenAttemptsTable rows={byAttempts} />
        </SdSection>

        <SdSection id="most-goals" title="Most goals" note={`${byGoals.length} shown`}>
          <SirenGoalsTable rows={byGoals} />
        </SdSection>

        <SdAbout>
          <p>
            “Most attempts” is drawn from every recorded after-the-siren shot, whatever the outcome; “most goals” and
            its first/latest dates are drawn only from the goal rows, so a player’s earliest recorded miss can never
            stand in for their earliest recorded goal.
          </p>
          <p className="ds-muted">
            See <Link href="/records/first-kick-goal">Goal with first VFL/AFL kick</Link> for the related career-opening
            record.
          </p>
        </SdAbout>
      </div>
    </div>
  );
}
