// components | club-archive FamilyRecords presentation: the family leaderboard
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { Figure, Prose, Strip } from '@/components/site-design/club-archive/pages/p4-parts';
import { FamilyTable } from '@/components/site-design/club-archive/pages/records-boards';
import type { FamilyRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';

/**
 * `/records/family` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` and definition, the two-figure strip
 * (linked families, linked players), the leaderboard under Classic's anchor `families`, then "About this record".
 * It imports no `ClubIdentity` and no database-reading module (R9-388-14: `tests/family-records-surfaces.test.ts`
 * mocks `@/db/client` as a bare function). Declared differences: catalogue section head for the collapsible
 * header; the family name and its linked members (each with career games) are two columns, not one.
 */
export function ClubArchiveFamilyRecords({ title, definition, rows, summary, breadcrumbs }: FamilyRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-family">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Records · Families" title={title} lede={definition} />

      <Strip id="family-summary" label="Family record totals">
        <Figure label="Linked families" col="families"><StatValue value={summary.families} glyph="not-rec" /></Figure>
        <Figure label="Linked players" col="linkedPlayers"><StatValue value={summary.linkedPlayers} glyph="not-rec" /></Figure>
      </Strip>

      <CaSection id="families" title="Family leaderboard" note={`${rows.length} shown`}>
        <FamilyTable rows={rows} />
      </CaSection>

      <CaSection id="about" title="About this record">
        <Prose>
          A family is a set of players AFLDB has linked as siblings, and only sibling
          relationships are counted &mdash; a father&ndash;son selection never adds a member or
          a game to a family here. Each player&rsquo;s career games are counted once toward the
          family total, even if they appear in more than one recorded sibling relationship.
          Only players AFLDB has matched to a canonical profile appear here &mdash; an
          unmatched relative is not fabricated a link.
        </Prose>
        <Prose muted>
          Looking for a father&ndash;son selection instead of siblings? See{' '}
          <Link href="/records/father-son">Father&ndash;Son Records</Link>.
        </Prose>
      </CaSection>
    </div>
  );
}
