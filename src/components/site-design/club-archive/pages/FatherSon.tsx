// components | club-archive FatherSon presentation: father-son selections ranked by combined games
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead } from '@/components/site-design/club-archive/pages/p3-parts';
import { Figure, Prose, Strip } from '@/components/site-design/club-archive/pages/p4-parts';
import { FatherSonTable } from '@/components/site-design/club-archive/pages/records-boards';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';

/**
 * `/records/father-son` in Club Archive (AFLDB-ISSUE-388 P4): Classic's trail, `h1` and definition, the three-figure
 * strip (selections, both linked, at least one unlinked), the board under Classic's anchor `father-son`, then
 * "About this record". The games cells are text, Classic verbatim: a null there means the side is not linked to an
 * AFLDB player, not a statistic that was not recorded, so none is a `StatValue` and none carries a not-recorded
 * hook (orchestrator ruling P4-O-01). Names are links only where AFLDB matched the player. No `ClubIdentity`, no
 * database-reading module (R9-388-14). Declared differences: catalogue section head for the collapsible header.
 */
export function ClubArchiveFatherSon({ title, definition, rows, summary, breadcrumbs }: FatherSonDesignProps) {
  return (
    <div className="ds-page" data-ds-page="records-father-son">
      <div className="ds-ca-crumbs">
        <Breadcrumbs items={breadcrumbs} />
      </div>
      <CaPageHead kicker="Records · Father–son" title={title} lede={definition} />

      <Strip id="father-son-summary" label="Father–son selection totals">
        <Figure label="Recorded selections" col="total"><StatValue value={summary.total} glyph="not-rec" /></Figure>
        <Figure label="Both linked" col="bothLinked"><StatValue value={summary.bothLinked} glyph="not-rec" /></Figure>
        <Figure label="At least one unlinked" col="oneUnlinked"><StatValue value={summary.oneUnlinked} glyph="not-rec" /></Figure>
      </Strip>

      <CaSection id="father-son" title="Father–son selections" note={`${rows.length} shown`}>
        <FatherSonTable rows={rows} />
      </CaSection>

      <CaSection id="about" title="About this record">
        <Prose>
          Each row is one <strong>selection made under the AFL father&ndash;son rule</strong>: a
          player drafted under the rule, and the father he was selected under. This is a
          selection record, not a general record of fathers and sons who both played &mdash; a
          father and son who both reached VFL/AFL level without a father&ndash;son selection
          are not on this board.
        </Prose>
        <Prose>
          AFLDB records those selections in <code>father_son_selections</code>, which is the
          authority for them; the same loader writes the matching{' '}
          <code>parent_child</code> relationship rows this board reads, from the same source
          and import batch, so the two carry the same selections. Club, draft year, pick and
          draft pathway live only on the selection record, so they are not shown here. This
          board is separate from AFLDB&rsquo;s sibling family boards and is never merged into
          them.
        </Prose>
        <Prose>
          A name shown without a link is the selection as recorded: AFLDB does not fabricate a
          player identity for an unmatched name, and a selection with an unlinked side has no
          combined total rather than a total counting the unlinked side as zero.
        </Prose>
        <Prose muted>
          Looking for siblings instead of a father&ndash;son selection? See{' '}
          <Link href="/records/family">Family Records</Link>.
        </Prose>
      </CaSection>
    </div>
  );
}
