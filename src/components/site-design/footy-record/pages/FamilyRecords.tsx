// components | footy-record FamilyRecords presentation: the sibling family leaderboard
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import type { FamilyRecordsDesignProps } from '@/components/site-design/pages/types-p4';
import { StatValue } from '@/components/site-design/primitives/StatValue';
import { formatNumber, playerPath } from '@/lib/format';

import { FrFigures, FrFold, sortedBy } from './fr-p3-parts';
import { FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Family = FamilyRecordsDesignProps['rows'][number];

const COLUMNS: FrLedgerColumn<Family>[] = [
  { key: 'rank', label: '#', kind: 'text', align: 'end', render: (r) => r.rank },
  { key: 'family', label: 'Family', kind: 'text', render: (r) => r.familyName },
  {
    key: 'members',
    label: 'Linked members and their games',
    kind: 'text',
    render: (r) =>
      r.members.map((m, i) => (
        <span key={m.playerId}>
          {i > 0 && ', '}
          <Link href={playerPath(m.slug, m.playerId)}>{m.name}</Link> ({formatNumber(m.games)})
        </span>
      )),
  },
  { key: 'linkedMembers', label: 'Linked members', abbr: 'Linked', kind: 'stat', value: (r) => r.linkedMembers },
  { key: 'combinedGames', label: 'Combined games', abbr: 'Combined', kind: 'stat', value: (r) => r.combinedGames },
];

/**
 * `/records/family` in Footy Record (AFLDB-ISSUE-388 P4): the sibling families as a ruled ledger in `rank` order, each
 * family's linked members and their games written out beside the combined total. This module imports no club identity
 * and no query module (R9-388-14). The `#families` anchor is the fold.
 */
export function FootyRecordFamilyRecords({ title, definition, rows, summary, breadcrumbs }: FamilyRecordsDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="records-family">
      <Breadcrumbs items={breadcrumbs} />

      <FrP4Masthead kicker="Record book" title={title}>
        <p className="ds-fr-lede">{definition}</p>
      </FrP4Masthead>

      <FrFigures
        table="family-summary"
        row="summary"
        ariaLabel="Family record totals"
        items={[
          { label: 'Linked families', col: 'families', node: <StatValue value={summary.families} glyph="nr" /> },
          { label: 'Linked players', col: 'linkedPlayers', node: <StatValue value={summary.linkedPlayers} glyph="nr" /> },
        ]}
      />

      <div className="ds-fr-section">
        <FrFold id="families" title="Family leaderboard" count={`${rows.length} shown`}>
          <FrLedger
            id="families"
            columns={COLUMNS}
            rows={sortedBy(rows, (r) => r.rank, 'number', 'asc')}
            rowKey={(r) => r.familyKey}
            ariaLabel="Family leaderboard"
            pin={2}
          />
        </FrFold>
      </div>

      <section className="ds-fr-section">
        <h2>About this record</h2>
        <p>
          A family is a set of players AFLDB has linked as siblings, and only sibling relationships are counted — a
          father–son selection never adds a member or a game to a family here. Each player’s career games are counted once
          toward the family total, even if they appear in more than one recorded sibling relationship. Only players AFLDB
          has matched to a canonical profile appear here — an unmatched relative is not fabricated a link.
        </p>
        <p className="ds-fr-muted">
          Looking for a father–son selection instead of siblings? See{' '}
          <Link href="/records/father-son">Father–Son Records</Link>.
        </p>
      </section>
    </div>
  );
}
