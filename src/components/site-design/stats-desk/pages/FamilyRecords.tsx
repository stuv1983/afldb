// components | Stats Desk family records presentation: the sibling family leaderboard
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FamilyRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdAbout, SdFigureItem, SdFigureStrip, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { FamilyTable } from '@/components/site-design/stats-desk/pages/sd-p4-records';

/**
 * `/records/family` in Stats Desk (AFLDB-ISSUE-388 P4): the two-figure summary strip, then the leaderboard as a hooked
 * table in Classic's rank order (a copy), each family over its linked members and their games. Like `/records` and
 * `/records/father-son` it imports no `ClubIdentity` and nothing that reads the database (R9-388-14).
 */
export function StatsDeskFamilyRecords({ title, definition, rows, summary, breadcrumbs }: FamilyRecordsDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-family">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={title} subline={definition} />

      <SdFigureStrip table="family-summary" row="summary">
        <SdFigureItem label="Linked families" col="families">
          <StatValue value={summary.families} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label="Linked players" col="linkedPlayers">
          <StatValue value={summary.linkedPlayers} glyph="nr" />
        </SdFigureItem>
      </SdFigureStrip>

      <div className="ds-board">
        <SdSection id="families" title="Family leaderboard" note={`${rows.length} shown`}>
          <FamilyTable rows={rows} />
        </SdSection>

        <SdAbout>
          <p>
            A family is a set of players AFLDB has linked as siblings, and only sibling relationships are counted — a
            father–son selection never adds a member or a game to a family here. Each player’s career games are counted
            once toward the family total, even if they appear in more than one recorded sibling relationship. Only
            players AFLDB has matched to a canonical profile appear here — an unmatched relative is not fabricated a
            link.
          </p>
          <p className="ds-muted">
            Looking for a father–son selection instead of siblings? See{' '}
            <Link href="/records/father-son">Father–Son Records</Link>.
          </p>
        </SdAbout>
      </div>
    </div>
  );
}
