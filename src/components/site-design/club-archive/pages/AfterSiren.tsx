// components | club-archive AfterSiren presentation: the after-the-siren record boards
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { Prose } from '@/components/site-design/club-archive/pages/p4-parts';
import { SirenAttemptsTable, SirenGoalsTable } from '@/components/site-design/club-archive/pages/records-boards';
import type { AfterSirenDesignProps } from '@/components/site-design/pages/types-p4';

/**
 * `/records/after-the-siren` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` and definition, then the
 * two boards (most attempts, most goals) under Classic's anchors, then the "About this record" note. Each player
 * row carries the first and latest recorded kick as the source's own round text with the match link where one
 * resolved: no "AFLDB Round" aside anywhere on this page (E4).
 *
 * Declared differences: the collapsible headers are catalogue section heads; the occurrence notes are their own
 * column; the client sort headers are dropped (rows keep Classic's opening order).
 */
export function ClubArchiveAfterSiren({ title, definition, byAttempts, byGoals, breadcrumbs }: AfterSirenDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-after-siren">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Records · After the siren" title={title} lede={definition} />

      <CaSection id="most-attempts" title="Most attempts" note={`${byAttempts.length} shown`}>
        <SirenAttemptsTable rows={byAttempts} />
      </CaSection>

      <CaSection id="most-goals" title="Most goals" note={`${byGoals.length} shown`}>
        <SirenGoalsTable rows={byGoals} />
      </CaSection>

      <CaSection id="about" title="About this record">
        <Prose>
          &ldquo;Most attempts&rdquo; is drawn from every recorded after-the-siren shot, whatever
          the outcome; &ldquo;most goals&rdquo; and its first/latest dates are drawn only from the
          goal rows, so a player&rsquo;s earliest recorded miss can never stand in for their
          earliest recorded goal.
        </Prose>
        <Prose muted>
          See <Link href="/records/first-kick-goal">Goal with first VFL/AFL kick</Link> for the
          related career-opening record.
        </Prose>
      </CaSection>
    </div>
  );
}
