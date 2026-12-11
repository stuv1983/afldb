// components | footy-record FatherSon presentation: the father-son selection ledger
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FatherSonDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { formatNumber, NOT_RECORDED, playerPath } from '@/lib/format';

import { FrFigures, FrFold, sortedBy } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Selection = FatherSonDesignProps['rows'][number];

/** A side's name: linked only when AFLDB holds the player; an unmatched name is the selection as recorded, plain text. */
function side(playerId: number | null, slug: string | null, name: string) {
  return playerId !== null && slug ? <Link href={playerPath(slug, playerId)}>{name}</Link> : name;
}

/**
 * A games cell is Classic's text, verbatim: NULL here means that side is not linked to an AFLDB player, which is not a
 * statistic that was never recorded, so it is a plain text cell with no not-recorded hook (ruling P4-O-01, R9-388-03).
 */
const games = (value: number | null) => (value !== null ? formatNumber(value) : NOT_RECORDED);

const COLUMNS: FrLedgerColumn<Selection>[] = [
  { key: 'father', label: 'Father', kind: 'text', render: (r) => side(r.fatherPlayerId, r.fatherSlug, r.fatherName) },
  { key: 'fatherGames', label: 'Father games', abbr: 'Games', kind: 'text', align: 'end', render: (r) => games(r.fatherGames) },
  { key: 'son', label: 'Son', kind: 'text', render: (r) => side(r.sonPlayerId, r.sonSlug, r.sonName) },
  { key: 'sonGames', label: 'Son games', abbr: 'Games', kind: 'text', align: 'end', render: (r) => games(r.sonGames) },
  { key: 'combinedGames', label: 'Combined games', abbr: 'Combined', kind: 'text', align: 'end', render: (r) => games(r.combinedGames) },
];

/**
 * `/records/father-son` in Footy Record (AFLDB-ISSUE-388 P4): every recorded selection as a ruled ledger, combined
 * games largest first (a selection with an unlinked side has no total and sorts last, as Classic). Both games columns
 * and the total are text, so the table carries no `n/r` key. No club identity and no query module are imported.
 */
export function FootyRecordFatherSon({ title, definition, rows, summary, breadcrumbs }: FatherSonDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="records-father-son">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Record book" title={title}>
        <p className="ds-fr-lede">{definition}</p>
      </FrP4Masthead>

      <FrFigures
        table="father-son-summary"
        row="summary"
        ariaLabel="Father–son record totals"
        items={[
          { label: 'Recorded selections', col: 'total', node: <StatValue value={summary.total} glyph="nr" /> },
          { label: 'Both linked', col: 'bothLinked', node: <StatValue value={summary.bothLinked} glyph="nr" /> },
          { label: 'At least one unlinked', col: 'oneUnlinked', node: <StatValue value={summary.oneUnlinked} glyph="nr" /> },
        ]}
      />

      <div className="ds-fr-section">
        <FrFold id="father-son" title="Father–son selections" count={`${rows.length} shown`}>
          <FrLedger
            id="father-son"
            columns={COLUMNS}
            rows={sortedBy(rows, (r) => r.combinedGames ?? -1, 'number', 'desc')}
            rowKey={(r) => r.id}
            ariaLabel="Father–son selections"
            pin={1}
          />
        </FrFold>
      </div>

      <section className="ds-fr-section">
        <h2>About this record</h2>
        <p>
          Each row is one <strong>selection made under the AFL father–son rule</strong>: a player drafted under the rule,
          and the father he was selected under. This is a selection record, not a general record of fathers and sons who
          both played — a father and son who both reached VFL/AFL level without a father–son selection are not on this
          board.
        </p>
        <p>
          AFLDB records those selections in <code>father_son_selections</code>, which is the authority for them; the same
          loader writes the matching <code>parent_child</code> relationship rows this board reads, from the same source and
          import batch, so the two carry the same selections. Club, draft year, pick and draft pathway live only on the
          selection record, so they are not shown here. This board is separate from AFLDB’s sibling family boards and is
          never merged into them.
        </p>
        <p>
          A name shown without a link is the selection as recorded: AFLDB does not fabricate a player identity for an
          unmatched name, and a selection with an unlinked side has no combined total rather than a total counting the
          unlinked side as zero.
        </p>
        <p className="ds-fr-muted">
          Looking for siblings instead of a father–son selection? See <Link href="/records/family">Family Records</Link>.
        </p>
      </section>
    </div>
  );
}
