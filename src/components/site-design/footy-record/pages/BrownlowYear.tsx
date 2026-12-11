// components | footy-record BrownlowYear presentation: one season's full Brownlow vote count
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { Breadcrumbs } from '@/components/Breadcrumbs';
import { JsonLd } from '@/components/JsonLd';
import type { BrownlowYearDesignProps } from '@/components/site-design/pages/types-p4';
import { NOT_RECORDED, playerPath, seasonPath } from '@/lib/format';

import { FrFold, sortedBy } from './fr-p3-parts';
import { FrHook, FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Count = BrownlowYearDesignProps['rows'][number];

/**
 * Vote rank and votes are Classic's text (`voteRank ?? —`, the raw number): `brownlow` cells, never statistics and never
 * hooked as not recorded. Games IS a statistic: a null is not recorded (`n/r`), a recorded 0 prints 0 (P4-I-9).
 */
const COLUMNS: FrLedgerColumn<Count>[] = [
  { key: 'voteRank', label: 'Vote rank', abbr: 'Rank', kind: 'brownlow', align: 'end', render: (r) => r.voteRank ?? NOT_RECORDED },
  {
    key: 'player',
    label: 'Player',
    kind: 'text',
    render: (r) => <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>,
  },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => <strong>{r.votes}</strong> },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
  {
    kind: 'composite',
    key: 'status',
    label: 'Status',
    render: (r) => (
      <FrHook col="status" kind="text">
        {r.isWinner && <span className="ds-fr-flag">Winner</span>}
        {r.isIneligible && <span className="ds-fr-flag ds-fr-flag-warn">Recorded ineligible</span>}
      </FrHook>
    ),
  },
];

/**
 * `/brownlow/[year]` in Footy Record (AFLDB-ISSUE-388 P4): the season's winner line under the heading, then the full
 * vote count as a ruled ledger in vote-rank order (Classic's sort: an unranked player last). A shared count names every
 * winner. The recorded-eligibility paragraph is Classic's, verbatim. Breadcrumbs and the `ItemList` are as Classic's.
 */
export function FootyRecordBrownlowYear({ year, rows, winners, itemList, breadcrumbs }: BrownlowYearDesignProps) {
  return (
    <div className="ds-page ds-fr-record-board" data-ds-page="brownlow-year">
      <Breadcrumbs items={breadcrumbs} />
      <JsonLd data={itemList} />

      <FrP4Masthead kicker="Brownlow Medal" title={`${year} Brownlow Medal`}>
        <div data-ds-table="subtitle">
          <p className="ds-fr-lede" data-ds-row="winners">
            {winners.length > 0 ? (
              <>
                {winners.length > 1 ? 'Shared by ' : 'Won by '}
                {winners.map((w, i) => (
                  <span key={w.playerId}>
                    <Link href={playerPath(w.slug, w.playerId)}>{w.displayName}</Link>
                    {i < winners.length - 2 ? ', ' : i === winners.length - 2 ? ' and ' : ''}
                  </span>
                ))}
                {' '}with {winners[0].votes} votes ·{' '}
              </>
            ) : null}
            <Link href={seasonPath(year)}>{year} season</Link>
          </p>
        </div>
      </FrP4Masthead>

      <div className="ds-fr-section">
        <FrFold title="Full vote count" count={`${rows.length} players polled votes`}>
          <p className="ds-fr-section-note" data-brownlow-recorded-eligibility="true">
            Vote ranks include every player, regardless of eligibility. Eligibility labels show recorded flags, which may
            be preserved while conflicting or missing evidence awaits review; they do not represent a new eligibility
            determination.
          </p>
          <FrLedger
            id="vote-count"
            columns={COLUMNS}
            rows={sortedBy(rows, (r) => r.voteRank ?? 9999, 'number', 'asc')}
            rowKey={(r) => r.playerId}
            ariaLabel={`${year} Brownlow Medal full vote count`}
            pin={2}
          />
        </FrFold>
      </div>
    </div>
  );
}
