// components | footy-record BrownlowIndex presentation: career votes, winners and multiple winners
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import Link from 'next/link';

import { FilterErrors } from '@/components/FilterErrors';
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { TableFilters } from '@/components/TableFilters';
import { clubPath, formatNumber, NOT_RECORDED, playerPath } from '@/lib/format';

import { FrBlank, FrFold, sortedBy } from './fr-p3-parts';
import { FrEmpty, FrLedger, FrP4Masthead, type FrLedgerColumn } from './fr-p4-parts';

type Leader = BrownlowIndexDesignProps['leaders']['rows'][number];
type Winner = BrownlowIndexDesignProps['winners'][number];
type Multiple = BrownlowIndexDesignProps['multipleWinners'][number];

const player = (r: { slug: string; playerId: number; displayName: string }) => (
  <Link href={playerPath(r.slug, r.playerId)}>{r.displayName}</Link>
);

/**
 * Brownlow figures are Classic's text from Classic's own formatter (`formatNumber` for career votes, the raw number for a
 * season, the dash where a player has no medal), in `brownlow` cells that never carry a not-recorded hook: their absence
 * has several meanings a statistic cell would collapse into one.
 */
const LEADER_COLUMNS: FrLedgerColumn<Leader>[] = [
  { key: 'rank', label: '#', kind: 'text', align: 'end', render: (r) => r.rank },
  { key: 'player', label: 'Player', kind: 'text', render: player },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => <strong>{formatNumber(r.votes)}</strong> },
  { key: 'medals', label: 'Medals', kind: 'brownlow', align: 'end', render: (r) => (r.medals > 0 ? r.medals : NOT_RECORDED) },
  { key: 'games', label: 'Games', kind: 'stat', value: (r) => r.games },
];

const WINNER_COLUMNS: FrLedgerColumn<Winner>[] = [
  { key: 'season', label: 'Season', kind: 'text', render: (r) => <Link href={`/brownlow/${r.season}`}>{r.season}</Link> },
  { key: 'winner', label: 'Winner', kind: 'text', render: player },
  {
    key: 'club',
    label: 'Club',
    kind: 'text',
    render: (r) => (r.clubSlug ? <Link href={clubPath(r.clubSlug)}>{r.clubName}</Link> : <FrBlank />),
  },
  { key: 'votes', label: 'Votes', kind: 'brownlow', align: 'end', render: (r) => r.votes },
];

const MULTIPLE_COLUMNS: FrLedgerColumn<Multiple>[] = [
  { key: 'player', label: 'Player', kind: 'text', render: player },
  { key: 'medals', label: 'Medals', kind: 'stat', value: (r) => r.medals },
  {
    key: 'seasons',
    label: 'Seasons',
    kind: 'text',
    render: (r) =>
      r.seasons.map((season, i) => (
        <span key={season}>
          <Link href={`/brownlow/${season}`}>{season}</Link>
          {i < r.seasons.length - 1 ? ', ' : ''}
        </span>
      )),
  },
];

/**
 * `/brownlow` in Footy Record (AFLDB-ISSUE-388 P4): the Medal's three boards in Classic's order, each in its own fold
 * with its own filter panel. The two panels share one URL, so each carries the other's applied values as hidden inputs
 * (Classic's carried values, passed through unchanged) and both are stated beside the intro the way Classic states them.
 * Every anchor Classic has is here: the folds `#leaders`, `#winners`, `#multiple` and the search anchors around them.
 * Classic emits no breadcrumb here, so none is added.
 */
export function FootyRecordBrownlowIndex({
  intro,
  leaders,
  leaderLimit,
  winners,
  multipleWinners,
  seasonCount,
  leaderFields,
  leaderValues,
  leaderCarried,
  leadersDescribed,
  winnerFields,
  winnerValues,
  winnerCarried,
  winnersDescribed,
  errors,
}: BrownlowIndexDesignProps) {
  return (
    <div className="ds-page ds-fr-index" data-ds-page="brownlow-index">
      <FrP4Masthead kicker="The fairest and best" title="Brownlow Medal">
        {intro && <p className="ds-fr-lede ds-fr-prewrap">{intro}</p>}
        {(leadersDescribed.length > 0 || winnersDescribed.length > 0) && (
          <p className="ds-fr-lede">
            {leadersDescribed.length > 0 && `Leaders: ${leadersDescribed.join(' · ')}`}
            {leadersDescribed.length > 0 && winnersDescribed.length > 0 && ' · '}
            {winnersDescribed.length > 0 && `Winners: ${winnersDescribed.join(' · ')}`}
          </p>
        )}
      </FrP4Masthead>

      <FilterErrors errors={errors} />

      <div className="ds-fr-section" id="brownlow-leaders">
        <FrFold
          id="leaders"
          title="Career vote leaders"
          count={
            leaders.total > leaderLimit
              ? `Top ${leaderLimit} of ${formatNumber(leaders.total)}`
              : `${formatNumber(leaders.total)} players`
          }
        >
          <div className="ds-fr-filters">
            <TableFilters
              action="/brownlow"
              anchor="leaders"
              fields={leaderFields}
              values={leaderValues}
              title="Filter career leaders"
              hidden={winnerCarried}
            />
          </div>
          {leaders.rows.length === 0 ? (
            <FrEmpty title="No players match those filters">Try widening the vote or games range.</FrEmpty>
          ) : (
            <FrLedger
              id="leaders"
              columns={LEADER_COLUMNS}
              rows={sortedBy(leaders.rows, (r) => r.rank, 'number', 'asc')}
              rowKey={(r) => r.playerId}
              ariaLabel="Most career Brownlow votes"
              caption="Most career Brownlow votes"
              pin={2}
            />
          )}
        </FrFold>
      </div>

      <div className="ds-fr-section" id="brownlow-winners">
        <FrFold id="winners" title="Winners by season" count={`${winners.length} winners`}>
          <div className="ds-fr-filters">
            <TableFilters
              action="/brownlow"
              anchor="winners"
              fields={winnerFields}
              values={winnerValues}
              title="Filter winners"
              hidden={leaderCarried}
            />
          </div>
          {winners.length === 0 ? (
            <FrEmpty title="No winners match those filters">Try widening the season range or clearing the club.</FrEmpty>
          ) : (
            <FrLedger
              id="winners"
              columns={WINNER_COLUMNS}
              rows={sortedBy(winners, (r) => r.season, 'number', 'desc')}
              rowKey={(r) => `${r.season}-${r.playerId}`}
              ariaLabel="Brownlow Medal winners by season"
              caption={`${winners.length} winners across ${seasonCount} seasons`}
              pin={2}
            />
          )}
        </FrFold>
      </div>

      <div className="ds-fr-section" id="multiple-winners">
        <FrFold id="multiple" title="Multiple winners" count={`${multipleWinners.length} players`}>
          {multipleWinners.length === 0 ? (
            <FrEmpty title="No multiple winners found" />
          ) : (
            <FrLedger
              id="multiple"
              columns={MULTIPLE_COLUMNS}
              rows={sortedBy(multipleWinners, (r) => r.medals, 'number', 'desc')}
              rowKey={(r) => r.playerId}
              ariaLabel="Players with more than one Brownlow Medal"
              caption="Players with more than one Brownlow Medal"
              pin={1}
            />
          )}
        </FrFold>
      </div>
    </div>
  );
}
