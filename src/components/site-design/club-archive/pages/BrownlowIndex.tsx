// components | club-archive BrownlowIndex presentation: the Brownlow Medal ledger
// Soft size threshold: 500 LOC. Run `phaneslight loc-check` if uncertain.
import { FilterErrors } from '@/components/FilterErrors';
import {
  LeadersTable,
  MultipleWinnersTable,
  WinnersBySeasonTable,
} from '@/components/site-design/club-archive/pages/brownlow-tables';
import { CaSection } from '@/components/site-design/club-archive/pages/parts';
import { CaPageHead, EmptyState } from '@/components/site-design/club-archive/pages/p3-parts';
import type { BrownlowIndexDesignProps } from '@/components/site-design/pages/types-p4';
import { TableFilters } from '@/components/TableFilters';
import { formatNumber } from '@/lib/format';

/**
 * `/brownlow` in Club Archive (AFLDB-ISSUE-388 P4): the Brownlow ledger. Classic emits no trail and no JSON-LD here, so
 * the frame keeps the shell trail (`data-ds-shell-trail`, R7-388-11) and renders none of its own. The settings intro
 * keeps its line breaks (`pre-wrap`); the two panels' applied filters are described in one line, as Classic does.
 *
 * Three sections in Classic's default order: career vote leaders, winners by season, multiple winners. Each keeps its
 * anchor on the section the page's own `TableFilters` submits to (`leaders`, `winners`, `multiple`) AND the wrapper
 * anchor search links use (`brownlow-leaders`, `brownlow-winners`, `multiple-winners`). Both forms carry the other
 * form's applied values as hidden inputs (`hidden`), so applying one never clears the other.
 *
 * Brownlow vote and medal figures are Classic's text (never "not rec."); only the games counts are statistics.
 * Declared differences: reorderable sections are fixed in Classic's default order; collapsible headers are catalogue
 * section heads.
 */
export function ClubArchiveBrownlowIndex({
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
  const described = leadersDescribed.length > 0 || winnersDescribed.length > 0;
  return (
    <div className="ds-page" data-ds-page="brownlow-index" data-ds-shell-trail="">
      <CaPageHead kicker="Awards · The Brownlow Medal" title="Brownlow Medal">
        {intro && <p className="ds-ca-lede ds-ca-prewrap">{intro}</p>}
        {described && (
          <p className="ds-ca-lede-small">
            {leadersDescribed.length > 0 && `Leaders: ${leadersDescribed.join(' · ')}`}
            {leadersDescribed.length > 0 && winnersDescribed.length > 0 && ' · '}
            {winnersDescribed.length > 0 && `Winners: ${winnersDescribed.join(' · ')}`}
          </p>
        )}
      </CaPageHead>

      <FilterErrors errors={errors} />

      <div id="brownlow-leaders">
        <CaSection
          id="leaders"
          title="Career vote leaders"
          note={leaders.total > leaderLimit
            ? `Top ${leaderLimit} of ${formatNumber(leaders.total)}`
            : `${formatNumber(leaders.total)} players`}
        >
          <div className="ds-ca-filters">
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
            <EmptyState title="No players match those filters">Try widening the vote or games range.</EmptyState>
          ) : (
            <LeadersTable rows={leaders.rows} />
          )}
        </CaSection>
      </div>

      <div id="brownlow-winners">
        <CaSection id="winners" title="Winners by season" note={`${winners.length} winners`}>
          <div className="ds-ca-filters">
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
            <EmptyState title="No winners match those filters">Try widening the season range or clearing the club.</EmptyState>
          ) : (
            <WinnersBySeasonTable rows={winners} seasonCount={seasonCount} />
          )}
        </CaSection>
      </div>

      <div id="multiple-winners">
        <CaSection id="multiple" title="Multiple winners" note={`${multipleWinners.length} players`}>
          {multipleWinners.length === 0 ? (
            <EmptyState title="No multiple winners found" />
          ) : (
            <MultipleWinnersTable rows={multipleWinners} />
          )}
        </CaSection>
      </div>
    </div>
  );
}
