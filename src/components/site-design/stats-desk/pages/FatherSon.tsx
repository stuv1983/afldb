// components | Stats Desk father-son records presentation: every selection under the rule
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { SdSection } from '@/components/site-design/stats-desk/pages/sd-p3-parts';
import { SdAbout, SdFigureItem, SdFigureStrip, SdHead } from '@/components/site-design/stats-desk/pages/sd-p4-parts';
import { FatherSonTable } from '@/components/site-design/stats-desk/pages/sd-p4-records';

/**
 * `/records/father-son` in Stats Desk (AFLDB-ISSUE-388 P4): the three-figure summary strip, then every selection as a
 * hooked table by combined games, largest first (Classic's order, applied to a copy; a selection with an unlinked side
 * has no total and sits last). The games figures are text, Classic's own: a missing figure here means the side is not
 * linked to an AFLDB player, not that a statistic was not recorded (ruling P4-O-01), so the table carries no key and no
 * not-recorded hook. Imports no `ClubIdentity` and nothing that reads the database (R9-388-14).
 */
export function StatsDeskFatherSon({ title, definition, rows, summary, breadcrumbs }: FatherSonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-father-son">
      <div className="ds-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <SdHead title={title} subline={definition} />

      <SdFigureStrip table="father-son-summary" row="summary">
        <SdFigureItem label="Recorded selections" col="total">
          <StatValue value={summary.total} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label="Both linked" col="bothLinked">
          <StatValue value={summary.bothLinked} glyph="nr" />
        </SdFigureItem>
        <SdFigureItem label="At least one unlinked" col="oneUnlinked">
          <StatValue value={summary.oneUnlinked} glyph="nr" />
        </SdFigureItem>
      </SdFigureStrip>

      <div className="ds-board">
        <SdSection id="father-son" title="Father–son selections" note={`${rows.length} shown`}>
          <FatherSonTable rows={rows} />
        </SdSection>

        <SdAbout>
          <p>
            Each row is one <strong>selection made under the AFL father–son rule</strong>: a player drafted under the
            rule, and the father he was selected under. This is a selection record, not a general record of fathers and
            sons who both played — a father and son who both reached VFL/AFL level without a father–son selection are
            not on this board.
          </p>
          <p>
            AFLDB records those selections in <code>father_son_selections</code>, which is the authority for them; the
            same loader writes the matching <code>parent_child</code> relationship rows this board reads, from the same
            source and import batch, so the two carry the same selections. Club, draft year, pick and draft pathway live
            only on the selection record, so they are not shown here. This board is separate from AFLDB’s sibling family
            boards and is never merged into them.
          </p>
          <p>
            A name shown without a link is the selection as recorded: AFLDB does not fabricate a player identity for an
            unmatched name, and a selection with an unlinked side has no combined total rather than a total counting the
            unlinked side as zero.
          </p>
          <p className="ds-muted">
            Looking for siblings instead of a father–son selection? See <Link href="/records/family">Family Records</Link>.
          </p>
        </SdAbout>
      </div>
    </div>
  );
}
